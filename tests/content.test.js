"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

process.env.AURI_DATA = fs.mkdtempSync(path.join(os.tmpdir(), "auri-content-"));
const { store } = require("../src/settings");
const content = require("../src/content");

const urls = [];
const serve = (files) => { globalThis.fetch = async (url) => { urls.push(url); const f = url.split("/main/")[1]; return f in files ? { ok: true, status: 200, text: async () => files[f] } : { ok: false, status: 404 }; }; };
const cfg = (repo) => store.saveAiSettings({ contentRepo: repo, contentRef: "main" });

test("scarica manifest, pack e frasi nella cache", async () => {
  cfg("me/auri-content");
  serve({ "manifest.json": JSON.stringify({ quotes: "quotes.json", packs: [{ id: "x", file: "x.js" }] }), "gags/x.js": "//x", "quotes.json": "{}" });
  const r = await content.sync();
  assert.deepEqual([r.ok, r.files, r.changed], [true, 2, true]);
  assert.equal((await content.sync()).changed, false); // same content: no reload
  assert.ok(fs.existsSync(path.join(content.contentDir(), "gags", "x.js")));
});

test("rifiuta percorsi fuori dal repo e non tocca la cache", async () => {
  serve({ "manifest.json": JSON.stringify({ packs: [{ file: "../../evil.js" }] }) });
  const r = await content.sync();
  assert.equal(r.ok, false);
  assert.ok(fs.existsSync(path.join(content.contentDir(), "gags", "x.js")));
});

test("repo non valido e rete assente non lanciano", async () => {
  cfg("non valido");
  assert.equal((await content.sync()).ok, false);
  cfg("me/auri-content");
  globalThis.fetch = async () => { throw new Error("offline"); };
  assert.equal((await content.sync()).ok, false);
});

test("gitlab:gruppo/repo usa l'URL raw di GitLab", async () => {
  cfg("gitlab:grp/sub/auri-content");
  serve({ "manifest.json": "{}" });
  await content.sync();
  assert.ok(urls.at(-1).startsWith("https://gitlab.com/grp/sub/auri-content/-/raw/main/"));
});

test("ensureSeed parte dallo snapshot solo se la cache è vuota", () => {
  const seed = path.join(__dirname, "..", "seed");
  fs.rmSync(content.contentDir(), { recursive: true, force: true });
  fs.mkdirSync(seed, { recursive: true });
  const had = fs.existsSync(path.join(seed, "manifest.json"));
  if (!had) fs.writeFileSync(path.join(seed, "manifest.json"), "{}");
  try {
    content.ensureSeed();
    assert.ok(fs.existsSync(path.join(content.contentDir(), "manifest.json")));
  } finally { if (!had) fs.rmSync(seed, { recursive: true, force: true }); }
});
