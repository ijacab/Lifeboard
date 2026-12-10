import { useState, type FormEvent } from "react";
import { newId, useAppState, useDispatch, useSync } from "../data/store";
import { alertSupport, alertsWanted, disableAlerts, enableAlerts } from "../data/push";
import { aisleFor } from "../data/aisles";
import { WATCH_CAP } from "../data/reducer";
import { dealText, price, type Found, type SpecialsAnswer, type SpecialsStatus } from "../data/specials";
import { CloseIcon, PlusIcon } from "./icons";
import { useToast } from "../Toast";

export interface SpecialsView {
  status: SpecialsStatus;
  found: Found[];
  answer: SpecialsAnswer | null;
  error: string | null;
}

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** "Until Tue 15 Dec": the catalogue week runs Wednesday to Tuesday. */
export function untilText(week: string): string {
  const [y, m, d] = week.split("-").map(Number);
  if (!y || !m || !d) return "";
  const end = new Date(y, m - 1, d + 6);
  return `until ${end.toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short" })}`;
}

/** Top of Shopping, when something watched for is on special: each product, to add or wave off. */
export function SpecialsFound({ view }: { view: SpecialsView }) {
  const { shopping } = useAppState();
  const dispatch = useDispatch();
  const toast = useToast();
  const items = view.found.flatMap((f) => f.items.map((item) => ({ watch: f.watch, item })));
  if (!items.length) return null;
  const until = view.answer ? untilText(view.answer.week) : "";

  return (
    <section className="group specials" aria-labelledby="specials-head">
      <h3 id="specials-head">
        On special at Coles <span className="count">{items.length}</span>
        {until && <span className="specials-until">{until}</span>}
      </h3>
      <ul className="specials-list">
        {items.map(({ watch, item }) => {
          const listed = shopping.some((i) => !i.got && sameName(i.name, item.name));
          return (
            <li key={`${watch.id}:${item.id}`} className="special">
              <span className="special-text">
                <span className="special-name">
                  {item.url ? (
                    <a href={item.url} target="_blank" rel="noreferrer noopener">
                      {item.name}
                    </a>
                  ) : (
                    item.name
                  )}
                  {item.size && <span className="special-size"> {item.size}</span>}
                </span>
                <span className="special-deal">
                  <strong>{price(item.price)}</strong>
                  <span className="special-off">{dealText(item)}</span>
                </span>
              </span>
              <button
                type="button"
                className="btn small"
                disabled={listed}
                onClick={() => {
                  dispatch({ type: "shop/add", id: newId(), name: item.name, aisle: aisleFor(item.name), now: Date.now() });
                  toast({ text: `Put “${item.name}” on the list` });
                }}
              >
                {listed ? "On the list" : "Add to list"}
              </button>
              <button
                type="button"
                className="icon-btn small"
                aria-label={`Not what I meant: ${item.name}`}
                title="Not what I meant"
                onClick={() => {
                  dispatch({ type: "watch/not", id: watch.id, product: item.id });
                  toast({ text: `Won't show “${item.name}” for “${watch.term}” again` });
                }}
              >
                <CloseIcon />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Bottom of Shopping: what's being watched for, a line to add more, and where to look. */
export function WatchList({ view }: { view: SpecialsView }) {
  const { watch, settings } = useAppState();
  const dispatch = useDispatch();
  const toast = useToast();
  const [term, setTerm] = useState("");
  const [postcode, setPostcode] = useState(settings.colesPostcode);

  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!term.trim()) return;
    dispatch({ type: "watch/add", id: newId(), term, now: Date.now() });
    setTerm("");
  };
  const savePostcode = () => {
    if (/^\d{4}$/.test(postcode)) dispatch({ type: "settings/set", patch: { colesPostcode: postcode } });
    else setPostcode(settings.colesPostcode);
  };
  const onSpecial = new Set(view.found.map((f) => f.watch.id));
  const full = watch.length >= WATCH_CAP;

  let note: string | null = null;
  if (view.status === "off") note = "Specials need the neighbourhood service, and it isn't set up for this copy of Lifeboard.";
  else if (view.error) note = view.error;
  else if (view.status === "loading") note = "Checking Coles…";
  else if (view.status === "ready" && watch.length && !view.found.length) note = "None of these are on special this week.";

  return (
    <section className="group watch" aria-labelledby="watch-head">
      <h3 id="watch-head">
        Watching for specials {watch.length > 0 && <span className="count">{watch.length}</span>}
      </h3>
      {watch.length > 0 && (
        <ul className="watch-chips">
          {watch.map((w) => (
            <li key={w.id} className={`watch-chip${onSpecial.has(w.id) ? " on" : ""}`}>
              <span>{w.term}</span>
              {onSpecial.has(w.id) && <span className="sr-only"> (on special)</span>}
              <button
                type="button"
                aria-label={`Stop watching for ${w.term}`}
                onClick={() => {
                  dispatch({ type: "watch/remove", id: w.id });
                  toast({ text: `Stopped watching for “${w.term}”`, undo: () => dispatch({ type: "watch/restore", item: w }) });
                }}
              >
                <CloseIcon />
              </button>
            </li>
          ))}
        </ul>
      )}
      {note && (
        <p className="watch-note" role="status">
          {note}
        </p>
      )}
      <form className="row-form watch-add" onSubmit={add}>
        <label className="sr-only" htmlFor="watch-term">
          Watch for
        </label>
        <input
          id="watch-term"
          placeholder={full ? `${WATCH_CAP} at most` : "Watch for… rokeby protein smoothies"}
          value={term}
          maxLength={60}
          disabled={full}
          onChange={(e) => setTerm(e.target.value)}
          autoComplete="off"
          enterKeyHint="done"
        />
        <button type="submit" className="btn small" disabled={!term.trim() || full}>
          <PlusIcon />
          Watch
        </button>
      </form>
      <p className="watch-where">
        <label>
          Coles near{" "}
          <input
            className="watch-postcode"
            inputMode="numeric"
            pattern="[0-9]{4}"
            maxLength={4}
            aria-label="Postcode"
            value={postcode}
            onChange={(e) => setPostcode(e.target.value.replace(/\D/g, ""))}
            onBlur={savePostcode}
            onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), savePostcode())}
          />
        </label>
        . New specials start each Wednesday. Checked then and on Saturday.
      </p>
      {watch.length > 0 && <PhoneAlerts view={view} />}
    </section>
  );
}

/**
 * Alerts on this device when something watched for comes on special: on an iPhone from the Home
 * Screen, or a computer's browser, for a signed-in account. (The Android app has its own.)
 */
function PhoneAlerts({ view }: { view: SpecialsView }) {
  const { status, account } = useSync();
  const [on, setOn] = useState(alertsWanted);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const support = alertSupport();
  if (support === "no") return null;
  if (support === "install")
    return (
      <p className="watch-note">
        For an alert on this iPhone when something comes on special: in Safari, tap <strong>Share</strong>, then <strong>Add to Home Screen</strong>, and open Lifeboard from there.
      </p>
    );
  const token = account()?.token;
  if (status.mode !== "cloud" || !token) return <p className="watch-note">Sign in (Settings → Account) for an alert on this device when something comes on special.</p>;

  const toggle = async () => {
    setBusy(true);
    setProblem(null);
    try {
      if (on) {
        await disableAlerts(token);
        setOn(false);
      } else {
        const week = view.answer?.week;
        const seen = week ? view.found.flatMap((f) => f.items.map((i) => `${week}:${i.id}`)) : [];
        await enableAlerts(token, seen);
        setOn(true);
      }
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "Alerts couldn't be switched on just now.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <ul className="switches">
        <li>
          <span>Alert this device when something comes on special</span>
          <button type="button" role="switch" aria-checked={on} className="switch" disabled={busy} onClick={() => void toggle()}>
            <span className="sr-only">Alert this device when something comes on special</span>
          </button>
        </li>
      </ul>
      {problem && (
        <p className="watch-note" role="alert">
          {problem}
        </p>
      )}
    </>
  );
}
