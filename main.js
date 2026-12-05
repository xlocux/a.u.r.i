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

if (!app.requestSingleInstanceLock()) app.quit();

// One transparent, click-through window over the whole screen: Auri's gags, tantrums and roaming
// need the full desktop as their stage. The renderer tells us when the pointer is over something solid.
function createWindow(port) {
  const { x, y, width, height } = screen.getPrimaryDisplay().bounds;
  win = new BrowserWindow({
    x, y, width, height,
    frame: false, transparent: true, resizable: false, movable: false, skipTaskbar: true, alwaysOnTop: true, hasShadow: false,
    webPreferences: { preload: require("node:path").join(__dirname, "preload.js"), contextIsolation: true, sandbox: true, autoplayPolicy: "no-user-gesture-required" }
  });
  win.setAlwaysOnTop(true, "screen-saver");
  win.setIgnoreMouseEvents(true, { forward: true });
  win.loadURL(`http://127.0.0.1:${port}/`);
}

function toggle() {
  win.show();
  win.webContents.send("ui:toggle");
}

function createTray() {
  // 16x16 cyan dot, drawn in code to avoid shipping an icon file.
  const size = 16, buf = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    if (Math.hypot(x - 7.5, y - 7.5) <= 7) buf.set([0xff, 0xd7, 0x5a, 0xff], (y * size + x) * 4); // BGRA
  }
  tray = new Tray(nativeImage.createFromBitmap(buf, { width: size, height: size }));
  tray.setToolTip("Auri");
  tray.on("click", toggle);
  const corner = (label, id) => ({ label, click: () => win.webContents.send("ui:corner", id) });
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: "Chat (Ctrl+Alt+A)", click: toggle },
    { label: "Mostra / nascondi Auri", click: () => (win.isVisible() ? win.hide() : win.show()) },
    { label: "Sposta Auri", submenu: [corner("In basso a destra", "br"), corner("In basso a sinistra", "bl"), corner("In alto a destra", "tr"), corner("In alto a sinistra", "tl")] },
    { label: "Login DeepSeek", click: () => startDeepSeekLogin(store) },
    { label: "Nuova conversazione", click: () => chat.reset() },
    { label: "Avvia con Windows", type: "checkbox", enabled: app.isPackaged, checked: app.getLoginItemSettings().openAtLogin, click: (i) => app.setLoginItemSettings({ openAtLogin: i.checked }) },
    { type: "separator" },
    { label: "Esci", click: () => app.quit() }
  ]));
}

app.whenReady().then(async () => {
  content.ensureSeed();
  await Promise.race([content.sync(), new Promise((r) => setTimeout(r, 7000))]); // cache is used if offline
  createWindow(await startServer());
  createTray();
  if (app.isPackaged && !store.getAiSettings().autostartSet) {
    app.setLoginItemSettings({ openAtLogin: true });
    store.saveAiSettings({ ...store.getAiSettings(), autostartSet: true });
  }
  // Refresh the remote content every few hours; the page reloads (when idle) if something changed.
  setInterval(async () => { const r = await content.sync(); if (r.changed) win.webContents.send("content:updated"); }, CONTENT_REFRESH_MS).unref();
  const stopFocus = watchFocus((f) => win.webContents.send("desktop:focus", f));
  app.on("will-quit", stopFocus);
  globalShortcut.register("Control+Alt+A", toggle);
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
