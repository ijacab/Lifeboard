import type { CalEvent } from "./types";
import { formatTime, minutesOf, relativeDay } from "./dates";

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
