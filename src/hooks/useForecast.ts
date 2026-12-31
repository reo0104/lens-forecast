'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  DaySunTimes,
  ForecastApiResponse,
  HourlyLightCondition,
  LocationInfo,
  NightLightMode,
} from '@/types/forecast';
import { enrichHourlyWeather } from '@/lib/ev-calculator';
import { formatTimeInOffset, getDaySunTimes } from '@/lib/sun-utils';

export interface DayForecast {
  date: string; // "YYYY-MM-DD"
  dayLabel: string; // "今日" | "明日" | "明後日"
  shortDateLabel: string; // 例: "12/31(木)"
  conditions: HourlyLightCondition[];
  sunTimes: DaySunTimes;
}

const WEEKDAY_JA = ['日', '月', '火', '水', '木', '金', '土'] as const;
const DAY_LABELS = ['今日', '明日', '明後日'] as const;

function formatShortDate(dateStr: string): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const [year, month, day] = parts;
  const d = new Date(Date.UTC(year, month - 1, day));
  const weekday = WEEKDAY_JA[d.getUTCDay()];
  return `${month}/${day}(${weekday})`;
}

export function useForecast(location: LocationInfo, nightMode: NightLightMode = 'urban') {
  const [rawResponse, setRawResponse] = useState<ForecastApiResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState(0);

  const { latitude, longitude } = location;

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function fetchForecast() {
      setIsLoading(true);
      setError(null);

      try {
        const params = new URLSearchParams({
          lat: String(latitude),
          lon: String(longitude),
        });
        const res = await fetch(`/api/forecast?${params.toString()}`, {
          signal: controller.signal,
        });

        if (!res.ok) {
          throw new Error(`予報データの取得に失敗しました (HTTP ${res.status})`);
        }

        const data = (await res.json()) as ForecastApiResponse;
        if (!active) return;
        setRawResponse(data);
      } catch (err) {
        if (!active) return;
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setError(
          err instanceof Error
            ? err.message
            : '天気予報の取得中にエラーが発生しました。'
        );
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void fetchForecast();

    return () => {
      active = false;
      controller.abort();
    };
  }, [latitude, longitude, refreshToken]);

  const reload = useCallback(() => {
    setRefreshToken((prev) => prev + 1);
  }, []);

  const days = useMemo<DayForecast[]>(() => {
    if (!rawResponse) return [];

    const offset = rawResponse.utcOffsetSeconds;
    const grouped = new Map<string, HourlyLightCondition[]>();
    for (const item of rawResponse.hourly) {
      const dateKey = item.time.slice(0, 10);
      const enriched = enrichHourlyWeather(
        item,
        latitude,
        longitude,
        offset,
        nightMode
      );
      const bucket = grouped.get(dateKey);
      if (bucket) {
        bucket.push(enriched);
      } else {
        grouped.set(dateKey, [enriched]);
      }
    }

    const sortedDates = Array.from(grouped.keys()).sort();
    return sortedDates.slice(0, 3).map((date, idx) => ({
      date,
      dayLabel: DAY_LABELS[idx] ?? date,
      shortDateLabel: formatShortDate(date),
      conditions: grouped.get(date) ?? [],
      sunTimes: getDaySunTimes(date, latitude, longitude, offset),
    }));
  }, [rawResponse, latitude, longitude, nightMode]);

  const updatedAtLabel = useMemo(() => {
    if (!rawResponse?.fetchedAt) return null;
    const dt = new Date(rawResponse.fetchedAt);
    return formatTimeInOffset(dt, rawResponse.utcOffsetSeconds);
  }, [rawResponse]);

  return {
    timezone: rawResponse?.timezone ?? 'Asia/Tokyo',
    updatedAtLabel,
    days,
    isLoading,
    error,
    reload,
  };
}
