import { Box, Decal, Face, useTint } from "../../iso/primitives";
import { shade } from "../../data/color";
import { Books, Chair, CornerShade, Cyl, FloorShadow, Paper, Plant, Rug, Table } from "../furniture";
import { Grain, Planks } from "../detail";
import { CEIL, LOFT_X, PAL, ROOMS, UD, UZ, W } from "../geometry";
import { RoomLight } from "../light";
import { DeskLamp } from "../lamps";
import { WindowView } from "../WindowView";
import type { RoomProps } from "../types";

const room = ROOMS.find((r) => r.id === "study")!;
const X0 = LOFT_X;
const Y0 = -UD;
const H = CEIL - UZ;
/** Where the solid wall ends and the window wall begins, along the back. */
const WIN_X = 7.25;

const NOTE_COLORS = [PAL.honey, "#F2C6CF", PAL.cream, PAL.sage, "#BFD6E6", PAL.lilac];

/** Pinboard: one paper note per open task (up to nine), and a card with the count. */
function Pinboard({ open }: { open: number }) {
  const tint = useTint();
  const shown = Math.min(open, 9);
  return (
    <Decal plane="y" at={[4.75, Y0 + 0.01, UZ + 3.65]} size={[2.35, 1.45]}>
      <rect x={-0.05} y={-0.05} width={2.45} height={1.55} rx={0.03} fill={tint(PAL.lightOak)} />
      <rect width={2.35} height={1.45} fill={tint("#D9CDB8")} />
      <rect className="decal-shape" width={2.35} height={1.45} fill="url(#weave)" opacity={0.35} />
      {Array.from({ length: shown }, (_, i) => {
        const cx = 0.13 + (i % 3) * 0.48;
        const cy = 0.12 + Math.floor(i / 3) * 0.44;
        const rot = ((i * 47) % 13) - 6;
        return (
          <g key={i}>
            <Paper x={cx} y={cy} w={0.38} h={0.34} color={NOTE_COLORS[i % NOTE_COLORS.length]} rot={rot} />
            <g stroke={tint(PAL.plum)} strokeWidth={0.02} opacity={0.45} transform={`rotate(${rot} ${cx + 0.19} ${cy + 0.17})`}>
              <line x1={cx + 0.06} y1={cy + 0.14} x2={cx + 0.31} y2={cy + 0.14} />
              <line x1={cx + 0.06} y1={cy + 0.22} x2={cx + 0.25} y2={cy + 0.22} />
            </g>
            <circle cx={cx + 0.19} cy={cy + 0.04} r={0.03} fill={tint(PAL.terracotta)} />
          </g>
        );
      })}
      <rect x={1.55} y={0.3} width={0.7} height={0.84} fill={tint("#FBF7EF")} transform="rotate(3 1.9 0.72)" />
      <circle cx={1.9} cy={0.36} r={0.035} fill={tint(PAL.indigo2)} />
      <g className="chalk" fill={tint(PAL.charcoal)} textAnchor="middle">
        {open > 0 ? (
          <>
            <text x={1.9} y={0.84} fontSize={0.4} fontWeight={600}>
              {open}
            </text>
            <text x={1.9} y={1.03} fontSize={0.12}>
              to do
            </text>
          </>
        ) : (
          <text x={1.9} y={0.8} fontSize={0.14}>
            all done!
          </text>
        )}
      </g>
    </Decal>
  );
}

/** Full-height sliding glass doors to the balcony, so the balcony stays in view behind them. */
function GlassDoors() {
  const tint = useTint();
  const y0 = Y0 + 0.2;
  const y1 = -0.15;
  const w = y1 - y0;
  return (
    <g>
      <Face raw fill="#CFE3EA" points={[[X0, y0, UZ], [X0, y1, UZ], [X0, y1, CEIL - 0.1], [X0, y0, CEIL - 0.1]]} opacity={0.1} className="soft" />
      <Decal plane="x" at={[X0, y1, CEIL - 0.1]} size={[w, H - 0.1]}>
        <g className="decal-shape">
          <path d={`M0.5,${H - 0.4} L1.6,0.3 L1.9,0.3 L0.8,${H - 0.4} Z`} fill="#FFFFFF" opacity={0.08} />
          <path d={`M2.8,${H - 0.4} L3.5,1.2 L3.65,1.2 L2.95,${H - 0.4} Z`} fill="#FFFFFF" opacity={0.06} />
          {[0, w / 2, w].map((u) => (
            <rect key={u} x={u - 0.03} y={0} width={0.06} height={H - 0.1} fill={tint(PAL.charcoal)} />
          ))}
          <rect x={0} y={0} width={w} height={0.06} fill={tint(PAL.charcoal)} />
          <rect x={0} y={H - 0.16} width={w} height={0.06} fill={tint(PAL.charcoal)} />
        </g>
      </Decal>
    </g>
  );
}

function Desk({ lit }: { lit: boolean }) {
  const tint = useTint();
  const z = UZ + 1.45;
  return (
    <g>
      <Table at={[WIN_X + 0.25, Y0 + 0.05, UZ]} size={[2.3, 1.0]} h={1.45} color={PAL.lightOak} />
      <Decal plane="z" at={[WIN_X + 0.25, Y0 + 0.05, z + 0.001]} size={[2.3, 1.0]}>
        <Grain w={2.3} h={1.0} color={PAL.lightOak} seed={13} density={0.08} />
      </Decal>
      {/* a monitor, keyboard, notebook, mug and a small bonsai */}
      <Box at={[8.55, Y0 + 0.25, z]} size={[0.3, 0.2, 0.05]} color={PAL.charcoal} />
      <Box at={[8.66, Y0 + 0.3, z + 0.05]} size={[0.06, 0.06, 0.35]} color={PAL.charcoal} />
      <Box at={[8.2, Y0 + 0.36, z + 0.3]} size={[1.05, 0.06, 0.62]} color={PAL.charcoal} />
      <Decal plane="y" at={[8.24, Y0 + 0.421, z + 0.88]} size={[0.97, 0.54]}>
        <rect width={0.97} height={0.54} fill={lit ? "#2E4A66" : tint("#1D2430")} />
        {lit && <rect x={0.08} y={0.08} width={0.5} height={0.04} fill="#9EC3E6" opacity={0.8} />}
        {lit && <rect x={0.08} y={0.17} width={0.7} height={0.03} fill="#9EC3E6" opacity={0.5} />}
      </Decal>
      <Box at={[8.3, Y0 + 0.62, z]} size={[0.8, 0.26, 0.03]} color="#E8E4DD" />
      <Cyl at={[9.4, Y0 + 0.75, z]} r={0.08} h={0.14} color={PAL.terracotta} />
      <Box at={[7.7, Y0 + 0.65, z]} size={[0.5, 0.33, 0.03]} color="#F7F4EE" />
      <Cyl at={[9.4, Y0 + 0.3, z]} r={0.12} h={0.1} color={PAL.charcoal} />
      <Plant at={[9.4, Y0 + 0.3, z + 0.1]} scale={0.3} leaf={shade(PAL.moss, -0.1)} />
      <DeskLamp bulb={room.lamp} base={[7.7, Y0 + 0.35, z]} lit={lit} />
    </g>
  );
}

function LowShelf() {
  const z = UZ;
  const x = 4.85;
  const c = PAL.lightOak;
  return (
    <g>
      <Box at={[x, Y0, z]} size={[2.2, 0.08, 1.2]} color={shade(c, -0.1)} />
      <Box at={[x, Y0 + 0.08, z]} size={[0.08, 0.5, 1.2]} color={c} />
      <Box at={[x + 0.08, Y0 + 0.08, z]} size={[2.04, 0.5, 0.08]} color={c} />
      <Books at={[x + 0.14, Y0 + 0.14, z + 0.08]} depth={0.38} tall={0.48} colors={[PAL.indigo2, "#E9E2D6", PAL.terracotta, PAL.matcha, PAL.charcoal, PAL.honey, "#E9E2D6"]} />
      <Box at={[x + 0.08, Y0 + 0.08, z + 0.58]} size={[2.04, 0.5, 0.06]} color={c} />
      <Books at={[x + 0.14, Y0 + 0.14, z + 0.64]} depth={0.38} tall={0.46} colors={[PAL.sage, PAL.lilac, PAL.ash, "#F2C6CF"]} />
      <Box at={[x + 2.12, Y0 + 0.08, z]} size={[0.08, 0.5, 1.2]} color={c} />
      <Box at={[x, Y0, z + 1.2]} size={[2.2, 0.62, 0.07]} color={c} />
      {/* a ceramic vase and a stack of books on top */}
      <Cyl at={[x + 1.7, Y0 + 0.3, z + 1.27]} r={0.14} h={0.36} color="#E7E1D6" />
      <Box at={[x + 0.3, Y0 + 0.1, z + 1.27]} size={[0.6, 0.42, 0.18]} color={PAL.indigo2} />
    </g>
  );
}

export function Study({ amb, env, lit, glance, cat }: RoomProps) {
  return (
    <RoomLight env={env} center={[7.3, -2.5, UZ + 1.5]}>
      <g className="room" data-room="study">
        <Face fill={PAL.lightOak} points={[[X0, Y0, UZ], [W, Y0, UZ], [W, 0, UZ], [X0, 0, UZ]]} />
        <Planks x0={X0} x1={W} y0={Y0} y1={0} z={UZ} color={PAL.lightOak} width={0.45} />
        {/* back wall: plaster, then glass from floor to ceiling */}
        <Face fill={PAL.white} points={[[X0, Y0, UZ], [W, Y0, UZ], [W, Y0, CEIL], [X0, Y0, CEIL]]} />
        <Decal plane="y" at={[WIN_X, Y0 + 0.01, CEIL - 0.15]} size={[W - WIN_X - 0.1, H - 0.3]}>
          <WindowView amb={amb} w={W - WIN_X - 0.1} h={H - 0.3} panes={[2, 1]} />
        </Decal>
        <CornerShade x0={X0} x1={W} y0={Y0} y1={0} z={UZ} h={H} left={false} />
        <GlassDoors />
        <Pinboard open={glance.openTasks} />
        <LowShelf />

        <Rug at={[5.4, -3.55, UZ]} size={[3.9, 2.8]} color="#D8CDBB" stripe={PAL.terracotta} />
        <FloorShadow at={[WIN_X + 0.25, Y0 + 0.05, UZ]} size={[2.3, 1.0]} h={1.45} />
        <FloorShadow at={[7.9, -3.95, UZ]} size={[0.9, 0.9]} h={1.1} />
        <Desk lit={lit} />
        <Chair at={[7.9, -3.95, UZ]} back="y1" color={PAL.charcoal} />

        {/* a floor cushion and a low side table by the glass doors */}
        <Box at={[5.3, -2.55, UZ + 0.02]} size={[0.95, 0.95, 0.16]} color={PAL.indigo2} soft />
        <Box at={[5.4, -2.45, UZ + 0.18]} size={[0.75, 0.75, 0.08]} color={shade(PAL.indigo2, 0.1)} soft />
        <Cyl at={[6.6, -1.85, UZ]} r={0.3} h={0.5} color={PAL.ash} />
        <Cyl at={[6.6, -1.85, UZ + 0.5]} r={0.08} h={0.1} color="#E7E1D6" />
        {cat}

        <Plant at={[9.45, -0.6, UZ]} scale={1.1} pot={PAL.charcoal} />
      </g>
    </RoomLight>
  );
}
