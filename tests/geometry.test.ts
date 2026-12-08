import { describe, expect, it } from "vitest";
import { ROOMS, roomHull } from "../src/scene/geometry";
import type { P2 } from "../src/iso/projection";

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
