/**
 * The plain view: everything on one scrolling page, with no house. For checking things quickly on
 * a phone. To-dos and shopping are the full lists, ticked and added to right here; the weather,
 * what's coming up and the Korean word are short, and a section's title opens its full sheet.
 * Two columns on a wide screen.
 */
import type { ReactNode } from "react";
import type { Sky, Weather } from "./data/weather";
import type { Glance } from "./scene/types";
import { useAppState } from "./data/store";
import { comingUp } from "./data/calendarSource";
import { ClearIcon } from "./ClearIcon";
import { GlanceWeather } from "./Glance";
import { TasksSheet } from "./sheets/TasksSheet";
import { ShoppingSheet } from "./sheets/ShoppingSheet";
import type { SpecialsView } from "./sheets/Specials";

function Section({ id, title, onOpen, open, children, count }: { id: string; title: string; onOpen?: () => void; open?: string; count?: number; children: ReactNode }) {
  return (
    <section className={`lv-section lv-${id}`} id={`list-${id}`} aria-labelledby={`list-${id}-h`}>
      <h2 id={`list-${id}-h`} className="lv-title">
        {onOpen ? (
          <button type="button" className="lv-open" onClick={onOpen}>
            <span>{title}</span>
            {count !== undefined && count > 0 && <span className="count">{count}</span>}
            <span className="lv-more" aria-hidden="true">
              {open ?? "More"} →
            </span>
          </button>
        ) : (
          <>
            {title}
            {count !== undefined && count > 0 && <span className="count">{count}</span>}
          </>
        )}
      </h2>
      <div className="lv-body">{children}</div>
    </section>
  );
}

export function ListView({
  time,
  facts,
  sky,
  night,
  weather: w,
  now,
  unit,
  clock,
  specials,
  meaning,
  top,
  onWeather,
  onCalendar,
  onKorean,
  onCompleted,
  onWeek,
}: {
  time: string;
  facts: Glance;
  sky: Sky;
  night: boolean;
  weather?: Weather;
  now: Date;
  unit: "c" | "f";
  clock: "12" | "24";
  specials: SpecialsView;
  meaning: "show" | "tap";
  /** Something to say first (the weekly look back, on Sunday evening). */
  top?: ReactNode;
  onWeather: () => void;
  onCalendar: () => void;
  onKorean: () => void;
  onCompleted: () => void;
  onWeek: () => void;
}) {
  const { events, shopping } = useAppState();
  const days = comingUp(events, now, clock);
  const toBuy = shopping.filter((i) => !i.got).length;
  return (
    <main className="list-view" aria-label="Everything at a glance">
      <div className="lv-cols">
        <div className="lv-col">
          <section className="lv-section lv-today" aria-label="Today">
            <p className="lv-time">
              <time>{time}</time>
            </p>
            <p className="lv-date">{now.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</p>
            {top}
            {facts.leave && (
              <p className={`lv-leave glance-leave is-${facts.leave.stage}`} role={facts.leave.stage === "ahead" ? undefined : "status"}>
                {facts.leave.text}
              </p>
            )}
            <p className="lv-next">
              <span className="lv-key">Next</span>
              {facts.nextEvent ? (
                <span>
                  <strong>{facts.nextEvent.title}</strong> <span className="muted">· {facts.nextEvent.when}</span>
                </span>
              ) : (
                <ClearIcon kind="plans" size={20} />
              )}
            </p>
          </section>

          <Section id="weather" title="Weather" onOpen={onWeather} open="7 days">
            {w ? (
              <GlanceWeather w={w} sky={sky} night={night} now={now} unit={unit} clock={clock} />
            ) : (
              <p className="muted">{facts.temp ? `${facts.temp} · the forecast is on its way.` : "The forecast is on its way."}</p>
            )}
          </Section>

          <Section id="coming" title="Coming up" onOpen={onCalendar} open="Calendar">
            {days.length === 0 ? (
              <p className="lv-empty">
                <ClearIcon kind="plans" size={22} label="Nothing planned this week" />
              </p>
            ) : (
              <ul className="lv-days">
                {days.map((d) => (
                  <li key={d.date}>
                    <p className="lv-day">{d.day}</p>
                    <ul className="lv-plans">
                      {d.plans.map((p) => (
                        <li key={p.id}>
                          <span className="lv-plan-time">{p.time}</span>
                          <span className="lv-plan-title">{p.title}</span>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          {facts.korean && (
            <Section id="korean" title="Korean" onOpen={onKorean} open="Review">
              <p className="lv-word">
                <strong lang="ko">{facts.korean.ko}</strong>
                {meaning === "show" && <span className="muted"> · {facts.korean.en}</span>}
              </p>
            </Section>
          )}
        </div>

        <div className="lv-col">
          <Section id="todo" title="To do" count={facts.openTasks}>
            <TasksSheet now={now} onCompleted={onCompleted} onWeek={onWeek} />
          </Section>
          <Section id="shopping" title="Shopping" count={toBuy}>
            <ShoppingSheet specials={specials} />
          </Section>
        </div>
      </div>
    </main>
  );
}
