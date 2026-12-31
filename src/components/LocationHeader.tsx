'use client';

import {
  Aperture,
  Camera,
  ChevronDown,
  Loader2,
  LocateFixed,
  MapPin,
  Moon,
  Mountain,
  User,
  Zap,
} from 'lucide-react';
import type { LocationInfo, SceneType } from '@/types/forecast';
import type { DayForecast } from '@/hooks/useForecast';
import { SCENE_ORDER, SCENE_PRESETS } from '@/lib/presets';

interface LocationHeaderProps {
  location: LocationInfo;
  isLocating: boolean;
  onOpenLocationSearch: () => void;
  onRequestCurrentLocation: () => void;
  onOpenMyLenses: () => void;
  myLensCount: number;
  days: DayForecast[];
  selectedDayIndex: number;
  onSelectDay: (index: number) => void;
  selectedScene: SceneType;
  onSelectScene: (scene: SceneType) => void;
}

const FALLBACK_DAY_LABELS = ['今日', '明日', '明後日'] as const;

function SceneIcon({ scene }: { scene: SceneType }) {
  const cls = 'h-3.5 w-3.5 shrink-0';
  switch (scene) {
    case 'snap':
      return <Camera className={cls} />;
    case 'portrait':
      return <User className={cls} />;
    case 'landscape':
      return <Mountain className={cls} />;
    case 'action':
      return <Zap className={cls} />;
    case 'night':
      return <Moon className={cls} />;
  }
}

export function LocationHeader({
  location,
  isLocating,
  onOpenLocationSearch,
  onRequestCurrentLocation,
  onOpenMyLenses,
  myLensCount,
  days,
  selectedDayIndex,
  onSelectDay,
  selectedScene,
  onSelectScene,
}: LocationHeaderProps) {
  const tabCount = days.length > 0 ? days.length : 3;

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200/90 bg-white/95 backdrop-blur-md">
      <div className="mx-auto max-w-5xl px-3 pt-2.5 pb-2 sm:px-4">
        {/* 1段目: 地名・現在地 / マイレンズ設定 */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenLocationSearch}
              className="group flex min-w-0 items-center gap-1.5 rounded-xl bg-slate-100/90 px-3 py-2 text-left transition hover:bg-slate-200/80 active:scale-[0.99]"
              aria-label="場所を検索・変更"
            >
              <MapPin className="h-4 w-4 shrink-0 text-emerald-600" />
              <span className="truncate text-sm font-bold text-slate-900">
                {location.name}
              </span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400 transition group-hover:text-slate-600" />
            </button>

            <button
              type="button"
              onClick={onRequestCurrentLocation}
              disabled={isLocating}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 disabled:opacity-60"
              title="現在地を取得"
              aria-label="現在地を取得"
            >
              {isLocating ? (
                <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
              ) : (
                <LocateFixed className="h-4 w-4" />
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenMyLenses}
            className="flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-900 px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 active:scale-[0.99]"
          >
            <Aperture className="h-3.5 w-3.5 text-emerald-400" />
            <span>マイレンズ</span>
            <span className="rounded-md bg-white/15 px-1.5 py-0.5 font-mono text-[10px] text-emerald-200">
              {myLensCount > 0 ? `${myLensCount}本` : '汎用'}
            </span>
          </button>
        </div>

        {/* 2段目: 日付切替タブ */}
        <div
          className="mt-2.5 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1"
          role="tablist"
          aria-label="日付選択"
        >
          {Array.from({ length: tabCount }).map((_, idx) => {
            const day = days[idx];
            const isSelected = selectedDayIndex === idx;
            return (
              <button
                key={day?.date ?? idx}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => onSelectDay(idx)}
                className={`flex items-baseline justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
                  isSelected
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <span>{day?.dayLabel ?? FALLBACK_DAY_LABELS[idx]}</span>
                {day?.shortDateLabel ? (
                  <span
                    className={`font-mono text-[10px] ${
                      isSelected ? 'text-slate-500' : 'text-slate-400'
                    }`}
                  >
                    {day.shortDateLabel}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {/* 3段目: シーン切替横スクロールピル */}
        <div
          className="no-scrollbar mt-2 flex gap-1.5 overflow-x-auto pb-0.5"
          role="radiogroup"
          aria-label="撮影シーン選択"
        >
          {SCENE_ORDER.map((sceneKey) => {
            const preset = SCENE_PRESETS[sceneKey];
            const isSelected = selectedScene === sceneKey;
            return (
              <button
                key={sceneKey}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => onSelectScene(sceneKey)}
                className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  isSelected
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <SceneIcon scene={sceneKey} />
                <span>{preset.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}
