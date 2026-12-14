/**
 * Small neighbour gestures in the app: fetching what neighbours did for this flat (with the
 * neighbours' own refresh, no faster poll), telling its owner once, and sending our own.
 */
import { useCallback, useEffect, useState } from "react";
import { useDispatch, useAppState } from "./store";
import { useToast } from "../Toast";
import { HoodError, flatName, hoodApi, serviceUrl, type NeighbourFlat } from "./neighbourhood";
import { GESTURE_KINDS, GIFT_COST, STICKER_EMOJI, STICKER_MS, gestureText, readSeen, unseen, writeSeen, type Gesture, type GestureKind, type Sticker } from "./gestures";

const GESTURES_KEY = "lifeboard:gestures";
const GIVEN_KEY = "lifeboard:gifts-given";
/** Gifts are looked for this far back (the service keeps gestures two weeks), so one sent while this device was off still arrives. */
const LOOKBACK_MS = 14 * 86_400_000;
/** At most this many toasts for one visit to the service; the rest are seen, but quietly. */
const TOASTS_AT_ONCE = 3;
/** Toasts are only for what's recent. */
const TOAST_WITHIN_MS = 86_400_000;
/** The gap between one gesture's toast and the next. */
const TOAST_GAP_MS = 4500;
const DAY_MS = 86_400_000;

const valid = (g: unknown): g is Gesture => !!g && typeof (g as Gesture).id === "string" && typeof (g as Gesture).at === "number" && GESTURE_KINDS.includes((g as Gesture).kind);

function cachedGestures(): Gesture[] {
  try {
    const v = JSON.parse(localStorage.getItem(GESTURES_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter(valid) : [];
  } catch {
    return [];
  }
}

/**
 * What neighbours have left for this flat: the stickers still fresh enough for the door (kept
 * from the last visit so they show at once), a gift becoming a plant in the flat, and a toast
 * for each new gesture. `tick` changes with every neighbours refresh.
 */
export function useGestures(tick: number): Gesture[] {
  const state = useAppState();
  const dispatch = useDispatch();
  const toast = useToast();
  const { flatId, secret, hoods } = state.neighbourhood;
  const [recent, setRecent] = useState<Gesture[]>(cachedGestures);
  const joined = hoods.length > 0;

  useEffect(() => {
    if (!joined) setRecent([]);
    if (!flatId || !secret || !joined || !serviceUrl()) return;
    let gone = false;
    hoodApi
      .gestures({ flatId, secret }, Date.now() - LOOKBACK_MS)
      .then(({ gestures }) => {
        if (gone || !Array.isArray(gestures)) return;
        const got = gestures.filter(valid);
        const fresh3 = got.filter((g) => Date.now() - g.at < STICKER_MS);
        setRecent(fresh3);
        try {
          localStorage.setItem(GESTURES_KEY, JSON.stringify(fresh3));
        } catch {
          // full storage: the door's stickers wait for the next visit
        }
        // a gift becomes a plant in the flat; the reducer keeps it from being added twice
        for (const g of got) if (g.kind === "gift:plant") dispatch({ type: "gift/received", id: g.id, from: g.name, at: g.at });
        const seen = readSeen();
        const news = unseen(got, seen);
        if (!news.length) return;
        writeSeen([...seen, ...news.map((g) => g.id)]);
        news
          .filter((g) => Date.now() - g.at < TOAST_WITHIN_MS)
          .slice(-TOASTS_AT_ONCE)
          .forEach((g, i) => window.setTimeout(() => toast({ text: gestureText(g) }), i * TOAST_GAP_MS));
      })
      .catch(() => undefined); // tried again at the next refresh
    return () => {
      gone = true;
    };
  }, [flatId, secret, joined, tick, dispatch, toast]);

  return recent;
}

/** When this device last gave each neighbour a plant: the button rests for a day (the service holds the real limit). */
function givenAt(): Record<string, number> {
  try {
    const v = JSON.parse(localStorage.getItem(GIVEN_KEY) ?? "{}");
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
}

/** Whether a plant was given to this neighbour in the last day, from this device. */
export const giftedToday = (flatId: string, now = Date.now()) => now - (givenAt()[flatId] ?? 0) < DAY_MS;

function markGifted(flatId: string, now: number) {
  try {
    const kept = Object.fromEntries(Object.entries(givenAt()).filter(([, at]) => now - at < DAY_MS));
    localStorage.setItem(GIVEN_KEY, JSON.stringify({ ...kept, [flatId]: now }));
  } catch {
    // nothing to remember: the service still holds the limit
  }
}

function forgetGifted(flatId: string) {
  try {
    const { [flatId]: _gone, ...rest } = givenAt();
    localStorage.setItem(GIVEN_KEY, JSON.stringify(rest));
  } catch {
    // nothing to forget
  }
}

/** What's said once a gesture has gone. */
function sentText(kind: GestureKind, to: NeighbourFlat): string {
  const who = flatName(to);
  if (kind === "wave") return `You waved at ${who} \u{1F44B}`;
  if (kind === "gift:plant") return `A plant is on its way to ${who} \u{1F33F}`;
  return `You left a ${STICKER_EMOJI[kind.slice("sticker:".length) as Sticker]} on ${who}'s door`;
}

/**
 * Sends a gesture to a neighbour. A gift is paid for first (its own action) and given back, by its
 * own action, if it doesn't go. Says what happened in a toast; false when it didn't go.
 */
export function useSendGesture(): (to: NeighbourFlat, kind: GestureKind) => Promise<boolean> {
  const state = useAppState();
  const dispatch = useDispatch();
  const toast = useToast();
  const { flatId, secret } = state.neighbourhood;
  const points = state.game.points;
  return useCallback(
    async (to, kind) => {
      if (!flatId || !secret) return false;
      const now = Date.now();
      const gift = kind === "gift:plant";
      if (gift && (points < GIFT_COST || giftedToday(to.id, now))) return false;
      const ref = `give:${to.id}:${now}`;
      if (gift) {
        dispatch({ type: "gift/pay", ref, to: flatName(to), now });
        markGifted(to.id, now);
      }
      try {
        await hoodApi.gesture({ flatId, secret }, to.id, kind);
        toast({ text: sentText(kind, to) });
        return true;
      } catch (e) {
        if (gift) {
          dispatch({ type: "gift/refund", ref });
          forgetGifted(to.id);
        }
        toast({ text: e instanceof HoodError ? e.message : "That didn't go. Try again soon." });
        return false;
      }
    },
    [flatId, secret, points, dispatch, toast],
  );
}
