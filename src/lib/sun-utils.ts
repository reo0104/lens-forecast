import * as SunCalc from 'suncalc';
import type { LightPhase } from '@/types/forecast';

const RAD_TO_DEG = 180 / Math.PI;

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
 * 指定した日時・緯度・経度における太陽高度（度数法）を算出する。
 */
export function getSunAltitudeDegrees(date: Date, latitude: number, longitude: number): number {
  const position = SunCalc.getPosition(date, latitude, longitude);
  return Math.round(position.altitude * RAD_TO_DEG * 10) / 10;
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
