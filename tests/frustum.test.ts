import { describe, expect, it } from "vitest";
import { frustumOutline, ringPts } from "../src/scene/furniture";
import type { P2 } from "../src/iso/projection";

/** Whether a point is inside (or on) a convex polygon, either winding. */
function inside(poly: P2[], [x, y]: P2): boolean {
  let sign = 0;
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i];
    const [bx, by] = poly[(i + 1) % poly.length];
    const c = (bx - ax) * (y - ay) - (by - ay) * (x - ax);
    if (Math.abs(c) < 1e-6) continue;
    const s = Math.sign(c);
    if (sign === 0) sign = s;
    else if (s !== sign) return false;
  }
  return true;
}

describe("lampshade outline", () => {
  it("holds both end circles, so the shade meets its rim and its top", () => {
    const at = [3, 2, 1] as const;
    const out = frustumOutline(at, 0.42, 0.3, 0.55);
    for (const p of [...ringPts(at, 0.42), ...ringPts([3, 2, 1.55], 0.3)]) expect(inside(out, p)).toBe(true);
  });

  it("is a closed, convex outline", () => {
    const out = frustumOutline([0, 0, 0], 0.5, 0.07, 0.4);
    expect(out.length).toBeGreaterThan(8);
    expect(inside(out, [0, -0.2])).toBe(true);
  });
});
