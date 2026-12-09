import { Box } from "../iso/primitives";
import type { P3 } from "../iso/projection";
import { Blob, Cyl } from "./furniture";
import { PAL, UZ } from "./geometry";
import type { Home } from "../data/catalogue";
import type { Glance } from "./types";

/**
 * The mess that builds up while tasks wait: one mug at first, then papers, a box, a pile of
 * clothes. Each room adds things level by level, so the flat gets visibly busier as the list
 * grows and tidies itself as it shrinks. Everything sits on furniture the flat always has, or on
 * the floor where nothing stands, so it fits the bare flat and the finished one alike.
 */
export type ClutterRoom = "kitchen" | "hearth" | "study" | "bedroom" | "attic";

const KRAFT = "#C29A6B";
const PAPER = "#F3EFE6";

function Mug({ at: [x, y, z], color = "#F1ECE4" }: { at: P3; color?: string }) {
  return (
    <g>
      <Cyl at={[x, y, z]} r={0.08} h={0.14} color={color} />
      <Box at={[x + 0.07, y - 0.015, z + 0.03]} size={[0.05, 0.03, 0.08]} color={color} />
    </g>
  );
}

/** A loose fan of sheets, each a little off from the one under it. */
function Papers({ at: [x, y, z], n = 3 }: { at: P3; n?: number }) {
  return (
    <g>
      {Array.from({ length: n }, (_, i) => (
        <Box key={i} at={[x + ((i * 7) % 3) * 0.06, y + ((i * 5) % 3) * 0.07, z + i * 0.012]} size={[0.42, 0.3, 0.01]} color={i % 2 ? "#EAE4D6" : PAPER} />
      ))}
    </g>
  );
}

/** A cardboard box, taped shut. */
function Carton({ at: [x, y, z], size: [w, d, h] }: { at: P3; size: P3 }) {
  return (
    <g>
      <Box at={[x, y, z]} size={[w, d, h]} color={KRAFT} />
      <Box at={[x, y + d / 2 - 0.04, z + h]} size={[w, 0.08, 0.004]} color="#D9C3A0" />
    </g>
  );
}

/** A heap of clothes: a few soft lumps in different colours. */
function Clothes({ at: [x, y, z], colors }: { at: P3; colors: string[] }) {
  return (
    <g>
      {colors.map((c, i) => (
        <Blob key={i} at={[x + (i % 2) * 0.22 - 0.1, y + (i % 3) * 0.14 - 0.1, z + 0.08 + i * 0.04]} r={0.2 - i * 0.025} color={c} sy={0.6} />
      ))}
    </g>
  );
}

/** Stacked plates waiting by the sink. */
function Dishes({ at: [x, y, z], n }: { at: P3; n: number }) {
  return (
    <g>
      {Array.from({ length: n }, (_, i) => (
        <Cyl key={i} at={[x, y, z + i * 0.035]} r={0.17} h={0.03} color={i % 2 ? "#E9E4DC" : "#F4F1EC"} />
      ))}
    </g>
  );
}

function Book({ at, color, h = 0.07 }: { at: P3; color: string; h?: number }) {
  return <Box at={at} size={[0.34, 0.26, h]} color={color} />;
}

/** What a room has lying about at this load. Level 0 is none of it. */
export function Clutter({ room, load, home }: { room: ClutterRoom; load: Glance["load"]; home: Home }) {
  if (load === 0) return null;
  const at = (n: number) => load >= n;
  switch (room) {
    case "kitchen": {
      // the dining table is higher than the folding one, and a little further back
      const top = home.has("dining") ? 1.45 : 1.3;
      return (
        <g className="clutter">
          {at(1) && <Mug at={[1.3, 4.95, top]} />}
          {at(2) && <Dishes at={[1.55, 0.45, 1.42]} n={load >= 4 ? 5 : 3} />}
          {at(3) && <Carton at={[3.5, 3.0, 0]} size={[0.6, 0.5, 0.45]} />}
          {at(3) && <Mug at={[1.85, 0.25, 1.42]} color={PAL.indigo2} />}
          {at(4) && <Carton at={[3.55, 3.05, 0.45]} size={[0.5, 0.42, 0.32]} />}
          {at(4) && <Papers at={[1.6, 5.2, top]} n={2} />}
        </g>
      );
    }
    case "hearth": {
      const table = home.has("low-table");
      return (
        <g className="clutter">
          {at(1) && <Mug at={table ? [7.0, 3.85, 0.55] : [7.2, 3.6, 0]} color={PAL.terracotta} />}
          {at(2) && <Papers at={[8.1, 3.05, 0.005]} n={3} />}
          {at(3) && <Carton at={[9.25, 3.45, 0]} size={[0.6, 0.5, 0.45]} />}
          {at(4) && <Clothes at={[7.6, 4.85, 0]} colors={[PAL.slate, "#D9CFC0", PAL.indigo2]} />}
          {at(4) && <Mug at={table ? [8.2, 4.2, 0.55] : [8.3, 4.0, 0]} />}
        </g>
      );
    }
    case "study":
      return (
        <g className="clutter">
          {at(1) && <Papers at={[5.05, -4.75, UZ + 1.45]} n={2} />}
          {at(2) && (
            <>
              <Book at={[7.0, -3.9, UZ]} color={PAL.indigo2} />
              <Book at={[7.03, -3.88, UZ + 0.07]} color={PAL.terracotta} />
              <Book at={[6.98, -3.9, UZ + 0.14]} color="#E9E2D6" />
            </>
          )}
          {at(3) && <Carton at={[7.3, -1.15, UZ]} size={[0.65, 0.55, 0.45]} />}
          {at(3) && <Papers at={[6.2, -1.3, UZ + 0.005]} n={2} />}
          {at(4) && <Mug at={[6.9, -3.2, UZ]} />}
          {at(4) && <Carton at={[7.35, -1.1, UZ + 0.45]} size={[0.5, 0.45, 0.3]} />}
        </g>
      );
    case "bedroom":
      return (
        <g className="clutter">
          {at(1) && <Mug at={[0.85, -0.7, UZ]} />}
          {at(2) && <Clothes at={[3.0, -1.0, UZ]} colors={["#D9CFC0", PAL.indigo2]} />}
          {at(3) && <Clothes at={[3.1, -0.85, UZ + 0.05]} colors={[PAL.sage, "#EEE8E0"]} />}
          {at(4) && <Carton at={[3.95, -1.75, UZ]} size={[0.55, 0.5, 0.4]} />}
        </g>
      );
    case "attic":
      return (
        <g className="clutter">
          {at(2) && <Carton at={[13.7, -1.2, UZ]} size={[0.6, 0.55, 0.4]} />}
          {at(3) && <Blob at={[14.1, -0.55, UZ + 0.3]} r={0.32} color="#2B2A30" sy={0.9} />}
          {at(4) && <Carton at={[12.6, -0.85, UZ]} size={[0.55, 0.5, 0.35]} />}
        </g>
      );
  }
}
