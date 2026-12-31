import type {
  HourlyLightCondition,
  HourlyWeatherRaw,
  NightLightMode,
} from '@/types/forecast';
import {
  getLightPhase,
  getMoonLightInfo,
  getSunAltitudeDegrees,
  parseLocalDateTime,
} from '@/lib/sun-utils';

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function roundToOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

export interface EvCalculationOptions {
  isRainOrSnow?: boolean;
  moonAltitude?: number;
  moonFraction?: number;
  nightMode?: NightLightMode;
}

/**
 * 日射量 (W/m²)、太陽高度 (度)、雲量 (%) から推定 EV100 を算出する。
 *
 * 1. 日中・日射あり (R > 5):
 *    lux = R * 120
 *    EV100 = log2(lux / 2.5), クランプ [4.0, 16.0]
 * 2. 薄明・夜間 (R <= 5):
 *    - theta >= 0: 雲量補正あり薄明値 9.0 - (C / 100) * 1.5
 *    - -6 <= theta < 0 (ブルーアワー): 8.5 + (theta / 6) * 4.5（降雨時は -0.4 補正）
 *    - theta < -6 (夜間):
 *      - urban (街明かり基準): ベース 3.8 − 雲量減衰(最大0.5) − 降雨減衰(0.5) ＋ 月光寄与(最大0.3)、[2.6, 4.2]
 *      - dark (暗所・月明かり基準): ベース 1.0 ＋ 月光寄与(満月高高度で最大1.5) − 雲量/降雨減衰、[0.5, 2.5]
 */
export function calculateEstimatedEV(
  shortwaveRadiation: number,
  sunAltitude: number,
  cloudCover: number,
  options: EvCalculationOptions = {}
): number {
  const safeRadiation = Number.isFinite(shortwaveRadiation) ? Math.max(0, shortwaveRadiation) : 0;
  const safeCloudCover = Number.isFinite(cloudCover) ? clamp(cloudCover, 0, 100) : 0;
  const isRain = Boolean(options.isRainOrSnow);
  const nightMode: NightLightMode = options.nightMode ?? 'urban';
  const moonAltitude = options.moonAltitude ?? -90;
  const moonFraction = clamp(options.moonFraction ?? 0, 0, 1);

  const cloudRatio = safeCloudCover / 100;
  // 月が地平線上にある場合の月光強度 (0.0 〜 1.0)
  const moonElevationFactor =
    moonAltitude > 0 ? Math.sin((clamp(moonAltitude, 0, 90) * Math.PI) / 180) : 0;
  const moonClearSkyFactor = 1 - cloudRatio * 0.7;
  const moonStrength = moonFraction * moonElevationFactor * moonClearSkyFactor;

  let ev: number;
  if (safeRadiation > 5) {
    const lux = safeRadiation * 120;
    ev = clamp(Math.log2(lux / 2.5), 4.0, 16.0);
  } else if (sunAltitude >= 0) {
    ev = 9.0 - cloudRatio * 1.5 - (isRain ? 0.5 : 0);
  } else if (sunAltitude >= -6) {
    const nightFloor = nightMode === 'dark' ? 2.0 : 3.8;
    const progress = (sunAltitude + 6) / 6; // -6° -> 0, 0° -> 1
    ev = nightFloor + progress * (8.5 - nightFloor) - cloudRatio * 0.4 - (isRain ? 0.4 : 0);
  } else if (nightMode === 'dark') {
    ev = clamp(1.0 + moonStrength * 1.5 - cloudRatio * 0.3 - (isRain ? 0.3 : 0), 0.5, 2.5);
  } else {
    ev = clamp(3.8 - cloudRatio * 0.5 - (isRain ? 0.5 : 0) + moonStrength * 0.3, 2.6, 4.2);
  }

  return roundToOneDecimal(ev);
}

/**
 * Open-Meteo の1時間天気データに太陽高度・月情報・推定EV100・光フェーズ・降雨判定を付与する。
 */
export function enrichHourlyWeather(
  raw: HourlyWeatherRaw,
  latitude: number,
  longitude: number,
  utcOffsetSeconds = 0,
  nightMode: NightLightMode = 'urban'
): HourlyLightCondition {
  const date = parseLocalDateTime(raw.time, utcOffsetSeconds);
  const sunAltitude = getSunAltitudeDegrees(date, latitude, longitude);
  const { moonAltitude, moonFraction } = getMoonLightInfo(date, latitude, longitude);
  const precipitation = Number.isFinite(raw.precipitation ?? 0) ? Math.max(0, raw.precipitation ?? 0) : 0;
  const isRainOrSnow = raw.weatherCode >= 51 || precipitation >= 0.1;
  const estimatedEV = calculateEstimatedEV(raw.shortwaveRadiation, sunAltitude, raw.cloudCover, {
    isRainOrSnow,
    moonAltitude,
    moonFraction,
    nightMode,
  });
  const lightPhase = getLightPhase(sunAltitude);

  return {
    ...raw,
    precipitation,
    sunAltitude,
    moonAltitude,
    moonFraction,
    estimatedEV,
    lightPhase,
    isRainOrSnow,
  };
}
