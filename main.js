"use strict";
const { app, BrowserWindow, Tray, Menu, nativeImage, globalShortcut, ipcMain, screen } = require("electron");
const { store } = require("./src/settings");
const chat = require("./src/chat");
const { watchFocus } = require("./src/focus");
const { startDeepSeekLogin, deepSeekLoginStatus } = require("./src/deepseek/login");
const content = require("./src/content");
const { start: startServer } = require("./src/server");

const CONTENT_REFRESH_MS = 6 * 60 * 60 * 1000;
let win, tray;
let buildMenu = () => {};
// Installed app: plain login item. From source (npm start) Electron must be told which app to open.
const loginOpts = () => (app.isPackaged ? {} : { path: process.execPath, args: [app.getAppPath()] });
const autostartOn = () => app.getLoginItemSettings(loginOpts()).openAtLogin;
const setAutostart = (on) => app.setLoginItemSettings({ openAtLogin: Boolean(on), ...loginOpts() });

if (!app.requestSingleInstanceLock()) app.quit();

// Auri lives on ONE display (tray > Monitor, or Settings); the default is the primary one.
function targetDisplay() {
  const id = store.getAiSettings().displayId;
  return screen.getAllDisplays().find((d) => d.id === id) || screen.getPrimaryDisplay();
}
function fitWindow() { if (win) win.setBounds(targetDisplay().bounds); }
function displayList() {
  const prim = screen.getPrimaryDisplay().id;
  return screen.getAllDisplays().map((d, i) => ({ id: d.id, label: `Monitor ${i + 1} (${d.size.width}×${d.size.height})${d.id === prim ? " – principale" : ""}` }));
}
function setDisplay(id) { store.saveAiSettings({ ...store.getAiSettings(), displayId: id }); fitWindow(); buildMenu(); }

// One transparent, click-through window over the whole screen: Auri's gags, tantrums and roaming
// need the full desktop as their stage. The renderer tells us when the pointer is over something solid.
function createWindow(port) {
  const { x, y, width, height } = targetDisplay().bounds;
  win = new BrowserWindow({
    x, y, width, height,
    frame: false, transparent: true, resizable: false, movable: false, skipTaskbar: true, alwaysOnTop: true, hasShadow: false,
    webPreferences: { preload: require("node:path").join(__dirname, "preload.js"), contextIsolation: true, sandbox: true, autoplayPolicy: "no-user-gesture-required" }
  });
  win.setAlwaysOnTop(true, "screen-saver");
  win.setIgnoreMouseEvents(true, { forward: true });
  win.loadURL(`http://127.0.0.1:${port}/`);
}

const DEFAULT_HOTKEY = "Control+Alt+A";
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
  tray = new Tray(nativeImage.createFromPath(require("node:path").join(__dirname, "assets", "tray.png")));
  tray.setToolTip("Auri");
  tray.on("click", toggle);
  const corner = (label, id) => ({ label, click: () => win.webContents.send("ui:corner", id) });
  buildMenu = () => tray.setContextMenu(Menu.buildFromTemplate([
    { label: "Chat", click: toggle },
    { label: "Impostazioni", click: () => { win.show(); win.webContents.send("ui:settings"); } },
    { label: "Mostra / nascondi Auri", click: () => (win.isVisible() ? win.hide() : win.show()) },
    { label: "Sposta Auri", submenu: [corner("In basso a destra", "br"), corner("In basso a sinistra", "bl"), corner("In alto a destra", "tr"), corner("In alto a sinistra", "tl")] },
    { label: "Monitor", submenu: displayList().map((d) => ({ label: d.label, type: "radio", checked: d.id === targetDisplay().id, click: () => setDisplay(d.id) })) },
    { label: "Login DeepSeek", click: () => startDeepSeekLogin(store) },
    { label: "Nuova conversazione", click: () => chat.reset() },
    { label: "Avvia con Windows", type: "checkbox", checked: autostartOn(), click: (i) => setAutostart(i.checked) },
    { type: "separator" },
    { label: "Esci", click: () => app.quit() }
  ]));
  buildMenu();
}

app.whenReady().then(async () => {
  content.ensureSeed();
  await Promise.race([content.sync(), new Promise((r) => setTimeout(r, 7000))]); // cache is used if offline
  createWindow(await startServer());
  createTray();
  for (const ev of ["display-added", "display-removed", "display-metrics-changed"]) screen.on(ev, () => { fitWindow(); buildMenu(); });
  ipcMain.handle("displays:get", () => ({ list: displayList(), current: targetDisplay().id }));
  ipcMain.handle("displays:set", (_e, id) => setDisplay(Number(id)));
  if (app.isPackaged && !store.getAiSettings().autostartSet) {
    setAutostart(true); // first run of the installed app: on by default, switchable in Settings
    store.saveAiSettings({ ...store.getAiSettings(), autostartSet: true });
  }
  // Refresh the remote content every few hours; the page reloads (when idle) if something changed.
  setInterval(async () => { const r = await content.sync(); if (r.changed) win.webContents.send("content:updated"); }, CONTENT_REFRESH_MS).unref();
  const stopFocus = watchFocus((f) => win.webContents.send("desktop:focus", f));
  app.on("will-quit", stopFocus);
  registerHotkey(store.getAiSettings().hotkey || DEFAULT_HOTKEY);
  ipcMain.handle("hotkey:get", () => hotkey);
  ipcMain.handle("hotkey:set", (_e, acc) => registerHotkey(String(acc || "").trim()));
  ipcMain.handle("autostart:get", () => ({ available: true, enabled: autostartOn(), dev: !app.isPackaged }));
  ipcMain.handle("autostart:set", (_e, on) => { setAutostart(on); buildMenu(); return autostartOn(); });
  ipcMain.handle("chat:send", (_e, prompt) => chat.send(String(prompt || "").trim()));
  ipcMain.handle("chat:reset", () => chat.reset());
  ipcMain.handle("login:start", () => startDeepSeekLogin(store));
  ipcMain.handle("login:status", () => deepSeekLoginStatus());
  ipcMain.handle("content:get", () => { const s = store.getAiSettings(); return { repo: s.contentRepo ?? "xlocux/auri-content", ref: s.contentRef || "main" }; });
  ipcMain.handle("content:set", async (_e, repo, ref) => {
    store.saveAiSettings({ ...store.getAiSettings(), contentRepo: String(repo || "").trim(), contentRef: String(ref || "main").trim() });
    return content.sync();
  });
  ipcMain.on("ui:hit", (_e, hit) => win.setIgnoreMouseEvents(!hit, { forward: true }));
});
app.on("second-instance", () => { win?.show(); });
app.on("window-all-closed", () => {}); // lives in the tray
app.on("will-quit", () => globalShortcut.unregisterAll());
