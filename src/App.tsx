import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useAdmin, useAppState, useDispatch, useSync } from "./data/store";
import type { RoomId, SheetRoom } from "./data/types";
import { lampOn } from "./data/reducer";
import { ambience, readOverrides, useNow, useWeather } from "./data/environment";
import { skyPaint } from "./data/daylight";
import { formatTime, hhmmOf } from "./data/dates";
import { DEFAULT_PLACE, SKY_WORDS } from "./data/weather";
import { ROOMS } from "./scene/geometry";
import { buildGlance, publicGlance } from "./scene/glance";
import { FULL } from "./data/catalogue";
import { Precipitation } from "./scene/Precipitation";
import { ROOM_LABEL, Scene } from "./scene/Scene";
import { Sheet } from "./sheets/Sheet";
import { TasksSheet } from "./sheets/TasksSheet";
import { KitchenSheet, type KitchenTab } from "./sheets/KitchenSheet";
import { WeatherSheet } from "./sheets/WeatherSheet";
import { HearthSheet } from "./sheets/HearthSheet";
import { KoreanSheet } from "./sheets/KoreanSheet";
import { Glance } from "./Glance";
import { HomeSheet, Star } from "./sheets/HomeSheet";
import { flatName, joinFromHash, levelName, serviceUrl, useNeighbours, usePublish } from "./data/neighbourhood";
import { HoodNudge, JoinPrompt } from "./sheets/JoinPrompt";
import { AccountNudge, useAccountNudge } from "./sheets/Account";
import { UpdateNotices } from "./UpdateNotices";
import { TagIcon } from "./sheets/icons";
import { useSpecials } from "./data/specials";
import { useSpecialAlerts } from "./notify";
import { MicIcon, VoicePanel } from "./voice/VoicePanel";
import { useTaskActions } from "./useTaskActions";
import { WAKE_MS, dimmedAt, driftAt, readKioskFlags, useIdle, wakeOnly } from "./kiosk";
import type { Reserve } from "./scene/camera";

const FLAT_PREVIEW = new URLSearchParams(window.location.search).get("flat") === "full" ? FULL : undefined;
const ROOM_IDS: RoomId[] = ["study", "kitchen", "attic", "hearth", "bedroom"];
const SHEET_ROOMS = ROOMS.map((r) => r.id);
/** Each sheet is titled by what it holds; the room it opens from is its kicker. */
const SHEET_TITLE: Record<SheetRoom, string> = { study: "To do", kitchen: "Calendar", attic: "Weather", hearth: "Settings", bedroom: "Korean" };

const homeFromHash = () => window.location.hash === "#home";

function roomFromHash(): SheetRoom | null {
  const h = window.location.hash.slice(1);
  if (h === "shopping") return "kitchen";
  return SHEET_ROOMS.includes(h as SheetRoom) ? (h as SheetRoom) : null;
}

/** `#visit/<flat id>`: looking round a friend's flat. */
function visitFromHash(): string | null {
  const m = /^#visit\/(.+)$/.exec(window.location.hash);
  return m ? decodeURIComponent(m[1]) : null;
}

/** `#join=<code>`: someone followed an invite link. */
const joinCodeFromHash = () => joinFromHash(window.location.hash);

const tabFromHash = (): KitchenTab => (window.location.hash === "#shopping" ? "shopping" : "calendar");

/** Tablets and up: big enough to keep the glance panel up beside the flat. */
const ROOMY = "(min-width: 700px) and (min-height: 440px)";
/** Keep in step with the .rn-what rule in styles.css. */
const PHONE_NAV = "(max-width: 699px)";

function useMedia(query: string): boolean {
  const [on, setOn] = useState(() => typeof matchMedia === "function" && matchMedia(query).matches);
  useEffect(() => {
    if (typeof matchMedia !== "function") return;
    const m = matchMedia(query);
    const update = () => setOn(m.matches);
    update();
    m.addEventListener("change", update);
    return () => m.removeEventListener("change", update);
  }, [query]);
  return on;
}

/** Where an element ends, kept up to date as it changes size. */
function useReserve(el: HTMLElement | null): Reserve | null {
  const [r, setR] = useState<Reserve | null>(null);
  useLayoutEffect(() => {
    if (!el) return setR(null);
    const measure = () => {
      // measured without the kiosk drift, which only nudges it a few px
      const right = el.offsetLeft + el.offsetWidth;
      const bottom = el.offsetTop + el.offsetHeight;
      setR((p) => (p && p.right === right && p.bottom === bottom ? p : { right, bottom }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [el]);
  return r;
}

function typing(t: EventTarget | null): boolean {
  return t instanceof HTMLElement && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName));
}

export function App() {
  const state = useAppState();
  const dispatch = useDispatch();
  const realNow = useNow();
  const overrides = useMemo(() => readOverrides(window.location.search), []);
  // Melbourne until another town is chosen; the browser's location only when asked for
  const place = state.settings.followLocation ? undefined : (state.settings.place ?? DEFAULT_PLACE);
  const weather = useWeather(place);
  const w = weather.kind === "ready" || weather.kind === "error" ? weather.weather : undefined;
  const amb = ambience(realNow, w, overrides);
  // ?flat=full shows the flat with everything bought, to see what's ahead (or for screenshots)
  // the Korean word and Coles specials are the admin's alone; for anyone else the bedroom is just a room
  const admin = useAdmin();
  const glance = buildGlance(state, amb, FLAT_PREVIEW, admin);
  const sheetRooms = useMemo(() => ROOMS.filter((r) => admin || r.id !== "bedroom"), [admin]);
  // friends' flats, and keeping ours up to date for them (only once it's in a neighbourhood)
  const neighbours = useNeighbours(state);
  usePublish(state);
  // Coles specials for the watch list, and a phone notification for each new one
  const token = useSync().account()?.token;
  const specials = useSpecials(state, admin ? token : undefined);
  useSpecialAlerts(specials, admin ? state.watch : [], state.settings.colesPostcode, admin ? token : undefined);
  const onSale = specials.found.flatMap((f) => f.items.map((i) => i.name));
  const nightish = amb.phase === "night" || amb.phase === "dusk" || amb.phase === "dawn";
  const autoFor = useCallback((room: RoomId) => (room === "attic" ? nightish : amb.lampsAuto), [nightish, amb.lampsAuto]);
  const lit = Object.fromEntries(ROOM_IDS.map((r) => [r, lampOn(state, r, autoFor(r))])) as Record<RoomId, boolean>;
  // a friend's lamps go on and off by themselves; ours can be switched
  const autoLit = useMemo(() => Object.fromEntries(ROOM_IDS.map((r) => [r, autoFor(r)])) as Record<RoomId, boolean>, [autoFor]);

  // the hallway display
  const flags = useMemo(() => readKioskFlags(window.location.search), []);
  const kiosk = flags.kiosk ?? state.settings.kiosk;
  const lowPower = flags.lowPower ?? kiosk;
  const { idle, touchedAt } = useIdle(kiosk);
  const dimmed = kiosk && dimmedAt(amb.now, state.settings.dimFrom, state.settings.dimTo) && Date.now() - touchedAt > WAKE_MS;
  const drift = kiosk ? driftAt(realNow) : { x: 0, y: 0 };
  // A touch on a sleeping screen only wakes it; it doesn't also open whatever was under the finger.
  const sleeping = useRef(false);
  sleeping.current = kiosk && wakeOnly(idle, dimmed);
  const swallow = useRef(false);

  const [openRaw, setOpen] = useState<SheetRoom | null>(roomFromHash);
  const open = openRaw === "bedroom" && !admin ? null : openRaw;
  // "Your flat", where points buy things; the camera frames the room being shopped for
  const [homeOpen, setHomeOpen] = useState(homeFromHash);
  const [shopRoom, setShopRoom] = useState<RoomId>("bedroom");
  const [voice, setVoice] = useState(false);
  // looking round a friend's flat: nothing opens or switches, rooms only bring the camera closer
  const [visitId, setVisitId] = useState<string | null>(visitFromHash);
  const [visitRoom, setVisitRoom] = useState<RoomId | null>(null);
  // an invite being looked at, from a `#join=` link
  const [joinCode, setJoinCode] = useState<string | null>(joinCodeFromHash);
  const visiting = visitId ? (neighbours.flats.find((f) => f.id === visitId) ?? null) : null;
  const openVoice = useCallback(() => setVoice(true), []);
  const closeVoice = useCallback(() => setVoice(false), []);
  const framed = open ?? (homeOpen ? shopRoom : null);
  // the glance panel: always on the hallway display, and on any screen roomy enough to keep it beside the flat
  const roomy = useMedia(ROOMY);
  // phones have no card, so the room buttons say what each room holds, and Shopping gets its own
  const phoneNav = useMedia(PHONE_NAV);
  const showGlance = !visiting && !framed && !homeOpen && (kiosk || roomy);
  const [glanceEl, setGlanceEl] = useState<HTMLElement | null>(null);
  const reserve = useReserve(showGlance ? glanceEl : null);
  const [happy, setHappy] = useState(false);
  const happyTimer = useRef<number | undefined>(undefined);
  const returnFocus = useRef<HTMLElement | null>(null);

  const [kitchenTab, setKitchenTab] = useState<KitchenTab>(tabFromHash);
  const openRoom = useCallback((room: SheetRoom, tab?: KitchenTab) => {
    if (room === "bedroom" && !admin) return;
    if (!returnFocus.current && document.activeElement instanceof HTMLElement) returnFocus.current = document.activeElement;
    const t = room === "kitchen" ? (tab ?? "calendar") : undefined;
    if (room === "kitchen") setKitchenTab(t!);
    history.replaceState(null, "", `#${t === "shopping" ? "shopping" : room}`);
    setHomeOpen(false);
    setOpen(room);
  }, [admin]);
  const openHome = useCallback(() => {
    if (!returnFocus.current && document.activeElement instanceof HTMLElement) returnFocus.current = document.activeElement;
    history.replaceState(null, "", "#home");
    setOpen(null);
    setHomeOpen(true);
  }, []);
  const startVisit = useCallback((id: string) => {
    history.pushState(null, "", `#visit/${encodeURIComponent(id)}`);
    setOpen(null);
    setHomeOpen(false);
    setVoice(false);
    setVisitRoom(null);
    setVisitId(id);
  }, []);
  const endVisit = useCallback(() => {
    history.replaceState(null, "", window.location.pathname + window.location.search);
    setVisitId(null);
    setVisitRoom(null);
  }, []);
  const switchKitchen = useCallback((tab: KitchenTab) => {
    setKitchenTab(tab);
    history.replaceState(null, "", `#${tab === "shopping" ? "shopping" : "kitchen"}`);
  }, []);
  const close = useCallback(() => {
    history.replaceState(null, "", window.location.pathname + window.location.search);
    setOpen(null);
    setHomeOpen(false);
    returnFocus.current?.focus?.({ preventScroll: true });
    returnFocus.current = null;
  }, []);
  const toggleLamp = useCallback((room: RoomId) => dispatch({ type: "lamp/toggle", room, autoOn: autoFor(room) }), [dispatch, autoFor]);
  const cheer = useCallback(() => {
    setHappy(true);
    window.clearTimeout(happyTimer.current);
    happyTimer.current = window.setTimeout(() => setHappy(false), 2600);
  }, []);

  const { tick: tickTask } = useTaskActions();

  useEffect(() => {
    const onHash = () => {
      setOpen(roomFromHash());
      setHomeOpen(homeFromHash());
      setKitchenTab(tabFromHash());
      setVisitId(visitFromHash());
      setVisitRoom(null);
      setJoinCode(joinCodeFromHash());
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (visiting) {
        if (e.key === "Escape") {
          if (visitRoom) setVisitRoom(null);
          else endVisit();
        } else if (!typing(e.target) && !e.metaKey && !e.ctrlKey && !e.altKey) {
          const room = ROOMS.find((r) => r.key === e.key);
          if (room) setVisitRoom(room.id);
        }
        return;
      }
      if (e.key === "Escape" && (open || homeOpen)) {
        close();
        return;
      }
      if (typing(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      const room = sheetRooms.find((r) => r.key === e.key);
      if (room) openRoom(room.id);
      else if (e.key === "m" || e.key === "M") setVoice(true);
      else if ((e.key === "l" || e.key === "L") && open) toggleLamp(open);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, homeOpen, close, openRoom, toggleLamp, visiting, visitRoom, endVisit, sheetRooms]);

  const describe = (room: SheetRoom): string => {
    switch (room) {
      case "study":
        return `Study: ${glance.openTasks === 0 ? "nothing to do" : `${glance.openTasks} to do`}`;
      case "kitchen":
        return `Kitchen: calendar${glance.nextEvent ? `, next ${glance.nextEvent.title} ${glance.nextEvent.when}` : ", nothing planned"}; shopping, ${
          glance.shopping.count ? `${glance.shopping.count} on the list` : "list empty"
        }`;
      case "attic":
        return `Terrace: weather${glance.temp ? `, ${glance.temp} and ${SKY_WORDS[amb.sky].toLowerCase()}` : ""}`;
      case "hearth":
        return state.settings.kiosk
          ? `Living room: settings; hallway display on, dims ${state.settings.dimFrom}–${state.settings.dimTo}`
          : "Living room: settings, lamps and the hallway display";
      case "bedroom":
        return glance.korean ? `Bedroom: Korean word of the day, ${glance.korean.ko}, ${glance.korean.en}` : "Bedroom";
    }
  };

  const endJoin = useCallback(
    (joined: boolean) => {
      history.replaceState(null, "", window.location.pathname + window.location.search);
      setJoinCode(null);
      if (joined) neighbours.refresh();
    },
    [neighbours.refresh],
  );
  /** From the nudge: Your flat, scrolled to Neighbours. */
  const findNeighbours = useCallback(() => {
    openHome();
    window.setTimeout(() => document.getElementById("neighbours")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }), 400);
  }, [openHome]);
  // once, in a browser keeping its lists to itself: accounts; then, to a flat in no neighbourhood, neighbours
  const [offerAccount, accountOffered] = useAccountNudge();
  const quiet = !visiting && !open && !homeOpen && !voice && !joinCode && !dimmed && !kiosk;
  const accountNudge = offerAccount && quiet;
  const nudge = !offerAccount && !!serviceUrl() && !state.neighbourhood.nudged && state.neighbourhood.hoods.length === 0 && !visiting && !open && !homeOpen && !voice && !joinCode && !dimmed;

  const paint = skyPaint(amb.phase, amb.sky);
  const time = formatTime(hhmmOf(amb.now), state.settings.clock);

  return (
    <div
      className={`app${open || homeOpen ? " has-sheet" : ""}${showGlance ? " has-glance" : ""}${amb.dark > 0.45 ? " is-dark" : ""}${kiosk ? " is-kiosk" : ""}${kiosk && idle ? " is-idle" : ""}${lowPower ? " low-power" : ""}`}
      style={{
        ["--sky-top" as string]: paint.top,
        ["--sky-bottom" as string]: paint.bottom,
        ["--dx" as string]: `${drift.x}px`,
        ["--dy" as string]: `${drift.y}px`,
        ["--stage-left" as string]: `${showGlance && reserve ? reserve.right + 8 : 0}px`,
      }}
      onPointerDownCapture={() => {
        swallow.current = sleeping.current;
      }}
      onClickCapture={(e) => {
        if (swallow.current) {
          e.stopPropagation();
          e.preventDefault();
          swallow.current = false;
        }
      }}
    >
      <h1 className="sr-only">Lifeboard</h1>
      <Scene
        amb={amb}
        glance={visiting ? publicGlance(visiting.owned, glance) : glance}
        lit={visiting ? autoLit : lit}
        open={visiting ? visitRoom : framed}
        frameUnbuilt={!visiting && !open && homeOpen}
        catHappy={happy}
        lowPower={lowPower}
        describe={visiting ? (r) => `${ROOM_LABEL[r]}: look closer` : describe}
        onOpen={visiting ? (r) => setVisitRoom((was) => (was === r ? null : r)) : openRoom}
        onClose={visiting ? () => setVisitRoom(null) : close}
        onLamp={visiting ? undefined : toggleLamp}
        onPet={cheer}
        reserve={showGlance ? reserve : null}
        neighbours={visiting ? neighbours.flats.filter((f) => f.id !== visiting.id) : neighbours.flats}
        autoLit={autoLit}
        onVisit={startVisit}
        label={visiting ? `${flatName(visiting)}, a friend's flat` : undefined}
        sheets={!visiting}
        closed={visiting || admin ? undefined : ["bedroom"]}
      />
      <Precipitation sky={amb.sky} dark={amb.dark} lowPower={lowPower} />
      {showGlance && (
        <Glance
          ref={setGlanceEl}
          time={time}
          facts={glance}
          sky={amb.sky}
          night={nightish && amb.phase !== "dawn"}
          weather={w}
          now={amb.now}
          unit={state.settings.unit}
          clock={state.settings.clock}
          onTick={tickTask}
          onCheer={cheer}
          onMore={() => openRoom("study")}
          onShopping={() => openRoom("kitchen", "shopping")}
          onSale={onSale}
          meaning={state.settings.koreanMeaning}
          koreanAudio={state.settings.koreanCardAudio}
          onKorean={() => openRoom("bedroom")}
          onHome={openHome}
          onVoice={openVoice}
        />
      )}

      {visiting && (
        <div className="visit-banner" role="region" aria-label="Visiting">
          <p>
            Visiting <strong>{flatName(visiting)}</strong>
            {levelName(visiting.level) && <span className="muted"> · {levelName(visiting.level)}</span>}
          </p>
          <button type="button" className="btn small" onClick={endVisit}>
            ← Home
          </button>
        </div>
      )}
      {!visiting && (
        <header className="topbar">
          <p className="brand">
            <svg className="mark" viewBox="0 0 20 20" aria-hidden="true">
              <rect x="1.5" y="1.5" width="17" height="17" rx="5" fill="currentColor" />
              <rect x="5.5" y="5.5" width="3.6" height="3.6" rx="1" fill="#FFC86B" />
              <rect x="10.9" y="5.5" width="3.6" height="3.6" rx="1" fill="#FBF7EF" opacity="0.35" />
              <rect x="5.5" y="10.9" width="3.6" height="3.6" rx="1" fill="#FBF7EF" opacity="0.35" />
              <rect x="10.9" y="10.9" width="3.6" height="3.6" rx="1" fill="#FFC86B" />
            </svg>
            Lifeboard
          </p>
          {onSale.length > 0 && (
            <button type="button" className="sale-pill" onClick={() => openRoom("kitchen", "shopping")} aria-label={`On special at Coles: ${onSale.join(", ")}`}>
              <TagIcon size={14} />
              {onSale.length}
            </button>
          )}
          <button type="button" className="mic-pill" onClick={openVoice} aria-label="Voice: say or type a command" title="Voice (M)">
            <MicIcon size={16} />
          </button>
          <button type="button" className="pts-pill" onClick={openHome} aria-label={`Your flat: ${state.game.points} points`}>
            <Star size={14} />
            {state.game.points}
          </button>
          <p className="stamp">
            <time dateTime={amb.now.toISOString()}>{time}</time>
            {glance.temp && (
              <span>
                {" "}
                · {glance.temp} {SKY_WORDS[amb.sky].toLowerCase()}
              </span>
            )}
          </p>
        </header>
      )}

      {!visiting && (
        <nav className="room-nav" aria-label="Rooms">
          {sheetRooms.map((r) => {
            // with its own Shopping button, the kitchen's button stands for the calendar alone
            const shopping = phoneNav && r.id === "kitchen" && open === "kitchen" && kitchenTab === "shopping";
            const pressed = open === r.id && !shopping;
            return (
              <Fragment key={r.id}>
                <button type="button" aria-pressed={pressed} onClick={() => (pressed ? close() : openRoom(r.id))}>
                  <kbd aria-hidden="true">{r.key}</kbd> <span className="rn-room">{ROOM_LABEL[r.id]}</span>
                  <span className="rn-what">{SHEET_TITLE[r.id]}</span>
                </button>
                {phoneNav && r.id === "kitchen" && (
                  <button type="button" aria-pressed={shopping} onClick={() => (shopping ? close() : openRoom("kitchen", "shopping"))}>
                    Shopping
                  </button>
                )}
              </Fragment>
            );
          })}
        </nav>
      )}

      {open && (
        <Sheet title={open === "kitchen" && kitchenTab === "shopping" ? "Shopping" : SHEET_TITLE[open]} kicker={ROOM_LABEL[open]} onClose={close}>
          {open === "study" && <TasksSheet now={amb.now} onCompleted={cheer} />}
          {open === "kitchen" && <KitchenSheet now={amb.now} tab={kitchenTab} onTab={switchKitchen} specials={specials} />}
          {open === "attic" && <WeatherSheet status={weather} now={amb.now} place={place} />}
          {open === "hearth" && <HearthSheet lit={lit} onLamp={toggleLamp} />}
          {open === "bedroom" && <KoreanSheet now={amb.now} />}
        </Sheet>
      )}
      {homeOpen && !open && (
        <Sheet title="Your flat" kicker="Points" onClose={close}>
          <HomeSheet room={shopRoom} onRoom={setShopRoom} now={amb.now} hoods={neighbours.hoods} onVisit={(f) => startVisit(f.id)} onHoodsChanged={neighbours.refresh} />
        </Sheet>
      )}
      {!open && !homeOpen && !voice && !visiting && (
        <button type="button" className="voice-fab" onClick={openVoice} aria-label="Voice: say or type a command">
          <MicIcon size={26} />
        </button>
      )}
      {voice && <VoicePanel onClose={closeVoice} weather={w} now={amb.now} />}
      <UpdateNotices hold={!quiet} />
      {accountNudge && <AccountNudge onDone={accountOffered} />}
      {nudge && <HoodNudge onOpen={findNeighbours} />}
      {joinCode && <JoinPrompt code={joinCode} onClose={endJoin} />}
      {dimmed && <div className="dim" aria-hidden="true" />}
    </div>
  );
}
