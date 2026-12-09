import { useState, type FormEvent } from "react";
import { useAppState, useDispatch } from "../data/store";
import type { Place } from "../data/types";
import type { WeatherStatus } from "../data/environment";
import { formatTime, fromDayKey, hhmmOf, relativeDay } from "../data/dates";
import { SKY_WORDS, compass, isNightAt, searchPlaces, toUnit, type Weather } from "../data/weather";
import { SkyIcon } from "./icons";

function PlacePicker({ current, located }: { current?: Place; located: boolean }) {
  const dispatch = useDispatch();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Place[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const search = async (e: FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setBusy(true);
    setError("");
    try {
      setResults(await searchPlaces(query.trim()));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="group">
      <h3>Place</h3>
      <p className="muted">{current ? `Showing ${current.name}${current.detail ? `, ${current.detail}` : ""}.` : located ? "Following your location." : "No town chosen yet."}</p>
      <form className="add-form" onSubmit={search}>
        <label className="sr-only" htmlFor="place-q">
          Town or city
        </label>
        <input id="place-q" placeholder="Find a town…" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" />
        <button type="submit" className="btn" disabled={busy || !query.trim()}>
          {busy ? "Looking…" : "Find"}
        </button>
      </form>
      {error && <p className="error">{error}</p>}
      {results && results.length === 0 && <p className="muted">No towns by that name.</p>}
      {results && results.length > 0 && (
        <ul className="choices">
          {results.map((p) => (
            <li key={`${p.lat},${p.lon}`}>
              <button
                type="button"
                className="linklike"
                onClick={() => {
                  dispatch({ type: "settings/set", patch: { place: p } });
                  setResults(null);
                  setQuery("");
                }}
              >
                <strong>{p.name}</strong> <span className="muted">{p.detail}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {current && (
        <button type="button" className="btn small ghost" onClick={() => dispatch({ type: "settings/set", patch: { place: undefined } })}>
          Use my location instead
        </button>
      )}
    </section>
  );
}

function Forecast({ w, now }: { w: Weather; now: Date }) {
  const { settings } = useAppState();
  const u = (c: number) => `${toUnit(c, settings.unit)}°`;
  const lo = Math.min(...w.days.map((d) => d.min));
  const hi = Math.max(...w.days.map((d) => d.max));
  const span = Math.max(1, hi - lo);
  const today = w.days[0];
  return (
    <>
      <div className="now">
        <SkyIcon sky={w.now.sky} size={64} night={isNightAt(w, now.getTime())} />
        <div>
          <p className="big-temp">{u(w.now.temp)}</p>
          <p>
            {SKY_WORDS[w.now.sky]} in {w.placeName}
          </p>
        </div>
      </div>
      <dl className="facts">
        <div>
          <dt>Feels like</dt>
          <dd>{u(w.now.feels)}</dd>
        </div>
        <div>
          <dt>Humidity</dt>
          <dd>{Math.round(w.now.humidity)}%</dd>
        </div>
        <div>
          <dt>Wind</dt>
          <dd>
            {Math.round(w.now.wind)} km/h{" "}
            <abbr className="muted" title={`From the ${compass(w.now.windDir)}`}>
              {compass(w.now.windDir)
                .split("-")
                .map((p) => p[0].toUpperCase())
                .join("")}
            </abbr>
          </dd>
        </div>
        {today && (
          <div>
            <dt>Sun</dt>
            <dd>
              {formatTime(hhmmOf(new Date(today.sunrise)), settings.clock)} – {formatTime(hhmmOf(new Date(today.sunset)), settings.clock)}
            </dd>
          </div>
        )}
      </dl>

      <section className="group">
        <h3>Next hours</h3>
        <ol className="hours" tabIndex={0} aria-label="Hourly forecast">
          {w.hours.map((h) => (
            <li key={h.at}>
              <span className="muted">{formatTime(hhmmOf(new Date(h.at)), settings.clock)}</span>
              <SkyIcon sky={h.sky} night={isNightAt(w, h.at)} />
              <strong>{u(h.temp)}</strong>
              {h.rainChance >= 20 && <span className="rain-chance">{h.rainChance}%</span>}
            </li>
          ))}
        </ol>
      </section>

      <section className="group">
        <h3>This week</h3>
        <ol className="days">
          {w.days.map((d, i) => (
            <li key={d.date}>
              {/* within one week the weekday says it all; the full date is there for screen readers and on hover */}
              <span className="day-name" title={fromDayKey(d.date).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}>
                {i < 2 ? relativeDay(d.date, now) : fromDayKey(d.date).toLocaleDateString(undefined, { weekday: "long" })}
              </span>
              <SkyIcon sky={d.sky} size={24} />
              <span className="sr-only">{SKY_WORDS[d.sky]},</span>
              <span className="lo">{u(d.min)}</span>
              <span className="range" aria-hidden="true">
                <span style={{ left: `${((d.min - lo) / span) * 100}%`, right: `${100 - ((d.max - lo) / span) * 100}%` }} />
              </span>
              <span className="hi">{u(d.max)}</span>
              <span className="rain-chance">{d.rainChance >= 20 ? `${d.rainChance}%` : ""}</span>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}

export function WeatherSheet({ status, now }: { status: WeatherStatus; now: Date }) {
  const { settings } = useAppState();
  const w = status.kind === "ready" ? status.weather : status.kind === "error" ? status.weather : undefined;
  return (
    <>
      {status.kind === "loading" && <p className="muted">Looking out of the window…</p>}
      {status.kind === "no-place" && (
        <p className="notice">Your browser didn’t share a location, so the terrace can’t see the weather yet. Pick a town below.</p>
      )}
      {status.kind === "error" && <p className="notice">Couldn’t reach the weather service ({status.message}).{w ? " Showing the last forecast." : ""}</p>}
      {status.kind === "ready" && status.stale && <p className="muted small">Updating…</p>}
      {w && <Forecast w={w} now={now} />}
      <PlacePicker current={settings.place} located={status.kind !== "no-place"} />
      <p className="muted small">
        Weather from <a href="https://open-meteo.com/">Open-Meteo</a>.
      </p>
    </>
  );
}
