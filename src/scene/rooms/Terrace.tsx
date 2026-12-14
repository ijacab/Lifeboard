import { GiftPlants } from "../neighbourly";
import { SceneText } from "../text";
import { Box, Decal, Face, useLight, useTint } from "../../iso/primitives";
import { shade } from "../../data/color";
import { hull, iso, type P2, type P3 } from "../../iso/projection";
import { Cushion, Cyl, FloorShadow, Plant, ringPts } from "../furniture";
import { Bamboo, SnowCover, Texture, rnd } from "../detail";
import { LEDGE_X, PAL, ROOMS, TERRACE_TOP, TOWER, UD, UZ, W } from "../geometry";
import { RoomLight } from "../light";
import { GardenLight, StoneLantern } from "../lamps";
import { homeOf } from "../../data/catalogue";
import { Clutter } from "../clutter";
import { GlassRail } from "../Tower";
import type { RoomProps } from "../types";

/**
 * The sky terrace beside the upper floor, and where the weather lives: a thermometer on the wall,
 * washing out on a stand when it's dry, a bench, a small gravel garden and a stone lantern.
 */
const room = ROOMS.find((r) => r.id === "attic")!;
const Y0 = -UD;
/** The stone lantern stands in the gravel garden, under the terrace's lamp. */
const LANTERN_AT: P3 = [room.lamp[0], room.lamp[1], UZ + 0.03];
const AC_X = W + 0.2;
const THERMO_X = W + 1.55;
const LAUNDRY = { x0: W + 2.9, x1: W + 4.7, y: -3.55 };
const BENCH = { x: 10.45, y: -2.75 };
const WET = ["drizzle", "rain", "storm", "snow"];

/** An outdoor thermometer on the terrace wall. Its mercury follows the real temperature. */
function Thermometer({ level, temp }: { level: number; temp?: string }) {
  const tint = useTint();
  const top = 0.42;
  const bottom = 1.55;
  const fill = bottom - (bottom - top) * level;
  return (
    <g>
    <Box at={[THERMO_X, -UD, UZ + 1.2]} size={[0.5, 0.07, 1.85]} color="#E9E5DC" />
    <Decal plane="y" at={[THERMO_X, -UD + 0.071, UZ + 3.05]} size={[0.5, 1.9]}>
      <rect width={0.5} height={1.85} rx={0.04} fill={tint("#F4F1EA")} />
      <rect className="decal-shape" x={0.03} y={0.03} width={0.44} height={1.79} rx={0.03} fill="none" stroke={tint("#D8D2C6")} strokeWidth={0.015} />
      {[0.55, 0.77, 0.99, 1.21, 1.43].map((y) => (
        <line key={y} x1={0.08} y1={y} x2={0.16} y2={y} stroke={tint(PAL.charcoal)} strokeWidth={0.018} />
      ))}
      <rect x={0.22} y={top} width={0.07} height={bottom - top} rx={0.035} fill={tint("#E3E0DA")} />
      <rect className="mercury" x={0.22} y={fill} width={0.07} height={bottom - fill + 0.05} fill={tint(PAL.terracotta)} />
      <circle cx={0.255} cy={1.62} r={0.09} fill={tint(PAL.terracotta)} />
      {temp && (
        <SceneText x={0.255} y={0.31} size={0.17} weight={750} tracking={-0.02} anchor="middle" fill={tint(PAL.charcoal)}>
          {temp}
        </SceneText>
      )}
    </Decal>
    </g>
  );
}

/**
 * The air-conditioning unit every flat has outside: a fan behind a round grille, fins down
 * the side, a service panel, rubber feet, and its insulated pipes running up the wall.
 */
function AirCon() {
  const tint = useTint();
  const x = AC_X;
  const y = Y0 + 0.12;
  const w = 1.2;
  const d = 0.55;
  const h = 0.85;
  const z = UZ + 0.1;
  const body = "#E9E7E2";
  const r = 0.31;
  return (
    <g>
      {/* the pipe cover up the wall, behind the unit */}
      <Box at={[x + 0.9, Y0, UZ + 0.5]} size={[0.14, 0.1, TERRACE_TOP - UZ - 0.9]} color="#E4E1DB" />
      <Box at={[x + 0.9, Y0, TERRACE_TOP - 0.4]} size={[0.5, 0.1, 0.14]} color="#E4E1DB" />
      <Box at={[x + 0.1, y + 0.05, UZ]} size={[0.12, d - 0.1, 0.1]} color={PAL.charcoal} />
      <Box at={[x + w - 0.22, y + 0.05, UZ]} size={[0.12, d - 0.1, 0.1]} color={PAL.charcoal} />
      <Box at={[x, y, z]} size={[w, d, h]} color={body} />
      <Decal plane="y" at={[x, y + d + 0.001, z + h]} size={[w, h]}>
        {/* the fan: dark well, three blades, then the grille's rings and spokes */}
        <circle cx={0.45} cy={0.43} r={r + 0.02} fill={tint("#CFCCC5")} />
        <circle cx={0.45} cy={0.43} r={r} fill={tint("#3E3C42")} />
        <g fill={tint("#6B6870")}>
          {[0, 120, 240].map((a) => (
            <path key={a} d={`M0.45,0.43 C0.5,0.3 0.62,0.27 0.7,0.31 C0.63,0.38 0.54,0.43 0.45,0.43 Z`} transform={`rotate(${a + 15} 0.45 0.43)`} />
          ))}
        </g>
        <circle cx={0.45} cy={0.43} r={0.05} fill={tint("#8A8790")} />
        <g fill="none" stroke={tint("#F3F1EC")} strokeWidth={0.014} className="decal-shape">
          {[0.1, 0.18, 0.26].map((rr) => (
            <circle key={rr} cx={0.45} cy={0.43} r={rr} />
          ))}
          {[0, 45, 90, 135].map((a) => (
            <line key={a} x1={0.45 - r} y1={0.43} x2={0.45 + r} y2={0.43} transform={`rotate(${a} 0.45 0.43)`} />
          ))}
        </g>
        {/* the service panel and its vents */}
        <rect x={0.88} y={0.1} width={0.24} height={0.65} rx={0.02} fill={tint("#DEDBD4")} />
        {[0.2, 0.26, 0.32, 0.38].map((v) => (
          <rect key={v} x={0.92} y={v} width={0.16} height={0.02} fill={tint("#B5B1AA")} />
        ))}
        <rect x={0.05} y={h - 0.08} width={w - 0.1} height={0.02} fill={tint("#C8C5BE")} />
      </Decal>
      <Decal plane="x" at={[x + w + 0.001, y + d, z + h]} size={[d, h]}>
        <g className="decal-shape" fill="#000" opacity={0.12}>
          {Array.from({ length: 11 }, (_, i) => (
            <rect key={i} x={0.05} y={0.08 + i * 0.065} width={d - 0.1} height={0.025} />
          ))}
        </g>
      </Decal>
    </g>
  );
}

/** A freestanding drying stand with the washing on it. Taken in when it rains. */
function Laundry({ wet }: { wet: boolean }) {
  const tint = useTint();
  const y = LAUNDRY.y;
  const z = UZ + 2.2;
  const items: { x: number; w: number; h: number; color: string; kind: "shirt" | "towel" }[] = wet
    ? []
    : [
        { x: LAUNDRY.x0 + 0.08, w: 0.62, h: 0.84, color: "#F2EFE9", kind: "shirt" },
        { x: LAUNDRY.x0 + 0.78, w: 0.44, h: 1.0, color: PAL.indigo2, kind: "towel" },
        { x: LAUNDRY.x0 + 1.28, w: 0.5, h: 0.74, color: "#C9D9E3", kind: "shirt" },
      ];
  const a = iso([LAUNDRY.x0, y, z]);
  const b = iso([LAUNDRY.x1 + 0.05, y, z]);
  return (
    <g>
      {/* a freestanding drying stand: two uprights on splayed feet, a pole across the top */}
      {[LAUNDRY.x0, LAUNDRY.x1].map((px) => (
        <g key={px}>
          <Box at={[px - 0.03, y - 0.32, UZ]} size={[0.06, 0.64, 0.04]} color="#B8B5AF" />
          <Box at={[px - 0.025, y - 0.025, UZ]} size={[0.05, 0.05, z - UZ + 0.04]} color="#C8C5BF" />
        </g>
      ))}
      <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} style={{ stroke: tint("#B8B5AF"), strokeWidth: 0.05, strokeLinecap: "round" }} />
      <circle cx={a[0]} cy={a[1]} r={0.035} fill={tint(PAL.charcoal)} />
      <circle cx={b[0]} cy={b[1]} r={0.035} fill={tint(PAL.charcoal)} />
      {items.map((it) => (
        <Decal key={it.x} plane="y" at={[it.x, y, z]} size={[it.w, it.h]}>
          {it.kind === "shirt" ? (
            <>
            <path
              className="decal-shape"
              d={`M${it.w * 0.5},0.02 L${it.w * 0.12},0.16 L${it.w * 0.88},0.16 Z M${it.w * 0.5},0.02 C${it.w * 0.5},-0.04 ${it.w * 0.5 + 0.06},-0.07 ${it.w * 0.5 + 0.07},-0.02`}
              fill="none"
              stroke={tint("#8C8A86")}
              strokeWidth={0.02}
              strokeLinejoin="round"
            />
            <path
              d={`M${it.w * 0.3},0 L${it.w * 0.7},0 L${it.w},${it.h * 0.22} L${it.w * 0.85},${it.h * 0.34} L${it.w * 0.78},${it.h * 0.28} L${it.w * 0.78},${it.h} L${it.w * 0.22},${it.h} L${it.w * 0.22},${it.h * 0.28} L${it.w * 0.15},${it.h * 0.34} L0,${it.h * 0.22} Z`}
              fill={tint(it.color)}
              transform="translate(0 0.1)"
            />
            <rect className="decal-shape" x={it.w * 0.22} y={it.h * 0.75} width={it.w * 0.56} height={it.h * 0.35} fill="#000" opacity={0.07} />
            <g className="decal-shape" fill="none" opacity={0.7} style={{ stroke: tint(shade(it.color, -0.25)), strokeWidth: 0.014, strokeLinecap: "round" }}>
              <path d={`M${it.w * 0.38},0.1 L${it.w * 0.5},0.22 L${it.w * 0.62},0.1`} />
              <path d={`M${it.w * 0.3},${it.h * 0.42} Q${it.w * 0.36},${it.h * 0.7} ${it.w * 0.3},${it.h * 1.02}`} />
              <path d={`M${it.w * 0.68},${it.h * 0.45} Q${it.w * 0.63},${it.h * 0.72} ${it.w * 0.7},${it.h * 1.0}`} />
              <path d={`M${it.w * 0.06},${it.h * 0.3} L${it.w * 0.16},${it.h * 0.38}`} />
              <path d={`M${it.w * 0.94},${it.h * 0.3} L${it.w * 0.84},${it.h * 0.38}`} />
            </g>
            <rect className="decal-shape" x={it.w * 0.5} y={it.h * 0.3} width={it.w * 0.28} height={it.h * 0.8} fill="#000" opacity={0.05} />
            </>
          ) : (
            <>
              <rect width={it.w} height={it.h} fill={tint(it.color)} />
              <rect className="decal-shape" y={it.h * 0.8} width={it.w} height={0.06} fill={tint(shade(it.color, 0.3))} />
              <rect className="decal-shape" width={it.w} height={0.05} fill="#000" opacity={0.15} />
              <rect x={0.04} y={-0.05} width={0.05} height={0.12} rx={0.015} fill={tint(PAL.terracotta)} />
              <rect x={it.w - 0.09} y={-0.05} width={0.05} height={0.12} rx={0.015} fill={tint(PAL.terracotta)} />
            </>
          )}
          <path className="decal-shape" d={`M${it.w * 0.5},${it.h * 0.15} L${it.w * 0.5},${it.h * 0.95}`} stroke={tint(shade(it.color, -0.2))} strokeWidth={0.015} />
        </Decal>
      ))}
    </g>
  );
}

/** A long board-marked concrete planter, filled with soil and a scatter of pale pebbles. */
function Planter({ at: [x, y, z], size: [w, d, h] }: { at: P3; size: P3 }) {
  const tint = useTint();
  const t = 0.07;
  return (
    <g>
      <Box at={[x, y, z]} size={[w, d, h]} color={PAL.concrete} />
      <Decal plane="y" at={[x, y + d + 0.001, z + h]} size={[w, h]}>
        <g className="decal-shape" fill="#000" opacity={0.08}>
          {[0.14, 0.28, 0.42].map((v) => (
            <rect key={v} y={v} width={w} height={0.012} />
          ))}
        </g>
      </Decal>
      <Face fill={PAL.soil} points={[[x + t, y + t, z + h - 0.04], [x + w - t, y + t, z + h - 0.04], [x + w - t, y + d - t, z + h - 0.04], [x + t, y + d - t, z + h - 0.04]]} />
      <Decal plane="z" at={[x + t, y + t, z + h - 0.039]} size={[w - 2 * t, d - 2 * t]}>
        {Array.from({ length: 16 }, (_, i) => (
          <ellipse key={i} cx={0.1 + ((i * 0.37) % 1) * (w - 0.35)} cy={0.06 + ((i * 0.61) % 1) * (d - 0.25)} rx={0.04} ry={0.03} fill={tint("#D8D2C8")} />
        ))}
      </Decal>
    </g>
  );
}

/** A metal watering can with a long spout and a curved handle. */
function WateringCan({ at: [x, y, z] }: { at: P3 }) {
  const light = useLight();
  const c = light.at([x, y, z + 0.2], [0.5, 0.5, 0.5])(PAL.indigo2);
  const [sx, sy] = iso([x + 0.08, y + 0.08, z + 0.12]);
  const [tx, ty] = iso([x + 0.38, y + 0.3, z + 0.42]);
  const [h0, h1] = iso([x - 0.06, y - 0.06, z + 0.3]);
  const [h2, h3] = iso([x - 0.06, y - 0.06, z + 0.1]);
  return (
    <g>
      <path d={`M${h0},${h1} C${h0 - 0.18},${h1 - 0.05} ${h2 - 0.18},${h3 + 0.05} ${h2},${h3}`} fill="none" style={{ stroke: c, strokeWidth: 0.04 }} />
      <Cyl at={[x, y, z]} r={0.15} h={0.3} color={PAL.indigo2} />
      <path d={`M${sx},${sy} L${tx},${ty}`} style={{ stroke: c, strokeWidth: 0.04, strokeLinecap: "round" }} />
      <ellipse cx={tx} cy={ty} rx={0.05} ry={0.035} fill={c} />
    </g>
  );
}

function Bench() {
  const x = BENCH.x;
  const y = BENCH.y;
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
  const x0 = 12.75;
  const x1 = LEDGE_X - 0.15;
  const y0 = -2.55;
  const y1 = -0.35;
  const z = UZ + 0.03;
  return (
    <g>
      <Box at={[x0 - 0.08, y0 - 0.08, UZ]} size={[x1 - x0 + 0.16, y1 - y0 + 0.16, 0.05]} color={PAL.concrete} />
      <Face fill="#DAD6CE" className="soft" points={[[x0, y0, z + 0.03], [x1, y0, z + 0.03], [x1, y1, z + 0.03], [x0, y1, z + 0.03]]} />
      <Texture plane="z" at={[x0, y0, z + 0.035]} size={[x1 - x0, y1 - y0]} pattern="gravel" opacity={1 - dark * 0.55} />
      <Rock at={[13.8, -0.95, z + 0.035]} r={0.33} h={0.36} seed={3} />
      <Rock at={[13.05, -2.05, z + 0.035]} r={0.2} h={0.2} seed={7} color="#C6BFB5" />
      <Plant at={[13.05, -0.75, z]} scale={0.8} pot="#3E4A5E" kind="maple" />
    </g>
  );
}

export function Terrace({ amb, env, lit, glance, cat }: RoomProps) {
  const home = homeOf(glance.home);
  const x0 = W + 0.05;
  const wet = WET.includes(amb.sky);
  return (
    <RoomLight env={env} center={[12.4, -2.5, UZ + 1]}>
      <g className="room" data-room="attic">
        <Face fill={wet ? shade(PAL.concrete, -0.1) : shade(PAL.concrete, 0.08)} points={[[x0, -UD, UZ + 0.01], [TOWER.x1, -UD, UZ + 0.01], [TOWER.x1, 0, UZ + 0.01], [x0, 0, UZ + 0.01]]} />
        <Texture plane="z" at={[x0, -UD, UZ + 0.012]} size={[TOWER.x1 - x0, UD]} pattern="pavers" />
        {amb.sky === "snow" && <SnowCover x0={x0} x1={TOWER.x1} y0={-UD + 0.55} y1={0} z={UZ + 0.014} seed={11} />}
        <Thermometer level={glance.tempLevel} temp={glance.temp} />
        <FloorShadow at={[AC_X, Y0 + 0.12, UZ]} size={[1.2, 0.55]} h={0.9} />
        <AirCon />
        {home.has("bamboo") && (
          <>
            {/* a long planter of bamboo along the back wall */}
            <FloorShadow at={[W + 2.3, Y0 + 0.05, UZ]} size={[TOWER.x1 - W - 2.4, 0.5]} h={0.5} />
            <Planter at={[W + 2.3, Y0 + 0.05, UZ]} size={[TOWER.x1 - W - 2.4, 0.5, 0.5]} />
            <Bamboo at={[12.9, Y0 + 0.3, UZ + 0.5]} h={2.6} seed={11} />
            <Bamboo at={[14.1, Y0 + 0.3, UZ + 0.5]} h={2.2} seed={13} n={4} />
          </>
        )}
        <Laundry wet={wet} />
        {home.has("terrace-bench") && (
          <>
            <FloorShadow at={[BENCH.x, BENCH.y, UZ + 0.02]} size={[2.0, 0.8]} h={0.9} />
            <Bench />
          </>
        )}
        <Clutter room="attic" load={glance.load} home={home} />
        {cat}
        {home.has("gravel-garden") && <GravelGarden dark={amb.dark} />}
        {home.has("stone-lantern") ? (
          <>
            <FloorShadow at={[LANTERN_AT[0] - 0.3, LANTERN_AT[1] - 0.3, LANTERN_AT[2] + 0.01]} size={[0.6, 0.6]} h={1.4} />
            <StoneLantern at={LANTERN_AT} lit={lit} />
          </>
        ) : (
          <GardenLight bulb={room.lamp} lit={lit} ground={UZ} />
        )}
        <GiftPlants glance={glance} room="attic" />
        {home.has("watering-can") && <WateringCan at={[11.75, -0.55, UZ]} />}
        <GlassRail from={[TOWER.x1, -UD, UZ]} len={UD} axis="y" />
        <GlassRail from={[x0, 0.02, UZ]} len={TOWER.x1 - x0} axis="x" />
      </g>
    </RoomLight>
  );
}
