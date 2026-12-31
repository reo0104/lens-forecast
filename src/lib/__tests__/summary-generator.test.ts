import { describe, expect, it } from 'vitest';
import { generateTodaySummary } from '@/lib/summary-generator';
import { DEFAULT_LENSES } from '@/lib/presets';
import type { HourlyLightCondition } from '@/types/forecast';

function makeDayConditions(overrides?: Partial<HourlyLightCondition>): HourlyLightCondition[] {
  const list: HourlyLightCondition[] = [];
  for (let h = 0; h < 24; h++) {
    const hourStr = String(h).padStart(2, '0');
    const isDay = h >= 6 && h <= 17;
    const estimatedEV = isDay ? 14.0 : h >= 18 && h <= 19 ? 7.0 : 3.5;
    list.push({
      time: `2026-06-21T${hourStr}:00`,
      weatherCode: 0,
      cloudCover: 10,
      shortwaveRadiation: isDay ? 500 : 0,
      precipitation: 0,
      sunAltitude: isDay ? 40 : -15,
      estimatedEV,
      lightPhase: isDay ? 'day' : 'night',
      isRainOrSnow: false,
      ...overrides,
    });
  }
  return list;
}

describe('generateTodaySummary', () => {
  it('通常シーンで 06:00〜21:00 を集計し、最適レンズと EV 範囲・代表天気コードを返すこと', () => {
    const conditions = makeDayConditions();
    const summary = generateTodaySummary(conditions, DEFAULT_LENSES, 'snap');

    expect(summary.recommendedLens).not.toBeNull();
    expect(summary.minEV).toBe(3.5);
    expect(summary.maxEV).toBe(14.0);
    expect(summary.hasRain).toBe(false);
    expect(summary.dominantWeatherCode).toBe(0);
    expect(summary.message).toContain(summary.recommendedLens!.name);
    expect(summary.message).not.toContain('雨予報あり');
  });

  it('夜景シーンでは 18:00〜23:00 を集計し、明るい F1.4 が最有力になること', () => {
    const conditions = makeDayConditions();
    const summary = generateTodaySummary(conditions, DEFAULT_LENSES, 'night');

    expect(summary.recommendedLens?.minF).toBe(1.4);
    expect(summary.message).toContain('18〜23時');
    expect(summary.message).toContain('F1.4');
  });

  it('雨天時間帯が含まれる場合、防塵防滴の注意文・最大降水量・雨天気コードを返すこと', () => {
    const conditions = makeDayConditions({
      weatherCode: 61,
      precipitation: 1.8,
      isRainOrSnow: true,
    });
    const summary = generateTodaySummary(conditions, DEFAULT_LENSES, 'snap');

    expect(summary.hasRain).toBe(true);
    expect(summary.maxPrecipitation).toBe(1.8);
    expect(summary.dominantWeatherCode).toBe(61);
    expect(summary.dominantWeatherLabel).toBe('雨');
    expect(summary.message).toContain('※雨予報あり・防塵防滴に注意');
  });
});
