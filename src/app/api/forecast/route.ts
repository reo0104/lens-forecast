import { NextRequest, NextResponse } from 'next/server';
import type { ForecastApiResponse, HourlyWeatherRaw } from '@/types/forecast';

interface OpenMeteoForecastPayload {
  timezone?: string;
  utc_offset_seconds?: number;
  hourly?: {
    time?: string[];
    weather_code?: number[];
    cloud_cover?: number[];
    shortwave_radiation?: number[];
    precipitation?: number[];
    precipitation_probability?: number[];
  };
}

function parseCoordinate(value: string | null, min: number, max: number): number | null {
  if (value === null || value.trim() === '') return null;
  const num = Number(value);
  if (!Number.isFinite(num) || num < min || num > max) {
    return null;
  }
  return num;
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const lat = parseCoordinate(searchParams.get('lat'), -90, 90);
  const lon = parseCoordinate(searchParams.get('lon'), -180, 180);

  if (lat === null || lon === null) {
    return NextResponse.json(
      { error: 'Invalid or missing latitude/longitude query parameters.' },
      { status: 400 }
    );
  }

  const upstreamUrl = new URL('https://api.open-meteo.com/v1/forecast');
  upstreamUrl.searchParams.set('latitude', String(lat));
  upstreamUrl.searchParams.set('longitude', String(lon));
  upstreamUrl.searchParams.set(
    'hourly',
    'weather_code,cloud_cover,shortwave_radiation,precipitation,precipitation_probability'
  );
  upstreamUrl.searchParams.set('timezone', 'auto');
  upstreamUrl.searchParams.set('forecast_days', '3');

  try {
    const response = await fetch(upstreamUrl.toString(), {
      next: { revalidate: 1800 },
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: `Open-Meteo API responded with status ${response.status}.` },
        { status: 502 }
      );
    }

    const data = (await response.json()) as OpenMeteoForecastPayload;
    const times = data.hourly?.time;
    const weatherCodes = data.hourly?.weather_code;
    const cloudCovers = data.hourly?.cloud_cover;
    const radiations = data.hourly?.shortwave_radiation;
    const precipitations = data.hourly?.precipitation;
    const precipProbs = data.hourly?.precipitation_probability;

    if (
      !Array.isArray(times) ||
      !Array.isArray(weatherCodes) ||
      !Array.isArray(cloudCovers) ||
      !Array.isArray(radiations)
    ) {
      return NextResponse.json(
        { error: 'Unexpected response format from Open-Meteo API.' },
        { status: 502 }
      );
    }

    const length = Math.min(
      times.length,
      weatherCodes.length,
      cloudCovers.length,
      radiations.length
    );

    const hourly: HourlyWeatherRaw[] = new Array(length);
    for (let i = 0; i < length; i++) {
      hourly[i] = {
        time: times[i],
        weatherCode: Number(weatherCodes[i] ?? 0),
        cloudCover: Number(cloudCovers[i] ?? 0),
        shortwaveRadiation: Number(radiations[i] ?? 0),
        precipitation: Array.isArray(precipitations) ? Number(precipitations[i] ?? 0) : 0,
        precipitationProbability: Array.isArray(precipProbs)
          ? Number(precipProbs[i] ?? 0)
          : undefined,
      };
    }

    const payload: ForecastApiResponse = {
      timezone: data.timezone ?? 'UTC',
      utcOffsetSeconds: Number(data.utc_offset_seconds ?? 0),
      fetchedAt: new Date().toISOString(),
      hourly,
    };

    return NextResponse.json(payload, {
      status: 200,
      headers: {
        'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=3600',
      },
    });
  } catch {
    return NextResponse.json(
      { error: 'Failed to fetch weather forecast from Open-Meteo.' },
      { status: 502 }
    );
  }
}
