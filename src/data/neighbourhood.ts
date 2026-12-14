/**
 * Friends' neighbourhoods: this flat's public snapshot, sent to the neighbourhood service, and
 * the flats of everyone in the neighbourhoods it's in.
 *
 * Only what `publicFlat` returns ever leaves the device: a name chosen for it, what's been bought,
 * the level, and how its avatar looks. Nothing is sent until the flat is in a neighbourhood.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LEVELS, levelOf, type Owned } from "./catalogue";
import type { AppState, Neighbourhood } from "./types";
import { DEFAULT_LOOK, type Look } from "./look";
import type { Gesture, GestureKind } from "./gestures";

/** Where the service is: set at build time, or for testing with `?hood=<url>` once (it's remembered). */
const BUILT = (import.meta.env.VITE_NEIGHBOURHOOD_URL as string | undefined) ?? "";
const URL_KEY = "lifeboard:hood-url";

/**
 * Whether `?hood=` may point at this. Only a service on this machine, outside development: a link
 * can't send someone's flat (and its secret) to a stranger's server.
 */
export function testServiceOk(url: string, dev = import.meta.env.DEV): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== "http:" && u.protocol !== "https:") return false;
    return dev || u.hostname === "localhost" || u.hostname === "127.0.0.1" || u.hostname === "[::1]";
  } catch {
    return false;
  }
}

export function serviceUrl(): string {
  try {
    const asked = new URLSearchParams(location.search).get("hood");
    if (asked !== null) {
      if (asked && testServiceOk(asked)) localStorage.setItem(URL_KEY, asked);
      else localStorage.removeItem(URL_KEY);
    }
    const kept = localStorage.getItem(URL_KEY);
    return (kept && testServiceOk(kept) ? kept : BUILT).replace(/\/+$/, "");
  } catch {
    return BUILT.replace(/\/+$/, "");
  }
}

// remember a `?hood=` address as soon as the page opens, before anything needs it
if (typeof location !== "undefined") serviceUrl();

/** The app's public address, for invite links: set at build time (the GitHub Pages site). */
const PUBLIC_URL = (import.meta.env.VITE_PUBLIC_URL as string | undefined) ?? "";

/** Whether a host can't be reached by a friend: this machine, the home network, the tailnet. */
function privateHost(host: string): boolean {
  return host === "localhost" || host.endsWith(".local") || host.endsWith(".ts.net") || /^[\d.]+$/.test(host) || host.startsWith("[");
}

/**
 * Where a friend opens the app: the build's public address, or this page's own when it's on the
 * open web. Blank on the hub and in the Android app without one, where only the code is shared.
 */
export function publicAppUrl(here: { protocol: string; hostname: string; origin: string; pathname: string } | undefined = typeof location === "undefined" ? undefined : location, built = PUBLIC_URL): string {
  if (built) return built.endsWith("/") ? built : `${built}/`;
  if (!here || (here.protocol !== "https:" && here.protocol !== "http:") || privateHost(here.hostname)) return "";
  return here.origin + here.pathname;
}

/** An invite code, from a code however it was typed or from a pasted invite link: XXXX-XXXX. */
export function codeFrom(text: string): string {
  const m = /#join=([0-9A-Za-z-]+)/.exec(text);
  const c = (m ? m[1] : text).replace(/[^0-9A-Za-z]/g, "").toUpperCase();
  return c.length === 8 ? `${c.slice(0, 4)}-${c.slice(4)}` : c;
}

/** A link that opens the app straight into joining the neighbourhood, or null without a public address. */
export function inviteLink(code: string, base = publicAppUrl()): string | null {
  return base ? `${base}#join=${codeFrom(code)}` : null;
}

/** `#join=<code>` in an address: someone followed an invite. */
export function joinFromHash(hash: string): string | null {
  const m = /^#join=([0-9A-Za-z-]{8,9})$/.exec(hash);
  return m ? codeFrom(m[1]) : null;
}

/** Everything about this flat that friends see. */
export interface PublicFlat {
  name: string;
  owned: Owned;
  level: number;
  /** How its avatar looks, when it drops by (older apps don't send one). */
  look?: Look;
}

/** A neighbour's flat, as the service gives it. */
export interface NeighbourFlat extends PublicFlat {
  id: string;
  /** YYYY-MM-DD it last changed. */
  updated: string;
}

export interface Hood {
  code: string;
  name: string;
  flats: NeighbourFlat[];
}

/** The whole of what's shared: nothing from tasks, plans, shopping, Korean, places or times (the avatar's look is chosen for showing). */
export function publicFlat(state: AppState): PublicFlat {
  return {
    name: state.neighbourhood.name.trim().slice(0, 40),
    owned: { ...state.game.owned },
    level: levelOf(state.game.lifetime).level.n,
    look: { ...(state.settings.look ?? DEFAULT_LOOK) },
  };
}

/** A level's name, by its number. */
export const levelName = (n: number) => LEVELS.find((l) => l.n === n)?.name ?? "";

/** A blank name shows as this. */
export const flatName = (f: { name: string }) => f.name || "A neighbour";

function randomText(bytes: number): string {
  const b = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** A new flat's id and secret. */
export function newIdentity(): { flatId: string; secret: string } {
  return { flatId: `f-${randomText(16)}`, secret: randomText(32) };
}

export class HoodError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function call<T>(method: string, path: string, body?: unknown, secret?: string): Promise<T> {
  const base = serviceUrl();
  if (!base) throw new HoodError("Neighbourhoods aren't set up for this copy of Lifeboard yet.", 0);
  let res: Response;
  try {
    res = await fetch(base + path, {
      method,
      headers: { ...(body === undefined ? {} : { "content-type": "application/json" }), ...(secret ? { authorization: `Bearer ${secret}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    throw new HoodError("Couldn't reach the neighbourhood. Check the connection and try again.", 0);
  }
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new HoodError(data.error ?? "That didn't work. Try again soon.", res.status);
  return data;
}

type Mine = Required<Pick<Neighbourhood, "flatId" | "secret">>;

export const hoodApi = {
  share: (me: Mine, flat: PublicFlat) => call<NeighbourFlat>("PUT", `/flats/${me.flatId}`, flat, me.secret),
  create: (me: Mine, name: string) => call<Hood>("POST", "/hoods", { name, flat: me.flatId }, me.secret),
  join: (me: Mine, code: string) => call<Hood>("POST", `/hoods/${encodeURIComponent(code)}/join`, { flat: me.flatId }, me.secret),
  leave: (me: Mine, code: string) => call<{ left: true }>("POST", `/hoods/${encodeURIComponent(code)}/leave`, { flat: me.flatId }, me.secret),
  get: (code: string) => call<Hood>("GET", `/hoods/${encodeURIComponent(code)}`),
  /** Only the sender's flat id and the kind go; there are no words in a gesture. */
  gesture: (me: Mine, to: string, kind: GestureKind) => call<{ id: string }>("POST", `/flats/${encodeURIComponent(to)}/gestures`, { flat: me.flatId, kind }, me.secret),
  gestures: (me: Mine, since: number) => call<{ gestures: Gesture[] }>("GET", `/flats/${encodeURIComponent(me.flatId)}/gestures?since=${Math.max(0, Math.floor(since))}`, undefined, me.secret),
};

/** Every flat across the neighbourhoods, each once, without this one, most recently changed first. */
export function neighbourFlats(hoods: Hood[], mine?: string): NeighbourFlat[] {
  const seen = new Map<string, NeighbourFlat>();
  for (const h of hoods) for (const f of h.flats) if (f.id !== mine && !seen.has(f.id)) seen.set(f.id, f);
  return [...seen.values()].sort((a, b) => (a.updated === b.updated ? a.id.localeCompare(b.id) : a.updated < b.updated ? 1 : -1));
}

const CACHE_KEY = "lifeboard:neighbours";
const REFRESH_MS = 10 * 60_000;

function cached(): Hood[] {
  try {
    const v = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

/**
 * The neighbourhoods this flat is in, with their flats: from the last visit at once, then fresh
 * from the service on load, when the page comes back into view, and every ten minutes.
 */
export function useNeighbours(state: AppState): { hoods: Hood[]; flats: NeighbourFlat[]; refresh: () => void; tick: number } {
  const codes = state.neighbourhood.hoods.map((h) => h.code);
  const key = codes.join(",");
  const [hoods, setHoods] = useState<Hood[]>(() => cached().filter((h) => codes.includes(h.code)));
  const [tick, setTick] = useState(0);
  const refresh = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    let gone = false;
    const want = key ? key.split(",") : [];
    if (!want.length || !serviceUrl()) {
      setHoods([]);
      return;
    }
    Promise.all(
      want.map((code) =>
        hoodApi.get(code).catch((e: unknown) => {
          // gone from the service (everyone left): drop it; otherwise keep what we had
          if (e instanceof HoodError && e.status === 404) return null;
          return cached().find((h) => h.code === code) ?? null;
        }),
      ),
    ).then((got) => {
      if (gone) return;
      const fresh = got.filter((h): h is Hood => !!h);
      setHoods(fresh);
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(fresh));
      } catch {
        // full storage: the next visit just starts empty
      }
    });
    return () => {
      gone = true;
    };
  }, [key, tick]);

  useEffect(() => {
    const t = window.setInterval(refresh, REFRESH_MS);
    const vis = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", vis);
    return () => {
      window.clearInterval(t);
      document.removeEventListener("visibilitychange", vis);
    };
  }, [refresh]);

  const flats = useMemo(() => neighbourFlats(hoods, state.neighbourhood.flatId), [hoods, state.neighbourhood.flatId]);
  return { hoods, flats, refresh, tick };
}

const SHARED_KEY = "lifeboard:hood-shared";

/**
 * Keeps this flat's snapshot up to date on the service while it's in a neighbourhood: after a
 * purchase, a rename or a new level (a moment later, so a run of changes goes as one), and once
 * a day so it doesn't look abandoned.
 */
export function usePublish(state: AppState) {
  const { flatId, secret, hoods } = state.neighbourhood;
  const snapshot = JSON.stringify(publicFlat(state));
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!flatId || !secret || !hoods.length || !serviceUrl()) return;
    const today = new Date().toISOString().slice(0, 10);
    const stamp = `${today}|${flatId}|${snapshot}`;
    if (localStorage.getItem(SHARED_KEY) === stamp) return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      hoodApi
        .share({ flatId, secret }, JSON.parse(snapshot) as PublicFlat)
        .then(() => localStorage.setItem(SHARED_KEY, stamp))
        .catch(() => undefined); // tried again on the next change or the next day
    }, 1500);
    return () => window.clearTimeout(timer.current);
  }, [flatId, secret, hoods.length, snapshot]);
}

/** Forget that this snapshot went up, so the next change sends it again (after joining, say). */
export function sharedAgain() {
  try {
    localStorage.removeItem(SHARED_KEY);
  } catch {
    // nothing to forget
  }
}
