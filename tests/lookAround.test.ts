import { describe, expect, it } from "vitest";
import { clampView, panView, zoomView, ZOOM } from "../src/scene/lookAround";
import { shownRegion } from "../src/scene/usePixelArt";

const home = { x: 0, y: 0, w: 100, h: 100 };

describe("looking round the flat by hand", () => {
  it("moves the view so the picture follows the finger", () => {
    // 400px for 100 units: 4px a unit, so 40px right is 10 units, and the view goes the other way
    expect(panView(home, 40, -20, 400, 400)).toEqual({ x: -10, y: 5, w: 100, h: 100 });
  });

  it("keeps the point under a pinch's midpoint under it as it zooms", () => {
    const at = { x: 100, y: 300 };
    const v = zoomView(home, 0.5, at, at, 400, 400);
    expect(v.w).toBe(50);
    const before = shownRegion(home, 400, 400), after = shownRegion(v, 400, 400);
    expect(before.x + at.x / before.s).toBeCloseTo(after.x + at.x / after.s);
    expect(before.y + at.y / before.s).toBeCloseTo(after.y + at.y / after.s);
  });

  it("follows the midpoint as it moves", () => {
    const v = zoomView(home, 1, { x: 200, y: 200 }, { x: 240, y: 200 }, 400, 400);
    expect(v.x).toBeCloseTo(-10);
  });

  it("won't zoom too far in or out, or wander off the flat", () => {
    expect(clampView({ x: 40, y: 40, w: 5, h: 5 }, home).w).toBeCloseTo(ZOOM.in * 100);
    expect(clampView({ x: 0, y: 0, w: 1000, h: 1000 }, home).w).toBeCloseTo(ZOOM.out * 100);
    const far = clampView({ x: 900, y: -900, w: 50, h: 50 }, home);
    expect(far.x + far.w / 2).toBe(100);
    expect(far.y + far.h / 2).toBe(0);
  });
});
