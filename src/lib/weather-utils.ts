export type WeatherCategory = 'clear' | 'partly-cloudy' | 'cloudy' | 'fog' | 'rain' | 'snow' | 'storm';

export interface WeatherInfo {
  label: string;
  category: WeatherCategory;
}

/**
 * WMO Weather interpretation code (WW) を日本語ラベルとアイコンカテゴリに変換する。
 */
export function getWeatherInfo(code: number): WeatherInfo {
  if (code === 0) {
    return { label: '快晴', category: 'clear' };
  }
  if (code === 1) {
    return { label: '晴れ', category: 'clear' };
  }
  if (code === 2) {
    return { label: '薄曇り', category: 'partly-cloudy' };
  }
  if (code === 3) {
    return { label: '曇り', category: 'cloudy' };
  }
  if (code === 45 || code === 48) {
    return { label: '霧', category: 'fog' };
  }
  if (code >= 51 && code <= 57) {
    return { label: '霧雨', category: 'rain' };
  }
  if (code >= 61 && code <= 67) {
    return { label: '雨', category: 'rain' };
  }
  if (code >= 71 && code <= 77) {
    return { label: '雪', category: 'snow' };
  }
  if (code >= 80 && code <= 82) {
    return { label: 'にわか雨', category: 'rain' };
  }
  if (code === 85 || code === 86) {
    return { label: 'にわか雪', category: 'snow' };
  }
  if (code >= 95) {
    return { label: '雷雨', category: 'storm' };
  }
  return { label: '曇り', category: 'cloudy' };
}
