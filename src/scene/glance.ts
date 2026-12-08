import type { Ambience } from "../data/environment";
import type { AppState } from "../data/types";
import { dayKey, formatTime, relativeDay } from "../data/dates";
import { nextEvent } from "../data/calendarSource";
import { toUnit } from "../data/weather";
import type { Glance } from "./types";

/** Facts for the scene's props: the wall calendar, chalkboard, corkboard, thermometer and clock. */
export function buildGlance(state: AppState, amb: Ambience): Glance {
  const now = amb.now;
  const today = dayKey(now);
  const { clock, unit } = state.settings;
  const next = nextEvent(state.events, today, now.getHours() * 60 + now.getMinutes());
  let when = "";
  if (next) {
    const day = relativeDay(next.date, now);
    when = next.start ? `${day} ${formatTime(next.start, clock)}` : day;
  }
  return {
    openTasks: state.tasks.filter((t) => !t.done).length,
    todayLabel: {
      month: now.toLocaleDateString(undefined, { month: "short" }).toUpperCase(),
      day: String(now.getDate()),
      weekday: now.toLocaleDateString(undefined, { weekday: "long" }),
    },
    nextEvent: next ? { when, title: next.title } : undefined,
    temp: amb.temp === undefined ? undefined : `${toUnit(amb.temp, unit)}°`,
    tempLevel: amb.temp === undefined ? 0.4 : Math.min(1, Math.max(0.05, (amb.temp + 10) / 45)),
    clock: { h: now.getHours(), m: now.getMinutes() },
  };
}
