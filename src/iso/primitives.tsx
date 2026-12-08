import { createContext, useContext, useId, type ReactNode, type SVGProps } from "react";
import { iso, planeMatrix, pts, type P3 } from "./projection";
import { shade } from "../data/color";
import { UNLIT, type Lighting } from "../scene/lighting";

/** The light falling on whatever is drawn inside. */
export const LightCtx = createContext<Lighting>(UNLIT);

export function useLight(): Lighting {
  return useContext(LightCtx);
}

/** Colour under the light at the current anchor (a room's middle, or a decal's). */
export function useTint() {
  return useContext(LightCtx).tint;
}

/** A safe id for SVG references. */
export function useSvgId(prefix: string): string {
  return prefix + useId().replace(/[^a-zA-Z0-9_-]/g, "");
}

type PolyProps = Omit<SVGProps<SVGPolygonElement>, "points" | "fill">;

export function Face({ points, fill, raw, round, ...rest }: { points: P3[]; fill: string; raw?: boolean; round?: number } & PolyProps) {
  const light = useLight();
  const id = useSvgId("f");
  const rs = (paint: string) => (round ? { style: { stroke: paint, strokeWidth: round, strokeLinejoin: "round" as const } } : {});
  if (raw) return <polygon points={pts(...points)} fill={fill} {...rs(fill)} {...rest} />;
  const f = light.face(fill, points);
  if (!f.gradient) return <polygon points={pts(...points)} fill={f.fill} {...rs(f.fill)} {...rest} />;
  const g = f.gradient;
  return (
    <>
      <defs>
        <radialGradient id={id} gradientUnits="userSpaceOnUse" cx={g.cx} cy={g.cy} r={g.r} gradientTransform={g.transform}>
          {g.stops.map((s) => (
            <stop key={s.offset} offset={s.offset} stopColor={s.color} />
          ))}
        </radialGradient>
      </defs>
      <polygon points={pts(...points)} fill={`url(#${id})`} {...rs(`url(#${id})`)} {...rest} />
    </>
  );
}

export interface BoxProps {
  at: P3;
  size: P3;
  color: string;
  top?: string;
  left?: string;
  right?: string;
  /** Skip outlines, for soft things like cushions. */
  soft?: boolean;
  raw?: boolean;
}

/**
 * A solid block. Draws the three faces the viewer can see: top, front-left (+y) and front-right (+x).
 * Hard blocks get a thin catch-light along their three near edges (a small bevel); soft ones
 * (cushions) are drawn with rounded, slightly swollen corners instead.
 */
export function Box({ at: [x, y, z], size: [w, d, h], color, top, left, right, soft, raw }: BoxProps) {
  const light = useLight();
  const cls = soft ? "soft" : undefined;
  const round = soft ? Math.min(0.16, Math.min(w, d, h) * 0.5) : undefined;
  const bevel = !soft && !raw && Math.min(w, d, h) > 0.05;
  const T = top ?? shade(color, 0.16);
  const hi = bevel ? light.at([x + w, y + d, z + h], [0.5, 0.5, 0.7])(shade(T, 0.32)) : "";
  const lo = bevel ? light.at([x + w, y + d, z], [0.5, 0.5, 0])(shade(color, -0.45)) : "";
  const bw = Math.min(0.045, Math.min(w, d, h) * 0.3);
  const A = iso([x, y + d, z + h]);
  const B = iso([x + w, y + d, z + h]);
  const Cc = iso([x + w, y, z + h]);
  const D = iso([x + w, y + d, z]);
  return (
    <g className={cls}>
      <Face
        raw={raw}
        round={round}
        fill={left ?? color}
        points={[[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]]}
      />
      <Face
        raw={raw}
        round={round}
        fill={right ?? shade(color, -0.22)}
        points={[[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]]}
      />
      <Face
        raw={raw}
        round={round}
        fill={T}
        points={[[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]]}
      />
      {bevel && (
        <g style={{ strokeLinecap: "round" }} className="bevel">
          <path d={`M${A[0]},${A[1]} L${B[0]},${B[1]} L${Cc[0]},${Cc[1]}`} fill="none" style={{ stroke: hi, strokeWidth: bw, opacity: 0.85 }} />
          <path d={`M${B[0]},${B[1] + bw * 0.6} L${D[0]},${D[1] - bw}`} fill="none" style={{ stroke: hi, strokeWidth: bw * 0.7, opacity: 0.5 }} />
          {z < 0.05 && h > 0.25 && (
            <path d={`M${iso([x, y + d, z])[0]},${iso([x, y + d, z])[1]} L${D[0]},${D[1]} L${iso([x + w, y, z])[0]},${iso([x + w, y, z])[1]}`} fill="none" style={{ stroke: lo, strokeWidth: bw * 1.4, opacity: 0.5 }} />
          )}
        </g>
      )}
    </g>
  );
}

/** World point of a decal-local (u, v), matching planeMatrix(). */
export function decalPoint(plane: "x" | "y" | "z", [x, y, z]: P3, u: number, v: number): P3 {
  if (plane === "z") return [x + u, y + v, z];
  if (plane === "y") return [x + u, y, z - v];
  return [x, y - u, z - v];
}

const NORMAL: Record<"x" | "y" | "z", P3> = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };

/**
 * Flat 2D drawing placed on a wall or floor. Units inside are world units. Its contents are lit
 * as they would be at the decal's middle (`size` is its width and height, for finding that middle).
 */
export function Decal({ plane, at, size = [1, 1], children }: { plane: "x" | "y" | "z"; at: P3; size?: [number, number]; children: ReactNode }) {
  const light = useLight();
  const mid = decalPoint(plane, at, size[0] / 2, size[1] / 2);
  return (
    <LightCtx.Provider value={light.anchored(mid, NORMAL[plane])}>
      <g transform={planeMatrix(plane, at)}>{children}</g>
    </LightCtx.Provider>
  );
}
