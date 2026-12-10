/**
 * Which of Coles's specials are the thing on the watch list: plain functions, shared by the app
 * (specials.ts) and the neighbourhood service, which sends phone alerts (neighbourhood/src/push.ts).
 * public/runners/specials.js does the same for Android's background check; tests keep them in step.
 */
import { cleanTerm, type Special } from "../../neighbourhood/src/specials";
import type { WatchItem } from "./types";

export type { Special };

/** Words that say nothing about which product it is. */
const FILLER = new Set(["and", "the", "of", "with", "in", "a", "an", "pack", "packs", "x", "coles"]);

/**
 * What kind of thing it is, which a product's name often leaves out: "Gym Bod Choc Dipped
 * Sticks" never says "ice cream". These count when they're there but aren't needed.
 */
const KIND = new Set(["ice", "cream", "creams", "icecream", "protein", "drink", "drinks", "snack", "snacks", "bar", "bars", "tub", "tubs", "bottle", "bottles", "flavour", "flavoured"]);

/** "Gym Bod Choc-Dipped Sticks 4 Pack 360mL" → ["gym", "bod", "choc", "dipped", "sticks"]. */
export function words(text: string): string[] {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .split(/[^a-z0-9]+/)
    .filter((w) => w && !FILLER.has(w) && !/^\d+(?:\.\d+)?[a-z]{0,3}$/.test(w));
}

/** The same word, give or take an ending: "choc" and "chocolate", "dip" and "dipped", "smoothies" and "smoothie". */
function alike(a: string, b: string): boolean {
  if (a === b) return true;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  return short.length >= 3 && long.startsWith(short);
}

/**
 * Whether a product is the thing being watched for. Words for what kind of thing it is ("ice
 * cream", "protein") are set aside; of the rest, two or fewer must all be in the product's name,
 * and of more, two thirds. So "gym bod choc dip stick ice creams" is the dipped sticks, not the
 * Choc Top tubs.
 */
export function isMatch(term: string, product: string): boolean {
  const all = words(term);
  if (!all.length) return false;
  const core = all.filter((w) => !KIND.has(w));
  const want = core.length ? core : all;
  const have = words(product);
  const found = want.filter((w) => have.some((h) => alike(w, h))).length;
  if (want.length <= 2) return found === want.length;
  return found * 3 >= want.length * 2;
}

/** What the service says, per word, as sent. */
export interface SpecialsAnswer {
  week: string;
  checked: string;
  postcode: string;
  terms: { term: string; items: Special[]; stale?: true; error?: string }[];
}

/** A watched thing that's on special this week, with what it found. */
export interface Found {
  watch: WatchItem;
  items: Special[];
}

/** Which watched things are on special, from an answer. Products marked "Not this" are left out. */
export function foundIn(watch: WatchItem[], answer: SpecialsAnswer | null): Found[] {
  if (!answer) return [];
  const out: Found[] = [];
  for (const w of watch) {
    const t = answer.terms.find((x) => x.term === cleanTerm(w.term));
    const items = (t?.items ?? []).filter((i) => isMatch(w.term, i.name) && !w.not?.includes(i.id));
    if (items.length) out.push({ watch: w, items });
  }
  return out;
}

/** "Save $1.25", "1/2 Price", "2 for $9.40". */
export function dealText(s: Special): string {
  if (s.offer && !/^save\b/i.test(s.offer)) return s.offer;
  if (s.save) return `Save $${s.save.toFixed(2)}`;
  if (s.was) return `Was $${s.was.toFixed(2)}`;
  return s.offer ?? "On special";
}

export const price = (n: number) => `$${n.toFixed(2)}`;

/** The terms and postcode, as asked for. */
export function specialsQuery(watch: WatchItem[], postcode: string): string {
  const q = new URLSearchParams({ postcode });
  for (const w of watch) if (cleanTerm(w.term)) q.append("q", cleanTerm(w.term));
  return q.toString();
}
