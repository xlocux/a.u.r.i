# A.U.R.I

Compagna desktop per Windows: la testa di Auri fluttua sul desktop (tray, `Ctrl+Alt+A` per la chat), parla con DeepSeek,
reagisce ai programmi che usi, ha un carattere regolabile fino a "psicopatica", gag e voce locale.

```
npm install
npm start
```
- **Chat:** client web di DeepSeek con proof-of-work. Se il token scade, il pulsante *Login DeepSeek* rifà il login.
- **Voce:** ingranaggio > Voce (scarica i modelli solo se lo chiedi).
- **Gag e frasi extra:** scaricate da un repo pubblico ogni 6 ore. Fai il fork di `xlocux/a.u.r.i-content` e cambia repo
  dalle impostazioni; formato in [docs/CONTENT.md](docs/CONTENT.md).
- Avatar, gag e voce derivano da A.U.R.A.

`npm test` per i test. Il token DeepSeek sta in `%APPDATA%\auri\settings.json`.
