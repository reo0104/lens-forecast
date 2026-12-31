import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as getForecast } from '@/app/api/forecast/route';
import { GET as getGeocode } from '@/app/api/geocode/route';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('GET /api/forecast', () => {
  it('lat/lon が不正・未指定の場合は 400 を返すこと', async () => {
    const req1 = new NextRequest('http://localhost:3000/api/forecast');
    const res1 = await getForecast(req1);
    expect(res1.status).toBe(400);

    const req2 = new NextRequest('http://localhost:3000/api/forecast?lat=999&lon=139.7');
    const res2 = await getForecast(req2);
    expect(res2.status).toBe(400);

    const req3 = new NextRequest('http://localhost:3000/api/forecast?lat=abc&lon=139.7');
    const res3 = await getForecast(req3);
    expect(res3.status).toBe(400);
  });

  it('Open-Meteo の並列配列を HourlyWeatherRaw[] に整形し 30分キャッシュ付きで返すこと', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          timezone: 'Asia/Tokyo',
          utc_offset_seconds: 32400,
          hourly: {
            time: ['2026-06-21T12:00', '2026-06-21T13:00'],
            weather_code: [0, 61],
            cloud_cover: [10, 90],
            shortwave_radiation: [800, 120],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const req = new NextRequest('http://localhost:3000/api/forecast?lat=35.6812&lon=139.7671');
    const res = await getForecast(req);
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body).toEqual({
      timezone: 'Asia/Tokyo',
      utcOffsetSeconds: 32400,
      hourly: [
        {
          time: '2026-06-21T12:00',
          weatherCode: 0,
          cloudCover: 10,
          shortwaveRadiation: 800,
        },
        {
          time: '2026-06-21T13:00',
          weatherCode: 61,
          cloudCover: 90,
          shortwaveRadiation: 120,
        },
      ],
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [calledUrl, init] = fetchMock.mock.calls[0];
    expect(String(calledUrl)).toContain('https://api.open-meteo.com/v1/forecast');
    expect(String(calledUrl)).toContain('forecast_days=3');
    expect(init).toMatchObject({ next: { revalidate: 1800 } });
  });

  it('Open-Meteo 側エラー時は 502 を返すこと', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response('upstream error', { status: 500 })
    );

    const req = new NextRequest('http://localhost:3000/api/forecast?lat=35.6812&lon=139.7671');
    const res = await getForecast(req);
    expect(res.status).toBe(502);
  });
});

describe('GET /api/geocode', () => {
  it('q が2文字未満の場合は 400 を返すこと', async () => {
    const req1 = new NextRequest('http://localhost:3000/api/geocode?q=');
    const res1 = await getGeocode(req1);
    expect(res1.status).toBe(400);

    const req2 = new NextRequest('http://localhost:3000/api/geocode?q=東');
    const res2 = await getGeocode(req2);
    expect(res2.status).toBe(400);
  });

  it('地名検索結果を整形して返すこと', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          results: [
            {
              name: '京都',
              admin1: '京都府',
              country: '日本',
              latitude: 35.0116,
              longitude: 135.7681,
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const req = new NextRequest('http://localhost:3000/api/geocode?q=%E4%BA%AC%E9%83%BD');
    const res = await getGeocode(req);
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body).toEqual({
      results: [
        {
          name: '京都',
          admin1: '京都府',
          country: '日本',
          latitude: 35.0116,
          longitude: 135.7681,
        },
      ],
    });
  });

  it('該当なし（results が undefined）の場合は空配列を返すこと', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({}), { status: 200 })
    );

    const req = new NextRequest('http://localhost:3000/api/geocode?q=zzzzzzzz');
    const res = await getGeocode(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ results: [] });
  });

  it('日本語2文字地名で初回0件の場合に行政区分接尾辞でフォールバック検索すること', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const name = new URL(String(input)).searchParams.get('name');
      if (name === '京都市') {
        return new Response(
          JSON.stringify({
            results: [
              {
                name: '京都市',
                admin1: '京都府',
                country: '日本',
                latitude: 35.02107,
                longitude: 135.75385,
              },
            ],
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });

    const req = new NextRequest('http://localhost:3000/api/geocode?q=%E4%BA%AC%E9%83%BD');
    const res = await getGeocode(req);
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.results).toHaveLength(1);
    expect(body.results[0].name).toBe('京都市');
    expect(fetchMock).toHaveBeenCalledTimes(5);
  });
});
