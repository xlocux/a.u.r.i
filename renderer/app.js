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
  if (!$("settings").hidden) onSettingsOpen();
}
$("chatBtn").addEventListener("click", () => togglePanel("panel"));
$("gearBtn").addEventListener("click", () => togglePanel("settings"));
window.auri.onToggle(() => { $("settings").hidden = true; $("panel").hidden = false; $("input").focus(); });
window.auri.onSettings(() => { $("panel").hidden = true; $("settings").hidden = false; onSettingsOpen(); });
$("closeSettings").addEventListener("click", () => { $("settings").hidden = true; });
window.addEventListener("keydown", (e) => { if (e.key === "Escape") $("settings").hidden = true; });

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

// ── Settings window ──
for (const tab of document.querySelectorAll(".tabs button")) tab.addEventListener("click", () => {
  document.querySelectorAll(".tabs button").forEach((t) => t.classList.toggle("on", t === tab));
  document.querySelectorAll("#settings section").forEach((s) => { s.hidden = s.dataset.tab !== tab.dataset.tab; });
});
for (const b of document.querySelectorAll(".corners button")) b.addEventListener("click", () => setCorner(b.dataset.corner));

async function onSettingsOpen() {
  const a = await window.auri.autostartGet();
  $("autostart").checked = a.enabled; $("autostart").disabled = !a.available;
  $("autostartNote").textContent = a.dev ? "(da sorgente: avvia questo progetto con Electron)" : "";
  $("reactionsOn").checked = localStorage.getItem("auri.reactions") !== "off";
  const hk = await window.auri.hotkeyGet();
  $("hotkey").value = hk;
  $("hotkeyMsg").textContent = hk ? "" : "Nessuna scorciatoia attiva: quella predefinita è occupata da un altro programma, scegline una.";
  const d = await window.auri.displaysGet();
  $("displays").innerHTML = "";
  for (const m of d.list) {
    const b = document.createElement("button");
    b.textContent = m.label; b.className = m.id === d.current ? "on" : "";
    b.addEventListener("click", async () => { await window.auri.displaysSet(m.id); });
    $("displays").append(b);
  }
  const gags = (window.AuraAvatar?.antics || []).slice().sort();
  $("gagSelect").innerHTML = gags.map((g) => '<option value="' + g + '">' + g + "</option>").join("");
}
$("autostart").addEventListener("change", async () => { $("autostart").checked = await window.auri.autostartSet($("autostart").checked); });
$("reactionsOn").addEventListener("change", () => localStorage.setItem("auri.reactions", $("reactionsOn").checked ? "on" : "off"));
$("hotkeyBtn").addEventListener("click", async () => {
  const ok = await window.auri.hotkeySet($("hotkey").value.trim());
  $("hotkeyMsg").textContent = ok ? "Fatto." : "Scorciatoia non valida o già in uso.";
  if (!ok) $("hotkey").value = await window.auri.hotkeyGet();
});
$("fnReset").addEventListener("click", async () => { await window.auri.reset(); $("log").textContent = ""; $("fnMsg").textContent = "Conversazione azzerata."; });
$("fnLogin").addEventListener("click", () => { $("settings").hidden = true; $("panel").hidden = false; $("loginBtn").click(); });
// A gag plays on the whole screen: close the window first so it is not hidden behind it.
function playGag(name) {
  if (!name || !window.AuraAvatar?.antic) return;
  $("settings").hidden = true;
  setTimeout(() => window.AuraAvatar.antic(name), 400);
}
$("gagRun").addEventListener("click", () => playGag($("gagSelect").value));
$("gagRandom").addEventListener("click", () => { const l = window.AuraAvatar?.antics || []; playGag(l[Math.floor(Math.random() * l.length)]); });
