/**
 * What the card shows where there's nothing to show: a tick for nothing to do, a calendar with a
 * tick for nothing planned, a bag with a tick for nothing to buy. Icons rather than words, so the
 * card reads at a glance; the words are still there for screen readers and on hover.
 */
const LABEL = { tasks: "All clear", plans: "Nothing planned", shopping: "Nothing to buy" } as const;

export function ClearIcon({ kind, size = 22, label }: { kind: keyof typeof LABEL; size?: number; label?: string }) {
  const text = label ?? LABEL[kind];
  return (
    <span className={`clear-icon clear-${kind}`} role="img" aria-label={text} title={text}>
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        {kind === "tasks" && (
          <>
            <circle cx={12} cy={12} r={11} fill="currentColor" />
            <path d="M7 12.4l3.2 3.2L17.2 8.6" fill="none" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
        {kind === "plans" && (
          <>
            <rect x={3} y={4.5} width={18} height={16.5} rx={3} fill="none" stroke="currentColor" strokeWidth={1.9} />
            <path d="M3 9.5h18M8 2.5v4M16 2.5v4" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" />
            <path d="M8.6 15l2.3 2.3 4.6-4.6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
        {kind === "shopping" && (
          <>
            <path d="M5 8h14l-1.2 12.2a1.6 1.6 0 0 1-1.6 1.3H7.8a1.6 1.6 0 0 1-1.6-1.3z" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinejoin="round" />
            <path d="M9 8V6.5a3 3 0 0 1 6 0V8" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" />
            <path d="M9.2 14.6l2 2 3.8-3.8" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
      </svg>
    </span>
  );
}
