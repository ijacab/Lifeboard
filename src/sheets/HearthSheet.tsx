import { useRef, useState, type ChangeEvent } from "react";
import { useAppState, useDispatch } from "../data/store";
import type { RoomId } from "../data/types";
import { load, save } from "../data/reducer";
import { dayKey } from "../data/dates";

const LAMPS: { id: RoomId; name: string }[] = [
  { id: "study", name: "Study desk lamp" },
  { id: "kitchen", name: "Kitchen pendant" },
  { id: "attic", name: "Balcony lantern" },
  { id: "hearth", name: "Living room paper lamp" },
  { id: "nook", name: "Terrace stone lantern" },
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
      ok = (JSON.parse(text) as { version?: number }).version === 1;
    } catch {
      ok = false;
    }
    if (!ok) {
      setMessage("That file isn’t a Lifeboard backup.");
      return;
    }
    if (!confirm("Replace everything here with the backup?")) return;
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
      </section>

      <section className="group">
        <h3>Hallway display</h3>
        <p className="muted small">
          For a screen you mostly glance at: big time, plans and weather; the buttons fade when nobody touches it; the picture moves a few pixels now and then so nothing burns in; and it dims during quiet hours.
        </p>
        <ul className="switches">
          <li>
            <span>Hallway display</span>
            <button
              type="button"
              role="switch"
              aria-checked={settings.kiosk}
              className="switch"
              onClick={() => dispatch({ type: "settings/set", patch: { kiosk: !settings.kiosk } })}
            >
              <span className="sr-only">Hallway display</span>
            </button>
          </li>
        </ul>
        {settings.kiosk && (
          <div className="quiet-hours">
            <label>
              Dim from
              <input type="time" value={settings.dimFrom} onChange={(e) => dispatch({ type: "settings/set", patch: { dimFrom: e.target.value } })} />
            </label>
            <label>
              until
              <input type="time" value={settings.dimTo} onChange={(e) => dispatch({ type: "settings/set", patch: { dimTo: e.target.value } })} />
            </label>
          </div>
        )}
      </section>

      <section className="group">
        <h3>Lamps</h3>
        <p className="muted small">Lamps come on at dusk and on grey days. One you switch by hand stays that way until the light changes.</p>
        <ul className="switches">
          {LAMPS.map((l) => (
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
            if (confirm("Erase all tasks, plans and settings from this browser?")) dispatch({ type: "state/replace", state: load(null) });
          }}
        >
          Erase everything
        </button>
      </section>

      <section className="group">
        <h3>Getting around</h3>
        <dl className="keys">
          <div>
            <dt>
              <kbd>1</kbd>–<kbd>4</kbd>
            </dt>
            <dd>Study, Kitchen, Balcony, Living room</dd>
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
