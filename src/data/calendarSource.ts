import type { CalEvent } from "./types";
import { dayKey, formatTime, minutesOf, relativeDay } from "./dates";

/**
 * Where calendar events come from. Today only the local store feeds the calendar;
 * a read-only ICS subscription can be added later as a second source.
 */
export interface CalendarSource {
  id: string;
  name: string;
  readOnly: boolean;
  events(): CalEvent[];
}

export function localSource(events: CalEvent[]): CalendarSource {
  return { id: "local", name: "This browser", readOnly: false, events: () => events };
}

export function eventsOn(sources: CalendarSource[], date: string): CalEvent[] {
  return sources
    .flatMap((s) => s.events())
    .filter((e) => e.date === date)
    .sort(byTime);
}

export function byTime(a: CalEvent, b: CalEvent): number {
  if (a.date !== b.date) return a.date < b.date ? -1 : 1;
  const am = a.start ? minutesOf(a.start) : -1;
  const bm = b.start ? minutesOf(b.start) : -1;
  return am - bm;
}

/** The next event that has not finished yet, today or later. */
export function nextEvent(events: CalEvent[], todayKey: string, nowMinutes: number): CalEvent | undefined {
  return upcomingEvents(events, todayKey, nowMinutes)[0];
}

/** The plans still ahead, soonest first: anything later today that hasn't ended, then the days after. */
export function upcomingEvents(events: CalEvent[], todayKey: string, nowMinutes: number): CalEvent[] {
  return events
    .filter((e) => {
      if (e.date > todayKey) return true;
      if (e.date < todayKey) return false;
      if (!e.start) return true;
      const ends = e.end ? minutesOf(e.end) : minutesOf(e.start) + 60;
      return ends > nowMinutes;
    })
    .sort(byTime);
}

/** When a plan is, one way everywhere: "Today · 19:30", "Fri, Dec 11 · 7:30pm", "Tomorrow". */
export function whenLabel(e: CalEvent, now: Date, clock: "12" | "24"): string {
  const day = relativeDay(e.date, now);
  return e.start ? `${day} · ${formatTime(e.start, clock)}` : day;
}

/** The plans in the next `days` days (today included, unless already over), by day: for a plain list. */
export function comingUp(events: CalEvent[], now: Date, clock: "12" | "24", days = 7): { date: string; day: string; plans: { id: string; time: string; title: string }[] }[] {
  const today = dayKey(now);
  const end = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + days));
  const out: { date: string; day: string; plans: { id: string; time: string; title: string }[] }[] = [];
  for (const e of upcomingEvents(events, today, now.getHours() * 60 + now.getMinutes())) {
    if (e.date >= end) break;
    let g = out[out.length - 1];
    if (!g || g.date !== e.date) out.push((g = { date: e.date, day: relativeDay(e.date, now), plans: [] }));
    g.plans.push({ id: e.id, time: e.start ? formatTime(e.start, clock) + (e.end ? `–${formatTime(e.end, clock)}` : "") : "All day", title: e.title });
  }
  return out;
}

