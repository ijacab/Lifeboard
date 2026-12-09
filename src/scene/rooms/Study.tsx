import { Box, Decal, Face, useTint } from "../../iso/primitives";
import { SunPatch } from "../sun";
import { shade } from "../../data/color";
import { iso } from "../../iso/projection";
import { Books, Chair, CornerShade, Cushion, Cyl, FloatingStair, FloorShadow, Paper, Plant, Rug, Table } from "../furniture";
import { Grain, Planks } from "../detail";
import { CEIL, LOFT_X, PAL, ROOMS, TZ, UD, UZ, W } from "../geometry";
import { RoomLight } from "../light";
import { DeskLamp } from "../lamps";
import type { RoomProps } from "../types";

const room = ROOMS.find((r) => r.id === "study")!;
const X0 = LOFT_X;
const Y0 = -UD;
const H = CEIL - UZ;
/** The desk's left end, against the back wall. */
const DESK_X = 4.9;
/** The stair up to the bedroom, along the study's open right side. */
const STAIR = { x: 9.03, y: -0.55, run: 0.36, rise: (TZ - UZ) / 13, steps: 12, depth: 0.95 };

const NOTE_COLORS = [PAL.honey, "#F2C6CF", PAL.cream, PAL.sage, "#BFD6E6", PAL.lilac];

/** Pinboard: one paper note per open task (up to nine), and a card with the count. */
function Pinboard({ open }: { open: number }) {
  const tint = useTint();
  const shown = Math.min(open, 9);
  return (
    <>
    <Box at={[4.64, Y0, UZ + 3.95 - 1.51]} size={[2.47, 0.06, 1.57]} color={PAL.lightOak} />
    <Decal plane="y" at={[4.7, Y0 + 0.061, UZ + 3.95]} size={[2.35, 1.45]}>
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
            <circle cx={cx + 0.205} cy={cy + 0.06} r={0.03} fill="#000" opacity={0.18} className="decal-shape" />
            <circle cx={cx + 0.19} cy={cy + 0.04} r={0.03} fill={tint(PAL.terracotta)} />
            <circle cx={cx + 0.18} cy={cy + 0.03} r={0.01} fill="#fff" opacity={0.6} className="decal-shape" />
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
    </>
  );
}

/** A tatami mat's woven rush and its dark cloth border, in decal units. */
function TatamiEdge({ s }: { s: number }) {
  const tint = useTint();
  const lines = [];
  for (let v = 0.05; v < s; v += 0.05) lines.push(<line key={v} x1={0.08} y1={v} x2={s - 0.08} y2={v} />);
  return (
    <g>
      <g className="decal-shape" stroke="#000" strokeOpacity={0.08} strokeWidth={0.01}>
        {lines}
      </g>
      <rect x={0} y={0} width={0.08} height={s} fill={tint("#2F3A4E")} />
      <rect x={s - 0.08} y={0} width={0.08} height={s} fill={tint("#2F3A4E")} />
    </g>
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
  const x = DESK_X;
  return (
    <g>
      <Table at={[x, Y0 + 0.05, UZ]} size={[2.3, 1.0]} h={1.45} color={PAL.lightOak} />
      <Decal plane="z" at={[x, Y0 + 0.05, z + 0.001]} size={[2.3, 1.0]}>
        <Grain w={2.3} h={1.0} color={PAL.lightOak} seed={13} density={0.08} />
      </Decal>
      {/* a monitor, keyboard, notebook, mug and a small bonsai */}
      <Box at={[x + 1.05, Y0 + 0.25, z]} size={[0.3, 0.2, 0.05]} color={PAL.charcoal} />
      <Box at={[x + 1.16, Y0 + 0.3, z + 0.05]} size={[0.06, 0.06, 0.35]} color={PAL.charcoal} />
      <Box at={[x + 0.7, Y0 + 0.36, z + 0.3]} size={[1.05, 0.04, 0.62]} color={shade(PAL.charcoal, 0.15)} />
      <Decal plane="y" at={[x + 0.72, Y0 + 0.401, z + 0.9]} size={[1.01, 0.58]}>
        <rect width={1.01} height={0.58} rx={0.01} fill={tint("#151820")} />
        <rect x={0.025} y={0.025} width={0.96} height={0.5} fill={lit ? "#2E4A66" : tint("#1D2430")} />
        {lit ? (
          <g className="decal-shape">
            <rect x={0.025} y={0.025} width={0.96} height={0.07} fill="#4A6A8A" />
            <rect x={0.08} y={0.14} width={0.28} height={0.32} fill="#3C5A7A" />
            <rect x={0.42} y={0.14} width={0.48} height={0.035} fill="#9EC3E6" opacity={0.8} />
            <rect x={0.42} y={0.22} width={0.4} height={0.03} fill="#9EC3E6" opacity={0.5} />
            <rect x={0.42} y={0.29} width={0.44} height={0.03} fill="#9EC3E6" opacity={0.5} />
          </g>
        ) : (
          <path className="decal-shape" d="M0.1,0.5 L0.45,0.03 L0.6,0.03 L0.25,0.5 Z" fill="#fff" opacity={0.06} />
        )}
        <circle cx={0.505} cy={0.555} r={0.008} fill={lit ? "#9EE6B0" : tint("#555")} />
      </Decal>
      {/* a felt desk mat under the keyboard */}
      <Box at={[x + 0.68, Y0 + 0.54, z]} size={[1.16, 0.42, 0.012]} color="#6F6B74" />
      <Box at={[x + 0.8, Y0 + 0.62, z + 0.012]} size={[0.8, 0.26, 0.03]} color="#E8E4DD" />
      {/* a mug with its handle turned out */}
      {(() => {
        const [mx, my] = iso([x + 2.03, Y0 + 0.75, z + 0.09]);
        return <path d={`M${mx - 0.005},${my - 0.045} C${mx + 0.09},${my - 0.06} ${mx + 0.09},${my + 0.04} ${mx - 0.005},${my + 0.03}`} fill="none" style={{ stroke: tint(shade(PAL.terracotta, -0.1)), strokeWidth: 0.022 }} className="soft" />;
      })()}
      <Cyl at={[x + 1.95, Y0 + 0.75, z]} r={0.08} h={0.14} color={PAL.terracotta} />
      <Box at={[x + 0.12, Y0 + 0.62, z]} size={[0.5, 0.33, 0.03]} color="#F7F4EE" />
      <Decal plane="z" at={[x + 0.12, Y0 + 0.62, z + 0.031]} size={[0.5, 0.33]}>
        <g className="decal-shape">
          <rect x={0.06} y={0.08} width={0.3} height={0.015} fill={tint("#9C97A0")} opacity={0.6} />
          <rect x={0.06} y={0.14} width={0.34} height={0.015} fill={tint("#9C97A0")} opacity={0.6} />
          <rect x={0.06} y={0.2} width={0.22} height={0.015} fill={tint("#9C97A0")} opacity={0.6} />
          <rect x={0.4} y={0.04} width={0.025} height={0.26} rx={0.012} fill={tint(PAL.indigo2)} transform="rotate(12 0.41 0.17)" />
        </g>
      </Decal>
      <Plant at={[x + 1.95, Y0 + 0.3, z]} scale={0.32} pot={PAL.charcoal} kind="fern" />
      <DeskLamp bulb={room.lamp} base={[room.lamp[0] - 0.25, Y0 + 0.35, z]} lit={lit} />
    </g>
  );
}

/** A full-height oak bookcase on the back wall, beside the top of the stair. */
function Bookcase() {
  const tint = useTint();
  const x = 7.65;
  const w = 1.3;
  const d = 0.5;
  const h = H - 0.3;
  const c = PAL.lightOak;
  const shelves = [0, 0.75, 1.5, 2.25, 3.0];
  const yb = Y0 + 0.1;
  const depth = 0.38;
  return (
    <g>
      <Box at={[x, Y0, UZ]} size={[w, 0.06, h]} color={shade(c, -0.12)} />
      {/* a little shade under each shelf, on the back panel */}
      <Decal plane="y" at={[x + 0.06, Y0 + 0.061, UZ + h]} size={[w - 0.12, h]}>
        <g className="decal-shape" fill="#1E1428">
          {shelves.slice(1).map((sz) => (
            <rect key={sz} x={0} y={h - sz} width={w - 0.12} height={0.12} opacity={0.16} />
          ))}
        </g>
      </Decal>
      <Box at={[x, Y0 + 0.06, UZ]} size={[0.06, d, h]} color={c} />
      {shelves.map((sz) => (
        <Box key={sz} at={[x + 0.06, Y0 + 0.06, UZ + sz]} size={[w - 0.12, d, 0.06]} color={c} />
      ))}
      {/* bottom shelf: a full row */}
      <Books at={[x + 0.1, yb, UZ + 0.06]} depth={depth} tall={0.55} colors={[PAL.indigo2, "#E9E2D6", PAL.terracotta, PAL.matcha, PAL.charcoal]} />
      {/* a few upright, then a stack lying flat */}
      <Books at={[x + 0.1, yb, UZ + 0.81]} depth={depth} tall={0.55} colors={[PAL.sage, PAL.lilac, PAL.ash]} />
      <Box at={[x + 0.74, yb + 0.02, UZ + 0.81]} size={[0.44, 0.32, 0.07]} color={PAL.indigo2} />
      <Box at={[x + 0.77, yb + 0.04, UZ + 0.88]} size={[0.4, 0.3, 0.06]} color="#E9E2D6" />
      <Box at={[x + 0.75, yb + 0.03, UZ + 0.94]} size={[0.42, 0.31, 0.07]} color={PAL.terracotta} />
      <Cyl at={[x + 0.96, yb + 0.18, UZ + 1.01]} r={0.07} h={0.12} color={PAL.charcoal} />
      {/* a lidded storage box, then books */}
      <Box at={[x + 0.1, yb, UZ + 1.56]} size={[0.5, depth, 0.34]} color="#CDBFA6" />
      <Box at={[x + 0.09, yb - 0.01, UZ + 1.86]} size={[0.52, depth + 0.02, 0.05]} color={shade("#CDBFA6", 0.08)} />
      <Decal plane="y" at={[x + 0.1, yb + depth + 0.001, UZ + 1.82]} size={[0.5, 0.26]}>
        <rect x={0.15} y={0.08} width={0.2} height={0.1} rx={0.01} fill={tint("#F5F1E8")} />
      </Decal>
      <Books at={[x + 0.66, yb, UZ + 1.56]} depth={depth} tall={0.55} colors={["#F2C6CF", PAL.indigo2, PAL.honey]} />
      {/* books and a small plant */}
      <Books at={[x + 0.1, yb, UZ + 2.31]} depth={depth} tall={0.55} colors={[PAL.ash, PAL.indigo2, "#E9E2D6", PAL.matcha]} />
      <Plant at={[x + 1.03, yb + 0.2, UZ + 2.31]} scale={0.28} pot="#E7E1D6" />
      <Cyl at={[x + 1.0, Y0 + 0.3, UZ + 3.06]} r={0.12} h={0.3} color="#E7E1D6" />
      <Box at={[x + w - 0.06, Y0 + 0.06, UZ]} size={[0.06, d, h]} color={c} />
      <Box at={[x, Y0, UZ + h]} size={[w, d + 0.06, 0.07]} color={c} />
    </g>
  );
}

export function Study({ env, lit, glance, cat }: RoomProps) {
  return (
    <RoomLight env={env} center={[7.3, -2.5, UZ + 1.5]}>
      <g className="room" data-room="study">
        <Face fill={PAL.lightOak} points={[[X0, Y0, UZ], [W, Y0, UZ], [W, 0, UZ], [X0, 0, UZ]]} />
        <Planks x0={X0} x1={W} y0={Y0} y1={0} z={UZ} color={PAL.lightOak} width={0.45} />
        <Face fill={PAL.white} points={[[X0, Y0, UZ], [W, Y0, UZ], [W, Y0, CEIL], [X0, Y0, CEIL]]} />
        <CornerShade x0={X0} x1={W} y0={Y0} y1={0} z={UZ} h={H} left={false} />
        <GlassDoors />
        <Pinboard open={glance.openTasks} />
        <Bookcase />

        <Rug at={[5.2, -3.4, UZ]} size={[3.5, 2.7]} color="#D3C7B3" stripe={PAL.indigo2} plain />
        <SunPatch win={{ plane: "x", at: X0, from: Y0 + 0.2, to: -0.15, z0: UZ, z1: CEIL - 0.1, panes: 2 }} floor={{ z: UZ, x0: X0, x1: W, y0: Y0, y1: 0 }} />
        <FloorShadow at={[DESK_X, Y0 + 0.05, UZ]} size={[2.3, 1.0]} h={1.45} />
        <FloorShadow at={[5.4, -3.95, UZ]} size={[0.9, 0.9]} h={1.1} />
        <Desk lit={lit} />
        <Chair at={[5.4, -3.95, UZ]} back="y1" color={PAL.lightOak} pad={PAL.indigo2} />

        {/* a floor cushion and a low side table by the glass doors */}
        <Box at={[5.15, -2.7, UZ + 0.02]} size={[1.25, 1.25, 0.06]} color="#C9BD8E" />
        <Decal plane="z" at={[5.15, -2.7, UZ + 0.081]} size={[1.25, 1.25]}>
          <TatamiEdge s={1.25} />
        </Decal>
        <Cushion at={[5.35, -2.5, UZ + 0.08]} size={[0.88, 0.88, 0.18]} color={PAL.indigo2} tuft />
        <FloorShadow at={[6.3, -2.15, UZ]} size={[0.6, 0.6]} h={0.5} />
        <Cyl at={[6.6, -1.85, UZ]} r={0.3} h={0.5} color={PAL.ash} />
        <Cyl at={[6.6, -1.85, UZ + 0.5]} r={0.08} h={0.1} color="#E7E1D6" />
        {cat}

        <FloatingStair at={[STAIR.x, STAIR.y, UZ]} along="-y" run={STAIR.run} rise={STAIR.rise} steps={STAIR.steps} depth={STAIR.depth} />
        <Plant at={[8.35, -0.55, UZ]} scale={1.1} pot={PAL.charcoal} />
      </g>
    </RoomLight>
  );
}
