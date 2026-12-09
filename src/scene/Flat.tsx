import type { ReactNode } from "react";
import type { Ambience } from "../data/environment";
import type { RoomId } from "../data/types";
import { LightCtx } from "../iso/primitives";
import { AllClear, BloomCtx } from "./allClear";
import { BackVolume, GroundShell, Rooftop, TerraceRoof, UpperShell } from "./Tower";
import { builtRooms } from "../data/catalogue";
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
 * The flat on top of the tower: its shell, roof and the rooms bought so far, furnished from
 * `glance.home`. Where a room isn't built yet the tower's bare roof shows. Drawn for home, and the
 * same way, smaller, for a neighbour.
 */
export function Flat({ amb, glance, lit, env, ext, catIn }: Props) {
  const built = builtRooms(glance.home);
  return (
    <>
      <LightCtx.Provider value={ext}>
        <Rooftop amb={amb} built={built} />
        <UpperShell amb={amb} built={built} />
        {built.attic && <BackVolume amb={amb} />}
      </LightCtx.Provider>
      <BloomCtx.Provider value={glance.clear}>
        {built.bedroom && <Bedroom amb={amb} env={env} lit={lit.bedroom} glance={glance} cat={catIn("bedroom")} />}
        <Study amb={amb} env={env} lit={lit.study} glance={glance} cat={catIn("study")} />
        {built.attic ? (
          <Terrace amb={amb} env={env} lit={lit.attic} glance={glance} cat={catIn("attic")} />
        ) : (
          <LightCtx.Provider value={ext}>
            <TerraceRoof amb={amb} />
          </LightCtx.Provider>
        )}
        <LightCtx.Provider value={ext}>
          <GroundShell amb={amb} built={built} />
        </LightCtx.Provider>
        {built.kitchen && <Kitchen amb={amb} env={env} lit={lit.kitchen} glance={glance} cat={catIn("kitchen")} />}
        {built.hearth && <Living amb={amb} env={env} lit={lit.hearth} glance={glance} cat={catIn("hearth")} />}
      </BloomCtx.Provider>
      {glance.clear && <AllClear built={built} />}
    </>
  );
}
