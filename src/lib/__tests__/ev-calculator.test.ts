import { describe, expect, it } from 'vitest';
import { calculateEstimatedEV, enrichHourlyWeather } from '@/lib/ev-calculator';
import { getLightPhase, parseLocalDateTime } from '@/lib/sun-utils';

describe('calculateEstimatedEV', () => {
  it('快晴の正午 (R=800, θ=60°) で EV100 が 15.0〜15.5 付近になること', () => {
    const ev = calculateEstimatedEV(800, 60, 0);
    expect(ev).toBeGreaterThanOrEqual(15.0);
    expect(ev).toBeLessThanOrEqual(15.5);
    // log2(800 * 120 / 2.5) = log2(38400) ≈ 15.2288 -> 15.2
    expect(ev).toBe(15.2);
  });

  it('強い日射でも上限 16.0 にクランプされること', () => {
    const ev = calculateEstimatedEV(3000, 75, 0);
    expect(ev).toBe(16.0);
  });

  it('日射が小さい日中 (R=6) でも下限 4.0 以上であること', () => {
    const ev = calculateEstimatedEV(6, 10, 90);
    expect(ev).toBeGreaterThanOrEqual(4.0);
  });

  it('薄明 (R<=5, θ>=0) で雲量補正が反映されること', () => {
    expect(calculateEstimatedEV(0, 2, 0)).toBe(9.0);
    expect(calculateEstimatedEV(5, 2, 100)).toBe(7.5);
    expect(calculateEstimatedEV(2, 1, 50)).toBe(8.3);
  });

  it('ブルーアワー (R<=5, -6<=θ<0) で 8.5 から 4.0 へ線形補間されること', () => {
    expect(calculateEstimatedEV(0, -0.01, 20)).toBe(8.5);
    expect(calculateEstimatedEV(0, -3, 20)).toBe(6.3);
    expect(calculateEstimatedEV(0, -6, 20)).toBe(4.0);
  });

  it('夜間 (R=0, θ=-20°) で固定値 4.0 になること', () => {
    expect(calculateEstimatedEV(0, -20, 50)).toBe(4.0);
  });
});

describe('sun-utils & enrichHourlyWeather', () => {
  it('太陽高度から光フェーズが正しく判定されること', () => {
    expect(getLightPhase(15)).toBe('day');
    expect(getLightPhase(6)).toBe('day');
    expect(getLightPhase(5.9)).toBe('golden');
    expect(getLightPhase(0)).toBe('golden');
    expect(getLightPhase(-0.1)).toBe('blue');
    expect(getLightPhase(-6)).toBe('blue');
    expect(getLightPhase(-6.1)).toBe('night');
  });

  it('東京駅の正午・深夜で太陽高度・フェーズ・降雨フラグが正しく計算されること', () => {
    const noon = enrichHourlyWeather(
      {
        time: '2026-06-21T12:00',
        weatherCode: 0,
        cloudCover: 10,
        shortwaveRadiation: 850,
      },
      35.6812,
      139.7671,
      9 * 3600
    );
    expect(noon.sunAltitude).toBeGreaterThan(60);
    expect(noon.lightPhase).toBe('day');
    expect(noon.estimatedEV).toBeGreaterThanOrEqual(15.0);
    expect(noon.isRainOrSnow).toBe(false);

    const midnight = enrichHourlyWeather(
      {
        time: '2026-06-21T00:00',
        weatherCode: 61,
        cloudCover: 100,
        shortwaveRadiation: 0,
      },
      35.6812,
      139.7671,
      9 * 3600
    );
    expect(midnight.sunAltitude).toBeLessThan(-6);
    expect(midnight.lightPhase).toBe('night');
    expect(midnight.estimatedEV).toBe(4.0);
    expect(midnight.isRainOrSnow).toBe(true);
  });

  it('parseLocalDateTime が UTC オフセットを考慮して正確な瞬間を返すこと', () => {
    const dt = parseLocalDateTime('2026-06-21T12:00', 9 * 3600);
    expect(dt.toISOString()).toBe('2026-06-21T03:00:00.000Z');
  });
});
