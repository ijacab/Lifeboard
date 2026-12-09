import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { load, reducer, save, STORAGE_KEY, type Action } from "./reducer";
import type { AppState, Settings } from "./types";
import { DEVICE_SETTINGS, type HubMessage, type Op } from "./protocol";
import { SyncEngine } from "./sync";
import { askHub, hubBase, HubLink, loadDevice, pair, saveDevice, type DeviceConfig } from "./hub";

export type SyncStatus =
  /** No hub: everything lives in this browser. */
  | { mode: "local" }
  /** Finding out whether the page came from a hub. */
  | { mode: "checking" }
  | { mode: "hub"; base: string; name?: string; online: boolean; pending: number; /** This is the hub's own screen. */ local?: boolean }
  /** A hub that doesn't know this device yet. */
  | { mode: "unpaired"; base: string; name: string };

interface Snapshot {
  state: AppState;
  status: SyncStatus;
}

const CACHE_KEY = "lifeboard:hub-cache";

interface Cache {
  base: string;
  rev: number;
  state: AppState;
  pending: Op[];
}

function readCache(base: string | undefined): Cache | undefined {
  if (!base) return undefined;
  try {
    const c = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "null") as Cache | null;
    // through load(), so a cache from an older version gets anything added since
    return c && c.base === base ? { ...c, state: load(JSON.stringify(c.state)) } : undefined;
  } catch {
    return undefined;
  }
}

const hasContent = (s: AppState) => s.tasks.length + s.events.length + s.shopping.length > 0;

/**
 * The app's state and where it's kept: in this browser alone, or shared through the home hub
 * with every other screen and phone in the household. Settings that belong to one screen (the
 * hallway display and its quiet hours) stay on that screen either way.
 */
class AppStore {
  private listeners = new Set<() => void>();
  private shared: AppState;
  /** What this browser kept before it found a hub; offered to an empty hub once. */
  private readonly before: AppState;
  private device: DeviceConfig;
  private status: SyncStatus;
  private snap!: Snapshot;
  private engine?: SyncEngine;
  private link?: HubLink;
  /** Changes made while still finding out whether there's a hub. */
  private early: Op[] = [];
  private hubName?: string;
  private hubLocal?: boolean;

  constructor() {
    this.before = load(localStorage.getItem(STORAGE_KEY));
    this.device = loadDevice(this.before.settings);
    saveDevice(this.device);
    this.shared = this.before;
    const base = hubBase(this.device);
    const cache = readCache(base);
    if (this.device.alone) this.status = { mode: "local" };
    else if (base && (cache || this.device.hub || this.device.token)) {
      // used a hub before: carry on from the last copy straight away, online or not
      this.status = { mode: "hub", base, online: false, pending: cache?.pending.length ?? 0 };
      this.connect(base, cache);
      void askHub(base, this.device.token).then((info) => {
        if (!info) return;
        this.hubName = info.name;
        this.hubLocal = info.local;
        if (this.status.mode === "hub") this.status = { ...this.status, name: info.name, local: info.local };
        this.publish();
      });
    } else if (base) {
      this.status = { mode: "checking" };
      void this.discover(base);
    } else this.status = { mode: "local" };
    this.publish();
    window.addEventListener("storage", this.onStorage);
  }

  /** Two tabs without a hub stay in step by reloading; with a hub, the hub does it. */
  private onStorage = (e: StorageEvent) => {
    if (this.status.mode === "local" && e.key === STORAGE_KEY && e.newValue) window.location.reload();
  };

  private async discover(base: string) {
    const info = await askHub(base, this.device.token);
    if (!info) {
      this.status = { mode: "local" };
      this.early = [];
    } else if (!info.allowed) {
      this.status = { mode: "unpaired", base, name: info.name };
    } else {
      this.hubName = info.name;
      this.hubLocal = info.local;
      this.connect(base);
    }
    this.publish();
  }

  private connect(base: string, cache?: Cache) {
    const engine = new SyncEngine({ state: cache?.state ?? this.shared, rev: cache?.rev, pending: [...(cache?.pending ?? []), ...this.early] }, (msg) => this.link?.send(msg));
    this.early = [];
    this.engine = engine;
    this.shared = engine.view;
    this.status = { mode: "hub", base, name: this.hubName, local: this.hubLocal, online: false, pending: engine.pending.length };
    this.link = new HubLink(base, this.device.token, {
      open: () => engine.opened(),
      message: (m) => this.fromHub(m),
      close: () => {
        engine.closed();
        this.setHub({ online: false });
      },
      refused: () => {
        this.link?.stop();
        this.link = undefined;
        this.engine = undefined;
        this.device = { ...this.device, token: undefined };
        saveDevice(this.device);
        this.status = { mode: "unpaired", base, name: this.hubName ?? "the hub" };
        this.publish();
      },
    });
  }

  private fromHub(m: HubMessage) {
    const engine = this.engine;
    if (!engine) return;
    engine.receive(m);
    if (m.t === "state") {
      // the first time this screen meets an empty hub, what it had kept moves in
      if (!this.device.moved) {
        this.device = { ...this.device, moved: true };
        saveDevice(this.device);
        if (m.rev === 0 && hasContent(this.before)) this.dispatch({ type: "state/replace", state: this.before });
      }
    }
    this.shared = engine.view;
    this.setHub({ online: m.t === "state" ? true : undefined });
  }

  private setHub(patch: { online?: boolean }) {
    if (this.status.mode !== "hub" || !this.engine) return;
    this.status = { ...this.status, ...(patch.online === undefined ? {} : { online: patch.online }), pending: this.engine.pending.length };
    this.saveCache();
    this.publish();
  }

  private saveCache() {
    if (this.status.mode !== "hub" || !this.engine) return;
    const c: Cache = { base: this.status.base, rev: this.engine.rev, state: this.engine.confirmed, pending: this.engine.pending };
    localStorage.setItem(CACHE_KEY, JSON.stringify(c));
  }

  private publish() {
    const d = this.device;
    const settings: Settings = { ...this.shared.settings, kiosk: d.kiosk, dimFrom: d.dimFrom, dimTo: d.dimTo };
    this.snap = { state: { ...this.shared, settings }, status: this.status };
    for (const l of this.listeners) l();
  }

  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };

  get = () => this.snap;

  dispatch = (input: Action) => {
    let action = input;
    if (action.type === "settings/set") {
      // this screen's own settings stay here; the rest is the household's
      const mine: Partial<DeviceConfig> = {};
      const rest: Partial<Settings> = { ...action.patch };
      for (const k of DEVICE_SETTINGS) {
        if (k in rest) {
          (mine as Record<string, unknown>)[k] = rest[k];
          delete rest[k];
        }
      }
      if (Object.keys(mine).length) {
        this.device = { ...this.device, ...mine };
        saveDevice(this.device);
      }
      if (!Object.keys(rest).length) return this.publish();
      action = { ...action, patch: rest };
    }
    const op: Op = { id: newId(), at: Date.now(), action };
    if (this.engine) {
      this.shared = this.engine.dispatch(action, op.id, op.at);
      this.setHub({});
      return;
    }
    this.shared = reducer(this.shared, action, op.at);
    if (this.status.mode === "checking") this.early.push(op);
    localStorage.setItem(STORAGE_KEY, save(this.shared));
    this.publish();
  };

  /** Pair with the hub using the code on its screen; then sync. */
  pairWith = async (code: string): Promise<string | undefined> => {
    if (this.status.mode !== "unpaired") return undefined;
    const { base, name } = this.status;
    const res = await pair(base, code);
    if ("error" in res) return res.error;
    this.device = { ...this.device, token: res.token };
    saveDevice(this.device);
    this.hubName = name;
    this.connect(base);
    this.publish();
    return undefined;
  };

  /** Stop using the hub on this device and keep a copy of everything here. */
  leaveHub = () => {
    const keep = this.status.mode === "hub" ? this.shared : this.before;
    this.link?.stop();
    this.link = undefined;
    this.engine = undefined;
    this.device = { ...this.device, token: undefined, hub: undefined, alone: true };
    saveDevice(this.device);
    localStorage.removeItem(CACHE_KEY);
    localStorage.setItem(STORAGE_KEY, save(keep));
    this.status = { mode: "local" };
    this.publish();
  };

  /** This device has been pointed at a hub, or told to keep to itself. */
  hasChosen = () => !!(this.device.hub || this.device.alone);

  /** Look for a hub again after choosing to go without. */
  findHub = () => {
    this.device = { ...this.device, alone: false };
    saveDevice(this.device);
    const base = hubBase(this.device);
    if (!base) return;
    this.status = { mode: "checking" };
    this.publish();
    void this.discover(base);
  };

  /** Point this device (the Android app) at a hub by address. */
  connectTo = async (address: string): Promise<string | undefined> => {
    const base = address.trim().replace(/\/+$/, "");
    const url = /^https?:\/\//.test(base) ? base : `http://${base}`;
    const info = await askHub(url, undefined, 5000);
    if (!info) return "There's no Lifeboard hub at that address.";
    this.link?.stop();
    this.engine = undefined;
    this.device = { ...this.device, hub: url, token: undefined, alone: false };
    saveDevice(this.device);
    this.hubName = info.name;
    if (info.allowed) this.connect(url);
    else this.status = { mode: "unpaired", base: url, name: info.name };
    this.publish();
    return undefined;
  };
}

let store: AppStore | undefined;
const StoreCtx = createContext<AppStore | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [s] = useState(() => (store ??= new AppStore()));
  return <StoreCtx.Provider value={s}>{children}</StoreCtx.Provider>;
}

function useStore(): AppStore {
  const s = useContext(StoreCtx);
  if (!s) throw new Error("used outside StoreProvider");
  return s;
}

function useSnapshot(): Snapshot {
  const s = useStore();
  return useSyncExternalStore(s.subscribe, s.get);
}

export function useAppState(): AppState {
  return useSnapshot().state;
}

export function useDispatch(): (action: Action) => void {
  return useStore().dispatch;
}

export function useSync() {
  const s = useStore();
  const { status } = useSnapshot();
  return { status, chosen: s.hasChosen(), pairWith: s.pairWith, leaveHub: s.leaveHub, connectTo: s.connectTo, findHub: s.findHub };
}

/** Re-render every so often, for "last seen" times and the like. */
export function useTick(ms: number) {
  const [, set] = useState(0);
  useEffect(() => {
    const t = setInterval(() => set((n) => n + 1), ms);
    return () => clearInterval(t);
  }, [ms]);
}

/** A random id. randomUUID only exists on secure pages, and a phone on the home network over plain http isn't one. */
export function newId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
