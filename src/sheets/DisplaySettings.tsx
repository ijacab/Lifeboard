import { useAppState, useDispatch } from "../data/store";
import { TimeField } from "./TimeField";
import { pixelSizeOf } from "../scene/pixelate";

const SIZE_NAMES = ["Finest", "Fine", "Chunky", "Chunkiest"];

/** Part of Settings: how the hallway display behaves, and when it goes quiet for the night. */
export function DisplaySettings() {
  const { settings } = useAppState();
  const dispatch = useDispatch();
  const pixel = settings.pixel !== false;
  const seasonal = settings.seasonal !== false;
  const size = pixelSizeOf(settings.pixelSize);
  const list = settings.view === "list";
  const theme = settings.theme ?? "light";
  return (
    <>
      <section className="group">
        <h3>Look</h3>
        <fieldset className="segmented">
          <legend>Theme</legend>
          {(
            [
              ["light", "Light"],
              ["dark", "Dark"],
              ["system", "Match this device"],
            ] as const
          ).map(([v, label]) => (
            <label key={v}>
              <input type="radio" name="theme" checked={theme === v} onChange={() => dispatch({ type: "settings/set", patch: { theme: v } })} />
              <span>{label}</span>
            </label>
          ))}
        </fieldset>
        <p className="muted small">The pages, cards and lists; the flat keeps the real time of day. Just for this screen.</p>
        <ul className="switches">
          <li>
            <span>A plain list instead of the flat</span>
            <button type="button" role="switch" aria-checked={list} className="switch" onClick={() => dispatch({ type: "settings/set", patch: { view: list ? "house" : "list" } })}>
              <span className="sr-only">A plain list instead of the flat</span>
            </button>
          </li>
        </ul>
        <p className="muted small">Everything on one page, easy to check on a phone. The button in the top bar switches too (V on a keyboard). Just for this screen.</p>
        <ul className="switches">
          <li>
            <span>Draw the flat as pixel art</span>
            <button type="button" role="switch" aria-checked={pixel} className="switch" onClick={() => dispatch({ type: "settings/set", patch: { pixel: !pixel } })}>
              <span className="sr-only">Draw the flat as pixel art</span>
            </button>
          </li>
        </ul>
        {pixel && (
          <label className="pixel-size">
            <span>Pixel size</span>
            <input
              type="range"
              min={1}
              max={4}
              step={1}
              value={size}
              aria-valuetext={SIZE_NAMES[size - 1]}
              onChange={(e) => dispatch({ type: "settings/set", patch: { pixelSize: Number(e.target.value) } })}
            />
            <span className="pixel-size-ends muted small" aria-hidden="true">
              <span>More detail</span>
              <span>Chunkier</span>
            </span>
          </label>
        )}
        <p className="muted small">Just for this screen.</p>
        <ul className="switches">
          <li>
            <span>Seasonal decorations</span>
            <button type="button" role="switch" aria-checked={seasonal} className="switch" onClick={() => dispatch({ type: "settings/set", patch: { seasonal: !seasonal } })}>
              <span className="sr-only">Seasonal decorations</span>
            </button>
          </li>
        </ul>
        <p className="muted small">Christmas, New Year, Seollal, Chuseok and Halloween, on their dates. For everyone in the household.</p>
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
