"use strict";
// Build step: snapshot the auri-content repo into seed/, so a fresh install has gags and phrases before its first download.
// Run by "npm run build". The repo is the single source: nothing here is edited by hand and seed/ is not committed.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

process.env.AURI_DATA = fs.mkdtempSync(path.join(os.tmpdir(), "auri-seed-"));
const content = require("../src/content");

(async () => {
  const r = await content.sync();
  if (!r.ok || !r.files) { console.error("seed fallito:", r.error || "nessun file"); process.exit(1); }
  if (r.pending) { const a = content.approvePending(); if (!a.ok) { console.error("seed: " + a.error); process.exit(1); } } // build-time snapshot of the official repo: trusted
  const seed = path.join(__dirname, "..", "seed");
  fs.rmSync(seed, { recursive: true, force: true });
  fs.cpSync(content.contentDir(), seed, { recursive: true });
  console.log(`seed: ${r.files} file da auri-content`);
})();
