'use client';

import { Fragment, useMemo } from 'react';
import { Columns2, Lamp, MoonStar } from 'lucide-react';
import type {
  CellEvaluation,
  HourlyLightCondition,
  LensProfile,
  LightPhase,
  NightLightMode,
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
  nightMode: NightLightMode;
  onChangeNightMode: (mode: NightLightMode) => void;
  hasMyLenses: boolean;
  compareWithDefaults: boolean;
  onToggleCompareWithDefaults: (value: boolean) => void;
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
  nightMode,
  onChangeNightMode,
  hasMyLenses,
  compareWithDefaults,
  onToggleCompareWithDefaults,
  isLoading,
  onSelectCell,
}: ForecastMatrixProps) {
  const visibleConditions = useMemo(
    () =>
      conditions.filter((c) => {
        const h = extractHour(c.time);
        return h >= 5 && h <= 23;
      }),
    [conditions]
  );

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

  const firstDefaultRowIndex =
    hasMyLenses && compareWithDefaults
      ? evaluationRows.findIndex((row) => row.lens.isDefault)
      : -1;

  return (
    <section
      className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs"
      aria-label="時間帯別レンズ適性マトリクス"
    >
      {/* ヘッダーコントロールバー */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-3.5 py-2">
        <div className="flex items-center gap-2">
          <h2 className="text-xs font-bold tracking-wide text-slate-700">
            時間帯 × レンズ適性（05時〜23時）
          </h2>
          <span className="hidden text-[11px] text-slate-400 md:inline">
            セルをタップで推奨設定を表示
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* P4: マイレンズ登録時の汎用F値比較トグル */}
          {hasMyLenses ? (
            <button
              type="button"
              onClick={() => onToggleCompareWithDefaults(!compareWithDefaults)}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                compareWithDefaults
                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
              }`}
              aria-pressed={compareWithDefaults}
            >
              <Columns2 className="h-3 w-3" />
              <span>汎用F値と比較 {compareWithDefaults ? 'ON' : 'OFF'}</span>
            </button>
          ) : null}

          {/* P3: 夜間環境前提の切替（街明かり / 暗所・月明かり） */}
          <div
            className="inline-flex items-center rounded-full bg-slate-100 p-0.5 text-[10px] font-semibold"
            role="group"
            aria-label="夜間の環境光前提"
          >
            <button
              type="button"
              onClick={() => onChangeNightMode('urban')}
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 transition ${
                nightMode === 'urban'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Lamp className="h-3 w-3 text-amber-500" />
              <span>街明かり</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeNightMode('dark')}
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 transition ${
                nightMode === 'dark'
                  ? 'bg-slate-800 text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <MoonStar className="h-3 w-3 text-indigo-300" />
              <span>暗所・月光</span>
            </button>
          </div>
        </div>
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
                const rainMm = cond.precipitation ?? 0;
                return (
                  <th
                    key={cond.time}
                    scope="col"
                    className={`relative min-w-[56px] px-1 pt-2 pb-1.5 align-bottom font-normal ${getPhaseColumnBg(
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
                        EV{cond.estimatedEV.toFixed(cond.estimatedEV < 10 ? 1 : 0)}
                      </span>
                      {rainMm >= 0.1 ? (
                        <span className="font-mono text-[9px] font-semibold text-sky-600">
                          {rainMm.toFixed(1)}mm
                        </span>
                      ) : (
                        <span className="h-[13px]" aria-hidden="true" />
                      )}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {evaluationRows.map(({ lens, cells }, rowIndex) => (
              <Fragment key={lens.id}>
                {rowIndex === firstDefaultRowIndex ? (
                  <tr className="bg-slate-50/90">
                    <td
                      colSpan={visibleConditions.length + 1}
                      className="px-3 py-1 text-left text-[10px] font-bold tracking-wide text-slate-500"
                    >
                      比較用：汎用F値サンプル
                    </td>
                  </tr>
                ) : null}

                <tr className="hover:bg-slate-50/40">
                  <th
                    scope="row"
                    className={`sticky left-0 z-10 border-r border-slate-200/90 px-3 py-2 text-left shadow-[2px_0_6px_-3px_rgba(15,23,42,0.12)] ${
                      lens.isDefault && hasMyLenses ? 'bg-slate-50/95' : 'bg-white'
                    }`}
                  >
                    <div className="flex flex-col">
                      <div className="flex items-center gap-1">
                        <span className="max-w-[92px] truncate text-xs font-bold text-slate-900 sm:max-w-[120px]">
                          {lens.name}
                        </span>
                        {!lens.isDefault ? (
                          <span className="shrink-0 rounded bg-emerald-100 px-1 py-0.2 text-[8px] font-bold text-emerald-700">
                            MY
                          </span>
                        ) : null}
                      </div>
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
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>

      {/* 凡例・夜間前提バー */}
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
          <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-orange-100 px-1 text-[9px] font-bold text-orange-800">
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
        <span className="ml-auto text-[10px] text-slate-500">
          {nightMode === 'urban'
            ? '夜間前提: 街明かり基準 EV2.6–4.2（雲量・雨・月明かり補正）'
            : '夜間前提: 暗所・月明かり基準 EV0.5–2.5（月高度・輝面比反映）'}
        </span>
      </div>
    </section>
  );
}
