'use client';

import { useMemo, useState } from 'react';
import { AlertCircle, Aperture, RefreshCw, X } from 'lucide-react';
import type { SceneType } from '@/types/forecast';
import { useLocation } from '@/hooks/useLocation';
import { useMyLenses } from '@/hooks/useMyLenses';
import { useForecast } from '@/hooks/useForecast';
import { generateTodaySummary } from '@/lib/summary-generator';
import { LocationHeader } from '@/components/LocationHeader';
import { TodaySummaryCard } from '@/components/TodaySummaryCard';
import { ForecastMatrix, type SelectedCellInfo } from '@/components/ForecastMatrix';
import { CellDetailSheet } from '@/components/CellDetailSheet';
import { MyLensModal } from '@/components/MyLensModal';
import { LocationSearchModal } from '@/components/LocationSearchModal';

export default function HomePage() {
  const {
    location,
    isLocating,
    geoError,
    setLocation,
    requestCurrentLocation,
    clearGeoError,
  } = useLocation();

  const {
    myLenses,
    activeLenses,
    isUsingDefaults,
    addLens,
    updateLens,
    deleteLens,
    resetToDefaults,
  } = useMyLenses();

  const { timezone, days, isLoading, error, reload } = useForecast(location);

  const [selectedDayIndex, setSelectedDayIndex] = useState(0);
  const [selectedScene, setSelectedScene] = useState<SceneType>('snap');
  const [selectedCell, setSelectedCell] = useState<SelectedCellInfo | null>(null);
  const [isLensModalOpen, setIsLensModalOpen] = useState(false);
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);

  const safeDayIndex = days.length > 0 ? Math.min(selectedDayIndex, days.length - 1) : 0;
  const activeDay = days[safeDayIndex];
  const dayConditions = useMemo(() => activeDay?.conditions ?? [], [activeDay]);

  const summary = useMemo(
    () => generateTodaySummary(dayConditions, activeLenses, selectedScene),
    [dayConditions, activeLenses, selectedScene]
  );

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <LocationHeader
        location={location}
        isLocating={isLocating}
        onOpenLocationSearch={() => setIsLocationModalOpen(true)}
        onRequestCurrentLocation={requestCurrentLocation}
        onOpenMyLenses={() => setIsLensModalOpen(true)}
        myLensCount={myLenses.length}
        days={days}
        selectedDayIndex={safeDayIndex}
        onSelectDay={setSelectedDayIndex}
        selectedScene={selectedScene}
        onSelectScene={setSelectedScene}
      />

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-3.5 px-3 py-3.5 sm:px-4 sm:py-5">
        {/* 位置情報エラーバナー */}
        {geoError ? (
          <div
            className="flex items-start justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900"
            role="alert"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>{geoError}</span>
            </div>
            <button
              type="button"
              onClick={clearGeoError}
              className="shrink-0 rounded p-0.5 text-amber-700 hover:bg-amber-100"
              aria-label="エラーを閉じる"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}

        {/* API取得エラー表示 */}
        {error ? (
          <div
            className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-rose-200 bg-rose-50/70 p-6 text-center"
            role="alert"
          >
            <AlertCircle className="h-7 w-7 text-rose-500" />
            <div>
              <p className="text-sm font-bold text-rose-900">天気予報を読み込めませんでした</p>
              <p className="mt-1 text-xs text-rose-700">{error}</p>
            </div>
            <button
              type="button"
              onClick={reload}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-rose-700"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              再読み込み
            </button>
          </div>
        ) : (
          <>
            <TodaySummaryCard
              summary={summary}
              scene={selectedScene}
              dayLabel={activeDay?.dayLabel ?? '今日'}
              isLoading={isLoading}
            />

            <ForecastMatrix
              conditions={dayConditions}
              lenses={activeLenses}
              scene={selectedScene}
              isLoading={isLoading}
              onSelectCell={setSelectedCell}
            />
          </>
        )}
      </main>

      <footer className="border-t border-slate-200/80 bg-white/70 py-4 text-center text-[11px] text-slate-500">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-1 px-4 sm:flex-row">
          <div className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
            <Aperture className="h-3.5 w-3.5 text-emerald-600" />
            <span>Lens Forecast（レンズ予報）</span>
          </div>
          <p className="text-[10px] text-slate-400">
            Weather: Open-Meteo · Sun: SunCalc · TZ: {timezone}（推定EV値は目安です）
          </p>
        </div>
      </footer>

      {/* ボトムシート / 詳細モーダル */}
      <CellDetailSheet
        selected={selectedCell}
        scene={selectedScene}
        locationName={location.name}
        onClose={() => setSelectedCell(null)}
      />

      {/* マイレンズ設定モーダル */}
      <MyLensModal
        isOpen={isLensModalOpen}
        myLenses={myLenses}
        isUsingDefaults={isUsingDefaults}
        onClose={() => setIsLensModalOpen(false)}
        onAdd={addLens}
        onUpdate={updateLens}
        onDelete={deleteLens}
        onResetToDefaults={resetToDefaults}
      />

      {/* 地名検索モーダル */}
      <LocationSearchModal
        isOpen={isLocationModalOpen}
        currentLocation={location}
        onClose={() => setIsLocationModalOpen(false)}
        onSelectLocation={(loc) => {
          setLocation(loc);
          setSelectedDayIndex(0);
        }}
      />
    </div>
  );
}
