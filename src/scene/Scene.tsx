import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import type { Ambience } from "../data/environment";
import type { RoomId, SheetRoom } from "../data/types";
import { LightCtx } from "../iso/primitives";
import { iso, pts2, type P3, type Rect } from "../iso/projection";
import { easeInOut, fitView, inflate, lerpRect, viewBoxString, visibleArea, type Size } from "./camera";
import { Cat } from "./Cat";
import { catSpot } from "./catSpot";
import { BackVolume, Backdrop, GroundShell, RoofDeck, Rooftop, TopShell, TowerBody, UpperShell } from "./Tower";
import { ROOMS, SCENE, roomFrame, roomHull } from "./geometry";
import { FIRE_GLOW, LAMP_WARM, ambientFor, makeLighting, type Light, type LightEnv, type LightKind } from "./lighting";
import { Balcony } from "./rooms/Balcony";
import { CANDLE_AT, Living } from "./rooms/Living";
import { Kitchen } from "./rooms/Kitchen";
import { NOOK_LAMP, Nook } from "./rooms/Nook";
import { Study } from "./rooms/Study";
import { SunCtx, sunAt } from "./sun";
import { BATH_LIGHT, Bath } from "./rooms/Bath";
import { Bedroom } from "./rooms/Bedroom";
import type { Glance } from "./types";

export const ROOM_LABEL: Record<RoomId, string> = {
  study: "Study",
  kitchen: "Kitchen",
  attic: "Balcony",
  hearth: "Living room",
  nook: "Sky terrace",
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
  onLamp: (room: RoomId) => void;
  onPet: () => void;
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
  attic: { power: 3.2, kind: "omni" },
  nook: { power: 2.4, kind: "omni" },
  bedroom: { power: 3, kind: "shade" },
};

function lampAt(room: RoomId): P3 {
  return room === "nook" ? NOOK_LAMP : ROOMS.find((r) => r.id === room)!.lamp;
}

/** Sky light plus every lamp that is on, and the tea light. Outside, the lamps reach out more weakly through the open rooms. */
export function lightEnvs(amb: Ambience, lit: Record<RoomId, boolean>, lowPower = false): { inside: LightEnv; outside: LightEnv } {
  const ambient = ambientFor(amb.phase, amb.sky);
  const lamps: Light[] = (Object.keys(LAMPS) as RoomId[])
    .filter((r) => lit[r])
    .map((r) => ({ at: lampAt(r), color: LAMP_WARM, ...LAMPS[r] }));
  // the bath's wall light comes on with the bedside lamp
  if (lit.bedroom) lamps.push({ at: BATH_LIGHT, color: LAMP_WARM, power: 1.5, kind: "omni" });
  const candle: Light = { at: CANDLE_AT, color: FIRE_GLOW, power: amb.dark * 0.5, kind: "omni" };
  return {
    inside: { ambient, lights: amb.dark > 0.3 ? [...lamps, candle] : lamps, lowPower },
    outside: { ambient, lights: lamps.map((l) => ({ ...l, power: l.power * 0.45 })), lowPower },
  };
}

/** Overview frame: the whole scene on wide screens, the flat itself on tall narrow ones. */
const FLAT: Rect = { x: -6.3, y: -19.9, w: 26, h: 28.6 };

export function Scene({ amb, glance, lit, open, catHappy, lowPower = false, describe, onOpen, onClose, onLamp, onPet }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const size = useSize(wrap);
  const view = useRef<Rect | null>(null);

  const target = useMemo(() => {
    if (!size) return null;
    if (!open) {
      const frame = size.w / size.h < 0.9 ? FLAT : SCENE;
      return fitView(frame, size, visibleArea(size, false), size.w < 600 ? 4 : 8);
    }
    const room = ROOMS.find((r) => r.id === open)!;
    return fitView(inflate(roomFrame(room), 1.12), size, visibleArea(size, true), size.w < 600 ? 4 : 24);
  }, [size, open]);

  // Glide the viewBox to the target. Written straight to the DOM so the scene does not re-render each frame.
  useEffect(() => {
    if (!target || !svg.current) return;
    const el = svg.current;
    const from = view.current;
    if (!from || reducedMotion()) {
      view.current = target;
      el.setAttribute("viewBox", viewBoxString(target));
      return;
    }
    const start = performance.now();
    const dur = 650;
    let raf = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / dur);
      const r = lerpRect(from, target, easeInOut(t));
      view.current = r;
      el.setAttribute("viewBox", viewBoxString(r));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target]);

  const spot = catSpot(amb);
  const cat = <Cat at={spot.at} pose={spot.pose} happy={catHappy} />;
  const catIn = (room: string) => (spot.room === room ? cat : null);
  const litKey = (Object.keys(lit) as RoomId[]).map((r) => (lit[r] ? 1 : 0)).join("");
  const { inside: env, outside } = useMemo(() => lightEnvs(amb, lit, lowPower), [amb.phase, amb.sky, amb.dark, litKey, lowPower]);
  const ext = useMemo(() => makeLighting(outside, [5, 3, 0]), [outside]);
  const [catX, catY] = iso(spot.at);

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
  ].join("|");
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
          <Backdrop amb={amb} />
          <TowerBody amb={amb} />
          <Rooftop />
          <TopShell />
          <RoofDeck amb={amb} />
        </LightCtx.Provider>
        <Bath amb={amb} env={env} lit={lit.bedroom} glance={glance} cat={null} />
        <Bedroom amb={amb} env={env} lit={lit.bedroom} glance={glance} cat={catIn("bedroom")} />
        <LightCtx.Provider value={ext}>
          <BackVolume amb={amb} />
          <UpperShell />
        </LightCtx.Provider>
        <Balcony amb={amb} env={env} lit={lit.attic} glance={glance} cat={null} />
        <Study amb={amb} env={env} lit={lit.study} glance={glance} cat={catIn("study")} />
        <Nook amb={amb} env={env} lit={lit.nook} cat={catIn("nook")} />
        <LightCtx.Provider value={ext}>
          <GroundShell />
        </LightCtx.Provider>
        <Kitchen amb={amb} env={env} lit={lit.kitchen} glance={glance} cat={catIn("kitchen")} />
        <Living amb={amb} env={env} lit={lit.hearth} glance={glance} cat={catIn("hearth")} />
        </SunCtx.Provider>

      </>
    ),
    [worldKey, env, ext],
  );

  const press = (fn: () => void) => (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      fn();
    }
  };

  return (
    <div ref={wrap} className="scene-wrap">
      <svg
        ref={svg}
        className={`scene sky-${amb.sky} phase-${amb.phase}`}
        viewBox={viewBoxString(target ?? SCENE)}
        preserveAspectRatio="xMidYMid meet"
        role="group"
        aria-label="Your apartment"
        onClick={() => open && onClose()}
      >
        {world}
        {/* hit areas */}
        <g className="hits">
          {ROOMS.map((r) => (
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
          {ROOMS.filter((r) => r.id === open).map((r) => {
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
          <circle
            className="lamp-hit"
            cx={iso(NOOK_LAMP)[0]}
            cy={iso(NOOK_LAMP)[1]}
            r={0.55}
            role="button"
            tabIndex={0}
            aria-label={`${lit.nook ? "Switch off" : "Switch on"} the terrace lantern`}
            onClick={(e) => {
              e.stopPropagation();
              onLamp("nook");
            }}
            onKeyDown={press(() => onLamp("nook"))}
          >
            <title>Terrace lantern</title>
          </circle>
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
      </svg>
    </div>
  );
}
