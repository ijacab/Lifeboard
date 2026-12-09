import { SceneText, wrapText } from "../text";
import { Box, Decal, Face, useLight, useTint } from "../../iso/primitives";
import { SunPatch } from "../sun";
import { iso, type P3 } from "../../iso/projection";
import { shade } from "../../data/color";
import { Chair, CornerShade, Cyl, FloorShadow, Frustum, Plant, Rug, Table } from "../furniture";
import { Grain, Texture } from "../detail";
import { BAY, GD, GH, KITCHEN_X, PAL, ROOMS } from "../geometry";
import { RoomLight } from "../light";
import { Pendant, BareBulb } from "../lamps";
import { homeOf } from "../../data/catalogue";
import { Clutter } from "../clutter";
import { WindowView } from "../WindowView";
import type { RoomProps } from "../types";

const room = ROOMS.find((r) => r.id === "kitchen")!;
const X1 = KITCHEN_X;
const TOP = 1.42; // worktop height
/** The front of the glass bay, and how far the dining set moved out into it. */
const BY = GD + BAY.d;
const DY = 2.2;

/** Large pale stone floor tiles, drawn as a grid of joints over the floor face. */
function FloorTiles() {
  const tint = useTint();
  const lines = [];
  const n = 0.9;
  for (let u = n; u < X1; u += n) lines.push(<line key={`u${u}`} x1={u} y1={0} x2={u} y2={u < BAY.x1 ? BY : GD} />);
  for (let v = n; v < BY; v += n) lines.push(<line key={`v${v}`} x1={0} y1={v} x2={v < GD ? X1 : BAY.x1} y2={v} />);
  return (
    <Decal plane="z" at={[0, 0, 0.002]} size={[X1, BY]}>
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
  const lines = next ? wrapText(next.title, 15, 2) : [];
  const ink = tint("#F4F1EA");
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
      {/* white plastic letters pressed into the felt's grooves */}
      {next ? (
        <>
          <SceneText x={0.925} y={0.27} size={0.11} weight={700} tracking={0.14} anchor="middle" fill={ink} opacity={0.7}>
            {next.when.toUpperCase()}
          </SceneText>
          {lines.map((l, i) => (
            <SceneText key={i} x={0.925} y={(lines.length === 1 ? 0.64 : 0.55) + i * 0.27} size={0.19} weight={650} anchor="middle" fill={ink}>
              {l}
            </SceneText>
          ))}
        </>
      ) : (
        <>
          <SceneText x={0.925} y={0.5} size={0.18} weight={650} anchor="middle" fill={ink}>
            Nothing planned
          </SceneText>
          <SceneText x={0.925} y={0.75} size={0.1} weight={600} tracking={0.14} anchor="middle" fill={ink} opacity={0.6}>
            ENJOY THE QUIET
          </SceneText>
        </>
      )}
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
      <SceneText x={0.39} y={0.165} size={0.12} weight={750} tracking={0.16} anchor="middle" fill={tint("#FFFFFF")}>
        {month}
      </SceneText>
      <SceneText x={0.39} y={0.69} size={0.42} weight={700} tracking={-0.03} anchor="middle" fill={tint(PAL.charcoal)}>
        {day}
      </SceneText>
      <SceneText x={0.39} y={0.88} size={0.095} weight={600} anchor="middle" fill={tint(PAL.charcoal)} opacity={0.65}>
        {weekday}
      </SceneText>
      <circle cx={0.39} cy={-0.03} r={0.05} fill={tint(PAL.indigo2)} />
    </Decal>
  );
}

/** The shopping list, a torn-off note held to the lower fridge door: a line per item, up to eight. */
function FridgeList({ count }: { count: number }) {
  const tint = useTint();
  if (count === 0) return null;
  const lines = Math.min(count, 8);
  const w = 0.6;
  const h = 0.3 + lines * 0.085;
  // ragged, handwritten-looking line lengths that don't change between renders
  const len = [0.78, 0.55, 0.68, 0.48, 0.72, 0.6, 0.42, 0.66];
  return (
    <Decal plane="y" at={[3.7, 0.853, 1.9]} size={[w, h]}>
      <rect width={w} height={h} fill={tint("#FFF7D6")} />
      <path className="decal-shape" d={`M0,${h} l${w * 0.25},-0.02 l${w * 0.25},0.02 l${w * 0.25},-0.02 l${w * 0.25},0.02`} fill="none" stroke={tint("#E3D7AE")} strokeWidth={0.012} />
      <SceneText x={0.08} y={0.16} size={0.085} font="hand" weight={700} fill={tint(PAL.charcoal)}>
        shopping
      </SceneText>
      {Array.from({ length: lines }, (_, i) => (
        <g key={i}>
          <circle cx={0.1} cy={0.255 + i * 0.085} r={0.012} fill={tint(PAL.charcoal)} opacity={0.6} />
          <rect x={0.14} y={0.245 + i * 0.085} width={(w - 0.2) * len[i]} height={0.018} rx={0.009} fill={tint(PAL.indigo2)} opacity={0.75} />
        </g>
      ))}
      <circle cx={w / 2} cy={0.0} r={0.045} fill={tint(PAL.matcha)} />
    </Decal>
  );
}

/** A canvas tote waiting by the counter while there's shopping to do; fuller the longer the list. */
function Tote({ count }: { count: number }) {
  const tint = useTint();
  if (count === 0) return null;
  // on the floor at the end of the counter, ready to grab on the way out
  const x = 3.0;
  const y = 1.1;
  const z = 0;
  const [w, d, h] = [0.38, 0.2, 0.4];
  return (
    <g>
      {count > 4 && (
        <>
          {/* a baguette and a leek poking out of the top */}
          <Box at={[x + 0.07, y + 0.06, z + h - 0.05]} size={[0.07, 0.07, 0.3]} color="#D9A55F" />
          <Cyl at={[x + 0.27, y + 0.1, z + h - 0.05]} r={0.035} h={0.24} color="#E6EBD2" />
          <Cyl at={[x + 0.27, y + 0.1, z + h + 0.19]} r={0.042} h={0.14} color={PAL.matcha} />
        </>
      )}
      <Box at={[x, y, z]} size={[w, d, h]} color="#E8DFCC" />
      <Decal plane="y" at={[x, y + d + 0.001, z + h + 0.22]} size={[w, h + 0.22]}>
        {/* the handle, looped up from the front edge */}
        <path className="decal-shape" d={`M0.08,0.22 C0.08,0.02 ${w - 0.08},0.02 ${w - 0.08},0.22`} fill="none" stroke={tint("#C9B994")} strokeWidth={0.03} strokeLinecap="round" />
        <rect x={0.11} y={0.36} width={w - 0.22} height={0.13} rx={0.02} fill={tint(PAL.indigo2)} opacity={0.85} />
      </Decal>
    </g>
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
      <Box at={[0, BY - 0.6, 0.05]} size={[0.16, 0.55, 3.95]} color={PAL.linen} soft />
      <Decal plane="x" at={[0.16, BY - 0.05, 4.0]} size={[0.55, 3.95]}>
        <g className="decal-shape" stroke={tint(shade(PAL.linen, -0.18))} strokeWidth={0.02}>
          {[0.12, 0.24, 0.36, 0.46].map((u) => (
            <line key={u} x1={u} y1={0.1} x2={u + 0.02} y2={3.9} />
          ))}
        </g>
      </Decal>
      <Box at={[0, 0.3, 4.0]} size={[0.1, BY - 0.35, 0.05]} color={PAL.charcoal} />
    </g>
  );
}

function Bench() {
  return (
    <g>
      <Box at={[1.0, 3.9 + DY, 0]} size={[0.1, 0.4, 0.72]} color={shade(PAL.lightOak, -0.15)} />
      <Box at={[1.1, 4.05 + DY, 0.22]} size={[1.6, 0.08, 0.07]} color={shade(PAL.lightOak, -0.15)} />
      <Box at={[2.7, 3.9 + DY, 0]} size={[0.1, 0.4, 0.72]} color={shade(PAL.lightOak, -0.15)} />
      <Box at={[0.9, 3.85 + DY, 0.72]} size={[2.0, 0.5, 0.1]} color={PAL.lightOak} />
      <Texture plane="z" at={[0.9, 3.85 + DY, 0.821]} size={[2.0, 0.5]} pattern="slats" opacity={0.25} />
    </g>
  );
}

/**
 * The glass of the dining bay, in front of the table: faint panes on its front and side, and the
 * slim charcoal frame round them. Only the frame's edges are drawn across the room, so the table
 * still reads through it.
 */
function BayGlass() {
  const x = BAY.x1;
  const c = PAL.charcoal;
  const f = 0.07;
  return (
    <g>
      <Face raw fill="#CFE3EA" points={[[0, BY, 0], [x, BY, 0], [x, BY, GH], [0, BY, GH]]} opacity={0.07} className="soft" />
      <Face raw fill="#CFE3EA" points={[[x, GD, 0], [x, BY, 0], [x, BY, GH], [x, GD, GH]]} opacity={0.07} className="soft" />
      {/* a reflection streak on each pane */}
      <Face raw fill="#FFFFFF" points={[[0.7, BY, 0.4], [1.2, BY, 0.4], [2.2, BY, GH - 0.4], [1.7, BY, GH - 0.4]]} opacity={0.07} className="soft" />
      <Face raw fill="#FFFFFF" points={[[x, GD + 0.35, 0.6], [x, GD + 0.6, 0.6], [x, GD + 1.2, GH - 0.6], [x, GD + 0.95, GH - 0.6]]} opacity={0.06} className="soft" />
      {/* sills, heads, the corner post and one mullion */}
      <Box at={[0, BY - f, 0]} size={[x, f, 0.12]} color={c} />
      <Box at={[x - f, GD, 0]} size={[f, BAY.d, 0.12]} color={c} />
      <Box at={[1.75, BY - f, 0.12]} size={[0.05, f, GH - 0.24]} color={c} />
      <Box at={[x - f, BY - f, 0]} size={[f, f, GH]} color={c} />
      <Box at={[0, BY - f, GH - 0.12]} size={[x, f, 0.12]} color={c} />
      <Box at={[x - f, GD, GH - 0.12]} size={[f, BAY.d - f, 0.12]} color={c} />
    </g>
  );
}

export function Kitchen({ amb, env, lit, glance, cat }: RoomProps) {
  const home = homeOf(glance.home);
  const dining = home.has("dining");
  return (
    <RoomLight env={env} center={[2.6, 2.75, 1.5]}>
      <g className="room" data-room="kitchen">
        <Face fill="#D9D3CB" points={[[0, 0, 0], [X1, 0, 0], [X1, GD, 0], [BAY.x1, GD, 0], [BAY.x1, BY, 0], [0, BY, 0]]} />
        <FloorTiles />
        <SunPatch win={{ plane: "x", at: 0, from: 0.3, to: GD - 0.1, z0: 0.25, z1: GH - 0.2, panes: 3 }} floor={{ z: 0, x0: 0, x1: X1, y0: 0, y1: GD }} />
        <SunPatch win={{ plane: "x", at: 0, from: GD - 0.1, to: BY - 0.15, z0: 0.25, z1: GH - 0.2 }} floor={{ z: 0, x0: 0, x1: BAY.x1, y0: GD, y1: BY }} />
        {/* the window wall onto the city, carried on along the bay */}
        <Face fill={PAL.white} points={[[0, 0, 0], [0, BY, 0], [0, BY, GH], [0, 0, GH]]} />
        <Decal plane="x" at={[0, BY - 0.15, GH - 0.2]} size={[BY - 0.45, GH - 0.45]}>
          <WindowView amb={amb} w={BY - 0.45} h={GH - 0.45} panes={[4, 1]} />
        </Decal>
        <Box at={[0, 0.3, 0]} size={[0.16, BY - 0.45, 0.22]} color={shade(PAL.white, -0.04)} />
        {/* back wall */}
        <Face fill={PAL.white} points={[[0, 0, 0], [X1, 0, 0], [X1, 0, GH], [0, 0, GH]]} />
        <CornerShade x0={0} x1={X1} y0={0} y1={GD} z={0} h={GH} />
        {home.has("curtain") && <Curtain />}
        <LetterBoard next={glance.nextEvent} />
        <Counter />
        <Fridge />
        <FridgeCalendar {...glance.todayLabel} />
        <FridgeList count={glance.shopping.count} />
        <Tote count={glance.shopping.count} />

        {/* a long runner down the galley, between the counter and the table */}
        {home.has("runner") && <Rug at={[0.55, 1.35, 0]} size={[3.9, 1.25]} color="#C9B79A" stripe={PAL.indigo2} />}
        {dining ? (
          <>
            <FloorShadow at={[0.9, 2.4 + DY, 0]} size={[2.0, 1.2]} h={1.45} />
            <FloorShadow at={[0.95, 1.5 + DY, 0]} size={[1.9, 0.75]} h={1.0} />
            {home.tier("dining") >= 2 && <FloorShadow at={[0.9, 3.85 + DY, 0]} size={[2.0, 0.5]} h={0.8} />}
            <Chair at={[1.0, 1.55 + DY, 0]} back="y0" color={PAL.lightOak} pad={PAL.indigo2} />
            <Chair at={[2.0, 1.55 + DY, 0]} back="y0" color={PAL.lightOak} pad={PAL.indigo2} />
            <Table at={[0.9, 2.4 + DY, 0]} size={[2.0, 1.2]} h={1.45} color={PAL.lightOak} />
            <Decal plane="z" at={[0.9, 2.4 + DY, 1.451]} size={[2.0, 1.2]}>
              <Grain w={2.0} h={1.2} color={PAL.lightOak} seed={5} density={0.08} />
            </Decal>
          </>
        ) : (
          // to begin with: a white folding table and two stools, once bought
          home.has("folding-table") && <>
            <FloorShadow at={[1.1, 2.55 + DY, 0]} size={[1.4, 0.85]} h={1.3} />
            <Cyl at={[1.45, 2.05 + DY, 0]} r={0.22} h={0.85} color={PAL.ash} />
            <Cyl at={[2.15, 2.05 + DY, 0]} r={0.22} h={0.85} color={PAL.ash} />
            <Table at={[1.1, 2.55 + DY, 0]} size={[1.4, 0.85]} h={1.3} color="#E4E0D8" />
          </>
        )}
        {home.has("table-things") && (
          <>
            <Cyl at={[1.5, 2.9 + DY, 1.45]} r={0.17} h={0.1} color="#EDE6DA" />
            <Cyl at={[2.35, 2.95 + DY, 1.45]} r={0.08} h={0.3} color={PAL.charcoal} />
            <Plant at={[2.35, 2.95 + DY, 1.75]} scale={0.25} leaf={PAL.matcha} />
          </>
        )}
        {home.tier("dining") >= 2 && <Bench />}
        <Clutter room="kitchen" load={glance.load} home={home} />
        {cat}

        {home.has("pendant") ? <Pendant bulb={room.lamp} lit={lit} ceiling={GH} color={PAL.washi} r={0.45} /> : <BareBulb bulb={room.lamp} lit={lit} ceiling={GH} />}
        {home.has("snake-plant") && (
          <>
            <FloorShadow at={[0.15, BY - 0.75, 0]} size={[0.6, 0.6]} h={1.2} />
            <Plant at={[0.45, BY - 0.45, 0]} scale={1.05} pot={PAL.terracotta} kind="snake" />
          </>
        )}
        <BayGlass />
      </g>
    </RoomLight>
  );
}
