import { useCallback, useEffect, useMemo, useState } from "react";
import type { AppState, CalEvent } from "./data/types";
import { formatTime } from "./data/dates";
import { aheadLine, details, dismissKey, headline, reviewDay, reviewDue, weekReview, weekdayName, type WeekReview } from "./data/review";

/** How long the hallway display's panel stays before fading back to the normal card. */
export const HALL_WEEK_MS = 60_000;
const FADE_MS = 900;

const dismissed = (key: string) => {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
};

/**
 * "Your week" on Sunday evening and Monday morning, once per device per week. `shown` is false
 * while something else has the screen (a sheet, the voice panel, quiet hours).
 */
export function useWeekCard(state: AppState, now: Date, shown: boolean): { review: WeekReview | null; dismiss: () => void } {
  const day = reviewDay(now);
  const key = dismissKey(day);
  const [gone, setGone] = useState<string[]>([]);
  const due = shown && reviewDue(now) && !gone.includes(key) && !dismissed(key);
  // the minute is enough: the review only changes when something is ticked
  const minute = Math.floor(now.getTime() / 60_000);
  const review = useMemo(() => (due ? weekReview(state, now.getTime(), day) : null), [due, state, minute, day]); // eslint-disable-line react-hooks/exhaustive-deps
  const dismiss = useCallback(() => {
    try {
      localStorage.setItem(key, "1");
    } catch {
      /* private browsing: it stays put until the page is reloaded */
    }
    setGone((g) => [...g, key]);
  }, [key]);
  return { review, dismiss };
}

/** A calendar event as a short "on Tuesday at 3pm". */
export const eventWhen = (clock: "12" | "24") => (e: CalEvent) => `on ${weekdayName(e.date)}${e.start ? ` at ${formatTime(e.start, clock)}` : ""}`;

/** The review in words: used by the card (short) and the sheet (everything). */
export function WeekBody({ review, clock, full = false }: { review: WeekReview; clock: "12" | "24"; full?: boolean }) {
  const lines = details(review);
  const ahead = aheadLine(review, eventWhen(clock));
  return (
    <div className="week-body">
      <p className="week-head">{headline(review)}</p>
      {lines.length > 0 && (
        <ul className="week-lines">
          {(full ? lines : lines.slice(0, 2)).map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      )}
      {full && review.notable.length > 0 && (
        <>
          <p className="week-label">Some of what got done</p>
          <ul className="week-notable">
            {review.notable.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </>
      )}
      {full && ahead && <p className="week-ahead">{ahead}</p>}
    </div>
  );
}

/** The content of the "Your week" sheet. */
export function WeekSheet({ state, now, day, clock }: { state: AppState; now: Date; day: string; clock: "12" | "24" }) {
  const review = useMemo(() => weekReview(state, now.getTime(), day), [state, Math.floor(now.getTime() / 60_000), day]); // eslint-disable-line react-hooks/exhaustive-deps
  const range = `${new Date(review.monday + "T12:00").toLocaleDateString(undefined, { day: "numeric", month: "short" })} to ${new Date(review.sunday + "T12:00").toLocaleDateString(undefined, { day: "numeric", month: "short" })}`;
  return (
    <div className="week-sheet">
      <p className="week-range">{review.inProgress ? "This week so far" : "This week"} · {range}</p>
      <WeekBody review={review} clock={clock} full />
    </div>
  );
}

/** On a laptop or tablet: a card beside the flat. */
export function WeekCard({ review, clock, onOpen, onDismiss }: { review: WeekReview; clock: "12" | "24"; onOpen: () => void; onDismiss: () => void }) {
  return (
    <section className="week-card" aria-label="Your week">
      <p className="week-kicker">Your week</p>
      <WeekBody review={review} clock={clock} />
      <div className="week-actions">
        <button type="button" className="btn small" onClick={onOpen}>
          See the week
        </button>
        <button type="button" className="btn small ghost" onClick={onDismiss}>
          Thanks
        </button>
      </div>
    </section>
  );
}

/** On a phone: a row at the top of the Today strip. */
export function WeekRow({ review, onOpen, onDismiss }: { review: WeekReview; onOpen: () => void; onDismiss: () => void }) {
  return (
    <div className="week-row">
      <button type="button" className="week-row-main" onClick={onOpen}>
        <span className="daycard-key">Your week</span>
        <span className="week-row-text">{headline(review)}</span>
      </button>
      <button type="button" className="week-row-x" onClick={onDismiss} aria-label="Dismiss your week">
        ×
      </button>
    </div>
  );
}

/** On the hallway display: a calm panel that fades back to the card after a minute, or when touched. */
export function WeekHall({ review, clock, onDismiss }: { review: WeekReview; clock: "12" | "24"; onDismiss: () => void }) {
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setLeaving(true), HALL_WEEK_MS);
    return () => window.clearTimeout(t);
  }, []);
  useEffect(() => {
    if (!leaving) return;
    const t = window.setTimeout(onDismiss, FADE_MS);
    return () => window.clearTimeout(t);
  }, [leaving, onDismiss]);
  return (
    <div
      className={`week-hall${leaving ? " is-leaving" : ""}`}
      role="button"
      tabIndex={0}
      onClick={() => setLeaving(true)}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " " || e.key === "Escape") && setLeaving(true)}
      aria-label="Your week. Tap to close."
    >
      <p className="week-kicker">Your week</p>
      <WeekBody review={review} clock={clock} full />
    </div>
  );
}
