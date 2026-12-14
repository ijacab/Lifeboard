import { useCallback, useState } from "react";
import { useAppState, useDispatch } from "../data/store";
import { codeFrom, flatName, hoodApi, inviteLink, levelName, HoodError, newIdentity, publicFlat, serviceUrl, sharedAgain, type Hood, type NeighbourFlat } from "../data/neighbourhood";
import { useToast } from "../Toast";
import { GestureBar } from "./GestureBar";

/** XXXX-XXXX, however it was typed (or a pasted invite link's code). */
const showCode = codeFrom;
/** Whether what was typed or pasted holds a whole code. */
export const wholeCode = (text: string) => codeFrom(text).replace("-", "").length === 8;

/**
 * Starting or joining a neighbourhood: makes this flat's id and secret the first time, shares its
 * snapshot, then goes in. Either way the one-time nudge has done its job.
 */
export function useEnterHood(): (how: "create" | "join", what: string) => Promise<Hood> {
  const state = useAppState();
  const dispatch = useDispatch();
  return useCallback(
    async (how, what) => {
      const mine = state.neighbourhood;
      let id = mine.flatId && mine.secret ? { flatId: mine.flatId, secret: mine.secret } : null;
      if (!id) {
        id = newIdentity();
        dispatch({ type: "hood/identity", ...id });
      }
      await hoodApi.share(id, publicFlat(state));
      const hood = how === "create" ? await hoodApi.create(id, what.trim()) : await hoodApi.join(id, codeFrom(what));
      dispatch({ type: "hood/joined", code: hood.code, name: hood.name });
      dispatch({ type: "hood/nudged" });
      sharedAgain();
      return hood;
    },
    [state, dispatch],
  );
}

/**
 * "Neighbours", in the "Your flat" sheet: the name friends see, the neighbourhoods this flat is in
 * with their invite codes and flats, and making or joining one.
 */
export function Neighbours({ hoods, onVisit, onChanged }: { hoods: Hood[]; onVisit?: (f: NeighbourFlat) => void; onChanged: () => void }) {
  const state = useAppState();
  const dispatch = useDispatch();
  const toast = useToast();
  const mine = state.neighbourhood;
  const [newName, setNewName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // whose gestures are open, from a friend's row
  const [greeting, setGreeting] = useState<string | null>(null);
  const online = !!serviceUrl();
  const enterHood = useEnterHood();

  const run = async (what: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await what();
    } catch (e) {
      setError(e instanceof HoodError ? e.message : "That didn't work. Try again soon.");
    } finally {
      setBusy(false);
    }
  };

  const enter = (how: "create" | "join") =>
    run(async () => {
      const hood = await enterHood(how, how === "create" ? newName : code);
      onChanged();
      if (how === "create") setNewName("");
      else setCode("");
      toast({ text: how === "create" ? `${hood.name} is ready: share its code` : `You're in ${hood.name}` });
    });

  const leave = (h: { code: string; name: string }) =>
    run(async () => {
      if (mine.flatId && mine.secret) await hoodApi.leave({ flatId: mine.flatId, secret: mine.secret }, h.code).catch((e) => {
        if (!(e instanceof HoodError && e.status === 404)) throw e; // already gone is fine
      });
      dispatch({ type: "hood/left", code: h.code });
      onChanged();
      toast({ text: `Left ${h.name}` });
    });

  /** Send a friend the invite: a link that opens straight into joining, or the code where there's no public address. */
  const share = async (h: { code: string; name: string }) => {
    const link = inviteLink(h.code);
    const text = link ? `Join my Lifeboard neighbourhood "${h.name}": ${link}` : `Join my Lifeboard neighbourhood "${h.name}" with the code ${showCode(h.code)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Lifeboard neighbourhood", text });
        return;
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(link ?? showCode(h.code));
      toast({ text: link ? "Invite link copied" : `Copied ${showCode(h.code)}` });
    } catch {
      toast({ text: `The code is ${showCode(h.code)}` });
    }
  };

  return (
    <section className="group hood" id="neighbours" aria-labelledby="hood-title">
      <h3 id="hood-title">Neighbours</h3>
      <p className="muted small">Friends in a neighbourhood see your flat behind theirs, and can look round it.</p>

      <label className="hood-name">
        <span>Your flat's name</span>
        <input
          type="text"
          value={mine.name}
          maxLength={40}
          placeholder="A neighbour"
          autoComplete="off"
          onChange={(e) => dispatch({ type: "hood/name", name: e.target.value })}
        />
      </label>

      {!online ? (
        <p className="notice small">Neighbourhoods aren't switched on for this copy of Lifeboard yet.</p>
      ) : (
        <>
          {mine.hoods.length > 0 && (
            <ul className="hood-list">
              {mine.hoods.map((h) => {
                const live = hoods.find((x) => x.code === h.code);
                const others = live?.flats.filter((f) => f.id !== mine.flatId) ?? [];
                return (
                  <li key={h.code} className="hood-card">
                    <div className="hood-head">
                      <strong className="hood-title">{live?.name ?? h.name}</strong>
                      <span className="hood-code" aria-label={`Invite code ${showCode(h.code).split("").join(" ")}`}>
                        {showCode(h.code)}
                      </span>
                    </div>
                    {others.length === 0 ? (
                      <p className="muted small">Nobody else yet. Send a friend the invite.</p>
                    ) : (
                      <ul className="hood-flats">
                        {others.map((f) => (
                          <li key={f.id}>
                            <span className="hood-flat-name">{flatName(f)}</span>
                            <span className="muted small">{levelName(f.level)}</span>
                            <button type="button" className="btn small ghost push" aria-expanded={greeting === f.id} onClick={() => setGreeting((was) => (was === f.id ? null : f.id))}>
                              Say hi
                            </button>
                            {onVisit && (
                              <button type="button" className="btn small ghost" onClick={() => onVisit(f)}>
                                Visit
                              </button>
                            )}
                            {greeting === f.id && <GestureBar flat={f} inline />}
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className="hood-actions">
                      <button type="button" className="btn small" onClick={() => share(h)}>
                        Invite
                      </button>
                      <button type="button" className="btn small ghost" disabled={busy} onClick={() => leave(h)}>
                        Leave
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <form
            className="row-form hood-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (code.trim()) enter("join");
            }}
          >
            <input type="text" aria-label="Invite code or link" placeholder="Code or invite link" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" autoCapitalize="characters" spellCheck={false} />
            <button type="submit" className="btn small" disabled={busy || !wholeCode(code)}>
              Join
            </button>
          </form>
          <form
            className="row-form hood-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (newName.trim()) enter("create");
            }}
          >
            <input type="text" aria-label="New neighbourhood's name" placeholder="Start one, like Our street" value={newName} maxLength={40} onChange={(e) => setNewName(e.target.value)} autoComplete="off" />
            <button type="submit" className="btn small" disabled={busy || !newName.trim()}>
              Start
            </button>
          </form>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </>
      )}

      <details className="hood-what">
        <summary>What others see</summary>
        <p className="small">
          Only your flat's name, what you've bought for it and your level. Never your tasks, plans, shopping, Korean, points, streak, where you are or your weather. To them it's
          always tidy, with their own time of day and weather outside.
        </p>
        <p className="small muted">
          A wave, a sticker or a plant you send is only which one it was, and who it's for: there are no messages. Nothing is sent until you start or join a neighbourhood, and leaving the last one deletes your flat from the service. Like any website, the service sees the address you
          connect from.
        </p>
      </details>
    </section>
  );
}
