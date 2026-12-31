'use client';

import { useState } from 'react';
import {
  Aperture,
  Camera,
  Check,
  ChevronDown,
  Loader2,
  LocateFixed,
  MapPin,
  Moon,
  Mountain,
  Share2,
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
  onShareUrl: () => Promise<boolean>;
  myLensCount: number;
  days: DayForecast[];
  selectedDayIndex: number;
  onSelectDay: (index: number) => void;
  selectedScene: SceneType;
  onSelectScene: (scene: SceneType) => void;
}

const FALLBACK_DAY_LABELS = ['今日', '明日', '明後日'] as const;

const MOBILE_SCENE_LABELS: Record<SceneType, string> = {
  snap: 'スナップ',
  portrait: 'ポトレ',
  landscape: '風景',
  action: '動体',
  night: '夜景',
};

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
  onShareUrl,
  myLensCount,
  days,
  selectedDayIndex,
  onSelectDay,
  selectedScene,
  onSelectScene,
}: LocationHeaderProps) {
  const [copied, setCopied] = useState(false);
  const tabCount = days.length > 0 ? days.length : 3;

  const handleShareClick = async () => {
    const ok = await onShareUrl();
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200/90 bg-white/95 backdrop-blur-md">
      <div className="mx-auto max-w-5xl px-3 pt-2.5 pb-2 sm:px-4">
        {/* 1段目: 地名・現在地・共有 / マイレンズ設定 */}
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex min-w-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenLocationSearch}
              className="group flex min-w-0 items-center gap-1.5 rounded-xl bg-slate-100/90 px-2.5 py-2 text-left transition hover:bg-slate-200/80 active:scale-[0.99] sm:px-3"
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

            <button
              type="button"
              onClick={handleShareClick}
              className={`flex h-9 shrink-0 items-center justify-center gap-1 rounded-xl border px-2.5 text-xs font-semibold transition ${
                copied
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700'
              }`}
              title="この条件の共有URLをコピー"
              aria-label="この条件の共有URLをコピー"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">コピー済</span>
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">共有</span>
                </>
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenMyLenses}
            className="flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-900 px-2.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 active:scale-[0.99] sm:px-3"
          >
            <Aperture className="h-3.5 w-3.5 text-emerald-400" />
            <span className="hidden xs:inline sm:inline">マイレンズ</span>
            <span className="sm:hidden">レンズ</span>
            <span className="rounded-md bg-white/15 px-1.5 py-0.5 font-mono text-[10px] text-emerald-200">
              {myLensCount > 0 ? `${myLensCount}本` : '汎用'}
            </span>
          </button>
        </div>

        {/* 2段目: 日付切替タブ */}
        <div
          className="mt-2 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1"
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

        {/* 3段目: シーン切替（モバイル幅でも5つすべて視認・タップ可能） */}
        <div
          className="mt-2 grid grid-cols-5 gap-1 sm:flex sm:gap-1.5"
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
                className={`flex flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] font-semibold transition sm:flex-row sm:gap-1.5 sm:rounded-full sm:px-3 sm:text-xs ${
                  isSelected
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <SceneIcon scene={sceneKey} />
                <span className="sm:hidden">{MOBILE_SCENE_LABELS[sceneKey]}</span>
                <span className="hidden sm:inline">{preset.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}
