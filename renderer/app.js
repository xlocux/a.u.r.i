// Auri's own UI logic. A module on purpose: its variables (above all the bridge) are not reachable by other scripts,
// including downloaded gag packs, which load later. See docs/SECURITY.md.
const bridge = window.auri.claim();
const $ = (id) => document.getElementById(id);
const I = window.AuriI18n;
const t = I.t;
const fire = (type) => window.dispatchEvent(new CustomEvent("aura:ai", { detail: { type } }));
let busy = false;

// Sensitive actions need a real person: a trusted (browser-made) click/keypress just before. Scripts cannot fake isTrusted.
let lastHuman = 0;
for (const type of ["pointerdown", "keydown"]) window.addEventListener(type, (e) => { if (e.isTrusted) lastHuman = Date.now(); }, true);
const human = (e) => (e ? e.isTrusted : true) && Date.now() - lastHuman < 800;

import { createConversation } from "./conversation.js";
bridge.langSet(I.lang());
window.addEventListener("auri:lang", () => bridge.langSet(I.lang()));
bridge.onFocus((f) => window.dispatchEvent(new CustomEvent("auri:focus", { detail: f })));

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
bridge.onToggle(() => { $("settings").hidden = true; $("panel").hidden = false; $("input").focus(); });
bridge.onSettings(() => { $("panel").hidden = true; $("settings").hidden = false; onSettingsOpen(); });
$("closeSettings").addEventListener("click", () => { $("settings").hidden = true; });
window.addEventListener("keydown", (e) => { if (e.key === "Escape") $("settings").hidden = true; });

// Corner of the screen Auri lives in (tray menu > Move Auri, or Settings).
const setCorner = (c) => { document.body.dataset.corner = c; localStorage.setItem("auri.corner", c); };
setCorner(localStorage.getItem("auri.corner") || "br");
bridge.onCorner(setCorner);

// Personality: 0 silent .. 4 psychopathic. The avatar code reads it from <html data-avatar-voice>.
function setLevel(v) {
  const n = Math.max(0, Math.min(4, Number(v) || 0));
  document.documentElement.dataset.avatarVoice = String(n);
  $("level").value = n; $("levelLabel").textContent = t("lvl." + n);
  localStorage.setItem("auri.level", String(n));
}
setLevel(localStorage.getItem("auri.level") ?? 2);
$("level").addEventListener("input", () => setLevel($("level").value));

// Click-through: only Auri, her bubble, the buttons and the open panels catch the mouse.
let hit = false;
window.addEventListener("mousemove", (e) => {
  const now = Boolean(e.target.closest("#dock, #panel, #settings, .ai-avatar-bubble"));
  if (now !== hit) { hit = now; bridge.setHit(now); }
});

async function ask(text) {
  busy = true; add("me", text); fire("thinking");
  const r = await bridge.send(text);
  busy = false;
  if (r.ok) {
    add("bot", r.text); fire("reply");
    if (conv.isOn()) { // conversation: she always answers aloud, in plain words
      window.AuraSpeech?.set({ on: true });
      window.AuraSpeech?.speak(r.text.replace(/[*_#`>|~]|\[|\]\([^)]*\)/g, " ").replace(/\s+/g, " ").slice(0, 600), { force: true });
    } else if (window.AuraSpeech?.isOn()) window.AuraSpeech.speak(r.text.slice(0, 400));
  } else { add("err", r.error); fire("error"); $("login").hidden = !r.needsLogin; }
}
$("form").addEventListener("submit", (e) => {
  e.preventDefault();
  const text = $("input").value.trim();
  if (!text || busy || !human()) return; // a script cannot submit the chat for you
  $("input").value = ""; ask(text);
});

// ── Chat window: draggable by its header, resizable from its corner, remembered ──
const panel = $("panel"), KEY = "auri.panel";
const place = (r) => {
  const w = Math.min(r.width, innerWidth - 8), h = Math.min(r.height, innerHeight - 8);
  const x = Math.max(0, Math.min(r.left, innerWidth - w)), y = Math.max(0, Math.min(r.top, innerHeight - h));
  Object.assign(panel.style, { left: x + "px", top: y + "px", right: "auto", bottom: "auto", width: w + "px", height: h + "px" });
};
const freeze = () => { if (panel.style.right !== "auto") place(panel.getBoundingClientRect()); }; // leave the corner anchoring
const remember = () => { const r = panel.getBoundingClientRect(); if (r.width) localStorage.setItem(KEY, JSON.stringify({ left: r.left, top: r.top, width: r.width, height: r.height })); };
try { const s = JSON.parse(localStorage.getItem(KEY) || "null"); if (s) place(s); } catch { /* first run */ }
panel.addEventListener("pointerdown", freeze, true);
$("panelHead").addEventListener("pointerdown", (e) => {
  if (!e.isTrusted) return;
  const r = panel.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
  const move = (m) => place({ left: m.clientX - dx, top: m.clientY - dy, width: r.width, height: r.height });
  const up = () => { removeEventListener("pointermove", move); removeEventListener("pointerup", up); remember(); };
  addEventListener("pointermove", move); addEventListener("pointerup", up);
});
panel.addEventListener("pointerup", remember); // after a resize from the corner
addEventListener("resize", () => { if (panel.style.right === "auto") place(panel.getBoundingClientRect()); });

// ── Voice conversation ──
const conv = createConversation({
  bridge, setState: (s) => { $("micBtn").className = s === "off" ? "" : s; },
  onText: (text) => { if (!busy && conv.isOn()) ask(text); } // comes from our own recognizer, not from the page
});
$("micBtn").addEventListener("click", async (e) => {
  if (!human(e)) return;
  if (conv.isOn()) { await conv.stop(); add("bot", t("mic.off")); return; }
  const s = await bridge.sttStatus();
  if (!s.engine || !Object.values(s.models).some((m) => m.installed)) { // nothing to listen with yet: take her to the download
    $("panel").hidden = true; $("settings").hidden = false; onSettingsOpen();
    document.querySelector('.tabs button[data-tab="voice"]').click(); $("sttMsg").textContent = t("mic.need"); return;
  }
  $("panel").hidden = false;
  add("bot", (await conv.start()) ? t("mic.on") : t("mic.denied"));
});
async function sttRefresh() {
  const s = await bridge.sttStatus();
  $("sttModel").innerHTML = Object.entries(s.models).map(([k, m]) => `<option value="${k}">${k} (~${m.mb} MB)${m.installed ? " ✓ " + t("mic.installed") : ""}</option>`).join("");
  $("sttInstall").disabled = !s.supported;
}
$("sttInstall").addEventListener("click", async (e) => {
  if (!human(e)) return;
  $("sttInstall").disabled = true;
  const r = await bridge.sttInstall($("sttModel").value);
  $("sttMsg").textContent = r.ok ? t("mic.ready") : r.error;
  sttRefresh();
});
bridge.onSttProgress((what, p) => { $("sttMsg").textContent = `${t("mic.downloading")} ${what} ${Math.round(p * 100)}%`; });

async function startLogin() {
  add("bot", t("m.loginOpen"));
  await bridge.login();
  const timer = setInterval(async () => {
    const s = await bridge.loginStatus();
    if (s.status === "waiting") return;
    clearInterval(timer);
    add(s.status === "captured" ? "bot" : "err", s.message);
    if (s.status === "captured") { $("login").hidden = true; bridge.reset(); }
  }, 1500);
}
$("loginBtn").addEventListener("click", (e) => { if (human(e)) startLogin(); });

// ── Settings window ──
for (const tab of document.querySelectorAll(".tabs button")) tab.addEventListener("click", () => {
  document.querySelectorAll(".tabs button").forEach((b) => b.classList.toggle("on", b === tab));
  document.querySelectorAll("#settings section").forEach((s) => { s.hidden = s.dataset.tab !== tab.dataset.tab; });
});
for (const b of document.querySelectorAll(".corners button")) b.addEventListener("click", () => setCorner(b.dataset.corner));
$("langSelect").addEventListener("change", (e) => { if (human(e)) I.set($("langSelect").value); });

async function onSettingsOpen() {
  sttRefresh();
  $("langSelect").value = I.lang();
  const a = await bridge.autostartGet();
  $("autostart").checked = a.enabled;
  $("autostartNote").textContent = a.dev ? t("g.autostartDev") : "";
  $("reactionsOn").checked = localStorage.getItem("auri.reactions") !== "off";
  const hk = await bridge.hotkeyGet();
  $("hotkey").value = hk;
  $("hotkeyMsg").textContent = hk ? "" : t("m.hotNone");
  const d = await bridge.displaysGet();
  $("displays").innerHTML = "";
  for (const m of d.list) {
    const b = document.createElement("button");
    b.textContent = m.label; b.className = m.id === d.current ? "on" : "";
    b.addEventListener("click", async (e) => { if (human(e)) { await bridge.displaysSet(m.id); onSettingsOpen(); } });
    $("displays").append(b);
  }
  const c = await bridge.contentGet();
  $("repo").value = c.repo; $("ref").value = c.ref;
  $("autoApprove").checked = c.autoApprove; $("autoApprove").disabled = !c.official;
  const gags = (window.AuraAvatar?.antics || []).slice().sort();
  $("gagSelect").innerHTML = gags.map((g) => '<option value="' + g + '">' + g + "</option>").join("");
}
$("autostart").addEventListener("change", async (e) => { if (human(e)) $("autostart").checked = await bridge.autostartSet($("autostart").checked); });
$("reactionsOn").addEventListener("change", () => localStorage.setItem("auri.reactions", $("reactionsOn").checked ? "on" : "off"));
$("autoApprove").addEventListener("change", (e) => { if (human(e)) bridge.contentSetAuto($("autoApprove").checked); });
$("hotkeyBtn").addEventListener("click", async (e) => {
  if (!human(e)) return;
  const ok = await bridge.hotkeySet($("hotkey").value.trim());
  $("hotkeyMsg").textContent = ok ? t("m.hotOk") : t("m.hotBad");
  if (!ok) $("hotkey").value = await bridge.hotkeyGet();
});
$("fnReset").addEventListener("click", async (e) => { if (!human(e)) return; await bridge.reset(); $("log").textContent = ""; $("fnMsg").textContent = t("m.reset"); });
$("fnLogin").addEventListener("click", (e) => { if (!human(e)) return; $("settings").hidden = true; $("panel").hidden = false; startLogin(); });
// A gag plays on the whole screen: close the window first so it is not hidden behind it.
function playGag(name) {
  if (!name || !window.AuraAvatar?.antic) return;
  $("settings").hidden = true;
  // back to the same window (same tab, nothing lost) when the gag is over
  setTimeout(async () => { try { await window.AuraAvatar.antic(name); } finally { setTimeout(() => { $("panel").hidden = true; $("settings").hidden = false; }, 600); } }, 400);
}
$("gagRun").addEventListener("click", () => playGag($("gagSelect").value));
$("gagRandom").addEventListener("click", () => { const l = window.AuraAvatar?.antics || []; playGag(l[Math.floor(Math.random() * l.length)]); });

// Remote content repo (gags + phrases). Main asks you to confirm a new repo and to approve any new gag script.
$("repoBtn").addEventListener("click", async (e) => {
  if (!human(e)) return;
  $("repoMsg").textContent = t("ct.downloading");
  const r = await bridge.contentSet($("repo").value, $("ref").value);
  $("repoMsg").textContent = r.ok ? "" : r.error;
  if (r.ok && r.changed) location.reload();
});

// New remote content downloaded in the background: reload once the chat/settings are closed, so nothing is lost.
let pendingReload = false;
const idle = () => $("panel").hidden && $("settings").hidden;
const reloadIfIdle = () => { if (pendingReload && idle()) location.reload(); };
bridge.onContentUpdated(() => { pendingReload = true; reloadIfIdle(); });
for (const id of ["chatBtn", "gearBtn", "closeSettings"]) $(id).addEventListener("click", () => setTimeout(reloadIfIdle, 0));

I.apply();
