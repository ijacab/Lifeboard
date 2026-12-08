import type { ReactNode } from "react";
import type { Ambience } from "../data/environment";
import { skyPaint, sunProgress } from "../data/daylight";
import { mix, shade } from "../data/color";
import { Box, Decal, Face, useTint } from "../iso/primitives";
import { iso, type P3 } from "../iso/projection";
import { Blob, Cyl } from "./furniture";
import { EAVE, GD, GH, LAWN, PAL, RIDGE, RIDGE_Y, UD, UZ, W, WALL } from "./geometry";

/** The hillside block the cottage is built into: a lawn in front and a raised terrace behind. */
export const ISLAND = { x0: -3, x1: 15, front: 8, back: -6, bottom: -0.9 };

const OVERHANG = 0.6;
const PITCH = (RIDGE - EAVE) / (UD / 2);
const ROOF_LOW = EAVE - OVERHANG * PITCH;
const RX0 = -0.35;
const RX1 = W + 0.35;

const DAY_MS = 24 * 60 * 60 * 1000;
const HEAVY = ["cloudy", "fog", "drizzle", "rain", "snow", "storm"];

/** Sky arc in screen space: 0 rises at the left, 1 sets at the right. */
function arc(p: number): [number, number] {
  return [-9 + p * 26, -6.5 - Math.sin(Math.PI * p) * 8];
}

function seeded(i: number, salt: number): number {
  const v = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

/** Stars, sun or moon, clouds and the far hills. Drawn straight in screen space, behind everything. */
export function Backdrop({ amb }: { amb: Ambience }) {
  const paint = skyPaint(amb.phase, amb.sky);
  const t = amb.now.getTime();
  const showBody = !HEAVY.includes(amb.sky);
  const nightLen = DAY_MS - (amb.sunset - amb.sunrise);
  const sinceSunset = t >= amb.sunset ? t - amb.sunset : t - (amb.sunset - DAY_MS);
  const moonP = Math.min(1, Math.max(0, sinceSunset / nightLen));
  const [sx, sy] = arc(sunProgress(t, amb.sunrise, amb.sunset));
  const [mx, my] = arc(moonP);
  const night = amb.phase === "night" || amb.phase === "dusk";
  const sunColor = amb.phase === "golden" || amb.phase === "dawn" ? "#FFB86B" : "#FFE3A3";
  const cloudCount = { clear: 1, partly: 4, cloudy: 7, fog: 5, drizzle: 7, rain: 8, snow: 7, storm: 9 }[amb.sky];
  const cloudFill = amb.sky === "storm" ? mix("#6A6F86", "#262A44", amb.dark) : mix("#FFFFFF", "#434A6E", amb.dark * 1.05);

  return (
    <g className="backdrop" aria-hidden="true">
      {paint.stars &&
        Array.from({ length: 46 }, (_, i) => (
          <circle
            key={i}
            className="star"
            cx={-16 + seeded(i, 1) * 44}
            cy={-19 + seeded(i, 2) * 13}
            r={0.035 + seeded(i, 3) * 0.06}
            fill="#FFF6DA"
            style={{ animationDelay: `${(seeded(i, 4) * 4).toFixed(2)}s` }}
          />
        ))}
      {showBody && !night && amb.phase !== "night" && (
        <g>
          <circle cx={sx} cy={sy} r={2.2} fill={sunColor} opacity={0.18} />
          <circle cx={sx} cy={sy} r={1.05} fill={sunColor} />
        </g>
      )}
      {showBody && night && (
        <g>
          <circle cx={mx} cy={my} r={1.8} fill="#F4EBD0" opacity={0.08} />
          <circle cx={mx} cy={my} r={0.85} fill="#F4EBD0" />
          <circle cx={mx + 0.38} cy={my - 0.2} r={0.72} fill={paint.top} opacity={0.92} />
        </g>
      )}
      <path d="M-60,-1.5 Q-38,-7 -18,-3.2 T18,-4.5 T52,-2.2 T90,-3 V60 H-60 Z" fill={paint.hillFar} />
      <g fill={cloudFill} opacity={amb.sky === "fog" ? 0.7 : 0.92}>
        {Array.from({ length: cloudCount }, (_, i) => {
          const cx = -14 + seeded(i, 5) * 38;
          const cy = -16.5 + seeded(i, 6) * 7;
          const s = 0.8 + seeded(i, 7) * 0.9;
          return (
            <g key={i} className="cloud" style={{ animationDuration: `${50 + seeded(i, 8) * 50}s`, animationDelay: `${-seeded(i, 9) * 60}s` }}>
              <ellipse cx={cx} cy={cy} rx={2.2 * s} ry={0.75 * s} />
              <ellipse cx={cx - 0.9 * s} cy={cy - 0.35 * s} rx={1.1 * s} ry={0.8 * s} />
              <ellipse cx={cx + 0.6 * s} cy={cy - 0.55 * s} rx={1.3 * s} ry={1.0 * s} />
            </g>
          );
        })}
      </g>
      <path d="M-60,3.5 Q-36,-1.5 -14,1.8 T26,0.4 T64,2.6 V60 H-60 Z" fill={paint.hillNear} />
    </g>
  );
}

export function Tree({ at: [x, y, z], scale = 1, snow }: { at: P3; scale?: number; snow?: boolean }) {
  const h = 1.6 * scale;
  return (
    <g>
      <Box at={[x - 0.15 * scale, y - 0.15 * scale, z]} size={[0.3 * scale, 0.3 * scale, h]} color={PAL.walnut} />
      <Blob at={[x - 0.45 * scale, y + 0.3 * scale, z + h + 0.35 * scale]} r={0.95 * scale} color={shade(PAL.moss, -0.14)} />
      <Blob at={[x, y, z + h + 0.75 * scale]} r={1.15 * scale} color={PAL.moss} />
      <Blob at={[x + 0.4 * scale, y - 0.25 * scale, z + h + 1.3 * scale]} r={0.85 * scale} color={shade(PAL.moss, 0.12)} />
      {snow && (
        <>
          <Blob at={[x - 0.1 * scale, y, z + h + 1.45 * scale]} r={0.6 * scale} sy={0.4} color="#F4F6FA" />
          <Blob at={[x + 0.45 * scale, y - 0.25 * scale, z + h + 1.9 * scale]} r={0.45 * scale} sy={0.4} color="#F4F6FA" />
        </>
      )}
    </g>
  );
}

function Bush({ at, r = 0.7, flowers }: { at: P3; r?: number; flowers?: string }) {
  const [x, y, z] = at;
  return (
    <g>
      <Blob at={[x - r * 0.4, y, z + r * 0.55]} r={r * 0.8} color={shade(PAL.moss, -0.1)} />
      <Blob at={[x + r * 0.2, y, z + r * 0.75]} r={r} color={PAL.moss} />
      {flowers &&
        [0, 1, 2, 3].map((i) => <Blob key={i} at={[x - r * 0.5 + i * r * 0.35, y + 0.1, z + r * (0.9 + (i % 2) * 0.4)]} r={0.09} color={flowers} />)}
    </g>
  );
}

function StoneCourses({ x0, x1, z0, z1 }: { x0: number; x1: number; z0: number; z1: number }) {
  const tint = useTint();
  const rows = [];
  const h = 0.55;
  for (let r = 0, v = h; v < z1 - z0; r++, v += h) {
    rows.push(<line key={`h${r}`} x1={0} y1={v} x2={x1 - x0} y2={v} />);
    for (let u = (r % 2) * 0.6; u < x1 - x0; u += 1.2) rows.push(<line key={`v${r}-${u}`} x1={u} y1={v - h} x2={u} y2={v} />);
  }
  return (
    <Decal plane="y" at={[x0, 0, z1]}>
      <g stroke={tint(PAL.plum)} strokeWidth={0.03} opacity={0.22}>
        {rows}
      </g>
    </Decal>
  );
}

/** The terrace behind and the lawn in front, with what grows on them. */
export function Grounds({ amb }: { amb: Ambience }) {
  const { x0, x1, front, back, bottom } = ISLAND;
  const grass = amb.sky === "snow" ? "#E9EDF3" : shade(PAL.moss, 0.12);
  const snow = amb.sky === "snow";
  return (
    <g>
      <Box at={[x0, back, bottom]} size={[x1 - x0, -back, UZ - bottom]} color={PAL.stone} top={grass} right={shade(PAL.soil, -0.05)} />
      <StoneCourses x0={x0} x1={x1} z0={LAWN} z1={UZ} />
      <Tree at={[-2.1, -1.4, UZ]} scale={1.05} snow={snow} />
      <Tree at={[13.9, -4.7, UZ]} scale={1.25} snow={snow} />
      <Bush at={[14.2, -1.9, UZ]} r={0.75} flowers={PAL.rose} />
      <Bush at={[-1.4, -4.6, UZ]} r={0.6} />
      <Box at={[x0, 0, bottom]} size={[x1 - x0, front, LAWN - bottom]} color={PAL.soil} top={grass} right={shade(PAL.soil, -0.2)} />
    </g>
  );
}

/** Chimney, the back slope of the roof seen from inside, and its smoke. Drawn before the upper rooms. */
export function RoofBack({ amb }: { amb: Ambience }) {
  const tint = useTint();
  const top = RIDGE + 1.1;
  const [cx, cy] = iso([7.7, -4.1, top + 0.2]);
  const drift = amb.windDir === undefined ? 1 : Math.sin(((amb.windDir + 180) * Math.PI) / 180) >= 0 ? 1 : -1;
  const rafters = [];
  for (let x = 0.4; x < W; x += 0.9) {
    const [ax, ay] = iso([x, -UD - OVERHANG, ROOF_LOW]);
    const [bx, by] = iso([x, RIDGE_Y, RIDGE]);
    rafters.push(<line key={x} x1={ax} y1={ay} x2={bx} y2={by} />);
  }
  return (
    <g>
      <Box at={[7.3, -4.5, EAVE]} size={[0.8, 0.8, top - EAVE]} color={PAL.brick} />
      <Box at={[7.2, -4.6, top]} size={[1.0, 1.0, 0.18]} color={PAL.stone} />
      <g className="smoke" style={{ ["--drift" as string]: `${drift * 1.6}px` }} transform={`translate(${cx} ${cy})`} aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <circle key={i} r={0.35 + i * 0.05} fill={mix("#ECE8F0", "#5A5F7A", amb.dark)} style={{ animationDelay: `${i * 1.6}s` }} />
        ))}
      </g>
      <Face
        fill={shade(PAL.walnut, 0.12)}
        points={[[RX0, -UD - OVERHANG, ROOF_LOW], [RX1, -UD - OVERHANG, ROOF_LOW], [RX1, RIDGE_Y, RIDGE], [RX0, RIDGE_Y, RIDGE]]}
      />
      <g stroke={tint(shade(PAL.walnut, -0.25))} strokeWidth={0.1} opacity={0.7}>
        {rafters}
      </g>
    </g>
  );
}

/** Cut edges of the roof and the gable, the ridge beam and the weathervane. Drawn after the upper rooms. */
export function RoofFront({ amb }: { amb: Ambience }) {
  const tint = useTint();
  const T = 0.35;
  const vane: P3 = [1.0, RIDGE_Y, RIDGE + T];
  const [vx, vy] = iso(vane);
  const [tx, ty] = iso([vane[0], vane[1], vane[2] + 1.3]);
  const dir = (((amb.windDir ?? 225) % 360) * Math.PI) / 180;
  const d = (len: number): P3 => [vane[0] + Math.sin(dir) * len, vane[1] - Math.cos(dir) * len, vane[2] + 1.1];
  const [hx, hy] = iso(d(0.65));
  const [fx, fy] = iso(d(-0.6));
  const [nx, ny] = iso([vane[0], vane[1] - 0.45, vane[2] + 0.85]);
  const [ex, ey] = iso([vane[0] + 0.45, vane[1], vane[2] + 0.85]);
  const [sx, sy] = iso([vane[0], vane[1] + 0.45, vane[2] + 0.85]);
  const [wx, wy] = iso([vane[0] - 0.45, vane[1], vane[2] + 0.85]);
  return (
    <g>
      <Box at={[RX0, RIDGE_Y - 0.2, RIDGE - 0.35]} size={[RX1 - RX0, 0.4, 0.35]} color={PAL.walnut} />
      <Face fill={PAL.slate} points={[[RX0, RIDGE_Y, RIDGE], [RX1, RIDGE_Y, RIDGE], [RX1, RIDGE_Y, RIDGE + T], [RX0, RIDGE_Y, RIDGE + T]]} />
      <Face fill={shade(PAL.slate, -0.2)} points={[[RX1, -UD - OVERHANG, ROOF_LOW], [RX1, RIDGE_Y, RIDGE], [RX1, RIDGE_Y, RIDGE + T], [RX1, -UD - OVERHANG, ROOF_LOW + T]]} />
      {/* weathervane: the arrow points where the wind comes from */}
      <g className="vane" stroke={tint(PAL.iron)} strokeLinecap="round" aria-hidden="true">
        <line x1={vx} y1={vy} x2={tx} y2={ty} strokeWidth={0.07} />
        <line x1={nx} y1={ny} x2={sx} y2={sy} strokeWidth={0.04} />
        <line x1={ex} y1={ey} x2={wx} y2={wy} strokeWidth={0.04} />
        <text x={nx} y={ny - 0.08} fontSize={0.26} textAnchor="middle" fill={tint(PAL.iron)} stroke="none" className="chalk">
          N
        </text>
        <line x1={fx} y1={fy} x2={hx} y2={hy} strokeWidth={0.09} />
        <circle cx={hx} cy={hy} r={0.12} fill={tint(PAL.honey)} stroke="none" />
        <path d={`M${fx},${fy} l${(fx - hx) * 0.25},${-0.25} l0,0.5 Z`} fill={tint(PAL.iron)} strokeWidth={0.02} />
      </g>
    </g>
  );
}

/** Thickness of the walls where the cottage is cut open, and its plinth. */
export function UpperShell() {
  return (
    <g>
      <Box at={[-WALL, -UD, UZ]} size={[WALL, UD, EAVE - UZ]} color={PAL.plaster} />
      <Face fill={shade(PAL.plaster, 0.1)} points={[[-WALL, 0, EAVE], [0, 0, EAVE], [0, RIDGE_Y, RIDGE], [-WALL, RIDGE_Y, RIDGE]]} />
      <Face fill={shade(PAL.plaster, -0.12)} points={[[-WALL, 0, EAVE], [0, 0, EAVE], [0, 0, EAVE - 0.01], [-WALL, 0, EAVE - 0.01]]} />
    </g>
  );
}

export function GroundShell() {
  return (
    <g>
      <Box at={[-WALL, 0, LAWN]} size={[W + WALL, GD, -LAWN]} color={PAL.stone} />
      <Box at={[-WALL, 0, 0]} size={[WALL, GD, GH]} color={PAL.plaster} />
      <Box at={[0, -0.3, GH]} size={[W, 0.3, UZ - GH]} color={PAL.walnut} />
    </g>
  );
}

/** Railing along the terrace edge beside the nook. */
export function Railing() {
  const posts = [10.15, 12.0, 13.0, 14.0, 14.85];
  return (
    <g>
      {posts.map((x) => (
        <Box key={x} at={[x, 0.02, UZ]} size={[0.1, 0.1, 1.0]} color={PAL.walnut} />
      ))}
      <Box at={[12.0, 0.04, UZ + 0.9]} size={[2.95, 0.08, 0.08]} color={PAL.walnut} />
      <Box at={[12.0, 0.04, UZ + 0.5]} size={[2.95, 0.08, 0.06]} color={PAL.walnut} />
    </g>
  );
}

/** Stone steps up from the lawn to the terrace, then the front garden. */
export function FrontGarden({ amb }: { amb: Ambience }) {
  const steps: ReactNode[] = [];
  const n = 6;
  const rise = (UZ - LAWN) / n;
  const depth = 0.42;
  for (let i = n - 1; i >= 0; i--) {
    steps.push(<Box key={i} at={[10.55, depth * (n - 1 - i), LAWN]} size={[1.3, depth, rise * (i + 1)]} color={shade(PAL.stone, 0.06)} />);
  }
  const snow = amb.sky === "snow";
  const bed = (x: number, w: number, colors: string[]) => (
    <g>
      <Box at={[x, 6.0, LAWN]} size={[w, 0.7, 0.22]} color={PAL.soil} top={shade(PAL.soil, 0.1)} />
      {colors.map((c, i) => (
        <g key={i}>
          <Blob at={[x + 0.3 + i * (w - 0.6) / Math.max(1, colors.length - 1), 6.35, LAWN + 0.42]} r={0.2} color={PAL.moss} />
          <Blob at={[x + 0.3 + i * (w - 0.6) / Math.max(1, colors.length - 1), 6.35, LAWN + 0.6]} r={0.12} color={c} />
        </g>
      ))}
    </g>
  );
  const stone = (x: number, y: number) => (
    <Face key={`${x}-${y}`} fill={shade(PAL.stone, 0.2)} points={[[x, y, LAWN + 0.01], [x + 0.8, y, LAWN + 0.01], [x + 0.8, y + 0.55, LAWN + 0.01], [x, y + 0.55, LAWN + 0.01]]} />
  );
  return (
    <g>
      {steps}
      {stone(11.0, 2.75)}
      {stone(11.3, 3.55)}
      {stone(11.1, 4.35)}
      {stone(4.6, 5.85)}
      {stone(4.8, 6.65)}
      {stone(4.6, 7.35)}
      {bed(0.5, 3.6, [PAL.rose, PAL.honey, PAL.lilac, PAL.rose])}
      {bed(6.1, 3.4, [PAL.honey, PAL.cream, PAL.rose, PAL.honey])}
      <Bush at={[-2.2, 1.6, LAWN]} r={0.75} flowers={PAL.honey} />
      <Bush at={[-2.3, 4.6, LAWN]} r={0.6} />
      {/* letterbox */}
      <Box at={[-1.55, 6.75, LAWN]} size={[0.12, 0.12, 1.3]} color={PAL.walnut} />
      <Box at={[-1.85, 6.6, LAWN + 1.3]} size={[0.7, 0.42, 0.42]} color={PAL.rose} top={shade(PAL.rose, 0.2)} />
      <Box at={[-1.2, 6.75, LAWN + 1.5]} size={[0.04, 0.04, 0.45]} color={PAL.brick} />
      <Tree at={[14.3, 3.0, LAWN]} scale={1.15} snow={snow} />
      <Cyl at={[13.0, 6.6, LAWN]} r={0.3} h={0.45} color={PAL.stone} />
    </g>
  );
}
