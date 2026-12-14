import { useEffect, useRef, useState } from "react";
import { useAppState, useDispatch } from "../data/store";
import { recentWords, reviewDeck, wordOfDay, type KoreanWord } from "../data/korean";
import { relativeDay } from "../data/dates";
import { Say, sayKorean, useKoreanVoice } from "./Say";
import { FLAT_WORDS, ownedWordIds } from "../data/flatWords";
import { answerRound, buildRound, currentQuestion, roundDone, roundScore, startRound, type QuizDirection, type RoundState } from "../data/flatQuiz";

const POS_LABEL: Record<KoreanWord["pos"], string> = { noun: "noun", verb: "verb", adjective: "adjective", adverb: "adverb", expression: "expression" };

/** One flashcard at a time from the words of past days: think of the meaning, turn it over, say how it went. */
function Review({ deck, voice, onDone }: { deck: KoreanWord[]; voice: SpeechSynthesisVoice | null; onDone: () => void }) {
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
      <div className="ko-head">
        <p className="ko-word ko-card-word" lang="ko">
          {card.ko}
        </p>
        <Say text={card.ko} voice={voice} label={`Say ${card.ko}`} />
      </div>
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

type Feedback = { id: string; options: string[]; answer: string; choice: string; correct: boolean; prompt: string };

/**
 * A quick quiz over the things in the flat: the Hangul, pick the English (or the other way
 * round). A word you get wrong comes back a few questions later; the score counts the ones you
 * got right first time.
 */
function FlatQuiz({ ids, voice }: { ids: string[]; voice: SpeechSynthesisVoice | null }) {
  const [dir, setDir] = useState<QuizDirection>("ko-en");
  const [round, setRound] = useState<RoundState | null>(null);
  const [fb, setFb] = useState<Feedback | null>(null);
  const start = () => {
    setFb(null);
    setRound(startRound(buildRound(ids, Date.now() % 100000, { mode: dir })));
  };

  if (!round) {
    return (
      <>
        <p className="muted small">
          {ids.length} {ids.length === 1 ? "thing" : "things"} in your flat have a word. Buy more and there are more to learn.
        </p>
        <fieldset className="segmented">
          <legend className="sr-only">Which way round</legend>
          {(
            [
              ["ko-en", "Hangul → English"],
              ["en-ko", "English → Hangul"],
            ] as const
          ).map(([v, label]) => (
            <label key={v}>
              <input type="radio" name="flat-quiz-dir" checked={dir === v} onChange={() => setDir(v)} />
              <span>{label}</span>
            </label>
          ))}
        </fieldset>
        <button type="button" className="btn" onClick={start}>
          Start a round
        </button>
      </>
    );
  }

  if (roundDone(round) && !fb) {
    const { right, total } = roundScore(round);
    return (
      <div className="ko-review">
        <p className="ko-review-done">
          {right} of {total} right first time.
        </p>
        <p className="muted small">{right === total ? "Every one. Take a look round the flat." : "The ones you missed came back, and you got them in the end."}</p>
        <div className="form-row">
          <button type="button" className="btn" onClick={start}>
            Another round
          </button>
          <button type="button" className="btn ghost" onClick={() => setRound(null)}>
            Done
          </button>
        </div>
      </div>
    );
  }

  const q = currentQuestion(round);
  const shown = fb ?? (q && { id: q.id, options: q.options, answer: q.answer, choice: "", correct: false, prompt: q.prompt });
  if (!shown) return null;
  const word = FLAT_WORDS[shown.id];
  const done = round.questions.length - round.queue.length;
  const pick = (choice: string) => {
    if (fb || !q) return;
    const r = answerRound(round, choice);
    setRound(r.state);
    setFb({ id: q.id, options: q.options, answer: q.answer, choice, correct: r.correct, prompt: q.prompt });
  };
  return (
    <div className="ko-review" aria-live="polite">
      <div className="flat-quiz-progress">
        <p className="muted small">
          {done} of {round.questions.length} done{round.missed.length > 0 && ` · ${round.missed.length} to come back`}
        </p>
        <button type="button" className="btn small ghost" onClick={() => setRound(null)}>
          Stop
        </button>
      </div>
      <div className="flat-quiz-q">
        <p className="flat-quiz-prompt" lang={dir === "ko-en" ? "ko" : undefined}>
          {shown.prompt}
        </p>
        {fb && (
          <p className="muted small">
            {word.ko} · {word.roman} · {word.en}
          </p>
        )}
        {/* the Hangul is only given away by sound once it has been answered, when it's the answer */}
        {voice && (dir === "ko-en" || fb) && (
          <button type="button" className="btn small ghost" onClick={() => sayKorean(word.ko, voice)}>
            Read it aloud
          </button>
        )}
      </div>
      <div className="flat-quiz-options">
        {shown.options.map((o) => (
          <button
            key={o}
            type="button"
            lang={dir === "en-ko" ? "ko" : undefined}
            className={`btn${fb && o === fb.answer ? " is-right" : ""}${fb && o === fb.choice && !fb.correct ? " is-wrong" : ""}`}
            disabled={!!fb}
            onClick={() => pick(o)}
          >
            {o}
          </button>
        ))}
      </div>
      {fb && (
        <div className="form-row">
          <p className="muted small">{fb.correct ? "Right." : "Not quite. It will come back."}</p>
          <button type="button" className="btn" autoFocus onClick={() => setFb(null)}>
            {roundDone(round) ? "See the score" : "Next"}
          </button>
        </div>
      )}
    </div>
  );
}

/** Bedroom → Korean: today's word, a quick review of past ones, and the last two weeks. */
export function KoreanSheet({ now }: { now: Date }) {
  const { korean, settings, game } = useAppState();
  const flatIds = ownedWordIds(game.owned);
  const dispatch = useDispatch();
  const voice = useKoreanVoice();
  const [reviewing, setReviewing] = useState<KoreanWord[] | null>(null);
  const word = wordOfDay(now, korean.marks, korean.start);
  // the words as they came, day by day; one marked known since stays listed, so it can be unmarked
  const recent = recentWords(now, 15, {}, korean.start)
    .filter((r) => r.word.ko !== word.ko)
    .slice(0, 14);
  const deck = reviewDeck(now, korean);
  const mark = (id: string, m: "known" | "learning" | null) => dispatch({ type: "korean/mark", id, mark: m });
  const set = (patch: Partial<typeof settings>) => dispatch({ type: "settings/set", patch });

  // once per opening, as soon as the voice is ready (voices load late on some browsers)
  const said = useRef(false);
  useEffect(() => {
    if (!settings.koreanAutoSay || !voice || said.current) return;
    said.current = true;
    sayKorean(word.ko, voice);
  }, [settings.koreanAutoSay, voice, word.ko]);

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
          <Review deck={reviewing} voice={voice} onDone={() => setReviewing(null)} />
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

      <section className="group" aria-label="Words in your flat">
        <h3>Words in your flat</h3>
        <FlatQuiz ids={flatIds} voice={voice} />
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
        <h3>Settings</h3>
        <fieldset className="segmented">
          <legend>Meaning on the hallway card</legend>
          {(
            [
              ["show", "Show it"],
              ["tap", "Tap to reveal"],
            ] as const
          ).map(([v, label]) => (
            <label key={v}>
              <input type="radio" name="ko-meaning" checked={settings.koreanMeaning === v} onChange={() => set({ koreanMeaning: v })} />
              <span>{label}</span>
            </label>
          ))}
        </fieldset>
        <ul className="switches">
          {(
            [
              ["koreanCardAudio", "Speaker button on the hallway card"],
              ["koreanAutoSay", "Say the word when I open this"],
            ] as const
          ).map(([key, label]) => (
            <li key={key}>
              <span>{label}</span>
              <button type="button" role="switch" aria-checked={settings[key]} className="switch" disabled={!voice} onClick={() => set({ [key]: !settings[key] })}>
                <span className="sr-only">{label}</span>
              </button>
            </li>
          ))}
        </ul>
        <ul className="switches">
          <li>
            <span>Label the flat in Korean</span>
            <button type="button" role="switch" aria-checked={settings.flatLabels === true} className="switch" onClick={() => set({ flatLabels: settings.flatLabels !== true })}>
              <span className="sr-only">Label the flat in Korean</span>
            </button>
          </li>
        </ul>
        <p className="muted small">Small tags with the word and its English over the things in the flat, on this screen only. Tap one to hear it.</p>
        {!voice && <p className="muted small">This device has no Korean voice, so words can’t be read aloud here. Phones and tablets usually have one; on a Raspberry Pi, use your phone for the sound.</p>}
      </section>
    </>
  );
}
