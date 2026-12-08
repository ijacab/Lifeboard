import { Box, Decal, Face, useTint } from "../../iso/primitives";
import { shade } from "../../data/color";
import { iso, type P3 } from "../../iso/projection";
import { Cyl, FloorShadow, Plant } from "../furniture";
import { Bamboo, Texture } from "../detail";
import { CEIL, LOFT_X, PAL, ROOMS, UD, UZ } from "../geometry";
import { RoomLight } from "../light";
import { Pendant } from "../lamps";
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
    <Decal plane="x" at={[0.16, -4.83, UZ + 3.05]} size={[0.5, 1.9]}>
      <rect width={0.5} height={1.85} rx={0.06} fill={tint("#F4F1EA")} />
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
  );
}

/** The air-conditioning unit every flat has on its balcony, with its fan grille. */
function AirCon() {
  const tint = useTint();
  return (
    <g>
      <Box at={[0.55, Y0 + 0.15, UZ]} size={[1.2, 0.55, 0.9]} color="#E9E7E2" />
      <Decal plane="y" at={[0.55, Y0 + 0.7, UZ + 0.9]} size={[1.2, 0.9]}>
        <circle cx={0.45} cy={0.45} r={0.32} fill={tint("#9C9993")} />
        {[0.08, 0.16, 0.24].map((r) => (
          <circle key={r} cx={0.45} cy={0.45} r={r} fill="none" stroke={tint("#7E7B76")} strokeWidth={0.015} className="decal-shape" />
        ))}
        <rect x={0.88} y={0.15} width={0.22} height={0.6} fill={tint("#D9D6CF")} />
      </Decal>
    </g>
  );
}

/** A drying pole hung from the balcony ceiling, with the washing on it. */
function Laundry({ wet }: { wet: boolean }) {
  const tint = useTint();
  const y = -3.55;
  const z = UZ + 3.25;
  const hooks: P3[] = [[0.9, y, CEIL], [3.7, y, CEIL]];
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
      {hooks.map((h, i) => {
        const p = iso(h);
        const q = iso([h[0], h[1], z]);
        return <line key={i} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} style={{ stroke: tint(PAL.charcoal), strokeWidth: 0.03 }} />;
      })}
      <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} style={{ stroke: tint("#B8B5AF"), strokeWidth: 0.05, strokeLinecap: "round" }} />
      {items.map((it) => (
        <Decal key={it.x} plane="y" at={[it.x, y, z]} size={[it.w, it.h]}>
          {it.kind === "shirt" ? (
            <path
              d={`M${it.w * 0.3},0 L${it.w * 0.7},0 L${it.w},${it.h * 0.22} L${it.w * 0.85},${it.h * 0.34} L${it.w * 0.78},${it.h * 0.28} L${it.w * 0.78},${it.h} L${it.w * 0.22},${it.h} L${it.w * 0.22},${it.h * 0.28} L${it.w * 0.15},${it.h * 0.34} L0,${it.h * 0.22} Z`}
              fill={tint(it.color)}
            />
          ) : (
            <>
              <rect width={it.w} height={it.h} fill={tint(it.color)} />
              <rect className="decal-shape" y={it.h * 0.8} width={it.w} height={0.06} fill={tint(shade(it.color, 0.3))} />
            </>
          )}
          <path className="decal-shape" d={`M${it.w * 0.5},${it.h * 0.15} L${it.w * 0.5},${it.h * 0.95}`} stroke={tint(shade(it.color, -0.2))} strokeWidth={0.015} />
        </Decal>
      ))}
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
        <GlassRail from={[0.1, Y0 - 0.25, UZ]} len={X1 - 0.1} axis="x" />
        <GlassRail from={[-0.25, Y0 + 0.2, UZ]} len={UD - 0.2} axis="y" />
        <Thermometer level={glance.tempLevel} temp={glance.temp} />
        <AirCon />
        <FloorShadow at={[0.55, Y0 + 0.15, UZ]} size={[1.2, 0.55]} h={0.9} />
        {/* a long planter of bamboo along the rail, and pots */}
        <Box at={[2.0, Y0 + 0.05, UZ]} size={[2.4, 0.5, 0.5]} color={PAL.concrete} />
        <Bamboo at={[2.6, Y0 + 0.3, UZ + 0.5]} h={2.4} seed={7} />
        <Bamboo at={[3.7, Y0 + 0.3, UZ + 0.5]} h={2.1} seed={9} n={4} />
        <Laundry wet={wet} />
        <Plant at={[0.55, -1.2, UZ]} scale={0.9} pot={PAL.terracotta} />
        <Cyl at={[1.4, -0.7, UZ]} r={0.22} h={0.32} color={PAL.terracotta} />
        <Plant at={[1.4, -0.7, UZ + 0.32]} scale={0.45} leaf={PAL.matcha} />
        {/* a stool and a watering can */}
        <Cyl at={[2.9, -1.6, UZ]} r={0.28} h={0.6} color={PAL.ash} />
        <Cyl at={[3.6, -0.6, UZ]} r={0.14} h={0.28} color={PAL.indigo2} />
        {cat}
        <Pendant bulb={room.lamp} lit={lit} ceiling={CEIL} color={PAL.charcoal} r={0.3} />
      </g>
    </RoomLight>
  );
}
