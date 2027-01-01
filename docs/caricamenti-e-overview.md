# Caricamenti quotidiani, file Prenotazioni, Overview

> Dettaglio spostato da CLAUDE.md il 24/09/2026. Si legge quando si lavora su questa parte.

## Upload quotidiani — cosa si carica e cosa è derivato

Si caricano **3 PDF** (non 6): Riepilogo Reception, Piano Settimanale, Report pasti.

I tre report pulizie (`pul` Cruscotto pulizie, `soul` Soul HKP, `bout` Boutique HKP)
**non si caricano più**: contengono solo conteggi aggregati arrivi/fermate/partenze per
giorno, senza numeri di camera, ed è tutto ricavabile dal Piano Settimanale.

`hkpDeriveFromPiano()` in `app.js` li genera a ogni caricamento del Piano, negli stessi
formati che producevano `pulParseText()` / `hkParseText()`:

| Derivato | Somma di | Alimenta |
|----------|----------|----------|
| `pulData` | soulart + boutique + liborio | KPI Overview, grafico occupazione |
| `hkSoulData` | soulart | KPI Overview, card KPI `housekeeper.html` |
| `hkBoutData` | boutique (San Liborio sommato a valle, vedi `boutAdj`) | idem |

**Attenzione a non "riparare" cose che non sono rotte:**
- `parsePianoItems` registra anche `arrivi` (arrivi puri `+N` senza partenza). Serve solo
  alla derivazione — Culligan, Room Division e bilanciamento cameriere usano
  `partenze`/`fermate`/`cambi` e vanno lasciati così (un arrivo puro non è una camera
  occupata al mattino).
- **L'anno dei giorni del Piano (29/12/2026)**: nel PDF le date sono senza anno («1/1») e prendevano tutte quello di
  stampa: il 29/12 un Piano valido fino al 3/1 risultava «Piano scaduto». `_pianoAnni` dà a ogni giorno l'anno più
  vicino alla data di stampa, leggendo il PDF e anche aprendo il Piano già salvato;
  `_pianoRiparaCloud` riscrive giusto quello sul cloud (lo leggono Housekeeping e Controllo Mattino), senza ricaricare il PDF.
- Il bilanciamento cameriere Matarese/Altre e il dettaglio camere di `housekeeper.html`
  leggono **il Piano**, non i report HKP — è sempre stato così.

**Per tornare agli upload manuali**: `HKP_DERIVE_FROM_PIANO=false` in cima ad `app.js`.
Riappaiono i 3 slot e gli handler di upload, mai rimossi.

---

## Overview — Numeri del giorno & Pannello Occupazione

### Numeri del giorno

Dal 01/01/2027 (QM) stanno in cinque riquadri in cima alla pagina (`.ov-numeri` dentro `#view-overview`), non più nella barra: lì a
1.240 px il titolo andava a capo e la data usciva. Provate e scartate: la striscia a caselle («non mi piace») e la testata blu («troppo
pesante, e andrebbe in tutte le pagine»). Nella barra, in tutte le pagine: titolo, sotto la data (si clicca), a destra solo l'ora.
Booking.com compare solo se ci sono arrivi.
I riquadri sono bassi (circa 40 px), numero e scritta sulla stessa riga: alti 96 px erano «troppo grandi» (QM).

### Pannello Occupazione

Cliccando il riquadro Occupazione si apre `#occ-panel`. Barre orizzontali per struttura, percentuale `%` **fuori** dalla barra (non dentro — altrimenti illeggibile su sfondo grigio). Colori: verde `≥80%`, ambra `50-79%`, rosso `<50%`.

---

## Prenotazioni — il file unico che sostituisce due upload (2026-08-20)

Vista: nessuna (è solo uno slot di Upload Center). Codice: `§§ PRENOTAZIONI` in `app.js`.
Interruttore: **`PREN_UNICO`** in cima alla sezione.

### Cosa si carica

PMS (Hotel in Cloud) → **Prenotazioni** → filtro **Presenti** → intervallo di date →
**tutte le strutture** → Esporta.

**Deve essere "Presenti", non "Arrivi".** Il PMS permette un filtro per volta, ma ogni riga
porta con sé *sia* `Arrivo` *sia* `Partenza`: da "Presenti" su un intervallo si ricava, per
qualsiasi giorno del periodo, chi arriva, chi parte e chi resta. Con "Arrivi" servirebbero
tre export separati.

### Cosa sostituisce

| Upload precedente | Chiave scritta | Come si ricava |
|---|---|---|
| Riepilogo Reception | `qm_arriviData` | arrivi = `Arrivo`=giorno · partenze = `Partenza`=giorno · fermate = `Arrivo` < giorno < `Partenza` |
| Report pasti | `qm_bkfData` | colazioni e no-colazione per ogni giorno dell'intervallo |
| (nessuno: derivato) | `qm_rcGuests` | registration card del giorno, da `qm_arriviData` — vedi sotto |

Da 2 caricamenti al giorno a **1**. Turno e Piano Settimanale restano invariati.

### Le registration card sono una derivazione, non un effetto collaterale

Scrivere `qm_arriviData` **non** aggiorna le registration card: la vista Registrazione
legge `qm_rcGuests`, che va riscritto a parte. Nella prima versione `prenHandlePdf` non lo
faceva, quindi caricando il PDF Prenotazioni le card restavano quelle dell'ultimo
Riepilogo Reception caricato a mano — con l'aggravante che tutto il resto (arrivi,
colazioni) si aggiornava regolarmente, per cui sembrava un problema della sola
vista Registrazione e non del caricamento.

La derivazione vive in **`rcAggiornaDaArrivi(sameDayAsPrev)`**, estratta dall'IIFE che
stava dentro `handleArriviFile`: unica copia, chiamata da entrambi i percorsi di
caricamento. Esclude Principe e Mastrangelo (non fanno registration card) e restituisce:

| Esito | Significato |
|---|---|
| `ok` | card ridisegnate |
| `nessuna` | c'erano arrivi, ma tutti Principe/Mastrangelo — non è un errore |
| `vuoto` | nessun arrivo valido: le card **non** sono state toccate |

L'esito finisce nel messaggio dello slot: *"… registration card aggiornate"* oppure
l'avviso che non lo sono. Card ferme senza dirlo sono peggio di un errore, perché si
stampa la scheda di un ospite partito ieri.

I nomi passano da `_qmNomeUmano`: l'export del PMS è in maiuscolo (`BIANCHI ANNA`) e sulla
card stampata, a 24pt, si legge come una sgridata.

`rcRenderSourceLine` (la riga "documento caricato" sopra la coda di stampa) segue
`PREN_UNICO`: con il file unico nomina *Prenotazioni (PMS)*, legge `qm_ts_prenTs` e
riapre `prenFileInput` — non più il Riepilogo Reception, il cui slot è nascosto.

### Le card si riallineano da sole — `rcRiallineaConArrivi()`

`qm_rcGuests` e `qm_arriviData` sono chiavi **indipendenti**: la seconda può cambiare
senza la prima (un altro PC che carica, il polling che la rilegge da KV, una versione
dell'app in cui il caricamento non ridisegnava le card). Il sintomo non si nota
guardando: card perfettamente plausibili, ma dell'ospite sbagliato.

All'apertura della vista Registrazione (`rcRefreshFromCloud`) e al ripristino all'avvio,
le card vengono rigenerate se **entrambe** le condizioni valgono:

1. il documento arrivi è di **oggi** — un documento vecchio non genera MAI card, meglio
   lasciare quelle che ci sono, che almeno la riga sorgente data e attribuisce;
2. **nessuna** card ha il check-in di quel giorno — ne basta una che combaci per
   considerarle allineate, perché qualcuna può essere stata aggiunta a mano.

Chi carica il PDF quindi non deve fare altro: se il caricamento è avvenuto su un altro PC,
o prima che questa correzione fosse pubblicata, basta aprire la vista.

### La forma dei dati NON cambia

`qm_arriviData` e `qm_bkfData` vengono scritte **identiche a prima**, campo per campo. È un
vincolo, non un dettaglio: le leggono tre app standalone.

| App | Chiave | Campi usati |
|---|---|---|
| `housekeeper.html` | `qm_arriviData` | `.camera` |
| `controllo-mattino.html` | `qm_arriviData` | `.camera`, `.origine` (test `/booking/i`) |
| `breakfast.html` | `qm_bkfData` | `data`, `label`, `noCol`, e `adulti`+`bambini` **sempre sommati** |

### REGOLA DELLE COLAZIONI — il mattino dopo, e solo due strutture

Verificata riproducendo il report del PMS su 8 giorni su 8, per entrambe le righe:

> **Colazioni**: prenotazioni con `arrivo < giorno <= partenza` (la colazione si serve il
> mattino DOPO la notte) e trattamento `BB`. **Tutte le strutture.**
>
> **No colazione**: stessa finestra, trattamento `RO`, ma **solo SoulArt e Boutique** —
> sono le uniche che servono la colazione, altrove `RO` è la norma e non viene conteggiato.

Sbagliare una delle due fa divergere i numeri dal PMS senza che si veda.

### Breakfast Sheet dall'Upload Center (26/11/2026)

**Dal 30/12/2026** la tessera riguarda la Galleria. Il secondo riquadro, «Correggi archivio colazioni»
(`sa`), legge il Report pasti SoulArt e corregge **solo** l'archivio: non scrive più al foglio Google né
tocca la previsione, che Compass fa dalle Prenotazioni. Era stato tolto del tutto per qualche ora e
rimesso: il QM ci tiene, non toglierlo. Sotto, com'era prima.

Il QM caricava ogni giorno il Report pasti dentro il Breakfast Sheet (lettura AI, poi
«Sincronizza»), due volte (SoulArt e Galleria), e spesso se ne dimenticava. Ora c'è la tessera
**Breakfast Sheet** nell'Upload Center (`uc-bsheet`): due riquadri, SoulArt e Galleria, perché le
intestazioni dei due PDF del PMS sono **identiche** e solo il riquadro dice quale è quale.
`bsheetHandle` legge il PDF **senza AI** (`_bsheetLinee` + `_bsheetRighe`, formato fisso
«Sab 28/11/2026  2 (2 a + 0 b)  33 (33 a + 0 b) …»), prende **8 righe dal giorno del caricamento
+ 2** (il riquadro A45:D52 del foglio Google, che non cambia forma; «-» in PRESENZA GRUPPI) e
chiama `bkfSheetSync`/`bkfSheetARSync`, che ora restituiscono l'esito e segnano l'invio in
`qm_bsheet` ({sa, ar}: si fonde col cloud, tiene il più recente). La tessera è verde solo con
**tutte e due** inviate **oggi**; a mezzanotte torna «Da caricare oggi» ed entra in «Mancano».
Se il PDF parte dopo dopodomani o ha meno di 8 giorni lo dice in rosso.
Provato sui due PDF reali del 26/11: 8 righe identiche al foglio compilato a mano dal QM. Invio vero ai due fogli Google confermato dal QM lo stesso giorno («funziona tutto»).
**Perché non dal file Prenotazioni o dal «Pasti del periodo»**: le Prenotazioni dei colleghi non
arrivano a 9 giorni; il «Pasti del periodo» non ha i RO (R sempre 0, le camere RO sono caselle
vuote come i blocchi). Solo il Report pasti ha BB e RO precisi. La lettura AI nel Breakfast Sheet
resta come riserva.

**Tolto «Apri foglio» del SoulArt** (QM, 30/12/2026): dopo «Sincronizza» portava al vecchio foglio
Google, che la reception continuava a usare al posto di Compass. L'invio dei dati resta; il pulsante
della Galleria resta finché non c'è il modulo di OPS. Un controllo verifica che non torni.

**Tolto «Aggiornamento giornaliero» del SoulArt** (QM, 30/12/2026): lettura AI del «BKF Soul» e invio al
foglio Google (`bkfSheetAnalyze`, `bkfSheetSync`, `SHEETS_URL`) non ci sono più. Il grafico «Andamento
coperti settimanale» (`_bkfPuntiPren`) mostra gli stessi giorni e numeri del grafico dell'app Breakfast
(`bkfData`, dalle Prenotazioni), **da oggi** (QM), con giorno e data; coperti = solo BB, RO nella linea.
Per qualche ora era partito da dopodomani (`_bfoPrevisione`): sbagliato. `qm_bkfChartData` non si scrive più. La Galleria resta com'era.
**Gruppi colazione accanto al grafico, tolte le «Note operative»** dal SoulArt (QM, 30/12/2026): nessuna
app le leggeva. Le stesse note (`qm_bkfNotes`, uniche per le due pagine) restano nella pagina della Galleria.

### Foglio colazioni di domani, SoulArt (27/12/2026)

Ogni pomeriggio il QM compila il foglio Google «BREAKFAST SHEET SOULART» con gli ospiti della
colazione del **giorno dopo** e lo stampa per la responsabile. Nel Breakfast Sheet il pannello
**Foglio di domani** (`bfoApri`, `_bfoRighe`) lo prepara da `qm_pren_ultimo`: 32 camere nell'ordine
del foglio (`BFO_CAMERE`), `arrivo < domani <= partenza`, solo SA e BH, BB = ospiti se la colazione
è inclusa. **ITA lo scrive il QM** (la nazionalità nel PDF non c'è). RO, importi ed extra restano
vuoti nel foglio. Avvisa se le Prenotazioni sono di un altro giorno (il limite delle 14 è stato tolto dal QM il
28/12/2026). Le camere stanno in **una colonna sola** che scorre nel suo riquadro con la barra blu (`.bfo-lista`), mai due affiancate: a finestra
stretta la seconda finiva sotto e sembrava mancare. Avvisa anche
se una prenotazione è senza camera o se una camera ne ha due. Correzioni e ITA stanno solo nel
`localStorage` della postazione (`qm_bkf_foglio`) e cadono cambiando giorno o ospite.
Cognome (`_bfoCognome`): prima parola, o le prime due se il nome ne ha tre o più (cognomi doppi).
**Stampa** (`bfoStampa`, `_bfoStampaHtml`): un A4 come il foglio Google, direttamente da Compass; la
previsione è `_bfoPrevisione` (Prenotazioni), RO/importi/extra vuoti da compilare a penna; PRESENZA
GRUPPI viene da `qm_bkfGroups` (`_bfoGruppi`: arrivo < giorno <= partenza; date uguali = solo
colazione). L'elenco dei gruppi è unico per SoulArt e Art Resort: non dice la struttura. Prima di
stampare dice cosa manca (ITA, Report pasti non di oggi, avvisi) e lascia decidere.
**Grafico «Andamento BB»** (`_bfoGrafico`): linea morbida a tutta altezza. **Niente colonne e
niente area sfumata sotto** (QM, 27/12/2026: consumano toner).

**Previsione a 6 giorni dalle Prenotazioni** (`_bfoPrevisione`, QM 27/12/2026, prima 8 dal Report pasti):
da dopodomani al settimo giorno, regole di `_prenBkfData`. Oltre l'ultimo arrivo del PDF il giorno resta
vuoto (un numero parziale sarebbe basso). Il **Report pasti SoulArt è facoltativo**: serve solo al foglio
Google e a correggere l'archivio colazioni (`_bkfCorreggiDaPms`); quello della Galleria si carica ancora,
finché non c'è il modulo di OPS. I fogli archiviati prima restano a 8 giorni.

**Semaforo** (`_bfoSemaforo`): in cima al foglio, un pallino verde o rosso con il motivo per Prenotazioni
(verde = caricate oggi), previsione (tutti i 6 giorni coperti dal PDF) e ITA. `_prenLeggiUltimo`
prende il più recente fra cloud e computer: subito dopo un caricamento il cloud può dare quello vecchio.

**ITA dai nomi** (`_bfoNazCerca`, automatico all'apertura, QM 27/12/2026): gli italiani si riconoscono dal
cognome, come faceva il QM. L'AI riceve **solo** cognomi e nomi, in ordine alfabetico, senza camera né
date, una volta per ospite; le risposte e le correzioni a mano stanno in `bfo_naz` (localStorage, 60
giorni). ITA = somma degli ospiti delle camere italiane, NO ITA = totale − ITA. Un nome senza risposta
→ numero vuoto, non parziale. Il numero scritto a mano vince; svuotando la casella torna il calcolo.

**Archivio** (`_bfoArchivia`, `bfoArchMostra`): ogni stampa salva il foglio com'era, una chiave al mese
`qm_bkf_fogli_AAAA-MM` = `{giorno:{ts,ita,prev,righe}}`; ristampando vince l'ultima versione. Rilegge il
mese prima di scrivere; se il cloud non risponde il foglio resta in `bfo_fogli_attesa` (solo su quel
computer) e si riprova riaprendo la vista. «Consulta» e «Ristampa» ridisegnano la foto con
`_bfoStampaHtml`. Si conservano **12 mesi** oltre a quello in corso (QM: ci sono i
cognomi): `_bfoArchPulisci`, una volta al mese dopo una stampa, mai dalla copia di sviluppo. Nell'app
Breakfast la scheda **Foglio** lo mostra in sola lettura (`docs/app-standalone.md`).
**Correggere un foglio già stampato** (31/12/2026: last minute arrivata la sera, a foglio stampato). In fondo al pannello
«Correggi il foglio di oggi» e «Correggi» nell'archivio (`bfoCorreggi`). L'interruttore «Oggi / Domani» è
durato un giorno (QM: «confondono»): il pannello è sempre domani, la correzione ha la fascia ambra e dopo il
salvataggio torna a domani. L'archivio si apre sul mese di oggi. **Oggi** si rifà
dalle Prenotazioni ricaricate e si confronta con l'archivio (`_bfoConfronta`): camere diverse in ambra; chi non è più
nel PDF resta com'era stampato, con avviso (può essere solo uscito), tranne se lo stesso ospite è in un'altra
camera. Un ITA scritto a mano uguale a quello stampato cade se gli ospiti sono cambiati. Un **giorno passato** si
corregge solo a mano (`passato`), partendo dalla foto. «Salva la correzione» sostituisce senza stampare e segna
`corretto`. Le correzioni ora sono per giorno (`{giorni:{…}}`) e anche nella foto (`corr`). `_bfoScritti`
rimette i fogli appena scritti sopra una lettura del cloud in ritardo.
**Niente script Google per gli ospiti** (QM, 27/12/2026: basta la stampa); la previsione continua ad
andare al foglio Google come prima (`_bsheetRighe`, 8 giorni). I gruppi restano senza struttura.

### Foglio colazioni Art Resort in Compass OPS — PROGETTO IN SOSPESO (27/12/2026)

**Solo le pagine «in costruzione»** (27/12/2026, QM: «così iniziano a sensibilizzarsi»): in OPS la voce
«Creazione Breakfast Sheet» (`gbFoglioEntra`) e, in fondo al menu, l'**Upload Center** come in Compass con la
tessera Prenotazioni (`gbUcTocca`), che non accetta file. **Il resto non è realizzato**: il QM ne parla prima
con i colleghi della Galleria. Non iniziare senza il suo via.
- **Dove**: pagina nuova «Foglio colazioni» in `compass-ops.html`, con il caricamento dall'Upload
  Center di OPS (QM, 27/12/2026). Stesse funzioni di SoulArt: correzioni, semaforo, ITA dai nomi,
  stampa A4 con grafico a linea, archivio 12 mesi (chiavi `bg_*`).
- **File**: il PDF «Prenotazioni» del PMS, filtro «Presenti», **da oggi a 7 giorni dopo**, come al
  SoulArt (QM, 27/12/2026: es. dal 27/12 al 3/1). Per il QM è
  identico a quello di SoulArt, cambiano solo i numeri di camera (`_prenParse` si riusa). Oggi i colleghi
  scaricano solo gli «Arrivi» per le Registration Cards: **non bastano** (manca chi è già in casa, i cambi
  camera, i prolungamenti; Booking non c'è per tutte), idea scartata. Con 7 giorni
  il PDF copre le colazioni fino al settimo giorno: **6 degli 8 giorni** di previsione (dal 29/12 al 3/1).
  **Deciso dal QM (27/12/2026): per Art Resort la previsione è di 6 giorni**, tutta dal PDF, con medie e
  totali su 6 giorni e scritte «a 6 giorni». Ad attivazione avvenuta il QM non carica più il Report pasti
  Galleria: il foglio Google Art Resort smette quindi di aggiornarsi. Anche al SoulArt 6 giorni.
- **Camere (21, ordine del foglio Google)**: 101, 102, 103 TRIPLA; 104, 106 DELUXE; 107 SUPERIOR; 108, 109
  DELUXE; 301, 302, 303 SUPERIOR; 304, 305, 306, 307, 402 DELUXE; 403 JS; 404 DELUXE; 405, 406 JS; 407
  SUPERIOR. Santa Brigida fuori, come nel foglio di oggi (da confermare).
- **Protezioni**: OPS rifiuta il PDF di SoulArt e l'Upload Center quello della Galleria (oggi
  `_prenStruttura` darebbe `SA` alle camere 101-407); date troppo corte → semaforo rosso con i giorni mancanti.
- **Da autorizzare dal QM**: cognomi degli ospiti della Galleria sul cloud per 12 mesi (oggi non escono mai)
  e nomi all'AI per ITA, con un permesso nel Worker per il codice della Galleria limitato a questo
  (`permessoGalleria` oggi apre solo `/kv/get` e `/kv/set` sulle `bg_*`).
- **Non serve** il Piano settimanale (niente cognomi, trattamento, Booking). RO, importi ed extra a penna;
  i gruppi nel PDF non ci sono.
- **Anche per le Registration Cards** (idea del QM, 27/12/2026, da decidere): lo stesso PDF contiene gli
  arrivi, quindi in OPS un solo file farebbe foglio e schede. Le schede servono prima del check-in e il
  foglio il pomeriggio: o lo si scarica due volte, o si stampano il pomeriggio le schede di domani. Il
  file «Arrivi» e `registration-galleria.html` restano come riserva. Verificare che ci sia Santa Brigida.
- **Da chiedere ai colleghi**: chi lo scarica ogni pomeriggio e a che ora (in alternativa lo carica il QM).
- **Prima prova**: confronto camera per camera con un foglio fatto a mano.

### Ospiti BB Booking.com: solo colazione inclusa (22/11/2026)

La lista «Ospiti BB Booking.com» (si chiamava «Colazione Booking.com») (Overview e `breakfast.html`) mostra **solo** le prenotazioni
Booking con la colazione inclusa (`BB`, `HB`, `FB`, `AI`, `MP`): le `RO` non ci vanno più.
Decide **il trattamento della prenotazione, mai la camera**: la 206 con ospiti in `BB` c'è.
**San Liborio invece non c'è mai** (deciso dal QM la sera del 22/11): non ha la colazione e i
suoi ospiti non possono venire a farla. `bkfRoomInfoBuild` lo esclude come Principe e
Mastrangelo, e l'app Breakfast lo toglie anche dai dati vecchi (`_bkStanze`).
Regola in `_bkfConColazione` (app.js), copiata identica in `breakfast.html` (sentinella in
`esegui.sh`). Per questo `qm_arriviData` porta ora `trattamento` anche per fermate e
partenze (prima solo per gli arrivi): un campo in più, nessun lettore ne risente.

Il PMS chiama San Liborio `AS_LIB`: `_prenCamera` lo scrive **«Liborio»**, come già
l'Operativa HKP. I conteggi BB/RO del report non cambiano.

### Nomi andati a capo a metà parola (22/11/2026)

Il PMS manda a capo i testi lunghi della colonna anche **a metà parola** («FINOCCHIA» + «RO
ANTONINO», «Booking.co» + «m»), e prima Compass riattaccava i pezzi sempre con uno spazio.
Il segnale sta nel PDF, ma `getTextContent` di pdf.js lo butta: lo spazio in fondo alla riga
c'è solo nelle istruzioni di disegno (`getOperatorList`), che `_prenSpaziFinali` allinea uno
a uno ai pezzi di testo (se non si allineano, si legge come prima). `_prenUnisci` riattacca
senza spazio solo se: niente spazio in fondo, riga sotto non spostata (x 11,7 = spazio
spostato a capo), primo pezzo sotto di **massimo 3 lettere** — il PMS a volte toglie lo
spazio anche fra due parole intere («DARBENZIO» + «STEFANO»), e lì solo la lunghezza
distingue. Provato su 7 PDF, 575 prenotazioni: 39 nomi corretti, nessun errore.
`_prenStessa` confronta i codici senza spazi (i vecchi caricamenti li hanno con lo spazio).

### L'intervallo si deduce dai dati, non dal PDF

Il PDF **non riporta** l'intervallo chiesto all'export (a differenza del vecchio Report
pasti, che scriveva "Lista dei pasti dal … al …"). Si ricava così:

> **dal** = prima `Partenza` presente nel file · **al** = ultimo `Arrivo`

Una prenotazione compare in "Presenti dal X al Y" solo se parte dopo X e arriva prima di Y,
quindi quei due estremi coincidono col filtro impostato.

**Non usare "primo arrivo → ultima partenza"**: sconfinano largamente fuori dal periodo,
perché includono chi era già dentro da giorni e chi resterà per settimane. Con quella
regola il grafico delle colazioni copriva 22 giorni invece di 8 — errore realmente
commesso e corretto.

### Adulti/bambini: si tiene solo il totale

La colonna `Ospiti` non riporta lo split in modo affidabile (una prenotazione che il PMS
conta 1 adulto + 1 bambino può comparire come `2`). Il **totale è sempre corretto**. Si
scrive quindi il totale in `adulti` e `0` in `bambini`: nessuno usa i due campi separati —
`app.js` e `breakfast.html` li sommano in tutti i punti tranne una scritta decorativa.

### La struttura si deduce dall'alloggio INTERO, non dal numero di camera

`_prenStruttura` riceve `"Art 21 / AS Superior"`, non `"Art 21"`. Quando la camera non è
ancora assegnata il PMS scrive lì solo il tipo (`UM TRIPLA CLASSIC`, `MS Family`,
`AS Suite`) e il codice dopo la barra è l'unico appiglio:

`AS`=SoulArt · `PC`=Boutique · `UM`=Principe · `MS`=Mastrangelo · `AS_LIB`=San Liborio
(controllato per primo, altrimenti lo intercetta `AS`).

Senza questo ripiego quelle prenotazioni finivano tutte su SoulArt e i "no colazione" non
tornavano — errore trovato proprio così.

**Correzione di un difetto preesistente**: `fixArriviStruttura` veniva applicata **solo agli
arrivi**, mai a fermate e partenze, per cui alcune camere Art risultavano `AR` (Art Resort)
invece di `SA`. Qui la struttura è assegnata in modo deterministico a tutte e tre le liste.

### Partenze di oggi già in check-out — l'ordine dei caricamenti non conta più (24/09/2026)

Con il filtro "Presenti" il PMS toglie dal PDF chi ha già fatto il check-out (confermato dal QM
il 24/09/2026: le camere in check-out spariscono, non restano con un altro stato), e ogni
caricamento **sostituisce** i dati di oggi: un caricamento fatto dopo i check-out perdeva le
partenze di oggi (Overview, Housekeeper, Culligan) e abbassava le colazioni di oggi, che
finivano così anche nell'archivio mensile. Per questo il primo caricamento della giornata
andava fatto prima dei check-out.

Ora l'ultimo caricamento resta in `qm_pren_ultimo` (solo le prenotazioni che partono da oggi
in poi). `_prenRecuperaPartenze` rimette dentro ogni prenotazione che **parte oggi**, era **già
in casa** e nel nuovo PDF non c'è più — né col suo codice né con nome, camera e arrivo
(`_prenStessa`). Le annullate restano nel PDF con lo stato, quindi una prenotazione sparita è
uscita per il check-out. Basta anche il caricamento di ieri sera, dove le partenze di oggi
c'erano come fermate. Il messaggio dello slot dice quante ne ha riprese.

"Il file riguarda oggi" si decide da **chi è in casa oggi**, non da `_prenIntervallo`: la prima
partenza del file è proprio quella che manca dopo i check-out (errore commesso e colto dai
controlli). 9 controlli.

### Il Report pasti corregge l'archivio colazioni (07/12/2026)

Richiesta del QM dopo il caso del 06/12 (archivio 43, PMS 64). Nella tessera **Breakfast
Sheet** dell'Upload Center, riquadro **SoulArt**: i giorni **già passati, oggi compreso**, che
il Report pasti contiene (`_bsheetPassati`) correggono l'archivio mensile
(`qm_bkf_monthly_history`) e la serie dell'app Breakfast (`qm_bkfData`), con
`_bkfCorreggiDaPms`. Basta un Report pasti anche di **un giorno solo** (es. «ieri»): se non ha
giorni futuri non va al foglio Google, corregge e basta. Il messaggio dice cosa è cambiato
(«06/12 43 → 64»). Qualunque giorno passato, anche lontano: è il dato del PMS caricato a mano,
non una cache (la finestra di due giorni vale per i calcoli dalle Prenotazioni).
- Il cloud si legge prima di scrivere; se non risponde, nessuna correzione (e lo dice).
- I giorni corretti restano segnati `pms:true`: `bkfSaveMonthlyHistory` (Compass) e
  `bkfAggiornaHistoryInMemoria` (app) **non li riscrivono** col calcolo dalle Prenotazioni.
- Galleria esclusa: l'archivio è solo SoulArt + Boutique.
Controlli in `test/controlli.js` («il Report pasti del PMS corregge…»), verificati con due sabotaggi.

### Un file che parte da dopodomani non riscrive oggi (07/12/2026)

**Caso vero**: domenica 06/12 alle 18:09 si è caricato un export senza nessuna partenza del 07
(prima partenza: 08/12). `_prenRecuperaPartenze` ha rimesso le partenze del 06, quindi
l'intervallo partiva dal 06 e il 06 è stato **ricalcolato senza chi partiva il 07** ed era in
casa: l'app Breakfast diceva **43 colazioni**, il Report pasti del PMS **64** (21 coperti di
SoulArt e Boutique in partenza il 07). Il numero sbagliato è finito anche nell'archivio
mensile (`qm_bkf_monthly_history`, 06/12 = 43) e sul 07/12 (36).

La colazione del giorno G conta chi parte **da G in poi**: il file la conosce per intero solo
se la sua prima partenza **vera** (prima del recupero) è ≤ G. Eccezione: oggi, quando la prima
partenza è domani (le partenze di oggi sono uscite e le rimette il recupero).
`_prenPrimoGiornoCompleto(letti,iso)` dà il primo giorno completo; `_prenSoloGiorniCompleti`
toglie i giorni prima, che restano col dato di prima (`_bkfFondi`), e il messaggio dello slot
lo dice («colazioni di … NON aggiornate»). `_prenSalvaUltimo` tiene dal caricamento precedente
chi parte prima di quel giorno, così il recupero della mattina dopo lo trova ancora.
Controlli in `test/controlli.js` («un file che parte da dopodomani…»), verificati con due
sabotaggi. **Non toccato**: gli arrivi/fermate di oggi (`qm_arriviData`) di un file così
restano incompleti allo stesso modo.

### La tessera Prenotazioni sulle altre postazioni (27/09/2026)

Caricato il file dal Mac del lavoro, arrivi e colazioni arrivavano a tutti, ma la
**tessera** dell'Upload Center (riepilogo *"120 prenotazioni · 27/09–03/10"* e ora) stava solo
nel `localStorage` di chi aveva caricato (`qm_pren_riass`, `qm_ts_prenTs`). Sugli altri Mac
restava all'ultimo caricamento fatto lì e dopo 24 ore il suo pallino diventava **rosso**: la
collega, vedendolo, ricaricava il PDF da capo.

Ora il riepilogo viaggia **dentro `qm_arriviData`** (campo `_pren:{riass,ts}`), che il giro di
ogni postazione rilegge già: nessuna chiave e nessuna lettura in più. `_prenTesseraDaCloud`
lo applica al giro e all'avvio, e vince il più recente. Coperto da 7 controlli in
`test/controlli.js` e da una sentinella in `test/esegui.sh`, verificati con tre sabotaggi.

### Tornare indietro

`PREN_UNICO=false` in cima alla sezione: riappaiono gli slot separati e tornano attivi i
loro handler, **mai rimossi** (`handleArriviFile`, `handleBkfFile`). Stesso
schema di `HKP_DERIVE_FROM_PIANO`. Punto di ritorno completo: tag git
**`pre-prenotazioni-unico`**.

### Perché il parsing è deterministico e non AI

Colonne a posizione x fissa: nomi e tipi camera vanno a capo
nell'export reale, e un parser sul testo concatenato li spezzerebbe. Niente chiamata AI
significa anche nessun costo e nessuna variabilità fra un caricamento e l'altro.

| Colonna | x |
|---|---|
| Ospite | 0–64 |
| Arrivo | 162–215 |
| Partenza | 215–268 |
| Alloggio | 300–354 |
| Ospiti | 354–388 |
| Stato | 388–424 |
| Tratt. | 563–595 |
| Origine | 595–649 |

Le prenotazioni annullate vengono scartate (`stato`). `origine` arriva dal PMS: è il canale
(Booking, Expedia, Italcamel, CRSVertical), che prima si indovinava dall'email.

---

### Registration card bloccate fino ai caricamenti del giorno (06/11/2026)

La mattina i colleghi aprivano la vista Registrazione senza caricare niente e stampavano comunque le card.
Ora la griglia (`#rcPanel`) è nascosta, e al suo posto c'è l'avviso `#rcScadute`, finché **oggi** non sono
stati caricati **sia** le Prenotazioni **sia** il Piano Settimanale: `rcFileMancanti()` guarda il `_ts`
dentro `arriviData` e `pianoData` (vale il caricamento fatto da qualunque postazione, perché viaggia col cloud).
`rcApplicaScadenza()` si rifà in `rcRenderCards`, `rcRefreshFromCloud` (apertura vista e giro di
aggiornamento, quindi anche passata la mezzanotte con la pagina aperta), `pianoSetLoaded` e `prenHandlePdf`;
`rcOpenPrintDialog` ricontrolla prima di stampare. I dati non si cancellano. Controlli in `test/controlli.js`
("visibili solo dopo i caricamenti di oggi").

### Nessun caricamento dalla vista Registrazione (14/11/2026)

Il file si carica **solo** dai Caricamenti dell'Overview. Dalla vista Registrazione sono stati tolti
"Aggiorna file" nella riga `#rcSourceLine` (resta solo l'informazione: documento, ora, arrivi), la
zona di trascinamento `#rcUploadZone` con `#rcFileInput` e il pulsante "Carica altro" (`rcResetApp`).
`#rcUploadZone` è rimasto come avviso `.ov-empty` ("Nessun arrivo disponibile") perché il codice lo
nasconde/mostra già per id. Controllo in `test/esegui.sh`.

### «Nuova prenotazione» e «camera spostata» si decidono sul file Prenotazioni precedente (28/11/2026)

Il QM: *«molte card dicono nuova prenotazione ma non è vero»* (16 su 20 segnate). Prima
`rcAggiornaDaArrivi` confrontava i **nomi** con `guestsData`, cioè le card che quel computer aveva in
memoria dal caricamento precedente **dello stesso giorno**: un elenco vecchio o diverso su quel computer
(altra postazione, caricamento della notte, nomi letti diversi) e ospiti prenotati da giorni risultavano
nuovi. Ora `prenHandlePdf` legge il caricamento precedente (`qm_pren_ultimo`, sul cloud, anche se fatto
da un altro computer: tutte le prenotazioni che partivano da quel giorno in poi, quindi anche gli arrivi
futuri) e lo passa a `_rcSegnaNovita(guests,prec,ora)`:
- **nuova** = il **codice** della prenotazione non c'era nel file precedente (senza codice, file vecchi:
  stesso ospite per nome, `_qmNomeChiave`);
- **spostata** = stesso codice, camera diversa (`prevCamera` = quella di prima);
- i segni vecchi si tolgono sempre; **nessun confronto** (nessuna card segnata) se non c'è un caricamento
  precedente o è più vecchio di `RC_NOVITA_MAX_ORE` = 36 ore (direbbe «nuove» tutte quelle prenotate nel
  frattempo).
Il codice viaggia negli arrivi (`_prenArriviData` → `codice`) e nella card (`codice`, `_ospite`). Il vecchio
confronto per nome resta solo per il Riepilogo Reception caricato a mano (senza file precedente).
Controlli in `test/controlli.js` («nuova» e «spostata» si decidono sul file Prenotazioni precedente).

### La vista nella composizione della Registration della Galleria (28/11/2026, QM)

Proposta mostrata prima; le card col testa navy erano «troppo pesanti», scelte le **schede leggere**.
- `#rcResults` è una `.inv5-cornice.rc5`. `rcRenderTesta(manca)` (chiamata da `rcApplicaScadenza`, quindi
  a ogni ridisegno e a ogni caricamento) scrive riga oro (`#rcK`: giorno, ora del file Prenotazioni,
  arrivi), titolo-verdetto (`#rcT`), il riquadro grande `#rcNovita` («Da stampare per prime»: solo le
  camere in pastiglie `.rc5-chip`, in due gruppi, Nuove prenotazioni e Camere spostate «era …» — l'elenco
  nome per nome era troppo lungo, QM 28/11/2026; già selezionate, tocca → `rcOpenModal`; senza novità:
  «Nessuna novità»; bloccata: lucchetto e cosa manca)
  e i tre riquadri `#rcPassi`. A destra il foglio A4 disegnato, copiato dalla Galleria (`.rc5-foglio`).
- **Bloccata** finché mancano i caricamenti di oggi: come prima `#rcPanel` sparisce; il vecchio
  riquadro `#rcScadute` non si usa più (il messaggio è nel riquadro grande), resta nascosto.
- `rcBuildPreview` disegna la scheda `.rc5-card`. **Tre prove scartate dal QM il 28/11/2026**, da non
  rifare: card col testa navy e la camera nella pastiglia oro («troppo pesanti»); schede leggere con
  filo e scritta oro sulle nuove (coi dati veri 16 su 20 erano «nuove»: tutto oro, «non mi convince»);
  schede compatte su una riga con la camera in pastiglia navy («troppe pastiglie blu scuro», «troppo
  compatte»). **Ora**: scheda ariosa, tre per riga; camera grande in etichetta chiara (`.rc5-camera`,
  azzurrino con scritta blu); «Nuova» in oro o «Spostata · era …» in rosso come parola piccola in alto a
  destra (`.rc5-st`) — **poi spostato** (QM: «devono essere in altra posizione», scelta 4 fra quattro: bordo,
  fondo, sotto la camera, striscia): una **striscia sottile in cima** solo sulle schede nuove (oro, «Nuova
  prenotazione») o spostate (rosso, «Camera spostata · era …»), `.rc5-band(.sp)`; soggiorno «28/11 → 01/12 · 3 notti · 2 ospiti · BB» (trattamento in sigla) e
  canale sotto; Seleziona e Stampa in fondo. Il nome sta da solo accanto alla camera (`.rc5-nb`): con lo stato accanto andava a
  capo lettera per lettera. **La spunta è nel blu di Compass** (`accent-color`), non il
  blu elettrico del browser (QM). Stessi id (`rc-card-<i>`), `rcToggleSelect`, `preparePrint`, `rcOpenModal`.
- **Divise per struttura** (QM, 28/11/2026: «è ancora un muro», scelta B fra solo ombra e ombra+strutture):
  `rcRenderCards` mette in `#rcCardGrid` un titolo per struttura (`.rc5-gruppo-t`, nome e numero) e la sua
  griglia; ordine SoulArt, Boutique, San Liborio, Art Resort, Santa Brigida, poi «Altre camere» (`_rcGruppi`,
  controlli in `test/controlli.js`). `guestsData` resta un elenco solo: gli indici di stampa e selezione non
  cambiano. Schede bianche con ombra leggera e 16px fra l'una e l'altra.
- `rcRenderSourceLine` ora scrive una frase nella fascia verde (`#rcSourceLine`).

### Stampa delle registration card a basso consumo di toner (06/11/2026)

`PRINT_CSS`: tolta la fascia nera in testa (hotel e camera in nero su bianco con una riga), logo SoulArt con
`filter:invert(1)` (resta la scritta, sparisce il disco nero), nome dell'ospite e camera a tratto sottile,
etichette IT/EN senza fondo. **Il grigio resta di proposito** sulle intestazioni "Dati carta" e "Informativa
privacy" (scelta del QM). Circa -68% di inchiostro misurato sulla pagina. Controllo in `test/controlli.js`
("stampa a basso consumo di toner").

Tipologia sulla card col solo nome (06/11/2026): `rcRoomTypeLabel` riduce i nomi del PMS ("AS Deluxe Doppia",
"AS Junior Suite Depandance", "PC Superior"…) a **Superior, Deluxe, Junior Suite, Suite** (e Standard per il
Boutique). Junior Suite si cerca prima di Suite; un nome sconosciuto perde solo il prefisso AS/PC.

Riga delle date sulla card (06/11/2026): le sei caselle (Arrivo, Partenza, Notti, Ospiti, Tipologia, Trattamento)
stanno su **una riga sola** (`.pc-dates` in flex, scelta del QM: la versione su due righe è stata scartata), col
valore accanto alla didascalia separato da una barretta verticale più bassa della casella. Anno a due cifre su
tutta la card (`_rcAnno2`, solo sulla carta), trattamento in sola sigla (BB, HB…): "HB – Mezza pensione" non
entrava. Il caso più lungo (Junior Suite, 11 notti, HB) ci sta senza molto margine: aggiungendo testo alla riga
va riprovato. Controlli in `test/controlli.js` ("riga delle date").


## Settimana del Piano in stile «Registration Cards» (28/11/2026, QM)

`pianoRenderWeek` disegna i sette giorni come schede `.pw-day` (style.css): «Oggi» in oro, giorno,
data, fermate e partenze+cambi nei cerchi chiari (azzurro con bordo oro / arancio, vuoto se zero: il QM ha scartato i cerchi blu pieni, «troppe pallette blu»), «Tot» in
fondo; il giorno scelto ha il filo oro in alto. Niente più icone PNG né misure scritte in JavaScript:
la disposizione per smartphone sta nelle `@media` di `.pw-*` (sotto 1100px spariscono le scritte
accanto ai cerchi, che restano nel suggerimento al passaggio del mouse). Esempio nella guida di stile.

**Due strisce** (28/11/2026, QM): una per SoulArt + San Liborio e una per la Boutique (`_striscia`,
`.pw-sez`/`.pw-sez-t`/`.pw-riga`). Prima i conti erano uno solo e San Liborio era sommato alla
Boutique. Il giorno scelto si accende in tutte e due; la situazione del giorno sotto non cambia.

**San Liborio indicato** (28/11/2026, QM): nella striscia SoulArt + San Liborio, accanto a fermate e
partenze, la scritta oro «Lib», senza pastiglia né numero (`_sl`, `.pw-sl`; il QM ha scartato «SL» in pastiglia e il numero), dice che ce ne sono di San Liborio; quante, nel suggerimento al passaggio del mouse; se zero resta lo
spazio vuoto (`.pw-sl.vuoto`, invisibile) perché su smartphone i giorni restino allineati.
**Scheda stretta** (28/11/2026): sullo schermo del QM l'Overview è più stretta della finestra e «Lib»
usciva dal bordo della scheda. Ora decide la larghezza della scheda, non della finestra: `.pw-day` è
un contenitore (`container-type:inline-size`) e sotto 130px di contenuto (`@container`) le scritte
fermate/partenze lasciano il posto e «Lib» resta accanto al cerchio.

**Ordine delle righe** (28/11/2026, QM): sopra le partenze (con i cambi), sotto le fermate.

**Scritte sempre, tranne su smartphone** (28/11/2026, QM): «Lib» sta sotto la parola (`.pw-lt`, in
colonna), non accanto, così «partenze»/«fermate» entrano anche nelle schede di circa 90px. Sotto 84px
di contenuto cerchio e scritta si rimpiccioliscono; solo sotto 66px (smartphone) le scritte spariscono
e «Lib» resta vicino al cerchio. Senza San Liborio lo spazio vuoto di «Lib» si toglie quando ci sono le
scritte (altrimenti la parola stava più in alto del cerchio) e resta solo senza scritte, per allineare.

**Bordo delle fermate** (28/11/2026, QM): blu (`--accent`), non oro.

**Puntino di San Liborio, Oggi distinto dal giorno scelto** (28/11/2026, sera, QM: «ancora non mi
convince» — le cose che disturbavano erano «Lib», i colori e Oggi confuso col giorno scelto):
- «Lib» scritto è **tolto**: ora un puntino oro (`.pw-lib`) sta in alto a destra sul cerchio di
  partenze o fermate quando ce ne sono di San Liborio; quante, nel suggerimento del cerchio. Le schede
  restano tutte uguali (prima Lun aveva «Lib» sotto partenze, Dom sotto fermate). `.pw-lt`, `.pw-sl` e
  `_sl` non esistono più. Il puntino è spiegato da una legenda «● San Liborio» accanto al titolo della
  striscia SoulArt (`.pw-leg`).
- Tutte le schede sullo **stesso fondo** (`--surface`): prima quelle non scelte erano grigie e
  sembrava «diversa» la scheda normale.
- **Oggi** = scritta «Oggi» e nome del giorno in oro (`.pw-day.oggi`); **giorno scelto** = cornice oro
  tutt'intorno (`.pw-day.on`). Prima erano lo stesso filo oro in alto e si confondevano.
- **Titoli delle strisce** in grigio (`--text-muted`), non più oro: l'oro resta solo per Oggi, il
  giorno scelto e San Liborio.
- **Colori dei cerchi tutti nel blu Compass** (QM, scelta «2» fra tre proposte): partenze col fondo
  azzurrino (`--accent-bg`) e bordo blu, fermate solo col bordo blu su fondo chiaro. Scartati: arancio
  le partenze/azzurro le fermate (quelli di prima) e cerchi grigi neutri.
- **Cerchi sempre tondi** (QM: «uno è ovale, l'altro è tondo»): con due cifre il cerchio si allungava
  (`min-width` + imbottitura). Ora `.pw-n` ha larghezza fissa uguale all'altezza (28px, 24px stretto).

## Dichiarazione ISTAT — modello C/59 (18/12/2026, QM)

Vista `istat` (Operativo Quotidiano → **ISTAT JS**, fino al 18/12/2026 «Dichiarazione ISTAT»), sezione `§§ DICHIARAZIONE ISTAT` in `app.js`.

- **Perché**: il portale della Regione Campania (**Sinfonia Turismo Smart**) chiede il C/59 un giorno
  alla volta, dalla «Data Rilevazione» che decide lui (non modificabile). L'export .txt del PMS è
  rifiutato («formato non valido») ed esce **vuoto** nei giorni senza arrivi né partenze: si inserisce
  **a mano**. Riguarda **solo il SoulArt, camere Art 1, Art 2, Art 3** (`ISTAT_CAMERA`).
- **Fonte**: i PDF giornalieri **«Registrazioni» di Hotel in Cloud** (Camera · Stato · Ospite · Residenza ·
  Targa). Non esiste un PDF di un periodo: uno per giorno, si trascinano anche tutti insieme.
- **Lettura** (`_istatRighe`): le celle si separano dalla distanza tra i pezzi di testo (spazio largo ~8
  punti tra celle, 2-3 dentro la cella), non dalle intestazioni, che sono spostate rispetto ai dati.
- **Provenienza** (`_istatProvenienza`): se la Residenza è un Paese (`ISTAT_PAESI`) → Stranieri; altrimenti la
  Targa è la sigla della provincia (`ISTAT_PROV`) → Italiani. La residenza decide prima della sigla perché
  molte sigle estere coincidono con una provincia (CH, GR, RO, BG, TN…). Casi incerti segnati in rosso.
- **Conti**: arrivati/partiti per provincia o Paese; camere occupate = camere con almeno un ospite che non
  parte; «in casa stanotte» = da confrontare con «Presenti nella notte» dell'Anteprima del portale.
  Avvisi: conti che non tornano col giorno prima, residenze da controllare, giorni mancanti.
- **Dati**: solo conteggi (senza nomi), solo in `localStorage` (`qm_istat_c59`), mai sul cloud. Il pulsante
  «Inserito, vai al dopo» segna il giorno come fatto su questo dispositivo. Aprendo la vista si va
  all'ultima data caricata (`istatApri`, QM 18/12/2026).
- **Primo giorno**: il portale parte da «Presenti notte precedente 0»; gli ospiti già in casa il 01/01/2026
  sono stati inseriti come **arrivati** quel giorno.
- **Giorno senza PDF**: con Art 1-3 tutte vuote Hotel in Cloud non scarica il PDF. Il giorno compare tra i
  mancanti con il pulsante «GG/MM vuoto» (`istatVuoto`): diventa un giorno a zero da dichiarare con «Imposta a zero».
