#!/usr/bin/env node
/**
 * Fetch the speech model once, so voice commands can be understood on this device from then on.
 *
 *   npm run models          then  npm run build
 *
 * It puts Moonshine tiny (8-bit, about 30 MB, from Hugging Face) and the ONNX Runtime WebAssembly
 * files (from node_modules) under public/models/, and into dist/models/ too if there's a build
 * already. After this, nothing is downloaded at run time and no audio leaves the house.
 */
import { copyFile, mkdir, rename, stat, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const MODEL = "onnx-community/moonshine-tiny-ONNX";
const FILES = [
  "config.json",
  "generation_config.json",
  "preprocessor_config.json",
  "tokenizer.json",
  "tokenizer_config.json",
  "onnx/encoder_model_quantized.onnx",
  "onnx/decoder_model_merged_quantized.onnx",
];
const OPTIONAL = new Set(["generation_config.json"]);
const RUNTIME = ["ort-wasm-simd-threaded.asyncify.mjs", "ort-wasm-simd-threaded.asyncify.wasm", "ort-wasm-simd-threaded.mjs", "ort-wasm-simd-threaded.wasm"];

const targets = [join(root, "public", "models")];
if (existsSync(join(root, "dist", "index.html"))) targets.push(join(root, "dist", "models"));

async function size(path) {
  try {
    return (await stat(path)).size;
  } catch {
    return -1;
  }
}

async function download(file) {
  const url = `https://huggingface.co/${MODEL}/resolve/main/${file}`;
  const res = await fetch(url);
  if (!res.ok) {
    if (OPTIONAL.has(file)) return null;
    throw new Error(`${file}: ${res.status} ${res.statusText}`);
  }
  return Buffer.from(await res.arrayBuffer());
}

const first = join(targets[0], MODEL);
for (const file of FILES) {
  const out = join(first, file);
  if ((await size(out)) > 0) {
    console.log(`have  ${file}`);
    continue;
  }
  process.stdout.write(`fetch ${file} … `);
  const data = await download(file);
  if (!data) {
    console.log("not there, fine");
    continue;
  }
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out + ".part", data);
  await rename(out + ".part", out);
  console.log(`${(data.length / 1e6).toFixed(1)} MB`);
}

const ort = join(root, "node_modules", "onnxruntime-web", "dist");
for (const target of targets) {
  await mkdir(join(target, "ort"), { recursive: true });
  for (const f of RUNTIME) await copyFile(join(ort, f), join(target, "ort", f));
  if (target !== targets[0]) {
    for (const file of FILES) {
      const from = join(first, file);
      if ((await size(from)) <= 0) continue;
      await mkdir(dirname(join(target, MODEL, file)), { recursive: true });
      await copyFile(from, join(target, MODEL, file));
    }
  }
}
console.log(`\nSpeech model ready in ${targets.map((t) => t.replace(root + "/", "")).join(" and ")}.`);
if (targets.length === 1) console.log("Run `npm run build` so the hub serves it.");
