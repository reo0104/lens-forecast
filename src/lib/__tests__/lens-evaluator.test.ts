import { describe, expect, it } from 'vitest';
import { calculateEstimatedEV } from '@/lib/ev-calculator';
import { evaluateLensForCondition } from '@/lib/lens-evaluator';
import { DEFAULT_LENSES } from '@/lib/presets';
import type { LensProfile } from '@/types/forecast';

const LENS_F14 = DEFAULT_LENSES.find((l) => l.minF === 1.4)!;
const LENS_F40 = DEFAULT_LENSES.find((l) => l.minF === 4.0)!;
const LENS_F56_DEFAULT = DEFAULT_LENSES.find((l) => l.minF === 5.6)!;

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
    const brightOvercastEV = calculateEstimatedEV(80, 30, 100);
    expect(brightOvercastEV).toBe(11.9);
    const brightResult = evaluateLensForCondition(
      { estimatedEV: brightOvercastEV, isRainOrSnow: false },
      LENS_F40,
      'action'
    );
    expect(brightResult.suggestedSettings.shutterSpeedDenom).toBe(1000);
    expect(brightResult.suggestedSettings.iso).toBe(400);

    const heavyOvercastEV = calculateEstimatedEV(15, 30, 100);
    const usableResult = evaluateLensForCondition(
      { estimatedEV: heavyOvercastEV, isRainOrSnow: false },
      LENS_F40,
      'action'
    );
    expect(usableResult.rating).toBe('usable');
    expect(usableResult.reasonCode).toBe('HIGH_ISO_WARN');

    const darkOvercastEV = calculateEstimatedEV(5, 5, 100, { isRainOrSnow: true });
    const toughResult = evaluateLensForCondition(
      { estimatedEV: darkOvercastEV, isRainOrSnow: true },
      LENS_F40,
      'action'
    );
    expect(toughResult.rating).toBe('tough');
    expect(toughResult.reasonCode).toBe('SHUTTER_SPEED_SLOW');
    expect(toughResult.isRainWarning).toBe(true);
  });

  it('Case 4: 夜間 (R=0, θ=-20°) × F1.4 vs F5.6 × 夜景手持ち で F1.4=optimal, F5.6=tough と明確に差がつくこと', () => {
    // 曇り/一般夜間の街灯基準 (EV ≈ 3.5)
    const nightEV = calculateEstimatedEV(0, -20, 60, { nightMode: 'urban' });
    expect(nightEV).toBe(3.5);

    const f14Result = evaluateLensForCondition(
      { estimatedEV: nightEV, isRainOrSnow: false },
      LENS_F14,
      'night'
    );
    expect(f14Result.rating).toBe('optimal');
    expect(f14Result.reasonCode).toBe('IDEAL');

    const f56Result = evaluateLensForCondition(
      { estimatedEV: nightEV, isRainOrSnow: false },
      LENS_F56_DEFAULT,
      'night'
    );
    expect(f56Result.rating).toBe('tough');
    expect(f56Result.reasonCode).toBe('SHUTTER_SPEED_SLOW');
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
      { estimatedEV: 3.5, isRainOrSnow: false },
      wideIsLens,
      'night'
    );
    expect(result.suggestedSettings.shutterSpeedDenom).toBe(15);
    expect(result.rating).toBe('optimal');
  });
});
