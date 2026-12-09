/**
 * The neighbourhood service: where friends' flats are shared, and nothing else.
 *
 * It holds, for each flat, a name its owner chose, which upgrades it has, and its level. Never
 * tasks, plans, shopping, places or anything else from the app. A neighbourhood is a name and an
 * invite code; whoever has the code can see its flats. A flat can be in several.
 *
 * A flat is created by the first PUT, which sets its secret; from then on every change to it, or
 * to what it's a member of, needs that secret. Leaving the last neighbourhood deletes the flat.
 */
import { CATALOGUE, LEVELS } from "../../src/data/catalogue";

export interface FlatRow {
  id: string;
  secretHash: string;
  name: string;
  owned: Record<string, number>;
  level: number;
  /** The day it last changed, YYYY-MM-DD (UTC). */
  updated: string;
}

export interface HoodRow {
  code: string;
  name: string;
  created: number;
}

/** Where it's kept: D1 on Cloudflare, a Map in the tests. */
export interface Store {
  getFlat(id: string): Promise<FlatRow | null>;
  putFlat(row: FlatRow): Promise<void>;
  /** The flat and its memberships. */
  deleteFlat(id: string): Promise<void>;
  getHood(code: string): Promise<HoodRow | null>;
  putHood(row: HoodRow): Promise<void>;
  deleteHood(code: string): Promise<void>;
  members(code: string): Promise<FlatRow[]>;
  hoodsOf(flat: string): Promise<string[]>;
  join(code: string, flat: string): Promise<void>;
  leave(code: string, flat: string): Promise<void>;
  /** Counts one more under `key` in the current window; false once past `limit`. */
  hit(key: string, windowMs: number, limit: number, now: number): Promise<boolean>;
}

export const LIMITS = {
  hoodsPerFlat: 10,
  flatsPerHood: 50,
  name: 40,
  body: 8 * 1024,
  /** Requests from one address per 10 minutes. */
  requests: 300,
  /** Wrong invite codes from one address per hour. */
  misses: 20,
};

const CODE_CHARS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const ID_RE = /^[A-Za-z0-9_-]{16,64}$/;

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, PUT, POST, DELETE, OPTIONS",
  "access-control-allow-headers": "authorization, content-type",
  "access-control-max-age": "86400",
};

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", ...CORS } });
}

const fail = (status: number, error: string) => json(status, { error });

/** "k7qx 9mzp", "K7QX-9MZP" → "K7QX9MZP"; anything that can't be a code → "". */
export function normaliseCode(raw: string): string {
  const c = raw.toUpperCase().replace(/[\s-]/g, "");
  return c.length === 8 && [...c].every((ch) => CODE_CHARS.includes(ch)) ? c : "";
}

export const showCode = (c: string) => `${c.slice(0, 4)}-${c.slice(4)}`;

function newCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return [...bytes].map((b) => CODE_CHARS[b % CODE_CHARS.length]).join("");
}

/** One line of plain text: no control characters, no links, at most `max` characters. */
export function cleanName(raw: unknown, max = LIMITS.name): string {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, " ")
    .replace(/(?:https?:\/\/|www\.)\S*/gi, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
    .trim();
}

/** Only upgrades the app knows, at steps it has. */
export function cleanOwned(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== "object") return out;
  for (const u of CATALOGUE) {
    const v = (raw as Record<string, unknown>)[u.id];
    if (typeof v === "number" && Number.isInteger(v) && v >= 1) out[u.id] = Math.min(v, u.tiers.length);
  }
  return out;
}

function cleanLevel(raw: unknown): number {
  const n = typeof raw === "number" && Number.isInteger(raw) ? raw : 1;
  return Math.min(Math.max(n, 1), LEVELS.length);
}

async function sha256(text: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function same(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const bearer = (req: Request) => req.headers.get("authorization")?.match(/^Bearer (\S{32,200})$/)?.[1];

const day = (now: number) => new Date(now).toISOString().slice(0, 10);

/** What anyone with the code sees of a flat. */
const shown = (f: FlatRow) => ({ id: f.id, name: f.name, owned: f.owned, level: f.level, updated: f.updated });

async function readBody(req: Request): Promise<Record<string, unknown> | null> {
  const text = await req.text();
  if (text.length > LIMITS.body) return null;
  try {
    const v = JSON.parse(text || "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export async function handle(req: Request, store: Store, now = Date.now()): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const ip = req.headers.get("cf-connecting-ip") ?? "local";

  if (path === "/" || path === "/health") return json(200, { ok: true, service: "lifeboard-neighbourhood" });
  if (!(await store.hit(`req:${ip}`, 10 * 60_000, LIMITS.requests, now))) return fail(429, "Too many requests. Try again in a few minutes.");

  /** The flat a request speaks for, once its secret checks out. */
  const owner = async (id: unknown): Promise<FlatRow | Response> => {
    if (typeof id !== "string" || !ID_RE.test(id)) return fail(400, "That isn't a flat.");
    const flat = await store.getFlat(id);
    const secret = bearer(req);
    if (!flat) return fail(404, "No such flat. Share it first.");
    if (!secret || !same(flat.secretHash, await sha256(secret))) return fail(403, "That isn't your flat.");
    return flat;
  };

  /** A wrong code costs a little more than a right one, so guessing them gets nowhere. */
  const hoodFor = async (raw: string): Promise<HoodRow | Response> => {
    const code = normaliseCode(decodeURIComponent(raw));
    const hood = code ? await store.getHood(code) : null;
    if (hood) return hood;
    if (!(await store.hit(`miss:${ip}`, 60 * 60_000, LIMITS.misses, now))) return fail(429, "Too many wrong codes. Try again in an hour.");
    return fail(404, "No neighbourhood has that code. Check it with whoever sent it.");
  };

  let m: RegExpMatchArray | null;

  // a flat's public face: create it, or change it
  if ((m = path.match(/^\/flats\/([^/]+)$/))) {
    const id = m[1];
    if (!ID_RE.test(id)) return fail(400, "That isn't a flat.");
    if (req.method === "PUT") {
      const body = await readBody(req);
      if (!body) return fail(400, "That doesn't look right.");
      const secret = bearer(req);
      if (!secret) return fail(401, "A flat needs its secret.");
      const hash = await sha256(secret);
      const was = await store.getFlat(id);
      if (was && !same(was.secretHash, hash)) return fail(403, "That isn't your flat.");
      const row: FlatRow = { id, secretHash: hash, name: cleanName(body.name), owned: cleanOwned(body.owned), level: cleanLevel(body.level), updated: day(now) };
      await store.putFlat(row);
      return json(200, shown(row));
    }
    if (req.method === "DELETE") {
      const flat = await owner(id);
      if (flat instanceof Response) return flat;
      const hoods = await store.hoodsOf(id);
      await store.deleteFlat(id);
      for (const code of hoods) if ((await store.members(code)).length === 0) await store.deleteHood(code);
      return json(200, { deleted: true });
    }
    return fail(405, "Not like that.");
  }

  // a new neighbourhood, with the flat that made it in it
  if (path === "/hoods" && req.method === "POST") {
    const body = await readBody(req);
    if (!body) return fail(400, "That doesn't look right.");
    const flat = await owner(body.flat);
    if (flat instanceof Response) return flat;
    if ((await store.hoodsOf(flat.id)).length >= LIMITS.hoodsPerFlat) return fail(409, `A flat can be in ${LIMITS.hoodsPerFlat} neighbourhoods at most.`);
    let code = newCode();
    while (await store.getHood(code)) code = newCode();
    const hood: HoodRow = { code, name: cleanName(body.name) || "Our street", created: now };
    await store.putHood(hood);
    await store.join(code, flat.id);
    return json(200, { code: showCode(code), name: hood.name, flats: [shown(flat)] });
  }

  if ((m = path.match(/^\/hoods\/([^/]+)(?:\/(join|leave))?$/))) {
    const action = m[2];
    if (!action && req.method === "GET") {
      const hood = await hoodFor(m[1]);
      if (hood instanceof Response) return hood;
      const flats = await store.members(hood.code);
      return json(200, { code: showCode(hood.code), name: hood.name, flats: flats.map(shown) });
    }
    if (action && req.method === "POST") {
      const body = await readBody(req);
      if (!body) return fail(400, "That doesn't look right.");
      const flat = await owner(body.flat);
      if (flat instanceof Response) return flat;
      const hood = await hoodFor(m[1]);
      if (hood instanceof Response) return hood;
      const mine = await store.hoodsOf(flat.id);
      if (action === "join") {
        if (!mine.includes(hood.code)) {
          if (mine.length >= LIMITS.hoodsPerFlat) return fail(409, `A flat can be in ${LIMITS.hoodsPerFlat} neighbourhoods at most.`);
          if ((await store.members(hood.code)).length >= LIMITS.flatsPerHood) return fail(409, "That neighbourhood is full.");
          await store.join(hood.code, flat.id);
        }
        const flats = await store.members(hood.code);
        return json(200, { code: showCode(hood.code), name: hood.name, flats: flats.map(shown) });
      }
      await store.leave(hood.code, flat.id);
      if ((await store.members(hood.code)).length === 0) await store.deleteHood(hood.code);
      // in no neighbourhood, a flat has nowhere to be seen, so it isn't kept
      if (mine.filter((c) => c !== hood.code).length === 0) await store.deleteFlat(flat.id);
      return json(200, { left: true });
    }
    return fail(405, "Not like that.");
  }

  return fail(404, "Nothing here.");
}
