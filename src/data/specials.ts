/**
 * Coles specials for the watch list. The words being watched for and a postcode go to the
 * neighbourhood service, which searches Coles (through ReefAPI) and sends back what's on special;
 * which of those are the thing you meant is worked out here.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import type { AppState } from "./types";
import { serviceUrl } from "./neighbourhood";
import { foundIn, specialsQuery, type Found, type SpecialsAnswer } from "./specialsMatch";

export * from "./specialsMatch";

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

/**
 * This week's specials for the watch list: what was last fetched at once, then fresh from the
 * service when the list changes, every few hours, and on coming back to the app. Only for the
 * admin: `token` is their sign-in, which the service checks; without it, specials are off.
 */
export function useSpecials(state: AppState, token?: string): { status: SpecialsStatus; found: Found[]; answer: SpecialsAnswer | null; error: string | null; refresh: () => void } {
  const base = token ? serviceUrl() : "";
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
    fetch(`${base}/specials?${ask}`, { headers: { authorization: `Bearer ${token}` } })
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
  }, [base, ask, tick, token]);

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
