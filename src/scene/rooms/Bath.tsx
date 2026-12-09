import { Box, Decal, Face, useTint } from "../../iso/primitives";
import { SunPatch } from "../sun";
import { shade } from "../../data/color";
import { iso, type P3 } from "../../iso/projection";
import { CornerShade, Cyl, FloorShadow, Plant } from "../furniture";
import { Grain, Texture, WallDisc } from "../detail";
import { BATH_X, PAL, TCEIL, TY, TZ, UD } from "../geometry";
import { RoomLight } from "../light";
import { WallLight } from "../lamps";
import { WindowView } from "../WindowView";
import type { RoomProps } from "../types";

const X1 = BATH_X;
const Y1 = -UD;
const H = TCEIL - TZ;
const HINOKI = "#D9B98C";
const TOWEL = "#F4EEE4";
const SLATE = "#7A7674";
const CHROME = "#C4C1BB";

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
      <Face fill="#9DC4C4" points={[[x0 + t, y0 + t, water], [x1 - t, y0 + t, water], [x1 - t, y1 - t, water], [x0 + t, y1 - t, water]]} />
      <Decal plane="z" at={[x0 + t, y0 + t, water + 0.002]} size={[x1 - x0 - 2 * t, y1 - y0 - 2 * t]}>
        {/* sky caught on the surface, and the bright meniscus along the far walls */}
        <path className="decal-shape" d={`M0,${0.25} L${0.55},0 L${0.95},0 L0,${0.62} Z`} fill="#FFFFFF" opacity={0.16} />
        <path className="decal-shape" d={`M0,${y1 - y0 - 2 * t} V0 H${x1 - x0 - 2 * t}`} fill="none" style={{ stroke: "#FFFFFF", strokeOpacity: 0.45, strokeWidth: 0.02 }} />
        <g className="decal-shape" fill="none" stroke="#FFFFFF" strokeLinecap="round">
          <path d="M0.25,0.4 q0.35,-0.1 0.7,0" strokeWidth={0.03} opacity={0.35} />
          <path d="M0.55,0.85 q0.3,-0.08 0.6,0" strokeWidth={0.025} opacity={0.25} />
          <path d="M0.2,1.2 q0.25,-0.06 0.5,0" strokeWidth={0.02} opacity={0.2} />
        </g>
      </Decal>
      {/* a planked hinoki rim, slightly proud of the walls */}
      <Box at={[x0 - 0.02, y0 - 0.02, z]} size={[x1 - x0 + 0.04, t + 0.04, 0.05]} color={shade(HINOKI, 0.06)} />
      <Box at={[x0 - 0.02, y0 + t + 0.02, z]} size={[t + 0.04, y1 - y0 - 2 * t - 0.04, 0.05]} color={shade(HINOKI, 0.06)} />
      <Box at={[x1 - t - 0.02, y0 + t + 0.02, z]} size={[t + 0.04, y1 - y0 - 2 * t - 0.04, 0.05]} color={shade(HINOKI, 0.06)} />
      <Box at={[x0 - 0.02, y1 - t - 0.02, z]} size={[x1 - x0 + 0.04, t + 0.04, 0.05]} color={shade(HINOKI, 0.06)} />
      {/* a wooden ladle resting on the front rim */}
      <Box at={[x1 - 0.78, y1 - 0.075, z + 0.075]} size={[0.5, 0.028, 0.022]} color={shade(HINOKI, -0.08)} />
      <Cyl at={[x1 - 0.2, y1 - 0.06, z + 0.05]} r={0.085} h={0.08} color={shade(HINOKI, -0.04)} top={shade(HINOKI, -0.3)} />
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
      {/* a round mirror standing a little off the wall: its shadow, a thin black frame, the glass */}
      <Decal plane="y" at={[x + 0.15, TY + 0.005, TZ + 2.6]} size={[1.05, 1.05]}>
        <circle className="decal-shape" cx={0.555} cy={0.6} r={0.52} fill="#1E1428" opacity={0.14} />
      </Decal>
      <WallDisc plane="y" c={[x + 0.675, TY, TZ + 2.075]} r={0.52} depth={0.045} color={PAL.charcoal} />
      <Decal plane="y" at={[x + 0.155, TY + 0.046, TZ + 2.595]} size={[1.04, 1.04]}>
        <circle cx={0.52} cy={0.52} r={0.49} fill={tint("#BFD0D4")} />
        {/* the room behind, reflected: the far wall's tile line and a warm glint of the window light */}
        <path className="decal-shape" d="M0.06,0.66 Q0.52,0.6 0.98,0.66 A0.49,0.49 0 0 1 0.06,0.66 Z" fill="#8FA4AA" opacity={0.35} />
        <path className="decal-shape" d="M0.22,0.74 L0.6,0.1 L0.74,0.14 L0.36,0.8 Z" fill="#FFFFFF" opacity={0.28} />
        <path className="decal-shape" d="M0.45,0.86 L0.74,0.36 L0.79,0.38 L0.5,0.88 Z" fill="#FFFFFF" opacity={0.18} />
        <path className="decal-shape" d="M0.14,0.3 A0.49,0.49 0 0 1 0.52,0.03" fill="none" style={{ stroke: "#FFFFFF", strokeOpacity: 0.5, strokeWidth: 0.018, strokeLinecap: "round" }} />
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
      {/* a towel draped over a rail at the end of the vanity: back fold, rail, front fold */}
      <Box at={[x + w, TY + 0.05, z - 0.13]} size={[0.07, 0.52, 0.025]} color={CHROME} />
      <Box at={[x + w + 0.012, TY + 0.1, z - 0.48]} size={[0.025, 0.42, 0.37]} color={shade(TOWEL, -0.12)} soft />
      <Box at={[x + w + 0.008, TY + 0.1, z - 0.14]} size={[0.07, 0.42, 0.05]} color={TOWEL} soft />
      <Box at={[x + w + 0.05, TY + 0.1, z - 0.66]} size={[0.025, 0.42, 0.53]} color={TOWEL} soft />
      <Decal plane="x" at={[x + w + 0.076, TY + 0.52, z - 0.13]} size={[0.42, 0.53]}>
        <rect className="decal-shape" x={0.33} width={0.09} height={0.53} fill="#000" opacity={0.06} />
        <rect className="decal-shape" y={0.03} width={0.42} height={0.035} fill="#FFFFFF" opacity={0.4} />
        <rect y={0.4} width={0.42} height={0.03} fill={tint(PAL.indigo)} opacity={0.8} />
        <rect y={0.45} width={0.42} height={0.012} fill={tint(PAL.indigo)} opacity={0.8} />
      </Decal>
    </g>
  );
}

/**
 * A wall shower over a slatted hinoki mat, on the left wall at the front: a chrome riser from the
 * mixer up to a wall arm and a square rain head, a hand shower on its hose, and a small shelf.
 */
function Shower() {
  const tint = useTint();
  const y0 = -6.4;
  const y1 = -5.25;
  const yc = (y0 + y1) / 2;
  const [hx0, hy0] = iso([0.11, yc + 0.0, TZ + 1.48]);
  const [hx1, hy1] = iso([0.05, yc + 0.26, TZ + 0.98]);
  const [cx, cy] = iso([0.14, yc + 0.12, TZ + 0.75]);
  return (
    <g>
      <Box at={[0.05, y0, TZ]} size={[1.2, y1 - y0, 0.05]} color={HINOKI} />
      <Texture plane="z" at={[0.05, y0, TZ + 0.051]} size={[1.2, y1 - y0]} pattern="slats" opacity={0.6} />
      {/* a hinoki shelf with two bottles */}
      <Box at={[0, y0 + 0.1, TZ + 1.32]} size={[0.17, 0.4, 0.035]} color={HINOKI} />
      <Cyl at={[0.08, y0 + 0.2, TZ + 1.355]} r={0.045} h={0.2} color="#F1ECE4" top="#D9D3C8" />
      <Cyl at={[0.09, y0 + 0.36, TZ + 1.355]} r={0.04} h={0.15} color={PAL.charcoal} />
      {/* mixer: a square plate and a lever */}
      <Box at={[0, yc + 0.14, TZ + 0.88]} size={[0.025, 0.26, 0.26]} color={CHROME} />
      <Box at={[0.025, yc + 0.255, TZ + 0.99]} size={[0.05, 0.04, 0.04]} color={shade(CHROME, -0.15)} />
      <Box at={[0.06, yc + 0.255, TZ + 1.0]} size={[0.15, 0.03, 0.025]} color={CHROME} />
      {/* riser, brackets, wall arm and rain head */}
      <Box at={[0.02, yc - 0.02, TZ + 1.0]} size={[0.04, 0.04, 1.58]} color={CHROME} />
      <Box at={[0, yc - 0.045, TZ + 1.3]} size={[0.07, 0.09, 0.05]} color={shade(CHROME, -0.08)} />
      <Box at={[0, yc - 0.045, TZ + 2.2]} size={[0.07, 0.09, 0.05]} color={shade(CHROME, -0.08)} />
      <Box at={[0.02, yc - 0.02, TZ + 2.54]} size={[0.38, 0.04, 0.04]} color={CHROME} />
      <Box at={[0.2, yc - 0.21, TZ + 2.49]} size={[0.42, 0.42, 0.045]} color={CHROME} />
      <Decal plane="z" at={[0.2, yc - 0.21, TZ + 2.536]} size={[0.42, 0.42]}>
        <rect className="decal-shape" x={0.03} y={0.03} width={0.36} height={0.36} fill="#FFFFFF" opacity={0.22} />
      </Decal>
      {/* the hand shower in its slider, its hose looping down to the mixer */}
      <path d={`M${hx0},${hy0} Q${cx},${cy} ${hx1},${hy1}`} fill="none" style={{ stroke: tint("#9C9993"), strokeWidth: 0.028, strokeLinecap: "round" }} />
      <Box at={[0.03, yc - 0.04, TZ + 1.66]} size={[0.06, 0.08, 0.06]} color={shade(CHROME, -0.08)} />
      <Box at={[0.07, yc - 0.022, TZ + 1.46]} size={[0.045, 0.045, 0.3]} color={CHROME} />
      <Cyl at={[0.095, yc, TZ + 1.76]} r={0.06} h={0.035} color={CHROME} top={shade(CHROME, 0.1)} />
    </g>
  );
}

export function Bath({ amb, env, lit }: RoomProps) {
  const steam = amb.dark > 0.4 || (amb.temp !== undefined && amb.temp < 10);
  return (
    <RoomLight env={env} center={[1.9, -7.5, TZ + 1.5]}>
      <g className="room" data-room="bath">
        <Face fill={SLATE} points={[[0, TY, TZ], [X1, TY, TZ], [X1, Y1, TZ], [0, Y1, TZ]]} />
        <Texture plane="z" at={[0, TY, TZ + 0.003]} size={[X1, Y1 - TY]} pattern="slate" />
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
