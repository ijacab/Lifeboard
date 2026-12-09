/**
 * Listening, on this device only. Three ways to hear, tried in order:
 * - the Android app's own recogniser (offline where the phone has the language pack);
 * - Moonshine in a worker, when the hub serves its model files (`npm run models`);
 * - none: the voice panel still takes typed commands.
 * The browser's built-in SpeechRecognition is never used: in Chrome it sends the audio to Google.
 */
import { Capacitor, registerPlugin } from "@capacitor/core";

export interface Listening {
  /** Stop listening now and make sense of what was heard so far. */
  stop(): void;
  /** Give up: nothing is transcribed. */
  cancel(): void;
  /** What was said, once it's been worked out ("" for silence). */
  done: Promise<string>;
}

export interface Recognizer {
  kind: "app" | "device" | "test";
  /** `onLevel` gets the loudness (0..1) as it listens; `onPhase` when it moves on to working it out. */
  listen(onLevel?: (v: number) => void, onPhase?: (p: "thinking") => void): Listening;
  /** Load what it needs ahead of the first use. */
  warm?(): void;
}

declare global {
  interface Window {
    /** Tests: what the "microphone" hears. */
    __lifeboardHear?: string;
    Capacitor?: { isNativePlatform?: () => boolean; Plugins?: Record<string, unknown> };
  }
}

/** Where the hub serves the speech model and runtime from. */
export const modelsBase = () => new URL("models/", document.baseURI).href;
const MODEL_CONFIG = "onnx-community/moonshine-tiny-ONNX/config.json";

let found: Promise<Recognizer | null> | null = null;

/** The best way to listen on this device, if there is one. Looked up once. */
export function findRecognizer(): Promise<Recognizer | null> {
  if (!found) found = lookUp();
  return found;
}

async function lookUp(): Promise<Recognizer | null> {
  if (typeof window.__lifeboardHear === "string") return testRecognizer();
  const app = nativeRecognizer();
  if (app) return app;
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia || typeof Worker === "undefined") return null;
  try {
    const res = await fetch(modelsBase() + MODEL_CONFIG, { method: "HEAD", cache: "no-store" });
    // a single-page server answers anything with index.html; only real JSON counts
    if (!res.ok || !(res.headers.get("content-type") ?? "").includes("json")) return null;
  } catch {
    return null;
  }
  return deviceRecognizer();
}

/** For tests: hears whatever `window.__lifeboardHear` says, after a moment. */
function testRecognizer(): Recognizer {
  return {
    kind: "test",
    listen(onLevel, onPhase) {
      let finish: (t: string) => void = () => {};
      const done = new Promise<string>((r) => (finish = r));
      const t = window.setTimeout(() => {
        onLevel?.(0.6);
        onPhase?.("thinking");
        window.setTimeout(() => finish(window.__lifeboardHear ?? ""), 150);
      }, 250);
      return { done, stop: () => undefined, cancel: () => (window.clearTimeout(t), finish("")) };
    },
  };
}

interface LocalSpeech {
  available(): Promise<{ available: boolean; onDevice?: boolean }>;
  start(o: { language: string }): Promise<{ matches?: string[] }>;
  stop(): Promise<void>;
  cancel(): Promise<void>;
  addListener(event: "level" | "thinking", cb: (e: { value?: number }) => void): Promise<{ remove: () => Promise<void> }>;
}

/** The Android app: the phone's own recogniser, on the device (see LocalSpeechPlugin.java). */
function nativeRecognizer(): Recognizer | null {
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable("LocalSpeech")) return null;
  const speech = registerPlugin<LocalSpeech>("LocalSpeech");
  return {
    kind: "app",
    listen(onLevel, onPhase) {
      let cancelled = false;
      const done = (async () => {
        const subs = await Promise.all([speech.addListener("level", (e) => onLevel?.(e.value ?? 0)), speech.addListener("thinking", () => onPhase?.("thinking"))]);
        try {
          const r = await speech.start({ language: "en-AU" });
          return cancelled ? "" : (r.matches?.[0] ?? "");
        } finally {
          subs.forEach((s) => void s.remove());
        }
      })();
      return {
        done,
        stop: () => void speech.stop().catch(() => undefined),
        cancel: () => {
          cancelled = true;
          void speech.cancel().catch(() => undefined);
        },
      };
    },
  };
}

let worker: Worker | null = null;
let seq = 0;
const waiting = new Map<number, { ok: (t: string) => void; fail: (e: Error) => void }>();

function asr(audio?: Float32Array): Promise<string> {
  if (!worker) {
    worker = new Worker(new URL("./asr.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (e: MessageEvent<{ id: number; text?: string; error?: string }>) => {
      const w = waiting.get(e.data.id);
      waiting.delete(e.data.id);
      if (e.data.error) w?.fail(new Error(e.data.error));
      else w?.ok(e.data.text ?? "");
    };
  }
  const id = ++seq;
  return new Promise((ok, fail) => {
    waiting.set(id, { ok, fail });
    worker!.postMessage({ id, base: modelsBase(), audio }, audio ? [audio.buffer] : []);
  });
}

const RATE = 16000;
/** The longest one command can run, in ms. */
const LIMIT_MS = 10000;

/** Moonshine, on this device: records until you stop talking, then transcribes in a worker. */
function deviceRecognizer(): Recognizer {
  return {
    kind: "device",
    warm: () => void asr().catch(() => undefined),
    listen(onLevel, onPhase) {
      let stop = () => {};
      let cancelled = false;
      const done = new Promise<string>((resolve, reject) => {
        navigator.mediaDevices
          .getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
          .then((stream) => {
            const ctx = new AudioContext();
            // a context made after an await can start suspended; without this no audio arrives at all
            void ctx.resume().catch(() => undefined);
            const src = ctx.createMediaStreamSource(stream);
            const proc = ctx.createScriptProcessor(2048, 1, 1);
            const chunks: Float32Array[] = [];
            const started = performance.now();
            let floor = 0.01;
            let heard = 0;
            let quietSince = 0;
            let ended = false;
            // the checks below run on each chunk of audio; this ends it even if none ever comes
            const limit = window.setTimeout(() => end(), LIMIT_MS + 500);
            const end = () => {
              if (ended) return;
              ended = true;
              window.clearTimeout(limit);
              proc.disconnect();
              src.disconnect();
              stream.getTracks().forEach((t) => t.stop());
              void ctx.close();
              if (cancelled || !heard) return resolve("");
              onPhase?.("thinking");
              const threshold = Math.max(0.02, floor * 2.5);
              to16k(join(chunks), ctx.sampleRate)
                .then(async (audio) => {
                  const text = await asr(trimToSpeech(audio, threshold));
                  // now and then the model returns nothing for clear speech; cut a little differently and ask once more
                  return text.trim() ? text : asr(trimToSpeech(audio, threshold, 0.05, 0.6));
                })
                .then(resolve, reject);
            };
            stop = end;
            proc.onaudioprocess = (e) => {
              const data = e.inputBuffer.getChannelData(0);
              chunks.push(new Float32Array(data));
              let sum = 0;
              for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
              const rms = Math.sqrt(sum / data.length);
              const t = performance.now() - started;
              // the first moment sets how loud the room is; speech is well above that
              if (t < 300) floor = Math.max(floor, rms);
              const speaking = rms > Math.max(0.02, floor * 2.5);
              onLevel?.(Math.min(1, rms * 8));
              if (speaking) {
                heard = heard || t;
                quietSince = 0;
              } else if (heard && !quietSince) quietSince = t;
              // a second of quiet after speaking, ten seconds in all, or six seconds of nothing
              if ((heard && quietSince && t - quietSince > 1000) || t > LIMIT_MS || (!heard && t > 6000)) end();
            };
            src.connect(proc);
            proc.connect(ctx.destination);
          })
          .catch(reject);
      });
      return {
        done,
        stop: () => stop(),
        cancel: () => {
          cancelled = true;
          stop();
        },
      };
    },
  };
}

function join(chunks: Float32Array[]): Float32Array<ArrayBuffer> {
  const out = new Float32Array(chunks.reduce((n, c) => n + c.length, 0));
  let o = 0;
  for (const c of chunks) {
    out.set(c, o);
    o += c.length;
  }
  return out;
}

/** Down to the 16 kHz the model wants, averaging each step so it doesn't alias. */
/** Quiet kept before and after the speech, in seconds. Moonshine does best with little before and a bit more after. */
const LEAD = 0.15;
const TAIL = 0.4;

/**
 * Just the speech, from 16 kHz audio, with a little quiet either side. Moonshine often returns
 * nothing at all for a clip that starts or ends with a second of silence, which the recording
 * always does (the wait before you speak, and the quiet that tells it you've finished).
 */
export function trimToSpeech(audio: Float32Array, threshold: number, lead = LEAD, tail = TAIL): Float32Array {
  const win = RATE / 10;
  let first = -1;
  let last = -1;
  for (let i = 0; i < audio.length; i += win) {
    const end = Math.min(audio.length, i + win);
    let sum = 0;
    for (let j = i; j < end; j++) sum += audio[j] * audio[j];
    if (Math.sqrt(sum / (end - i)) > threshold) {
      if (first < 0) first = i;
      last = end;
    }
  }
  if (first < 0) return audio;
  return audio.slice(Math.max(0, first - Math.round(lead * RATE)), Math.min(audio.length, last + Math.round(tail * RATE)));
}

/**
 * Down to 16 kHz with the browser's own resampler, which filters out the highs first. Averaging
 * samples (`resample`) lets them fold back in as noise, and that's enough for Moonshine to
 * return nothing for some phrases. `resample` stays as the fallback.
 */
async function to16k(input: Float32Array<ArrayBuffer>, from: number): Promise<Float32Array> {
  if (from === RATE || typeof OfflineAudioContext === "undefined") return resample(input, from);
  try {
    const off = new OfflineAudioContext(1, Math.ceil((input.length * RATE) / from), RATE);
    const buf = off.createBuffer(1, input.length, from);
    buf.copyToChannel(input, 0);
    const src = off.createBufferSource();
    src.buffer = buf;
    src.connect(off.destination);
    src.start();
    return (await off.startRendering()).getChannelData(0);
  } catch {
    return resample(input, from);
  }
}

export function resample(input: Float32Array, from: number): Float32Array {
  if (from === RATE) return input;
  const ratio = from / RATE;
  const out = new Float32Array(Math.floor(input.length / ratio));
  for (let i = 0; i < out.length; i++) {
    const a = Math.floor(i * ratio);
    const b = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    for (let j = a; j < b; j++) sum += input[j];
    out[i] = b > a ? sum / (b - a) : input[a];
  }
  return out;
}
