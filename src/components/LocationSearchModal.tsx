'use client';

import { useEffect, useState } from 'react';
import { Loader2, MapPin, Search, X } from 'lucide-react';
import type { GeocodeApiResponse, GeocodeResult, LocationInfo } from '@/types/forecast';

interface LocationSearchModalProps {
  isOpen: boolean;
  currentLocation: LocationInfo;
  onClose: () => void;
  onSelectLocation: (location: LocationInfo) => void;
}

const POPULAR_LOCATIONS: LocationInfo[] = [
  { name: '東京駅', latitude: 35.6812, longitude: 139.7671 },
  { name: '福岡市（福岡県）', latitude: 33.5902, longitude: 130.4017 },
  { name: '京都市（京都府）', latitude: 35.0116, longitude: 135.7681 },
  { name: '大阪市（大阪府）', latitude: 34.6937, longitude: 135.5023 },
  { name: '札幌市（北海道）', latitude: 43.0618, longitude: 141.3545 },
  { name: '那覇市（沖縄県）', latitude: 26.2124, longitude: 127.6809 },
];

export function LocationSearchModal({
  isOpen,
  currentLocation,
  onClose,
  onSelectLocation,
}: LocationSearchModalProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GeocodeResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const trimmedQuery = query.trim();

  useEffect(() => {
    if (!isOpen || trimmedQuery.length < 2) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsSearching(true);
      setError(null);
      try {
        const res = await fetch(`/api/geocode?q=${encodeURIComponent(trimmedQuery)}`, {
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error(`検索に失敗しました (HTTP ${res.status})`);
        }
        const data = (await res.json()) as GeocodeApiResponse;
        setResults(data.results ?? []);
        setHasSearched(true);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : '検索中にエラーが発生しました。');
      } finally {
        setIsSearching(false);
      }
    }, 300);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [trimmedQuery, isOpen]);

  const handleQueryChange = (value: string) => {
    setQuery(value);
    if (value.trim().length < 2) {
      setResults([]);
      setError(null);
      setHasSearched(false);
      setIsSearching(false);
    }
  };

  if (!isOpen) return null;

  const handleChoose = (loc: LocationInfo) => {
    onSelectLocation(loc);
    setQuery('');
    setResults([]);
    setHasSearched(false);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-slate-950/50 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="撮影場所を検索"
      onClick={onClose}
    >
      <div
        className="animate-slide-up flex max-h-[85vh] w-full max-w-md flex-col rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <MapPin className="h-5 w-5 text-emerald-600" />
            <h2 className="text-base font-extrabold text-slate-900">撮影場所を選択</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition hover:bg-slate-200 hover:text-slate-800"
            aria-label="閉じる"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              autoFocus
              value={query}
              onChange={(e) => handleQueryChange(e.target.value)}
              placeholder="都市名・地名を入力（例: 福岡、鎌倉、京都）"
              className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pr-10 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
            {isSearching ? (
              <Loader2 className="absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 animate-spin text-emerald-600" />
            ) : null}
          </div>

          {error ? (
            <p className="rounded-xl bg-rose-50 p-3 text-xs font-medium text-rose-700" role="alert">
              {error}
            </p>
          ) : null}

          {results.length > 0 ? (
            <div>
              <h3 className="mb-2 text-[11px] font-bold tracking-wide text-slate-500">
                検索結果（主要都市優先）
              </h3>
              <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200">
                {results.map((item, idx) => (
                  <li key={`${item.name}-${item.latitude}-${item.longitude}-${idx}`}>
                    <button
                      type="button"
                      onClick={() =>
                        handleChoose({
                          name: item.admin1 ? `${item.name}（${item.admin1}）` : item.name,
                          latitude: item.latitude,
                          longitude: item.longitude,
                        })
                      }
                      className="flex w-full items-center justify-between gap-2 bg-white px-3.5 py-2.5 text-left transition hover:bg-emerald-50/70"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-slate-900">
                          {item.name}
                        </div>
                        <div className="truncate text-xs text-slate-500">
                          {[item.admin1, item.country].filter(Boolean).join(' · ')}
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-[10px] text-slate-400">
                        {item.latitude.toFixed(2)}, {item.longitude.toFixed(2)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : hasSearched && !isSearching ? (
            <p className="rounded-xl bg-slate-50 p-3 text-center text-xs text-slate-500">
              「{query.trim()}」に一致する地点が見つかりませんでした。別の表記（例: ローマ字）もお試しください。
            </p>
          ) : null}

          <div>
            <h3 className="mb-2 text-[11px] font-bold tracking-wide text-slate-500">
              主要スポットから選ぶ
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {POPULAR_LOCATIONS.map((spot) => {
                const isCurrent = spot.name === currentLocation.name;
                return (
                  <button
                    key={spot.name}
                    type="button"
                    onClick={() => handleChoose(spot)}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                      isCurrent
                        ? 'bg-emerald-600 text-white'
                        : 'border border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:bg-emerald-50'
                    }`}
                  >
                    {spot.name}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
