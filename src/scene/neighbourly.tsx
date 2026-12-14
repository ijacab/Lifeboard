import type { ReactNode } from "react";
import { Decal, useTint } from "../iso/primitives";
import type { RoomId } from "../data/types";
import type { Sticker } from "../data/gestures";
import { FloorShadow, Plant } from "./furniture";
import { GIFT_FLOOR, placeGifts, plantLook } from "./gifts";
import type { Glance } from "./types";
import { BED_CEIL, UD, UZ } from "./geometry";

/** The plants neighbours have given, standing in free corners of `room`. They carry no name in the drawing: the label is a tap area in the Scene. */
export function GiftPlants({ glance, room }: { glance: Glance; room: RoomId }) {
  if (!glance.gifts?.length) return null;
  const z = GIFT_FLOOR[room] ?? 0;
  return (
    <g className="gift-plants">
      {placeGifts(glance.gifts, glance.home)
        .filter((p) => p.room === room)
        .map(({ gift, at: [x, y] }) => {
          const look = plantLook(gift.id);
          return (
            <g key={gift.id}>
              <FloorShadow at={[x - 0.3, y - 0.3, z]} size={[0.6, 0.6]} h={0.9 * look.scale + 0.5} />
              <Plant at={[x, y, z]} scale={look.scale} pot={look.pot} kind={look.kind} />
            </g>
          );
        })}
    </g>
  );
}

/** A sticker's picture in a 0..1 box. */
function Glyph({ kind, tint }: { kind: Sticker; tint: (c: string) => string }): ReactNode {
  switch (kind) {
    case "heart":
      return <path d="M0.5,0.82 C0.1,0.55 0.12,0.2 0.32,0.2 C0.43,0.2 0.5,0.3 0.5,0.36 C0.5,0.3 0.57,0.2 0.68,0.2 C0.88,0.2 0.9,0.55 0.5,0.82 Z" fill={tint("#D8505F")} />;
    case "star":
      return <path d="M0.5,0.12 L0.62,0.4 L0.92,0.42 L0.69,0.62 L0.77,0.9 L0.5,0.74 L0.23,0.9 L0.31,0.62 L0.08,0.42 L0.38,0.4 Z" fill={tint("#F2B63C")} />;
    case "flower":
      return (
        <g>
          {[0, 72, 144, 216, 288].map((a) => (
            <circle key={a} cx={0.5 + 0.22 * Math.sin((a * Math.PI) / 180)} cy={0.5 - 0.22 * Math.cos((a * Math.PI) / 180)} r={0.17} fill={tint("#F2A6BC")} />
          ))}
          <circle cx={0.5} cy={0.5} r={0.12} fill={tint("#F6D860")} />
        </g>
      );
    case "sun":
      return (
        <g>
          <g stroke={tint("#F2A83C")} strokeWidth={0.07} strokeLinecap="round">
            {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
              <line key={a} x1={0.5 + 0.3 * Math.sin((a * Math.PI) / 180)} y1={0.5 - 0.3 * Math.cos((a * Math.PI) / 180)} x2={0.5 + 0.41 * Math.sin((a * Math.PI) / 180)} y2={0.5 - 0.41 * Math.cos((a * Math.PI) / 180)} />
            ))}
          </g>
          <circle cx={0.5} cy={0.5} r={0.22} fill={tint("#FFC94D")} />
        </g>
      );
    case "cat":
      return (
        <g fill={tint("#8A7F8E")}>
          <path d="M0.2,0.46 L0.22,0.14 L0.42,0.3 Z M0.8,0.46 L0.78,0.14 L0.58,0.3 Z" />
          <ellipse cx={0.5} cy={0.55} rx={0.32} ry={0.27} />
          <circle cx={0.4} cy={0.52} r={0.04} fill={tint("#2B2630")} />
          <circle cx={0.6} cy={0.52} r={0.04} fill={tint("#2B2630")} />
          <path d="M0.46,0.62 L0.54,0.62 L0.5,0.67 Z" fill={tint("#E58FA0")} />
        </g>
      );
    case "nice":
      return (
        <g>
          <circle cx={0.5} cy={0.5} r={0.34} fill={tint("#FFD866")} />
          <circle cx={0.4} cy={0.44} r={0.04} fill={tint("#4A3A2E")} />
          <circle cx={0.6} cy={0.44} r={0.04} fill={tint("#4A3A2E")} />
          <path d="M0.36,0.58 Q0.5,0.72 0.64,0.58" fill="none" stroke={tint("#4A3A2E")} strokeWidth={0.05} strokeLinecap="round" />
        </g>
      );
  }
}

/** Where each sticker goes on the door, and how it's turned: a loose cluster at about hand height. */
const PLACES: { u: number; v: number; rot: number }[] = [
  { u: 0.55, v: 1.55, rot: -7 },
  { u: 0.95, v: 1.9, rot: 6 },
  { u: 0.62, v: 2.25, rot: 9 },
  { u: 1.05, v: 1.45, rot: -4 },
];
const SIZE = 0.5;

/**
 * Stickers neighbours have left on the glass between the study and the bedroom (or the wall,
 * before there's a bedroom): a few, newest on top.
 */
export function DoorStickers({ stickers, x }: { stickers: Sticker[]; x: number }) {
  const tint = useTint();
  if (!stickers.length) return null;
  const h = BED_CEIL - UZ;
  return (
    <Decal plane="x" at={[x, -0.15, BED_CEIL]} size={[UD - 0.35, h]}>
      <g className="door-stickers">
        {/* oldest first, so the newest is drawn last and lies on top */}
        {stickers
          .slice(0, PLACES.length)
          .map((kind, i) => ({ kind, p: PLACES[i] }))
          .reverse()
          .map(({ kind, p }, k) => (
            <g key={`${kind}-${k}`} transform={`translate(${p.u} ${p.v}) rotate(${p.rot} ${SIZE / 2} ${SIZE / 2}) scale(${SIZE})`}>
              <rect x={0.01} y={0.03} width={1} height={1} rx={0.16} fill="#000" opacity={0.16} />
              <rect x={0} y={0} width={1} height={1} rx={0.16} fill={tint("#FBF7EF")} />
              <g transform="translate(0.08 0.08) scale(0.84)">
                <Glyph kind={kind} tint={tint} />
              </g>
            </g>
          ))}
      </g>
    </Decal>
  );
}
