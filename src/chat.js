"use strict";
const { store } = require("./settings");
const { t } = require("./i18n");
const { deepSeekChat, ensureDeviceId, resetDeepSeekSession } = require("./deepseek/web");

const PERSONA = "You are Auri, a small holographic companion living on the user's desktop. Answer briefly, warmly and directly, always in the language the user writes in. No long lists unless they are needed.";

let first = true; // persona goes only with the first message: DeepSeek keeps the session context itself
let chain = Promise.resolve(); // one request at a time, like a single human user

// Errors that only a fresh login fixes (expired token, rotated PoW).
const needsLogin = (msg) => /re-run Login|no session token/i.test(msg);

function send(prompt) {
  const run = chain.then(async () => {
    const token = String(store.getAiSettings().deepseekToken || "").trim();
    if (!token) return { ok: false, needsLogin: true, error: t("chat.notConnected") };
    try {
      const text = await deepSeekChat({ prompt: first ? `${PERSONA}\n\n${prompt}` : prompt, token, deviceId: ensureDeviceId(store) });
      first = false;
      return { ok: true, text };
    } catch (e) {
      return { ok: false, needsLogin: needsLogin(e.message), error: e.message };
    }
  });
  chain = run.catch(() => {});
  return run;
}

function reset() { resetDeepSeekSession(); first = true; }

module.exports = { send, reset, needsLogin };
