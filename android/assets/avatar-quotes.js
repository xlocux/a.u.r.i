"use strict";

// Aura's voice. The quotes come from the user's quotes.txt and are tied to specific situations (an event, a
// finished stage, a gag...) rather than picked at random. Each pool is a shuffled "bag" (no repeats until every
// line has been used) and a global cooldown keeps her from talking too much. Section and gag lines are original.
(function initAvatarQuotes() {
  // Phrases live in the auri-content repo (pools + rude); AuraQuotes.extend() fills these at startup.
  const POOLS = {};


  // ── Psychopathic level: rude, sarcastic, and she gives you random nicknames ──
  // Nicknames are assembled from word sets with a few templates (never the same one twice in a row).
  const NICK_ADJ = ["sleep-deprived", "unpatched", "legacy", "clueless", "caffeinated", "half-compiled", "deprecated", "segfaulting", "overconfident", "copy-pasting", "unindexed", "root-happy", "tab-hoarding", "bug-breeding", "cache-less", "lukewarm"];
  const NICK_NOUN = ["script kiddie", "null pointer", "dumpster fire", "off-by-one", "goblin", "potato", "rubber duck", "wannabe hacker", "meatbag", "carbon unit", "regex victim", "stack overflow", "noob", "keyboard warrior", "git blame", "legacy bug"];
  const NICK_TITLE = ["Sir", "Master", "Doctor", "Captain", "Your Majesty", "Grandmaster", "Intern"];
  const NICK_TEMPLATES = [
    () => pickOf(NICK_ADJ) + " " + pickOf(NICK_NOUN),
    () => pickOf(NICK_NOUN),
    () => pickOf(NICK_TITLE) + " " + pickOf(NICK_ADJ) + " " + pickOf(NICK_NOUN),
    () => pickOf(NICK_ADJ) + " " + pickOf(NICK_NOUN) + " of " + pickOf(["doom", "the cache", "Stack Overflow", "the sandbox", "zero-days", "bad ideas"])
  ];
  const pickOf = (list) => list[Math.floor(Math.random() * list.length)];
  let lastNick = "";
  function nick() {
    if (customNicks && customNicks.length) { let c; do { c = pickOf(customNicks); } while (c === lastNick && customNicks.length > 1); lastNick = c; return c; }
    let n;
    do { n = NICK_TEMPLATES[Math.floor(Math.random() * NICK_TEMPLATES.length)](); } while (n === lastNick);
    lastNick = n;
    return n;
  }
  // Rude variants by situation. {n} is replaced by a fresh nickname. Insults aimed at you, never at anyone else.
  const RUDE = {};
  // At level 4 roughly two lines in three come from the rude pool (when one exists for that situation).
  function rude(key) {
    const pool = RUDE[key];
    if (!pool) return null;
    return pickOf(pool).replace(/{n}/g, nick());
  }

  const bags = new Map();
  let lastQuoteAt = 0;
  const COOLDOWN_MS = 25000;

  function draw(key) {
    const pool = POOLS[key];
    if (!pool || !pool.length) return null;
    let bag = bags.get(key);
    if (!bag || !bag.length) {
      bag = pool.slice().sort(() => Math.random() - 0.5);
      bags.set(key, bag);
    }
    return bag.pop();
  }

  // get(key): the next line of that pool, or null when she spoke too recently (unless force: true).
  function get(key, { force = false } = {}) {
    const now = Date.now();
    const cooldown = Number(document.documentElement.dataset.avatarVoice) >= 4 ? 5000 : COOLDOWN_MS;
    if (!force && now - lastQuoteAt < cooldown) return null;
    const wild = Number(document.documentElement.dataset.avatarVoice) >= 4;
    const line = (wild && Math.random() < 0.7 && rude(key)) || draw(key);
    if (line) lastQuoteAt = now;
    return line;
  }

  // Remote phrases: plain strings only (validated again in the main process), merged into the pools. replace: true swaps a
  // pool for the language file's version instead of adding to it; nicks replaces the built-in (English) nickname generator.
  let customNicks = null;
  function extend({ pools = {}, rude: rudePools = {}, nicks } = {}, { replace = false } = {}) {
    const merge = (target, src) => {
      for (const [k, v] of Object.entries(src)) {
        if (!Array.isArray(v)) continue;
        const lines = v.filter((s) => typeof s === "string" && s.length < 300);
        target[k] = replace ? lines : (target[k] || []).concat(lines);
      }
    };
    merge(POOLS, pools); merge(RUDE, rudePools); bags.clear();
    if (Array.isArray(nicks) && nicks.length) customNicks = nicks.filter((s) => typeof s === "string" && s.length < 60);
  }

  window.AuraQuotes = { get, nick, rude, extend, has: (key) => Boolean(POOLS[key] || RUDE[key]) };
})();
