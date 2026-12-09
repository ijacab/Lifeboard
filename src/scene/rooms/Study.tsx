import { SceneText } from "../text";
import { Box, Decal, Face, useTint } from "../../iso/primitives";
import { SunPatch } from "../sun";
import { shade } from "../../data/color";
import { iso, type P3 } from "../../iso/projection";
import { Books, Chair, CornerShade, Cushion, Cyl, FloorShadow, Frustum, Paper, Plant, Rug, Table } from "../furniture";
import { Grain, Planks } from "../detail";
import { BED_CEIL, CEIL, FUTON, LOFT_X, PAL, ROOMS, UD, UZ, W, studyTop } from "../geometry";
import { RoomLight } from "../light";
import { BareBulb, DeskLamp } from "../lamps";
import { LoungeChair } from "../Tower";
import type { GlanceTask, RoomProps } from "../types";
import { homeOf, roomBuilt } from "../../data/catalogue";
import { WindowView } from "../WindowView";
import { Clutter } from "../clutter";

const room = ROOMS.find((r) => r.id === "study")!;
const X0 = LOFT_X;
const Y0 = -UD;
const H = CEIL - UZ;
/** The desk's left end, against the back wall. */
const DESK_X = 4.9;
/** The clerestory: a ribbon of glass high in the back wall, its head following the roof up. */
const CLR = { x0: 6.75, x1: 9.6, z0: CEIL + 0.12, gap: 0.34 };
const clrTop = (x: number) => studyTop(x) - CLR.gap;

const NOTE_COLORS = [PAL.honey, "#F2C6CF", PAL.cream, PAL.sage, "#BFD6E6", PAL.lilac];

/** The pin for a note: red when the task is overdue, honey when it's due today, otherwise quiet. */
const PIN: Record<GlanceTask["tone"], string> = { overdue: "#D24B3E", today: "#E0A23A", soon: "#5B6E8C", none: "#8C8494" };

/**
 * Pinboard: one paper note per open task (up to nine) in the glance panel's order, each with a
 * scribble as long as its title and a pin that says how urgent it is, and a card with the count.
 */
function Pinboard({ open, tasks }: { open: number; tasks: GlanceTask[] }) {
  const tint = useTint();
  const shown = Math.min(open, 9);
  return (
    <>
    <Box at={[4.84, Y0, UZ + 3.55 - 1.51]} size={[2.47, 0.06, 1.57]} color={PAL.lightOak} />
    <Decal plane="y" at={[4.9, Y0 + 0.061, UZ + 3.55]} size={[2.35, 1.45]}>
      <rect width={2.35} height={1.45} fill={tint("#D9CDB8")} />
      <rect className="decal-shape" width={2.35} height={1.45} fill="url(#weave)" opacity={0.35} />
      {Array.from({ length: shown }, (_, i) => {
        const cx = 0.13 + (i % 3) * 0.48;
        const cy = 0.12 + Math.floor(i / 3) * 0.44;
        const rot = ((i * 47) % 13) - 6;
        const task = tasks[i];
        // the scribble runs as far as the title would: a short task is one short line, a long one two
        const len = Math.min(1, (task?.title.length ?? 12) / 24);
        const l1 = 0.08 + 0.17 * Math.min(1, len * 1.8);
        const l2 = len > 0.5 ? 0.06 + 0.19 * (len - 0.5) * 2 : 0;
        return (
          <g key={task?.id ?? i}>
            <Paper x={cx} y={cy} w={0.38} h={0.34} color={NOTE_COLORS[i % NOTE_COLORS.length]} rot={rot} />
            <g stroke={tint(PAL.plum)} strokeWidth={0.02} strokeLinecap="round" opacity={0.45} transform={`rotate(${rot} ${cx + 0.19} ${cy + 0.17})`}>
              <line x1={cx + 0.06} y1={cy + 0.15} x2={cx + 0.06 + l1} y2={cy + 0.15} />
              {l2 > 0 && <line x1={cx + 0.06} y1={cy + 0.23} x2={cx + 0.06 + l2} y2={cy + 0.23} />}
            </g>
            <circle cx={cx + 0.205} cy={cy + 0.06} r={0.03} fill="#000" opacity={0.18} className="decal-shape" />
            <circle cx={cx + 0.19} cy={cy + 0.04} r={0.03} fill={tint(PIN[task?.tone ?? "none"])} />
            <circle cx={cx + 0.18} cy={cy + 0.03} r={0.01} fill="#fff" opacity={0.6} className="decal-shape" />
          </g>
        );
      })}
      <rect x={1.55} y={0.3} width={0.7} height={0.84} fill={tint("#FBF7EF")} transform="rotate(3 1.9 0.72)" />
      <circle cx={1.9} cy={0.36} r={0.035} fill={tint(PAL.indigo2)} />
      <g transform="rotate(3 1.9 0.72)">
        {open > 0 ? (
          <>
            <SceneText x={1.9} y={0.86} size={0.42} font="hand" weight={700} anchor="middle" fill={tint(PAL.charcoal)}>
              {open}
            </SceneText>
            <SceneText x={1.9} y={1.03} size={0.13} font="hand" anchor="middle" fill={tint(PAL.charcoal)}>
              to do
            </SceneText>
          </>
        ) : (
          <SceneText x={1.9} y={0.8} size={0.15} font="hand" weight={700} anchor="middle" fill={tint(PAL.charcoal)}>
            all done!
          </SceneText>
        )}
      </g>
    </Decal>
    </>
  );
}

/** The window in the study's own left wall, before there's a bedroom beside it: the city, and a sill. */
const WIN = { y0: -4.2, y1: -0.6, z0: UZ + 1.0, z1: UZ + 3.7 };
function SideWindow({ amb }: Pick<RoomProps, "amb">) {
  return (
    <g>
      <Decal plane="x" at={[X0 + 0.002, WIN.y1, WIN.z1]} size={[WIN.y1 - WIN.y0, WIN.z1 - WIN.z0]}>
        <WindowView amb={amb} w={WIN.y1 - WIN.y0} h={WIN.z1 - WIN.z0} panes={[3, 1]} />
      </Decal>
      <Box at={[X0, WIN.y0 - 0.08, WIN.z0 - 0.06]} size={[0.14, WIN.y1 - WIN.y0 + 0.16, 0.06]} color={shade(PAL.white, -0.04)} />
    </g>
  );
}

/** A mattress on the floor with a pillow and a rumpled duvet: the bed, before there's a bedroom. */
function Futon() {
  const { x0, x1, y0, y1 } = FUTON;
  const linen = "#EFEAE2";
  const duvet = "#E2D8C8";
  return (
    <g>
      <FloorShadow at={[x0, y0, UZ]} size={[x1 - x0, y1 - y0]} h={0.25} />
      <Box at={[x0, y0, UZ]} size={[x1 - x0, y1 - y0, 0.2]} color={linen} soft />
      <Cushion at={[x0 + 0.08, y0 + 0.18, UZ + 0.2]} size={[0.5, y1 - y0 - 0.36, 0.16]} color="#F7F4EF" />
      <Box at={[x0 + 0.75, y0 - 0.03, UZ + 0.1]} size={[x1 - x0 - 0.73, y1 - y0 + 0.06, 0.2]} color={duvet} soft />
      <Box at={[x0 + 0.7, y0 - 0.02, UZ + 0.3]} size={[0.3, y1 - y0 + 0.04, 0.05]} color={linen} soft />
    </g>
  );
}

/** A tatami mat's woven rush and its dark cloth border, in decal units. */
function TatamiEdge({ s }: { s: number }) {
  const tint = useTint();
  const lines = [];
  for (let v = 0.05; v < s; v += 0.05) lines.push(<line key={v} x1={0.08} y1={v} x2={s - 0.08} y2={v} />);
  return (
    <g>
      <g className="decal-shape" stroke="#000" strokeOpacity={0.08} strokeWidth={0.01}>
        {lines}
      </g>
      <rect x={0} y={0} width={0.08} height={s} fill={tint("#2F3A4E")} />
      <rect x={s - 0.08} y={0} width={0.08} height={s} fill={tint("#2F3A4E")} />
    </g>
  );
}

/**
 * The glass wall between the study and the bedroom, up to the bedroom's lower ceiling, so the
 * bedroom stays in view behind it. Above it the study's own wall steps up.
 */
function GlassDoors({ dark }: { dark: number }) {
  const tint = useTint();
  const y0 = Y0 + 0.2;
  const y1 = -0.15;
  const w = y1 - y0;
  const h = BED_CEIL - UZ;
  return (
    <g>
      <Face raw fill="#CFE3EA" points={[[X0, y0, UZ], [X0, y1, UZ], [X0, y1, BED_CEIL], [X0, y0, BED_CEIL]]} opacity={0.1} className="soft" />
      <Decal plane="x" at={[X0, y1, BED_CEIL]} size={[w, h]}>
        <g className="decal-shape">
          {/* reflections, which fade after dark so they don't read as beams of light */}
          <path d={`M0.5,${h - 0.3} L1.6,0.3 L1.9,0.3 L0.8,${h - 0.3} Z`} fill="#FFFFFF" opacity={0.08 * (1 - dark * 0.75)} />
          <path d={`M2.8,${h - 0.3} L3.5,1.2 L3.65,1.2 L2.95,${h - 0.3} Z`} fill="#FFFFFF" opacity={0.06 * (1 - dark * 0.75)} />
          {/* one big pane in a slim, soft frame, so nothing heavy cuts across the bed behind it */}
          <g fill={tint("#4A4450")} opacity={0.7}>
            <rect x={0} y={0} width={0.045} height={h} />
            <rect x={w - 0.045} y={0} width={0.045} height={h} />
            <rect x={0} y={0} width={w} height={0.045} />
          </g>
          <rect x={0} y={h - 0.05} width={w} height={0.05} fill={tint(PAL.charcoal)} />
        </g>
      </Decal>
    </g>
  );
}

/**
 * The study's back wall, rising with the roof, with the clerestory cut through it so the real sky
 * shows. Drawn as the four pieces round the opening, then the opening's reveals and its frame.
 */
function BackWall() {
  const tint = useTint();
  const { x0, x1, z0 } = CLR;
  const xc = X0 + ((z0 - CEIL) * (W - X0)) / (studyTop(W) - CEIL);
  // the pieces are stroked in their own paint so no seams show between them; one outline goes round the whole wall
  const wall = (pts: [number, number][]) => <Face fill={PAL.white} round={0.02} points={pts.map(([x, z]): P3 => [x, Y0, z])} />;
  const t0 = clrTop(x0);
  const t1 = clrTop(x1);
  // the frame, drawn on the wall plane from the top of the opening's left edge
  const top = studyTop(x1);
  const w = x1 - x0;
  const vOf = (x: number) => top - clrTop(x);
  const mullions = [0.25, 0.5, 0.75].map((f) => x0 + f * w);
  return (
    <g>
      {wall([[X0, UZ], [W, UZ], [W, z0], [xc, z0], [X0, CEIL]])}
      {wall([[xc, z0], [x0, z0], [x0, studyTop(x0)]])}
      {wall([[x1, z0], [W, z0], [W, studyTop(W)], [x1, studyTop(x1)]])}
      {wall([[x0, t0], [x1, t1], [x1, studyTop(x1)], [x0, studyTop(x0)]])}
      <Face raw fill="none" points={[[X0, Y0, UZ], [W, Y0, UZ], [W, Y0, studyTop(W)], [X0, Y0, CEIL]]} />
      <Face raw fill="#D7E6EE" points={[[x0, Y0, z0], [x1, Y0, z0], [x1, Y0, t1], [x0, Y0, t0]]} opacity={0.12} className="soft" />
      <Decal plane="y" at={[x0, Y0 + 0.004, top]} size={[w, top - z0]}>
        <g className="decal-shape" fill={tint(PAL.charcoal)}>
          <path d={`M0,${vOf(x0)} L${w},${vOf(x1)} L${w},${vOf(x1) + 0.06} L0,${vOf(x0) + 0.06} Z`} />
          <rect x={0} y={top - z0 - 0.06} width={w} height={0.06} />
          {/* posts start inside the sloping head, so none pokes out above it */}
          <rect x={0} y={vOf(x0) + 0.03} width={0.06} height={top - z0 - vOf(x0) - 0.03} />
          <rect x={w - 0.06} y={vOf(x1 - 0.06) + 0.03} width={0.06} height={top - z0 - vOf(x1 - 0.06) - 0.03} />
          {mullions.map((x) => (
            <rect key={x} x={x - x0 - 0.025} y={vOf(x - 0.025) + 0.03} width={0.05} height={top - z0 - vOf(x - 0.025) - 0.03} />
          ))}
        </g>
      </Decal>
    </g>
  );
}

function Desk({ lit }: { lit: boolean }) {
  const tint = useTint();
  const z = UZ + 1.45;
  const x = DESK_X;
  return (
    <g>
      <Table at={[x, Y0 + 0.05, UZ]} size={[2.3, 1.0]} h={1.45} color={PAL.lightOak} />
      <Decal plane="z" at={[x, Y0 + 0.05, z + 0.001]} size={[2.3, 1.0]}>
        <Grain w={2.3} h={1.0} color={PAL.lightOak} seed={13} density={0.08} />
      </Decal>
      {/* a monitor, keyboard, notebook, mug and a small bonsai */}
      <Box at={[x + 1.05, Y0 + 0.25, z]} size={[0.3, 0.2, 0.05]} color={PAL.charcoal} />
      <Box at={[x + 1.16, Y0 + 0.3, z + 0.05]} size={[0.06, 0.06, 0.35]} color={PAL.charcoal} />
      <Box at={[x + 0.7, Y0 + 0.36, z + 0.3]} size={[1.05, 0.04, 0.62]} color={shade(PAL.charcoal, 0.15)} />
      <Decal plane="y" at={[x + 0.72, Y0 + 0.401, z + 0.9]} size={[1.01, 0.58]}>
        <rect width={1.01} height={0.58} rx={0.01} fill={tint("#151820")} />
        <rect x={0.025} y={0.025} width={0.96} height={0.5} fill={lit ? "#2E4A66" : tint("#1D2430")} />
        {lit ? (
          <g className="decal-shape">
            <rect x={0.025} y={0.025} width={0.96} height={0.07} fill="#4A6A8A" />
            <rect x={0.08} y={0.14} width={0.28} height={0.32} fill="#3C5A7A" />
            <rect x={0.42} y={0.14} width={0.48} height={0.035} fill="#9EC3E6" opacity={0.8} />
            <rect x={0.42} y={0.22} width={0.4} height={0.03} fill="#9EC3E6" opacity={0.5} />
            <rect x={0.42} y={0.29} width={0.44} height={0.03} fill="#9EC3E6" opacity={0.5} />
          </g>
        ) : (
          <path className="decal-shape" d="M0.1,0.5 L0.45,0.03 L0.6,0.03 L0.25,0.5 Z" fill="#fff" opacity={0.06} />
        )}
        <circle cx={0.505} cy={0.555} r={0.008} fill={lit ? "#9EE6B0" : tint("#555")} />
      </Decal>
      {/* a felt desk mat under the keyboard */}
      <Box at={[x + 0.68, Y0 + 0.54, z]} size={[1.16, 0.42, 0.012]} color="#6F6B74" />
      <Box at={[x + 0.8, Y0 + 0.62, z + 0.012]} size={[0.8, 0.26, 0.03]} color="#E8E4DD" />
      {/* a mug with its handle turned out */}
      {(() => {
        const [mx, my] = iso([x + 2.03, Y0 + 0.75, z + 0.09]);
        return <path d={`M${mx - 0.005},${my - 0.045} C${mx + 0.09},${my - 0.06} ${mx + 0.09},${my + 0.04} ${mx - 0.005},${my + 0.03}`} fill="none" style={{ stroke: tint(shade(PAL.terracotta, -0.1)), strokeWidth: 0.022 }} className="soft" />;
      })()}
      <Cyl at={[x + 1.95, Y0 + 0.75, z]} r={0.08} h={0.14} color={PAL.terracotta} />
      <Box at={[x + 0.12, Y0 + 0.62, z]} size={[0.5, 0.33, 0.03]} color="#F7F4EE" />
      <Decal plane="z" at={[x + 0.12, Y0 + 0.62, z + 0.031]} size={[0.5, 0.33]}>
        <g className="decal-shape">
          <rect x={0.06} y={0.08} width={0.3} height={0.015} fill={tint("#9C97A0")} opacity={0.6} />
          <rect x={0.06} y={0.14} width={0.34} height={0.015} fill={tint("#9C97A0")} opacity={0.6} />
          <rect x={0.06} y={0.2} width={0.22} height={0.015} fill={tint("#9C97A0")} opacity={0.6} />
          <rect x={0.4} y={0.04} width={0.025} height={0.26} rx={0.012} fill={tint(PAL.indigo2)} transform="rotate(12 0.41 0.17)" />
        </g>
      </Decal>
      <Plant at={[x + 1.95, Y0 + 0.3, z]} scale={0.32} pot={PAL.charcoal} kind="fern" />
      <DeskLamp bulb={room.lamp} base={[room.lamp[0] - 0.25, Y0 + 0.35, z]} lit={lit} />
    </g>
  );
}

/** A full-height oak bookcase on the back wall, under the clerestory. */
function Bookcase() {
  const tint = useTint();
  const x = 7.65;
  const w = 1.3;
  const d = 0.5;
  const h = H - 0.3;
  const c = PAL.lightOak;
  const shelves = [0, 0.75, 1.5, 2.25, 3.0];
  const yb = Y0 + 0.1;
  const depth = 0.38;
  return (
    <g>
      <Box at={[x, Y0, UZ]} size={[w, 0.06, h]} color={shade(c, -0.12)} />
      {/* a little shade under each shelf, on the back panel */}
      <Decal plane="y" at={[x + 0.06, Y0 + 0.061, UZ + h]} size={[w - 0.12, h]}>
        <g className="decal-shape" fill="#1E1428">
          {shelves.slice(1).map((sz) => (
            <rect key={sz} x={0} y={h - sz} width={w - 0.12} height={0.12} opacity={0.16} />
          ))}
        </g>
      </Decal>
      <Box at={[x, Y0 + 0.06, UZ]} size={[0.06, d, h]} color={c} />
      {shelves.map((sz) => (
        <Box key={sz} at={[x + 0.06, Y0 + 0.06, UZ + sz]} size={[w - 0.12, d, 0.06]} color={c} />
      ))}
      {/* bottom shelf: a full row */}
      <Books at={[x + 0.1, yb, UZ + 0.06]} depth={depth} tall={0.55} colors={[PAL.indigo2, "#E9E2D6", PAL.terracotta, PAL.matcha, PAL.charcoal]} />
      {/* a few upright, then a stack lying flat */}
      <Books at={[x + 0.1, yb, UZ + 0.81]} depth={depth} tall={0.55} colors={[PAL.sage, PAL.lilac, PAL.ash]} />
      <Box at={[x + 0.74, yb + 0.02, UZ + 0.81]} size={[0.44, 0.32, 0.07]} color={PAL.indigo2} />
      <Box at={[x + 0.77, yb + 0.04, UZ + 0.88]} size={[0.4, 0.3, 0.06]} color="#E9E2D6" />
      <Box at={[x + 0.75, yb + 0.03, UZ + 0.94]} size={[0.42, 0.31, 0.07]} color={PAL.terracotta} />
      <Cyl at={[x + 0.96, yb + 0.18, UZ + 1.01]} r={0.07} h={0.12} color={PAL.charcoal} />
      {/* a lidded storage box, then books */}
      <Box at={[x + 0.1, yb, UZ + 1.56]} size={[0.5, depth, 0.34]} color="#CDBFA6" />
      <Box at={[x + 0.09, yb - 0.01, UZ + 1.86]} size={[0.52, depth + 0.02, 0.05]} color={shade("#CDBFA6", 0.08)} />
      <Decal plane="y" at={[x + 0.1, yb + depth + 0.001, UZ + 1.82]} size={[0.5, 0.26]}>
        <rect x={0.15} y={0.08} width={0.2} height={0.1} rx={0.01} fill={tint("#F5F1E8")} />
      </Decal>
      <Books at={[x + 0.66, yb, UZ + 1.56]} depth={depth} tall={0.55} colors={["#F2C6CF", PAL.indigo2, PAL.honey]} />
      {/* books and a small plant */}
      <Books at={[x + 0.1, yb, UZ + 2.31]} depth={depth} tall={0.55} colors={[PAL.ash, PAL.indigo2, "#E9E2D6", PAL.matcha]} />
      <Plant at={[x + 1.03, yb + 0.2, UZ + 2.31]} scale={0.28} pot="#E7E1D6" />
      <Cyl at={[x + 1.0, Y0 + 0.3, UZ + 3.06]} r={0.12} h={0.3} color="#E7E1D6" />
      <Box at={[x + w - 0.06, Y0 + 0.06, UZ]} size={[0.06, d, h]} color={c} />
      <Box at={[x, Y0, UZ + h]} size={[w, d + 0.06, 0.07]} color={c} />
    </g>
  );
}

export function Study({ amb, env, lit, glance, cat }: RoomProps) {
  const home = homeOf(glance.home);
  const bedroom = roomBuilt(glance.home, "bedroom");
  const desk = home.has("plain-desk");
  return (
    <RoomLight env={env} center={[7.3, -2.5, UZ + 1.5]}>
      <g className="room" data-room="study">
        <Face fill={PAL.lightOak} points={[[X0, Y0, UZ], [W, Y0, UZ], [W, 0, UZ], [X0, 0, UZ]]} />
        <Planks x0={X0} x1={W} y0={Y0} y1={0} z={UZ} color={PAL.lightOak} width={0.45} />
        <BackWall />
        <CornerShade x0={X0} x1={W} y0={Y0} y1={0} z={UZ} h={H} left={false} />
        {bedroom ? <GlassDoors dark={amb.dark} /> : <SideWindow amb={amb} />}
        <Pinboard open={glance.openTasks} tasks={glance.tasks} />
        {home.has("bookcase") && <Bookcase />}

        {home.has("study-rug") && <Rug at={[5.2, -3.4, UZ]} size={[3.5, 2.7]} color="#D3C7B3" stripe={PAL.indigo2} plain />}
        {bedroom ? (
          <SunPatch win={{ plane: "x", at: X0, from: Y0 + 0.2, to: -0.15, z0: UZ, z1: CEIL - 0.1, panes: 2 }} floor={{ z: UZ, x0: X0, x1: W, y0: Y0, y1: 0 }} />
        ) : (
          <SunPatch win={{ plane: "x", at: X0, from: WIN.y0, to: WIN.y1, z0: WIN.z0, z1: WIN.z1, panes: 3 }} floor={{ z: UZ, x0: X0, x1: W, y0: Y0, y1: 0 }} />
        )}
        {desk && (
          <>
            <FloorShadow at={[DESK_X, Y0 + 0.05, UZ]} size={[2.3, 1.0]} h={1.45} />
            <FloorShadow at={[5.4, -3.95, UZ]} size={[0.9, 0.9]} h={home.has("desk-chair") ? 1.1 : 0.5} />
            <Desk lit={lit} />
            {home.has("desk-chair") ? (
              <Chair at={[5.4, -3.95, UZ]} back="y1" color={PAL.lightOak} pad={PAL.indigo2} />
            ) : (
              // a plain stool until there's a chair
              <>
                <Cyl at={[5.85, -3.5, UZ]} r={0.24} h={0.62} color={PAL.ash} />
                <Cyl at={[5.85, -3.5, UZ + 0.62]} r={0.26} h={0.05} color={shade(PAL.ash, 0.08)} />
              </>
            )}
          </>
        )}
        {!bedroom && <Futon />}

        {home.has("reading-nook") && (
          <>
            {/* a floor cushion and a low side table by the glass doors */}
            <Box at={[5.15, -2.7, UZ + 0.02]} size={[1.25, 1.25, 0.06]} color="#C9BD8E" />
            <Decal plane="z" at={[5.15, -2.7, UZ + 0.081]} size={[1.25, 1.25]}>
              <TatamiEdge s={1.25} />
            </Decal>
            <Cushion at={[5.35, -2.5, UZ + 0.08]} size={[0.88, 0.88, 0.18]} color={PAL.indigo2} tuft />
            <FloorShadow at={[6.3, -2.15, UZ]} size={[0.6, 0.6]} h={0.5} />
            <Cyl at={[6.6, -1.85, UZ]} r={0.3} h={0.5} color={PAL.ash} />
            <Cyl at={[6.6, -1.85, UZ + 0.5]} r={0.08} h={0.1} color="#E7E1D6" />
          </>
        )}
        <Clutter room="study" load={glance.load} home={home} />
        {cat}
        {!desk && <BareBulb bulb={room.lamp} lit={lit} ceiling={studyTop(room.lamp[0])} />}

        {/* a reading corner on the open side: a big rubber plant, a lounge chair and a stool */}
        {home.has("rubber-plant") && (
          <>
            <FloorShadow at={[9.15, -4.95, UZ]} size={[0.75, 0.75]} h={1.8} />
            <Plant at={[9.5, -4.6, UZ]} scale={1.45} pot={PAL.charcoal} />
          </>
        )}
        {home.has("lounge-chair") && (
          <>
            <FloorShadow at={[8.35, -2.45, UZ]} size={[1.05, 1.05]} h={0.9} />
            <LoungeChair at={[8.35, -2.45, UZ]} />
            <FloorShadow at={[9.55, -1.35, UZ]} size={[0.52, 0.52]} h={0.5} />
            <Frustum at={[9.8, -1.1, UZ]} r0={0.24} r1={0.28} h={0.48} color={PAL.lightOak} />
            <Box at={[9.6, -1.28, UZ + 0.48]} size={[0.38, 0.28, 0.06]} color={PAL.indigo2} />
            <Box at={[9.63, -1.25, UZ + 0.54]} size={[0.34, 0.25, 0.05]} color="#E9E2D6" />
          </>
        )}
      </g>
    </RoomLight>
  );
}
