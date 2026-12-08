import { Box, Decal, Face, useTint } from "../../iso/primitives";
import { shade } from "../../data/color";
import { Blob, Books, Chair, CornerShade, Cyl, FloorShadow, Paper, Plant, Rug, Shade, Table } from "../furniture";
import { EAVE, LOFT_X, PAL, ROOMS, UD, UZ, W } from "../geometry";
import { RoomLight } from "../light";
import { WindowView } from "../WindowView";
import { Planks } from "./Hearth";
import type { RoomProps } from "../types";

const room = ROOMS.find((r) => r.id === "study")!;
const X0 = LOFT_X;
const Y0 = -UD;
const H = EAVE - UZ;

const NOTE_COLORS = [PAL.honey, PAL.rose, PAL.cream, PAL.sage, "#BFD6E6", PAL.lilac];

/** Cork board: one paper note per open task (up to nine), and a card with the count. */
function Corkboard({ open }: { open: number }) {
  const tint = useTint();
  const shown = Math.min(open, 9);
  return (
    <Decal plane="y" at={[5.0, Y0, UZ + 3.95]} size={[2.5, 1.5]}>
      <rect x={-0.08} y={-0.08} width={2.66} height={1.66} rx={0.04} fill={tint(PAL.walnut)} />
      <rect width={2.5} height={1.5} fill={tint("#C8A27A")} />
      {Array.from({ length: shown }, (_, i) => {
        const cx = 0.15 + (i % 3) * 0.5;
        const cy = 0.12 + Math.floor(i / 3) * 0.46;
        const rot = ((i * 47) % 13) - 6;
        return (
          <g key={i}>
            <Paper x={cx} y={cy} w={0.4} h={0.36} color={NOTE_COLORS[i % NOTE_COLORS.length]} rot={rot} />
            <g stroke={tint(PAL.plum)} strokeWidth={0.02} opacity={0.45} transform={`rotate(${rot} ${cx + 0.2} ${cy + 0.18})`}>
              <line x1={cx + 0.06} y1={cy + 0.14} x2={cx + 0.33} y2={cy + 0.14} />
              <line x1={cx + 0.06} y1={cy + 0.22} x2={cx + 0.27} y2={cy + 0.22} />
            </g>
            <circle cx={cx + 0.2} cy={cy + 0.04} r={0.035} fill={tint(PAL.brick)} />
          </g>
        );
      })}
      <rect x={1.66} y={0.32} width={0.74} height={0.86} fill={tint("#FBF7EF")} transform="rotate(3 2.03 0.75)" />
      <circle cx={2.03} cy={0.38} r={0.04} fill={tint(PAL.teal)} />
      <g className="chalk" fill={tint(PAL.plum)} textAnchor="middle">
        {open > 0 ? (
          <>
            <text x={2.03} y={0.86} fontSize={0.42} fontWeight={600}>
              {open}
            </text>
            <text x={2.03} y={1.06} fontSize={0.13}>
              to do
            </text>
          </>
        ) : (
          <text x={2.03} y={0.84} fontSize={0.15}>
            all done!
          </text>
        )}
      </g>
    </Decal>
  );
}

function Desk({ lit }: { lit: boolean }) {
  return (
    <g>
      <Table at={[4.95, Y0 + 0.05, UZ]} size={[2.4, 1.05]} h={1.45} color={PAL.oak} />
      <Box at={[6.45, Y0 + 0.15, UZ + 0.85]} size={[0.75, 0.85, 0.45]} color={shade(PAL.oak, -0.06)} />
      {/* lamp */}
      <Cyl at={[5.55, -4.45, UZ + 1.45]} r={0.16} h={0.05} color={PAL.iron} />
      <Box at={[5.52, -4.48, UZ + 1.5]} size={[0.06, 0.06, 0.45]} color={PAL.iron} />
      <Shade at={room.lamp} lit={lit} size={0.48} color={PAL.honey} />
      {/* papers, a book and a mug */}
      <Box at={[6.0, -4.55, UZ + 1.45]} size={[0.62, 0.45, 0.03]} color={PAL.cream} />
      <Box at={[6.05, -4.5, UZ + 1.48]} size={[0.5, 0.38, 0.02]} color="#FBF7EF" />
      <Box at={[5.15, -4.1, UZ + 1.45]} size={[0.5, 0.36, 0.1]} color={PAL.teal} />
      <Cyl at={[7.0, -4.2, UZ + 1.45]} r={0.1} h={0.18} color={PAL.rose} />
    </g>
  );
}

function LowShelf() {
  const z = UZ;
  return (
    <g>
      <Box at={[7.75, Y0, z]} size={[2.0, 0.12, 1.25]} color={shade(PAL.walnut, -0.1)} />
      <Box at={[7.75, Y0 + 0.12, z]} size={[0.1, 0.5, 1.25]} color={PAL.walnut} />
      <Box at={[7.85, Y0 + 0.12, z]} size={[1.8, 0.5, 0.08]} color={PAL.walnut} />
      <Books at={[7.9, Y0 + 0.18, z + 0.08]} depth={0.38} tall={0.5} colors={[PAL.rose, PAL.teal, PAL.cream, PAL.honey, PAL.slate, PAL.sage, PAL.brick]} />
      <Box at={[7.85, Y0 + 0.12, z + 0.6]} size={[1.8, 0.5, 0.08]} color={PAL.walnut} />
      <Books at={[7.9, Y0 + 0.18, z + 0.68]} depth={0.38} tall={0.5} colors={[PAL.sage, PAL.lilac, PAL.walnut, PAL.rose]} />
      <Box at={[9.65, Y0 + 0.12, z]} size={[0.1, 0.5, 1.25]} color={PAL.walnut} />
      <Box at={[7.75, Y0, z + 1.25]} size={[2.0, 0.65, 0.08]} color={PAL.walnut} />
      {/* globe */}
      <Cyl at={[9.25, Y0 + 0.32, z + 1.33]} r={0.12} h={0.12} color={PAL.walnut} />
      <Blob at={[9.25, Y0 + 0.32, z + 1.73]} r={0.3} sy={1} color={PAL.teal} />
      <Blob at={[9.19, Y0 + 0.32, z + 1.8]} r={0.12} sy={0.8} color={PAL.sage} />
    </g>
  );
}

export function Study({ amb, env, lit, glance, cat }: RoomProps) {
  return (
    <RoomLight env={env} center={[7.3, -2.5, UZ + 1.5]}>
      <g className="room" data-room="study">
        <Face fill={PAL.pine} points={[[X0, Y0, UZ], [W, Y0, UZ], [W, 0, UZ], [X0, 0, UZ]]} />
        <Planks x0={X0} x1={W} y0={Y0} y1={0} z={UZ} />
        {/* back wall: lilac paper over a walnut dado */}
        <Face fill={PAL.lilac} points={[[X0, Y0, UZ], [W, Y0, UZ], [W, Y0, EAVE], [X0, Y0, EAVE]]} />
        <Face fill={shade(PAL.walnut, 0.2)} points={[[X0, Y0, UZ], [W, Y0, UZ], [W, Y0, UZ + 1.0], [X0, Y0, UZ + 1.0]]} />
        <Face fill={PAL.walnut} points={[[X0, Y0, UZ + 1.0], [W, Y0, UZ + 1.0], [W, Y0, UZ + 1.1], [X0, Y0, UZ + 1.1]]} />
        <CornerShade x0={X0} x1={W} y0={Y0} y1={0} z={UZ} h={H} left={false} />
        <Box at={[X0, Y0, UZ]} size={[0.2, 1.3, H]} color={PAL.plaster} />

        <Decal plane="y" at={[7.95, Y0, UZ + 3.75]} size={[1.5, 1.75]}>
          <WindowView amb={amb} w={1.5} h={1.75} />
        </Decal>
        <Corkboard open={glance.openTasks} />

        <Rug at={[5.1, -3.3, UZ]} size={[3.8, 2.7]} color={PAL.sage} stripe={PAL.cream} />
        <FloorShadow at={[4.95, -4.95, UZ]} size={[2.4, 1.05]} h={1.45} />
        <FloorShadow at={[5.7, -3.85, UZ]} size={[0.9, 0.9]} h={1.1} />
        <FloorShadow at={[8.3, -2.85, UZ]} size={[1.3, 1.3]} h={0.9} />
        <Desk lit={lit} />
        <Chair at={[5.7, -3.85, UZ]} back="y1" color={PAL.walnut} />
        <LowShelf />

        {/* beanbag */}
        <Blob at={[8.95, -2.2, UZ + 0.48]} r={0.78} sy={0.72} color={shade(PAL.teal, -0.08)} />
        <Blob at={[8.85, -2.3, UZ + 0.62]} r={0.5} sy={0.6} color={PAL.teal} />
        {cat}

        <Books at={[5.2, -0.9, UZ]} depth={0.5} tall={0.3} colors={[PAL.rose, PAL.cream]} />
        <Plant at={[9.5, -0.55, UZ]} scale={1.05} pot={PAL.rose} />
      </g>
    </RoomLight>
  );
}
