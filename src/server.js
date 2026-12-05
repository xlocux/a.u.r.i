"use strict";
// Loopback-only server: serves the renderer and the voice API from one origin, so the original
// avatar code (fetch("/api/voice/...")) runs unchanged.
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { sendFile, sendJson, contentType } = require("./http-utils");
const { contentDir } = require("./content");
const voiceRoutes = require("./voice/routes");

const ROOT = path.join(__dirname, "..", "renderer");

function start() {
  return new Promise((resolve) => {
    const server = http.createServer(async (req, res) => {
      const port = server.address().port;
      // DNS-rebinding guard: only our own origin may talk to us.
      if (req.headers.host !== `127.0.0.1:${port}`) { res.writeHead(403); return res.end(); }
      const url = new URL(req.url, "http://x");
      const route = voiceRoutes.find((r) => r.method === req.method && r.path === url.pathname);
      try {
        if (route) return await route.handler({ request: req, response: res });
        const remote = url.pathname.startsWith("/remote/");
        const base = remote ? contentDir() : ROOT;
        const rel = remote ? url.pathname.slice("/remote".length) : url.pathname === "/" ? "/index.html" : url.pathname;
        const file = path.join(base, path.normalize(decodeURIComponent(rel)));
        if (!file.startsWith(base + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); return res.end(); }
        sendFile(res, file, { "Cache-Control": "no-cache" });
      } catch (e) {
        if (!res.headersSent) sendJson(res, { error: e.message }, e.statusCode || 500);
      }
    });
    server.listen(0, "127.0.0.1", () => resolve(server.address().port));
  });
}

module.exports = { start };
