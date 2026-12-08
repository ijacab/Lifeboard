import { Box, Decal, Face, useTint } from "../../iso/primitives";
import { shade } from "../../data/color";
import type { P3 } from "../../iso/projection";
import { Books, CornerShade, Cyl, FloorShadow, Plant, Rug, Table } from "../furniture";
import { GD, GH, KITCHEN_X, PAL, ROOMS, W } from "../geometry";
import { RoomLight } from "../light";
import { FloorLamp } from "../lamps";
import { Candle, Grain, Log, Painting, Texture, rnd } from "../detail";
import type { RoomProps } from "../types";

const room = ROOMS.find((r) => r.id === "hearth")!;
const X0 = KITCHEN_X;

/** The stove's fire, which lights the room too. */
export const FIRE_AT: P3 = [7.5, 1.45, 0.75];

export function Planks({ x0, x1, y0, y1, z }: { x0: number; x1: number; y0: number; y1: number; z: number }) {
  const tint = useTint();
  const W = x1 - x0;
  const rows = [];
  let k = 0;
  for (let y = 0; y < y1 - y0 - 0.01; y += 0.55, k++) {
    const r = rnd(k + 3);
    const hgt = Math.min(0.55, y1 - y0 - y);
    const tone = (r() - 0.5) * 0.14;
    // butt joints, staggered row to row
    const joints = [];
    for (let x = ((k * 1.37) % 1.9) + 0.6; x < W - 0.2; x += 1.9 + r() * 0.8) joints.push(x);
    rows.push(
      <g key={k} transform={`translate(0,${y})`}>
        <rect width={W} height={hgt} fill={tone < 0 ? "#000" : "#fff"} opacity={Math.abs(tone) * 0.9} />
        {joints.map((x, i) => (
          <rect key={i} x={x} width={W - x} height={hgt} fill={i % 2 ? "#000" : "#fff"} opacity={0.03 + r() * 0.05} />
        ))}
        <Grain w={W} h={hgt} color={PAL.oak} seed={k * 7 + 1} density={0.11} />
        {joints.map((x, i) => (
          <line key={`j${i}`} x1={x} y1={0} x2={x} y2={hgt} stroke={tint(shade(PAL.oak, -0.45))} strokeWidth={0.03} />
        ))}
        <line x1={0} y1={hgt} x2={W} y2={hgt} stroke={tint(shade(PAL.oak, -0.5))} strokeWidth={0.04} opacity={0.8} />
        <line x1={0} y1={0.02} x2={W} y2={0.02} stroke={tint(shade(PAL.oak, 0.3))} strokeWidth={0.02} opacity={0.45} />
      </g>,
    );
  }
  return (
    <Decal plane="z" at={[x0, y0, z]} size={[W, y1 - y0]}>
      <g className="decal-shape">{rows}</g>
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
        <path className="decal-shape" d="M0.3,0.36 L0.46,0.36 L0.3,0.62 Z" fill="#fff" opacity={0.12} />
        <rect x={0.22} y={0.28} width={0.7} height={0.55} rx={0.08} fill="none" stroke={tint("#5A5366")} strokeWidth={0.05} />
        <rect x={0.95} y={0.4} width={0.06} height={0.3} rx={0.03} fill={tint("#C9A25A")} />
        <rect x={0.15} y={0.92} width={0.85} height={0.04} rx={0.02} fill={tint("#C9A25A")} opacity={0.8} />
      </Decal>
      <Box at={[6.9, 0.3, 1.32]} size={[1.25, 1.1, 0.1]} color={shade(PAL.iron, 0.08)} />
      <Decal plane="x" at={[8.1, 1.35, 1.32]} size={[1.0, 1.2]}>
        <rect x={0.12} y={0.15} width={0.76} height={0.85} rx={0.05} fill="none" stroke={tint(shade(PAL.iron, 0.2))} strokeWidth={0.04} className="decal-shape" />
        <circle cx={0.5} cy={0.58} r={0.09} fill={tint(shade(PAL.iron, -0.2))} />
      </Decal>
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
      <Decal plane="x" at={[10, 0.7, 3.0]} size={[0.55, 3.0]}>
        <Grain w={0.55} h={3.0} color={shade(PAL.walnut, -0.22)} seed={11} along="v" density={0.07} />
      </Decal>
      <Box at={[8.65, 0.1, 3.0]} size={[1.4, 0.68, 0.1]} color={shade(PAL.walnut, 0.05)} />
    </g>
  );
}

function Armchair() {
  const c = PAL.rose;
  const b = 0.14;
  return (
    <g>
      {[[8.3, 2.35], [9.4, 2.35], [8.3, 3.45], [9.4, 3.45]].map(([x, y]) => (
        <Box key={`${x}${y}`} at={[x, y, 0]} size={[0.1, 0.1, b]} color={PAL.walnut} />
      ))}
      <Box at={[8.25, 2.3, b]} size={[1.3, 1.3, 0.62]} color={c} soft />
      <Texture plane="y" at={[8.25, 3.6, b + 0.62]} size={[1.3, 0.62]} pattern="fabric" />
      <Texture plane="x" at={[9.55, 3.6, b + 0.62]} size={[1.3, 0.62]} pattern="fabric" />
      <Box at={[8.25, 2.3, 0.75]} size={[1.3, 0.32, 1.05]} color={shade(c, -0.05)} soft />
      <Box at={[8.25, 2.62, 0.75]} size={[0.26, 0.98, 0.38]} color={c} soft />
      <Box at={[8.51, 2.62, 0.75]} size={[0.78, 0.98, 0.18]} color={shade(c, 0.08)} soft />
      <Texture plane="z" at={[8.55, 2.66, 0.93]} size={[0.7, 0.9]} pattern="fabric" />
      <Box at={[8.66, 2.62, 0.93]} size={[0.46, 0.13, 0.4]} color={PAL.teal} soft />
      <Box at={[9.29, 2.62, 0.75]} size={[0.26, 0.98, 0.38]} color={c} soft />
      <Box at={[9.25, 2.95, 1.12]} size={[0.34, 0.52, 0.06]} color={PAL.honey} soft />
      <Box at={[9.55, 2.95, 0.42]} size={[0.06, 0.52, 0.76]} color={PAL.honey} soft />
      <Texture plane="x" at={[9.61, 3.47, 1.18]} size={[0.52, 0.76]} pattern="knit" />
      <Texture plane="z" at={[9.25, 2.95, 1.18]} size={[0.34, 0.52]} pattern="knit" />
      <Decal plane="x" at={[9.61, 3.47, 0.42]} size={[0.52, 0.1]}>
        <Fringe w={0.52} />
      </Decal>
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
        <g className="decal-shape">
          {[0.13, 0.18, 0.23, 0.28, 0.33].map((v) => (
            <line key={v} x1={0.1} y1={v} x2={0.36} y2={v} stroke={tint(shade(PAL.walnut, -0.3))} strokeWidth={0.018} />
          ))}
        </g>
        <circle cx={0.53} cy={0.23} r={0.08} fill={tint(PAL.honey)} />
        <circle cx={0.53} cy={0.23} r={0.08} fill="none" stroke={tint("#C9A25A")} strokeWidth={0.015} className="decal-shape" />
      </Decal>
    </g>
  );
}

function Fringe({ w }: { w: number }) {
  const tint = useTint();
  const xs = [];
  for (let u = 0.03; u < w; u += 0.05) xs.push(u);
  return (
    <g className="decal-shape">
      {xs.map((u) => (
        <line key={u} x1={u} y1={0} x2={u + 0.01} y2={0.09} stroke={tint(shade(PAL.honey, -0.15))} strokeWidth={0.018} />
      ))}
    </g>
  );
}

function Wainscot() {
  const tint = useTint();
  const lines = [];
  for (let u = 0.5; u < W - X0; u += 0.5) lines.push(u);
  return (
    <Decal plane="y" at={[X0, 0.005, 1.0]} size={[W - X0, 1.0]}>
      <g className="decal-shape">
        {lines.map((u) => (
          <g key={u}>
            <line x1={u} y1={0.05} x2={u} y2={1} stroke={tint(shade(PAL.walnut, -0.3))} strokeWidth={0.02} />
            <line x1={u + 0.025} y1={0.05} x2={u + 0.025} y2={1} stroke={tint(shade(PAL.walnut, 0.35))} strokeWidth={0.012} opacity={0.6} />
          </g>
        ))}
        <Grain w={W - X0} h={1.0} color={shade(PAL.walnut, 0.15)} seed={21} along="v" density={0.12} />
      </g>
    </Decal>
  );
}

function Mantel() {
  return (
    <g>
      <Box at={[6.25, 0, 2.45]} size={[2.5, 0.42, 0.14]} color={PAL.oak} />
      <Decal plane="y" at={[6.25, 0.42, 2.59]} size={[2.5, 0.14]}>
        <Grain w={2.5} h={0.14} color={PAL.oak} seed={31} density={0.04} />
      </Decal>
      <Candle at={[6.55, 0.22, 2.59]} h={0.32} />
      <Candle at={[6.75, 0.25, 2.59]} h={0.2} />
      <Decal plane="y" at={[7.75, 0.08, 3.25]} size={[0.66, 0.62]}>
        <Painting w={0.66} h={0.62} />
      </Decal>
      <Cyl at={[8.5, 0.22, 2.59]} r={0.09} h={0.26} color={PAL.teal} />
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
        <Texture plane="y" at={[X0, 0, GH]} size={[W - X0, GH - 1.0]} pattern="paper" />
        <Face fill={shade(PAL.walnut, 0.15)} points={[[X0, 0, 0], [W, 0, 0], [W, 0, 1.0], [X0, 0, 1.0]]} />
        <Wainscot />
        <Box at={[X0, 0, 1.0]} size={[W - X0, 0.08, 0.07]} color={shade(PAL.walnut, 0.05)} />
        <Box at={[X0, 0, 3.5]} size={[W - X0, 0.05, 0.05]} color={shade(PAL.walnut, 0.05)} />
        <Box at={[X0, 0, 0]} size={[W - X0, 0.06, 0.18]} color={shade(PAL.walnut, -0.1)} />
        <Face fill={PAL.brick} points={[[6.35, 0.01, 0], [8.65, 0.01, 0], [8.65, 0.01, 2.45], [6.35, 0.01, 2.45]]} />
        <Texture plane="y" at={[6.35, 0.012, 2.45]} size={[2.3, 2.45]} pattern="brick" />
        <CornerShade x0={X0} x1={W} y0={0} y1={GD} z={0} h={GH} left={false} />
        <Box at={[X0, 0, 0]} size={[0.2, 1.3, GH]} color={PAL.plaster} />

        <Clock {...glance.clock} />
        <Stove />
        <Mantel />
        <FloorShadow at={[5.6, 0.25, 0]} size={[0.85, 0.65]} h={0.5} />
        <Log at={[5.75, 0.3, 0.14]} r={0.14} len={0.62} seed={1} />
        <Log at={[6.04, 0.3, 0.14]} r={0.14} len={0.62} seed={2} />
        <Log at={[6.33, 0.3, 0.14]} r={0.13} len={0.62} seed={3} />
        <Log at={[5.9, 0.3, 0.39]} r={0.13} len={0.62} seed={4} />
        <Log at={[6.18, 0.3, 0.39]} r={0.14} len={0.62} seed={5} />
        <Log at={[6.04, 0.3, 0.64]} r={0.13} len={0.62} seed={6} />
        <Bookcase />

        <Rug at={[6.1, 2.1, 0]} size={[3.0, 2.7]} color={PAL.teal} stripe={PAL.cream} />
        <FloorShadow at={[5.65, 2.35, 0]} size={[0.85, 0.85]} h={1.46} />
        <FloorShadow at={[6.75, 2.2, 0.02]} size={[1.1, 1.1]} h={0.2} />
        <FloorShadow at={[8.25, 2.3, 0]} size={[1.3, 1.3]} h={1.8} />
        <FloorShadow at={[9.23, 1.33, 0]} size={[0.52, 0.52]} h={0.3} />
        <Radio />
        <Cyl at={[7.3, 2.75, 0]} r={0.55} h={0.2} color={shade(PAL.rose, -0.1)} top={PAL.cream} />
        {cat}

        <FloorLamp bulb={room.lamp} lit={lit} />
        <Armchair />
        <Plant at={[5.85, 4.75, 0]} scale={1.3} />
      </g>
    </RoomLight>
  );
}
