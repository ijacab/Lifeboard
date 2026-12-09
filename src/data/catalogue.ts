import type { RoomId } from "./types";

/** Something for the flat, bought with points. Some come in steps ("tiers"): a bed, then a throw for it. */
export interface Upgrade {
  id: string;
  room: RoomId;
  /** Each step: its name, what it costs, and the level it waits for. */
  tiers: { name: string; cost: number; level: number }[];
  /** Another upgrade it stands on (a lamp needs a nightstand). */
  needs?: string;
}

export interface Level {
  n: number;
  name: string;
  /** Lifetime points to reach it. */
  at: number;
}

/** Levels rise with every point ever earned (spending doesn't lower them), and open bigger things. */
export const LEVELS: Level[] = [
  { n: 1, name: "Empty flat", at: 0 },
  { n: 2, name: "Moving in", at: 100 },
  { n: 3, name: "Settling", at: 300 },
  { n: 4, name: "Homely", at: 650 },
  { n: 5, name: "Cosy", at: 1100 },
  { n: 6, name: "Dream flat", at: 1800 },
];

export function levelOf(lifetime: number): { level: Level; next?: Level } {
  let i = 0;
  while (i + 1 < LEVELS.length && lifetime >= LEVELS[i + 1].at) i++;
  return { level: LEVELS[i], next: LEVELS[i + 1] };
}

const t = (name: string, cost: number, level: number) => ({ name, cost, level });

/**
 * Everything the flat can gain, room by room, cheapest and earliest first. The flat starts with
 * only what it needs to work: the pinboard, the fridge with its calendar and list, the clocks,
 * the scroll, the thermometer and the washing line, a mattress, a folding table, floor cushions,
 * a plain desk, and a bare bulb in each room.
 */
export const CATALOGUE: Upgrade[] = [
  // bedroom
  { id: "bed", room: "bedroom", tiers: [t("Platform bed", 60, 1), t("Knitted throw", 35, 3)] },
  { id: "nightstands", room: "bedroom", tiers: [t("Pair of nightstands", 35, 1)] },
  { id: "bedside-lamp", room: "bedroom", tiers: [t("Bedside lamp", 30, 2)], needs: "nightstands" },
  { id: "bud-vase", room: "bedroom", tiers: [t("Celadon bud vase", 15, 2)], needs: "nightstands" },
  { id: "bedroom-rug", room: "bedroom", tiers: [t("Wool rug", 40, 2)] },
  { id: "fern", room: "bedroom", tiers: [t("Fern", 20, 1)] },
  { id: "wardrobe", room: "bedroom", tiers: [t("Wardrobe", 90, 3)] },
  { id: "foot-bench", room: "bedroom", tiers: [t("Foot bench", 45, 4)], needs: "bed" },
  // living room
  { id: "low-table", room: "hearth", tiers: [t("Low table and tea set", 50, 1)] },
  { id: "paper-lamp", room: "hearth", tiers: [t("Paper floor lamp", 45, 2)] },
  { id: "sofa", room: "hearth", tiers: [t("Sofa", 120, 3)] },
  { id: "living-rug", room: "hearth", tiers: [t("Big rug", 60, 2)] },
  { id: "monstera", room: "hearth", tiers: [t("Monstera", 40, 2)] },
  { id: "sideboard", room: "hearth", tiers: [t("Sideboard", 80, 4)] },
  // study
  { id: "desk-chair", room: "study", tiers: [t("Desk chair", 40, 1)] },
  { id: "reading-nook", room: "study", tiers: [t("Floor cushion and side table", 35, 1)] },
  { id: "study-rug", room: "study", tiers: [t("Rug", 40, 2)] },
  { id: "bookcase", room: "study", tiers: [t("Bookcase", 70, 3)] },
  { id: "rubber-plant", room: "study", tiers: [t("Rubber plant", 45, 3)] },
  { id: "lounge-chair", room: "study", tiers: [t("Lounge chair and stool", 110, 5)] },
  // kitchen
  { id: "pendant", room: "kitchen", tiers: [t("Washi pendant", 40, 1)] },
  { id: "runner", room: "kitchen", tiers: [t("Galley runner", 30, 1)] },
  { id: "snake-plant", room: "kitchen", tiers: [t("Snake plant", 25, 1)] },
  { id: "dining", room: "kitchen", tiers: [t("Oak table and chairs", 80, 2), t("Bench", 40, 3)] },
  { id: "table-things", room: "kitchen", tiers: [t("Tea bowl and a sprig", 15, 2)], needs: "dining" },
  { id: "curtain", room: "kitchen", tiers: [t("Linen curtain", 30, 3)] },
  // terrace
  { id: "watering-can", room: "attic", tiers: [t("Watering can", 10, 1)] },
  { id: "terrace-bench", room: "attic", tiers: [t("Bench", 60, 2)] },
  { id: "bamboo", room: "attic", tiers: [t("Bamboo planter", 55, 3)] },
  { id: "stone-lantern", room: "attic", tiers: [t("Stone lantern", 70, 4)] },
  { id: "gravel-garden", room: "attic", tiers: [t("Gravel garden", 90, 5)] },
];

const BY_ID = new Map(CATALOGUE.map((u) => [u.id, u]));
export const upgrade = (id: string): Upgrade | undefined => BY_ID.get(id);

/** What the flat has: how many steps of each upgrade are owned. */
export type Owned = Record<string, number>;

/** The scene's view of the flat. */
export interface Home {
  has(id: string): boolean;
  tier(id: string): number;
}

export function homeOf(owned: Owned): Home {
  return { has: (id) => (owned[id] ?? 0) > 0, tier: (id) => owned[id] ?? 0 };
}

/** Everything owned: for the old look, in tests and screenshots. */
export const FULL: Owned = Object.fromEntries(CATALOGUE.map((u) => [u.id, u.tiers.length]));

export type Offer =
  | { state: "owned"; name: string }
  | { state: "locked"; name: string; cost: number; level: number }
  | { state: "needs"; name: string; cost: number; needs: string }
  | { state: "short"; name: string; cost: number; short: number }
  | { state: "buy"; name: string; cost: number };

/** What buying this upgrade would mean now: its next step, and whether it can be had. */
export function offer(u: Upgrade, owned: Owned, points: number, lifetime: number): Offer {
  const have = owned[u.id] ?? 0;
  const step = u.tiers[have];
  if (!step) return { state: "owned", name: u.tiers.at(-1)!.name };
  if (levelOf(lifetime).level.n < step.level) return { state: "locked", name: step.name, cost: step.cost, level: step.level };
  if (u.needs && !(owned[u.needs] > 0)) return { state: "needs", name: step.name, cost: step.cost, needs: upgrade(u.needs)!.tiers[0].name };
  if (points < step.cost) return { state: "short", name: step.name, cost: step.cost, short: step.cost - points };
  return { state: "buy", name: step.name, cost: step.cost };
}
