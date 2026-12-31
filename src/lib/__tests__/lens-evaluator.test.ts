import { describe, expect, it } from 'vitest';
import { calculateEstimatedEV } from '@/lib/ev-calculator';
import { evaluateLensForCondition } from '@/lib/lens-evaluator';
import { DEFAULT_LENSES } from '@/lib/presets';
import type { LensProfile } from '@/types/forecast';

const LENS_F14 = DEFAULT_LENSES.find((l) => l.minF === 1.4)!;
const LENS_F40 = DEFAULT_LENSES.find((l) => l.minF === 4.0)!;
const LENS_F56_DEFAULT = DEFAULT_LENSES.find((l) => l.minF === 5.6)!;
const LENS_F56_NO_IS: LensProfile = {
  id: 'test-f56-no-is',
  name: '100mm F5.6 (ISなし)',
  minF: 5.6,
  maxF: 16,
  focalLength: 100,
  hasIS: false,
};

describe('evaluateLensForCondition (設計書セクション9 検証用テストケース)', () => {
  it('Case 1: 快晴の正午 (R=800, θ=60°) × F1.4 × ポートレート -> OVEREXPOSED_ND_NEEDED / tough', () => {
    const estimatedEV = calculateEstimatedEV(800, 60, 0);
    expect(estimatedEV).toBeGreaterThanOrEqual(15.0);
    expect(estimatedEV).toBeLessThanOrEqual(15.5);

    const result = evaluateLensForCondition(
      { estimatedEV, isRainOrSnow: false },
      LENS_F14,
      'portrait'
    );

    expect(result.rating).toBe('tough');
    expect(result.reasonCode).toBe('OVEREXPOSED_ND_NEEDED');
    expect(result.suggestedSettings.iso).toBe(100);
    expect(result.suggestedSettings.aperture).toBeGreaterThanOrEqual(2.8);
    expect(result.shortTip).toContain('NDフィルター推奨');
  });

  it('Case 2: 快晴の正午 (R=800, θ=60°) × F1.4 × スナップ -> STOPPED_DOWN_OK / optimal (F4〜F8付近)', () => {
    const estimatedEV = calculateEstimatedEV(800, 60, 0);

    const result = evaluateLensForCondition(
      { estimatedEV, isRainOrSnow: false },
      LENS_F14,
      'snap'
    );

    expect(result.rating).toBe('optimal');
    expect(result.reasonCode).toBe('STOPPED_DOWN_OK');
    expect(result.suggestedSettings.iso).toBe(100);
    expect(result.suggestedSettings.aperture).toBeGreaterThanOrEqual(4.0);
    expect(result.suggestedSettings.aperture).toBeLessThanOrEqual(8.0);
    expect(result.shortTip).toContain('キレのある描写');
  });

  it('Case 3: 曇天 × F4.0 × 動体 (SS 1/1000) のISO上昇と判定低下を検証', () => {
    // R=80, θ=30° の物理計算値: EV=11.9 -> F4.0, 1/1000s では ISO 400 前後 (optimal)
    const brightOvercastEV = calculateEstimatedEV(80, 30, 100);
    expect(brightOvercastEV).toBe(11.9);
    const brightResult = evaluateLensForCondition(
      { estimatedEV: brightOvercastEV, isRainOrSnow: false },
      LENS_F40,
      'action'
    );
    expect(brightResult.suggestedSettings.shutterSpeedDenom).toBe(1000);
    expect(brightResult.suggestedSettings.iso).toBe(400);

    // より暗い厚い曇天 (R=15, EV=9.5): F4.0 × 1/1000s -> requiredISO ≈ 2210 -> usable (HIGH_ISO_WARN)
    const heavyOvercastEV = calculateEstimatedEV(15, 30, 100);
    const usableResult = evaluateLensForCondition(
      { estimatedEV: heavyOvercastEV, isRainOrSnow: false },
      LENS_F40,
      'action'
    );
    expect(usableResult.rating).toBe('usable');
    expect(usableResult.reasonCode).toBe('HIGH_ISO_WARN');
    expect(usableResult.suggestedSettings.iso).toBeGreaterThanOrEqual(1600);

    // 暗めの雨天・夕方曇天 (R=5, θ=5°, cloudCover=100% -> EV=7.5): requiredISO ≈ 8840 -> tough
    const darkOvercastEV = calculateEstimatedEV(5, 5, 100);
    const toughResult = evaluateLensForCondition(
      { estimatedEV: darkOvercastEV, isRainOrSnow: true },
      LENS_F40,
      'action'
    );
    expect(toughResult.rating).toBe('tough');
    expect(toughResult.reasonCode).toBe('SHUTTER_SPEED_SLOW');
    expect(toughResult.isRainWarning).toBe(true);
  });

  it('Case 4: 夜間 (R=0, θ=-20°) × F1.4 vs F5.6 × 夜景手持ち で明確に差がつくこと', () => {
    const nightEV = calculateEstimatedEV(0, -20, 50);
    expect(nightEV).toBe(4.0);

    const f14Result = evaluateLensForCondition(
      { estimatedEV: nightEV, isRainOrSnow: false },
      LENS_F14,
      'night'
    );
    expect(f14Result.rating).toBe('optimal');
    expect(f14Result.reasonCode).toBe('IDEAL');

    // ISなし F5.6 (100mm -> SS 1/100s) は ISO 19600 相当で tough
    const f56NoIsResult = evaluateLensForCondition(
      { estimatedEV: nightEV, isRainOrSnow: false },
      LENS_F56_NO_IS,
      'night'
    );
    expect(f56NoIsResult.rating).toBe('tough');
    expect(f56NoIsResult.reasonCode).toBe('SHUTTER_SPEED_SLOW');

    // デフォルト F5.6 (100mm, IS付き -> SS 1/50s) は ISO 9800 相当で usable (F1.4より明確に低下)
    const f56DefaultResult = evaluateLensForCondition(
      { estimatedEV: nightEV, isRainOrSnow: false },
      LENS_F56_DEFAULT,
      'night'
    );
    expect(f56DefaultResult.rating).toBe('usable');
    expect(f56DefaultResult.reasonCode).toBe('HIGH_ISO_WARN');
    expect(f56DefaultResult.suggestedSettings.iso).toBeGreaterThan(f14Result.suggestedSettings.iso);
  });

  it('夜景シーンで広角・IS付きレンズは 1/15s まで下限を許容すること', () => {
    const wideIsLens: LensProfile = {
      id: 'wide-24-f28-is',
      name: '24mm F2.8 IS',
      minF: 2.8,
      maxF: 16,
      focalLength: 24,
      hasIS: true,
    };
    const result = evaluateLensForCondition(
      { estimatedEV: 4.0, isRainOrSnow: false },
      wideIsLens,
      'night'
    );
    expect(result.suggestedSettings.shutterSpeedDenom).toBe(15);
    expect(result.rating).toBe('optimal');
  });
});
