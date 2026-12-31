'use client';

import {
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  Snowflake,
  Sun,
} from 'lucide-react';
import { getWeatherInfo } from '@/lib/weather-utils';

interface WeatherIconProps {
  weatherCode: number;
  className?: string;
}

export function WeatherIcon({ weatherCode, className = 'h-4 w-4' }: WeatherIconProps) {
  const { category, label } = getWeatherInfo(weatherCode);

  switch (category) {
    case 'clear':
      return <Sun className={`${className} text-amber-500`} aria-label={label} />;
    case 'partly-cloudy':
      return <CloudSun className={`${className} text-amber-400`} aria-label={label} />;
    case 'cloudy':
      return <Cloud className={`${className} text-slate-400`} aria-label={label} />;
    case 'fog':
      return <CloudFog className={`${className} text-slate-400`} aria-label={label} />;
    case 'rain':
      return <CloudRain className={`${className} text-sky-500`} aria-label={label} />;
    case 'snow':
      return <Snowflake className={`${className} text-cyan-500`} aria-label={label} />;
    case 'storm':
      return <CloudLightning className={`${className} text-indigo-500`} aria-label={label} />;
  }
}
