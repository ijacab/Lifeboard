/**
 * Quick add on Android: the home-screen widget and the icon's "Add by voice" shortcut
 * (QuickAddActivity.java) listen and send what they heard straight to the service, with a
 * quick-add key of this phone's own. This keeps the widget's key in step with the account: made
 * once signed in, made again if it's removed, taken back on signing out. And when the widget
 * couldn't send something (no account, no network), the app picks the sentence up here.
 */
import { Capacitor, registerPlugin } from "@capacitor/core";
import { cloudApi, quickUrl } from "./data/cloud";
import { deviceName } from "./data/hub";

interface QuickAddPlugin {
  configure(o: { url: string; key: string; id: string }): Promise<void>;
  status(): Promise<{ configured: boolean; url?: string; id?: string; widgets: number; canPin: boolean }>;
  clear(): Promise<void>;
  takePending(): Promise<{ text?: string }>;
  pinWidget(): Promise<{ asked: boolean }>;
}

let plugin: QuickAddPlugin | null | undefined;

/** The Android app's quick-add plugin, or null in a browser (or an app from before the widget). */
export function quickAddNative(): QuickAddPlugin | null {
  if (plugin === undefined) plugin = Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("QuickAdd") ? registerPlugin<QuickAddPlugin>("QuickAdd") : null;
  return plugin;
}

let ensuring: Promise<void> | null = null;

/** Give the widget a key for this account, unless it has a good one. Quietly does nothing elsewhere. */
export function ensureWidgetKey(token: string): Promise<void> {
  const q = quickAddNative();
  if (!q) return Promise.resolve();
  ensuring ??= (async () => {
    const s = await q.status();
    if (s.configured && s.url === quickUrl()) return;
    // an old key for another service, or one that stopped working: replace it
    if (s.id) await cloudApi.dropQuickKey(token, s.id).catch(() => undefined);
    const k = await cloudApi.newQuickKey(token, `${deviceName()} widget`);
    await q.configure({ url: quickUrl(), key: k.key, id: k.id });
  })()
    .catch((e: unknown) => console.warn("Quick add: couldn't set up the widget's key.", e))
    .finally(() => {
      ensuring = null;
    });
  return ensuring;
}

/** Signing out: the widget's key is removed from the account and forgotten on the phone. */
export async function dropWidgetKey(token: string): Promise<void> {
  const q = quickAddNative();
  if (!q) return;
  try {
    const s = await q.status();
    if (s.id) await cloudApi.dropQuickKey(token, s.id).catch(() => undefined);
    await q.clear();
  } catch (e) {
    console.warn("Quick add: couldn't forget the widget's key.", e);
  }
}

/** A sentence the widget left for the app, taken so it's dealt with once. */
export async function takePendingSentence(): Promise<string | undefined> {
  const q = quickAddNative();
  if (!q) return undefined;
  try {
    return (await q.takePending()).text || undefined;
  } catch {
    return undefined;
  }
}
