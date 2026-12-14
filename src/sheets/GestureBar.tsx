import { useState } from "react";
import { useAppState } from "../data/store";
import { flatName, type NeighbourFlat } from "../data/neighbourhood";
import { GIFT_COST, STICKERS, STICKER_EMOJI, STICKER_LABEL, type GestureKind } from "../data/gestures";
import { giftedToday, useSendGesture } from "../data/useGestures";

/**
 * Small gestures for a neighbour: a wave, a sticker for their door, or a plant paid for with
 * points. Fixed choices only, so there are no words to send.
 */
export function GestureBar({ flat, inline = false }: { flat: NeighbourFlat; inline?: boolean }) {
  const points = useAppState().game.points;
  const send = useSendGesture();
  const [busy, setBusy] = useState(false);
  // a plant a day for each neighbour: this device's memory of it (the service holds the real limit)
  const [gifted, setGifted] = useState(() => giftedToday(flat.id));
  const afford = points >= GIFT_COST;

  const go = async (kind: GestureKind) => {
    setBusy(true);
    try {
      const sent = await send(flat, kind);
      if (kind === "gift:plant") setGifted(giftedToday(flat.id) || sent);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`gesture-bar${inline ? " is-inline" : ""}`} role="group" aria-label={`Say hello to ${flatName(flat)}`}>
      <button type="button" className="btn small gesture-wave" disabled={busy} onClick={() => go("wave")}>
        <span aria-hidden="true">{"\u{1F44B}"}</span> Wave
      </button>
      <span className="gesture-stickers" role="group" aria-label="Leave a sticker on their door">
        {STICKERS.map((s) => (
          <button key={s} type="button" className="gesture-sticker" disabled={busy} aria-label={`Leave a ${STICKER_LABEL[s]} sticker`} title={`Leave a ${STICKER_LABEL[s]} sticker`} onClick={() => go(`sticker:${s}`)}>
            {STICKER_EMOJI[s]}
          </button>
        ))}
      </span>
      <button
        type="button"
        className="btn small gesture-gift"
        disabled={busy || !afford || gifted}
        title={gifted ? "One plant a day for each neighbour" : afford ? undefined : `You need ${GIFT_COST} points`}
        onClick={() => go("gift:plant")}
      >
        <span aria-hidden="true">{"\u{1F33F}"}</span> Give a plant · {GIFT_COST}★
      </button>
    </div>
  );
}
