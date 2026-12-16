import type { ClientMessage, HubInfo, HubMessage } from "./protocol";
import type { Settings } from "./types";

/** Settings and links that belong to this screen alone. */
export interface DeviceConfig {
  kiosk: boolean;
  dimFrom: string;
  dimTo: string;
  /** Pixel art on this screen (unset: on), and how big its pixels are (unset: the default). */
  pixel?: boolean;
  pixelSize?: number;
  /** Korean word tags on the things in the flat (unset: off). */
  flatLabels?: boolean;
  /** The house, or a plain list instead (unset: the house). */
  view?: "house" | "list";
  /** Light or dark pages, or as the device is set (unset: light). */
  theme?: "light" | "dark" | "system";
  /** The hub's address, for a device that isn't served by it (the Android app). */
  hub?: string;
  /** Given by the hub when this device paired. */
  token?: string;
  /** This screen's own saved data has been offered to a new, empty hub. */
  moved?: boolean;
  /** Chose to keep this device to itself, even though a hub is there. */
  alone?: boolean;
  /** Signed in to an account: synced through Lifeboard's service instead of a hub. */
  cloud?: { token: string; email: string; home: string; session: string; admin?: boolean };
}

const DEVICE_KEY = "lifeboard:device";

/** This device's settings; the first time, taken from what this browser used before the hub. */
export function loadDevice(before: Settings): DeviceConfig {
  try {
    const raw = localStorage.getItem(DEVICE_KEY);
    if (raw) return { kiosk: false, dimFrom: before.dimFrom, dimTo: before.dimTo, ...JSON.parse(raw) };
  } catch {
    // fall through to a fresh one
  }
  return { kiosk: before.kiosk, dimFrom: before.dimFrom, dimTo: before.dimTo };
}

export function saveDevice(d: DeviceConfig) {
  localStorage.setItem(DEVICE_KEY, JSON.stringify(d));
}

/** The hub's base address, without a trailing slash; "" means the page's own server. */
export function hubBase(d: DeviceConfig): string | undefined {
  if (d.hub) return d.hub.replace(/\/+$/, "");
  if (location.protocol === "http:" || location.protocol === "https:") return location.origin;
  return undefined;
}

/** Asks the address whether it's a Lifeboard hub. Anything else (vite, GitHub Pages) isn't. */
export async function askHub(base: string, token: string | undefined, ms = 2500): Promise<HubInfo | undefined> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const res = await fetch(`${base}/api/hub`, { signal: ctl.signal, headers: token ? { authorization: `Bearer ${token}` } : {}, cache: "no-store" });
    if (!res.ok || !res.headers.get("content-type")?.includes("json")) return undefined;
    const info = (await res.json()) as HubInfo;
    return info.hub === true ? info : undefined;
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}

/** A short name for this device, for the hub's list of paired devices. */
export function deviceName(): string {
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return /Mobile/i.test(ua) ? "Android phone" : "Android tablet";
  if (/iPhone/.test(ua)) return "iPhone";
  if (/iPad|Macintosh.*Mobile/.test(ua)) return "iPad";
  if (/Mac OS X/.test(ua)) return "Mac";
  if (/Windows/.test(ua)) return "Windows computer";
  if (/CrOS/.test(ua)) return "Chromebook";
  if (/Linux/.test(ua)) return "Linux computer";
  return "Browser";
}

export async function pair(base: string, code: string): Promise<{ token: string } | { error: string }> {
  try {
    const res = await fetch(`${base}/api/pair`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code, name: deviceName() }) });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) return { error: body.error ?? "The hub said no." };
    return { token: body.token };
  } catch {
    return { error: "Couldn't reach the hub." };
  }
}

/** The hub's own screen asks for a code to pair another device with. */
export async function startPairing(base: string): Promise<{ code: string; until: number } | undefined> {
  const res = await fetch(`${base}/api/pair/start`, { method: "POST" }).catch(() => undefined);
  return res?.ok ? res.json() : undefined;
}

export interface PairedDevice {
  id: string;
  name: string;
  createdAt: number;
  lastSeen?: number;
}

export async function listDevices(base: string): Promise<PairedDevice[]> {
  const res = await fetch(`${base}/api/devices`, { cache: "no-store" }).catch(() => undefined);
  return res?.ok ? res.json() : [];
}

export async function forgetDevice(base: string, id: string): Promise<void> {
  await fetch(`${base}/api/devices/${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => undefined);
}

/** Where a sync connection goes, and how to tell a refusal from a dropped line. */
export interface LinkTarget {
  url: string;
  /** WebSocket subprotocols: how the cloud service and the hub are given a device's token. */
  protocols?: string[];
  /** After a connection that failed before it opened: false if this device is no longer let in. */
  allowed(): Promise<boolean>;
}

/** The home hub's sync connection for a device with this token. */
export function hubTarget(base: string, token: string | undefined): LinkTarget {
  const url = new URL(`${base}/api/sync`, location.href);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  return {
    url: url.toString(),
    // the token goes in a subprotocol, not the URL, so it stays out of logs and history
    protocols: token ? ["lifeboard", token] : undefined,
    // refused before it opened: the token may be gone; ask the hub
    allowed: async () => !token || (await askHub(base, token).then((info) => !info || info.allowed)),
  };
}

/** Close codes: the device was signed out (or unpaired), or its account moved to another home. */
export const CLOSED = { refused: 4001, moved: 4003 } as const;

/**
 * The WebSocket to the hub or the cloud service, reconnecting by itself (sooner at first, then
 * every half minute) and straight away when the device comes back online or the page is shown again.
 */
export class HubLink {
  private ws?: WebSocket;
  private wait = 1000;
  private timer?: ReturnType<typeof setTimeout>;
  private stopped = false;

  constructor(
    private readonly target: LinkTarget,
    private readonly on: { open(): void; message(m: HubMessage): void; close(): void; refused(): void; moved?(): void },
  ) {
    this.connect();
    window.addEventListener("online", this.now);
    document.addEventListener("visibilitychange", this.now);
  }

  private now = () => {
    if (document.visibilityState === "visible" && (!this.ws || this.ws.readyState === WebSocket.CLOSED)) {
      clearTimeout(this.timer);
      this.wait = 1000;
      this.connect();
    }
  };

  private connect() {
    if (this.stopped) return;
    const ws = new WebSocket(this.target.url, this.target.protocols);
    this.ws = ws;
    let opened = false;
    ws.onopen = () => {
      opened = true;
      this.wait = 1000;
      this.on.open();
    };
    ws.onmessage = (e) => {
      try {
        this.on.message(JSON.parse(String(e.data)));
      } catch {
        // not something we understand; ignore it
      }
    };
    ws.onclose = (e) => {
      if (this.ws !== ws || this.stopped) return;
      this.on.close();
      if (e.code === CLOSED.refused) return this.on.refused();
      if (e.code === CLOSED.moved && this.on.moved) return this.on.moved();
      if (!opened) void this.target.allowed().then((ok) => !ok && !this.stopped && this.on.refused());
      this.timer = setTimeout(() => this.connect(), this.wait);
      this.wait = Math.min(30000, this.wait * 2);
    };
  }

  send(msg: ClientMessage): boolean {
    if (this.ws?.readyState !== WebSocket.OPEN) return false;
    this.ws.send(JSON.stringify(msg));
    return true;
  }

  stop() {
    this.stopped = true;
    clearTimeout(this.timer);
    window.removeEventListener("online", this.now);
    document.removeEventListener("visibilitychange", this.now);
    this.ws?.close();
  }
}
