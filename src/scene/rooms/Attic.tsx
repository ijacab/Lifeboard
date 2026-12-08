import { Box, Decal, Face, useTint } from "../../iso/primitives";
import { shade } from "../../data/color";
import { iso, type P3 } from "../../iso/projection";
import { SKY_WORDS } from "../../data/weather";
import { CornerShade, Cyl, FloorShadow, Rug } from "../furniture";
import { EAVE, LOFT_X, PAL, RIDGE, RIDGE_Y, ROOMS, UD, UZ } from "../geometry";
import { RoomLight } from "../light";
import { Pendant } from "../lamps";
import { WindowView } from "../WindowView";
import { Planks } from "./Hearth";
import type { RoomProps } from "../types";

const room = ROOMS.find((r) => r.id === "attic")!;
const X1 = LOFT_X;
const Y0 = -UD;

/** Brass thermometer on the gable wall. Its mercury follows the real temperature. */
function Thermometer({ level, temp }: { level: number; temp?: string }) {
  const tint = useTint();
  const top = 0.25;
  const bottom = 2.0;
  const fill = bottom - (bottom - top) * level;
  return (
    <Decal plane="x" at={[0, -0.35, UZ + 3.9]} size={[0.62, 2.45]}>
      <rect width={0.62} height={2.45} rx={0.08} fill={tint(PAL.walnut)} />
      <rect x={0.05} y={0.05} width={0.52} height={2.35} rx={0.06} fill={tint(PAL.cream)} />
      {[0.4, 0.7, 1.0, 1.3, 1.6, 1.9].map((y) => (
        <line key={y} x1={0.12} y1={y} x2={0.22} y2={y} stroke={tint(PAL.plum)} strokeWidth={0.02} />
      ))}
      <rect x={0.27} y={top} width={0.08} height={bottom - top} rx={0.04} fill={tint("#E9E3EE")} />
      <rect className="mercury" x={0.27} y={fill} width={0.08} height={bottom - fill + 0.05} fill={tint(PAL.brick)} />
      <circle cx={0.31} cy={2.08} r={0.11} fill={tint(PAL.brick)} />
      {temp && (
        <text className="chalk" x={0.31} y={-0.12} fontSize={0.26} textAnchor="middle" fill={tint(PAL.plum)}>
          {temp}
        </text>
      )}
    </Decal>
  );
}

function Barometer() {
  const tint = useTint();
  return (
    <Decal plane="x" at={[0, -1.35, UZ + 3.6]} size={[0.94, 0.94]}>
      <circle cx={0.45} cy={0.45} r={0.47} fill={tint(PAL.honey)} />
      <circle cx={0.45} cy={0.45} r={0.38} fill={tint(PAL.cream)} />
      <path d="M0.2,0.55 A0.27,0.27 0 0 1 0.7,0.55" fill="none" stroke={tint(PAL.plum)} strokeWidth={0.02} opacity={0.6} />
      <line x1={0.45} y1={0.45} x2={0.6} y2={0.22} stroke={tint(PAL.plum)} strokeWidth={0.035} strokeLinecap="round" />
      <circle cx={0.45} cy={0.45} r={0.04} fill={tint(PAL.brick)} />
    </Decal>
  );
}

/** A slate leaning on the knee wall with today's weather in chalk. */
function WeatherSlate({ temp, sky }: { temp?: string; sky: string }) {
  const tint = useTint();
  return (
    <Decal plane="y" at={[1.4, Y0, UZ + 3.55]} size={[1.7, 1.1]}>
      <rect x={-0.08} y={-0.08} width={1.86} height={1.26} rx={0.04} fill={tint(PAL.walnut)} />
      <rect width={1.7} height={1.1} fill={tint("#2E3B3B")} />
      <g className="chalk" fill={tint("#EEEAF3")}>
        <text x={0.14} y={0.56} fontSize={0.44} fontWeight={600}>
          {temp ?? "–"}
        </text>
        <text x={0.14} y={0.9} fontSize={0.2} opacity={0.8}>
          {sky}
        </text>
      </g>
    </Decal>
  );
}

function Telescope() {
  const tint = useTint();
  const head: P3 = [1.75, -2.05, UZ + 2.35];
  const feet: P3[] = [
    [1.3, -1.7, UZ],
    [2.25, -1.85, UZ],
    [1.75, -2.6, UZ],
  ];
  const aim: P3 = [0.75, -2.4, UZ + 3.15];
  const back: P3 = [2.25, -1.88, UZ + 1.95];
  const [hx, hy] = iso(head);
  const [ax, ay] = iso(aim);
  const [bx, by] = iso(back);
  return (
    <g strokeLinecap="round">
      {feet.map((f, i) => {
        const [fx, fy] = iso(f);
        return <line key={i} x1={hx} y1={hy} x2={fx} y2={fy} stroke={tint(PAL.walnut)} strokeWidth={0.07} />;
      })}
      <line x1={bx} y1={by} x2={ax} y2={ay} stroke={tint(PAL.slate)} strokeWidth={0.26} />
      <line x1={ax} y1={ay} x2={ax + (ax - bx) * 0.08} y2={ay + (ay - by) * 0.08} stroke={tint(PAL.honey)} strokeWidth={0.32} />
      <line x1={bx} y1={by} x2={bx + (bx - ax) * 0.06} y2={by + (by - ay) * 0.06} stroke={tint(PAL.honey)} strokeWidth={0.16} />
    </g>
  );
}

export function Attic({ amb, env, lit, glance, cat }: RoomProps) {
  const gable: P3[] = [[0, Y0, UZ], [0, 0, UZ], [0, 0, EAVE], [0, RIDGE_Y, RIDGE], [0, Y0, EAVE]];
  return (
    <RoomLight env={env} center={[2.3, -2.5, UZ + 2]}>
      <g className="room" data-room="attic">
        <Face fill={shade(PAL.pine, -0.05)} points={[[0, Y0, UZ], [X1, Y0, UZ], [X1, 0, UZ], [0, 0, UZ]]} />
        <Planks x0={0} x1={X1} y0={Y0} y1={0} z={UZ} />
        {/* knee wall and gable */}
        <Face fill={PAL.plaster} points={[[0, Y0, UZ], [X1, Y0, UZ], [X1, Y0, EAVE], [0, Y0, EAVE]]} />
        <Face fill={shade(PAL.plaster, -0.08)} points={gable} />
        {/* exposed timber on the gable */}
        <Face fill={PAL.walnut} points={[[0, Y0, EAVE - 0.15], [0, 0, EAVE - 0.15], [0, 0, EAVE], [0, Y0, EAVE]]} />
        <Face fill={PAL.walnut} points={[[0, RIDGE_Y + 0.1, EAVE], [0, RIDGE_Y - 0.1, EAVE], [0, RIDGE_Y - 0.1, RIDGE], [0, RIDGE_Y + 0.1, RIDGE]]} />
        <CornerShade x0={0} x1={X1} y0={Y0} y1={0} z={UZ} h={EAVE - UZ} />

        <Decal plane="x" at={[0, RIDGE_Y + 0.62, EAVE + 1.72]} size={[1.24, 1.24]}>
          <WindowView amb={amb} w={1.24} h={1.24} round frame={PAL.walnut} />
        </Decal>
        <Thermometer level={glance.tempLevel} temp={glance.temp} />
        <Barometer />
        <WeatherSlate temp={glance.temp} sky={SKY_WORDS[amb.sky]} />

        <Rug at={[0.6, -3.7, UZ]} size={[3.2, 2.9]} color={PAL.slate} stripe={PAL.honey} />
        <FloorShadow at={[3.0, -4.85, UZ]} size={[1.35, 0.9]} h={0.75} />
        <FloorShadow at={[0.2, -4.85, UZ]} size={[1.0, 0.95]} h={1.35} />
        <FloorShadow at={[1.35, -2.55, UZ]} size={[0.9, 0.9]} h={0.4} />
        <FloorShadow at={[3.3, -1.2, UZ]} size={[0.6, 0.6]} h={0.65} />
        {/* crates and a trunk against the knee wall */}
        <Box at={[0.2, -4.85, UZ]} size={[1.0, 0.95, 0.8]} color={PAL.pine} />
        <Box at={[0.3, -4.75, UZ + 0.8]} size={[0.75, 0.75, 0.55]} color={PAL.cream} />
        <Box at={[3.0, -4.85, UZ]} size={[1.35, 0.9, 0.75]} color={PAL.walnut} top={shade(PAL.walnut, 0.25)} />
        <Box at={[3.0, -3.98, UZ + 0.55]} size={[1.35, 0.03, 0.08]} color={PAL.honey} />
        <Cyl at={[3.7, -4.45, UZ + 0.75]} r={0.2} h={0.3} color={PAL.teal} />
        <Telescope />
        {cat}
        {/* lamp hanging from the ridge */}
        <Pendant bulb={room.lamp} lit={lit} ceiling={RIDGE - 0.3} r={0.42} />
        <Cyl at={[3.6, -0.9, UZ]} r={0.35} h={0.65} color={PAL.rose} top={shade(PAL.rose, 0.3)} />
      </g>
    </RoomLight>
  );
}
