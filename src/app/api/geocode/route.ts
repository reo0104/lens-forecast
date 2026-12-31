import { NextRequest, NextResponse } from 'next/server';
import type { GeocodeApiResponse, GeocodeResult } from '@/types/forecast';

interface OpenMeteoGeocodeItem {
  name?: string;
  admin1?: string;
  country?: string;
  latitude?: number;
  longitude?: number;
}

interface OpenMeteoGeocodePayload {
  results?: OpenMeteoGeocodeItem[];
}

const JAPANESE_CHAR_RE = /[\u3040-\u30ff\u4e00-\u9faf]/;
const ADMIN_SUFFIX_RE = /[都道府県市区町村]$/;

async function queryOpenMeteoGeocode(name: string): Promise<GeocodeResult[]> {
  const upstreamUrl = new URL('https://geocoding-api.open-meteo.com/v1/search');
  upstreamUrl.searchParams.set('name', name);
  upstreamUrl.searchParams.set('count', '5');
  upstreamUrl.searchParams.set('language', 'ja');
  upstreamUrl.searchParams.set('format', 'json');

  const response = await fetch(upstreamUrl.toString(), {
    next: { revalidate: 86400 },
  });

  if (!response.ok) {
    throw new Error(`Open-Meteo Geocoding API responded with status ${response.status}.`);
  }

  const data = (await response.json()) as OpenMeteoGeocodePayload;
  const rawResults = Array.isArray(data.results) ? data.results : [];

  return rawResults
    .filter(
      (
        item
      ): item is Required<Pick<OpenMeteoGeocodeItem, 'name' | 'latitude' | 'longitude'>> &
        OpenMeteoGeocodeItem =>
        typeof item.name === 'string' &&
        typeof item.latitude === 'number' &&
        typeof item.longitude === 'number'
    )
    .map((item) => ({
      name: item.name,
      ...(item.admin1 ? { admin1: item.admin1 } : {}),
      country: item.country ?? '',
      latitude: item.latitude,
      longitude: item.longitude,
    }));
}

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get('q')?.trim() ?? '';

  if (query.length < 2) {
    return NextResponse.json(
      { error: 'Query parameter "q" must be at least 2 characters.', results: [] },
      { status: 400 }
    );
  }

  try {
    let results = await queryOpenMeteoGeocode(query);

    // Open-Meteo Geocoding API は2文字の日本語地名（「東京」「京都」「大阪」等）で
    // 0件を返すことがあるため、行政区分接尾辞を補完してフォールバック検索する。
    // ※「京都」のように2文字地名自体が「都」で終わるケースもあるため2文字以下は常に補完対象とする。
    const shouldFallback =
      results.length === 0 &&
      JAPANESE_CHAR_RE.test(query) &&
      (query.length <= 2 || !ADMIN_SUFFIX_RE.test(query));

    if (shouldFallback) {
      const candidates = [`${query}市`, `${query}都`, `${query}府`, `${query}県`];
      const settled = await Promise.allSettled(
        candidates.map((candidate) => queryOpenMeteoGeocode(candidate))
      );

      const seen = new Set<string>();
      const merged: GeocodeResult[] = [];
      for (const entry of settled) {
        if (entry.status !== 'fulfilled') continue;
        for (const item of entry.value) {
          const key = `${item.name}:${item.latitude.toFixed(3)}:${item.longitude.toFixed(3)}`;
          if (!seen.has(key)) {
            seen.add(key);
            merged.push(item);
          }
        }
      }
      results = merged.slice(0, 5);
    }

    const payload: GeocodeApiResponse = { results };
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
