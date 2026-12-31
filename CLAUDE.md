# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

---

## Strutture gestite

Il gruppo comprende 7 strutture alberghiere a Napoli:
**SoulArt Hotel**, **Boutique**, **San Liborio**, **Principe**, **Mastrangelo**, **Art Resort**, **Santa Brigida**.

Codici hotel: `sa` (SoulArt), `bh` (Boutique), `sl` (San Liborio), `pr` (Principe), `ms` (Mastrangelo), `ar` (Art Resort), `sb` (Santa Brigida).

---

## Risposte alle recensioni (Booking.com + Expedia)

- **Firma in italiano:** su due righe, esattamente `Cordiali saluti,\nPaolo P. - Quality Manager`
- **Firma in inglese:** su due righe, esattamente `Best regards,\nPaolo P. - Quality Manager`
- **Struttura**: 3 paragrafi, 5-7 frasi totali. Non di più.
- **Apertura**: ringrazia sempre della recensione.
- **Booking.com**: usa sempre il nome dell'ospite nell'apertura; tono esclusivamente formale con il "Lei" (maiuscole di cortesia: La, Le, Suo, Sua), mai dare del tu.
- **Expedia**: usa sempre "Dear Guest," / "Gentile ospite,". **Il nome nell'export c'è** (`review_by`) ma non si usa: è una scelta confermata il 06/09/2026, non un dato mancante — vedi "Formato file Expedia".
- **Recensioni Booking senza testo**: non generare risposta ("Nessun commento scritto — risposta non necessaria").
- **Recensioni Expedia senza testo**: genera risposta breve (2 frasi concise, sempre diversa).
- Non ripetere le parole esatte usate dal recensore.
- **MAI**: "hai ragione", "hai assolutamente ragione" — per critiche usare "Prendiamo nota della sua osservazione" o "Apprezziamo il suo feedback su X".
- **MAI**: invitare al contatto diretto o alla prenotazione diretta (vietato dalle OTA).
- Citare il punteggio SOLO se è alto e la recensione è entusiasta, altrimenti non menzionarlo.
- **Fidelizzazione**: invitare a tornare specificamente presso quella struttura, mai formule generiche ("tornare in città"/"a Napoli").
- **Linea difensiva sui reclami** (Booking.com, `REV_DEFENSE_PLAYBOOK` in app.js): scusarsi solo per disservizi accidentali/isolati, mai per caratteristiche strutturali/storiche/di design. Colazione = punto di forza da difendere; letti/cuscini = comodi e di categoria; rumori = infissi ultra-insonorizzati di ultima generazione; arredamento minimal (solo SoulArt) e barocco napoletano (Art Resort/Art Suite Santa Brigida) = scelte di design, non lacune; reception non fronte-strada = conformazione dell'edificio storico/Galleria Umberto; ascensore "vecchio" = va definito **antico**, preservato per il fascino storico.
- **Caratteristiche per struttura** (`REV_HOTEL_FACTS` in app.js):
  - **SoulArt Hotel**: nuova apertura, palazzo anni '30 di epoca fascista, centro storico a pochi passi da via Toledo, arredamento **minimal** ultramoderno.
  - **Boutique Hotel**: palazzo anni '30 di epoca fascista, Piazza Carità, centro storico a pochi passi da via Toledo.
  - **Art Suite San Liborio**: nel pittoresco Vico San Liborio, quartiere Pignasecca.
  - **Art Suite Principe Umberto**: vicino Stazione Centrale.
  - **Rooms Mastrangelo**: vicino Stazione Centrale.
  - **Art Resort**: interno Galleria Umberto I, a pochi passi da Piazza del Plebiscito, camere Deluxe/Junior Suite vista Galleria, arredamento e stile **barocco napoletano**.
  - **Art Suite Santa Brigida**: interno Galleria Umberto I, a pochi passi da Piazza del Plebiscito, arredamento e stile **barocco napoletano**.
- **Esempi di stile**: il prompt include fino a 3 risposte già scritte e presenti nei CSV caricati (stessa lingua) come esempio di registro da seguire (`revGetStyleExamples`).
- **Booking.com**: solo tono **Formale** (selettore tono rimosso). La maschera di risposta ha un campo "Istruzioni aggiuntive" opzionale: se c'è già una bozza generata, il testo inserito viene usato per **correggere quella bozza specifica** (non per rigenerare da zero ignorandola).
- **Expedia**: Toni disponibili: **Formale** | **Bilanciato** | **Empatico** (default: Bilanciato). Il tono "Caldo" è stato rimosso.
- Risposte varie: evitare frasi identiche tra una risposta e l'altra (l'AI si sgama).
- Includere sempre un invito a tornare.

---


---

## Compass in breve

SPA in JavaScript puro, **senza build**, pubblicata da GitHub Pages dal ramo **`main`** su
`https://www.compass-qm.com`. Dati su Cloudflare KV tramite il Worker `anthropic-proxy`
(`https://anthropic-proxy.qm-d82.workers.dev`), porta chiusa: ogni richiesta porta il
lasciapassare `X-QM-Pass`.

| File | Cosa è |
|---|---|
| `index.html` + `app.js` (~19.300 righe, sezioni `// §§`) + `style.css` | Compass, il pannello del QM |
| `housekeeper.html`, `breakfast.html`, `inventory.html`, `controllo-mattino.html`, `dvr.html` | le 5 app standalone del Pannello App |
| `compass-ops.html` | **Compass OPS** della Galleria (Art Resort + Santa Brigida; ex `biancheria-galleria.html`, che resta come **rimando**): biancheria (copia del Consumo Biancheria), turnazione, presenze, Registration Cards; codice `bg.` che apre solo le chiavi `bg_*` |
| `registration-galleria.html` | registration card della Galleria: **fuori da Compass, senza codice**; dal 23/11/2026 legge solo il suo interruttore del Pannello App (`bg_rc_status`) col codice della Galleria del PC; i dati degli ospiti non escono mai |
| `compass-qm-design-system.html` | guida di stile **viva**: carica il vero `style.css`, mostra token e componenti; nessun dato |
| `worker.js` | il Worker Cloudflare: **lo pubblica Claude** dal pannello Cloudflare (non c'è wrangler) |
| `auguri.js` | auguri di Natale del QM: a tutto schermo il 24, 25 e 26 dicembre, e di Capodanno dalla mezzanotte del 31 dicembre a tutto il 1° gennaio, in tutte le pagine (prova: `?auguri=25`, `?auguri=1`), e il menu di Compass e OPS addobbato dal 23 dicembre al 6 gennaio |
| `ddt-shared.js`, `sw.js` | funzioni DDT condivise; service worker **unico** per tutto il sito |
| `test/`, `strumenti/` | rete di sicurezza e script (versioni, inizio sessione, backup Drive) |
| `docs/*.md` | il **dettaglio** di ogni parte — vedi l'indice in fondo |

L'utente è il Quality Manager: scrive in italiano, non legge il codice, lavora da due Mac
(casa e hotel) e dallo smartphone. Le risposte vanno date in italiano semplice.

## Come si lavora — ogni volta

1. **Si pubblica su `main`**: `git push origin HEAD:main`. Un ramo non è una consegna: il
   sito serve solo `main`. È autorizzato una volta per tutte, non va chiesto.
2. Prima di pubblicare: **`bash test/esegui.sh`** (esce con 1 se qualcosa non torna) e
   **`bash strumenti/versione.sh`** (aggiorna i `?v=` di `index.html` e i `QM_APP_BUILD`
   delle app). Senza, i browser tengono il file vecchio.
   `esegui.sh` apre anche **tutte le pagine in Chrome senza finestra** (`test/pagine.py`) e
   si ferma se una ha errori JavaScript: circa un minuto; senza Chrome si salta.
3. Ogni correzione con un difetto dietro ha **i suoi controlli** in `test/controlli.js`
   (o `test/galleria.js`), **provati rompendo il codice di proposito**: un controllo che non
   può fallire non controlla niente. Nomi inventati, mai dati di ospiti veri.
4. `strumenti/inizio.sh` parte da solo a inizio sessione (hook) e allinea la copia.
5. **Worker**: cambiando `worker.js` si cambia anche `WORKER_VERSIONE`, e deve coincidere con
   `WORKER_VERSIONE_ATTESA` in `app.js`. **Lo pubblica sempre Claude** (QM, 05/12/2026), senza
   chiedere: ordine prima il sito, poi il Worker, poi `/versione` per verificare. Come si fa (dal
   pannello Cloudflare nel browser di Claude, e se serve prendendo il controllo del Mac) è in
   `docs/sincronizzazione-e-accesso.md`, "Pubblicazione del Worker".
6. **Mai chiedere, ricevere o scrivere segreti** (`QM_PASSWORD`, `QM_AUTH_SECRET`, password
   delle caselle, `CF_API_TOKEN`…): li imposta il QM su Cloudflare o nelle Proprietà script di
   Google. Per guardare i dati si usa il **backup** (`~/Downloads/compass-archivio-*.json` o
   Drive, cartella *Back-Up Compass QM*), mai il lasciapassare.
7. **Stile Compass sempre**: token e componenti esistenti (`.panel`, `.kpi-card`, `--accent`…),
   mai stili inventati. Un modulo "uguale a quello di Compass" per altri si **copia identico**
   con un rinomino meccanico, non si riprogetta (Galleria, 11/09/2026). Il catalogo di token e
   componenti è `compass-qm-design-system.html`: prima di disegnare qualcosa di nuovo si
   guarda lì cosa esiste già. **Ogni cambio di stile, sempre (richiesta del QM, 24/11/2026)**:
   token, componente o schermata nuova o cambiata — in `style.css` o nello stile in linea di
   un'app — si riporta nella guida **nello stesso lavoro**. `esegui.sh` si ferma se
   `style.css` cambia e la guida no; per le app nessuno lo controlla, quindi va ricordato.
8. Chiudendo un lavoro: aggiornare il file di `docs/` della parte toccata (e questa pagina solo
   se cambia una regola generale). La mappa `§§` qui sotto si **rigenera**, non si ritocca.
9. **Far vedere le cose in chat (QM, 22/12/2026)**: quando chiede di vedere un modulo, una stampa o
   una schermata, si manda l'**immagine intera** direttamente in chat (PNG con `SendUserFile`,
   `display: render`), generata dal codice vero e con dati inventati; una per struttura se cambia. Mai
   artefatti o link da aprire, né disegni fatti di testo.

## Consumo dell'utilizzo di Claude (richiesta del QM, 02/12/2026)

Lavorare in modo economico, sempre:
- **Niente sotto-agenti** (`Agent`) se il QM non li chiede: ripartono da zero e costano molto di più.
- **Leggere solo ciò che serve**: `app.js` ha oltre 20.000 righe, mai leggerlo per intero; prima `Grep` mirato (mappa `§§`), poi `Read` con `offset`/`limit`.
- **Niente esplorazioni a tappeto**: se la richiesta è vaga, una domanda breve costa meno di mezzo progetto letto.
- **`bash test/esegui.sh` una volta sola**, a fine lavoro, non a ogni modifica.
- **Risposte corte**: dire cosa è cambiato e cosa resta da decidere, senza ripetere ciò che il QM già sa.
- Se la conversazione si allunga molto, suggerire al QM `/compact` o una sessione nuova (`/clear`).

**Sonnet o Opus (QM, 02/12/2026)**: si lavora di norma con Sonnet; il QM cambia modello con `/model`
(da qui non si può). Claude avvisa con una riga fissa che inizia con **«⚠️ Passa a Opus»** + il
motivo in una frase, quando: sta per toccare il motore delle regole di Crea turnazione (vincoli,
riposi, copertura, incastri); la stessa correzione è fallita due volte; un controllo di
`test/controlli.js` fallisce senza causa chiara; la scelta di progetto è costosa da cambiare.
Finito il pezzo difficile, avvisa con **«✅ Puoi tornare a Sonnet»**. Senza questi segnali si resta dov'è.

## Regole che non si rompono

Ognuna è nata da un incidente vero; il racconto completo è nel file indicato.

**Dati sul cloud**
- **Mai scrivere un elenco condiviso per intero senza rileggere il cloud.** Le forme già
  protette: archivi a elenchi (`_qmSalvaArchivio`, DVR/Biancheria/Resi/Giacenza),
  elenchi condivisi col telefono — DDT, Inventario,
  ordini, spunte recensioni — con la **fusione a tre** `_qmTre` (copiata identica in
  `breakfast.html` e `inventory.html`). Una chiave nuova scritta da più postazioni va protetta
  allo stesso modo. → `docs/sincronizzazione-e-accesso.md`
- La **base** della fusione si scrive **dopo** la copia locale, mai prima, e solo se la copia è entrata
  (30/12/2026: memoria del browser piena, 12 DDT tolti dal cloud).
- Senza aver letto il cloud **non si scrive**; un cloud vuoto non vuol dire "tutto cancellato".
- Le eliminazioni negli archivi vanno segnate **prima** di salvare (`_qmSegnaRimosso`).
- La copia di sviluppo (localhost/file:) non deve scrivere le chiavi di produzione.
- Tetti del piano gratuito: **1.000 scritture** e 100.000 letture al giorno. `kvSet` salta le
  scritture identiche; il polling si ferma a scheda nascosta e dopo 30 minuti senza nessuno.
- Una scrittura non arrivata **si dice** (fascia rossa, Stato del sistema), mai in silenzio.

**Pagina e interfaccia**
- **Non ridisegnare sotto le dita**: niente render completo mentre si scrive in una casella
  (`_qmOccupato`); aggiornare solo i pezzi che cambiano.
- A scorrere è **`.content`**, non la finestra (`_qmScroller`, `_qmSenzaSalto`).
- **Mai `grid-template-columns` inline**: su smartphone la `@media` non lo raggiunge. Le
  misure che cambiano stanno in classi CSS. → `docs/interfaccia.md`
- Dopo ogni caricamento l'Overview si ridisegna tutta da sola (`setUploadTs` → `ovAggiornaTutto`),
  **senza** `loadWeekData` (riporterebbe il turno a oggi). → `docs/caricamenti-e-overview.md`
- Ogni `onclick` deve puntare a una funzione che esiste (sentinella in `esegui.sh`).
- **Un salvataggio in attesa non si annulla, si anticipa**: cambiando mese, vista o struttura
  si salva prima quello che c'era (23/11/2026, Operativa HKP perdeva la sigla appena scritta).
- Nelle app, il giorno scelto si ricorda come **data** e solo per oggi, mai come posizione
  nell'elenco (23/11/2026: la mattina ripartivano dal giorno di ieri). → `docs/app-standalone.md`
- Conferme, avvisi e domande: `cqConferma` / `cqAvviso` / `cqChiedi` / `cqModulo` (in Compass OPS
  `_gb*`), mai `confirm()`/`alert()`/`prompt()` del browser (sentinella in `esegui.sh`).
- Le **etichette** del menu si possono rinominare, le **chiavi** delle viste e dei dati no.
- Il bollino **NEW** su una voce nuova resta **sempre 5 giorni** (QM, 24/11/2026): `data-nuovo-fino`
  = il giorno dell'aggiunta + 5, cioè il primo giorno senza bollino (sentinella in `esegui.sh`).

**Codice**
- `pdf.js` viene da un CDN: solo dietro `PDF_OK` e `_pdfApri()`, altrimenti senza rete muore
  tutta la pagina.
- Un `try/catch` avvolge **solo** la chiamata di rete, mai il nome della funzione (il caso
  `kvGet` inesistente, inghiottito per settimane).
- Un testo che non abbiamo scritto noi (recensioni, PDF, AI, mail, dati della Galleria)
  non entra in `innerHTML` senza `_esc`; i PDF passano già da `_pdfSenzaCodice`.
  → `docs/sincronizzazione-e-accesso.md`
- Una `const` dichiarata più in basso nel file non si legge a caricamento (TDZ): usare `try`.
- Nelle app, `qmKvSet` chiama `_qmKvScrivi`, **mai se stessa** (02/09/2026: nessuna app
  scriveva più).
- Date del turno fissate a mezzogiorno; anno del planning corretto da `_annoPlausibile`.

**Dominio**
- Prenotazioni: filtro **"Presenti"**; il PMS toglie dal PDF chi è in check-out, e
  `_prenRecuperaPartenze` le rimette dall'ultimo caricamento. Colazioni: `arrivo < giorno <=
  partenza`, "no colazione" solo SoulArt e Boutique. → `docs/caricamenti-e-overview.md`
- Biancheria: il giro del giorno D ritira i consumi dal giro precedente al giorno prima;
  `atteso(N) = consegnato(N−1)`; uno zero mai inserito non è uno zero; ogni correzione al
  Consumo Biancheria va riportata nella copia della Galleria. La distinta dello sporco si
  stampa solo se tutto è in regola (`_biaDistBlocchi`); nella Galleria i dati mancanti vecchi
  sono solo avviso (`GB_DIST_SOLO_AVVISO`, 22/11/2026). → `docs/biancheria.md`
- Recensioni: punteggio Booking a **fasce annuali** (media di ogni anno, pesi uguali per tutte
  le strutture: **70/30/0 dal 06/10/2026**, prima 90/6/4 — `revPesiAl` per il passato; si conta 24 mesi); le letture registrate lo **verificano**, non lo tarano
  (l'emivita per struttura è stata tolta il 04/10/2026). Le risposte Expedia non usano il nome
  dell'ospite di proposito. → `docs/recensioni.md`
- Colazione (app Breakfast e Overview): il `tipo` arrivo/fermata/partenza dello snapshot vale
  solo se il caricamento è di quel giorno, altrimenti decidono le date (`_bkfPresenteIl`,
  `_bkfInCheckout`, identiche nelle due copie, 23/11/2026). → `docs/app-standalone.md`
- Culligan: `prontaVerificata` dice se qualcuno ha davvero guardato, non `pronta!==null`.
- Galleria: nei testi che si vedono è sempre **Front Office Manager**, mai «Resident Manager» (16/11/2026); le chiavi (`qm_pin_resident`…) restano.

## Dove sta il dettaglio

| File | Contenuto |
|---|---|
| `docs/lavoro.md` | rete di sicurezza, numeri di versione, pubblicazione su `main`, due Mac |
| `docs/architettura.md` | storage, AI, avvio, token CSS, rilevamento struttura dalla camera |
| `docs/sincronizzazione-e-accesso.md` | sincronizzazione continua, fusioni, consumo KV, accesso e lasciapassare, Stato del sistema, backup, pubblicazione del Worker, conferme |
| `docs/caricamenti-e-overview.md` | caricamenti quotidiani, file unico Prenotazioni, Overview |
| `docs/turni-e-staff.md` | turno settimanale, statistiche, organico (`DEPTS`), preferenze turni |
| `docs/recensioni.md` | punteggio Booking e calibrazione, Booking.com, Expedia |
| `docs/biancheria.md` | Consumo, Reso, Giacenza Biancheria e l'app della Galleria |
| `docs/housekeeping.md` | Operativa HKP (sigle cameriere), Bilanciamento Camere |
| `docs/culligan.md` | app Culligan, riconsegna, stato preparazione camere |
| `docs/reception-cassa.md` | cassa di reception: **tolta il 10/11/2026**, come recuperarla |
| `docs/inventario-e-spese.md` | inventario detersivi, ordini, spese fornitori, DDT |
| `docs/app-standalone.md` | Pannello di Controllo, app standalone, service worker, Registration Galleria, DVR |
| `docs/interfaccia.md` | smartphone, icone del menu, viste obbligatorie |
| `docs/riferimenti.md` | variabili globali, endpoint, funzioni chiave, recupero da git, **problemi noti** |

Prima di toccare una parte, **leggere il suo file**: le soluzioni "ovvie" sono spesso proprio
quelle già provate e scartate.

## §§ Section Map (app.js)

Si rigenera con `grep -n "// §§" app.js | sed 's|// §§||'`. Un controllo in `test/esegui.sh`
verifica che ogni sezione compaia qui. Rigenerata il 31/12/2026 — 25267 righe.

| Riga | Sezione |
|------|---------|
| 31 | DARK MODE |
| 39 | COSTANTI & CONFIG (DEPTS, WEEK fallback, IS_REST) |
| 70 | TURNO — ACCORDIONI UC & UPLOAD BOX |
| 187 | TURNO — PARSER TSV/PDF (parseTurniTSV, handleTurniFile) |
| 375 | TURNO — RENDER & NAVIGAZIONE (loadWeekData, renderDay, buildWeekNav) |
| 1258 | NAVIGAZIONE VISTE (setView, pageTitles, toggleRecGroup) |
| 1261 | HKP OPERATIVE — Google Sheets (hkpLoad, hkpRenderAll, hkpRenderContent, hkpTab, hkpSave, hkpRestore) |
| 1277 | HKP NATIVE — griglia nativa (Camere / Aree Comuni / Fondi & Lavaggi) |
| 2485 | DVR — SCADENZE SICUREZZA & COMPLIANCE |
| 2565 | MOBILE SIDEBAR |
| 3012 | MINI APP — PANNELLO DI CONTROLLO (stato colorato per app standalone, mosaico) |
| 6035 | ROOM DIVISION — Suddivisione cameriere, vista settimanale carico pesato e |
| 6388 | UTILITÀ — FORMATTAZIONE DATE & TIMESTAMP (fmtNow, fmtUploadTs, setUploadTs) |
| 6430 | BACKUP ARCHIVIO — l'unica copia che esiste fuori dal cloud |
| 6959 | STORAGE & SYNC KV (setSyncStatus, kvSet, kvGet, LS, syncFromCloud) |
| 7555 | OVERVIEW — TOGGLE PREVIEW PANELS (toggleOccupazionePreview, togglePulPreview, toggleBkfPreview) |
| 7586 | OVERVIEW — AVVIO DELLA TOPBAR (KPI, pannello staff) |
| 7593 | SIDEBAR — OROLOGIO & DATA (toggleDatePopup, saveDate, updateDateDisplay) |
| 7629 | OVERVIEW — RENDER PRINCIPALE + INIT + POLLING 30s (refreshOverviewForDate, renderArriviData, syncFromCloud) |
| 7983 | RECENSIONI — SCORE TREND MODAL (openScoreTrend) |
| 8066 | OVERVIEW — RECENSIONI NO-REPLY (ovUpdateRevNoreply) |
| 8169 | BKF SHEET — GALLERIA (bkfSheetARAnalyze, bkfSheetARSync, bkfSheetAR*) |
| 8961 | REPORT PULIZIE — PUL (handlePulFile, pulParseText, renderPulData, renderPulDay, updateKpiFromPulizie) |
| 9139 | RECENSIONI — SCORING & INIT UPLOAD (weightedAvgF1, revHandleFile init per tutti gli hotel) |
| 9270 | RECENSIONI — LOGICA (revParseCsv, revRenderCatTrend, revRenderExpiring, revRenderStats, revRenderList, revGenerateReply) |
| 9638 | RECENSIONI BOOKING — PUNTEGGIO A FASCE ANNUALI + VERIFICA SUL PUNTEGGIO REALE |
| 10574 | REPORT PASTI — BKF (handleBkfFile, bkfParseText, renderBkfData, renderBkfDay, renderOvBkfChart) |
| 10816 | HOUSEKEEPING — HKP UPLOAD & DATI (handleHkFile, hkParseText, hkSetLoaded, resetSoulData/BoutData) |
| 10895 | PIANO SETTIMANA — UPLOAD & PARSER (handlePianoFile, parsePianoItems, pianoSetLoaded) |
| 11227 | BKF — GRUPPI, NOTE & GRAFICI (bkfLoadOps, bkfAddGroup, bkfRenderGroups, bkfRenderChart, updateKpiFromBkf) |
| 11625 | REGISTRATION CARDS — RC (handleRCFile, rcParseGuests, rcRenderCards) |
| 11944 | MODAL — CATEGORIE TREND (openCatModal, closeCatModal) |
| 12043 | ARRIVI GIORNALIERI — UPLOAD & RENDER (handleArriviFile, resetArrivi, arriviUpdateKpi, detectStruttura, renderArriviModal) |
| 12045 | COLAZIONE BOOKING.COM — snapshot ospiti per camera (nome/origine/trattamento/checkout) |
| 12759 | INVENTARIO DETERSIVI |
| 13504 | INVENTARIO — ORDINI |
| 14095 | PREFERENZE TURNI |
| 14635 | CONTROLLO MATTINO (cmLoad, cmRender) |
| 14970 | RECENSIONI EXPEDIA (revExpParseTsv, revExpHandleFile, revExpRenderStats, revExpRenderList, revExpGenerateReply) |
| 15302 | DDT FORNITORI — upload DDT, spese per fornitore/reparto, storico |
| 16781 | RESI BIANCHERIA — Distinta reso biancheria inidonea (Fornitore Raimondo) |
| 17310 | BIANCHERIA — Ciclo pulito/sporco (Fornitore Raimondo) |
| 20291 | GIACENZA BIANCHERIA — magazzino e pezzi in mano alle cameriere |
| 20972 | PRENOTAZIONI — file unico dal PMS (arrivi + colazioni) |
| 21460 | CONFERME — finestra Compass al posto di confirm()/alert() del browser |
| 21557 | SINCRONIZZAZIONE CONTINUA — ogni postazione si aggiorna da sola |
| 22092 | ACCESSO — ABILITAZIONE DEI DISPOSITIVI |
| 22285 | AGENDA — to-do personale della settimana (aggiungi, spunta, sposta, elimina) |
| 22840 | CREA TURNAZIONE — bozza dei turni della settimana e Excel (prova in Compass) |
| 23784 | MUSICA LOBBY — gli MP3 della lobby suonati dentro Compass, senza pause (06/12/2026) |
| 25082 | DICHIARAZIONE ISTAT — modello C/59 dai PDF «Registrazioni» di Hotel in Cloud (18/12/2026) |
