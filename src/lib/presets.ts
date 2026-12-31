import type { LensProfile, LocationInfo, ScenePreset, SceneType } from '@/types/forecast';

export const SCENE_PRESETS: Record<SceneType, ScenePreset> = {
  snap: {
    type: 'snap',
    label: 'スナップ',
    shortLabel: 'スナップ',
    description: '街歩き・日常スナップ（絞ってキレ良く）',
    baseSS: 125,
    optimalMaxIso: 800,
    usableMaxIso: 3200,
    preferWideOpen: false,
  },
  portrait: {
    type: 'portrait',
    label: 'ポートレート',
    shortLabel: 'ポートレート',
    description: '開放ボケ重視（白飛び・ND必要性を判定）',
    baseSS: 250,
    optimalMaxIso: 400,
    usableMaxIso: 1600,
    preferWideOpen: true,
  },
  landscape: {
    type: 'landscape',
    label: '風景',
    shortLabel: '風景',
    description: '低ISO・解像感重視の風景撮影',
    baseSS: 60,
    optimalMaxIso: 400,
    usableMaxIso: 1600,
    preferWideOpen: false,
  },
  action: {
    type: 'action',
    label: '動体',
    shortLabel: '動体',
    description: '高速SS（1/1000s）で被写体ブレを止める',
    baseSS: 1000,
    optimalMaxIso: 1600,
    usableMaxIso: 6400,
    preferWideOpen: false,
  },
  night: {
    type: 'night',
    label: '夜景手持ち',
    shortLabel: '夜景',
    description: '暗所での手持ち撮影（開放・手ブレ補正重視）',
    baseSS: 30,
    optimalMaxIso: 3200,
    usableMaxIso: 12800,
    preferWideOpen: true,
  },
};

export const SCENE_ORDER: SceneType[] = [
  'snap',
  'portrait',
  'landscape',
  'action',
  'night',
];

export const DEFAULT_LENSES: LensProfile[] = [
  {
    id: 'default-f14',
    name: 'F1.4',
    minF: 1.4,
    maxF: 16,
    focalLength: 50,
    hasIS: false,
    isDefault: true,
  },
  {
    id: 'default-f20',
    name: 'F2.0',
    minF: 2.0,
    maxF: 16,
    focalLength: 35,
    hasIS: false,
    isDefault: true,
  },
  {
    id: 'default-f28',
    name: 'F2.8',
    minF: 2.8,
    maxF: 16,
    focalLength: 50,
    hasIS: true,
    isDefault: true,
  },
  {
    id: 'default-f40',
    name: 'F4.0',
    minF: 4.0,
    maxF: 16,
    focalLength: 70,
    hasIS: true,
    isDefault: true,
  },
  {
    id: 'default-f56',
    name: 'F5.6',
    minF: 5.6,
    maxF: 16,
    focalLength: 100,
    hasIS: true,
    isDefault: true,
  },
];

export const DEFAULT_LOCATION: LocationInfo = {
  name: '東京駅',
  latitude: 35.6812,
  longitude: 139.7671,
};

export const STANDARD_ISOS = [100, 200, 400, 800, 1600, 3200, 6400, 12800, 25600] as const;

export const STANDARD_SS_DENOMS = [15, 30, 60, 125, 250, 500, 1000, 2000, 4000] as const;

export const STANDARD_APERTURES = [1.4, 1.8, 2.0, 2.8, 4.0, 5.6, 8.0, 11, 16] as const;

export const MAX_MECH_SHUTTER_DENOM = 4000;

export const STORAGE_KEY_MY_LENSES = 'lens_forecast_my_lenses';
export const STORAGE_KEY_LAST_LOCATION = 'lens_forecast_last_location';
