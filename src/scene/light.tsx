import { useId, type ReactNode } from "react";
import { mix } from "../data/color";
import { LightCtx } from "../iso/primitives";
import { iso, pts2, type P2, type P3 } from "../iso/projection";
import { PAL } from "./geometry";

const NIGHT = "#1A1E3C";
const WARM = "#FFB54A";

export function exteriorTint(dark: number) {
  return (c: string) => mix(c, NIGHT, dark * 0.8);
}

export function roomTint(dark: number, lit: boolean) {
  if (!lit) return (c: string) => mix(c, NIGHT, dark * 0.86);
  const warmth = Math.min(1, dark * 1.6) * 0.12;
  return (c: string) => mix(mix(c, WARM, warmth), NIGHT, dark * 0.24);
}

/** Wraps a room so every material inside it takes the room's light. Adds the lamp's glow on top. */
export function RoomLight({ dark, lit, lamp, hull, children }: { dark: number; lit: boolean; lamp: P3; hull: P2[]; children: ReactNode }) {
  const id = useId().replace(/:/g, "");
  const [lx, ly] = iso(lamp);
  const glow = lit ? Math.min(0.55, 0.12 + dark * 0.55) : 0;
  return (
    <LightCtx.Provider value={roomTint(dark, lit)}>
      {children}
      <defs>
        <clipPath id={`rc${id}`}>
          <polygon points={pts2(hull)} />
        </clipPath>
        <radialGradient id={`rg${id}`}>
          <stop offset="0" stopColor={PAL.honey} stopOpacity={1} />
          <stop offset="0.45" stopColor={PAL.honey} stopOpacity={0.35} />
          <stop offset="1" stopColor={PAL.honey} stopOpacity={0} />
        </radialGradient>
      </defs>
      <circle
        className="lamp-glow"
        clipPath={`url(#rc${id})`}
        cx={lx}
        cy={ly}
        r={4.6}
        fill={`url(#rg${id})`}
        style={{ opacity: glow }}
      />
    </LightCtx.Provider>
  );
}
