/**
 * How someone's avatar looks: a skin tone, hair colour and style, and the colour of their top.
 * Each is a pick from a short list, so it's a handful of small numbers, safe to share with
 * neighbours (it's chosen, like the flat's name, and says nothing else about anyone).
 */

export const SKINS = ["#F6D3B8", "#F0C3A0", "#DDA57E", "#C08A66", "#93633F", "#6B4630"] as const;
export const HAIRS = ["#3B2A2E", "#1F1719", "#7A4A2E", "#C98A45", "#E6C877", "#A9A2A6", "#C86F86"] as const;
export const STYLES = ["bun", "curls", "bob", "short"] as const;
export const TOPS = ["#5B6FA6", "#E7AE48", "#C8735B", "#7FA07A", "#B88AB8", "#4F8C94", "#E8DFD0", "#3E3A48"] as const;

export type HairStyle = (typeof STYLES)[number];

export interface Look {
  skin: number;
  hair: number;
  style: number;
  top: number;
}

export const DEFAULT_LOOK: Look = { skin: 1, hair: 0, style: 0, top: 0 };

/** The names the picker shows. */
export const STYLE_NAMES: Record<HairStyle, string> = { bun: "Bun", curls: "Curls", bob: "Bob", short: "Short" };

const pick = (raw: unknown, n: number) => (typeof raw === "number" && Number.isInteger(raw) && raw >= 0 && raw < n ? raw : null);

/** A look from anywhere (storage, another device, the service), or null if any part of it isn't one of ours. */
export function cleanLook(raw: unknown): Look | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const skin = pick(r.skin, SKINS.length);
  const hair = pick(r.hair, HAIRS.length);
  const style = pick(r.style, STYLES.length);
  const top = pick(r.top, TOPS.length);
  return skin === null || hair === null || style === null || top === null ? null : { skin, hair, style, top };
}

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** A look for someone who hasn't chosen one (a neighbour on an older app): always the same for the same flat. */
export function lookFor(id: string): Look {
  const h = hash(id);
  return { skin: h % SKINS.length, hair: (h >>> 4) % 5, style: (h >>> 8) % STYLES.length, top: (h >>> 12) % TOPS.length };
}

/** The colours to draw a look with. */
export function lookColours(look: Look) {
  const darker = (hex: string, by: number) => {
    const n = parseInt(hex.slice(1), 16);
    const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v * (1 - by)));
    return `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
  };
  const top = TOPS[look.top] ?? TOPS[0];
  return {
    skin: SKINS[look.skin] ?? SKINS[1],
    hair: HAIRS[look.hair] ?? HAIRS[0],
    style: STYLES[look.style] ?? "bun",
    top,
    topDark: darker(top, 0.16),
  };
}
