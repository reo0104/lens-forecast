'use client';

import { useMemo } from 'react';
import type {
  CellEvaluation,
  HourlyLightCondition,
  LensProfile,
  LightPhase,
  SceneType,
} from '@/types/forecast';
import { evaluateLensForCondition, formatAperture } from '@/lib/lens-evaluator';
import { WeatherIcon } from '@/components/WeatherIcon';

export interface SelectedCellInfo {
  lens: LensProfile;
  condition: HourlyLightCondition;
  evaluation: CellEvaluation;
}

interface ForecastMatrixProps {
  conditions: HourlyLightCondition[];
  lenses: LensProfile[];
  scene: SceneType;
  isLoading: boolean;
  onSelectCell: (cell: SelectedCellInfo) => void;
}

function extractHour(timeStr: string): number {
  const match = /T(\d{2}):/.exec(timeStr);
  return match ? Number(match[1]) : -1;
}

function getPhaseColumnBg(phase: LightPhase): string {
  switch (phase) {
    case 'golden':
      return 'bg-amber-50/70';
    case 'blue':
      return 'bg-indigo-50/70';
    case 'night':
      return 'bg-slate-100/70';
    case 'day':
      return 'bg-white';
  }
}

function getPhaseAccentBar(phase: LightPhase): string {
  switch (phase) {
    case 'golden':
      return 'bg-amber-400';
    case 'blue':
      return 'bg-indigo-400';
    case 'night':
      return 'bg-slate-500';
    case 'day':
      return 'bg-sky-300/60';
  }
}

function RatingBadge({ evaluation }: { evaluation: CellEvaluation }) {
  if (evaluation.rating === 'optimal') {
    return (
      <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-sm font-extrabold text-emerald-800 ring-1 ring-emerald-300/80 transition group-hover:scale-105">
        ◎
      </span>
    );
  }
  if (evaluation.rating === 'usable') {
    return (
      <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-sm font-extrabold text-amber-800 ring-1 ring-amber-300/80 transition group-hover:scale-105">
        ○
      </span>
    );
  }
  if (evaluation.reasonCode === 'OVEREXPOSED_ND_NEEDED') {
    return (
      <span className="inline-flex h-8 w-8 flex-col items-center justify-center rounded-lg bg-orange-100 text-[10px] leading-none font-extrabold tracking-tight text-orange-800 ring-1 ring-orange-300/90 transition group-hover:scale-105">
        <span>ND</span>
        <span className="mt-0.5 text-[8px] font-bold">明</span>
      </span>
    );
  }
  return (
    <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-rose-100 text-sm font-extrabold text-rose-700 ring-1 ring-rose-300/80 transition group-hover:scale-105">
      △
    </span>
  );
}

export function ForecastMatrix({
  conditions,
  lenses,
  scene,
  isLoading,
  onSelectCell,
}: ForecastMatrixProps) {
  // 表示時間範囲: 05:00 〜 23:00 (1時間刻み)
  const visibleConditions = useMemo(
    () =>
      conditions.filter((c) => {
        const h = extractHour(c.time);
        return h >= 5 && h <= 23;
      }),
    [conditions]
  );

  // セル評価マトリクスをメモ化
  const evaluationRows = useMemo(
    () =>
      lenses.map((lens) => ({
        lens,
        cells: visibleConditions.map((condition) => ({
          condition,
          evaluation: evaluateLensForCondition(condition, lens, scene),
        })),
      })),
    [lenses, visibleConditions, scene]
  );

  if (isLoading) {
    return (
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="p-4">
          <div className="h-5 w-48 animate-pulse rounded bg-slate-200" />
          <div className="mt-3 space-y-2.5">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-11 w-full animate-pulse rounded-xl bg-slate-100" />
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (visibleConditions.length === 0) {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500 shadow-xs">
        この日の時間帯データがまだありません。
      </section>
    );
  }

  return (
    <section
      className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs"
      aria-label="時間帯別レンズ適性マトリクス"
    >
      <div className="flex items-center justify-between border-b border-slate-100 px-3.5 py-2">
        <h2 className="text-xs font-bold tracking-wide text-slate-700">
          時間帯 × レンズ適性（05時〜23時）
        </h2>
        <span className="text-[11px] text-slate-400">セルをタップで推奨設定を表示</span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-center">
          <thead>
            <tr className="border-b border-slate-200">
              <th
                scope="col"
                className="sticky left-0 z-10 min-w-[108px] border-r border-slate-200/90 bg-slate-50 px-3 py-2 text-left text-[11px] font-bold text-slate-600 shadow-[2px_0_6px_-3px_rgba(15,23,42,0.12)] sm:min-w-[136px]"
              >
                レンズ / F値
              </th>
              {visibleConditions.map((cond) => {
                const hour = String(extractHour(cond.time)).padStart(2, '0');
                return (
                  <th
                    key={cond.time}
                    scope="col"
                    className={`relative min-w-[54px] px-1 pt-2 pb-1.5 align-bottom font-normal ${getPhaseColumnBg(
                      cond.lightPhase
                    )}`}
                  >
                    <span
                      className={`absolute inset-x-0 top-0 h-1 ${getPhaseAccentBar(
                        cond.lightPhase
                      )}`}
                      aria-hidden="true"
                    />
                    <div className="flex flex-col items-center gap-0.5">
                      <span className="font-mono text-[11px] font-bold text-slate-700">
                        {hour}時
                      </span>
                      <WeatherIcon weatherCode={cond.weatherCode} className="h-3.5 w-3.5" />
                      <span className="font-mono text-[10px] font-medium text-slate-500">
                        EV{Math.round(cond.estimatedEV)}
                      </span>
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {evaluationRows.map(({ lens, cells }) => (
              <tr key={lens.id} className="hover:bg-slate-50/40">
                <th
                  scope="row"
                  className="sticky left-0 z-10 border-r border-slate-200/90 bg-white px-3 py-2 text-left shadow-[2px_0_6px_-3px_rgba(15,23,42,0.12)]"
                >
                  <div className="flex flex-col">
                    <span className="max-w-[96px] truncate text-xs font-bold text-slate-900 sm:max-w-[124px]">
                      {lens.name}
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">
                      {lens.focalLength}mm · {formatAperture(lens.minF)}
                      {lens.hasIS ? ' · IS' : ''}
                    </span>
                  </div>
                </th>

                {cells.map(({ condition, evaluation }) => {
                  const hour = String(extractHour(condition.time)).padStart(2, '0');
                  return (
                    <td
                      key={condition.time}
                      className={`p-1 ${getPhaseColumnBg(condition.lightPhase)}`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectCell({ lens, condition, evaluation })}
                        className="group relative mx-auto flex h-10 w-10 items-center justify-center rounded-xl transition hover:bg-slate-900/5 focus-visible:outline-2 focus-visible:outline-emerald-600 active:scale-95"
                        aria-label={`${lens.name} ${hour}時 判定${evaluation.rating} EV${condition.estimatedEV}`}
                      >
                        <RatingBadge evaluation={evaluation} />
                        {evaluation.isRainWarning ? (
                          <span
                            className="absolute top-0.5 right-0.5 h-2 w-2 rounded-full bg-sky-500 ring-2 ring-white"
                            title="雨・雪予報"
                            aria-label="雨・雪予報"
                          />
                        ) : null}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* 凡例バー */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-slate-100 bg-slate-50/70 px-3.5 py-2 text-[11px] text-slate-600">
        <span className="inline-flex items-center gap-1">
          <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-emerald-100 text-[10px] font-bold text-emerald-800">
            ◎
          </span>
          最適
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-amber-100 text-[10px] font-bold text-amber-800">
            ○
          </span>
          使える
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-flex h-4 items-center justify-center rounded bg-orange-100 px-1 text-[9px] font-bold text-orange-800">
            ND
          </span>
          白飛び注意
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-rose-100 text-[10px] font-bold text-rose-700">
            △
          </span>
          厳しいカモ
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-sky-500" />
          雨・雪
        </span>
        <span className="ml-auto hidden items-center gap-2 text-[10px] text-slate-500 sm:inline-flex">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-xs border border-amber-300 bg-amber-50" />
            ゴールデン
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-xs border border-indigo-300 bg-indigo-50" />
            ブルー
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-xs border border-slate-300 bg-slate-100" />
            夜間
          </span>
        </span>
      </div>
    </section>
  );
}
