import { describe, expect, it } from "vitest";
import { comingUp } from "../src/data/calendarSource";
import { DEVICE_SETTINGS } from "../src/data/protocol";
import { viewFromSearch } from "../src/kiosk";

describe("the plain list view", () => {
  const now = new Date(2026, 11, 16, 13, 0);
  const ev = (id: string, date: string, start?: string, end?: string) => ({ id, title: id, date, start, end });

  it("lists the week's plans by day, leaving out what's over and what's past the week", () => {
    const days = comingUp(
      [ev("over", "2026-12-16", "09:00", "10:00"), ev("dinner", "2026-12-16", "19:30"), ev("all-day", "2026-12-17"), ev("dentist", "2026-12-17", "15:00", "16:00"), ev("far", "2026-12-23", "10:00")],
      now,
      "24",
    );
    expect(days.map((d) => d.day)).toEqual(["Today", "Tomorrow"]);
    expect(days[0].plans.map((p) => p.title)).toEqual(["dinner"]);
    expect(days[1].plans).toEqual([
      { id: "all-day", time: "All day", title: "all-day" },
      { id: "dentist", time: "15:00–16:00", title: "dentist" },
    ]);
  });

  it("is this screen's own choice, never the household's", () => {
    expect(DEVICE_SETTINGS).toContain("view");
  });

  it("keeps the light or dark theme on this screen only", () => {
    expect(DEVICE_SETTINGS).toContain("theme");
  });

  it("can be chosen for one visit with ?view=", () => {
    expect(viewFromSearch("?view=list")).toBe("list");
    expect(viewFromSearch("?time=13:00&view=house")).toBe("house");
    expect(viewFromSearch("?view=grid")).toBeUndefined();
  });
});
