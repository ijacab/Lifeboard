/**
 * Phone alerts for the watch list on an iPhone (from the Home Screen) or a computer's browser:
 * standard web push, sent by the account's home on Lifeboard's service (neighbourhood/src/push.ts)
 * when something watched for comes on special. The Android app tells of specials by itself.
 */
import { cloudApi } from "./cloud";
import { isInstalled, isIos } from "./device";
import { isApp } from "../PairScreen";

const WANTED = "lifeboard:alerts";

export type AlertSupport =
  /** This device can have alerts. */
  | "yes"
  /** An iPhone in Safari: only once it's on the Home Screen. */
  | "install"
  /** Not here (the Android app has its own, or the browser can't). */
  | "no";

export function alertSupport(): AlertSupport {
  if (typeof window === "undefined" || isApp()) return "no";
  const can = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window && window.isSecureContext;
  if (isIos() && !isInstalled()) return "install";
  return can ? "yes" : "no";
}

export const alertsWanted = () => typeof localStorage !== "undefined" && localStorage.getItem(WANTED) === "1";

function bytes(b64url: string): Uint8Array<ArrayBuffer> {
  const s = atob(b64url.replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

const same = (a: ArrayBuffer | null | undefined, b: Uint8Array) => !!a && a.byteLength === b.length && new Uint8Array(a).every((x, i) => x === b[i]);

/** The website's service worker (src/update.ts registers it). */
async function worker(): Promise<ServiceWorkerRegistration> {
  const reg = await Promise.race([navigator.serviceWorker.ready, new Promise<null>((r) => setTimeout(() => r(null), 8000))]);
  if (!reg) throw new Error("Alerts need the app to finish setting up. Reload the page and try again.");
  return reg;
}

/** This browser's subscription for the service's key, made if need be. */
async function subscription(key: string): Promise<PushSubscription> {
  const reg = await worker();
  const k = bytes(key);
  const had = await reg.pushManager.getSubscription();
  if (had && same(had.options.applicationServerKey, k)) return had;
  await had?.unsubscribe();
  return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: k });
}

/** Ask for permission and switch alerts on for this device. `seen`: what it's showing already ("week:product"). */
export async function enableAlerts(token: string, seen: string[]): Promise<void> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted")
    throw new Error(isIos() ? "Notifications are off for Lifeboard. Turn them on in the iPhone's Settings → Notifications → Lifeboard." : "Notifications are blocked for this site. Allow them in the browser's site settings.");
  const { key } = await cloudApi.pushKey();
  const sub = await subscription(key);
  await cloudApi.pushOn(token, sub.toJSON(), seen);
  localStorage.setItem(WANTED, "1");
}

/** Switch them off: here, and on the service if still signed in. */
export async function disableAlerts(token?: string): Promise<void> {
  if (typeof localStorage === "undefined") return;
  const had = localStorage.getItem(WANTED);
  localStorage.removeItem(WANTED);
  if (!had) return;
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    await (await reg?.pushManager.getSubscription())?.unsubscribe();
  } catch {
    // nothing to undo here
  }
  if (token) await cloudApi.pushOff(token).catch(() => undefined);
}

/**
 * Tell the service again, on connecting: after moving to another home, or if the browser renewed
 * its subscription. Quietly does nothing if alerts are off or permission's gone.
 */
export async function renewAlerts(token: string): Promise<void> {
  if (!alertsWanted() || alertSupport() !== "yes" || Notification.permission !== "granted") return;
  try {
    const { key } = await cloudApi.pushKey();
    await cloudApi.pushOn(token, (await subscription(key)).toJSON(), []);
  } catch {
    // tried again next time it connects
  }
}
