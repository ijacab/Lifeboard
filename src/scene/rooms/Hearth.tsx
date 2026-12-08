import { Box, Decal, Face, useTint } from "../../iso/primitives";
import { shade } from "../../data/color";
import type { P3 } from "../../iso/projection";
import { Books, CornerShade, Cyl, FloorShadow, Plant, Rug, Shade, Table } from "../furniture";
import { GD, GH, KITCHEN_X, PAL, ROOMS, W } from "../geometry";
import { RoomLight } from "../light";
import type { RoomProps } from "../types";

const room = ROOMS.find((r) => r.id === "hearth")!;
const X0 = KITCHEN_X;

/** The stove's fire, which lights the room too. */
export const FIRE_AT: P3 = [7.5, 1.45, 0.75];

export function Planks({ x0, x1, y0, y1, z }: { x0: number; x1: number; y0: number; y1: number; z: number }) {
  const tint = useTint();
  const lines = [];
  for (let y = y0 + 0.55; y < y1; y += 0.55) lines.push(<line key={y} x1={0} y1={y - y0} x2={x1 - x0} y2={y - y0} />);
  return (
    <Decal plane="z" at={[x0, y0, z]} size={[x1 - x0, y1 - y0]}>
      <g stroke={tint(PAL.plum)} strokeWidth={0.025} opacity={0.35}>
        {lines}
      </g>
    </Decal>
  );
}

function Clock({ h, m }: { h: number; m: number }) {
  const tint = useTint();
  const ma = (m / 60) * 360;
  const ha = ((h % 12) / 12) * 360 + m / 2;
  return (
    <Decal plane="y" at={[5.95, 0, 3.85]} size={[1, 1]}>
      <circle cx={0.5} cy={0.5} r={0.52} fill={tint(PAL.walnut)} />
      <circle cx={0.5} cy={0.5} r={0.43} fill={tint(PAL.cream)} />
      {[0, 90, 180, 270].map((a) => (
        <rect key={a} x={0.48} y={0.1} width={0.04} height={0.08} fill={tint(PAL.plum)} transform={`rotate(${a} 0.5 0.5)`} />
      ))}
      <line x1={0.5} y1={0.5} x2={0.5} y2={0.26} stroke={tint(PAL.plum)} strokeWidth={0.05} strokeLinecap="round" transform={`rotate(${ha} 0.5 0.5)`} />
      <line x1={0.5} y1={0.5} x2={0.5} y2={0.14} stroke={tint(PAL.plum)} strokeWidth={0.03} strokeLinecap="round" transform={`rotate(${ma} 0.5 0.5)`} />
      <circle cx={0.5} cy={0.5} r={0.04} fill={tint(PAL.honey)} />
    </Decal>
  );
}

function Stove() {
  const tint = useTint();
  return (
    <g>
      <Box at={[6.45, 0, 0]} size={[2.1, 1.95, 0.12]} color={PAL.stone} />
      <Box at={[6.95, 0.35, 0.12]} size={[1.15, 1.0, 1.2]} color={PAL.iron} />
      <Decal plane="y" at={[6.95, 1.35, 1.32]} size={[1.15, 1]}>
        <rect x={0.22} y={0.28} width={0.7} height={0.55} rx={0.08} fill={tint("#2A2532")} />
        <g className="fire">
          <rect x={0.3} y={0.36} width={0.54} height={0.4} rx={0.06} fill="#F59A3E" />
          <path d="M0.4,0.76 C0.38,0.6 0.5,0.52 0.48,0.42 C0.6,0.52 0.58,0.6 0.66,0.56 C0.72,0.64 0.74,0.7 0.72,0.76 Z" fill="#FFD27A" />
        </g>
        <rect x={0.22} y={0.28} width={0.7} height={0.55} rx={0.08} fill="none" stroke={tint("#5A5366")} strokeWidth={0.05} />
      </Decal>
      <Box at={[6.9, 0.3, 1.32]} size={[1.25, 1.1, 0.1]} color={shade(PAL.iron, 0.08)} />
      <Cyl at={[7.25, 0.62, 1.42]} r={0.14} h={1.9} color={PAL.iron} />
      <Box at={[7.11, 0, 3.18]} size={[0.28, 0.76, 0.28]} color={PAL.iron} />
      <Cyl at={[7.75, 0.8, 1.42]} r={0.2} h={0.3} color={PAL.rose} />
    </g>
  );
}

function Bookcase() {
  const books = [PAL.teal, PAL.rose, PAL.cream, PAL.sage, PAL.honey, PAL.slate, PAL.brick];
  return (
    <g>
      <Box at={[8.7, 0, 0]} size={[1.3, 0.15, 3.0]} color={shade(PAL.walnut, -0.1)} />
      <Box at={[8.7, 0.15, 0]} size={[0.1, 0.55, 3.0]} color={PAL.walnut} />
      {[0, 1.0, 2.0].map((z, i) => (
        <g key={z}>
          <Box at={[8.8, 0.15, z]} size={[1.1, 0.55, 0.1]} color={PAL.walnut} />
          <Books at={[8.84, 0.22, z + 0.1]} depth={0.42} tall={0.78} colors={books.slice(i, i + 5)} />
        </g>
      ))}
      <Box at={[8.8, 0.15, 2.9]} size={[1.1, 0.55, 0.1]} color={PAL.walnut} />
      <Box at={[9.9, 0.15, 0]} size={[0.1, 0.55, 3.0]} color={PAL.walnut} />
    </g>
  );
}

function Armchair() {
  const c = PAL.rose;
  return (
    <g>
      <Box at={[8.25, 2.3, 0]} size={[1.3, 1.3, 0.75]} color={c} />
      <Box at={[8.25, 2.3, 0.75]} size={[1.3, 0.32, 1.05]} color={shade(c, -0.05)} />
      <Box at={[8.25, 2.62, 0.75]} size={[0.26, 0.98, 0.38]} color={c} />
      <Box at={[8.51, 2.62, 0.75]} size={[0.78, 0.98, 0.16]} color={shade(c, 0.08)} soft />
      <Box at={[9.29, 2.62, 0.75]} size={[0.26, 0.98, 0.38]} color={c} />
    </g>
  );
}

function Radio() {
  const tint = useTint();
  return (
    <g>
      <Table at={[5.65, 2.35, 0]} size={[0.85, 0.85]} h={1.0} color={PAL.oak} />
      <Box at={[5.74, 2.5, 1.0]} size={[0.68, 0.48, 0.46]} color={PAL.walnut} />
      <Decal plane="y" at={[5.74, 2.98, 1.46]} size={[0.68, 0.46]}>
        <rect x={0.07} y={0.08} width={0.32} height={0.3} rx={0.04} fill={tint(PAL.cream)} opacity={0.85} />
        <circle cx={0.53} cy={0.23} r={0.08} fill={tint(PAL.honey)} />
      </Decal>
    </g>
  );
}

export function Hearth({ env, lit, glance, cat }: RoomProps) {
  return (
    <RoomLight env={env} center={[7.6, 2.75, 1.5]}>
      <g className="room" data-room="hearth">
        <Face fill={PAL.oak} points={[[X0, 0, 0], [W, 0, 0], [W, GD, 0], [X0, GD, 0]]} />
        <Planks x0={X0} x1={W} y0={0} y1={GD} z={0} />
        <Face fill={shade(PAL.sage, 0.12)} points={[[X0, 0, 0], [W, 0, 0], [W, 0, GH], [X0, 0, GH]]} />
        <Face fill={shade(PAL.walnut, 0.15)} points={[[X0, 0, 0], [W, 0, 0], [W, 0, 1.0], [X0, 0, 1.0]]} />
        <CornerShade x0={X0} x1={W} y0={0} y1={GD} z={0} h={GH} left={false} />
        <Box at={[X0, 0, 0]} size={[0.2, 1.3, GH]} color={PAL.plaster} />

        <Clock {...glance.clock} />
        <Stove />
        <Box at={[5.65, 0.35, 0]} size={[0.8, 0.6, 0.45]} color={PAL.walnut} />
        <Cyl at={[5.85, 0.6, 0.45]} r={0.12} h={0.05} color={PAL.pine} />
        <Cyl at={[6.2, 0.65, 0.45]} r={0.12} h={0.05} color={PAL.pine} />
        <Bookcase />

        <Rug at={[6.1, 2.1, 0]} size={[3.0, 2.7]} color={PAL.teal} stripe={PAL.cream} />
        <FloorShadow at={[5.65, 2.35, 0]} size={[0.85, 0.85]} h={1.46} />
        <FloorShadow at={[6.75, 2.2, 0.02]} size={[1.1, 1.1]} h={0.2} />
        <FloorShadow at={[8.25, 2.3, 0]} size={[1.3, 1.3]} h={1.8} />
        <FloorShadow at={[9.23, 1.33, 0]} size={[0.52, 0.52]} h={0.3} />
        <Radio />
        <Cyl at={[7.3, 2.75, 0]} r={0.55} h={0.2} color={shade(PAL.rose, -0.1)} top={PAL.cream} />
        {cat}

        <Box at={[9.45, 1.55, 0]} size={[0.08, 0.08, 2.65]} color={PAL.iron} />
        <Cyl at={[9.49, 1.59, 0]} r={0.26} h={0.06} color={PAL.iron} />
        <Shade at={room.lamp} lit={lit} size={0.6} color={PAL.honey} />
        <Armchair />
        <Plant at={[5.85, 4.75, 0]} scale={1.3} />
      </g>
    </RoomLight>
  );
}
