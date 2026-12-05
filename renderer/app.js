"use strict";
const $ = (id) => document.getElementById(id);
const fire = (type) => window.dispatchEvent(new CustomEvent("aura:ai", { detail: { type } }));
const LEVELS = ["Silenziosa", "Tranquilla", "Equilibrata", "Chiacchierona", "Psicopatica"];
let busy = false;

function add(cls, text) {
  const d = document.createElement("div");
  d.className = `m ${cls}`; d.textContent = text;
  $("log").append(d); $("log").scrollTop = 1e9;
}

function togglePanel(id) {
  const other = id === "panel" ? "settings" : "panel";
  $(other).hidden = true;
  $(id).hidden = !$(id).hidden;
  if (!$("panel").hidden) $("input").focus();
}
$("chatBtn").addEventListener("click", () => togglePanel("panel"));
$("gearBtn").addEventListener("click", () => togglePanel("settings"));
window.auri.onToggle(() => { $("settings").hidden = true; $("panel").hidden = false; $("input").focus(); });

// Corner of the screen Auri lives in (tray menu > Sposta Auri).
const setCorner = (c) => { document.body.dataset.corner = c; localStorage.setItem("auri.corner", c); };
setCorner(localStorage.getItem("auri.corner") || "br");
window.auri.onCorner(setCorner);

// Personality: 0 silent .. 4 psychopathic. The avatar code reads it from <html data-avatar-voice>.
function setLevel(v) {
  const n = Math.max(0, Math.min(4, Number(v) || 0));
  document.documentElement.dataset.avatarVoice = String(n);
  $("level").value = n; $("levelLabel").textContent = LEVELS[n];
  localStorage.setItem("auri.level", String(n));
}
setLevel(localStorage.getItem("auri.level") ?? 2);
$("level").addEventListener("input", () => setLevel($("level").value));

// Click-through: only Auri, her bubble, the buttons and the open panels catch the mouse.
let hit = false;
window.addEventListener("mousemove", (e) => {
  const now = Boolean(e.target.closest("#dock, #panel, #settings, .ai-avatar-bubble"));
  if (now !== hit) { hit = now; window.auri.setHit(now); }
});

$("form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = $("input").value.trim();
  if (!text || busy) return;
  $("input").value = ""; busy = true; add("me", text); fire("thinking");
  const r = await window.auri.send(text);
  busy = false;
  if (r.ok) {
    add("bot", r.text); fire("reply");
    if (window.AuraSpeech?.isOn()) window.AuraSpeech.speak(r.text.slice(0, 400));
  } else { add("err", r.error); fire("error"); $("login").hidden = !r.needsLogin; }
});

$("loginBtn").addEventListener("click", async () => {
  add("bot", "Apro il browser: accedi a DeepSeek, il resto lo faccio io.");
  await window.auri.login();
  const t = setInterval(async () => {
    const s = await window.auri.loginStatus();
    if (s.status === "waiting") return;
    clearInterval(t);
    add(s.status === "captured" ? "bot" : "err", s.message);
    if (s.status === "captured") { $("login").hidden = true; window.auri.reset(); }
  }, 1500);
});

// Remote content repo (gags + phrases). Saved, synced, then the page reloads so the packs load.
window.auri.contentGet().then(({ repo, ref }) => { $("repo").value = repo; $("ref").value = ref; });
$("repoBtn").addEventListener("click", async () => {
  $("repoMsg").textContent = "Scarico…";
  const r = await window.auri.contentSet($("repo").value, $("ref").value);
  if (r.ok) location.reload(); else $("repoMsg").textContent = r.error;
});

// New remote content downloaded in the background: reload once the chat/settings are closed, so nothing is lost.
let pendingReload = false;
const idle = () => $("panel").hidden && $("settings").hidden;
const reloadIfIdle = () => { if (pendingReload && idle()) location.reload(); };
window.auri.onContentUpdated(() => { pendingReload = true; reloadIfIdle(); });
for (const id of ["chatBtn", "gearBtn"]) $(id).addEventListener("click", () => setTimeout(reloadIfIdle, 0));
