/**
 * Coles specials for the watch list. The words being watched for and a postcode go to the
 * neighbourhood service, which searches Coles (through ReefAPI) and sends back what's on special;
 * which of those are the thing you meant is worked out here.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { cleanTerm, type Special } from "../../neighbourhood/src/specials";
import type { AppState, WatchItem } from "./types";
import { serviceUrl } from "./neighbourhood";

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

const CACHE_KEY = "lifeboard:specials";
/** The service answers from what it's kept between checks, so asking again costs nothing. */
const REFRESH_MS = 3 * 60 * 60_000;
const STALE_MS = 60 * 60_000;

interface Cached {
  ask: string;
  at: number;
  answer: SpecialsAnswer;
}

function cached(ask: string): Cached | null {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "null") as Cached | null;
    return c && c.ask === ask ? c : null;
  } catch {
    return null;
  }
}

export type SpecialsStatus = "off" | "idle" | "loading" | "ready" | "error";

/** The terms and postcode, as asked for. */
export function specialsQuery(watch: WatchItem[], postcode: string): string {
  const q = new URLSearchParams({ postcode });
  for (const w of watch) if (cleanTerm(w.term)) q.append("q", cleanTerm(w.term));
  return q.toString();
}

/**
 * This week's specials for the watch list: what was last fetched at once, then fresh from the
 * service when the list changes, every few hours, and on coming back to the app.
 */
export function useSpecials(state: AppState): { status: SpecialsStatus; found: Found[]; answer: SpecialsAnswer | null; error: string | null; refresh: () => void } {
  const base = serviceUrl();
  const ask = state.watch.length ? specialsQuery(state.watch, state.settings.colesPostcode || "3000") : "";
  const [answer, setAnswer] = useState<SpecialsAnswer | null>(() => (ask ? (cached(ask)?.answer ?? null) : null));
  const [status, setStatus] = useState<SpecialsStatus>(base ? "idle" : "off");
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const refresh = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    if (!base) return setStatus("off");
    if (!ask) {
      setAnswer(null);
      setStatus("idle");
      return;
    }
    const kept = cached(ask);
    if (kept) setAnswer(kept.answer);
    if (kept && Date.now() - kept.at < STALE_MS && tick === 0) return setStatus("ready");
    let gone = false;
    setStatus((s) => (s === "ready" ? s : "loading"));
    fetch(`${base}/specials?${ask}`)
      .then(async (res) => {
        const body = (await res.json().catch(() => null)) as (SpecialsAnswer & { error?: string }) | null;
        if (!res.ok || !body || !Array.isArray(body.terms)) throw new Error(body?.error ?? "Coles specials couldn't be checked.");
        return body;
      })
      .then((fresh) => {
        if (gone) return;
        setAnswer(fresh);
        setError(null);
        setStatus("ready");
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify({ ask, at: Date.now(), answer: fresh } satisfies Cached));
        } catch {
          // full storage: it's fetched again next time
        }
      })
      .catch((e: unknown) => {
        if (gone) return;
        setError(e instanceof Error && e.message !== "Failed to fetch" ? e.message : "Coles specials couldn't be checked. Is the internet on?");
        setStatus(kept ? "ready" : "error");
      });
    return () => {
      gone = true;
    };
  }, [base, ask, tick]);

  useEffect(() => {
    if (!base) return;
    const t = window.setInterval(refresh, REFRESH_MS);
    const vis = () => {
      if (document.visibilityState !== "visible") return;
      const kept = ask ? cached(ask) : null;
      if (!kept || Date.now() - kept.at > STALE_MS) refresh();
    };
    document.addEventListener("visibilitychange", vis);
    return () => {
      window.clearInterval(t);
      document.removeEventListener("visibilitychange", vis);
    };
  }, [base, ask, refresh]);

  const found = useMemo(() => foundIn(state.watch, answer), [state.watch, answer]);
  return { status, found, answer, error, refresh };
}
