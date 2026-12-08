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
    const s = add(initialState, "keep me", "a");
    expect(load(save(s))).toEqual(s);
    expect(load("not json")).toEqual(initialState);
    expect(load(null)).toEqual(initialState);
    expect(load(JSON.stringify({ version: 2 }))).toEqual(initialState);
  });

  it("fills settings added later", () => {
    const old = { version: 1, tasks: [], events: [], settings: { unit: "f" } };
    expect(load(JSON.stringify(old)).settings).toEqual({ unit: "f", clock: "24", kiosk: false, dimFrom: "23:00", dimTo: "06:30" });
  });
});
