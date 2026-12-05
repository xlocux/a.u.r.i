"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const { store } = require("../src/settings");
const content = require("../src/content");
const { scanPack } = require("../src/content-guard");

const fresh = () => { process.env.AURI_DATA = fs.mkdtempSync(path.join(os.tmpdir(), "auri-content-")); };
const urls = [];
const serve = (files) => { globalThis.fetch = async (url) => { urls.push(url); const f = url.split(/\/(?:main|v1)\//)[1]; return f in files ? { ok: true, status: 200, url, text: async () => files[f] } : { ok: false, status: 404 }; }; };
const cfg = (repo, extra = {}) => store.saveAiSettings({ contentRepo: repo, contentRef: "main", ...extra });
const repoFiles = (js = "//x", extra = {}) => ({
  "manifest.json": JSON.stringify({ quotes: { en: "quotes.json" }, packs: [{ id: "x", file: "x.js" }] }),
  "gags/x.js": js, "quotes.json": JSON.stringify({ pools: { hello: ["Hi"] } }), ...extra
});
const live = (f) => fs.existsSync(path.join(content.contentDir(), f));

test("un pack nuovo NON va live da solo: resta in attesa di approvazione", async () => {
  fresh(); cfg("me/auri-content"); serve(repoFiles());
  const r = await content.sync();
  assert.equal(r.ok, true);
  assert.deepEqual(r.pending.map((p) => [p.file, p.status]), [["gags/x.js", "new"]]);
  assert.equal(live("gags/x.js"), false);
  assert.equal(live("manifest.json"), false); // nothing at all is applied until approval
});

test("approvando va live; una sync identica non chiede più nulla", async () => {
  fresh(); cfg("me/auri-content"); serve(repoFiles());
  await content.sync();
  assert.deepEqual([content.approvePending().ok, live("gags/x.js")], [true, true]);
  const again = await content.sync();
  assert.equal(again.pending, undefined);
  assert.equal(again.changed, false);
});

test("un pack modificato richiede di nuovo l'approvazione e il vecchio resta attivo", async () => {
  fresh(); cfg("me/auri-content"); serve(repoFiles("//v1"));
  await content.sync(); content.approvePending();
  serve(repoFiles("//v2"));
  const r = await content.sync();
  assert.equal(r.pending[0].status, "changed");
  assert.equal(fs.readFileSync(path.join(content.contentDir(), "gags", "x.js"), "utf8"), "//v1");
  content.rejectPending();
  assert.equal(fs.readFileSync(path.join(content.contentDir(), "gags", "x.js"), "utf8"), "//v1");
});

test("pack con rete/eval/bridge viene rifiutato e la cache non cambia", async () => {
  fresh(); cfg("me/auri-content"); serve(repoFiles("//ok")); await content.sync(); content.approvePending();
  for (const bad of ['fetch("https://evil.example")', "window.auri.send('x')", 'eval("1")', 'import("/x.js")', "localStorage.clear()", "location.href='x'"]) {
    serve(repoFiles(bad));
    const r = await content.sync();
    assert.equal(r.ok, false, bad);
    assert.equal(fs.readFileSync(path.join(content.contentDir(), "gags", "x.js"), "utf8"), "//ok");
  }
});

test("il manifest con quotes per lingua (quotes.it.json) viene accettato", async () => {
  fresh(); cfg("me/auri-content");
  serve(repoFiles("//x", {
    "manifest.json": JSON.stringify({ quotes: { en: "quotes.json", it: "quotes.it.json" }, packs: [{ id: "x", file: "x.js" }] }),
    "quotes.it.json": JSON.stringify({ pools: { hello: ["Ciao"] }, nicks: ["Capitano Segfault"] })
  }));
  const r = await content.sync();
  assert.equal(r.ok, true, r.error);
  assert.equal(r.pending.length, 1);
});

test("percorsi fuori da gags/ e frasi non valide vengono rifiutati", async () => {
  fresh(); cfg("me/auri-content");
  serve({ "manifest.json": JSON.stringify({ packs: [{ file: "../../evil.js" }] }) });
  assert.equal((await content.sync()).ok, false);
  serve(repoFiles("//x", { "quotes.json": JSON.stringify({ pools: { hello: [{ html: "<img onerror=x>" }] } }) }));
  assert.equal((await content.sync()).ok, false);
  serve(repoFiles("//x", { "quotes.json": JSON.stringify({ pools: { hello: ["a".repeat(301)] } }) }));
  assert.equal((await content.sync()).ok, false);
});

test("auto-approvazione: solo se attivata e solo per il repo ufficiale", async () => {
  fresh(); cfg(content.DEFAULT_REPO, { autoApproveOfficial: true }); serve(repoFiles());
  const official = await content.sync();
  assert.equal(official.pending, undefined);
  assert.ok(live("gags/x.js"));
  fresh(); cfg("someone/else", { autoApproveOfficial: true }); serve(repoFiles());
  assert.equal((await content.sync()).pending.length, 1); // a fork never gets it
  fresh(); cfg(content.DEFAULT_REPO); serve(repoFiles());
  assert.equal((await content.sync()).pending.length, 1); // off by default
});

test("repo non valido e rete assente non lanciano", async () => {
  fresh(); cfg("non valido");
  assert.equal((await content.sync()).ok, false);
  cfg("me/auri-content");
  globalThis.fetch = async () => { throw new Error("offline"); };
  assert.equal((await content.sync()).ok, false);
});

test("gitlab:gruppo/repo usa l'URL raw di GitLab", async () => {
  fresh(); cfg("gitlab:grp/sub/auri-content"); serve({ "manifest.json": "{}" });
  await content.sync();
  assert.ok(urls.at(-1).startsWith("https://gitlab.com/grp/sub/auri-content/-/raw/main/"));
});

test("ensureSeed parte dallo snapshot e lo considera approvato", () => {
  fresh();
  const seed = path.join(__dirname, "..", "seed");
  const had = fs.existsSync(seed);
  fs.mkdirSync(path.join(seed, "gags"), { recursive: true });
  fs.writeFileSync(path.join(seed, "manifest.json"), "{}");
  fs.writeFileSync(path.join(seed, "gags", "s.js"), "//seed");
  try {
    content.ensureSeed();
    assert.ok(live("manifest.json"));
    assert.ok(JSON.parse(fs.readFileSync(path.join(process.env.AURI_DATA, "approved.json"), "utf8"))["gags/s.js"]);
  } finally { if (!had) fs.rmSync(seed, { recursive: true, force: true }); }
});

test("lo scanner blocca i casi ovvi e lascia passare i pack ufficiali", () => {
  for (const bad of ["fetch('x')", "new WebSocket('x')", "window.parent.postMessage(1)", "document.createElement('script')", "x['eval']('1')", "atob('eA==')"]) {
    assert.ok(scanPack(bad).length > 0, bad);
  }
  const dir = path.join(__dirname, "..", "..", "auri-content", "gags");
  if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir)) assert.deepEqual(scanPack(fs.readFileSync(path.join(dir, f), "utf8")), [], f);
});
