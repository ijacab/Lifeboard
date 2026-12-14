import { createContext, useContext } from "react";
import { Box, Decal, Face, useTint } from "../iso/primitives";
import { iso, type P3 } from "../iso/projection";
import { shade } from "../data/color";
import { roomBuilt } from "../data/catalogue";
import type { Occasion, Season } from "../data/season";
import { BED_CEIL, GH, PAL, SLAB, TOWER, UD, UZ, W, WALL, studyRoofFrom, studyTop } from "./geometry";
import type { ReactNode } from "react";
import { Cyl, Frustum } from "./furniture";
import { RoofStrings } from "./allClear";
import type { Glance } from "./types";
import type { RoomId } from "../data/types";

/**
 * Seasonal decorations. What is on comes down through `SeasonCtx` (set once, round the whole
 * world), so the rooms only say where they have room for it. Each room has one free spot on the
 * floor (`FLOOR`), checked against a full flat and against a bare one, which holds the tree, the
 * pumpkin or the little table, and a stretch of wall for what hangs. Lights and candles are
 * emissive, so they stay bright as the room darkens.
 */

export interface SeasonView extends Season {
  /** How dark it is outside, 0 to 1: lights and candles show from dusk. */
  dark: number;
}

export const SeasonCtx = createContext<SeasonView | null>(null);

const has = (s: SeasonView | null, o: Occasion) => !!s && s.on.includes(o);

/** Where a room has bare floor, as the middle of whatever stands there. */
const FLOOR: Partial<Record<RoomId, P3>> = {
  // the back right corner of the living room, past the paper lantern and under the stair's high end
  hearth: [9.45, 0.7, 0],
  // the open side of the study, between the reading corner's chair and the rubber plant's pot
  study: [9.6, -3.3, UZ],
};

/** The wall's free stretch (x, height of its middle), on the back wall. */
const WALL_SPOT: Partial<Record<RoomId, { x: number; z: number; y: number }>> = {
  hearth: { x: 8.2, z: 2.75, y: 0.02 },
  study: { x: 9.4, z: UZ + 3.05, y: -UD + 0.02 },
};

/** Which room carries the floor and wall pieces: the living room if it's built, otherwise the study. */
export function carries(room: RoomId, hearth: boolean): boolean {
  return room === "hearth" || (room === "study" && !hearth);
}

const BULB = ["#FF8A7A", "#FFE08A", "#9ED8FF", "#C9F0A8", "#FFC0E0"];
const f = (v: number) => v.toFixed(3);

/** A point on a cone (radius `r` at height `z`, turned `a` round), and whether it faces the viewer. */
function onCone(c: P3, r: number, z: number, a: number): { p: readonly [number, number]; front: boolean } {
  return { p: iso([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a), c[2] + z]), front: Math.cos(a - Math.PI / 4) > -0.05 };
}

/** The tree's tiers: where each starts, its base and top radii and its height. */
const TIERS: [number, number, number, number][] = [
  [0.32, 0.4, 0.17, 0.52],
  [0.72, 0.33, 0.13, 0.5],
  [1.08, 0.26, 0.1, 0.46],
  [1.4, 0.17, 0.02, 0.42],
];
const TREE_TOP = 1.82;

/** The cone's radius at height z. */
function treeR(z: number): number {
  for (const [z0, r0, r1, h] of TIERS) if (z >= z0 && z <= z0 + h) return r0 + ((r1 - r0) * (z - z0)) / h;
  return 0.05;
}

/** A small tree in a pot, with fairy lights, baubles and a star; a couple of presents at its foot. */
function Tree({ at, dark }: { at: P3; dark: number }) {
  const tint = useTint();
  const green = "#3E6B4C";
  const lights: { p: readonly [number, number]; c: string }[] = [];
  const baubles: { p: readonly [number, number]; c: string }[] = [];
  const n = 34;
  for (let k = 0; k < n; k++) {
    const z = 0.46 + (k / n) * (TREE_TOP - 0.62);
    const a = k * 2.25;
    const { p, front } = onCone(at, treeR(z) * 1.01, z, a);
    if (front) lights.push({ p, c: BULB[k % BULB.length] });
  }
  for (let k = 0; k < 11; k++) {
    const z = 0.5 + (k / 11) * (TREE_TOP - 0.85);
    const a = k * 2.7 + 0.9;
    const { p, front } = onCone(at, treeR(z) * 1.04, z, a);
    if (front) baubles.push({ p, c: ["#C8453C", "#E2B04A", "#F2E6C9", "#C8453C", "#5B7FB0"][k % 5] });
  }
  const [sx, sy] = iso([at[0], at[1], at[2] + TREE_TOP + 0.02]);
  const star = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? 0.065 : 0.16;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    return `${f(sx + r * Math.cos(a))},${f(sy - 0.08 + r * Math.sin(a))}`;
  }).join(" ");
  const gift = (dx: number, dy: number, s: number, h: number, c: string, rib: string) => (
    <g>
      <Box at={[at[0] + dx, at[1] + dy, at[2]]} size={[s, s * 0.9, h]} color={c} />
      <Box at={[at[0] + dx + s * 0.4, at[1] + dy - 0.005, at[2]]} size={[s * 0.2, s * 0.9 + 0.01, h + 0.012]} color={rib} />
      <Box at={[at[0] + dx - 0.005, at[1] + dy + s * 0.34, at[2]]} size={[s + 0.01, s * 0.2, h + 0.01]} color={rib} />
    </g>
  );
  return (
    <g className="xmas-tree">
      {gift(-0.92, -0.5, 0.36, 0.28, "#C8453C", "#F2E6C9")}
      {gift(-0.62, -0.45, 0.28, 0.2, "#5B7FB0", "#E2B04A")}
      {gift(0.1, -0.55, 0.26, 0.22, "#E2B04A", "#C8453C")}
      <Frustum at={[at[0], at[1], at[2]]} r0={0.2} r1={0.25} h={0.34} color="#F2E6C9" />
      {TIERS.map(([z, r0, r1, h], i) => (
        <Frustum key={i} at={[at[0], at[1], at[2] + z]} r0={r0} r1={r1} h={h} color={shade(green, i * 0.05)} />
      ))}
      {baubles.map(({ p, c }, i) => (
        <g key={i}>
          <circle cx={p[0]} cy={p[1]} r={0.052} fill={tint(c)} />
          <circle cx={p[0] - 0.016} cy={p[1] - 0.018} r={0.014} fill="#fff" opacity={0.7} />
        </g>
      ))}
      {lights.map(({ p, c }, i) => (
        <g key={i} className={`fairy-bulb tw${i % 3}`}>
          <circle cx={p[0]} cy={p[1]} r={0.13} fill={c} opacity={0.12 + dark * 0.3} />
          <circle cx={p[0]} cy={p[1]} r={0.034} fill={c} />
        </g>
      ))}
      <circle className="bloom soft" cx={sx} cy={sy - 0.08} r={0.55} fill="url(#glow-bloom)" opacity={0.25 + dark * 0.75} />
      <polygon points={star} fill="#FFD66B" style={{ stroke: "#E2B04A", strokeWidth: 0.02, strokeLinejoin: "round" }} />
    </g>
  );
}

/** A wreath on the wall: a ring of needles, berries, a bow, and warm lights that glow after dark. */
function Wreath({ x, y, z, dark }: { x: number; y: number; z: number; dark: number }) {
  const tint = useTint();
  const r = 0.38;
  const dots = Array.from({ length: 22 }, (_, i) => {
    const a = (i / 22) * Math.PI * 2;
    return { x: r + Math.cos(a) * r * 0.82, y: r + Math.sin(a) * r * 0.82, a };
  });
  return (
    <Decal plane="y" at={[x - r, y, z + r]} size={[2 * r, 2 * r]}>
      <circle cx={r} cy={r} r={r * 0.82} fill="none" stroke={tint("#35603F")} strokeWidth={0.2} />
      {dots.map((d, i) => (
        <g key={i} className="decal-shape">
          <ellipse cx={d.x} cy={d.y} rx={0.085} ry={0.04} transform={`rotate(${(d.a * 180) / Math.PI + 90} ${d.x} ${d.y})`} fill={tint(i % 2 ? "#4C7F54" : "#2C5236")} />
        </g>
      ))}
      {dots.filter((_, i) => i % 3 === 0).map((d, i) => (
        <circle key={i} cx={d.x} cy={d.y} r={0.026} fill="#C8453C" />
      ))}
      {dots.filter((_, i) => i % 2 === 1).map((d, i) => (
        <g key={i} className="fairy-bulb">
          <circle cx={d.x} cy={d.y} r={0.07} fill="#FFE3A3" opacity={0.15 + dark * 0.3} />
          <circle cx={d.x} cy={d.y} r={0.024} fill="#FFE3A3" />
        </g>
      ))}
      {/* the bow */}
      <path d={`M${r},${2 * r - 0.04} L${r - 0.17},${2 * r + 0.06} L${r - 0.13},${2 * r - 0.1} Z M${r},${2 * r - 0.04} L${r + 0.17},${2 * r + 0.06} L${r + 0.13},${2 * r - 0.1} Z`} fill={tint("#C8453C")} />
      <path d={`M${r - 0.03},${2 * r - 0.02} L${r - 0.09},${2 * r + 0.24} L${r - 0.01},${2 * r + 0.18} Z M${r + 0.03},${2 * r - 0.02} L${r + 0.09},${2 * r + 0.24} L${r + 0.01},${2 * r + 0.18} Z`} fill={tint(shade("#C8453C", -0.15))} />
      <circle cx={r} cy={2 * r - 0.04} r={0.04} fill={tint(shade("#C8453C", -0.2))} />
    </Decal>
  );
}

/** A swag of greenery with lights along the wall, between two points at the same height. */
function Garland({ x0, x1, y, z, dark, sag = 0.3 }: { x0: number; x1: number; y: number; z: number; dark: number; sag?: number }) {
  const tint = useTint();
  const w = x1 - x0;
  const at = (t: number) => ({ x: t * w, y: sag * 4 * t * (1 - t) });
  const steps = Array.from({ length: 31 }, (_, i) => at(i / 30));
  return (
    <Decal plane="y" at={[x0, y, z]} size={[w, sag + 0.3]}>
      <polyline points={steps.map((p) => `${f(p.x)},${f(p.y)}`).join(" ")} fill="none" stroke={tint("#2F5A3B")} strokeWidth={0.13} strokeLinecap="round" />
      <polyline points={steps.map((p) => `${f(p.x)},${f(p.y - 0.02)}`).join(" ")} fill="none" stroke={tint("#4C7F54")} strokeWidth={0.06} strokeLinecap="round" strokeDasharray="0.05 0.07" />
      {Array.from({ length: 16 }, (_, i) => {
        const p = at((i + 0.5) / 16);
        return (
          <g key={i} className={`fairy-bulb tw${i % 3}`}>
            <circle cx={p.x} cy={p.y + 0.03} r={0.1} fill={BULB[i % BULB.length]} opacity={0.14 + dark * 0.3} />
            <circle cx={p.x} cy={p.y + 0.03} r={0.03} fill={BULB[i % BULB.length]} />
          </g>
        );
      })}
      {[0.22, 0.5, 0.78].map((t, i) => (
        <circle key={i} cx={at(t).x} cy={at(t).y + 0.08} r={0.05} fill={tint(i === 1 ? "#E2B04A" : "#C8453C")} />
      ))}
    </Decal>
  );
}

/** A line of little flags on a sagging string, along the wall. */
function Bunting({ x0, x1, y, z, colors, sag = 0.32, n }: { x0: number; x1: number; y: number; z: number; colors: string[]; sag?: number; n?: number }) {
  const tint = useTint();
  const w = x1 - x0;
  const count = n ?? Math.max(5, Math.round(w / 0.36));
  const at = (t: number) => sag * 4 * t * (1 - t);
  const string = Array.from({ length: 25 }, (_, i) => `${f((i / 24) * w)},${f(at(i / 24))}`).join(" ");
  return (
    <Decal plane="y" at={[x0, y, z]} size={[w, sag + 0.4]}>
      <polyline points={string} fill="none" stroke={tint(PAL.charcoal)} strokeWidth={0.014} opacity={0.75} />
      {Array.from({ length: count }, (_, i) => {
        const t = (i + 0.5) / count;
        const u = t * w;
        const v = at(t);
        const hw = Math.min(0.13, (w / count) * 0.4);
        return (
          <g key={i}>
            <polygon points={`${f(u - hw)},${f(v)} ${f(u + hw)},${f(v + 0.01)} ${f(u)},${f(v + hw * 2.2)}`} fill={tint(colors[i % colors.length])} />
            <polygon points={`${f(u)},${f(v)} ${f(u + hw)},${f(v + 0.01)} ${f(u)},${f(v + hw * 2.2)}`} fill="#000" opacity={0.1} className="decal-shape" />
          </g>
        );
      })}
    </Decal>
  );
}

/** 복주머니: a silk lucky pouch hung by a cord, its mouth gathered with a yellow tie and a knotted tassel below. */
function Pouch({ u, v, s = 1, silk, trim }: { u: number; v: number; s?: number; silk: string; trim: string }) {
  const tint = useTint();
  return (
    <g transform={`translate(${f(u)} ${f(v)}) scale(${f(s)})`}>
      <line x1={0} y1={-0.5} x2={0} y2={0.02} stroke={tint("#B3392F")} strokeWidth={0.02} />
      {/* the gathered top, then the rounded body */}
      <path d="M-0.1,0.02 L0.1,0.02 L0.13,0.14 L-0.13,0.14 Z" fill={tint(shade(silk, -0.12))} />
      <path d="M-0.13,0.12 C-0.34,0.2 -0.3,0.56 -0.16,0.62 C-0.06,0.66 0.06,0.66 0.16,0.62 C0.3,0.56 0.34,0.2 0.13,0.12 Z" fill={tint(silk)} />
      <path d="M0.13,0.12 C0.34,0.2 0.3,0.56 0.16,0.62 C0.08,0.65 0.02,0.66 0,0.66 C0.2,0.5 0.2,0.25 0.13,0.12 Z" fill="#000" opacity={0.14} className="decal-shape" />
      <rect x={-0.15} y={0.11} width={0.3} height={0.04} rx={0.02} fill={tint(trim)} />
      {/* a gold blossom on the front */}
      <g className="decal-shape" fill={trim}>
        {[0, 72, 144, 216, 288].map((a) => (
          <ellipse key={a} cx={0} cy={0.28} rx={0.028} ry={0.05} transform={`rotate(${a} 0 0.37) translate(0 0.04)`} opacity={0.9} />
        ))}
        <circle cx={0} cy={0.37} r={0.02} fill={shade(trim, -0.25)} />
      </g>
      <path d="M-0.14,0.6 Q0,0.7 0.14,0.6" fill="none" stroke={tint(trim)} strokeWidth={0.014} className="decal-shape" />
      {/* the tassel and its knot */}
      <line x1={0} y1={0.66} x2={0} y2={0.74} stroke={tint("#C8453C")} strokeWidth={0.02} />
      <path d="M0,0.72 L0.045,0.78 L0,0.84 L-0.045,0.78 Z" fill={tint(trim)} />
      <path d="M-0.07,0.9 L0,0.82 L0.07,0.9 L0.09,1.08 L-0.09,1.08 Z" fill={tint("#C8453C")} />
      <path d="M-0.04,0.9 L-0.03,1.08 M0,0.88 L0,1.08 M0.04,0.9 L0.03,1.08" stroke="#fff" strokeOpacity={0.35} strokeWidth={0.008} fill="none" className="decal-shape" />
    </g>
  );
}

/** Two pouches on the wall: one red, one blue, for the new year's luck. */
function Pouches({ x, y, z }: { x: number; y: number; z: number }) {
  return (
    <Decal plane="y" at={[x - 0.55, y, z + 0.6]} size={[1.1, 1.6]}>
      <Pouch u={0.3} v={0.5} silk="#C23B32" trim="#F2C84B" />
      <Pouch u={0.8} v={0.7} silk="#3C5FA6" trim="#F2C84B" s={0.85} />
    </Decal>
  );
}

/** A small round table, low to the floor (a 소반), laid for the occasion. */
function Soban({ at, food }: { at: P3; food: "tteokguk" | "songpyeon" }) {
  const [x, y, z] = at;
  const wood = "#7A4B2F";
  const top = z + 0.3;
  const spot = (dx: number, dy: number, dz = 0) => iso([x + dx, y + dy, top + 0.05 + dz]);
  const [bx, by] = spot(-0.04, 0.02);
  const [px, py] = spot(0.12, 0.1);
  return (
    <g className="soban">
      <Frustum at={[x, y, z]} r0={0.2} r1={0.1} h={0.27} color={wood} />
      <Cyl at={[x, y, top - 0.03]} r={0.36} h={0.06} color={shade(wood, 0.1)} top={shade(wood, 0.22)} />
      {food === "tteokguk" ? (
        <>
          {/* a bowl of rice-cake soup, its spoon and chopsticks, a dish of jeon */}
          <Cyl at={[x - 0.08, y + 0.02, top + 0.03]} r={0.12} h={0.09} color="#EDEAE4" />
          <ellipse cx={bx} cy={by - 0.11} rx={0.1} ry={0.052} fill="#F6F0DC" />
          {[[-0.04, -0.12], [0.03, -0.1], [-0.01, -0.09]].map(([dx, dy], i) => (
            <ellipse key={i} cx={bx + dx} cy={by + dy} rx={0.03} ry={0.016} fill="#FFFFFF" />
          ))}
          <ellipse cx={bx + 0.02} cy={by - 0.12} rx={0.022} ry={0.012} fill="#3F7F4E" />
          <line x1={bx + 0.13} y1={by - 0.05} x2={bx + 0.4} y2={by + 0.08} stroke="#C9A55A" strokeWidth={0.016} strokeLinecap="round" />
          <line x1={bx + 0.14} y1={by - 0.02} x2={bx + 0.41} y2={by + 0.11} stroke="#C9A55A" strokeWidth={0.016} strokeLinecap="round" />
          <Cyl at={[x + 0.16, y - 0.12, top + 0.03]} r={0.1} h={0.02} color="#E9E2D6" />
          <ellipse cx={spot(0.16, -0.12, 0.0)[0]} cy={spot(0.16, -0.12, 0.0)[1] - 0.025} rx={0.07} ry={0.035} fill="#E5C14F" />
        </>
      ) : (
        <>
          {/* a plate of songpyeon, the half-moon rice cakes, and two persimmons */}
          <Cyl at={[x - 0.04, y + 0.02, top + 0.03]} r={0.2} h={0.02} color="#F4F0E8" />
          {[
            [-0.12, 0.0, "#F4F0E8"], [0.02, -0.06, "#B9D49A"], [0.12, 0.02, "#F2C6CF"],
            [-0.04, 0.07, "#B9D49A"], [0.06, 0.1, "#F4F0E8"], [-0.14, 0.12, "#F2C6CF"],
          ].map(([dx, dy, c], i) => {
            const [qx, qy] = spot(-0.04 + (dx as number), 0.02 + (dy as number), 0.02);
            return (
              <g key={i}>
                <path d={`M${f(qx - 0.065)},${f(qy)} A0.065,0.05 0 0 1 ${f(qx + 0.065)},${f(qy)} Q${f(qx)},${f(qy + 0.03)} ${f(qx - 0.065)},${f(qy)} Z`} fill={c as string} style={{ stroke: shade(c as string, -0.2), strokeWidth: 0.008 }} />
                <path d={`M${f(qx - 0.04)},${f(qy - 0.006)} Q${f(qx)},${f(qy - 0.03)} ${f(qx + 0.04)},${f(qy - 0.006)}`} fill="none" stroke="#fff" strokeOpacity={0.5} strokeWidth={0.008} />
              </g>
            );
          })}
          <circle cx={px + 0.1} cy={py - 0.04} r={0.06} fill="#E8892E" />
          <circle cx={px + 0.1 - 0.015} cy={py - 0.055} r={0.016} fill="#fff" opacity={0.3} />
          <path d={`M${f(px + 0.1 - 0.025)},${f(py - 0.095)} l0.025,0.02 l0.025,-0.02`} fill="none" stroke="#4C7F54" strokeWidth={0.014} />
        </>
      )}
    </g>
  );
}

/** A carved pumpkin with a candle in it, lit up after dark. */
function Pumpkin({ at, dark }: { at: P3; dark: number }) {
  const tint = useTint();
  const [x, y] = iso(at);
  const lit = Math.min(1, 0.2 + dark * 0.9);
  const body = "#E8832A";
  const face = (
    <g>
      <polygon points={`${f(x - 0.2)},${f(y - 0.27)} ${f(x - 0.07)},${f(y - 0.3)} ${f(x - 0.13)},${f(y - 0.38)}`} />
      <polygon points={`${f(x + 0.07)},${f(y - 0.3)} ${f(x + 0.2)},${f(y - 0.27)} ${f(x + 0.13)},${f(y - 0.38)}`} />
      <path d={`M${f(x - 0.22)},${f(y - 0.17)} L${f(x - 0.13)},${f(y - 0.12)} L${f(x - 0.07)},${f(y - 0.16)} L${f(x)},${f(y - 0.11)} L${f(x + 0.07)},${f(y - 0.16)} L${f(x + 0.13)},${f(y - 0.12)} L${f(x + 0.22)},${f(y - 0.17)} L${f(x + 0.14)},${f(y - 0.06)} L${f(x)},${f(y - 0.04)} L${f(x - 0.14)},${f(y - 0.06)} Z`} />
    </g>
  );
  return (
    <g className="pumpkin">
      <ellipse cx={x} cy={y + 0.01} rx={0.36} ry={0.15} fill="#1E1428" opacity={0.18} />
      <circle className="bloom soft" cx={x} cy={y - 0.22} r={0.75} fill="url(#glow-bloom)" opacity={0.05 + dark * 0.55} />
      <path d={`M${f(x - 0.3)},${f(y - 0.2)} C${f(x - 0.3)},${f(y - 0.46)} ${f(x + 0.3)},${f(y - 0.46)} ${f(x + 0.3)},${f(y - 0.2)} C${f(x + 0.3)},${f(y + 0.04)} ${f(x - 0.3)},${f(y + 0.04)} ${f(x - 0.3)},${f(y - 0.2)} Z`} fill={tint(body)} />
      {[-0.17, 0, 0.17].map((d) => (
        <path key={d} d={`M${f(x + d)},${f(y - 0.41 + Math.abs(d) * 0.6)} C${f(x + d * 1.9)},${f(y - 0.3)} ${f(x + d * 1.9)},${f(y - 0.1)} ${f(x + d)},${f(y - 0.0)}`} fill="none" stroke={tint(shade(body, -0.28))} strokeWidth={0.02} opacity={0.7} />
      ))}
      <path d={`M${f(x - 0.04)},${f(y - 0.4)} L${f(x - 0.02)},${f(y - 0.5)} L${f(x + 0.07)},${f(y - 0.5)} L${f(x + 0.05)},${f(y - 0.4)} Z`} fill={tint("#5C7A3A")} />
      {/* the carved face: dark by day, with the candle showing through at night */}
      <g fill={`color-mix(in srgb, #FFC84A ${Math.round(lit * 100)}%, #3A1E0F)`}>{face}</g>
      <circle className="bloom soft" cx={x} cy={y - 0.2} r={0.3} fill="url(#glow-bloom)" opacity={dark * 0.8} />
    </g>
  );
}

/** What a room is dressed with. `hearth` says whether the living room is built (so the study knows to share the load). */
export function SeasonRoom({ room, glance }: { room: RoomId; glance: Glance }) {
  const s = useContext(SeasonCtx);
  if (!s || !s.on.length) return null;
  const hearth = roomBuilt(glance.home, "hearth");
  const floor = FLOOR[room];
  const wall = WALL_SPOT[room];
  const mine = carries(room, hearth) && floor && wall;
  const out: ReactNode[] = [];
  if (has(s, "christmas") && mine) {
    out.push(<Tree key="tree" at={floor} dark={s.dark} />);
    out.push(<Wreath key="wreath" x={wall.x} y={wall.y} z={wall.z} dark={s.dark} />);
    if (room === "hearth") out.push(<Garland key="garland" x0={5.5} x1={9.9} y={0.02} z={GH - 0.45} dark={s.dark} />);
  }
  if (has(s, "newyear") && (room === "study" || room === "hearth")) {
    const festive = ["#E2B04A", "#F2C6CF", "#BFD6E6", "#F2E6C9", "#9DB5A0"];
    if (room === "study") out.push(<Bunting key="bunt" x0={7.4} x1={9.95} y={-UD + 0.02} z={UZ + 3.95} colors={festive} sag={0.3} />);
    else out.push(<Bunting key="bunt" x0={7.0} x1={9.95} y={0.02} z={GH - 0.2} colors={festive} sag={0.35} />);
  }
  if (has(s, "seollal") && mine) {
    out.push(<Pouches key="pouch" x={wall.x} y={wall.y} z={wall.z - 0.45} />);
    out.push(<Soban key="soban" at={floor} food="tteokguk" />);
  }
  if (has(s, "chuseok") && mine) out.push(<Soban key="soban2" at={floor} food="songpyeon" />);
  if (has(s, "halloween") && mine) out.push(<Pumpkin key="pumpkin" at={floor} dark={s.dark} />);
  return <g className="season" aria-hidden="true">{out}</g>;
}

/** Snow on the roof ledges, for a Christmas in the north. */
function Snow({ built }: { built: Record<RoomId, boolean> }) {
  const yb = -UD - 0.02;
  const xs = studyRoofFrom(built.bedroom);
  const cap = (x0: number, x1: number, z: (x: number) => number) => (
    <Face raw fill="#F4F7FB" points={[[x0, yb, z(x0)], [x1, yb, z(x1)], [x1, yb + 0.5, z(x1) + 0.0], [x0, yb + 0.5, z(x0) + 0.0]]} opacity={0.95} />
  );
  return (
    <g>
      {built.bedroom && cap(-WALL, xs, () => BED_CEIL + SLAB + 0.01)}
      {cap(xs, W, (x) => studyTop(x) + SLAB + 0.01)}
      {built.attic && <Face raw fill="#F4F7FB" points={[[W + 0.05, -UD, UZ + 1.19], [TOWER.x1, -UD, UZ + 1.19], [TOWER.x1, -UD, UZ + 1.27], [W + 0.05, -UD, UZ + 1.27]]} opacity={0.95} />}
    </g>
  );
}

/** What goes on the outside of the flat: a string of lights round the roof for Christmas, snow in the north. */
export function SeasonOutside({ built, clear }: { built: Record<RoomId, boolean>; clear: boolean }) {
  const s = useContext(SeasonCtx);
  if (!s || !s.on.length) return null;
  return (
    <g className="season-outside" aria-hidden="true">
      {has(s, "christmas") && !clear && <RoofStrings built={built} />}
      {s.snow && <Snow built={built} />}
    </g>
  );
}

/** Where the bursts go, as fractions of the frame, and their colours: all out in the sky round the flat. */
const BURSTS: { x: number; y: number; c: string; d: number; k: number }[] = [
  { x: 0.1, y: 0.13, c: "#FFD66B", d: 0, k: 1 },
  { x: 0.36, y: 0.2, c: "#FF8FB1", d: -2.1, k: 0.8 },
  { x: 0.55, y: 0.02, c: "#9ED8FF", d: -3.4, k: 0.9 },
  { x: 0.94, y: 0.17, c: "#C9F0A8", d: -1.2, k: 1 },
  { x: 0.97, y: 0.42, c: "#FFC07A", d: -4.2, k: 0.8 },
  { x: 0.25, y: 0.03, c: "#E7B0FF", d: -2.8, k: 0.7 },
];

/**
 * Fireworks in the sky, in the sky beside the flat (`frame` is what the camera frames). Animated,
 * so `pixel-live`; the caller leaves them out under reduced motion and on slow screens.
 */
export function Fireworks({ frame }: { frame: { x: number; y: number; w: number } }) {
  const R = Math.max(0.5, frame.w * 0.05);
  return (
    <g className="fireworks pixel-live" aria-hidden="true" pointerEvents="none">
      {BURSTS.map((b, i) => (
        <g key={i} transform={`translate(${f(frame.x + b.x * frame.w)} ${f(frame.y + b.y * frame.w * 0.88)})`}>
          <g className="firework" style={{ animationDelay: `${b.d}s`, animationDuration: `${5 + (i % 3) * 0.7}s` }}>
            {Array.from({ length: 16 }, (_, j) => {
              const a = (j / 16) * Math.PI * 2;
              const r = R * b.k * (j % 2 ? 0.72 : 1);
              return (
                <g key={j}>
                  <line x1={Math.cos(a) * r * 0.45} y1={Math.sin(a) * r * 0.45} x2={Math.cos(a) * r} y2={Math.sin(a) * r} stroke={b.c} strokeWidth={R * 0.05} strokeLinecap="round" />
                  <circle cx={Math.cos(a) * r * 1.08} cy={Math.sin(a) * r * 1.08} r={R * 0.06} fill="#FFF6DA" />
                </g>
              );
            })}
            <circle r={R * 0.18} fill={b.c} opacity={0.5} />
          </g>
        </g>
      ))}
    </g>
  );
}
