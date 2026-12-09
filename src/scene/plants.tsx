import { shade } from "../data/color";
import { seeded } from "./seeded";

/** Leaves are drawn straight in screen space from the top of the pot; `t` lights a colour. */
export interface FoliageArgs {
  bx: number;
  by: number;
  scale: number;
  leaf: string;
  t: (c: string) => string;
}

const f = (v: number) => v.toFixed(3);

/** Broad, rounded leaves on short stems: a rubber plant. */
export function rubber({ bx, by, scale, leaf, t }: FoliageArgs) {
  const spec: [number, number, number, number][] = [
    [-128, 0.62, 0.3, -0.22], [132, 0.6, 0.3, -0.2], [-80, 0.78, 0.34, -0.1], [84, 0.74, 0.34, -0.06],
    [-38, 0.9, 0.36, 0.02], [30, 0.88, 0.36, 0.06], [-4, 1.0, 0.36, 0.12], [-58, 0.55, 0.28, 0.16], [60, 0.52, 0.28, 0.2],
  ];
  return spec.map(([a, len, wd, tone], i) => {
    const L = len * scale;
    const W = wd * scale;
    const rad = (a * Math.PI) / 180;
    const ux = Math.sin(rad);
    const uy = -Math.cos(rad) * 0.85 + 0.1;
    const nx = -uy;
    const ny = ux;
    const sx = bx + ux * L * 0.3;
    const sy = by + uy * L * 0.3 - 0.05 * scale;
    const tx = sx + ux * L * 0.75;
    const ty = sy + uy * L * 0.75 + Math.abs(ux) * 0.12 * L;
    const P = (g: number, h: number) => `${f(sx + (tx - sx) * g + nx * W * h)},${f(sy + (ty - sy) * g + ny * W * h)}`;
    const fill = t(shade(leaf, tone));
    const rib = t(shade(leaf, tone + 0.3));
    const edge = t(shade(leaf, tone - 0.25));
    return (
      <g key={i}>
        <path d={`M${f(bx)},${f(by)} Q${f((bx + sx) / 2 + nx * 0.03)},${f((by + sy) / 2)} ${f(sx)},${f(sy)}`} fill="none" style={{ stroke: edge, strokeWidth: 0.03 * scale }} />
        <path d={`M${f(sx)},${f(sy)} C${P(0.15, 0.75)} ${P(0.7, 0.6)} ${f(tx)},${f(ty)} C${P(0.7, -0.6)} ${P(0.15, -0.75)} ${f(sx)},${f(sy)} Z`} fill={fill} />
        <path d={`M${f(sx)},${f(sy)} C${P(0.15, -0.75)} ${P(0.7, -0.6)} ${f(tx)},${f(ty)} L${P(0.98, 0)} C${P(0.6, -0.1)} ${P(0.2, -0.1)} ${f(sx)},${f(sy)} Z`} fill={edge} opacity={0.35} />
        <path d={`M${f(sx)},${f(sy)} L${f(tx)},${f(ty)}`} fill="none" style={{ stroke: rib, strokeWidth: 0.016 * scale, opacity: 0.8 }} />
        <path d={`M${P(0.2, 0.5)} Q${P(0.45, 0.45)} ${P(0.62, 0.4)}`} fill="none" style={{ stroke: t("#FFFFFF"), strokeWidth: 0.02 * scale, opacity: 0.12, strokeLinecap: "round" }} />
      </g>
    );
  });
}

/**
 * A monstera: big heart-shaped leaves held out on long arching stalks, each split from the edge
 * towards the midrib. Each leaf is one path in its own frame, turned to face along its stalk.
 */
export function monstera({ bx, by, scale, leaf, t }: FoliageArgs) {
  // stalk angle (deg from up), stalk length, leaf size, tone, leaf tilt from the stalk
  const spec: [number, number, number, number, number][] = [
    [-122, 0.55, 0.6, -0.26, 30], [118, 0.6, 0.58, -0.24, -25], [-84, 0.78, 0.68, -0.14, 22], [80, 0.75, 0.66, -0.1, -20],
    [-46, 0.98, 0.7, -0.02, 14], [40, 0.95, 0.72, 0.02, -12], [-14, 1.12, 0.66, 0.08, 8], [12, 0.85, 0.6, 0.12, -6],
    [-30, 0.55, 0.5, 0.18, 10],
  ];
  // one leaf, pointing down local +y from its stalk end at the origin: a heart with slits
  const blade = "M0,0 C-0.42,-0.16 -0.62,0.22 -0.52,0.55 C-0.44,0.86 -0.16,1.02 0,1.1 C0.16,1.02 0.44,0.86 0.52,0.55 C0.62,0.22 0.42,-0.16 0,0 Z";
  const slits = "M-0.5,0.3 L-0.2,0.32 M-0.52,0.55 L-0.18,0.52 M-0.4,0.8 L-0.12,0.72 M0.5,0.3 L0.2,0.32 M0.52,0.55 L0.18,0.52 M0.4,0.8 L0.12,0.72";
  return spec.map(([a, len, size, tone, tilt], i) => {
    const L = len * scale;
    const rad = (a * Math.PI) / 180;
    const ex = bx + Math.sin(rad) * L;
    const ey = by - Math.cos(rad) * L * 0.8 + Math.abs(Math.sin(rad)) * 0.15 * L;
    const cx = bx + Math.sin(rad) * L * 0.35;
    const cy = by - Math.cos(rad) * L * 0.95 - 0.15 * scale;
    const fill = t(shade(leaf, tone));
    const dark = t(shade(leaf, tone - 0.35));
    // the leaf hangs from the stalk's end, turned outwards and a little downwards
    const rot = a + 180 - tilt + (Math.abs(a) > 90 ? 0 : a > 0 ? -55 : 55);
    const s = size * scale;
    return (
      <g key={i}>
        <path d={`M${f(bx)},${f(by)} Q${f(cx)},${f(cy)} ${f(ex)},${f(ey)}`} fill="none" style={{ stroke: t(shade(leaf, tone - 0.1)), strokeWidth: 0.03 * scale, strokeLinecap: "round" }} />
        <g transform={`translate(${f(ex)},${f(ey)}) rotate(${rot.toFixed(1)}) scale(${f(s)},${f(s * 0.9)})`}>
          <path d={blade} fill={fill} />
          <path d="M0,0 C0.16,0.2 0.52,0.25 0.52,0.55 C0.44,0.86 0.16,1.02 0,1.1 Z" fill={dark} opacity={0.22} />
          <path d={slits} fill="none" style={{ stroke: dark, strokeWidth: 0.05, strokeLinecap: "round", opacity: 0.8 }} />
          <path d="M0,0.02 L0,1.0" fill="none" style={{ stroke: t(shade(leaf, tone + 0.25)), strokeWidth: 0.03, opacity: 0.7 }} />
        </g>
      </g>
    );
  });
}

/** A snake plant: upright, sword-shaped blades with pale edges and faint cross-banding. */
export function snake({ bx, by, scale, leaf, t }: FoliageArgs) {
  // offset across the pot, height, lean, width, tone
  const spec: [number, number, number, number, number][] = [
    [-0.16, 1.05, -0.22, 0.1, -0.2], [0.17, 1.15, 0.2, 0.1, -0.16], [-0.05, 1.5, -0.08, 0.12, -0.05], [0.08, 1.35, 0.1, 0.11, 0.02],
    [-0.22, 0.8, -0.3, 0.09, 0.06], [0.24, 0.85, 0.32, 0.09, 0.1], [0.0, 1.15, 0.02, 0.1, 0.14],
  ];
  const band = t("#D8CF7A");
  return spec.map(([dx, h, lean, w, tone], i) => {
    const x = bx + dx * scale;
    const H = h * scale;
    const W = w * scale;
    const tx = x + lean * scale;
    const ty = by - H;
    const left = `M${f(x - W)},${f(by)} Q${f(x - W * 0.9 + lean * scale * 0.4)},${f(by - H * 0.55)} ${f(tx)},${f(ty)}`;
    const d = `${left} Q${f(x + W * 0.9 + lean * scale * 0.5)},${f(by - H * 0.5)} ${f(x + W)},${f(by)} Z`;
    const fill = t(shade(leaf, tone));
    return (
      <g key={i}>
        <path d={d} fill={fill} />
        <path d={`M${f(x - W * 0.2)},${f(by)} Q${f(x + lean * scale * 0.3)},${f(by - H * 0.55)} ${f(tx)},${f(ty)} Q${f(x + W * 0.9 + lean * scale * 0.5)},${f(by - H * 0.5)} ${f(x + W)},${f(by)} Z`} fill={t(shade(leaf, tone - 0.25))} opacity={0.35} />
        {[0.25, 0.45, 0.65].map((u) => (
          <path key={u} d={`M${f(x - W * 0.7 + lean * scale * u * u)},${f(by - H * u)} q${f(W * 0.6)},${f(-0.04 * scale)} ${f(W * 1.3)},${f(0.01 * scale)}`} fill="none" style={{ stroke: t(shade(leaf, tone + 0.25)), strokeWidth: 0.025 * scale, opacity: 0.45 }} />
        ))}
        <path d={left} fill="none" style={{ stroke: band, strokeWidth: 0.03 * scale, opacity: 0.85 }} />
      </g>
    );
  });
}

/** A fern: arching fronds with serrated edges, drawn as filled shapes around a curved spine. */
export function fern({ bx, by, scale, leaf, t }: FoliageArgs) {
  const n = 11;
  const out = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    // back fronds first: the outer ones arch most and sit behind
    const order = [0, 10, 1, 9, 2, 8, 3, 7, 4, 6, 5][i];
    const a = -150 + (order / (n - 1)) * 300;
    const rad = (a * Math.PI) / 180;
    const L = (0.75 + 0.25 * Math.cos(rad / 2) + seeded(order, 71) * 0.15) * scale;
    const ex = bx + Math.sin(rad) * L;
    const ey = by - Math.cos(rad) * L * 0.55 + 0.25 * L * Math.abs(Math.sin(rad));
    const cx = bx + Math.sin(rad) * L * 0.45;
    const cy = by - Math.cos(rad) * L * 0.6 - L * 0.45;
    const W = 0.13 * scale;
    // sample the spine, then walk out along one side and back along the other with serrations
    const pts = (side: number) => {
      const s: string[] = [];
      for (let k = 0; k <= 9; k++) {
        const v = side > 0 ? k / 9 : 1 - k / 9;
        const px = (1 - v) * (1 - v) * bx + 2 * (1 - v) * v * cx + v * v * ex;
        const py = (1 - v) * (1 - v) * by + 2 * (1 - v) * v * cy + v * v * ey;
        const dx = 2 * (1 - v) * (cx - bx) + 2 * v * (ex - cx);
        const dy = 2 * (1 - v) * (cy - by) + 2 * v * (ey - cy);
        const l = Math.hypot(dx, dy) || 1;
        const w = W * Math.sin(Math.PI * Math.min(1, v * 1.15)) * (k % 2 ? 1 : 0.55);
        s.push(`${f(px - (dy / l) * w * side)},${f(py + (dx / l) * w * side)}`);
      }
      return s;
    };
    const tone = -0.2 + u * 0.35;
    out.push(
      <g key={i}>
        <path d={`M${f(bx)},${f(by)} L${pts(1).join(" L")} L${pts(-1).join(" L")} Z`} fill={t(shade(leaf, tone))} />
        <path d={`M${f(bx)},${f(by)} Q${f(cx)},${f(cy)} ${f(ex)},${f(ey)}`} fill="none" style={{ stroke: t(shade(leaf, tone - 0.3)), strokeWidth: 0.014 * scale, opacity: 0.7 }} />
      </g>,
    );
  }
  return out;
}

/** A bonsai pine: a twisting trunk with flat, cloud-like pads of needles. Sits in a shallow tray. */
export function bonsai({ bx, by, scale, leaf, t }: FoliageArgs) {
  const s = scale;
  const bark = t("#5A4436");
  const trunk = `M${f(bx - 0.05 * s)},${f(by)} C${f(bx - 0.25 * s)},${f(by - 0.25 * s)} ${f(bx + 0.25 * s)},${f(by - 0.4 * s)} ${f(bx + 0.05 * s)},${f(by - 0.62 * s)} C${f(bx - 0.08 * s)},${f(by - 0.76 * s)} ${f(bx - 0.3 * s)},${f(by - 0.78 * s)} ${f(bx - 0.4 * s)},${f(by - 0.86 * s)}`;
  const branch = `M${f(bx + 0.06 * s)},${f(by - 0.45 * s)} Q${f(bx + 0.3 * s)},${f(by - 0.5 * s)} ${f(bx + 0.48 * s)},${f(by - 0.58 * s)}`;
  // pads: centre x, centre y (up from the base), width, height
  const pads: [number, number, number, number][] = [
    [0.48, 0.62, 0.42, 0.16], [-0.38, 0.9, 0.46, 0.17], [0.05, 1.08, 0.5, 0.19], [-0.05, 0.72, 0.3, 0.12],
  ];
  return [
    <path key="trunk" d={trunk} fill="none" style={{ stroke: bark, strokeWidth: 0.09 * s, strokeLinecap: "round" }} />,
    <path key="branch" d={branch} fill="none" style={{ stroke: bark, strokeWidth: 0.05 * s, strokeLinecap: "round" }} />,
    ...pads.map(([x, y, w, h], i) => {
      const cx = bx + x * s;
      const cy = by - y * s;
      const W = w * s;
      const H = h * s;
      return (
        <g key={i}>
          <path d={`M${f(cx - W)},${f(cy)} C${f(cx - W)},${f(cy - H * 1.2)} ${f(cx - W * 0.3)},${f(cy - H * 1.5)} ${f(cx)},${f(cy - H * 1.1)} C${f(cx + W * 0.3)},${f(cy - H * 1.6)} ${f(cx + W)},${f(cy - H * 1.1)} ${f(cx + W)},${f(cy)} Q${f(cx)},${f(cy + H * 0.5)} ${f(cx - W)},${f(cy)} Z`} fill={t(shade(leaf, -0.08))} />
          <path d={`M${f(cx - W * 0.85)},${f(cy - H * 0.3)} C${f(cx - W * 0.8)},${f(cy - H * 1.1)} ${f(cx - W * 0.25)},${f(cy - H * 1.3)} ${f(cx)},${f(cy - H * 0.95)} C${f(cx + W * 0.25)},${f(cy - H * 1.4)} ${f(cx + W * 0.8)},${f(cy - H * 1.0)} ${f(cx + W * 0.85)},${f(cy - H * 0.35)} Q${f(cx)},${f(cy - H * 0.55)} ${f(cx - W * 0.85)},${f(cy - H * 0.3)} Z`} fill={t(shade(leaf, 0.14))} />
        </g>
      );
    }),
  ];
}

/** A small Japanese maple: a slender trunk and a loose crown of red leaf clusters. */
export function maple({ bx, by, scale, leaf, t }: FoliageArgs) {
  const s = scale;
  const bark = t("#5B4438");
  const trunk = `M${f(bx)},${f(by)} C${f(bx - 0.04 * s)},${f(by - 0.4 * s)} ${f(bx + 0.1 * s)},${f(by - 0.7 * s)} ${f(bx + 0.02 * s)},${f(by - 1.05 * s)}`;
  const limbs = `M${f(bx + 0.03 * s)},${f(by - 0.6 * s)} Q${f(bx + 0.3 * s)},${f(by - 0.8 * s)} ${f(bx + 0.5 * s)},${f(by - 1.0 * s)} M${f(bx + 0.02 * s)},${f(by - 0.78 * s)} Q${f(bx - 0.25 * s)},${f(by - 0.95 * s)} ${f(bx - 0.45 * s)},${f(by - 1.08 * s)}`;
  // clusters: x, y (up), radius, tone; back to front
  const blobs: [number, number, number, number][] = [
    [-0.42, 1.25, 0.3, -0.18], [0.45, 1.2, 0.32, -0.16], [0.0, 1.45, 0.36, -0.06], [-0.55, 1.0, 0.24, -0.02],
    [0.58, 0.95, 0.24, 0.0], [-0.2, 1.12, 0.3, 0.06], [0.22, 1.1, 0.3, 0.1], [0.02, 1.3, 0.24, 0.16],
  ];
  return [
    <path key="trunk" d={trunk} fill="none" style={{ stroke: bark, strokeWidth: 0.07 * s, strokeLinecap: "round" }} />,
    <path key="limbs" d={limbs} fill="none" style={{ stroke: bark, strokeWidth: 0.035 * s, strokeLinecap: "round" }} />,
    ...blobs.map(([x, y, r, tone], i) => {
      const cx = bx + x * s;
      const cy = by - y * s;
      const R = r * s;
      // a scalloped cluster: five lobes round a centre, lit on top
      const lobes = [0, 72, 144, 216, 288].map((d, k) => {
        const a = ((d + i * 23) * Math.PI) / 180;
        const lr = R * (0.55 + seeded(i * 5 + k, 81) * 0.15);
        return <circle key={k} cx={f(cx + Math.cos(a) * R * 0.5)} cy={f(cy + Math.sin(a) * R * 0.42)} r={f(lr)} />;
      });
      return (
        <g key={i}>
          <g fill={t(shade(leaf, tone))}>{lobes}</g>
          <ellipse cx={f(cx - R * 0.15)} cy={f(cy - R * 0.3)} rx={f(R * 0.45)} ry={f(R * 0.28)} fill={t(shade(leaf, tone + 0.22))} opacity={0.6} />
        </g>
      );
    }),
  ];
}
