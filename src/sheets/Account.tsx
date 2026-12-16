import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useSync, useTick } from "../data/store";
import { cloudApi, cloudOn, homeCodeFrom, homeFromHash, homeInviteLink, type CloudMe, type CloudMember } from "../data/cloud";
import { isApp } from "../PairScreen";

const MIN_PASSWORD = 8;

export function ago(ms: number): string {
  const min = Math.round((Date.now() - ms) / 60e3);
  if (min < 2) return "just now";
  if (min < 60) return `${min} minutes ago`;
  const h = Math.round(min / 60);
  if (h < 36) return `${h} ${h === 1 ? "hour" : "hours"} ago`;
  return `${Math.round(h / 24)} days ago`;
}

/** Escape closes; other keys stay with the card, so a room's number doesn't open a sheet behind it. */
function useCardKeys(onEscape: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onEscape();
      } else if (!(e.target instanceof HTMLInputElement)) e.stopPropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  });
}

/**
 * Sign in, or make an account. The password is stretched on this device before anything is
 * sent, which takes a moment on a phone.
 */
export function SignInForm({ invite, onDone, first = "signin" }: { invite?: string; onDone?: () => void; first?: "signin" | "create" }) {
  const { signIn } = useSync();
  const [mode, setMode] = useState<"signin" | "create">(first);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const create = mode === "create";

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (create && password.length < MIN_PASSWORD) return setError(`A password needs at least ${MIN_PASSWORD} characters.`);
    if (create && password !== again) return setError("The two passwords aren’t the same.");
    setBusy(true);
    setError("");
    const err = await signIn(email, password, { create, invite });
    setBusy(false);
    if (err) setError(err);
    else onDone?.();
  };

  return (
    <form className="account-form" onSubmit={submit}>
      <div className="segmented account-tabs" role="tablist" aria-label="Sign in or create an account">
        <button type="button" role="tab" aria-selected={!create} onClick={() => (setMode("signin"), setError(""))}>
          Sign in
        </button>
        <button type="button" role="tab" aria-selected={create} onClick={() => (setMode("create"), setError(""))}>
          Create an account
        </button>
      </div>
      <label>
        <span>Email</span>
        <input type="email" autoComplete={create ? "email" : "username"} autoCapitalize="none" spellCheck={false} required value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label>
        <span>Password</span>
        <input type="password" autoComplete={create ? "new-password" : "current-password"} required minLength={create ? MIN_PASSWORD : undefined} value={password} onChange={(e) => setPassword(e.target.value)} />
      </label>
      {create && (
        <label>
          <span>Password again</span>
          <input type="password" autoComplete="new-password" required value={again} onChange={(e) => setAgain(e.target.value)} />
        </label>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="btn" disabled={busy}>
        {busy ? (create ? "Making your account…" : "Signing in…") : create ? (invite ? "Create an account and join" : "Create an account") : invite ? "Sign in and join" : "Sign in"}
      </button>
      <p className="muted small">
        {create
          ? "Your lists are kept encrypted on Lifeboard’s service, and your password never leaves this device. There’s no reset by email yet, so keep the password somewhere safe."
          : "What’s on this device now stays saved here. If your account is new, it moves in."}
      </p>
    </form>
  );
}

/** A card over the app with the sign-in form. */
export function AccountDialog({ invite, onClose, title, intro }: { invite?: string; onClose: () => void; title?: string; intro?: ReactNode }) {
  useCardKeys(onClose);
  return (
    <div className="pair-screen" role="dialog" aria-modal="true" aria-labelledby="account-h">
      <div className="pair-card account-card">
        <p className="kicker">Lifeboard</p>
        <h2 id="account-h">{title ?? (invite ? "Join a shared home" : "Your lists, everywhere")}</h2>
        <p className="muted">{intro ?? (invite ? "You’ve been invited to share a home’s lists. Sign in or create an account to join." : "Sign in on your phone and your computer to have the same tasks, plans and shopping on both.")}</p>
        <SignInForm invite={invite} onDone={onClose} />
        <button type="button" className="btn small ghost" onClick={onClose}>
          Not now
        </button>
      </div>
    </div>
  );
}

/** Settings → Your account. */
export function AccountSettings() {
  const sync = useSync();
  const { status } = sync;
  const [dialog, setDialog] = useState(false);
  if (status.mode !== "cloud") {
    if (!cloudOn()) return null;
    return (
      <section className="group">
        <h3>Your account</h3>
        <p className="muted small">Sign in to have the same lists on your phone and your computer, and to share them with the people you live with.</p>
        <button type="button" className="btn" onClick={() => setDialog(true)}>
          Sign in or create an account
        </button>
        {dialog && <AccountDialog onClose={() => setDialog(false)} />}
      </section>
    );
  }
  return <SignedIn />;
}

function SignedIn() {
  const { status, account, signOut, joinHome, leaveHome, deleteAccount } = useSync();
  const [me, setMe] = useState<CloudMe | null>(null);
  const [members, setMembers] = useState<CloudMember[]>([]);
  const [invite, setInvite] = useState<{ code: string; until: number } | null>(null);
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  useTick(60_000);
  const c = account();
  const token = c?.token;

  const refresh = () => {
    if (token)
      void cloudApi.me(token).then(
        (m) => {
          setMe(m);
          // only a shared home has anyone to list
          if (m.people > 1) void cloudApi.members(token).then((r) => setMembers(Array.isArray(r?.members) ? r.members : []), () => undefined);
          else setMembers([]);
        },
        () => undefined,
      );
  };
  // who shares the home, and where it's signed in, can change while this is open
  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 30_000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, c?.home]);
  if (status.mode !== "cloud" || !c) return null;

  const others = me ? me.people - 1 : 0;
  const link = invite ? homeInviteLink(invite.code) : null;

  const makeInvite = async () => {
    setError("");
    try {
      setInvite(await cloudApi.invite(c.token));
    } catch (e) {
      setError(e instanceof Error ? e.message : "That didn't work.");
    }
  };

  const join = async (e: FormEvent) => {
    e.preventDefault();
    const clean = homeCodeFrom(code);
    if (!clean) return;
    if (!confirm(others === 0 ? "Join that home? Its lists take the place of this one’s, which are deleted." : "Join that home? You’ll stop sharing this one, and see the new home’s lists instead.")) return;
    setError("");
    const err = await joinHome(clean);
    if (err) setError(err);
    else {
      setCode("");
      setMessage("You’ve joined the home. Its lists are on their way.");
    }
  };

  return (
    <section className="group account">
      <h3>Your account</h3>
      <p className="sync-line">
        <span className={`sync-dot${status.online ? " on" : ""}`} aria-hidden="true" />
        <span>
          Signed in as <strong>{status.email}</strong>.{" "}
          {status.online
            ? "Your lists are the same on every device you sign in on."
            : status.pending
              ? `Offline: ${status.pending} ${status.pending === 1 ? "change" : "changes"} will be sent when it’s back.`
              : "Offline right now; showing the last copy."}
        </span>
      </p>

      <h4>Sharing this home</h4>
      <p className="muted small">{others > 0 ? `Shared with ${others} other ${others === 1 ? "person" : "people"}.` : "Just you so far. Invite the people you live with to share these lists."}</p>
      {invite ? (
        <div className="pair-code" role="status">
          <p className="muted small">Send them this link, or the code. It works for a week, for anyone who has it.</p>
          <p className="pair-digits">{invite.code}</p>
          {link && (
            <button
              type="button"
              className="btn small"
              onClick={() => {
                void navigator.clipboard?.writeText(link).then(() => setCopied(true));
              }}
            >
              {copied ? "Link copied" : "Copy the invite link"}
            </button>
          )}
          <button
            type="button"
            className="btn small ghost"
            onClick={async () => {
              setError("");
              try {
                await cloudApi.revokeInvites(c.token);
                setInvite(null);
                setCopied(false);
                setMessage("Cancelled. No invite to this home works now.");
              } catch (e) {
                setError(e instanceof Error ? e.message : "That didn't work.");
              }
            }}
          >
            Cancel this invite
          </button>
        </div>
      ) : (
        <button type="button" className="btn small" onClick={makeInvite}>
          Invite someone
        </button>
      )}
      {others > 0 && members.length > 0 && (
        <ul className="paired">
          {members.map((p) => (
            <li key={p.id}>
              <span>
                {p.email}
                {p.you && <span className="muted small"> · you</span>}
              </span>
              {!p.you && (
                <button
                  type="button"
                  className="chip-btn"
                  onClick={async () => {
                    if (!confirm(`Remove ${p.email} from this home? They won’t see these lists change any more, and any invites you’ve sent stop working.`)) return;
                    setError("");
                    try {
                      await cloudApi.removeMember(c.token, p.id);
                      setInvite(null);
                      setMessage(`${p.email} has been removed.`);
                    } catch (e) {
                      setError(e instanceof Error ? e.message : "That didn't work.");
                    }
                    refresh();
                  }}
                >
                  Remove
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <form className="add-form" onSubmit={join}>
        <label className="sr-only" htmlFor="home-code">
          Invite code
        </label>
        <input id="home-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Have an invite? XXXX-XXXX" autoCapitalize="characters" autoCorrect="off" spellCheck={false} />
        <button type="submit" className="btn" disabled={!homeCodeFrom(code)}>
          Join
        </button>
      </form>
      {others > 0 && (
        <button
          type="button"
          className="btn small ghost"
          onClick={async () => {
            if (!confirm("Leave this home? You’ll get a home of your own, starting with a copy of these lists. The others keep theirs.")) return;
            const err = await leaveHome();
            if (err) setError(err);
          }}
        >
          Leave this home
        </button>
      )}

      {me && (
        <>
          <h4>Signed in on</h4>
          <ul className="paired">
            {(me.sessions ?? []).map((s) => (
              <li key={s.id}>
                <span>
                  {s.name}
                  <span className="muted small"> · {s.current ? "this device" : `seen ${ago(s.seen)}`}</span>
                </span>
                {!s.current && (
                  <button
                    type="button"
                    className="chip-btn"
                    onClick={async () => {
                      if (!confirm(`Sign out ${s.name}?`)) return;
                      await cloudApi.endSession(c.token, s.id).catch(() => undefined);
                      refresh();
                    }}
                  >
                    Sign out
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}

      {message && (
        <p className="muted small" role="status">
          {message}
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <div className="account-actions">
        <button
          type="button"
          className="btn small ghost"
          onClick={() => {
            if (confirm("Sign out on this device? Your lists stay in your account; this device goes back to what it had before.")) void signOut();
          }}
        >
          Sign out
        </button>
      </div>
      <ChangePassword email={c.email} token={c.token} onDone={(n) => setMessage(n ? `Password changed. ${n} other ${n === 1 ? "device was" : "devices were"} signed out.` : "Password changed.")} />
      <DeleteAccount onDelete={deleteAccount} />
    </section>
  );
}

function ChangePassword({ email, token, onDone }: { email: string; token: string; onDone: (signedOut: number) => void }) {
  const [old, setOld] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDetailsElement>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (next.length < MIN_PASSWORD) return setError(`A password needs at least ${MIN_PASSWORD} characters.`);
    if (next !== again) return setError("The two new passwords aren’t the same.");
    setBusy(true);
    setError("");
    try {
      const r = await cloudApi.changePassword(token, email, old, next);
      setOld("");
      setNext("");
      setAgain("");
      if (box.current) box.current.open = false;
      onDone(r.signedOut);
    } catch (err) {
      setError(err instanceof Error ? err.message : "That didn't work.");
    }
    setBusy(false);
  };
  return (
    <details className="account-more" ref={box}>
      <summary>Change the password</summary>
      <form className="account-form" onSubmit={submit}>
        <input type="email" autoComplete="username" value={email} readOnly hidden />
        <label>
          <span>Current password</span>
          <input type="password" autoComplete="current-password" required value={old} onChange={(e) => setOld(e.target.value)} />
        </label>
        <label>
          <span>New password</span>
          <input type="password" autoComplete="new-password" required value={next} onChange={(e) => setNext(e.target.value)} />
        </label>
        <label>
          <span>New password again</span>
          <input type="password" autoComplete="new-password" required value={again} onChange={(e) => setAgain(e.target.value)} />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn small" disabled={busy}>
          {busy ? "Changing…" : "Change it"}
        </button>
        <p className="muted small">Your other devices are signed out, and sign in again with the new one.</p>
      </form>
    </details>
  );
}

function DeleteAccount({ onDelete }: { onDelete: (password: string) => Promise<string | undefined> }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!confirm("Delete your account for good? If nobody else shares your home, its lists are deleted too.")) return;
    setBusy(true);
    setError((await onDelete(password)) ?? "");
    setBusy(false);
  };
  return (
    <details className="account-more">
      <summary>Delete the account</summary>
      <form className="account-form" onSubmit={submit}>
        <p className="muted small">Your account and its sign-ins go at once. So do the home’s lists, unless someone else shares it. This device goes back to what it had before you signed in.</p>
        <label>
          <span>Password</span>
          <input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn small danger" disabled={busy}>
          {busy ? "Deleting…" : "Delete my account"}
        </button>
      </form>
    </details>
  );
}

/**
 * Over the app: being signed out by the service (from another device, or a new password), and
 * following a home invite link (`#home=<code>`).
 */
export function AccountOverlays() {
  const { status, signedOut, dismissSignedOut, joinHome } = useSync();
  const [invite, setInvite] = useState<string | null>(() => homeFromHash(location.hash));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const onHash = () => setInvite(homeFromHash(location.hash));
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const endInvite = () => {
    history.replaceState(null, "", location.pathname + location.search);
    setInvite(null);
    setError("");
  };

  if (invite && cloudOn()) {
    if (status.mode !== "cloud") return <AccountDialog invite={invite} onClose={endInvite} />;
    return (
      <InviteCard
        onClose={endInvite}
        busy={busy}
        error={error}
        onJoin={async () => {
          setBusy(true);
          const err = await joinHome(invite);
          setBusy(false);
          if (err) setError(err);
          else endInvite();
        }}
      />
    );
  }
  if (signedOut && status.mode === "local")
    return <AccountDialog title="You’ve been signed out" intro={`${signedOut} This device is back to what it had before.`} onClose={dismissSignedOut} />;
  return null;
}

function InviteCard({ onJoin, onClose, busy, error }: { onJoin: () => void; onClose: () => void; busy: boolean; error: string }) {
  useCardKeys(onClose);
  return (
    <div className="pair-screen" role="dialog" aria-modal="true" aria-labelledby="invite-h">
      <div className="pair-card">
        <p className="kicker">Lifeboard</p>
        <h2 id="invite-h">Join a shared home?</h2>
        <p className="muted">You’ll see the shared home’s lists on all your devices instead of your own. If nobody else shares yours, its lists are deleted.</p>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button type="button" className="btn" onClick={onJoin} disabled={busy} autoFocus>
          {busy ? "Joining…" : "Join"}
        </button>
        <button type="button" className="btn small ghost" onClick={onClose}>
          Not now
        </button>
      </div>
    </div>
  );
}

const NUDGED = "lifeboard:account-nudged";

/** Whether to offer accounts once, in a browser that keeps its lists to itself. */
export function useAccountNudge(): [boolean, () => void] {
  const { status, chosen } = useSync();
  const [done, setDone] = useState(() => {
    try {
      return !!localStorage.getItem(NUDGED);
    } catch {
      return true;
    }
  });
  const show = !done && cloudOn() && status.mode === "local" && !chosen && !isApp();
  return [
    show,
    () => {
      localStorage.setItem(NUDGED, "1");
      setDone(true);
    },
  ];
}

/** Shown once: what accounts are for, and a way in. Either button puts it away for good. */
export function AccountNudge({ onDone }: { onDone: () => void }) {
  const [dialog, setDialog] = useState(false);
  return (
    <>
      <aside className="hood-nudge" aria-label="Your account">
        <p>
          <strong>On your phone too</strong>
          <span>Sign in to have the same lists on your phone and your computer, and share them with the people you live with.</span>
        </p>
        <div className="join-actions">
          <button type="button" className="btn small" onClick={() => setDialog(true)}>
            Sign in
          </button>
          <button type="button" className="btn small ghost" onClick={onDone}>
            Not now
          </button>
        </div>
      </aside>
      {dialog && <AccountDialog onClose={onDone} />}
    </>
  );
}
