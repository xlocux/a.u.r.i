"use strict";
const test = require("node:test");
const assert = require("node:assert");
const os = require("node:os");
const path = require("node:path");

process.env.AURI_DATA = path.join(os.tmpdir(), `auri-test-${process.pid}`);
const chat = require("../src/chat");

test("senza token chiede il login", async () => {
  const r = await chat.send("ciao");
  assert.equal(r.ok, false);
  assert.equal(r.needsLogin, true);
});

test("needsLogin riconosce token scaduto, non un 500", () => {
  assert.ok(chat.needsLogin("DeepSeek session token is invalid or expired — re-run Login to DeepSeek."));
  assert.ok(!chat.needsLogin("HTTP 500"));
});

test("il wasm PoW incluso risolve il vettore noto", () => {
  const { loadWasm } = require("../src/deepseek/pow");
  const h = loadWasm().hash("735d40e5adb8d0d03a1c_1792917239407_47450");
  assert.equal(h, "957f078efa8c32b4675cb75e4f80e8b9a5aecbedc0ff07cf5637c6e75f819e48");
});
