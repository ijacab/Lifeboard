import type { ReactNode } from "react";
import { Box, Decal, Face, useLight, useTint } from "../iso/primitives";
import { C, hull, iso, planeMatrix, S, type P2, type P3 } from "../iso/projection";
import { shade } from "../data/color";
import { PAL } from "./geometry";
import { direct } from "./lighting";
import { bonsai, fern, maple, monstera, rubber, snake, type FoliageArgs } from "./plants";
import { Blossoms, useBloom } from "./allClear";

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
      {!raw && h > 0.08 && (
        <path
          className="bevel"
          d={`M${cx - rx * 0.92},${cy - h + ry * 0.38} A${rx},${ry} 0 0 0 ${cx + rx * 0.92},${cy - h + ry * 0.38}`}
          fill="none"
          style={{ stroke: lid(shade(top ?? color, 0.45)), strokeWidth: Math.min(0.04, rx * 0.15), opacity: 0.75, strokeLinecap: "round" }}
        />
      )}
      {!raw && h > 0.15 && (
        <path
          className="soft"
          d={`M${cx - rx * 0.55},${cy - h + ry * 0.83} L${cx - rx * 0.55},${cy + ry * 0.83}`}
          style={{ stroke: left(shade(color, 0.3)), strokeWidth: rx * 0.18, opacity: 0.35, strokeLinecap: "round" }}
        />
      )}
    </g>
  );
}

/** Screen points along an ellipse: the projection of a horizontal circle (radius r) centred at a world point. */
export function ringPts(c: P3, r: number, a0 = 0, a1 = Math.PI * 2, n = 24): P2[] {
  const [cx, cy] = iso(c);
  const rx = r * Math.SQRT2 * C;
  const ry = r * Math.SQRT2 * S;
  const out: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
  }
  return out;
}

const poly = (ps: readonly P2[]) => "M" + ps.map((p) => `${p[0].toFixed(3)},${p[1].toFixed(3)}`).join(" L") + " Z";

/** Outline of a truncated cone standing upright: the hull of its two end circles. */
export function frustumOutline(at: P3, r0: number, r1: number, h: number): P2[] {
  return hull([...ringPts(at, r0), ...ringPts([at[0], at[1], at[2] + h], r1)]);
}

/**
 * An upright truncated cone (lampshades, lantern roofs, pots). `r0` is the bottom radius, `r1` the
 * top. Its left and right halves take their own light. `fills` can replace the side paint (for
 * glowing shades); `open` shows the inside through the top.
 */
export function Frustum({ at, r0, r1, h, color, side, inside, open }: { at: P3; r0: number; r1: number; h: number; color: string; side?: string; inside?: string; open?: boolean }) {
  const light = useLight();
  const mid: P3 = [at[0], at[1], at[2] + h / 2];
  const top: P3 = [at[0], at[1], at[2] + h];
  const left = light.at(mid, [0.3, 1, 0.25]);
  const right = light.at(mid, [1, 0.3, 0.25]);
  const outline = frustumOutline(at, r0, r1, h);
  const rightHalf = [...ringPts(top, r1, 0, Math.PI / 2, 10), ...ringPts(at, r0, 0, Math.PI / 2, 10).reverse()];
  return (
    <g>
      <path d={poly(outline)} fill={side ?? left(color)} />
      {!side && <path d={poly(rightHalf)} fill={right(shade(color, -0.2))} style={{ stroke: "none" }} />}
      {open ? (
        <path d={poly(ringPts(top, r1))} fill={inside ?? light.at(top, [0, 0, 1])(shade(color, -0.4))} />
      ) : (
        <path d={poly(ringPts(top, r1))} fill={light.at(top, [0, 0, 1])(shade(color, 0.16))} />
      )}
    </g>
  );
}

/** A soft blob in screen space at a world point (leaves, smoke, cushions seen from afar). */
export function Blob({ at, r, color, raw, sy = 0.85 }: { at: P3; r: number; color: string; raw?: boolean; sy?: number }) {
  const light = useLight();
  const [x, y] = iso(at);
  return <ellipse className="soft" cx={x} cy={y} rx={r} ry={r * sy} fill={raw ? color : light.at(at, [0.4, 0.5, 0.75])(color)} />;
}

export function Rug({ at: [x, y, z], size: [w, d], color, stripe, plain }: { at: P3; size: [number, number]; color: string; stripe?: string; plain?: boolean }) {
  const lift = z + 0.02;
  const s2 = stripe ?? shade(color, 0.35);
  return (
    <g className="soft">
      <Face fill={color} points={[[x, y, lift], [x + w, y, lift], [x + w, y + d, lift], [x, y + d, lift]]} />
      <Decal plane="z" at={[x, y, lift]} size={[w, d]}>
        <RugWeave w={w} d={d} color={color} stripe={s2} plain={plain} />
      </Decal>
    </g>
  );
}

function RugWeave({ w, d, color, stripe, plain }: { w: number; d: number; color: string; stripe: string; plain?: boolean }) {
  const tint = useTint();
  const dark = tint(shade(color, -0.3));
  const lite = tint(stripe);
  const mid = tint(shade(color, 0.12));
  const b = 0.22;
  const diamonds = [];
  const n = Math.max(2, Math.round((w - 2 * b) / 0.62));
  const step = (w - 2 * b - 0.3) / n;
  for (let i = 0; i < n; i++) {
    const cx = b + 0.15 + step * (i + 0.5);
    if (i % 2 === 0) continue;
    const cy = d / 2;
    diamonds.push(<path key={`${i}`} d={`M${cx},${cy - 0.17} L${cx + 0.12},${cy} L${cx},${cy + 0.17} L${cx - 0.12},${cy} Z`} fill={lite} opacity={0.55} />);
    diamonds.push(<path key={`c${i}`} d={`M${cx},${cy - 0.07} L${cx + 0.05},${cy} L${cx},${cy + 0.07} L${cx - 0.05},${cy} Z`} fill={dark} opacity={0.8} />);
  }
  const fringe = [];
  for (let u = 0.08; u < w - 0.04; u += 0.09) {
    fringe.push(<line key={`a${u}`} x1={u} y1={0} x2={u + 0.01} y2={-0.14} />);
    fringe.push(<line key={`b${u}`} x1={u} y1={d} x2={u - 0.01} y2={d + 0.14} />);
  }
  return (
    <g>
      <rect x={0.06} y={0.06} width={w - 0.12} height={d - 0.12} fill="none" stroke={dark} strokeWidth={0.05} />
      <rect x={b} y={b} width={w - 2 * b} height={d - 2 * b} fill="none" stroke={lite} strokeWidth={0.07} opacity={0.85} />
      <rect x={b + 0.1} y={b + 0.1} width={w - 2 * b - 0.2} height={d - 2 * b - 0.2} fill={mid} opacity={0.35} />
      {plain ? (
        <rect x={b + 0.2} y={b + 0.2} width={w - 2 * b - 0.4} height={d - 2 * b - 0.4} fill="none" stroke={lite} strokeWidth={0.02} opacity={0.5} />
      ) : (
        <>
          <line x1={b + 0.15} y1={d / 2 - 0.32} x2={w - b - 0.15} y2={d / 2 - 0.32} stroke={lite} strokeWidth={0.035} strokeDasharray="0.08 0.06" opacity={0.5} />
          <line x1={b + 0.15} y1={d / 2 + 0.32} x2={w - b - 0.15} y2={d / 2 + 0.32} stroke={lite} strokeWidth={0.035} strokeDasharray="0.08 0.06" opacity={0.5} />
          {diamonds}
        </>
      )}
      <rect x={0} y={0} width={w} height={d} fill="url(#weave)" opacity={0.5} />
      <g stroke={lite} strokeWidth={0.025} opacity={0.8}>{fringe}</g>
    </g>
  );
}

export function Table({ at: [x, y, z], size: [w, d], h, color }: { at: P3; size: [number, number]; h: number; color: string }) {
  const leg = 0.13;
  const top = 0.1;
  const apron = 0.14;
  const legC = shade(color, -0.1);
  const i = 0.12;
  return (
    <g>
      <Box at={[x + i, y + i, z]} size={[leg, leg, h - top]} color={legC} />
      <Box at={[x + w - i - leg, y + i, z]} size={[leg, leg, h - top]} color={legC} />
      {/* an apron rail just under the top, set back from its edge */}
      <Box at={[x + i, y + i, z + h - top - apron]} size={[w - 2 * i, d - 2 * i, apron]} color={shade(color, -0.06)} />
      <Box at={[x + i, y + d - i - leg, z]} size={[leg, leg, h - top]} color={legC} />
      <Box at={[x + w - i - leg, y + d - i - leg, z]} size={[leg, leg, h - top]} color={legC} />
      <Box at={[x, y, z + h - top]} size={[w, d, top]} color={color} />
    </g>
  );
}

/**
 * A slim oak chair: tapered legs joined by stretchers, a seat with a fabric pad, and a back of two
 * uprights, a curved top rail and slats. `back` names the side the backrest is on: x0/y0 are away
 * from the viewer, x1/y1 toward.
 */
export function Chair({ at: [x, y, z], back, color, pad = PAL.linen }: { at: P3; back: "x0" | "x1" | "y0" | "y1"; color: string; pad?: string }) {
  const s = 0.85;
  const seat = 0.95;
  const leg = 0.075;
  const t = 0.07;
  const legC = shade(color, -0.12);
  const along = back === "y0" || back === "y1" ? "x" : "y";
  const bx = back === "x1" ? x + s - t : x;
  const by = back === "y1" ? y + s - t : y;
  const top = z + seat + 0.08;
  const H = 0.95;
  const rest = (
    <g>
      {[0.28, 0.5].map((f) =>
        along === "x" ? (
          <Box key={f} at={[bx + s * f, by + 0.015, top]} size={[0.06, t - 0.03, H - 0.2]} color={shade(color, -0.05)} />
        ) : (
          <Box key={f} at={[bx + 0.015, by + s * f, top]} size={[t - 0.03, 0.06, H - 0.2]} color={shade(color, -0.05)} />
        ),
      )}
      {along === "x" ? (
        <>
          <Box at={[bx, by, top]} size={[leg, t, H]} color={legC} />
          <Box at={[bx + s - leg, by, top]} size={[leg, t, H]} color={legC} />
          <Box at={[bx - 0.03, by - 0.01, top + H - 0.2]} size={[s + 0.06, t + 0.02, 0.2]} color={color} soft />
        </>
      ) : (
        <>
          <Box at={[bx, by, top]} size={[t, leg, H]} color={legC} />
          <Box at={[bx, by + s - leg, top]} size={[t, leg, H]} color={legC} />
          <Box at={[bx - 0.01, by - 0.03, top + H - 0.2]} size={[t + 0.02, s + 0.06, 0.2]} color={color} soft />
        </>
      )}
    </g>
  );
  const behind = back === "x0" || back === "y0";
  const lx = [x + 0.04, x + s - leg - 0.04];
  const ly = [y + 0.04, y + s - leg - 0.04];
  return (
    <g>
      {behind && rest}
      <Box at={[lx[0], ly[0], z]} size={[leg, leg, seat]} color={legC} />
      <Box at={[lx[1], ly[0], z]} size={[leg, leg, seat]} color={legC} />
      <Box at={[lx[0], ly[0], z + 0.3]} size={[0.03, s - 0.1, 0.05]} color={legC} />
      <Box at={[lx[0], ly[1], z]} size={[leg, leg, seat]} color={legC} />
      <Box at={[lx[0], ly[1] + 0.02, z + 0.3]} size={[s - 0.1, 0.03, 0.05]} color={legC} />
      <Box at={[lx[1], ly[1], z]} size={[leg, leg, seat]} color={legC} />
      <Box at={[lx[1] + 0.02, ly[0], z + 0.3]} size={[0.03, s - 0.1, 0.05]} color={legC} />
      <Box at={[x, y, z + seat]} size={[s, s, 0.08]} color={color} />
      <Cushion at={[x + 0.07, y + 0.07, z + seat + 0.08]} size={[s - 0.14, s - 0.14, 0.07]} color={pad} />
      {!behind && rest}
    </g>
  );
}

/**
 * Something soft and stuffed: a rounded box whose top swells in the middle, with piping along its
 * near edges and, if `tuft`, a button in the centre with stitched dimples around it.
 */
/**
 * A stuffed scatter pillow standing up against a back cushion or headboard: pointed corners, the
 * edges drawn in between them, a puffed middle catching the light, and creases running in from
 * the corners. `face` is the way it faces (+y or +x); `w` runs across that face, `h` is its
 * height, `lean` tips its top back.
 */
export function Pillow({ at: [x, y, z], w, h, face = "y", lean = 0.25, depth = 0.16, color, pattern }: { at: P3; w: number; h: number; face?: "x" | "y"; lean?: number; depth?: number; color: string; pattern?: string }) {
  const light = useLight();
  const P = (u: number, v: number): P3 => (face === "y" ? [x + u, y - v * lean, z + v] : [x - v * lean, y + w - u, z + v]);
  const t = light.at(P(w / 2, h / 2), face === "y" ? [0, 1, lean] : [1, 0, lean]);
  const pin = Math.min(w, h) * 0.05;
  // the outline: corners poke out, each edge pulled in towards the middle
  const edge = (u0: number, v0: number, u1: number, v1: number, nu: number, nv: number) => {
    const out: P3[] = [];
    for (let k = 1; k <= 6; k++) {
      const s2 = k / 6;
      const sag = Math.sin(Math.PI * s2) * pin;
      out.push(P(u0 + (u1 - u0) * s2 + nu * sag, v0 + (v1 - v0) * s2 + nv * sag));
    }
    return out;
  };
  const ring: P3[] = [P(0, 0), ...edge(0, 0, w, 0, 0, 1), ...edge(w, 0, w, h, -1, 0), ...edge(w, h, 0, h, 0, -1), ...edge(0, h, 0, 0, 1, 0)];
  const d = (pts: P3[]) => "M" + pts.map((q) => iso(q).map((v) => v.toFixed(3)).join(",")).join(" L") + " Z";
  // the puff: a smaller pillow-shaped patch, nudged up towards the light
  const puff: P3[] = ring.map(([px, py, pz]) => {
    const c = P(w * 0.46, h * 0.55);
    return [c[0] + (px - c[0]) * 0.74, c[1] + (py - c[1]) * 0.74, c[2] + (pz - c[2]) * 0.74];
  });
  // its back face, seen past the top and the far side as the pillow's thickness
  const mid = P(w / 2, h / 2);
  const back: P3[] = ring.map(([px, py, pz]) => {
    const q: P3 = [mid[0] + (px - mid[0]) * 0.86, mid[1] + (py - mid[1]) * 0.86, mid[2] + (pz - mid[2]) * 0.86];
    return face === "y" ? [q[0], q[1] - depth, q[2]] : [q[0] - depth, q[1], q[2]];
  });
  const body = hull([...ring, ...back].map((q) => iso(q)));
  const [hx, hy] = iso(P(w * 0.36, h * 0.68));
  const crease = (u: number, v: number, k: number) => {
    const a = iso(P(u, v));
    const b = iso(P(u + (w / 2 - u) * 0.26, v + (h / 2 - v) * 0.24));
    return <path key={k} d={`M${a[0].toFixed(3)},${a[1].toFixed(3)} L${b[0].toFixed(3)},${b[1].toFixed(3)}`} />;
  };
  const shadowLine = d(ring.map(([px, py, pz]) => [px, py, pz - 0.02] as P3));
  return (
    <g className="soft">
      <path d={shadowLine} fill="#1E1428" opacity={0.12} />
      <path d={"M" + body.map((q) => q.map((v) => v.toFixed(3)).join(",")).join(" L") + " Z"} fill={t(shade(color, -0.2))} style={{ strokeLinejoin: "round" }} />
      <path d={d(ring)} fill={t(shade(color, -0.1))} />
      {pattern && <path d={d(ring)} fill={`url(#${pattern})`} opacity={0.5} />}
      <path d={d(puff)} fill={t(shade(color, 0.06))} />
      <ellipse cx={hx} cy={hy} rx={w * 0.2} ry={h * 0.13} fill={t(shade(color, 0.22))} opacity={0.45} />
      <g fill="none" style={{ stroke: t(shade(color, -0.32)), strokeWidth: 0.016, opacity: 0.55, strokeLinecap: "round" }}>
        {crease(0, 0, 0)}
        {crease(w, 0, 1)}
        {crease(w, h, 2)}
        {crease(0, h, 3)}
      </g>
      <path d={d(ring)} fill="none" style={{ stroke: t(shade(color, 0.22)), strokeWidth: 0.014, opacity: 0.5 }} />
    </g>
  );
}

export function Cushion({ at: [x, y, z], size: [w, d, h], color, tuft, crease }: { at: P3; size: P3; color: string; tuft?: boolean; crease?: boolean }) {
  const light = useLight();
  const topC = light.at([x + w / 2, y + d / 2, z + h], [0, 0, 1]);
  const frontC = light.at([x + w / 2, y + d, z + h / 2], [0, 1, 0]);
  const inset = Math.min(w, d) * 0.2;
  const swell: P3[] = [
    [x + inset, y + inset, z + h],
    [x + w - inset, y + inset, z + h],
    [x + w - inset, y + d - inset, z + h],
    [x + inset, y + d - inset, z + h],
  ];
  const A = iso([x + 0.03, y + d, z + h]);
  const B = iso([x + w, y + d, z + h]);
  const Cc = iso([x + w, y + 0.03, z + h]);
  const pipe = { stroke: topC(shade(color, 0.35)), strokeWidth: Math.min(0.025, h * 0.3), opacity: 0.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const [mx, my] = iso([x + w / 2, y + d / 2, z + h]);
  const dimple = (u: number, v: number, k: number) => {
    const [px, py] = iso([x + w * u, y + d * v, z + h]);
    return <circle key={k} cx={px} cy={py} r={0.018} fill={topC(shade(color, -0.3))} opacity={0.5} />;
  };
  return (
    <g className="soft">
      <Box at={[x, y, z]} size={[w, d, h]} color={color} soft />
      <path d={`M${swell.map((p) => iso(p).join(",")).join(" L")} Z`} fill={topC(shade(color, 0.3))} opacity={0.22} style={{ stroke: topC(shade(color, 0.3)), strokeWidth: inset * 0.9, strokeLinejoin: "round", strokeOpacity: 0.22 }} />
      <path d={`M${A[0]},${A[1]} L${B[0]},${B[1]} L${Cc[0]},${Cc[1]}`} fill="none" style={pipe} />
      {crease && (() => {
        const [p0, p1] = iso([x + w * 0.5, y + d, z + h * 0.92]);
        const [q0, q1] = iso([x + w * 0.5, y + d, z + h * 0.45]);
        return <path d={`M${p0},${p1} Q${p0 + 0.04},${(p1 + q1) / 2} ${q0},${q1}`} fill="none" style={{ stroke: frontC(shade(color, -0.3)), strokeWidth: 0.02, opacity: 0.55, strokeLinecap: "round" }} />;
      })()}
      {tuft && (
        <>
          {[[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]].map(([u, v], k) => dimple(u, v, k))}
          <circle cx={mx} cy={my} r={0.03} fill={topC(shade(color, -0.35))} />
          <circle cx={mx - 0.008} cy={my - 0.008} r={0.012} fill={topC(shade(color, 0.3))} />
        </>
      )}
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
        const el = (
          <g key={i}>
            <Box at={[cx, y, z]} size={[w, depth, h]} color={c} />
            <Decal plane="y" at={[cx, y + depth, z + h]} size={[w, h]}>
              <Spine w={w} h={h} color={c} kind={i % 3} />
            </Decal>
          </g>
        );
        cx += w + 0.015;
        return el;
      })}
    </g>
  );
}

function Spine({ w, h, color, kind }: { w: number; h: number; color: string; kind: number }) {
  const tint = useTint();
  const band = tint(kind === 1 ? "#E9C77A" : shade(color, -0.35));
  const label = tint(shade(color, 0.45));
  return (
    <g className="decal-shape">
      <rect x={0} y={0.07} width={w} height={0.035} fill={band} />
      <rect x={0} y={h - 0.1} width={w} height={0.035} fill={band} />
      {kind !== 2 && <rect x={w * 0.22} y={h * 0.3} width={w * 0.56} height={h * 0.22} rx={0.01} fill={label} opacity={0.8} />}
      {kind === 2 && <rect x={0} y={0.14} width={w} height={0.02} fill={band} />}
      <rect x={0} y={0} width={w * 0.18} height={h} fill={tint(shade(color, 0.25))} opacity={0.4} />
    </g>
  );
}

export type PlantKind = "rubber" | "monstera" | "snake" | "fern" | "bonsai" | "maple";

const FOLIAGE: Record<PlantKind, (a: FoliageArgs) => ReactNode[]> = { rubber, monstera, snake, fern, bonsai, maple };
const LEAF: Record<PlantKind, string> = {
  rubber: PAL.moss,
  monstera: "#4F7F52",
  snake: "#4C6E4A",
  fern: "#7FA25A",
  bonsai: "#557A4A",
  maple: "#C0472F",
};

/**
 * A potted plant. `kind` picks the plant; the pot suits it (a tall pot for a snake plant, a shallow
 * glazed tray for a bonsai, a tapered planter for a maple).
 */
export function Plant({ at, pot = PAL.brick, leaf, scale = 1, kind = "rubber" }: { at: P3; pot?: string; leaf?: string; scale?: number; kind?: PlantKind }) {
  const light = useLight();
  const bloom = useBloom();
  const [x, y, z] = at;
  const r = 0.32 * scale;
  const ph = (kind === "snake" ? 0.7 : kind === "bonsai" ? 0.14 : 0.55) * scale;
  const [bx, by] = iso([x, y, z + ph]);
  const t = light.at([x, y, z + ph + 0.6 * scale], [0.4, 0.5, 0.75]);
  const leaves = FOLIAGE[kind]({ bx, by: by - 0.02 * scale, scale, leaf: leaf ?? LEAF[kind], t });
  const [px, py] = iso([x, y, z + ph]);
  const rx = r * Math.SQRT2 * C;
  const ry = r * Math.SQRT2 * S;
  let vessel: ReactNode;
  if (kind === "bonsai") {
    const w = 0.85 * scale;
    const d = 0.6 * scale;
    vessel = (
      <>
        <Box at={[x - w / 2 + 0.06 * scale, y - d / 2 + 0.06 * scale, z]} size={[w - 0.12 * scale, d - 0.12 * scale, 0.04 * scale]} color={shade(pot, -0.2)} />
        <Box at={[x - w / 2, y - d / 2, z + 0.04 * scale]} size={[w, d, ph - 0.04 * scale]} color={pot} />
        <Face fill={t(PAL.soil)} points={[[x - w / 2 + 0.05 * scale, y - d / 2 + 0.05 * scale, z + ph + 0.002], [x + w / 2 - 0.05 * scale, y - d / 2 + 0.05 * scale, z + ph + 0.002], [x + w / 2 - 0.05 * scale, y + d / 2 - 0.05 * scale, z + ph + 0.002], [x - w / 2 + 0.05 * scale, y + d / 2 - 0.05 * scale, z + ph + 0.002]]} raw />
        <ellipse cx={px - 0.25 * scale} cy={py - 0.02 * scale} rx={0.09 * scale} ry={0.05 * scale} fill={t("#8D8A86")} className="soft" />
      </>
    );
  } else if (kind === "maple") {
    vessel = (
      <>
        <Frustum at={at} r0={r * 0.7} r1={r} h={ph * 0.92} color={pot} />
        <Cyl at={[x, y, z + ph * 0.92]} r={r * 1.04} h={ph * 0.08} color={shade(pot, 0.06)} />
        <ellipse cx={px} cy={py} rx={rx * 0.88} ry={ry * 0.88} fill={t(PAL.soil)} className="soft" />
      </>
    );
  } else {
    const pr = kind === "snake" ? r * 0.8 : r;
    vessel = (
      <>
        <Cyl at={at} r={pr * 0.85} h={ph * 0.8} color={pot} />
        <Cyl at={[x, y, z + ph * 0.8]} r={pr} h={ph * 0.2} color={shade(pot, 0.06)} />
        <ellipse cx={px} cy={py} rx={(rx * 0.82 * pr) / r} ry={(ry * 0.82 * pr) / r} fill={t(PAL.soil)} className="soft" />
      </>
    );
  }
  const [gx, gy] = iso([x, y, z]);
  const foot = kind === "bonsai" ? 0.62 * scale : r * 1.25;
  return (
    <g>
      <ellipse cx={gx} cy={gy} rx={foot * Math.SQRT2 * C} ry={foot * Math.SQRT2 * S} fill="url(#floor-shadow)" className="soft" />
      {vessel}
      <g className="soft">{leaves}</g>
      {bloom && <Blossoms bx={bx} by={by} scale={scale} />}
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

/**
 * An open stair of oak treads. `along` is the way it climbs: "x" (fixed into a back wall, the
 * treads reaching toward the viewer) or "-y" (climbing away from the viewer on a steel stringer,
 * with a glass balustrade on its open side). `at` is the near corner of the bottom tread's footprint.
 */
export function FloatingStair({ at: [x0, y0, z0], along, run, rise, steps, depth, color = PAL.lightOak }: { at: P3; along: "x" | "-y"; run: number; rise: number; steps: number; depth: number; color?: string }) {
  const light = useLight();
  const steel = light.at([x0, y0, z0 + (rise * steps) / 2], [0.5, 0.5, 0.5])(PAL.charcoal);
  const railZ = 0.95;
  const line = (a: P3, b: P3, w: number, key?: number | string) => {
    const [ax, ay] = iso(a);
    const [bx, by] = iso(b);
    return <line key={key} x1={ax} y1={ay} x2={bx} y2={by} style={{ stroke: steel, strokeWidth: w, strokeLinecap: "round" }} />;
  };
  if (along === "x") {
    const treads = [];
    for (let i = 0; i < steps; i++) treads.push(<Box key={i} at={[x0 + i * run, y0, z0 + rise * (i + 1) - 0.08]} size={[run + 0.03, depth, 0.08]} color={color} />);
    const ry = y0 + depth - 0.07;
    return (
      <g>
        {treads}
        {[1, 5, 9].filter((i) => i < steps).map((i) => line([x0 + run * (i + 0.5), ry, z0 + rise * (i + 1)], [x0 + run * (i + 0.5), ry, z0 + rise * (i + 1) + railZ], 0.035, i))}
        {line([x0 + run * 0.5, ry, z0 + rise + railZ], [x0 + run * (steps - 0.5), ry, z0 + rise * steps + railZ], 0.045)}
      </g>
    );
  }
  // climbing toward -y: far treads first
  const treads = [];
  for (let i = steps - 1; i >= 0; i--) {
    const y = y0 - (i + 1) * run;
    treads.push(<Box key={i} at={[x0, y, z0 + rise * (i + 1) - 0.08]} size={[depth, run + 0.03, 0.08]} color={color} />);
  }
  const xc = x0 + depth / 2;
  const xe = x0 + depth;
  const yTop = y0 - steps * run;
  const glass: P3[] = [
    [xe, y0 - run * 0.5, z0 + rise + 0.05],
    [xe, yTop + run * 0.5, z0 + rise * steps + 0.05],
    [xe, yTop + run * 0.5, z0 + rise * steps + railZ],
    [xe, y0 - run * 0.5, z0 + rise + railZ],
  ];
  // the stringer: a steel plate whose top edge runs through the back corners of the treads'
  // undersides, so it sits wholly under them, rising from the floor to the landing
  const zEnd = z0 + rise * steps - 0.08;
  const plate = 0.26;
  const yAt = (dz: number) => y0 - (run * dz) / rise;
  const stringer: P3[] = [[xc + 0.05, yAt(0.08), z0], [xc + 0.05, yTop, zEnd], [xc + 0.05, yTop, zEnd - plate], [xc + 0.05, yAt(0.08 + plate), z0]];
  const posts = [1, 5, 9].filter((i) => i < steps);
  const xi = x0 + 0.06;
  return (
    <g>
      <Face fill="#5E5D66" points={stringer} />
      {treads}
      {/* the inner handrail, on slim posts from the treads */}
      {posts.map((i) => line([xi, y0 - run * (i + 0.5), z0 + rise * (i + 1)], [xi, y0 - run * (i + 0.5), z0 + rise * (i + 1) + railZ], 0.028, `p${i}`))}
      {line([xi, y0 - run * 0.5, z0 + rise + railZ], [xi, yTop + run * 0.5, z0 + rise * steps + railZ], 0.032)}
      <Face raw fill="#CFE3EA" points={glass} opacity={0.16} className="soft" />
      {posts.map((i) => line([xe, y0 - run * (i + 0.5), z0 + rise * (i + 1) + 0.05], [xe, y0 - run * (i + 0.5), z0 + rise * (i + 1) + railZ], 0.025, `g${i}`))}
      {line(glass[3], glass[2], 0.045)}
      {line(glass[0], glass[1], 0.016)}
    </g>
  );
}
