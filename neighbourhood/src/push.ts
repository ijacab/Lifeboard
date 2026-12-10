/**
 * Phone alerts for the watch list, for devices without the Android app's background check: an
 * iPhone with Lifeboard on its home screen, or a computer's browser. Standard web push.
 *
 * A signed-in device gives its push subscription (where its browser's push service will take a
 * message, and the keys to encrypt it with); its home keeps it, encrypted, tied to the device's
 * session (home.ts). On Wednesday and Saturday mornings, when Coles's specials change, the home
 * looks up its own watch list and pushes anything new on special, once.
 *
 * VAPID_KEY is the service's own signing key for push, made once by the deploy (see
 * .github/workflows/neighbourhood.yml): {"publicKey": base64url, "privateKey": base64url}.
 */
import { buildPushPayload, type PushSubscription } from "@block65/webcrypto-web-push";
import { dealText, foundIn, type SpecialsAnswer } from "../../src/data/specialsMatch";
import type { WatchItem } from "../../src/data/types";
import { checkSlot } from "./specials";

export interface PushSub {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

export interface Vapid {
  publicKey: string;
  privateKey: string;
  subject: string;
}

/** The browsers' push services; a subscription anywhere else isn't kept, so the service only ever posts to these. */
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^(?:[a-z0-9-]+\.)*push\.apple\.com$/, /^(?:[a-z0-9-]+\.)*push\.services\.mozilla\.com$/, /^(?:[a-z0-9-]+\.)*notify\.windows\.com$/];

const B64URL = /^[A-Za-z0-9_-]+={0,2}$/;

/** A subscription as a browser gives it (PushSubscription.toJSON()), checked; null if it won't do. */
export function cleanSub(raw: unknown): PushSub | null {
  const r = raw as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } | null;
  if (!r || typeof r !== "object" || typeof r.endpoint !== "string" || r.endpoint.length > 1000) return null;
  let url: URL;
  try {
    url = new URL(r.endpoint);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port || !PUSH_HOSTS.some((h) => h.test(url.hostname))) return null;
  const { p256dh, auth } = r.keys ?? {};
  if (typeof p256dh !== "string" || typeof auth !== "string" || !B64URL.test(p256dh) || !B64URL.test(auth) || p256dh.length > 200 || auth.length > 100) return null;
  return { endpoint: url.toString(), keys: { p256dh, auth } };
}

/** VAPID_KEY and the site's address, as the push library takes them; undefined if it isn't set or won't parse. */
export function vapidFrom(secret: string | undefined, subject: string): Vapid | undefined {
  if (!secret) return undefined;
  try {
    const k = JSON.parse(secret) as { publicKey?: unknown; privateKey?: unknown };
    if (typeof k.publicKey !== "string" || typeof k.privateKey !== "string") return undefined;
    return { publicKey: k.publicKey, privateKey: k.privateKey, subject };
  } catch {
    return undefined;
  }
}

/** What a phone is shown. */
export interface Alert {
  title: string;
  body: string;
  tag: string;
  url: string;
}

/** Posts one alert to one device. The push service's status: 404 or 410 means the device is gone. */
export async function sendPush(sub: PushSub, alert: Alert, vapid: Vapid, fetcher: typeof fetch = fetch): Promise<number> {
  const subscription: PushSubscription = { endpoint: sub.endpoint, expirationTime: null, keys: sub.keys };
  // a day to arrive: news of this week's specials is still worth having tomorrow
  const payload = await buildPushPayload({ data: { ...alert }, options: { ttl: 86_400, urgency: "normal", topic: alert.tag } }, subscription, vapid);
  const res = await fetcher(sub.endpoint, payload);
  return res.status;
}

/**
 * What's new on special for this watch list, not told of before: the alert to send, and the keys
 * to remember ("week:product"). Null when there's nothing new.
 */
export function newAlert(watch: WatchItem[], answer: SpecialsAnswer, told: string[]): { alert: Alert; keys: string[] } | null {
  const seen = new Set(told);
  const lines: string[] = [];
  const keys: string[] = [];
  for (const f of foundIn(watch, answer)) {
    for (const item of f.items) {
      const key = `${answer.week}:${item.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      keys.push(key);
      lines.push(`${item.name}${item.size ? ` ${item.size}` : ""}: $${item.price.toFixed(2)}, ${dealText(item).replace(/^Save/, "save").replace(/^Was/, "was")}`);
    }
  }
  if (!keys.length) return null;
  return {
    alert: {
      title: keys.length === 1 ? "On special at Coles" : `${keys.length} things on special at Coles`,
      body: lines.join("\n"),
      tag: `specials-${answer.week}`,
      url: "./#shopping",
    },
    keys,
  };
}

/** A quarter past six, Melbourne time, on the next Wednesday or Saturday: just after Coles's specials change. */
export function nextCheck(now: number): number {
  const { slot } = checkSlot(now);
  // a check starts the moment the slot changes: find that within the next few days, an hour at a time, then exactly
  let t = now;
  const step = 60 * 60_000;
  while (checkSlot(t).slot === slot && t - now < 5 * 86_400_000) t += step;
  let lo = t - step;
  while (t - lo > 1) {
    const mid = lo + Math.floor((t - lo) / 2);
    if (checkSlot(mid).slot === slot) lo = mid;
    else t = mid;
  }
  return t + 15 * 60_000;
}
