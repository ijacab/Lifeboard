import { describe, expect, it } from "vitest";
import { describeRepeat, nextDue } from "../src/data/repeat";
import { clearStreak } from "../src/data/tasks";

describe("nextDue", () => {
  it("steps daily patterns from their anchor", () => {
    expect(nextDue({ kind: "daily", every: 1 }, "2026-12-09")).toBe("2026-12-10");
    expect(nextDue({ kind: "daily", every: 3 }, "2026-12-09", "2026-12-01")).toBe("2026-12-10");
    expect(nextDue({ kind: "daily", every: 1 }, "2026-12-31")).toBe("2027-01-01");
  });

  it("finds the next chosen weekday", () => {
    // Wed 9 Dec 2026 -> Mon 14, then weekdays -> Thu 10
    expect(nextDue({ kind: "weekly", every: 1, days: [1] }, "2026-12-09")).toBe("2026-12-14");
    expect(nextDue({ kind: "weekly", every: 1, days: [1, 2, 3, 4, 5] }, "2026-12-09")).toBe("2026-12-10");
    expect(nextDue({ kind: "weekly", every: 1, days: [1, 2, 3, 4, 5] }, "2026-12-11")).toBe("2026-12-14");
    // no days given: the anchor's weekday
    expect(nextDue({ kind: "weekly", every: 1 }, "2026-12-09", "2026-12-04")).toBe("2026-12-11");
  });

  it("keeps every other week on the anchor's weeks", () => {
    const fortnightly = { kind: "weekly" as const, every: 2, days: [5] };
    expect(nextDue(fortnightly, "2026-12-04", "2026-12-04")).toBe("2026-12-18");
    expect(nextDue(fortnightly, "2026-12-09", "2026-12-04")).toBe("2026-12-18");
    expect(nextDue(fortnightly, "2026-12-18", "2026-12-04")).toBe("2027-01-01");
  });

  it("keeps the day of the month, using the last day in short months", () => {
    expect(nextDue({ kind: "monthly", every: 1 }, "2026-12-14", "2026-12-14")).toBe("2027-01-14");
    expect(nextDue({ kind: "monthly", every: 1 }, "2027-01-31", "2027-01-31")).toBe("2027-02-28");
    expect(nextDue({ kind: "monthly", every: 1 }, "2027-02-28", "2027-01-31")).toBe("2027-03-31");
    expect(nextDue({ kind: "monthly", every: 3 }, "2026-12-20", "2026-11-15")).toBe("2027-02-15");
  });
});

describe("describeRepeat", () => {
  it("reads naturally", () => {
    expect(describeRepeat({ kind: "daily", every: 1 })).toBe("Every day");
    expect(describeRepeat({ kind: "weekly", every: 1, days: [1, 2, 3, 4, 5] })).toBe("Weekdays");
    expect(describeRepeat({ kind: "weekly", every: 1, days: [1] })).toBe("Every Monday");
    expect(describeRepeat({ kind: "weekly", every: 2, days: [5] })).toBe("Every 2 weeks on Fri");
    expect(describeRepeat({ kind: "weekly", every: 1, days: [4, 1] })).toBe("Every Mon, Thu");
    expect(describeRepeat({ kind: "monthly", every: 1 }, "2026-12-01")).toBe("Monthly on the 1st");
    expect(describeRepeat({ kind: "monthly", every: 1 }, "2026-12-22")).toBe("Monthly on the 22nd");
  });
});

describe("clearStreak", () => {
  const today = new Date(2026, 11, 9, 15);
  it("counts days in a row, including a clear spell still running", () => {
    expect(clearStreak(["2026-12-07", "2026-12-08"], undefined, false, today)).toBe(2);
    expect(clearStreak(["2026-12-06"], undefined, false, today)).toBe(0);
    expect(clearStreak(["2026-12-07"], new Date(2026, 11, 7, 18).getTime(), true, today)).toBe(3);
    expect(clearStreak([], undefined, false, today)).toBe(0);
  });
});
