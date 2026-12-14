import { useAdmin, useAppState, useDispatch } from "../data/store";
import { flatWord } from "../data/flatWords";
import { CATALOGUE, builtRooms, levelOf, offer, type Offer, type Upgrade } from "../data/catalogue";
import { POINTS_HELP } from "../data/game";
import type { LedgerEntry, RoomId } from "../data/types";
import { useToast } from "../Toast";
import { relativeDay, dayKey } from "../data/dates";
import type { Hood, NeighbourFlat } from "../data/neighbourhood";
import { Neighbours } from "./Neighbours";

const ROOM_TABS: { id: RoomId; label: string }[] = [
  { id: "bedroom", label: "Bedroom" },
  { id: "hearth", label: "Living room" },
  { id: "study", label: "Study" },
  { id: "kitchen", label: "Kitchen" },
  { id: "attic", label: "Terrace" },
];

/** The star the points wear everywhere. */
export function Star({ size = 14 }: { size?: number }) {
  return (
    <svg className="star" width={size} height={size} viewBox="0 0 20 20" aria-hidden="true">
      <path d="M10 1.8l2.5 5.3 5.8.7-4.3 4 1.1 5.7L10 14.7l-5.1 2.8 1.1-5.7-4.3-4 5.8-.7z" fill="currentColor" />
    </svg>
  );
}

function when(day: string, today: string, now: Date): string {
  const said = relativeDay(day, now);
  return day === today || said === "Yesterday" ? said.toLowerCase() : said;
}

function why(e: LedgerEntry): string {
  if (e.why === "buy") return e.note ?? "Bought something";
  if (e.why === "clear") return "Everything done";
  if (e.why === "gift") return e.note ?? "Welcome gift";
  if (e.why === "give") return e.note ?? "A plant for a neighbour";
  return e.task ?? "A task";
}

/** Why an upgrade can't be bought yet, in a few words. */
function holdUp(o: Offer): string | undefined {
  switch (o.state) {
    case "locked":
      return `At level ${o.level}`;
    case "needs":
      return `Needs the ${o.needs.toLowerCase()}`;
    case "short":
      return `${o.short} more`;
    default:
      return undefined;
  }
}

/**
 * "Your flat": the points earned by getting things done, the level they've reached, and what they
 * buy for the flat, room by room. Buying shows in the scene at once and can be undone.
 */
export function HomeSheet({
  room,
  onRoom,
  now,
  hoods,
  onVisit,
  onHoodsChanged,
  onWeek,
}: {
  room: RoomId;
  onRoom: (r: RoomId) => void;
  now: Date;
  hoods: Hood[];
  onVisit?: (f: NeighbourFlat) => void;
  onHoodsChanged: () => void;
  /** Open the weekly look back. */
  onWeek?: () => void;
}) {
  const state = useAppState();
  const dispatch = useDispatch();
  const toast = useToast();
  // the Korean word is the admin's alone, like the word of the day
  const admin = useAdmin();
  const { points, lifetime, owned, ledger } = state.game;
  const { level, next } = levelOf(lifetime);
  const progress = next ? (lifetime - level.at) / (next.at - level.at) : 1;
  const items = CATALOGUE.filter((u) => u.room === room);
  const built = builtRooms(owned);
  const recent = ledger.slice(-8).reverse();
  const today = dayKey(now);

  const purchase = (u: Upgrade, name: string) => {
    const at = Date.now();
    dispatch({ type: "game/buy", id: u.id, now: at });
    // the first step of a thing brings its word; a second step (a throw for the bed) doesn't
    const word = admin && !(owned[u.id] > 0) ? flatWord(u.id) : undefined;
    toast({ text: `${name} is in the flat${word ? `. New word: ${word.ko} (${word.roman})` : ""}`, undo: () => dispatch({ type: "game/unbuy", ref: `buy:${u.id}:${at}` }) });
  };

  return (
    <div className="home-sheet">
      <div className="home-balance">
        <p className="home-points">
          <Star size={26} />
          <span className="home-points-n">{points}</span>
          <span className="home-points-label">{points === 1 ? "point" : "points"} to spend</span>
        </p>
        <p className="home-level">
          Level {level.n} · <strong>{level.name}</strong>
        </p>
        <div className="home-bar" role="progressbar" aria-label="Progress to the next level" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
          <span style={{ width: `${Math.round(progress * 100)}%` }} />
        </div>
        <p className="muted small">{next ? `${next.at - lifetime} more earned to reach ${next.name}` : "The flat is as good as it gets."}</p>
      </div>

      {onWeek && (
        <button type="button" className="week-link" onClick={onWeek}>
          <span>This week</span>
          <span className="muted small">A look back at what got done →</span>
        </button>
      )}

      <details className="group home-help">
        <summary>How points are earned</summary>
        <ul>
          {POINTS_HELP.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </details>

      <section className="group" aria-label="Things for the flat">
        <fieldset className="segmented home-rooms">
          <legend className="sr-only">Room</legend>
          {ROOM_TABS.map((r) => (
            <label key={r.id} className={built[r.id] ? undefined : "is-unbuilt"}>
              <input type="radio" name="home-room" value={r.id} checked={room === r.id} onChange={() => onRoom(r.id)} aria-label={built[r.id] ? undefined : `${r.label}, not built yet`} />
              <span>{r.label}</span>
            </label>
          ))}
        </fieldset>
        <ul className="home-items">
          {items.map((u) => {
            const o = offer(u, owned, points, lifetime);
            const have = owned[u.id] ?? 0;
            const note = holdUp(o);
            const word = admin ? flatWord(u.id) : undefined;
            return (
              <li key={u.id} className={`home-item is-${o.state}`}>
                <span className="home-item-name">
                  {o.name}
                  {have > 0 && o.state !== "owned" && <span className="muted small"> · adds to the {u.tiers[have - 1].name.toLowerCase()}</span>}
                  {word && (
                    <span className="home-item-ko" lang="ko">
                      {word.ko} <span className="muted">· {word.roman}</span>
                    </span>
                  )}
                </span>
                {o.state === "owned" ? (
                  <span className="home-owned">In the flat</span>
                ) : (
                  <span className="home-buy">
                    {note && <span className="home-note">{note}</span>}
                    <button type="button" className="btn small home-price" disabled={o.state !== "buy"} onClick={() => purchase(u, o.name)} aria-label={`Buy ${o.name} for ${o.cost} points${note ? ` (${note})` : ""}`}>
                      <Star size={13} /> {o.cost}
                    </button>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <Neighbours hoods={hoods} onVisit={onVisit} onChanged={onHoodsChanged} />

      <section className="group">
        <h3>Lately</h3>
        {recent.length === 0 ? (
          <p className="muted small">Tick something off and the points show up here.</p>
        ) : (
          <ul className="home-ledger">
            {recent.map((e, i) => (
              <li key={`${e.ref}-${e.why}-${i}`}>
                <span className={`home-pts ${e.pts < 0 ? "spent" : "earned"}`}>{e.pts < 0 ? `−${-e.pts}` : `+${e.pts}`}</span>
                <span className="home-why">
                  {why(e)}
                  {e.why === "task" && e.note && <span className="muted small"> · {e.note}</span>}
                </span>
                <span className="muted small">{when(e.day, today, now)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
