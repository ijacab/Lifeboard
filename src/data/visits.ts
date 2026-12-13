/**
 * Neighbours dropping by: a few times a day, between 9am and 9pm, one of the flats in your
 * neighbourhoods "visits" for about forty minutes. Worked out from the date alone, so every
 * device in the home agrees, and a visit doesn't flicker on and off as the page re-renders.
 */
import { dayKey } from "./dates";

export const VISITS_A_DAY = 3;
export const VISIT_MINUTES = 40;
const FIRST = 9 * 60;
const LAST = 21 * 60 - VISIT_MINUTES;

function seeded(text: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  let s = h >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

export interface Visit {
  /** Minutes after midnight. */
  start: number;
  /** Which of the day's visitors (an index into the flats, by id). */
  pick: number;
}

/** The day's visits, in order, none overlapping. */
export function visitsOn(day: string): Visit[] {
  const rnd = seeded(`visits|${day}`);
  // split the day into equal stretches and put one visit somewhere in each
  const span = (LAST - FIRST) / VISITS_A_DAY;
  return Array.from({ length: VISITS_A_DAY }, (_, i) => ({
    start: Math.round(FIRST + i * span + rnd() * (span - VISIT_MINUTES)),
    pick: Math.floor(rnd() * 1e6),
  }));
}

/** Who's visiting right now, if anyone: one of `flats` (sorted by id, so devices agree). */
export function visitorAt<T extends { id: string }>(now: Date, flats: T[]): T | null {
  if (!flats.length) return null;
  const minute = now.getHours() * 60 + now.getMinutes();
  const visit = visitsOn(dayKey(now)).find((v) => minute >= v.start && minute < v.start + VISIT_MINUTES);
  if (!visit) return null;
  const sorted = [...flats].sort((a, b) => a.id.localeCompare(b.id));
  return sorted[visit.pick % sorted.length];
}
