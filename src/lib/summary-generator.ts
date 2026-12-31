import type {
  HourlyLightCondition,
  LensProfile,
  LensScoreSummary,
  Rating,
  SceneType,
  TodaySummary,
} from '@/types/forecast';
import { SCENE_PRESETS } from '@/lib/presets';
import { evaluateLensForCondition } from '@/lib/lens-evaluator';
import { getWeatherInfo } from '@/lib/weather-utils';

const RATING_SCORES: Record<Rating, number> = {
  optimal: 2,
  usable: 1,
  tough: 0,
};

function extractHour(timeStr: string): number {
  const match = /T(\d{2}):/.exec(timeStr);
  return match ? Number(match[1]) : -1;
}

/**
 * 選択日の対象時間帯（通常 06:00〜21:00、夜景シーンは 18:00〜23:00）から
 * 各レンズの総合適性スコアを集計し、「今日の持ち出しおすすめ」サマリーを生成する。
 */
export function generateTodaySummary(
  dayConditions: HourlyLightCondition[],
  lenses: LensProfile[],
  scene: SceneType
): TodaySummary {
  const startHour = scene === 'night' ? 18 : 6;
  const endHour = scene === 'night' ? 23 : 21;

  const targetConditions = dayConditions.filter((c) => {
    const h = extractHour(c.time);
    return h >= startHour && h <= endHour;
  });

  if (targetConditions.length === 0 || lenses.length === 0) {
    return {
      recommendedLens: null,
      message: '予報データを取得するとおすすめレンズを表示します。',
      minEV: null,
      maxEV: null,
      hasRain: false,
      maxPrecipitation: 0,
      dominantWeatherCode: 0,
      dominantWeatherLabel: '--',
      rankings: [],
    };
  }

  let minEV = Infinity;
  let maxEV = -Infinity;
  let hasRain = false;
  let maxPrecipitation = 0;
  const weatherLabelCount = new Map<string, { count: number; code: number }>();

  for (const condition of targetConditions) {
    if (condition.estimatedEV < minEV) minEV = condition.estimatedEV;
    if (condition.estimatedEV > maxEV) maxEV = condition.estimatedEV;
    if (condition.isRainOrSnow) hasRain = true;
    if ((condition.precipitation ?? 0) > maxPrecipitation) {
      maxPrecipitation = condition.precipitation ?? 0;
    }

    const label = getWeatherInfo(condition.weatherCode).label;
    const prev = weatherLabelCount.get(label);
    if (prev) {
      prev.count += 1;
    } else {
      weatherLabelCount.set(label, { count: 1, code: condition.weatherCode });
    }
  }

  let dominantWeatherLabel = '晴れ';
  let dominantWeatherCode = 0;
  let topCount = -1;
  for (const [label, info] of weatherLabelCount.entries()) {
    if (info.count > topCount) {
      topCount = info.count;
      dominantWeatherLabel = label;
      dominantWeatherCode = info.code;
    }
  }

  const maxPossibleScore = targetConditions.length * 2;
  const rankings: LensScoreSummary[] = lenses.map((lens) => {
    let score = 0;
    let optimalCount = 0;
    let usableCount = 0;
    let toughCount = 0;

    for (const condition of targetConditions) {
      const evaluation = evaluateLensForCondition(condition, lens, scene);
      score += RATING_SCORES[evaluation.rating];
      if (evaluation.rating === 'optimal') optimalCount++;
      else if (evaluation.rating === 'usable') usableCount++;
      else toughCount++;
    }

    return {
      lens,
      score,
      maxPossibleScore,
      optimalCount,
      usableCount,
      toughCount,
    };
  });

  rankings.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.optimalCount !== a.optimalCount) return b.optimalCount - a.optimalCount;
    return a.lens.minF - b.lens.minF;
  });

  const best = rankings[0];
  const preset = SCENE_PRESETS[scene];
  const timeRangeLabel = scene === 'night' ? '18〜23時' : '6〜21時';
  const ratio = best.maxPossibleScore > 0 ? best.score / best.maxPossibleScore : 0;

  let baseMessage: string;
  if (ratio >= 0.75) {
    baseMessage = `${preset.shortLabel}（${timeRangeLabel}）は「${best.lens.name}」が最有力。多くの時間帯で◎評価です。`;
  } else if (ratio >= 0.45) {
    baseMessage = `${preset.shortLabel}（${timeRangeLabel}）は「${best.lens.name}」がバランス良好。時間帯により設定調整を。`;
  } else {
    baseMessage = `${preset.shortLabel}（${timeRangeLabel}）は厳しい光条件。「${best.lens.name}」＋三脚やND検討がおすすめ。`;
  }

  const message = hasRain ? `${baseMessage} ※雨予報あり・防塵防滴に注意` : baseMessage;

  return {
    recommendedLens: best.lens,
    message,
    minEV,
    maxEV,
    hasRain,
    maxPrecipitation: Math.round(maxPrecipitation * 10) / 10,
    dominantWeatherCode,
    dominantWeatherLabel,
    rankings,
  };
}
