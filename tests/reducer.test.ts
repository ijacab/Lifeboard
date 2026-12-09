import { describe, expect, it } from "vitest";
import { initialState, lampOn, load, reducer, save } from "../src/data/reducer";
import type { AppState } from "../src/data/types";

const add = (s: AppState, title: string, id: string, due?: string) => reducer(s, { type: "task/add", title, id, due, now: 1 });

describe("tasks", () => {
  it("adds trimmed tasks and ignores blank ones", () => {
    let s = add(initialState, "  Water the herbs ", "a");
    s = add(s, "   ", "b");
    expect(s.tasks).toHaveLength(1);
    expect(s.tasks[0]).toMatchObject({ id: "a", title: "Water the herbs", done: false });
  });

  it("toggles done and records when", () => {
    let s = add(initialState, "x", "a");
    s = reducer(s, { type: "task/toggle", id: "a", now: 42 });
    expect(s.tasks[0]).toMatchObject({ done: true, doneAt: 42 });
    s = reducer(s, { type: "task/toggle", id: "a", now: 50 });
    expect(s.tasks[0].done).toBe(false);
    expect(s.tasks[0].doneAt).toBeUndefined();
  });

  it("edits title and clears a due date with null", () => {
    let s = add(initialState, "x", "a", "2026-12-08");
    s = reducer(s, { type: "task/edit", id: "a", title: "y", due: null });
    expect(s.tasks[0].title).toBe("y");
    expect(s.tasks[0].due).toBeUndefined();
    s = reducer(s, { type: "task/edit", id: "a", title: "  " });
    expect(s.tasks[0].title).toBe("y");
  });

  it("clears only finished tasks", () => {
    let s = add(add(initialState, "a", "a"), "b", "b");
    s = reducer(s, { type: "task/toggle", id: "a", now: 1 });
    s = reducer(s, { type: "task/clearDone" });
    expect(s.tasks.map((t) => t.id)).toEqual(["b"]);
  });
});

describe("lamps", () => {
  it("follows the automatic state until it flips", () => {
    let s = reducer(initialState, { type: "lamp/toggle", room: "study", autoOn: false });
    expect(lampOn(s, "study", false)).toBe(true);
    // night falls: the hand setting is forgotten
    expect(lampOn(s, "study", true)).toBe(true);
    s = reducer(s, { type: "lamp/toggle", room: "study", autoOn: true });
    expect(lampOn(s, "study", true)).toBe(false);
    expect(lampOn(s, "study", false)).toBe(false);
    s = reducer(s, { type: "lamp/resetAll" });
    expect(lampOn(s, "study", true)).toBe(true);
  });

  it("gives an older save's bedroom lamp the automatic state", () => {
    const old = load(JSON.stringify({ ...initialState, lamps: { study: { on: true, autoWas: false } } }));
    expect(lampOn(old, "bedroom", true)).toBe(true);
    expect(lampOn(old, "bedroom", false)).toBe(false);
  });
});

describe("storage", () => {
  it("round-trips and survives junk", () => {
    const today = new Date(2026, 11, 9);
    const fresh = { ...initialState, korean: { ...initialState.korean, start: "2026-12-09" } };
    const s = add(fresh, "keep me", "a");
    expect(load(save(s), today)).toEqual(s);
    expect(load("not json", today)).toEqual(fresh);
    expect(load(null, today)).toEqual(fresh);
    // a save from before the game gets a new one, with the welcome gift dated today
    const bare = load(JSON.stringify({ version: 2 }), today);
    expect({ ...bare, game: fresh.game }).toEqual(fresh);
    expect(bare.game).toMatchObject({ points: 100, lifetime: 0, owned: {}, start: 2 });
    expect(bare.game.ledger[0].day).toBe("2026-12-09");
  });

  it("fills settings added later", () => {
    const old = { version: 1, tasks: [], events: [], settings: { unit: "f" } };
    expect(load(JSON.stringify(old)).settings).toEqual({ unit: "f", clock: "24", kiosk: false, dimFrom: "23:00", dimTo: "06:30", voice: false, koreanMeaning: "show", koreanCardAudio: false, koreanAutoSay: false, colesPostcode: "3000" });
  });
});

describe("version 2", () => {
  it("moves a version 1 save forward without losing anything", () => {
    const v1 = JSON.stringify({ version: 1, tasks: [{ id: "a", title: "x", done: false, createdAt: 1 }], events: [], settings: { unit: "f" }, lamps: {} });
    const s = load(v1);
    expect(s.version).toBe(3);
    expect(s.game).toMatchObject({ points: 100, lifetime: 0, owned: {}, start: 2 });
    expect(s.tasks).toHaveLength(1);
    expect(s.settings.unit).toBe("f");
    expect(s.settings.voice).toBe(false);
    expect(s.shopping).toEqual([]);
    expect(s.korean).toMatchObject({ marks: {}, box: {} });
    expect(load(save(s))).toEqual(s);
  });

  it("restores a task exactly as it was", () => {
    let s = add(initialState, "x", "a");
    const before = s.tasks[0];
    s = reducer(s, { type: "task/toggle", id: "a", now: 5 });
    s = reducer(s, { type: "task/restore", task: before });
    expect(s.tasks[0]).toEqual(before);
  });
});

describe("repeating tasks", () => {
  const noon = (key: string) => new Date(`${key}T12:00:00`).getTime();

  it("moves on to the next day instead of finishing", () => {
    let s = reducer(initialState, { type: "task/add", id: "bins", title: "Bins out", due: "2026-12-07", repeat: { kind: "weekly", every: 1, days: [1] }, now: noon("2026-12-01") });
    // done on time, Monday 7th: next Monday
    s = reducer(s, { type: "task/toggle", id: "bins", now: noon("2026-12-07") });
    expect(s.tasks[0]).toMatchObject({ done: false, due: "2026-12-14", lastDoneAt: noon("2026-12-07") });
    // done late, on Wednesday 16th: the Monday after
    s = reducer(s, { type: "task/toggle", id: "bins", now: noon("2026-12-16") });
    expect(s.tasks[0].due).toBe("2026-12-21");
    // done early, on Saturday 19th: still the Monday after next
    s = reducer(s, { type: "task/toggle", id: "bins", now: noon("2026-12-19") });
    expect(s.tasks[0].due).toBe("2026-12-28");
  });

  it("gives a new repeating task without a date its first day", () => {
    const wed = noon("2026-12-09");
    const s = reducer(initialState, { type: "task/add", id: "a", title: "Gym", repeat: { kind: "weekly", every: 1, days: [5] }, now: wed });
    expect(s.tasks[0].due).toBe("2026-12-11");
    const d = reducer(initialState, { type: "task/add", id: "b", title: "Stretch", repeat: { kind: "daily", every: 1 }, now: wed });
    expect(d.tasks[0].due).toBe("2026-12-09");
  });
});

describe("all clear", () => {
  const at = (key: string, h = 12) => new Date(`${key}T${String(h).padStart(2, "0")}:00:00`).getTime();

  it("notes the moment and the day the last thing due is done", () => {
    let s = reducer(initialState, { type: "task/add", id: "a", title: "a", now: at("2026-12-09", 9) });
    s = reducer(s, { type: "task/add", id: "b", title: "b", due: "2026-12-20", now: at("2026-12-09", 9) });
    expect(s.clearSince).toBeUndefined();
    s = reducer(s, { type: "task/toggle", id: "a", now: at("2026-12-09", 14) });
    // b is only due later, so today is clear
    expect(s.clearSince).toBe(at("2026-12-09", 14));
    expect(s.clearDays).toEqual(["2026-12-09"]);
    s = reducer(s, { type: "task/add", id: "c", title: "c", now: at("2026-12-09", 15) });
    expect(s.clearSince).toBeUndefined();
    expect(s.clearDays).toEqual(["2026-12-09"]);
  });
});

describe("shopping", () => {
  const shop = (s: AppState, name: string, id: string, qty?: string) => reducer(s, { type: "shop/add", id, name, qty, aisle: "other", now: 1 });

  it("adds, merges a repeat, and takes it back out of the trolley", () => {
    let s = shop(initialState, "Milk", "m");
    s = reducer(s, { type: "shop/toggle", id: "m" });
    s = shop(s, " milk ", "m2", "2");
    expect(s.shopping).toHaveLength(1);
    expect(s.shopping[0]).toMatchObject({ got: false, qty: "2" });
  });

  it("clears the trolley into the history", () => {
    let s = shop(shop(initialState, "Milk", "m"), "Eggs", "e");
    s = reducer(s, { type: "shop/toggle", id: "m" });
    s = reducer(s, { type: "shop/clearGot", now: 10 });
    expect(s.shopping.map((i) => i.name)).toEqual(["Eggs"]);
    expect(s.shopHistory).toEqual([{ name: "Milk", count: 1, last: 10 }]);
    s = shop(s, "milk", "m3");
    s = reducer(s, { type: "shop/toggle", id: "m3" });
    s = reducer(s, { type: "shop/clearGot", now: 20 });
    expect(s.shopHistory[0]).toEqual({ name: "Milk", count: 2, last: 20 });
  });
});

describe("korean", () => {
  it("moves a word up a box when known and back to the first when not", () => {
    let s = reducer(initialState, { type: "korean/review", id: "w1", knew: true });
    s = reducer(s, { type: "korean/review", id: "w1", knew: true });
    expect(s.korean.box.w1).toBe(3);
    s = reducer(s, { type: "korean/review", id: "w1", knew: false });
    expect(s.korean.box.w1).toBe(1);
    expect(s.korean.marks.w1).toBe("learning");
    s = reducer(s, { type: "korean/mark", id: "w1", mark: null });
    expect(s.korean.marks.w1).toBeUndefined();
  });
});

describe("shopping, undo a clear", () => {
  it("puts the trolley and the history back as they were", () => {
    let s = reducer(initialState, { type: "shop/add", id: "a", name: "milk", aisle: "dairy", now: 1 });
    s = reducer(s, { type: "shop/toggle", id: "a" });
    const before = { shopping: s.shopping, shopHistory: s.shopHistory };
    s = reducer(s, { type: "shop/clearGot", now: 5 });
    expect(s.shopping).toHaveLength(0);
    expect(s.shopHistory).toHaveLength(1);
    s = reducer(s, { type: "shop/unclear", ...before });
    expect(s.shopping.map((i) => i.name)).toEqual(["milk"]);
    expect(s.shopHistory).toHaveLength(0);
  });
});
