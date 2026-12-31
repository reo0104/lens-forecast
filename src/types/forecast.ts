export type SceneType = 'snap' | 'portrait' | 'landscape' | 'action' | 'night';

export type LightPhase = 'day' | 'golden' | 'blue' | 'night';

export type NightLightMode = 'urban' | 'dark';

export type Rating = 'optimal' | 'usable' | 'tough';

export type ReasonCode =
  | 'IDEAL'
  | 'STOPPED_DOWN_OK'
  | 'OVEREXPOSED_ND_NEEDED'
  | 'HIGH_ISO_WARN'
  | 'SHUTTER_SPEED_SLOW';

export interface LocationInfo {
  name: string;
  latitude: number;
  longitude: number;
}

export interface LensProfile {
  id: string;
  name: string; // 例: "35mm F1.8"
  minF: number; // 開放F値 (例: 1.8)
  maxF: number; // 最小絞り (デフォルト: 16)
  focalLength: number; // 焦点距離 mm (手ブレ限界SS計算に使用)
  hasIS: boolean; // 手ブレ補正の有無
  isDefault?: boolean; // デフォルト汎用F値フラグ
}

export interface HourlyWeatherRaw {
  time: string; // "YYYY-MM-DDTHH:00"
  weatherCode: number; // WMO Weather interpretation code
  cloudCover: number; // 0 - 100 (%)
  shortwaveRadiation: number; // W/m²
  precipitation?: number; // mm/h
  precipitationProbability?: number; // 0 - 100 (%)
}

export interface HourlyLightCondition extends HourlyWeatherRaw {
  sunAltitude: number; // 太陽高度 (度, -90 〜 90)
  estimatedEV: number; // 算出EV100値 (小数第1位丸め)
  lightPhase: LightPhase;
  isRainOrSnow: boolean; // weatherCode >= 51 || precipitation > 0
  moonAltitude?: number; // 月高度 (度, -90 〜 90)
  moonFraction?: number; // 月の輝面比 (0.0 〜 1.0)
}

export interface DaySunTimes {
  sunrise: string | null; // "HH:MM"
  sunset: string | null; // "HH:MM"
  goldenMorningEnd: string | null; // "HH:MM"
  goldenEveningStart: string | null; // "HH:MM"
}

export interface SuggestedSettings {
  aperture: number; // 推奨F値 (例: 2.8)
  shutterSpeedDenom: number; // SSの分母 (例: 500 -> "1/500")
  shutterSpeedLabel: string; // 表示用 (例: "1/500s")
  iso: number; // 推奨ISO (例: 400)
}

export interface CellEvaluation {
  rating: Rating;
  reasonCode: ReasonCode;
  suggestedSettings: SuggestedSettings;
  shortTip: string;
  isRainWarning: boolean;
}

export interface ForecastApiResponse {
  timezone: string;
  utcOffsetSeconds: number;
  fetchedAt?: string;
  hourly: HourlyWeatherRaw[];
}

export interface GeocodeResult {
  name: string;
  admin1?: string;
  country: string;
  latitude: number;
  longitude: number;
  population?: number;
  featureCode?: string;
}

export interface GeocodeApiResponse {
  results: GeocodeResult[];
}

export interface ScenePreset {
  type: SceneType;
  label: string;
  shortLabel: string;
  description: string;
  baseSS: number;
  optimalMaxIso: number;
  usableMaxIso: number;
  preferWideOpen: boolean;
}

export interface LensScoreSummary {
  lens: LensProfile;
  score: number;
  maxPossibleScore: number;
  optimalCount: number;
  usableCount: number;
  toughCount: number;
}

export interface TodaySummary {
  recommendedLens: LensProfile | null;
  message: string;
  minEV: number | null;
  maxEV: number | null;
  hasRain: boolean;
  maxPrecipitation: number;
  dominantWeatherCode: number;
  dominantWeatherLabel: string;
  rankings: LensScoreSummary[];
}
