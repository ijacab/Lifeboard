import { describe, expect, it } from "vitest";
import { fitView, visibleArea, CHROME } from "../src/scene/camera";
import { hull, iso } from "../src/iso/projection";

describe("camera", () => {
  it("keeps the viewport's aspect ratio", () => {
    const vp = { w: 1200, h: 800 };
    const v = fitView({ x: 0, y: 0, w: 10, h: 10 }, vp, visibleArea(vp, false), 0);
    expect(v.w / v.h).toBeCloseTo(1.5);
  });

  it("centres the frame in the area a side sheet leaves", () => {
    const vp = { w: 1400, h: 900 };
    const area = visibleArea(vp, true);
    expect(area.w).toBeLessThan(vp.w);
    const frame = { x: 0, y: 0, w: 10, h: 5 };
    const v = fitView(frame, vp, area, 0);
    const s = vp.w / v.w;
    expect((frame.x + frame.w / 2 - v.x) * s).toBeCloseTo(area.x + area.w / 2);
    expect((frame.y + frame.h / 2 - v.y) * s).toBeCloseTo(area.y + area.h / 2);
  });

  it("puts a phone's sheet at the bottom", () => {
    const area = visibleArea({ w: 390, h: 844 }, true);
    expect(area.w).toBe(390);
    expect(area.y).toBe(CHROME.top);
    expect(area.h).toBeLessThan(844 / 2);
  });
});

describe("projection", () => {
  it("projects the axes isometrically", () => {
    const [x1, y1] = iso([1, 0, 0]);
    const [x2, y2] = iso([0, 1, 0]);
    expect(x1).toBeCloseTo(-x2);
    expect(y1).toBeCloseTo(y2);
    expect(iso([0, 0, 1])).toEqual([0, -1]);
  });

  it("finds convex hulls", () => {
    const h = hull([[0, 0], [1, 0], [1, 1], [0, 1], [0.5, 0.5]]);
    expect(h).toHaveLength(4);
  });
});
