import { describe, expect, it } from "vitest";
import { isUndo, quickAdd, quickUndo, wallClock, zoneOffset, zoneOk } from "../src/data/quick";
import { load } from "../src/data/reducer";
import { applyOp } from "../src/data/protocol";

// 2025-12-09 17:06:40 UTC: already Wednesday the 10th, 4:06am, in Melbourne
const T0 = 1_765_300_000_000;
const MEL = "Australia/Melbourne";

let n = 0;
const ids = () => `id${++n}`;

describe("quick add's clock", () => {
  it("knows real time zones and nothing else", () => {
    expect(zoneOk(MEL)).toBe(true);
    expect(zoneOk("UTC")).toBe(true);
    expect(zoneOk("Mars/Olympus")).toBe(false);
    expect(zoneOk("<script>")).toBe(false);
    expect(zoneOk(5)).toBe(false);
  });

  it("reads the phone's wall clock, daylight saving included", () => {
    expect(zoneOffset(T0, MEL)).toBe(660);
    expect(zoneOffset(Date.UTC(2025, 6, 1), MEL)).toBe(600);
    expect(zoneOffset(T0, "UTC")).toBe(0);
    const w = wallClock(T0, MEL);
    expect([w.getFullYear(), w.getMonth() + 1, w.getDate(), w.getHours(), w.getMinutes()]).toEqual([2025, 12, 10, 4, 6]);
  });
});

describe("quick add", () => {
  const state = load(null, new Date(T0));

  it("adds to the shopping list, as changes made now in the phone's zone", () => {
    const r = quickAdd(state, "Add milk and eggs", T0, MEL, ids);
    expect(r.ok).toBe(true);
    expect(r.said).toBe("Added milk and eggs to the shopping list");
    expect(r.ops).toHaveLength(2);
    for (const op of r.ops) {
      expect(op).toMatchObject({ at: T0, tz: 660, action: { type: "shop/add", now: T0 } });
    }
    const after = r.ops.reduce(applyOp, state);
    expect(after.shopping.map((i) => i.name)).toEqual(["milk", "eggs"]);
  });

  it("reads “tomorrow” as the phone's tomorrow, not the server's", () => {
    // in UTC it's still the 9th, so a server reading it in UTC would say the 10th
    const task = quickAdd(state, "remind me to call Mum tomorrow", T0, MEL, ids);
    expect(task.ops[0].action).toMatchObject({ type: "task/add", title: "Call Mum", due: "2025-12-11", now: T0 });
    const event = quickAdd(state, "dentist on Friday at 3pm", T0, MEL, ids);
    expect(event.ops[0].action).toMatchObject({ type: "event/add", event: { title: "Dentist", date: "2025-12-12", start: "15:00" } });
    expect(event.said).toMatch(/Dentist/);
  });

  it("answers questions without changing anything", () => {
    const withMilk = quickAdd(state, "add milk", T0, MEL, ids).ops.reduce(applyOp, state);
    const r = quickAdd(withMilk, "what's on the shopping list", T0, MEL, ids);
    expect(r.ops).toEqual([]);
    expect(r.said).toContain("milk");
  });

  it("says what to try when it doesn't understand, and changes nothing", () => {
    const r = quickAdd(state, "how is the cat", T0, MEL, ids);
    expect(r.ok).toBe(false);
    expect(r.ops).toEqual([]);
    expect(r.said).toMatch(/Try “add milk”/);
    expect(quickAdd(state, "   ", T0, MEL, ids)).toMatchObject({ ok: false, ops: [] });
  });

  it("keeps what takes it back, and undoes it as changes made now", () => {
    const r = quickAdd(state, "add bread", T0, MEL, ids);
    const after = r.ops.reduce(applyOp, state);
    const back = quickUndo(r.undo!, T0 + 60_000, MEL, ids);
    expect(back[0]).toMatchObject({ at: T0 + 60_000, tz: 660 });
    expect(back.reduce(applyOp, after).shopping).toEqual([]);
  });

  it("hears “undo” however it's put", () => {
    for (const s of ["undo", "Undo that", "cancel that", "take that back", "Scratch that.", "never mind", "Lifeboard, undo the last one"]) expect(isUndo(s)).toBe(true);
    for (const s of ["undo the dishes", "add undo", "cancel the dentist"]) expect(isUndo(s)).toBe(false);
  });
});
