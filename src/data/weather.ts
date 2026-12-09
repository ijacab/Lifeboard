import type { Place } from "./types";

export type Sky = "clear" | "partly" | "cloudy" | "fog" | "drizzle" | "rain" | "snow" | "storm";

export const SKY_WORDS: Record<Sky, string> = {
  clear: "Clear",
  partly: "Partly cloudy",
  cloudy: "Cloudy",
  fog: "Foggy",
  drizzle: "Drizzle",
  rain: "Rain",
  snow: "Snow",
  storm: "Thunderstorm",
};

/** WMO weather interpretation codes, as Open-Meteo returns them. */
export function wmoToSky(code: number): Sky {
  if (code === 0 || code === 1) return "clear";
  if (code === 2) return "partly";
  if (code === 3) return "cloudy";
  if (code === 45 || code === 48) return "fog";
  if (code >= 51 && code <= 57) return "drizzle";
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if (code >= 95) return "storm";
  return "cloudy";
}

/** Where the weather is from until another town is chosen. */
export const DEFAULT_PLACE: Place = { name: "Melbourne", detail: "Victoria, Australia", lat: -37.814, lon: 144.963 };

export interface HourSlot {
  at: number;
  temp: number;
  sky: Sky;
  rainChance: number;
  /** Added later: older cached forecasts don't have these. */
  feels?: number;
  humidity?: number;
  uv?: number;
}

export interface DaySlot {
  date: string;
  max: number;
  min: number;
  sky: Sky;
  rainChance: number;
  sunrise: number;
  sunset: number;
  uvMax?: number;
  /** Millimetres. */
  rainSum?: number;
  feelsMax?: number;
  feelsMin?: number;
  /** km/h */
  windMax?: number;
}

export interface Weather {
  fetchedAt: number;
  placeName: string;
  lat: number;
  lon: number;
  now: {
    temp: number;
    feels: number;
    sky: Sky;
    humidity: number;
    wind: number;
    windDir: number;
    gusts?: number;
    uv?: number;
  };
  hours: HourSlot[];
  days: DaySlot[];
}

const FORECAST = "https://api.open-meteo.com/v1/forecast";
const GEOCODE = "https://geocoding-api.open-meteo.com/v1/search";

/** Open-Meteo gives local wall-clock times plus an offset. Turn them into epoch ms. */
export function localToEpoch(local: string, offsetSeconds: number): number {
  const [d, t = "00:00"] = local.split("T");
  const [y, mo, da] = d.split("-").map(Number);
  const [h, mi] = t.split(":").map(Number);
  return Date.UTC(y, mo - 1, da, h, mi) - offsetSeconds * 1000;
}

/** "Australia/Sydney" → "Sydney" */
export function placeFromTimezone(tz: string): string {
  const last = tz.split("/").pop() ?? tz;
  return last.replace(/_/g, " ");
}

interface ForecastJson {
  timezone: string;
  utc_offset_seconds: number;
  current: {
    temperature_2m: number;
    apparent_temperature: number;
    relative_humidity_2m: number;
    weather_code: number;
    wind_speed_10m: number;
    wind_direction_10m: number;
    wind_gusts_10m?: number;
    uv_index?: number;
  };
  hourly: {
    time: string[];
    temperature_2m: number[];
    weather_code: number[];
    precipitation_probability: (number | null)[];
    apparent_temperature?: number[];
    relative_humidity_2m?: number[];
    uv_index?: (number | null)[];
  };
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    sunrise: string[];
    sunset: string[];
    precipitation_probability_max: (number | null)[];
    uv_index_max?: (number | null)[];
    precipitation_sum?: (number | null)[];
    apparent_temperature_max?: number[];
    apparent_temperature_min?: number[];
    wind_speed_10m_max?: number[];
  };
}

export function parseForecast(json: ForecastJson, lat: number, lon: number, placeName: string | undefined, now: number): Weather {
  const off = json.utc_offset_seconds;
  // the place's own date, which needn't be this device's
  const today = new Date(now + off * 1000).toISOString().slice(0, 10);
  const hours: HourSlot[] = json.hourly.time
    .map((t, i) => ({
      at: localToEpoch(t, off),
      temp: json.hourly.temperature_2m[i],
      sky: wmoToSky(json.hourly.weather_code[i]),
      rainChance: json.hourly.precipitation_probability[i] ?? 0,
      feels: json.hourly.apparent_temperature?.[i],
      humidity: json.hourly.relative_humidity_2m?.[i],
      uv: json.hourly.uv_index?.[i] ?? undefined,
    }))
    // keep the whole of today, so the day's UV window is known in the afternoon too, and the next 36 hours
    .filter((h, i) => (h.at >= now - 60 * 60 * 1000 || json.hourly.time[i].startsWith(today)) && h.at < now + 36 * 60 * 60 * 1000);
  const days: DaySlot[] = json.daily.time.map((date, i) => ({
    date,
    max: json.daily.temperature_2m_max[i],
    min: json.daily.temperature_2m_min[i],
    sky: wmoToSky(json.daily.weather_code[i]),
    rainChance: json.daily.precipitation_probability_max[i] ?? 0,
    sunrise: localToEpoch(json.daily.sunrise[i], off),
    sunset: localToEpoch(json.daily.sunset[i], off),
    uvMax: json.daily.uv_index_max?.[i] ?? undefined,
    rainSum: json.daily.precipitation_sum?.[i] ?? undefined,
    feelsMax: json.daily.apparent_temperature_max?.[i],
    feelsMin: json.daily.apparent_temperature_min?.[i],
    windMax: json.daily.wind_speed_10m_max?.[i],
  }));
  return {
    fetchedAt: now,
    placeName: placeName ?? placeFromTimezone(json.timezone),
    lat,
    lon,
    now: {
      temp: json.current.temperature_2m,
      feels: json.current.apparent_temperature,
      sky: wmoToSky(json.current.weather_code),
      humidity: json.current.relative_humidity_2m,
      wind: json.current.wind_speed_10m,
      windDir: json.current.wind_direction_10m,
      gusts: json.current.wind_gusts_10m,
      uv: json.current.uv_index,
    },
    hours,
    days,
  };
}

export async function fetchWeather(lat: number, lon: number, placeName?: string): Promise<Weather> {
  const params = new URLSearchParams({
    latitude: lat.toFixed(3),
    longitude: lon.toFixed(3),
    current:
      "temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,uv_index",
    hourly: "temperature_2m,weather_code,precipitation_probability,apparent_temperature,relative_humidity_2m,uv_index",
    daily:
      "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max,uv_index_max,precipitation_sum,apparent_temperature_max,apparent_temperature_min,wind_speed_10m_max",
    timezone: "auto",
    forecast_days: "7",
  });
  const res = await fetch(`${FORECAST}?${params}`);
  if (!res.ok) throw new Error(`Weather service answered ${res.status}`);
  return parseForecast((await res.json()) as ForecastJson, lat, lon, placeName, Date.now());
}

export async function searchPlaces(query: string): Promise<Place[]> {
  const params = new URLSearchParams({ name: query, count: "6", language: "en", format: "json" });
  const res = await fetch(`${GEOCODE}?${params}`);
  if (!res.ok) throw new Error(`Place search answered ${res.status}`);
  const json = (await res.json()) as {
    results?: { name: string; admin1?: string; country?: string; latitude: number; longitude: number }[];
  };
  return (json.results ?? []).map((r) => ({
    name: r.name,
    detail: [r.admin1, r.country].filter(Boolean).join(", "),
    lat: r.latitude,
    lon: r.longitude,
  }));
}

export function toUnit(c: number, unit: "c" | "f"): number {
  return Math.round(unit === "f" ? c * 1.8 + 32 : c);
}

export function compass(deg: number): string {
  const names = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];
  return names[Math.round(((deg % 360) + 360) % 360 / 45) % 8];
}

/** Whether a moment falls between sunset and sunrise, by the forecast's own sun times. */
export function isNightAt(w: Weather, at: number): boolean {
  const day = w.days.find((d) => at >= d.sunrise - 12 * 3600e3 && at < d.sunrise + 12 * 3600e3);
  if (!day) return false;
  return at < day.sunrise || at >= day.sunset;
}
