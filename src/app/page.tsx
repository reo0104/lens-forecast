'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, Aperture, RefreshCw, X } from 'lucide-react';
import type { LocationInfo, NightLightMode, SceneType } from '@/types/forecast';
import { useLocation } from '@/hooks/useLocation';
import { useMyLenses } from '@/hooks/useMyLenses';
import { useForecast } from '@/hooks/useForecast';
import { useUrlState } from '@/hooks/useUrlState';
import { generateTodaySummary } from '@/lib/summary-generator';
import { buildUrlSearch } from '@/lib/url-state';
import { LocationHeader } from '@/components/LocationHeader';
import { TodaySummaryCard } from '@/components/TodaySummaryCard';
import { ForecastMatrix, type SelectedCellInfo } from '@/components/ForecastMatrix';
import { CellDetailSheet } from '@/components/CellDetailSheet';
import { MyLensModal } from '@/components/MyLensModal';
import { LocationSearchModal } from '@/components/LocationSearchModal';

export default function HomePage() {
  const { urlState, syncUrlState } = useUrlState();

  const {
    location: storedLocation,
    isLocating,
    geoError,
    setLocation: setStoredLocation,
    requestCurrentLocation,
    clearGeoError,
  } = useLocation();

  // P2: URL に lat/lon が指定されている場合は localStorage より優先
  const activeLocation: LocationInfo = urlState.location ?? storedLocation;
  const selectedScene: SceneType = urlState.scene ?? 'snap';
  const nightMode: NightLightMode = urlState.nightMode ?? 'urban';

  const {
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
  } = useMyLenses();

  const { timezone, updatedAtLabel, days, isLoading, error, reload } = useForecast(
    activeLocation,
    nightMode
  );

  const [selectedCell, setSelectedCell] = useState<SelectedCellInfo | null>(null);
  const [isLensModalOpen, setIsLensModalOpen] = useState(false);
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);

  // P2: URL の date と取得済み3日分の日付を照合（リロード時も日付タブを復元）
  const selectedDayIndex = useMemo(() => {
    if (days.length === 0) return 0;
    if (urlState.date) {
      const idx = days.findIndex((d) => d.date === urlState.date);
      if (idx >= 0) return idx;
    }
    return 0;
  }, [days, urlState.date]);

  const activeDay = days[selectedDayIndex];
  const activeDateStr = activeDay?.date ?? urlState.date ?? null;
  const dayConditions = useMemo(() => activeDay?.conditions ?? [], [activeDay]);

  // 状態が確定したら URL クエリへ静かに同期（履歴を汚さずに共有URL・リロード復元を実現）
  useEffect(() => {
    if (!activeDateStr) return;
    syncUrlState({
      location: activeLocation,
      date: activeDateStr,
      scene: selectedScene,
      nightMode,
    });
  }, [activeLocation, activeDateStr, selectedScene, nightMode, syncUrlState]);

  const handleSelectLocation = useCallback(
    (nextLocation: LocationInfo) => {
      setStoredLocation(nextLocation);
      syncUrlState({
        location: nextLocation,
        date: days[0]?.date ?? null,
        scene: selectedScene,
        nightMode,
      });
    },
    [setStoredLocation, syncUrlState, days, selectedScene, nightMode]
  );

  const handleRequestCurrentLocation = useCallback(() => {
    // 現在地取得完了時に URL 側も切り替わるよう既存の location クエリをクリアして storedLocation を追従させる
    requestCurrentLocation();
    if (typeof window !== 'undefined' && urlState.location) {
      const params = new URLSearchParams(window.location.search);
      params.delete('lat');
      params.delete('lon');
      params.delete('name');
      const qs = params.toString();
      window.history.replaceState(null, '', `${window.location.pathname}${qs ? `?${qs}` : ''}`);
      window.dispatchEvent(new Event('popstate'));
    }
  }, [requestCurrentLocation, urlState.location]);

  const handleSelectDay = useCallback(
    (index: number) => {
      const targetDate = days[index]?.date ?? null;
      syncUrlState({
        location: activeLocation,
        date: targetDate,
        scene: selectedScene,
        nightMode,
      });
    },
    [days, syncUrlState, activeLocation, selectedScene, nightMode]
  );

  const handleSelectScene = useCallback(
    (scene: SceneType) => {
      syncUrlState({
        location: activeLocation,
        date: activeDateStr,
        scene,
        nightMode,
      });
    },
    [syncUrlState, activeLocation, activeDateStr, nightMode]
  );

  const handleChangeNightMode = useCallback(
    (nextMode: NightLightMode) => {
      syncUrlState({
        location: activeLocation,
        date: activeDateStr,
        scene: selectedScene,
        nightMode: nextMode,
      });
    },
    [syncUrlState, activeLocation, activeDateStr, selectedScene]
  );

  const handleShareUrl = useCallback(async (): Promise<boolean> => {
    if (typeof window === 'undefined') return false;
    const shareSearch = buildUrlSearch({
      location: activeLocation,
      date: activeDateStr,
      scene: selectedScene,
      nightMode,
    });
    const shareUrl = `${window.location.origin}${window.location.pathname}${shareSearch}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      return true;
    } catch {
      return false;
    }
  }, [activeLocation, activeDateStr, selectedScene, nightMode]);

  const summary = useMemo(
    () => generateTodaySummary(dayConditions, primaryLenses, selectedScene),
    [dayConditions, primaryLenses, selectedScene]
  );

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <LocationHeader
        location={activeLocation}
        isLocating={isLocating}
        onOpenLocationSearch={() => setIsLocationModalOpen(true)}
        onRequestCurrentLocation={handleRequestCurrentLocation}
        onOpenMyLenses={() => setIsLensModalOpen(true)}
        onShareUrl={handleShareUrl}
        myLensCount={myLenses.length}
        days={days}
        selectedDayIndex={selectedDayIndex}
        onSelectDay={handleSelectDay}
        selectedScene={selectedScene}
        onSelectScene={handleSelectScene}
      />

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-3.5 px-3 py-3.5 sm:px-4 sm:py-5">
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
              sunTimes={activeDay?.sunTimes ?? null}
              updatedAtLabel={updatedAtLabel}
              scene={selectedScene}
              dayLabel={activeDay?.dayLabel ?? '今日'}
              isLoading={isLoading}
            />

            <ForecastMatrix
              conditions={dayConditions}
              lenses={activeLenses}
              scene={selectedScene}
              nightMode={nightMode}
              onChangeNightMode={handleChangeNightMode}
              hasMyLenses={!isUsingDefaults}
              compareWithDefaults={compareWithDefaults}
              onToggleCompareWithDefaults={setCompareWithDefaults}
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
            Weather: Open-Meteo (30分キャッシュ) · Sun/Moon: SunCalc · TZ: {timezone}
            {updatedAtLabel ? ` · 更新 ${updatedAtLabel}` : ''}
          </p>
        </div>
      </footer>

      <CellDetailSheet
        selected={selectedCell}
        scene={selectedScene}
        nightMode={nightMode}
        locationName={activeLocation.name}
        onClose={() => setSelectedCell(null)}
      />

      <MyLensModal
        isOpen={isLensModalOpen}
        myLenses={myLenses}
        isUsingDefaults={isUsingDefaults}
        compareWithDefaults={compareWithDefaults}
        onToggleCompareWithDefaults={setCompareWithDefaults}
        onClose={() => setIsLensModalOpen(false)}
        onAdd={addLens}
        onUpdate={updateLens}
        onDelete={deleteLens}
        onResetToDefaults={resetToDefaults}
      />

      <LocationSearchModal
        isOpen={isLocationModalOpen}
        currentLocation={activeLocation}
        onClose={() => setIsLocationModalOpen(false)}
        onSelectLocation={handleSelectLocation}
      />
    </div>
  );
}
