import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import type { Ambience } from "../data/environment";
import type { RoomId, SheetRoom } from "../data/types";
import { LightCtx } from "../iso/primitives";
import { iso, pts2, type Rect } from "../iso/projection";
import { easeInOut, fitView, inflate, lerpRect, viewBoxString, visibleArea, type Size } from "./camera";
import { Cat } from "./Cat";
import { catSpot } from "./catSpot";
import { Backdrop, FrontGarden, Grounds, GroundShell, Railing, RoofBack, RoofFront, UpperShell } from "./Exterior";
import { ROOMS, SCENE, roomFrame, roomHull } from "./geometry";
import { exteriorTint } from "./light";
import { Attic } from "./rooms/Attic";
import { Hearth } from "./rooms/Hearth";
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
  const ext = exteriorTint(amb.dark);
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
        <LightCtx.Provider value={ext}>
          <Backdrop amb={amb} />
          <Grounds amb={amb} />
          <RoofBack amb={amb} />
          <UpperShell />
        </LightCtx.Provider>
        <Attic amb={amb} lit={lit.attic} glance={glance} cat={null} />
        <Study amb={amb} lit={lit.study} glance={glance} cat={catIn("study")} />
        <LightCtx.Provider value={ext}>
          <RoofFront amb={amb} />
        </LightCtx.Provider>
        <Nook amb={amb} lit={lit.nook} cat={catIn("nook")} />
        <LightCtx.Provider value={ext}>
          <Railing />
          <GroundShell />
        </LightCtx.Provider>
        <Kitchen amb={amb} lit={lit.kitchen} glance={glance} cat={catIn("kitchen")} />
        <Hearth amb={amb} lit={lit.hearth} glance={glance} cat={catIn("hearth")} />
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
