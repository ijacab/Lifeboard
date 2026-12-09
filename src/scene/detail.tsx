import { Decal, useLight, useTint } from "../iso/primitives";
import { hull, iso, pts, type P2, type P3 } from "../iso/projection";
import { shade } from "../data/color";
import { PAL } from "./geometry";

/** A small deterministic random, so the drawing is the same every frame. */
export function rnd(seed: number): () => number {
  let s = seed * 9301 + 49297;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

/**
 * Snow lying on an open floor: a soft sheet with a ragged edge that stops short of the walls, and
 * a few deeper drifts. Drawn over the floor and under whatever stands on it.
 */
export function SnowCover({ x0, x1, y0, y1, z, seed = 1, amount = 0.78 }: { x0: number; x1: number; y0: number; y1: number; z: number; seed?: number; amount?: number }) {
  const tint = useTint();
  const r = rnd(seed);
  const ring: P3[] = [];
  const side = (ax: number, ay: number, bx: number, by: number, nx: number, ny: number) => {
    const n = Math.max(3, Math.round(Math.hypot(bx - ax, by - ay) / 0.3));
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const j = 0.06 + r() * 0.16;
      ring.push([ax + (bx - ax) * t + nx * j, ay + (by - ay) * t + ny * j, z]);
    }
  };
  side(x0, y0, x1, y0, 0, 1);
  side(x1, y0, x1, y1, -1, 0);
  side(x1, y1, x0, y1, 0, -1);
  side(x0, y1, x0, y0, 1, 0);
  const drifts = Array.from({ length: Math.max(2, Math.round(((x1 - x0) * (y1 - y0)) / 3)) }, () => {
    const [cx, cy] = iso([x0 + 0.3 + r() * (x1 - x0 - 0.6), y0 + 0.3 + r() * (y1 - y0 - 0.6), z]);
    return { cx, cy, rx: 0.25 + r() * 0.35 };
  });
  const snow = tint("#F4F6FA");
  return (
    <g className="soft">
      <polygon points={pts(...ring)} fill={snow} opacity={amount} />
      {drifts.map((d, i) => (
        <ellipse key={i} cx={d.cx} cy={d.cy} rx={d.rx} ry={d.rx * 0.5} fill={snow} opacity={0.6} />
      ))}
    </g>
  );
}

/** Wood grain: gentle wavy lines along a board's length, in decal units. */
export function Grain({ w, h, color, seed = 1, along = "u", density = 0.09 }: { w: number; h: number; color: string; seed?: number; along?: "u" | "v"; density?: number }) {
  const tint = useTint();
  const r = rnd(seed);
  const len = along === "u" ? w : h;
  const across = along === "u" ? h : w;
  const lines = [];
  for (let a = density * 0.6; a < across; a += density * (0.7 + r() * 0.6)) {
    const amp = 0.012 + r() * 0.025;
    const ph = r() * len;
    let d = "";
    const n = Math.max(4, Math.round(len / 0.25));
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * len;
      const o = a + Math.sin((t + ph) * 3.1) * amp + Math.sin((t + ph) * 7.3) * amp * 0.4;
      d += (i ? " L" : "M") + (along === "u" ? `${t},${o}` : `${o},${t}`);
    }
    const dark = r() > 0.35;
    lines.push(<path key={a} d={d} fill="none" stroke={tint(shade(color, dark ? -0.2 : 0.16))} strokeWidth={0.012 + r() * 0.01} opacity={0.34} />);
  }
  // a knot or two
  const knots = [];
  if (len > 1.2) {
    for (let k = 0; k < 1 + (seed % 2); k++) {
      const kx = r() * len;
      const ky = r() * across;
      const [cx, cy] = along === "u" ? [kx, ky] : [ky, kx];
      knots.push(<ellipse key={k} cx={cx} cy={cy} rx={along === "u" ? 0.07 : 0.03} ry={along === "u" ? 0.03 : 0.07} fill="none" stroke={tint(shade(color, -0.25))} strokeWidth={0.012} opacity={0.35} />);
    }
  }
  return (
    <g className="decal-shape">
      {lines}
      {knots}
    </g>
  );
}

/** A pattern from the scene's shared defs laid over a rectangle of a wall, floor or side. */
export function Texture({ plane, at, size, pattern, opacity = 1 }: { plane: "x" | "y" | "z"; at: P3; size: [number, number]; pattern: string; opacity?: number }) {
  return (
    <Decal plane={plane} at={at} size={size}>
      <rect className="decal-shape" width={size[0]} height={size[1]} fill={`url(#${pattern})`} opacity={opacity} />
    </Decal>
  );
}

/** A log lying along y, its cut end toward the viewer. `at` is the middle of its back end. */
export function Log({ at: [x, y, z], r, len, seed = 1 }: { at: P3; r: number; len: number; seed?: number }) {
  const light = useLight();
  const ring: P2[] = [];
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    ring.push(iso([x + Math.cos(a) * r, y, z + Math.sin(a) * r]));
    ring.push(iso([x + Math.cos(a) * r, y + len, z + Math.sin(a) * r]));
  }
  const body = hull(ring);
  const bark = light.at([x + r, y + len / 2, z], [0.7, 0.7, 0.3])(shade(PAL.soil, -0.05));
  const barkHi = light.at([x, y + len / 2, z + r], [0.3, 0.4, 0.9])(shade(PAL.soil, 0.2));
  const top = iso([x, y, z + r * 0.85]);
  const topF = iso([x, y + len, z + r * 0.85]);
  const rr = rnd(seed);
  return (
    <g>
      <path d={"M" + body.map((p) => p.join(",")).join(" L") + " Z"} fill={bark} />
      <path className="soft" d={`M${top[0]},${top[1]} L${topF[0]},${topF[1]}`} style={{ stroke: barkHi, strokeWidth: r * 0.5, opacity: 0.6, strokeLinecap: "round" }} />
      <Decal plane="y" at={[x - r, y + len, z + r]} size={[2 * r, 2 * r]}>
        <LogEnd r={r} jitter={rr() * 0.3} />
      </Decal>
    </g>
  );
}

function LogEnd({ r, jitter }: { r: number; jitter: number }) {
  const tint = useTint();
  return (
    <g>
      <circle cx={r} cy={r} r={r} fill={tint(shade(PAL.pine, 0.05))} />
      <circle cx={r} cy={r} r={r * 0.97} fill="none" stroke={tint(shade(PAL.soil, -0.1))} strokeWidth={r * 0.12} />
      {[0.72, 0.48, 0.25].map((k) => (
        <circle key={k} className="decal-shape" cx={r + jitter * r * 0.2} cy={r} r={r * k} fill="none" stroke={tint(shade(PAL.pine, -0.25))} strokeWidth={0.012} opacity={0.8} />
      ))}
      <path className="decal-shape" d={`M${r},${r} l${r * 0.5},${-r * 0.35}`} stroke={tint(shade(PAL.pine, -0.35))} strokeWidth={0.012} />
    </g>
  );
}

/** A candle with a small flame (unlit flame colour, it is its own light). */
export function Candle({ at, h = 0.3, lit = true }: { at: P3; h?: number; lit?: boolean }) {
  const light = useLight();
  const [x, y] = iso([at[0], at[1], at[2] + h]);
  const t = light.at([at[0], at[1], at[2] + h / 2], [0.5, 0.6, 0.4]);
  const [bx, by] = iso(at);
  const rx = 0.07 * Math.SQRT2 * 0.866;
  const ry = 0.07 * Math.SQRT2 * 0.5;
  return (
    <g>
      <path d={`M${bx - rx},${by - h} L${bx - rx},${by} A${rx},${ry} 0 0 0 ${bx + rx},${by} L${bx + rx},${by - h} Z`} fill={t(PAL.cream)} />
      <ellipse cx={x} cy={y} rx={rx} ry={ry} fill={t(shade(PAL.cream, 0.1))} />
      <line x1={x} y1={y} x2={x} y2={y - 0.05} stroke={PAL.plum} strokeWidth={0.012} />
      {lit && (
        <g className="soft">
          <circle cx={x} cy={y - 0.12} r={0.28} fill="url(#candle-glow)" />
          <path d={`M${x},${y - 0.2} C${x + 0.04},${y - 0.12} ${x + 0.035},${y - 0.05} ${x},${y - 0.04} C${x - 0.035},${y - 0.05} ${x - 0.04},${y - 0.12} ${x},${y - 0.2} Z`} fill="#FFD98A" />
          <ellipse cx={x} cy={y - 0.07} rx={0.012} ry={0.02} fill="#FFF8E0" />
        </g>
      )}
    </g>
  );
}

/** A small landscape painting in a frame, drawn flat on a wall (decal units). */
export function Painting({ w, h }: { w: number; h: number }) {
  const tint = useTint();
  const f = 0.07;
  const iw = w - 2 * f;
  const ih = h - 2 * f;
  return (
    <g>
      <rect x={0} y={0} width={w} height={h} fill={tint(PAL.walnut)} />
      <rect x={0.015} y={0.015} width={w - 0.03} height={h - 0.03} fill="none" stroke={tint("#E9C77A")} strokeWidth={0.012} opacity={0.7} className="decal-shape" />
      <g transform={`translate(${f},${f})`} className="decal-shape">
        <rect width={iw} height={ih} fill={tint("#9BB3C9")} />
        <rect y={ih * 0.0} width={iw} height={ih * 0.35} fill={tint("#C9B9D6")} opacity={0.6} />
        <circle cx={iw * 0.72} cy={ih * 0.3} r={ih * 0.1} fill={tint("#F6E2B0")} />
        <path d={`M0,${ih * 0.62} Q${iw * 0.3},${ih * 0.38} ${iw * 0.55},${ih * 0.58} T${iw},${ih * 0.5} V${ih} H0 Z`} fill={tint(PAL.sage)} />
        <path d={`M0,${ih * 0.78} Q${iw * 0.4},${ih * 0.6} ${iw},${ih * 0.76} V${ih} H0 Z`} fill={tint(PAL.moss)} />
        <path d={`M${iw * 0.2},${ih * 0.72} l0.03,-0.12 l0.03,0.12 Z M${iw * 0.3},${ih * 0.7} l0.025,-0.1 l0.025,0.1 Z`} fill={tint(shade(PAL.moss, -0.35))} />
      </g>
    </g>
  );
}

/** A clump of bamboo: jointed canes and sprays of narrow leaves. `at` is the middle of its base. */
export function Bamboo({ at: [x, y, z], h = 2.8, seed = 1, n = 5 }: { at: P3; h?: number; seed?: number; n?: number }) {
  const light = useLight();
  const t = light.at([x, y, z + h * 0.6], [0.4, 0.6, 0.6]);
  const r = rnd(seed);
  const canes = [];
  const leaves = [];
  for (let k = 0; k < n; k++) {
    const dx = (r() - 0.5) * 0.5;
    const dy = (r() - 0.5) * 0.4;
    const top = h * (0.75 + r() * 0.25);
    const lean = (r() - 0.5) * 0.35;
    const [bx, by] = iso([x + dx, y + dy, z]);
    const [tx, ty] = iso([x + dx + lean, y + dy, z + top]);
    const col = t(shade("#9BAF62", (r() - 0.5) * 0.2));
    canes.push(<line key={`c${k}`} x1={bx} y1={by} x2={tx} y2={ty} style={{ stroke: col, strokeWidth: 0.07, strokeLinecap: "round" }} />);
    for (let j = 1; j < 6; j++) {
      const f = j / 6;
      const nx = bx + (tx - bx) * f;
      const ny = by + (ty - by) * f;
      canes.push(<line key={`n${k}-${j}`} x1={nx - 0.05} y1={ny} x2={nx + 0.05} y2={ny} style={{ stroke: t(shade("#9BAF62", -0.3)), strokeWidth: 0.025 }} />);
    }
    for (let j = 0; j < 7; j++) {
      const f = 0.45 + r() * 0.55;
      const sx = bx + (tx - bx) * f;
      const sy = by + (ty - by) * f;
      const a = (r() < 0.5 ? -1 : 1) * (0.5 + r() * 1.1);
      const L = 0.32 + r() * 0.2;
      const ex = sx + Math.sin(a) * L;
      const ey = sy - Math.cos(a) * L * 0.6 + L * 0.35;
      const wx = -(ey - sy) * 0.12;
      const wy = (ex - sx) * 0.12;
      leaves.push(
        <path
          key={`l${k}-${j}`}
          d={`M${sx},${sy} Q${(sx + ex) / 2 + wx},${(sy + ey) / 2 + wy} ${ex},${ey} Q${(sx + ex) / 2 - wx},${(sy + ey) / 2 - wy} ${sx},${sy} Z`}
          fill={t(shade("#6F9150", (r() - 0.5) * 0.35))}
        />,
      );
    }
  }
  return (
    <g className="soft">
      {canes}
      {leaves}
    </g>
  );
}

/** Floorboards over a floor face: boards in rows along x, with grain, varied tone and staggered joints. */
export function Planks({ x0, x1, y0, y1, z, color = PAL.oak, width = 0.55 }: { x0: number; x1: number; y0: number; y1: number; z: number; color?: string; width?: number }) {
  const tint = useTint();
  const W = x1 - x0;
  const rows = [];
  let k = 0;
  for (let y = 0; y < y1 - y0 - 0.01; y += width, k++) {
    const r = rnd(k + 3);
    const hgt = Math.min(width, y1 - y0 - y);
    const tone = (r() - 0.5) * 0.14;
    // butt joints, staggered row to row
    const joints = [];
    for (let x = ((k * 1.37) % 1.9) + 0.6; x < W - 0.2; x += 1.9 + r() * 0.8) joints.push(x);
    rows.push(
      <g key={k} transform={`translate(0,${y})`}>
        <rect width={W} height={hgt} fill={tone < 0 ? "#000" : "#fff"} opacity={Math.abs(tone) * 0.9} />
        {joints.map((x, i) => (
          <rect key={i} x={x} width={W - x} height={hgt} fill={i % 2 ? "#000" : "#fff"} opacity={0.03 + r() * 0.05} />
        ))}
        <Grain w={W} h={hgt} color={color} seed={k * 7 + 1} density={0.11} />
        {joints.map((x, i) => (
          <line key={`j${i}`} x1={x} y1={0} x2={x} y2={hgt} stroke={tint(shade(color, -0.45))} strokeWidth={0.03} />
        ))}
        <line x1={0} y1={hgt} x2={W} y2={hgt} stroke={tint(shade(color, -0.5))} strokeWidth={0.04} opacity={0.8} />
        <line x1={0} y1={0.02} x2={W} y2={0.02} stroke={tint(shade(color, 0.3))} strokeWidth={0.02} opacity={0.45} />
      </g>,
    );
  }
  return (
    <Decal plane="z" at={[x0, y0, z]} size={[W, y1 - y0]}>
      <g className="decal-shape">{rows}</g>
    </Decal>
  );
}


/** Screen points around a circle standing on a wall: in the x-z plane ("y" walls) or the y-z plane ("x" walls). */
function wallRing(plane: "x" | "y", [cx, cy, cz]: P3, r: number, n = 28): P2[] {
  const out: P2[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const p: P3 = plane === "y" ? [cx + r * Math.cos(a), cy, cz + r * Math.sin(a)] : [cx, cy - r * Math.cos(a), cz + r * Math.sin(a)];
    out.push(iso(p));
  }
  return out;
}

const path = (ps: readonly P2[]) => "M" + ps.map((p) => `${p[0].toFixed(3)},${p[1].toFixed(3)}`).join(" L") + " Z";

/**
 * A disc standing off a wall by `depth` (clock cases, mirrors, plates): its side band, lit from
 * the room, and its front face. `c` is the centre on the wall's surface.
 */
export function WallDisc({ plane, c, r, depth, color, face }: { plane: "x" | "y"; c: P3; r: number; depth: number; color: string; face?: string }) {
  const light = useLight();
  const out: P3 = plane === "y" ? [c[0], c[1] + depth, c[2]] : [c[0] + depth, c[1], c[2]];
  const side = light.at(out, plane === "y" ? [0.7, 0.3, 0.3] : [0.3, 0.7, 0.3]);
  const front = light.at(out, plane === "y" ? [0, 1, 0] : [1, 0, 0]);
  const band = hull([...wallRing(plane, c, r), ...wallRing(plane, out, r)]);
  return (
    <g>
      <path d={path(band)} fill={side(shade(color, -0.25))} />
      <path d={path(wallRing(plane, out, r))} fill={front(face ?? color)} />
    </g>
  );
}

/**
 * A wall clock that stands off the wall: a soft shadow, the case's rim with a catch-light, a
 * recessed dial with raised hands, and a glint on the glass. Shows the real time.
 */
export function WallClock({ c, r, h, m, rim = PAL.charcoal }: { c: P3; r: number; h: number; m: number; rim?: string }) {
  const tint = useTint();
  const depth = 0.1;
  const ma = (m / 60) * 360;
  const ha = ((h % 12) / 12) * 360 + m / 2;
  const front: P3 = [c[0], c[1] + depth, c[2]];
  const dial = r * 0.86;
  const hand = (len: number, w: number, a: number, k: string, dark: string) => (
    <g key={k}>
      <line x1={r} y1={r + 0.035} x2={r} y2={r + 0.035 - len} stroke="#000" strokeOpacity={0.16} strokeWidth={w} strokeLinecap="round" transform={`rotate(${a} ${r} ${r + 0.035})`} className="decal-shape" />
      <line x1={r} y1={r} x2={r} y2={r - len} stroke={dark} strokeWidth={w} strokeLinecap="round" transform={`rotate(${a} ${r} ${r})`} />
    </g>
  );
  return (
    <g>
      {/* contact shadow on the wall, below and behind the case */}
      <Decal plane="y" at={[c[0] - r, c[1] + 0.005, c[2] + r - 0.07]} size={[2 * r, 2 * r]}>
        <circle className="decal-shape" cx={r + 0.02} cy={r + 0.06} r={r * 1.02} fill="#1E1428" opacity={0.16} />
      </Decal>
      <WallDisc plane="y" c={c} r={r} depth={depth} color={rim} />
      <Decal plane="y" at={[front[0] - r, front[1] + 0.001, front[2] + r]} size={[2 * r, 2 * r]}>
        {/* a bright edge where the rim turns toward the light */}
        <path className="decal-shape" d={`M${r - r * 0.95 * Math.cos(0.6)},${r - r * 0.95 * Math.sin(0.6)} A${r * 0.95},${r * 0.95} 0 0 1 ${r + r * 0.95 * Math.cos(0.6)},${r - r * 0.95 * Math.sin(0.6)}`} fill="none" stroke="#FFFFFF" strokeOpacity={0.35} strokeWidth={0.018} strokeLinecap="round" />
        <circle cx={r} cy={r} r={dial} fill={tint("#F7F3EC")} />
        {/* the dial sits in the case: a shade along its upper rim */}
        <path className="decal-shape" d={`M${r - dial},${r} A${dial},${dial} 0 0 1 ${r + dial},${r} A${dial},${dial * 0.82} 0 0 0 ${r - dial},${r} Z`} fill="#000" opacity={0.08} />
        {Array.from({ length: 60 }, (_, i) => {
          const major = i % 5 === 0;
          if (!major && r < 0.3) return null;
          return <rect key={i} x={r - (major ? 0.012 : 0.005)} y={r - dial + 0.03} width={major ? 0.024 : 0.01} height={i % 15 === 0 ? 0.09 : major ? 0.055 : 0.025} fill={tint(PAL.charcoal)} transform={`rotate(${i * 6} ${r} ${r})`} />;
        })}
        {hand(dial * 0.52, 0.045, ha, "h", tint(PAL.charcoal))}
        {hand(dial * 0.8, 0.028, ma, "m", tint(PAL.charcoal))}
        <circle cx={r} cy={r} r={0.035} fill={tint(PAL.terracotta)} />
        <circle cx={r} cy={r} r={0.013} fill={tint("#F7F3EC")} />
        {/* a glint across the glass */}
        <path className="decal-shape" d={`M${r - dial * 0.75},${r - dial * 0.2} A${dial * 0.8},${dial * 0.8} 0 0 1 ${r + dial * 0.1},${r - dial * 0.78}`} fill="none" stroke="#FFFFFF" strokeOpacity={0.45} strokeWidth={0.035} strokeLinecap="round" />
      </Decal>
    </g>
  );
}
