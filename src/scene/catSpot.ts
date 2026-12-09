import type { Ambience } from "../data/environment";
import type { P3 } from "../iso/projection";
import type { CatPose } from "./Cat";
import { FULL, homeOf, type Owned } from "../data/catalogue";
import { UZ } from "./geometry";

export type CatRoom = "kitchen" | "hearth" | "attic" | "study" | "bedroom";

export interface CatSpot {
  room: CatRoom;
  at: P3;
  pose: CatPose;
}

const SPOTS = {
  // the sofa cushion, the dining bench, the terrace bench, the study's floor cushion, the bed
  pouf: { room: "hearth", at: [7.15, 2.95, 0.68], pose: "sleep" },
  chair: { room: "kitchen", at: [2.2, 6.3, 0.82], pose: "sit" },
  bench: { room: "attic", at: [11.3, -2.35, UZ + 0.85], pose: "sit" },
  benchNap: { room: "attic", at: [11.5, -2.35, UZ + 0.85], pose: "sleep" },
  beanbag: { room: "study", at: [5.8, -2.05, UZ + 0.26], pose: "sleep" },
  // curled up at the foot of the bed, late at night
  bed: { room: "bedroom", at: [2.75, -2.4, UZ + 0.78], pose: "sleep" },
} satisfies Record<string, CatSpot>;

const WET = ["drizzle", "rain", "storm", "snow", "fog"];

/** Where the cat goes instead when the furniture it likes isn't bought yet: a cushion, the floor, the mattress. */
const BARE = {
  pouf: { room: "hearth", at: [7.9, 2.6, 0.16], pose: "sleep" },
  chair: { room: "kitchen", at: [2.2, 6.3, 0.02], pose: "sit" },
  bench: { room: "attic", at: [11.3, -2.35, UZ + 0.02], pose: "sit" },
  benchNap: { room: "attic", at: [11.5, -2.35, UZ + 0.02], pose: "sleep" },
  beanbag: { room: "study", at: [5.8, -2.05, UZ + 0.02], pose: "sleep" },
  bed: { room: "bedroom", at: [2.75, -2.4, UZ + 0.46], pose: "sleep" },
} satisfies Record<keyof typeof SPOTS, CatSpot>;

/** Which upgrade each spot needs (the dining bench is the second tier of the dining set). */
const NEEDS: Record<keyof typeof SPOTS, [string, number]> = {
  pouf: ["sofa", 1],
  chair: ["dining", 2],
  bench: ["terrace-bench", 1],
  benchNap: ["terrace-bench", 1],
  beanbag: ["reading-nook", 1],
  bed: ["bed", 1],
};

/**
 * Where the cat is, from the time of day, the weather and the furniture you own. Pure, so the cat
 * never jitters between renders.
 */
export function catSpot(amb: Ambience, owned: Owned = FULL): CatSpot {
  const home = homeOf(owned);
  const key = pick(amb);
  const [id, tier] = NEEDS[key];
  return home.tier(id) >= tier ? SPOTS[key] : BARE[key];
}

function pick(amb: Ambience): keyof typeof SPOTS {
  const hour = amb.now.getHours();
  const warm = amb.temp === undefined || amb.temp >= 12;
  if (amb.phase === "night") return hour >= 22 || hour < 6 ? "bed" : "pouf";
  if (WET.includes(amb.sky)) return "pouf";
  if (hour < 11) return "chair";
  if ((amb.phase === "golden" || amb.phase === "dusk") && warm) return "bench";
  if (amb.sky === "clear" && warm && hour < 16) return "benchNap";
  if (amb.phase === "dusk") return "pouf";
  return "beanbag";
}
