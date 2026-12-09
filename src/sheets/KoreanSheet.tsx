import { useEffect, useState } from "react";
import { useAppState, useDispatch } from "../data/store";
import { recentWords, reviewDeck, wordOfDay, type KoreanWord } from "../data/korean";
import { relativeDay } from "../data/dates";

/** The device's own Korean voice, if it has one; nothing leaves the device. */
function useKoreanVoice(): SpeechSynthesisVoice | null {
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null);
  useEffect(() => {
    if (typeof speechSynthesis === "undefined") return;
    const pick = () => setVoice(speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith("ko")) ?? null);
    pick();
    speechSynthesis.addEventListener("voiceschanged", pick);
    return () => speechSynthesis.removeEventListener("voiceschanged", pick);
  }, []);
  return voice;
}

function Say({ text, voice, label }: { text: string; voice: SpeechSynthesisVoice | null; label: string }) {
  if (!voice) return null;
  return (
    <button
      type="button"
      className="icon-btn say"
      aria-label={label}
      onClick={() => {
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.voice = voice;
        u.lang = voice.lang;
        u.rate = 0.85;
        speechSynthesis.speak(u);
      }}
    >
      <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 10v4h3l5 4V6L7 10z" />
        <path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11" />
      </svg>
    </button>
  );
}

const POS_LABEL: Record<KoreanWord["pos"], string> = { noun: "noun", verb: "verb", adjective: "adjective", adverb: "adverb", expression: "expression" };

/** One flashcard at a time from the words of past days: think of the meaning, turn it over, say how it went. */
function Review({ deck, onDone }: { deck: KoreanWord[]; onDone: () => void }) {
  const dispatch = useDispatch();
  const [i, setI] = useState(0);
  const [shown, setShown] = useState(false);
  const [right, setRight] = useState(0);
  const card = deck[i];

  if (!card) {
    return (
      <div className="ko-review">
        <p className="ko-review-done">
          {right} of {deck.length} remembered.
        </p>
        <p className="muted small">Words you missed come back sooner; the ones you knew, later.</p>
        <button type="button" className="btn" onClick={onDone}>
          Done
        </button>
      </div>
    );
  }
  const answer = (knew: boolean) => {
    dispatch({ type: "korean/review", id: card.ko, knew });
    if (knew) setRight((r) => r + 1);
    setShown(false);
    setI((n) => n + 1);
  };
  return (
    <div className="ko-review" aria-live="polite">
      <p className="muted small">
        Card {i + 1} of {deck.length}
      </p>
      <p className="ko-word ko-card-word" lang="ko">
        {card.ko}
      </p>
      {shown ? (
        <>
          <p className="ko-rom">{card.rom}</p>
          <p className="ko-en">{card.en}</p>
          <p className="ko-ex" lang="ko">
            {card.ex.ko}
          </p>
          <p className="muted small">{card.ex.en}</p>
          <div className="form-row">
            <button type="button" className="btn ghost" onClick={() => answer(false)}>
              Not yet
            </button>
            <button type="button" className="btn" onClick={() => answer(true)}>
              I knew it
            </button>
          </div>
        </>
      ) : (
        <div className="form-row">
          <button type="button" className="btn" onClick={() => setShown(true)}>
            Show the meaning
          </button>
          <button type="button" className="btn small ghost" onClick={onDone}>
            Stop
          </button>
        </div>
      )}
    </div>
  );
}

/** Bedroom → Korean: today's word, a quick review of past ones, and the last two weeks. */
export function KoreanSheet({ now }: { now: Date }) {
  const { korean, settings } = useAppState();
  const dispatch = useDispatch();
  const voice = useKoreanVoice();
  const [reviewing, setReviewing] = useState<KoreanWord[] | null>(null);
  const word = wordOfDay(now, korean.marks);
  // the words as they came, day by day; one marked known since stays listed, so it can be unmarked
  const recent = recentWords(now, 15)
    .filter((r) => r.word.ko !== word.ko)
    .slice(0, 14);
  const deck = reviewDeck(now, korean);
  const mark = (id: string, m: "known" | "learning" | null) => dispatch({ type: "korean/mark", id, mark: m });

  return (
    <>
      <section className="ko-today" aria-labelledby="ko-today-h">
        <p className="kicker" id="ko-today-h">
          오늘의 단어 · today’s word
        </p>
        <div className="ko-head">
          <p className="ko-word" lang="ko">
            {word.ko}
          </p>
          <Say text={word.ko} voice={voice} label={`Say ${word.ko}`} />
        </div>
        <p className="ko-rom">
          {word.rom} <span className="ko-pos">{POS_LABEL[word.pos]}</span>
        </p>
        <p className="ko-en">{word.en}</p>
        <div className="ko-example">
          <p className="ko-ex" lang="ko">
            {word.ex.ko}
            <Say text={word.ex.ko} voice={voice} label="Say the example" />
          </p>
          <p className="muted">{word.ex.en}</p>
        </div>
        <div className="form-row">
          <button
            type="button"
            className="btn small ghost"
            onClick={() => mark(word.ko, "known")}
            title="Skip it from now on and show another word"
          >
            I know this one
          </button>
          <button type="button" className="btn small ghost" aria-pressed={korean.marks[word.ko] === "learning"} onClick={() => mark(word.ko, korean.marks[word.ko] === "learning" ? null : "learning")}>
            {korean.marks[word.ko] === "learning" ? "Learning ✓" : "Still learning"}
          </button>
        </div>
      </section>

      <section className="group">
        <h3>Review</h3>
        {reviewing ? (
          <Review deck={reviewing} onDone={() => setReviewing(null)} />
        ) : deck.length ? (
          <>
            <p className="muted small">A few words from past days, shakiest first.</p>
            <button type="button" className="btn" onClick={() => setReviewing(deck)}>
              Review {deck.length} {deck.length === 1 ? "word" : "words"}
            </button>
          </>
        ) : (
          <p className="muted small">Past words show up here to review once you’ve had a few days of them.</p>
        )}
      </section>

      <section className="group">
        <h3>The last two weeks</h3>
        <ul className="ko-recent">
          {recent.map(({ date, word: w }) => {
            const m = korean.marks[w.ko];
            return (
              <li key={w.ko}>
                <span className="ko-recent-day muted">{relativeDay(date, now)}</span>
                <span className="ko-recent-word" lang="ko">
                  {w.ko}
                </span>
                <span className="ko-recent-en">
                  {w.en}
                  <span className="muted"> · {w.rom}</span>
                </span>
                <button type="button" className={`chip-btn${m === "known" ? " on" : ""}`} aria-pressed={m === "known"} onClick={() => mark(w.ko, m === "known" ? null : "known")}>
                  {m === "known" ? "Known" : "Know it?"}
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="group">
        <h3>On the hallway card</h3>
        <fieldset className="segmented">
          <legend>Meaning</legend>
          {(
            [
              ["show", "Show it"],
              ["tap", "Tap to reveal"],
            ] as const
          ).map(([v, label]) => (
            <label key={v}>
              <input type="radio" name="ko-meaning" checked={settings.koreanMeaning === v} onChange={() => dispatch({ type: "settings/set", patch: { koreanMeaning: v } })} />
              <span>{label}</span>
            </label>
          ))}
        </fieldset>
        {!voice && <p className="muted small">This device has no Korean voice, so words can’t be read aloud here.</p>}
      </section>
    </>
  );
}
