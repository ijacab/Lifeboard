/**
 * The neighbourhood service: where friends' flats are shared. It also looks up Coles specials
 * for the app's watch list (see specials.ts), told only the words and a postcode.
 *
 * It holds, for each flat, a name its owner chose, which upgrades it has, its level and how its
 * avatar looks (a few picks from the app's lists). Never
 * tasks, plans, shopping, places or anything else from the app. A neighbourhood is a name and an
 * invite code; whoever has the code can see its flats. A flat can be in several.
 *
 * A neighbour can leave a small gesture (a wave, a sticker, a gift plant): one of a fixed list,
 * so there are no words to moderate, kept two weeks and given only to the flat it was for.
 *
 * A flat is created by the first PUT, which sets its secret; from then on every change to it, or
 * to what it's a member of, needs that secret. Leaving the last neighbourhood deletes the flat.
 *
 * Separately, under /cloud, accounts keep a home's lists so they're the same on every device
 * (cloud.ts, home.ts). Those are only ever seen by the home's own signed-in devices, are encrypted
 * where they're stored, and never mix with what neighbourhoods see.
 */
import { CATALOGUE, LEVELS } from "../../src/data/catalogue";
import { cleanLook, type Look } from "../../src/data/look";
import { isGestureKind, type GestureKind } from "../../src/data/gestures";
import { checkSlot, cleanTerm, searchSpecials, type Special } from "./specials";
import { adminRequest, handleCloud, type CloudStore, type Homes } from "./cloud";
import type { Vapid } from "./push";

export interface FlatRow {
  id: string;
  secretHash: string;
  name: string;
  owned: Record<string, number>;
  level: number;
  /** The day it last changed, YYYY-MM-DD (UTC). */
  updated: string;
  /** How its avatar looks; none from older apps. */
  look?: Look | null;
}

export interface HoodRow {
  code: string;
  name: string;
  created: number;
}

/** One small gesture from a flat to a neighbour: only its kind, never any words. */
export interface GestureRow {
  id: string;
  from: string;
  to: string;
  kind: GestureKind;
  at: number;
}

/** Where it's kept: D1 on Cloudflare, a Map in the tests. */
export interface Store extends CloudStore {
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
  /** A gesture, kept until it's old (see LIMITS.gestures). */
  addGesture(g: GestureRow): Promise<void>;
  /** Gestures a flat sent since `since`, newest first. */
  gesturesFrom(from: string, since: number): Promise<GestureRow[]>;
  /** Gestures sent to a flat since `since`, newest first, at most `limit`. */
  gesturesTo(to: string, since: number, limit: number): Promise<GestureRow[]>;
  /** Drops gestures older than `before`. */
  purgeGestures(before: number): Promise<void>;
  /** Drops rate counts whose window began before `before`. */
  purgeRate(before: number): Promise<void>;
  /** Counts one more under `key` in the current window; false once past `limit`. */
  hit(key: string, windowMs: number, limit: number, now: number): Promise<boolean>;
  /** A kept specials search, and the check it was made in. */
  getSearch(key: string): Promise<{ slot: string; items: Special[] } | null>;
  putSearch(key: string, slot: string, items: Special[]): Promise<void>;
}

/** What the service is given besides its store. */
export interface Deps {
  /** ReefAPI's key; without it there are no specials. */
  reefKey?: string;
  fetch?: typeof fetch;
  /** DATA_KEY, which switches on accounts (cloud.ts) and encrypts what they keep. */
  dataKey?: string;
  homes?: Homes;
  /** VAPID_KEY, which switches on phone alerts (push.ts). */
  vapid?: Vapid;
  /** ADMIN_EMAIL: who gets Coles specials (and, in the app, the Korean word). */
  adminEmails?: string[];
  /** Whether this request should tidy old rate counts: about one in a hundred. Tests set it to be sure. */
  tidy?: () => boolean;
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
  /** Words in one specials request. */
  terms: 10,
  /** Fresh Coles searches (which cost credits) a day: from one address, and in all. */
  searchesPerAddress: 20,
  searchesPerDay: 60,
  gestures: {
    /** From one flat in a day, to anyone. */
    perDay: 30,
    /** From one flat to one neighbour in a day; and of those, gifts. */
    perPair: 3,
    giftsPerPair: 1,
    /** Kept this long, then dropped. */
    keepMs: 14 * 86_400_000,
    /** Most given to a flat at once. */
    shown: 50,
  },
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
const shown = (f: FlatRow) => ({ id: f.id, name: f.name, owned: f.owned, level: f.level, updated: f.updated, ...(f.look ? { look: f.look } : {}) });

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

/** What a specials lookup answers: for each word, what's on special this catalogue week. */
export interface SpecialsLookup {
  week: string;
  checked: string;
  postcode: string;
  terms: { term: string; items: Special[]; stale?: true; error?: string }[];
}

/**
 * For each word, what's on special at Coles this week. A word already searched in this check is
 * answered from the store; a fresh search counts against `who`'s daily allowance and the
 * service's, and one that fails falls back to the last answer, marked stale. Used by GET
 * /specials and by each home's alerts (home.ts).
 */
export async function lookupSpecials(store: Pick<Store, "getSearch" | "putSearch" | "hit">, reefKey: string, terms: string[], postcode: string, who: string, now: number, fetcher?: typeof fetch): Promise<SpecialsLookup> {
  const { week, slot } = checkSlot(now);
  // searched side by side: each fresh one takes a few seconds
  const out = await Promise.all(
    terms.map(async (term): Promise<SpecialsLookup["terms"][number]> => {
      // "v2": answers kept before a special needed something to show for it are searched again
      const key = await sha256(`v2|${postcode}|${term}`);
      const kept = await store.getSearch(key);
      if (kept && kept.slot === slot) return { term, items: kept.items };
      try {
        const allowed = (await store.hit(`search:${who}`, 86_400_000, LIMITS.searchesPerAddress, now)) && (await store.hit("search:all", 86_400_000, LIMITS.searchesPerDay, now));
        if (!allowed) throw new Error("too many searches today");
        const items = await searchSpecials(term, postcode, reefKey, fetcher);
        await store.putSearch(key, slot, items);
        return { term, items };
      } catch (e) {
        console.error(`specials: ${e instanceof Error ? e.message : e}`);
        return kept ? { term, items: kept.items, stale: true } : { term, items: [], error: "Coles couldn't be checked just now." };
      }
    }),
  );
  return { week, checked: slot, postcode, terms: out };
}

/** GET /specials?postcode=3000&q=rokeby+protein+smoothies&q=…, for the admin, signed in (searches cost credits). */
async function specials(req: Request, url: URL, store: Store, deps: Deps, ip: string, now: number): Promise<Response> {
  if (!deps.reefKey) return fail(503, "Specials aren't switched on for this service.");
  if (!(await adminRequest(req, store, deps))) return fail(403, "Specials are only for the admin's account.");
  const postcode = url.searchParams.get("postcode") ?? "";
  if (!/^\d{4}$/.test(postcode)) return fail(400, "A postcode is four numbers.");
  const terms = [...new Set(url.searchParams.getAll("q").map(cleanTerm).filter(Boolean))];
  if (terms.length === 0) return fail(400, "Say what to look for.");
  if (terms.length > LIMITS.terms) return fail(400, `${LIMITS.terms} things at most.`);
  return json(200, await lookupSpecials(store, deps.reefKey, terms, postcode, ip, now, deps.fetch));
}

/**
 * What a rate limit counts as one address. An IPv4 address is itself; an IPv6 one is its /64 (the
 * first four groups), since one person is handed a whole /64 and could otherwise rotate through
 * billions of addresses. "::ffff:1.2.3.4" is the IPv4 address it wraps. Anything else stays as it is.
 */
export function addressKey(raw: string): string {
  const ip = raw.trim().toLowerCase().split("%")[0];
  if (!ip.includes(":")) return ip;
  let text = ip;
  const v4 = /^(.*:)(\d{1,3}(?:\.\d{1,3}){3})$/.exec(text);
  let tail: string[] = [];
  if (v4) {
    const n = v4[2].split(".").map(Number);
    if (n.some((x) => x > 255)) return raw;
    tail = [((n[0] << 8) | n[1]).toString(16), ((n[2] << 8) | n[3]).toString(16)];
    text = v4[1] + tail.join(":");
  }
  const halves = text.split("::");
  if (halves.length > 2) return raw;
  const head = halves[0] ? halves[0].split(":") : [];
  const rest = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const missing = 8 - head.length - rest.length;
  if (halves.length === 1 ? head.length !== 8 : missing < 1) return raw;
  const groups = halves.length === 1 ? head : [...head, ...Array<string>(missing).fill("0"), ...rest];
  if (!groups.every((g) => /^[0-9a-f]{1,4}$/.test(g))) return raw;
  // ::ffff:a.b.c.d is an IPv4 address
  if (groups.slice(0, 5).every((g) => /^0+$/.test(g)) && groups[5] === "ffff") {
    const hi = parseInt(groups[6], 16);
    const lo = parseInt(groups[7], 16);
    return `${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`;
  }
  return `${groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, "")).join(":")}::/64`;
}

export async function handle(req: Request, store: Store, now = Date.now(), deps: Deps = {}): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const ip = addressKey(req.headers.get("cf-connecting-ip") ?? "local");

  if (path === "/" || path === "/health") return json(200, { ok: true, service: "lifeboard-neighbourhood" });
  if (!(await store.hit(`req:${ip}`, 10 * 60_000, LIMITS.requests, now))) return fail(429, "Too many requests. Try again in a few minutes.");

  // old rate counts are cleared out now and then; the longest window is a day
  if ((deps.tidy ?? (() => Math.random() < 0.01))()) await store.purgeRate(now - 2 * 86_400_000);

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

  if (path === "/specials" && req.method === "GET") return specials(req, url, store, deps, ip, now);
  if (path.startsWith("/cloud/")) return handleCloud(req, path, store, deps, ip, now);

  let m: RegExpMatchArray | null;

  // small gestures between neighbours
  if ((m = path.match(/^\/flats\/([^/]+)\/gestures$/))) {
    await store.purgeGestures(now - LIMITS.gestures.keepMs);
    if (req.method === "POST") {
      const body = await readBody(req);
      if (!body) return fail(400, "That doesn't look right.");
      const sender = await owner(body.flat);
      if (sender instanceof Response) return sender;
      // only the kind is read: anything else sent with it is ignored
      if (!isGestureKind(body.kind)) return fail(400, "That isn't a gesture.");
      const toId = decodeURIComponent(m[1]);
      if (!ID_RE.test(toId)) return fail(400, "That isn't a flat.");
      if (toId === sender.id) return fail(400, "Gestures are for neighbours.");
      const there = await store.getFlat(toId);
      const mine = await store.hoodsOf(sender.id);
      const common = there ? (await store.hoodsOf(toId)).filter((c) => mine.includes(c)) : [];
      if (!there || common.length === 0) return fail(403, "You can only do that for a neighbour.");
      const L = LIMITS.gestures;
      const recent = await store.gesturesFrom(sender.id, now - 86_400_000);
      if (recent.length >= L.perDay) return fail(429, "That's plenty of gestures for today. Try again tomorrow.");
      const pair = recent.filter((g) => g.to === toId);
      if (pair.length >= L.perPair) return fail(429, "You've been very friendly to them today. Try again tomorrow.");
      if (body.kind === "gift:plant" && pair.filter((g) => g.kind === "gift:plant").length >= L.giftsPerPair) return fail(429, "One gift a day for each neighbour.");
      const row: GestureRow = { id: crypto.randomUUID(), from: sender.id, to: toId, kind: body.kind, at: now };
      await store.addGesture(row);
      return json(200, { id: row.id, kind: row.kind, at: row.at });
    }
    if (req.method === "GET") {
      const me = await owner(m[1]);
      if (me instanceof Response) return me;
      const floor = now - LIMITS.gestures.keepMs;
      const asked = Number(url.searchParams.get("since"));
      const since = Math.max(floor, Number.isFinite(asked) ? asked : 0);
      const got = await store.gesturesTo(me.id, since, LIMITS.gestures.shown);
      const names = new Map<string, string>();
      for (const g of got) if (!names.has(g.from)) names.set(g.from, (await store.getFlat(g.from))?.name ?? "");
      return json(200, { gestures: got.map((g) => ({ id: g.id, from: g.from, name: names.get(g.from) ?? "", kind: g.kind, at: g.at })) });
    }
    return fail(405, "Not like that.");
  }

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
      const row: FlatRow = { id, secretHash: hash, name: cleanName(body.name), owned: cleanOwned(body.owned), level: cleanLevel(body.level), updated: day(now), look: cleanLook(body.look) };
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
