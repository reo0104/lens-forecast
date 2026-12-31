import { describe, expect, it } from 'vitest';
import { calculateEstimatedEV, enrichHourlyWeather } from '@/lib/ev-calculator';
import {
  getDaySunTimes,
  getLightPhase,
  getSunAltitudeDegrees,
  parseLocalDateTime,
} from '@/lib/sun-utils';

describe('calculateEstimatedEV', () => {
  it('快晴の正午 (R=800, θ=60°) で EV100 が 15.0〜15.5 付近になること', () => {
    const ev = calculateEstimatedEV(800, 60, 0);
    expect(ev).toBeGreaterThanOrEqual(15.0);
    expect(ev).toBeLessThanOrEqual(15.5);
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

  it('ブルーアワー (R<=5, -6<=θ<0) で太陽高度に応じて連続変化すること', () => {
    const highBlue = calculateEstimatedEV(0, -0.5, 10);
    const midBlue = calculateEstimatedEV(0, -3, 10);
    const lowBlue = calculateEstimatedEV(0, -5.8, 10);
    expect(highBlue).toBeGreaterThan(midBlue);
    expect(midBlue).toBeGreaterThan(lowBlue);
    expect(lowBlue).toBeGreaterThanOrEqual(3.5);
  });

  it('夜間 (R=0, θ=-20°) で雲量・雨・月明かり・暗所モードによって EV が差別化されること (P3)', () => {
    const urbanClearMoon = calculateEstimatedEV(0, -20, 0, {
      nightMode: 'urban',
      moonAltitude: 45,
      moonFraction: 1,
    });
    const urbanCloudy = calculateEstimatedEV(0, -20, 100, { nightMode: 'urban' });
    const urbanRain = calculateEstimatedEV(0, -20, 100, {
      nightMode: 'urban',
      isRainOrSnow: true,
    });
    const darkNewMoon = calculateEstimatedEV(0, -20, 20, {
      nightMode: 'dark',
      moonAltitude: -30,
      moonFraction: 0,
    });
    const darkFullMoon = calculateEstimatedEV(0, -20, 0, {
      nightMode: 'dark',
      moonAltitude: 60,
      moonFraction: 1,
    });

    expect(urbanClearMoon).toBeGreaterThan(urbanCloudy);
    expect(urbanCloudy).toBeGreaterThan(urbanRain);
    expect(urbanRain).toBeGreaterThanOrEqual(2.6);
    expect(darkFullMoon).toBeGreaterThan(darkNewMoon);
    expect(darkNewMoon).toBeLessThanOrEqual(1.2);
  });
});

describe('sun-utils & enrichHourlyWeather (P0 回帰テスト含む)', () => {
  it('太陽高度が常に物理範囲 [-90, 90] 度に収まり、福岡の冬朝・正午で正確な角度を返すこと (P0)', () => {
    // 福岡市: 33.5902, 130.4017, JST (+9h)
    const fukuoka5am = parseLocalDateTime('2026-12-31T05:00', 9 * 3600);
    const alt5am = getSunAltitudeDegrees(fukuoka5am, 33.5902, 130.4017);
    expect(alt5am).toBeGreaterThanOrEqual(-90);
    expect(alt5am).toBeLessThanOrEqual(90);
    // 福岡12月末の5時は日の出(約7:22)の約2時間20分前で -25°〜-32° 付近
    expect(alt5am).toBeGreaterThan(-35);
    expect(alt5am).toBeLessThan(-15);

    const fukuoka8am = parseLocalDateTime('2027-01-01T08:00', 9 * 3600);
    const alt8am = getSunAltitudeDegrees(fukuoka8am, 33.5902, 130.4017);
    // 福岡元旦8時は日の出直後で 3°〜10° 付近（以前のように 345.7° にならないこと！）
    expect(alt8am).toBeGreaterThan(2);
    expect(alt8am).toBeLessThan(12);

    const tokyoSummerNoon = parseLocalDateTime('2026-06-21T12:00', 9 * 3600);
    const altNoon = getSunAltitudeDegrees(tokyoSummerNoon, 35.6812, 139.7671);
    expect(altNoon).toBeGreaterThan(70);
    expect(altNoon).toBeLessThan(82);
  });

  it('日の出・日の入り時刻が福岡の冬で現実的な現地時刻 HH:MM で返ること', () => {
    const sunTimes = getDaySunTimes('2026-12-31', 33.5902, 130.4017, 9 * 3600);
    expect(sunTimes.sunrise).toMatch(/^07:[12]\d$/);
    expect(sunTimes.sunset).toMatch(/^17:[12]\d$/);
    expect(sunTimes.goldenMorningEnd).not.toBeNull();
    expect(sunTimes.goldenEveningStart).not.toBeNull();
  });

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
        precipitation: 0,
      },
      35.6812,
      139.7671,
      9 * 3600
    );
    expect(noon.sunAltitude).toBeGreaterThan(70);
    expect(noon.sunAltitude).toBeLessThanOrEqual(90);
    expect(noon.lightPhase).toBe('day');
    expect(noon.estimatedEV).toBeGreaterThanOrEqual(15.0);
    expect(noon.isRainOrSnow).toBe(false);

    const midnight = enrichHourlyWeather(
      {
        time: '2026-06-21T00:00',
        weatherCode: 61,
        cloudCover: 100,
        shortwaveRadiation: 0,
        precipitation: 2.4,
      },
      35.6812,
      139.7671,
      9 * 3600
    );
    expect(midnight.sunAltitude).toBeLessThan(-6);
    expect(midnight.sunAltitude).toBeGreaterThanOrEqual(-90);
    expect(midnight.lightPhase).toBe('night');
    expect(midnight.estimatedEV).toBeLessThan(3.5);
    expect(midnight.isRainOrSnow).toBe(true);
  });

  it('parseLocalDateTime が UTC オフセットを考慮して正確な瞬間を返すこと', () => {
    const dt = parseLocalDateTime('2026-06-21T12:00', 9 * 3600);
    expect(dt.toISOString()).toBe('2026-06-21T03:00:00.000Z');
  });
});
