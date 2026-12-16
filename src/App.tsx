import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useAdmin, useAppState, useDispatch, useSync } from "./data/store";
import type { RoomId, SheetRoom } from "./data/types";
import { lampOn } from "./data/reducer";
import { ambience, readOverrides, useNow, useWeather } from "./data/environment";
import { skyPaint } from "./data/daylight";
import { dayKey, formatTime, hhmmOf } from "./data/dates";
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
import { Glance, PhoneToday } from "./Glance";
import { WeekCard, WeekHall, WeekRow, WeekSheet, useWeekCard } from "./WeekCard";
import { reviewDay } from "./data/review";
import { HomeSheet, Star } from "./sheets/HomeSheet";
import { flatName, joinFromHash, levelName, serviceUrl, useNeighbours, usePublish } from "./data/neighbourhood";
import { cleanLook, DEFAULT_LOOK, lookFor } from "./data/look";
import { visitorAt } from "./data/visits";
import { HoodNudge, JoinPrompt } from "./sheets/JoinPrompt";
import { GestureBar } from "./sheets/GestureBar";
import { useGestures } from "./data/useGestures";
import { doorStickers } from "./data/gestures";
import { AccountNudge, useAccountNudge } from "./sheets/Account";
import { UpdateNotices } from "./UpdateNotices";
import { applyUpdate, useUpdates } from "./update";
import { Crash } from "./Crash";
import { HouseIcon, ListIcon, TagIcon } from "./sheets/icons";
import { ListView } from "./ListView";
import { useSpecials } from "./data/specials";
import { useSpecialAlerts } from "./notify";
import { MicIcon, VoicePanel } from "./voice/VoicePanel";
import { useTaskActions } from "./useTaskActions";
import { useSentence } from "./voice/useSentence";
import { ensureWidgetKey, takePendingSentence } from "./quickAdd";

import { useReaction } from "./useReaction";
import { asleep } from "./scene/avatarSpot";
import { WAKE_MS, dimmedAt, driftAt, readKioskFlags, useIdle, viewFromSearch, wakeOnly } from "./kiosk";
import type { Reserve } from "./scene/camera";
import { fireworksNow, readSeasonOverride, seasonFor } from "./data/season";

const FLAT_PREVIEW = new URLSearchParams(window.location.search).get("flat") === "full" ? FULL : undefined;
/** `?pixel=0` or `?pixel=1`: smooth or pixel art on this page, whatever Settings says. */
/** `?pixelsize=1` to `4`: screen pixels per art pixel on this page, whatever Settings says. */
const PIXEL_SIZE_PREVIEW = ((p) => (p && /^[1-4]$/.test(p) ? Number(p) : undefined))(new URLSearchParams(window.location.search).get("pixelsize"));
/** `?season=christmas|newyear|seollal|chuseok|halloween|none`: dress the flat for that on this page, whatever the date. */
const SEASON_PREVIEW = readSeasonOverride(window.location.search);
const PIXEL_PREVIEW = ((p) => (p === "0" ? false : p === "1" ? true : undefined))(new URLSearchParams(window.location.search).get("pixel"));
const VIEW_PREVIEW = viewFromSearch(window.location.search);
/** `?visit=Name`: someone dropping by now, for trying the look out (nothing is saved). */
const VISIT_PREVIEW = new URLSearchParams(window.location.search).get("visit")?.slice(0, 18) || undefined;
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
/** How long the hallway display leaves a sheet (or a visit, or the voice panel) open untouched. */
const KIOSK_HOME_MS = 90_000;
/** How long without the hub or account before the card says it's showing the last copy. */
const STALE_MS = 5 * 60_000;
/** How long the hallway display waits untouched before switching to a new version. */
const KIOSK_UPDATE_MS = 10 * 60_000;
/** A landscape hallway display big enough for the two-column card (the Pi's 1280×720, say). Keep in step with .glance.is-wide in styles.css. */
const WIDE_HALL = "(min-width: 1000px) and (min-height: 600px) and (min-aspect-ratio: 4/3)";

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
  // seasonal decorations follow the scene's clock (so ?time= previews work) and the household's switch
  const today = dayKey(amb.now);
  const season = useMemo(() => seasonFor(today, { enabled: state.settings.seasonal !== false, lat: state.settings.place?.lat, preview: SEASON_PREVIEW }), [today, state.settings.seasonal, state.settings.place?.lat]);
  const fireworks = season.on.includes("newyear") && amb.dark > 0.5 && (SEASON_PREVIEW === "newyear" || fireworksNow(today, amb.now.getHours()));
  // ?flat=full shows the flat with everything bought, to see what's ahead (or for screenshots)
  // the Korean word and Coles specials are the admin's alone; for anyone else the bedroom is just a room
  const admin = useAdmin();
  // friends' flats, and keeping ours up to date for them (only once it's in a neighbourhood)
  const neighbours = useNeighbours(state);
  usePublish(state);
  // what neighbours left for us: stickers on the door, gifts (which become plants in state), a toast for each
  const gestures = useGestures(neighbours.tick);
  const stickers = doorStickers(gestures, realNow.getTime());
  const glance = buildGlance(state, amb, FLAT_PREVIEW, admin, w, stickers);
  const sheetRooms = useMemo(() => ROOMS.filter((r) => admin || r.id !== "bedroom"), [admin]);
  // Coles specials for the watch list, and a phone notification for each new one
  const sync = useSync();
  const token = sync.account()?.token;
  // shared lists that haven't reached the hub or account for a while: the card says it's showing the last copy
  const offline = (sync.status.mode === "hub" || sync.status.mode === "cloud") && !sync.status.online;
  const [offlineSince, setOfflineSince] = useState<number | null>(null);
  useEffect(() => setOfflineSince(offline ? Date.now() : null), [offline]);
  const stale = offlineSince !== null && realNow.getTime() - offlineSince > STALE_MS;
  // quick add on Android: the widget's key for this account, and anything it left for the app
  const runSentence = useSentence(w);
  useEffect(() => {
    const check = () => {
      if (document.visibilityState !== "visible") return;
      if (token) void ensureWidgetKey(token);
      void takePendingSentence().then((text) => text && runSentence(text));
    };
    check();
    document.addEventListener("visibilitychange", check);
    // the app's own "resume", when it comes back from the widget
    document.addEventListener("resume", check);
    return () => {
      document.removeEventListener("visibilitychange", check);
      document.removeEventListener("resume", check);
    };
  }, [token, runSentence]);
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

  // the house, or a plain list of everything (this screen's own choice; `?view=` for this visit)
  const [viewPreview, setViewPreview] = useState(VIEW_PREVIEW);
  const listView = (viewPreview ?? state.settings.view) === "list";
  // light or dark pages: this screen's choice, or the device's own when it's set to match
  const deviceDark = useMedia("(prefers-color-scheme: dark)");
  const themeDark = state.settings.theme === "dark" || (state.settings.theme === "system" && deviceDark);
  useEffect(() => {
    document.documentElement.classList.toggle("theme-dark", themeDark);
    document.documentElement.style.colorScheme = themeDark ? "dark" : "light";
  }, [themeDark]);
  const toggleView = useCallback(() => {
    setViewPreview(undefined);
    dispatch({ type: "settings/set", patch: { view: listView ? "house" : "list" } });
  }, [dispatch, listView]);

  const [openRaw, setOpen] = useState<SheetRoom | null>(roomFromHash);
  const [kitchenTab, setKitchenTab] = useState<KitchenTab>(tabFromHash);
  // in the list view the to-dos and the shopping are on the page already, so their sheets don't open
  const onPage = listView && (openRaw === "study" || (openRaw === "kitchen" && kitchenTab === "shopping"));
  const open = (openRaw === "bedroom" && !admin) || onPage ? null : openRaw;
  // "Your flat", where points buy things; the camera frames the room being shopped for
  const [homeOpen, setHomeOpen] = useState(homeFromHash);
  // the weekly look back: the day whose week it shows
  const [weekDay, setWeekDay] = useState<string | null>(null);
  const [shopRoom, setShopRoom] = useState<RoomId>("bedroom");
  const [voice, setVoice] = useState(false);
  // looking round a friend's flat: nothing opens or switches, rooms only bring the camera closer
  const [visitId, setVisitId] = useState<string | null>(visitFromHash);
  const [visitRoom, setVisitRoom] = useState<RoomId | null>(null);
  // an invite being looked at, from a `#join=` link
  const [joinCode, setJoinCode] = useState<string | null>(joinCodeFromHash);
  const visiting = visitId ? (neighbours.flats.find((f) => f.id === visitId) ?? null) : null;
  // a friend's flat is always shown as the house
  const list = listView && !visiting;
  // a neighbour dropping by, a few times a day
  const dropIn = VISIT_PREVIEW ? { id: `preview-${VISIT_PREVIEW}`, name: VISIT_PREVIEW } : visitorAt(amb.now, neighbours.flats);
  const guest = dropIn ? { look: cleanLook((dropIn as { look?: unknown }).look) ?? lookFor(dropIn.id), name: flatName(dropIn) } : null;
  const openVoice = useCallback(() => setVoice(true), []);
  const closeVoice = useCallback(() => setVoice(false), []);
  const framed = open ?? (homeOpen ? shopRoom : null);
  // the glance panel: always on the hallway display, and on any screen roomy enough to keep it beside the flat
  const roomy = useMedia(ROOMY);
  // phones have no card, so the room buttons say what each room holds, and Shopping gets its own
  const phoneNav = useMedia(PHONE_NAV);
  const wideHall = useMedia(WIDE_HALL) && kiosk;
  // on a phone and on the hallway display the buttons say what each room holds, and Shopping gets its own
  const contentNav = phoneNav || kiosk;
  const weekOpen = weekDay !== null && !open && !homeOpen;
  const showGlance = !visiting && !framed && !homeOpen && !weekOpen && (kiosk || roomy);
  const [glanceEl, setGlanceEl] = useState<HTMLElement | null>(null);
  const reserve = useReserve(showGlance ? glanceEl : null);
  // a phone's stand-in for the card: the day in a few lines under the top bar, the building framed below it
  const showToday = phoneNav && !showGlance && !visiting && !framed && !homeOpen && !weekOpen;
  const [todayEl, setTodayEl] = useState<HTMLElement | null>(null);
  const todayReserve = useReserve(showToday ? todayEl : null);
  const [happy, setHappy] = useState(false);
  const happyTimer = useRef<number | undefined>(undefined);
  const returnFocus = useRef<HTMLElement | null>(null);

  const openRoom = useCallback((room: SheetRoom, tab?: KitchenTab) => {
    if (room === "bedroom" && !admin) return;
    if (listView && (room === "study" || (room === "kitchen" && tab === "shopping"))) {
      // already on the page: go to it
      const el = document.getElementById(room === "study" ? "list-todo" : "list-shopping");
      el?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
      return;
    }
    if (!returnFocus.current && document.activeElement instanceof HTMLElement) returnFocus.current = document.activeElement;
    const t = room === "kitchen" ? (tab ?? "calendar") : undefined;
    if (room === "kitchen") setKitchenTab(t!);
    history.replaceState(null, "", `#${t === "shopping" ? "shopping" : room}`);
    setHomeOpen(false);
    setWeekDay(null);
    setOpen(room);
  }, [admin, listView]);
  useEffect(() => {
    if (!onPage) return;
    const el = document.getElementById(openRaw === "study" ? "list-todo" : "list-shopping");
    el?.scrollIntoView({ block: "start" });
    setOpen(null);
  }, [onPage, openRaw]);
  const openHome = useCallback(() => {
    if (!returnFocus.current && document.activeElement instanceof HTMLElement) returnFocus.current = document.activeElement;
    history.replaceState(null, "", "#home");
    setOpen(null);
    setWeekDay(null);
    setHomeOpen(true);
  }, []);
  /** The weekly look back: this week so far, or (from the card) the week that's ending. */
  const openWeek = useCallback((day: string) => {
    if (!returnFocus.current && document.activeElement instanceof HTMLElement) returnFocus.current = document.activeElement;
    history.replaceState(null, "", window.location.pathname + window.location.search);
    setOpen(null);
    setHomeOpen(false);
    setWeekDay(day);
  }, []);
  const startVisit = useCallback((id: string) => {
    history.pushState(null, "", `#visit/${encodeURIComponent(id)}`);
    setOpen(null);
    setHomeOpen(false);
    setWeekDay(null);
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
    setWeekDay(null);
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
  const reaction = useReaction(state.tasks, state.clearSince, asleep(amb.now));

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
      if (e.key === "Escape" && (open || homeOpen || weekOpen)) {
        close();
        return;
      }
      if (typing(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      const room = sheetRooms.find((r) => r.key === e.key);
      if (room) openRoom(room.id);
      else if (e.key === "m" || e.key === "M") setVoice(true);
      else if (e.key === "v" || e.key === "V") toggleView();
      else if ((e.key === "l" || e.key === "L") && open) toggleLamp(open);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, homeOpen, weekOpen, close, openRoom, toggleLamp, visiting, visitRoom, endVisit, sheetRooms, toggleView]);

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
  // the hallway display goes back to its card when left alone: a sheet left open would hide the day for good
  const away = !!(open || homeOpen || weekOpen || voice || visiting || joinCode);
  useEffect(() => {
    if (!kiosk || !away) return;
    let t = 0;
    const back = () => {
      // still typing something in: give it longer
      if (typing(document.activeElement)) {
        t = window.setTimeout(back, KIOSK_HOME_MS);
        return;
      }
      close();
      setVoice(false);
      if (visitId) endVisit();
      if (joinCode) endJoin(false);
    };
    t = window.setTimeout(back, KIOSK_HOME_MS);
    return () => window.clearTimeout(t);
  }, [kiosk, away, touchedAt, close, visitId, endVisit, joinCode, endJoin]);
  // nobody restarts the hallway display, so it takes a new version itself once nobody is using it:
  // straight away in quiet hours, otherwise after ten minutes untouched
  const updates = useUpdates();
  useEffect(() => {
    if (!kiosk || !updates.ready || away) return;
    const t = window.setTimeout(applyUpdate, dimmed ? 0 : Math.max(0, touchedAt + KIOSK_UPDATE_MS - Date.now()));
    return () => window.clearTimeout(t);
  }, [kiosk, updates.ready, away, dimmed, touchedAt]);
  /** From the nudge: Your flat, scrolled to Neighbours. */
  const findNeighbours = useCallback(() => {
    openHome();
    window.setTimeout(() => document.getElementById("neighbours")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }), 400);
  }, [openHome]);
  // once, in a browser keeping its lists to itself: accounts; then, to a flat in no neighbourhood, neighbours
  const [offerAccount, accountOffered] = useAccountNudge();
  const quiet = !visiting && !open && !homeOpen && !voice && !joinCode && !dimmed && !kiosk;
  const accountNudge = offerAccount && quiet;
  // a hallway display has nobody to answer it, and it would cover the scene for good
  const nudge = !offerAccount && !kiosk && !!serviceUrl() && !state.neighbourhood.nudged && state.neighbourhood.hoods.length === 0 && !visiting && !open && !homeOpen && !voice && !joinCode && !dimmed;

  // "Your week", Sunday evening to Monday noon, once per device per week; the hallway display's panel waits for quiet
  const weekCard = useWeekCard(state, amb.now, !visiting && !open && !homeOpen && !weekOpen && !voice && !joinCode && !dimmed);
  const seeWeek = () => {
    openWeek(reviewDay(amb.now));
    weekCard.dismiss();
  };

  const paint = skyPaint(amb.phase, amb.sky);
  const time = formatTime(hhmmOf(amb.now), state.settings.clock);

  return (
    <div
      className={`app${open || homeOpen || weekOpen ? " has-sheet" : ""}${showGlance ? " has-glance" : ""}${amb.dark > 0.45 ? " is-dark" : ""}${kiosk ? " is-kiosk" : ""}${kiosk && idle ? " is-idle" : ""}${lowPower ? " low-power" : ""}${visiting && state.neighbourhood.flatId ? " has-gestures" : ""}${list ? " is-list" : ""}${themeDark ? " theme-dark" : ""}`}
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
      {/* the flat and the card each carry on if the other can't draw */}
      {!list && (
      <Crash fallback={() => null}>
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
        reserve={showGlance ? reserve : showToday ? todayReserve : null}
        neighbours={visiting ? neighbours.flats.filter((f) => f.id !== visiting.id) : neighbours.flats}
        autoLit={autoLit}
        onVisit={startVisit}
        label={visiting ? `${flatName(visiting)}, a friend's flat` : undefined}
        sheets={!visiting}
        closed={visiting || admin ? undefined : ["bedroom"]}
        you={visiting ? (cleanLook(visiting.look) ?? lookFor(visiting.id)) : (state.settings.look ?? DEFAULT_LOOK)}
        visitor={visiting ? null : guest}
        reaction={visiting ? null : reaction}
        pixel={PIXEL_PREVIEW ?? state.settings.pixel !== false}
        pixelSize={PIXEL_SIZE_PREVIEW ?? state.settings.pixelSize}
        season={season}
        fireworks={fireworks}

        labels={admin && !visiting && state.settings.flatLabels === true}
      />
      </Crash>
      )}
      {!list && <Precipitation sky={amb.sky} dark={amb.dark} lowPower={lowPower} />}
      {list && (
        <ListView
          time={time}
          facts={glance}
          sky={amb.sky}
          night={nightish && amb.phase !== "dawn"}
          weather={w}
          now={amb.now}
          unit={state.settings.unit}
          clock={state.settings.clock}
          specials={specials}
          meaning={state.settings.koreanMeaning}
          top={weekCard.review && <WeekRow review={weekCard.review} onOpen={seeWeek} onDismiss={weekCard.dismiss} />}
          onWeather={() => openRoom("attic")}
          onCalendar={() => openRoom("kitchen", "calendar")}
          onKorean={() => openRoom("bedroom")}
          onCompleted={cheer}
          onWeek={() => openWeek(dayKey(amb.now))}
        />
      )}
      {showGlance && !list && (
        <Crash
          fallback={() => (
            <section className="glance" aria-label="At a glance">
              <p className="glance-time">
                <time>{time}</time>
              </p>
              <p className="glance-date">{amb.now.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" })}</p>
            </section>
          )}
        >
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
          onView={kiosk ? undefined : toggleView}
          wide={wideHall}
          stale={stale}
        />
        </Crash>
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
      {visiting && state.neighbourhood.flatId && <GestureBar flat={visiting} />}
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
          {!kiosk && (
            <button type="button" className="mic-pill view-pill" onClick={toggleView} aria-label={list ? "House view" : "List view"} title={`${list ? "House view" : "List view"} (V)`}>
              {list ? <HouseIcon size={16} /> : <ListIcon size={16} />}
            </button>
          )}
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

      {showToday && !list && (
        <PhoneToday
          ref={setTodayEl}
          facts={glance}
          sky={amb.sky}
          night={nightish && amb.phase !== "dawn"}
          weather={w}
          now={amb.now}
          unit={state.settings.unit}
          clock={state.settings.clock}
          onWeather={() => openRoom("attic")}
          onCalendar={() => openRoom("kitchen", "calendar")}
          onTasks={() => openRoom("study")}
          onShopping={() => openRoom("kitchen", "shopping")}
          meaning={state.settings.koreanMeaning}
          onKorean={() => openRoom("bedroom")}
          top={weekCard.review && <WeekRow review={weekCard.review} onOpen={seeWeek} onDismiss={weekCard.dismiss} />}
        />
      )}
      {weekCard.review && showGlance && !kiosk && !list && <WeekCard review={weekCard.review} clock={state.settings.clock} onOpen={seeWeek} onDismiss={weekCard.dismiss} />}
      {weekCard.review && kiosk && !list && <WeekHall review={weekCard.review} clock={state.settings.clock} onDismiss={weekCard.dismiss} />}

      {!visiting && !list && (
        <nav className="room-nav" aria-label="Rooms">
          {sheetRooms.map((r) => {
            // with its own Shopping button, the kitchen's button stands for the calendar alone
            const shopping = contentNav && r.id === "kitchen" && open === "kitchen" && kitchenTab === "shopping";
            const pressed = open === r.id && !shopping;
            return (
              <Fragment key={r.id}>
                <button type="button" aria-pressed={pressed} onClick={() => (pressed ? close() : openRoom(r.id))}>
                  <kbd aria-hidden="true">{r.key}</kbd> <span className="rn-room">{ROOM_LABEL[r.id]}</span>
                  <span className="rn-what">{SHEET_TITLE[r.id]}</span>
                </button>
                {contentNav && r.id === "kitchen" && (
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
          {open === "study" && <TasksSheet now={amb.now} onCompleted={cheer} onWeek={() => openWeek(dayKey(amb.now))} />}
          {open === "kitchen" && <KitchenSheet now={amb.now} tab={kitchenTab} onTab={switchKitchen} specials={specials} />}
          {open === "attic" && <WeatherSheet status={weather} now={amb.now} place={place} />}
          {open === "hearth" && <HearthSheet lit={lit} onLamp={toggleLamp} />}
          {open === "bedroom" && <KoreanSheet now={amb.now} />}
        </Sheet>
      )}
      {homeOpen && !open && (
        <Sheet title="Your flat" kicker="Points" onClose={close}>
          <HomeSheet room={shopRoom} onRoom={setShopRoom} now={amb.now} hoods={neighbours.hoods} onVisit={(f) => startVisit(f.id)} onHoodsChanged={neighbours.refresh} onWeek={() => openWeek(dayKey(amb.now))} />
        </Sheet>
      )}
      {weekOpen && (
        <Sheet title="Your week" kicker="Look back" onClose={close}>
          <WeekSheet state={state} now={amb.now} day={weekDay!} clock={state.settings.clock} />
        </Sheet>
      )}
      {!open && !homeOpen && !weekOpen && !voice && !visiting && !nudge && (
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
