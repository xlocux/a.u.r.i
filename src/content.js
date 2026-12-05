"use strict";
// Extra gags and phrases from a public GitHub or GitLab repo chosen by the user (settings: contentRepo / contentRef).
// Repo layout: manifest.json { packs:[{id,file,since,title,gags}], disabled:[], quotes:"quotes.json" }
//              gags/<file>.js   quotes.json { pools:{key:[lines]}, rude:{key:[lines]} }
// Files are cached under <data>/content and served at /remote/*; offline, the cache is used.
// SECURITY: gag packs are JavaScript that runs inside Auri's window. Only point this at a repo you trust,
// and prefer a tag or commit SHA as ref over a branch.
const fs = require("node:fs");
const path = require("node:path");
const { dataDir } = require("./paths");
const { store } = require("./settings");

// "owner/repo" is GitHub; "gitlab:group/sub/repo" is gitlab.com.
const DEFAULT_REPO = "xlocux/auri-content"; // users fork it and point Auri at their own copy
const REPO = /^(?:gitlab:)?[\w-]+(?:\/[\w.-]+)+$/;
const REF = /^[\w][\w./-]*$/;
const FILE = /^(?!.*\.\.)[\w-]+(?:\/[\w.-]+)*\.(?:js|json)$/;
const MAX_BYTES = 512 * 1024;
const TIMEOUT_MS = 6000;

const contentDir = () => path.join(dataDir(), "content");

// First run without network: start from the snapshot of the content repo taken at build time (seed/, see scripts/seed.js).
function ensureSeed() {
  const seed = path.join(__dirname, "..", "seed");
  if (fs.existsSync(path.join(contentDir(), "manifest.json")) || !fs.existsSync(path.join(seed, "manifest.json"))) return;
  fs.cpSync(seed, contentDir(), { recursive: true });
}

async function get(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  const text = await res.text();
  if (text.length > MAX_BYTES) throw new Error(`${url}: too large`);
  return text;
}

// Returns { ok, files } or { ok:false, error }. Never throws: a failed sync keeps the cache.
async function sync() {
  const s = store.getAiSettings();
  const repo = s.contentRepo ?? DEFAULT_REPO; // "" means the user switched remote content off
  const ref = s.contentRef || "main";
  if (!repo) return { ok: true, files: 0, note: "nessun repo configurato" };
  if (!REPO.test(repo) || !REF.test(ref)) return { ok: false, error: "repo o ref non validi" };
  const base = repo.startsWith("gitlab:") ? `https://gitlab.com/${repo.slice(7)}/-/raw/${ref}/` : `https://raw.githubusercontent.com/${repo}/${ref}/`;
  try {
    const manifestText = await get(base + "manifest.json");
    const manifest = JSON.parse(manifestText);
    const files = [...(manifest.packs || []).map((p) => `gags/${p.file}`), manifest.quotes].filter(Boolean);
    const bad = files.find((f) => !FILE.test(f));
    if (bad) return { ok: false, error: `percorso non ammesso nel manifest: ${bad}` };
    const bodies = [];
    for (const f of files) bodies.push([f, await get(base + f)]); // all or nothing
    let changed = false;
    for (const [f, body] of [["manifest.json", manifestText], ...bodies]) {
      const dest = path.join(contentDir(), f);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      if (!fs.existsSync(dest) || fs.readFileSync(dest, "utf8") !== body) { fs.writeFileSync(dest, body); changed = true; }
    }
    return { ok: true, files: files.length, changed };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

module.exports = { sync, contentDir, ensureSeed };
