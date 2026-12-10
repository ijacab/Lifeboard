import { describe, expect, it } from "vitest";
import { rankTasks } from "../src/scene/glance";
import type { Task } from "../src/data/types";

const now = new Date(2026, 11, 9, 13, 0);
const task = (id: string, due: string | undefined, createdAt: number, done = false): Task => ({ id, title: `Task ${id}`, due, createdAt, done });

describe("rankTasks", () => {
  it("puts overdue first, then today, then by date, then undated, and skips done ones", () => {
    const ranked = rankTasks(
      [
        task("someday", undefined, 1),
        task("later", "2026-12-20", 2),
        task("soon", "2026-12-11", 3),
        task("today-b", "2026-12-09", 5),
        task("today-a", "2026-12-09", 4),
        task("old", "2026-12-01", 6),
        task("older", "2026-11-30", 7),
        task("done", "2026-12-01", 8, true),
      ],
      now,
    );
    expect(ranked.map((t) => t.id)).toEqual(["older", "old", "today-a", "today-b", "soon", "later", "someday"]);
  });

  it("labels each task for the panel", () => {
    const [overdue, today, tomorrow, undated] = rankTasks(
      [task("a", "2026-12-08", 1), task("b", "2026-12-09", 2), task("c", "2026-12-10", 3), task("d", undefined, 4)],
      now,
    );
    expect(overdue).toMatchObject({ due: "Overdue", tone: "overdue" });
    expect(today).toMatchObject({ due: "Today", tone: "today" });
    expect(tomorrow).toMatchObject({ due: "Tomorrow", tone: "soon" });
    expect(undated).toMatchObject({ due: undefined, tone: "none" });
  });

  it("keeps undated tasks in the order they were added", () => {
    const ranked = rankTasks([task("b", undefined, 2), task("a", undefined, 1), task("c", undefined, 3)], now);
    expect(ranked.map((t) => t.id)).toEqual(["a", "b", "c"]);
  });
});

describe("rankTasks, repeating", () => {
  it("says how a task repeats, and only when it does", () => {
    const now = new Date(2026, 11, 9, 9);
    const [bins, milk] = rankTasks(
      [
        { id: "b", title: "Bins", done: false, createdAt: 1, due: "2026-12-09", repeat: { kind: "weekly", every: 1, days: [3] } },
        { id: "m", title: "Milk", done: false, createdAt: 2 },
      ],
      now,
    );
    expect(bins.repeat).toBe("Every Wednesday");
    expect(milk.repeat).toBeUndefined();
  });
});

describe("publicGlance", () => {
  it("keeps only the furniture from someone else's flat", async () => {
    const { publicGlance } = await import("../src/scene/glance");
    const viewer = {
      home: { sofa: 2 },
      load: 3 as const,
      clear: true,
      streak: 4,
      clearSince: "14:20",
      points: 120,
      openTasks: 2,
      tasks: [{ id: "a", title: "Mine", tone: "today" as const }],
      todayLabel: { month: "DEC", day: "9", weekday: "Wednesday" },
      nextEvent: { when: "15:00", title: "Dentist" },
      later: [{ when: "Today · 19:30", title: "Dinner with Priya" }],
      temp: "21°",
      tempLevel: 0.6,
      clock: { h: 10, m: 5 },
      shopping: { count: 1, names: ["milk"] },
      korean: { ko: "다시", rom: "dasi", en: "again" },
    };
    const g = publicGlance({ rug: 1 }, viewer);
    expect(g.home).toEqual({ rug: 1 });
    expect(g).toMatchObject({ load: 0, clear: false, streak: 0, points: 0, openTasks: 0, tasks: [], shopping: { count: 0, names: [] } });
    expect(g.nextEvent).toBeUndefined();
    expect(g.clearSince).toBeUndefined();
    // the viewer's own clock and weather, so nothing says where the neighbour is
    expect(g.clock).toBe(viewer.clock);
    expect(g.temp).toBe("21°");
    expect(g.later).toBeUndefined();
    expect(JSON.stringify(g)).not.toMatch(/Mine|Dentist|Priya|milk|다시/);
  });
});
