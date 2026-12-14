import { useEffect, useState } from "react";
import type { Place } from "./types";
import { fetchWeather, type Sky, type Weather } from "./weather";
import { darkness, defaultSun, lampsAuto, phaseAt, type Phase } from "./daylight";
import { dayKey } from "./dates";

const CACHE_KEY = "lifeboard:weather";
const FRESH_MS = 30 * 60 * 1000;

/** Ticks every 30 s so clocks and the sky stay current. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30 * 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export type WeatherStatus =
  | { kind: "loading" }
  | { kind: "ready"; weather: Weather; stale: boolean }
  | { kind: "no-place" }
  | { kind: "error"; message: string; weather?: Weather };

function readCache(): Weather | undefined {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as Weather) : undefined;
  } catch {
    return undefined;
  }
}

function near(w: Weather, lat: number, lon: number): boolean {
  return Math.abs(w.lat - lat) < 0.05 && Math.abs(w.lon - lon) < 0.05;
}

function browserPosition(): Promise<{ lat: number; lon: number }> {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) return reject(new Error("no geolocation"));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lon: p.coords.longitude }),
      reject,
      { maximumAge: 60 * 60 * 1000, timeout: 10000 },
    );
  });
}

export function useWeather(place: Place | undefined): WeatherStatus {
  const [status, setStatus] = useState<WeatherStatus>(() => {
    const cached = readCache();
    return cached ? { kind: "ready", weather: cached, stale: true } : { kind: "loading" };
  });

  useEffect(() => {
    let cancelled = false;

    async function refresh() {
      let lat: number;
      let lon: number;
      let name: string | undefined;
      if (place) {
        ({ lat, lon, name } = { lat: place.lat, lon: place.lon, name: place.name });
      } else {
        try {
          ({ lat, lon } = await browserPosition());
        } catch {
          const cached = readCache();
          if (!cancelled) setStatus(cached ? { kind: "ready", weather: cached, stale: true } : { kind: "no-place" });
          return;
        }
      }
      const cached = readCache();
      if (cached && near(cached, lat, lon) && Date.now() - cached.fetchedAt < FRESH_MS && (!name || cached.placeName === name)) {
        if (!cancelled) setStatus({ kind: "ready", weather: cached, stale: false });
        return;
      }
      try {
        const w = await fetchWeather(lat, lon, name);
        localStorage.setItem(CACHE_KEY, JSON.stringify(w));
        if (!cancelled) setStatus({ kind: "ready", weather: w, stale: false });
      } catch (e) {
        if (!cancelled)
          setStatus({ kind: "error", message: e instanceof Error ? e.message : "Unknown error", weather: cached });
      }
    }

    refresh();
    const id = setInterval(refresh, FRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [place?.lat, place?.lon, place?.name]);

  return status;
}

export interface Ambience {
  now: Date;
  phase: Phase;
  sky: Sky;
  dark: number;
  lampsAuto: boolean;
  sunrise: number;
  sunset: number;
  temp?: number;
  windDir?: number;
}

/** Dev switch: ?weather=snow&time=21:00 forces the scene into any state. */
export function readOverrides(search: string): { sky?: Sky; time?: string; day?: string } {
  const p = new URLSearchParams(search);
  const sky = p.get("weather") as Sky | null;
  const valid: Sky[] = ["clear", "partly", "cloudy", "fog", "drizzle", "rain", "snow", "storm"];
  const time = p.get("time");
  const day = p.get("day");
  return {
    sky: sky && valid.includes(sky) ? sky : undefined,
    time: time && /^\d{1,2}:\d{2}$/.test(time) ? time : undefined,
    day: day && /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : undefined,
  };
}

export function ambience(realNow: Date, weather: Weather | undefined, overrides: { sky?: Sky; time?: string; day?: string }): Ambience {
  const now = new Date(realNow);
  // ?day=YYYY-MM-DD previews another date (the weekly review is for Sunday evenings)
  if (overrides.day) {
    const [y, mo, d] = overrides.day.split("-").map(Number);
    now.setFullYear(y, mo - 1, d);
  }
  if (overrides.time) {
    const [h, m] = overrides.time.split(":").map(Number);
    now.setHours(h, m, 0, 0);
  }
  const today = weather?.days.find((d) => d.date === dayKey(now));
  const sun = today ? { sunrise: today.sunrise, sunset: today.sunset } : defaultSun(now);
  const phase = phaseAt(now.getTime(), sun.sunrise, sun.sunset);
  const sky = overrides.sky ?? weather?.now.sky ?? "partly";
  return {
    now,
    phase,
    sky,
    dark: darkness(phase, sky),
    lampsAuto: lampsAuto(phase, sky),
    sunrise: sun.sunrise,
    sunset: sun.sunset,
    temp: weather?.now.temp,
    windDir: weather?.now.windDir,
  };
}
