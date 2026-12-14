import type { CalEvent } from "./types";
import type { Weather } from "./weather";
import { sunProtection } from "./outlook";
import { dayKey, formatTime, hhmmOf, minutesOf } from "./dates";

/** The choices for "Time to get there", in minutes. */
export const TRAVEL_CHOICES = [10, 15, 20, 30, 45, 60];
export const DEFAULT_TRAVEL = 30;

const MIN = 60e3;
const HOUR = 60 * MIN;
/** How far ahead of an event the card starts talking about leaving. */
const LOOK_AHEAD = 4 * HOUR;
/** From this long before leaving, the line turns into "Time to go". */
const HEADS_UP = 10 * MIN;

export type LeaveStage = "ahead" | "soon" | "go";

export interface LeaveNudge {
  stage: LeaveStage;
  /** The event's title without a "(20 min)" travel note. */
  title: string;
  /** Epoch ms. */
  leaveAt: number;
  startAt: number;
  /** Things to bring, in words: "an umbrella", "sunscreen". */
  take: string[];
  /** The one friendly line the card shows. */
  text: string;
}

const NOTE = /\s*\(\s*(\d{1,3})\s*(?:min(?:ute)?s?)\s*\)\s*$/i;

/** A travel time written into a title: "Dentist (20 min)" → 20. */
export function travelFromTitle(title: string): number | undefined {
  const m = title.match(NOTE);
  const n = m ? Number(m[1]) : 0;
  return n > 0 ? n : undefined;
}

/** The title as it should be read out, without its travel note. */
export function plainTitle(title: string): string {
  return title.replace(NOTE, "").trim() || title;
}

/** "an umbrella, sunscreen and a hat". */
function listOf(items: string[]): string {
  return items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/** What to bring for the hours between two moments, by the forecast. Nothing when the forecast doesn't cover them. */
export function whatToTake(w: Weather | undefined, from: number, to: number): string[] {
  if (!w) return [];
  // an hourly slot at 14:00 covers 14:00 to 15:00
  const hours = w.hours.filter((h) => h.at < to && h.at + HOUR > from);
  if (!hours.length) return [];
  const take: string[] = [];
  if (Math.max(...hours.map((h) => h.rainChance)) >= 40) take.push("an umbrella");
  const sun = sunProtection(w, dayKey(new Date(from)));
  if (sun && Math.round(sun.peak) >= 3 && (sun.from ?? -Infinity) < to && (sun.to ?? Infinity) > from) take.push("sunscreen", "a hat");
  if (Math.min(...hours.map((h) => h.temp)) < 14) take.push("a jacket");
  return take;
}

/**
 * The "leave by" line for an event: when to set off (start minus the time to get there), what to
 * bring from the forecast for the hours out, and which of three moods the card is in. Only for a
 * timed event today that starts within four hours; otherwise undefined.
 */
export function leaveFor(
  event: CalEvent,
  weather: Weather | undefined,
  now: Date,
  settings: { travel?: number; clock: "12" | "24" },
): LeaveNudge | undefined {
  if (!event.start || event.date !== dayKey(now)) return undefined;
  const [y, mo, d] = event.date.split("-").map(Number);
  const at = (hhmm: string) => new Date(y, mo - 1, d, 0, minutesOf(hhmm)).getTime();
  const startAt = at(event.start);
  const t = now.getTime();
  if (startAt <= t || startAt - t > LOOK_AHEAD) return undefined;
  const title = plainTitle(event.title);
  const travel = event.travel ?? travelFromTitle(event.title) ?? settings.travel ?? DEFAULT_TRAVEL;
  const leaveAt = startAt - travel * MIN;
  const endAt = event.end && at(event.end) > startAt ? at(event.end) : startAt + HOUR;
  const take = whatToTake(weather, leaveAt, endAt + HOUR);
  const clockTime = (ms: number) => formatTime(hhmmOf(new Date(ms)), settings.clock);
  let stage: LeaveStage = "ahead";
  let text: string;
  if (t >= leaveAt) {
    stage = "go";
    text = `Leave now for ${title}`;
  } else if (t >= leaveAt - HEADS_UP) {
    stage = "soon";
    text = `Time to go: ${title} at ${clockTime(startAt)}`;
  } else {
    text = `Leave by ${clockTime(leaveAt)} for ${title}`;
  }
  if (take.length) text += ` · take ${listOf(take)}`;
  return { stage, title, leaveAt, startAt, take, text };
}

/** The first timed event still to start today: the one worth a "leave by". */
export function nextTimedToday(events: CalEvent[], now: Date): CalEvent | undefined {
  const today = dayKey(now);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  return events
    .filter((e) => e.date === today && e.start && minutesOf(e.start) > nowMin)
    .sort((a, b) => minutesOf(a.start!) - minutesOf(b.start!))[0];
}
