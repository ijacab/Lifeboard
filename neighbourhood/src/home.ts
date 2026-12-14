/**
 * One home's lists in the cloud: a Durable Object per home, doing what the home hub does. Every
 * change from a signed-in device goes through the app's own reducer, in the order it arrives,
 * and out to every device of the home over a WebSocket. The same messages as the hub
 * (src/data/protocol.ts), so the app syncs with either in the same way.
 *
 * What it keeps is encrypted (AES-GCM, with a key made from DATA_KEY) before it's stored, and
 * bound to this home, so it can't be read from storage or moved to another home.
 *
 * Only the Worker reaches it, after it has checked the device's session; it says which session
 * in a header, so the session's sockets can be closed when it signs out.
 *
 * It also sends the home's phone alerts (push.ts): devices that asked for them are kept here,
 * encrypted like the lists, and an alarm looks up the watch list's specials each Wednesday and
 * Saturday morning.
 *
 * And it keeps the home's quick-add keys: what an iPhone Shortcut or the Android widget uses to
 * add a sentence's worth ("add milk", "dentist on Friday at 3") without signing in. A key can only
 * do what a spoken sentence can; it can't read the lists or sync. Only their hashes are kept.
 */
import { HubCore, isOp, type Saved } from "../../server/core";
import type { ClientMessage, HubMessage } from "../../src/data/protocol";
import type { SpecialsAnswer } from "../../src/data/specialsMatch";
import { cleanTerm } from "./specials";
import { newAlert, nextCheck, type Alert, type PushSub } from "./push";
import { keysFrom, open, openText, randomId, same, seal, sha256, type Bytes } from "./seal";
import type { Action } from "../../src/data/reducer";
import type { Op } from "../../src/data/protocol";
import { isUndo, quickAdd, quickUndo, zoneOk } from "../../src/data/quick";

/** As much of Cloudflare's Durable Object API as this uses. */
export interface HomeSocket {
  send(text: string): void;
  close(code?: number, reason?: string): void;
}
export interface HomeStorage {
  get<T>(keys: string[]): Promise<Map<string, T>>;
  put(entries: Record<string, unknown>): Promise<void>;
  delete(keys: string[]): Promise<number>;
  deleteAll(): Promise<void>;
  getAlarm(): Promise<number | null>;
  setAlarm(at: number): Promise<void>;
  deleteAlarm(): Promise<void>;
}
export interface HomeState {
  id: { toString(): string };
  storage: HomeStorage;
  blockConcurrencyWhile<T>(f: () => Promise<T>): Promise<T>;
  acceptWebSocket(ws: HomeSocket, tags?: string[]): void;
  getWebSockets(tag?: string): HomeSocket[];
}
export interface HomeEnv {
  DATA_KEY?: string;
}

/** What a home needs from outside for its alerts: given by worker.ts, faked in the tests. */
export interface HomeTools {
  /** This week's specials for these words near this postcode (service.ts's lookupSpecials). */
  lookup?(terms: string[], postcode: string, who: string, now: number): Promise<SpecialsAnswer>;
  /** Send one alert; the push service's status. */
  push?(sub: PushSub, alert: Alert): Promise<number>;
  now?(): number;
}

/** A device that asked for alerts. */
interface Subscriber {
  session: string;
  sub: PushSub;
  added: number;
}

/** What's kept for alerts: who gets them, and what they've been told ("week:product"). */
interface Alerts {
  subs: Subscriber[];
  told: string[];
}

export const PUSH_LIMITS = { devices: 20, told: 300 };

/** A quick-add key: a phone's Shortcut or widget. */
export interface QuickKey {
  id: string;
  /** "iPhone Shortcut", "Android widget"… */
  name: string;
  /** SHA-256 of its secret. */
  hash: string;
  /** The phone's time zone, for "tomorrow" and "at 3". */
  zone: string;
  /** The account that made it: its keys go if it leaves the home. */
  account: string;
  created: number;
  used?: number;
}

/** What's kept for quick add: the keys, and the last thing each did, so "undo" can take it back. */
interface Quick {
  keys: QuickKey[];
  last?: { key: string; undo: Action[]; said: string; at: number };
}

export const QUICK_LIMITS = { keys: 10, undoMs: 15 * 60_000, name: 40 };

/** Saved in pieces this size, well inside what one stored value may be. */
export const CHUNK = 100_000;

/** Close codes a device understands (src/data/cloud.ts). */
export const CLOSE = { signedOut: 4001, moved: 4003 } as const;

declare const WebSocketPair: { new (): { 0: HomeSocket; 1: HomeSocket } };

export class Home {
  private core = new HubCore();
  private chunks = 0;

  constructor(
    private readonly ctx: HomeState,
    private readonly env: HomeEnv,
    private readonly tools: HomeTools = {},
  ) {
    void ctx.blockConcurrencyWhile(() => this.load());
  }

  private get bound() {
    return `home:${this.ctx.id.toString()}`;
  }

  private async load() {
    if (!this.env.DATA_KEY) return;
    const meta = (await this.ctx.storage.get<{ chunks: number }>(["meta"])).get("meta");
    if (!meta?.chunks) return;
    const keys = Array.from({ length: meta.chunks }, (_, i) => `c${i}`);
    const got = await this.ctx.storage.get<Uint8Array>(keys);
    const parts = keys.map((k) => got.get(k));
    if (parts.some((p) => !p)) throw new Error("a piece of this home's save is missing");
    const all: Bytes = new Uint8Array(parts.reduce((n, p) => n + p!.length, 0));
    let at = 0;
    for (const p of parts) {
      all.set(p!, at);
      at += p!.length;
    }
    const { state } = await keysFrom(this.env.DATA_KEY);
    const saved = JSON.parse(new TextDecoder().decode(await open(state, all, this.bound))) as Saved;
    this.core = new HubCore(saved);
    this.chunks = meta.chunks;
  }

  private async save() {
    const { state } = await keysFrom(this.env.DATA_KEY!);
    const sealed = await seal(state, JSON.stringify(this.core.saved()), this.bound);
    const entries: Record<string, unknown> = {};
    const n = Math.max(1, Math.ceil(sealed.length / CHUNK));
    for (let i = 0; i < n; i++) entries[`c${i}`] = sealed.slice(i * CHUNK, (i + 1) * CHUNK);
    entries.meta = { chunks: n };
    // one put is one transaction: the pieces and the count that says how many land together
    await this.ctx.storage.put(entries);
    if (this.chunks > n) await this.ctx.storage.delete(Array.from({ length: this.chunks - n }, (_, i) => `c${n + i}`));
    this.chunks = n;
  }

  async fetch(req: Request): Promise<Response> {
    if (!this.env.DATA_KEY) return new Response("no key", { status: 503 });
    const url = new URL(req.url);
    if (url.pathname === "/sync") {
      const session = req.headers.get("x-session") ?? "";
      const pair = new WebSocketPair();
      this.ctx.acceptWebSocket(pair[1], [session]);
      return new Response(null, { status: 101, webSocket: pair[0], headers: { "sec-websocket-protocol": "lifeboard" } } as ResponseInit);
    }
    if (url.pathname === "/close" && req.method === "POST") {
      const { sessions, code } = (await req.json()) as { sessions: string[]; code: number };
      for (const s of sessions) for (const ws of this.ctx.getWebSockets(s)) closeQuietly(ws, code, code === CLOSE.moved ? "Moved" : "Signed out");
      // a device that's signed out, or moved to another home, stops getting this one's alerts
      await this.unsubscribe(sessions);
      return new Response(null, { status: 204 });
    }
    if (url.pathname === "/push/add" && req.method === "POST") {
      const { session, sub, seen } = (await req.json()) as { session: string; sub: PushSub; seen?: unknown };
      const a = await this.alerts();
      a.subs = a.subs.filter((s) => s.sub.endpoint !== sub.endpoint && s.session !== session);
      a.subs.push({ session, sub, added: this.now() });
      // the oldest go once there are too many
      a.subs = a.subs.slice(-PUSH_LIMITS.devices);
      // what the device is showing already needn't be told of again
      if (Array.isArray(seen)) this.remember(a, seen.filter((k): k is string => typeof k === "string" && k.length <= 120).slice(0, 100));
      await this.keepAlerts(a);
      if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(nextCheck(this.now()));
      return Response.json({ devices: a.subs.length });
    }
    if (url.pathname === "/push/remove" && req.method === "POST") {
      const { session } = (await req.json()) as { session: string };
      await this.unsubscribe([session]);
      return new Response(null, { status: 204 });
    }
    if (url.pathname === "/quick/keys" && req.method === "GET") {
      const q = await this.quick();
      return Response.json({ keys: q.keys.map(({ id, name, zone, created, used }) => ({ id, name, zone, created, used })) });
    }
    if (url.pathname === "/quick/keys/add" && req.method === "POST") {
      const { name, zone, account } = (await req.json()) as { name?: unknown; zone?: unknown; account?: unknown };
      if (typeof account !== "string" || !account) return Response.json({ error: "Whose key?" }, { status: 400 });
      if (!zoneOk(zone)) return Response.json({ error: "That time zone isn't one I know." }, { status: 400 });
      const q = await this.quick();
      const secret = randomId(32);
      const key: QuickKey = { id: randomId(), name: cleanName(name), hash: await sha256(secret), zone, account, created: this.now() };
      // the oldest go once there are too many
      q.keys = [...q.keys, key].slice(-QUICK_LIMITS.keys);
      await this.keepQuick(q);
      return Response.json({ id: key.id, secret });
    }
    if (url.pathname === "/quick/keys/remove" && req.method === "POST") {
      const { id } = (await req.json()) as { id?: unknown };
      const q = await this.quick();
      const left = q.keys.filter((k) => k.id !== id);
      if (left.length === q.keys.length) return Response.json({ error: "No such key." }, { status: 404 });
      q.keys = left;
      if (q.last && !left.some((k) => k.id === q.last!.key)) delete q.last;
      await this.keepQuick(q);
      return new Response(null, { status: 204 });
    }
    if (url.pathname === "/quick/keys/forget" && req.method === "POST") {
      const { account } = (await req.json()) as { account?: unknown };
      const q = await this.quick();
      const left = q.keys.filter((k) => k.account !== account);
      if (left.length !== q.keys.length) {
        q.keys = left;
        if (q.last && !left.some((k) => k.id === q.last!.key)) delete q.last;
        await this.keepQuick(q);
      }
      return new Response(null, { status: 204 });
    }
    if (url.pathname === "/quick" && req.method === "POST") {
      const { secret, text } = (await req.json()) as { secret?: unknown; text?: unknown };
      if (typeof secret !== "string" || typeof text !== "string") return Response.json({ error: "That doesn't look right." }, { status: 400 });
      return this.quickSay(secret, text);
    }
    if (url.pathname === "/wipe" && req.method === "POST") {
      for (const ws of this.ctx.getWebSockets()) closeQuietly(ws, CLOSE.signedOut, "Home closed");
      await this.ctx.storage.deleteAlarm();
      await this.ctx.storage.deleteAll();
      this.core = new HubCore();
      this.chunks = 0;
      return new Response(null, { status: 204 });
    }
    return new Response("not here", { status: 404 });
  }

  private now() {
    return this.tools.now?.() ?? Date.now();
  }

  private async alerts(): Promise<Alerts> {
    const sealed = (await this.ctx.storage.get<Uint8Array>(["alerts"])).get("alerts");
    if (!sealed || !this.env.DATA_KEY) return { subs: [], told: [] };
    const { state } = await keysFrom(this.env.DATA_KEY);
    return JSON.parse(await openText(state, sealed as Bytes, `alerts:${this.ctx.id.toString()}`)) as Alerts;
  }

  private async keepAlerts(a: Alerts) {
    if (!a.subs.length) {
      // nobody to tell: nothing kept, and no alarm
      await this.ctx.storage.delete(["alerts"]);
      await this.ctx.storage.deleteAlarm();
      return;
    }
    const { state } = await keysFrom(this.env.DATA_KEY!);
    await this.ctx.storage.put({ alerts: await seal(state, JSON.stringify(a), `alerts:${this.ctx.id.toString()}`) });
  }

  private remember(a: Alerts, keys: string[]) {
    const all = new Set(a.told);
    for (const k of keys) all.add(k);
    a.told = [...all].slice(-PUSH_LIMITS.told);
  }

  private async unsubscribe(sessions: string[]) {
    const a = await this.alerts();
    const left = a.subs.filter((s) => !sessions.includes(s.session));
    if (left.length === a.subs.length) return;
    a.subs = left;
    await this.keepAlerts(a);
  }

  /** Wednesday and Saturday mornings: tell this home's devices of anything new on special. */
  async alarm() {
    if (!this.env.DATA_KEY) return;
    const now = this.now();
    const a = await this.alerts();
    if (!a.subs.length) return;
    // the next check is set first, so a failure here doesn't stop the ones after
    await this.ctx.storage.setAlarm(nextCheck(now));
    const { watch, settings } = this.core.state;
    const terms = [...new Set(watch.map((w) => cleanTerm(w.term)).filter(Boolean))].slice(0, 10);
    if (!terms.length || !this.tools.lookup || !this.tools.push) return;
    const answer = await this.tools.lookup(terms, settings.colesPostcode || "3000", `home:${this.ctx.id.toString()}`, now);
    const found = newAlert(watch, answer, a.told);
    if (!found) return;
    const gone = new Set<string>();
    let sent = 0;
    for (const s of a.subs) {
      try {
        const status = await this.tools.push(s.sub, found.alert);
        if (status === 404 || status === 410) gone.add(s.sub.endpoint);
        else if (status >= 200 && status < 300) sent++;
        else console.error(`push: ${status}`);
      } catch (e) {
        console.error(`push: ${e instanceof Error ? e.message : e}`);
      }
    }
    // the subscriptions as they are now: a device may have come or gone while this ran
    const after = await this.alerts();
    after.subs = after.subs.filter((s) => !gone.has(s.sub.endpoint));
    // told once it reached a device; if none took it, the next check tries again
    if (sent) this.remember(after, found.keys);
    await this.keepAlerts(after);
  }

  async webSocketMessage(ws: HomeSocket, data: string | ArrayBuffer) {
    let msg: ClientMessage;
    try {
      msg = JSON.parse(typeof data === "string" ? data : new TextDecoder().decode(data));
    } catch {
      return;
    }
    if (msg.t === "hello") return ws.send(JSON.stringify(this.core.snapshot()));
    if (msg.t !== "op" || !isOp(msg.op)) return;
    let done;
    try {
      done = this.core.apply(msg.op);
    } catch {
      // a change this version doesn't understand: leave the lists alone
      return ws.send(JSON.stringify({ t: "ack", id: msg.op.id, rev: this.core.rev } satisfies HubMessage));
    }
    if (!done) return ws.send(JSON.stringify({ t: "ack", id: msg.op.id, rev: this.core.rev } satisfies HubMessage));
    // saved before anyone hears of it: a change a device was told about is never lost
    await this.save();
    this.tell([done]);
  }

  /** Pass applied changes on to every connected device. */
  private tell(done: { rev: number; op: Op }[]) {
    for (const d of done) {
      const text = JSON.stringify({ t: "op", rev: d.rev, op: d.op } satisfies HubMessage);
      for (const other of this.ctx.getWebSockets()) {
        try {
          other.send(text);
        } catch {
          // gone; its close will follow
        }
      }
    }
  }

  /** Apply changes made here (quick add), save them, and tell the devices. */
  private async commit(ops: Op[]): Promise<boolean> {
    const done: { rev: number; op: Op }[] = [];
    try {
      for (const op of ops) {
        const d = this.core.apply(op);
        if (d) done.push(d);
      }
    } finally {
      // whatever got applied is saved and told, even if a later change failed
      if (done.length) {
        await this.save();
        this.tell(done);
      }
    }
    return done.length === ops.length;
  }

  private async quick(): Promise<Quick> {
    const sealed = (await this.ctx.storage.get<Uint8Array>(["quick"])).get("quick");
    if (!sealed || !this.env.DATA_KEY) return { keys: [] };
    const { state } = await keysFrom(this.env.DATA_KEY);
    return JSON.parse(await openText(state, sealed as Bytes, `quick:${this.ctx.id.toString()}`)) as Quick;
  }

  private async keepQuick(q: Quick) {
    if (!q.keys.length) {
      await this.ctx.storage.delete(["quick"]);
      return;
    }
    const { state } = await keysFrom(this.env.DATA_KEY!);
    await this.ctx.storage.put({ quick: await seal(state, JSON.stringify(q), `quick:${this.ctx.id.toString()}`) });
  }

  /** A sentence from a phone's quick-add key: do it, and say what was done. */
  private async quickSay(secret: string, text: string): Promise<Response> {
    const q = await this.quick();
    const hash = await sha256(secret);
    const key = q.keys.find((k) => same(k.hash, hash));
    if (!key) return Response.json({ error: "That key has been removed. Make a new one in Lifeboard's Settings." }, { status: 401 });
    const now = this.now();
    const newId = () => crypto.randomUUID();
    key.used = now;
    let said: string;
    let ok: boolean;
    if (isUndo(text)) {
      const last = q.last;
      if (last && last.key === key.id && now - last.at <= QUICK_LIMITS.undoMs && last.undo.length) {
        ok = await this.commit(quickUndo(last.undo, now, key.zone, newId));
        said = ok ? `Took that back: ${last.said.replace(/^./, (c) => c.toLowerCase())}` : "Couldn't take that back.";
        delete q.last;
      } else {
        said = "There's nothing to take back.";
        ok = false;
      }
    } else {
      const r = quickAdd(this.core.state, text, now, key.zone, newId);
      ok = r.ok && (await this.commit(r.ops));
      said = r.ok && !ok ? "Something went wrong saving that. Try again." : r.said;
      if (ok && r.ops.length && r.undo?.length) q.last = { key: key.id, undo: r.undo, said: r.said, at: now };
    }
    await this.keepQuick(q);
    return Response.json({ said, ok });
  }

  webSocketClose(ws: HomeSocket, code: number) {
    closeQuietly(ws, code === 1005 || code === 1006 ? 1000 : code, "");
  }

  webSocketError(ws: HomeSocket) {
    closeQuietly(ws, 1011, "");
  }
}

function closeQuietly(ws: HomeSocket, code: number, reason: string) {
  try {
    ws.close(code, reason);
  } catch {
    // already closed
  }
}

/** A key's name as given, tidied: letters, numbers and a little punctuation. */
function cleanName(raw: unknown): string {
  const s = typeof raw === "string" ? raw.replace(/[^\p{L}\p{N} .'()-]/gu, "").trim().slice(0, QUICK_LIMITS.name) : "";
  return s || "A phone";
}
