import { Box, Decal, useLight, useSvgId, useTint } from "../iso/primitives";
import { C, iso, S, type P3 } from "../iso/projection";
import { shade } from "../data/color";
import { Cyl, Frustum, frustumOutline, ringPts } from "./furniture";
import { PAL } from "./geometry";

/*
 * Lamps. Each is drawn around its bulb (the point the room's light comes from), so the glow, the
 * light on the walls and the fitting always agree. Glowing parts are emissive: not tinted by the
 * room's light. They use the scene's shared glow gradients (glow-side, glow-in, glow-bloom).
 */

const poly = (ps: readonly (readonly [number, number])[]) => "M" + ps.map((p) => `${p[0].toFixed(3)},${p[1].toFixed(3)}`).join(" L") + " Z";

/** How strong a lamp's glare looks: strong in the dark, faint by day. */
function useGlare(): number {
  const env = useLight().env;
  const amb = env ? (env.ambient[0] + env.ambient[1] + env.ambient[2]) / 3 : 1;
  return Math.max(0.2, 1 - amb * 0.8);
}

function Bloom({ at, r }: { at: P3; r: number }) {
  const glare = useGlare();
  const [x, y] = iso(at);
  return <circle className="bloom soft" cx={x} cy={y} r={r} fill="url(#glow-bloom)" opacity={glare} />;
}

/** The bright front edge of a shade's bottom rim, where the light spills out. */
function RimGlow({ at, r, w = 0.05 }: { at: P3; r: number; w?: number }) {
  const ps = ringPts(at, r, 0.1, Math.PI - 0.1, 16);
  return <path className="soft" d={"M" + ps.map((p) => p.join(",")).join(" L")} fill="none" style={{ stroke: "#FFF3D2", strokeWidth: w, strokeLinecap: "round" }} />;
}

/** A shade, open at the top, seen from above: the outside, the lit inside, and the bulb and spider through the opening. */
function OpenShade({ bottom, r0, r1, h, color, lit, bulb }: { bottom: P3; r0: number; r1: number; h: number; color: string; lit: boolean; bulb: P3 }) {
  const id = useSvgId("os");
  const top: P3 = [bottom[0], bottom[1], bottom[2] + h];
  const [bx, by] = iso(bulb);
  const rim = ringPts(top, r1);
  const tint = useLight().at(bulb, [0, 0, 1]);
  return (
    <g>
      {lit ? (
        <>
          <path d={poly(frustumOutline(bottom, r0, r1, h))} fill="url(#glow-side)" />
          <path className="soft" d={poly(rim)} fill="url(#glow-in)" />
        </>
      ) : (
        <Frustum at={bottom} r0={r0} r1={r1} h={h} color={color} open inside={tint(shade(color, -0.45))} />
      )}
      <defs>
        <clipPath id={id}>
          <path d={poly(rim)} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id})`} className="soft">
        {[Math.PI, 0, -Math.PI / 2].map((a) => {
          const [ex, ey] = ringPts(top, r1, a, a, 1)[0];
          return <line key={a} x1={bx} y1={by - 0.06} x2={ex} y2={ey} style={{ stroke: lit ? "#C9A25A" : tint(PAL.iron), strokeWidth: 0.02 }} />;
        })}
        <circle cx={bx} cy={by} r={0.09} fill={lit ? "#FFFBEE" : tint("#E8E2D8")} />
      </g>
      <path d={poly(rim)} fill="none" style={{ stroke: lit ? "#FFE9B8" : tint(shade(color, 0.2)), strokeWidth: 0.025 }} />
      {lit && <RimGlow at={bottom} r={r0} />}
    </g>
  );
}

/** A floor lamp: weighted base, pole, and a drum shade held on a spider around the bulb. */
export function FloorLamp({ bulb, lit, floor = 0, color = PAL.linen }: { bulb: P3; lit: boolean; floor?: number; color?: string }) {
  const h = 0.55;
  const bottom: P3 = [bulb[0], bulb[1], bulb[2] - h * 0.4];
  return (
    <g>
      <Cyl at={[bulb[0], bulb[1], floor]} r={0.24} h={0.05} color={PAL.iron} />
      <Box at={[bulb[0] - 0.03, bulb[1] - 0.03, floor + 0.05]} size={[0.06, 0.06, bottom[2] + h * 0.2 - floor]} color={PAL.iron} />
      <OpenShade bottom={bottom} r0={0.42} r1={0.32} h={h} color={color} lit={lit} bulb={bulb} />
      {lit && <Bloom at={bulb} r={1.4} />}
    </g>
  );
}

/** A bedside lamp: a round ceramic base with a neck, and a linen drum shade around the bulb. */
export function TableLamp({ bulb, lit, table, color = PAL.linen, base = "#D9CBB8" }: { bulb: P3; lit: boolean; table: number; color?: string; base?: string }) {
  const h = 0.34;
  const bottom: P3 = [bulb[0], bulb[1], bulb[2] - h * 0.45];
  return (
    <g>
      <Cyl at={[bulb[0], bulb[1], table]} r={0.13} h={0.04} color={shade(base, -0.15)} />
      <Frustum at={[bulb[0], bulb[1], table + 0.04]} r0={0.15} r1={0.09} h={0.3} color={base} />
      <Cyl at={[bulb[0], bulb[1], table + 0.34]} r={0.025} h={bottom[2] + 0.05 - table - 0.34} color={PAL.iron} />
      <OpenShade bottom={bottom} r0={0.27} r1={0.22} h={h} color={color} lit={lit} bulb={bulb} />
      {lit && <Bloom at={bulb} r={1.1} />}
    </g>
  );
}

/**
 * A pendant dome over a table, hanging from the ceiling on a cord. Closed at the top, so lit it
 * glows through the shade and spills from the rim.
 */
/** The near half of a shade's bottom rim, as a lit edge. */
function rimArc([x, y, z]: P3, r: number): string {
  const pts: string[] = [];
  for (let k = 0; k <= 16; k++) {
    const a = -Math.PI / 4 + (k / 16) * Math.PI;
    const [px, py] = iso([x + Math.cos(a) * r, y + Math.sin(a) * r, z]);
    pts.push(`${px.toFixed(3)},${py.toFixed(3)}`);
  }
  return "M" + pts.join(" L");
}

export function Pendant({ bulb, lit, ceiling, color = PAL.washi, r = 0.5 }: { bulb: P3; lit: boolean; ceiling: number; color?: string; r?: number }) {
  const tint = useLight().at(bulb, [0.4, 0.6, 0.7]);
  const h = r * 0.75;
  const bottom: P3 = [bulb[0], bulb[1], bulb[2] - 0.08];
  const [tx, ty] = iso([bulb[0], bulb[1], bottom[2] + h]);
  const [cx, cy] = iso([bulb[0], bulb[1], ceiling]);
  return (
    <g>
      <line x1={cx} y1={cy} x2={tx} y2={ty} style={{ stroke: tint(PAL.plum), strokeWidth: 0.03 }} />
      <Cyl at={[bulb[0], bulb[1], ceiling - 0.06]} r={0.09} h={0.06} color={PAL.iron} />
      {lit ? (
        <>
          <path d={poly(frustumOutline(bottom, r, 0.07, h))} fill="url(#glow-side)" />
          <RibLines bottom={bottom} r0={r} r1={0.07} h={h} n={4} color="#E7B66E" />
          <RimGlow at={bottom} r={r} w={0.06} />
        </>
      ) : (
        <>
          <Frustum at={bottom} r0={r} r1={0.07} h={h} color={color} />
          <RibLines bottom={bottom} r0={r} r1={0.07} h={h} n={4} color={tint(shade(color, -0.25))} />
          <path d={rimArc(bottom, r)} fill="none" style={{ stroke: tint(shade(color, 0.35)), strokeWidth: 0.025, strokeLinecap: "round" }} className="soft" />
        </>
      )}
      <Cyl at={[bulb[0], bulb[1], bottom[2] + h]} r={0.07} h={0.08} color={PAL.iron} />
      {lit && <Bloom at={[bulb[0], bulb[1], bulb[2] - 0.15]} r={1.5} />}
    </g>
  );
}

/** Thin bands round a shade or lantern (its bamboo ribs), on the front half only. */
function RibLines({ bottom, r0, r1, h, n, color }: { bottom: P3; r0: number; r1: number; h: number; n: number; color: string }) {
  const lines = [];
  for (let i = 1; i <= n; i++) {
    const t = i / (n + 1);
    const ps = ringPts([bottom[0], bottom[1], bottom[2] + h * t], r0 + (r1 - r0) * t, 0, Math.PI, 14);
    lines.push(<path key={i} d={"M" + ps.map((p) => p.join(",")).join(" L")} fill="none" style={{ stroke: color, strokeWidth: 0.018, opacity: 0.8 }} />);
  }
  return <g className="soft">{lines}</g>;
}

/** A tall paper lantern on three thin legs (an akari-style floor lamp). The bulb is its middle. */
export function PaperLantern({ bulb, lit, floor = 0, r = 0.32, h = 1.1 }: { bulb: P3; lit: boolean; floor?: number; r?: number; h?: number }) {
  const tint = useLight().at(bulb, [0.4, 0.6, 0.7]);
  const bottom: P3 = [bulb[0], bulb[1], bulb[2] - h / 2];
  const legs = [-2.4, -0.7, 0.9].map((a) => {
    const [fx, fy] = iso([bulb[0] + Math.cos(a) * r * 0.9, bulb[1] + Math.sin(a) * r * 0.9, floor]);
    const [lx, ly] = iso([bulb[0] + Math.cos(a) * r * 0.75, bulb[1] + Math.sin(a) * r * 0.75, bottom[2] + 0.02]);
    return <line key={a} x1={fx} y1={fy} x2={lx} y2={ly} style={{ stroke: tint(PAL.iron), strokeWidth: 0.035, strokeLinecap: "round" }} />;
  });
  const rx = r * Math.SQRT2 * C;
  const ry = r * Math.SQRT2 * S;
  const [tx, ty] = iso([bulb[0], bulb[1], bottom[2] + h]);
  return (
    <g>
      {legs}
      {lit ? (
        <>
          <path d={poly(frustumOutline(bottom, r, r, h))} fill="url(#glow-lantern)" />
          <ellipse className="soft" cx={tx} cy={ty} rx={rx} ry={ry} fill="#FFF0CC" />
          <RibLines bottom={bottom} r0={r} r1={r} h={h} n={7} color="#E2AE63" />
        </>
      ) : (
        <>
          <Cyl at={bottom} r={r} h={h} color={PAL.washi} />
          <RibLines bottom={bottom} r0={r} r1={r} h={h} n={7} color={tint(shade(PAL.washi, -0.3))} />
        </>
      )}
      <ellipse className="soft" cx={tx} cy={ty} rx={rx * 0.35} ry={ry * 0.35} fill={lit ? "#FFFBEE" : tint(PAL.iron)} opacity={0.8} />
      {lit && <Bloom at={bulb} r={1.6} />}
    </g>
  );
}

/** An adjustable desk lamp: round base, two-part arm, and a small cone head over the bulb. */
export function DeskLamp({ bulb, base, lit, color = PAL.iron }: { bulb: P3; base: P3; lit: boolean; color?: string }) {
  const tint = useLight().at(bulb, [0.4, 0.6, 0.7]);
  const head: P3 = [bulb[0], bulb[1], bulb[2] - 0.04];
  const elbow: P3 = [base[0] + (bulb[0] - base[0]) * 0.25, base[1] + (bulb[1] - base[1]) * 0.25, bulb[2] + 0.35];
  const [b0, b1] = iso([base[0], base[1], base[2] + 0.06]);
  const [e0, e1] = iso(elbow);
  const [h0, h1] = iso([bulb[0], bulb[1], head[2] + 0.2]);
  const arm = { stroke: tint(color), strokeWidth: 0.045, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <g>
      <Cyl at={base} r={0.17} h={0.06} color={color} />
      <path d={`M${b0},${b1} L${e0},${e1} L${h0},${h1}`} fill="none" style={arm} />
      <circle cx={e0} cy={e1} r={0.04} fill={tint(shade(color, 0.2))} />
      <Frustum at={head} r0={0.17} r1={0.05} h={0.2} color={color} />
      {lit && (
        <>
          <RimGlow at={head} r={0.17} w={0.045} />
          <Bloom at={[bulb[0], bulb[1], bulb[2] - 0.12]} r={0.9} />
        </>
      )}
    </g>
  );
}

/** A small wall light: a bracket and a frosted globe, on a wall facing +y. */
export function WallLight({ bulb, lit }: { bulb: P3; lit: boolean }) {
  const tint = useTint();
  const [x, y] = iso(bulb);
  return (
    <g>
      <Box at={[bulb[0] - 0.08, bulb[1] - 0.25, bulb[2] - 0.2]} size={[0.16, 0.25, 0.08]} color={PAL.iron} />
      <circle cx={x} cy={y} r={0.17} fill={lit ? "#FFF3D6" : tint("#D9D6CF")} />
      <circle cx={x - 0.05} cy={y - 0.05} r={0.05} fill="#fff" opacity={lit ? 0.9 : 0.35} className="soft" />
      {lit && <Bloom at={bulb} r={1.2} />}
    </g>
  );
}

/** A stone garden lantern (a tōrō). `at` is where it stands; the firebox holds the light. */
export function StoneLantern({ at, lit }: { at: P3; lit: boolean }) {
  const [x, y, z] = at;
  const stone = PAL.stone;
  const fb = z + 0.82;
  return (
    <g>
      <Cyl at={at} r={0.3} h={0.12} color={shade(stone, -0.08)} />
      <Cyl at={[x, y, z + 0.12]} r={0.1} h={0.5} color={stone} />
      <Box at={[x - 0.3, y - 0.3, z + 0.62]} size={[0.6, 0.6, 0.1]} color={stone} />
      <Box at={[x - 0.22, y - 0.22, z + 0.72]} size={[0.44, 0.44, 0.4]} color={stone} />
      <Decal plane="y" at={[x - 0.22, y + 0.22, z + 1.12]} size={[0.44, 0.4]}>
        <FireboxWindow lit={lit} />
      </Decal>
      <Decal plane="x" at={[x + 0.22, y + 0.22, z + 1.12]} size={[0.44, 0.4]}>
        <FireboxWindow lit={lit} />
      </Decal>
      <Frustum at={[x, y, z + 1.12]} r0={0.5} r1={0.07} h={0.26} color={shade(stone, 0.04)} />
      <Cyl at={[x, y, z + 1.36]} r={0.06} h={0.1} color={stone} />
      {lit && <Bloom at={[x, y, fb + 0.1]} r={1.1} />}
    </g>
  );
}

function FireboxWindow({ lit }: { lit: boolean }) {
  const tint = useTint();
  return <rect x={0.1} y={0.08} width={0.24} height={0.22} rx={0.03} fill={lit ? "#FFD58A" : tint("#2E2A36")} className="decal-shape" />;
}

/**
 * A floor andon: a square paper lantern in a dark wooden frame, on a low base. `bulb` is its
 * middle; it stands on `floor`.
 */
export function Andon({ bulb, lit, floor }: { bulb: P3; lit: boolean; floor: number }) {
  const tint = useTint();
  const [x, y] = bulb;
  const s = 0.44;
  const h = 0.62;
  const z0 = floor + 0.1;
  const wood = PAL.walnut;
  const x0 = x - s / 2;
  const y0 = y - s / 2;
  const kumiko = (
    <g className="decal-shape" fill="none" style={{ stroke: lit ? "#C98E4A" : tint(shade(PAL.washi, -0.3)), strokeWidth: 0.012 }}>
      <line x1={s / 2} y1={0} x2={s / 2} y2={h} />
      <line x1={0} y1={h / 3} x2={s} y2={h / 3} />
      <line x1={0} y1={(2 * h) / 3} x2={s} y2={(2 * h) / 3} />
    </g>
  );
  return (
    <g>
      <Box at={[x0 - 0.03, y0 - 0.03, floor]} size={[s + 0.06, s + 0.06, 0.1]} color={wood} />
      {lit ? <Box at={[x0, y0, z0]} size={[s, s, h]} color="#FFE2A8" top="#FFF2D2" left="#FFD994" right="#FFCC80" raw /> : <Box at={[x0, y0, z0]} size={[s, s, h]} color={PAL.washi} />}
      <Decal plane="y" at={[x0, y0 + s + 0.001, z0 + h]} size={[s, h]}>
        {kumiko}
      </Decal>
      <Decal plane="x" at={[x0 + s + 0.001, y0 + s, z0 + h]} size={[s, h]}>
        {kumiko}
      </Decal>
      {[
        [x0 - 0.02, y0 + s - 0.02],
        [x0 + s - 0.02, y0 + s - 0.02],
        [x0 + s - 0.02, y0 - 0.02],
      ].map(([px, py]) => (
        <Box key={`${px}${py}`} at={[px, py, z0]} size={[0.04, 0.04, h]} color={wood} />
      ))}
      <Box at={[x0 - 0.03, y0 - 0.03, z0 + h]} size={[s + 0.06, s + 0.06, 0.04]} color={wood} />
      {lit && <Bloom at={[x, y, z0 + h * 0.55]} r={1.1} />}
    </g>
  );
}
