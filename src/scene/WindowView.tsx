import { useId } from "react";
import type { Ambience } from "../data/environment";
import { skyPaint } from "../data/daylight";
import { PAL } from "./geometry";
import { useTint } from "../iso/primitives";

interface Props {
  amb: Ambience;
  w: number;
  h: number;
  round?: boolean;
  /** Mullion layout: columns x rows of panes. */
  panes?: [number, number];
  frame?: string;
}

/** The outside world seen through a window, drawn in a decal's local units. */
/** A row of towers across a window, from `t0` to `t1` of its height (fractions), as one path. */
function cityPath(w: number, h: number, t0: number, t1: number, bw: number, salt: number): string {
  let d = "";
  let x = -0.05;
  let i = 0;
  while (x < w) {
    const r = Math.abs(Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453) % 1;
    const bwi = bw * w * (0.6 + r * 0.8);
    const top = h * (t1 - r * (t1 - t0));
    d += `M${x.toFixed(3)},${h} V${top.toFixed(3)} H${(x + bwi).toFixed(3)} V${h} Z `;
    x += bwi + w * 0.01 * ((i * 7) % 3);
    i++;
  }
  return d;
}

export function WindowView({ amb, w, h, round, panes = [2, 2], frame = PAL.charcoal }: Props) {
  const id = useId().replace(/:/g, "");
  const tint = useTint();
  const paint = skyPaint(amb.phase, amb.sky);
  const night = amb.phase === "night" || amb.phase === "dusk";
  const wet = amb.sky === "rain" || amb.sky === "drizzle" || amb.sky === "storm";
  const cloudy = amb.sky !== "clear";
  const shape = round ? <ellipse cx={w / 2} cy={h / 2} rx={w / 2} ry={h / 2} /> : <rect width={w} height={h} />;
  const drops = Array.from({ length: Math.round(w * h * (amb.sky === "drizzle" ? 5 : 9)) }, (_, i) => ({
    x: ((i * 0.6180339) % 1) * w,
    y: ((i * 0.41421) % 1) * h * 2 - h,
  }));

  return (
    <g className="window">
      <defs>
        <clipPath id={`wc${id}`}>{shape}</clipPath>
        <pattern id="win-lights" width={0.24} height={0.3} patternUnits="userSpaceOnUse">
          <rect x={0.03} y={0.04} width={0.05} height={0.06} fill="#FFD58C" />
          <rect x={0.15} y={0.18} width={0.05} height={0.06} fill="#FFD58C" opacity={0.7} />
        </pattern>
        <linearGradient id={`wg${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={paint.top} />
          <stop offset="1" stopColor={paint.bottom} />
        </linearGradient>
      </defs>
      <g clipPath={`url(#wc${id})`}>
        <rect width={w} height={h} fill={`url(#wg${id})`} />
        {paint.stars &&
          [0.2, 0.55, 0.8, 0.35, 0.68].map((fx, i) => (
            <circle key={i} cx={fx * w} cy={(((i * 0.37) % 0.5) + 0.08) * h} r={0.035} fill="#FFF6DA" />
          ))}
        {!cloudy || amb.sky === "partly" ? (
          night ? (
            // a crescent, like the moon in the sky, and clear of the clouds
            <g>
              <circle cx={w * 0.58} cy={h * 0.17} r={Math.min(w, h) * 0.1} fill="#F4EBD0" />
              <circle cx={w * 0.58 + Math.min(w, h) * 0.045} cy={h * 0.17 - Math.min(w, h) * 0.03} r={Math.min(w, h) * 0.085} fill={paint.top} />
            </g>
          ) : (
            <circle cx={w * 0.3} cy={h * 0.32} r={Math.min(w, h) * 0.15} fill="#FFE3A3" />
          )
        ) : null}
        {cloudy && (
          <g fill={night ? "#4A5072" : "#F3F1F6"} opacity={amb.sky === "partly" ? 0.85 : 0.95}>
            <ellipse cx={w * 0.25} cy={h * 0.45} rx={w * 0.35} ry={h * 0.12} />
            <ellipse cx={w * 0.75} cy={h * 0.28} rx={w * 0.3} ry={h * 0.1} />
            {amb.sky !== "partly" && <ellipse cx={w * 0.5} cy={h * 0.15} rx={w * 0.5} ry={h * 0.12} />}
          </g>
        )}
        {/* mountains on the horizon, then the city below them */}
        <path d={`M0,${h * 0.5} L${w * 0.18},${h * 0.38} L${w * 0.3},${h * 0.46} L${w * 0.52},${h * 0.3} L${w * 0.7},${h * 0.44} L${w * 0.85},${h * 0.36} L${w},${h * 0.45} V${h} H0 Z`} fill={paint.mountain} />
        <path d={cityPath(w, h, 0.5, 0.62, 0.11, 1)} fill={paint.cityFar} />
        <path d={cityPath(w, h, 0.56, 0.8, 0.2, 2)} fill={paint.cityNear} />
        {paint.lights > 0.02 && <path d={cityPath(w, h, 0.56, 0.8, 0.2, 2)} fill="url(#win-lights)" opacity={paint.lights} />}
        {amb.sky === "fog" && <rect y={h * 0.4} width={w} height={h * 0.6} fill="#DCDDE6" opacity={0.6} />}
        {wet && (
          <g className="rain-fall" stroke="#DDE6F2" strokeWidth={0.025} opacity={0.7}>
            {drops.map((d, i) => (
              <line key={i} x1={d.x} y1={d.y} x2={d.x - 0.05} y2={d.y + 0.28} />
            ))}
          </g>
        )}
        {amb.sky === "snow" && (
          <g className="snow-fall" fill="#FFFFFF">
            {drops.map((d, i) => (
              <circle key={i} cx={d.x} cy={d.y} r={0.04} />
            ))}
          </g>
        )}
        {amb.sky === "storm" && <rect className="lightning" width={w} height={h} fill="#F4F0FF" />}
        {/* glass sheen */}
        <path d={`M${w * 0.1},${h} L${w * 0.55},0 L${w * 0.7},0 L${w * 0.25},${h} Z`} fill="#FFFFFF" opacity={0.08} />
      </g>
      {round ? (
        <>
          <ellipse cx={w / 2} cy={h / 2} rx={w / 2} ry={h / 2} fill="none" stroke={tint(frame)} strokeWidth={0.16} />
          <line x1={w / 2} y1={0} x2={w / 2} y2={h} stroke={tint(frame)} strokeWidth={0.08} />
          <line x1={0} y1={h / 2} x2={w} y2={h / 2} stroke={tint(frame)} strokeWidth={0.08} />
        </>
      ) : (
        <>
          <rect width={w} height={h} fill="none" stroke={tint(frame)} strokeWidth={0.1} />
          {Array.from({ length: panes[0] - 1 }, (_, i) => (
            <line key={`c${i}`} x1={(w * (i + 1)) / panes[0]} y1={0} x2={(w * (i + 1)) / panes[0]} y2={h} stroke={tint(frame)} strokeWidth={0.05} />
          ))}
          {Array.from({ length: panes[1] - 1 }, (_, i) => (
            <line key={`r${i}`} x1={0} y1={(h * (i + 1)) / panes[1]} x2={w} y2={(h * (i + 1)) / panes[1]} stroke={tint(frame)} strokeWidth={0.05} />
          ))}
          <rect x={-0.05} y={h} width={w + 0.1} height={0.06} fill={tint(frame)} />
        </>
      )}
    </g>
  );
}
