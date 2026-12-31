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

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get('q')?.trim() ?? '';

  if (query.length < 2) {
    return NextResponse.json(
      { error: 'Query parameter "q" must be at least 2 characters.', results: [] },
      { status: 400 }
    );
  }

  const upstreamUrl = new URL('https://geocoding-api.open-meteo.com/v1/search');
  upstreamUrl.searchParams.set('name', query);
  upstreamUrl.searchParams.set('count', '5');
  upstreamUrl.searchParams.set('language', 'ja');
  upstreamUrl.searchParams.set('format', 'json');

  try {
    const response = await fetch(upstreamUrl.toString(), {
      next: { revalidate: 86400 },
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: `Open-Meteo Geocoding API responded with status ${response.status}.` },
        { status: 502 }
      );
    }

    const data = (await response.json()) as OpenMeteoGeocodePayload;
    const rawResults = Array.isArray(data.results) ? data.results : [];

    const results: GeocodeResult[] = rawResults
      .filter(
        (item): item is Required<Pick<OpenMeteoGeocodeItem, 'name' | 'latitude' | 'longitude'>> & OpenMeteoGeocodeItem =>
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

    const payload: GeocodeApiResponse = { results };
    return NextResponse.json(payload, {
      status: 200,
      headers: {
        'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800',
      },
    });
  } catch {
    return NextResponse.json(
      { error: 'Failed to search locations via Open-Meteo Geocoding API.' },
      { status: 502 }
    );
  }
}
