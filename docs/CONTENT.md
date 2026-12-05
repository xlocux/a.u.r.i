# Repo contenuti extra di Auri

Un repo GitHub pubblico con questa struttura (GitHub: `utente/repo`; GitLab: `gitlab:gruppo/repo`; configurato in Impostazioni > "Repo contenuti extra"):

```
manifest.json
quotes.json
gags/<nome>.js
```

`manifest.json`
```json
{ "schema": 1, "disabled": [], "quotes": "quotes.json",
  "packs": [ { "id": "mio-pack", "file": "mio-pack.js", "since": "1.0.0", "title": "Il mio pack", "gags": ["nomegag"] } ] }
```
`quotes.json` (solo stringhe, max 300 caratteri l'una)
```json
{ "pools": { "hello": ["Ciao!"] }, "rude": { "hello": ["Ehi, {n}."] } }
```
Un pack è uno script che chiama `window.AuraAvatar.registerAntic("nomegag", async (s) => { ... })`; vedi `renderer/gags/` per esempi.

**Sicurezza:** i pack sono JavaScript eseguito nella finestra di Auri. Usa solo repo tuoi o fidati, con un tag o commit come "ref".
Percorsi ammessi: solo `.js`/`.json`, senza `..`. Offline Auri usa l'ultima copia scaricata.

## Aggiornamenti dopo la versione 0.1
- `quotes` nel manifest può essere un file solo o uno per lingua: `"quotes": { "en": "quotes.json", "it": "quotes.it.json" }`. Auri carica prima l'inglese e poi la lingua scelta, che sostituisce i gruppi che definisce.
- `quotes*.json` può avere anche `"nicks": ["…"]`: i soprannomi usati nelle frasi "rude" (`{n}`), in quella lingua.
- Una gag nuova o modificata non parte finché l'utente non la approva: vedi [SECURITY.md](SECURITY.md). I pack non devono usare rete, `eval`, storage, navigazione né il ponte di Auri: `node check.js` nel repo contenuti lo verifica.
