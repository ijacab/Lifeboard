import type { ReactNode } from "react";
import { LightCtx } from "../iso/primitives";
import type { P3 } from "../iso/projection";
import { makeLighting, type LightEnv } from "./lighting";

/** Lights everything inside from where it stands. `center` is used by call sites that give no position. */
export function RoomLight({ env, center, children }: { env: LightEnv; center: P3; children: ReactNode }) {
  return <LightCtx.Provider value={makeLighting(env, center)}>{children}</LightCtx.Provider>;
}
