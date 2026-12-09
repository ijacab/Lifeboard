import { memo } from "react";
import type { Ambience } from "../data/environment";
import { skyPaint, sunProgress, type SkyPaint } from "../data/daylight";
import { mix, shade } from "../data/color";
import { Box, Decal, Face, useTint } from "../iso/primitives";
import { iso, type P3 } from "../iso/projection";
import { Cushion, Cyl, FloorShadow, Frustum, Pillow, Plant } from "./furniture";
import { Bamboo, SnowCover, Texture } from "./detail";
import { seeded } from "./seeded";
import { BAY, BED_CEIL, GD, GH, KITCHEN_X, LOFT_X, PAL, SLAB, TERRACE_TOP, TOWER, UD, UZ, W, WALL, mastBase, studyRoofFrom, studyTop } from "./geometry";
import type { RoomId } from "../data/types";

/** Which rooms have been bought: the rest are bare roof. */
export type Built = Record<RoomId, boolean>;

const DAY_MS = 24 * 60 * 60 * 1000;
const HEAVY = ["cloudy", "fog", "drizzle", "rain", "snow", "storm"];
/** Screen height of the horizon: level with the upper floor, since the flat is high up. */
const HORIZON = -3;
/** How far down the tower is drawn. Well past the bottom of any view. */
const DEPTH = 40;
/** Floor-to-floor height of the tower's other storeys. */
const STOREY = GH + SLAB;
/** The study's ceiling where it meets its own left wall, before there's a bedroom beside it. */
const CEIL_AT_STEP = studyTop(LOFT_X - WALL);

/** Sky arc in screen space: rises low on the left, tops out in the open sky left of the tower at midday, and sets behind the city before it reaches the building. */
function arc(p: number): [number, number] {
  const lift = Math.sin(Math.PI * p);
  return [-11 + p * 8.5 + lift * 2.7, -4.2 - lift * 6.9];
}

const f2 = (v: number) => v.toFixed(2);

/* ---------- city ---------- */

interface Tower2D {
  x: number;
  w: number;
  top: number;
  mast?: number;
  /** Crown: 0 flat with a plant room, 1 set back, 2 slanted, 3 spire, 4 plain. */
  crown: number;
  /** Which of two tones the tower is clad in. */
  tone: number;
}

/** A row of towers across the view, as screen rects reaching down past the bottom. */
function skyline(salt: number, from: number, to: number, w0: number, w1: number, t0: number, t1: number, gap: number, masts = 0, spires = 0): Tower2D[] {
  const out: Tower2D[] = [];
  let x = from;
  let i = 0;
  while (x < to) {
    const w = w0 + seeded(i, salt) * (w1 - w0);
    const tall = seeded(i, salt + 1);
    const top = t1 - Math.pow(tall, 1.6) * (t1 - t0);
    const c = seeded(i, salt + 4);
    const crown = tall > 0.72 && c < spires ? 3 : c < 0.3 ? 0 : c < 0.58 ? 1 : c < 0.72 ? 2 : 4;
    out.push({ x, w, top, crown, tone: seeded(i, salt + 5) < 0.45 ? 1 : 0, mast: crown !== 3 && tall > 1 - masts ? 0.6 + seeded(i, salt + 2) * 1.2 : undefined });
    x += w + gap * seeded(i, salt + 3);
    i++;
  }
  return out;
}

const FAR = skyline(11, -34, 44, 0.5, 1.3, -4.6, -2.4, 0.15);
const MID = skyline(23, -34, 44, 1.0, 2.2, -4.2, 0.8, 0.9, 0.12, 0.3);
const NEAR = [
  ...skyline(37, -36, -5.5, 2.4, 4.2, -1.2, 5.5, 1.6, 0.25, 0.25),
  ...skyline(41, 15.5, 46, 2.4, 4.2, -2.2, 4.5, 1.6, 0.25, 0.25),
];

/** A tower's outline, crown included. */
function outline(t: Tower2D): string {
  const { x, w, top } = t;
  const r = x + w;
  switch (t.crown) {
    case 0:
      return w > 0.9 ? `M${f2(x)},60 V${f2(top)} H${f2(x + w * 0.14)} V${f2(top - 0.32)} H${f2(x + w * 0.46)} V${f2(top)} H${f2(r)} V60 Z` : `M${f2(x)},60 V${f2(top)} H${f2(r)} V60 Z`;
    case 1: {
      const h = 0.35 + w * 0.15;
      return `M${f2(x)},60 V${f2(top)} H${f2(x + w * 0.16)} V${f2(top - h)} H${f2(x + w * 0.84)} V${f2(top)} H${f2(r)} V60 Z`;
    }
    case 2:
      return `M${f2(x)},60 V${f2(top - w * 0.35)} L${f2(r)},${f2(top)} V60 Z`;
    case 3: {
      const h = 0.5 + w * 0.2;
      return `M${f2(x)},60 V${f2(top)} H${f2(x + w * 0.2)} V${f2(top - h)} H${f2(x + w * 0.38)} L${f2(x + w * 0.5)},${f2(top - h - 1.4 - w * 0.3)} L${f2(x + w * 0.62)},${f2(top - h)} H${f2(x + w * 0.8)} V${f2(top)} H${f2(r)} V60 Z`;
    }
    default:
      return `M${f2(x)},60 V${f2(top)} H${f2(r)} V60 Z`;
  }
}

/** The face turned from the sun: a strip down the right of each tower and of its crown. */
function sidePath(t: Tower2D, k: number): string {
  const { x, w, top } = t;
  const r = x + w;
  const s = r - w * k;
  const body = t.crown === 2 ? `M${f2(s)},60 V${f2(top - w * 0.35 * k)} L${f2(r)},${f2(top)} V60 Z` : `M${f2(s)},60 V${f2(top)} H${f2(r)} V60 Z`;
  if (t.crown === 1) {
    const h = 0.35 + w * 0.15;
    return body + ` M${f2(x + w * (0.84 - k * 0.7))},${f2(top)} V${f2(top - h)} H${f2(x + w * 0.84)} V${f2(top)} Z`;
  }
  if (t.crown === 3) {
    const h = 0.5 + w * 0.2;
    return body + ` M${f2(x + w * 0.62)},${f2(top)} V${f2(top - h)} H${f2(x + w * 0.8)} V${f2(top)} Z M${f2(x + w * 0.5)},${f2(top - h - 1.4 - w * 0.3)} L${f2(x + w * 0.62)},${f2(top - h)} H${f2(x + w * 0.5)} Z`;
  }
  return body;
}

interface CityPaths {
  all: string;
  tones: [string, string];
  side: string;
}

function cityPaths(ts: Tower2D[], k: number): CityPaths {
  const o = ts.map(outline);
  return {
    all: o.join(" "),
    tones: [o.filter((_, i) => ts[i].tone === 0).join(" "), o.filter((_, i) => ts[i].tone === 1).join(" ")],
    side: ts.map((t) => sidePath(t, k)).join(" "),
  };
}

const FAR_P = cityPaths(FAR, 0.3);
const MID_P = cityPaths(MID, 0.3);
const NEAR_P = cityPaths(NEAR, 0.26);

/** Window patterns for the city: lit ones for night, mullioned glass for day. Screen units. */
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
  const glass = (id: string, w: number, h: number, o: number) => (
    <pattern id={id} width={w} height={h} patternUnits="userSpaceOnUse">
      <rect width={w * 0.07} height={h} fill="#FFFFFF" opacity={o} />
      <rect width={w} height={h * 0.05} fill="#FFFFFF" opacity={o * 0.35} />
    </pattern>
  );
  return (
    <defs>
      {lit(0.9, 1.2, "city-lit-far", 3)}
      {lit(1.5, 2.0, "city-lit-mid", 5)}
      {lit(2.6, 3.4, "city-lit-near", 7)}
      {glass("city-glass", 0.46, 0.62, 0.16)}
      {glass("city-glass-s", 0.3, 0.4, 0.12)}
      <pattern id="city-sheen" width={9} height={9} patternUnits="userSpaceOnUse" patternTransform="rotate(-32)">
        <rect x={1} width={1.3} height={9} fill="#FFFFFF" opacity={0.07} />
        <rect x={2.7} width={0.35} height={9} fill="#FFFFFF" opacity={0.06} />
      </pattern>
      <linearGradient id="city-haze" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={paint.bottom} stopOpacity={0} />
        <stop offset="0.3" stopColor={paint.bottom} stopOpacity={0.6} />
        <stop offset="1" stopColor={paint.bottom} stopOpacity={0} />
      </linearGradient>
    </defs>
  );
}

function CityLayer({ p, color, alt, side, lights, pattern, glass, sheen, beacons }: { p: CityPaths; color: string; alt: string; side: string; lights: number; pattern: string; glass?: string; sheen?: boolean; beacons?: Tower2D[] }) {
  return (
    <g>
      <path d={p.tones[0]} fill={color} />
      <path d={p.tones[1]} fill={alt} />
      <path d={p.side} fill={side} />
      {lights > 0.02 ? <path d={p.all} fill={`url(#${pattern})`} opacity={lights} /> : glass && <path d={p.all} fill={`url(#${glass})`} />}
      {sheen && lights < 0.3 && <path d={p.all} fill="url(#city-sheen)" opacity={1 - lights * 3} />}
      {beacons?.map((t, i) => (
        <g key={i}>
          <line x1={t.x + t.w / 2} y1={t.top} x2={t.x + t.w / 2} y2={t.top - t.mast!} stroke={color} strokeWidth={0.07} />
          {lights > 0.2 && <circle className="beacon" cx={t.x + t.w / 2} cy={t.top - t.mast!} r={0.09} fill="#FF5A4E" style={{ animationDelay: `${(i * 0.37) % 2}s` }} />}
        </g>
      ))}
    </g>
  );
}

/* ---------- mountains ---------- */

interface Range {
  ridge: string;
  lit: string;
  caps: string;
  capShade: string;
}

/**
 * A mountain range from its peaks: [x, height above the horizon]. Each peak gets a sunlit face on
 * its left (the sun is on the left) and, where tall enough, a snow cap with a ragged lower edge.
 */
function range(peaks: [number, number][], H: number, salt: number, snowAbove: number, snowDepth: number): Range {
  const pts: [number, number][] = [[-44, H + 1]];
  const lit: string[] = [];
  const caps: string[] = [];
  const capShade: string[] = [];
  const valley = (a: [number, number], b: [number, number], i: number): [number, number] => {
    const t = 0.4 + seeded(i, salt) * 0.2;
    return [a[0] + (b[0] - a[0]) * t, H - Math.min(a[1], b[1]) * (0.3 + seeded(i, salt + 1) * 0.2)];
  };
  const valleys: [number, number][] = [];
  for (let i = 0; i < peaks.length - 1; i++) valleys.push(valley(peaks[i], peaks[i + 1], i));
  peaks.forEach(([px, ph], i) => {
    const top: [number, number] = [px, H - ph];
    const lv: [number, number] = i > 0 ? valleys[i - 1] : [px - ph * 2.4, H + 0.5];
    const rv: [number, number] = i < valleys.length ? valleys[i] : [px + ph * 2.4, H + 0.5];
    // a shoulder on each flank, partway down, so the ridge isn't two straight lines
    const sh = (v: [number, number], f: number, j: number): [number, number] => [top[0] + (v[0] - top[0]) * f + (seeded(i, salt + j) - 0.5) * 0.4, top[1] + (v[1] - top[1]) * f - 0.12 - seeded(i, salt + j + 1) * 0.25];
    const ls = sh(lv, 0.55, 3);
    const rs = sh(rv, 0.5, 5);
    pts.push(ls, top, rs, rv);
    // sunlit face: the left flank down to a spine that runs from the peak towards the lower right
    const foot = [px + ph * 0.35, H + 3];
    const mid = [px + ph * 0.12 + 0.15, top[1] + ph * 0.45];
    lit.push(`M${f2(lv[0])},${f2(lv[1])} L${f2(ls[0])},${f2(ls[1])} L${f2(top[0])},${f2(top[1])} L${f2(mid[0])},${f2(mid[1])} L${f2(foot[0])},${f2(foot[1])} L${f2(lv[0])},${f2(H + 3)} Z`);
    if (ph >= snowAbove) {
      const d = ph * snowDepth;
      // where the flanks cross the snow line (the shoulders sit below it)
      const at = (s: [number, number], f: number): [number, number] => [top[0] + (s[0] - top[0]) * f, top[1] + (s[1] - top[1]) * f];
      const fl = Math.min(0.95, d / (ls[1] - top[1] || 1));
      const fr = Math.min(0.95, (d * 0.8) / (rs[1] - top[1] || 1));
      const L = at(ls, fl);
      const R = at(rs, fr);
      const n = 6;
      let edge = "";
      for (let k = 1; k < n; k++) {
        const u = k / n;
        const ex = L[0] + (R[0] - L[0]) * u;
        const ey = L[1] + (R[1] - L[1]) * u + (k % 2 ? -0.22 - seeded(k + i * 7, salt + 9) * 0.35 : 0.1 + seeded(k + i * 7, salt + 11) * 0.3);
        edge += ` L${f2(ex)},${f2(ey)}`;
      }
      caps.push(`M${f2(top[0])},${f2(top[1])} L${f2(L[0])},${f2(L[1])}${edge} L${f2(R[0])},${f2(R[1])} Z`);
      const sm = at(mid as [number, number], Math.min(1, d / (mid[1] - top[1])));
      capShade.push(`M${f2(top[0])},${f2(top[1])} L${f2(sm[0])},${f2(sm[1])} L${f2(R[0] - (R[0] - sm[0]) * 0.3)},${f2(R[1] + 0.1)} L${f2(R[0])},${f2(R[1])} Z`);
    }
  });
  pts.push([54, H + 1]);
  return {
    ridge: `M${pts.map(([x, y]) => `${f2(x)},${f2(y)}`).join(" L")} V${H + 6} H-44 Z`,
    lit: lit.join(" "),
    caps: caps.join(" "),
    capShade: capShade.join(" "),
  };
}

const FAR_PEAKS: [number, number][] = [[-33, 2.0], [-25, 3.3], [-17.5, 2.5], [-11, 5.0], [-5, 2.8], [1.5, 3.7], [7.5, 2.3], [14, 5.6], [21, 3.1], [28, 4.3], [37, 2.4], [46, 3.2]];
const NEAR_PEAKS: [number, number][] = [[-30, 1.2], [-21, 2.0], [-14.5, 1.1], [-7, 2.3], [0, 1.4], [6, 2.1], [12.5, 1.2], [19, 2.4], [26, 1.3], [34, 2.0], [43, 1.4]];
const FAR_RANGE = range(FAR_PEAKS, HORIZON - 0.2, 51, 3.2, 0.3);
const FAR_RANGE_SNOW = range(FAR_PEAKS, HORIZON - 0.2, 51, 2.2, 0.48);
const NEAR_RANGE = range(NEAR_PEAKS, HORIZON + 0.6, 61, 99, 0);

/* ---------- clouds ---------- */

/** The outline of a cumulus: round bumps over a flat base with softened corners. Screen units. */
function puffs(x0: number, w: number, cy: number, s: number, heights: number[]): string {
  const n = heights.length + 1;
  const lift = 0.2 * s;
  const pts: [number, number][] = [[x0, cy - lift]];
  heights.forEach((h, k) => pts.push([x0 + (w * (k + 1)) / n, cy - h]));
  pts.push([x0 + w, cy - lift]);
  let d = `M${f2(x0)},${f2(cy - lift)}`;
  for (let k = 1; k < pts.length; k++) {
    const [ax, ay] = pts[k - 1];
    const [bx, by] = pts[k];
    const r = Math.hypot(bx - ax, by - ay) * 0.56;
    d += ` A${f2(r)},${f2(r)} 0 0 1 ${f2(bx)},${f2(by)}`;
  }
  const c = 0.35 * s;
  return d + ` Q${f2(x0 + w)},${f2(cy)} ${f2(x0 + w - c)},${f2(cy)} H${f2(x0 + c)} Q${f2(x0)},${f2(cy)} ${f2(x0)},${f2(cy - lift)} Z`;
}

/** A cumulus, and the shaded underside that follows its bumps. Screen units. */
function cumulus(i: number, cx: number, cy: number, s: number, flat: number): { body: string; belly: string } {
  const n = 3 + Math.floor(seeded(i, 21) * 3);
  const w = (3.4 + seeded(i, 22) * 2.4) * s * (1 + flat * 0.6);
  const x0 = cx - w / 2;
  const hs: number[] = [];
  for (let k = 1; k < n; k++) {
    const u = k / n;
    const hump = Math.sin(Math.PI * Math.pow(u, 0.85));
    hs.push((0.5 + hump * (0.8 + seeded(k, i + 40) * 0.6)) * s * (1 - flat * 0.45));
  }
  return {
    body: puffs(x0, w, cy, s, hs),
    belly: puffs(x0, w, cy, s, hs.map((h, k) => Math.min(h * 0.3, 0.34 * s) + (k % 2 ? 0.05 : 0) * s)),
  };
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
  const warm = amb.phase === "golden" || amb.phase === "dawn";
  const sunColor = warm ? "#FFB86B" : "#FFE3A3";
  const dark = amb.dark;
  const day = 1 - Math.min(1, dark * 1.4);
  const H = HORIZON;

  // clouds: heavier skies get more, flatter, greyer ones
  const heavy = HEAVY.includes(amb.sky);
  const cloudCount = { clear: 2, partly: 5, cloudy: 8, fog: 5, drizzle: 8, rain: 9, snow: 8, storm: 10 }[amb.sky];
  const wet = amb.sky === "rain" || amb.sky === "drizzle";
  const base =
    amb.sky === "storm"
      ? mix("#9599AB", "#2C3150", dark)
      : wet
        ? mix("#CDD1DB", "#3A4064", dark * 1.05)
        : heavy
          ? mix("#EEF0F5", "#434A6E", dark * 1.05)
          : mix("#FFFFFF", "#434A6E", dark * 1.05);
  const cloudLit = warm ? mix(base, "#FFE0BC", 0.45) : base;
  const cloudBelly = mix(base, warm ? "#B98AA6" : mix(wet || amb.sky === "storm" ? "#5B6384" : "#8E9AC2", "#161A33", dark), amb.sky === "storm" ? 0.58 : wet ? 0.42 : heavy ? 0.3 : 0.24);

  // mountains: the far range hazed towards the sky, the near one darker; left faces catch the sun
  const sunLight = warm ? "#FFCB94" : "#FFF6E6";
  const farBase = mix(paint.mountain, paint.bottom, 0.42);
  const farLit = mix(farBase, sunLight, 0.32 * day);
  const nearBase = mix(paint.mountain, "#2C3550", 0.06 + dark * 0.05);
  const nearLit = mix(nearBase, sunLight, 0.2 * day);
  const snow = amb.sky === "snow";
  const R = snow ? FAR_RANGE_SNOW : FAR_RANGE;
  const snowCap = snow ? "#EEF2F8" : mix("#E6EBF3", "#5A6488", dark);

  const midColor = mix(paint.cityFar, paint.cityNear, 0.5);
  const sideK = 0.12 + day * 0.06;

  return (
    <g className="backdrop" aria-hidden="true">
      <CityDefs paint={paint} />
      {paint.stars &&
        Array.from({ length: 46 }, (_, i) => (
          <circle
            key={i}
            className={i % 5 === 0 ? "star twinkle" : "star"}
            cx={-16 + seeded(i, 1) * 44}
            cy={-14.5 + seeded(i, 2) * 10.5}
            r={0.035 + seeded(i, 3) * 0.06}
            fill="#FFF6DA"
            style={i % 5 === 0 ? { animationDelay: i % 2 ? "-1.5s" : "0s" } : undefined}
          />
        ))}
      {showBody && !night && (
        <g>
          <circle cx={sx} cy={sy} r={3.2} fill={sunColor} opacity={0.07} />
          <circle cx={sx} cy={sy} r={1.9} fill={sunColor} opacity={0.14} />
          <circle cx={sx} cy={sy} r={1.05} fill={sunColor} />
          <circle cx={sx - 0.2} cy={sy - 0.22} r={0.72} fill="#FFFFFF" opacity={0.25} />
        </g>
      )}
      {showBody && night && (
        <g>
          <circle cx={mx} cy={my} r={1.9} fill="#F4EBD0" opacity={0.06} />
          <circle cx={mx} cy={my} r={0.85} fill="#F4EBD0" />
          <circle cx={mx - 0.32} cy={my + 0.12} r={0.12} fill="#D9CFB4" opacity={0.7} />
          <circle cx={mx - 0.1} cy={my - 0.34} r={0.08} fill="#D9CFB4" opacity={0.6} />
          <circle cx={mx + 0.38} cy={my - 0.2} r={0.72} fill={paint.top} opacity={0.92} />
        </g>
      )}
      {Array.from({ length: cloudCount }, (_, i) => {
        const cx = -16 + ((i + 0.2 + seeded(i, 5) * 0.6) * 42) / cloudCount;
        const cy = -12.3 + seeded(i, 6) * 4.4 + (heavy ? 0.3 : 0);
        const s = (0.7 + seeded(i, 7) * 0.7) * (heavy ? 1.25 : 1);
        const c = cumulus(i, cx, cy, s, heavy ? 0.6 : 0);
        return (
          <g key={i} className="cloud" opacity={amb.sky === "fog" ? 0.72 : 0.96} style={{ animationDuration: `${50 + seeded(i, 8) * 50}s`, animationDelay: `${-seeded(i, 9) * 60}s` }}>
            <path d={c.body} fill={cloudLit} />
            <path d={c.belly} fill={cloudBelly} />
          </g>
        );
      })}
      <path d={R.ridge} fill={farBase} />
      <path d={R.lit} fill={farLit} />
      <path d={R.caps} fill={snowCap} opacity={0.92} />
      <path d={R.capShade} fill={mix(snowCap, paint.mountain, 0.35)} opacity={0.7} />
      <rect x={-60} y={H - 2.2} width={120} height={4} fill="url(#city-haze)" opacity={0.75} />
      <path d={NEAR_RANGE.ridge} fill={nearBase} />
      <path d={NEAR_RANGE.lit} fill={nearLit} />
      <CityLayer p={FAR_P} color={paint.cityFar} alt={mix(paint.cityFar, paint.bottom, 0.18)} side={shade(paint.cityFar, -sideK * 0.6)} lights={paint.lights * 0.8} pattern="city-lit-far" />
      <rect x={-60} y={H - 1.2} width={120} height={5} fill="url(#city-haze)" />
      <CityLayer p={MID_P} color={midColor} alt={mix(midColor, "#B9A99A", 0.16 * day)} side={shade(midColor, -sideK * 0.8)} lights={paint.lights * 0.9} pattern="city-lit-mid" glass="city-glass-s" beacons={MID.filter((m) => m.mast)} />
      <CityLayer p={NEAR_P} color={paint.cityNear} alt={mix(paint.cityNear, "#9C8F86", 0.22 * day)} side={shade(paint.cityNear, -sideK)} lights={paint.lights} pattern="city-lit-near" glass="city-glass" sheen beacons={NEAR.filter((m) => m.mast)} />
      {amb.sky === "fog" && (
        <>
          <defs>
            <linearGradient id="fog-band" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={mix("#DCDDE6", "#4A5072", dark)} stopOpacity={0} />
              <stop offset="0.12" stopColor={mix("#DCDDE6", "#4A5072", dark)} stopOpacity={0.55} />
              <stop offset="1" stopColor={mix("#DCDDE6", "#4A5072", dark)} stopOpacity={0.6} />
            </linearGradient>
          </defs>
          <rect x={-60} y={H - 10} width={120} height={74} fill="url(#fog-band)" />
        </>
      )}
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
      <Face fill={shade(conc, -0.18)} points={[[x1, y0, -DEPTH], [x1, GD, -DEPTH], [x1, GD, 0], [x1, 0, 0], [x1, 0, UZ], [x1, y0, UZ]]} />
      <Decal plane="x" at={[x1, GD, -SLAB]} size={[GD - y0, DEPTH]}>
        <Facade w={GD - y0} h={DEPTH} lights={paint.lights} seed={4} />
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
      <LowerTerrace snow={amb.sky === "snow"} />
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
export function LoungeChair({ at: [x, y, z] }: { at: P3 }) {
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
      <Pillow at={[x + 0.28, y + 0.46, z + 0.41]} w={0.46} h={0.36} lean={0.32} color={PAL.terracotta} />
      <Box at={[x + s - 0.1, y, z]} size={[0.1, s, 0.32]} color={teak} />
      <Box at={[x + s - 0.12, y, z + 0.32]} size={[0.14, s, 0.05]} color={shade(teak, 0.1)} />
    </g>
  );
}

/** The terrace beside the living room, one storey down from the sky terrace. */
function LowerTerrace({ snow }: { snow: boolean }) {
  const { x1 } = TOWER;
  const z = 0.02;
  return (
    <g>
      <Face fill={PAL.ash} points={[[W, 0, z], [x1, 0, z], [x1, GD, z], [W, GD, z]]} />
      <Decal plane="z" at={[W, 0, z]} size={[x1 - W, GD]}>
        <DeckLines w={x1 - W} d={GD} />
      </Decal>
      {snow && <SnowCover x0={W} x1={x1} y0={0} y1={GD} z={z + 0.004} seed={7} />}
      <Box at={[W + 0.3, 0.2, z]} size={[3.6, 0.7, 0.55]} color={PAL.concrete} />
      <Bamboo at={[W + 0.9, 0.55, z + 0.55]} h={2.6} seed={3} />
      <Bamboo at={[W + 2.5, 0.55, z + 0.55]} h={3.1} seed={5} />
      <Plant at={[x1 - 0.7, 0.7, z]} scale={0.95} pot={PAL.terracotta} kind="snake" />
      <FloorShadow at={[W + 1.6, 2.3, z]} size={[1.05, 1.05]} h={0.9} />
      <FloorShadow at={[W + 2.69, 2.74, z]} size={[0.52, 0.52]} h={0.5} />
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

/**
 * The roofs over the upper floor, cut through at the back like the walls: a low flat roof over the
 * bedroom with an aerial on it, then the study's monopitch roof stepping up from it and climbing to
 * an eave over the sky terrace. Before there's a bedroom, the aerial stands on the study's roof.
 */
export function Rooftop({ amb, built }: { amb: Ambience; built: Built }) {
  const paint = skyPaint(amb.phase, amb.sky);
  const conc = PAL.concrete;
  const snow = amb.sky === "snow";
  const ya = -UD - WALL;
  const yb = -UD + 0.25;
  // the study roof, from over the step (or its own wall) to an eave past the study
  const xs = studyRoofFrom(built.bedroom);
  const xe = W + 0.6;
  const zb = (x: number) => studyTop(x);
  const zt = (x: number) => studyTop(x) + SLAB;
  const mast = mastBase(built.bedroom);
  // where a guy wire meets the roof, a little to either side of the mast
  const roofAt = (x: number) => (built.bedroom ? mast[2] : zt(x));
  return (
    <g>
      {built.bedroom && (
        <>
          {/* the bedroom's flat roof, with a slim metal coping */}
          <Box at={[-WALL, ya, BED_CEIL]} size={[LOFT_X + WALL, yb - ya, SLAB]} color={conc} top={shade(conc, 0.12)} />
          <Box at={[-WALL - 0.03, ya - 0.03, BED_CEIL + SLAB]} size={[LOFT_X + WALL + 0.03, yb - ya + 0.06, 0.1]} color={PAL.charcoal} top={snow ? "#E9EDF2" : shade(PAL.charcoal, 0.25)} />
        </>
      )}
      {/* the study's roof: its cut face, its sloping top and the end of the eave */}
      <Face fill={conc} points={[[xs, yb, zb(xs)], [xe, yb, zb(xe)], [xe, yb, zt(xe)], [xs, yb, zt(xs)]]} />
      <Face fill={snow ? "#E9EDF2" : shade(conc, 0.12)} points={[[xs, ya, zt(xs)], [xe, ya, zt(xe)], [xe, yb, zt(xe)], [xs, yb, zt(xs)]]} />
      <Face fill={shade(conc, -0.12)} points={[[xe, ya, zb(xe)], [xe, yb, zb(xe)], [xe, yb, zt(xe)], [xe, ya, zt(xe)]]} />
      {/* a dark metal fascia along the top edge */}
      <Face fill={PAL.charcoal} points={[[xs, yb, zt(xs) - 0.08], [xe, yb, zt(xe) - 0.08], [xe, yb, zt(xe)], [xs, yb, zt(xs)]]} />
      {/* an aerial, held by guy wires, with a warning light at night */}
      <Cyl at={mast} r={0.05} h={1.75} color={PAL.charcoal} />
      <Cyl at={[mast[0], mast[1], mast[2] + 1.25]} r={0.14} h={0.03} color={PAL.charcoal} />
      {(() => {
        const top = iso([mast[0], mast[1], mast[2] + 1.25]);
        const ends: P3[] = [[mast[0] - 0.65, mast[1], roofAt(mast[0] - 0.65)], [mast[0] + 0.75, mast[1], roofAt(mast[0] + 0.75)]];
        return ends.map((e, i) => {
          const [ex, ey] = iso(e);
          return <line key={i} x1={top[0]} y1={top[1]} x2={ex} y2={ey} stroke={PAL.charcoal} strokeWidth={0.012} opacity={0.6} />;
        });
      })()}
      {paint.lights > 0.2 && <Beacon at={[mast[0], mast[1], mast[2] + 1.8]} />}
    </g>
  );
}

function Beacon({ at }: { at: P3 }) {
  const [x, y] = iso(at);
  return <circle className="beacon" cx={x} cy={y} r={0.1} fill="#FF5A4E" />;
}

/** The wall at the back of the sky terrace: board-marked concrete with a coping, lower than the study. */
export function BackVolume({ amb }: { amb: Ambience }) {
  const conc = shade(PAL.concrete, 0.06);
  const h = TERRACE_TOP - UZ;
  const w = TOWER.x1 - W;
  return (
    <g>
      <Box at={[W, -UD - WALL, UZ]} size={[w, WALL, h]} color={conc} />
      <Decal plane="y" at={[W, -UD + 0.002, TERRACE_TOP]} size={[w, h]}>
        <BoardForm w={w} h={h} />
      </Decal>
      <Box at={[W, -UD - WALL - 0.04, TERRACE_TOP]} size={[w + 0.04, WALL + 0.12, 0.1]} color={PAL.charcoal} top={amb.sky === "snow" ? "#E9EDF2" : shade(PAL.charcoal, 0.25)} />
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

/** Wall thickness and slabs where the flat is cut open, upstairs. Drawn before the upper rooms. */
export function UpperShell({ amb, built }: { amb: Ambience; built: Built }) {
  const conc = PAL.concrete;
  return (
    <g>
      {/* the slab the upper floor stands on */}
      <Box at={[-WALL, -UD - WALL, GH]} size={[TOWER.x1 + WALL, UD + WALL, SLAB]} color={conc} top={shade(conc, 0.1)} />
      {built.bedroom ? (
        <>
          {/* the bedroom's back and side walls */}
          <Box at={[-WALL, -UD - WALL, UZ]} size={[LOFT_X + WALL, WALL, BED_CEIL - UZ]} color={PAL.white} />
          <Box at={[-WALL, -UD, UZ]} size={[WALL, UD, BED_CEIL - UZ]} color={PAL.white} />
        </>
      ) : (
        <>
          {/* no bedroom yet: bare roof where it will go, and the study closed off by a wall of its own */}
          <FlatRoof x0={-WALL} x1={LOFT_X - WALL} y0={-UD - WALL} y1={0} z={UZ} edges={{ back: true, left: true, front: true }} snow={amb.sky === "snow"} seed={21} />
          <Box at={[LOFT_X - WALL, -UD - WALL, UZ]} size={[WALL, UD + WALL, CEIL_AT_STEP - UZ]} color={PAL.white} />
        </>
      )}
      {/* the end of the study's tall back wall, standing above the terrace */}
      <Face fill={shade(PAL.white, -0.08)} points={[[W, -UD - WALL, UZ], [W, -UD, UZ], [W, -UD, studyTop(W)], [W, -UD - WALL, studyTop(W)]]} />
    </g>
  );
}

/** The sky terrace's spot before it's bought: bare roof beside the study. Drawn where the terrace would be. */
export function TerraceRoof({ amb }: { amb: Ambience }) {
  return <FlatRoof x0={W} x1={TOWER.x1} y0={-UD - WALL} y1={0} z={UZ} edges={{ back: true, right: true, front: true }} snow={amb.sky === "snow"} seed={23} />;
}

/** Slab edges and the window wall's frame downstairs, or bare roof where a room isn't built. Drawn before the lower rooms. */
export function GroundShell({ amb, built }: { amb: Ambience; built: Built }) {
  const conc = PAL.concrete;
  const { kitchen, hearth } = built;
  const snow = amb.sky === "snow";
  // the tower's back block shows its face where there's no room in front of it
  const bareFrom = kitchen ? KITCHEN_X : -WALL;
  const bareTo = hearth ? KITCHEN_X : W;
  return (
    <g>
      <Box at={[-WALL, 0, -SLAB]} size={[W + WALL, GD, SLAB]} color={conc} top={shade(conc, 0.1)} />
      {bareTo > bareFrom && <BackBlock x0={bareFrom} x1={bareTo} lights={skyPaint(amb.phase, amb.sky).lights} />}
      {!kitchen && !hearth && <FlatRoof x0={-WALL} x1={W} y0={0} y1={GD} z={0} edges={{ left: true, right: true, front: true }} snow={snow} seed={25} />}
      {!kitchen && hearth && <FlatRoof x0={-WALL} x1={KITCHEN_X - WALL} y0={0} y1={GD} z={0} edges={{ left: true, front: true }} snow={snow} seed={25} />}
      {kitchen && !hearth && <FlatRoof x0={KITCHEN_X} x1={W} y0={0} y1={GD} z={0} edges={{ right: true, front: true }} snow={snow} seed={27} />}
      {kitchen && (
        <>
          {/* the dining bay's slab, cantilevered out over the face of the tower, and its shadow there */}
          <Decal plane="y" at={[-WALL, GD + 0.005, -SLAB]} size={[BAY.x1 + WALL + 0.6, 1.6]}>
            <g className="decal-shape" fill="#1E1428">
              <path d={`M0,0 H${BAY.x1 + WALL} L${BAY.x1 + WALL + 0.6},0.9 V1.6 H0 Z`} opacity={0.1} />
              <path d={`M0,0 H${BAY.x1 + WALL} L${BAY.x1 + WALL + 0.35},0.5 H0 Z`} opacity={0.12} />
            </g>
          </Decal>
          <Box at={[-WALL, GD, -SLAB]} size={[BAY.x1 + WALL, BAY.d, SLAB]} color={conc} top={shade(conc, 0.1)} />
          <Box at={[-WALL, 0, 0]} size={[WALL, GD + BAY.d, GH]} color={PAL.white} />
        </>
      )}
      {/* the living room's own wall, before there's a kitchen beside it */}
      {!kitchen && hearth && <Box at={[KITCHEN_X - WALL, 0, 0]} size={[WALL, GD, GH]} color={PAL.white} />}
      {kitchen && hearth && <Box at={[KITCHEN_X - 0.05, 0, GH - 0.3]} size={[0.1, 0.06, 0.3]} color={PAL.white} />}
    </g>
  );
}

/** The face of the storey behind the lower rooms, seen where a room isn't built in front of it. */
function BackBlock({ x0, x1, lights }: { x0: number; x1: number; lights: number }) {
  return (
    <g>
      <Face fill={shade(PAL.concrete, 0.04)} points={[[x0, 0, 0], [x1, 0, 0], [x1, 0, GH], [x0, 0, GH]]} />
      <Decal plane="y" at={[x0, 0.002, GH]} size={[x1 - x0, GH]}>
        <Facade w={x1 - x0} h={GH} lights={lights} seed={Math.round(x0 * 10) + 31} />
      </Decal>
    </g>
  );
}

const PARAPET = { t: 0.22, h: 0.55 };

/**
 * A bare flat roof where a room isn't built yet: gravel over the slab, a low parapet with a metal
 * coping round the edges that drop away, a vent, and snow on it in snow.
 */
function FlatRoof({ x0, x1, y0, y1, z, edges, snow, seed }: { x0: number; x1: number; y0: number; y1: number; z: number; edges: { back?: boolean; left?: boolean; right?: boolean; front?: boolean }; snow: boolean; seed: number }) {
  const { t, h } = PARAPET;
  const gravel = "#BEB8B0";
  const coping = snow ? "#E9EDF2" : shade(PAL.charcoal, 0.25);
  const wall = (at: P3, size: P3) => (
    <g>
      <Box at={at} size={size} color={shade(PAL.concrete, 0.04)} />
      <Box at={[at[0] - 0.02, at[1] - 0.02, at[2] + size[2]]} size={[size[0] + 0.04, size[1] + 0.04, 0.06]} color={PAL.charcoal} top={coping} />
    </g>
  );
  // a vent pipe and a drain, a little in from the back left
  const vx = x0 + Math.min(1.4, (x1 - x0) * 0.3);
  const vy = y0 + Math.min(1.3, (y1 - y0) * 0.35);
  return (
    <g>
      <Face fill={gravel} points={[[x0, y0, z + 0.01], [x1, y0, z + 0.01], [x1, y1, z + 0.01], [x0, y1, z + 0.01]]} />
      <Texture plane="z" at={[x0, y0, z + 0.012]} size={[x1 - x0, y1 - y0]} pattern="gravel" opacity={0.8} />
      {snow && <SnowCover x0={x0 + 0.1} x1={x1 - 0.1} y0={y0 + 0.1} y1={y1 - 0.1} z={z + 0.014} seed={seed} />}
      {edges.back && wall([x0, y0, z], [x1 - x0, t, h])}
      {edges.left && wall([x0, y0, z], [t, y1 - y0, h])}
      <Cyl at={[vx, vy, z]} r={0.11} h={0.5} color="#9C9A97" />
      <Cyl at={[vx, vy, z + 0.5]} r={0.16} h={0.06} color={PAL.charcoal} />
      {edges.right && wall([x1 - t, y0, z], [t, y1 - y0, h])}
      {edges.front && wall([x0, y1 - t, z], [x1 - x0, t, h])}
    </g>
  );
}
