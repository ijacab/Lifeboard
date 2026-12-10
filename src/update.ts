/**
 * Keeping every copy of the app as new as the website.
 *
 * - The website and the home-screen app (iPhone, computers): a service worker keeps the app for
 *   offline use and fetches each new deploy in the background. It's switched to the next time the
 *   app is put away, or at once from the "updated" note.
 * - The Android app: each deploy publishes download/web.json, the list of the website's files and
 *   their hashes. The app fetches only the files it doesn't already have, straight from the
 *   website, and switches to them the next time it's in the background (or at once, from the
 *   note). If the app's own code has changed too, a website update can't do: it says a new app is
 *   ready, and installs it with Android's installer (ApkInstallerPlugin.java).
 */
import { useSyncExternalStore } from "react";
import { registerPlugin, type PluginListenerHandle } from "@capacitor/core";
import { decideUpdate, fileUrl, type WebRelease } from "./data/release";
import { publicAppUrl } from "./data/neighbourhood";
import { isApp } from "./PairScreen";

/** This build of the website, and the Android app code it was built with (vite.config.ts). */
export const WEB_VERSION: string = import.meta.env.VITE_WEB_VERSION ?? "dev";
export const NATIVE_HASH: string = import.meta.env.VITE_NATIVE_HASH ?? "dev";

/** What the app built into this APK was: kept when it runs, since an update replaces it. */
const NATIVE_KEY = "lifeboard:native";

export interface UpdateState {
  /** A newer build is ready; `applyUpdate` switches to it now. */
  ready: boolean;
  /** The Android app needs the new APK. */
  appOutdated: boolean;
  /** Downloading the new APK: how far along (-1 when the size isn't known). */
  installing?: number;
  /** The APK built into this install, for Settings. */
  appVersion?: string;
}

let state: UpdateState = { ready: false, appOutdated: false };
const listeners = new Set<() => void>();
const change = (p: Partial<UpdateState>) => {
  state = { ...state, ...p };
  for (const l of listeners) l();
};
let apply: (() => void) | undefined;

export function useUpdates(): UpdateState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

/** Switch to the update that's ready, now. */
export function applyUpdate() {
  apply?.();
}

let started = false;

export function startUpdates() {
  if (started || typeof window === "undefined") return;
  started = true;
  if (isApp()) void startAndroid();
  else startWebApp();
}

function startWebApp() {
  // the home hub over plain http can't have one, and development serves files as they change
  if (import.meta.env.DEV || !("serviceWorker" in navigator) || !window.isSecureContext) return;
  let applying = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (applying) window.location.reload();
  });
  navigator.serviceWorker
    .register("./sw.js")
    .then((reg) => {
      const offer = () => {
        const waiting = reg.waiting;
        // the very first install has nothing to replace
        if (!waiting || !navigator.serviceWorker.controller) return;
        apply = () => {
          applying = true;
          waiting.postMessage({ type: "SKIP_WAITING" });
        };
        change({ ready: true });
      };
      offer();
      reg.addEventListener("updatefound", () => {
        const w = reg.installing;
        w?.addEventListener("statechange", () => w.state === "installed" && offer());
      });
      const check = () => void reg.update().catch(() => undefined);
      setInterval(check, 60 * 60_000);
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") check();
        // put away: the moment to switch without interrupting anything
        else if (state.ready) applyUpdate();
      });
    })
    .catch(() => undefined);
}

interface ApkInstallerPlugin {
  install(o: { url: string }): Promise<{ started?: boolean; needsPermission?: boolean }>;
  addListener(event: "progress", f: (p: { percent: number }) => void): Promise<PluginListenerHandle>;
}
const ApkInstaller = registerPlugin<ApkInstallerPlugin>("ApkInstaller");

async function startAndroid() {
  const { CapacitorUpdater } = await import("@capgo/capacitor-updater");
  // this copy started fine: an update that doesn't get this far is rolled back by itself
  await CapacitorUpdater.notifyAppReady().catch(() => undefined);
  const current = await CapacitorUpdater.current().catch(() => undefined);
  if (!current) return;
  change({ appVersion: current.native });
  if (current.bundle.id === "builtin") localStorage.setItem(NATIVE_KEY, JSON.stringify({ native: current.native, hash: NATIVE_HASH }));
  let nativeHash: string | undefined;
  try {
    const known = JSON.parse(localStorage.getItem(NATIVE_KEY) ?? "null") as { native: string; hash: string } | null;
    if (known?.native === current.native) nativeHash = known.hash;
  } catch {
    // not known: only website updates are offered
  }
  const base = publicAppUrl();
  if (!base) return;

  let busy = false;
  let lastCheck = 0;
  const check = async () => {
    if (busy || Date.now() - lastCheck < 10 * 60_000) return;
    busy = true;
    lastCheck = Date.now();
    try {
      const res = await fetch(`${base}download/web.json?t=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) return;
      const release = (await res.json()) as WebRelease;
      const d = decideUpdate(release, { webVersion: WEB_VERSION, nativeHash });
      if (d.kind === "app") return change({ appOutdated: true });
      if (d.kind !== "web") return;
      const { bundles } = await CapacitorUpdater.list();
      let bundle = bundles.find((b) => b.version === d.version && b.status !== "error");
      bundle ??= await CapacitorUpdater.download({
        version: d.version,
        url: fileUrl(base, "index.html"),
        // only files whose hash it doesn't already have are fetched
        manifest: release.files.map((f) => ({ file_name: f.file_name, file_hash: f.file_hash, download_url: fileUrl(base, f.file_name) })),
      });
      await CapacitorUpdater.next({ id: bundle.id });
      const id = bundle.id;
      apply = () => void CapacitorUpdater.set({ id });
      change({ ready: true });
    } catch {
      // offline, or the website mid-deploy: try again later
      lastCheck = Date.now() - 9 * 60_000;
    } finally {
      busy = false;
    }
  };
  void check();
  setInterval(() => void check(), 6 * 60 * 60_000);
  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && void check());
}

/** Download the new APK and open Android's installer. Says what went wrong, if anything. */
export async function installApp(): Promise<string | undefined> {
  const base = publicAppUrl();
  if (!base || !isApp()) return "Open the download page to get the new app.";
  change({ installing: 0 });
  const handle = await ApkInstaller.addListener("progress", (p) => change({ installing: p.percent }));
  try {
    const r = await ApkInstaller.install({ url: fileUrl(base, "download/lifeboard.apk") });
    if (r.needsPermission) return "Allow Lifeboard to install apps in the settings that just opened, then tap Update again.";
    return undefined;
  } catch (e) {
    return e instanceof Error ? e.message : "Couldn't download the update. Try again soon.";
  } finally {
    void handle.remove();
    change({ installing: undefined });
  }
}
