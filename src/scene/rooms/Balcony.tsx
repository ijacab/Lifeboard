import { Box, Decal, Face, useLight, useTint } from "../../iso/primitives";
import { shade } from "../../data/color";
import { iso, type P3 } from "../../iso/projection";
import { Cyl, FloorShadow, Plant } from "../furniture";
import { Bamboo, SnowCover, Texture } from "../detail";
import { CEIL, LOFT_X, PAL, ROOMS, UD, UZ } from "../geometry";
import { RoomLight } from "../light";
import { Andon } from "../lamps";
import { GlassRail } from "../Tower";
import type { RoomProps } from "../types";

const room = ROOMS.find((r) => r.id === "attic")!;
const X1 = LOFT_X;
const Y0 = -UD;

/** An outdoor thermometer on the corner column. Its mercury follows the real temperature. */
function Thermometer({ level, temp }: { level: number; temp?: string }) {
  const tint = useTint();
  const top = 0.2;
  const bottom = 1.55;
  const fill = bottom - (bottom - top) * level;
  return (
    <g>
    <Box at={[0.1, -5.33, UZ + 1.2]} size={[0.07, 0.5, 1.85]} color="#E9E5DC" />
    <Decal plane="x" at={[0.171, -4.83, UZ + 3.05]} size={[0.5, 1.9]}>
      <rect width={0.5} height={1.85} rx={0.04} fill={tint("#F4F1EA")} />
      <rect className="decal-shape" x={0.03} y={0.03} width={0.44} height={1.79} rx={0.03} fill="none" stroke={tint("#D8D2C6")} strokeWidth={0.015} />
      {[0.35, 0.6, 0.85, 1.1, 1.35].map((y) => (
        <line key={y} x1={0.08} y1={y} x2={0.16} y2={y} stroke={tint(PAL.charcoal)} strokeWidth={0.018} />
      ))}
      <rect x={0.22} y={top} width={0.07} height={bottom - top} rx={0.035} fill={tint("#E3E0DA")} />
      <rect className="mercury" x={0.22} y={fill} width={0.07} height={bottom - fill + 0.05} fill={tint(PAL.terracotta)} />
      <circle cx={0.255} cy={1.62} r={0.09} fill={tint(PAL.terracotta)} />
      {temp && (
        <text className="chalk" x={0.25} y={-0.1} fontSize={0.22} textAnchor="middle" fill={tint("#F4F1EA")}>
          {temp}
        </text>
      )}
    </Decal>
    </g>
  );
}

/**
 * The air-conditioning unit every flat has on its balcony: a fan behind a round grille, fins down
 * the side, a service panel, rubber feet, and its insulated pipes running up the wall.
 */
function AirCon() {
  const tint = useTint();
  const x = 0.55;
  const y = Y0 + 0.15;
  const w = 1.2;
  const d = 0.55;
  const h = 0.85;
  const z = UZ + 0.1;
  const body = "#E9E7E2";
  const r = 0.31;
  return (
    <g>
      {/* the pipe cover up the wall, behind the unit */}
      <Box at={[x + 0.08, Y0, UZ + 0.5]} size={[0.14, 0.1, CEIL - UZ - 0.9]} color="#E4E1DB" />
      <Box at={[x + 0.08, Y0, CEIL - 0.4]} size={[0.5, 0.1, 0.14]} color="#E4E1DB" />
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

/** A drying pole hung from the balcony ceiling, with the washing on it. */
function Laundry({ wet }: { wet: boolean }) {
  const tint = useTint();
  const y = -3.55;
  const z = UZ + 2.35;
  const items: { x: number; w: number; h: number; color: string; kind: "shirt" | "towel" }[] = wet
    ? []
    : [
        { x: 1.0, w: 0.75, h: 0.95, color: "#F2EFE9", kind: "shirt" },
        { x: 1.9, w: 0.55, h: 1.15, color: PAL.indigo2, kind: "towel" },
        { x: 2.6, w: 0.7, h: 0.9, color: "#C9D9E3", kind: "shirt" },
        { x: 3.4, w: 0.4, h: 0.8, color: PAL.terracotta, kind: "towel" },
      ];
  const a = iso([0.8, y, z]);
  const b = iso([3.8, y, z]);
  return (
    <g>
      {/* a freestanding drying stand: two uprights on splayed feet, a pole across the top */}
      {[0.8, 3.75].map((px) => (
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

/** A small slatted teak stool. */
function Stool({ at: [x, y, z] }: { at: P3 }) {
  const teak = "#9A6B45";
  return (
    <g>
      <Box at={[x + 0.04, y + 0.04, z]} size={[0.06, 0.47, 0.42]} color={shade(teak, -0.1)} />
      <Box at={[x + 0.45, y + 0.04, z]} size={[0.06, 0.47, 0.42]} color={shade(teak, -0.1)} />
      <Box at={[x, y, z + 0.42]} size={[0.55, 0.55, 0.06]} color={teak} />
      <Texture plane="z" at={[x, y, z + 0.481]} size={[0.55, 0.55]} pattern="slats" opacity={0.6} />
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

const WET = ["drizzle", "rain", "storm", "snow"];

export function Balcony({ amb, env, lit, glance, cat }: RoomProps) {
  const wet = WET.includes(amb.sky);
  return (
    <RoomLight env={env} center={[2.3, -2.5, UZ + 1.5]}>
      <g className="room" data-room="attic">
        {/* grey porcelain pavers */}
        <Face fill={wet ? "#8F949A" : "#B5B2AD"} points={[[0, Y0, UZ], [X1, Y0, UZ], [X1, 0, UZ], [0, 0, UZ]]} />
        <Texture plane="z" at={[0, Y0, UZ + 0.003]} size={[X1, UD]} pattern="pavers" />
        {amb.sky === "snow" && <SnowCover x0={0} x1={X1} y0={Y0} y1={0} z={UZ + 0.004} seed={3} />}
        <GlassRail from={[-0.25, Y0 + 0.2, UZ]} len={UD - 0.2} axis="y" />
        <Thermometer level={glance.tempLevel} temp={glance.temp} />
        <AirCon />
        <FloorShadow at={[0.55, Y0 + 0.15, UZ]} size={[1.2, 0.55]} h={0.9} />
        {/* a long planter of bamboo along the rail, and pots */}
        <FloorShadow at={[2.0, Y0 + 0.05, UZ]} size={[2.4, 0.5]} h={0.5} />
        <Planter at={[2.0, Y0 + 0.05, UZ]} size={[2.4, 0.5, 0.5]} />
        <Bamboo at={[2.6, Y0 + 0.3, UZ + 0.5]} h={2.4} seed={7} />
        <Bamboo at={[3.7, Y0 + 0.3, UZ + 0.5]} h={2.1} seed={9} n={4} />
        <Laundry wet={wet} />
        <Plant at={[0.55, -1.2, UZ]} scale={0.9} pot={PAL.terracotta} />
        <Plant at={[1.45, -0.65, UZ]} scale={0.62} pot={shade(PAL.terracotta, -0.08)} kind="fern" />
        {/* a stool and a watering can */}
        <FloorShadow at={[2.65, -1.85, UZ]} size={[0.55, 0.55]} h={0.5} />
        <Stool at={[2.65, -1.85, UZ]} />
        <WateringCan at={[3.6, -0.6, UZ]} />
        {cat}
        <FloorShadow at={[room.lamp[0] - 0.25, room.lamp[1] - 0.25, UZ]} size={[0.5, 0.5]} h={0.8} />
        <Andon bulb={room.lamp} lit={lit} floor={UZ} />
      </g>
    </RoomLight>
  );
}
