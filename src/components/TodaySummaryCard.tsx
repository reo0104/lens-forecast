'use client';

import { CloudRain, Sparkles, SunMedium } from 'lucide-react';
import type { SceneType, TodaySummary } from '@/types/forecast';
import { SCENE_PRESETS } from '@/lib/presets';
import { formatAperture } from '@/lib/lens-evaluator';

interface TodaySummaryCardProps {
  summary: TodaySummary;
  scene: SceneType;
  dayLabel: string;
  isLoading: boolean;
}

export function TodaySummaryCard({
  summary,
  scene,
  dayLabel,
  isLoading,
}: TodaySummaryCardProps) {
  const preset = SCENE_PRESETS[scene];

  if (isLoading) {
    return (
      <section
        className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs"
        aria-busy="true"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="h-4 w-36 animate-pulse rounded bg-slate-200" />
          <div className="h-5 w-24 animate-pulse rounded-full bg-slate-100" />
        </div>
        <div className="mt-2.5 h-5 w-full animate-pulse rounded bg-slate-100" />
      </section>
    );
  }

  return (
    <section
      className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-gradient-to-br from-white via-white to-emerald-50/50 p-3.5 shadow-xs"
      aria-label="今日の持ち出しおすすめ"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
            <Sparkles className="h-3.5 w-3.5" />
          </span>
          <span className="text-xs font-bold tracking-wide text-slate-700">
            {dayLabel}の持ち出しおすすめ
          </span>
          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
            {preset.label}
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] font-medium">
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-slate-700">
            <SunMedium className="h-3 w-3 text-amber-500" />
            <span>{summary.dominantWeatherLabel}</span>
            {summary.minEV !== null && summary.maxEV !== null ? (
              <span className="font-mono text-[10px] text-slate-500">
                EV {summary.minEV.toFixed(1)}–{summary.maxEV.toFixed(1)}
              </span>
            ) : null}
          </span>
          {summary.hasRain ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2 py-0.5 text-sky-700">
              <CloudRain className="h-3 w-3" />
              <span>雨あり</span>
            </span>
          ) : null}
        </div>
      </div>

      <div className="mt-2 flex items-start justify-between gap-3">
        <p className="text-sm leading-relaxed font-medium text-slate-800">
          {summary.message}
        </p>

        {summary.recommendedLens ? (
          <div className="hidden shrink-0 flex-col items-end rounded-xl border border-emerald-200/80 bg-emerald-50/80 px-2.5 py-1.5 text-right sm:flex">
            <span className="text-[10px] font-semibold text-emerald-700">TOP PICK</span>
            <span className="text-xs font-bold text-slate-900">
              {summary.recommendedLens.name}
            </span>
            <span className="font-mono text-[10px] text-slate-500">
              {summary.recommendedLens.focalLength}mm / {formatAperture(summary.recommendedLens.minF)}
            </span>
          </div>
        ) : null}
      </div>
    </section>
  );
}
