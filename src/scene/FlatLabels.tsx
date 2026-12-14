import { useMemo, type KeyboardEvent } from "react";
import { homeOf, type Owned } from "../data/catalogue";
import type { RoomId } from "../data/types";
import type { P3, Rect } from "../iso/projection";
import { sayKorean, useKoreanVoice } from "../sheets/Say";
import type { Size } from "./camera";
import { POINTER, placeTags, tagBox, tagsFor, type TagSize } from "./flatLabels";

/**
 * "Label the flat in Korean": a small tag over each thing that has a word, the Hangul with the
 * English under it. It is drawn in screen pixels at each thing's place (so tags stay readable
 * zoomed out) and is always live SVG over the picture, in pixel art too. Tags that would sit on
 * top of each other are dropped, the least useful first. A tap reads the word aloud and doesn't
 * open the room.
 */
export function FlatLabels({ owned, cat, view, size, area, focus }: { owned: Owned; focus?: RoomId | null; cat?: P3; view: Rect; size: Size; area: Rect }) {
  const voice = useKoreanVoice();
  const phone = size.w < 600;
  const text: TagSize = phone ? { ko: 11, en: 8 } : { ko: 13, en: 9 };
  const scale = Math.min(size.w / view.w, size.h / view.h);
  const offset: [number, number] = [(size.w - view.w * scale) / 2, (size.h - view.h * scale) / 2];
  const ownedKey = JSON.stringify(owned);
  const tags = useMemo(() => tagsFor(homeOf(owned), cat, focus), [ownedKey, focus, cat?.[0], cat?.[1], cat?.[2]]);
  const placed = placeTags(tags, view, scale, offset, area, text);

  const say = (ko: string) => {
    if (voice) sayKorean(ko, voice);
  };
  return (
    // keyed on the camera so tags fade in once it has settled, rather than sliding about with it
    <g className="flat-labels" key={`${view.x.toFixed(2)},${view.y.toFixed(2)},${view.w.toFixed(2)}`}>
      {placed.map(({ tag }) => {
        const { w, h } = tagBox(tag.word, text);
        const tap = () => say(tag.word.ko);
        const press = (e: KeyboardEvent) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            e.stopPropagation();
            tap();
          }
        };
        return (
          <g
            key={tag.id}
            className="flat-tag pixel-live"
            transform={`translate(${tag.at[0]} ${tag.at[1]}) scale(${1 / scale})`}
            role="button"
            tabIndex={0}
            aria-label={`${tag.word.ko}, ${tag.word.en}${voice ? ". Read aloud" : ""}`}
            onClick={(e) => {
              e.stopPropagation();
              tap();
            }}
            onKeyDown={press}
          >
            <path className="flat-tag-bg pixel-live" d={`M${-w / 2 + 4} ${-POINTER - h}h${w - 8}a4 4 0 0 1 4 4v${h - 8}a4 4 0 0 1 -4 4h${-(w / 2 - 4 - POINTER)}l${-POINTER} ${POINTER}l${-POINTER} ${-POINTER}h${-(w / 2 - 4 - POINTER)}a4 4 0 0 1 -4 -4v${-(h - 8)}a4 4 0 0 1 4 -4z`} />
            <text className="flat-tag-ko" lang="ko" x={0} y={-POINTER - h + text.ko * 1.05 + 3} fontSize={text.ko} textAnchor="middle">
              {tag.word.ko}
            </text>
            <text className="flat-tag-en" x={0} y={-POINTER - 4} fontSize={text.en} textAnchor="middle">
              {tag.word.en}
            </text>
            <title>{`${tag.word.ko} (${tag.word.roman}): ${tag.word.en}`}</title>
          </g>
        );
      })}
    </g>
  );
}
