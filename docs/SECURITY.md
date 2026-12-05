# Sicurezza: gag e frasi scaricate

Le **frasi** sono solo testo (JSON, stringhe fino a 300 caratteri): non possono fare nulla.
Le **gag** sono script JavaScript che girano nella finestra di Auri: per questo ci sono più barriere, messe nel processo principale di Electron, dove uno script della pagina non arriva.

| Barriera | Cosa impedisce |
|---|---|
| **Rete bloccata** (`webRequest` in `main.js`) | la pagina può parlare solo col server locale di Auri: nessun `fetch`, immagine, script, WebSocket o WebRTC verso l'esterno. Niente esfiltrazione. |
| **CSP** (`src/server.js`) | niente `eval`, `new Function`, script inline o remoti, frame, form, oggetti. |
| **Navigazione e permessi** | niente popup, niente uscita dalla pagina, niente appunti/fotocamera/posizione; il microfono solo per la nostra pagina e solo mentre la conversazione vocale è accesa (clic reale), il riconoscimento è locale (whisper.cpp scaricato su richiesta, SHA-256 fissato), niente webview. |
| **Ponte `window.auri` a uso singolo** (`preload.js`) | lo prende solo `app.js` (modulo, caricato prima di ogni gag); chi arriva dopo ottiene `null`. Il processo principale accetta IPC solo dal frame principale della pagina di Auri. |
| **Azioni umane** (`app.js`) | chat, cambio repo, scorciatoia, avvio automatico, login richiedono un click o tasto *reale* (`isTrusted`): uno script non può simularli. |
| **Approvazione del codice** (`src/content.js`, `main.js`) | una gag nuova o modificata **non va live** finché non premi "Approva" in una finestra nativa. Gli hash approvati sono in `approved.json`. Cambiare repo chiede conferma. |
| **Scansione dei pack** (`src/content-guard.js`) | rifiuta i casi ovvi: rete, eval, import dinamico, storage, navigazione, accesso a Electron/Node, offuscamento. |
| **Limiti** | solo HTTPS (GitHub/GitLab raw), massimo 40 file, 512 KB l'uno, percorsi ammessi solo `gags/*.js` e `*.json`. |

## Cosa NON è protetto
- La scansione si aggira (es. `window["fe"+"tch"]`): serve solo a fermare i casi ovvi. A fermare la rete ci pensa il blocco nel processo principale.
- Una gag approvata controlla ciò che Auri mostra sullo schermo: può disegnare finti dialoghi o coprire lo schermo, e consumare CPU. Non può uscire dalla finestra né inviare dati.
- Il motore vocale (`/api/voice/*`) è raggiungibile dalla pagina: può chiedere di installare/rimuovere i pacchetti voce (URL fissi e verificati con SHA-256).
- Se approvi tu codice malevolo, lo approvi tu: la finestra mostra repo, file e dimensioni, e c'è "Controlla sul sito".
- "Approva in automatico gli aggiornamenti del repo ufficiale" è spento di default: se lo accendi, un repo ufficiale compromesso potrebbe farti arrivare codice senza conferma.

Consigli: usa un repo tuo (fork), indica come "ref" un tag o commit invece di `main`, leggi il codice prima di approvare.
