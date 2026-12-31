import type {
  CellEvaluation,
  HourlyLightCondition,
  LensProfile,
  SceneType,
  SuggestedSettings,
} from '@/types/forecast';
import {
  MAX_MECH_SHUTTER_DENOM,
  SCENE_PRESETS,
  STANDARD_APERTURES,
  STANDARD_ISOS,
  STANDARD_SS_DENOMS,
} from '@/lib/presets';

/**
 * 対数スケール（段数/EVベース）で最も近い標準値に丸める。
 */
export function snapToNearestLog(value: number, standards: readonly number[]): number {
  if (!Number.isFinite(value) || value <= standards[0]) {
    return standards[0];
  }
  const last = standards[standards.length - 1];
  if (value >= last) {
    return last;
  }

  const logVal = Math.log2(value);
  let best = standards[0];
  let bestDiff = Math.abs(logVal - Math.log2(best));

  for (let i = 1; i < standards.length; i++) {
    const candidate = standards[i];
    const diff = Math.abs(logVal - Math.log2(candidate));
    if (diff < bestDiff) {
      best = candidate;
      bestDiff = diff;
    }
  }
  return best;
}

/**
 * 指定値以上で最小の標準F値を返す（露出オーバー回避で絞る用途）。
 */
function snapApertureCeil(minRequiredF: number, minF: number, maxF: number): number {
  const upperBound = Math.max(minF, maxF);
  const effectiveMin = Math.max(minF, minRequiredF);

  for (const f of STANDARD_APERTURES) {
    if (f >= effectiveMin && f <= upperBound) {
      return f;
    }
  }

  // 標準F値の上限を超える場合はレンズの最小絞りにクランプして最も近い標準値へ
  const clamped = Math.min(upperBound, Math.max(minF, effectiveMin));
  return snapToNearestLog(clamped, STANDARD_APERTURES);
}

export function formatAperture(aperture: number): string {
  return aperture >= 10 ? `F${Math.round(aperture)}` : `F${aperture.toFixed(1)}`;
}

export function formatShutterSpeed(denom: number): string {
  return `1/${denom}s`;
}

function buildSuggestedSettings(
  aperture: number,
  shutterSpeedDenom: number,
  iso: number
): SuggestedSettings {
  const snappedSS = snapToNearestLog(
    Math.min(MAX_MECH_SHUTTER_DENOM, Math.max(15, shutterSpeedDenom)),
    STANDARD_SS_DENOMS
  );
  const snappedIso = snapToNearestLog(iso, STANDARD_ISOS);

  return {
    aperture,
    shutterSpeedDenom: snappedSS,
    shutterSpeedLabel: formatShutterSpeed(snappedSS),
    iso: snappedIso,
  };
}

/**
 * 環境光条件 × レンズ × シーンから、撮影適性と推奨カメラ設定を判定する純粋関数。
 */
export function evaluateLensForCondition(
  condition: Pick<HourlyLightCondition, 'estimatedEV' | 'isRainOrSnow'>,
  lens: LensProfile,
  scene: SceneType
): CellEvaluation {
  const preset = SCENE_PRESETS[scene];
  const minF = Math.max(0.95, lens.minF);
  const maxF = Math.max(minF, lens.maxF || 16);
  const isRainWarning = condition.isRainOrSnow;

  // 1. 実効目標SS分母の決定
  const handheldSS = lens.hasIS ? lens.focalLength / 2 : lens.focalLength;
  let targetSS: number;
  if (scene === 'action') {
    targetSS = preset.baseSS;
  } else if (scene === 'night' && lens.hasIS) {
    targetSS = Math.max(15, handheldSS);
  } else {
    targetSS = Math.max(preset.baseSS, handheldSS);
  }

  const evPower = Math.pow(2, condition.estimatedEV);

  // 2. 必要ISOの計算（開放F値 N = lens.minF 基準）
  const requiredISO = (100 * (minF * minF)) / ((1 / targetSS) * evPower);

  // 3. 明るすぎ（露出オーバー）チェック
  const maxEvAtWideOpen = Math.log2((minF * minF) / (1 / MAX_MECH_SHUTTER_DENOM));
  if (condition.estimatedEV > maxEvAtWideOpen + 0.3) {
    // ISO 100, SS 1/4000s に収めるための最小必要F値
    const minApertureFor4000 = Math.sqrt(evPower / MAX_MECH_SHUTTER_DENOM);

    if (preset.preferWideOpen) {
      const stoppedAperture = snapApertureCeil(minApertureFor4000, minF, maxF);
      const properSSAtStopped = Math.min(
        MAX_MECH_SHUTTER_DENOM,
        evPower / (stoppedAperture * stoppedAperture)
      );
      const suggestedSettings = buildSuggestedSettings(stoppedAperture, properSSAtStopped, 100);
      return {
        rating: 'tough',
        reasonCode: 'OVEREXPOSED_ND_NEEDED',
        suggestedSettings,
        shortTip: `開放だと白飛び注意。${formatAperture(stoppedAperture)}まで絞るかNDフィルター推奨`,
        isRainWarning,
      };
    }

    // preferWideOpen === false: 適正露出かつ描写のキレが出るF値（目安SS 1/1000s前後）へ絞る
    const comfortSS = Math.min(2000, Math.max(targetSS, 1000));
    const idealAperture = Math.sqrt(evPower / comfortSS);
    const boundedIdeal = Math.min(maxF, Math.max(minApertureFor4000, idealAperture));
    let stoppedAperture = snapToNearestLog(boundedIdeal, STANDARD_APERTURES);

    // 丸め後に 1/4000s を超えて白飛びする場合は切り上げで絞る
    if (evPower / (stoppedAperture * stoppedAperture) > MAX_MECH_SHUTTER_DENOM * 1.25) {
      stoppedAperture = snapApertureCeil(minApertureFor4000, minF, maxF);
    }
    stoppedAperture = Math.min(maxF, Math.max(minF, stoppedAperture));

    const properSS = Math.min(MAX_MECH_SHUTTER_DENOM, evPower / (stoppedAperture * stoppedAperture));
    const suggestedSettings = buildSuggestedSettings(stoppedAperture, properSS, 100);

    return {
      rating: 'optimal',
      reasonCode: 'STOPPED_DOWN_OK',
      suggestedSettings,
      shortTip: `光量十分。${formatAperture(stoppedAperture)}前後に絞るとキレのある描写に`,
      isRainWarning,
    };
  }

  // 4. 適正〜暗すぎチェック
  const snappedWideAperture = snapToNearestLog(minF, STANDARD_APERTURES);
  const displayWideAperture =
    Math.abs(snappedWideAperture - minF) <= 0.15 ? snappedWideAperture : Math.round(minF * 10) / 10;

  if (requiredISO < 100) {
    const idealSS = Math.min(MAX_MECH_SHUTTER_DENOM, evPower / (minF * minF));
    const suggestedSettings = buildSuggestedSettings(displayWideAperture, idealSS, 100);
    return {
      rating: 'optimal',
      reasonCode: 'IDEAL',
      suggestedSettings,
      shortTip: '画質ベスト・手ブレ安心の好条件',
      isRainWarning,
    };
  }

  if (requiredISO <= preset.optimalMaxIso) {
    const suggestedSettings = buildSuggestedSettings(displayWideAperture, targetSS, requiredISO);
    return {
      rating: 'optimal',
      reasonCode: 'IDEAL',
      suggestedSettings,
      shortTip: '画質ベスト・手ブレ安心の好条件',
      isRainWarning,
    };
  }

  if (requiredISO <= preset.usableMaxIso) {
    const suggestedSettings = buildSuggestedSettings(displayWideAperture, targetSS, requiredISO);
    return {
      rating: 'usable',
      reasonCode: 'HIGH_ISO_WARN',
      suggestedSettings,
      shortTip: `やや高ISO（ISO ${suggestedSettings.iso}前後）になるが実用圏内`,
      isRainWarning,
    };
  }

  const suggestedSettings = buildSuggestedSettings(displayWideAperture, targetSS, requiredISO);
  return {
    rating: 'tough',
    reasonCode: 'SHUTTER_SPEED_SLOW',
    suggestedSettings,
    shortTip: '光量不足。ノイズ増や手ブレに注意（三脚・明るいレンズ推奨）',
    isRainWarning,
  };
}
