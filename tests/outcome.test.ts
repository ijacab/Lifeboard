import { describe, expect, it } from "vitest";
import { outcome } from "../src/voice/outcome";
import { parseCommand } from "../src/data/commands";
import { initialState, reducer, type Action } from "../src/data/reducer";
import type { AppState } from "../src/data/types";

const now = new Date(2026, 11, 9, 10, 0);
let n = 0;
const ctx = (state: AppState, admin = true) => ({ state, now, newId: () => `id${++n}`, admin });
const run = (state: AppState, actions: Action[]) => actions.reduce((s, a) => reducer(s, a, now.getTime()), state);
const base: AppState = {
  ...initialState,
  tasks: [
    { id: "a", title: "Book the dentist", done: false, due: "2026-12-08", createdAt: 0 },
    { id: "b", title: "Pay the electricity bill", done: false, due: "2026-12-09", createdAt: 0 },
  ],
  events: [{ id: "e", title: "Dinner with Priya", date: "2026-12-09", start: "19:30" }],
  shopping: [{ id: "s", name: "milk", aisle: "dairy", got: false, addedAt: 0 }],
};
const say = (text: string, state = base) => outcome(parseCommand(text, now), ctx(state));

describe("what a command does", () => {
  it("adds a task, and undo takes it away", () => {
    const o = say("remind me to call Mum tomorrow");
    expect(o.said).toBe("Added “Call Mum” for tomorrow");
    const after = run(base, o.actions);
    expect(after.tasks.at(-1)).toMatchObject({ title: "Call Mum", due: "2026-12-10" });
    expect(run(after, o.undo!).tasks).toHaveLength(2);
  });

  it("adds a plan to the calendar", () => {
    const o = say("dentist on Friday at 3pm");
    expect(o.said).toBe("“Dentist” on Fri 11 Dec at 15:00".replace("Fri 11 Dec", new Date(2026, 11, 11).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })));
    expect(run(base, o.actions).events.at(-1)).toMatchObject({ title: "Dentist", date: "2026-12-11", start: "15:00" });
  });

  it("adds shopping, and undo leaves what was already there", () => {
    const o = say("add milk and eggs");
    expect(o.said).toBe("Added milk and eggs to the shopping list");
    const after = run(base, o.actions);
    expect(after.shopping.map((i) => i.name)).toEqual(["milk", "eggs"]);
    expect(run(after, o.undo!).shopping.map((i) => i.name)).toEqual(["milk"]);
  });

  it("sums up the week in a sentence, without changing anything", () => {
    // Wednesday: two things ticked this week
    const ticked = run(base, [
      { type: "task/toggle", id: "a", now: new Date(2026, 11, 7, 9).getTime() },
      { type: "task/toggle", id: "b", now: new Date(2026, 11, 8, 9).getTime() },
    ]);
    const o = say("how was my week", ticked);
    expect(o).toMatchObject({ ok: true, answer: true, actions: [] });
    expect(o.said).toMatch(/^2 things done so far this week/);
    expect(say("weekly review", base).said).toBe("Nothing ticked off yet this week, but it's early.");
  });

  it("ticks off the closest task, then the shopping, and earns points", () => {
    const o = say("tick off the dentist");
    expect(o.said).toBe("Ticked off “Book the dentist”");
    const after = run(base, o.actions);
    expect(after.tasks.find((t) => t.id === "a")?.done).toBe(true);
    // on top of the 100 every flat starts with
    expect(after.game.points).toBe(110);
    expect(run(after, o.undo!).game.points).toBe(100);
    expect(say("got the milk").actions).toEqual([{ type: "shop/toggle", id: "s" }]);
    expect(say("tick off the hike").ok).toBe(false);
  });

  it("answers questions without changing anything", () => {
    expect(say("what's on today")).toMatchObject({ answer: true, actions: [], said: "Today: Dinner with Priya at 19:30. 2 to do: Book the dentist and Pay the electricity bill." });
    expect(say("what do we need").said).toBe("1 on the list: milk.");
    expect(say("how many points do I have").said).toBe("100 points to spend. Level 1, Empty flat.");
    expect(say("what's the weather").said).toBe("No weather yet.");
    expect(say("word of the day?").said).toMatch(/^Today's word is /);
    // the Korean word is the admin's alone
    expect(outcome(parseCommand("word of the day?", now), ctx(base, false)).said).toBe("I don't know that one.");
  });

  it("owns up when it doesn't follow", () => {
    expect(say("what is the meaning of life")).toMatchObject({ ok: false, actions: [] });
  });
});
