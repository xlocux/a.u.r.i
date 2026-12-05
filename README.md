# A.U.R.I

A desktop companion for Windows: Auri's head floats on your desktop (tray icon, `Ctrl+Alt+A` opens the chat), talks to DeepSeek,
talks hands-free (🎙, local whisper.cpp speech recognition, opt-in download), reacts to the programs you use, has a character dial up to "psychopathic", gags and a local voice.
English by default, Italian in Settings > General > Language.

```
npm install
npm start          # run from source
npm run build      # Windows installer in dist/ (needs ../auri-content reachable online)
```
- **Chat:** DeepSeek web client with proof-of-work. If the token expires, *Log in to DeepSeek* signs in again.
- **Voice:** Settings > Voice (models are downloaded only when you ask).
- **Gags and phrases:** downloaded from a public repo every 6 hours. Fork `xlocux/auri-content`, edit, and point Auri at your fork
  in Settings > Content. Format: [docs/CONTENT.md](docs/CONTENT.md). **New or changed gag scripts need your approval**, run with no
  network access, and are scanned first: [docs/SECURITY.md](docs/SECURITY.md).
- Avatar, gags and voice derive from A.U.R.A.

`npm test` runs the tests. Your DeepSeek token is stored in `%APPDATA%aurisettings.json`.
