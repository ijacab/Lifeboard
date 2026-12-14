import { SeasonRoom } from "../seasonal";
import { GiftPlants } from "../neighbourly";
import { Box, Decal, Face, useTint } from "../../iso/primitives";
import { shade } from "../../data/color";
import { iso, type P3 } from "../../iso/projection";
import { CornerShade, Cushion, Cyl, FloatingStair, FloorShadow, Pillow, Plant, Rug } from "../furniture";
import { Candle, Grain, Planks, Texture, WallClock } from "../detail";
import { GD, GH, KITCHEN_X, PAL, ROOMS, UZ, W } from "../geometry";
import { RoomLight } from "../light";
import { BareBulb, PaperLantern } from "../lamps";
import { homeOf } from "../../data/catalogue";
import { Clutter } from "../clutter";
import type { RoomProps } from "../types";

const room = ROOMS.find((r) => r.id === "hearth")!;
const X0 = KITCHEN_X;

/** The tea light on the low table, which lights the room a little after dark. */
export const CANDLE_AT: P3 = [8.15, 4.05, 0.85];

/** The open stair: oak treads fixed into the back wall, climbing to the floor above. */
const STAIR = { x0: 6.75, run: 0.27, rise: UZ / 13, steps: 12, depth: 0.95 };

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
      {/* a fabric-wrapped speaker with an oak cap */}
      <Box at={[6.2, 0.2, 0.8]} size={[0.32, 0.3, 0.4]} color="#BDB6AC" soft />
      <Texture plane="y" at={[6.2, 0.501, 1.2]} size={[0.32, 0.4]} pattern="fabric" />
      <Texture plane="x" at={[6.521, 0.5, 1.2]} size={[0.3, 0.4]} pattern="fabric" />
      <Box at={[6.19, 0.19, 1.2]} size={[0.34, 0.32, 0.04]} color={PAL.oak} />
      <Decal plane="y" at={[6.2, 0.502, 1.2]} size={[0.32, 0.4]}>
        <circle cx={0.16} cy={0.34} r={0.012} fill={tint("#F3EEE6")} opacity={0.9} />
      </Decal>
      {/* finger pulls on the doors */}
      <Decal plane="y" at={[5.45, 0.631, 0.8]} size={[1.25, 0.7]}>
        <rect x={0.45} y={0.1} width={0.12} height={0.03} rx={0.015} fill={tint(shade(PAL.ash, -0.45))} />
        <rect x={0.68} y={0.1} width={0.12} height={0.03} rx={0.015} fill={tint(shade(PAL.ash, -0.45))} />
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
  const throwC = PAL.matcha;
  return (
    <g>
      {/* a dark oak plinth, set in so the sofa seems to float */}
      <Box at={[6.2, 2.15, 0]} size={[2.8, 1.0, 0.1]} color={shade(PAL.oak, -0.2)} />
      {/* frame: back and base */}
      <Box at={[6.05, 2.0, 0.1]} size={[3.1, 0.34, 1.1]} color={shade(c, -0.07)} soft />
      <Box at={[6.05, 2.0, 0.1]} size={[3.1, 1.3, 0.36]} color={shade(c, -0.04)} soft />
      <Texture plane="y" at={[6.05, 3.3, 0.46]} size={[3.1, 0.36]} pattern="fabric" opacity={0.55} />
      {/* the left arm, then the seat and back cushions it sits beside */}
      <Box at={[6.05, 2.0, 0.1]} size={[0.32, 1.3, 0.72]} color={c} soft />
      <Cushion at={[6.38, 2.34, 0.46]} size={[1.22, 0.95, 0.22]} color={shade(c, 0.04)} />
      <Cushion at={[7.62, 2.34, 0.46]} size={[1.22, 0.95, 0.22]} color={shade(c, 0.04)} />
      <Cushion at={[6.4, 2.32, 0.68]} size={[1.2, 0.3, 0.58]} color={shade(c, 0.02)} />
      <Cushion at={[7.64, 2.32, 0.68]} size={[1.2, 0.3, 0.58]} color={shade(c, 0.02)} />
      {/* scatter cushions: indigo and mustard */}
      <Pillow at={[6.5, 2.78, 0.66]} w={0.58} h={0.52} color={PAL.indigo2} pattern="weave" />
      <Pillow at={[8.15, 2.78, 0.66]} w={0.54} h={0.5} color={PAL.honey} />
      {/* the right arm, with a knitted throw over it */}
      <Box at={[8.83, 2.0, 0.1]} size={[0.32, 1.3, 0.72]} color={c} soft />
      <Texture plane="x" at={[9.15, 3.3, 0.8]} size={[1.3, 0.7]} pattern="fabric" opacity={0.55} />
      <Box at={[8.8, 2.45, 0.8]} size={[0.38, 0.6, 0.06]} color={throwC} soft />
      <Face fill={throwC} points={[[9.18, 2.45, 0.86], [9.18, 3.05, 0.86], [9.18, 3.0, 0.3], [9.18, 2.5, 0.22]]} round={0.03} />
      <Texture plane="x" at={[9.185, 3.05, 0.86]} size={[0.6, 0.6]} pattern="knit" opacity={0.6} />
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
      <Box at={[7.0, 3.75, 0.58]} size={[0.85, 0.04, 0.03]} color={shade(PAL.charcoal, 0.1)} />
      <Box at={[7.0, 3.75, 0.58]} size={[0.04, 0.55, 0.03]} color={shade(PAL.charcoal, 0.1)} />
      <Box at={[7.0, 4.26, 0.58]} size={[0.85, 0.04, 0.03]} color={shade(PAL.charcoal, 0.1)} />
      <Box at={[7.81, 3.75, 0.58]} size={[0.04, 0.55, 0.03]} color={shade(PAL.charcoal, 0.1)} />
      <Tetsubin at={[7.35, 4.0, 0.58]} />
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

/** A cast-iron kettle: a squat body, a spout, a lid with a knob, and a bail handle over the top. */
function Tetsubin({ at: [x, y, z] }: { at: P3 }) {
  const tint = useTint();
  const iron = PAL.charcoal;
  const [sx0, sy0] = iso([x + 0.12, y + 0.05, z + 0.09]);
  const [sx1, sy1] = iso([x + 0.27, y + 0.1, z + 0.2]);
  const [hx0, hy0] = iso([x - 0.13, y, z + 0.17]);
  const [hx1, hy1] = iso([x + 0.13, y, z + 0.17]);
  const ty = iso([x, y, z + 0.42])[1];
  return (
    <g>
      <Cyl at={[x, y, z]} r={0.15} h={0.17} color={iron} />
      <path d={`M${sx0},${sy0} L${sx1},${sy1}`} fill="none" style={{ stroke: tint(shade(iron, 0.12)), strokeWidth: 0.04, strokeLinecap: "round" }} />
      <Cyl at={[x, y, z + 0.17]} r={0.08} h={0.03} color={shade(iron, 0.1)} />
      <Cyl at={[x, y, z + 0.2]} r={0.025} h={0.03} color={shade(iron, 0.15)} />
      <path d={`M${hx0},${hy0} C${hx0},${ty} ${hx1},${ty} ${hx1},${hy1}`} fill="none" style={{ stroke: tint("#2A2930"), strokeWidth: 0.018, strokeLinecap: "round" }} className="soft" />
    </g>
  );
}

function Zabuton({ at, color }: { at: P3; color: string }) {
  return <Cushion at={at} size={[0.78, 0.78, 0.14]} color={color} tuft />;
}

export function Living({ env, lit, glance, cat, people }: RoomProps) {
  const home = homeOf(glance.home);
  return (
    <RoomLight env={env} center={[7.6, 2.75, 1.5]}>
      <g className="room" data-room="hearth">
        <Face fill={PAL.lightOak} points={[[X0, 0, 0], [W, 0, 0], [W, GD, 0], [X0, GD, 0]]} />
        <Planks x0={X0} x1={W} y0={0} y1={GD} z={0} color={PAL.lightOak} width={0.45} />
        <BackWall />
        <CornerShade x0={X0} x1={W} y0={0} y1={GD} z={0} h={GH} left={false} />
        <Box at={[X0, 0, 0]} size={[0.2, 1.3, GH]} color={PAL.white} />
        <WallClock c={[6.15, 0.01, 3.35]} r={0.42} h={glance.clock.h} m={glance.clock.m} />
        {home.has("sideboard") && <Sideboard />}
        <FloatingStair at={[STAIR.x0, 0.03, 0]} along="x" run={STAIR.run} rise={STAIR.rise} steps={STAIR.steps} depth={STAIR.depth} />

        {home.has("living-rug") && <Rug at={[5.85, 2.4, 0]} size={[3.75, 2.85]} color="#D8CDBB" stripe={PAL.indigo2} />}
        {home.has("sofa") ? (
          <>
            <FloorShadow at={[6.05, 2.0, 0]} size={[3.1, 1.3]} h={1.2} />
            <Sofa />
          </>
        ) : (
          // before the sofa: two more floor cushions against the back wall
          home.has("floor-cushions") && <>
            <Zabuton at={[6.4, 2.2, 0.02]} color={PAL.linen} />
            <Zabuton at={[7.55, 2.25, 0.02]} color={PAL.indigo2} />
          </>
        )}
        {home.has("low-table") && <FloorShadow at={[6.75, 3.6, 0]} size={[2.05, 1.05]} h={0.55} />}
        <Clutter room="hearth" load={glance.load} home={home} />
        {cat}
        {people?.main}
        {home.has("paper-lamp") ? (
          <>
            <FloorShadow at={[9.3, 1.5, 0]} size={[0.5, 0.5]} h={1.9} />
            <PaperLantern bulb={room.lamp} lit={lit} />
          </>
        ) : (
          <BareBulb bulb={room.lamp} lit={lit} ceiling={GH} />
        )}
        {home.has("low-table") && <LowTable />}
        {home.has("floor-cushions") && (
          <>
            <Zabuton at={[6.0, 4.15, 0.02]} color={PAL.indigo2} />
            <Zabuton at={[8.95, 4.25, 0.02]} color={PAL.matcha} />
          </>
        )}
        {home.has("monstera") && <Plant at={[5.75, 4.95, 0]} scale={1.2} pot={PAL.white} kind="monstera" />}
        <SeasonRoom room="hearth" glance={glance} />
        <GiftPlants glance={glance} room="hearth" />
        {people?.front}
      </g>
    </RoomLight>
  );
}
