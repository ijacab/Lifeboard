import type { Glance as Facts } from "./scene/types";

/**
 * The hallway display's glance panel: the time, the date, the next plan, what's left to do and the
 * weather, large enough to read from a few steps away.
 */
export function Glance({ time, facts, sky }: { time: string; facts: Facts; sky: string }) {
  const { todayLabel: d, nextEvent, openTasks, temp } = facts;
  return (
    <section className="glance" aria-label="At a glance">
      <p className="glance-time">
        <time>{time}</time>
      </p>
      <p className="glance-date">
        {d.weekday}, {d.day} {d.month.charAt(0) + d.month.slice(1).toLowerCase()}
      </p>
      <ul className="glance-facts">
        <li>
          <span className="glance-label">Next</span>
          {nextEvent ? (
            <span>
              {nextEvent.title} <em>{nextEvent.when}</em>
            </span>
          ) : (
            <span>Nothing planned</span>
          )}
        </li>
        <li>
          <span className="glance-label">To do</span>
          <span>{openTasks === 0 ? "All done" : `${openTasks} ${openTasks === 1 ? "thing" : "things"}`}</span>
        </li>
        {temp && (
          <li>
            <span className="glance-label">Outside</span>
            <span>
              {temp} · {sky.toLowerCase()}
            </span>
          </li>
        )}
      </ul>
    </section>
  );
}
