/**
 * Accounts on Lifeboard's service, so a home's lists are the same on a phone and a computer.
 *
 * The password never leaves the device: it's stretched here first (PBKDF2-SHA-256, 600,000
 * rounds, salted with the email address), and only the result is sent. A signed-in device keeps
 * the token it was given; that's all it needs to sync.
 */
import { deviceName, type LinkTarget } from "./hub";
import { publicAppUrl, serviceUrl } from "./neighbourhood";

export const ROUNDS = 600_000;

export class CloudError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** What a device keeps once it's signed in. */
export interface CloudSession {
  token: string;
  email: string;
  home: string;
  /** This device's session, to pick it out of the list. */
  session: string;
  /** The admin's account (ADMIN_EMAIL on the service): Coles specials and the Korean word. */
  admin?: boolean;
}

export interface CloudDevice {
  id: string;
  name: string;
  created: number;
  seen: number;
  current: boolean;
}

/** Someone who shares the home. */
export interface CloudMember {
  id: string;
  email: string;
  created: number;
  you: boolean;
}

export interface CloudMe {
  email: string;
  home: string;
  /** How many accounts share the home. */
  people: number;
  sessions: CloudDevice[];
  admin?: boolean;
}

export const cleanEmail = (raw: string) => raw.trim().toLowerCase();

/** Whether accounts can be used here: there's a service, and the page may use Web Crypto. */
export const cloudOn = () => !!serviceUrl() && typeof crypto !== "undefined" && !!crypto.subtle;

function b64(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** What's sent in place of a password. */
export async function passwordKey(email: string, password: string, rounds = ROUNDS): Promise<string> {
  if (!crypto.subtle) throw new CloudError(0, "Signing in needs a secure (https) page.");
  const enc = new TextEncoder();
  const base = await crypto.subtle.importKey("raw", enc.encode(password.normalize("NFKC")), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(`lifeboard/v1/${cleanEmail(email)}`), iterations: rounds }, base, 256);
  return b64(new Uint8Array(bits));
}

async function call<T>(path: string, opts: { method?: string; token?: string; body?: unknown } = {}): Promise<T> {
  const base = serviceUrl();
  if (!base) throw new CloudError(0, "Accounts aren't set up for this copy of Lifeboard.");
  let res: Response;
  try {
    res = await fetch(`${base}${path}`, {
      method: opts.method ?? (opts.body === undefined ? "GET" : "POST"),
      headers: { ...(opts.body === undefined ? {} : { "content-type": "application/json" }), ...(opts.token ? { authorization: `Bearer ${opts.token}` } : {}) },
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      cache: "no-store",
    });
  } catch {
    throw new CloudError(0, "Couldn't reach Lifeboard's service. Check the connection and try again.");
  }
  const body = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new CloudError(res.status, body.error ?? "That didn't work. Try again soon.");
  return body as T;
}

export const cloudApi = {
  async signUp(email: string, password: string, invite?: string): Promise<CloudSession> {
    const key = await passwordKey(email, password);
    return call("/cloud/signup", { body: { email: cleanEmail(email), key, device: deviceName(), invite } });
  },
  async signIn(email: string, password: string): Promise<CloudSession> {
    const key = await passwordKey(email, password);
    return call("/cloud/signin", { body: { email: cleanEmail(email), key, device: deviceName() } });
  },
  me: (token: string) => call<CloudMe>("/cloud/me", { token }),
  signOut: (token: string) => call<{ ok: true }>("/cloud/signout", { token, body: {} }),
  endSession: (token: string, id: string) => call<{ ok: true }>(`/cloud/sessions/${encodeURIComponent(id)}`, { token, method: "DELETE" }),
  async changePassword(token: string, email: string, old: string, next: string) {
    const [key, newKey] = await Promise.all([passwordKey(email, old), passwordKey(email, next)]);
    return call<{ ok: true; signedOut: number }>("/cloud/password", { token, body: { key, newKey } });
  },
  invite: (token: string) => call<{ code: string; until: number }>("/cloud/invite", { token, body: {} }),
  revokeInvites: (token: string) => call<{ ok: true }>("/cloud/invite/revoke", { token, body: {} }),
  members: (token: string) => call<{ members: CloudMember[] }>("/cloud/members", { token }),
  removeMember: (token: string, id: string) => call<{ people: number }>(`/cloud/members/${encodeURIComponent(id)}/remove`, { token, body: {} }),
  join: (token: string, code: string) => call<{ home: string; people: number }>("/cloud/join", { token, body: { code } }),
  leave: (token: string) => call<{ home: string; people: number }>("/cloud/leave", { token, body: {} }),
  /** Phone alerts (src/data/push.ts). */
  pushKey: () => call<{ key: string }>("/cloud/push/key"),
  pushOn: (token: string, subscription: PushSubscriptionJSON, seen: string[]) => call<{ ok: true }>("/cloud/push", { token, body: { subscription, seen } }),
  pushOff: (token: string) => call<{ ok: true }>("/cloud/push", { token, method: "DELETE" }),
  /** Quick-add keys, for an iPhone Shortcut or the Android widget (src/quickAdd.ts). */
  quickKeys: (token: string) => call<{ keys: QuickKeyInfo[] }>("/cloud/quick/keys", { token }),
  newQuickKey: (token: string, name: string) => call<{ id: string; key: string }>("/cloud/quick/keys", { token, body: { name, zone: phoneZone() } }),
  dropQuickKey: (token: string, id: string) => call<{ ok: true }>(`/cloud/quick/keys/${encodeURIComponent(id)}`, { token, method: "DELETE" }),
  async deleteAccount(token: string, email: string, password: string) {
    return call<{ deleted: true }>("/cloud/delete", { token, body: { key: await passwordKey(email, password) } });
  },
};

/** A phone's quick-add key, as listed: never the key itself, which is shown once when made. */
export interface QuickKeyInfo {
  id: string;
  name: string;
  zone: string;
  created: number;
  used?: number;
}

/** Where a phone sends what it heard (POST, with its key). */
export const quickUrl = () => `${serviceUrl()}/cloud/quick`;

/** This device's time zone, which a quick-add key reads "tomorrow" and "at 3" in. */
export const phoneZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "Australia/Melbourne";

/** The sync connection for a signed-in device. */
export function cloudTarget(token: string): LinkTarget {
  const url = new URL(`${serviceUrl()}/cloud/sync`);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  return {
    url: url.toString(),
    protocols: ["lifeboard", token],
    allowed: () =>
      cloudApi.me(token).then(
        () => true,
        (e) => !(e instanceof CloudError && e.status === 401),
      ),
  };
}

/** XXXX-XXXX from a code however it was typed, or from a pasted invite link. */
export function homeCodeFrom(text: string): string {
  const m = /#home=([0-9A-Za-z-]+)/.exec(text);
  const c = (m ? m[1] : text).replace(/[^0-9A-Za-z]/g, "").toUpperCase();
  return c.length === 8 ? `${c.slice(0, 4)}-${c.slice(4)}` : c;
}

/** `#home=<code>` in an address: someone was invited to share a home. */
export function homeFromHash(hash: string): string | null {
  const m = /^#home=([0-9A-Za-z-]{8,9})$/.exec(hash);
  return m ? homeCodeFrom(m[1]) : null;
}

export function homeInviteLink(code: string, base = publicAppUrl()): string | null {
  return base ? `${base}#home=${homeCodeFrom(code)}` : null;
}
