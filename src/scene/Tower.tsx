import { memo } from "react";
import type { Ambience } from "../data/environment";
import { skyPaint, sunProgress, type SkyPaint } from "../data/daylight";
import { mix, shade } from "../data/color";
import { Box, Decal, Face, useTint } from "../iso/primitives";
import { iso, planeMatrix, type P3 } from "../iso/projection";
import { Cushion, Cyl, FloorShadow, Frustum, Pillow, Plant, Table } from "./furniture";
import { Bamboo, Planks, SnowCover, Texture } from "./detail";
import { seeded } from "./seeded";
import { CEIL, GD, GH, KITCHEN_X, LOFT_X, PAL, SLAB, TCEIL, TOWER, TY, TZ, UD, UZ, W, WALL } from "./geometry";

const DAY_MS = 24 * 60 * 60 * 1000;
const HEAVY = ["cloudy", "fog", "drizzle", "rain", "snow", "storm"];
/** Screen height of the horizon: level with the upper floor, since the flat is high up. */
const HORIZON = -3;
/** How far down the tower is drawn. Well past the bottom of any view. */
const DEPTH = 40;
/** Floor-to-floor height of the tower's other storeys. */
const STOREY = GH + SLAB;

/** Sky arc in screen space: rises low on the left, tops out in the open sky left of the tower at midday, and sets behind the city before it reaches the building. */
function arc(p: number): [number, number] {
  const lift = Math.sin(Math.PI * p);
  return [-14 + p * 10.5 + lift * 1.3, -5.2 - lift * 10.8];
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
            cy={-19 + seeded(i, 2) * 13}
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
        const cy = -16.2 + seeded(i, 6) * 6.2 + (heavy ? -1 : 0);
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
 * The roof beside the bedroom, over the building behind the sky terrace: the bedroom's roof
 * garden (a timber deck with floor seats round a low table, a red maple, lights strung overhead),
 * gravel round it, the lift's plant room and an aerial mast with its warning light.
 */
export function RoofDeck({ amb }: { amb: Ambience }) {
  const paint = skyPaint(amb.phase, amb.sky);
  const { x1, y0 } = TOWER;
  const z = TZ + 0.01;
  const conc = PAL.concrete;
  const deck = "#A27A58";
  const dz = z + 0.1;
  const room = { x: 11.6, y: y0 + 0.1, w: 2.6, d: 2.1, h: 1.7 };
  const front = room.y + room.d;
  const lit = paint.lights > 0.2;
  // a string of lights from the plant room's corner out to the rail, sagging between
  const strand = (from: P3, to: P3, n: number) => {
    const [ax, ay] = iso(from);
    const [bx, by] = iso(to);
    const mx = (ax + bx) / 2;
    const my = (ay + by) / 2 + 0.45;
    const pts = Array.from({ length: n }, (_, i) => {
      const t = (i + 0.5) / n;
      return [(1 - t) * (1 - t) * ax + 2 * (1 - t) * t * mx + t * t * bx, (1 - t) * (1 - t) * ay + 2 * (1 - t) * t * my + t * t * by];
    });
    return { d: `M${ax},${ay} Q${mx},${my} ${bx},${by}`, pts };
  };
  // from the top of the bedroom's glass wall, out to a rail post and back to the plant room
  const strands = [strand([W + 0.02, -7.7, z + 2.6], [x1 - 0.05, -5.9, z + 1.15], 9), strand([W + 0.02, -5.5, z + 2.6], [room.x + room.w, front, z + room.h], 8)];
  return (
    <g>
      <Face fill="#BDB8B1" points={[[W, y0, z], [x1, y0, z], [x1, -UD, z], [W, -UD, z]]} />
      <Texture plane="z" at={[W, y0, z + 0.003]} size={[x1 - W, -UD - y0]} pattern="gravel" opacity={0.4} />
      {amb.sky === "snow" && <SnowCover x0={W} x1={x1} y0={y0} y1={-UD} z={z + 0.004} seed={5} />}
      {/* the lift's plant room: a louvred vent and a steel door */}
      <Box at={[room.x, room.y, z]} size={[room.w, room.d, room.h]} color={shade(conc, 0.02)} top={shade(conc, 0.14)} />
      <Box at={[room.x - 0.05, room.y - 0.05, z + room.h]} size={[room.w + 0.1, room.d + 0.1, 0.08]} color={shade(conc, 0.08)} top={amb.sky === "snow" ? "#E9EDF2" : shade(conc, 0.16)} />
      <Decal plane="y" at={[11.95, front + 0.001, z + 1.4]} size={[1.05, 0.95]}>
        <g className="decal-shape">
          <rect width={1.05} height={0.95} fill={shade(conc, -0.25)} />
          <rect x={0.04} y={0.04} width={0.97} height={0.87} fill={PAL.charcoal} opacity={0.85} />
          {[0.1, 0.24, 0.38, 0.52, 0.66, 0.8].map((v) => (
            <g key={v}>
              <rect x={0.06} y={v} width={0.93} height={0.07} fill="#FFFFFF" opacity={0.22} />
              <rect x={0.06} y={v + 0.07} width={0.93} height={0.025} fill="#000000" opacity={0.35} />
            </g>
          ))}
        </g>
      </Decal>
      <Decal plane="y" at={[13.3, front + 0.001, z + 1.42]} size={[0.72, 1.42]}>
        <g className="decal-shape">
          <rect width={0.72} height={1.42} fill={shade(conc, -0.22)} />
          <rect x={0.04} y={0.04} width={0.64} height={1.38} fill="#6E7480" />
          <rect x={0.1} y={0.12} width={0.52} height={0.5} fill="#FFFFFF" opacity={0.07} />
          <rect x={0.1} y={0.74} width={0.52} height={0.56} fill="#FFFFFF" opacity={0.05} />
          <rect x={0.55} y={0.72} width={0.08} height={0.03} rx={0.015} fill="#D8D8DE" />
          <rect x={0.04} y={0.04} width={0.64} height={0.03} fill="#FFFFFF" opacity={0.18} />
        </g>
      </Decal>
      <Decal plane="x" at={[room.x + room.w + 0.001, front - 0.4, z + 1.3]} size={[1.2, 1.05]}>
        <g className="decal-shape">
          <rect width={1.2} height={1.05} fill={PAL.charcoal} opacity={0.55} />
          {[0.12, 0.28, 0.44, 0.6, 0.76].map((v) => (
            <rect key={v} x={0.06} y={v} width={1.08} height={0.06} fill="#FFFFFF" opacity={0.14} />
          ))}
        </g>
      </Decal>
      {/* an aerial mast on the plant room, held by guy wires */}
      <Cyl at={[13.9, y0 + 0.5, z + room.h + 0.08]} r={0.06} h={2.6} color={PAL.charcoal} />
      <Cyl at={[13.9, y0 + 0.5, z + room.h + 1.9]} r={0.16} h={0.04} color={PAL.charcoal} />
      {(() => {
        const top = iso([13.9, y0 + 0.5, z + room.h + 1.9]);
        const ends: P3[] = [[room.x + 0.15, room.y + 0.15, z + room.h + 0.08], [room.x + room.w - 0.1, front - 0.1, z + room.h + 0.08], [room.x + 0.4, front - 0.1, z + room.h + 0.08]];
        return ends.map((e, i) => {
          const [ex, ey] = iso(e);
          return <line key={i} x1={top[0]} y1={top[1]} x2={ex} y2={ey} stroke={PAL.charcoal} strokeWidth={0.012} opacity={0.7} />;
        });
      })()}
      {lit && <Beacon at={[13.9, y0 + 0.5, z + room.h + 2.75]} />}
      {/* stepping stones from the deck to the door */}
      <Box at={[13.4, -7.95, z]} size={[0.5, 0.5, 0.04]} color={shade(conc, 0.1)} />
      <Box at={[13.3, -7.25, z]} size={[0.5, 0.5, 0.04]} color={shade(conc, 0.1)} />
      {/* the deck, raised a little off the roof */}
      <Box at={[W + 0.2, -7.95, z]} size={[2.95, 2.8, 0.1]} color={shade(deck, -0.12)} top={deck} />
      <Planks x0={W + 0.2} x1={W + 3.15} y0={-7.95} y1={-5.15} z={dz + 0.001} color={deck} width={0.3} />
      {amb.sky === "snow" && <SnowCover x0={W + 0.2} x1={W + 3.15} y0={-7.95} y1={-5.15} z={dz + 0.003} seed={9} amount={0.74} />}
      {lit && (
        <g className="soft" transform={planeMatrix("z", [W + 0.2, -7.95, dz + 0.004])}>
          <ellipse cx={1.9} cy={1.3} rx={2.4} ry={1.9} fill="url(#candle-glow)" opacity={0.7} />
        </g>
      )}
      <Table at={[10.75, -7.05, dz]} size={[1.0, 0.72]} h={0.42} color={PAL.lightOak} />
      <Cyl at={[11.05, -6.75, dz + 0.42]} r={0.1} h={0.13} color={PAL.charcoal} />
      <Cyl at={[11.4, -6.55, dz + 0.42]} r={0.05} h={0.07} color="#E7E1D6" />
      <Cyl at={[11.5, -6.8, dz + 0.42]} r={0.05} h={0.07} color="#E7E1D6" />
      <Cushion at={[10.6, -6.15, dz]} size={[0.72, 0.72, 0.15]} color={PAL.indigo2} tuft />
      <Cushion at={[12.0, -7.05, dz]} size={[0.72, 0.72, 0.15]} color={PAL.terracotta} tuft />
      <FloorShadow at={[13.85, -6.9, z]} size={[0.6, 0.6]} h={1.6} />
      <Plant at={[14.15, -6.6, z]} scale={1.3} pot="#8D5B46" kind="maple" />
      <Plant at={[14.3, -5.55, z]} scale={0.7} pot={PAL.charcoal} kind="fern" />
      {strands.map((st, i) => (
        <g key={i}>
          <path d={st.d} fill="none" style={{ stroke: PAL.charcoal, strokeWidth: 0.012, opacity: 0.6 }} />
          {st.pts.map(([px, py], k) => (
            <g key={k}>
              {lit && <circle cx={px} cy={py + 0.06} r={0.22} fill="url(#candle-glow)" className="soft" />}
              <circle cx={px} cy={py + 0.06} r={0.045} fill={lit ? "#FFE2A0" : "#E8E2D4"} className="soft" />
            </g>
          ))}
        </g>
      ))}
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
