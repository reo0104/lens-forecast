'use client';

import { useCallback, useMemo, useState, useSyncExternalStore } from 'react';
import type { LocationInfo } from '@/types/forecast';
import { DEFAULT_LOCATION, STORAGE_KEY_LAST_LOCATION } from '@/lib/presets';

const LOCATION_STORAGE_EVENT = 'lens-forecast:last-location-changed';

function isValidLocation(item: unknown): item is LocationInfo {
  if (!item || typeof item !== 'object') return false;
  const record = item as Record<string, unknown>;
  return (
    typeof record.name === 'string' &&
    record.name.trim().length > 0 &&
    typeof record.latitude === 'number' &&
    Number.isFinite(record.latitude) &&
    record.latitude >= -90 &&
    record.latitude <= 90 &&
    typeof record.longitude === 'number' &&
    Number.isFinite(record.longitude) &&
    record.longitude >= -180 &&
    record.longitude <= 180
  );
}

function subscribeLocation(callback: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === STORAGE_KEY_LAST_LOCATION) {
      callback();
    }
  };
  window.addEventListener('storage', onStorage);
  window.addEventListener(LOCATION_STORAGE_EVENT, callback);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(LOCATION_STORAGE_EVENT, callback);
  };
}

function getLocationSnapshot(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY_LAST_LOCATION);
  } catch {
    return null;
  }
}

function getServerLocationSnapshot(): string | null {
  return null;
}

function parseLocation(raw: string | null): LocationInfo {
  if (!raw) return DEFAULT_LOCATION;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (isValidLocation(parsed)) {
      return parsed;
    }
  } catch {
    // 破損時はデフォルトへフォールバック
  }
  return DEFAULT_LOCATION;
}

export function useLocation() {
  const raw = useSyncExternalStore(
    subscribeLocation,
    getLocationSnapshot,
    getServerLocationSnapshot
  );
  const location = useMemo(() => parseLocation(raw), [raw]);

  const [isLocating, setIsLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  const setLocation = useCallback((next: LocationInfo) => {
    setGeoError(null);
    try {
      window.localStorage.setItem(STORAGE_KEY_LAST_LOCATION, JSON.stringify(next));
      window.dispatchEvent(new Event(LOCATION_STORAGE_EVENT));
    } catch {
      // ignore
    }
  }, []);

  const requestCurrentLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoError('このブラウザでは現在地取得に対応していません。');
      return;
    }

    setIsLocating(true);
    setGeoError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const latitude = Math.round(position.coords.latitude * 10000) / 10000;
        const longitude = Math.round(position.coords.longitude * 10000) / 10000;
        setLocation({
          name: `現在地 (${latitude.toFixed(2)}, ${longitude.toFixed(2)})`,
          latitude,
          longitude,
        });
        setIsLocating(false);
      },
      (err) => {
        setIsLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGeoError('位置情報の利用が拒否されました。地名検索から地点を選択してください。');
        } else if (err.code === err.TIMEOUT) {
          setGeoError('現在地の取得がタイムアウトしました。再度お試しください。');
        } else {
          setGeoError('現在地を取得できませんでした。地名検索をお試しください。');
        }
      },
      {
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 300000,
      }
    );
  }, [setLocation]);

  const clearGeoError = useCallback(() => setGeoError(null), []);

  return {
    location,
    isLocating,
    geoError,
    setLocation,
    requestCurrentLocation,
    clearGeoError,
  };
}
