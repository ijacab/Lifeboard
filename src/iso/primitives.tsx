import { createContext, useContext, type ReactNode, type SVGProps } from "react";
import { planeMatrix, pts, type P3 } from "./projection";
import { shade } from "../data/color";

/** Maps a material color to how it looks under the room's current light. */
export const LightCtx = createContext<(hex: string) => string>((c) => c);

export function useTint() {
  return useContext(LightCtx);
}

type PolyProps = Omit<SVGProps<SVGPolygonElement>, "points" | "fill">;

export function Face({ points, fill, raw, ...rest }: { points: P3[]; fill: string; raw?: boolean } & PolyProps) {
  const tint = useTint();
  return <polygon points={pts(...points)} fill={raw ? fill : tint(fill)} {...rest} />;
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

/** A solid block. Draws the three faces the viewer can see: top, front-left (+y) and front-right (+x). */
export function Box({ at: [x, y, z], size: [w, d, h], color, top, left, right, soft, raw }: BoxProps) {
  const cls = soft ? "soft" : undefined;
  return (
    <g className={cls}>
      <Face
        raw={raw}
        fill={left ?? color}
        points={[[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]]}
      />
      <Face
        raw={raw}
        fill={right ?? shade(color, -0.22)}
        points={[[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]]}
      />
      <Face
        raw={raw}
        fill={top ?? shade(color, 0.16)}
        points={[[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]]}
      />
    </g>
  );
}

/** Flat 2D drawing placed on a wall or floor. Units inside are world units. */
export function Decal({ plane, at, children }: { plane: "x" | "y" | "z"; at: P3; children: ReactNode }) {
  return <g transform={planeMatrix(plane, at)}>{children}</g>;
}
