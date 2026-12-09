/**
 * Coles specials, for the app's watch list. The app sends the words it's watching for and a
 * postcode, never who's asking; each is searched on Coles through ReefAPI (a paid data service,
 * whose key only this service holds) and only the products on special come back.
 *
 * Searches cost credits, so each word is searched at most twice a catalogue week, Wednesday and
 * Saturday morning in Melbourne, and the answer is kept for everyone who asks for it.
 */

/** One product on special. */
export interface Special {
  id: string;
  /** Brand and name, "Rokeby Farms Protein Smoothie Chocolate". */
  name: string;
  size: string | null;
  price: number;
  /** The usual price, when Coles shows one. */
  was: number | null;
  save: number | null;
  /** Coles's own words for it: "1/2 Price", "2 for $9.40", "40% Off". */
  offer: string | null;
  url: string | null;
}

export const REEF_SEARCH = "https://api.reefapi.com/coles/v1/search";

const ZONE = "Australia/Melbourne";
const parts = new Intl.DateTimeFormat("en-AU", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23", weekday: "short" });
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Melbourne's date (as a UTC midnight), weekday and hour at `now`. */
function local(now: number): { date: number; weekday: number; hour: number } {
  const p = Object.fromEntries(parts.formatToParts(new Date(now)).map((x) => [x.type, x.value]));
  return { date: Date.UTC(+p.year, +p.month - 1, +p.day), weekday: WEEKDAYS.indexOf(p.weekday), hour: +p.hour };
}

const iso = (utcMidnight: number) => new Date(utcMidnight).toISOString().slice(0, 10);

/**
 * Which check `now` falls in. Coles's catalogue week starts on Wednesday; checks start at 6am
 * Melbourne time on Wednesday and Saturday. `week` is that Wednesday, `slot` the latest check.
 */
export function checkSlot(now: number): { week: string; slot: string } {
  const { date, weekday, hour } = local(now);
  let slot = "";
  let week = "";
  for (let back = 0; back <= 7 && !week; back++) {
    const wd = (weekday - back + 7) % 7;
    if (back === 0 && hour < 6) continue;
    if (wd !== 3 && wd !== 6) continue;
    const day = iso(date - back * 86_400_000);
    if (!slot) slot = day;
    if (wd === 3) week = day;
  }
  return { week, slot };
}

/** A word to watch for, as it's searched: one plain line, lower case. "" if it won't do. */
export function cleanTerm(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const t = raw
    .replace(/[^\p{L}\p{N}&'%. -]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
    .slice(0, 60)
    .trim();
  return t.length >= 2 ? t : "";
}

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim().slice(0, 200) : null);

/** "2 for $8.00": a multi-buy deal, when the product has one that's cheaper than buying one. */
function multiBuy(r: Record<string, unknown>, price: number): { text: string; each: number } | null {
  const said = str(r.multi_buy_offer);
  const mb = r.multi_buy && typeof r.multi_buy === "object" ? (r.multi_buy as Record<string, unknown>) : null;
  const q = mb ? num(mb.min_quantity) : null;
  const each = mb ? num(mb.unit_price) : null;
  if (q !== null && q > 1 && each !== null && each > 0 && each < price) return { text: said ?? `${q} for $${(q * each).toFixed(2)}`, each };
  const m = said?.match(/^(\d+)\s*for\s*\$(\d+(?:\.\d+)?)/i);
  if (m && +m[1] > 1 && +m[2] / +m[1] < price) return { text: said!, each: +m[2] / +m[1] };
  return null;
}

/** The products on special in a ReefAPI search answer. */
export function specialsIn(answer: unknown): Special[] {
  const results = (answer as { data?: { results?: unknown } } | null)?.data?.results;
  if (!Array.isArray(results)) throw new Error("ReefAPI's answer had no results");
  const out: Special[] = [];
  for (const r of results as Record<string, unknown>[]) {
    if (!r || typeof r !== "object" || r.sponsored === true) continue;
    const price = num(r.price);
    const id = str(r.product_id);
    const name = str(r.title) ?? str(r.name);
    if (price === null || !id || !name) continue;
    // on special only with something to show for it: a was-price, half price, a multi-buy, or
    // Coles's own words for the deal (a bare "special" flag alone is often the usual price)
    const was = num(r.original_price);
    const half = r.half_price === true;
    const described = str(r.price_description);
    const multi = multiBuy(r, price);
    if (was === null && !half && !multi && !described) continue;
    const url = str(r.url);
    out.push({
      id,
      name,
      size: str(r.size),
      price,
      was,
      save: num(r.save_amount) ?? (multi ? Math.round((price - multi.each) * 100) / 100 : null),
      offer: described ?? (half ? "1/2 Price" : multi ? multi.text : null),
      url: url && url.startsWith("https://www.coles.com.au/") ? url : null,
    });
  }
  return out;
}

/** Searches Coles for `term` near `postcode`; only what's on special. Throws when it can't. */
export async function searchSpecials(term: string, postcode: string, key: string, fetcher: typeof fetch = fetch): Promise<Special[]> {
  const res = await fetcher(REEF_SEARCH, {
    method: "POST",
    headers: { "x-api-key": key, "content-type": "application/json" },
    body: JSON.stringify({ query: term, postcode }),
  });
  if (!res.ok) throw new Error(`ReefAPI said ${res.status}`);
  const answer = (await res.json()) as { ok?: boolean };
  if (answer.ok === false) throw new Error("ReefAPI couldn't search Coles");
  return specialsIn(answer);
}
