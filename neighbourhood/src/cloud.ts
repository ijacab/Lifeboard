/**
 * Accounts, for keeping a home's lists in the cloud so they're the same on a phone and a
 * computer. Everything is under /cloud.
 *
 * - A password never reaches the service. The app stretches it first (PBKDF2, 600,000 rounds,
 *   salted with the email address) and sends only the result; that is checked against an HMAC
 *   kept with a random salt per account, under a key the database doesn't hold.
 * - Email addresses are kept encrypted, and found by an HMAC of the address.
 * - A signed-in device holds a random token; only its SHA-256 is kept. Signing out, changing the
 *   password or deleting the account ends sessions at once, open connections included.
 * - A home's lists live in its own Durable Object (home.ts), encrypted.
 * - People share a home with an invite code that lasts a week. Anyone in a home can cancel its invites,
 *   and can remove someone else from it (who gets a home of their own, and no way back in but a new invite).
 * - A home can have quick-add keys (home.ts) for a phone's Shortcut or widget. A key is the home's
 *   id and a secret ("home.secret"): it can add what a spoken sentence can, and nothing else.
 * - The admin (ADMIN_EMAIL) gets features nobody else does: Coles specials and the Korean word.
 *   Who that is, is worked out here from the signed-in account, so it can't be claimed by a device.
 */
import { CLOSE } from "./home";
import { cleanSub, type Vapid } from "./push";
import { b64, keysFrom, mac, openText, randomId, random, same, seal, sha256, unb64, type Keys } from "./seal";

export interface AccountRow {
  id: string;
  /** HMAC of the address: how an account is found. */
  emailMac: string;
  /** The address, encrypted, to show its owner who they're signed in as. */
  emailSealed: string;
  salt: string;
  verifier: string;
  home: string;
  created: number;
}

export interface SessionRow {
  id: string;
  tokenHash: string;
  account: string;
  /** "Android phone", "Windows computer"… */
  name: string;
  created: number;
  seen: number;
}

export interface CloudStore {
  accountByMac(mac: string): Promise<AccountRow | null>;
  accountById(id: string): Promise<AccountRow | null>;
  putAccount(row: AccountRow): Promise<void>;
  /** The account and its sessions. */
  deleteAccount(id: string): Promise<void>;
  accountsIn(home: string): Promise<number>;
  /** The accounts in a home, oldest first. */
  accountsOf(home: string): Promise<AccountRow[]>;
  sessionByHash(hash: string): Promise<SessionRow | null>;
  putSession(row: SessionRow): Promise<void>;
  touchSession(id: string, now: number): Promise<void>;
  sessionsOf(account: string): Promise<SessionRow[]>;
  deleteSession(id: string): Promise<void>;
  putInvite(hash: string, home: string, until: number): Promise<void>;
  inviteHome(hash: string, now: number): Promise<string | null>;
  deleteInvites(home: string): Promise<void>;
  hit(key: string, windowMs: number, limit: number, now: number): Promise<boolean>;
}

/** How the Worker reaches a home's Durable Object. */
export interface Homes {
  fetch(home: string, req: Request): Promise<Response>;
}

export interface CloudDeps {
  /** DATA_KEY; without it accounts are off. */
  dataKey?: string;
  homes?: Homes;
  /** The key phone alerts are signed with (push.ts); without it there are none. */
  vapid?: Vapid;
  /** ADMIN_EMAIL: the accounts, by email, that get the admin's features. None if unset. */
  adminEmails?: string[];
}

export const CLOUD_LIMITS = {
  body: 4 * 1024,
  email: 254,
  /** Sign-in tries, per address (15 minutes) and per account (15 minutes). */
  signinsPerAddress: 30,
  signinsPerAccount: 10,
  /** New accounts from one address a day. */
  signupsPerAddress: 10,
  /** Wrong invite codes from one address an hour. */
  misses: 20,
  inviteMs: 7 * 86_400_000,
  sessionsPerAccount: 20,
  /** Quick adds from one address a minute, and to one home an hour. */
  quickPerAddress: 30,
  quickPerHome: 200,
};

const CODE_CHARS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const KEY_RE = /^[A-Za-z0-9_-]{43}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const CORS = { "access-control-allow-origin": "*" };

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...CORS } });
}
const fail = (status: number, error: string) => json(status, { error });

export const cleanEmail = (raw: unknown): string => (typeof raw === "string" ? raw.trim().toLowerCase() : "");
export const emailOk = (e: string) => e.length <= CLOUD_LIMITS.email && EMAIL_RE.test(e);

function deviceName(raw: unknown): string {
  if (typeof raw !== "string") return "A device";
  const s = raw.replace(/[^\p{L}\p{N} .'()-]/gu, "").trim().slice(0, 40);
  return s || "A device";
}

function newCode(): string {
  return [...random(8)].map((b) => CODE_CHARS[b % CODE_CHARS.length]).join("");
}

/** "k7qx 9mzp", "K7QX-9MZP", or a pasted invite link → "K7QX9MZP"; anything else → "". */
export function homeCode(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const m = /#home=([0-9A-Za-z-]+)/.exec(raw);
  const c = (m ? m[1] : raw).toUpperCase().replace(/[\s-]/g, "");
  return c.length === 8 && [...c].every((ch) => CODE_CHARS.includes(ch)) ? c : "";
}

async function body(req: Request): Promise<Record<string, unknown> | null> {
  const text = await req.text();
  if (text.length > CLOUD_LIMITS.body) return null;
  try {
    const v = JSON.parse(text || "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? v : null;
  } catch {
    return null;
  }
}

/** Whether this account is the admin's: its email's HMAC is one of ADMIN_EMAIL's. */
async function isAdmin(keys: Keys, deps: CloudDeps, a: AccountRow): Promise<boolean> {
  for (const e of deps.adminEmails ?? []) {
    const email = cleanEmail(e);
    if (email && same(a.emailMac, await mac(keys.lookup, email))) return true;
  }
  return false;
}

/** Whether a request's bearer token is a signed-in admin's. For the admin's own routes elsewhere (GET /specials). */
export async function adminRequest(req: Request, store: CloudStore, deps: CloudDeps): Promise<boolean> {
  if (!deps.dataKey || !deps.adminEmails?.length) return false;
  const token = req.headers.get("authorization")?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
  if (!token) return false;
  const session = await store.sessionByHash(await sha256(token));
  const account = session && (await store.accountById(session.account));
  return !!account && isAdmin(await keysFrom(deps.dataKey), deps, account);
}

const verifierOf = (keys: Keys, salt: string, key: string) => mac(keys.password, unb64(salt), unb64(key));

/** What a signed-in device gets back. */
async function signedIn(store: CloudStore, a: AccountRow, email: string, device: unknown, now: number, admin: boolean) {
  const token = randomId(32);
  const session: SessionRow = { id: randomId(), tokenHash: await sha256(token), account: a.id, name: deviceName(device), created: now, seen: now };
  // the oldest sessions go once there are too many
  const others = (await store.sessionsOf(a.id)).sort((x, y) => x.seen - y.seen);
  for (const old of others.slice(0, Math.max(0, others.length - CLOUD_LIMITS.sessionsPerAccount + 1))) await store.deleteSession(old.id);
  await store.putSession(session);
  return { token, email, home: a.home, session: session.id, admin };
}

/** Close a session's open connections to a home. */
async function closeSockets(deps: CloudDeps, home: string, sessions: string[], code: number) {
  if (!deps.homes || sessions.length === 0) return;
  await deps.homes.fetch(home, new Request("https://home/close", { method: "POST", body: JSON.stringify({ sessions, code }) }));
}

async function wipeHome(deps: CloudDeps, home: string) {
  await deps.homes?.fetch(home, new Request("https://home/wipe", { method: "POST" }));
}

export async function handleCloud(req: Request, path: string, store: CloudStore, deps: CloudDeps, ip: string, now: number): Promise<Response> {
  if (!deps.dataKey || !deps.homes) return fail(503, "Accounts aren't switched on for this service.");
  const keys = await keysFrom(deps.dataKey);

  /** The account and session a request's token belongs to. */
  const who = async (token: string | undefined): Promise<{ account: AccountRow; session: SessionRow } | Response> => {
    if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return fail(401, "Sign in first.");
    const session = await store.sessionByHash(await sha256(token));
    const account = session && (await store.accountById(session.account));
    if (!session || !account) return fail(401, "You've been signed out. Sign in again.");
    if (now - session.seen > 60_000) await store.touchSession(session.id, now);
    return { account, session };
  };
  const bearer = () => req.headers.get("authorization")?.match(/^Bearer (\S+)$/)?.[1];

  // what a browser needs to ask for alerts: the service's public key
  if (path === "/cloud/push/key" && req.method === "GET") {
    if (!deps.vapid) return fail(503, "Phone alerts aren't switched on for this service.");
    return json(200, { key: deps.vapid.publicKey });
  }

  // a sentence from a phone's quick-add key (no session: the key is all it has)
  if (path === "/cloud/quick" && req.method === "POST") return quick(req, store, deps.homes, ip, now);

  const passwordOk = async (a: AccountRow, key: unknown) => typeof key === "string" && KEY_RE.test(key) && same(a.verifier, await verifierOf(keys, a.salt, key));

  // the sync connection: the token comes as a WebSocket subprotocol ("lifeboard", token), since a browser can't set headers on one
  if (path === "/cloud/sync") {
    if (req.headers.get("upgrade")?.toLowerCase() !== "websocket") return fail(426, "This is a WebSocket.");
    const protocols = (req.headers.get("sec-websocket-protocol") ?? "").split(",").map((s) => s.trim());
    const me = await who(protocols[0] === "lifeboard" ? protocols[1] : undefined);
    if (me instanceof Response) return new Response("Sign in first", { status: 401 });
    const inner = new Request("https://home/sync", { headers: { upgrade: "websocket", "x-session": me.session.id } });
    return deps.homes.fetch(me.account.home, inner);
  }

  if (path === "/cloud/signup" && req.method === "POST") {
    const b = await body(req);
    const email = cleanEmail(b?.email);
    if (!b || !emailOk(email)) return fail(400, "That doesn't look like an email address.");
    if (typeof b.key !== "string" || !KEY_RE.test(b.key)) return fail(400, "That doesn't look right.");
    if (!(await store.hit(`signup:${ip}`, 86_400_000, CLOUD_LIMITS.signupsPerAddress, now))) return fail(429, "Too many new accounts from here today.");
    const emailMac = await mac(keys.lookup, email);
    if (await store.accountByMac(emailMac)) return fail(409, "There's already an account with that email. Sign in instead.");
    const id = randomId();
    const salt = b64(random(16));
    // joining someone's home straight away, from an invite
    let home = randomId();
    const code = homeCode(b.invite);
    if (code) {
      const shared = await store.inviteHome(await sha256(code), now);
      if (!shared) {
        if (!(await store.hit(`miss:${ip}`, 60 * 60_000, CLOUD_LIMITS.misses, now))) return fail(429, "Too many wrong codes. Try again in an hour.");
        return fail(404, "That invite has run out or isn't right. Ask for a new one.");
      }
      home = shared;
    }
    const a: AccountRow = { id, emailMac, emailSealed: b64(await seal(keys.email, email, `email:${id}`)), salt, verifier: await verifierOf(keys, salt, b.key), home, created: now };
    await store.putAccount(a);
    return json(200, await signedIn(store, a, email, b.device, now, await isAdmin(keys, deps, a)));
  }

  if (path === "/cloud/signin" && req.method === "POST") {
    const b = await body(req);
    const email = cleanEmail(b?.email);
    if (!b || !emailOk(email)) return fail(400, "That doesn't look like an email address.");
    const emailMac = await mac(keys.lookup, email);
    if (!(await store.hit(`signin:${ip}`, 15 * 60_000, CLOUD_LIMITS.signinsPerAddress, now)) || !(await store.hit(`signin:${emailMac}`, 15 * 60_000, CLOUD_LIMITS.signinsPerAccount, now)))
      return fail(429, "Too many tries. Wait a quarter of an hour and try again.");
    const a = await store.accountByMac(emailMac);
    // the same answer, and about the same work, whether or not there's an account
    const ok = a ? await passwordOk(a, b.key) : (await verifierOf(keys, b64(random(16)), b64(random(32))), false);
    if (!a || !ok) return fail(401, "That email and password don't match.");
    return json(200, await signedIn(store, a, email, b.device, now, await isAdmin(keys, deps, a)));
  }

  const me = await who(bearer());
  if (me instanceof Response) return me;
  const { account, session } = me;

  if (path === "/cloud/me" && req.method === "GET") {
    const email = await openText(keys.email, unb64(account.emailSealed), `email:${account.id}`);
    const sessions = (await store.sessionsOf(account.id)).sort((x, y) => y.seen - x.seen).map((s) => ({ id: s.id, name: s.name, created: s.created, seen: s.seen, current: s.id === session.id }));
    return json(200, { email, home: account.home, people: await store.accountsIn(account.home), sessions, admin: await isAdmin(keys, deps, account) });
  }

  if (path === "/cloud/signout" && req.method === "POST") {
    await store.deleteSession(session.id);
    await closeSockets(deps, account.home, [session.id], CLOSE.signedOut);
    return json(200, { ok: true });
  }

  // phone alerts for this device, from its home (home.ts)
  if (path === "/cloud/push" && req.method === "POST") {
    if (!deps.vapid) return fail(503, "Phone alerts aren't switched on for this service.");
    // alerts are for Coles specials, which are the admin's
    if (!(await isAdmin(keys, deps, account))) return fail(403, "Alerts aren't available for this account.");
    const b = await body(req);
    const sub = cleanSub(b?.subscription);
    if (!b || !sub) return fail(400, "That browser's alerts can't be used here.");
    const seen = Array.isArray(b.seen) ? b.seen.filter((k): k is string => typeof k === "string" && k.length <= 120).slice(0, 100) : [];
    const res = await deps.homes.fetch(account.home, new Request("https://home/push/add", { method: "POST", body: JSON.stringify({ session: session.id, sub, seen }) }));
    if (!res.ok) return fail(503, "Alerts couldn't be switched on just now.");
    return json(200, { ok: true });
  }
  if (path === "/cloud/push" && req.method === "DELETE") {
    await deps.homes.fetch(account.home, new Request("https://home/push/remove", { method: "POST", body: JSON.stringify({ session: session.id }) }));
    return json(200, { ok: true });
  }

  // this home's quick-add keys
  if (path === "/cloud/quick/keys" && req.method === "GET") {
    const res = await deps.homes.fetch(account.home, new Request("https://home/quick/keys"));
    return json(res.status, await res.json());
  }
  if (path === "/cloud/quick/keys" && req.method === "POST") {
    const b = await body(req);
    const res = await deps.homes.fetch(account.home, new Request("https://home/quick/keys/add", { method: "POST", body: JSON.stringify({ name: b?.name, zone: b?.zone, account: account.id }) }));
    const got = (await res.json()) as { id?: string; secret?: string; error?: string };
    if (!res.ok || !got.secret) return fail(res.status === 200 ? 500 : res.status, got.error ?? "Couldn't make a key just now.");
    return json(200, { id: got.id, key: `${account.home}.${got.secret}` });
  }

  let m: RegExpMatchArray | null;
  if ((m = path.match(/^\/cloud\/quick\/keys\/([A-Za-z0-9_-]{1,64})$/)) && req.method === "DELETE") {
    const res = await deps.homes.fetch(account.home, new Request("https://home/quick/keys/remove", { method: "POST", body: JSON.stringify({ id: m[1] }) }));
    if (res.status === 404) return fail(404, "No such key.");
    return json(200, { ok: true });
  }
  if ((m = path.match(/^\/cloud\/sessions\/([A-Za-z0-9_-]{1,64})$/)) && req.method === "DELETE") {
    const target = (await store.sessionsOf(account.id)).find((s) => s.id === m![1]);
    if (!target) return fail(404, "No such device.");
    await store.deleteSession(target.id);
    await closeSockets(deps, account.home, [target.id], CLOSE.signedOut);
    return json(200, { ok: true });
  }

  if (path === "/cloud/password" && req.method === "POST") {
    const b = await body(req);
    if (!b || typeof b.newKey !== "string" || !KEY_RE.test(b.newKey)) return fail(400, "That doesn't look right.");
    if (!(await store.hit(`signin:${account.emailMac}`, 15 * 60_000, CLOUD_LIMITS.signinsPerAccount, now))) return fail(429, "Too many tries. Wait a quarter of an hour and try again.");
    if (!(await passwordOk(account, b.key))) return fail(403, "That isn't your current password.");
    const salt = b64(random(16));
    await store.putAccount({ ...account, salt, verifier: await verifierOf(keys, salt, b.newKey) });
    // every other device signs in again with the new one
    const others = (await store.sessionsOf(account.id)).filter((s) => s.id !== session.id);
    for (const s of others) await store.deleteSession(s.id);
    await closeSockets(
      deps,
      account.home,
      others.map((s) => s.id),
      CLOSE.signedOut,
    );
    return json(200, { ok: true, signedOut: others.length });
  }

  if (path === "/cloud/invite" && req.method === "POST") {
    const code = newCode();
    const until = now + CLOUD_LIMITS.inviteMs;
    await store.putInvite(await sha256(code), account.home, until);
    return json(200, { code: `${code.slice(0, 4)}-${code.slice(4)}`, until });
  }

  /** Move an account (this one, or another in the same home) to another home; the one it leaves goes if nobody's left in it. */
  const relocate = async (who: AccountRow, to: string) => {
    const from = who.home;
    await store.putAccount({ ...who, home: to });
    // the keys this account made for its phones don't follow it, and stop working in the old home
    await forgetKeys(deps.homes!, from, who.id);
    const sessions = (await store.sessionsOf(who.id)).map((s) => s.id);
    if ((await store.accountsIn(from)) === 0) {
      await store.deleteInvites(from);
      await wipeHome(deps, from);
    } else await closeSockets(deps, from, sessions, CLOSE.moved);
  };
  const move = async (to: string) => {
    await relocate(account, to);
    return json(200, { home: to, people: await store.accountsIn(to) });
  };

  // cancel this home's open invites
  if (path === "/cloud/invite/revoke" && req.method === "POST") {
    await store.deleteInvites(account.home);
    return json(200, { ok: true });
  }

  // who shares this home
  if (path === "/cloud/members" && req.method === "GET") {
    const members = [];
    for (const a of await store.accountsOf(account.home))
      members.push({ id: a.id, email: await openText(keys.email, unb64(a.emailSealed), `email:${a.id}`), created: a.created, you: a.id === account.id });
    return json(200, { members });
  }

  // take someone else out of this home: they get one of their own, and the old invites stop working
  if ((m = path.match(/^\/cloud\/members\/([A-Za-z0-9_-]{1,64})\/remove$/)) && req.method === "POST") {
    if (m[1] === account.id) return fail(400, "That's you. To go, leave the home instead.");
    const target = await store.accountById(m[1]);
    if (!target || target.home !== account.home) return fail(404, "They're not in this home.");
    // the invites go first, so the old link can't bring them straight back
    await store.deleteInvites(account.home);
    await relocate(target, randomId());
    return json(200, { people: await store.accountsIn(account.home) });
  }

  if (path === "/cloud/join" && req.method === "POST") {
    const b = await body(req);
    const code = homeCode(b?.code);
    const home = code ? await store.inviteHome(await sha256(code), now) : null;
    if (!home) {
      if (!(await store.hit(`miss:${ip}`, 60 * 60_000, CLOUD_LIMITS.misses, now))) return fail(429, "Too many wrong codes. Try again in an hour.");
      return fail(404, "That invite has run out or isn't right. Ask for a new one.");
    }
    if (home === account.home) return json(200, { home, people: await store.accountsIn(home) });
    return move(home);
  }

  if (path === "/cloud/leave" && req.method === "POST") {
    if ((await store.accountsIn(account.home)) <= 1) return fail(409, "You're the only one here, so there's nothing to leave.");
    return move(randomId());
  }

  if (path === "/cloud/delete" && req.method === "POST") {
    const b = await body(req);
    if (!(await store.hit(`signin:${account.emailMac}`, 15 * 60_000, CLOUD_LIMITS.signinsPerAccount, now))) return fail(429, "Too many tries. Wait a quarter of an hour and try again.");
    if (!(await passwordOk(account, b?.key))) return fail(403, "That isn't your password.");
    const sessions = (await store.sessionsOf(account.id)).map((s) => s.id);
    await store.deleteAccount(account.id);
    await forgetKeys(deps.homes, account.home, account.id);
    if ((await store.accountsIn(account.home)) === 0) {
      await store.deleteInvites(account.home);
      await wipeHome(deps, account.home);
    } else await closeSockets(deps, account.home, sessions, CLOSE.signedOut);
    return json(200, { deleted: true });
  }

  return fail(404, "Nothing here.");
}

async function forgetKeys(homes: Homes, home: string, account: string) {
  await homes.fetch(home, new Request("https://home/quick/keys/forget", { method: "POST", body: JSON.stringify({ account }) }));
}

/** A quick-add key: "<home>.<secret>". */
const QUICK_KEY_RE = /^([A-Za-z0-9_-]{16,64})\.([A-Za-z0-9_-]{43})$/;

/**
 * POST /cloud/quick: what a phone heard, from an iPhone Shortcut or the Android widget. The key
 * comes as `Authorization: Bearer <key>` (or a `key` field); the sentence as JSON `{"text": …}`, a
 * form field `text`, or the plain body. The reply is the sentence to say back: plain text, which a
 * Shortcut can speak as it is, or JSON `{said, ok}` when asked for.
 */
async function quick(req: Request, store: CloudStore, homes: Homes, ip: string, now: number): Promise<Response> {
  const wantsJson = (req.headers.get("accept") ?? "").includes("application/json");
  const reply = (status: number, said: string, ok = status === 200) =>
    wantsJson ? json(status, { said, ok }) : new Response(said, { status, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", ...CORS } });
  const raw = await req.text();
  if (raw.length > CLOUD_LIMITS.body) return reply(413, "That's too long.");
  let text: unknown;
  let key: unknown = req.headers.get("authorization")?.match(/^Bearer (\S+)$/)?.[1];
  const type = req.headers.get("content-type") ?? "";
  if (type.includes("application/json")) {
    try {
      const v = JSON.parse(raw || "{}") as Record<string, unknown>;
      text = v?.text;
      key ??= v?.key;
    } catch {
      return reply(400, "That doesn't look right.");
    }
  } else if (type.includes("application/x-www-form-urlencoded") || type.includes("multipart/form-data")) {
    const f = type.includes("multipart") ? await new Request("https://x", { method: "POST", headers: { "content-type": type }, body: raw }).formData() : new URLSearchParams(raw);
    text = f.get("text");
    key ??= f.get("key");
  } else text = raw;
  const m = typeof key === "string" ? QUICK_KEY_RE.exec(key.trim()) : null;
  if (!m) return reply(401, "This needs a Lifeboard key. Make one in Lifeboard's Settings, under Add from your phone.");
  if (typeof text !== "string" || !text.trim()) return reply(400, "I didn't catch anything.");
  if (!(await store.hit(`quick:${ip}`, 60_000, CLOUD_LIMITS.quickPerAddress, now)) || !(await store.hit(`quick:${m[1]}`, 60 * 60_000, CLOUD_LIMITS.quickPerHome, now)))
    return reply(429, "That's a lot at once. Try again in a minute.");
  const res = await homes.fetch(m[1], new Request("https://home/quick", { method: "POST", body: JSON.stringify({ secret: m[2], text }) }));
  const got = (await res.json().catch(() => ({}))) as { said?: string; ok?: boolean; error?: string };
  if (!res.ok) return reply(res.status === 401 ? 401 : 503, got.error ?? "Lifeboard couldn't be reached just now.");
  return reply(200, got.said ?? "Done.", got.ok ?? true);
}
