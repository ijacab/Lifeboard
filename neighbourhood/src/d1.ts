import { cleanLook, type Look } from "../../src/data/look";
import type { FlatRow, GestureRow, HoodRow, Store } from "./service";
import type { Special } from "./specials";
import type { AccountRow, SessionRow } from "./cloud";

/** As much of Cloudflare's D1 as this uses. */
export interface D1Database {
  prepare(sql: string): D1Statement;
  batch(statements: D1Statement[]): Promise<unknown>;
}
interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results: T[] }>;
  run(): Promise<unknown>;
}

interface FlatSql {
  id: string;
  secret_hash: string;
  name: string;
  owned_json: string;
  level: number;
  updated_day: string;
  look_json?: string;
}

interface AccountSql {
  id: string;
  email_mac: string;
  email_sealed: string;
  salt: string;
  verifier: string;
  home: string;
  created_at: number;
}
const account = (r: AccountSql): AccountRow => ({ id: r.id, emailMac: r.email_mac, emailSealed: r.email_sealed, salt: r.salt, verifier: r.verifier, home: r.home, created: r.created_at });

interface SessionSql {
  id: string;
  token_hash: string;
  account: string;
  name: string;
  created_at: number;
  seen_at: number;
}
const session = (r: SessionSql): SessionRow => ({ id: r.id, tokenHash: r.token_hash, account: r.account, name: r.name, created: r.created_at, seen: r.seen_at });

interface GestureSql {
  id: string;
  from_flat: string;
  to_flat: string;
  kind: string;
  at: number;
}
const gesture = (r: GestureSql): GestureRow => ({ id: r.id, from: r.from_flat, to: r.to_flat, kind: r.kind as GestureRow["kind"], at: r.at });

function lookOf(json: string | undefined): Look | null {
  try {
    return json ? cleanLook(JSON.parse(json)) : null;
  } catch {
    return null;
  }
}

const flat = (r: FlatSql): FlatRow => ({ id: r.id, secretHash: r.secret_hash, name: r.name, owned: JSON.parse(r.owned_json), level: r.level, updated: r.updated_day, look: lookOf(r.look_json) });

/** The store in Cloudflare D1 (SQLite). Tables are in ../migrations. */
export class D1Store implements Store {
  constructor(private readonly db: D1Database) {}

  async getFlat(id: string) {
    const r = await this.db.prepare("SELECT * FROM flats WHERE id = ?").bind(id).first<FlatSql>();
    return r ? flat(r) : null;
  }
  async putFlat(f: FlatRow) {
    await this.db
      .prepare(
        `INSERT INTO flats (id, secret_hash, name, owned_json, level, updated_day, look_json) VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET name = excluded.name, owned_json = excluded.owned_json, level = excluded.level, updated_day = excluded.updated_day, look_json = excluded.look_json`,
      )
      .bind(f.id, f.secretHash, f.name, JSON.stringify(f.owned), f.level, f.updated, f.look ? JSON.stringify(f.look) : "")
      .run();
  }
  async deleteFlat(id: string) {
    await this.db.batch([
      this.db.prepare("DELETE FROM members WHERE flat_id = ?").bind(id),
      this.db.prepare("DELETE FROM gestures WHERE from_flat = ? OR to_flat = ?").bind(id, id),
      this.db.prepare("DELETE FROM flats WHERE id = ?").bind(id),
    ]);
  }
  async getHood(code: string) {
    const r = await this.db.prepare("SELECT code, name, created_at FROM hoods WHERE code = ?").bind(code).first<{ code: string; name: string; created_at: number }>();
    return r ? ({ code: r.code, name: r.name, created: r.created_at } satisfies HoodRow) : null;
  }
  async putHood(h: HoodRow) {
    await this.db.prepare("INSERT INTO hoods (code, name, created_at) VALUES (?, ?, ?)").bind(h.code, h.name, h.created).run();
  }
  async deleteHood(code: string) {
    await this.db.batch([this.db.prepare("DELETE FROM members WHERE code = ?").bind(code), this.db.prepare("DELETE FROM hoods WHERE code = ?").bind(code)]);
  }
  async members(code: string) {
    const { results } = await this.db
      .prepare("SELECT f.* FROM members m JOIN flats f ON f.id = m.flat_id WHERE m.code = ? ORDER BY f.updated_day DESC, f.id")
      .bind(code)
      .all<FlatSql>();
    return results.map(flat);
  }
  async hoodsOf(flatId: string) {
    const { results } = await this.db.prepare("SELECT code FROM members WHERE flat_id = ?").bind(flatId).all<{ code: string }>();
    return results.map((r) => r.code);
  }
  async join(code: string, flatId: string) {
    await this.db.prepare("INSERT OR IGNORE INTO members (code, flat_id) VALUES (?, ?)").bind(code, flatId).run();
  }
  async leave(code: string, flatId: string) {
    await this.db.prepare("DELETE FROM members WHERE code = ? AND flat_id = ?").bind(code, flatId).run();
  }
  async addGesture(g: GestureRow) {
    await this.db.prepare("INSERT INTO gestures (id, from_flat, to_flat, kind, at) VALUES (?, ?, ?, ?, ?)").bind(g.id, g.from, g.to, g.kind, g.at).run();
  }
  async gesturesFrom(from: string, since: number) {
    const { results } = await this.db.prepare("SELECT * FROM gestures WHERE from_flat = ? AND at >= ? ORDER BY at DESC").bind(from, since).all<GestureSql>();
    return results.map(gesture);
  }
  async gesturesTo(to: string, since: number, limit: number) {
    const { results } = await this.db.prepare("SELECT * FROM gestures WHERE to_flat = ? AND at >= ? ORDER BY at DESC LIMIT ?").bind(to, since, limit).all<GestureSql>();
    return results.map(gesture);
  }
  async purgeGestures(before: number) {
    await this.db.prepare("DELETE FROM gestures WHERE at < ?").bind(before).run();
  }
  async hit(key: string, windowMs: number, limit: number, now: number) {
    const start = now - (now % windowMs);
    const r = await this.db
      .prepare(
        `INSERT INTO rate (key, window_start, n) VALUES (?, ?, 1)
         ON CONFLICT(key) DO UPDATE SET n = CASE WHEN rate.window_start = excluded.window_start THEN rate.n + 1 ELSE 1 END,
                                        window_start = excluded.window_start
         RETURNING n`,
      )
      .bind(key, start)
      .first<{ n: number }>();
    return (r?.n ?? 1) <= limit;
  }
  async purgeRate(before: number) {
    await this.db.prepare("DELETE FROM rate WHERE window_start < ?").bind(before).run();
  }
  async getSearch(key: string) {
    const r = await this.db.prepare("SELECT slot, items_json FROM searches WHERE key = ?").bind(key).first<{ slot: string; items_json: string }>();
    return r ? { slot: r.slot, items: JSON.parse(r.items_json) as Special[] } : null;
  }
  async putSearch(key: string, slot: string, items: Special[]) {
    await this.db
      .prepare("INSERT INTO searches (key, slot, items_json) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET slot = excluded.slot, items_json = excluded.items_json")
      .bind(key, slot, JSON.stringify(items))
      .run();
  }

  async accountByMac(mac: string) {
    const r = await this.db.prepare("SELECT * FROM accounts WHERE email_mac = ?").bind(mac).first<AccountSql>();
    return r ? account(r) : null;
  }
  async accountById(id: string) {
    const r = await this.db.prepare("SELECT * FROM accounts WHERE id = ?").bind(id).first<AccountSql>();
    return r ? account(r) : null;
  }
  async putAccount(a: AccountRow) {
    await this.db
      .prepare(
        `INSERT INTO accounts (id, email_mac, email_sealed, salt, verifier, home, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET salt = excluded.salt, verifier = excluded.verifier, home = excluded.home`,
      )
      .bind(a.id, a.emailMac, a.emailSealed, a.salt, a.verifier, a.home, a.created)
      .run();
  }
  async deleteAccount(id: string) {
    await this.db.batch([this.db.prepare("DELETE FROM sessions WHERE account = ?").bind(id), this.db.prepare("DELETE FROM accounts WHERE id = ?").bind(id)]);
  }
  async accountsIn(home: string) {
    const r = await this.db.prepare("SELECT COUNT(*) AS n FROM accounts WHERE home = ?").bind(home).first<{ n: number }>();
    return r?.n ?? 0;
  }
  async accountsOf(home: string) {
    const { results } = await this.db.prepare("SELECT * FROM accounts WHERE home = ? ORDER BY created_at, id").bind(home).all<AccountSql>();
    return results.map(account);
  }
  async sessionByHash(hash: string) {
    const r = await this.db.prepare("SELECT * FROM sessions WHERE token_hash = ?").bind(hash).first<SessionSql>();
    return r ? session(r) : null;
  }
  async putSession(s: SessionRow) {
    await this.db
      .prepare("INSERT INTO sessions (id, token_hash, account, name, created_at, seen_at) VALUES (?, ?, ?, ?, ?, ?)")
      .bind(s.id, s.tokenHash, s.account, s.name, s.created, s.seen)
      .run();
  }
  async touchSession(id: string, now: number) {
    await this.db.prepare("UPDATE sessions SET seen_at = ? WHERE id = ?").bind(now, id).run();
  }
  async sessionsOf(accountId: string) {
    const { results } = await this.db.prepare("SELECT * FROM sessions WHERE account = ?").bind(accountId).all<SessionSql>();
    return results.map(session);
  }
  async deleteSession(id: string) {
    await this.db.prepare("DELETE FROM sessions WHERE id = ?").bind(id).run();
  }
  async putInvite(hash: string, home: string, until: number) {
    await this.db.prepare("INSERT INTO home_invites (code_hash, home, until) VALUES (?, ?, ?)").bind(hash, home, until).run();
  }
  async inviteHome(hash: string, now: number) {
    const r = await this.db.prepare("SELECT home FROM home_invites WHERE code_hash = ? AND until > ?").bind(hash, now).first<{ home: string }>();
    return r?.home ?? null;
  }
  async deleteInvites(home: string) {
    await this.db.prepare("DELETE FROM home_invites WHERE home = ?").bind(home).run();
  }
}
