/**
 * True isometric projection. World axes: +x runs right-down, +y runs left-down,
 * +z is up. One world unit is one SVG user unit, so the scene's viewBox is in world units.
 */
export const C = Math.cos(Math.PI / 6);
export const S = 0.5;

export type P3 = readonly [number, number, number];
export type P2 = readonly [number, number];

export function iso([x, y, z]: P3): P2 {
  return [(x - y) * C, (x + y) * S - z];
}

export function pts(...ps: P3[]): string {
  return ps.map((p) => iso(p).map((v) => v.toFixed(3)).join(",")).join(" ");
}

export function pts2(ps: readonly P2[]): string {
  return ps.map((p) => `${p[0].toFixed(3)},${p[1].toFixed(3)}`).join(" ");
}

/** Convex hull, monotone chain. */
export function hull(points: readonly P2[]): P2[] {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o: P2, a: P2, b: P2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: P2[] = [];
  for (const q of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop();
    lower.push(q);
  }
  const upper: P2[] = [];
  for (const q of [...p].reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop();
    upper.push(q);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function bounds(points: readonly P2[]): Rect {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

/** Corners of an axis-aligned world box. */
export function boxCorners(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): P3[] {
  const out: P3[] = [];
  for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) out.push([x, y, z]);
  return out;
}

/**
 * SVG transform that lays a flat 2D drawing onto a world plane.
 * Local +x reads left to right as seen by the viewer, local +y points down (or toward the viewer on floors).
 * - "x": a wall facing +x (the left-hand walls). Reading runs toward -y.
 * - "y": a wall facing +y (the back walls). Reading runs toward +x.
 * - "z": a floor or table top. Local x runs along +x, local y along +y.
 */
export function planeMatrix(plane: "x" | "y" | "z", origin: P3): string {
  const [e, f] = iso(origin);
  const m =
    plane === "x" ? [C, -S, 0, 1] : plane === "y" ? [C, S, 0, 1] : [C, S, -C, S];
  return `matrix(${m.map((v) => v.toFixed(4)).join(" ")} ${e.toFixed(3)} ${f.toFixed(3)})`;
}
