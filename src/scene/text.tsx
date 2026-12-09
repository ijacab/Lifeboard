import type { ReactNode } from "react";

/**
 * Text inside the scene. Scene text is tiny in user units (a tenth of a unit or so), and browsers
 * lay out glyphs at such sizes with rounded metrics: uneven kerning and wobbly letters once the
 * picture is scaled up. So it is set at 100 times the size and scaled back down.
 *
 * Fonts go through `style`, not the font-family attribute: presentation attributes can't read
 * CSS variables.
 */
const K = 100;

export type SceneFont = "ui" | "hand" | "brush";
const FAMILY: Record<SceneFont, string> = { ui: "var(--ui)", hand: "var(--hand)", brush: "var(--brush)" };

export function SceneText({
  x,
  y,
  size,
  children,
  font = "ui",
  weight,
  anchor = "start",
  fill,
  opacity,
  tracking = 0,
  className,
}: {
  x: number;
  y: number;
  /** Font size, in the units of whatever it is drawn in (a decal's, usually). */
  size: number;
  children: ReactNode;
  font?: SceneFont;
  weight?: number;
  anchor?: "start" | "middle" | "end";
  fill: string;
  opacity?: number;
  /** Letter spacing, as a fraction of the font size. */
  tracking?: number;
  className?: string;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${1 / K})`} opacity={opacity}>
      <text
        className={className}
        fontSize={size * K}
        textAnchor={anchor}
        fill={fill}
        style={{
          fontFamily: FAMILY[font],
          fontWeight: weight,
          letterSpacing: tracking ? `${tracking}em` : undefined,
          textRendering: "geometricPrecision",
          fontKerning: "normal",
        }}
      >
        {children}
      </text>
    </g>
  );
}

/**
 * Breaks a line of text into at most `lines` lines of about `width` characters, at spaces where it
 * can, with an ellipsis on the last line if the text runs over.
 */
export function wrapText(text: string, width: number, lines: number): string[] {
  const words = text.trim().split(/\s+/);
  const out: string[] = [];
  let cur = "";
  for (let i = 0; i < words.length; i++) {
    let w = words[i];
    // a single word longer than a line is cut
    if (w.length > width) w = w.slice(0, width - 1) + "…";
    const next = cur ? `${cur} ${w}` : w;
    if (next.length <= width) {
      cur = next;
      continue;
    }
    out.push(cur);
    cur = w;
    if (out.length === lines) {
      cur = "";
      const last = out[lines - 1];
      out[lines - 1] = (last.length >= width ? last.slice(0, width - 1) : last).replace(/[\s,.;:–-]+$/, "") + "…";
      return out;
    }
  }
  if (cur) out.push(cur);
  return out;
}

/*
 * Seven-segment digits, for the bedside alarm clock. Each digit is one unit wide and two tall.
 *   a
 * f   b
 *   g
 * e   c
 *   d
 */
const SEGS: Record<string, string> = {
  "0": "abcdef",
  "1": "bc",
  "2": "abged",
  "3": "abgcd",
  "4": "fgbc",
  "5": "afgcd",
  "6": "afgedc",
  "7": "abc",
  "8": "abcdefg",
  "9": "abcdfg",
};

function segPath(s: string, x: number): string {
  const t = 0.2; // stroke thickness
  const sl = 0.12; // italic slant per unit of height
  const p = (u: number, v: number) => `${(x + u + (2 - v) * sl).toFixed(3)},${v.toFixed(3)}`;
  const h = (v: number) => `M${p(t, v - t / 2)} L${p(1 - t, v - t / 2)} L${p(1 - t / 2, v)} L${p(1 - t, v + t / 2)} L${p(t, v + t / 2)} L${p(t / 2, v)} Z`;
  const vert = (u: number, v0: number, v1: number) => `M${p(u, v0 + t / 2)} L${p(u + t / 2, v0 + t)} L${p(u + t / 2, v1 - t)} L${p(u, v1 - t / 2)} L${p(u - t / 2, v1 - t)} L${p(u - t / 2, v0 + t)} Z`;
  switch (s) {
    case "a":
      return h(t / 2);
    case "g":
      return h(1);
    case "d":
      return h(2 - t / 2);
    case "f":
      return vert(t / 2, 0, 1);
    case "b":
      return vert(1 - t / 2, 0, 1);
    case "e":
      return vert(t / 2, 1, 2);
    default:
      return vert(1 - t / 2, 1, 2);
  }
}

/**
 * "07:45" as lit segments, with the unlit ones faintly visible, as on a real LCD. `h` is the
 * digits' height; the result is drawn from (x, y) at its top left.
 */
export function SevenSeg({ text, x, y, h, on, off }: { text: string; x: number; y: number; h: number; on: string; off: string }) {
  const k = h / 2;
  const lit: string[] = [];
  const dim: string[] = [];
  const dots: number[] = [];
  let cx = 0;
  for (const ch of text) {
    if (ch === ":") {
      dots.push(cx + 0.15);
      cx += 0.55;
      continue;
    }
    const on = SEGS[ch] ?? "";
    for (const s of "abcdefg") (on.includes(s) ? lit : dim).push(segPath(s, cx));
    cx += 1.35;
  }
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`} className="decal-shape">
      <path d={dim.join(" ")} fill={off} />
      <path d={lit.join(" ")} fill={on} />
      {dots.map((d) => (
        <g key={d} fill={on}>
          <circle cx={d + 0.2} cy={0.62} r={0.11} />
          <circle cx={d + 0.08} cy={1.38} r={0.11} />
        </g>
      ))}
    </g>
  );
}

/** The width a `SevenSeg` string takes, in digit-heights. */
export function sevenSegWidth(text: string): number {
  let w = 0;
  for (const ch of text) w += ch === ":" ? 0.55 : 1.35;
  return (w - 0.35 + 0.25) / 2;
}
