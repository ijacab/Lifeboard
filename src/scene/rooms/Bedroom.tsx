import { Box, Decal, Face, useTint } from "../../iso/primitives";
import { SunPatch } from "../sun";
import { shade } from "../../data/color";
import { CornerShade, Cushion, Cyl, FloorShadow, Pillow, Plant, Rug } from "../furniture";
import { iso, type P3 } from "../../iso/projection";
import { Grain, Planks, Texture } from "../detail";
import { BATH_X, PAL, ROOMS, TCEIL, TY, TZ, UD, W } from "../geometry";
import { RoomLight } from "../light";
import { TableLamp } from "../lamps";
import { WindowView } from "../WindowView";
import { Shoji } from "./Living";
import type { RoomProps } from "../types";

const room = ROOMS.find((r) => r.id === "bedroom")!;
const X0 = BATH_X;
const Y1 = -UD;
const H = TCEIL - TZ;
const BED = { x0: 5.75, x1: 8.35, y0: TY + 0.05, y1: -6.85 };
/** Where the glass wall to the bath ends and its sliding door begins. */
const DOOR_Y = -6.55;

/** The bath's glass wall, with an etched band at eye height and a sliding door at the front. */
function GlassWall() {
  const tint = useTint();
  return (
    <g>
      <Face raw fill="#D6E6EC" points={[[X0, TY, TZ], [X0, Y1, TZ], [X0, Y1, TCEIL], [X0, TY, TCEIL]]} opacity={0.1} className="soft" />
      <Decal plane="x" at={[X0, Y1, TCEIL]} size={[-UD - TY, H]}>
        <g className="decal-shape">
          <rect x={0} y={H - 1.75} width={-UD - TY} height={0.3} fill="#FFFFFF" opacity={0.12} />
          <path d={`M1.6,${H - 0.2} L2.6,0.3 L2.85,0.3 L1.85,${H - 0.2} Z`} fill="#FFFFFF" opacity={0.07} />
          <path d={`M3.6,${H - 0.2} L4.1,1.6 L4.2,1.6 L3.7,${H - 0.2} Z`} fill="#FFFFFF" opacity={0.06} />
        </g>
        {[0.02, Y1 - DOOR_Y, -UD - TY - 0.02].map((u) => (
          <rect key={u} x={u - 0.02} y={0} width={0.04} height={H} fill={tint(PAL.charcoal)} opacity={0.75} />
        ))}
        <rect x={0} y={0} width={-UD - TY} height={0.06} fill={tint(PAL.charcoal)} />
        <rect x={0} y={H - 0.05} width={-UD - TY} height={0.05} fill={tint(PAL.charcoal)} />
        <rect x={Y1 - DOOR_Y - 0.2} y={H - 2.2} width={0.05} height={0.6} rx={0.025} fill={tint("#B8B5AF")} />
      </Decal>
    </g>
  );
}

function BackWall({ amb }: Pick<RoomProps, "amb">) {
  const wx = 4.4;
  const ww = 4.2;
  const wz = TZ + 1.75;
  const wh = H - 2.05;
  return (
    <g>
      <Face fill={PAL.white} points={[[X0, TY, TZ], [W, TY, TZ], [W, TY, TCEIL], [X0, TY, TCEIL]]} />
      {/* a wide window over the bed onto the mountains, one shoji panel drawn across */}
      <Box at={[wx - 0.08, TY, wz - 0.12]} size={[ww + 0.16, 0.1, 0.12]} color={PAL.lightOak} />
      <Decal plane="y" at={[wx, TY + 0.01, wz + wh]} size={[ww, wh]}>
        <WindowView amb={amb} w={ww} h={wh} panes={[3, 1]} />
      </Decal>
      <Box at={[wx - 0.05, TY, wz - 0.04]} size={[1.45, 0.06, wh + 0.04]} color={PAL.lightOak} />
      <Decal plane="y" at={[wx - 0.02, TY + 0.07, wz + wh - 0.03]} size={[1.39, wh - 0.06]}>
        <Shoji w={1.39} h={wh - 0.06} />
      </Decal>
      <Box at={[X0, TY, TZ]} size={[W - X0, 0.04, 0.12]} color={shade(PAL.white, -0.08)} />
    </g>
  );
}

/** A low platform bed: oak frame on a shadow plinth, a thick mattress, duvet, pillows and a knitted throw. */
function Bed() {
  const { x0, x1, y0, y1 } = BED;
  const w = x1 - x0;
  const linen = "#EFEAE2";
  const duvet = "#E2D8C8";
  const fold = 8.7;
  return (
    <g>
      {/* slatted oak headboard against the wall */}
      <Box at={[x0 - 0.2, TY, TZ]} size={[w + 0.4, 0.12, 1.35]} color={PAL.lightOak} />
      <Texture plane="y" at={[x0 - 0.2, TY + 0.121, TZ + 1.35]} size={[w + 0.4, 1.35]} pattern="slats" opacity={0.7} />
      <Box at={[x0 + 0.15, y0 + 0.15, TZ]} size={[w - 0.3, y1 - y0 - 0.3, 0.12]} color={shade(PAL.charcoal, 0.1)} />
      <Box at={[x0, y0 + 0.12, TZ + 0.12]} size={[w, y1 - y0 - 0.12, 0.2]} color={PAL.lightOak} />
      <Decal plane="z" at={[x0, y0 + 0.12, TZ + 0.321]} size={[w, y1 - y0 - 0.12]}>
        <Grain w={w} h={y1 - y0 - 0.12} color={PAL.lightOak} seed={21} density={0.06} />
      </Decal>
      {/* mattress and pillows */}
      <Box at={[x0 + 0.1, y0 + 0.2, TZ + 0.32]} size={[w - 0.2, y1 - y0 - 0.3, 0.3]} color={linen} soft />
      <Cushion at={[x0 + 0.2, y0 + 0.26, TZ + 0.62]} size={[1.0, 0.52, 0.2]} color="#F7F4EF" />
      <Cushion at={[x0 + 1.4, y0 + 0.26, TZ + 0.62]} size={[1.0, 0.52, 0.2]} color="#F7F4EF" />
      <Pillow at={[x0 + 0.95, y0 + 0.98, TZ + 0.66]} w={0.72} h={0.44} lean={0.55} color={PAL.sage} />
      {/* duvet, folded back at the top, hanging over the sides */}
      <Box at={[x0 + 0.02, -fold, TZ + 0.42]} size={[w - 0.04, y1 + fold - 0.02, 0.33]} color={duvet} soft />
      <Box at={[x0 + 0.04, -fold - 0.02, TZ + 0.73]} size={[w - 0.08, 0.42, 0.06]} color={linen} soft />
      {/* quilted channels across the duvet, and a couple of soft folds */}
      <Decal plane="z" at={[x0 + 0.02, -fold + 0.42, TZ + 0.751]} size={[w - 0.04, y1 + fold - 0.44]}>
        <g className="decal-shape" fill="none" strokeLinecap="round">
          {[0.3, 0.6, 0.9].map((v) => (
            <path key={v} d={`M0.05,${v} Q${(w - 0.04) / 2},${v + 0.04} ${w - 0.09},${v}`} style={{ stroke: "#8C7F6C", strokeWidth: 0.016, opacity: 0.35 }} />
          ))}
          {/* a soft fold in the duvet */}
          <path d={`M0.25,0.08 Q0.6,0.3 1.05,0.2 Q0.62,0.22 0.25,0.08 Z`} style={{ fill: "#5E5244", stroke: "none", opacity: 0.14 }} />
          <path d={`M1.5,0.75 q0.3,0.12 0.6,0.02`} style={{ stroke: "#8C7F6C", strokeWidth: 0.02, opacity: 0.25 }} />
        </g>
      </Decal>
      {/* an indigo knitted throw folded across the foot */}
      <Box at={[x0 - 0.01, -7.3, TZ + 0.5]} size={[w + 0.02, y1 + 7.3 + 0.03, 0.27]} color={PAL.indigo2} soft />
      <Texture plane="z" at={[x0 + 0.05, -7.25, TZ + 0.771]} size={[w - 0.1, 0.36]} pattern="knit" opacity={0.6} />
      <Texture plane="y" at={[x0 + 0.05, y1 + 0.031, TZ + 0.76]} size={[w - 0.1, 0.24]} pattern="knit" opacity={0.6} />
    </g>
  );
}

/** A low bedside table with a drawer. */
function Nightstand({ x }: { x: number }) {
  const tint = useTint();
  return (
    <g>
      <Box at={[x, TY + 0.1, TZ]} size={[0.75, 0.65, 0.55]} color={PAL.lightOak} />
      <Decal plane="y" at={[x, TY + 0.751, TZ + 0.55]} size={[0.75, 0.55]}>
        <rect x={0.05} y={0.06} width={0.65} height={0.2} fill={tint(shade(PAL.lightOak, 0.06))} />
        <rect x={0.05} y={0.06} width={0.65} height={0.2} fill="none" stroke={tint(shade(PAL.lightOak, -0.3))} strokeWidth={0.012} />
        <rect x={0.3} y={0.13} width={0.15} height={0.03} rx={0.015} fill={tint(shade(PAL.lightOak, -0.4))} />
      </Decal>
    </g>
  );
}

/** A small alarm clock: a pale block with the time on its face. */
function BedsideClock({ h, m, at: [x, y, z] }: { h: number; m: number; at: readonly [number, number, number] }) {
  const tint = useTint();
  const t = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  return (
    <g>
      <Box at={[x, y, z]} size={[0.36, 0.16, 0.2]} color="#E9E4DC" />
      <Decal plane="y" at={[x + 0.03, y + 0.161, z + 0.17]} size={[0.3, 0.14]}>
        <rect width={0.3} height={0.14} rx={0.02} fill={tint("#2B2A31")} />
        <text x={0.15} y={0.105} fontSize={0.1} textAnchor="middle" fill="#F6C97E" fontFamily="var(--mono, monospace)">
          {t}
        </text>
      </Decal>
    </g>
  );
}

/** A built-in wardrobe at the end of the back wall, with two sliding oak doors. */
/** A small celadon vase with a sprig of leaves. */
function BudVase({ at: [x, y, z] }: { at: P3 }) {
  const tint = useTint();
  const [nx, ny] = iso([x, y, z + 0.26]);
  const f = (v: number) => v.toFixed(3);
  return (
    <g>
      <Cyl at={[x, y, z]} r={0.08} h={0.2} color="#A8C1B2" />
      <Cyl at={[x, y, z + 0.2]} r={0.035} h={0.06} color="#A8C1B2" />
      <g className="soft">
        <path d={`M${f(nx)},${f(ny)} q-0.04,-0.22 -0.12,-0.36 M${f(nx)},${f(ny)} q0.05,-0.18 0.14,-0.28`} fill="none" style={{ stroke: tint("#5C6B45"), strokeWidth: 0.014 }} />
        {[[-0.07, -0.2, -30], [-0.11, -0.32, -50], [0.07, -0.17, 35], [0.12, -0.26, 50], [-0.03, -0.1, -20]].map(([dx, dy, a], i) => (
          <ellipse key={i} cx={f(nx + dx)} cy={f(ny + dy)} rx={0.035} ry={0.016} fill={tint(i % 2 ? "#7E9A5E" : "#6C8A52")} transform={`rotate(${a} ${f(nx + dx)} ${f(ny + dy)})`} />
        ))}
      </g>
    </g>
  );
}

function Wardrobe() {
  const tint = useTint();
  const x = 9.2;
  const d = 0.75;
  const h = H - 0.05;
  return (
    <g>
      <Box at={[x, TY, TZ]} size={[W - x, d, h]} color={PAL.lightOak} right={shade(PAL.white, -0.12)} />
      <Decal plane="y" at={[x, TY + d + 0.001, TZ + h]} size={[W - x, h]}>
        <Grain w={W - x} h={h} color={PAL.lightOak} seed={31} along="v" density={0.07} />
        <rect x={(W - x) / 2 - 0.01} y={0.05} width={0.02} height={h - 0.15} fill={tint(shade(PAL.lightOak, -0.35))} />
        <rect x={0.06} y={h * 0.45} width={0.04} height={0.45} rx={0.02} fill={tint(shade(PAL.lightOak, -0.4))} />
        <rect x={W - x - 0.1} y={h * 0.45} width={0.04} height={0.45} rx={0.02} fill={tint(shade(PAL.lightOak, -0.4))} />
        <rect y={h - 0.1} width={W - x} height={0.1} fill={tint(shade(PAL.charcoal, 0.2))} />
        <rect y={0} width={W - x} height={0.05} fill={tint(shade(PAL.charcoal, 0.1))} />
      </Decal>
    </g>
  );
}

/** A slatted oak bench at the foot of the bed. */
function FootBench() {
  const y = -6.6;
  return (
    <g>
      <Box at={[6.15, y + 0.05, TZ]} size={[0.08, 0.4, 0.4]} color={shade(PAL.lightOak, -0.15)} />
      <Box at={[7.85, y + 0.05, TZ]} size={[0.08, 0.4, 0.4]} color={shade(PAL.lightOak, -0.15)} />
      <Box at={[6.05, y, TZ + 0.4]} size={[2.0, 0.5, 0.07]} color={PAL.lightOak} />
      <Texture plane="z" at={[6.05, y, TZ + 0.471]} size={[2.0, 0.5]} pattern="slats" opacity={0.5} />
      {/* two folded blankets, the top one a little smaller */}
      <Box at={[6.3, y + 0.08, TZ + 0.47]} size={[0.56, 0.36, 0.065]} color={PAL.terracotta} soft />
      <Box at={[6.34, y + 0.11, TZ + 0.535]} size={[0.5, 0.31, 0.06]} color="#E8DFD0" soft />
      <Decal plane="y" at={[6.34, y + 0.421, TZ + 0.595]} size={[0.5, 0.06]}>
        <rect className="decal-shape" y={0.026} width={0.5} height={0.008} fill={PAL.indigo} opacity={0.6} />
      </Decal>
    </g>
  );
}

export function Bedroom({ amb, env, lit, glance, cat }: RoomProps) {
  return (
    <RoomLight env={env} center={[7.0, -7.5, TZ + 1.5]}>
      <g className="room" data-room="bedroom">
        <Face fill={PAL.lightOak} points={[[X0, TY, TZ], [W, TY, TZ], [W, Y1, TZ], [X0, Y1, TZ]]} />
        <Planks x0={X0} x1={W} y0={TY} y1={Y1} z={TZ} color={PAL.lightOak} width={0.45} />
        <BackWall amb={amb} />
        <CornerShade x0={X0} x1={W} y0={TY} y1={Y1} z={TZ} h={H} left={false} />
        <GlassWall />

        <Rug at={[5.2, -8.6, TZ]} size={[3.8, 3.2]} color="#DCD3C4" stripe={PAL.indigo2} plain />
        <SunPatch win={{ plane: "y", at: TY, from: 4.4 + 1.45, to: 4.4 + 4.2, z0: TZ + 1.75, z1: TCEIL - 0.3, panes: 2 }} floor={{ z: TZ, x0: X0, x1: W, y0: TY, y1: Y1 }} />
        <FloorShadow at={[4.7, TY + 0.1, TZ]} size={[0.75, 0.65]} h={0.55} />
        <FloorShadow at={[8.45, TY + 0.1, TZ]} size={[0.75, 0.65]} h={0.55} />
        <FloorShadow at={[9.2, TY, TZ]} size={[W - 9.2, 0.75]} h={2.5} />
        <FloorShadow at={[6.05, -6.6, TZ]} size={[2.0, 0.5]} h={0.45} />
        <Nightstand x={4.7} />
        {/* two books under the clock, and a celadon bud vase with a sprig */}
        <Box at={[4.78, TY + 0.22, TZ + 0.55]} size={[0.42, 0.3, 0.05]} color={PAL.indigo2} />
        <Box at={[4.8, TY + 0.24, TZ + 0.6]} size={[0.38, 0.27, 0.04]} color="#E9E2D6" />
        <BudVase at={[5.25, TY + 0.42, TZ + 0.55]} />
        <BedsideClock {...glance.clock} at={[4.75, TY + 0.55, TZ + 0.55]} />
        <FloorShadow at={[BED.x0, BED.y0, TZ]} size={[BED.x1 - BED.x0, BED.y1 - BED.y0]} h={0.6} />
        <Bed />
        {cat}
        <Nightstand x={8.45} />
        <TableLamp bulb={room.lamp} lit={lit} table={TZ + 0.55} />
        <Wardrobe />
        <FootBench />
        <Plant at={[9.45, -5.6, TZ]} scale={1.05} pot={PAL.white} kind="fern" />
      </g>
    </RoomLight>
  );
}
