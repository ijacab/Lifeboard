/**
 * Keys made from the service's one secret, DATA_KEY (32 random bytes, kept as a Cloudflare
 * secret and never anywhere else), each for one job. A copy of the database alone, without the
 * secret, holds no readable lists and no email addresses, and can't be used to check guesses at
 * a password.
 */
const enc = new TextEncoder();

/** Bytes in an ordinary (not shared) buffer, as Web Crypto takes them. */
export type Bytes = Uint8Array<ArrayBuffer>;
const dec = new TextDecoder();

export interface Keys {
  /** AES-GCM: a home's saved lists. */
  state: CryptoKey;
  /** AES-GCM: an account's email address, kept so it can be shown back to its owner. */
  email: CryptoKey;
  /** HMAC: finds an account by email without keeping the address in the clear. */
  lookup: CryptoKey;
  /** HMAC: what a password is checked against. */
  password: CryptoKey;
}

export function b64(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function unb64(text: string): Bytes {
  const s = atob(text.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((text.length + 3) % 4));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

export const hex = (bytes: ArrayBuffer | Uint8Array) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");

export const random = (n: number): Bytes => crypto.getRandomValues(new Uint8Array(n));

/** A random id or token, URL-safe. */
export const randomId = (bytes = 16) => b64(random(bytes));

const made = new Map<string, Promise<Keys>>();

/** The keys, from DATA_KEY (base64 of 32 bytes). Made once per secret. */
export function keysFrom(secret: string): Promise<Keys> {
  let keys = made.get(secret);
  if (!keys) {
    keys = derive(secret);
    made.set(secret, keys);
  }
  return keys;
}

async function derive(secret: string): Promise<Keys> {
  const raw = unb64(secret.trim());
  if (raw.length < 32) throw new Error("DATA_KEY must be at least 32 random bytes, base64");
  const base = await crypto.subtle.importKey("raw", raw, "HKDF", false, ["deriveKey"]);
  const hkdf = (info: string) => ({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(32), info: enc.encode(`lifeboard/${info}`) });
  const aes = (info: string) => crypto.subtle.deriveKey(hkdf(info), base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  const mac = (info: string) => crypto.subtle.deriveKey(hkdf(info), base, { name: "HMAC", hash: "SHA-256", length: 256 }, false, ["sign"]);
  const [state, email, lookup, password] = await Promise.all([aes("state"), aes("email"), mac("lookup"), mac("password")]);
  return { state, email, lookup, password };
}

/**
 * Encrypt with AES-GCM: a fresh 12-byte nonce, then the ciphertext. `bound` is checked when
 * it's opened (a home's id, say), so a sealed value can't be moved to somewhere else.
 */
export async function seal(key: CryptoKey, plain: Bytes | string, bound: string): Promise<Bytes> {
  const iv = random(12);
  const data = typeof plain === "string" ? enc.encode(plain) : plain;
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: enc.encode(bound) }, key, data));
  const out = new Uint8Array(12 + ct.length);
  out.set(iv);
  out.set(ct, 12);
  return out;
}

export async function open(key: CryptoKey, sealed: Bytes, bound: string): Promise<Bytes> {
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: sealed.slice(0, 12), additionalData: enc.encode(bound) }, key, sealed.slice(12));
  return new Uint8Array(pt);
}

export const openText = async (key: CryptoKey, sealed: Bytes, bound: string) => dec.decode(await open(key, sealed, bound));

export async function mac(key: CryptoKey, ...parts: (string | Bytes)[]): Promise<string> {
  const chunks = parts.map((p) => (typeof p === "string" ? enc.encode(p) : p));
  const all = new Uint8Array(chunks.reduce((n, c) => n + c.length + 1, 0));
  let at = 0;
  for (const c of chunks) {
    all.set(c, at);
    at += c.length + 1; // a zero between parts, so ("ab","c") and ("a","bc") differ
  }
  return hex(await crypto.subtle.sign("HMAC", key, all));
}

export async function sha256(text: string): Promise<string> {
  return hex(await crypto.subtle.digest("SHA-256", enc.encode(text)));
}

/** Compare without stopping at the first difference. */
export function same(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
