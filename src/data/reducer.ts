import type { Aisle, AppState, CalEvent, Neighbourhood, Repeat, RoomId, Settings, ShopHistory, ShopItem, Task, WatchItem } from "./types";
import { dayKey, dayOf } from "./dates";
import { nextDue } from "./repeat";
import { openNow } from "./tasks";
import { buy, emptyGame, give, refundGift, score, startOver, unbuy } from "./game";
import { cleanTerm } from "../../neighbourhood/src/specials";

export const STORAGE_KEY = "lifeboard:v1";

export const initialState: AppState = {
  version: 3,
  tasks: [],
  events: [],
  settings: { unit: "c", clock: "24", kiosk: false, dimFrom: "23:00", dimTo: "06:30", voice: false, koreanMeaning: "show", koreanCardAudio: false, koreanAutoSay: false, colesPostcode: "3000" },
  lamps: {},
  shopping: [],
  shopHistory: [],
  korean: { marks: {}, box: {} },
  clearDays: [],
  game: emptyGame(),
  neighbourhood: { name: "", hoods: [] },
  watch: [],
  gifts: [],
};

/** Most things watched for at once (the specials service takes ten). */
export const WATCH_CAP = 10;

/** Most gifts kept; the oldest go first. */
export const GIFT_CAP = 12;

/** How many past purchases are remembered for the usuals. */
const HISTORY_CAP = 60;

export type Action =
  | { type: "task/add"; title: string; due?: string; repeat?: Repeat; now: number; id: string }
  | { type: "task/toggle"; id: string; now: number }
  | { type: "task/edit"; id: string; title?: string; due?: string | null; repeat?: Repeat | null }
  | { type: "task/delete"; id: string }
  | { type: "task/clearDone" }
  /** Put a task back exactly as it was (undo). */
  | { type: "task/restore"; task: Task }
  | { type: "shop/add"; id: string; name: string; qty?: string; aisle: Aisle; now: number }
  | { type: "shop/toggle"; id: string }
  | { type: "shop/edit"; id: string; name?: string; qty?: string | null; aisle?: Aisle }
  | { type: "shop/delete"; id: string }
  | { type: "shop/clearGot"; now: number }
  | { type: "shop/restore"; item: ShopItem }
  /** Undo a "Clear trolley": the list and the history as they were. */
  | { type: "shop/unclear"; shopping: ShopItem[]; shopHistory: ShopHistory[] }
  | { type: "korean/mark"; id: string; mark: "known" | "learning" | null }
  | { type: "korean/review"; id: string; knew: boolean }
  | { type: "event/add"; event: CalEvent }
  | { type: "event/edit"; event: CalEvent }
  | { type: "event/delete"; id: string }
  | { type: "settings/set"; patch: Partial<Settings> }
  | { type: "lamp/toggle"; room: RoomId; autoOn: boolean }
  | { type: "lamp/resetAll" }
  | { type: "state/replace"; state: AppState }
  | { type: "game/buy"; id: string; now: number }
  /** Undo a purchase within moments of making it. */
  | { type: "game/unbuy"; ref: string }
  /** The flat's id and secret, made the first time it's shared. The first one made wins. */
  /** Points spent on a gift plant for a neighbour, before it's sent; `ref` names the ledger line. */
  | { type: "gift/pay"; ref: string; to: string; now: number }
  /** The gift didn't go: the points come back. */
  | { type: "gift/refund"; ref: string }
  /** A gift arrived: `id` is the gesture's, so the same one is never added twice. */
  | { type: "gift/received"; id: string; from: string; at: number }
  | { type: "hood/identity"; flatId: string; secret: string }
  | { type: "hood/name"; name: string }
  | { type: "hood/joined"; code: string; name: string }
  | { type: "hood/left"; code: string }
  | { type: "hood/nudged" }
  | { type: "watch/add"; id: string; term: string; now: number }
  | { type: "watch/remove"; id: string }
  /** Put a watched thing back exactly as it was (undo). */
  | { type: "watch/restore"; item: WatchItem }
  /** A product that turned up for a watched thing but isn't it. */
  | { type: "watch/not"; id: string; product: string };

/** Ticking a repeating task moves it on to its next day instead of finishing it. */
function complete(t: Task, now: number): Task {
  if (t.done || !t.repeat) return { ...t, done: !t.done, doneAt: t.done ? undefined : now };
  const today = dayOf(now);
  // done early: the next one after this one; done late or undated: the next one after today
  const after = t.due && t.due > today ? t.due : today;
  return { ...t, due: nextDue(t.repeat, after, t.due ?? today), lastDoneAt: now };
}

/**
 * Keep the all-clear record in step: when the last thing due is done, note the moment and the
 * day; while anything is left, there's no "clear since".
 */
function trackClear(before: AppState, after: AppState, now: number): AppState {
  if (after.tasks === before.tasks) return after;
  const today = dayOf(now);
  const was = openNow(before.tasks, today).length;
  const is = openNow(after.tasks, today).length;
  if (is > 0) return after.clearSince === undefined ? after : { ...after, clearSince: undefined };
  if (was > 0 || after.clearSince === undefined) {
    const days = after.clearDays.includes(today) ? after.clearDays : [...after.clearDays, today].slice(-400);
    return { ...after, clearSince: now, clearDays: days };
  }
  return after;
}

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * The one way state changes, here and on the home hub. `at` is when the change was made, so a
 * change gives the same result wherever and whenever it's applied (actions that carry their own
 * `now` use that).
 */
export function reducer(state: AppState, action: Action, at = Date.now()): AppState {
  const now = "now" in action && typeof action.now === "number" ? action.now : at;
  const next = trackClear(state, step(state, action), now);
  return score(state, next, action as { type: string; id?: string; task?: Task }, now);
}

function step(state: AppState, action: Action): AppState {
  switch (action.type) {
    case "task/add": {
      const title = action.title.trim();
      if (!title) return state;
      const task: Task = { id: action.id, title, done: false, createdAt: action.now };
      if (action.due) task.due = action.due;
      if (action.repeat) {
        task.repeat = action.repeat;
        // a repeating task always has a next day
        if (!task.due) {
          const today = dayOf(action.now);
          const yesterday = dayOf(action.now - 86400000);
          task.due = action.repeat.kind === "weekly" && action.repeat.days?.length ? nextDue(action.repeat, yesterday, today) : today;
        }
      }
      return { ...state, tasks: [...state.tasks, task] };
    }
    case "task/toggle":
      return { ...state, tasks: state.tasks.map((t) => (t.id === action.id ? complete(t, action.now) : t)) };
    case "task/restore": {
      const has = state.tasks.some((t) => t.id === action.task.id);
      return { ...state, tasks: has ? state.tasks.map((t) => (t.id === action.task.id ? action.task : t)) : [...state.tasks, action.task] };
    }
    case "task/edit":
      return {
        ...state,
        tasks: state.tasks.map((t) => {
          if (t.id !== action.id) return t;
          const next = { ...t };
          if (action.title !== undefined && action.title.trim()) next.title = action.title.trim();
          if (action.due === null) delete next.due;
          else if (action.due !== undefined) next.due = action.due;
          if (action.repeat === null) delete next.repeat;
          else if (action.repeat !== undefined) next.repeat = action.repeat;
          return next;
        }),
      };
    case "task/delete":
      return { ...state, tasks: state.tasks.filter((t) => t.id !== action.id) };
    case "task/clearDone":
      return { ...state, tasks: state.tasks.filter((t) => !t.done) };
    case "shop/add": {
      const name = action.name.trim();
      if (!name) return state;
      const existing = state.shopping.find((i) => sameName(i.name, name));
      // already on the list: bring it back out of the trolley, and take the newer amount
      if (existing)
        return {
          ...state,
          shopping: state.shopping.map((i) => (i === existing ? { ...i, got: false, qty: action.qty ?? i.qty } : i)),
        };
      const item: ShopItem = { id: action.id, name, aisle: action.aisle, got: false, addedAt: action.now };
      if (action.qty) item.qty = action.qty;
      return { ...state, shopping: [...state.shopping, item] };
    }
    case "shop/toggle":
      return { ...state, shopping: state.shopping.map((i) => (i.id === action.id ? { ...i, got: !i.got } : i)) };
    case "shop/edit":
      return {
        ...state,
        shopping: state.shopping.map((i) => {
          if (i.id !== action.id) return i;
          const next = { ...i };
          if (action.name !== undefined && action.name.trim()) next.name = action.name.trim();
          if (action.qty === null || action.qty === "") delete next.qty;
          else if (action.qty !== undefined) next.qty = action.qty;
          if (action.aisle) next.aisle = action.aisle;
          return next;
        }),
      };
    case "shop/delete":
      return { ...state, shopping: state.shopping.filter((i) => i.id !== action.id) };
    case "shop/clearGot": {
      const got = state.shopping.filter((i) => i.got);
      if (!got.length) return state;
      const history = [...state.shopHistory];
      for (const i of got) {
        const h = history.findIndex((x) => sameName(x.name, i.name));
        if (h >= 0) history[h] = { ...history[h], count: history[h].count + 1, last: action.now };
        else history.push({ name: i.name, count: 1, last: action.now });
      }
      history.sort((a, b) => b.last - a.last);
      return { ...state, shopping: state.shopping.filter((i) => !i.got), shopHistory: history.slice(0, HISTORY_CAP) };
    }
    case "shop/restore": {
      const has = state.shopping.some((i) => i.id === action.item.id);
      return { ...state, shopping: has ? state.shopping.map((i) => (i.id === action.item.id ? action.item : i)) : [...state.shopping, action.item] };
    }
    case "shop/unclear":
      return { ...state, shopping: action.shopping, shopHistory: action.shopHistory };
    case "korean/mark": {
      const marks = { ...state.korean.marks };
      if (action.mark) marks[action.id] = action.mark;
      else delete marks[action.id];
      return { ...state, korean: { ...state.korean, marks } };
    }
    case "korean/review": {
      const box = state.korean.box[action.id] ?? 1;
      const marks = { ...state.korean.marks };
      if (!action.knew) marks[action.id] = "learning";
      return {
        ...state,
        korean: { ...state.korean, marks, box: { ...state.korean.box, [action.id]: action.knew ? Math.min(5, box + 1) : 1 } },
      };
    }
    case "event/add":
      if (!action.event.title.trim()) return state;
      return { ...state, events: [...state.events, { ...action.event, title: action.event.title.trim() }] };
    case "event/edit":
      return {
        ...state,
        events: state.events.map((e) => (e.id === action.event.id ? action.event : e)),
      };
    case "event/delete":
      return { ...state, events: state.events.filter((e) => e.id !== action.id) };
    case "settings/set":
      return { ...state, settings: { ...state.settings, ...action.patch } };
    case "lamp/toggle": {
      const current = lampOn(state, action.room, action.autoOn);
      return {
        ...state,
        lamps: { ...state.lamps, [action.room]: { on: !current, autoWas: action.autoOn } },
      };
    }
    case "lamp/resetAll":
      return { ...state, lamps: {} };
    case "game/buy":
      return buy(state, action.id, action.now);
    case "game/unbuy":
      return unbuy(state, action.ref);
    case "gift/pay":
      return give(state, action.ref, action.to, action.now);
    case "gift/refund":
      return refundGift(state, action.ref);
    case "gift/received": {
      // an older device on the same hub may have saved the state without any gifts
      const had = state.gifts ?? [];
      if (!action.id || had.some((g) => g.id === action.id)) return state;
      const gifts = [...had, { id: action.id, from: action.from.trim().slice(0, 40), kind: "plant" as const, at: action.at }];
      return { ...state, gifts: gifts.sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1)).slice(-GIFT_CAP) };
    }
    case "hood/identity":
      if (state.neighbourhood.flatId) return state;
      return { ...state, neighbourhood: { ...state.neighbourhood, flatId: action.flatId, secret: action.secret } };
    case "hood/name":
      return { ...state, neighbourhood: { ...state.neighbourhood, name: action.name.slice(0, 40) } };
    case "hood/joined": {
      const hoods = state.neighbourhood.hoods.filter((h) => h.code !== action.code);
      return { ...state, neighbourhood: { ...state.neighbourhood, hoods: [...hoods, { code: action.code, name: action.name }] } };
    }
    case "hood/nudged":
      return state.neighbourhood.nudged ? state : { ...state, neighbourhood: { ...state.neighbourhood, nudged: true } };
    case "hood/left":
      return { ...state, neighbourhood: { ...state.neighbourhood, hoods: state.neighbourhood.hoods.filter((h) => h.code !== action.code) } };
    case "watch/add": {
      const term = action.term.replace(/\s+/g, " ").trim().slice(0, 60);
      if (!cleanTerm(term) || state.watch.length >= WATCH_CAP || state.watch.some((w) => cleanTerm(w.term) === cleanTerm(term))) return state;
      return { ...state, watch: [...state.watch, { id: action.id, term, addedAt: action.now }] };
    }
    case "watch/remove":
      return { ...state, watch: state.watch.filter((w) => w.id !== action.id) };
    case "watch/restore":
      return state.watch.some((w) => w.id === action.item.id) ? state : { ...state, watch: [...state.watch, action.item].sort((a, b) => a.addedAt - b.addedAt) };
    case "watch/not":
      return {
        ...state,
        watch: state.watch.map((w) => (w.id === action.id && !w.not?.includes(action.product) ? { ...w, not: [...(w.not ?? []), action.product].slice(-50) } : w)),
      };
    case "state/replace":
      return action.state;
  }
}

/** A hand-set lamp holds until the automatic state flips (sunset, sunrise, weather). */
export function lampOn(state: AppState, room: RoomId, autoOn: boolean): boolean {
  const o = state.lamps[room];
  if (o && o.autoWas === autoOn) return o.on;
  return autoOn;
}

export function load(raw: string | null, today = new Date()): AppState {
  const fresh = { ...initialState, korean: { ...initialState.korean, start: dayKey(today) } };
  if (!raw) return fresh;
  try {
    // version 1 had only tasks, events, settings and lamps; everything since starts empty
    const parsed = JSON.parse(raw) as Partial<Omit<AppState, "version">> & { version?: number };
    if (parsed.version !== 1 && parsed.version !== 2 && parsed.version !== 3) return fresh;
    return {
      ...initialState,
      ...parsed,
      version: 3,
      settings: { ...initialState.settings, ...parsed.settings },
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      events: Array.isArray(parsed.events) ? parsed.events : [],
      lamps: parsed.lamps ?? {},
      shopping: Array.isArray(parsed.shopping) ? parsed.shopping : [],
      shopHistory: Array.isArray(parsed.shopHistory) ? parsed.shopHistory : [],
      // words start from the commonest on the day this version first runs
      korean: { marks: parsed.korean?.marks ?? {}, box: parsed.korean?.box ?? {}, start: parsed.korean?.start ?? dayKey(today) },
      clearDays: Array.isArray(parsed.clearDays) ? parsed.clearDays : [],
      // before version 3 there were no points: the flat starts bare and everything is still to earn
      // a flat saved before the one-room start begins again as one room, keeping its points
      game: parsed.game ? startOver({ ...emptyGame(today.getTime()), ...parsed.game, start: parsed.game.start }, today.getTime()) : emptyGame(today.getTime()),
      // added without a new version, so older apps on the same hub keep everything else
      neighbourhood: cleanHood(parsed.neighbourhood),
      watch: Array.isArray(parsed.watch) ? parsed.watch.filter((w) => w && typeof w.id === "string" && typeof w.term === "string") : [],
      // saves from before gifts have none
      gifts: Array.isArray(parsed.gifts)
        ? parsed.gifts.filter((g) => g && typeof g.id === "string" && typeof g.from === "string" && g.kind === "plant" && typeof g.at === "number").slice(-GIFT_CAP)
        : [],
    };
  } catch {
    return fresh;
  }
}

function cleanHood(n: Partial<Neighbourhood> | undefined): Neighbourhood {
  return {
    ...(n?.flatId && n.secret ? { flatId: n.flatId, secret: n.secret } : {}),
    name: typeof n?.name === "string" ? n.name : "",
    hoods: Array.isArray(n?.hoods) ? n.hoods.filter((h) => h && typeof h.code === "string") : [],
    ...(n?.nudged === true ? { nudged: true } : {}),
  };
}

export function save(state: AppState): string {
  return JSON.stringify(state);
}
