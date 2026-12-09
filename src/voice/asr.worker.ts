/// <reference lib="webworker" />
/**
 * Speech to text on this device: Moonshine (tiny, 8-bit) through ONNX Runtime in WebAssembly. The
 * model files come from the app's own server (`npm run models` puts them there), never from the
 * internet, so nothing said ever leaves the house.
 */
import { env, pipeline } from "@huggingface/transformers";

type Asr = (audio: Float32Array) => Promise<{ text: string } | { text: string }[]>;
export const MODEL = "onnx-community/moonshine-tiny-ONNX";

let asr: Promise<Asr> | null = null;

function load(base: string): Promise<Asr> {
  if (!asr) {
    env.allowRemoteModels = false;
    env.allowLocalModels = true;
    // a path, not a full URL: transformers.js only checks for local files (preprocessor_config.json
    // among them) when given a path, and without that file there's no feature extractor
    env.localModelPath = new URL(base).pathname;
    env.useBrowserCache = false;
    const wasm = env.backends.onnx.wasm;
    // the runtime comes from beside the model, not from a CDN
    if (wasm) wasm.wasmPaths = `${base}ort/`;
    asr = pipeline("automatic-speech-recognition", MODEL, { dtype: "q8", device: "wasm" }) as unknown as Promise<Asr>;
    asr.catch(() => (asr = null));
  }
  return asr;
}

self.onmessage = async (e: MessageEvent<{ id: number; base: string; audio?: Float32Array }>) => {
  const { id, base, audio } = e.data;
  try {
    const run = await load(base);
    if (!audio) return self.postMessage({ id, text: "" });
    const out = await run(audio);
    const text = (Array.isArray(out) ? out.map((o) => o.text).join(" ") : out.text).trim();
    self.postMessage({ id, text });
  } catch (err) {
    self.postMessage({ id, error: err instanceof Error ? err.message : String(err) });
  }
};
