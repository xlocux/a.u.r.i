"use strict";
// Build step: prepares everything voice-related so the installer ships "ready to talk": the Kokoro voice pack with its
// runtime, and the whisper.cpp engine with the base model. Same pinned, SHA-256-checked downloads the app uses.
// Output goes to bundle/ (ignored by git, reused between builds) and is packed as resources/bundle by electron-builder.
const fs = require("node:fs");
const path = require("node:path");
process.env.AURI_DATA = path.join(__dirname, "..", "bundle");
fs.mkdirSync(process.env.AURI_DATA, { recursive: true });
const stt = require("../src/stt");
const { createVoiceEngine } = require("../src/voice/voice-engine");

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const eng = createVoiceEngine();
  if (!eng.status().packs.find((p) => p.id === "kokoro").installed) {
    console.log("bundle: Kokoro voices (runtime via npm + ~320 MB)…");
    eng.install("kokoro");
    for (let j; !(j = eng.status().job) || !j.done;) { process.stdout.write(`  ${j ? j.phase + " " + j.progress + "%" : ""}`); await wait(1000); }
    const j = eng.status().job;
    if (j.error) { console.error("bundle: Kokoro failed:", j.error); process.exit(1); }
  }
  if (!stt.status().models.base.installed) {
    console.log("bundle: whisper.cpp + base model…");
    const r = await stt.install("base", (w, p) => process.stdout.write(`  ${w} ${Math.round(p * 100)}%`));
    if (!r.ok) { console.error("bundle: whisper failed:", r.error); process.exit(1); }
  }
  fs.rmSync(path.join(process.env.AURI_DATA, "voice", "cache"), { recursive: true, force: true });
  console.log("bundle: ready");
  process.exit(0);
})();
