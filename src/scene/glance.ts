import type { Ambience } from "../data/environment";
import type { AppState, Task } from "../data/types";
import { dayKey, relativeDay } from "../data/dates";
import { upcomingEvents, whenLabel } from "../data/calendarSource";
import { toUnit, type Weather } from "../data/weather";
import { leaveFor, nextTimedToday, plainTitle } from "../data/leave";
import { describeRepeat } from "../data/repeat";
import { wordOfDay } from "../data/korean";
import { clearStreak, openNow } from "../data/tasks";
import { formatTime, hhmmOf } from "../data/dates";
import type { Owned } from "../data/catalogue";
import type { Sticker } from "../data/gestures";
import type { Glance, GlanceTask } from "./types";

/** Clutter from how much is waiting: a couple of things is a mug left out; ten is boxes everywhere. */
export function loadLevel(open: number): Glance["load"] {
  return open === 0 ? 0 : open <= 2 ? 1 : open <= 5 ? 2 : open <= 9 ? 3 : 4;
}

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

/** The "leave by" nudge for the next timed plan today. */
function leaveOf(state: AppState, weather: Weather | undefined, now: Date) {
  const e = nextTimedToday(state.events, now);
  return e ? leaveFor(e, weather, now, state.settings) : undefined;
}

/** Facts for the scene's props: the wall calendar, chalkboard, corkboard, thermometer and clock. */
/** `korean`: whether to give today's word (it's the admin's alone). */
export function buildGlance(state: AppState, amb: Ambience, flat?: Owned, korean = true, weather?: Weather, stickers: Sticker[] = []): Glance {
  const now = amb.now;
  const today = dayKey(now);
  const { clock, unit } = state.settings;
  const [next, ...after] = upcomingEvents(state.events, today, now.getHours() * 60 + now.getMinutes());
  const weekOut = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7));
  const when = next ? whenLabel(next, now, clock) : "";
  const ranked = rankTasks(state.tasks, now);
  const due = openNow(state.tasks, today).length;
  const clear = due === 0 && state.clearSince !== undefined;
  return {
    home: flat ?? state.game.owned,
    load: loadLevel(due),
    clear,
    streak: clearStreak(state.clearDays, state.clearSince, clear, now),
    clearSince: clear ? formatTime(hhmmOf(new Date(state.clearSince!)), clock) : undefined,
    points: state.game.points,
    ...(state.gifts?.length ? { gifts: state.gifts.map((g) => ({ id: g.id, from: g.from })) } : {}),
    ...(stickers.length ? { stickers } : {}),
    openTasks: ranked.length,
    tasks: ranked,
    todayLabel: {
      month: now.toLocaleDateString(undefined, { month: "short" }).toUpperCase(),
      day: String(now.getDate()),
      weekday: now.toLocaleDateString(undefined, { weekday: "long" }),
    },
    nextEvent: next ? { when, title: plainTitle(next.title) } : undefined,
    leave: leaveOf(state, weather, now),
    later: after
      .filter((e) => e.date < weekOut)
      .slice(0, 2)
      .map((e) => ({ when: whenLabel(e, now, clock), title: e.title })),
    temp: amb.temp === undefined ? undefined : `${toUnit(amb.temp, unit)}°`,
    tempLevel: amb.temp === undefined ? 0.4 : Math.min(1, Math.max(0.05, (amb.temp + 10) / 45)),
    clock: { h: now.getHours(), m: now.getMinutes() },
    shopping: (() => {
      const left = state.shopping.filter((i) => !i.got).sort((a, b) => a.addedAt - b.addedAt);
      return { count: left.length, names: left.map((i) => i.name) };
    })(),
    korean: !korean
      ? null
      : (() => {
      const w = wordOfDay(now, state.korean.marks, state.korean.start);
      return { ko: w.ko, rom: w.rom, en: w.en };
    })(),
  };
}

/**
 * The facts for someone else's flat: only what they've bought. Everything else is either blank
 * (tasks, plans, shopping, clutter, the all-clear lights) or the viewer's own (the clock, the date,
 * the weather), so nothing about the neighbour but their furniture ever reaches the screen.
 */
export function publicGlance(owned: Owned, viewer: Glance): Glance {
  return {
    home: owned,
    load: 0,
    clear: false,
    streak: 0,
    points: 0,
    openTasks: 0,
    tasks: [],
    todayLabel: viewer.todayLabel,
    temp: viewer.temp,
    tempLevel: viewer.tempLevel,
    clock: viewer.clock,
    shopping: { count: 0, names: [] },
    korean: viewer.korean && { ko: "집", rom: "jip", en: "home" },
  };
}
