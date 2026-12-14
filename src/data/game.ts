import type { AppState, Game, LedgerEntry, Task } from "./types";
import { dayOf } from "./dates";
import { offer, upgrade } from "./catalogue";
import { GIFT_COST } from "./gestures";

/** Points for getting something done. */
export const POINTS = {
  done: 10,
  /** Done by its day, or it never had one. */
  onTime: 5,
  /** A repeating task done on time again: one more per run in a row, up to this. */
  streakMax: 5,
  /** The first time in a day the list is cleared, with at least `clearMin` things done that day. */
  clear: 20,
  clearMin: 3,
  /** Ticked within this long of being added: it was probably done already, so it earns a token point. */
  quickMs: 2 * 60e3,
  quick: 1,
  /** Most a day can earn from tasks. */
  dayCap: 200,
};

/** What every flat starts with to spend. */
export const WELCOME = 100;
/** The one-room start: flats saved before it are started over (see `startOver`). */
const START = 2;

/** The rules above, as the "Your flat" sheet explains them. */
export const POINTS_HELP = [
  `Every flat starts with ${WELCOME} points to spend. They don't count towards your level.`,
  `Finish a task: ${POINTS.done} points.`,
  `Done by its day, or it has no day: ${POINTS.onTime} more.`,
  `A repeating task done on time again: 1 more for each time in a row, up to ${POINTS.streakMax}.`,
  `The first clear list of the day, with at least ${POINTS.clearMin} things done: ${POINTS.clear} more.`,
  `Ticked within ${POINTS.quickMs / 60e3} minutes of adding it: ${POINTS.quick} point, since it was probably done already.`,
  `Up to ${POINTS.dayCap} a day. Spending points never lowers your level.`,
];

/** How many ledger lines are kept. */
const LEDGER_CAP = 300;

const gift = (now: number): LedgerEntry => ({ at: now, day: dayOf(now), pts: WELCOME, why: "gift", ref: `gift:${now}`, note: "Welcome gift" });

/** A new flat: one room, and the welcome gift to spend. */
export const emptyGame = (now = Date.now()): Game => ({ points: WELCOME, lifetime: 0, owned: {}, ledger: [gift(now)], start: START });

/**
 * A flat saved before the one-room start begins again as one room with the welcome gift. Its
 * points, level and history stay; what it had bought doesn't. Only ever once.
 */
export function startOver(game: Game, now: number): Game {
  if (game.start === START) return game;
  return { ...game, owned: {}, points: game.points + WELCOME, ledger: [...game.ledger, gift(now)].slice(-LEDGER_CAP), start: START };
}

/** Earned points, which raise the level: not purchases, and not the welcome gift or a gift given (`give`, which only ever spends). */
const earnedBy = (entries: LedgerEntry[]) => entries.reduce((n, e) => n + (e.why === "gift" || e.why === "give" ? 0 : Math.max(0, e.pts)), 0);

function addEntries(game: Game, entries: LedgerEntry[]): Game {
  if (!entries.length) return game;
  const earned = earnedBy(entries);
  const net = entries.reduce((n, e) => n + e.pts, 0);
  return { ...game, points: game.points + net, lifetime: game.lifetime + earned, ledger: [...game.ledger, ...entries].slice(-LEDGER_CAP) };
}

/** Take back everything one tick (or one purchase) brought, as if it hadn't happened. */
function reverse(game: Game, ref: string): Game {
  const gone = game.ledger.filter((e) => e.ref === ref);
  if (!gone.length) return game;
  const earned = earnedBy(gone);
  const net = gone.reduce((n, e) => n + e.pts, 0);
  return { ...game, points: game.points - net, lifetime: game.lifetime - earned, ledger: game.ledger.filter((e) => e.ref !== ref) };
}

/** Points earned from tasks today, for the daily cap. */
export function earnedOn(game: Game, day: string): number {
  return game.ledger.filter((e) => e.day === day && e.why === "task").reduce((n, e) => n + e.pts, 0);
}

/** What finishing `task` at `now` earns, and the task's new streak. */
export function award(task: Task, now: number, game: Game): { pts: number; note: string; streak?: number } {
  const today = dayOf(now);
  const room = Math.max(0, POINTS.dayCap - earnedOn(game, today));
  if (now - task.createdAt < POINTS.quickMs) return { pts: Math.min(room, POINTS.quick), note: "just added" };
  const onTime = !task.due || task.due >= today;
  let pts = POINTS.done;
  const notes: string[] = [];
  if (onTime) {
    pts += POINTS.onTime;
    notes.push("on time");
  }
  let streak: number | undefined;
  if (task.repeat) {
    streak = onTime ? (task.streak ?? 0) + 1 : 0;
    if (streak > 1) {
      pts += Math.min(POINTS.streakMax, streak - 1);
      notes.push(`${streak} in a row`);
    }
  }
  if (pts > room) notes.push("today's limit");
  return { pts: Math.min(room, pts), note: notes.join(", "), streak };
}

/**
 * Points follow the list: called with the state before and after every change. Finishing a task
 * earns; unticking it, or undoing the tick, takes exactly that back; the first clear list of the
 * day earns a bonus with the tick that cleared it.
 */
export function score(before: AppState, after: AppState, action: { type: string; id?: string; task?: Task }, now: number): AppState {
  if (action.type === "task/toggle" && action.id) {
    const was = before.tasks.find((t) => t.id === action.id);
    const is = after.tasks.find((t) => t.id === action.id);
    if (!was || !is) return after;
    if (was.done) {
      // unticked: whatever the tick earned goes back
      const { earnRef: _gone, ...rest } = is;
      return { ...after, game: was.earnRef ? reverse(after.game, was.earnRef) : after.game, tasks: after.tasks.map((t) => (t.id === is.id ? rest : t)) };
    }
    const today = dayOf(now);
    const ref = `${was.id}@${now}`;
    const got = award(was, now, after.game);
    const entries: LedgerEntry[] = [{ at: now, day: today, pts: got.pts, why: "task", ref, task: was.title, note: got.note || undefined }];
    // the first clear list of the day, if the day's been a real one
    const doneToday = after.game.ledger.filter((e) => e.day === today && e.why === "task").length + 1;
    if (after.clearSince === now && !before.clearDays.includes(today) && doneToday >= POINTS.clearMin) {
      entries.push({ at: now, day: today, pts: POINTS.clear, why: "clear", ref, note: "everything done" });
    }
    const marked: Task = { ...is, earnRef: ref };
    if (got.streak !== undefined) marked.streak = got.streak;
    return { ...after, game: addEntries(after.game, entries), tasks: after.tasks.map((t) => (t.id === is.id ? marked : t)) };
  }
  if (action.type === "task/restore" && action.task) {
    // undoing a tick puts the task back as it was; the points it brought go too
    const current = before.tasks.find((t) => t.id === action.task!.id);
    if (current?.earnRef && current.earnRef !== action.task.earnRef) return { ...after, game: reverse(after.game, current.earnRef) };
  }
  return after;
}

/** Buy the next step of an upgrade, if it can be had. The purchase can be undone with its ref. */
export function buy(state: AppState, id: string, now: number): AppState {
  const u = upgrade(id);
  if (!u) return state;
  const o = offer(u, state.game.owned, state.game.points, state.game.lifetime);
  if (o.state !== "buy") return state;
  const game = addEntries(state.game, [{ at: now, day: dayOf(now), pts: -o.cost, why: "buy", ref: `buy:${id}:${now}`, item: id, note: o.name }]);
  return { ...state, game: { ...game, owned: { ...game.owned, [id]: (game.owned[id] ?? 0) + 1 } } };
}

/** Undo a purchase: the points come back and the step goes. */
export function unbuy(state: AppState, ref: string): AppState {
  const e = state.game.ledger.find((l) => l.ref === ref && l.why === "buy");
  if (!e?.item) return state;
  const game = reverse(state.game, ref);
  const left = Math.max(0, (game.owned[e.item] ?? 0) - 1);
  const owned = { ...game.owned };
  if (left) owned[e.item] = left;
  else delete owned[e.item];
  return { ...state, game: { ...game, owned } };
}

/** Pay for a gift plant for a neighbour, if there are points for it. Sent or not, the ref says which line to take back. */
export function give(state: AppState, ref: string, to: string, now: number): AppState {
  if (state.game.points < GIFT_COST || state.game.ledger.some((e) => e.ref === ref)) return state;
  const note = `Plant for ${to.trim().slice(0, 40) || "a neighbour"}`;
  return { ...state, game: addEntries(state.game, [{ at: now, day: dayOf(now), pts: -GIFT_COST, why: "give", ref, note }]) };
}

/** The gift didn't go: the points come back, and the line with them. */
export function refundGift(state: AppState, ref: string): AppState {
  if (!state.game.ledger.some((e) => e.ref === ref && e.why === "give")) return state;
  return { ...state, game: reverse(state.game, ref) };
}
