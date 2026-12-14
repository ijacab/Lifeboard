/**
 * The home hub: one copy of the household's tasks, plans, shopping and the rest, shared by the
 * hallway screen, phones and anything else. It serves the app, keeps the state on disk, and
 * passes every change to every connected device over a WebSocket.
 *
 *   npm run build && npm run hub        # http://localhost:8080
 *
 * The screen on the same machine needs nothing more. Any other device pairs once with a
 * six-digit code shown in Settings on that screen.
 */
import { createHash, randomBytes, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { homedir, hostname } from "node:os";
import type { Duplex } from "node:stream";
import { extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocketServer, type WebSocket } from "ws";
import { dayKey } from "../src/data/dates";
import type { ClientMessage, HubInfo, HubMessage } from "../src/data/protocol";
import { HubCore, isOp } from "./core";
import { Disk, type Device } from "./disk";

export interface HubOptions {
  /** Where state.json, devices.json and the backups live. */
  dir: string;
  /** The built app to serve; nothing is served if it's missing. */
  dist?: string;
  port?: number;
  host?: string;
  /** Shown to devices when they pair. */
  name?: string;
  /** How long a pairing code lasts. */
  codeMs?: number;
}

export interface Hub {
  port: number;
  core: HubCore;
  close(): Promise<void>;
}

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".onnx": "application/octet-stream",
  ".wasm": "application/wasm",
};

const hash = (token: string) => createHash("sha256").update(token).digest("hex");

/**
 * A request from this machine itself, made by the hub's own screen. A request that came through
 * a proxy on this machine (Tailscale Serve, say) is from somewhere else. So is one from a web page
 * open on this machine: its Origin is that page's, and a page reached by DNS rebinding carries
 * a foreign Host. Only the kiosk addressing the hub as localhost gets local trust.
 */
function isLocal(req: IncomingMessage): boolean {
  const a = req.socket.remoteAddress ?? "";
  const loopback = a === "127.0.0.1" || a === "::1" || a === "::ffff:127.0.0.1";
  const proxied = !!(req.headers["x-forwarded-for"] || req.headers.forwarded || req.headers["tailscale-user-login"]);
  if (!loopback || proxied) return false;
  const host = req.headers.host;
  if (!host) return false;
  // the hostname without its port; an IPv6 address is in brackets
  const name = host.startsWith("[") ? host.slice(0, host.indexOf("]") + 1) : host.split(":")[0];
  if (name !== "localhost" && name !== "127.0.0.1" && name !== "[::1]") return false;
  const origin = req.headers.origin;
  return origin === undefined || origin === `http://${host}` || origin === `https://${host}`;
}

/** The subprotocols a client offered: ["lifeboard", token] from current apps. */
function offered(req: IncomingMessage): string[] {
  return String(req.headers["sec-websocket-protocol"] ?? "")
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
}

function tokenOf(req: IncomingMessage, url: URL): string | undefined {
  const auth = req.headers.authorization;
  if (auth?.startsWith("Bearer ")) return auth.slice(7);
  // a WebSocket can't set headers, so the token rides in the subprotocol, out of URLs and logs
  const protocols = offered(req);
  if (protocols[0] === "lifeboard" && protocols[1]) return protocols[1];
  // older apps still in the field send ?token= in the URL
  return url.searchParams.get("token") ?? undefined;
}

function send(res: ServerResponse, status: number, body?: unknown) {
  res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
  res.end(body === undefined ? "" : JSON.stringify(body));
}

function readBody(req: IncomingMessage, limit = 64 * 1024): Promise<unknown> {
  return new Promise((ok, fail) => {
    let size = 0;
    const parts: Buffer[] = [];
    req.on("data", (c: Buffer) => {
      size += c.length;
      if (size > limit) {
        fail(new Error("too big"));
        req.destroy();
      } else parts.push(c);
    });
    req.on("end", () => {
      try {
        ok(JSON.parse(Buffer.concat(parts).toString("utf8") || "{}"));
      } catch (e) {
        fail(e);
      }
    });
    req.on("error", fail);
  });
}

export async function startHub(opts: HubOptions): Promise<Hub> {
  const disk = new Disk(opts.dir);
  const core = new HubCore(disk.readState());
  let devices = disk.readDevices();
  const name = opts.name ?? hostname();
  const codeMs = opts.codeMs ?? 10 * 60e3;
  let pairing: { code: string; until: number; misses: number } | undefined;
  const sockets = new Map<WebSocket, string | undefined>();

  // writes are gathered up a moment, so a burst of changes is one write
  let writeTimer: NodeJS.Timeout | undefined;
  const flush = () => {
    if (writeTimer) clearTimeout(writeTimer);
    writeTimer = undefined;
    disk.writeState(core.saved(), dayKey(new Date()));
  };
  const scheduleWrite = () => {
    writeTimer ??= setTimeout(flush, 300);
  };

  /** The paired device a token belongs to, if any. */
  const deviceFor = (token: string | undefined): Device | undefined => {
    if (!token) return undefined;
    const h = Buffer.from(hash(token), "hex");
    return devices.find((d) => {
      const k = Buffer.from(d.hash, "hex");
      return k.length === h.length && timingSafeEqual(k, h);
    });
  };

  const seen = (d: Device) => {
    d.lastSeen = Date.now();
    disk.writeDevices(devices);
  };

  const dist = opts.dist && existsSync(join(opts.dist, "index.html")) ? resolve(opts.dist) : undefined;
  const serveFile = (req: IncomingMessage, res: ServerResponse, path: string) => {
    let decoded: string;
    try {
      decoded = decodeURIComponent(path);
    } catch {
      // a broken %-escape is the client's mistake, not a reason to fall over
      return send(res, 400, { error: "Bad path" });
    }
    if (!dist) return send(res, 404, { error: "The app isn't built: run npm run build" });
    const rel = normalize(decoded).replace(/^([/\\])+/, "");
    let file = resolve(dist, rel || "index.html");
    if (file !== dist && !file.startsWith(dist + sep)) return send(res, 403);
    if (!existsSync(file) || statSync(file).isDirectory()) file = join(dist, "index.html");
    const hashed = file.includes(`${sep}assets${sep}`);
    const model = file.includes(`${sep}models${sep}`);
    res.writeHead(200, {
      "content-type": TYPES[extname(file)] ?? "application/octet-stream",
      "content-length": statSync(file).size,
      // built assets have a hash in their names and never change; the speech model rarely does; the page itself must be fresh
      "cache-control": hashed ? "public, max-age=31536000, immutable" : model ? "public, max-age=604800" : "no-cache",
    });
    if (req.method === "HEAD") return res.end();
    // the speech runtime and model are tens of megabytes: stream them
    createReadStream(file).pipe(res);
  };

  const handle = async (req: IncomingMessage, res: ServerResponse) => {
    const url = new URL(req.url ?? "/", "http://hub");
    const path = url.pathname;
    if (!path.startsWith("/api/")) return serveFile(req, res, path);

    // the Android app runs from its own origin; tokens, not cookies, guard the hub, so any origin may ask
    res.setHeader("access-control-allow-origin", "*");
    res.setHeader("access-control-allow-headers", "authorization, content-type");
    res.setHeader("access-control-allow-methods", "GET, POST, DELETE, OPTIONS");
    if (req.method === "OPTIONS") return send(res, 204);

    const local = isLocal(req);
    const device = deviceFor(tokenOf(req, url));
    const allowed = local || !!device;

    try {
      if (path === "/api/hub" && req.method === "GET") {
        const info: HubInfo = { hub: true, name, local, allowed };
        return send(res, 200, info);
      }
      if (path === "/api/state" && req.method === "GET") {
        if (!allowed) return send(res, 401, { error: "Pair this device first" });
        if (device) seen(device);
        return send(res, 200, core.snapshot());
      }
      if (path === "/api/pair/start" && req.method === "POST") {
        if (!local) return send(res, 403, { error: "Pairing starts on the hub's own screen" });
        pairing = { code: String(randomInt(0, 1e6)).padStart(6, "0"), until: Date.now() + codeMs, misses: 0 };
        return send(res, 200, { code: pairing.code, until: pairing.until });
      }
      if (path === "/api/pair" && req.method === "POST") {
        const body = (await readBody(req)) as { code?: unknown; name?: unknown };
        const code = String(body.code ?? "").replace(/\D/g, "");
        if (!pairing || Date.now() > pairing.until) return send(res, 410, { error: "That code has run out. Show a new one on the hallway screen." });
        if (code !== pairing.code) {
          // five wrong guesses and the code is gone, so it can't be worked out by trying them all
          if (++pairing.misses >= 5) pairing = undefined;
          return send(res, 403, { error: "That's not the code on the screen." });
        }
        pairing = undefined;
        const token = randomBytes(32).toString("base64url");
        const d: Device = { id: randomUUID(), name: String(body.name ?? "A device").slice(0, 60), hash: hash(token), createdAt: Date.now() };
        devices = [...devices, d];
        disk.writeDevices(devices);
        return send(res, 200, { token, id: d.id, hub: name });
      }
      if (path === "/api/devices" && req.method === "GET") {
        if (!local) return send(res, 403);
        return send(res, 200, devices.map(({ id, name, createdAt, lastSeen }) => ({ id, name, createdAt, lastSeen })));
      }
      if (path.startsWith("/api/devices/") && req.method === "DELETE") {
        if (!local) return send(res, 403);
        const id = path.slice("/api/devices/".length);
        devices = devices.filter((d) => d.id !== id);
        disk.writeDevices(devices);
        for (const [ws, owner] of sockets) if (owner === id) ws.close(4001, "Unpaired");
        return send(res, 204);
      }
      return send(res, 404, { error: "No such thing" });
    } catch {
      return send(res, 400, { error: "Couldn't read that" });
    }
  };

  // nothing a client sends may take the hub down: anything unexpected is answered, not thrown
  const server = createServer((req, res) => {
    handle(req, res).catch(() => {
      if (res.headersSent) return res.destroy();
      try {
        send(res, 500, { error: "Something went wrong" });
      } catch {
        res.destroy();
      }
    });
  });

  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 8 * 1024 * 1024,
    // answer with "lifeboard" only: the token that follows it must never be echoed back
    handleProtocols: (protocols) => (protocols.has("lifeboard") ? "lifeboard" : false),
  });
  const broadcast = (msg: HubMessage) => {
    const text = JSON.stringify(msg);
    for (const ws of sockets.keys()) if (ws.readyState === ws.OPEN) ws.send(text);
  };

  const upgrade = (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    const url = new URL(req.url ?? "/", "http://hub");
    if (url.pathname !== "/api/sync") return socket.destroy();
    const device = deviceFor(tokenOf(req, url));
    if (!isLocal(req) && !device) {
      socket.write("HTTP/1.1 401 Unauthorized\r\nconnection: close\r\n\r\n");
      return socket.destroy();
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      sockets.set(ws, device?.id);
      if (device) seen(device);
      ws.on("close", () => sockets.delete(ws));
      ws.on("message", (data) => {
        let msg: ClientMessage;
        try {
          msg = JSON.parse(String(data));
        } catch {
          return;
        }
        if (msg.t === "hello") ws.send(JSON.stringify(core.snapshot()));
        else if (msg.t === "op" && isOp(msg.op)) {
          let done;
          try {
            done = core.apply(msg.op);
          } catch {
            // a change this version of the hub doesn't understand: leave the state alone
            return ws.send(JSON.stringify({ t: "ack", id: msg.op.id, rev: core.rev } satisfies HubMessage));
          }
          if (!done) return ws.send(JSON.stringify({ t: "ack", id: msg.op.id, rev: core.rev } satisfies HubMessage));
          broadcast({ t: "op", rev: done.rev, op: done.op });
          scheduleWrite();
        }
      });
    });
  };
  server.on("upgrade", (req, socket, head) => {
    try {
      upgrade(req, socket, head);
    } catch {
      socket.destroy();
    }
  });

  await new Promise<void>((ok) => server.listen(opts.port ?? 8080, opts.host ?? "0.0.0.0", ok));
  const port = (server.address() as { port: number }).port;

  return {
    port,
    core,
    close: () =>
      new Promise<void>((ok) => {
        if (writeTimer) flush();
        for (const ws of sockets.keys()) ws.terminate();
        wss.close();
        server.close(() => ok());
      }),
  };
}

// run directly: npm run hub
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = process.env.LIFEBOARD_DATA ?? join(homedir(), ".lifeboard");
  const dist = process.env.LIFEBOARD_DIST ?? fileURLToPath(new URL("../dist", import.meta.url));
  const port = Number(process.env.PORT ?? 8080);
  const hub = await startHub({ dir, dist, port, host: process.env.HOST ?? "0.0.0.0", name: process.env.LIFEBOARD_NAME });
  console.log(`Lifeboard hub on http://localhost:${hub.port}, keeping its data in ${dir}`);
  if (!existsSync(join(dist, "index.html"))) console.log("The app isn't built yet: run npm run build, then restart the hub.");
  const stop = async () => {
    await hub.close();
    process.exit(0);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}
