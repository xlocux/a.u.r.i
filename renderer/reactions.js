"use strict";
// Auri comments on the app you switch to. Local lines only: no DeepSeek call per event (keeps the
// account behaving like one human). Rate-limited so she never nags.
(function () {
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const LINES = {
    en: {
      code: ["Coding? I'm rooting for you.", "Remember to commit.", "One bug at a time."],
      browser: ["Mind all those open tabs.", "Looking something up? Ask me!", "Browsing? Don't get lost."],
      chat: ["Chatting? Say hi from me.", "Don't forget to reply!"],
      music: ["Nice tune, turn it up.", "Great playlist choice."],
      office: ["Serious work, huh? Go for it.", "Save once in a while!"],
      terminal: ["The terminal: my favorite place.", "Careful with that rm."],
      games: ["Gaming! Can I watch?", "Have fun, I'll be here."]
    },
    it: {
      code: ["Si programma? Tifo per te.", "Ricordati di fare commit.", "Un bug alla volta."],
      browser: ["Occhio alle mille schede aperte.", "Cerchi qualcosa? Chiedi a me!", "Navighi? Non perderti."],
      chat: ["Chiacchiere? Salutami tutti.", "Non dimenticare di rispondere!"],
      music: ["Bella musica, alza il volume.", "Ottima scelta di playlist."],
      office: ["Lavoro serio, eh? Forza.", "Salva ogni tanto!"],
      terminal: ["Terminale: la mia parte preferita.", "Attento a quel rm."],
      games: ["Si gioca! Posso guardare?", "Divertiti, ti aspetto qui."]
    }
  };
  const RULES = [
    { re: /^(code|devenv|idea64|pycharm64|rider64|webstorm64|cursor|notepad\+\+|sublime_text)$/i, key: "code" },
    { re: /^(chrome|msedge|firefox|brave|opera|vivaldi)$/i, key: "browser" },
    { re: /^(discord|telegram|whatsapp|slack|teams|signal)$/i, key: "chat" },
    { re: /^(spotify|vlc|musicbee)$/i, key: "music" },
    { re: /^(winword|excel|powerpnt|onenote|acrobat|acrord32)$/i, key: "office" },
    { re: /^(windowsterminal|powershell|cmd|wt)$/i, key: "terminal" },
    { re: /^(steam|epicgameslauncher|battle\.net|javaw)$/i, key: "games" }
  ];
  const IGNORE = /^(electron|auri|explorer|searchhost|shellexperiencehost|lockapp|applicationframehost)$/i;
  const COOLDOWN_MS = 90_000;
  let last = 0;

  // Auri's app.js forwards the focus changes as an event: this script has no access to the bridge.
  window.addEventListener("auri:focus", (e) => {
    const { proc } = e.detail || {};
    if (localStorage.getItem("auri.reactions") === "off" || IGNORE.test(proc) || Date.now() - last < COOLDOWN_MS) return;
    const rule = RULES.find((r) => r.re.test(proc));
    if (!rule || Math.random() > 0.6) return;
    last = Date.now();
    const lang = window.AuriI18n ? window.AuriI18n.lang() : "en";
    window.AuraAvatar?.say(pick(LINES[lang][rule.key]), 4500, true);
  });
})();
