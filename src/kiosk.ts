import { useCallback, useEffect, useRef, useState } from "react";

/*
 * For a screen that hangs in a hallway and is mostly glanced at: hide the controls when nobody
 * is touching it, move everything a few pixels now and then so nothing burns into the panel,
 * and dim it late at night.
 */

/** How long without a touch before the controls fade. */
export const IDLE_MS = 20_000;
/** How long a touch keeps a dimmed screen bright. */
export const WAKE_MS = 60_000;
/** Largest drift, in CSS pixels, either way. */
export const DRIFT_PX = 6;
/** One full figure-of-eight takes this long. */
const DRIFT_PERIOD_MS = 2 * 60 * 60 * 1000;

/** Where the whole screen sits at a moment: a slow figure-of-eight within ±DRIFT_PX. */
export function driftAt(when: Date): { x: number; y: number } {
  const a = ((when.getTime() % DRIFT_PERIOD_MS) / DRIFT_PERIOD_MS) * Math.PI * 2;
  return { x: Math.round(Math.sin(a) * DRIFT_PX), y: Math.round(Math.sin(2 * a) * DRIFT_PX * 0.5) };
}

/** Minutes after midnight of an "HH:MM" time, or undefined if it isn't one. */
export function minutesOf(hhmm: string): number | undefined {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
  if (!m) return undefined;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h < 24 && min < 60 ? h * 60 + min : undefined;
}

/** Whether the screen should be dimmed at a moment, for quiet hours that may run past midnight. */
export function dimmedAt(when: Date, from: string, to: string): boolean {
  const a = minutesOf(from);
  const b = minutesOf(to);
  if (a === undefined || b === undefined || a === b) return false;
  const t = when.getHours() * 60 + when.getMinutes();
  return a < b ? t >= a && t < b : t >= a || t < b;
}

/** Whether a touch should only wake the screen (and not also press what is under it). */
export function wakeOnly(idle: boolean, dimmed: boolean): boolean {
  return idle || dimmed;
}

/**
 * Tracks whether the screen has been left alone. `idle` turns true after `ms` without a pointer
 * or key; `touchedAt` is when it was last touched. Call `poke` for a touch the app handles itself.
 */
export function useIdle(enabled: boolean, ms = IDLE_MS): { idle: boolean; touchedAt: number; poke: () => void } {
  const [idle, setIdle] = useState(false);
  // Nobody has touched it yet: a screen that starts up during quiet hours starts dimmed.
  const [touchedAt, setTouchedAt] = useState(0);
  const timer = useRef<number | undefined>(undefined);
  const restart = useCallback(() => {
    window.clearTimeout(timer.current);
    if (enabled) timer.current = window.setTimeout(() => setIdle(true), ms);
  }, [enabled, ms]);
  const poke = useCallback(() => {
    setIdle(false);
    setTouchedAt(Date.now());
    restart();
  }, [restart]);
  useEffect(() => {
    if (!enabled) {
      setIdle(false);
      return;
    }
    restart();
    const events = ["pointerdown", "keydown", "wheel"] as const;
    events.forEach((e) => window.addEventListener(e, poke, { passive: true }));
    return () => {
      window.clearTimeout(timer.current);
      events.forEach((e) => window.removeEventListener(e, poke));
    };
  }, [enabled, poke, restart]);
  return { idle, touchedAt, poke };
}

/** Kiosk and low-power switches from the address: `?kiosk=1`, `?lowpower=1` (or `=0` to force off). */
export function readKioskFlags(search: string): { kiosk?: boolean; lowPower?: boolean } {
  const q = new URLSearchParams(search);
  const flag = (k: string) => (q.has(k) ? q.get(k) !== "0" : undefined);
  return { kiosk: flag("kiosk"), lowPower: flag("lowpower") };
}

/** `?view=list` or `?view=house`: this page shows the plain list or the house, whatever the setting. */
export function viewFromSearch(search: string): "list" | "house" | undefined {
  const v = new URLSearchParams(search).get("view");
  return v === "list" || v === "house" ? v : undefined;
}
