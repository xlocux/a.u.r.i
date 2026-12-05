"use strict";
const { app, BrowserWindow, Tray, Menu, nativeImage, globalShortcut, ipcMain, screen, dialog, shell } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const { store } = require("./src/settings");
const { t } = require("./src/i18n");
const chat = require("./src/chat");
const { watchFocus } = require("./src/focus");
const { startDeepSeekLogin, deepSeekLoginStatus } = require("./src/deepseek/login");
const content = require("./src/content");
const stt = require("./src/stt");
const { start: startServer } = require("./src/server");

const CONTENT_REFRESH_MS = 6 * 60 * 60 * 1000;
let win, tray, origin = "";
let micArmed = false; // the microphone is reachable only while a voice conversation is on (set from our page, by a real click)
let buildMenu = () => {};
// Installed app: plain login item. From source (npm start) Electron must be told which app to open.
const loginOpts = () => (app.isPackaged ? {} : { path: process.execPath, args: [app.getAppPath()] });
const autostartOn = () => app.getLoginItemSettings(loginOpts()).openAtLogin;
const setAutostart = (on) => app.setLoginItemSettings({ openAtLogin: Boolean(on), ...loginOpts() });

if (!app.requestSingleInstanceLock()) app.quit();

// ── Safety barriers enforced HERE, in the main process, where gag scripts running in the page cannot reach ──
//  1. the page can only talk to our own local server (no other host, no WebRTC), whatever the page's code does
//  2. no browser permissions, no popups, no navigation away from our page, no webviews
//  3. IPC from the page is accepted only from our own main frame
function lockDown(wc) {
  const ses = wc.session;
  ses.webRequest.onBeforeRequest((d, cb) => {
    const u = d.url;
    cb({ cancel: !(u.startsWith(origin + "/") || u.startsWith("data:") || u.startsWith("blob:") || u.startsWith("devtools:")) });
  });
  const mic = (perm, url) => perm === "media" && micArmed && String(url).startsWith(origin + "/");
  ses.setPermissionRequestHandler((_wc, perm, cb, d) => cb(mic(perm, d.requestingUrl)));
  ses.setPermissionCheckHandler((_wc, perm, url) => mic(perm, url));
  wc.setWindowOpenHandler(() => ({ action: "deny" }));
  const stay = (e, url) => { if (!url.startsWith(origin + "/")) e.preventDefault(); };
  wc.on("will-navigate", stay);
  wc.on("will-redirect", stay);
}
app.on("web-contents-created", (_e, wc) => wc.on("will-attach-webview", (e) => e.preventDefault()));

const fromOurPage = (e) => Boolean(win) && e.senderFrame === win.webContents.mainFrame && e.senderFrame.url.startsWith(origin + "/");
const handle = (ch, fn) => ipcMain.handle(ch, (e, ...a) => { if (!fromOurPage(e)) throw new Error("untrusted sender"); return fn(e, ...a); });
const listen = (ch, fn) => ipcMain.on(ch, (e, ...a) => { if (fromOurPage(e)) fn(e, ...a); });

// Auri lives on ONE display (tray > Monitor, or Settings); the default is the primary one.
function targetDisplay() {
  const id = store.getAiSettings().displayId;
  return screen.getAllDisplays().find((d) => d.id === id) || screen.getPrimaryDisplay();
}
function fitWindow() { if (win) win.setBounds(targetDisplay().workArea); }
function displayList() {
  const prim = screen.getPrimaryDisplay().id;
  return screen.getAllDisplays().map((d, i) => ({ id: d.id, label: t("mon.label", { n: i + 1, w: d.size.width, h: d.size.height }) + (d.id === prim ? t("mon.primary") : "") }));
}
function setDisplay(id) { store.saveAiSettings({ ...store.getAiSettings(), displayId: id }); fitWindow(); buildMenu(); }

// One transparent, click-through window over the whole screen: Auri's gags, tantrums and roaming
// need the full desktop as their stage. The renderer tells us when the pointer is over something solid.
function createWindow(port) {
  origin = `http://127.0.0.1:${port}`;
  const { x, y, width, height } = targetDisplay().workArea;
  win = new BrowserWindow({
    x, y, width, height,
    frame: false, transparent: true, resizable: false, movable: false, skipTaskbar: true, alwaysOnTop: true, hasShadow: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"), contextIsolation: true, sandbox: true, nodeIntegration: false,
      autoplayPolicy: "no-user-gesture-required", webRTCIPHandlingPolicy: "disable_non_proxied_udp",
      devTools: !app.isPackaged, spellcheck: false, webSecurity: true, allowRunningInsecureContent: false
    }
  });
  lockDown(win.webContents);
  win.setAlwaysOnTop(true, "screen-saver");
  win.setIgnoreMouseEvents(true, { forward: true });
  win.loadURL(`${origin}/`);
}

const DEFAULT_HOTKEY = "Control+Alt+A";
const QUIT_HOTKEY = "Control+Alt+Shift+Q";

// The installer lets you pick a language and leaves it in install-lang; it becomes the UI language once. Gag and anime
// lines do not depend on it.
function applyInstallerLang() {
  const f = path.join(require("./src/paths").dataDir(), "install-lang");
  if (!fs.existsSync(f)) return;
  const lang = fs.readFileSync(f, "utf8").trim() === "it" ? "it" : "en";
  fs.rmSync(f, { force: true });
  store.saveAiSettings({ ...store.getAiSettings(), lang }); buildMenu();
  win.webContents.executeJavaScript(`localStorage.getItem("auri.lang") === null && (localStorage.setItem("auri.lang", "${lang}"), location.reload())`).catch(() => {});
}
let hotkey = "";
// Returns false (and keeps the old shortcut) when the accelerator is invalid or taken by another program.
function registerHotkey(acc) {
  if (!acc) return false;
  const old = hotkey;
  if (old) globalShortcut.unregister(old);
  let ok = false;
  try { ok = globalShortcut.register(acc, toggle); } catch { ok = false; }
  if (ok) { hotkey = acc; store.saveAiSettings({ ...store.getAiSettings(), hotkey: acc }); return true; }
  if (old) globalShortcut.register(old, toggle);
  return false;
}

function toggle() {
  win.show();
  win.webContents.send("ui:toggle");
}

function createTray() {
  tray = new Tray(nativeImage.createFromPath(path.join(__dirname, "assets", "tray.png")));
  tray.setToolTip("Auri");
  tray.on("click", toggle);
  const corner = (id) => ({ label: t(`tray.${id}`), click: () => win.webContents.send("ui:corner", id) });
  buildMenu = () => tray.setContextMenu(Menu.buildFromTemplate([
    { label: t("tray.chat"), click: toggle },
    { label: t("tray.settings"), click: () => { win.show(); win.webContents.send("ui:settings"); } },
    { label: t("tray.showhide"), click: () => (win.isVisible() ? win.hide() : win.show()) },
    { label: t("tray.move"), submenu: ["br", "bl", "tr", "tl"].map(corner) },
    { label: t("tray.monitor"), submenu: displayList().map((d) => ({ label: d.label, type: "radio", checked: d.id === targetDisplay().id, click: () => setDisplay(d.id) })) },
    { label: t("tray.login"), click: () => startDeepSeekLogin(store) },
    { label: t("tray.newconv"), click: () => chat.reset() },
    { label: t("tray.autostart"), type: "checkbox", checked: autostartOn(), click: (i) => setAutostart(i.checked) },
    { type: "separator" },
    { label: t("tray.quit"), click: () => app.quit() }
  ]));
  buildMenu();
}

// ── Remote content: sync, and ask before any new or changed gag script goes live ──
const repoUrl = (repo, ref) => (repo.startsWith("gitlab:") ? `https://gitlab.com/${repo.slice(7)}/-/tree/${ref}` : `https://github.com/${repo}/tree/${ref}`);
let declined = ""; // fingerprint of the set the user said "not now" to, so we do not nag until it changes

async function reviewPending(r) {
  const fp = r.pending.map((p) => `${p.file}:${p.bytes}`).join(",");
  if (fp === declined) return;
  const list = r.pending.map((p) => `• ${p.file} (${t(`approve.${p.status}`)}, ${p.bytes} B)`).join("\n");
  for (;;) {
    const { response } = await dialog.showMessageBox({
      type: "warning", title: "Auri", message: t("approve.title") + "\n" + t("approve.msg", { repo: r.repo, ref: r.ref }),
      detail: t("approve.detail", { list }), buttons: [t("approve.review"), t("approve.yes"), t("approve.no")], defaultId: 2, cancelId: 2, noLink: true
    });
    if (response === 0) { shell.openExternal(repoUrl(r.repo, r.ref)); continue; } // https URL built from validated repo/ref
    if (response === 1) {
      const res = content.approvePending();
      if (res.ok && res.changed) win?.webContents.send("content:updated");
    } else declined = fp;
    return;
  }
}

async function syncAndReview() {
  const r = await content.sync();
  if (r.pending?.length) await reviewPending(r);
  else if (r.changed) win?.webContents.send("content:updated");
  return r;
}

// The installer carries the voice engines (resources/bundle/{voice,stt}): put them in the data folder on first run.
async function ensureBundle() {
  const src = path.join(process.resourcesPath, "bundle");
  const dest = require("./src/paths").dataDir();
  for (const part of ["voice", "stt"]) {
    const from = path.join(src, part), to = path.join(dest, part);
    if (app.isPackaged && fs.existsSync(from) && !fs.existsSync(to)) { try { await fs.promises.cp(from, to, { recursive: true }); } catch { fs.rmSync(to, { recursive: true, force: true }); } }
  }
}

app.whenReady().then(async () => {
  await ensureBundle();
  content.ensureSeed();
  await Promise.race([syncAndReview(), new Promise((r) => setTimeout(r, 7000))]); // cache is used if offline
  createWindow(await startServer());
  createTray();
  for (const ev of ["display-added", "display-removed", "display-metrics-changed"]) screen.on(ev, () => { fitWindow(); buildMenu(); });
  handle("displays:get", () => ({ list: displayList(), current: targetDisplay().id }));
  handle("displays:set", (_e, id) => setDisplay(Number(id)));
  handle("lang:set", (_e, lang) => { store.saveAiSettings({ ...store.getAiSettings(), lang: lang === "it" ? "it" : "en" }); buildMenu(); });
  if (app.isPackaged && !store.getAiSettings().autostartSet) {
    setAutostart(true); // first run of the installed app: on by default, switchable in Settings
    store.saveAiSettings({ ...store.getAiSettings(), autostartSet: true });
  }
  // Refresh the remote content every few hours; the page reloads (when idle) if something changed.
  setInterval(syncAndReview, CONTENT_REFRESH_MS).unref();
  const stopFocus = watchFocus((f) => win.webContents.send("desktop:focus", f));
  app.on("will-quit", stopFocus);
  registerHotkey(store.getAiSettings().hotkey || DEFAULT_HOTKEY);
  globalShortcut.register(QUIT_HOTKEY, () => app.quit()); // fixed: always a way out, whatever Auri is doing on screen
  applyInstallerLang();
  handle("hotkey:get", () => hotkey);
  handle("hotkey:set", (_e, acc) => registerHotkey(String(acc || "").trim().slice(0, 60)));
  handle("autostart:get", () => ({ available: true, enabled: autostartOn(), dev: !app.isPackaged }));
  handle("autostart:set", (_e, on) => { setAutostart(on); buildMenu(); return autostartOn(); });
  handle("chat:send", (_e, prompt) => chat.send(String(prompt || "").trim().slice(0, 4000)));
  handle("chat:reset", () => chat.reset());
  handle("login:start", () => startDeepSeekLogin(store));
  handle("login:status", () => deepSeekLoginStatus());
  handle("content:get", () => {
    const s = store.getAiSettings();
    const repo = s.contentRepo ?? content.DEFAULT_REPO;
    return { repo, ref: s.contentRef || "main", official: repo === content.DEFAULT_REPO, autoApprove: s.autoApproveOfficial === true };
  });
  handle("content:setAuto", (_e, on) => { store.saveAiSettings({ ...store.getAiSettings(), autoApproveOfficial: Boolean(on) }); });
  handle("content:set", async (_e, repo, ref) => {
    repo = String(repo || "").trim(); ref = String(ref || "main").trim();
    const s = store.getAiSettings();
    if (repo !== (s.contentRepo ?? content.DEFAULT_REPO) || ref !== (s.contentRef || "main")) {
      const { response } = await dialog.showMessageBox({ type: "question", title: "Auri", message: t("repo.title"), detail: t("repo.msg", { repo: repo || "—", ref }) + "\n\n" + t("repo.detail"), buttons: [t("repo.no"), t("repo.yes")], defaultId: 0, cancelId: 0, noLink: true });
      if (response !== 1) return { ok: false, error: t("repo.cancelled") };
      store.saveAiSettings({ ...s, contentRepo: repo, contentRef: ref });
    }
    declined = "";
    return syncAndReview();
  });
  // Voice conversation: local whisper.cpp (src/stt.js). Installing downloads an engine and a model: ask first.
  handle("stt:status", () => stt.status());
  handle("stt:install", async (_e, model) => {
    const m = stt.MODELS[model];
    if (!m) return { ok: false, error: "unknown model" };
    const { response } = await dialog.showMessageBox({ type: "question", title: "Auri", message: t("stt.title"), detail: t("stt.msg", { mb: m.mb }), buttons: [t("stt.no"), t("stt.yes")], defaultId: 0, cancelId: 0, noLink: true });
    if (response !== 1) return { ok: false, error: t("repo.cancelled") };
    return stt.install(model, (what, p) => win?.webContents.send("stt:progress", what, p));
  });
  handle("stt:mic", (_e, on) => { micArmed = Boolean(on); });
  handle("stt:transcribe", (_e, pcm) => stt.transcribe(pcm, store.getAiSettings().lang));
  listen("ui:hit", (_e, hit) => win.setIgnoreMouseEvents(!hit, { forward: true }));
});
app.on("second-instance", () => { win?.show(); });
app.on("window-all-closed", () => {}); // lives in the tray
app.on("will-quit", () => globalShortcut.unregisterAll());
