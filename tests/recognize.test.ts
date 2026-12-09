import { describe, expect, it } from "vitest";
import { resample, trimToSpeech } from "../src/voice/recognize";

const RATE = 16000;

/** Silence, then a tone at `level` for `speech` seconds, then silence. */
function clip(before: number, speech: number, after: number, level = 0.3): Float32Array {
  const out = new Float32Array(Math.round((before + speech + after) * RATE));
  const from = Math.round(before * RATE);
  const to = from + Math.round(speech * RATE);
  for (let i = from; i < to; i++) out[i] = level * Math.sin(i / 5);
  return out;
}

describe("trimToSpeech", () => {
  it("keeps the speech with a little quiet before and a bit more after", () => {
    const out = trimToSpeech(clip(1.5, 1, 2), 0.02);
    // 0.15 s before, 0.4 s after, give or take the 0.1 s it measures in
    expect(out.length / RATE).toBeGreaterThan(1.5);
    expect(out.length / RATE).toBeLessThan(1.7);
    const wide = trimToSpeech(clip(1.5, 1, 2), 0.02, 0.5, 0.5);
    expect(wide.length).toBeGreaterThan(out.length);
  });

  it("doesn't pad past either end", () => {
    const out = trimToSpeech(clip(0.1, 1, 0.05), 0.02);
    expect(out.length).toBe(clip(0.1, 1, 0.05).length);
  });

  it("returns everything when nothing is above the threshold", () => {
    const quiet = clip(0.5, 1, 0.5, 0.01);
    expect(trimToSpeech(quiet, 0.02)).toBe(quiet);
  });
});

describe("resample", () => {
  it("turns 48 kHz into 16 kHz", () => {
    expect(resample(new Float32Array(48000), 48000).length).toBe(16000);
  });
});
