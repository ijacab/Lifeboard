import type { Sky } from "./weather";
import { mix } from "./color";

export type Phase = "night" | "dawn" | "day" | "golden" | "dusk";

const MIN = 60 * 1000;

/** Which part of the day it is, from today's sunrise and sunset (epoch ms). */
export function phaseAt(now: number, sunrise: number, sunset: number): Phase {
  if (now < sunrise - 45 * MIN) return "night";
  if (now < sunrise + 30 * MIN) return "dawn";
  if (now < sunset - 75 * MIN) return "day";
  if (now < sunset - 10 * MIN) return "golden";
  if (now < sunset + 45 * MIN) return "dusk";
  return "night";
}

/** How far the sun is through its day, 0 at sunrise, 1 at sunset. Outside daylight it is clamped. */
export function sunProgress(now: number, sunrise: number, sunset: number): number {
  return Math.min(1, Math.max(0, (now - sunrise) / (sunset - sunrise)));
}

/** Fallback when there is no forecast: 07:00 to 18:00 local. */
export function defaultSun(now: Date): { sunrise: number; sunset: number } {
  const d = new Date(now);
  d.setHours(7, 0, 0, 0);
  const sunrise = d.getTime();
  d.setHours(18, 0, 0, 0);
  return { sunrise, sunset: d.getTime() };
}

const GLOOMY: Sky[] = ["cloudy", "fog", "drizzle", "rain", "snow", "storm"];

/** 0 is full daylight, 1 is a moonless night. */
export function darkness(phase: Phase, sky: Sky): number {
  const base = { day: 0, golden: 0.12, dawn: 0.4, dusk: 0.5, night: 0.78 }[phase];
  const gloom = sky === "storm" ? 0.22 : GLOOMY.includes(sky) ? 0.12 : 0;
  return Math.min(0.9, base + gloom);
}

/** Lamps come on in the dark and on grey, wet days. */
export function lampsAuto(phase: Phase, sky: Sky): boolean {
  if (phase === "night" || phase === "dusk" || phase === "dawn") return true;
  return sky === "storm" || sky === "rain" || sky === "fog" || sky === "drizzle" || sky === "snow";
}

export interface SkyPaint {
  top: string;
  bottom: string;
  hillFar: string;
  hillNear: string;
  /** Distant mountain ridges behind the city. */
  mountain: string;
  /** City towers far off (hazy) and close by. */
  cityFar: string;
  cityNear: string;
  /** How lit the city's windows are, 0 by day to 1 at night. */
  lights: number;
  stars: boolean;
}

const BASE: Record<Phase, { top: string; bottom: string }> = {
  night: { top: "#121734", bottom: "#26305A" },
  dawn: { top: "#3D4A7A", bottom: "#F0C2A8" },
  day: { top: "#7FB2D9", bottom: "#D3E6EC" },
  golden: { top: "#8E9CC9", bottom: "#FFD59A" },
  dusk: { top: "#2E3466", bottom: "#B48AB0" },
};

export function skyPaint(phase: Phase, sky: Sky): SkyPaint {
  const b = BASE[phase];
  const dark = darkness(phase, sky);
  const grey = sky === "snow" ? "#C4CAD6" : sky === "storm" ? "#4A5064" : "#8A93A6";
  const greyAmt = { clear: 0, partly: 0.12, cloudy: 0.45, fog: 0.6, drizzle: 0.45, rain: 0.55, snow: 0.5, storm: 0.7 }[sky];
  const nightGrey = mix(grey, "#1B2140", dark);
  return {
    top: mix(b.top, nightGrey, greyAmt),
    bottom: mix(b.bottom, nightGrey, greyAmt * 0.8),
    hillFar: mix("#9DB5A0", "#2A3A58", dark),
    hillNear: mix("#7FA083", "#1F2C45", dark),
    mountain: mix(mix("#8C9BB4", "#243052", dark), mix(b.bottom, nightGrey, greyAmt * 0.8), 0.35 + greyAmt * 0.3),
    cityFar: mix(mix("#A3ADBF", "#1D2541", dark), mix(b.bottom, nightGrey, greyAmt * 0.8), 0.4 + greyAmt * 0.3),
    cityNear: mix(mix("#6F7A8F", "#151A30", dark), mix(b.bottom, nightGrey, greyAmt * 0.8), 0.12 + greyAmt * 0.25),
    lights: Math.min(1, Math.max(0, (dark - 0.25) / 0.5)),
    stars: phase === "night" && (sky === "clear" || sky === "partly"),
  };
}
