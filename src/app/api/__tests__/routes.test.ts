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

  it('Open-Meteo の並列配列を降水量・降水確率・fetchedAt 付きで整形し 30分キャッシュ付きで返すこと', async () => {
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
            precipitation: [0, 2.5],
            precipitation_probability: [5, 80],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const req = new NextRequest('http://localhost:3000/api/forecast?lat=35.6812&lon=139.7671');
    const res = await getForecast(req);
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.timezone).toBe('Asia/Tokyo');
    expect(body.utcOffsetSeconds).toBe(32400);
    expect(typeof body.fetchedAt).toBe('string');
    expect(body.hourly).toEqual([
      {
        time: '2026-06-21T12:00',
        weatherCode: 0,
        cloudCover: 10,
        shortwaveRadiation: 800,
        precipitation: 0,
        precipitationProbability: 5,
      },
      {
        time: '2026-06-21T13:00',
        weatherCode: 61,
        cloudCover: 90,
        shortwaveRadiation: 120,
        precipitation: 2.5,
        precipitationProbability: 80,
      },
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [calledUrl, init] = fetchMock.mock.calls[0];
    expect(String(calledUrl)).toContain('https://api.open-meteo.com/v1/forecast');
    expect(String(calledUrl)).toContain('precipitation');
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

describe('GET /api/geocode (P1 主要都市優先ランキング含む)', () => {
  it('q が2文字未満の場合は 400 を返すこと', async () => {
    const req1 = new NextRequest('http://localhost:3000/api/geocode?q=');
    const res1 = await getGeocode(req1);
    expect(res1.status).toBe(400);

    const req2 = new NextRequest('http://localhost:3000/api/geocode?q=東');
    const res2 = await getGeocode(req2);
    expect(res2.status).toBe(400);
  });

  it('「福岡」検索時に小規模な福岡町よりも県庁所在地「福岡市」を1位に優先表示すること (P1)', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const name = new URL(String(input)).searchParams.get('name');
      if (name === '福岡') {
        return new Response(
          JSON.stringify({
            results: [
              {
                name: '福岡町',
                admin1: '富山県',
                country: '日本',
                country_code: 'JP',
                latitude: 36.71,
                longitude: 136.93,
                population: 12000,
                feature_code: 'PPL',
              },
              {
                name: '福岡',
                admin1: '福島県',
                country: '日本',
                country_code: 'JP',
                latitude: 37.8,
                longitude: 140.5,
                feature_code: 'PPL',
              },
            ],
          }),
          { status: 200 }
        );
      }
      if (name === '福岡市') {
        return new Response(
          JSON.stringify({
            results: [
              {
                name: '福岡市',
                admin1: '福岡県',
                country: '日本',
                country_code: 'JP',
                latitude: 33.5902,
                longitude: 130.4017,
                population: 1612392,
                feature_code: 'PPLA',
              },
            ],
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });

    const req = new NextRequest('http://localhost:3000/api/geocode?q=%E7%A6%8F%E5%B2%A1');
    const res = await getGeocode(req);
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.results.length).toBeGreaterThanOrEqual(2);
    expect(body.results[0].name).toBe('福岡市');
    expect(body.results[0].admin1).toBe('福岡県');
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
});
