import type { AppState, CalEvent } from "./types";
import { addDays, dayKey, dayOf, fromDayKey } from "./dates";
import { clearStreak } from "./tasks";
import { byTime } from "./calendarSource";

/** One thing finished, however we know of it. */
interface Finished {
  title: string;
  day: string;
  at: number;
  pts: number;
  /** The task's id, when the points book names it (its `ref` starts with it). */
  id?: string;
  note?: string;
}

export interface WeekReview {
  /** The week, Monday to Sunday, as local dates. */
  monday: string;
  sunday: string;
  /** The day the review runs to: today, or the Sunday just gone. */
  through: string;
  /** The week isn't over yet. */
  inProgress: boolean;
  done: number;
  /** Up to five of the more notable things done. */
  notable: string[];
  points: number;
  clearDays: number;
  /** All-clear days in a row, up to the day the review runs to. */
  streak: number;
  best?: { day: string; done: number };
  /** Repeating chores done on time, and the ones that slipped (late, or still overdue). */
  chores: { kept: number; slipped: string[] };
  /** Against last week (the same days of it, while this one is under way). Left out when the points book doesn't reach back. */
  last?: { done: number; compare: "more" | "fewer" | "same" };
  /** More done than in any of the three weeks before, when the book reaches back that far. */
  busiest: boolean;
  ahead: { events: number; first?: CalEvent };
}

/** The Monday on or before a day, as a date. */
export function mondayOf(day: string): string {
  const d = fromDayKey(day);
  return dayKey(addDays(d, -((d.getDay() + 6) % 7)));
}

const shift = (day: string, n: number) => dayKey(addDays(fromDayKey(day), n));
const span = (from: string, to: string) => Math.round((fromDayKey(to).getTime() - fromDayKey(from).getTime()) / 86400000);

/** Everything finished from `from` to `to` (dates, inclusive): the points book first, then tasks it doesn't know of. */
function finished(state: AppState, from: string, to: string): Finished[] {
  const out: Finished[] = [];
  const seen = new Set<string>();
  for (const e of state.game.ledger) {
    if (e.why !== "task") continue;
    seen.add(e.ref);
    if (e.day >= from && e.day <= to) out.push({ title: e.task ?? "A task", day: e.day, at: e.at, pts: e.pts, id: e.ref.split("@")[0], note: e.note });
  }
  for (const t of state.tasks) {
    if (!t.done || t.doneAt === undefined) continue;
    const day = dayOf(t.doneAt);
    if (day < from || day > to || seen.has(t.earnRef ?? `${t.id}@${t.doneAt}`)) continue;
    out.push({ title: t.title, day, at: t.doneAt, pts: 0, id: t.id });
  }
  return out;
}

/** Does the points book go back to this day? It keeps only the latest lines, so older weeks can't be told. */
function reaches(state: AppState, day: string): boolean {
  const first = state.game.ledger[0];
  return !!first && first.day <= day;
}

/**
 * How the week of `day` went (by default, the one `now` falls in). `day` lets the card look back
 * at the Sunday just gone on Monday morning.
 */
export function weekReview(state: AppState, now: number, day: string = dayOf(now)): WeekReview {
  const today = dayOf(now);
  const monday = mondayOf(day);
  const sunday = shift(monday, 6);
  const through = day < sunday ? day : sunday;
  const items = finished(state, monday, through);

  // the more notable: what earned most (a streak, on time), brand-new ticks last
  const quick = (f: Finished) => f.note?.includes("just added") ?? false;
  const ranked = [...items].sort((a, b) => Number(quick(a)) - Number(quick(b)) || b.pts - a.pts || b.at - a.at);
  const notable: string[] = [];
  for (const f of ranked) {
    if (notable.length === 5) break;
    if (!notable.some((n) => n.toLowerCase() === f.title.toLowerCase())) notable.push(f.title);
  }

  const points = state.game.ledger.filter((e) => (e.why === "task" || e.why === "clear") && e.day >= monday && e.day <= through).reduce((n, e) => n + e.pts, 0);

  // days everything got done: the log, plus a clear spell still running
  const clear = new Set(state.clearDays.filter((d) => d >= monday && d <= through));
  const clearNow = state.clearSince !== undefined && through === today;
  if (clearNow) for (let d = dayOf(state.clearSince!); d <= today; d = shift(d, 1)) if (d >= monday) clear.add(d);
  const streak = clearStreak(state.clearDays, state.clearSince, clearNow, fromDayKey(through));

  const perDay = new Map<string, number>();
  for (const f of items) perDay.set(f.day, (perDay.get(f.day) ?? 0) + 1);
  let best: WeekReview["best"];
  for (const [d, n] of [...perDay].sort(([a], [b]) => (a < b ? -1 : 1))) if (n >= 2 && (!best || n > best.done)) best = { day: d, done: n };

  // repeating chores: ticked on time, or late; and any still overdue from this week
  const chores = new Set(state.tasks.filter((t) => t.repeat).map((t) => t.id));
  let kept = 0;
  const slipped = new Set<string>();
  for (const f of items) {
    if (!f.id || !chores.has(f.id) || quick(f)) continue;
    if (f.note?.includes("on time")) kept++;
    else slipped.add(f.title);
  }
  for (const t of state.tasks) if (t.repeat && !t.done && t.due && t.due < today && t.due >= monday) slipped.add(t.title);

  // the same days of an earlier week
  const upto = span(monday, through);
  const countBack = (weeks: number) => finished(state, shift(monday, -7 * weeks), shift(monday, -7 * weeks + upto)).length;
  let last: WeekReview["last"];
  if (reaches(state, shift(monday, -7))) {
    const before = countBack(1);
    last = { done: before, compare: items.length > before ? "more" : items.length < before ? "fewer" : "same" };
  }
  const busiest = items.length > 0 && reaches(state, shift(monday, -21)) && [1, 2, 3].every((w) => items.length > countBack(w));

  const next = shift(monday, 7);
  const events = state.events.filter((e) => e.date >= next && e.date <= shift(next, 6)).sort(byTime);

  return {
    monday,
    sunday,
    through,
    inProgress: through < sunday,
    done: items.length,
    notable,
    points,
    clearDays: clear.size,
    streak,
    best,
    chores: { kept, slipped: [...slipped] },
    last,
    busiest,
    ahead: { events: events.length, first: events[0] },
  };
}

const WEEKDAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const weekdayName = (day: string) => WEEKDAY[fromDayKey(day).getDay()];
const things = (n: number) => `${n} ${n === 1 ? "thing" : "things"}`;

/** The headline: warm, and never a telling-off. */
export function headline(r: WeekReview): string {
  if (r.done === 0) return r.inProgress ? "A quiet start to the week." : "A quiet week. Rest counts too.";
  const got = `You got ${things(r.done)} done`;
  if (r.busiest) return `${got}: your busiest week in a month.`;
  if (r.last && r.last.done > 0) {
    if (r.last.compare === "more") return `${got}, more than last week.`;
    if (r.last.compare === "same") return `${got}, just as many as last week.`;
  }
  return `${got}${r.inProgress ? " so far" : ""}.`;
}

/** The rest, as short lines for the card and the sheet. Only the good news, and only what's known. */
export function details(r: WeekReview): string[] {
  const out: string[] = [];
  if (r.points > 0) out.push(`${r.points} points earned.`);
  if (r.clearDays > 0) out.push(`${r.clearDays === 1 ? "One all-clear day" : `${r.clearDays} all-clear days`}${r.streak > 1 ? `, ${r.streak} running` : ""}.`);
  if (r.best) out.push(`${weekdayName(r.best.day)} was your best day, with ${r.best.done} done.`);
  if (r.chores.kept > 0) {
    const [first] = r.chores.slipped;
    out.push(`${r.chores.kept === 1 ? "A chore" : `${r.chores.kept} chores`} kept up on time${first ? `. ${first} slipped${r.chores.slipped.length > 1 ? " and so did one more" : " once"}` : ""}.`);
  }
  if (r.last && r.last.compare === "fewer" && r.done > 0) out.push("A gentler week than last: that's allowed.");
  return out;
}

/** What's coming, in a line (empty when nothing's planned). */
export function aheadLine(r: WeekReview, when: (e: CalEvent) => string): string {
  if (!r.ahead.first) return "";
  const n = r.ahead.events;
  return `Next week: ${n === 1 ? "1 plan" : `${n} plans`}, first ${r.ahead.first.title} ${when(r.ahead.first)}.`;
}

/** A sentence to say aloud. */
export function weekSentence(r: WeekReview): string {
  if (r.done === 0) return r.inProgress ? "Nothing ticked off yet this week, but it's early." : "A quiet week this time.";
  const bits = [`${things(r.done)} done${r.inProgress ? " so far this week" : " this week"}`];
  if (r.clearDays > 0) bits.push(r.clearDays === 1 ? "one all-clear day" : `${r.clearDays} all-clear days`);
  if (r.best) bits.push(`best on ${weekdayName(r.best.day)}`);
  const trend = r.busiest ? " Your busiest week in a month." : r.last?.compare === "more" ? " More than last week." : r.last?.compare === "same" ? " Same as last week." : "";
  return `${bits.join(", ")}.${trend}`;
}

/** Sunday 17:00 until Monday 12:00. */
export function reviewDue(now: Date): boolean {
  const d = now.getDay();
  const h = now.getHours();
  return (d === 0 && h >= 17) || (d === 1 && h < 12);
}

/** The day whose week the card looks back on: Monday morning still means the Sunday just gone. */
export function reviewDay(now: Date): string {
  return dayKey(now.getDay() === 1 && now.getHours() < 12 ? addDays(now, -1) : now);
}

/** Where a device remembers it has put this week's card away. */
export const dismissKey = (day: string) => `lifeboard:week:${mondayOf(day)}`;
