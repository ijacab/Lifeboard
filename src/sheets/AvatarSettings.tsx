import { useAppState, useDispatch } from "../data/store";
import { DEFAULT_LOOK, HAIRS, SKINS, STYLE_NAMES, STYLES, TOPS, type Look } from "../data/look";
import { Avatar } from "../scene/Avatar";

function Swatches({ legend, colours, value, onChange }: { legend: string; colours: readonly string[]; value: number; onChange: (i: number) => void }) {
  return (
    <fieldset className="swatches">
      <legend>{legend}</legend>
      <div>
        {colours.map((c, i) => (
          <label key={c} style={{ background: c }}>
            <input type="radio" name={legend} checked={value === i} onChange={() => onChange(i)} />
            <span className="sr-only">
              {legend} {i + 1}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Part of Settings: how your avatar looks, in the flat and when it drops in on neighbours. */
export function AvatarSettings() {
  const { settings } = useAppState();
  const dispatch = useDispatch();
  const look = settings.look ?? DEFAULT_LOOK;
  const set = (patch: Partial<Look>) => dispatch({ type: "settings/set", patch: { look: { ...look, ...patch } } });
  return (
    <section className="group avatar-settings">
      <h3>Your avatar</h3>
      <p className="muted small">It lives in the flat: at the desk when there's a lot to do, on the sofa when there isn't, asleep at night. Neighbours see it when it drops by.</p>
      <div className="avatar-pick">
        <svg className="avatar-preview" viewBox="-0.9 -1.95 1.8 2.1" aria-hidden="true">
          <Avatar at={[0, 0, 0]} look={look} pose="stand" />
        </svg>
        <div>
          <Swatches legend="Skin" colours={SKINS} value={look.skin} onChange={(skin) => set({ skin })} />
          <Swatches legend="Hair" colours={HAIRS} value={look.hair} onChange={(hair) => set({ hair })} />
          <fieldset className="segmented">
            <legend>Style</legend>
            {STYLES.map((s, i) => (
              <label key={s}>
                <input type="radio" name="Hair style" checked={look.style === i} onChange={() => set({ style: i })} />
                <span>{STYLE_NAMES[s]}</span>
              </label>
            ))}
          </fieldset>
          <Swatches legend="Top" colours={TOPS} value={look.top} onChange={(top) => set({ top })} />
        </div>
      </div>
    </section>
  );
}
