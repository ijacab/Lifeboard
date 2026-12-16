import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { load, reducer, save, STORAGE_KEY, type Action } from "./reducer";
import type { AppState, Settings } from "./types";
import { DEVICE_SETTINGS, type HubMessage, type Op } from "./protocol";
import { dropWidgetKey } from "../quickAdd";
import { SyncEngine } from "./sync";
import { askHub, hubBase, HubLink, hubTarget, loadDevice, pair, saveDevice, type DeviceConfig } from "./hub";
import { cloudApi, CloudError, cloudTarget, type CloudSession } from "./cloud";
import { zoneAt } from "./dates";
import { disableAlerts, renewAlerts } from "./push";

export type SyncStatus =
  /** No hub: everything lives in this browser. */
  | { mode: "local" }
  /** Finding out whether the page came from a hub. */
  | { mode: "checking" }
  | { mode: "hub"; base: string; name?: string; online: boolean; pending: number; /** This is the hub's own screen. */ local?: boolean }
  /** A hub that doesn't know this device yet. */
  | { mode: "unpaired"; base: string; name: string }
  /** Signed in: shared through Lifeboard's service with the account's other devices, and anyone it shares the home with. */
  | { mode: "cloud"; email: string; online: boolean; pending: number };

interface Snapshot {
  state: AppState;
  status: SyncStatus;
  /** Set when the service signed this device out (another device did, or the password changed). */
  signedOut?: string;
  /** Signed in as the admin: Coles specials and the Korean word are theirs alone. */
  admin: boolean;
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

const cloudBase = (c: CloudSession) => `cloud:${c.home}`;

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
  private status: SyncStatus = { mode: "local" };
  private snap!: Snapshot;
  private engine?: SyncEngine;
  private link?: HubLink;
  /** Changes made while still finding out whether there's a hub. */
  private early: Op[] = [];
  private hubName?: string;
  private hubLocal?: boolean;
  /** On signing in: what this device showed, moved into the account's home if that's empty. */
  private offer?: AppState;
  private signedOut?: string;

  constructor() {
    this.before = load(localStorage.getItem(STORAGE_KEY));
    this.device = loadDevice(this.before.settings);
    saveDevice(this.device);
    this.shared = this.before;
    const base = hubBase(this.device);
    const cache = readCache(base);
    if (this.device.cloud) this.connectCloud(this.device.cloud, readCache(cloudBase(this.device.cloud)));
    else if (this.device.alone) this.status = { mode: "local" };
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

  private makeEngine(cache: Cache | undefined, start: AppState): SyncEngine {
    const engine = new SyncEngine({ state: cache?.state ?? start, rev: cache?.rev, pending: [...(cache?.pending ?? []), ...this.early] }, (msg) => this.link?.send(msg));
    this.early = [];
    this.engine = engine;
    this.shared = engine.view;
    return engine;
  }

  private connect(base: string, cache?: Cache) {
    const engine = this.makeEngine(cache, this.shared);
    this.status = { mode: "hub", base, name: this.hubName, local: this.hubLocal, online: false, pending: engine.pending.length };
    this.link = new HubLink(hubTarget(base, this.device.token), {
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

  /**
   * Sync through the account's home on Lifeboard's service. Until it answers, the last copy (or,
   * the first time, an empty home) shows.
   */
  private connectCloud(c: CloudSession, cache?: Cache) {
    this.link?.stop();
    const engine = this.makeEngine(cache, load(null));
    this.status = { mode: "cloud", email: c.email, online: false, pending: engine.pending.length };
    this.link = new HubLink(cloudTarget(c.token), {
      open: () => {
        engine.opened();
        void renewAlerts(c.token);
        void this.refreshAdmin();
      },
      message: (m) => this.fromHub(m),
      close: () => {
        engine.closed();
        this.setHub({ online: false });
      },
      refused: () => this.endCloud("Another of your devices signed this one out, or the password was changed."),
      moved: () => void this.refreshHome(),
    });
  }

  /** Whether this account is still (or now) the admin's, as the service says. */
  private refreshAdmin = async () => {
    const c = this.device.cloud;
    if (!c) return;
    try {
      const me = await cloudApi.me(c.token);
      const admin = !!me.admin;
      if (this.device.cloud && !!this.device.cloud.admin !== admin) {
        this.device = { ...this.device, cloud: { ...this.device.cloud, admin } };
        saveDevice(this.device);
        this.publish();
      }
    } catch {
      // asked again on the next connection
    }
  };

  /** The account's home changed (it joined another): follow it. */
  private refreshHome = async () => {
    const c = this.device.cloud;
    if (!c) return;
    try {
      const me = await cloudApi.me(c.token);
      this.switchHome(me.home);
    } catch (e) {
      if (e instanceof CloudError && e.status === 401) this.endCloud("Another of your devices signed this one out, or the password was changed.");
      else setTimeout(() => void this.refreshHome(), 10_000);
    }
  };

  private switchHome(home: string, offer?: AppState) {
    const c = this.device.cloud;
    if (!c) return;
    if (c.home === home && this.link) return;
    this.device = { ...this.device, cloud: { ...c, home } };
    saveDevice(this.device);
    localStorage.removeItem(CACHE_KEY);
    this.offer = offer;
    this.connectCloud(this.device.cloud!);
    this.publish();
  }

  /**
   * Back to this device's own lists, as they were before signing in. Nothing of the account's is
   * left behind on the device.
   */
  private endCloud(why?: string) {
    // alerts were for the account's home: the service has dropped them, so does this device
    void disableAlerts();
    this.link?.stop();
    this.link = undefined;
    this.engine = undefined;
    this.offer = undefined;
    this.device = { ...this.device, cloud: undefined };
    saveDevice(this.device);
    localStorage.removeItem(CACHE_KEY);
    this.shared = this.before;
    this.status = { mode: "local" };
    this.signedOut = why;
    this.publish();
  }

  private fromHub(m: HubMessage) {
    const engine = this.engine;
    if (!engine) return;
    engine.receive(m);
    if (m.t === "state" && this.status.mode === "cloud") {
      // the first time an account's home is met, an empty one takes in what this device had
      const offer = this.offer;
      this.offer = undefined;
      if (offer && m.rev === 0 && hasContent(offer)) this.dispatch({ type: "state/replace", state: offer });
    } else if (m.t === "state") {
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
    if ((this.status.mode !== "hub" && this.status.mode !== "cloud") || !this.engine) return;
    this.status = { ...this.status, ...(patch.online === undefined ? {} : { online: patch.online }), pending: this.engine.pending.length };
    this.saveCache();
    this.publish();
  }

  private saveCache() {
    if (!this.engine) return;
    const base = this.status.mode === "hub" ? this.status.base : this.status.mode === "cloud" && this.device.cloud ? cloudBase(this.device.cloud) : undefined;
    if (!base) return;
    const c: Cache = { base, rev: this.engine.rev, state: this.engine.confirmed, pending: this.engine.pending };
    localStorage.setItem(CACHE_KEY, JSON.stringify(c));
  }

  private publish() {
    const d = this.device;
    const settings: Settings = { ...this.shared.settings, kiosk: d.kiosk, dimFrom: d.dimFrom, dimTo: d.dimTo, pixel: d.pixel, pixelSize: d.pixelSize, flatLabels: d.flatLabels, view: d.view, theme: d.theme };
    this.snap = { state: { ...this.shared, settings }, status: this.status, signedOut: this.signedOut, admin: !!d.cloud?.admin };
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
    const at = Date.now();
    const op: Op = { id: newId(), at, action, tz: zoneAt(at) };
    if (this.engine) {
      this.shared = this.engine.dispatch(op);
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

  /** This device has been pointed at a hub, signed in, or told to keep to itself. */
  hasChosen = () => !!(this.device.hub || this.device.alone || this.device.cloud);

  /**
   * Sign in, or make an account (with `create`). What this device shows moves into the account's
   * home if that's empty; otherwise it stays saved here, and is back on signing out.
   */
  signIn = async (email: string, password: string, opts: { create?: boolean; invite?: string } = {}): Promise<string | undefined> => {
    try {
      const c = opts.create ? await cloudApi.signUp(email, password, opts.invite) : await cloudApi.signIn(email, password);
      let home = c.home;
      if (opts.invite && !opts.create) home = (await cloudApi.join(c.token, opts.invite).catch(() => ({ home }))).home;
      this.offer = this.status.mode === "unpaired" ? this.before : this.shared;
      this.link?.stop();
      this.link = undefined;
      this.signedOut = undefined;
      this.early = [];
      this.device = { ...this.device, cloud: { ...c, home }, alone: false };
      saveDevice(this.device);
      localStorage.removeItem(CACHE_KEY);
      this.connectCloud(this.device.cloud!);
      this.publish();
      return undefined;
    } catch (e) {
      return e instanceof CloudError ? e.message : "That didn't work. Try again soon.";
    }
  };

  signOut = async () => {
    const c = this.device.cloud;
    if (c) {
      // the widget's key goes with the session: it mustn't keep adding to this home
      await dropWidgetKey(c.token);
      await cloudApi.signOut(c.token).catch(() => undefined);
    }
    this.endCloud();
  };

  /** Join someone's home with their invite; this device's lists are the shared ones from then on. */
  joinHome = async (code: string): Promise<string | undefined> => {
    const c = this.device.cloud;
    if (!c) return "Sign in first.";
    try {
      const r = await cloudApi.join(c.token, code);
      this.switchHome(r.home);
      return undefined;
    } catch (e) {
      return e instanceof CloudError ? e.message : "That didn't work. Try again soon.";
    }
  };

  /** Stop sharing a home with the others in it: a home of your own, starting with a copy of the lists. */
  leaveHome = async (): Promise<string | undefined> => {
    const c = this.device.cloud;
    if (!c) return undefined;
    try {
      const r = await cloudApi.leave(c.token);
      this.switchHome(r.home, this.shared);
      return undefined;
    } catch (e) {
      return e instanceof CloudError ? e.message : "That didn't work. Try again soon.";
    }
  };

  deleteAccount = async (password: string): Promise<string | undefined> => {
    const c = this.device.cloud;
    if (!c) return undefined;
    try {
      await cloudApi.deleteAccount(c.token, c.email, password);
      this.endCloud();
      return undefined;
    } catch (e) {
      return e instanceof CloudError ? e.message : "That didn't work. Try again soon.";
    }
  };

  /** The signed-in account's token and email, for the account settings. */
  account = () => this.device.cloud;

  dismissSignedOut = () => {
    this.signedOut = undefined;
    this.publish();
  };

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

/** Signed in as the admin, whose alone Coles specials and the Korean word are. */
export function useAdmin(): boolean {
  return useSnapshot().admin;
}

export function useAppState(): AppState {
  return useSnapshot().state;
}

export function useDispatch(): (action: Action) => void {
  return useStore().dispatch;
}

export function useSync() {
  const s = useStore();
  const { status, signedOut } = useSnapshot();
  return {
    status,
    signedOut,
    chosen: s.hasChosen(),
    pairWith: s.pairWith,
    leaveHub: s.leaveHub,
    connectTo: s.connectTo,
    findHub: s.findHub,
    signIn: s.signIn,
    signOut: s.signOut,
    joinHome: s.joinHome,
    leaveHome: s.leaveHome,
    deleteAccount: s.deleteAccount,
    account: s.account,
    dismissSignedOut: s.dismissSignedOut,
  };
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
