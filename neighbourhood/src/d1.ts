import type { FlatRow, HoodRow, Store } from "./service";
import type { Special } from "./specials";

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
}

const flat = (r: FlatSql): FlatRow => ({ id: r.id, secretHash: r.secret_hash, name: r.name, owned: JSON.parse(r.owned_json), level: r.level, updated: r.updated_day });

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
        `INSERT INTO flats (id, secret_hash, name, owned_json, level, updated_day) VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET name = excluded.name, owned_json = excluded.owned_json, level = excluded.level, updated_day = excluded.updated_day`,
      )
      .bind(f.id, f.secretHash, f.name, JSON.stringify(f.owned), f.level, f.updated)
      .run();
  }
  async deleteFlat(id: string) {
    await this.db.batch([this.db.prepare("DELETE FROM members WHERE flat_id = ?").bind(id), this.db.prepare("DELETE FROM flats WHERE id = ?").bind(id)]);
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
}
