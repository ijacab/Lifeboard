import { Box, Face } from "../../iso/primitives";
import { shade } from "../../data/color";
import type { P3 } from "../../iso/projection";
import { Blob, Cyl, FloorShadow, Plant } from "../furniture";
import { LEDGE_X, PAL, UD, UZ, W } from "../geometry";
import { RoomLight } from "../light";
import type { RoomProps } from "../types";

/** The garden ledge beside the upper storey: a bench under a lantern, for sitting. */
export const NOOK_LAMP: P3 = [12.55, -0.75, UZ + 2.45];

/** Flagstones, each a real face so the lantern's light falls across them. */
function Flagstones() {
  const stones = [];
  const x0 = W + 0.15;
  const y0 = -UD + 0.3;
  const z = UZ + 0.02;
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 8; j++) {
      const w = 0.48 + ((i * 7 + j * 3) % 3) * 0.04;
      const x = x0 + i * 0.55 + 0.03;
      const y = y0 + j * 0.55 + 0.03;
      stones.push(<Face key={`${i}-${j}`} fill={shade(PAL.stone, 0.18)} points={[[x, y, z], [x + w, y, z], [x + w, y + 0.48, z], [x, y + 0.48, z]]} />);
    }
  return <g className="soft">{stones}</g>;
}

function Bench() {
  const x = 10.55;
  const y = -4.5;
  const leg = (dx: number, dy: number) => <Box at={[x + dx, y + dy, UZ]} size={[0.12, 0.12, 0.75]} color={shade(PAL.oak, -0.15)} />;
  return (
    <g>
      <Box at={[x, y - 0.05, UZ + 0.75]} size={[2.0, 0.1, 0.9]} color={PAL.oak} />
      {leg(0.05, 0.1)}
      {leg(1.83, 0.1)}
      {leg(0.05, 0.6)}
      {leg(1.83, 0.6)}
      <Box at={[x, y + 0.05, UZ + 0.75]} size={[2.0, 0.75, 0.12]} color={PAL.oak} />
      <Box at={[x + 0.2, y + 0.1, UZ + 0.87]} size={[0.6, 0.6, 0.12]} color={PAL.rose} soft />
    </g>
  );
}

function Lantern({ lit }: { lit: boolean }) {
  const [x, y, z] = NOOK_LAMP;
  return (
    <g>
      <Box at={[x - 0.05, y - 0.05, UZ]} size={[0.1, 0.1, z - UZ + 0.55]} color={PAL.iron} />
      <Box at={[x - 0.05, y - 0.05, z + 0.5]} size={[0.1, 0.45, 0.06]} color={PAL.iron} />
      <Box at={[x - 0.16, y + 0.2, z - 0.05]} size={[0.32, 0.32, 0.45]} color={lit ? PAL.honey : shade(PAL.honey, -0.45)} raw={lit} />
      <Box at={[x - 0.2, y + 0.16, z + 0.4]} size={[0.4, 0.4, 0.07]} color={PAL.iron} />
    </g>
  );
}

export function Nook({ env, lit, cat }: Omit<RoomProps, "glance">) {
  return (
    <RoomLight env={env} center={[11.5, -2.5, UZ + 1]}>
      <g className="room" data-room="nook">
        <Face fill={shade(PAL.stone, 0.05)} points={[[W + 0.1, -UD + 0.25, UZ + 0.01], [LEDGE_X - 0.2, -UD + 0.25, UZ + 0.01], [LEDGE_X - 0.2, -0.15, UZ + 0.01], [W + 0.1, -0.15, UZ + 0.01]]} />
        <Flagstones />
        <FloorShadow at={[10.55, -4.55, UZ + 0.02]} size={[2.0, 0.8]} h={1.6} />
        <FloorShadow at={[11.2, -3.0, UZ + 0.02]} size={[0.8, 0.8]} h={0.8} />
        <Plant at={[12.6, -4.6, UZ]} scale={0.9} pot={PAL.brick} leaf={PAL.moss} />
        <Bench />
        {cat}
        {/* a little table with a teapot */}
        <Cyl at={[11.6, -2.6, UZ]} r={0.08} h={0.75} color={PAL.iron} />
        <Cyl at={[11.6, -2.6, UZ + 0.75]} r={0.42} h={0.06} color={PAL.iron} top={shade(PAL.slate, 0.3)} />
        <Cyl at={[11.55, -2.6, UZ + 0.81]} r={0.16} h={0.22} color={PAL.teal} />
        <Blob at={[11.55, -2.6, UZ + 1.07]} r={0.06} color={PAL.honey} />
        <Plant at={[10.6, -0.7, UZ]} scale={0.75} pot={PAL.cream} leaf={shade(PAL.moss, 0.1)} />
        <Blob at={[10.5, -0.95, UZ + 1.15]} r={0.12} color={PAL.rose} />
        <Blob at={[10.75, -0.55, UZ + 1.0]} r={0.1} color={PAL.honey} />
        <Lantern lit={lit} />
      </g>
    </RoomLight>
  );
}
