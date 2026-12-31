import { NextRequest, NextResponse } from 'next/server';
import type { GeocodeApiResponse, GeocodeResult } from '@/types/forecast';

interface OpenMeteoGeocodeItem {
  name?: string;
  admin1?: string;
  country?: string;
  country_code?: string;
  latitude?: number;
  longitude?: number;
  population?: number;
  feature_code?: string;
}

interface OpenMeteoGeocodePayload {
  results?: OpenMeteoGeocodeItem[];
}

interface RankedCandidate {
  result: GeocodeResult;
  countryCode: string;
  population: number;
  featureCode: string;
  score: number;
}

const JAPANESE_CHAR_RE = /[\u3040-\u30ff\u4e00-\u9faf]/;
const MUNICIPAL_SUFFIX_RE = /[市区町村]$/;

function getFeatureBonus(featureCode: string): number {
  switch (featureCode) {
    case 'PPLC':
      return 120; // 首都
    case 'PPLA':
      return 100; // 都道府県庁所在地・州都
    case 'PPLA2':
      return 65; // 主要都市・市区
    case 'PPLA3':
      return 35;
    case 'ADM1':
      return 30;
    case 'PPL':
      return 10;
    default:
      return 0;
  }
}

function scoreCandidate(
  item: {
    name: string;
    admin1?: string;
    countryCode: string;
    population: number;
    featureCode: string;
  },
  query: string,
  isJapaneseQuery: boolean
): number {
  let score = getFeatureBonus(item.featureCode);

  if (item.population > 0) {
    score += Math.log10(item.population + 1) * 18;
  }

  const exactCityNames = new Set([
    query,
    `${query}市`,
    `${query}都`,
    `${query}府`,
    `${query}区`,
  ]);
  if (exactCityNames.has(item.name)) {
    score += 55;
  } else if (item.name.startsWith(query)) {
    score += 20;
  }

  // 例: 「福岡」検索で「福岡県 福岡市」を優遇
  if (item.admin1 && item.admin1.startsWith(query)) {
    score += 25;
  }

  if (isJapaneseQuery && item.countryCode === 'JP') {
    score += 40;
  }

  return score;
}

async function queryOpenMeteoGeocode(name: string, count = 15): Promise<OpenMeteoGeocodeItem[]> {
  const upstreamUrl = new URL('https://geocoding-api.open-meteo.com/v1/search');
  upstreamUrl.searchParams.set('name', name);
  upstreamUrl.searchParams.set('count', String(count));
  upstreamUrl.searchParams.set('language', 'ja');
  upstreamUrl.searchParams.set('format', 'json');

  const response = await fetch(upstreamUrl.toString(), {
    next: { revalidate: 86400 },
  });

  if (!response.ok) {
    throw new Error(`Open-Meteo Geocoding API responded with status ${response.status}.`);
  }

  const data = (await response.json()) as OpenMeteoGeocodePayload;
  return Array.isArray(data.results) ? data.results : [];
}

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get('q')?.trim() ?? '';

  if (query.length < 2) {
    return NextResponse.json(
      { error: 'Query parameter "q" must be at least 2 characters.', results: [] },
      { status: 400 }
    );
  }

  const isJapaneseQuery = JAPANESE_CHAR_RE.test(query);

  // 日本語の地名検索（「福岡」「鎌倉」「京都」「東京」等）では、
  // Open-Meteo が小規模な完全一致（例: 富山県福岡町）だけを返すことがあるため、
  // 最初から「〜市」（および2文字地名は「〜都」「〜府」）も並列照会して人口・行政格でソートする。
  const searchTerms = [query];
  if (isJapaneseQuery && !MUNICIPAL_SUFFIX_RE.test(query)) {
    const base = query.replace(/[都府県]$/, '');
    if (base.length >= 2) {
      if (!searchTerms.includes(`${base}市`)) searchTerms.push(`${base}市`);
      if (query.length <= 2) {
        if (!searchTerms.includes(`${query}市`)) searchTerms.push(`${query}市`);
        searchTerms.push(`${query}都`, `${query}府`);
      }
    }
  }

  try {
    const settled = await Promise.allSettled(
      searchTerms.map((term, index) => queryOpenMeteoGeocode(term, index === 0 ? 15 : 8))
    );

    const allFulfilled = settled.filter(
      (s): s is PromiseFulfilledResult<OpenMeteoGeocodeItem[]> => s.status === 'fulfilled'
    );

    if (allFulfilled.length === 0) {
      const firstError = settled[0].status === 'rejected' ? settled[0].reason : null;
      throw firstError instanceof Error
        ? firstError
        : new Error('Failed to search locations via Open-Meteo Geocoding API.');
    }

    const dedupMap = new Map<string, RankedCandidate>();

    for (const entry of allFulfilled) {
      for (const item of entry.value) {
        if (
          typeof item.name !== 'string' ||
          typeof item.latitude !== 'number' ||
          typeof item.longitude !== 'number'
        ) {
          continue;
        }

        const population = typeof item.population === 'number' ? item.population : 0;
        const featureCode = item.feature_code ?? '';
        const countryCode = item.country_code ?? '';

        const score = scoreCandidate(
          {
            name: item.name,
            admin1: item.admin1,
            countryCode,
            population,
            featureCode,
          },
          query,
          isJapaneseQuery
        );

        const result: GeocodeResult = {
          name: item.name,
          ...(item.admin1 ? { admin1: item.admin1 } : {}),
          country: item.country ?? '',
          latitude: item.latitude,
          longitude: item.longitude,
          ...(population > 0 ? { population } : {}),
          ...(featureCode ? { featureCode } : {}),
        };

        // 同一地点（座標小数2位＆名前一致）の重複は高スコア側を残す
        const dedupKey = `${item.name}:${item.latitude.toFixed(2)}:${item.longitude.toFixed(2)}`;
        const existing = dedupMap.get(dedupKey);
        if (!existing || score > existing.score) {
          dedupMap.set(dedupKey, {
            result,
            countryCode,
            population,
            featureCode,
            score,
          });
        }
      }
    }

    const sortedResults = Array.from(dedupMap.values())
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return b.population - a.population;
      })
      .slice(0, 8)
      .map((entry) => entry.result);

    const payload: GeocodeApiResponse = { results: sortedResults };
    return NextResponse.json(payload, {
      status: 200,
      headers: {
        'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800',
      },
    });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : 'Failed to search locations via Open-Meteo Geocoding API.';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
