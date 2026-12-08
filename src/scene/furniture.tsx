import type { ReactNode } from "react";
import { Box, Face, useLight, useSvgId, useTint } from "../iso/primitives";
import { C, iso, planeMatrix, S, type P3 } from "../iso/projection";
import { shade } from "../data/color";
import { PAL } from "./geometry";
import { direct } from "./lighting";

/** An upright cylinder (pots, jars, stools). Its left side, right side and top each take their own light. */
export function Cyl({ at, r, h, color, top, raw }: { at: P3; r: number; h: number; color: string; top?: string; raw?: boolean }) {
  const light = useLight();
  const mid: P3 = [at[0], at[1], at[2] + h / 2];
  const keep = (c: string) => c;
  const left = raw ? keep : light.at(mid, [0.3, 1, 0]);
  const right = raw ? keep : light.at(mid, [1, 0.3, 0]);
  const lid = raw ? keep : light.at([at[0], at[1], at[2] + h], [0, 0, 1]);
  const [cx, cy] = iso(at);
  const rx = r * Math.SQRT2 * C;
  const ry = r * Math.SQRT2 * S;
  return (
    <g>
      <path
        d={`M${cx - rx},${cy - h} L${cx - rx},${cy} A${rx},${ry} 0 0 0 ${cx + rx},${cy} L${cx + rx},${cy - h} Z`}
        fill={left(color)}
      />
      <path
        d={`M${cx},${cy - h + ry} L${cx},${cy + ry} A${rx},${ry} 0 0 0 ${cx + rx},${cy} L${cx + rx},${cy - h} Z`}
        fill={right(shade(color, -0.2))}
        stroke="none"
      />
      <ellipse cx={cx} cy={cy - h} rx={rx} ry={ry} fill={lid(top ?? shade(color, 0.18))} />
    </g>
  );
}

/** A soft blob in screen space at a world point (leaves, smoke, cushions seen from afar). */
export function Blob({ at, r, color, raw, sy = 0.85 }: { at: P3; r: number; color: string; raw?: boolean; sy?: number }) {
  const light = useLight();
  const [x, y] = iso(at);
  return <ellipse className="soft" cx={x} cy={y} rx={r} ry={r * sy} fill={raw ? color : light.at(at, [0.4, 0.5, 0.75])(color)} />;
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

/**
 * Lampshade. Lit, it is a light source: the fabric glows from inside, hottest at the rim, the bulb
 * shows through the top, and a tight glare sits around it. Hanging if `cord` is given.
 */
export function Shade({ at, lit, color = PAL.honey, cord, size = 0.55 }: { at: P3; lit: boolean; color?: string; cord?: number; size?: number }) {
  const light = useLight();
  const id = useSvgId("sh");
  const t = light.at(at, [0.4, 0.6, 0.7]);
  const [x, y] = iso(at);
  const w = size;
  const body = `M${x - w * 0.45},${y - w * 0.7} L${x + w * 0.45},${y - w * 0.7} L${x + w},${y} Q${x},${y + w * 0.3} ${x - w},${y} Z`;
  const amb = light.env ? (light.env.ambient[0] + light.env.ambient[1] + light.env.ambient[2]) / 3 : 1;
  const glare = Math.max(0.25, 1 - amb * 0.75);
  return (
    <g>
      {cord !== undefined && <line x1={x} y1={y - cord} x2={x} y2={y - size * 0.7} stroke={t(PAL.plum)} strokeWidth={0.04} />}
      {lit ? (
        <>
          <defs>
            <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={shade(color, -0.05)} />
              <stop offset="0.6" stopColor={shade(color, 0.3)} />
              <stop offset="1" stopColor="#FFF4DA" />
            </linearGradient>
            <radialGradient id={`${id}g`}>
              <stop offset="0" stopColor="#FFF1CC" stopOpacity={0.95} />
              <stop offset="0.3" stopColor="#FFD58A" stopOpacity={0.45} />
              <stop offset="0.65" stopColor="#FFB45A" stopOpacity={0.12} />
              <stop offset="1" stopColor="#FFA040" stopOpacity={0} />
            </radialGradient>
          </defs>
          <path d={body} fill={`url(#${id}s)`} />
          <ellipse cx={x} cy={y - w * 0.7} rx={w * 0.45} ry={w * 0.14} fill="#FFF8E8" className="soft" />
          <ellipse cx={x} cy={y + w * 0.06} rx={w * 0.95} ry={w * 0.12} fill="#FFF6E0" opacity={0.85} className="soft" />
          <circle className="bloom" cx={x} cy={y - w * 0.25} r={w * 2.4} fill={`url(#${id}g)`} opacity={glare} />
        </>
      ) : (
        <path d={body} fill={t(shade(color, -0.25))} />
      )}
    </g>
  );
}

/**
 * Darkening where walls meet the floor and each other: light reaches into a corner less easily.
 * Uses the shared gradients the scene defines (ao-t, ao-b, ao-l, ao-r).
 */
export function CornerShade({ x0, x1, y0, y1, z, h, left = true, w = 0.75 }: { x0: number; x1: number; y0: number; y1: number; z: number; h: number; left?: boolean; w?: number }) {
  return (
    <g className="soft corner-shade" aria-hidden="true">
      <g transform={planeMatrix("z", [x0, y0, z])}>
        <rect width={x1 - x0} height={w} fill="url(#ao-t)" />
      </g>
      <g transform={planeMatrix("y", [x0, y0, z + w])}>
        <rect width={x1 - x0} height={w} fill="url(#ao-b)" />
      </g>
      {left && (
        <>
          <g transform={planeMatrix("z", [x0, y0, z])}>
            <rect width={w} height={y1 - y0} fill="url(#ao-l)" />
          </g>
          <g transform={planeMatrix("x", [x0, y1, z + w])}>
            <rect width={y1 - y0} height={w} fill="url(#ao-b)" />
          </g>
          <g transform={planeMatrix("y", [x0, y0, z + h])}>
            <rect width={w * 0.8} height={h} fill="url(#ao-l)" />
          </g>
          <g transform={planeMatrix("x", [x0, y0 + w * 0.8, z + h])}>
            <rect width={w * 0.8} height={h} fill="url(#ao-r)" />
          </g>
        </>
      )}
    </g>
  );
}

/**
 * A soft shadow on the floor under something standing on it, pushed a little away from the
 * strongest lamp so it reads as cast by that lamp. Uses the scene's shared `floor-shadow` gradient.
 */
export function FloorShadow({ at: [x, y, z], size: [w, d], h = 1 }: { at: P3; size: [number, number]; h?: number }) {
  const light = useLight();
  const c: P3 = [x + w / 2, y + d / 2, z];
  let ox = 0;
  let oy = 0;
  let best = 0;
  for (const L of light.env?.lights ?? []) {
    const k = direct(L, c, [0, 0, 1]);
    if (k > best && L.at[2] > z + h) {
      best = k;
      const vx = c[0] - L.at[0];
      const vy = c[1] - L.at[1];
      const len = Math.hypot(vx, vy) || 1;
      const push = Math.min(0.45, (h * len) / Math.max(0.5, L.at[2] - z - h) * 0.35);
      ox = (vx / len) * push;
      oy = (vy / len) * push;
    }
  }
  const pad = 0.22;
  return (
    <g className="soft" transform={planeMatrix("z", [x + ox, y + oy, z + 0.015])} aria-hidden="true">
      <rect x={-pad} y={-pad} width={w + 2 * pad} height={d + 2 * pad} rx={Math.min(w, d) * 0.3 + pad} fill="url(#floor-shadow)" opacity={0.55 + Math.min(0.4, best * 0.4)} />
    </g>
  );
}

/** Sticky note or paper square on a wall plane, in decal units. */
export function Paper({ x, y, w, h, color, rot = 0 }: { x: number; y: number; w: number; h: number; color: string; rot?: number }) {
  const tint = useTint();
  return <rect x={x} y={y} width={w} height={h} fill={tint(color)} transform={`rotate(${rot} ${x + w / 2} ${y + h / 2})`} className="decal-shape" />;
}
