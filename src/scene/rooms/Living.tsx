import { Box, Decal, Face, useTint } from "../../iso/primitives";
import { shade } from "../../data/color";
import { iso, type P3 } from "../../iso/projection";
import { CornerShade, Cyl, FloorShadow, Plant, Rug } from "../furniture";
import { Candle, Grain, Planks, Texture } from "../detail";
import { GD, GH, KITCHEN_X, PAL, ROOMS, UZ, W } from "../geometry";
import { RoomLight } from "../light";
import { PaperLantern } from "../lamps";
import type { RoomProps } from "../types";

const room = ROOMS.find((r) => r.id === "hearth")!;
const X0 = KITCHEN_X;

/** The tea light on the low table, which lights the room a little after dark. */
export const CANDLE_AT: P3 = [8.15, 4.05, 0.85];

/** The open stair: oak treads fixed into the back wall, climbing to the floor above. */
const STAIR = { x0: 6.75, run: 0.27, rise: UZ / 13, steps: 12, depth: 0.95 };

function Clock({ h, m }: { h: number; m: number }) {
  const tint = useTint();
  const ma = (m / 60) * 360;
  const ha = ((h % 12) / 12) * 360 + m / 2;
  return (
    <Decal plane="y" at={[5.75, 0.01, 3.75]} size={[0.8, 0.8]}>
      <circle cx={0.4} cy={0.4} r={0.42} fill={tint(PAL.charcoal)} />
      <circle cx={0.4} cy={0.4} r={0.38} fill={tint("#F7F3EC")} />
      {Array.from({ length: 12 }, (_, i) => (
        <rect key={i} x={0.39} y={0.06} width={0.02} height={i % 3 === 0 ? 0.08 : 0.04} fill={tint(PAL.charcoal)} transform={`rotate(${i * 30} 0.4 0.4)`} />
      ))}
      <line x1={0.4} y1={0.4} x2={0.4} y2={0.2} stroke={tint(PAL.charcoal)} strokeWidth={0.04} strokeLinecap="round" transform={`rotate(${ha} 0.4 0.4)`} />
      <line x1={0.4} y1={0.4} x2={0.4} y2={0.1} stroke={tint(PAL.charcoal)} strokeWidth={0.025} strokeLinecap="round" transform={`rotate(${ma} 0.4 0.4)`} />
      <circle cx={0.4} cy={0.4} r={0.03} fill={tint(PAL.terracotta)} />
    </Decal>
  );
}

/** A shoji screen: a light timber frame, a grid of thin bars, and paper the light shows through. */
export function Shoji({ w, h, glow = 0 }: { w: number; h: number; glow?: number }) {
  const tint = useTint();
  const bars = [];
  const cols = Math.max(2, Math.round(w / 0.3));
  const rows = Math.max(3, Math.round(h / 0.42));
  for (let i = 1; i < cols; i++) bars.push(<rect key={`c${i}`} x={(w * i) / cols - 0.012} y={0} width={0.024} height={h} />);
  for (let j = 1; j < rows; j++) bars.push(<rect key={`r${j}`} x={0} y={(h * j) / rows - 0.012} width={w} height={0.024} />);
  return (
    <g>
      <rect width={w} height={h} fill={tint(PAL.washi)} />
      {glow > 0 && <rect width={w} height={h} fill="#FFE4B0" opacity={glow} className="decal-shape" />}
      <rect className="decal-shape" width={w} height={h} fill="url(#washi)" />
      <g fill={tint(PAL.lightOak)} className="decal-shape">
        {bars}
      </g>
      <rect className="decal-shape" x={0.03} y={0.03} width={w - 0.06} height={h - 0.06} fill="none" stroke={tint(shade(PAL.lightOak, -0.05))} strokeWidth={0.07} />
    </g>
  );
}

function BackWall() {
  const slatX = 6.6;
  return (
    <g>
      <Face fill={PAL.white} points={[[X0, 0, 0], [W, 0, 0], [W, 0, GH], [X0, 0, GH]]} />
      {/* oak slat wall behind the stair */}
      <Face fill={PAL.lightOak} points={[[slatX, 0.005, 0], [W, 0.005, 0], [W, 0.005, GH], [slatX, 0.005, GH]]} />
      <Texture plane="y" at={[slatX, 0.01, GH]} size={[W - slatX, GH]} pattern="slats" />
      {/* a pair of sliding shoji panels to a store room */}
      <Box at={[5.4, 0, 0]} size={[1.1, 0.05, 3.25]} color={PAL.lightOak} />
      <Decal plane="y" at={[5.45, 0.06, 3.2]} size={[1.0, 3.15]}>
        <Shoji w={1.0} h={3.15} />
      </Decal>
      <Box at={[X0, 0, 0]} size={[W - X0, 0.04, 0.12]} color={shade(PAL.white, -0.08)} />
    </g>
  );
}

function Stair() {
  const tint = useTint();
  const { x0, run, rise, steps, depth } = STAIR;
  const treads = [];
  for (let i = 0; i < steps; i++) {
    const x = x0 + i * run;
    const z = rise * (i + 1);
    treads.push(<Box key={i} at={[x, 0.03, z - 0.08]} size={[run + 0.03, depth, 0.08]} color={PAL.lightOak} />);
  }
  // a slim steel handrail on posts
  const railZ = 0.95;
  const a = iso([x0 + run * 0.5, depth - 0.04, rise + railZ]);
  const b = iso([x0 + run * (steps - 0.5), depth - 0.04, rise * steps + railZ]);
  const posts = [1, 5, 9].map((i) => {
    const p = iso([x0 + run * (i + 0.5), depth - 0.04, rise * (i + 1)]);
    const q = iso([x0 + run * (i + 0.5), depth - 0.04, rise * (i + 1) + railZ]);
    return <line key={i} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} style={{ stroke: tint(PAL.charcoal), strokeWidth: 0.035 }} />;
  });
  return (
    <g>
      {treads}
      {posts}
      <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} style={{ stroke: tint(PAL.charcoal), strokeWidth: 0.045, strokeLinecap: "round" }} />
    </g>
  );
}

function Sideboard() {
  const tint = useTint();
  return (
    <g>
      <Box at={[5.45, 0.08, 0.1]} size={[1.25, 0.55, 0.7]} color={PAL.ash} />
      <Box at={[5.5, 0.12, 0]} size={[0.06, 0.06, 0.1]} color={PAL.charcoal} />
      <Box at={[6.6, 0.12, 0]} size={[0.06, 0.06, 0.1]} color={PAL.charcoal} />
      <Decal plane="y" at={[5.45, 0.63, 0.8]} size={[1.25, 0.7]}>
        <Grain w={1.25} h={0.7} color={PAL.ash} seed={41} density={0.06} />
        <line x1={0.62} y1={0.06} x2={0.62} y2={0.64} stroke={tint(shade(PAL.ash, -0.35))} strokeWidth={0.02} />
      </Decal>
      {/* a vase with a single branch, and a speaker */}
      <Cyl at={[5.75, 0.35, 0.8]} r={0.09} h={0.32} color={PAL.charcoal} />
      <BranchSpray at={[5.75, 0.35, 1.12]} />
      <Box at={[6.2, 0.2, 0.8]} size={[0.32, 0.3, 0.42]} color={PAL.white} />
      <Decal plane="y" at={[6.2, 0.5, 1.22]} size={[0.32, 0.42]}>
        <circle cx={0.16} cy={0.24} r={0.1} fill={tint("#8C8780")} />
      </Decal>
    </g>
  );
}

/** A thin branch with a few blossoms, for a vase. */
function BranchSpray({ at }: { at: P3 }) {
  const tint = useTint();
  const [x, y] = iso(at);
  const d = `M${x},${y} q-0.1,-0.35 -0.32,-0.62 M${x - 0.15},${y - 0.32} q0.18,-0.12 0.3,-0.36 M${x},${y} q0.12,-0.2 0.36,-0.32`;
  const blossoms: [number, number][] = [[-0.32, -0.62], [0.15, -0.68], [0.36, -0.32], [-0.2, -0.45], [0.05, -0.52]];
  return (
    <g className="soft">
      <path d={d} fill="none" style={{ stroke: tint(PAL.walnut), strokeWidth: 0.025 }} />
      {blossoms.map(([dx, dy], i) => (
        <circle key={i} cx={x + dx} cy={y + dy} r={0.045} fill={tint(i % 2 ? "#F2C6CF" : "#FBE6EA")} />
      ))}
    </g>
  );
}

function Sofa() {
  const c = PAL.linen;
  const legs = [[6.15, 2.05], [9.0, 2.05], [6.15, 3.15], [9.0, 3.15]];
  return (
    <g>
      {legs.map(([x, y]) => (
        <Box key={`${x}${y}`} at={[x, y, 0]} size={[0.08, 0.08, 0.14]} color={PAL.ash} />
      ))}
      {/* back, base, seat cushions, arms */}
      <Box at={[6.05, 2.0, 0.14]} size={[3.1, 0.38, 1.05]} color={shade(c, -0.06)} soft />
      <Box at={[6.05, 2.0, 0.14]} size={[3.1, 1.3, 0.34]} color={shade(c, -0.03)} soft />
      <Texture plane="y" at={[6.05, 3.3, 0.48]} size={[3.1, 0.34]} pattern="fabric" />
      <Box at={[6.05, 2.0, 0.14]} size={[0.3, 1.3, 0.66]} color={c} soft />
      <Box at={[6.38, 2.38, 0.48]} size={[1.18, 0.9, 0.2]} color={shade(c, 0.05)} soft />
      <Box at={[7.6, 2.38, 0.48]} size={[1.18, 0.9, 0.2]} color={shade(c, 0.05)} soft />
      <Texture plane="z" at={[6.4, 2.4, 0.68]} size={[2.35, 0.85]} pattern="fabric" />
      {/* cushions: indigo and mustard */}
      <Box at={[6.5, 2.4, 0.68]} size={[0.55, 0.16, 0.5]} color={PAL.indigo2} soft />
      <Texture plane="y" at={[6.5, 2.56, 1.18]} size={[0.55, 0.5]} pattern="weave" opacity={0.7} />
      <Box at={[8.3, 2.4, 0.68]} size={[0.52, 0.16, 0.48]} color={PAL.honey} soft />
      <Box at={[8.85, 2.0, 0.14]} size={[0.3, 1.3, 0.66]} color={c} soft />
      <Texture plane="x" at={[9.15, 3.3, 0.8]} size={[1.3, 0.66]} pattern="fabric" />
    </g>
  );
}

function LowTable() {
  const tint = useTint();
  return (
    <g>
      <Box at={[6.85, 3.7, 0]} size={[0.12, 0.12, 0.45]} color={shade(PAL.lightOak, -0.12)} />
      <Box at={[8.55, 3.7, 0]} size={[0.12, 0.12, 0.45]} color={shade(PAL.lightOak, -0.12)} />
      <Box at={[6.85, 4.4, 0]} size={[0.12, 0.12, 0.45]} color={shade(PAL.lightOak, -0.12)} />
      <Box at={[8.55, 4.4, 0]} size={[0.12, 0.12, 0.45]} color={shade(PAL.lightOak, -0.12)} />
      <Box at={[6.75, 3.6, 0.45]} size={[2.05, 1.05, 0.1]} color={PAL.lightOak} />
      <Decal plane="z" at={[6.75, 3.6, 0.551]} size={[2.05, 1.05]}>
        <Grain w={2.05} h={1.05} color={PAL.lightOak} seed={9} density={0.08} />
      </Decal>
      {/* tea for two on a tray, a book, and a tea light */}
      <Box at={[7.0, 3.75, 0.55]} size={[0.85, 0.55, 0.03]} color={PAL.charcoal} />
      <Cyl at={[7.35, 4.0, 0.58]} r={0.15} h={0.18} color={PAL.charcoal} />
      <Cyl at={[7.35, 4.0, 0.76]} r={0.05} h={0.04} color={PAL.charcoal} />
      <Cyl at={[7.12, 4.15, 0.58]} r={0.06} h={0.08} color="#E9E2D6" />
      <Cyl at={[7.62, 3.88, 0.58]} r={0.06} h={0.08} color="#E9E2D6" />
      <Box at={[7.95, 4.3, 0.55]} size={[0.5, 0.36, 0.06]} color={PAL.terracotta} />
      <Decal plane="y" at={[7.95, 4.66, 0.61]} size={[0.5, 0.06]}>
        <rect width={0.5} height={0.06} fill={tint("#F3EEE6")} opacity={0.7} />
      </Decal>
      <Candle at={[CANDLE_AT[0], CANDLE_AT[1], 0.55]} h={0.1} />
    </g>
  );
}

function Zabuton({ at: [x, y, z], color }: { at: P3; color: string }) {
  return (
    <g>
      <Box at={[x, y, z]} size={[0.78, 0.78, 0.13]} color={color} soft />
      <Texture plane="z" at={[x + 0.04, y + 0.04, z + 0.13]} size={[0.7, 0.7]} pattern="weave" opacity={0.6} />
    </g>
  );
}

export function Living({ env, lit, glance, cat }: RoomProps) {
  return (
    <RoomLight env={env} center={[7.6, 2.75, 1.5]}>
      <g className="room" data-room="hearth">
        <Face fill={PAL.lightOak} points={[[X0, 0, 0], [W, 0, 0], [W, GD, 0], [X0, GD, 0]]} />
        <Planks x0={X0} x1={W} y0={0} y1={GD} z={0} color={PAL.lightOak} width={0.45} />
        <BackWall />
        <CornerShade x0={X0} x1={W} y0={0} y1={GD} z={0} h={GH} left={false} />
        <Box at={[X0, 0, 0]} size={[0.2, 1.3, GH]} color={PAL.white} />
        <Clock {...glance.clock} />
        <Sideboard />
        <Stair />

        <Rug at={[5.85, 2.4, 0]} size={[3.75, 2.85]} color="#D8CDBB" stripe={PAL.indigo2} />
        <FloorShadow at={[6.05, 2.0, 0]} size={[3.1, 1.3]} h={1.2} />
        <FloorShadow at={[6.75, 3.6, 0]} size={[2.05, 1.05]} h={0.55} />
        <Sofa />
        {cat}
        <FloorShadow at={[9.3, 1.5, 0]} size={[0.5, 0.5]} h={1.9} />
        <PaperLantern bulb={room.lamp} lit={lit} />
        <LowTable />
        <Zabuton at={[6.0, 4.15, 0.02]} color={PAL.indigo2} />
        <Zabuton at={[8.95, 4.25, 0.02]} color={PAL.matcha} />
        <Plant at={[5.75, 4.95, 0]} scale={1.35} pot={PAL.white} leaf={PAL.moss} />
      </g>
    </RoomLight>
  );
}
