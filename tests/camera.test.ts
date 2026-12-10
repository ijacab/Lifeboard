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

  it("can sit a short frame high in a tall area", () => {
    const vp = { w: 400, h: 900 };
    const area = visibleArea(vp, false);
    const frame = { x: 0, y: 0, w: 10, h: 8 };
    const top = (v: { y: number; w: number }) => (frame.y - v.y) * (vp.w / v.w);
    const centred = fitView(frame, vp, area, 0);
    const high = fitView(frame, vp, area, 0, 0.3);
    const flush = fitView(frame, vp, area, 0, 0);
    expect(top(flush)).toBeCloseTo(area.y);
    expect(top(high)).toBeLessThan(top(centred));
    expect(top(high)).toBeGreaterThan(top(flush));
    // the size doesn't change, only where it sits
    expect(high.w).toBeCloseTo(centred.w);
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

  it("frames the building beside a glance column and below a glance band", () => {
    const side = visibleArea({ w: 1180, h: 820 }, false, { right: 393, bottom: 640 });
    expect(side.x).toBeGreaterThan(393);
    expect(side.x + side.w).toBe(1180);
    const band = visibleArea({ w: 820, h: 1180 }, false, { right: 804, bottom: 376 });
    expect(band.x).toBe(0);
    expect(band.y).toBeGreaterThan(376);
    expect(band.y + band.h).toBe(1180 - CHROME.bottom);
  });

  it("keeps the building beside the hallway display's wide card, full height", () => {
    const side = visibleArea({ w: 1280, h: 720 }, false, { right: 736, bottom: 704 });
    expect(side.x).toBeGreaterThan(736);
    expect(side.w).toBeGreaterThan(500);
    expect(side.h).toBeGreaterThan(600);
  });

  it("ignores the glance panel while a sheet is open", () => {
    const vp = { w: 1180, h: 820 };
    expect(visibleArea(vp, true, { right: 393, bottom: 640 })).toEqual(visibleArea(vp, true));
  });
});
