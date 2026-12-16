import type { Sky } from "../data/weather";

const common = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };

export function CloseIcon() {
  return (
    <svg {...common}>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

export function TrashIcon() {
  return (
    <svg {...common} width={18} height={18}>
      <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
    </svg>
  );
}

export function PencilIcon() {
  return (
    <svg {...common} width={18} height={18}>
      <path d="M4 20h4L19 9l-4-4L4 16z" />
    </svg>
  );
}

export function CalendarIcon() {
  return (
    <svg {...common} width={16} height={16}>
      <rect x="4" y="5" width="16" height="15" rx="3" />
      <path d="M4 10h16M9 3v4M15 3v4" />
    </svg>
  );
}

/** Two arrows chasing round: a task that comes back. */
export function RepeatIcon({ size = 14 }: { size?: number }) {
  return (
    <svg {...common} width={size} height={size} strokeWidth={2.2}>
      <path d="M4 11V9a3 3 0 0 1 3-3h12M16 3l3 3-3 3" />
      <path d="M20 13v2a3 3 0 0 1-3 3H5M8 21l-3-3 3-3" />
    </svg>
  );
}

/** A shopping tote. */
/** A price tag, for specials. */
export function TagIcon({ size = 16 }: { size?: number }) {
  return (
    <svg {...common} width={size} height={size}>
      <path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z" />
      <circle cx="8" cy="8" r="1.5" />
    </svg>
  );
}

export function BagIcon({ size = 18 }: { size?: number }) {
  return (
    <svg {...common} width={size} height={size}>
      <path d="M5 8h14l-1.2 11.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8z" />
      <path d="M9 10V6.5a3 3 0 0 1 6 0V10" />
    </svg>
  );
}

export function PlusIcon() {
  return (
    <svg {...common} width={18} height={18} strokeWidth={2.4}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function ChevronIcon({ dir }: { dir: "left" | "right" }) {
  return (
    <svg {...common}>
      <path d={dir === "left" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} />
    </svg>
  );
}

/** Small weather pictures, drawn in the scene palette. */
/** A small weather picture. With `night`, the sun becomes a crescent moon. */
export function SkyIcon({ sky, size = 28, night = false }: { sky: Sky; size?: number; night?: boolean }) {
  const cloud = <path d="M7 18h10a4 4 0 0 0 0-8 5 5 0 0 0-9.6-1.4A3.6 3.6 0 0 0 7 18z" fill="#E6DDE9" stroke="#5B6478" strokeWidth={1.4} />;
  const sun = (cx: number, cy: number, r: number) =>
    night ? (
      <path
        d={`M${cx + r * 0.35},${cy - r} A${r},${r} 0 1 0 ${cx + r},${cy + r * 0.35} A${r * 0.8},${r * 0.8} 0 0 1 ${cx + r * 0.35},${cy - r} Z`}
        fill="#F3E6BE"
        stroke="#B9A36A"
        strokeWidth={1.2}
        strokeLinejoin="round"
      />
    ) : (
      <circle cx={cx} cy={cy} r={r} fill="#FFC86B" stroke="#C98A3A" strokeWidth={1.2} />
    );
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      {sky === "clear" && sun(12, 12, 5.5)}
      {sky === "partly" && (
        <>
          {sun(9, 9, 4.5)}
          {cloud}
        </>
      )}
      {sky !== "clear" && sky !== "partly" && cloud}
      {sky === "fog" && <path d="M4 21h16M6 23h12" stroke="#5B6478" strokeWidth={1.4} strokeLinecap="round" />}
      {(sky === "drizzle" || sky === "rain" || sky === "storm") && (
        <path d={sky === "drizzle" ? "M9 20l-1 2M15 20l-1 2" : "M8 20l-1.5 3M12 20l-1.5 3M16 20l-1.5 3"} stroke="#5F8C8A" strokeWidth={1.6} strokeLinecap="round" />
      )}
      {sky === "snow" && (
        <g fill="#9DB5D0">
          <circle cx={8} cy={21} r={1.2} />
          <circle cx={12.5} cy={22.5} r={1.2} />
          <circle cx={16.5} cy={21} r={1.2} />
        </g>
      )}
      {sky === "storm" && <path d="M13 13l-3 5h3l-2 4" stroke="#C98A3A" strokeWidth={1.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  );
}

/** The plain list view (what the toggle switches to from the house). */
export function ListIcon({ size = 20 }: { size?: number }) {
  return (
    <svg {...common} width={size} height={size}>
      <path d="M9 6h11M9 12h11M9 18h11" />
      <circle cx={4.5} cy={6} r={1.2} fill="currentColor" stroke="none" />
      <circle cx={4.5} cy={12} r={1.2} fill="currentColor" stroke="none" />
      <circle cx={4.5} cy={18} r={1.2} fill="currentColor" stroke="none" />
    </svg>
  );
}

/** The house (what the toggle switches back to from the list). */
export function HouseIcon({ size = 20 }: { size?: number }) {
  return (
    <svg {...common} width={size} height={size}>
      <path d="M3.5 11L12 4l8.5 7" />
      <path d="M5.5 9.5V20h13V9.5" />
      <path d="M10 20v-5.5h4V20" />
    </svg>
  );
}
