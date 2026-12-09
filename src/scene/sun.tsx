import { createContext, useContext } from "react";
import type { Ambience } from "../data/environment";
import { sunProgress } from "../data/daylight";
import { iso, type P3 } from "../iso/projection";

/** Direct sunlight coming in at the windows: which way it travels, and how strong and warm it is. */
export interface Sun {
  dir: P3;
  strength: number;
  color: string;
}

/**
 * The sun as the rooms see it, or null when there is none to cast (night, or a grey sky). It sits
 * in the sky to the left of the tower, so its light travels mostly towards +x, a little towards +y
 * late in the day, and higher at midday.
 */
export function sunAt(amb: Ambience): Sun | null {
  if (amb.phase === "night" || amb.phase === "dusk") return null;
  const k = amb.sky === "clear" ? 1 : amb.sky === "partly" ? 0.7 : 0;
  if (k === 0) return null;
  const p = sunProgress(amb.now.getTime(), amb.sunrise, amb.sunset);
  const e = ((6 + Math.sin(Math.PI * p) * 48) * Math.PI) / 180;
  const hy = 0.12 + (p - 0.5) * 0.9;
  const hl = Math.hypot(1, hy);
  const low = amb.phase === "golden" || amb.phase === "dawn";
  return {
    dir: [(Math.cos(e) * 1) / hl, (Math.cos(e) * hy) / hl, -Math.sin(e)],
    strength: k * (low ? 0.9 : 1) * Math.min(1, p * 8, (1 - p) * 8),
    color: low ? "#FFB868" : "#FFE6AE",
  };
}

export const SunCtx = createContext<Sun | null>(null);
export const useSun = () => useContext(SunCtx);

type Pt = [number, number];

/** Clips a polygon to an axis-aligned rectangle (Sutherland–Hodgman). */
function clipRect(poly: Pt[], x0: number, x1: number, y0: number, y1: number): Pt[] {
  const edges: [(p: Pt) => boolean, (a: Pt, b: Pt) => Pt][] = [
    [(p) => p[0] >= x0, (a, b) => [x0, a[1] + ((b[1] - a[1]) * (x0 - a[0])) / (b[0] - a[0])]],
    [(p) => p[0] <= x1, (a, b) => [x1, a[1] + ((b[1] - a[1]) * (x1 - a[0])) / (b[0] - a[0])]],
    [(p) => p[1] >= y0, (a, b) => [a[0] + ((b[0] - a[0]) * (y0 - a[1])) / (b[1] - a[1]), y0]],
    [(p) => p[1] <= y1, (a, b) => [a[0] + ((b[0] - a[0]) * (y1 - a[1])) / (b[1] - a[1]), y1]],
  ];
  let out = poly;
  for (const [inside, cross] of edges) {
    const src = out;
    out = [];
    for (let i = 0; i < src.length; i++) {
      const a = src[i];
      const b = src[(i + 1) % src.length];
      if (inside(b)) {
        if (!inside(a)) out.push(cross(a, b));
        out.push(b);
      } else if (inside(a)) out.push(cross(a, b));
    }
    if (!out.length) break;
  }
  return out;
}

export interface SunWindow {
  /** The wall the window is in: "x" for a wall at constant x (light must travel +x), "y" for constant y (+y). */
  plane: "x" | "y";
  /** The wall's x (plane "x") or y (plane "y"). */
  at: number;
  /** The window's extent along the wall, and its sill and head heights. */
  from: number;
  to: number;
  z0: number;
  z1: number;
  /** Panes across, with a mullion between them. */
  panes?: number;
}

/**
 * The patch of sunlight a window throws on the floor: each pane projected along the sun's path and
 * clipped to the floor. Flat polygons only, so it costs next to nothing to draw.
 */
export function SunPatch({ win, floor }: { win: SunWindow; floor: { z: number; x0: number; x1: number; y0: number; y1: number } }) {
  const sun = useSun();
  if (!sun) return null;
  const [dx, dy, dz] = sun.dir;
  const along = win.plane === "x" ? dx : dy;
  if (along < 0.05 || dz > -0.02) return null;
  // the window's sill can't be below the floor
  const z0 = Math.max(win.z0, floor.z);
  const n = win.panes ?? 1;
  const gap = 0.07;
  const span = (win.to - win.from - gap * (n - 1)) / n;
  const shapes: string[] = [];
  for (let i = 0; i < n; i++) {
    const a = win.from + i * (span + gap);
    const b = a + span;
    const corners: P3[] =
      win.plane === "x"
        ? [[win.at, a, z0], [win.at, b, z0], [win.at, b, win.z1], [win.at, a, win.z1]]
        : [[a, win.at, z0], [b, win.at, z0], [b, win.at, win.z1], [a, win.at, win.z1]];
    const flat: Pt[] = corners.map(([x, y, z]) => {
      const t = (floor.z - z) / dz;
      return [x + dx * t, y + dy * t];
    });
    const poly = clipRect(flat, floor.x0, floor.x1, floor.y0, floor.y1);
    if (poly.length < 3) continue;
    shapes.push(poly.map(([x, y]) => iso([x, y, floor.z + 0.01]).map((v) => v.toFixed(3)).join(",")).join(" "));
  }
  if (!shapes.length) return null;
  return (
    <g className="soft sun-patch" fill={sun.color} opacity={(sun.color === "#FFB868" ? 0.4 : 0.36) * sun.strength} aria-hidden="true">
      {shapes.map((pts, i) => (
        <polygon key={i} points={pts} />
      ))}
    </g>
  );
}
