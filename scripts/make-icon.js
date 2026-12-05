"use strict";
// Draws Auri's app icon and writes: build/icon.ico (installer + exe, 16..256 px), assets/icon.png (256) and assets/tray.png (32).
// Run with Electron (it needs a renderer to rasterise the SVG):  npx electron scripts/make-icon.js
const { app, BrowserWindow } = require("electron");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const SVG = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="SIZE" height="SIZE">
  <defs>
    <radialGradient id="bg" cx="50%" cy="38%" r="75%"><stop offset="0" stop-color="#27407f"/><stop offset=".55" stop-color="#121c3d"/><stop offset="1" stop-color="#080d1d"/></radialGradient>
    <radialGradient id="glow" cx="50%" cy="46%" r="50%"><stop offset="0" stop-color="#5ad7ff" stop-opacity=".55"/><stop offset=".6" stop-color="#7a6bff" stop-opacity=".18"/><stop offset="1" stop-color="#7a6bff" stop-opacity="0"/></radialGradient>
    <linearGradient id="hair" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b79bff"/><stop offset="1" stop-color="#6a4cff"/></linearGradient>
    <linearGradient id="face" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9fbff"/><stop offset="1" stop-color="#6fdcff"/></linearGradient>
    <linearGradient id="rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5ad7ff"/><stop offset="1" stop-color="#9d7bff"/></linearGradient>
    <filter id="soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.2"/></filter>
  </defs>
  <rect x="4" y="4" width="248" height="248" rx="58" fill="url(#bg)"/>
  <rect x="4" y="4" width="248" height="248" rx="58" fill="none" stroke="url(#rim)" stroke-width="4" opacity=".85"/>
  <circle cx="128" cy="124" r="112" fill="url(#glow)"/>
  <g transform="translate(128 132) scale(4.5) translate(-32 -23)">
    <path d="M19 18 L13 3 L24 12 L28 -2 L32 11 L36 -2 L40 12 L51 3 L45 18 Z" fill="#9d7bff" opacity=".55" filter="url(#soft)"/>
    <path d="M19 18 L13 3 L24 12 L28 -2 L32 11 L36 -2 L40 12 L51 3 L45 18 Z" fill="none" stroke="#c9b8ff" stroke-width=".7" stroke-linejoin="round" opacity=".9"/>
    <path d="M18 31 Q15 11 32 11 Q49 11 46 31 Q47 40 43 46 Q45 38 43 31 Q45 21 32 19 Q19 21 21 31 Q19 38 21 46 Q17 40 18 31 Z" fill="url(#hair)" stroke="#d9ccff" stroke-width=".6" stroke-linejoin="round"/>
    <ellipse cx="32" cy="29" rx="12.4" ry="15.4" fill="url(#face)" stroke="#e8fcff" stroke-width=".8"/>
    <path d="M19.6 26 Q32 15 44.4 26" fill="none" stroke="#9d7bff" stroke-width=".5" stroke-dasharray="1.6 1.6" opacity=".7"/>
    <ellipse cx="27" cy="30" rx="2.5" ry="2.2" fill="#0a1226"/><ellipse cx="37" cy="30" rx="2.5" ry="2.2" fill="#0a1226"/>
    <circle cx="27.8" cy="29.2" r=".85" fill="#fff"/><circle cx="37.8" cy="29.2" r=".85" fill="#fff"/>
    <ellipse cx="24" cy="35.2" rx="3" ry="1.6" fill="#ff8fc5" opacity=".6"/><ellipse cx="40" cy="35.2" rx="3" ry="1.6" fill="#ff8fc5" opacity=".6"/>
    <path d="M28.6 37.2 Q32 40.2 35.4 37.2" fill="none" stroke="#0a1226" stroke-width="1.1" stroke-linecap="round"/>
  </g>
</svg>`;

// ICO whose images are PNGs (valid since Windows Vista); a width of 256 is stored as 0.
function ico(images) {
  const head = Buffer.alloc(6 + images.length * 16);
  head.writeUInt16LE(1, 2); head.writeUInt16LE(images.length, 4);
  let offset = head.length;
  images.forEach(({ size, png }, i) => {
    const at = 6 + i * 16;
    head.writeUInt8(size === 256 ? 0 : size, at); head.writeUInt8(size === 256 ? 0 : size, at + 1);
    head.writeUInt16LE(1, at + 4); head.writeUInt16LE(32, at + 6);
    head.writeUInt32LE(png.length, at + 8); head.writeUInt32LE(offset, at + 12);
    offset += png.length;
  });
  return Buffer.concat([head, ...images.map((i) => i.png)]);
}

app.whenReady().then(async () => {
  // One big render, then downscaled: tiny offscreen windows are unreliable on Windows.
  const win = new BrowserWindow({ width: 512, height: 512, show: false, frame: false, transparent: true, useContentSize: true, webPreferences: { offscreen: true } });
  const tmp = path.join(os.tmpdir(), "auri-icon.html");
  fs.writeFileSync(tmp, `<html><body style="margin:0;background:transparent;overflow:hidden">${SVG.replace(/SIZE/g, "512")}</body></html>`);
  await win.loadFile(tmp);
  await new Promise((r) => setTimeout(r, 400));
  const big = await win.webContents.capturePage();
  const render = async (size) => big.resize({ width: size, height: size, quality: "best" }).toPNG();
  const root = path.join(__dirname, "..");
  const images = [];
  for (const size of [16, 24, 32, 48, 64, 128, 256]) images.push({ size, png: await render(size) });
  fs.mkdirSync(path.join(root, "build"), { recursive: true });
  fs.mkdirSync(path.join(root, "assets"), { recursive: true });
  fs.writeFileSync(path.join(root, "build", "icon.ico"), ico(images));
  fs.writeFileSync(path.join(root, "assets", "icon.png"), images.at(-1).png);
  fs.writeFileSync(path.join(root, "assets", "tray.png"), images.find((i) => i.size === 32).png);
  fs.writeFileSync(path.join(root, "assets", "auri-icon.svg"), SVG.replace(/SIZE/g, "256"));
  console.log("icone scritte:", images.map((i) => i.size).join(", "));
  app.exit(0);
});
