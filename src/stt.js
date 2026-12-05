"use strict";
// Local speech-to-text for voice conversation: whisper.cpp (official release) + a ggml model, both downloaded on request
// into <data>/stt, pinned by SHA-256. Nothing is sent anywhere: audio goes to whisper-cli.exe on this PC.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { spawn, spawnSync } = require("node:child_process");
const { Readable } = require("node:stream");
const { pipeline } = require("node:stream/promises");
const { dataDir } = require("./paths");

const BIN = { url: "https://github.com/ggml-org/whisper.cpp/releases/download/b5907/whisper-bin-x64.zip", sha: "ecca07b277d943e9b9f4712856a144b857271a6b333104e511e1988e80db582b" };
const HF = "https://huggingface.co/ggerganov/whisper.cpp/resolve/5359861c739e955e79d9a303bcbc70fb988958b1/";
const MODELS = {
  tiny: { file: "ggml-tiny.bin", sha: "be07e048e1e599ad46341c8d2a135645097a538221678b7acdd1b1919c6e1b21", mb: 75 },
  base: { file: "ggml-base.bin", sha: "60ed5bc3dd14eea856493d334349b405782ddcaf0028d4b5df4088345fba2efe", mb: 142 },
  small: { file: "ggml-small.bin", sha: "1be3a9b2063867b937e64e2ec7483364a79917e157fa98c5d94b5c1fffea987b", mb: 466 }
};
const MAX_SAMPLES = 16000 * 60; // one utterance: at most a minute

const dir = () => path.join(dataDir(), "stt");
const exe = () => path.join(dir(), "bin", "Release", "whisper-cli.exe");
const modelPath = (m) => path.join(dir(), MODELS[m].file);
let busy = "";

function status() {
  const models = Object.fromEntries(Object.entries(MODELS).map(([k, v]) => [k, { mb: v.mb, installed: fs.existsSync(modelPath(k)) }]));
  return { supported: process.platform === "win32" && process.arch === "x64", engine: fs.existsSync(exe()), models, busy };
}
const pickModel = () => Object.keys(MODELS).reverse().find((m) => fs.existsSync(modelPath(m)));

// Download to a temp file while hashing; keep it only if the hash matches the pinned one.
async function fetchVerified(url, sha, dest, onProgress) {
  const res = await fetch(url, { signal: AbortSignal.timeout(30 * 60 * 1000) });
  if (!res.ok || !res.url.startsWith("https://")) throw new Error(`download failed (${res.status})`);
  const total = Number(res.headers.get("content-length")) || 0;
  const hash = crypto.createHash("sha256");
  let got = 0;
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const tmp = dest + ".part";
  const body = Readable.fromWeb(res.body);
  body.on("data", (c) => { hash.update(c); got += c.length; if (total) onProgress?.(got / total); });
  await pipeline(body, fs.createWriteStream(tmp));
  if (hash.digest("hex") !== sha) { fs.rmSync(tmp, { force: true }); throw new Error("checksum mismatch: file discarded"); }
  fs.renameSync(tmp, dest);
}

// Installs the engine (once) and the chosen model. Resolves { ok } or { ok:false, error }; never throws.
async function install(model, onProgress = () => {}) {
  const m = MODELS[model];
  if (!m) return { ok: false, error: "unknown model" };
  if (busy) return { ok: false, error: "already installing" };
  busy = model;
  try {
    if (!fs.existsSync(exe())) {
      const zip = path.join(dir(), "engine.zip");
      await fetchVerified(BIN.url, BIN.sha, zip, (p) => onProgress("engine", p));
      fs.mkdirSync(path.join(dir(), "bin"), { recursive: true });
      spawnSync(path.join(process.env.SystemRoot || "C:\Windows", "System32", "tar.exe"), ["-xmf", zip, "-C", path.join(dir(), "bin")], { windowsHide: true }); // bsdtar ships with Windows 10+
      if (!fs.existsSync(exe())) throw new Error("could not unpack the engine");
      fs.rmSync(zip, { force: true });
    }
    if (!fs.existsSync(modelPath(model))) await fetchVerified(HF + m.file, m.sha, modelPath(model), (p) => onProgress("model", p));
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e.message };
  } finally { busy = ""; }
}

function wav(pcm) {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(16000, 24); h.writeUInt32LE(32000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write("data", 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

// pcm: 16 kHz mono 16-bit little-endian (Buffer/Uint8Array). lang: "en" | "it" | "auto".
function transcribe(pcm, lang = "auto") {
  return new Promise((resolve) => {
    const model = pickModel();
    pcm = Buffer.from(pcm);
    if (!fs.existsSync(exe()) || !model) return resolve({ ok: false, error: "not installed" });
    if (!pcm.length || pcm.length > MAX_SAMPLES * 2) return resolve({ ok: false, error: "bad audio" });
    const file = path.join(dir(), `utt-${process.pid}-${Date.now()}.wav`);
    fs.writeFileSync(file, wav(pcm));
    const l = lang === "it" || lang === "en" ? lang : "auto";
    const p = spawn(exe(), ["-m", modelPath(model), "-f", file, "-l", l, "-nt", "-np", "-t", "4"], { windowsHide: true, cwd: path.dirname(exe()) });
    let out = "";
    p.stdout.on("data", (c) => { out += c; });
    const kill = setTimeout(() => p.kill(), 60000);
    const done = (r) => { clearTimeout(kill); fs.rmSync(file, { force: true }); resolve(r); };
    p.on("error", (e) => done({ ok: false, error: e.message }));
    p.on("close", (code) => {
      // whisper marks non-speech as [BLANK_AUDIO], (music) and similar: not something to send to the chat
      const text = out.replace(/\[[^\]]*\]|\([^)]*\)|\*[^*]*\*/g, " ").replace(/\s+/g, " ").trim();
      done(code === 0 ? { ok: true, text } : { ok: false, error: `whisper exited ${code}` });
    });
  });
}

module.exports = { status, install, transcribe, wav, MODELS, BIN };
