import { Box, Face, useLight } from "../../iso/primitives";
import { shade } from "../../data/color";
import { hull, iso, type P2, type P3 } from "../../iso/projection";
import { Cushion, FloorShadow, Plant, ringPts } from "../furniture";
import { Bamboo, SnowCover, Texture, rnd } from "../detail";
import { LEDGE_X, PAL, TOWER, UD, UZ, W } from "../geometry";
import { RoomLight } from "../light";
import { StoneLantern } from "../lamps";
import { GlassRail } from "../Tower";
import type { RoomProps } from "../types";

/** The sky terrace beside the upper floor: a bench, a small gravel garden and a stone lantern. */
const LANTERN_AT: P3 = [13.75, -3.95, UZ];
/** The light inside the lantern's firebox. */
export const NOOK_LAMP: P3 = [LANTERN_AT[0], LANTERN_AT[1], UZ + 0.92];

function Bench() {
  const x = 10.55;
  const y = -4.5;
  return (
    <g>
      <Box at={[x + 0.1, y + 0.15, UZ]} size={[0.24, 0.5, 0.72]} color={PAL.concrete} />
      <Box at={[x + 1.66, y + 0.15, UZ]} size={[0.24, 0.5, 0.72]} color={PAL.concrete} />
      <Box at={[x, y, UZ + 0.72]} size={[2.0, 0.8, 0.12]} color={PAL.ash} />
      <Texture plane="z" at={[x, y, UZ + 0.841]} size={[2.0, 0.8]} pattern="slats" opacity={0.55} />
      <Cushion at={[x + 0.18, y + 0.1, UZ + 0.84]} size={[0.62, 0.62, 0.1]} color={PAL.indigo2} tuft />
    </g>
  );
}

/**
 * A garden rock: an irregular boulder with a lit crown, a shaded flank, a patch of moss, a shadow
 * at its foot, and rings raked in the gravel around it.
 */
function Rock({ at, r, h, seed, color = "#B9B2A8" }: { at: P3; r: number; h: number; seed: number; color?: string }) {
  const light = useLight();
  const rand = rnd(seed);
  const n = 9;
  const jit = Array.from({ length: n }, () => 0.75 + rand() * 0.4);
  const ring = (z: number, k: number): P2[] =>
    jit.map((j, i) => {
      const a = (i / n) * Math.PI * 2 + seed;
      return iso([at[0] + Math.cos(a) * r * j * k, at[1] + Math.sin(a) * r * j * k, z]);
    });
  const base = ring(at[2], 1);
  const crown = ring(at[2] + h, 0.55);
  const shape = hull([...base, ...crown]);
  const top = light.at([at[0], at[1], at[2] + h], [0.3, 0.3, 0.9]);
  const side = light.at([at[0], at[1], at[2] + h / 2], [0.6, 0.6, 0.2]);
  const d = (ps: P2[]) => "M" + ps.map((p) => `${p[0].toFixed(3)},${p[1].toFixed(3)}`).join(" L") + " Z";
  const [cx, cy] = iso([at[0], at[1], at[2] + h * 0.75]);
  // raked rings catch whatever light falls on the gravel, so they dim at night
  const ring1 = light.at(at, [0, 0, 1])("#FFFFFF");
  return (
    <g>
      {[1.5, 1.9].map((k) => (
        <path key={k} className="soft" d={d(ringPts(at, r * k, 0, Math.PI * 2, 28))} fill="none" style={{ stroke: ring1, strokeOpacity: 0.35, strokeWidth: 0.025 }} />
      ))}
      <ellipse className="soft" cx={iso(at)[0] + 0.06} cy={iso(at)[1] + 0.04} rx={r * 1.45} ry={r * 0.75} fill="#1E1428" opacity={0.22} />
      <path d={d(shape)} fill={side(shade(color, -0.25))} />
      <path d={d(hull([...crown, ...ring(at[2] + h * 0.45, 0.9).slice(4, 9)]))} fill={top(color)} />
      <ellipse cx={cx - r * 0.25} cy={cy - h * 0.15} rx={r * 0.35} ry={r * 0.16} fill={top("#FFFFFF")} opacity={0.18} className="soft" />
      <ellipse cx={cx + r * 0.3} cy={cy + h * 0.1} rx={r * 0.3} ry={r * 0.14} fill={top(PAL.moss)} opacity={0.75} className="soft" />
    </g>
  );
}

/** Raked gravel with two stones and stepping slabs. */
function GravelGarden({ dark }: { dark: number }) {
  const x0 = 12.1;
  const x1 = LEDGE_X - 0.2;
  const y0 = -2.7;
  const y1 = -0.35;
  const z = UZ + 0.03;
  return (
    <g>
      <Box at={[x0 - 0.08, y0 - 0.08, UZ]} size={[x1 - x0 + 0.16, y1 - y0 + 0.16, 0.05]} color={PAL.concrete} />
      <Face fill="#DAD6CE" className="soft" points={[[x0, y0, z + 0.03], [x1, y0, z + 0.03], [x1, y1, z + 0.03], [x0, y1, z + 0.03]]} />
      <Texture plane="z" at={[x0, y0, z + 0.035]} size={[x1 - x0, y1 - y0]} pattern="gravel" opacity={1 - dark * 0.55} />
      <Rock at={[12.75, -1.85, z + 0.035]} r={0.36} h={0.38} seed={3} />
      <Rock at={[13.6, -1.0, z + 0.035]} r={0.24} h={0.24} seed={7} color="#C6BFB5" />
      <Plant at={[13.85, -2.25, z]} scale={0.7} pot="#3E4A5E" kind="bonsai" />
    </g>
  );
}

export function Nook({ amb, env, lit, cat }: Omit<RoomProps, "glance">) {
  const x0 = W + 0.05;
  return (
    <RoomLight env={env} center={[12, -2.5, UZ + 1]}>
      <g className="room" data-room="nook">
        <Face fill={shade(PAL.concrete, 0.08)} points={[[x0, -UD, UZ + 0.01], [TOWER.x1, -UD, UZ + 0.01], [TOWER.x1, 0, UZ + 0.01], [x0, 0, UZ + 0.01]]} />
        <Texture plane="z" at={[x0, -UD, UZ + 0.012]} size={[TOWER.x1 - x0, UD]} pattern="pavers" />
        {amb.sky === "snow" && <SnowCover x0={x0} x1={TOWER.x1} y0={-UD + 0.55} y1={0} z={UZ + 0.014} seed={11} />}
        <Box at={[x0, -UD, UZ]} size={[TOWER.x1 - x0 - 0.1, 0.55, 0.55]} color={PAL.concrete} />
        <Bamboo at={[12.2, -UD + 0.28, UZ + 0.55]} h={2.6} seed={11} />
        <Bamboo at={[13.6, -UD + 0.28, UZ + 0.55]} h={2.2} seed={13} n={4} />
        <FloorShadow at={[10.55, -4.5, UZ + 0.02]} size={[2.0, 0.8]} h={0.9} />
        <Bench />
        {cat}
        <FloorShadow at={[LANTERN_AT[0] - 0.3, LANTERN_AT[1] - 0.3, UZ + 0.02]} size={[0.6, 0.6]} h={1.4} />
        <StoneLantern at={LANTERN_AT} lit={lit} />
        <GravelGarden dark={amb.dark} />
        <FloorShadow at={[10.8, -1.3, UZ + 0.02]} size={[0.6, 0.6]} h={1.2} />
        <Plant at={[11.1, -1.0, UZ]} scale={0.85} pot={PAL.terracotta} kind="maple" />
        <GlassRail from={[TOWER.x1, -UD, UZ]} len={UD} axis="y" />
        <GlassRail from={[x0, 0.02, UZ]} len={TOWER.x1 - x0} axis="x" />
      </g>
    </RoomLight>
  );
}
