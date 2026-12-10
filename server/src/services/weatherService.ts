import { env } from '../config/env';

export interface WeatherSample {
  lat: number;
  lng: number;
  precipitationMm: number;
  rainMm: number;
  windSpeedKmh: number;
  weatherCode: number;
  fetchedAt: Date;
  source: 'open-meteo' | 'cached' | 'fallback';
}

const cache = new Map<string, { data: WeatherSample; expiresAt: number }>();
const inFlight = new Map<string, Promise<WeatherSample>>();
const CACHE_TTL_MS = 3 * 60 * 1000;

export async function fetchWeatherForPoint(lat: number, lng: number): Promise<WeatherSample> {
  const key = `${lat.toFixed(2)},${lng.toFixed(2)}`;
  const cached = cache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return { ...cached.data, source: 'cached' };
  }

  const pending = inFlight.get(key);
  if (pending) return pending;

  const task = (async (): Promise<WeatherSample> => {
    try {
      const url = `${env.OPEN_METEO_BASE_URL}?latitude=${lat}&longitude=${lng}&current=precipitation,rain,wind_speed_10m,weather_code&timezone=auto`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);

      if (!res.ok) {
        throw new Error(`Open-Meteo HTTP ${res.status}`);
      }

      const json = (await res.json()) as {
        current?: {
          precipitation?: number;
          rain?: number;
          wind_speed_10m?: number;
          weather_code?: number;
        };
      };

      const sample: WeatherSample = {
        lat,
        lng,
        precipitationMm: Number(json.current?.precipitation ?? 0),
        rainMm: Number(json.current?.rain ?? 0),
        windSpeedKmh: Number(json.current?.wind_speed_10m ?? 0),
        weatherCode: Number(json.current?.weather_code ?? 0),
        fetchedAt: new Date(),
        source: 'open-meteo',
      };

      cache.set(key, { data: sample, expiresAt: Date.now() + CACHE_TTL_MS });
      return sample;
    } catch {
      return {
        lat,
        lng,
        precipitationMm: 0,
        rainMm: 0,
        windSpeedKmh: 12,
        weatherCode: 1,
        fetchedAt: new Date(),
        source: 'fallback',
      };
    } finally {
      inFlight.delete(key);
    }
  })();

  inFlight.set(key, task);
  return task;
}

