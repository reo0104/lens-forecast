import * as SunCalc from 'suncalc';
import type { DaySunTimes, LightPhase } from '@/types/forecast';

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function roundToOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Open-Meteoのローカル時刻文字列 ("YYYY-MM-DDTHH:00") と utcOffsetSeconds から
 * 正確なUTC瞬間の Date オブジェクトを生成する。
 */
export function parseLocalDateTime(timeStr: string, utcOffsetSeconds = 0): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(timeStr);
  if (!match) {
    return new Date(timeStr);
  }
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const utcMs = Date.UTC(year, month, day, hour, minute) - utcOffsetSeconds * 1000;
  return new Date(utcMs);
}

/**
 * UTC Date を指定の utcOffsetSeconds の現地時刻 "HH:MM" にフォーマットする。
 */
export function formatTimeInOffset(date: Date | null | undefined, utcOffsetSeconds = 0): string | null {
  if (!date || Number.isNaN(date.getTime())) return null;
  const shifted = new Date(date.getTime() + utcOffsetSeconds * 1000);
  const hh = String(shifted.getUTCHours()).padStart(2, '0');
  const mm = String(shifted.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

/**
 * 指定した日時・緯度・経度における太陽高度（度数法, [-90, 90]）を算出する。
 *
 * 注意: SunCalc v2 (2.x) は altitude をすでに度数法 (degrees) で返す。
 * 万一の異常値も [-90, 90] の物理範囲にクランプして保証する。
 */
export function getSunAltitudeDegrees(date: Date, latitude: number, longitude: number): number {
  const position = SunCalc.getPosition(date, latitude, longitude);
  const alt = Number.isFinite(position.altitude) ? position.altitude : 0;
  return roundToOneDecimal(clamp(alt, -90, 90));
}

/**
 * 指定した日時・緯度・経度における月高度（度, [-90, 90]）と月の輝面比（0〜1）を算出する。
 */
export function getMoonLightInfo(
  date: Date,
  latitude: number,
  longitude: number
): { moonAltitude: number; moonFraction: number } {
  const moonPos = SunCalc.getMoonPosition(date, latitude, longitude);
  const moonIllum = SunCalc.getMoonIllumination(date);
  const alt = Number.isFinite(moonPos.altitude) ? clamp(moonPos.altitude, -90, 90) : -90;
  const fraction = Number.isFinite(moonIllum.fraction) ? clamp(moonIllum.fraction, 0, 1) : 0;

  return {
    moonAltitude: roundToOneDecimal(alt),
    moonFraction: Math.round(fraction * 100) / 100,
  };
}

/**
 * 指定日 ("YYYY-MM-DD") の日の出・日の入り・ゴールデンアワー時刻を現地時刻 "HH:MM" で算出する。
 */
export function getDaySunTimes(
  dateStr: string,
  latitude: number,
  longitude: number,
  utcOffsetSeconds = 0
): DaySunTimes {
  const noonUtc = parseLocalDateTime(`${dateStr}T12:00`, utcOffsetSeconds);
  const utcOffsetMinutes = Math.round(utcOffsetSeconds / 60);
  const times = SunCalc.getTimes(noonUtc, latitude, longitude, 0, utcOffsetMinutes);

  return {
    sunrise: formatTimeInOffset(times.sunrise, utcOffsetSeconds),
    sunset: formatTimeInOffset(times.sunset, utcOffsetSeconds),
    goldenMorningEnd: formatTimeInOffset(times.goldenHourEnd, utcOffsetSeconds),
    goldenEveningStart: formatTimeInOffset(times.goldenHour, utcOffsetSeconds),
  };
}

/**
 * 太陽高度（度）から時間帯フェーズを判定する。
 * - >= 6°: day
 * - 0° <= alt < 6°: golden
 * - -6° <= alt < 0°: blue
 * - < -6°: night
 */
export function getLightPhase(sunAltitude: number): LightPhase {
  if (sunAltitude >= 6) return 'day';
  if (sunAltitude >= 0) return 'golden';
  if (sunAltitude >= -6) return 'blue';
  return 'night';
}

export function getLightPhaseLabel(phase: LightPhase): string {
  switch (phase) {
    case 'day':
      return '日中';
    case 'golden':
      return 'ゴールデンアワー';
    case 'blue':
      return 'ブルーアワー';
    case 'night':
      return '夜間';
  }
}
