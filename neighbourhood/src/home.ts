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
 */
import { HubCore, isOp, type Saved } from "../../server/core";
import type { ClientMessage, HubMessage } from "../../src/data/protocol";
import { keysFrom, open, seal, type Bytes } from "./seal";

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
      return new Response(null, { status: 204 });
    }
    if (url.pathname === "/wipe" && req.method === "POST") {
      for (const ws of this.ctx.getWebSockets()) closeQuietly(ws, CLOSE.signedOut, "Home closed");
      await this.ctx.storage.deleteAll();
      this.core = new HubCore();
      this.chunks = 0;
      return new Response(null, { status: 204 });
    }
    return new Response("not here", { status: 404 });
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
    const text = JSON.stringify({ t: "op", rev: done.rev, op: done.op } satisfies HubMessage);
    for (const other of this.ctx.getWebSockets()) {
      try {
        other.send(text);
      } catch {
        // gone; its close will follow
      }
    }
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
