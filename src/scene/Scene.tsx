import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import type { Ambience } from "../data/environment";
import type { RoomId, SheetRoom } from "../data/types";
import { LightCtx } from "../iso/primitives";
import { iso, pts2, type P3, type Rect } from "../iso/projection";
import { easeInOut, fitView, inflate, lerpRect, viewBoxString, visibleArea, type Size } from "./camera";
import { Cat } from "./Cat";
import { catSpot } from "./catSpot";
import { Backdrop, FrontGarden, Grounds, GroundShell, Railing, RoofBack, RoofFront, UpperShell } from "./Exterior";
import { ROOMS, SCENE, roomFrame, roomHull } from "./geometry";
import { FIRE_GLOW, LAMP_WARM, ambientFor, makeLighting, type Light, type LightEnv, type LightKind } from "./lighting";
import { Attic } from "./rooms/Attic";
import { FIRE_AT, Hearth } from "./rooms/Hearth";
import { Kitchen } from "./rooms/Kitchen";
import { NOOK_LAMP, Nook } from "./rooms/Nook";
import { Study } from "./rooms/Study";
import type { Glance } from "./types";

export const ROOM_LABEL: Record<RoomId, string> = {
  study: "Study",
  kitchen: "Kitchen",
  attic: "Attic",
  hearth: "Hearth",
  nook: "Garden nook",
};

interface Props {
  amb: Ambience;
  glance: Glance;
  lit: Record<RoomId, boolean>;
  open: SheetRoom | null;
  catHappy: boolean;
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
  hearth: { power: 8, kind: "shade" },
  study: { power: 1.8, kind: "desk" },
  attic: { power: 14, kind: "shade" },
  nook: { power: 3.2, kind: "omni" },
};

function lampAt(room: RoomId): P3 {
  return room === "nook" ? NOOK_LAMP : ROOMS.find((r) => r.id === room)!.lamp;
}

/** Sky light plus every lamp that is on, and the fire. Outside, the lamps reach out more weakly through the open rooms. */
export function lightEnvs(amb: Ambience, lit: Record<RoomId, boolean>): { inside: LightEnv; outside: LightEnv } {
  const ambient = ambientFor(amb.phase, amb.sky);
  const lamps: Light[] = (Object.keys(LAMPS) as RoomId[])
    .filter((r) => lit[r])
    .map((r) => ({ at: lampAt(r), color: LAMP_WARM, ...LAMPS[r] }));
  const fire: Light = { at: FIRE_AT, color: FIRE_GLOW, power: 0.25 + amb.dark * 1.1, kind: "omni" };
  return {
    inside: { ambient, lights: [...lamps, fire] },
    outside: { ambient, lights: lamps.map((l) => ({ ...l, power: l.power * 0.45 })) },
  };
}

/** Overview frame: the whole scene on wide screens, the cottage itself on tall narrow ones. */
const COTTAGE: Rect = { x: -9.8, y: -15, w: 25.5, h: 27 };

export function Scene({ amb, glance, lit, open, catHappy, describe, onOpen, onClose, onLamp, onPet }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const size = useSize(wrap);
  const view = useRef<Rect | null>(null);

  const target = useMemo(() => {
    if (!size) return null;
    if (!open) {
      const frame = size.w / size.h < 0.9 ? COTTAGE : SCENE;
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
  const { inside: env, outside } = useMemo(() => lightEnvs(amb, lit), [amb.phase, amb.sky, amb.dark, litKey]);
  const ext = useMemo(() => makeLighting(outside, [5, 3, 0]), [outside]);
  const [catX, catY] = iso(spot.at);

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
        aria-label="Your cottage"
        onClick={() => open && onClose()}
      >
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
        </defs>
        <LightCtx.Provider value={ext}>
          <Backdrop amb={amb} />
          <Grounds amb={amb} />
          <RoofBack amb={amb} />
          <UpperShell />
        </LightCtx.Provider>
        <Attic amb={amb} env={env} lit={lit.attic} glance={glance} cat={null} />
        <Study amb={amb} env={env} lit={lit.study} glance={glance} cat={catIn("study")} />
        <LightCtx.Provider value={ext}>
          <RoofFront amb={amb} />
        </LightCtx.Provider>
        <Nook amb={amb} env={env} lit={lit.nook} cat={catIn("nook")} />
        <LightCtx.Provider value={ext}>
          <Railing />
          <GroundShell />
        </LightCtx.Provider>
        <Kitchen amb={amb} env={env} lit={lit.kitchen} glance={glance} cat={catIn("kitchen")} />
        <Hearth amb={amb} env={env} lit={lit.hearth} glance={glance} cat={catIn("hearth")} />
        <LightCtx.Provider value={ext}>
          <FrontGarden amb={amb} />
        </LightCtx.Provider>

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
            aria-label={`${lit.nook ? "Switch off" : "Switch on"} the garden lantern`}
            onClick={(e) => {
              e.stopPropagation();
              onLamp("nook");
            }}
            onKeyDown={press(() => onLamp("nook"))}
          >
            <title>Garden lantern</title>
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
