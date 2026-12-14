import { useRef, useState, type ChangeEvent } from "react";
import { useAppState, useDispatch, useSync } from "../data/store";
import type { RoomId } from "../data/types";
import { builtRooms } from "../data/catalogue";
import { load, save } from "../data/reducer";
import { dayKey } from "../data/dates";
import { DEFAULT_TRAVEL, TRAVEL_CHOICES } from "../data/leave";
import { DisplaySettings } from "./DisplaySettings";
import { AvatarSettings } from "./AvatarSettings";
import { SyncSettings } from "./SyncSettings";
import { AccountSettings } from "./Account";
import { QuickAddSettings } from "./QuickAddSettings";
import { publicAppUrl } from "../data/neighbourhood";
import { isApp } from "../PairScreen";
import { useUpdates, WEB_VERSION } from "../update";
import { AppUpdateCard } from "../UpdateNotices";
import { isIos, isInstalled } from "../data/device";

const LAMPS: { id: RoomId; name: string }[] = [
  { id: "study", name: "Study desk lamp" },
  { id: "kitchen", name: "Kitchen light" },
  { id: "attic", name: "Terrace light" },
  { id: "hearth", name: "Living room light" },
  { id: "bedroom", name: "Bedroom light" },
];

function Choice<T extends string>({ legend, value, options, onChange }: { legend: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <fieldset className="segmented">
      <legend>{legend}</legend>
      {options.map((o) => (
        <label key={o.value}>
          <input type="radio" name={legend} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} />
          <span>{o.label}</span>
        </label>
      ))}
    </fieldset>
  );
}

export function HearthSheet({ lit, onLamp }: { lit: Record<RoomId, boolean>; onLamp: (room: RoomId) => void }) {
  const state = useAppState();
  const dispatch = useDispatch();
  const file = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");
  const { settings } = state;
  const handSet = Object.keys(state.lamps).length > 0;
  const mode = useSync().status.mode;
  const shared = mode === "hub" || mode === "cloud";
  // only rooms that are built have a lamp; the study's is a bare bulb until there's a desk
  const built = builtRooms(state.game.owned);
  const lamps = LAMPS.filter((l) => built[l.id]).map((l) => (l.id === "study" && !state.game.owned["plain-desk"] ? { ...l, name: "Study light" } : l));

  const exportData = () => {
    const blob = new Blob([save(state)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `lifeboard-${dayKey(new Date())}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const importData = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    const text = await f.text();
    let ok = false;
    try {
      const v = (JSON.parse(text) as { version?: number }).version;
      ok = v === 1 || v === 2 || v === 3;
    } catch {
      ok = false;
    }
    if (!ok) {
      setMessage("That file isn’t a Lifeboard backup.");
      return;
    }
    if (!confirm(shared ? "Replace everything, on every device that shares it, with the backup?" : "Replace everything here with the backup?")) return;
    dispatch({ type: "state/replace", state: load(text) });
    setMessage("Backup restored.");
  };

  return (
    <>
      <section className="group">
        <h3>Preferences</h3>
        <Choice
          legend="Temperature"
          value={settings.unit}
          options={[
            { value: "c", label: "°C" },
            { value: "f", label: "°F" },
          ]}
          onChange={(unit) => dispatch({ type: "settings/set", patch: { unit } })}
        />
        <Choice
          legend="Clock"
          value={settings.clock}
          options={[
            { value: "24", label: "24-hour" },
            { value: "12", label: "12-hour" },
          ]}
          onChange={(clock) => dispatch({ type: "settings/set", patch: { clock } })}
        />
        <label className="travel-time">
          <span>Time to get there</span>
          <select value={settings.travel ?? DEFAULT_TRAVEL} onChange={(e) => dispatch({ type: "settings/set", patch: { travel: Number(e.target.value) } })}>
            {TRAVEL_CHOICES.map((m) => (
              <option key={m} value={m}>
                {m} min
              </option>
            ))}
          </select>
        </label>
        <p className="muted small">For the “leave by” note on plans with a time. A plan can say its own, like “Dentist (20 min)”.</p>
      </section>

      <AvatarSettings />
      <DisplaySettings />
      <AccountSettings />
      <QuickAddSettings />
      <SyncSettings />

      <section className="group">
        <h3>Lamps</h3>
        <p className="muted small">Lamps come on at dusk and on grey days. One you switch by hand stays that way until the light changes.</p>
        <ul className="switches">
          {lamps.map((l) => (
            <li key={l.id}>
              <span>{l.name}</span>
              <button type="button" role="switch" aria-checked={lit[l.id]} className="switch" onClick={() => onLamp(l.id)}>
                <span className="sr-only">{l.name}</span>
              </button>
            </li>
          ))}
        </ul>
        {handSet && (
          <button type="button" className="btn small ghost" onClick={() => dispatch({ type: "lamp/resetAll" })}>
            Let the lamps decide again
          </button>
        )}
      </section>

      <section className="group">
        <h3>Your data</h3>
        <p className="muted small">Everything lives in this browser and nowhere else. Keep a backup if it matters to you.</p>
        <div className="form-row">
          <button type="button" className="btn" onClick={exportData}>
            Save a backup
          </button>
          <button type="button" className="btn ghost" onClick={() => file.current?.click()}>
            Restore…
          </button>
          <input ref={file} type="file" accept="application/json,.json" hidden onChange={importData} />
        </div>
        {message && (
          <p className="muted small" role="status">
            {message}
          </p>
        )}
        <button
          type="button"
          className="btn small danger"
          onClick={() => {
            if (confirm(shared ? "Erase all tasks, plans, shopping and settings, on every device that shares them?" : "Erase all tasks, plans and settings from this browser?")) dispatch({ type: "state/replace", state: load(null) });
          }}
        >
          Erase everything
        </button>
      </section>

      <PhoneSection />

      <section className="group">
        <h3>Getting around</h3>
        <dl className="keys">
          <div>
            <dt>
              <kbd>1</kbd>–<kbd>5</kbd>
            </dt>
            <dd>Study, Kitchen, Terrace, Living room, Bedroom</dd>
          </div>
          <div>
            <dt>
              <kbd>←</kbd> <kbd>→</kbd>
            </dt>
            <dd>Calendar and Shopping, in the kitchen</dd>
          </div>
          <div>
            <dt>
              <kbd>Esc</kbd>
            </dt>
            <dd>Step back out</dd>
          </div>
          <div>
            <dt>
              <kbd>L</kbd>
            </dt>
            <dd>Switch the open room’s lamp</dd>
          </div>
        </dl>
      </section>
    </>
  );
}

/** Settings → On your phone: how to get the app, or, in the app, which version it is. */
function PhoneSection() {
  const u = useUpdates();
  const site = publicAppUrl();
  if (isApp())
    return (
      <section className="group">
        <h3>This app</h3>
        <p className="muted small">
          Version {u.appVersion ?? "?"}, with the website from {WEB_VERSION}. It takes each change to the website by itself, and asks when the app itself needs updating.
        </p>
        {u.appOutdated && <AppUpdateCard />}
      </section>
    );
  if (!site || isInstalled()) return null;
  return (
    <section className="group">
      <h3>On your phone</h3>
      {isIos() ? (
        <p className="muted small">
          Add Lifeboard to your Home Screen to use it as an app: tap <strong>Share</strong>, then <strong>Add to Home Screen</strong>.{" "}
          <a href={`${site}download/#iphone`} target="_blank" rel="noopener">
            How
          </a>
        </p>
      ) : (
        <p className="muted small">
          <a href={`${site}download/`} target="_blank" rel="noopener">
            Get the app
          </a>{" "}
          for Android or iPhone.
        </p>
      )}
    </section>
  );
}
