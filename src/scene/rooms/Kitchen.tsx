import { Box, Decal, Face, useLight, useTint } from "../../iso/primitives";
import { SunPatch } from "../sun";
import { iso, type P3 } from "../../iso/projection";
import { shade } from "../../data/color";
import { Chair, CornerShade, Cyl, FloorShadow, Frustum, Plant, Table } from "../furniture";
import { Grain, Texture } from "../detail";
import { GD, GH, KITCHEN_X, PAL, ROOMS } from "../geometry";
import { RoomLight } from "../light";
import { Pendant } from "../lamps";
import { WindowView } from "../WindowView";
import type { RoomProps } from "../types";

const room = ROOMS.find((r) => r.id === "kitchen")!;
const X1 = KITCHEN_X;
const TOP = 1.42; // worktop height

/** Large pale stone floor tiles, drawn as a grid of joints over the floor face. */
function FloorTiles() {
  const tint = useTint();
  const lines = [];
  const n = 0.9;
  for (let u = n; u < X1; u += n) lines.push(<line key={`u${u}`} x1={u} y1={0} x2={u} y2={GD} />);
  for (let v = n; v < GD; v += n) lines.push(<line key={`v${v}`} x1={0} y1={v} x2={X1} y2={v} />);
  return (
    <Decal plane="z" at={[0, 0, 0.002]} size={[X1, GD]}>
      <g className="decal-shape" stroke={tint("#9F978E")} strokeWidth={0.025} opacity={0.6}>
        {lines}
      </g>
    </Decal>
  );
}

/** A felt letter board on the wall with the next plan spelled out in white letters. */
/** A rice cooker: a rounded white body, a lid with its seam and hinge, a carry handle and a button. */
function RiceCooker({ at: [x, y, z] }: { at: P3 }) {
  const tint = useTint();
  const [bx, by] = iso([x + 0.05, y + 0.24, z + 0.14]);
  const [h0x, h0y] = iso([x - 0.17, y, z + 0.36]);
  const [h1x, h1y] = iso([x + 0.17, y, z + 0.36]);
  const top = iso([x, y, z + 0.52])[1];
  return (
    <g>
      <Cyl at={[x, y, z]} r={0.24} h={0.26} color="#F1EEE8" />
      <Cyl at={[x, y, z + 0.26]} r={0.235} h={0.03} color="#CFCAC2" />
      <Cyl at={[x, y, z + 0.29]} r={0.21} h={0.06} color="#E9E5DE" />
      <path d={`M${h0x},${h0y} C${h0x},${top} ${h1x},${top} ${h1x},${h1y}`} fill="none" style={{ stroke: tint("#BDB7AE"), strokeWidth: 0.03, strokeLinecap: "round" }} className="soft" />
      <rect x={bx - 0.07} y={by - 0.035} width={0.14} height={0.07} rx={0.02} fill={tint("#3A3940")} className="soft" />
      <circle cx={bx + 0.035} cy={by} r={0.014} fill={tint("#F2B46A")} className="soft" />
    </g>
  );
}

/** A pour-over kettle: a tapering black body, a knob lid, a long gooseneck spout and a handle. */
function Kettle({ at: [x, y, z] }: { at: P3 }) {
  const tint = useTint();
  const iron = PAL.charcoal;
  const [cx, cy] = iso([x, y, z]);
  const f = (v: number) => v.toFixed(3);
  return (
    <g>
      {/* a loop handle on the far side, drawn first so the body sits in front of it */}
      <path d={`M${f(cx - 0.1)},${f(cy - 0.2)} C${f(cx - 0.3)},${f(cy - 0.24)} ${f(cx - 0.3)},${f(cy - 0.02)} ${f(cx - 0.12)},${f(cy - 0.05)}`} fill="none" style={{ stroke: tint(shade(iron, -0.05)), strokeWidth: 0.032, strokeLinecap: "round" }} className="soft" />
      <Frustum at={[x, y, z]} r0={0.15} r1={0.1} h={0.22} color={iron} />
      <Cyl at={[x, y, z + 0.22]} r={0.1} h={0.02} color={shade(iron, 0.12)} />
      <Cyl at={[x, y, z + 0.24]} r={0.025} h={0.04} color={PAL.lightOak} />
      {/* the gooseneck: out low from the body, rising to a fine tip */}
      <path d={`M${f(cx + 0.1)},${f(cy - 0.05)} C${f(cx + 0.3)},${f(cy - 0.02)} ${f(cx + 0.26)},${f(cy - 0.24)} ${f(cx + 0.34)},${f(cy - 0.29)}`} fill="none" style={{ stroke: tint(shade(iron, 0.06)), strokeWidth: 0.024, strokeLinecap: "round" }} className="soft" />
    </g>
  );
}

/** A terracotta pot of cooking things: a wooden spoon, a spatula and a whisk. */
function Utensils({ at: [x, y, z] }: { at: P3 }) {
  const tint = useTint();
  const [ax, ay] = iso([x, y, z + 0.2]);
  return (
    <g>
      <g className="soft" fill="none" style={{ strokeLinecap: "round" }}>
        <path d={`M${ax - 0.02},${ay} L${ax - 0.12},${ay - 0.42}`} style={{ stroke: tint(PAL.lightOak), strokeWidth: 0.025 }} />
        <ellipse cx={ax - 0.125} cy={ay - 0.46} rx={0.04} ry={0.06} fill={tint(PAL.lightOak)} transform={`rotate(-14 ${ax - 0.125} ${ay - 0.46})`} />
        <path d={`M${ax + 0.03},${ay} L${ax + 0.09},${ay - 0.38}`} style={{ stroke: tint(PAL.charcoal), strokeWidth: 0.02 }} />
        <path d={`M${ax + 0.06},${ay - 0.36} l0.07,-0.12 l0.03,0.02 l-0.05,0.13 Z`} fill={tint(PAL.charcoal)} />
        <path d={`M${ax},${ay} L${ax + 0.01},${ay - 0.3}`} style={{ stroke: tint("#B9B6B2"), strokeWidth: 0.015 }} />
        <ellipse cx={ax + 0.012} cy={ay - 0.36} rx={0.035} ry={0.07} style={{ stroke: tint("#B9B6B2"), strokeWidth: 0.01 }} />
      </g>
      <Cyl at={[x, y, z]} r={0.09} h={0.22} color={PAL.terracotta} />
    </g>
  );
}

function LetterBoard({ next }: { next?: { when: string; title: string } }) {
  const tint = useTint();
  const title = next ? (next.title.length > 14 ? next.title.slice(0, 13) + "…" : next.title) : "";
  return (
    <Decal plane="y" at={[0.25, 0.02, 3.55]} size={[1.85, 1.05]}>
      <rect x={-0.02} y={0.02} width={1.99} height={1.17} rx={0.04} fill="#1E1428" opacity={0.14} className="decal-shape" />
      <rect x={-0.06} y={-0.06} width={1.97} height={1.17} rx={0.03} fill={tint(PAL.lightOak)} />
      <rect x={-0.06} y={-0.06} width={1.97} height={0.025} fill={tint("#FFFFFF")} opacity={0.25} className="decal-shape" />
      <rect width={1.85} height={1.05} fill={tint("#24232A")} />
      <g className="decal-shape" stroke="#000" strokeOpacity={0.25} strokeWidth={0.008}>
        {[0.15, 0.3, 0.45, 0.6, 0.75, 0.9].map((y) => (
          <line key={y} x1={0} y1={y} x2={1.85} y2={y} />
        ))}
      </g>
      <g className="chalk letters" fill={tint("#F4F1EA")}>
        {next ? (
          <>
            <text x={0.13} y={0.36} fontSize={0.2} opacity={0.75}>
              {next.when}
            </text>
            <text x={0.13} y={0.72} fontSize={0.22}>
              {title}
            </text>
          </>
        ) : (
          <text x={0.13} y={0.6} fontSize={0.19}>
            Nothing planned
          </text>
        )}
      </g>
    </Decal>
  );
}

/** Today's date on a little calendar pad stuck to the fridge door. */
function FridgeCalendar({ month, day, weekday }: { month: string; day: string; weekday: string }) {
  const tint = useTint();
  return (
    <Decal plane="y" at={[3.78, 0.86, 3.0]} size={[0.78, 1.0]}>
      <rect width={0.78} height={1.0} fill={tint("#FBF8F2")} />
      <rect width={0.78} height={0.24} fill={tint(PAL.terracotta)} />
      <text className="chalk" x={0.39} y={0.18} fontSize={0.15} textAnchor="middle" fill={tint("#FFFFFF")}>
        {month}
      </text>
      <text className="chalk" x={0.39} y={0.74} fontSize={0.44} fontWeight={600} textAnchor="middle" fill={tint(PAL.charcoal)}>
        {day}
      </text>
      <text className="chalk" x={0.39} y={0.92} fontSize={0.11} textAnchor="middle" fill={tint(PAL.charcoal)} opacity={0.7}>
        {weekday}
      </text>
      <circle cx={0.39} cy={-0.03} r={0.05} fill={tint(PAL.indigo2)} />
    </Decal>
  );
}

/** A slim black gooseneck tap: a round stem curving over into the sink. */
function Tap({ at: [x, y, z] }: { at: P3 }) {
  const steel = useLight().at([x, y, z + 0.4], [0.5, 0.5, 0.6])(PAL.charcoal);
  const [ax, ay] = iso([x, y, z + 0.42]);
  const [cx, cy] = iso([x, y + 0.12, z + 0.6]);
  const [bx, by] = iso([x, y + 0.28, z + 0.32]);
  return (
    <g>
      <Cyl at={[x, y, z]} r={0.045} h={0.06} color={PAL.charcoal} />
      <Cyl at={[x, y, z + 0.06]} r={0.025} h={0.36} color={PAL.charcoal} />
      <path d={`M${ax},${ay} Q${cx},${cy} ${bx},${by}`} fill="none" style={{ stroke: steel, strokeWidth: 0.045, strokeLinecap: "round" }} />
      <Box at={[x + 0.03, y - 0.01, z + 0.18]} size={[0.12, 0.03, 0.03]} color={PAL.charcoal} />
    </g>
  );
}

function Counter() {
  const tint = useTint();
  const w = 3.45;
  return (
    <g>
      {/* splashback of small white tiles */}
      <Face fill="#F2EFEA" points={[[0, 0.01, TOP], [w, 0.01, TOP], [w, 0.01, 2.45], [0, 0.01, 2.45]]} />
      <Texture plane="y" at={[0, 0.015, 2.45]} size={[w, 2.45 - TOP]} pattern="tile" />
      {/* handleless oak base units on a recessed plinth */}
      <Box at={[0, 0.05, 0]} size={[w, 0.9, 0.12]} color={PAL.charcoal} />
      <Box at={[0, 0, 0.12]} size={[w, 1.0, TOP - 0.16]} color={PAL.lightOak} />
      <Decal plane="y" at={[0, 1.0, TOP - 0.04]} size={[w, TOP - 0.16]}>
        <Grain w={w} h={TOP - 0.16} color={PAL.lightOak} seed={17} along="v" density={0.1} />
        <g className="decal-shape" stroke={tint(shade(PAL.lightOak, -0.4))} strokeWidth={0.02}>
          {[0.86, 1.72, 2.58].map((u) => (
            <line key={u} x1={u} y1={0} x2={u} y2={TOP - 0.16} />
          ))}
          <line x1={2.58} y1={0.55} x2={w} y2={0.55} />
        </g>
        <rect className="decal-shape" x={0} y={0} width={w} height={0.05} fill={tint(shade(PAL.lightOak, -0.35))} />
      </Decal>
      {/* pale stone worktop with a sink and a hob */}
      <Box at={[-0.02, -0.02, TOP - 0.04]} size={[w + 0.04, 1.06, 0.08]} color="#E7E3DC" />
      <Decal plane="z" at={[0, 0, TOP + 0.041]} size={[w, 1.0]}>
        <rect x={0.3} y={0.2} width={0.85} height={0.55} rx={0.06} fill={tint("#B9B6B2")} />
        <rect x={0.36} y={0.26} width={0.73} height={0.43} rx={0.05} fill={tint("#A3A09C")} />
        <rect x={2.0} y={0.15} width={1.0} height={0.7} rx={0.04} fill={tint("#1E1D22")} />
        {[[2.25, 0.35], [2.75, 0.35], [2.25, 0.65], [2.75, 0.65]].map(([cx, cy]) => (
          <circle key={`${cx}${cy}`} cx={cx} cy={cy} r={0.13} fill="none" stroke={tint("#4A4852")} strokeWidth={0.015} />
        ))}
      </Decal>
      {/* tap */}
      <Tap at={[0.71, 0.12, TOP + 0.04]} />
      {/* rice cooker, kettle, chopping board, utensil pot */}
      <RiceCooker at={[1.55, 0.45, TOP + 0.04]} />
      <Kettle at={[2.75, 0.5, TOP + 0.04]} />
      <Box at={[3.0, 0.08, TOP + 0.04]} size={[0.38, 0.06, 0.55]} color={PAL.ash} />
      <Decal plane="y" at={[3.0, 0.141, TOP + 0.59]} size={[0.38, 0.55]}>
        <circle cx={0.19} cy={0.08} r={0.03} fill={tint(shade(PAL.ash, -0.5))} />
      </Decal>
      <Utensils at={[0.25, 0.5, TOP + 0.04]} />
      {/* open shelf with bowls and jars */}
      <Box at={[2.2, 0, 2.95]} size={[1.25, 0.4, 0.06]} color={PAL.lightOak} />
      <Cyl at={[2.45, 0.2, 3.01]} r={0.13} h={0.1} color="#E9E2D6" />
      <Cyl at={[2.45, 0.2, 3.11]} r={0.13} h={0.1} color={PAL.indigo2} />
      <Cyl at={[2.85, 0.2, 3.01]} r={0.1} h={0.28} color="#D9CDB4" />
      <Cyl at={[2.85, 0.2, 3.29]} r={0.105} h={0.04} color={PAL.ash} />
      <Cyl at={[3.18, 0.2, 3.01]} r={0.1} h={0.22} color={PAL.matcha} />
      <Cyl at={[3.18, 0.2, 3.23]} r={0.105} h={0.04} color={PAL.ash} />
    </g>
  );
}

/** A tall fridge: two doors with a reveal between them, recessed handles, a kick plate and a couple of magnets. */
function Fridge() {
  const tint = useTint();
  const w = 1.1;
  const h = 3.6;
  const split = 1.25;
  return (
    <g>
      <Box at={[3.6, 0, 0]} size={[w, 0.85, h]} color="#ECEAE6" right="#D3D0CB" />
      <Decal plane="y" at={[3.6, 0.851, h]} size={[w, h]}>
        {/* the gap between the doors, and a soft sheen down the door faces */}
        <rect x={0} y={split - 0.015} width={w} height={0.03} fill={tint("#8E8A84")} />
        <rect className="decal-shape" x={0.62} y={0.05} width={0.22} height={h - 0.2} fill="#FFFFFF" opacity={0.09} />
        {/* recessed pull channels along the hinge-free edge */}
        {[
          [split - 0.6, 0.45],
          [split + 0.12, 0.8],
        ].map(([y0, len]) => (
          <g key={y0}>
            <rect x={0.06} y={y0} width={0.06} height={len} rx={0.03} fill={tint("#9C9892")} />
            <rect x={0.105} y={y0 + 0.03} width={0.015} height={len - 0.06} rx={0.007} fill={tint("#FFFFFF")} opacity={0.7} />
          </g>
        ))}
        <rect x={0} y={h - 0.14} width={w} height={0.14} fill={tint("#4A4850")} />
        {/* two magnets */}
        <circle cx={0.82} cy={split + 0.45} r={0.045} fill={tint(PAL.terracotta)} />
        <rect x={0.5} y={split + 0.7} width={0.12} height={0.08} rx={0.02} fill={tint(PAL.matcha)} />
      </Decal>
    </g>
  );
}

/** A sheer linen curtain gathered at one end of the window wall. */
function Curtain() {
  const tint = useTint();
  return (
    <g>
      <Box at={[0, 4.85, 0.05]} size={[0.16, 0.55, 3.95]} color={PAL.linen} soft />
      <Decal plane="x" at={[0.16, 5.4, 4.0]} size={[0.55, 3.95]}>
        <g className="decal-shape" stroke={tint(shade(PAL.linen, -0.18))} strokeWidth={0.02}>
          {[0.12, 0.24, 0.36, 0.46].map((u) => (
            <line key={u} x1={u} y1={0.1} x2={u + 0.02} y2={3.9} />
          ))}
        </g>
      </Decal>
      <Box at={[0, 0.3, 4.0]} size={[0.1, GD - 0.4, 0.05]} color={PAL.charcoal} />
    </g>
  );
}

function Bench() {
  return (
    <g>
      <Box at={[1.0, 3.9, 0]} size={[0.1, 0.4, 0.72]} color={shade(PAL.lightOak, -0.15)} />
      <Box at={[1.1, 4.05, 0.22]} size={[1.6, 0.08, 0.07]} color={shade(PAL.lightOak, -0.15)} />
      <Box at={[2.7, 3.9, 0]} size={[0.1, 0.4, 0.72]} color={shade(PAL.lightOak, -0.15)} />
      <Box at={[0.9, 3.85, 0.72]} size={[2.0, 0.5, 0.1]} color={PAL.lightOak} />
      <Texture plane="z" at={[0.9, 3.85, 0.821]} size={[2.0, 0.5]} pattern="slats" opacity={0.25} />
    </g>
  );
}

export function Kitchen({ amb, env, lit, glance, cat }: RoomProps) {
  return (
    <RoomLight env={env} center={[2.6, 2.75, 1.5]}>
      <g className="room" data-room="kitchen">
        <Face fill="#D9D3CB" points={[[0, 0, 0], [X1, 0, 0], [X1, GD, 0], [0, GD, 0]]} />
        <FloorTiles />
        <SunPatch win={{ plane: "x", at: 0, from: 0.3, to: GD - 0.15, z0: 0.25, z1: GH - 0.2, panes: 3 }} floor={{ z: 0, x0: 0, x1: X1, y0: 0, y1: GD }} />
        {/* the window wall onto the city */}
        <Face fill={PAL.white} points={[[0, 0, 0], [0, GD, 0], [0, GD, GH], [0, 0, GH]]} />
        <Decal plane="x" at={[0, GD - 0.15, GH - 0.2]} size={[GD - 0.45, GH - 0.45]}>
          <WindowView amb={amb} w={GD - 0.45} h={GH - 0.45} panes={[3, 1]} />
        </Decal>
        <Box at={[0, 0.3, 0]} size={[0.16, GD - 0.45, 0.22]} color={shade(PAL.white, -0.04)} />
        {/* back wall */}
        <Face fill={PAL.white} points={[[0, 0, 0], [X1, 0, 0], [X1, 0, GH], [0, 0, GH]]} />
        <CornerShade x0={0} x1={X1} y0={0} y1={GD} z={0} h={GH} />
        <Curtain />
        <LetterBoard next={glance.nextEvent} />
        <Counter />
        <Fridge />
        <FridgeCalendar {...glance.todayLabel} />

        <FloorShadow at={[0.9, 2.4, 0]} size={[2.0, 1.2]} h={1.45} />
        <FloorShadow at={[0.95, 1.5, 0]} size={[1.9, 0.75]} h={1.0} />
        <FloorShadow at={[0.9, 3.85, 0]} size={[2.0, 0.5]} h={0.8} />
        <Chair at={[1.0, 1.55, 0]} back="y0" color={PAL.lightOak} pad={PAL.indigo2} />
        <Chair at={[2.0, 1.55, 0]} back="y0" color={PAL.lightOak} pad={PAL.indigo2} />
        <Table at={[0.9, 2.4, 0]} size={[2.0, 1.2]} h={1.45} color={PAL.lightOak} />
        <Decal plane="z" at={[0.9, 2.4, 1.451]} size={[2.0, 1.2]}>
          <Grain w={2.0} h={1.2} color={PAL.lightOak} seed={5} density={0.08} />
        </Decal>
        <Cyl at={[1.5, 2.9, 1.45]} r={0.17} h={0.1} color="#EDE6DA" />
        <Cyl at={[2.35, 2.95, 1.45]} r={0.08} h={0.3} color={PAL.charcoal} />
        <Plant at={[2.35, 2.95, 1.75]} scale={0.25} leaf={PAL.matcha} />
        <Bench />
        {cat}

        <Pendant bulb={room.lamp} lit={lit} ceiling={GH} color={PAL.washi} r={0.45} />
        <FloorShadow at={[0.25, 4.6, 0]} size={[0.6, 0.6]} h={1.2} />
        <Plant at={[0.55, 4.9, 0]} scale={1.05} pot={PAL.terracotta} kind="snake" />
      </g>
    </RoomLight>
  );
}
