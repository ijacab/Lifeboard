import { describe, expect, it } from "vitest";
import { addDays, dayKey, formatTime, fromDayKey, relativeDay } from "../src/data/dates";
import { nextEvent } from "../src/data/calendarSource";
import { monthGrid } from "../src/sheets/CalendarSheet";

describe("dates", () => {
  it("formats keys in local time", () => {
    expect(dayKey(new Date(2026, 0, 5))).toBe("2026-01-05");
    expect(dayKey(fromDayKey("2026-12-31"))).toBe("2026-12-31");
    expect(dayKey(addDays(new Date(2026, 11, 31), 1))).toBe("2027-01-01");
  });

  it("formats times for both clocks", () => {
    expect(formatTime("09:05", "24")).toBe("09:05");
    expect(formatTime("00:00", "12")).toBe("12am");
    expect(formatTime("12:30", "12")).toBe("12:30pm");
    expect(formatTime("19:00", "12")).toBe("7pm");
  });

  it("names nearby days", () => {
    const today = new Date(2026, 11, 8, 10);
    expect(relativeDay("2026-12-08", today)).toBe("Today");
    expect(relativeDay("2026-12-09", today)).toBe("Tomorrow");
    expect(relativeDay("2026-12-07", today)).toBe("Yesterday");
  });

  it("builds Monday-first month grids", () => {
    const g = monthGrid(2026, 11); // December 2026 starts on a Tuesday
    expect(g.length % 7).toBe(0);
    expect(dayKey(g[0])).toBe("2026-11-30");
    expect(g.some((d) => dayKey(d) === "2026-12-31")).toBe(true);
  });
});

describe("nextEvent", () => {
  const events = [
    { id: "a", title: "Breakfast", date: "2026-12-08", start: "08:00", end: "09:00" },
    { id: "b", title: "All day", date: "2026-12-08" },
    { id: "c", title: "Dentist", date: "2026-12-08", start: "15:30" },
    { id: "d", title: "Tomorrow", date: "2026-12-09", start: "07:00" },
    { id: "e", title: "Past", date: "2026-12-01" },
  ];

  it("skips what has finished", () => {
    expect(nextEvent(events, "2026-12-08", 10 * 60)?.id).toBe("b");
    expect(nextEvent(events.filter((e) => e.id !== "b"), "2026-12-08", 10 * 60)?.id).toBe("c");
  });

  it("keeps an event without an end for an hour", () => {
    const rest = events.filter((e) => e.id !== "b");
    expect(nextEvent(rest, "2026-12-08", 16 * 60)?.id).toBe("c");
    expect(nextEvent(rest, "2026-12-08", 16 * 60 + 31)?.id).toBe("d");
  });
});
