import { Box, Decal, Face, useTint } from "../../iso/primitives";
import { SunPatch } from "../sun";
import { shade } from "../../data/color";
import { iso, type P3 } from "../../iso/projection";
import { CornerShade, Cyl, FloorShadow, Plant } from "../furniture";
import { Grain, Texture } from "../detail";
import { BATH_X, PAL, TCEIL, TY, TZ, UD } from "../geometry";
import { RoomLight } from "../light";
import { WallLight } from "../lamps";
import { WindowView } from "../WindowView";
import type { RoomProps } from "../types";

const X1 = BATH_X;
const Y1 = -UD;
const H = TCEIL - TZ;
const HINOKI = "#D9B98C";
const SLATE = "#7A7674";

/** The bath's wall light, on the back wall above the tub. It comes on with the bedside lamp. */
export const BATH_LIGHT: P3 = [1.15, TY + 0.25, TZ + 2.75];

const TUB = { x0: 0.12, x1: 1.9, y0: TY + 0.12, y1: -8.05, h: 0.95 };

/** A hinoki soaking tub: thick cedar walls, the water inside, and steam on cold or dark days. */
function Tub({ steam }: { steam: boolean }) {
  const tint = useTint();
  const { x0, x1, y0, y1, h } = TUB;
  const t = 0.12;
  const z = TZ + h;
  const water = TZ + h - 0.14;
  const [sx, sy] = iso([(x0 + x1) / 2, (y0 + y1) / 2, z]);
  return (
    <g>
      <Box at={[x0, y0, TZ]} size={[x1 - x0, y1 - y0, h]} color={HINOKI} />
      <Decal plane="y" at={[x0, y1 + 0.001, z]} size={[x1 - x0, h]}>
        <Grain w={x1 - x0} h={h} color={HINOKI} seed={41} density={0.1} />
        {[0.45, 1.05, 1.5].map((u) => (
          <rect key={u} x={u} y={0} width={0.012} height={h} fill={tint(shade(HINOKI, -0.3))} opacity={0.6} />
        ))}
      </Decal>
      <Decal plane="x" at={[x1 + 0.001, y1, z]} size={[y1 - y0, h]}>
        <Grain w={y1 - y0} h={h} color={HINOKI} seed={43} density={0.1} />
      </Decal>
      {/* the inside: the far walls, then the water */}
      <Face fill={shade(HINOKI, -0.18)} points={[[x0 + t, y0 + t, water], [x1 - t, y0 + t, water], [x1 - t, y0 + t, z], [x0 + t, y0 + t, z]]} />
      <Face fill={shade(HINOKI, -0.1)} points={[[x0 + t, y0 + t, water], [x0 + t, y1 - t, water], [x0 + t, y1 - t, z], [x0 + t, y0 + t, z]]} />
      <Face fill="#8FB4B8" points={[[x0 + t, y0 + t, water], [x1 - t, y0 + t, water], [x1 - t, y1 - t, water], [x0 + t, y1 - t, water]]} />
      <Decal plane="z" at={[x0 + t, y0 + t, water + 0.002]} size={[x1 - x0 - 2 * t, y1 - y0 - 2 * t]}>
        <g className="decal-shape" fill="none" stroke="#FFFFFF" strokeLinecap="round">
          <path d="M0.25,0.4 q0.35,-0.1 0.7,0" strokeWidth={0.03} opacity={0.35} />
          <path d="M0.55,0.85 q0.3,-0.08 0.6,0" strokeWidth={0.025} opacity={0.25} />
          <path d="M0.2,1.2 q0.25,-0.06 0.5,0" strokeWidth={0.02} opacity={0.2} />
        </g>
      </Decal>
      {steam && (
        <g className="smoke soft" fill="url(#steam)">
          {[0, 1, 2, 3, 4].map((i) => (
            <circle key={i} cx={sx - 0.45 + i * 0.24} cy={sy - 0.15 - (i % 2) * 0.18} r={0.3 + (i % 3) * 0.06} style={{ animationDelay: `${-i * 0.96}s` }} />
          ))}
        </g>
      )}
    </g>
  );
}

/** A wooden bath stool and bucket beside the tub. */
function StoolAndBucket() {
  return (
    <g>
      <Box at={[2.1, -7.55, TZ]} size={[0.08, 0.5, 0.36]} color={shade(HINOKI, -0.12)} />
      <Box at={[2.55, -7.55, TZ]} size={[0.08, 0.5, 0.36]} color={shade(HINOKI, -0.12)} />
      <Box at={[2.05, -7.6, TZ + 0.36]} size={[0.65, 0.6, 0.07]} color={HINOKI} />
      <Cyl at={[2.85, -6.4, TZ]} r={0.2} h={0.3} color={HINOKI} top={shade(HINOKI, -0.25)} />
      <Cyl at={[2.85, -6.4, TZ + 0.12]} r={0.205} h={0.03} color={PAL.iron} />
    </g>
  );
}

/** A floating oak vanity with a white basin, a tap, and a round mirror above. */
function Vanity() {
  const tint = useTint();
  const x = 2.25;
  const w = 1.35;
  const z = TZ + 1.0;
  return (
    <g>
      <Decal plane="y" at={[x + 0.15, TY + 0.01, TZ + 2.6]} size={[1.05, 1.05]}>
        <circle cx={0.525} cy={0.56} r={0.52} fill="#000" opacity={0.12} className="decal-shape" />
        <circle cx={0.525} cy={0.525} r={0.52} fill={tint(PAL.charcoal)} />
        <circle cx={0.525} cy={0.525} r={0.48} fill={tint("#B9C9CF")} />
        <path className="decal-shape" d="M0.2,0.7 L0.62,0.12 L0.78,0.18 L0.36,0.82 Z" fill="#FFFFFF" opacity={0.25} />
      </Decal>
      <Box at={[x, TY, z - 0.35]} size={[w, 0.6, 0.35]} color={PAL.lightOak} />
      <Decal plane="y" at={[x, TY + 0.601, z]} size={[w, 0.35]}>
        <Grain w={w} h={0.35} color={PAL.lightOak} seed={47} density={0.1} />
        <rect x={0.05} y={0.15} width={w - 0.1} height={0.012} fill={tint(shade(PAL.lightOak, -0.35))} />
      </Decal>
      <Cyl at={[x + 0.75, TY + 0.32, z]} r={0.21} h={0.14} color="#F2EFEA" top="#D7DEE0" />
      <Box at={[x + 0.735, TY + 0.03, z]} size={[0.03, 0.05, 0.3]} color="#A9A6A0" />
      <Box at={[x + 0.735, TY + 0.03, z + 0.27]} size={[0.03, 0.2, 0.03]} color="#A9A6A0" />
      <Cyl at={[x + 0.25, TY + 0.25, z]} r={0.06} h={0.18} color={PAL.matcha} />
      {/* a folded towel hanging from a rail under the top */}
      <Box at={[x + w + 0.02, TY + 0.08, z - 0.55]} size={[0.04, 0.45, 0.5]} color="#EDE6DA" soft />
    </g>
  );
}

/** A wall shower over a slatted hinoki floor mat, on the left wall at the front. */
function Shower() {
  const tint = useTint();
  const y0 = -6.4;
  const y1 = -5.25;
  const [ax, ay] = iso([0.04, (y0 + y1) / 2, TZ + 0.9]);
  const [bx, by] = iso([0.04, (y0 + y1) / 2, TZ + 2.55]);
  const [hx, hy] = iso([0.25, (y0 + y1) / 2, TZ + 2.5]);
  return (
    <g>
      <Box at={[0.05, y0, TZ]} size={[1.2, y1 - y0, 0.05]} color={HINOKI} />
      <Texture plane="z" at={[0.05, y0, TZ + 0.051]} size={[1.2, y1 - y0]} pattern="slats" opacity={0.6} />
      <line x1={ax} y1={ay} x2={bx} y2={by} style={{ stroke: tint("#B8B5AF"), strokeWidth: 0.04, strokeLinecap: "round" }} />
      <line x1={bx} y1={by} x2={hx} y2={hy} style={{ stroke: tint("#B8B5AF"), strokeWidth: 0.035, strokeLinecap: "round" }} />
      <Cyl at={[0.3, (y0 + y1) / 2, TZ + 2.42]} r={0.14} h={0.05} color="#B8B5AF" />
      <Box at={[0.0, (y0 + y1) / 2 - 0.08, TZ + 1.0]} size={[0.06, 0.16, 0.16]} color="#B8B5AF" />
    </g>
  );
}

export function Bath({ amb, env, lit }: RoomProps) {
  const steam = amb.dark > 0.4 || (amb.temp !== undefined && amb.temp < 10);
  return (
    <RoomLight env={env} center={[1.9, -7.5, TZ + 1.5]}>
      <g className="room" data-room="bath">
        <Face fill={SLATE} points={[[0, TY, TZ], [X1, TY, TZ], [X1, Y1, TZ], [0, Y1, TZ]]} />
        <Texture plane="z" at={[0, TY, TZ + 0.003]} size={[X1, Y1 - TY]} pattern="tile" />
        <SunPatch win={{ plane: "x", at: 0, from: -9.65, to: -7.35, z0: TZ + 1.7, z1: TZ + 3.4, panes: 2 }} floor={{ z: TZ, x0: 0, x1: X1, y0: TY, y1: Y1 }} />
        {/* walls: pale tile to shoulder height, plaster above */}
        <Face fill="#E4E0DA" points={[[0, TY, TZ], [X1, TY, TZ], [X1, TY, TCEIL], [0, TY, TCEIL]]} />
        <Face fill="#E4E0DA" points={[[0, TY, TZ], [0, Y1, TZ], [0, Y1, TCEIL], [0, TY, TCEIL]]} />
        <Texture plane="y" at={[0, TY + 0.005, TZ + 1.8]} size={[X1, 1.8]} pattern="tile" opacity={0.8} />
        <Texture plane="x" at={[0.005, Y1, TZ + 1.8]} size={[Y1 - TY, 1.8]} pattern="tile" opacity={0.8} />
        {/* a window over the tub, frosted on its lower half */}
        <Decal plane="x" at={[0.01, -7.35, TZ + 3.4]} size={[2.3, 1.7]}>
          <WindowView amb={amb} w={2.3} h={1.7} panes={[2, 1]} />
          <rect className="decal-shape" y={0.95} width={2.3} height={0.75} fill="#E8EEF0" opacity={0.75} />
        </Decal>
        <CornerShade x0={0} x1={X1} y0={TY} y1={Y1} z={TZ} h={H} />
        <WallLight bulb={BATH_LIGHT} lit={lit} />
        <Vanity />
        <FloorShadow at={[0.12, TY + 0.12, TZ]} size={[1.78, -8.05 - TY - 0.12]} h={0.95} />
        <FloorShadow at={[2.05, -7.6, TZ]} size={[0.65, 0.6]} h={0.4} />
        <FloorShadow at={[2.65, -6.6, TZ]} size={[0.4, 0.4]} h={0.3} />
        <Tub steam={steam} />
        <StoolAndBucket />
        <Shower />
        <Plant at={[3.35, -5.55, TZ]} scale={0.75} pot={SLATE} kind="snake" />
      </g>
    </RoomLight>
  );
}
