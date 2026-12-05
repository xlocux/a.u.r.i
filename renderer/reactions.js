"use strict";
// Auri comments on the app you switch to. Local lines only: no DeepSeek call per event (keeps the
// account behaving like one human). Rate-limited so she never nags.
(function () {
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const RULES = [
    { re: /^(code|devenv|idea64|pycharm64|rider64|webstorm64|cursor|notepad\+\+|sublime_text)$/i, lines: ["Si programma? Tifo per te.", "Ricordati di fare commit.", "Un bug alla volta."] },
    { re: /^(chrome|msedge|firefox|brave|opera|vivaldi)$/i, lines: ["Occhio alle mille schede aperte.", "Cerchi qualcosa? Chiedi a me!", "Navighi? Non perderti."] },
    { re: /^(discord|telegram|whatsapp|slack|teams|signal)$/i, lines: ["Chiacchiere? Salutami tutti.", "Non dimenticare di rispondere!"] },
    { re: /^(spotify|vlc|musicbee)$/i, lines: ["Bella musica, alza il volume.", "Ottima scelta di playlist."] },
    { re: /^(winword|excel|powerpnt|onenote|acrobat|acrord32)$/i, lines: ["Lavoro serio, eh? Forza.", "Salva ogni tanto!"] },
    { re: /^(windowsterminal|powershell|cmd|wt)$/i, lines: ["Terminale: la mia parte preferita.", "Attento a quel rm."] },
    { re: /^(steam|epicgameslauncher|battle\.net|javaw)$/i, lines: ["Si gioca! Posso guardare?", "Divertiti, ti aspetto qui."] }
  ];
  const IGNORE = /^(electron|auri|explorer|searchhost|shellexperiencehost|lockapp|applicationframehost)$/i;
  const COOLDOWN_MS = 90_000;
  let last = 0;

  window.auri.onFocus(({ proc }) => {
    if (localStorage.getItem("auri.reactions") === "off" || IGNORE.test(proc) || Date.now() - last < COOLDOWN_MS) return;
    const rule = RULES.find((r) => r.re.test(proc));
    if (!rule || Math.random() > 0.6) return;
    last = Date.now();
    window.AuraAvatar?.say(pick(rule.lines), 4500, true);
  });
})();
