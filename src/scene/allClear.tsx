import { createContext, useContext } from "react";
import { Face } from "../iso/primitives";
import { iso, type P3 } from "../iso/projection";
import { BED_CEIL, PAL, SLAB, mastBase, studyRoofFrom, studyTop, TOWER, UD, UZ, W, WALL } from "./geometry";
import type { RoomId } from "../data/types";

/**
 * The flat when everything due is done: strings of fairy lights along the roofline and the terrace
 * rail, a pennant on the aerial, flowers on the plants and a contented cat. It is meant to be seen
 * from across the room, so it is bright and simple; with reduced motion or on a low-power screen
 * it is simply on, with no twinkle.
 */

/** Plants flower while the list is clear. */
export const BloomCtx = createContext(false);
export const useBloom = () => useContext(BloomCtx);

const BULBS = ["#FFE3A3", "#FFC86B", "#F6B5C3", "#FFF4DA", "#BFE3C0"];

/** One string of lights between two points, sagging into `swags` loops. */
function FairyString({ from, to, swags, sag = 0.28, every = 0.42, seed = 0 }: { from: P3; to: P3; swags: number; sag?: number; every?: number; seed?: number }) {
  const len = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const n = Math.max(2, Math.round(len / every));
  // a point t (0..1) along the string, dipping between the hooks
  const at = (t: number): P3 => {
    const u = (t * swags) % 1;
    const dip = sag * 4 * u * (1 - u);
    return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t - dip];
  };
  const wire = Array.from({ length: swags * 12 + 1 }, (_, i) => iso(at(i / (swags * 12))));
  const bulbs = Array.from({ length: n }, (_, i) => iso(at((i + 0.5) / n)));
  return (
    <g className="fairy">
      <polyline points={wire.map(([x, y]) => `${x},${y}`).join(" ")} fill="none" stroke={PAL.charcoal} strokeWidth={0.014} opacity={0.7} />
      {/* every third bulb twinkles together: three animations a string, not one a bulb */}
      {[0, 1, 2].map((k) => (
        <g key={k} className={`fairy-bulbs t${k}`}>
          {bulbs.map(([x, y], i) =>
            (i + seed) % 3 === k ? (
              <g key={i} className="fairy-bulb">
                <circle cx={x} cy={y + 0.05} r={0.17} fill={BULBS[(i + seed) % BULBS.length]} opacity={0.28} className="soft" />
                <circle cx={x} cy={y + 0.05} r={0.055} fill={BULBS[(i + seed) % BULBS.length]} />
              </g>
            ) : null,
          )}
        </g>
      ))}
    </g>
  );
}

/** A small pennant flying from the top of the aerial. */
function Pennant({ base }: { base: P3 }) {
  const top: P3 = [base[0], base[1], base[2] + 1.72];
  const low: P3 = [base[0], base[1], base[2] + 1.36];
  return (
    <g className="pennant">
      <Face raw fill="#E2B04A" points={[top, [base[0] + 0.78, base[1], base[2] + 1.6], low]} />
      <Face raw fill="#C9963A" points={[[base[0], base[1], base[2] + 1.6], [base[0] + 0.78, base[1], base[2] + 1.6], low]} opacity={0.6} />
    </g>
  );
}

/** The strings of lights along the roofline and the terrace rail (Christmas puts them up too). */
export function RoofStrings({ built }: { built: Record<RoomId, boolean> }) {
  const yb = -UD + 0.25;
  const xs = studyRoofFrom(built.bedroom);
  const xe = W + 0.6;
  const roof = (x: number) => studyTop(x) + SLAB + 0.04;
  const rail = UZ + 1.17;
  return (
    <>
      {/* the roofline: the bedroom's flat roof, then up the study's slope */}
      <FairyString from={[-WALL, yb, BED_CEIL + SLAB + 0.14]} to={[xs, yb, BED_CEIL + SLAB + 0.14]} swags={3} sag={0.22} seed={1} />
      <FairyString from={[xs, yb, roof(xs)]} to={[xe, yb, roof(xe)]} swags={4} sag={0.26} seed={2} />
      {/* along the terrace rail */}
      {built.attic && (
        <>
          <FairyString from={[TOWER.x1, -UD, rail]} to={[TOWER.x1, 0.02, rail]} swags={3} seed={3} />
          <FairyString from={[W + 0.05, 0.02, rail]} to={[TOWER.x1, 0.02, rail]} swags={3} seed={4} />
        </>
      )}
    </>
  );
}

/** Everything that switches on when the list is clear. Drawn last, over the rooms. */
export function AllClear({ built }: { built: Record<RoomId, boolean> }) {
  return (
    <g className="all-clear" aria-hidden="true">
      <Pennant base={mastBase()} />
      <RoofStrings built={built} />
    </g>
  );
}

/** A few blossoms over a plant's leaves, at its screen-space crown. */
export function Blossoms({ bx, by, scale }: { bx: number; by: number; scale: number }) {
  const spots: [number, number, string][] = [
    [-0.22, -0.55, "#F6C9D4"],
    [0.18, -0.75, "#FFF4E8"],
    [0.3, -0.42, "#F6C9D4"],
    [-0.05, -0.9, "#FFE3A3"],
    [-0.32, -0.3, "#FFF4E8"],
  ];
  return (
    <g className="blossoms">
      {spots.map(([dx, dy, c], i) => (
        <g key={i}>
          <circle cx={bx + dx * scale} cy={by + dy * scale} r={0.07 * Math.max(0.7, scale)} fill={c} />
          <circle cx={bx + dx * scale} cy={by + dy * scale} r={0.025 * Math.max(0.7, scale)} fill="#E2B04A" />
        </g>
      ))}
    </g>
  );
}
