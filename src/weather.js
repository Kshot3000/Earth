// Live weather from Open-Meteo, turned into the few numbers the renderer needs.
import { wrapLon } from './geo.js';
const FIELDS = 'temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,rain,showers,snowfall,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,visibility,snow_depth';
export const CODES = { 0: 'Clear', 1: 'Mostly clear', 2: 'Partly cloudy', 3: 'Overcast', 45: 'Fog', 48: 'Freezing fog', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Heavy drizzle', 56: 'Freezing drizzle', 57: 'Freezing drizzle', 61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 66: 'Freezing rain', 67: 'Freezing rain', 71: 'Light snow', 73: 'Snow', 75: 'Heavy snow', 77: 'Snow grains', 80: 'Light showers', 81: 'Showers', 82: 'Heavy showers', 85: 'Snow showers', 86: 'Heavy snow showers', 95: 'Thunderstorm', 96: 'Thunderstorm with hail', 99: 'Thunderstorm with hail' };

/** Open-Meteo "current" block -> scene settings. */
export function toScene(c) {
  const code = c.weather_code ?? 1, snowing = (code >= 71 && code <= 77) || code === 85 || code === 86, raining = (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95, heavy = [55, 65, 67, 75, 82, 86, 95, 96, 99].includes(code) ? 1 : [53, 63, 66, 73, 81].includes(code) ? 0.6 : 0.3, a = ((c.wind_direction_10m || 0) * Math.PI) / 180, w = (c.wind_speed_10m || 0) / 3.6;
  let vis = c.visibility ?? 20000; if (code === 45 || code === 48) vis = Math.min(vis, 900); if (snowing) vis = Math.min(vis, 5200 - heavy * 4000); if (raining) vis = Math.min(vis, 14000 - heavy * 8000);
  return { code, label: CODES[code] || 'Fair', temp: c.temperature_2m, feels: c.apparent_temperature, cloud: Math.max((c.cloud_cover ?? 30) / 100, snowing || raining ? 0.85 : 0), visibility: Math.max(150, vis), rain: raining ? heavy : 0, snow: snowing ? heavy : 0, storm: code >= 95 ? 1 : 0, wet: raining ? 0.5 + heavy * 0.5 : (c.precipitation || 0) > 0 ? 0.4 : 0, ground: Math.min(1, (c.snow_depth || 0) / 0.06 + (snowing ? heavy * 0.35 : 0)), wind: [-Math.sin(a) * w, Math.cos(a) * w], windKmh: c.wind_speed_10m || 0, windDir: c.wind_direction_10m || 0 };
}
export async function fetchWeather(lon, lat) {
  const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${wrapLon(lon).toFixed(3)}&current=${FIELDS}&timezone=auto`, { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error(`weather ${r.status}`); const j = await r.json(); return { ...toScene(j.current), offset: j.utc_offset_seconds, tz: j.timezone_abbreviation, live: true };
}
/** Used only when the weather service cannot be reached. */
export const fallbackWeather = (lon) => ({ ...toScene({ weather_code: 2, cloud_cover: 40, temperature_2m: null, wind_speed_10m: 10, wind_direction_10m: 270, visibility: 20000 }), offset: Math.round(wrapLon(lon) / 15) * 3600, tz: '', live: false });
export const PRESETS = { clear: { weather_code: 0, cloud_cover: 5, visibility: 40000 }, cloudy: { weather_code: 3, cloud_cover: 95, visibility: 20000 }, rain: { weather_code: 63, cloud_cover: 100, visibility: 9000, precipitation: 2 }, snow: { weather_code: 73, cloud_cover: 100, visibility: 3000, snow_depth: 0.08 }, fog: { weather_code: 45, cloud_cover: 100, visibility: 600 } };
