import { Box, Face } from "../../iso/primitives";
import { shade } from "../../data/color";
import type { P3 } from "../../iso/projection";
import { Blob, Cyl, FloorShadow, Plant } from "../furniture";
import { Bamboo, Texture } from "../detail";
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
      <Box at={[x + 0.1, y + 0.15, UZ]} size={[0.2, 0.5, 0.72]} color={PAL.concrete} />
      <Box at={[x + 1.7, y + 0.15, UZ]} size={[0.2, 0.5, 0.72]} color={PAL.concrete} />
      <Box at={[x, y, UZ + 0.72]} size={[2.0, 0.8, 0.13]} color={PAL.ash} />
      <Box at={[x + 0.2, y + 0.1, UZ + 0.85]} size={[0.6, 0.6, 0.1]} color={PAL.indigo2} soft />
    </g>
  );
}

/** Raked gravel with two stones and stepping slabs. */
function GravelGarden() {
  const x0 = 12.1;
  const x1 = LEDGE_X - 0.2;
  const y0 = -2.7;
  const y1 = -0.35;
  const z = UZ + 0.03;
  return (
    <g>
      <Box at={[x0 - 0.08, y0 - 0.08, UZ]} size={[x1 - x0 + 0.16, y1 - y0 + 0.16, 0.05]} color={PAL.concrete} />
      <Face fill="#DAD6CE" points={[[x0, y0, z + 0.03], [x1, y0, z + 0.03], [x1, y1, z + 0.03], [x0, y1, z + 0.03]]} />
      <Texture plane="z" at={[x0, y0, z + 0.035]} size={[x1 - x0, y1 - y0]} pattern="gravel" />
      <Blob at={[12.75, -1.85, z + 0.2]} r={0.32} sy={0.6} color="#C2BCB4" />
      <Blob at={[13.55, -1.05, z + 0.15]} r={0.22} sy={0.6} color="#CFC9C1" />
      <Plant at={[13.85, -2.25, z]} scale={0.55} pot={PAL.charcoal} leaf={shade(PAL.moss, -0.15)} />
    </g>
  );
}

export function Nook({ env, lit, cat }: Omit<RoomProps, "glance">) {
  const x0 = W + 0.05;
  return (
    <RoomLight env={env} center={[12, -2.5, UZ + 1]}>
      <g className="room" data-room="nook">
        <Face fill={shade(PAL.concrete, 0.08)} points={[[x0, -UD, UZ + 0.01], [TOWER.x1, -UD, UZ + 0.01], [TOWER.x1, 0, UZ + 0.01], [x0, 0, UZ + 0.01]]} />
        <Texture plane="z" at={[x0, -UD, UZ + 0.012]} size={[TOWER.x1 - x0, UD]} pattern="pavers" />
        <GlassRail from={[x0, -UD - 0.2, UZ]} len={TOWER.x1 - x0} axis="x" />
        <Box at={[x0, -UD, UZ]} size={[TOWER.x1 - x0 - 0.1, 0.55, 0.55]} color={PAL.concrete} />
        <Bamboo at={[12.2, -UD + 0.28, UZ + 0.55]} h={2.6} seed={11} />
        <Bamboo at={[13.6, -UD + 0.28, UZ + 0.55]} h={2.2} seed={13} n={4} />
        <FloorShadow at={[10.55, -4.5, UZ + 0.02]} size={[2.0, 0.8]} h={0.9} />
        <Bench />
        {cat}
        <FloorShadow at={[LANTERN_AT[0] - 0.3, LANTERN_AT[1] - 0.3, UZ + 0.02]} size={[0.6, 0.6]} h={1.4} />
        <StoneLantern at={LANTERN_AT} lit={lit} />
        <GravelGarden />
        <Cyl at={[11.1, -1.0, UZ]} r={0.3} h={0.55} color={PAL.terracotta} />
        <Plant at={[11.1, -1.0, UZ + 0.55]} scale={0.6} leaf={PAL.matcha} />
        <GlassRail from={[TOWER.x1, -UD, UZ]} len={UD} axis="y" />
        <GlassRail from={[x0, 0.02, UZ]} len={TOWER.x1 - x0} axis="x" />
      </g>
    </RoomLight>
  );
}
