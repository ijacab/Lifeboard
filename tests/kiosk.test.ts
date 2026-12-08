import { describe, expect, it } from "vitest";
import { DRIFT_PX, dimmedAt, driftAt, minutesOf, readKioskFlags, wakeOnly } from "../src/kiosk";

const at = (h: number, m: number) => new Date(2026, 11, 8, h, m);

describe("burn-in drift", () => {
  it("stays within a few pixels", () => {
    for (let t = 0; t < 24 * 60; t += 7) {
      const { x, y } = driftAt(new Date(2026, 0, 1, 0, t));
      expect(Math.abs(x)).toBeLessThanOrEqual(DRIFT_PX);
      expect(Math.abs(y)).toBeLessThanOrEqual(DRIFT_PX);
    }
  });

  it("moves slowly: no more than a pixel or two a minute", () => {
    for (let t = 0; t < 4 * 60; t++) {
      const a = driftAt(new Date(2026, 0, 1, 0, t));
      const b = driftAt(new Date(2026, 0, 1, 0, t + 1));
      expect(Math.abs(a.x - b.x) + Math.abs(a.y - b.y)).toBeLessThanOrEqual(2);
    }
  });

  it("visits both sides", () => {
    const xs = Array.from({ length: 120 }, (_, i) => driftAt(new Date(2026, 0, 1, 0, i)).x);
    expect(Math.min(...xs)).toBeLessThan(0);
    expect(Math.max(...xs)).toBeGreaterThan(0);
  });
});

describe("quiet hours", () => {
  it("reads HH:MM", () => {
    expect(minutesOf("06:30")).toBe(390);
    expect(minutesOf("23:00")).toBe(1380);
    expect(minutesOf("25:00")).toBeUndefined();
    expect(minutesOf("")).toBeUndefined();
  });

  it("dims across midnight", () => {
    expect(dimmedAt(at(23, 30), "23:00", "06:30")).toBe(true);
    expect(dimmedAt(at(3, 0), "23:00", "06:30")).toBe(true);
    expect(dimmedAt(at(6, 30), "23:00", "06:30")).toBe(false);
    expect(dimmedAt(at(12, 0), "23:00", "06:30")).toBe(false);
    expect(dimmedAt(at(22, 59), "23:00", "06:30")).toBe(false);
  });

  it("dims within a day", () => {
    expect(dimmedAt(at(14, 0), "13:00", "15:00")).toBe(true);
    expect(dimmedAt(at(15, 0), "13:00", "15:00")).toBe(false);
  });

  it("never dims with no hours or broken ones", () => {
    expect(dimmedAt(at(1, 0), "23:00", "23:00")).toBe(false);
    expect(dimmedAt(at(1, 0), "", "06:30")).toBe(false);
  });
});

describe("waking", () => {
  it("a touch on a sleeping or dimmed screen only wakes it", () => {
    expect(wakeOnly(true, false)).toBe(true);
    expect(wakeOnly(false, true)).toBe(true);
    expect(wakeOnly(false, false)).toBe(false);
  });
});

describe("flags in the address", () => {
  it("reads kiosk and low power", () => {
    expect(readKioskFlags("?kiosk=1")).toEqual({ kiosk: true, lowPower: undefined });
    expect(readKioskFlags("?kiosk&lowpower=0")).toEqual({ kiosk: true, lowPower: false });
    expect(readKioskFlags("")).toEqual({ kiosk: undefined, lowPower: undefined });
  });
});
