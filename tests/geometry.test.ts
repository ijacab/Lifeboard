import { describe, expect, it } from "vitest";
import { FLAT, ROOMS, SCENE, overviewFrame, roomHull } from "../src/scene/geometry";
import { bounds, iso, type P2, type Rect } from "../src/iso/projection";

function inside(p: P2, poly: P2[]): boolean {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

const centre = (ps: P2[]): P2 => [ps.reduce((a, p) => a + p[0], 0) / ps.length, ps.reduce((a, p) => a + p[1], 0) / ps.length];

describe("rooms", () => {
  it("has five rooms on keys 1 to 5", () => {
    expect(ROOMS.map((r) => r.key)).toEqual(["1", "2", "3", "4", "5"]);
    expect(new Set(ROOMS.map((r) => r.id)).size).toBe(5);
  });

  it("keeps each room's tap area off the middle of every other room", () => {
    for (const a of ROOMS)
      for (const b of ROOMS) {
        if (a === b) continue;
        expect(inside(centre(roomHull(b)), roomHull(a)), `${a.id} covers ${b.id}`).toBe(false);
      }
  });

  it("puts the bedroom lamp inside the bedroom", () => {
    const bed = ROOMS.find((r) => r.id === "bedroom")!;
    const [x, y, z] = bed.lamp;
    const xs = bed.hullPts.map((p) => p[0]);
    const ys = bed.hullPts.map((p) => p[1]);
    const zs = bed.hullPts.map((p) => p[2]);
    expect(x).toBeGreaterThan(Math.min(...xs));
    expect(x).toBeLessThan(Math.max(...xs));
    expect(y).toBeGreaterThan(Math.min(...ys));
    expect(y).toBeLessThan(Math.max(...ys));
    expect(z).toBeGreaterThan(Math.min(...zs));
    expect(z).toBeLessThan(Math.max(...zs));
  });
});

describe("the overview frames the rooms you own", () => {
  const none = { study: true, bedroom: false, kitchen: false, hearth: false, attic: false };
  const all = { study: true, bedroom: true, kitchen: true, hearth: true, attic: true };
  const inside = (a: Rect, b: Rect) => a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h;

  it("is the whole flat, exactly as before, once everything is bought", () => {
    expect(overviewFrame(all, false)).toEqual(FLAT);
    expect(overviewFrame(all, true)).toEqual(SCENE);
  });

  it("closes in on the study alone, and widens as rooms are bought", () => {
    const one = overviewFrame(none, true);
    expect(inside(one, FLAT)).toBe(true);
    expect(one.w * one.h).toBeLessThan(FLAT.w * FLAT.h * 0.3);
    expect(inside(roomFrameIso("study"), { ...one, y: one.y - 2, h: one.h + 2 })).toBe(true);
    const two = overviewFrame({ ...none, bedroom: true }, true);
    expect(two.w).toBeGreaterThan(one.w);
    expect(two.x).toBeLessThan(one.x);
  });

  it("takes in a room being shopped for", () => {
    const shop = overviewFrame(none, false, "attic");
    expect(shop.x + shop.w).toBeGreaterThan(overviewFrame(none, false).x + overviewFrame(none, false).w);
  });
});

function roomFrameIso(id: string): Rect {
  const r = ROOMS.find((x) => x.id === id)!;
  return bounds(r.hullPts.map(iso));
}
