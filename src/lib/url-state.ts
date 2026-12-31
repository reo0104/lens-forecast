import type { LocationInfo, NightLightMode, SceneType } from '@/types/forecast';

const VALID_SCENES = new Set<SceneType>(['snap', 'portrait', 'landscape', 'action', 'night']);
const VALID_NIGHT_MODES = new Set<NightLightMode>(['urban', 'dark']);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export interface ParsedUrlState {
  location: LocationInfo | null;
  date: string | null;
  scene: SceneType | null;
  nightMode: NightLightMode | null;
}

export function parseUrlState(search: string): ParsedUrlState {
  const params = new URLSearchParams(search);

  const latStr = params.get('lat');
  const lonStr = params.get('lon');
  let location: LocationInfo | null = null;
  if (latStr !== null && lonStr !== null && latStr.trim() !== '' && lonStr.trim() !== '') {
    const lat = Number(latStr);
    const lon = Number(lonStr);
    if (
      Number.isFinite(lat) &&
      lat >= -90 &&
      lat <= 90 &&
      Number.isFinite(lon) &&
      lon >= -180 &&
      lon <= 180
    ) {
      const rawName = params.get('name')?.trim();
      location = {
        name: rawName && rawName.length > 0 ? rawName : `地点 (${lat.toFixed(2)}, ${lon.toFixed(2)})`,
        latitude: Math.round(lat * 10000) / 10000,
        longitude: Math.round(lon * 10000) / 10000,
      };
    }
  }

  const rawDate = params.get('date')?.trim() ?? '';
  const date = DATE_RE.test(rawDate) ? rawDate : null;

  const rawScene = params.get('scene')?.trim() as SceneType | undefined;
  const scene = rawScene && VALID_SCENES.has(rawScene) ? rawScene : null;

  const rawNight = params.get('night')?.trim() as NightLightMode | undefined;
  const nightMode = rawNight && VALID_NIGHT_MODES.has(rawNight) ? rawNight : null;

  return { location, date, scene, nightMode };
}

export interface BuildUrlParams {
  location: LocationInfo;
  date?: string | null;
  scene: SceneType;
  nightMode?: NightLightMode;
}

export function buildUrlSearch({ location, date, scene, nightMode }: BuildUrlParams): string {
  const params = new URLSearchParams();
  params.set('lat', String(Math.round(location.latitude * 10000) / 10000));
  params.set('lon', String(Math.round(location.longitude * 10000) / 10000));
  params.set('name', location.name);
  if (date && DATE_RE.test(date)) {
    params.set('date', date);
  }
  params.set('scene', scene);
  if (nightMode && nightMode !== 'urban') {
    params.set('night', nightMode);
  }
  return `?${params.toString()}`;
}
