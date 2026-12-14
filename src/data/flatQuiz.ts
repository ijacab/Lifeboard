import { FLAT_WORDS, type FlatWord } from "./flatWords";

/** Which way a question goes: Hangul to English, or English to Hangul. */
export type QuizDirection = "ko-en" | "en-ko";

export interface QuizQuestion {
  /** The word's id in `FLAT_WORDS`. */
  id: string;
  dir: QuizDirection;
  /** What's shown: the Hangul, or the English. */
  prompt: string;
  /** The right choice, as it appears in `options`. */
  answer: string;
  /** Four choices (fewer only if there aren't four different words to be had), in a fixed order. */
  options: string[];
}

/** A small repeatable random number generator (mulberry32), so a round can be rebuilt from its seed. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A shuffled copy (Fisher-Yates); the same seed always gives the same order. */
export function seededShuffle<T>(xs: readonly T[], seed: number): T[] {
  const out = [...xs];
  const next = rng(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const shown = (w: FlatWord, dir: QuizDirection) => (dir === "ko-en" ? w.en : w.ko);

export interface RoundOptions {
  /** How many questions (default 8, or as many as there are words). */
  size?: number;
  /** "mixed" asks some each way. */
  mode?: QuizDirection | "mixed";
}

/**
 * A round over some owned things: up to `size` of them, in a seeded order, each with four choices.
 * Wrong choices come first from other things in the flat, then from any word, never repeating
 * a choice (two things can share English or Hangul, and a quiz mustn't offer both as "different").
 */
export function buildRound(ownedIds: readonly string[], seed: number, { size = 8, mode = "ko-en" }: RoundOptions = {}): QuizQuestion[] {
  const known = [...new Set(ownedIds)].filter((id) => FLAT_WORDS[id]);
  const picked = seededShuffle(known, seed).slice(0, size);
  const rest = Object.keys(FLAT_WORDS);
  return picked.map((id, i) => {
    const word = FLAT_WORDS[id];
    const dir: QuizDirection = mode === "mixed" ? (rng(seed + i * 7919)() < 0.5 ? "ko-en" : "en-ko") : mode;
    const answer = shown(word, dir);
    const seen = new Set([answer, shown(word, dir === "ko-en" ? "en-ko" : "ko-en")]);
    const wrong: string[] = [];
    // in the flat first, then the whole list; each pool is shuffled by the question's own seed
    for (const pool of [known, rest]) {
      for (const other of seededShuffle(pool, seed * 31 + i)) {
        if (wrong.length >= 3) break;
        const o = shown(FLAT_WORDS[other], dir);
        const twin = shown(FLAT_WORDS[other], dir === "ko-en" ? "en-ko" : "ko-en");
        if (other === id || seen.has(o) || seen.has(twin)) continue;
        seen.add(o);
        wrong.push(o);
      }
    }
    const options = seededShuffle([answer, ...wrong], seed * 17 + i);
    return { id, dir, prompt: dir === "ko-en" ? word.ko : word.en, answer, options };
  });
}

/** Where a round has got to. Wrong answers are asked again a few questions later. */
export interface RoundState {
  questions: QuizQuestion[];
  /** Indexes into `questions`, next first. */
  queue: number[];
  /** Questions answered wrongly at least once. */
  missed: number[];
  /** Answers given, right or wrong. */
  answered: number;
}

/** After how many other questions a missed one comes back (or at the end, if fewer are left). */
export const COMES_BACK_AFTER = 3;

export function startRound(questions: QuizQuestion[]): RoundState {
  return { questions, queue: questions.map((_, i) => i), missed: [], answered: 0 };
}

export const currentQuestion = (s: RoundState): QuizQuestion | undefined => (s.queue.length ? s.questions[s.queue[0]] : undefined);
export const roundDone = (s: RoundState): boolean => s.queue.length === 0;

/** Answer the current question. A wrong one goes back into the queue; a right one is finished. */
export function answerRound(s: RoundState, choice: string): { state: RoundState; correct: boolean } {
  const q = currentQuestion(s);
  if (!q) return { state: s, correct: false };
  const [head, ...tail] = s.queue;
  const correct = choice === q.answer;
  if (correct) return { state: { ...s, queue: tail, answered: s.answered + 1 }, correct };
  const at = Math.min(tail.length, COMES_BACK_AFTER);
  const queue = [...tail.slice(0, at), head, ...tail.slice(at)];
  return { state: { ...s, queue, answered: s.answered + 1, missed: s.missed.includes(head) ? s.missed : [...s.missed, head] }, correct };
}

/** The round's score: how many were right the first time, out of how many questions. */
export function roundScore(s: RoundState): { right: number; total: number } {
  return { right: s.questions.length - s.missed.length, total: s.questions.length };
}
