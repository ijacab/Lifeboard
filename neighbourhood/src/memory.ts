import type { FlatRow, GestureRow, HoodRow, Store } from "./service";
import type { Special } from "./specials";
import type { AccountRow, SessionRow } from "./cloud";

/** The store in memory, for the tests. */
export class MemoryStore implements Store {
  flats = new Map<string, FlatRow>();
  hoods = new Map<string, HoodRow>();
  links = new Set<string>();
  counts = new Map<string, { start: number; n: number }>();
  searches = new Map<string, { slot: string; items: Special[] }>();
  accounts = new Map<string, AccountRow>();
  sessions = new Map<string, SessionRow>();
  invites = new Map<string, { home: string; until: number }>();

  gestures: GestureRow[] = [];

  private key = (code: string, flat: string) => `${code}|${flat}`;

  async getFlat(id: string) {
    return this.flats.get(id) ?? null;
  }
  async putFlat(row: FlatRow) {
    this.flats.set(row.id, { ...row });
  }
  async deleteFlat(id: string) {
    this.flats.delete(id);
    this.gestures = this.gestures.filter((g) => g.from !== id && g.to !== id);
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
  async addGesture(g: GestureRow) {
    this.gestures.push({ ...g });
  }
  async gesturesFrom(from: string, since: number) {
    return this.gestures.filter((g) => g.from === from && g.at >= since).sort((a, b) => b.at - a.at);
  }
  async gesturesTo(to: string, since: number, limit: number) {
    return this.gestures.filter((g) => g.to === to && g.at >= since).sort((a, b) => b.at - a.at).slice(0, limit);
  }
  async purgeGestures(before: number) {
    this.gestures = this.gestures.filter((g) => g.at >= before);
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
  async purgeRate(before: number) {
    for (const [k, c] of [...this.counts]) if (c.start < before) this.counts.delete(k);
  }
  async getSearch(key: string) {
    return this.searches.get(key) ?? null;
  }
  async putSearch(key: string, slot: string, items: Special[]) {
    this.searches.set(key, { slot, items });
  }

  async accountByMac(mac: string) {
    return [...this.accounts.values()].find((a) => a.emailMac === mac) ?? null;
  }
  async accountById(id: string) {
    return this.accounts.get(id) ?? null;
  }
  async putAccount(row: AccountRow) {
    this.accounts.set(row.id, { ...row });
  }
  async deleteAccount(id: string) {
    this.accounts.delete(id);
    for (const s of [...this.sessions.values()]) if (s.account === id) this.sessions.delete(s.id);
  }
  async accountsIn(home: string) {
    return [...this.accounts.values()].filter((a) => a.home === home).length;
  }
  async accountsOf(home: string) {
    return [...this.accounts.values()].filter((a) => a.home === home).sort((x, y) => x.created - y.created).map((a) => ({ ...a }));
  }
  async sessionByHash(hash: string) {
    return [...this.sessions.values()].find((s) => s.tokenHash === hash) ?? null;
  }
  async putSession(row: SessionRow) {
    this.sessions.set(row.id, { ...row });
  }
  async touchSession(id: string, now: number) {
    const s = this.sessions.get(id);
    if (s) s.seen = now;
  }
  async sessionsOf(account: string) {
    return [...this.sessions.values()].filter((s) => s.account === account).map((s) => ({ ...s }));
  }
  async deleteSession(id: string) {
    this.sessions.delete(id);
  }
  async putInvite(hash: string, home: string, until: number) {
    this.invites.set(hash, { home, until });
  }
  async inviteHome(hash: string, now: number) {
    const i = this.invites.get(hash);
    return i && i.until > now ? i.home : null;
  }
  async deleteInvites(home: string) {
    for (const [k, v] of [...this.invites]) if (v.home === home) this.invites.delete(k);
  }
}
