'use client';

import { useCallback, useMemo, useSyncExternalStore } from 'react';
import type { LensProfile } from '@/types/forecast';
import { DEFAULT_LENSES, STORAGE_KEY_MY_LENSES } from '@/lib/presets';

export type LensInput = Omit<LensProfile, 'id' | 'isDefault'>;

const LENS_STORAGE_EVENT = 'lens-forecast:my-lenses-changed';
const COMPARE_STORAGE_KEY = 'lens_forecast_compare_defaults';
const COMPARE_STORAGE_EVENT = 'lens-forecast:compare-defaults-changed';

function isValidLens(item: unknown): item is LensProfile {
  if (!item || typeof item !== 'object') return false;
  const record = item as Record<string, unknown>;
  return (
    typeof record.id === 'string' &&
    typeof record.name === 'string' &&
    typeof record.minF === 'number' &&
    Number.isFinite(record.minF) &&
    record.minF > 0 &&
    typeof record.maxF === 'number' &&
    Number.isFinite(record.maxF) &&
    record.maxF >= record.minF &&
    typeof record.focalLength === 'number' &&
    Number.isFinite(record.focalLength) &&
    record.focalLength > 0 &&
    typeof record.hasIS === 'boolean'
  );
}

function createLensId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `lens-${crypto.randomUUID()}`;
  }
  return `lens-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function subscribeLenses(callback: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === STORAGE_KEY_MY_LENSES) {
      callback();
    }
  };
  window.addEventListener('storage', onStorage);
  window.addEventListener(LENS_STORAGE_EVENT, callback);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(LENS_STORAGE_EVENT, callback);
  };
}

function getLensesSnapshot(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY_MY_LENSES);
  } catch {
    return null;
  }
}

function getServerNullSnapshot(): string | null {
  return null;
}

function subscribeCompare(callback: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === COMPARE_STORAGE_KEY) {
      callback();
    }
  };
  window.addEventListener('storage', onStorage);
  window.addEventListener(COMPARE_STORAGE_EVENT, callback);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(COMPARE_STORAGE_EVENT, callback);
  };
}

function getCompareSnapshot(): string | null {
  try {
    return window.localStorage.getItem(COMPARE_STORAGE_KEY);
  } catch {
    return null;
  }
}

function parseLenses(raw: string | null): LensProfile[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter(isValidLens);
    }
  } catch {
    // ignore
  }
  return [];
}

function writeLenses(next: LensProfile[]): void {
  try {
    if (next.length === 0) {
      window.localStorage.removeItem(STORAGE_KEY_MY_LENSES);
    } else {
      window.localStorage.setItem(STORAGE_KEY_MY_LENSES, JSON.stringify(next));
    }
    window.dispatchEvent(new Event(LENS_STORAGE_EVENT));
  } catch {
    // ignore
  }
}

export function useMyLenses() {
  const raw = useSyncExternalStore(
    subscribeLenses,
    getLensesSnapshot,
    getServerNullSnapshot
  );

  const compareRaw = useSyncExternalStore(
    subscribeCompare,
    getCompareSnapshot,
    getServerNullSnapshot
  );

  const myLenses = useMemo(() => parseLenses(raw), [raw]);
  // デフォルト true: マイレンズを1本だけ登録しても汎用F値と比較できる (P4)
  const compareWithDefaults = compareRaw !== 'false';

  const setCompareWithDefaults = useCallback((value: boolean) => {
    try {
      window.localStorage.setItem(COMPARE_STORAGE_KEY, value ? 'true' : 'false');
      window.dispatchEvent(new Event(COMPARE_STORAGE_EVENT));
    } catch {
      // ignore
    }
  }, []);

  const addLens = useCallback((input: LensInput) => {
    const current = parseLenses(getLensesSnapshot());
    const newLens: LensProfile = {
      ...input,
      id: createLensId(),
      isDefault: false,
    };
    writeLenses([...current, newLens]);
  }, []);

  const updateLens = useCallback((id: string, input: LensInput) => {
    const current = parseLenses(getLensesSnapshot());
    const next = current.map((lens) =>
      lens.id === id ? { ...input, id, isDefault: false } : lens
    );
    writeLenses(next);
  }, []);

  const deleteLens = useCallback((id: string) => {
    const current = parseLenses(getLensesSnapshot());
    writeLenses(current.filter((lens) => lens.id !== id));
  }, []);

  const resetToDefaults = useCallback(() => {
    writeLenses([]);
  }, []);

  const isUsingDefaults = myLenses.length === 0;
  // サマリー集計の主対象レンズ（マイレンズがあればマイレンズ、なければ汎用F値）
  const primaryLenses = isUsingDefaults ? DEFAULT_LENSES : myLenses;
  // マトリクス表示用（マイレンズ登録済み＋比較ON時は下に汎用F値を併記）
  const activeLenses = useMemo(() => {
    if (isUsingDefaults) return DEFAULT_LENSES;
    if (compareWithDefaults) return [...myLenses, ...DEFAULT_LENSES];
    return myLenses;
  }, [isUsingDefaults, compareWithDefaults, myLenses]);

  return {
    myLenses,
    primaryLenses,
    activeLenses,
    isUsingDefaults,
    compareWithDefaults,
    setCompareWithDefaults,
    addLens,
    updateLens,
    deleteLens,
    resetToDefaults,
  };
}
