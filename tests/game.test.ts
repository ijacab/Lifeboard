import { describe, expect, it } from "vitest";
import { initialState, load, reducer, save, type Action } from "../src/data/reducer";
import { CATALOGUE, FULL, LEVELS, builtRooms, levelOf, offer, roomBuilt, upgrade } from "../src/data/catalogue";
import { POINTS } from "../src/data/game";
import type { AppState } from "../src/data/types";

const DAY = 864e5;
const MORNING = new Date(2026, 11, 9, 9, 0).getTime();
const run = (s: AppState, ...actions: Action[]) => actions.reduce((st, a) => reducer(st, a, MORNING), s);
/** A task added an hour before it's ticked, so it isn't "just added". */
const task = (id: string, extra: Partial<Extract<Action, { type: "task/add" }>> = {}): Action => ({ type: "task/add", id, title: id, now: MORNING - 3600e3, ...extra });
const tick = (id: string, at = MORNING): Action => ({ type: "task/toggle", id, now: at });
const pts = (s: AppState) => s.game.points;
/** A flat with nothing to spend yet, so what's earned is easy to read. */
const base: AppState = { ...initialState, game: { ...initialState.game, points: 0, ledger: [] } };
/** Every room built. */
const ROOMS = { "room-bedroom": 1, "room-kitchen": 1, "room-hearth": 1, "room-attic": 1 };

describe("earning", () => {
  it("pays for a task done on time", () => {
    expect(pts(run(base, task("a", { due: "2026-12-09" }), tick("a")))).toBe(POINTS.done + POINTS.onTime);
    expect(pts(run(base, task("a"), tick("a")))).toBe(15);
  });

  it("pays less when it's overdue", () => {
    expect(pts(run(base, task("a", { due: "2026-12-07" }), tick("a")))).toBe(POINTS.done);
  });

  it("rewards a repeating task kept up", () => {
    let s = run(base, task("bins", { repeat: { kind: "daily", every: 1 }, due: "2026-12-09" }));
    const got: number[] = [];
    for (let d = 0; d < 8; d++) {
      const before = pts(s);
      s = reducer(s, tick("bins", MORNING + d * DAY));
      got.push(pts(s) - before);
    }
    // 15, then one more for each run in a row, up to five more
    expect(got).toEqual([15, 16, 17, 18, 19, 20, 20, 20]);
    // missed a few days: the run starts again
    s = reducer(s, tick("bins", MORNING + 12 * DAY));
    expect(s.tasks[0].streak).toBe(0);
  });

  it("gives a token point for something ticked the moment it's added", () => {
    expect(pts(run(base, { ...task("a"), now: MORNING - 30e3 } as Action, tick("a")))).toBe(POINTS.quick);
  });

  it("stops at the day's limit", () => {
    const actions: Action[] = [];
    for (let i = 0; i < 20; i++) actions.push(task(`t${i}`), tick(`t${i}`, MORNING + i * 1000));
    const s = run(base, ...actions);
    // each task is ticked as soon as it is added, so the list is first cleared with one done: no bonus
    expect(s.game.points).toBe(POINTS.dayCap);
  });

  it("adds a bonus the first time in a day everything's done", () => {
    let s = run(base, task("a"), task("b"), task("c"), tick("a"), tick("b"));
    expect(pts(s)).toBe(30);
    s = reducer(s, tick("c"));
    expect(pts(s)).toBe(45 + POINTS.clear);
    expect(s.game.ledger.at(-1)).toMatchObject({ why: "clear", pts: POINTS.clear });
    // a second clear later that day earns no second bonus
    s = run(s, task("d"), tick("d", MORNING + 3600e3));
    expect(pts(s)).toBe(60 + POINTS.clear);
  });

  it("doesn't count a clear list with too little done", () => {
    expect(pts(run(base, task("a"), tick("a")))).toBe(15);
  });
});

describe("undo", () => {
  it("unticking takes back exactly what the tick earned, bonus included", () => {
    let s = run(base, task("a"), task("b"), task("c"), tick("a"), tick("b"), tick("c"));
    s = run(s, tick("c", MORNING + 5000));
    expect(pts(s)).toBe(30);
    expect(s.game.lifetime).toBe(30);
    expect(s.game.ledger.every((e) => !e.ref.startsWith("c@"))).toBe(true);
  });

  it("undoing a repeating task's tick takes its points and puts its streak back", () => {
    let s = run(base, task("bins", { repeat: { kind: "daily", every: 1 }, due: "2026-12-09" }));
    const before = s.tasks[0];
    s = reducer(s, tick("bins"));
    expect(pts(s)).toBe(15);
    s = reducer(s, { type: "task/restore", task: before });
    expect(pts(s)).toBe(0);
    expect(s.tasks[0]).toEqual(before);
  });
});

describe("levels", () => {
  it("rise with everything ever earned", () => {
    expect(levelOf(0).level.name).toBe("Empty flat");
    expect(levelOf(99).next?.name).toBe("Moving in");
    expect(levelOf(100).level.n).toBe(2);
    expect(levelOf(5000).level.name).toBe("Dream flat");
    expect(levelOf(5000).next).toBeUndefined();
    expect(LEVELS.map((l) => l.at)).toEqual([0, 100, 300, 650, 1100, 1800]);
  });
});

describe("buying", () => {
  const rich = (points: number, lifetime = points): AppState => ({ ...initialState, game: { ...initialState.game, points, lifetime, owned: { ...ROOMS } } });
  const buy = (s: AppState, id: string, now = MORNING): AppState => reducer(s, { type: "game/buy", id, now });

  it("spends points, not the level", () => {
    const s = buy(rich(100), "fern");
    expect(s.game.owned.fern).toBe(1);
    expect(s.game.points).toBe(80);
    expect(s.game.lifetime).toBe(100);
  });

  it("won't go into debt", () => {
    expect(buy(rich(10), "fern").game.owned.fern).toBeUndefined();
    expect(offer(upgrade("fern")!, ROOMS, 10, 10)).toEqual({ state: "short", name: "Fern", cost: 20, short: 10 });
  });

  it("waits for the level", () => {
    // a sofa is for level 3, from 300 lifetime points
    expect(buy(rich(200, 200), "sofa").game.owned.sofa).toBeUndefined();
    expect(buy(rich(200, 300), "sofa").game.owned.sofa).toBe(1);
  });

  it("needs what it stands on", () => {
    expect(buy(rich(500), "bedside-lamp").game.owned["bedside-lamp"]).toBeUndefined();
    expect(buy(buy(rich(500), "nightstands"), "bedside-lamp").game.owned["bedside-lamp"]).toBe(1);
  });

  it("goes up a step at a time", () => {
    let s = buy(rich(500), "bed");
    expect(s.game.owned.bed).toBe(1);
    s = buy(s, "bed", MORNING + 1);
    expect(s.game.owned.bed).toBe(2);
    expect(buy(s, "bed", MORNING + 2).game.owned.bed).toBe(2);
    expect(s.game.points).toBe(500 - 60 - 35);
  });

  it("can be undone", () => {
    const s = buy(rich(100), "fern");
    const ref = s.game.ledger.at(-1)!.ref;
    const back = reducer(s, { type: "game/unbuy", ref });
    expect(back.game.points).toBe(100);
    expect(back.game.owned).toEqual(ROOMS);
  });

  it("has a full flat's worth of things, each named, with a sensible order", () => {
    expect(CATALOGUE.length).toBeGreaterThanOrEqual(30);
    expect(new Set(CATALOGUE.map((u) => u.id)).size).toBe(CATALOGUE.length);
    for (const u of CATALOGUE) {
      if (u.needs) expect(upgrade(u.needs), u.id).toBeTruthy();
      for (let i = 1; i < u.tiers.length; i++) expect(u.tiers[i].level).toBeGreaterThanOrEqual(u.tiers[i - 1].level);
    }
    expect(Object.keys(FULL)).toHaveLength(CATALOGUE.length);
  });
});

describe("saving", () => {
  it("starts a save from before the game with one room and the welcome gift", () => {
    const old = JSON.stringify({ version: 2, tasks: [], events: [], settings: {} });
    const g = load(old, new Date(MORNING)).game;
    expect(g).toMatchObject({ points: 100, lifetime: 0, owned: {}, start: 2 });
    expect(g.ledger.map((e) => [e.why, e.pts])).toEqual([["gift", 100]]);
  });
  it("round-trips the game", () => {
    const s = run(initialState, task("a"), tick("a"));
    expect(load(save(s)).game).toEqual(s.game);
  });
});

describe("one room to start", () => {
  const buy = (s: AppState, id: string, now = MORNING): AppState => reducer(s, { type: "game/buy", id, now });

  it("starts with the study and 100 points that don't raise the level", () => {
    expect(initialState.game.points).toBe(100);
    expect(initialState.game.lifetime).toBe(0);
    expect(initialState.game.owned).toEqual({});
    expect(initialState.game.ledger.map((e) => [e.why, e.note])).toEqual([["gift", "Welcome gift"]]);
    expect(builtRooms(initialState.game.owned)).toEqual({ study: true, bedroom: false, kitchen: false, hearth: false, attic: false });
  });

  it("keeps things for a room until the room is built", () => {
    expect(offer(upgrade("fern")!, {}, 100, 100)).toEqual({ state: "needs", name: "Fern", cost: 20, needs: "Bedroom" });
    expect(offer(upgrade("room-bedroom")!, {}, 100, 0)).toEqual({ state: "buy", name: "Bedroom", cost: 80 });
    // the study's own things can be had straight away
    expect(offer(upgrade("plain-desk")!, {}, 100, 0).state).toBe("buy");
    let s = buy(initialState, "room-bedroom");
    expect(roomBuilt(s.game.owned, "bedroom")).toBe(true);
    expect(s.game.points).toBe(20);
    s = buy(s, "fern", MORNING + 1);
    expect(s.game.owned.fern).toBe(1);
  });

  it("opens the bigger rooms with the level", () => {
    expect(offer(upgrade("room-hearth")!, {}, 500, 0)).toMatchObject({ state: "locked", level: 2 });
    expect(offer(upgrade("room-hearth")!, {}, 500, 100)).toEqual({ state: "buy", name: "Living room", cost: 150 });
    // the kitchen waits for the living room
    expect(offer(upgrade("room-kitchen")!, {}, 500, 100)).toMatchObject({ state: "needs", needs: "Living room" });
    expect(offer(upgrade("room-kitchen")!, { "room-hearth": 1 }, 500, 100)).toEqual({ state: "buy", name: "Kitchen", cost: 200 });
    expect(offer(upgrade("room-attic")!, {}, 500, 100)).toMatchObject({ state: "locked", level: 3 });
  });

  it("starts an older flat over once, keeping its points, level and history", () => {
    const old = {
      ...initialState,
      game: { points: 35, lifetime: 420, owned: { bed: 1, sofa: 1 }, ledger: [{ at: 1, day: "2026-12-01", pts: 15, why: "task" as const, ref: "x" }] },
    };
    const once = load(save(old), new Date(MORNING));
    expect(once.game).toMatchObject({ points: 135, lifetime: 420, owned: {}, start: 2 });
    expect(once.game.ledger.map((e) => e.why)).toEqual(["task", "gift"]);
    // and never again
    expect(load(save(once), new Date(MORNING + DAY)).game).toEqual(once.game);
  });
});
