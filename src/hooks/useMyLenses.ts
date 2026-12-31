'use client';

import { useCallback, useMemo, useSyncExternalStore } from 'react';
import type { LensProfile } from '@/types/forecast';
import { DEFAULT_LENSES, STORAGE_KEY_MY_LENSES } from '@/lib/presets';

export type LensInput = Omit<LensProfile, 'id' | 'isDefault'>;

const LENS_STORAGE_EVENT = 'lens-forecast:my-lenses-changed';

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

function getServerLensesSnapshot(): string | null {
  return null;
}

function parseLenses(raw: string | null): LensProfile[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter(isValidLens);
    }
  } catch {
    // 破損時は空配列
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
    // storage 書き込み失敗時は無視
  }
}

export function useMyLenses() {
  const raw = useSyncExternalStore(
    subscribeLenses,
    getLensesSnapshot,
    getServerLensesSnapshot
  );

  const myLenses = useMemo(() => parseLenses(raw), [raw]);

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
  const activeLenses = isUsingDefaults ? DEFAULT_LENSES : myLenses;

  return {
    myLenses,
    activeLenses,
    isUsingDefaults,
    addLens,
    updateLens,
    deleteLens,
    resetToDefaults,
  };
}
