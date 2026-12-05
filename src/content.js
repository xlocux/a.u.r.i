"use strict";
// Extra gags and phrases from a public GitHub or GitLab repo chosen by the user (settings: contentRepo / contentRef).
// Repo layout: manifest.json { packs:[{id,file,since,title,gags}], disabled:[], quotes:"quotes.json" | {"en":"quotes.json","it":"quotes.it.json"} }
//              gags/<file>.js   quotes*.json { pools:{key:[lines]}, rude:{key:[lines]}, nicks:[names] }
// Files are cached under <data>/content and served at /remote/*; offline, the cache is used.
//
// SAFETY (see docs/SECURITY.md): everything is checked before it touches the live cache.
//  - HTTPS raw hosts only, size/count caps, whitelisted file paths.
//  - Gag scripts go through content-guard's scan, and phrases through a strict shape check.
//  - Gag CODE never goes live by itself: a new or changed script is staged in content-pending/ and waits for the user's
//    approval (main.js shows a native dialog). Approved hashes live in approved.json. Phrases only update together with it.
//  - The installer's seed/ is trusted (built from the official repo) and is approved on first run.
const fs = require("node:fs");
const path = require("node:path");
const { dataDir } = require("./paths");
const { store } = require("./settings");
const { scanPack, sha256 } = require("./content-guard");

// "owner/repo" is GitHub; "gitlab:group/sub/repo" is gitlab.com.
const DEFAULT_REPO = "xlocux/auri-content"; // users fork it and point Auri at their own copy
const REPO = /^(?:gitlab:)?[\w-]+(?:\/[\w.-]+)+$/;
const REF = /^[\w][\w./-]*$/;
const FILE = /^(?!.*\.\.)[\w-][\w.-]*(?:\/[\w.-]+)*\.(?:js|json)$/; // dots allowed in names (quotes.it.json), ".." never
const MAX_BYTES = 512 * 1024;
const MAX_FILES = 40;
const MAX_LINES = 3000;
const TIMEOUT_MS = 6000;

const contentDir = () => path.join(dataDir(), "content");
const pendingDir = () => path.join(dataDir(), "content-pending");
const approvedFile = () => path.join(dataDir(), "approved.json");
const isCode = (f) => f.endsWith(".js");

function readApproved() {
  try { return JSON.parse(fs.readFileSync(approvedFile(), "utf8")); } catch { return null; }
}
function writeApproved(map) {
  fs.mkdirSync(dataDir(), { recursive: true });
  fs.writeFileSync(approvedFile(), JSON.stringify(map, null, 2));
}
function codeFilesIn(dir) {
  const out = {};
  const walk = (d, rel) => {
    if (!fs.existsSync(d)) return;
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) walk(path.join(d, e.name), r);
      else if (isCode(e.name)) out[r] = fs.readFileSync(path.join(d, e.name), "utf8");
    }
  };
  walk(dir, "");
  return out;
}
const hashesOf = (dir) => Object.fromEntries(Object.entries(codeFilesIn(dir)).map(([f, body]) => [f, sha256(body)]));

// The approved set. A cache written by an earlier version of this app (no approved.json yet) is grandfathered once.
function loadApproved() {
  const known = readApproved();
  if (known) return known;
  const map = hashesOf(contentDir());
  writeApproved(map);
  return map;
}

// First run without network: start from the snapshot of the content repo taken at build time (seed/, see scripts/seed.js).
function ensureSeed() {
  const seed = path.join(__dirname, "..", "seed");
  if (fs.existsSync(path.join(contentDir(), "manifest.json")) || !fs.existsSync(path.join(seed, "manifest.json"))) return;
  fs.cpSync(seed, contentDir(), { recursive: true });
  writeApproved({ ...(readApproved() || {}), ...hashesOf(seed) });
}

async function get(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  if (!String(res.url || url).startsWith("https://")) throw new Error(`${url}: not HTTPS`);
  const text = await res.text();
  if (text.length > MAX_BYTES) throw new Error(`${url}: too large`);
  return text;
}

function filesOf(manifest) {
  const packs = Array.isArray(manifest.packs) ? manifest.packs : [];
  if (packs.length > MAX_FILES) throw new Error("too many packs");
  const quotes = typeof manifest.quotes === "string" ? [manifest.quotes] : Object.values(manifest.quotes || {});
  return [...packs.map((p) => `gags/${p && p.file}`), ...quotes].filter((f, i, a) => a.indexOf(f) === i);
}

// Phrases are data, not code: strings only, bounded.
function checkQuotes(text) {
  const q = JSON.parse(text);
  let total = 0;
  for (const group of [q.pools, q.rude]) for (const list of Object.values(group || {})) {
    if (!Array.isArray(list) || list.some((s) => typeof s !== "string" || s.length > 300)) throw new Error("quotes: only strings up to 300 characters");
    total += list.length;
  }
  if (q.nicks !== undefined && (!Array.isArray(q.nicks) || q.nicks.some((s) => typeof s !== "string" || s.length > 60))) throw new Error("quotes: nicks must be short strings");
  if (total > MAX_LINES) throw new Error("quotes: too many lines");
}

function put(dir, file, body) {
  const dest = path.join(dir, file);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, body);
}

// Makes a verified set live and remembers the hashes of its scripts; returns whether anything changed on disk.
function apply(manifestText, bodies) {
  const live = new Map([["manifest.json", manifestText], ...bodies]);
  let changed = false;
  for (const [f, body] of live) {
    const dest = path.join(contentDir(), f);
    if (!fs.existsSync(dest) || fs.readFileSync(dest, "utf8") !== body) { put(contentDir(), f, body); changed = true; }
  }
  for (const f of Object.keys(codeFilesIn(contentDir()))) { // packs the repo dropped
    if (!live.has(f)) { fs.rmSync(path.join(contentDir(), f), { force: true }); changed = true; }
  }
  const approved = readApproved() || {};
  for (const [f, body] of bodies) if (isCode(f)) approved[f] = sha256(body);
  writeApproved(approved);
  return changed;
}

// Returns { ok, files, changed, pending?, repo?, ref? } or { ok:false, error }. Never throws: a failed sync keeps the cache.
// pending: [{file,status,bytes}] = gag scripts waiting for the user's approval (nothing was applied).
async function sync() {
  const s = store.getAiSettings();
  const repo = s.contentRepo ?? DEFAULT_REPO; // "" means the user switched remote content off
  const ref = s.contentRef || "main";
  if (!repo) return { ok: true, files: 0, note: "no repo configured" };
  if (!REPO.test(repo) || !REF.test(ref)) return { ok: false, error: "invalid repo or ref" };
  const base = repo.startsWith("gitlab:") ? `https://gitlab.com/${repo.slice(7)}/-/raw/${ref}/` : `https://raw.githubusercontent.com/${repo}/${ref}/`;
  try {
    const manifestText = await get(base + "manifest.json");
    const files = filesOf(JSON.parse(manifestText));
    const bad = files.find((f) => !FILE.test(f));
    if (bad) return { ok: false, error: `path not allowed in manifest: ${bad}` };
    const bodies = [];
    for (const f of files) bodies.push([f, await get(base + f)]); // all or nothing
    for (const [f, body] of bodies) {
      if (isCode(f)) { const problems = scanPack(body); if (problems.length) return { ok: false, error: `${f} rejected: ${problems.join("; ")}` }; }
      else checkQuotes(body);
    }
    const approved = loadApproved();
    const pending = bodies.filter(([f, body]) => isCode(f) && approved[f] !== sha256(body))
      .map(([f, body]) => ({ file: f, status: approved[f] ? "changed" : "new", bytes: body.length }));
    const auto = repo === DEFAULT_REPO && s.autoApproveOfficial === true; // opt-in, official repo only
    fs.rmSync(pendingDir(), { recursive: true, force: true });
    if (pending.length && !auto) {
      put(pendingDir(), "manifest.json", manifestText);
      for (const [f, body] of bodies) put(pendingDir(), f, body);
      put(pendingDir(), "meta.json", JSON.stringify({ repo, ref, pending }));
      return { ok: true, files: files.length, changed: false, pending, repo, ref };
    }
    return { ok: true, files: files.length, changed: apply(manifestText, bodies) };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

// The user said yes: make the staged set live. The scripts are scanned again: the disk could have been touched since.
function approvePending() {
  try {
    const manifestText = fs.readFileSync(path.join(pendingDir(), "manifest.json"), "utf8");
    const bodies = filesOf(JSON.parse(manifestText)).map((f) => [f, fs.readFileSync(path.join(pendingDir(), f), "utf8")]);
    for (const [f, body] of bodies) if (isCode(f) && scanPack(body).length) return { ok: false, error: `${f} rejected` };
    const changed = apply(manifestText, bodies);
    fs.rmSync(pendingDir(), { recursive: true, force: true });
    return { ok: true, changed };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

function rejectPending() { fs.rmSync(pendingDir(), { recursive: true, force: true }); }

module.exports = { sync, contentDir, ensureSeed, approvePending, rejectPending, DEFAULT_REPO };
