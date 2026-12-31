'use client';

import { useEffect } from 'react';
import {
  Cloud,
  CloudRain,
  Compass,
  Droplets,
  Info,
  MoonStar,
  Sun,
  X,
} from 'lucide-react';
import type { NightLightMode, SceneType } from '@/types/forecast';
import type { SelectedCellInfo } from '@/components/ForecastMatrix';
import { formatAperture } from '@/lib/lens-evaluator';
import { getLightPhaseLabel } from '@/lib/sun-utils';
import { getWeatherInfo } from '@/lib/weather-utils';
import { SCENE_PRESETS } from '@/lib/presets';
import { WeatherIcon } from '@/components/WeatherIcon';

interface CellDetailSheetProps {
  selected: SelectedCellInfo | null;
  scene: SceneType;
  nightMode: NightLightMode;
  locationName: string;
  onClose: () => void;
}

function formatDateTimeJa(timeStr: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(timeStr);
  if (!match) return timeStr;
  return `${Number(match[2])}月${Number(match[3])}日 ${match[4]}:${match[5]}`;
}

function getRatingPill(selected: SelectedCellInfo) {
  const { rating, reasonCode } = selected.evaluation;
  if (rating === 'optimal') {
    return {
      text: '◎ 最適',
      cls: 'bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300',
    };
  }
  if (rating === 'usable') {
    return {
      text: '○ 使える',
      cls: 'bg-amber-100 text-amber-800 ring-1 ring-amber-300',
    };
  }
  if (reasonCode === 'OVEREXPOSED_ND_NEEDED') {
    return {
      text: '△ 厳しいカモ（白飛び・ND推奨）',
      cls: 'bg-orange-100 text-orange-800 ring-1 ring-orange-300',
    };
  }
  return {
    text: '△ 厳しいカモ（光量不足）',
    cls: 'bg-rose-100 text-rose-800 ring-1 ring-rose-300',
  };
}

export function CellDetailSheet({
  selected,
  scene,
  nightMode,
  locationName,
  onClose,
}: CellDetailSheetProps) {
  useEffect(() => {
    if (!selected) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selected, onClose]);

  if (!selected) return null;

  const { lens, condition, evaluation } = selected;
  const weather = getWeatherInfo(condition.weatherCode);
  const phaseLabel = getLightPhaseLabel(condition.lightPhase);
  const ratingPill = getRatingPill(selected);
  const preset = SCENE_PRESETS[scene];
  const precip = condition.precipitation ?? 0;
  const precipProb = condition.precipitationProbability;

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-slate-950/50 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="時間帯・レンズ詳細設定"
      onClick={onClose}
    >
      <div
        className="animate-slide-up max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-200 sm:hidden" />

        {/* 1. 対象日時・レンズ名・判定バッジ */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-slate-500">
              {locationName} · {formatDateTimeJa(condition.time)} · {preset.label}
            </p>
            <h3 className="mt-0.5 text-lg font-extrabold text-slate-900">
              {lens.name}
            </h3>
            <p className="font-mono text-xs text-slate-500">
              {lens.focalLength}mm / 開放 {formatAperture(lens.minF)}–{formatAperture(lens.maxF)} /{' '}
              {lens.hasIS ? '手ブレ補正あり' : '手ブレ補正なし'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition hover:bg-slate-200 hover:text-slate-800"
            aria-label="閉じる"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3">
          <span
            className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold ${ratingPill.cls}`}
          >
            {ratingPill.text}
          </span>
        </div>

        {/* 3. 推奨カメラ設定（カメラ液晶風 3カラム） */}
        <div className="mt-4 rounded-2xl border border-slate-800 bg-slate-950 p-4 text-emerald-300 shadow-inner">
          <div className="mb-2.5 flex items-center justify-between text-[10px] font-semibold tracking-widest text-slate-400 uppercase">
            <span>SUGGESTED EXPOSURE</span>
            <span className="font-mono text-emerald-400">
              EV {condition.estimatedEV.toFixed(1)}
            </span>
          </div>

          <div className="grid grid-cols-3 divide-x divide-slate-800 text-center">
            <div className="px-1">
              <div className="text-[10px] font-semibold tracking-wider text-slate-400">
                F値
              </div>
              <div className="mt-1 font-mono text-2xl font-bold tracking-tight text-white">
                {formatAperture(evaluation.suggestedSettings.aperture)}
              </div>
            </div>
            <div className="px-1">
              <div className="text-[10px] font-semibold tracking-wider text-slate-400">
                SS
              </div>
              <div className="mt-1 font-mono text-2xl font-bold tracking-tight text-white">
                {evaluation.suggestedSettings.shutterSpeedLabel}
              </div>
            </div>
            <div className="px-1">
              <div className="text-[10px] font-semibold tracking-wider text-slate-400">
                ISO
              </div>
              <div className="mt-1 font-mono text-2xl font-bold tracking-tight text-emerald-300">
                {evaluation.suggestedSettings.iso}
              </div>
            </div>
          </div>
        </div>

        {/* 2. 環境光データ */}
        <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
          <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2">
            <WeatherIcon weatherCode={condition.weatherCode} className="h-4 w-4 shrink-0" />
            <div>
              <div className="text-[10px] text-slate-400">天気 / フェーズ</div>
              <div className="font-semibold text-slate-800">
                {weather.label} · {phaseLabel}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2">
            <Sun className="h-4 w-4 shrink-0 text-amber-500" />
            <div>
              <div className="text-[10px] text-slate-400">日射量 / 推定EV</div>
              <div className="font-mono font-semibold text-slate-800">
                {Math.round(condition.shortwaveRadiation)} W/m² · EV{condition.estimatedEV.toFixed(1)}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2">
            <Cloud className="h-4 w-4 shrink-0 text-slate-400" />
            <div>
              <div className="text-[10px] text-slate-400">雲量</div>
              <div className="font-mono font-semibold text-slate-800">
                {Math.round(condition.cloudCover)}%
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2">
            <Compass className="h-4 w-4 shrink-0 text-indigo-500" />
            <div>
              <div className="text-[10px] text-slate-400">太陽高度</div>
              <div className="font-mono font-semibold text-slate-800">
                {condition.sunAltitude.toFixed(1)}°
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2">
            <Droplets className="h-4 w-4 shrink-0 text-sky-500" />
            <div>
              <div className="text-[10px] text-slate-400">降水量 / 降水確率</div>
              <div className="font-mono font-semibold text-slate-800">
                {precip.toFixed(1)} mm/h
                {typeof precipProb === 'number' ? ` · ${Math.round(precipProb)}%` : ''}
              </div>
            </div>
          </div>

          {condition.lightPhase === 'night' || condition.lightPhase === 'blue' ? (
            <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2">
              <MoonStar className="h-4 w-4 shrink-0 text-indigo-500" />
              <div>
                <div className="text-[10px] text-slate-400">
                  {nightMode === 'urban' ? '街明かり前提 / 月' : '暗所前提 / 月'}
                </div>
                <div className="font-mono font-semibold text-slate-800">
                  {condition.moonAltitude !== undefined && condition.moonAltitude > 0
                    ? `月高度 ${condition.moonAltitude.toFixed(0)}° (${Math.round(
                        (condition.moonFraction ?? 0) * 100
                      )}%)`
                    : '月没中'}
                </div>
              </div>
            </div>
          ) : null}
        </div>

        {/* 4. ひとことアドバイス ＋ 雨天注意 */}
        <div className="mt-4 space-y-2">
          <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs leading-relaxed text-slate-700">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <p className="font-medium">{evaluation.shortTip}</p>
          </div>

          {evaluation.isRainWarning ? (
            <div className="flex items-start gap-2 rounded-xl border border-sky-200 bg-sky-50 p-3 text-xs leading-relaxed text-sky-900">
              <CloudRain className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
              <p className="font-medium">
                雨または雪の予報です。防塵防滴ボディ・レンズの使用やレインカバー・レンズクロスの携行をおすすめします。
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
