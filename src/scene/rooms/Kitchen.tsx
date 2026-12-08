import { Box, Decal, Face, useTint } from "../../iso/primitives";
import { shade } from "../../data/color";
import { Chair, CornerShade, Cyl, FloorShadow, Plant, Rug, Table, WallShelf } from "../furniture";
import { GD, GH, KITCHEN_X, PAL, ROOMS } from "../geometry";
import { RoomLight } from "../light";
import { Pendant } from "../lamps";
import { WindowView } from "../WindowView";
import type { RoomProps } from "../types";

const room = ROOMS.find((r) => r.id === "kitchen")!;
const X1 = KITCHEN_X;

/** Checkerboard tiles, each a real floor face so it picks up the lamp's falloff. */
function Tiles() {
  const cells = [];
  const n = 0.65;
  for (let i = 0; i * n < X1; i++)
    for (let j = 0; j * n < GD; j++)
      if ((i + j) % 2 === 0) {
        const x0 = i * n;
        const y0 = j * n;
        const x1 = Math.min(X1, x0 + n);
        const y1 = Math.min(GD, y0 + n);
        cells.push(<Face key={`${i}-${j}`} fill="#B8A9BD" points={[[x0, y0, 0.002], [x1, y0, 0.002], [x1, y1, 0.002], [x0, y1, 0.002]]} />);
      }
  return <g className="soft">{cells}</g>;
}

function Chalkboard({ next }: { next?: { when: string; title: string } }) {
  const tint = useTint();
  const title = next ? (next.title.length > 15 ? next.title.slice(0, 14) + "…" : next.title) : "";
  return (
    <Decal plane="x" at={[0, 3.45, 3.55]} size={[2.2, 1.35]}>
      <rect x={-0.1} y={-0.1} width={2.4} height={1.55} rx={0.04} fill={tint(PAL.walnut)} />
      <rect width={2.2} height={1.35} fill={tint("#2E3B3B")} />
      <g className="chalk" fill={tint("#EEEAF3")}>
        {next ? (
          <>
            <text x={0.15} y={0.42} fontSize={0.27} opacity={0.75}>
              {next.when}
            </text>
            <text x={0.15} y={0.95} fontSize={0.36}>
              {title}
            </text>
          </>
        ) : (
          <text x={0.15} y={0.78} fontSize={0.32}>
            Nothing planned
          </text>
        )}
      </g>
      <rect x={0.15} y={1.38} width={0.3} height={0.07} fill={tint("#F2F0F5")} />
    </Decal>
  );
}

function WallCalendar({ month, day, weekday }: { month: string; day: string; weekday: string }) {
  const tint = useTint();
  return (
    <Decal plane="y" at={[3.45, 0, 3.75]} size={[1.25, 1.6]}>
      <line x1={0.62} y1={-0.25} x2={0.62} y2={0} stroke={tint(PAL.plum)} strokeWidth={0.03} />
      <rect width={1.25} height={1.6} fill={tint("#F6F1F8")} />
      <rect width={1.25} height={0.38} fill={tint(PAL.rose)} />
      <text className="chalk" x={0.62} y={0.29} fontSize={0.24} textAnchor="middle" fill={tint("#FFFFFF")}>
        {month}
      </text>
      <text className="chalk" x={0.62} y={1.2} fontSize={0.72} fontWeight={600} textAnchor="middle" fill={tint(PAL.plum)}>
        {day}
      </text>
      <text className="chalk" x={0.62} y={1.48} fontSize={0.18} textAnchor="middle" fill={tint(PAL.plum)} opacity={0.7}>
        {weekday}
      </text>
    </Decal>
  );
}

function Counter() {
  const tint = useTint();
  return (
    <g>
      <Box at={[0, 0, 0]} size={[3.0, 1.1, 1.42]} color={PAL.cream} />
      <Decal plane="y" at={[0, 1.1, 1.42]} size={[3, 1.4]}>
        <g fill="none" stroke={tint(shade(PAL.cream, -0.2))} strokeWidth={0.04}>
          <rect x={0.12} y={0.15} width={0.82} height={1.12} />
          <rect x={1.08} y={0.15} width={0.82} height={1.12} />
          <rect x={2.04} y={0.15} width={0.82} height={0.5} />
          <rect x={2.04} y={0.75} width={0.82} height={0.52} />
        </g>
        <g fill={tint(PAL.walnut)}>
          <circle cx={0.84} cy={0.7} r={0.05} />
          <circle cx={1.18} cy={0.7} r={0.05} />
          <rect x={2.3} y={0.36} width={0.3} height={0.06} />
          <rect x={2.3} y={0.98} width={0.3} height={0.06} />
        </g>
      </Decal>
      <Box at={[-0.02, -0.02, 1.42]} size={[3.06, 1.16, 0.12]} color={PAL.oak} />
      <Box at={[0.35, 0.2, 1.54]} size={[0.9, 0.6, 0.06]} color={PAL.stone} />
      <Cyl at={[2.3, 0.55, 1.54]} r={0.24} h={0.36} color={PAL.teal} />
      <Box at={[2.28, 0.5, 1.9]} size={[0.06, 0.1, 0.1]} color={PAL.iron} />
      <Box at={[1.45, 0.15, 1.54]} size={[0.55, 0.35, 0.08]} color={PAL.pine} />
    </g>
  );
}

export function Kitchen({ amb, env, lit, glance, cat }: RoomProps) {
  return (
    <RoomLight env={env} center={[2.6, 2.75, 1.5]}>
      <g className="room" data-room="kitchen">
        <Face fill="#D6C9D6" points={[[0, 0, 0], [X1, 0, 0], [X1, GD, 0], [0, GD, 0]]} />
        <Tiles />
        {/* left wall */}
        <Face fill={shade(PAL.plaster, -0.08)} points={[[0, 0, 0], [0, GD, 0], [0, GD, GH], [0, 0, GH]]} />
        <Face fill={shade(PAL.sage, -0.08)} points={[[0, 0, 0], [0, GD, 0], [0, GD, 1.3], [0, 0, 1.3]]} />
        {/* back wall */}
        <Face fill={PAL.plaster} points={[[0, 0, 0], [X1, 0, 0], [X1, 0, GH], [0, 0, GH]]} />
        <Face fill={PAL.sage} points={[[0, 0, 0], [X1, 0, 0], [X1, 0, 1.3], [0, 0, 1.3]]} />
        <Face fill={shade(PAL.sage, 0.25)} points={[[0, 0, 1.42], [3.0, 0, 1.42], [3.0, 0, 2.25], [0, 0, 2.25]]} />
        <CornerShade x0={0} x1={X1} y0={0} y1={GD} z={0} h={GH} />

        <Decal plane="x" at={[0, 5.15, 3.65]} size={[1.2, 1.55]}>
          <WindowView amb={amb} w={1.2} h={1.55} />
        </Decal>
        <Chalkboard next={glance.nextEvent} />
        <WallCalendar {...glance.todayLabel} />

        <WallShelf at={[0.2, 0, 3.05]} w={2.6} color={PAL.walnut}>
          <Cyl at={[0.6, 0.35, 3.05]} r={0.2} h={0.42} color="#C9D7DA" top={PAL.oak} />
          <Cyl at={[1.1, 0.35, 3.05]} r={0.17} h={0.32} color="#E7D7B5" top={PAL.oak} />
          <Cyl at={[1.55, 0.35, 3.05]} r={0.2} h={0.5} color="#C9D7DA" top={PAL.oak} />
          <Plant at={[2.25, 0.35, 3.05]} scale={0.55} pot={PAL.cream} />
        </WallShelf>

        <Counter />

        <Rug at={[1.5, 1.9, 0]} size={[3.1, 2.6]} color={PAL.rose} stripe={PAL.cream} />
        <FloorShadow at={[2.05, 2.3, 0]} size={[1.8, 1.3]} h={1.45} />
        <FloorShadow at={[0.95, 2.45, 0]} size={[0.9, 0.9]} h={1.1} />
        <FloorShadow at={[2.5, 3.75, 0]} size={[0.9, 0.9]} h={1.1} />
        <FloorShadow at={[4.3, 4.6, 0]} size={[0.6, 0.6]} h={0.6} />
        <Chair at={[0.95, 2.45, 0]} back="x0" color={PAL.walnut} />
        {cat}
        <Table at={[2.05, 2.3, 0]} size={[1.8, 1.3]} h={1.45} color={PAL.oak} />
        <Cyl at={[2.6, 2.85, 1.45]} r={0.12} h={0.2} color={PAL.cream} />
        <Cyl at={[3.35, 2.75, 1.45]} r={0.1} h={0.34} color={PAL.teal} />
        <Plant at={[3.35, 2.75, 1.79]} scale={0.28} leaf={PAL.rose} />
        <Chair at={[2.5, 3.75, 0]} back="y1" color={PAL.walnut} />

        <Pendant bulb={room.lamp} lit={lit} ceiling={GH} />
        <Plant at={[4.6, 4.9, 0]} scale={1.1} pot={PAL.cream} />
        <Box at={[2.75, 0, 3.85]} size={[0.3, GD, 0.3]} color={PAL.walnut} />
      </g>
    </RoomLight>
  );
}
