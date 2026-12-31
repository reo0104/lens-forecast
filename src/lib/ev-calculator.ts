import type { HourlyLightCondition, HourlyWeatherRaw } from '@/types/forecast';
import { getLightPhase, getSunAltitudeDegrees, parseLocalDateTime } from '@/lib/sun-utils';

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function roundToOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * 日射量 (W/m²)、太陽高度 (度)、雲量 (%) から推定 EV100 を算出する。
 *
 * 1. 日中・日射あり (R > 5):
 *    lux = R * 120
 *    EV100 = log2(lux / 2.5), クランプ [4.0, 16.0]
 * 2. 薄明・夜間 (R <= 5):
 *    - theta >= 0: 9.0 - (C / 100) * 1.5
 *    - -6 <= theta < 0: 8.5 + (theta / 6) * 4.5
 *    - theta < -6: 4.0
 * 3. 小数第1位に丸めて返す。
 */
export function calculateEstimatedEV(
  shortwaveRadiation: number,
  sunAltitude: number,
  cloudCover: number
): number {
  const safeRadiation = Number.isFinite(shortwaveRadiation) ? Math.max(0, shortwaveRadiation) : 0;
  const safeCloudCover = Number.isFinite(cloudCover) ? clamp(cloudCover, 0, 100) : 0;

  let ev: number;
  if (safeRadiation > 5) {
    const lux = safeRadiation * 120;
    ev = clamp(Math.log2(lux / 2.5), 4.0, 16.0);
  } else if (sunAltitude >= 0) {
    ev = 9.0 - (safeCloudCover / 100) * 1.5;
  } else if (sunAltitude >= -6) {
    ev = 8.5 + (sunAltitude / 6) * 4.5;
  } else {
    ev = 4.0;
  }

  return roundToOneDecimal(ev);
}

/**
 * Open-Meteo の1時間天気データに太陽高度・推定EV100・光フェーズ・降雨判定を付与する。
 */
export function enrichHourlyWeather(
  raw: HourlyWeatherRaw,
  latitude: number,
  longitude: number,
  utcOffsetSeconds = 0
): HourlyLightCondition {
  const date = parseLocalDateTime(raw.time, utcOffsetSeconds);
  const sunAltitude = getSunAltitudeDegrees(date, latitude, longitude);
  const estimatedEV = calculateEstimatedEV(raw.shortwaveRadiation, sunAltitude, raw.cloudCover);
  const lightPhase = getLightPhase(sunAltitude);
  const isRainOrSnow = raw.weatherCode >= 51;

  return {
    ...raw,
    sunAltitude,
    estimatedEV,
    lightPhase,
    isRainOrSnow,
  };
}
