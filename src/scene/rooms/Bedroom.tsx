import { SceneText, SevenSeg, sevenSegWidth } from "../text";
import { Box, Decal, Face, useTint } from "../../iso/primitives";
import { SunPatch } from "../sun";
import { shade } from "../../data/color";
import { CornerShade, Cushion, Cyl, FloorShadow, Pillow, Plant, Rug } from "../furniture";
import { iso, type P3 } from "../../iso/projection";
import { Grain, Planks, Texture } from "../detail";
import { BED_CEIL, LOFT_X, PAL, ROOMS, UD, UZ } from "../geometry";

const FLOOR = UZ;
import { RoomLight } from "../light";
import { BareBulb, TableLamp } from "../lamps";
import { homeOf } from "../../data/catalogue";
import { Clutter } from "../clutter";
import { WindowView } from "../WindowView";
import { Shoji } from "./Living";
import type { RoomProps } from "../types";

const room = ROOMS.find((r) => r.id === "bedroom")!;
const X1 = LOFT_X;
const Y0 = -UD;
const H = BED_CEIL - UZ;
const BED = { x0: 1.0, x1: 3.6, y0: Y0 + 0.05, y1: -1.85 };
/** Where the duvet is folded back, and where the throw lies across the foot. */
const FOLD_Y = BED.y0 + 1.25;
const THROW_Y = BED.y1 - 0.45;

/** The back wall: a wide window over the bed onto the mountains, one shoji panel drawn across. */
function BackWall({ amb }: Pick<RoomProps, "amb">) {
  const wx = 0.75;
  const ww = 3.3;
  const wz = UZ + 1.7;
  const wh = H - 2.0;
  return (
    <g>
      <Face fill={PAL.white} points={[[0, Y0, UZ], [X1, Y0, UZ], [X1, Y0, BED_CEIL], [0, Y0, BED_CEIL]]} />
      <Box at={[wx - 0.08, Y0, wz - 0.12]} size={[ww + 0.16, 0.1, 0.12]} color={PAL.lightOak} />
      <Decal plane="y" at={[wx, Y0 + 0.01, wz + wh]} size={[ww, wh]}>
        <WindowView amb={amb} w={ww} h={wh} panes={[3, 1]} />
      </Decal>
      <Box at={[wx - 0.05, Y0, wz - 0.04]} size={[1.15, 0.06, wh + 0.04]} color={PAL.lightOak} />
      <Decal plane="y" at={[wx - 0.02, Y0 + 0.07, wz + wh - 0.03]} size={[1.09, wh - 0.06]}>
        <Shoji w={1.09} h={wh - 0.06} />
      </Decal>
      <Box at={[0, Y0, UZ]} size={[X1, 0.04, 0.12]} color={shade(PAL.white, -0.08)} />
    </g>
  );
}

/** The side wall, with its skirting. */
function SideWall() {
  return (
    <g>
      <Face fill={PAL.white} points={[[0, Y0, UZ], [0, 0, UZ], [0, 0, BED_CEIL], [0, Y0, BED_CEIL]]} />
      <Box at={[0, Y0, UZ]} size={[0.04, UD, 0.12]} color={shade(PAL.white, -0.08)} />
    </g>
  );
}

/**
 * A hanging scroll with today's Korean word brushed down it, one syllable under the next, over a
 * faint ink-wash ridge, with a red seal. Long phrases get smaller lettering to fit.
 */
function Scroll({ y, z, word }: { y: number; z: number; word: string }) {
  const tint = useTint();
  const w = 0.62;
  const h = 1.55;
  const chars = [...word.replace(/\s+/g, "")];
  // the writing column runs from just under the top roller to above the ridge
  const top = 0.46;
  const room = 0.86;
  const size = Math.min(0.24, room / Math.max(1, chars.length));
  return (
    <g>
      <Decal plane="x" at={[0.012, y + w, z]} size={[w, h + 0.3]}>
        <rect className="decal-shape" x={0.05} y={0.34} width={w - 0.04} height={h - 0.1} fill="#1E1428" opacity={0.1} />
        <path d={`M0.08,0.24 L${w / 2},0.02 L${w - 0.08},0.24`} fill="none" stroke={tint("#5E4A3A")} strokeWidth={0.012} />
        <rect x={0.02} y={0.24} width={w - 0.04} height={h} fill={tint("#EFE6D2")} />
        <rect x={0.07} y={0.36} width={w - 0.14} height={h - 0.3} fill={tint("#F7F1E3")} />
        {/* a low ridge in grey wash along the bottom */}
        <path d={`M0.1,1.4 L0.2,1.3 L0.28,1.35 L0.4,1.24 L0.52,1.36 L0.52,1.46 L0.1,1.46 Z`} fill={tint("#9A979E")} opacity={0.5} />
        <g className="scroll-word">
          {chars.map((c, i) => (
            <SceneText key={i} x={w / 2} y={top + size * (i + 0.85)} size={size * 0.92} font="brush" weight={700} anchor="middle" fill={tint("#2A2230")}>
              {c}
            </SceneText>
          ))}
        </g>
        <rect x={0.42} y={1.47} width={0.05} height={0.05} fill={tint(PAL.terracotta)} />
        <rect x={0} y={0.2} width={w} height={0.05} rx={0.02} fill={tint(PAL.walnut)} />
        <rect x={-0.02} y={h + 0.22} width={w + 0.04} height={0.06} rx={0.03} fill={tint(PAL.walnut)} />
      </Decal>
    </g>
  );
}

/**
 * A low platform bed: oak frame on a shadow plinth, a thick mattress, duvet, pillows and a knitted
 * throw. Before the frame is bought, the same mattress and bedding lie straight on the floor.
 */
function Bed({ frame, knit }: { frame: boolean; knit: boolean }) {
  const { x0, x1, y0, y1 } = BED;
  const w = x1 - x0;
  // the frame lifts everything on it this much
  const UZ = frame ? FLOOR : FLOOR - 0.32;
  const linen = "#EFEAE2";
  const duvet = "#E2D8C8";
  return (
    <g>
      {frame && (
        <>
          {/* slatted oak headboard against the wall */}
          <Box at={[x0 - 0.2, Y0, UZ]} size={[w + 0.4, 0.12, 1.35]} color={PAL.lightOak} />
          <Texture plane="y" at={[x0 - 0.2, Y0 + 0.121, UZ + 1.35]} size={[w + 0.4, 1.35]} pattern="slats" opacity={0.7} />
          <Box at={[x0 + 0.15, y0 + 0.15, UZ]} size={[w - 0.3, y1 - y0 - 0.3, 0.12]} color={shade(PAL.charcoal, 0.1)} />
          <Box at={[x0, y0 + 0.12, UZ + 0.12]} size={[w, y1 - y0 - 0.12, 0.2]} color={PAL.lightOak} />
          <Decal plane="z" at={[x0, y0 + 0.12, UZ + 0.321]} size={[w, y1 - y0 - 0.12]}>
            <Grain w={w} h={y1 - y0 - 0.12} color={PAL.lightOak} seed={21} density={0.06} />
          </Decal>
        </>
      )}
      {/* mattress and pillows */}
      <Box at={[x0 + 0.1, y0 + 0.2, UZ + 0.32]} size={[w - 0.2, y1 - y0 - 0.3, 0.3]} color={linen} soft />
      <Cushion at={[x0 + 0.2, y0 + 0.26, UZ + 0.62]} size={[1.0, 0.52, 0.2]} color="#F7F4EF" />
      <Cushion at={[x0 + 1.4, y0 + 0.26, UZ + 0.62]} size={[1.0, 0.52, 0.2]} color="#F7F4EF" />
      <Pillow at={[x0 + 0.95, y0 + 0.98, UZ + 0.66]} w={0.72} h={0.44} lean={0.55} color={PAL.sage} />
      {/* duvet, folded back at the top, hanging over the sides */}
      <Box at={[x0 + 0.02, FOLD_Y, UZ + 0.42]} size={[w - 0.04, y1 - FOLD_Y - 0.02, 0.33]} color={duvet} soft />
      <Box at={[x0 + 0.04, FOLD_Y - 0.02, UZ + 0.73]} size={[w - 0.08, 0.42, 0.06]} color={linen} soft />
      {/* quilted channels across the duvet, and a couple of soft folds */}
      <Decal plane="z" at={[x0 + 0.02, FOLD_Y + 0.42, UZ + 0.751]} size={[w - 0.04, y1 - FOLD_Y - 0.44]}>
        <g className="decal-shape" fill="none" strokeLinecap="round">
          {[0.3, 0.6, 0.9].map((v) => (
            <path key={v} d={`M0.05,${v} Q${(w - 0.04) / 2},${v + 0.04} ${w - 0.09},${v}`} style={{ stroke: "#8C7F6C", strokeWidth: 0.016, opacity: 0.35 }} />
          ))}
          {/* a soft fold in the duvet */}
          <path d={`M0.25,0.08 Q0.6,0.3 1.05,0.2 Q0.62,0.22 0.25,0.08 Z`} style={{ fill: "#5E5244", stroke: "none", opacity: 0.14 }} />
          <path d={`M1.5,0.75 q0.3,0.12 0.6,0.02`} style={{ stroke: "#8C7F6C", strokeWidth: 0.02, opacity: 0.25 }} />
        </g>
      </Decal>
      {knit && (
        <>
          {/* an indigo knitted throw folded across the foot */}
          <Box at={[x0 - 0.01, THROW_Y, UZ + 0.5]} size={[w + 0.02, y1 - THROW_Y + 0.03, 0.27]} color={PAL.indigo2} soft />
          <Texture plane="z" at={[x0 + 0.05, THROW_Y + 0.05, UZ + 0.771]} size={[w - 0.1, 0.36]} pattern="knit" opacity={0.6} />
          <Texture plane="y" at={[x0 + 0.05, y1 + 0.031, UZ + 0.76]} size={[w - 0.1, 0.24]} pattern="knit" opacity={0.6} />
        </>
      )}
    </g>
  );
}

/** A low bedside table with a drawer. */
function Nightstand({ x }: { x: number }) {
  const tint = useTint();
  return (
    <g>
      <Box at={[x, Y0 + 0.1, UZ]} size={[0.75, 0.65, 0.55]} color={PAL.lightOak} />
      <Decal plane="y" at={[x, Y0 + 0.751, UZ + 0.55]} size={[0.75, 0.55]}>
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
        <SevenSeg text={t} x={0.15 - (sevenSegWidth(t) * 0.075) / 2} y={0.032} h={0.075} on="#F6C97E" off={tint("#3A3840")} />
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
  const y0 = -1.62;
  const y1 = -0.08;
  const d = 0.62;
  const h = H - 0.08;
  const w = y1 - y0;
  return (
    <g>
      <Box at={[0, y0, UZ]} size={[d, w, h]} color={PAL.lightOak} />
      <Decal plane="x" at={[d + 0.001, y1, UZ + h]} size={[w, h]}>
        <Grain w={w} h={h} color={PAL.lightOak} seed={31} along="v" density={0.07} />
        <rect x={w / 2 - 0.01} y={0.05} width={0.02} height={h - 0.15} fill={tint(shade(PAL.lightOak, -0.35))} />
        <rect x={w / 2 - 0.12} y={h * 0.45} width={0.04} height={0.45} rx={0.02} fill={tint(shade(PAL.lightOak, -0.4))} />
        <rect x={w / 2 + 0.08} y={h * 0.45} width={0.04} height={0.45} rx={0.02} fill={tint(shade(PAL.lightOak, -0.4))} />
        <rect y={h - 0.1} width={w} height={0.1} fill={tint(shade(PAL.charcoal, 0.2))} />
        <rect y={0} width={w} height={0.05} fill={tint(shade(PAL.charcoal, 0.1))} />
      </Decal>
    </g>
  );
}

/** A slatted oak bench at the foot of the bed. */
function FootBench() {
  const y = -1.7;
  return (
    <g>
      <Box at={[1.4, y + 0.05, UZ]} size={[0.08, 0.4, 0.4]} color={shade(PAL.lightOak, -0.15)} />
      <Box at={[3.1, y + 0.05, UZ]} size={[0.08, 0.4, 0.4]} color={shade(PAL.lightOak, -0.15)} />
      <Box at={[1.3, y, UZ + 0.4]} size={[2.0, 0.5, 0.07]} color={PAL.lightOak} />
      <Texture plane="z" at={[1.3, y, UZ + 0.471]} size={[2.0, 0.5]} pattern="slats" opacity={0.5} />
      {/* two folded blankets, the top one a little smaller */}
      <Box at={[1.55, y + 0.08, UZ + 0.47]} size={[0.56, 0.36, 0.065]} color={PAL.terracotta} soft />
      <Box at={[1.59, y + 0.11, UZ + 0.535]} size={[0.5, 0.31, 0.06]} color="#E8DFD0" soft />
      <Decal plane="y" at={[1.59, y + 0.421, UZ + 0.595]} size={[0.5, 0.06]}>
        <rect className="decal-shape" y={0.026} width={0.5} height={0.008} fill={PAL.indigo} opacity={0.6} />
      </Decal>
    </g>
  );
}

export function Bedroom({ amb, env, lit, glance, cat, people }: RoomProps) {
  const home = homeOf(glance.home);
  const stands = home.has("nightstands");
  return (
    <RoomLight env={env} center={[2.3, -2.5, UZ + 1.5]}>
      <g className="room" data-room="bedroom">
        <Face fill={PAL.lightOak} points={[[0, Y0, UZ], [X1, Y0, UZ], [X1, 0, UZ], [0, 0, UZ]]} />
        <Planks x0={0} x1={X1} y0={Y0} y1={0} z={UZ} color={PAL.lightOak} width={0.45} />
        <BackWall amb={amb} />
        <SideWall />
        <CornerShade x0={0} x1={X1} y0={Y0} y1={0} z={UZ} h={H} />
        {glance.korean && <Scroll y={-3.95} z={UZ + 3.35} word={glance.korean.ko} />}

        {home.has("bedroom-rug") && <Rug at={[0.55, -4.3, UZ]} size={[3.6, 3.0]} color="#DCD3C4" stripe={PAL.indigo2} plain />}
        <SunPatch win={{ plane: "y", at: Y0, from: 0.75 + 1.15, to: 0.75 + 3.3, z0: UZ + 1.7, z1: BED_CEIL - 0.3, panes: 2 }} floor={{ z: UZ, x0: 0, x1: X1, y0: Y0, y1: 0 }} />
        {stands ? (
          <>
            <FloorShadow at={[0.15, Y0 + 0.1, UZ]} size={[0.75, 0.65]} h={0.55} />
            <FloorShadow at={[3.7, Y0 + 0.1, UZ]} size={[0.75, 0.65]} h={0.55} />
            <Nightstand x={0.15} />
            {/* two books under the clock, and a celadon bud vase with a sprig */}
            <Box at={[0.23, Y0 + 0.22, UZ + 0.55]} size={[0.42, 0.3, 0.05]} color={PAL.indigo2} />
            <Box at={[0.25, Y0 + 0.24, UZ + 0.6]} size={[0.38, 0.27, 0.04]} color="#E9E2D6" />
            {home.has("bud-vase") && <BudVase at={[0.7, Y0 + 0.42, UZ + 0.55]} />}
            <BedsideClock {...glance.clock} at={[0.2, Y0 + 0.55, UZ + 0.55]} />
          </>
        ) : (
          // no nightstand yet: the clock sits on the floor by the mattress
          <BedsideClock {...glance.clock} at={[0.35, Y0 + 0.5, UZ]} />
        )}
        {home.has("bed") && <FloorShadow at={[1.3, -1.7, UZ]} size={[2.0, 0.5]} h={0.45} />}
        <FloorShadow at={[BED.x0, BED.y0, UZ]} size={[BED.x1 - BED.x0, BED.y1 - BED.y0]} h={home.has("bed") ? 0.6 : 0.25} />
        <Bed frame={home.has("bed")} knit={home.tier("bed") >= 2} />
        <Clutter room="bedroom" load={glance.load} home={home} />
        {cat}
        {people?.main}
        {stands && <Nightstand x={3.7} />}
        {home.has("bedside-lamp") ? <TableLamp bulb={room.lamp} lit={lit} table={UZ + 0.55} /> : <BareBulb bulb={room.lamp} lit={lit} ceiling={BED_CEIL} />}
        {home.has("foot-bench") && <FootBench />}
        {home.has("wardrobe") && (
          <>
            <FloorShadow at={[0, -1.62, UZ]} size={[0.62, 1.54]} h={2.5} />
            <Wardrobe />
          </>
        )}
        {home.has("fern") && (
          <>
            <FloorShadow at={[3.85, -0.75, UZ]} size={[0.6, 0.6]} h={1.0} />
            <Plant at={[4.15, -0.45, UZ]} scale={0.95} pot={PAL.white} kind="fern" />
          </>
        )}
      </g>
    </RoomLight>
  );
}
