import { useAppState, useDispatch } from "../data/store";
import { TimeField } from "./TimeField";

/** Part of Settings: how the hallway display behaves, and when it goes quiet for the night. */
export function DisplaySettings() {
  const { settings } = useAppState();
  const dispatch = useDispatch();
  const pixel = settings.pixel !== false;
  return (
    <>
      <section className="group">
        <h3>Look</h3>
        <ul className="switches">
          <li>
            <span>Draw the flat as pixel art</span>
            <button type="button" role="switch" aria-checked={pixel} className="switch" onClick={() => dispatch({ type: "settings/set", patch: { pixel: !pixel } })}>
              <span className="sr-only">Draw the flat as pixel art</span>
            </button>
          </li>
        </ul>
      </section>

      <section className="group">
        <h3>Hallway display</h3>
        <p className="muted small">
          For a screen you mostly glance at: big time, plans and weather; the buttons fade when nobody touches it; the picture moves a few pixels now and then so nothing burns in; and it dims during quiet hours.
        </p>
        <ul className="switches">
          <li>
            <span>Use as a hallway display</span>
            <button
              type="button"
              role="switch"
              aria-checked={settings.kiosk}
              className="switch"
              onClick={() => dispatch({ type: "settings/set", patch: { kiosk: !settings.kiosk } })}
            >
              <span className="sr-only">Use as a hallway display</span>
            </button>
          </li>
        </ul>
      </section>

      <section className="group">
        <h3>Quiet hours</h3>
        <p className="muted small">
          {settings.kiosk
            ? "The display dims overnight. A touch brightens it for a minute."
            : "Once the hallway display is on, it dims overnight between these times."}
        </p>
        <div className="quiet-hours">
          <TimeField label="Dim from" value={settings.dimFrom} onChange={(v) => dispatch({ type: "settings/set", patch: { dimFrom: v } })} clock={settings.clock} />
          <TimeField label="until" value={settings.dimTo} onChange={(v) => dispatch({ type: "settings/set", patch: { dimTo: v } })} clock={settings.clock} />
        </div>
      </section>
    </>
  );
}
