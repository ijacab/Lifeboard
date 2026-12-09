import type { FlatRow, HoodRow, Store } from "./service";
import type { Special } from "./specials";

/** The store in memory, for the tests. */
export class MemoryStore implements Store {
  flats = new Map<string, FlatRow>();
  hoods = new Map<string, HoodRow>();
  links = new Set<string>();
  counts = new Map<string, { start: number; n: number }>();
  searches = new Map<string, { slot: string; items: Special[] }>();

  private key = (code: string, flat: string) => `${code}|${flat}`;

  async getFlat(id: string) {
    return this.flats.get(id) ?? null;
  }
  async putFlat(row: FlatRow) {
    this.flats.set(row.id, { ...row });
  }
  async deleteFlat(id: string) {
    this.flats.delete(id);
    for (const k of [...this.links]) if (k.endsWith(`|${id}`)) this.links.delete(k);
  }
  async getHood(code: string) {
    return this.hoods.get(code) ?? null;
  }
  async putHood(row: HoodRow) {
    this.hoods.set(row.code, { ...row });
  }
  async deleteHood(code: string) {
    this.hoods.delete(code);
    for (const k of [...this.links]) if (k.startsWith(`${code}|`)) this.links.delete(k);
  }
  async members(code: string) {
    return [...this.links].filter((k) => k.startsWith(`${code}|`)).map((k) => this.flats.get(k.split("|")[1])!).filter(Boolean);
  }
  async hoodsOf(flat: string) {
    return [...this.links].filter((k) => k.endsWith(`|${flat}`)).map((k) => k.split("|")[0]);
  }
  async join(code: string, flat: string) {
    this.links.add(this.key(code, flat));
  }
  async leave(code: string, flat: string) {
    this.links.delete(this.key(code, flat));
  }
  async hit(key: string, windowMs: number, limit: number, now: number) {
    const c = this.counts.get(key);
    if (!c || now - c.start >= windowMs) {
      this.counts.set(key, { start: now, n: 1 });
      return true;
    }
    c.n++;
    return c.n <= limit;
  }
  async getSearch(key: string) {
    return this.searches.get(key) ?? null;
  }
  async putSearch(key: string, slot: string, items: Special[]) {
    this.searches.set(key, { slot, items });
  }
}
