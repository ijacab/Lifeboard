import { useRef, type KeyboardEvent } from "react";
import { useAppState } from "../data/store";
import { CalendarSheet } from "./CalendarSheet";
import { ShoppingSheet } from "./ShoppingSheet";
import type { SpecialsView } from "./Specials";

export type KitchenTab = "calendar" | "shopping";

/** The kitchen holds the calendar and the shopping list, a tab each. */
export function KitchenSheet({ now, tab, onTab, specials }: { now: Date; tab: KitchenTab; onTab: (t: KitchenTab) => void; specials: SpecialsView }) {
  const { shopping } = useAppState();
  const left = shopping.filter((i) => !i.got).length;
  const refs = useRef<Record<KitchenTab, HTMLButtonElement | null>>({ calendar: null, shopping: null });
  const tabs: { id: KitchenTab; label: string; count?: number }[] = [
    { id: "calendar", label: "Calendar" },
    { id: "shopping", label: "Shopping", count: left || undefined },
  ];
  const key = (e: KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const next = tab === "calendar" ? "shopping" : "calendar";
    onTab(next);
    refs.current[next]?.focus();
  };
  return (
    <>
      <div className="tabs" role="tablist" aria-label="Kitchen" onKeyDown={key}>
        {tabs.map((t) => (
          <button
            key={t.id}
            ref={(el) => {
              refs.current[t.id] = el;
            }}
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => onTab(t.id)}
          >
            {t.label}
            {t.count !== undefined && <span className="count">{t.count}</span>}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === "calendar" ? <CalendarSheet now={now} /> : <ShoppingSheet specials={specials} />}
      </div>
    </>
  );
}
