import { memo } from "react";
import type { Ambience } from "../data/environment";
import { skyPaint, sunProgress, type SkyPaint } from "../data/daylight";
import { mix, shade } from "../data/color";
import { Box, Decal, Face, useTint } from "../iso/primitives";
import { iso, type P3 } from "../iso/projection";
import { Cushion, Cyl, Frustum, Plant } from "./furniture";
import { Bamboo, Texture } from "./detail";
import { CEIL, GD, GH, KITCHEN_X, LOFT_X, PAL, SLAB, TCEIL, TOWER, TY, TZ, UD, UZ, W, WALL } from "./geometry";

const DAY_MS = 24 * 60 * 60 * 1000;
const HEAVY = ["cloudy", "fog", "drizzle", "rain", "snow", "storm"];
/** Screen height of the horizon: level with the upper floor, since the flat is high up. */
const HORIZON = -3;
/** How far down the tower is drawn. Well past the bottom of any view. */
const DEPTH = 40;
/** Floor-to-floor height of the tower's other storeys. */
const STOREY = GH + SLAB;

/** Sky arc in screen space: 0 rises at the left, 1 sets at the right. */
function arc(p: number): [number, number] {
  return [-9 + p * 26, -7.5 - Math.sin(Math.PI * p) * 7.5];
}

export function seeded(i: number, salt: number): number {
  const v = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

interface Tower2D {
  x: number;
  w: number;
  top: number;
  mast?: number;
}

/** A row of towers across the view, as screen rects reaching down past the bottom. */
function skyline(salt: number, from: number, to: number, w0: number, w1: number, t0: number, t1: number, gap: number, masts = 0): Tower2D[] {
  const out: Tower2D[] = [];
  let x = from;
  let i = 0;
  while (x < to) {
    const w = w0 + seeded(i, salt) * (w1 - w0);
    const tall = seeded(i, salt + 1);
    const top = t1 - Math.pow(tall, 1.6) * (t1 - t0);
    out.push({ x, w, top, mast: tall > 1 - masts ? 0.6 + seeded(i, salt + 2) * 1.2 : undefined });
    x += w + gap * seeded(i, salt + 3);
    i++;
  }
  return out;
}

const FAR = skyline(11, -34, 44, 0.5, 1.3, -4.6, -2.4, 0.15);
const MID = skyline(23, -34, 44, 1.0, 2.2, -4.2, 0.8, 0.9, 0.12);
const NEAR = [
  ...skyline(37, -36, -5.5, 2.4, 4.2, -1.5, 5.5, 1.6, 0.25),
  ...skyline(41, 15.5, 46, 2.4, 4.2, -2.5, 4.5, 1.6, 0.25),
];

function towersPath(ts: Tower2D[]): string {
  return ts
    .map((t) => {
      const step = t.w > 1.6 ? `H${(t.x + t.w * 0.2).toFixed(2)} V${(t.top - 0.35).toFixed(2)} H${(t.x + t.w * 0.8).toFixed(2)} V${t.top.toFixed(2)} ` : "";
      return `M${t.x.toFixed(2)},60 V${t.top.toFixed(2)} ${step}H${(t.x + t.w).toFixed(2)} V60 Z`;
    })
    .join(" ");
}

const FAR_D = towersPath(FAR);
const MID_D = towersPath(MID);
const NEAR_D = towersPath(NEAR);

/** Window patterns for the city: lit ones for night, glass bands for day. Screen units. */
function CityDefs({ paint }: { paint: SkyPaint }) {
  const warm = "#FFD58C";
  const cool = "#CFE3FF";
  const lit = (w: number, h: number, id: string, seed: number) => {
    const cells = [];
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        const r = seeded(i * 4 + j, seed);
        if (r < 0.42) cells.push(<rect key={`${i}${j}`} x={(i * w) / 4 + w * 0.06} y={(j * h) / 4 + h * 0.07} width={w * 0.14} height={h * 0.12} fill={r < 0.08 ? cool : warm} opacity={0.55 + r} />);
      }
    return (
      <pattern id={id} width={w} height={h} patternUnits="userSpaceOnUse">
        {cells}
      </pattern>
    );
  };
  return (
    <defs>
      {lit(0.9, 1.2, "city-lit-far", 3)}
      {lit(1.5, 2.0, "city-lit-mid", 5)}
      {lit(2.6, 3.4, "city-lit-near", 7)}
      <pattern id="city-glass" width={0.4} height={0.5} patternUnits="userSpaceOnUse">
        <rect y={0.1} width={0.4} height={0.26} fill="#FFFFFF" opacity={0.07} />
      </pattern>
      <linearGradient id="city-haze" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={paint.bottom} stopOpacity={0} />
        <stop offset="0.3" stopColor={paint.bottom} stopOpacity={0.6} />
        <stop offset="1" stopColor={paint.bottom} stopOpacity={0} />
      </linearGradient>
    </defs>
  );
}

function CityLayer({ d, color, lights, pattern, beacons }: { d: string; color: string; lights: number; pattern: string; beacons?: Tower2D[] }) {
  return (
    <g>
      <path d={d} fill={color} />
      {lights > 0.02 ? <path d={d} fill={`url(#${pattern})`} opacity={lights} /> : <path d={d} fill="url(#city-glass)" />}
      {beacons?.map((t, i) => (
        <g key={i}>
          <line x1={t.x + t.w / 2} y1={t.top} x2={t.x + t.w / 2} y2={t.top - t.mast!} stroke={color} strokeWidth={0.07} />
          {lights > 0.2 && <circle className="beacon" cx={t.x + t.w / 2} cy={t.top - t.mast!} r={0.09} fill="#FF5A4E" style={{ animationDelay: `${(i * 0.37) % 2}s` }} />}
        </g>
      ))}
    </g>
  );
}

/** Sky, sun or moon, clouds, the mountains and the city. Drawn straight in screen space, behind everything. */
export const Backdrop = memo(function Backdrop({ amb }: { amb: Ambience }) {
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
  const snowCap = amb.sky === "snow" ? "#E9EEF6" : mix("#DCE3EE", "#5A6488", amb.dark);
  const H = HORIZON;

  return (
    <g className="backdrop" aria-hidden="true">
      <CityDefs paint={paint} />
      {paint.stars &&
        Array.from({ length: 46 }, (_, i) => (
          <circle
            key={i}
            className={i % 5 === 0 ? "star twinkle" : "star"}
            cx={-16 + seeded(i, 1) * 44}
            cy={-19 + seeded(i, 2) * 13}
            r={0.035 + seeded(i, 3) * 0.06}
            fill="#FFF6DA"
            style={i % 5 === 0 ? { animationDelay: i % 2 ? "-1.5s" : "0s" } : undefined}
          />
        ))}
      {showBody && !night && (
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
      {/* two mountain ridges on the horizon, the far one with snow on its peaks */}
      <path
        d={`M-40,${H + 1} L-24,${H - 2.6} L-19,${H - 1.4} L-12,${H - 4.4} L-6,${H - 1.8} L0,${H - 3.2} L7,${H - 1.2} L14,${H - 5.2} L20,${H - 2.4} L27,${H - 3.6} L36,${H - 1.2} L50,${H - 2.5} V${H + 4} H-40 Z`}
        fill={mix(paint.mountain, paint.bottom, 0.3)}
      />
      <path d={`M-13.1,${H - 3.6} L-12,${H - 4.4} L-10.7,${H - 3.5} L-11.6,${H - 3.7} Z M12.8,${H - 4.3} L14,${H - 5.2} L15.4,${H - 4.2} L14.3,${H - 4.4} Z`} fill={snowCap} opacity={0.8} />
      <path
        d={`M-40,${H + 1.5} Q-30,${H - 1.6} -20,${H + 0.2} T0,${H - 0.6} Q9,${H - 2.6} 17,${H - 0.2} T40,${H - 0.4} V${H + 4} H-40 Z`}
        fill={paint.mountain}
      />
      <g fill={cloudFill} opacity={amb.sky === "fog" ? 0.7 : 0.92}>
        {Array.from({ length: cloudCount }, (_, i) => {
          const cx = -14 + seeded(i, 5) * 38;
          const cy = -17 + seeded(i, 6) * 7;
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
      <CityLayer d={FAR_D} color={paint.cityFar} lights={paint.lights * 0.8} pattern="city-lit-far" />
      <rect x={-60} y={H - 1.2} width={120} height={5} fill="url(#city-haze)" />
      <CityLayer d={MID_D} color={mix(paint.cityFar, paint.cityNear, 0.5)} lights={paint.lights * 0.9} pattern="city-lit-mid" beacons={MID.filter((m) => m.mast)} />
      <CityLayer d={NEAR_D} color={paint.cityNear} lights={paint.lights} pattern="city-lit-near" beacons={NEAR.filter((m) => m.mast)} />
      {amb.sky === "fog" && <rect x={-60} y={H - 6} width={120} height={70} fill={mix("#DCDDE6", "#4A5072", amb.dark)} opacity={0.55} />}
    </g>
  );
});

/** The face of the tower: concrete floor bands and glazing, storey after storey, in decal units. */
function Facade({ w, h, lights, seed }: { w: number; h: number; lights: number; seed: number }) {
  const bay = 2.4;
  const lit = [];
  if (lights > 0.02)
    for (let k = 0; k * STOREY < h; k++)
      for (let i = 0; (i + 1) * bay <= w + 0.01; i++) {
        const r = seeded(k * 31 + i, seed);
        if (r < 0.3) lit.push(<rect key={`${k}-${i}`} x={i * bay + 0.2} y={k * STOREY + 0.75} width={bay - 0.4} height={STOREY - 1.2} fill={r < 0.05 ? "#CFE3FF" : "#FFD08A"} opacity={lights * (0.45 + r)} />);
      }
  return (
    <g className="decal-shape">
      <rect width={w} height={h} fill="url(#facade)" />
      {lit}
    </g>
  );
}

/** Everything of the tower around the flat: the storeys below, the terrace plinth and the lower terrace. */
export function TowerBody({ amb }: { amb: Ambience }) {
  const paint = skyPaint(amb.phase, amb.sky);
  const { x0, x1, y0 } = TOWER;
  const conc = PAL.concrete;
  return (
    <g>
      {/* front and right faces, down out of sight */}
      <Face fill={conc} points={[[x0, GD, -DEPTH], [x1, GD, -DEPTH], [x1, GD, 0], [x0, GD, 0]]} />
      <Decal plane="y" at={[x0, GD, -SLAB]} size={[x1 - x0, DEPTH]}>
        <Facade w={x1 - x0} h={DEPTH} lights={paint.lights} seed={2} />
      </Decal>
      <Face fill={shade(conc, -0.18)} points={[[x1, y0, -DEPTH], [x1, GD, -DEPTH], [x1, GD, 0], [x1, 0, 0], [x1, 0, UZ], [x1, -UD, UZ], [x1, -UD, TZ], [x1, y0, TZ]]} />
      <Decal plane="x" at={[x1, GD, -SLAB]} size={[GD - y0, DEPTH]}>
        <Facade w={GD - y0} h={DEPTH} lights={paint.lights} seed={4} />
      </Decal>
      {/* the storeys beside the flat, behind the sky terrace and below the roof deck */}
      <Decal plane="x" at={[x1, -UD, TZ - SLAB]} size={[-UD - y0, 2 * STOREY]}>
        <Facade w={-UD - y0} h={2 * STOREY} lights={paint.lights} seed={6} />
      </Decal>
      <Decal plane="x" at={[x1, 0, UZ - SLAB]} size={[UD, STOREY]}>
        <Facade w={UD} h={STOREY} lights={paint.lights} seed={8} />
      </Decal>
      {/* the plinth under the sky terrace, seen above the lower terrace */}
      <Face fill={shade(conc, 0.04)} points={[[W, 0, 0], [x1, 0, 0], [x1, 0, UZ], [W, 0, UZ]]} />
      <Decal plane="y" at={[W, 0, UZ - SLAB]} size={[x1 - W, GH]}>
        <PlinthGlazing w={x1 - W} lights={paint.lights} />
      </Decal>
      <Box at={[W, -0.05, UZ - SLAB]} size={[x1 - W, 0.08, SLAB]} color={shade(conc, 0.1)} />
      {/* depth haze over the storeys below */}
      <Decal plane="y" at={[x0, GD + 0.01, -3]} size={[x1 - x0, DEPTH - 3]}>
        <rect className="decal-shape" width={x1 - x0} height={DEPTH - 3} fill="url(#tower-fade)" />
      </Decal>
      <Decal plane="x" at={[x1 + 0.01, GD, -3]} size={[GD - y0, DEPTH - 3]}>
        <rect className="decal-shape" width={GD - y0} height={DEPTH - 3} fill="url(#tower-fade)" />
      </Decal>
      <defs>
        <linearGradient id="tower-fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={paint.cityFar} stopOpacity={0} />
          <stop offset="0.35" stopColor={paint.cityFar} stopOpacity={0.55} />
          <stop offset="1" stopColor={paint.cityFar} stopOpacity={0.95} />
        </linearGradient>
      </defs>
      <LowerTerrace />
    </g>
  );
}

/** Floor-to-ceiling glazing with a sliding door, on the plinth wall behind the lower terrace. */
function PlinthGlazing({ w, lights }: { w: number; lights: number }) {
  const tint = useTint();
  const frames = [];
  for (let u = 0.3; u < w - 0.2; u += 1.1) frames.push(u);
  return (
    <g>
      <rect x={0.2} y={0.35} width={w - 0.4} height={GH - 0.5} fill={tint("#2B3442")} />
      <rect x={0.2} y={0.35} width={w - 0.4} height={GH - 0.5} fill="#FFD08A" opacity={lights * 0.35} />
      <path className="decal-shape" d={`M0.6,${GH - 0.2} L1.8,0.4 L2.3,0.4 L1.1,${GH - 0.2} Z`} fill="#fff" opacity={0.07} />
      {frames.map((u) => (
        <rect key={u} x={u} y={0.35} width={0.05} height={GH - 0.5} fill={tint(PAL.charcoal)} />
      ))}
      <rect x={0.2} y={0.35} width={w - 0.4} height={GH - 0.5} fill="none" stroke={tint(PAL.charcoal)} strokeWidth={0.08} className="decal-shape" />
    </g>
  );
}

/** A glass balustrade along one edge, with a slim top rail. `axis` is the direction it runs. */
export function GlassRail({ from, len, axis, h = 1.1 }: { from: P3; len: number; axis: "x" | "y"; h?: number }) {
  const [x, y, z] = from;
  const end: P3 = axis === "x" ? [x + len, y, z] : [x, y + len, z];
  const pts: P3[] = [from, end, [end[0], end[1], z + h], [x, y, z + h]];
  const n = Math.max(1, Math.round(Math.abs(len) / 1.4));
  const posts = Array.from({ length: n + 1 }, (_, i) => (len * i) / n).map((t) => (t === len ? t - Math.sign(len) * 0.05 : t));
  return (
    <g>
      <Face raw fill="#BFD9E3" points={pts} opacity={0.22} className="soft" />
      <Face raw fill="#FFFFFF" points={[[x, y, z + h * 0.55], [end[0], end[1], z + h * 0.55], [end[0], end[1], z + h * 0.62], [x, y, z + h * 0.62]]} opacity={0.12} className="soft" />
      <Box at={axis === "x" ? [x, y - 0.04, z] : [x - 0.04, y, z]} size={axis === "x" ? [len, 0.08, 0.08] : [0.08, len, 0.08]} color={PAL.charcoal} />
      {/* slim posts holding the panes, then the handrail on top */}
      {posts.map((t) => (
        <Box key={t} at={axis === "x" ? [x + t - 0.025, y - 0.025, z + 0.08] : [x - 0.025, y + t - 0.025, z + 0.08]} size={[0.05, 0.05, h - 0.08]} color={PAL.charcoal} />
      ))}
      <Box at={axis === "x" ? [x, y - 0.045, z + h] : [x - 0.045, y, z + h]} size={axis === "x" ? [len, 0.09, 0.05] : [0.09, len, 0.05]} color="#9C9A97" top="#D9D6D0" />
    </g>
  );
}

/** A low teak lounge chair with thick outdoor cushions, its back to the plinth wall. */
function LoungeChair({ at: [x, y, z] }: { at: P3 }) {
  const teak = "#9A6B45";
  const s = 1.05;
  return (
    <g>
      <Box at={[x, y, z]} size={[s, 0.12, 0.95]} color={shade(teak, -0.05)} />
      <Box at={[x, y, z]} size={[0.1, s, 0.32]} color={teak} />
      <Box at={[x - 0.02, y, z + 0.32]} size={[0.14, s, 0.05]} color={shade(teak, 0.1)} />
      <Box at={[x + 0.1, y + 0.12, z + 0.16]} size={[s - 0.2, s - 0.12, 0.08]} color={shade(teak, 0.05)} />
      <Cushion at={[x + 0.12, y + 0.12, z + 0.68]} size={[s - 0.24, 0.22, 0.5]} color="#E6DED2" />
      <Cushion at={[x + 0.1, y + 0.14, z + 0.24]} size={[s - 0.2, s - 0.16, 0.18]} color="#E6DED2" />
      <Cushion at={[x + 0.3, y + 0.32, z + 0.42]} size={[0.42, 0.14, 0.34]} color={PAL.terracotta} crease />
      <Box at={[x + s - 0.1, y, z]} size={[0.1, s, 0.32]} color={teak} />
      <Box at={[x + s - 0.12, y, z + 0.32]} size={[0.14, s, 0.05]} color={shade(teak, 0.1)} />
    </g>
  );
}

/** The terrace beside the living room, one storey down from the sky terrace. */
function LowerTerrace() {
  const { x1 } = TOWER;
  const z = 0.02;
  return (
    <g>
      <Face fill={PAL.ash} points={[[W, 0, z], [x1, 0, z], [x1, GD, z], [W, GD, z]]} />
      <Decal plane="z" at={[W, 0, z]} size={[x1 - W, GD]}>
        <DeckLines w={x1 - W} d={GD} />
      </Decal>
      <Box at={[W + 0.3, 0.2, z]} size={[3.6, 0.7, 0.55]} color={PAL.concrete} />
      <Bamboo at={[W + 0.9, 0.55, z + 0.55]} h={2.6} seed={3} />
      <Bamboo at={[W + 2.5, 0.55, z + 0.55]} h={3.1} seed={5} />
      <Plant at={[x1 - 0.7, 0.7, z]} scale={0.95} pot={PAL.terracotta} />
      <LoungeChair at={[W + 1.6, 2.3, z]} />
      {/* a glazed ceramic garden stool, used as a side table */}
      <Frustum at={[W + 2.95, 3.0, z]} r0={0.26} r1={0.3} h={0.5} color="#5F8C8A" />
      <Cyl at={[W + 2.95, 3.0, z + 0.5]} r={0.07} h={0.1} color="#EDE6DA" />
      <GlassRail from={[x1, 0, z]} len={GD} axis="y" />
      <GlassRail from={[W, GD, z]} len={x1 - W} axis="x" />
    </g>
  );
}

function DeckLines({ w, d }: { w: number; d: number }) {
  const tint = useTint();
  const lines = [];
  for (let u = 0.32; u < w; u += 0.32) lines.push(<line key={u} x1={u} y1={0} x2={u} y2={d} />);
  return (
    <g className="decal-shape" stroke={tint(shade(PAL.ash, -0.35))} strokeWidth={0.025} opacity={0.7}>
      {lines}
    </g>
  );
}

/** The cut through the roof slab over the upper floor, the parapet, and what stands on the roof. */
export function Rooftop() {
  const conc = PAL.concrete;
  return (
    <g>
      <Box at={[-WALL, TY - WALL, TCEIL]} size={[W + WALL, WALL + 0.25, SLAB + 0.1]} color={conc} top={shade(conc, 0.12)} />
      <Box at={[-WALL, TY - WALL, TCEIL + SLAB + 0.1]} size={[W + WALL, 0.2, 0.45]} color={shade(conc, 0.06)} />
    </g>
  );
}

/**
 * The roof beside the bedroom, over the building behind the sky terrace: gravel, a path of
 * pavers, the lift's plant room and an aerial mast with its warning light.
 */
export function RoofDeck({ amb }: { amb: Ambience }) {
  const paint = skyPaint(amb.phase, amb.sky);
  const { x1, y0 } = TOWER;
  const z = TZ + 0.01;
  const conc = PAL.concrete;
  return (
    <g>
      <Face fill="#BDB8B1" points={[[W, y0, z], [x1, y0, z], [x1, -UD, z], [W, -UD, z]]} />
      <Texture plane="z" at={[W, y0, z + 0.003]} size={[x1 - W, -UD - y0]} pattern="gravel" opacity={0.4} />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <Box key={i} at={[W + 0.35 + i * 0.72, -6.3, z]} size={[0.6, 0.6, 0.04]} color={shade(conc, 0.1)} />
      ))}
      {/* the lift's plant room, with a louvred vent */}
      <Box at={[11.6, y0 + 0.1, z]} size={[2.6, 2.1, 1.7]} color={shade(conc, 0.02)} top={shade(conc, 0.14)} />
      <Decal plane="y" at={[12.0, y0 + 2.21, z + 1.35]} size={[1.0, 0.9]}>
        <rect width={1.0} height={0.9} fill={PAL.charcoal} opacity={0.75} />
        {[0.12, 0.27, 0.42, 0.57, 0.72].map((v) => (
          <rect key={v} x={0.05} y={v} width={0.9} height={0.06} fill="#fff" opacity={0.18} />
        ))}
      </Decal>
      <Decal plane="x" at={[14.2, y0 + 1.7, z + 1.3]} size={[1.2, 1.1]}>
        <rect width={1.2} height={1.1} fill={PAL.charcoal} opacity={0.55} />
      </Decal>
      {/* an aerial mast with its warning light */}
      <Cyl at={[13.9, y0 + 0.5, z + 1.7]} r={0.06} h={2.6} color={PAL.charcoal} />
      {paint.lights > 0.2 && <Beacon at={[13.9, y0 + 0.5, z + 4.35]} />}
      <GlassRail from={[x1, y0, z]} len={-UD - y0} axis="y" />
      <GlassRail from={[W + 0.05, -UD + 0.02, z]} len={x1 - W - 0.05} axis="x" />
    </g>
  );
}

function Beacon({ at }: { at: P3 }) {
  const [x, y] = iso(at);
  return <circle className="beacon" cx={x} cy={y} r={0.1} fill="#FF5A4E" />;
}

/**
 * The top storey's shell: the slab it stands on (also the roof over the floor below), and its back
 * and left walls. Drawn before the top rooms.
 */
export function TopShell() {
  const conc = PAL.concrete;
  return (
    <g>
      <Box at={[-WALL, TY - WALL, CEIL]} size={[TOWER.x1 + WALL, -UD - TY + WALL, SLAB]} color={conc} top={shade(conc, 0.1)} />
      <Box at={[-WALL, TY - WALL, TZ]} size={[W + WALL, WALL, TCEIL - TZ]} color={PAL.white} />
      <Box at={[-WALL, TY, TZ]} size={[WALL, -UD - TY, TCEIL - TZ]} color={PAL.white} />
    </g>
  );
}

/**
 * The building behind the upper floor, under the top storey: its face is the back wall of the
 * balcony (with a frosted window onto the stair hall) and of the sky terrace.
 */
export function BackVolume({ amb }: { amb: Ambience }) {
  const paint = skyPaint(amb.phase, amb.sky);
  const conc = shade(PAL.concrete, 0.06);
  const y = -UD;
  const h = CEIL - UZ;
  return (
    <g>
      <Face fill={conc} points={[[-WALL, y, UZ], [LOFT_X, y, UZ], [LOFT_X, y, CEIL], [-WALL, y, CEIL]]} />
      <Decal plane="y" at={[-WALL, y + 0.005, CEIL]} size={[LOFT_X + WALL, h]}>
        <BoardForm w={LOFT_X + WALL} h={h} />
        <HallWindow x={2.2} y={0.55} w={2.2} h={1.55} lights={paint.lights} />
      </Decal>
      <Face fill={conc} points={[[W, y, UZ], [TOWER.x1, y, UZ], [TOWER.x1, y, CEIL], [W, y, CEIL]]} />
      <Decal plane="y" at={[W, y + 0.005, CEIL]} size={[TOWER.x1 - W, h]}>
        <BoardForm w={TOWER.x1 - W} h={h} />
        <HallWindow x={1.3} y={0.55} w={2.4} h={1.2} lights={paint.lights * 0.7} />
      </Decal>
    </g>
  );
}

/** Board-marked concrete: faint horizontal formwork lines and tie holes, in decal units. */
function BoardForm({ w, h }: { w: number; h: number }) {
  const lines = [];
  for (let v = 0.45; v < h; v += 0.45) lines.push(<rect key={v} y={v} width={w} height={0.018} fill="#000" opacity={0.07} />);
  const ties = [];
  for (let v = 0.9; v < h - 0.2; v += 1.35) for (let u = 0.6; u < w; u += 1.2) ties.push(<circle key={`${u}-${v}`} cx={u} cy={v} r={0.025} fill="#000" opacity={0.18} />);
  return (
    <g className="decal-shape">
      {lines}
      {ties}
    </g>
  );
}

/** A frosted window onto a lit stair hall, in a thin dark frame. */
function HallWindow({ x, y, w, h, lights }: { x: number; y: number; w: number; h: number; lights: number }) {
  const tint = useTint();
  return (
    <g>
      <rect x={x - 0.06} y={y - 0.06} width={w + 0.12} height={h + 0.12} fill={tint(PAL.charcoal)} />
      <rect x={x} y={y} width={w} height={h} fill={tint("#C9D3D8")} />
      <rect x={x} y={y} width={w} height={h} fill="#FFE2A8" opacity={lights * 0.65} className="decal-shape" />
      <rect x={x + w / 2 - 0.025} y={y} width={0.05} height={h} fill={tint(PAL.charcoal)} />
      <path className="decal-shape" d={`M${x + 0.15},${y + h} L${x + 0.6},${y} L${x + 0.8},${y} L${x + 0.35},${y + h} Z`} fill="#fff" opacity={0.12} />
      <rect x={x - 0.1} y={y + h + 0.06} width={w + 0.2} height={0.07} fill={tint(shade(PAL.concrete, 0.15))} />
    </g>
  );
}

/** Wall thickness and slabs where the flat is cut open, upstairs. Drawn before the upper rooms. */
export function UpperShell() {
  const conc = PAL.concrete;
  return (
    <g>
      {/* the slab the upper floor stands on, and the study's back wall */}
      <Box at={[-WALL, -UD - WALL, GH]} size={[TOWER.x1 + WALL, UD + WALL, SLAB]} color={conc} top={shade(conc, 0.1)} />
      <Box at={[LOFT_X, -UD - WALL, UZ]} size={[W - LOFT_X, WALL, CEIL - UZ]} color={PAL.white} />
      {/* a corner column at the balcony's back, carrying the thermometer */}
      <Box at={[-WALL, -UD, UZ]} size={[0.5, 0.2, CEIL - UZ]} color={PAL.concrete} />
    </g>
  );
}

/** Slab edges and the window wall's frame downstairs. Drawn before the lower rooms. */
export function GroundShell() {
  const conc = PAL.concrete;
  return (
    <g>
      <Box at={[-WALL, 0, -SLAB]} size={[W + WALL, GD, SLAB]} color={conc} top={shade(conc, 0.1)} />
      <Box at={[-WALL, 0, 0]} size={[WALL, GD, GH]} color={PAL.white} />
      <Box at={[KITCHEN_X - 0.05, 0, GH - 0.3]} size={[0.1, 0.06, 0.3]} color={PAL.white} />
    </g>
  );
}
