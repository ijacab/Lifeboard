import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import type { Ambience } from "../data/environment";
import type { RoomId, SheetRoom } from "../data/types";
import { LightCtx } from "../iso/primitives";
import { iso, pts2, type P3, type Rect } from "../iso/projection";
import { easeInOut, fitView, inflate, lerpRect, viewBoxString, visibleArea, type Reserve, type Size } from "./camera";
import { Cat } from "./Cat";
import { catSpot } from "./catSpot";
import { builtRooms } from "../data/catalogue";
import { Flat } from "./Flat";
import { publicGlance } from "./glance";
import { Neighbour, placeNeighbours, type Slot } from "./Neighbours";
import type { NeighbourFlat } from "../data/neighbourhood";
import { Backdrop, TowerBody } from "./Tower";
import { FLAT, ROOMS, SCENE, overviewFrame, roomFrame, roomHull } from "./geometry";
import { FIRE_GLOW, LAMP_WARM, ambientFor, makeLighting, type Light, type LightEnv, type LightKind } from "./lighting";
import { CANDLE_AT } from "./rooms/Living";
import { SunCtx, sunAt } from "./sun";
import type { Glance, People } from "./types";
import { Avatar } from "./Avatar";
import { AvatarReaction } from "./AvatarReaction";
import { RoomLight } from "./light";
import type { Reaction } from "./reactions";
import { asleep, avatarSpot, visitorSpot, type AvatarSpot } from "./avatarSpot";
import type { Look } from "../data/look";
import { sameView, usePixelArt } from "./usePixelArt";
import { useLookAround } from "./lookAround";
import { Fireworks, SeasonCtx } from "./seasonal";
import { seasonKey, type Season } from "../data/season";
import { FlatLabels } from "./FlatLabels";
import { GIFT_FLOOR, giftLabel, placeGifts } from "./gifts";
import { useToast } from "../Toast";

export const ROOM_LABEL: Record<RoomId, string> = {
  study: "Study",
  kitchen: "Kitchen",
  attic: "Terrace",
  hearth: "Living room",
  bedroom: "Bedroom",
};

interface Props {
  amb: Ambience;
  glance: Glance;
  lit: Record<RoomId, boolean>;
  open: SheetRoom | null;
  catHappy: boolean;
  /** On a slow device: fewer gradients. */
  lowPower?: boolean;
  describe: (room: SheetRoom) => string;
  onOpen: (room: SheetRoom) => void;
  onClose: () => void;
  /** Left out while visiting: someone else's lamps aren't ours to switch. */
  onLamp?: (room: RoomId) => void;
  onPet: () => void;
  /** Space the glance panel takes, so the overview frames the building beside or below it. */
  reserve?: Reserve | null;
  /** Friends' flats, drawn in the city behind ours, as many as there's room for. */
  neighbours?: NeighbourFlat[];
  /** Their lamps: on and off with the time of day. */
  autoLit?: Record<RoomId, boolean>;
  onVisit?: (id: string) => void;
  /** Whose flat this is, when it isn't ours. */
  label?: string;
  /** Whether a room opens a sheet beside it, so the camera leaves room for one. */
  sheets?: boolean;
  /** Rooms with nothing to open: drawn, but not buttons. */
  closed?: RoomId[];
  /** Frame a room that isn't built yet (its bare roof), as Your flat does when shopping for it. */
  frameUnbuilt?: boolean;
  /** The flat's owner, as their avatar: at the desk, on the sofa or asleep. */
  you?: Look;
  /** What your avatar is doing about a tick or the list clearing; left out, nothing. */
  reaction?: Reaction | null;
  /** A neighbour dropping by. */
  visitor?: { look: Look; name: string } | null;
  /** Drawn as pixel art. */
  pixel?: boolean;
  /** Screen pixels per art pixel (1 is the most detailed, 4 the chunkiest); left out, the default. */
  pixelSize?: number;
  /** The occasion the flat is dressed for (by the viewer's date), if any. */
  season?: Season;
  /** Fireworks in the sky (New Year's Eve after dark). */
  fireworks?: boolean;

  /** Korean word tags over the things in the flat. */
  labels?: boolean;
}

function useSize(el: React.RefObject<HTMLElement | null>): Size | null {
  const [size, setSize] = useState<Size | null>(null);
  useLayoutEffect(() => {
    const node = el.current;
    if (!node) return;
    const measure = () => setSize({ w: node.clientWidth, h: node.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(node);
    return () => ro.disconnect();
  }, [el]);
  return size;
}

function reducedMotion(): boolean {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** How bright each lamp is, and how its shade throws the light. */
const LAMPS: Record<RoomId, { power: number; kind: LightKind }> = {
  kitchen: { power: 8, kind: "shade" },
  hearth: { power: 7, kind: "omni" },
  study: { power: 1.8, kind: "desk" },
  attic: { power: 2.4, kind: "omni" },
  bedroom: { power: 3, kind: "shade" },
};

function lampAt(room: RoomId): P3 {
  return ROOMS.find((r) => r.id === room)!.lamp;
}

const ALL_BUILT: Record<RoomId, boolean> = { study: true, kitchen: true, attic: true, hearth: true, bedroom: true };

/**
 * Sky light plus every lamp that is on, and the tea light. Outside, the lamps reach out more weakly
 * through the open rooms. Only rooms that are built have lamps (and only the living room the tea light).
 */
export function lightEnvs(amb: Ambience, lit: Record<RoomId, boolean>, lowPower = false, built = ALL_BUILT): { inside: LightEnv; outside: LightEnv } {
  const ambient = ambientFor(amb.phase, amb.sky);
  const lamps: Light[] = (Object.keys(LAMPS) as RoomId[])
    .filter((r) => lit[r] && built[r])
    .map((r) => ({ at: lampAt(r), color: LAMP_WARM, ...LAMPS[r] }));
  const candle: Light = { at: CANDLE_AT, color: FIRE_GLOW, power: amb.dark * 0.5, kind: "omni" };
  return {
    inside: { ambient, lights: amb.dark > 0.3 && built.hearth ? [...lamps, candle] : lamps, lowPower },
    outside: { ambient, lights: lamps.map((l) => ({ ...l, power: l.power * 0.45 })), lowPower },
  };
}

export function Scene({ amb, glance, lit, open, catHappy, lowPower = false, describe, onOpen, onClose, onLamp, onPet, reserve, neighbours = [], autoLit, onVisit, label = "Your apartment", sheets = true, frameUnbuilt = false, closed, you, visitor, reaction, pixel = false, pixelSize, season, fireworks = false, labels = false }: Props) {
  const toast = useToast();
  const wrap = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const worldRef = useRef<SVGGElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const baseCanvas = useRef<HTMLCanvasElement>(null);
  const size = useSize(wrap);
  const view = useRef<Rect | null>(null);
  // the pixel-art layer follows the camera (set once the hook below is ready)
  const glideRef = useRef<(r: Rect) => void>(() => {});

  const built = builtRooms(glance.home);
  const builtKey = (Object.keys(built) as RoomId[]).map((r) => (built[r] ? 1 : 0)).join("");
  // the sun and moon keep to the sky beside whatever part of the flat is in view
  const skyShift = overviewFrame(built, false).x - FLAT.x;

  // The overview frames the rooms you own: one room fills the view, the whole flat once it's all bought.
  const overview = useMemo(() => {
    if (!size) return null;
    // beside the glance panel the flat itself fills the space; the sky is already behind the panel
    const tall = size.w / size.h < 0.9;
    const frame = overviewFrame(built, !(reserve || tall));
    // on a tall screen the flat sits high, so the building fills the space below it rather than empty sky above
    return fitView(frame, size, visibleArea(size, false, reserve), size.w < 600 ? 4 : 8, tall && !reserve ? 0.3 : 0.5);
  }, [size, reserve, builtKey]);

  const target = useMemo(() => {
    if (!size) return null;
    if (!open) return overview;
    if (!built[open]) {
      // a room that isn't built yet has nothing to zoom in on, so its sheet opens over the flat as it is;
      // shopping for it in Your flat pulls back to show where it will go (outlined below)
      if (!frameUnbuilt) return overview;
      return fitView(overviewFrame(built, false, open), size, visibleArea(size, sheets), size.w < 600 ? 4 : 24);
    }
    const room = ROOMS.find((r) => r.id === open)!;
    return fitView(inflate(roomFrame(room), 1.12), size, visibleArea(size, sheets), size.w < 600 ? 4 : 24);
  }, [size, open, overview, sheets, builtKey, frameUnbuilt]);

  // Where you've moved the camera to by hand, if you have. It holds only while the camera would
  // otherwise be where it was then: opening or closing a room, or the screen changing, takes over.
  const [free, setFree] = useState<{ rect: Rect; under: Rect | null } | null>(null);
  const goal = free && free.under === target ? free.rect : target;
  const raf = useRef(0);
  const [firstView] = useState(() => viewBoxString(SCENE));
  const put = (r: Rect) => {
    view.current = r;
    svg.current?.setAttribute("viewBox", viewBoxString(r));
    glideRef.current(r);
  };
  useLookAround(wrap, {
    now: () => view.current,
    home: () => overview,
    begin: () => cancelAnimationFrame(raf.current),
    move: put,
    done: (r) => setFree({ rect: r, under: target }),
    reset: () => setFree(null),
  });

  // Glide the viewBox to where the camera should be. Written straight to the DOM so the scene does
  // not re-render each frame (and React never sets the viewBox after the first render).
  useEffect(() => {
    if (!goal || !svg.current) return;
    const from = view.current;
    if (!from || reducedMotion()) {
      put(goal);
      return;
    }
    if (sameView(from, goal)) return;
    const start = performance.now();
    const dur = 650;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / dur);
      put(lerpRect(from, goal, easeInOut(t)));
      if (t < 1) raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf.current);
  }, [goal]);

  // you, somewhere in the flat, and a neighbour if one has dropped by (never while you're asleep)
  const me = you ? avatarSpot(amb, glance, glance.home) : null;
  const spot = catSpot(amb, glance.home, me);
  const cat = <Cat at={spot.at} pose={spot.pose} happy={catHappy} content={glance.clear} />;
  const catIn = (room: RoomId) => (spot.room === room ? cat : null);
  const guest = visitor && !asleep(amb.now) ? { ...visitorSpot(glance.home), ...visitor } : null;
  const peopleIn = (room: RoomId): People | undefined => {
    const here: People = {};
    if (me && you && me.room === room) here[me.slot] = <Avatar at={me.at} look={you} pose={me.pose} me />;
    if (guest && guest.room === room) here.front = <Avatar at={guest.at} look={guest.look} pose="stand" name={guest.name} />;
    return here.desk || here.main || here.front ? here : undefined;
  };
  const litKey = (Object.keys(lit) as RoomId[]).map((r) => (lit[r] ? 1 : 0)).join("");
  const { inside: env, outside } = useMemo(() => lightEnvs(amb, lit, lowPower, built), [amb.phase, amb.sky, amb.dark, litKey, lowPower, builtKey]);
  const ext = useMemo(() => makeLighting(outside, [5, 3, 0]), [outside]);
  const [catX, catY] = iso(spot.at);

  // Friends: as many as the overview has room for beside ours (none on a phone), one on a slow
  // device. Placed for the overview only, and a moment after it settles, so opening a room or
  // the glance panel coming and going doesn't redraw everything mid-glide.
  const [slots, setSlots] = useState<Slot[]>([]);
  const placed = useRef(false);
  const most = onVisit && neighbours.length ? (lowPower ? 1 : 3) : 0;
  useEffect(() => {
    if (open || !overview || !size) return;
    const next = placeNeighbours(overview, size, reserve, most);
    const t = window.setTimeout(() => setSlots((was) => (JSON.stringify(was) === JSON.stringify(next) ? was : next)), placed.current ? 800 : 0);
    placed.current = true;
    return () => window.clearTimeout(t);
  }, [open, overview, size, reserve, most]);
  const shown = neighbours.slice(0, slots.length);
  const theirLit = autoLit ?? lit;
  const theirLitKey = (Object.keys(theirLit) as RoomId[]).map((r) => (theirLit[r] ? 1 : 0)).join("");
  const theirGlance = { ...glance, clock: { h: amb.now.getHours(), m: 0 } };
  const lightSig = [seasonKey(season ?? { on: [], snow: false }, false), amb.phase, amb.sky, amb.dark, amb.windDir, amb.now.getHours(), theirLitKey, glance.temp, glance.todayLabel].join("|");
  const sigs = shown.map((f, i) => `${f.id}|${f.name}|${JSON.stringify(f.owned)}|${JSON.stringify(slots[i])}|${lightSig}`);

  // Everything drawn, apart from the tap areas. It doesn't change when a room opens or closes, so
  // opening one only moves the camera; on a slow device redrawing it all would stall the glide.
  const worldKey = [
    amb.now.getHours(),
    amb.now.getMinutes(),
    amb.phase,
    amb.sky,
    amb.dark,
    amb.windDir,
    amb.temp,
    litKey,
    catHappy,
    lowPower,
    JSON.stringify(glance),
    JSON.stringify(you ?? null),
    JSON.stringify(guest ?? null),
    seasonKey(season ?? { on: [], snow: false }, false),
    ...sigs,
  ].join("|");
  // the darkness decides how lights and candles show; it's in worldKey already (amb.dark)
  const seasonView = useMemo(() => (season && season.on.length ? { ...season, dark: amb.dark } : null), [seasonKey(season ?? { on: [], snow: false }, false), amb.dark]);
  const fullMoon = !!season?.on.includes("chuseok");
  const world = useMemo(
    () => (
      <>
        <rect x={-200} y={-200} width={400} height={400} fill="transparent" />
        <defs>
          {/* soft darkening in corners and under furniture */}
          <linearGradient id="ao-t" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#1E1428" stopOpacity={0.34} />
            <stop offset="1" stopColor="#1E1428" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="ao-b" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#1E1428" stopOpacity={0.3} />
            <stop offset="1" stopColor="#1E1428" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="ao-l" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#1E1428" stopOpacity={0.3} />
            <stop offset="1" stopColor="#1E1428" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="ao-r" x1="1" y1="0" x2="0" y2="0">
            <stop offset="0" stopColor="#1E1428" stopOpacity={0.3} />
            <stop offset="1" stopColor="#1E1428" stopOpacity={0} />
          </linearGradient>
          <radialGradient id="floor-shadow">
            <stop offset="0" stopColor="#1E1428" stopOpacity={0.42} />
            <stop offset="0.55" stopColor="#1E1428" stopOpacity={0.26} />
            <stop offset="1" stopColor="#1E1428" stopOpacity={0} />
          </radialGradient>
          {/* surface textures, in world units, laid over lit colour as light/dark overlays */}
          {/* glowing lamp parts (emissive, shared by every lamp) */}
          <linearGradient id="glow-side" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#F2B865" />
            <stop offset="0.55" stopColor="#FFD996" />
            <stop offset="1" stopColor="#FFF1D0" />
          </linearGradient>
          <linearGradient id="glow-lantern" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#F6C47E" />
            <stop offset="0.45" stopColor="#FFF4D8" />
            <stop offset="1" stopColor="#F0B46A" />
          </linearGradient>
          <radialGradient id="glow-in" cx="0.5" cy="0.6" r="0.6">
            <stop offset="0" stopColor="#FFFDF4" />
            <stop offset="0.6" stopColor="#FFE6AE" />
            <stop offset="1" stopColor="#F2B466" />
          </radialGradient>
          <radialGradient id="glow-bloom">
            <stop offset="0" stopColor="#FFF1CC" stopOpacity={0.8} />
            <stop offset="0.3" stopColor="#FFD58A" stopOpacity={0.35} />
            <stop offset="0.65" stopColor="#FFB45A" stopOpacity={0.1} />
            <stop offset="1" stopColor="#FFA040" stopOpacity={0} />
          </radialGradient>
          <radialGradient id="steam">
            <stop offset="0" stopColor="#FFFFFF" stopOpacity={0.6} />
            <stop offset="0.5" stopColor="#FFFFFF" stopOpacity={0.25} />
            <stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
          </radialGradient>
          <radialGradient id="candle-glow">
            <stop offset="0" stopColor="#FFE2A0" stopOpacity={0.55} />
            <stop offset="0.4" stopColor="#FFB860" stopOpacity={0.18} />
            <stop offset="1" stopColor="#FFA040" stopOpacity={0} />
          </radialGradient>
          <pattern id="facade" width={2.4} height={4.6} patternUnits="userSpaceOnUse">
            <rect width={2.4} height={0.42} fill="#FFFFFF" opacity={0.16} />
            <rect y={0.42} width={2.4} height={0.06} fill="#000" opacity={0.18} />
            <rect x={0.2} y={0.75} width={2.0} height={3.45} fill="#1F2733" opacity={0.62} />
            <rect x={1.18} y={0.75} width={0.04} height={3.45} fill="#000" opacity={0.35} />
            <path d="M0.4,4.2 L1.3,0.75 L1.6,0.75 L0.7,4.2 Z" fill="#FFFFFF" opacity={0.05} />
            <rect x={0.1} y={3.55} width={2.2} height={0.05} fill="#000" opacity={0.25} />
          </pattern>
          <pattern id="pavers" width={0.6} height={0.6} patternUnits="userSpaceOnUse">
            <rect width={0.6} height={0.6} fill="none" stroke="#000" strokeOpacity={0.18} strokeWidth={0.025} />
            <rect x={0.05} y={0.05} width={0.2} height={0.08} fill="#fff" opacity={0.06} />
          </pattern>
          <pattern id="gravel" width={0.5} height={0.22} patternUnits="userSpaceOnUse">
            <path d="M0,0.11 Q0.125,0.06 0.25,0.11 T0.5,0.11" fill="none" stroke="#000" strokeOpacity={0.14} strokeWidth={0.02} />
            <path d="M0,0.15 Q0.125,0.1 0.25,0.15 T0.5,0.15" fill="none" stroke="#fff" strokeOpacity={0.2} strokeWidth={0.012} />
          </pattern>
          <pattern id="tile" width={0.3} height={0.3} patternUnits="userSpaceOnUse">
            <rect width={0.3} height={0.3} fill="none" stroke="#000" strokeOpacity={0.14} strokeWidth={0.02} />
            <rect x={0.02} y={0.02} width={0.12} height={0.04} fill="#fff" opacity={0.08} />
          </pattern>
          <pattern id="slate" width={0.6} height={0.6} patternUnits="userSpaceOnUse">
            <rect width={0.3} height={0.3} fill="#fff" opacity={0.045} />
            <rect x={0.3} y={0.3} width={0.3} height={0.3} fill="#000" opacity={0.06} />
            <path d="M0,0 H0.6 M0,0.3 H0.6 M0,0 V0.6 M0.3,0 V0.6" fill="none" stroke="#000" strokeOpacity={0.22} strokeWidth={0.018} />
            <path d="M0.02,0.29 H0.29 V0.02 M0.32,0.59 H0.59 V0.32" fill="none" stroke="#fff" strokeOpacity={0.07} strokeWidth={0.012} />
          </pattern>
          <pattern id="washi" width={0.4} height={0.4} patternUnits="userSpaceOnUse">
            <path d="M0.05,0.1 q0.1,0.05 0.2,0 M0.2,0.3 q0.08,-0.05 0.15,0.02" fill="none" stroke="#000" strokeOpacity={0.05} strokeWidth={0.01} />
          </pattern>
          <pattern id="slats" width={0.16} height={1} patternUnits="userSpaceOnUse">
            <rect width={0.04} height={1} fill="#000" opacity={0.28} />
            <rect x={0.04} width={0.02} height={1} fill="#fff" opacity={0.12} />
          </pattern>
          <pattern id="weave" width={0.08} height={0.08} patternUnits="userSpaceOnUse">
            <rect width={0.04} height={0.04} fill="#000" opacity={0.18} />
            <rect x={0.04} y={0.04} width={0.04} height={0.04} fill="#000" opacity={0.18} />
            <rect x={0.04} width={0.04} height={0.04} fill="#fff" opacity={0.06} />
          </pattern>
          <pattern id="fabric" width={0.06} height={0.06} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width={0.06} height={0.025} fill="#000" opacity={0.1} />
            <rect width={0.025} height={0.06} fill="#fff" opacity={0.05} />
          </pattern>
          <pattern id="knit" width={0.1} height={0.12} patternUnits="userSpaceOnUse">
            <path d="M0,0 L0.05,0.08 L0.1,0" fill="none" stroke="#000" strokeOpacity={0.25} strokeWidth={0.018} />
            <path d="M0,0.04 L0.05,0.12 L0.1,0.04" fill="none" stroke="#fff" strokeOpacity={0.15} strokeWidth={0.014} />
          </pattern>
          <pattern id="brick" width={0.5} height={0.24} patternUnits="userSpaceOnUse">
            <rect width={0.5} height={0.24} fill="#000" opacity={0.22} />
            <rect x={0.02} y={0.02} width={0.46} height={0.1} rx={0.015} fill="#fff" opacity={0.08} />
            <rect x={-0.23} y={0.14} width={0.46} height={0.09} rx={0.015} fill="#fff" opacity={0.05} />
            <rect x={0.27} y={0.14} width={0.46} height={0.09} rx={0.015} fill="#fff" opacity={0.11} />
          </pattern>
          <pattern id="paper" width={0.6} height={0.6} patternUnits="userSpaceOnUse">
            <path d="M0.15,0.2 q0.05,-0.1 0.1,0 q-0.05,0.08 -0.1,0 M0.2,0.2 v0.08" fill="none" stroke="#fff" strokeOpacity={0.18} strokeWidth={0.015} />
            <path d="M0.45,0.5 q0.05,-0.1 0.1,0 q-0.05,0.08 -0.1,0 M0.5,0.5 v0.08" fill="none" stroke="#fff" strokeOpacity={0.18} strokeWidth={0.015} />
            <circle cx={0.45} cy={0.15} r={0.012} fill="#000" opacity={0.15} />
            <circle cx={0.15} cy={0.45} r={0.012} fill="#000" opacity={0.15} />
          </pattern>
        </defs>
        <SunCtx.Provider value={sunAt(amb)}>
          <LightCtx.Provider value={ext}>
            <Backdrop amb={amb} shift={skyShift} full={fullMoon} />
          </LightCtx.Provider>
          <SeasonCtx.Provider value={seasonView}>
          {shown.map((f, i) => (
            <Neighbour key={f.id} flat={f} slot={slots[i]} amb={amb} glance={publicGlance(f.owned, theirGlance)} lit={theirLit} sig={sigs[i]} onVisit={onVisit!} />
          ))}
          <LightCtx.Provider value={ext}>
            <TowerBody amb={amb} built={built} />
          </LightCtx.Provider>
          <Flat amb={amb} glance={glance} lit={lit} env={env} ext={ext} catIn={catIn} peopleIn={peopleIn} />
          </SeasonCtx.Provider>
        </SunCtx.Provider>

      </>
    ),
    [worldKey, env, ext],
  );

  // The avatar's reaction plays over the world. A hop swaps the still avatar for a jumping copy, so
  // the still one is hidden by a class on the world (written to the DOM, not through the memo). In
  // pixel art the still one is part of the picture, so the picture is redrawn without it, and again
  // with it afterwards; a plain copy stands in until that one is up.
  const still = lowPower || reducedMotion();
  const hops = !!reaction && reaction.kind !== "puff" && !still && !!me && !!you;
  const [stand, setStand] = useState<{ at: P3; look: Look; pose: AvatarSpot["pose"] } | null>(null);
  const redrawRef = useRef<() => Promise<void>>(async () => {});
  useLayoutEffect(() => {
    const g = worldRef.current;
    if (!g || !hops || !me || !you) return;
    const gone = { at: me.at, look: you, pose: me.pose };
    g.classList.add("me-away");
    void redrawRef.current();
    return () => {
      g.classList.remove("me-away");
      setStand(gone);
      void redrawRef.current().then(() => setStand(null));
    };
  }, [reaction?.id, hops]);

  // pixel art: the picture above, redrawn through a canvas; the camera keeps it lined up as it moves
  const art = usePixelArt({ on: pixel, svg, world: worldRef, canvas, base: baseCanvas, size, view: goal, home: overview, version: worldKey, lowPower, pixelSize });
  glideRef.current = art.glide;
  redrawRef.current = art.ready ? art.redraw : async () => {};

  const press = (fn: () => void) => (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      fn();
    }
  };

  return (
    <div ref={wrap} className={`scene-wrap${art.ready ? " is-pixel" : ""}`}>
      <canvas ref={baseCanvas} className="pixel-layer" aria-hidden="true" />
      <canvas ref={canvas} className="pixel-layer" aria-hidden="true" />
      <svg
        ref={svg}
        className={`scene sky-${amb.sky} phase-${amb.phase}${open ? " has-open" : ""}${art.ready ? " is-pixel" : ""}`}
        viewBox={firstView}
        preserveAspectRatio="xMidYMid meet"
        role="group"
        aria-label={label}
        onClick={() => open && onClose()}
      >
        <g className="world" ref={worldRef}>
          {world}
          {/* animated, so drawn live over the pixel picture, and not at all when motion should be still */}
          {fireworks && overview && !lowPower && !reducedMotion() && <Fireworks frame={overview} />}
        </g>
        {(reaction || stand) && me && you && (
          <RoomLight env={env} center={me.at}>
            {reaction && <AvatarReaction key={reaction.id} at={me.at} look={you} pose={me.pose} kind={reaction.kind} still={still} />}
            {!reaction && stand && (
              <g className="pixel-live">
                <Avatar at={stand.at} look={stand.look} pose={stand.pose} />
              </g>
            )}
          </RoomLight>
        )}
        {/* shopping for a room not built yet: a faint dashed outline where it will go */}
        {frameUnbuilt && open && !built[open] && <polygon className="planned-room" points={pts2(roomHull(ROOMS.find((r) => r.id === open)!))} aria-hidden="true" />}
        {/* hit areas */}
        <g className="hits">
          {ROOMS.filter((r) => built[r.id] && !closed?.includes(r.id)).map((r) => (
            <polygon
              key={r.id}
              className={`hit${open === r.id ? " is-open" : ""}`}
              points={pts2(roomHull(r))}
              role="button"
              tabIndex={0}
              aria-label={describe(r.id)}
              aria-pressed={open === r.id}
              onClick={(e) => {
                e.stopPropagation();
                onOpen(r.id);
              }}
              onKeyDown={press(() => onOpen(r.id))}
            >
              <title>{describe(r.id)}</title>
            </polygon>
          ))}
          {onLamp && ROOMS.filter((r) => r.id === open && built[r.id]).map((r) => {
            const [x, y] = iso(r.lamp);
            const label = `${lit[r.id] ? "Switch off" : "Switch on"} the ${ROOM_LABEL[r.id].toLowerCase()} lamp`;
            return (
              <circle
                key={`lamp-${r.id}`}
                className="lamp-hit"
                cx={x}
                cy={y - 0.2}
                r={0.6}
                role="button"
                tabIndex={0}
                aria-label={label}
                onClick={(e) => {
                  e.stopPropagation();
                  onLamp(r.id);
                }}
                onKeyDown={press(() => onLamp(r.id))}
              >
                <title>{label}</title>
              </circle>
            );
          })}
          {/* a gifted plant says who it's from when touched or hovered; only in the flat that was given it */}
          {open &&
            placeGifts(glance.gifts ?? [], glance.home)
              .filter((p) => p.room === open)
              .map(({ gift, at: [x, y] }) => {
                const [cx, cy] = iso([x, y, GIFT_FLOOR[open] ?? 0]);
                const label = giftLabel(gift.from);
                return (
                  <circle
                    key={`gift-${gift.id}`}
                    className="gift-hit"
                    cx={cx}
                    cy={cy - 0.35}
                    r={0.45}
                    role="button"
                    tabIndex={0}
                    aria-label={label}
                    onClick={(e) => {
                      e.stopPropagation();
                      toast({ text: label });
                    }}
                    onKeyDown={press(() => toast({ text: label }))}
                  >
                    <title>{label}</title>
                  </circle>
                );
              })}
          <circle
            className="cat-hit"
            cx={catX}
            cy={catY - 0.4}
            r={0.6}
            role="button"
            tabIndex={0}
            aria-label="Pet the cat"
            onClick={(e) => {
              e.stopPropagation();
              onPet();
            }}
            onKeyDown={press(onPet)}
          >
            <title>Pet the cat</title>
          </circle>
        </g>
        {labels && target && size && !visitor && (
          <FlatLabels owned={glance.home} focus={open} cat={spot.at} view={target} size={size} area={open && built[open] ? visibleArea(size, sheets) : visibleArea(size, false, reserve)} />
        )}
      </svg>
    </div>
  );
}
