import { forwardRef, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Glance as Facts } from "./scene/types";
import { GLANCE_TASKS } from "./scene/glance";
import { SKY_WORDS, type Sky } from "./data/weather";
import { SkyIcon } from "./sheets/icons";

/** How long a ticked row stays, struck through, before it leaves the list. A second tap in that time undoes it. */
const LEAVE_MS = 900;

interface Props {
  time: string;
  facts: Facts;
  sky: Sky;
  night: boolean;
  onTick: (id: string) => void;
  onCheer: () => void;
  onMore: () => void;
}

/**
 * The glance panel: the time, the date, the weather, the next plan and the tasks most worth doing,
 * on a paper card large enough to read from a few steps away and to tick things off with a finger.
 */
export const Glance = forwardRef<HTMLElement, Props>(function Glance({ time, facts, sky, night, onTick, onCheer, onMore }, ref) {
  const { todayLabel: d, nextEvent, tasks, temp } = facts;
  const [leaving, setLeaving] = useState<Record<string, number>>({});
  const timers = useRef(leaving);
  timers.current = leaving;
  // the latest handler, for ticks still pending when the card goes away
  const latestTick = useRef(onTick);
  latestTick.current = onTick;

  // a ticked task is only marked done once its row has gone; whatever is still pending is done on the way out
  useEffect(
    () => () => {
      for (const [id, t] of Object.entries(timers.current)) {
        window.clearTimeout(t);
        latestTick.current(id);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const tick = (id: string) => {
    const pending = leaving[id];
    if (pending) {
      window.clearTimeout(pending);
      setLeaving(({ [id]: _, ...rest }) => rest);
      return;
    }
    onCheer();
    const t = window.setTimeout(() => {
      setLeaving(({ [id]: _, ...rest }) => rest);
      latestTick.current(id);
    }, LEAVE_MS);
    setLeaving((l) => ({ ...l, [id]: t }));
  };

  // as many rows as the card has room for, so "N more" always tells the truth
  const card = useRef<HTMLElement | null>(null);
  const [fit, setFit] = useState(GLANCE_TASKS);
  useEffect(() => {
    const grow = () => setFit(GLANCE_TASKS);
    window.addEventListener("resize", grow);
    return () => window.removeEventListener("resize", grow);
  }, []);
  useLayoutEffect(() => setFit(GLANCE_TASKS), [tasks.length]);
  useLayoutEffect(() => {
    const el = card.current;
    if (el && fit > 1 && el.scrollHeight > el.clientHeight + 1) setFit(fit - 1);
  });
  // "1 more" would take the same room as the task itself, so show it instead
  const shown = tasks.length === fit + 1 && fit === GLANCE_TASKS ? tasks : tasks.slice(0, fit);
  const more = tasks.length - shown.length;
  const month = d.month.charAt(0) + d.month.slice(1).toLowerCase();

  return (
    <section
      ref={(el) => {
        card.current = el;
        if (typeof ref === "function") ref(el);
        else if (ref) ref.current = el;
      }}
      className="glance"
      aria-label="At a glance"
    >
      <div className="glance-head">
        <p className="glance-time">
          <time>{time}</time>
        </p>
        <p className="glance-date">
          {d.weekday}, {d.day} {month}
        </p>
        {temp && (
          <p className="glance-weather">
            <SkyIcon sky={sky} size={30} night={night} />
            <span className="glance-temp">{temp}</span>
            <span className="glance-sky">{SKY_WORDS[sky]}</span>
          </p>
        )}
        <div className="glance-next">
          <p className="glance-label">Next</p>
          {nextEvent ? (
            <p className="glance-event">
              <span className="glance-event-title">{nextEvent.title}</span>
              <span className="glance-event-when">{nextEvent.when}</span>
            </p>
          ) : (
            <p className="glance-event quiet">Nothing planned</p>
          )}
        </div>
      </div>

      <div className="glance-todo">
        <p className="glance-label">
          To do{tasks.length > 0 && <span className="glance-count">{tasks.length}</span>}
        </p>
        {shown.length === 0 ? (
          <p className="glance-clear">
            <span className="glance-clear-tick" aria-hidden="true" />
            All done. Nice.
          </p>
        ) : (
          <ul className="glance-tasks">
            {shown.map((t) => {
              const gone = t.id in leaving;
              return (
                <li key={t.id} className={gone ? "is-leaving" : undefined}>
                  <button type="button" className="glance-tick" role="checkbox" aria-checked={gone} onClick={() => tick(t.id)}>
                    <span className="tick-ring" aria-hidden="true" />
                    <span className="glance-task-title">{t.title}</span>
                  </button>
                  {t.due && <span className={`glance-due ${t.tone}`}>{t.due}</span>}
                </li>
              );
            })}
          </ul>
        )}
        {more > 0 && (
          <button type="button" className="glance-more" onClick={onMore}>
            {more} more in the study
          </button>
        )}
      </div>
    </section>
  );
});
