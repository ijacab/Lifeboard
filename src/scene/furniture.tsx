import type { ReactNode } from "react";
import { Box, Face, useTint } from "../iso/primitives";
import { C, iso, S, type P3 } from "../iso/projection";
import { shade } from "../data/color";
import { PAL } from "./geometry";

/** An upright cylinder (pots, jars, stools). */
export function Cyl({ at, r, h, color, top, raw }: { at: P3; r: number; h: number; color: string; top?: string; raw?: boolean }) {
  const tint = useTint();
  const t = (c: string) => (raw ? c : tint(c));
  const [cx, cy] = iso(at);
  const rx = r * Math.SQRT2 * C;
  const ry = r * Math.SQRT2 * S;
  return (
    <g>
      <path
        d={`M${cx - rx},${cy - h} L${cx - rx},${cy} A${rx},${ry} 0 0 0 ${cx + rx},${cy} L${cx + rx},${cy - h} Z`}
        fill={t(color)}
      />
      <path
        d={`M${cx},${cy - h + ry} L${cx},${cy + ry} A${rx},${ry} 0 0 0 ${cx + rx},${cy} L${cx + rx},${cy - h} Z`}
        fill={t(shade(color, -0.2))}
        stroke="none"
      />
      <ellipse cx={cx} cy={cy - h} rx={rx} ry={ry} fill={t(top ?? shade(color, 0.18))} />
    </g>
  );
}

/** A soft blob in screen space at a world point (leaves, smoke, cushions seen from afar). */
export function Blob({ at, r, color, raw, sy = 0.85 }: { at: P3; r: number; color: string; raw?: boolean; sy?: number }) {
  const tint = useTint();
  const [x, y] = iso(at);
  return <ellipse className="soft" cx={x} cy={y} rx={r} ry={r * sy} fill={raw ? color : tint(color)} />;
}

export function Rug({ at: [x, y, z], size: [w, d], color, stripe }: { at: P3; size: [number, number]; color: string; stripe?: string }) {
  const lift = z + 0.02;
  return (
    <g className="soft">
      <Face fill={color} points={[[x, y, lift], [x + w, y, lift], [x + w, y + d, lift], [x, y + d, lift]]} />
      {stripe && (
        <>
          <Face fill={stripe} points={[[x + 0.25, y + 0.25, lift], [x + w - 0.25, y + 0.25, lift], [x + w - 0.25, y + 0.45, lift], [x + 0.25, y + 0.45, lift]]} />
          <Face fill={stripe} points={[[x + 0.25, y + d - 0.45, lift], [x + w - 0.25, y + d - 0.45, lift], [x + w - 0.25, y + d - 0.25, lift], [x + 0.25, y + d - 0.25, lift]]} />
        </>
      )}
    </g>
  );
}

export function Table({ at: [x, y, z], size: [w, d], h, color }: { at: P3; size: [number, number]; h: number; color: string }) {
  const leg = 0.18;
  const top = 0.16;
  return (
    <g>
      <Box at={[x + 0.1, y + 0.1, z]} size={[leg, leg, h - top]} color={shade(color, -0.1)} />
      <Box at={[x + w - 0.1 - leg, y + 0.1, z]} size={[leg, leg, h - top]} color={shade(color, -0.1)} />
      <Box at={[x + 0.1, y + d - 0.1 - leg, z]} size={[leg, leg, h - top]} color={shade(color, -0.1)} />
      <Box at={[x + w - 0.1 - leg, y + d - 0.1 - leg, z]} size={[leg, leg, h - top]} color={shade(color, -0.1)} />
      <Box at={[x, y, z + h - top]} size={[w, d, top]} color={color} />
    </g>
  );
}

/** A chair. `back` names the side the backrest is on: x0/y0 are away from the viewer, x1/y1 toward. */
export function Chair({ at: [x, y, z], back, color }: { at: P3; back: "x0" | "x1" | "y0" | "y1"; color: string }) {
  const s = 0.9;
  const seat = 1.0;
  const leg = 0.14;
  const t = 0.16;
  const rest = {
    x0: <Box at={[x, y, z + seat]} size={[t, s, 1.0]} color={color} />,
    x1: <Box at={[x + s - t, y, z + seat]} size={[t, s, 1.0]} color={color} />,
    y0: <Box at={[x, y, z + seat]} size={[s, t, 1.0]} color={color} />,
    y1: <Box at={[x, y + s - t, z + seat]} size={[s, t, 1.0]} color={color} />,
  }[back];
  const behind = back === "x0" || back === "y0";
  return (
    <g>
      {behind && rest}
      <Box at={[x + 0.05, y + 0.05, z]} size={[leg, leg, seat]} color={shade(color, -0.15)} />
      <Box at={[x + s - leg - 0.05, y + 0.05, z]} size={[leg, leg, seat]} color={shade(color, -0.15)} />
      <Box at={[x + 0.05, y + s - leg - 0.05, z]} size={[leg, leg, seat]} color={shade(color, -0.15)} />
      <Box at={[x + s - leg - 0.05, y + s - leg - 0.05, z]} size={[leg, leg, seat]} color={shade(color, -0.15)} />
      <Box at={[x, y, z + seat]} size={[s, s, 0.14]} color={color} />
      {!behind && rest}
    </g>
  );
}

/** A shelf board fixed to a back wall (y-plane), with whatever sits on it passed as children. */
export function WallShelf({ at: [x, y, z], w, color, children }: { at: P3; w: number; color: string; children?: ReactNode }) {
  return (
    <g>
      <Box at={[x, y, z - 0.12]} size={[w, 0.7, 0.12]} color={color} />
      {children}
    </g>
  );
}

/** A row of books standing on a surface, spines facing +y. */
export function Books({ at: [x, y, z], colors, depth = 0.6, tall = 0.8 }: { at: P3; colors: string[]; depth?: number; tall?: number }) {
  let cx = x;
  return (
    <g>
      {colors.map((c, i) => {
        const w = 0.16 + ((i * 37) % 5) * 0.025;
        const h = tall - ((i * 53) % 4) * 0.08;
        const el = <Box key={i} at={[cx, y, z]} size={[w, depth, h]} color={c} />;
        cx += w + 0.015;
        return el;
      })}
    </g>
  );
}

export function Plant({ at, pot = PAL.brick, leaf = PAL.moss, scale = 1 }: { at: P3; pot?: string; leaf?: string; scale?: number }) {
  const [x, y, z] = at;
  const ph = 0.55 * scale;
  return (
    <g>
      <Cyl at={at} r={0.32 * scale} h={ph} color={pot} />
      <Blob at={[x - 0.15 * scale, y + 0.1, z + ph + 0.45 * scale]} r={0.42 * scale} color={shade(leaf, -0.12)} />
      <Blob at={[x + 0.2 * scale, y - 0.1, z + ph + 0.65 * scale]} r={0.4 * scale} color={leaf} />
      <Blob at={[x, y + 0.2, z + ph + 0.3 * scale]} r={0.36 * scale} color={shade(leaf, 0.12)} />
    </g>
  );
}

/** Lampshade that glows when lit. Hanging if `cord` is given. */
export function Shade({ at, lit, color = PAL.honey, cord, size = 0.55 }: { at: P3; lit: boolean; color?: string; cord?: number; size?: number }) {
  const tint = useTint();
  const [x, y] = iso(at);
  const w = size;
  return (
    <g>
      {cord !== undefined && <line x1={x} y1={y - cord} x2={x} y2={y - size * 0.7} stroke={tint(PAL.plum)} strokeWidth={0.04} />}
      {lit && <ellipse cx={x} cy={y + 0.05} rx={w * 0.7} ry={w * 0.22} fill="#FFE6A8" className="soft" />}
      <path
        d={`M${x - w * 0.45},${y - w * 0.7} L${x + w * 0.45},${y - w * 0.7} L${x + w},${y} Q${x},${y + w * 0.3} ${x - w},${y} Z`}
        fill={lit ? color : tint(shade(color, -0.25))}
      />
    </g>
  );
}

/** Sticky note or paper square on a wall plane, in decal units. */
export function Paper({ x, y, w, h, color, rot = 0 }: { x: number; y: number; w: number; h: number; color: string; rot?: number }) {
  const tint = useTint();
  return <rect x={x} y={y} width={w} height={h} fill={tint(color)} transform={`rotate(${rot} ${x + w / 2} ${y + h / 2})`} className="decal-shape" />;
}
