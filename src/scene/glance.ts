import type { Ambience } from "../data/environment";
import type { AppState, Task } from "../data/types";
import { dayKey, relativeDay } from "../data/dates";
import { nextEvent, whenLabel } from "../data/calendarSource";
import { toUnit } from "../data/weather";
import { describeRepeat } from "../data/repeat";
import { wordOfDay } from "../data/korean";
import type { Glance, GlanceTask } from "./types";

/** How many tasks the glance panel lists before it says "+N more". */
export const GLANCE_TASKS = 5;

/**
 * The open tasks in the order they matter: overdue (oldest first), due today, coming up (soonest
 * first), then the undated ones. Ties keep the order they were added in.
 */
export function rankTasks(tasks: Task[], now: Date): GlanceTask[] {
  const today = dayKey(now);
  const rank = (t: Task) => (!t.due ? 3 : t.due < today ? 0 : t.due === today ? 1 : 2);
  return tasks
    .filter((t) => !t.done)
    .sort((a, b) => rank(a) - rank(b) || (a.due && b.due && a.due !== b.due ? (a.due < b.due ? -1 : 1) : a.createdAt - b.createdAt))
    .map((t) => {
      const r = rank(t);
      return {
        id: t.id,
        title: t.title,
        due: t.due ? (r === 0 ? "Overdue" : relativeDay(t.due, now)) : undefined,
        tone: (["overdue", "today", "soon", "none"] as const)[r],
        ...(t.repeat ? { repeat: describeRepeat(t.repeat, t.due) } : {}),
      };
    });
}

/** Facts for the scene's props: the wall calendar, chalkboard, corkboard, thermometer and clock. */
export function buildGlance(state: AppState, amb: Ambience): Glance {
  const now = amb.now;
  const today = dayKey(now);
  const { clock, unit } = state.settings;
  const next = nextEvent(state.events, today, now.getHours() * 60 + now.getMinutes());
  const when = next ? whenLabel(next, now, clock) : "";
  const ranked = rankTasks(state.tasks, now);
  return {
    openTasks: ranked.length,
    tasks: ranked,
    todayLabel: {
      month: now.toLocaleDateString(undefined, { month: "short" }).toUpperCase(),
      day: String(now.getDate()),
      weekday: now.toLocaleDateString(undefined, { weekday: "long" }),
    },
    nextEvent: next ? { when, title: next.title } : undefined,
    temp: amb.temp === undefined ? undefined : `${toUnit(amb.temp, unit)}°`,
    tempLevel: amb.temp === undefined ? 0.4 : Math.min(1, Math.max(0.05, (amb.temp + 10) / 45)),
    clock: { h: now.getHours(), m: now.getMinutes() },
    shopping: (() => {
      const left = state.shopping.filter((i) => !i.got).sort((a, b) => a.addedAt - b.addedAt);
      return { count: left.length, names: left.map((i) => i.name) };
    })(),
    korean: (() => {
      const w = wordOfDay(now, state.korean.marks, state.korean.start);
      return { ko: w.ko, rom: w.rom, en: w.en };
    })(),
  };
}
