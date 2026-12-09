import { describe, expect, it } from "vitest";
import { fitView, visibleArea, type Reserve, type Size } from "../src/scene/camera";
import { placeNeighbours, slotRect } from "../src/scene/Neighbours";

const FLAT = { x: -6.7, y: -12.8, w: 24.4, h: 21.4 };
/** The overview Scene frames: beside the glance panel, or on a phone with none. */
const overview = (size: Size, reserve: Reserve | null) => fitView(FLAT, size, visibleArea(size, false, reserve), size.w < 600 ? 4 : 8, reserve ? 0.5 : 0.3);

const WIDE: [Size, Reserve] = [{ w: 1280, h: 800 }, { right: 416, bottom: 378 }];
const HD: [Size, Reserve] = [{ w: 1920, h: 1080 }, { right: 416, bottom: 378 }];
const HALL: [Size, Reserve] = [{ w: 800, h: 480 }, { right: 284, bottom: 300 }];

describe("placing friends' flats in the city", () => {
  it("fits them beside ours, below the glance panel, inside the view, without overlapping", () => {
    for (const [size, reserve] of [WIDE, HD, HALL]) {
      const view = overview(size, reserve);
      const k = view.w / size.w;
      const slots = placeNeighbours(view, size, reserve, 3);
      expect(slots.length).toBeGreaterThan(0);
      const rects = slots.map(slotRect);
      for (const r of rects) {
        expect(r.x + r.w).toBeLessThanOrEqual(-6.35); // left of our flat
        expect(r.y).toBeGreaterThanOrEqual(view.y + reserve.bottom * k); // below the panel
        expect(r.y + r.h).toBeLessThanOrEqual(view.y + view.h);
        expect(r.x + r.w / 2).toBeGreaterThanOrEqual(view.x); // at least half in sight
      }
      for (let i = 1; i < rects.length; i++) {
        expect(rects[i].x + rects[i].w).toBeLessThan(rects[i - 1].x); // side by side
        expect(slots[i].s).toBeLessThan(slots[i - 1].s); // further off, smaller
      }
    }
  });

  it("shows two on a laptop and one on the hallway screen", () => {
    expect(placeNeighbours(overview(...WIDE), WIDE[0], WIDE[1], 3)).toHaveLength(2);
    expect(placeNeighbours(overview(...HALL), HALL[0], HALL[1], 3)).toHaveLength(1);
  });

  it("keeps to the most asked for", () => {
    expect(placeNeighbours(overview(...HD), HD[0], HD[1], 1)).toHaveLength(1);
    expect(placeNeighbours(overview(...HD), HD[0], HD[1], 0)).toHaveLength(0);
  });

  it("finds no room on a phone, where ours fills the width", () => {
    const phone = { w: 412, h: 915 };
    expect(placeNeighbours(overview(phone, null), phone, null, 3)).toEqual([]);
  });
});
