import type { ReactNode } from "react";
import type { Ambience } from "../data/environment";
import type { RoomId } from "../data/types";
import { LightCtx } from "../iso/primitives";
import { AllClear, BloomCtx } from "./allClear";
import { BackVolume, GroundShell, Rooftop, UpperShell } from "./Tower";
import type { LightEnv, Lighting } from "./lighting";
import { Bedroom } from "./rooms/Bedroom";
import { Kitchen } from "./rooms/Kitchen";
import { Living } from "./rooms/Living";
import { Study } from "./rooms/Study";
import { Terrace } from "./rooms/Terrace";
import type { Glance } from "./types";

interface Props {
  amb: Ambience;
  glance: Glance;
  lit: Record<RoomId, boolean>;
  /** Light inside the rooms. */
  env: LightEnv;
  /** Light on the outside: the shells, the roof. */
  ext: Lighting;
  /** The cat, in whichever room it's in. */
  catIn: (room: RoomId) => ReactNode;
}

/**
 * The flat on top of the tower: its shell, roof and five rooms, furnished from `glance.home`.
 * Drawn for home, and the same way, smaller, for a neighbour.
 */
export function Flat({ amb, glance, lit, env, ext, catIn }: Props) {
  return (
    <>
      <LightCtx.Provider value={ext}>
        <Rooftop amb={amb} />
        <UpperShell />
        <BackVolume amb={amb} />
      </LightCtx.Provider>
      <BloomCtx.Provider value={glance.clear}>
        <Bedroom amb={amb} env={env} lit={lit.bedroom} glance={glance} cat={catIn("bedroom")} />
        <Study amb={amb} env={env} lit={lit.study} glance={glance} cat={catIn("study")} />
        <Terrace amb={amb} env={env} lit={lit.attic} glance={glance} cat={catIn("attic")} />
        <LightCtx.Provider value={ext}>
          <GroundShell />
        </LightCtx.Provider>
        <Kitchen amb={amb} env={env} lit={lit.kitchen} glance={glance} cat={catIn("kitchen")} />
        <Living amb={amb} env={env} lit={lit.hearth} glance={glance} cat={catIn("hearth")} />
      </BloomCtx.Provider>
      {glance.clear && <AllClear />}
    </>
  );
}
