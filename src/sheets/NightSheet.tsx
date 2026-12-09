import { useAppState, useDispatch } from "../data/store";

/** The bedroom: how the hallway display behaves, and when it goes quiet for the night. */
export function NightSheet() {
  const { settings } = useAppState();
  const dispatch = useDispatch();
  return (
    <>
      <section className="group">
        <h3>This screen</h3>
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
          <label>
            Dim from
            <input type="time" value={settings.dimFrom} onChange={(e) => dispatch({ type: "settings/set", patch: { dimFrom: e.target.value } })} />
          </label>
          <label>
            until
            <input type="time" value={settings.dimTo} onChange={(e) => dispatch({ type: "settings/set", patch: { dimTo: e.target.value } })} />
          </label>
        </div>
      </section>
    </>
  );
}
