# App standalone, Pannello di Controllo, DVR, Service worker

> Dettaglio spostato da CLAUDE.md il 24/09/2026. Si legge quando si lavora su questa parte.

## DVR — Documento Valutazione Rischi

### Scopo

Gestione dipendenti e documenti DVR per ogni società del gruppo. Dati persistiti in localStorage + KV con chiave `qm_dvr`.

**Voce sidebar**: la sezione menu che contiene il link DVR si chiama **"Fascicolo Dipendenti"** (rinominata da "Sicurezza" — la vista contiene anche anagrafica dipendenti, attestati e scadenze visite mediche, non solo il Documento di Valutazione dei Rischi in senso stretto). Aggiornare sia `index.html` (`nav-section`) sia `app.js` (`breadcrumbs.dvr`) se si rinomina di nuovo — vanno tenuti allineati manualmente, non c'è una fonte unica.

### Lista Dipendenti — Ordinamento

L'elenco dei dipendenti è ordinato con **pin fisso**:
1. **Corduas Vincenzo** — sempre primo
2. **Presta Pierpaolo** — sempre secondo
3. Contratti a termine ordinati per data scadenza (più vicina prima)
4. Tutti gli altri in ordine alfabetico

### Scadenze Contratto — Colori

| Stato | Colore | Stile riga |
|-------|--------|-----------|
| Scaduto (`daysLeft < 0`) | `var(--red)` + bg rosso | `border-left: 3px solid var(--red)` |
| In scadenza (`0 ≤ daysLeft ≤ 30`) | `var(--amber)` + etichetta `⏳ scad. gg/mm (Ngg)` | `border-left: 3px solid var(--amber)` |
| Ok (`daysLeft > 30`) | `var(--text-dim)` | nessun bordo |

### Composizione della Registration Cards (01/12/2026, QM)

La vista sta in una `.inv5-cornice.dvr5`; la testata la disegna `_dvrTesta(soc)` dentro
`#dvr-warnings` (`dvrRenderWarnings`, rifatta da `dvrRender`, dopo `dvrSave` e dopo ogni modifica
o eliminazione di un dipendente). **Prima prova scartata dal QM**: «Da guardare» con scadute e in
scadenza, prossime scadenze, tre riquadri — «le scadenze sono lontane», non servivano.
- Riga oro «SOCIETÀ · Fascicolo dipendenti», **titolo-verdetto** sui documenti («N dipendenti con
  documenti mancanti» / «Documentazione completa» / «Nessun dipendente inserito»), società in
  `.bia5-seg` (`dvrSetSoc`).
- A sinistra i **dipendenti** (`_dvrDipOrdinati`: stesso ordine di prima, vedi sopra). Per ognuno
  mansione · contratto · assunzione · scadenza del contratto (arancio entro 30 giorni, rossa se
  passata), pastiglie **Visita** e **Art. 37** (verdi/rosse da `dvrGetMissing`; Corduas non le ha,
  come prima), nome → `dvrEmpOpenModal`, cestino → `dvrEmpDelete` (con conferma).
- A destra il foglio **Figure della sicurezza**: RSPP, RLS, Preposto, addetti antincendio e primo
  soccorso (nomi dagli elenchi di sempre), ultima revisione del Documento DVR; ruolo scoperto in
  rosso; ogni riga apre il suo riquadro (`_dvrVai`).
- Il pannello «Lista Dipendenti» è stato tolto (l'elenco sta in alto); `#dvr-list-dipendenti`
  resta nascosto perché `dvrRenderDipendenti` non fallisca. Il vecchio riquadro rosso
  «documentazione incompleta» non c'è più: lo dicono il titolo e le pastiglie.
- **Per reparto, senza Corduas** (01/12/2026, QM): Reception, Housekeeping, Breakfast,
  Amministrazione, poi «Senza reparto». `_dvrReparto`: vale il campo **Reparto** della scheda
  (`reparto`, select nella scheda del dipendente, «Automatico» = vuoto); poi i posti fissi; poi la
  mansione (parole chiave); poi l'organico dei turni (`DEPTS`, «Cognome I.»).
- **Posti fissi** (`DVR_PERSONE`, per cognome, 01/12/2026, QM): Presta e Vatiero primi in Reception
  (GE.RI.ART / BOOKING ELITE), gli altri della Reception in ordine alfabetico (`_dvrOrdinaReparto`),
  i notturni in fondo con l'etichetta «notturno» (Abdelrahim, Grieco, o «night»/«notturno» nella
  mansione, `_dvrNotturno`); Basile → **Manutenzione** (reparto nuovo, prima di Amministrazione;
  anche ogni manutentore e il reparto `mt` dei turni); Ivasco → Amministrazione con l'etichetta
  «general manager». Gli altri reparti tengono l'ordine di sempre (`_dvrDipOrdinati`).
- Nell'organigramma **un nome per riga**, tutti (`.dvr5-nomi`).
- **Organigramma** nell'ordine del QM: Preposto, RLS, addetti antincendio, addetti primo
  soccorso, RSPP, poi Documento DVR.
- **Protezione** (01/12/2026): i testi passano da `_esc` anche nei riquadri di sotto
  (`dvrRenderPanel`), nel vecchio elenco e nei valori delle schede (`dvrOpenModal`,
  `dvrEmpOpenModal`).
- Organigramma: il Documento DVR mostra la data una volta sola (`_dvrDocTesto`), tre nomi →
  «e 1 altro». Con le finestre affiancate: due colonne compatte (vedi `docs/interfaccia.md`).
- Tutti i testi della testata passano da `_esc`. Controlli in `test/controlli.js` («DVR nella
  composizione della Registration Cards»).

---

## Service Worker (`sw.js`)

Versione corrente: **`qm-v26`**. Pattern:
- **Proxy/KV/Google Sheets/cataloghi barcode** → sempre network, mai cache
- **HTML files** → **sempre rete, mai cache** (`cache:'no-store'`, nessun ripiego). Non è una svista: la copia salvata veniva servita quando la rete al risveglio non rispondeva subito — cioè all'apertura dell'app da spenta — e riapparivano versioni vecchie all'infinito. GitHub Pages manda inoltre `cache-control: max-age=600` sugli HTML, quindi senza `no-store` il telefono riusa comunque la pagina per 10 minuti. **Prezzo accettato**: senza rete le pagine non si aprono (vivono di dati cloud, e una pagina vecchia che mostra numeri sbagliati è peggio di una che non si apre)
- **Asset statici** → cache-first (il cache buster gestisce gli aggiornamenti)

### UN SOLO service worker per tutto il sito — non reintrodurne uno per app

`sw.js` è registrato da `index.html`, `housekeeper.html`, `controllo-mattino.html`,
`inventory.html` e `dvr.html`. `breakfast.html` non ne registra nessuno (mai avuto).

Fino al 2026-08-18 esistevano **quattro** service worker (`sw-housekeeper.js`,
`sw-inventory.js`, `sw-dvr.js` e questo), ognuno registrato dalla propria app ma tutti
**sullo stesso scope radice**. Il browser tiene un solo service worker per scope: ogni
app che si apriva *sostituiva* la registrazione della precedente, e all'attivazione
eseguiva `caches.keys().filter(k => k !== CACHE).map(delete)` — cancellando quindi le
cache delle altre app, che non riconosceva come proprie. Le pagine venivano così servite
a intermittenza da versioni diverse (sintomo osservato: lo splash a volte vecchio a volte
nuovo, senza una regola apparente). Tre dei quattro avevano anche perso il
`cache:'no-store'` sull'HTML, che peggiorava la cosa ma **non ne era la causa**.

I tre file per-app (`sw-housekeeper.js`, `sw-inventory.js`, `sw-dvr.js`) sono stati
**eliminati** il 2026-08-20, a migrazione conclusa: nessuna pagina li referenziava più. Se
un dispositivo molto vecchio provasse ancora a registrarli, `register()` fallisce e il
`.catch()` già presente lo assorbe — l'app resta usabile, semplicemente senza service
worker finché non ricarica. **Non reintrodurli.** Se serve cambiare la strategia di cache,
si cambia solo qui.

`sw-controllo-mattino.js` è legacy e si auto-disinstalla. Non modificarlo.

---

## Registration Cards Galleria — un'app a sé, fuori da Compass

### Seconda porta: dentro Compass Ops (24/11/2026)

Richiesta del QM: Registration Cards anche **dentro Compass Ops**, come seconda posizione. Il
collegamento sul desktop dei colleghi (`registration-galleria.html`) resta com'è e funziona
uguale. In Compass Ops c'è il gruppo **Gestione Check-in** (era «Ricevimento», rinominato dal QM il 24/11 come le altre sezioni) in cima al menu con la voce
«Registration Cards» (bollino NEW per 5 giorni: dal 24 al 28/11): `gbRcEntra()` crea **una volta sola** un
`iframe` (`.gb-rc-frame`) su `registration-galleria.html?dentro=1`, così cambiando voce e
tornando le schede caricate restano. Con `?dentro=1` la pagina toglie splash e intestazione
(`html.rc-dentro`), e `_qmRicarica` tiene il parametro quando si aggiorna da sola. È la
stessa pagina dello stesso sito: il PDF si legge e si stampa nel riquadro (la stampa parte
dal riquadro e stampa solo le schede), i dati degli ospiti non passano da Compass Ops. **Dal
01/01/2027 l'interruttore del Pannello App non vale lì dentro**: spegne solo il link. Controlli in `test/galleria.js`.

### Card identica a quella di Compass (03/12/2026, QM)
La card che si stampa e si vede in anteprima è la **copia meccanica** di quella di Compass (`cardHTML`,
`PRINT_CSS`, `rcPrintHtml`, `rcAnteprima`: stessi nomi di app.js salvo `rcCardHTML→cardHTML`): sei caselle su
una riga, basso toner, anno a due cifre, anteprima = pagina A4 di stampa dentro un iframe, stampa dall'iframe
`#printIframe`. Spariti il vecchio `@media print`, `#printArea` e lo stile `.mp`. Il PDF «Arrivi» ha
`«101 / AR_GL TRP Cognome Nome 3 BB 3/12 - 5/12 note»` (`parseGuests`): **SB = Santa Brigida**, **AR_* = «Art
Resort Galleria Umberto»** (nome in testa), il codice dopo è la **tipologia** (TPL/TRP Triple, SUP, DLX, JS).
Le camere di Santa Brigida si scrivono **SB1, SB5…** (nel PDF 001, 005…). Le righe **«Blocco»** (0 persone)
non hanno card. **Niente origine**: nel PDF non c'è per tutte (le note la dicono solo a volte) e una card sì e una
no non va bene (QM). Il vecchio formato di PDF (senza struttura e tipo) si legge ancora (`parseGuestsVecchio`).
Controlli in `test/registration.js` (contesto a parte in `test/node.js`; il ramo osascript di `esegui.sh` non li
esegue).

### Schermata iniziale (24/11/2026)

Approvata dal QM. Sopra il riquadro di caricamento: data di oggi, titolo e le due strutture.
Accanto, «Cosa si stampa»: un foglio A4 **disegnato** in CSS (`.foglio`, nessun nome, nessun
dato), nascosto su smartphone. Sotto: i tre passi e la fascia verde «I dati degli ospiti
restano su questo computer». Tutto sta in `#rcHome`: `showProc`/`showError`/`resetApp`
nascondono e mostrano quello (non più solo `#uploadZone`). Il pulsante «Scegli il PDF» non ha
`onclick`: il clic sale al riquadro, che apre la scelta del file.

`registration-galleria.html`. È il file HTML che i colleghi dell'altra struttura già usavano
per generare le registration card: legge il PDF arrivi del PMS con pdf.js **dentro il
browser** e stampa le schede A4 (dati carta di credito e firma inclusi, da compilare a
mano). Il loro codice non è stato riscritto: è quello, con in più l'aggiornamento
automatico e la veste grafica Compass.

**Perché non è una vista dentro Compass**: i colleghi non hanno (e non devono avere) accesso
a Compass, che resta il pannello del QM. Serviva una pagina loro, con un indirizzo loro.

**Non manda NIENTE sul cloud, ed è una scelta, non una dimenticanza.** Legge il PDF nel
browser e stampa: nomi degli ospiti, date, camere e dati della carta non escono da lì.

**Dal 02/09/2026 non tocca il cloud in nessun modo, e quindi non compare più nel Pannello
App.** Fino a quel giorno mandava due sole cose — acceso/spento (chiave `rc` in
`qm_app_status`) e l'orario dell'ultimo utilizzo (`qm_rc_last`) — ed era per questo che
aveva una scheda nel pannello. Sono state tolte quando l'accesso al Worker è stato
riservato ai dispositivi abilitati: restare agganciata avrebbe voluto dire chiedere un
lasciapassare anche ai colleghi della Galleria, che usano l'app solo per stampare le
schede e non hanno niente a che fare con Compass. **Il prezzo, accettato consapevolmente:
dal Pannello App non si spegne più da remoto e non si vede più quando è stata usata.** Se
serve fermarla, si toglie il file o si cambia il link.

**Dal 23/11/2026 è di nuovo nel Pannello App, con interruttore e ultimo utilizzo** — vedi
«Registration Cards nel Pannello App» in fondo a questo file. Il paragrafo qui sopra racconta
perché era stata staccata; la soluzione nuova non chiede nessun codice ai colleghi.

Per questo non ha (e non deve avere) la schermata di abilitazione delle altre cinque app.
Un controllo in `test/esegui.sh` verifica che non le rientri dentro una `fetch` verso il
Worker: succederebbe in silenzio e l'app smetterebbe di funzionare in Galleria.

Ha anche l'aggiornamento automatico delle altre app (`QM_APP_BUILD` + confronto ETag), con
una guardia in più: non si ricarica mentre è aperta l'anteprima di una scheda.
`strumenti/versione.sh` la include nell'elenco delle app di cui aggiorna `QM_APP_BUILD`.

**Veste grafica allineata a Compass** (02/09/2026): token `--accent` navy / `--gold`,
topbar navy con filo oro e stella della bussola, card con bordo superiore oro e
intestazione navy, e lo **splash** delle altre app (bussola con ago che ruota ed eco radar,
"Compass QM" + nome dell'app) a ogni apertura — saltato sui ricaricamenti, altrimenti un
aggiornamento automatico sembrerebbe una riapertura. **Il CSS di STAMPA e l'anteprima
`.mp` non sono stati toccati**: quella è la scheda che si consegna all'ospite, non
l'interfaccia.

**La scheda stampata segue lo stesso linguaggio** (02/09/2026): bordi delle sezioni navy
invece che neri, fasce di sezione in azzurro tenue, etichette IT/EN come pastiglie navy
piene. **L'intestazione è a FONDO BIANCO**, con titolo e numero camera in navy e il filo
oro sotto: la prima versione la riempiva di navy pieno, ed è stata rifatta subito — un
blocco pieno alto ~20mm su tutta la larghezza, per ogni ospite di ogni giorno, consuma
troppo toner. È l'unico riempimento a copertura piena che c'era; le fasce di sezione
rimaste sono azzurro chiarissimo. **Se si ritocca questa scheda, non reintrodurre fondi
pieni.** **Il testo resta nero**: su una stampante in
bianco e nero il navy diventa grigio scuro e un testo grigio si legge peggio; l'oro è solo
decorativo, quindi stampato in monocromatico non porta via nessuna informazione. Nessun
marchio Compass sul foglio: è un documento che si consegna all'ospite, non uno strumento
interno.

**Ogni scheda usciva con una SECONDA PAGINA BIANCA dietro** — un foglio sprecato per ogni
ospite, difetto presente fin dall'origine. `.print-page` è alta `297mm` esatti e ha i suoi
margini interni (11/13mm), ma i margini di stampa del browser si sommano: il foglio non
entra nell'area stampabile e trabocca. Risolto con `@page { size: A4; margin: 0; }` dentro
il blocco di stampa. Verificato generando il PDF con Chromium prima e dopo: 2 pagine contro
1, e con due ospiti 2 pagine (non 4). La riga della firma resta dentro il foglio (misurata:
contenuto 1123px = altezza pagina, firma a 1064).

**pdf.js arriva da un CDN e la sua assenza non deve uccidere la pagina**: la riga
`pdfjsLib.GlobalWorkerOptions.workerSrc = …` in cima allo script lanciava un errore che
portava giù *tutto* il resto — la pagina restava a schermo ma inerte, e il riquadro di
caricamento non rispondeva senza dire perché (visto dal vivo provando la pagina senza
rete). Ora c'è `PDF_OK` e, al caricamento di un file, un messaggio esplicito.

**La sentinella di `test/esegui.sh` la include** nel giro delle app standalone, quindi vale
anche qui il controllo che `qmKvSet` non chiami se stessa.

Difetti noti del file originale, **non toccati** perché è la loro app e funziona sui loro
export — da sistemare solo se lo chiedono:
- il parser è una `RegExp` sul testo concatenato: un nome andato a capo nell'export lo
  spezzerebbe (Compass per lo stesso motivo legge le colonne per posizione, vedi
  `_prenParse`);
- l'anno si prende dall'intestazione del PDF e vale per arrivo **e** partenza: un soggiorno
  a cavallo di capodanno (30/12 → 02/01) darebbe notti negative, quindi `—`.

---

---

## Richieste di turno — `richieste.html` (06/12/2026, QM)

La pagina con cui i dipendenti di **tutte** le strutture chiedono una preferenza di turno, al
posto del modulo Google «Richiesta Preferenza di Turnazione» (che non controllava l'anno: «26»
o «0026» passavano e la mail di conferma partiva lo stesso). Il QM ha scelto la versione **B
a passi**: 1) nome, reparto, email; 2) calendario con barrati i giorni oltre la scadenza del
mercoledì della settimana prima (`_richPrimoGiorno`); 3) preferenza e motivazione. Logo
Compass QM, mai quello di un hotel.

- **Stesso foglio di prima**: Worker `/richieste/invia` → `doPost` dello script del foglio
  «RISPOSTE AL LINK TURNAZIONE», che aggiunge una riga a «Risposte del modulo 1» con le
  colonne del modulo (ora, nome, reparto, data della richiesta, giorno, preferenza,
  motivazione, email) e manda la mail di conferma. Compass e OPS leggono come sempre
  (`doGet` invariato). Copia dello script in `strumenti/richieste-foglio.gs`: si incolla
  nell'editor Apps Script del foglio e si ripubblica **lo stesso deployment** (Gestisci
  deployment → modifica → nuova versione), così l'indirizzo `TURNI_PREF_URL` non cambia.
  **Pubblicato il 06/12/2026 come versione 3** (permessi FormApp/MailApp dati dal QM con
  `controllaPermessi`; 572 richieste lette come prima). Il progetto ha due deployment attivi
  «Senza titolo»: quello giusto è `AKfycbzCbHx…`.
- **Elenchi** (nomi, reparti, preferenze): `doGet ?elenco=1` li legge **dal modulo Google**
  (menu a tendina dei nomi, «Reparto», «preferenza»), tenuti 10 minuti. Un collega nuovo si
  aggiunge nel modulo, come prima.
- **Nessuno vede richieste di altri né l'esito** (QM: «per evitare attriti»): niente storico,
  niente «hai già una richiesta quella settimana», niente accettata/rifiutata nemmeno in mail.
- **Ritocchi del 06/12/2026 (QM)**: testo base 17px; dalla seconda volta, se il telefono
  ricorda nome, reparto ed email ancora validi (`_richConosciuto`), si parte dal calendario
  con la barra `.chi` e «Cambia»; sul calendario «Puoi chiedere da lunedì …» al posto della
  nota generica; guida «Salvala sulla schermata Home» (`_richHomeTesto`, iPhone/Android, via
  con «Fatto», chiave `cq_rich_home`, nascosta se aperta dall'icona) e icona
  `img/compass-home-180.png` (`apple-touch-icon` + `richieste.webmanifest`). Scartato: la
  spiegazione delle sigle AC/AG/CC/CG.
- **Perché il mercoledì** (QM, 06/12/2026): il capo ricevimento controlla le richieste il
  mercoledì e pubblica la turnazione il venerdì. Mercoledì è incluso fino a mezzanotte (ora
  del server di Google, Europe/Rome). Esempio confermato dal QM: giovedì 10/12 non si chiede
  più martedì 15/12, si parte da lunedì 21/12.
- **Fuori tempo limite** (06/12/2026, QM): i giorni oltre la scadenza restano barrati ma si
  possono toccare: si apre la finestra «Fuori tempo limite» (`richTardi`, `_richScadenza`)
  con la settimana, il mercoledì che era l'ultimo giorno utile e da quando si può chiedere; la
  richiesta non si accoglie (lo script del foglio la rifiuta comunque).
- **Più giorni solo per le ferie** (06/12/2026, QM): scegliendo una preferenza con «ferie»
  compare il calendario «Altri giorni di ferie (facoltativo)» (`_ferieHtml`,
  `richFerieGiorno`, al massimo 15, `RICH_MAX_FERIE`); per le altre preferenze una nota dice
  che si può solo per le ferie. La pagina manda `giorni` (`_richGiorniInvio`, ordinati e senza
  doppioni); lo script scrive **una riga per giorno** nel foglio (Compass le legge come
  sempre) e manda **una sola mail** con tutti i giorni. Lo script rifiuta più giorni se la
  preferenza non è ferie. Script pubblicato come **Versione 4** (06/12/2026 20:32) sullo
  stesso deployment `AKfycbzCbHx…`; accetta ancora il vecchio `giorno` singolo.
- **Interruttore** `qm_rich_status` nella riga «Richieste di turno» delle Applicazioni:
  **parte spento** e una chiave mancante vuol dire spenta (`richiesteAttiva`, `_richAttivaDa`).
  Spenta, la pagina dice «non ancora attiva» e il Worker accetta solo prove dal QM
  (`richiesteAmmessa`). Accenderla chiede conferma. Fuori da `qm_app_status`/`MS_APPS`, dove
  una chiave mancante vale accesa.
- **Prova**: pulsante «Prova» della riga → `richieste.html?prova=1` col lasciapassare del QM:
  niente riga nel foglio, solo la mail con «[PROVA]».
- Il telefono ricorda nome, reparto ed email (`cq_rich_io`, solo lì).
- Freni nello script: 5 invii l'ora per indirizzo, 60 in tutto; giorno fra la scadenza e 400
  giorni; nome, reparto e preferenza solo dagli elenchi.
- **PASSAGGIO FATTO il 06/12/2026 sera**: interruttore acceso dal QM (`/richieste/elenco` →
  `attiva:true`), poi sul modulo vero testata, colore, titolo e chiusura col messaggio qui
  sotto. Verificato da fuori: il modulo mostra il rimando, la pagina nuova parte senza
  lasciapassare, Compass legge ancora il foglio. Copia di anteprima cestinata (Drive).
  Per riaprire il modulo vecchio in emergenza: Moduli Google → Pubblicazione → «Accetta
  risposte» (prima rimettere il titolo «Richiesta Preferenza di Turnazione»).
- **Passaggio** (quando il QM approva): immagine in testata del vecchio modulo con il logo
  Compass e «Le richieste si sono spostate», tema blu, modulo chiuso con il messaggio e il
  link nuovo; «Invia una copia della risposta» del modulo va spento (la conferma la manda lo
  script).
  **Approvata dal QM il 06/12/2026** sulla copia «ANTEPRIMA chiusura – Richieste di turno»
  (id `1PKjLJZl_Jpd7vven7i0sXvjYduH_ra2QN6eXajHqp9w`, da cestinare dopo): testata
  `img/testata-richieste.png` (presa «Tramite URL» da compass-qm.com), colore `#39537a`,
  titolo «Da oggi le richieste di turno si faranno solo dal nuovo link» + 14 spazi non separabili (U+00A0) + «▼»: la freccia va a capo e cade al centro su un telefono da 375px (a capo vero e centratura il titolo non li accetta; gli spazi braille U+2800 si vedono come puntini), messaggio di chiusura
  `https://compass-qm.com/richieste.html` + riga vuota + «Apri il link e salvalo sulla
  schermata Home del telefono.» in caratteri grassetto Unicode. Già scartati: emoji 👇
  («allucinante»), tutto nel titolo («assolutamente no»). Il messaggio di un modulo chiuso
  ha misura fissa (14px, il tema non lo tocca) e niente formattazione; «Riprendi la
  raccolta…» lo vede solo il proprietario.

## Pannello di Controllo — due voci: Applicazioni e Sicurezza

Dal **06/09/2026** la sezione di menu si chiama **Pannello di Controllo** e contiene tre voci:

| Voce | Vista | Cosa c'è | Risponde a |
|---|---|---|---|
| **Applicazioni stand alone** | `view-miniapp` | le 6 schede con stato, interruttore on/off e link (5 app di Compass + Gestione Biancheria della Galleria) | *le app sono accese e aggiornate?* |
| **Sicurezza** | `view-sicurezza` | copia di sicurezza dell'archivio, dispositivi abilitati (`#qmDispositivi`) | *chi entra, e cosa c'è al sicuro* |
| **Stato del sistema** | `view-sistema` | scheda di diagnosi (`qmRenderStatoSistema()`) + **pallino** nella voce di menu | *le macchine funzionano* |

Sistema oggi ha **una scheda sola**: è il posto dove finiranno le prossime diagnosi. Se fra
qualche mese fosse ancora l'unica, tanto vale riunirla a Sicurezza — una vista con un solo
riquadro non giustifica una voce di menu (stessa ragione per cui la sezione "Biancheria" è
stata eliminata).

Prima stavano nella stessa vista, ma sono due mestieri diversi: le app si accendono e si
spengono nell'operatività quotidiana, dispositivi e backup si toccano di rado e per motivi di
sicurezza. I ganci in `setView` seguono i pezzi: `qmRenderDispositivi()` e `qmRenderBackup()`
girano su `sicurezza`, `miniappRender()` su `miniapp`.

**Attenzione ai doppioni in `pageTitles`/`breadcrumbs`**: sono oggetti letterali su una riga
sola e una chiave ripetuta **vince l'ultima**. Aggiungendo `miniapp:'Pannello di Controllo'`
in testa restava attiva la vecchia `miniapp:'Strumenti'` più avanti, e la briciola non
cambiava. Cercare sempre `grep -o "miniapp:'[^']*'"` dopo averle toccate.

### Scopo (vista Applicazioni)

Vista `miniapp` — pannello di controllo per le 5 app standalone (Housekeeping, Breakfast, Distribuzione Culligan, Inventari Detersivi, DVR). Non è più un semplice elenco di link con contatore accessi: mostra uno **stato colorato** con KPI operativo per ciascuna app, un **toggle on/off** che può disattivarle da remoto, e un **avviso toast** per Breakfast.

### Layout

Griglia mosaico a **3 colonne fisse** (`grid-template-columns:repeat(3,minmax(0,1fr))`) — non `auto-fit`, perché con 5 card l'ultima riga (2 card) andava a stiracchiarsi in modo disomogeneo rispetto alle 4 sopra.

**Icone: badge navy/oro, non più le foto PNG** (06/09/2026). `.miniapp-ico-badge` in `style.css` ha lo stesso impianto di `.nav-icon-badge` (cerchio `--accent`, anello `--gold`, SVG bianco), 36px invece di 38 per stare nella riga della scheda. Gli SVG sono **gli stessi della voce di menu corrispondente**, copiati da lì: scopa (Operativa HKP), tazza (Breakfast Sheet), goccia (Distribuzione Culligan), scatola (Inventari), scudo (DVR). Non sono due varianti della stessa idea: sono lo stesso disegno in due posti, e **se se ne cambia uno va cambiato anche l'altro** — non c'è una fonte condivisa. I PNG in `img/icons/` restano nella cartella ma non sono più referenziati dalle schede.

### «Da sistemare», scheda Compass OPS larga e voce «Stato del sistema» (21/11/2026, QM)
- **Stato del sistema** (`miniappRenderSalute`): **voce di menu sua** (QM, 21/11/2026: non dentro Applicazioni; «Come sta Compass» scartato come poco professionale)
  — vista `sistema`, con quattro riquadri in cima — copia su Drive
  (`qm_backup_ultimo`, arancio oltre 30 ore), Worker (versione = `WORKER_VERSIONE_ATTESA` e porta
  chiusa), scritture di oggi su 1.000 con barra (`/consumo`), salvataggi (sospese/errori da
  `_qmStatoSistema`), e sotto il dettaglio di prima (`qmRenderStatoSistema`). Il pallino
  `navStatoDot` sta sulla sua voce.
- **Da sistemare** (`miniappRenderDaSistemare`, regole nella funzione pura `_msDaSistemare`):
  **dal 26/11/2026 sta in cima all'Agenda** (QM: «sposta cose da fare in agenda»), non più in
  Applicazioni; si ridisegna entrando in Agenda (`setView`), non a ogni modifica. Compare solo se c'è qualcosa. Planning della settimana prossima mancante (solo sabato e domenica, in rosso:
  il turno esce di sabato, QM 03/12/2026), settimane mancanti in Turni archiviati, consumi di ieri non inseriti
  (SoulArt/Boutique → Consumo Biancheria; Art Resort/Santa Brigida → apre Compass OPS),
  recensioni Booking senza risposta da 10–15 giorni (stessa finestra dei 15 giorni dell'Overview),
  contratti DVR scaduti o entro 30 giorni. Ogni riga porta alla pagina (`miniappVai`).
- **Scheda Compass OPS** a tutta larghezza (`.miniapp-card-larga`, `_miniappOpsRighe`): ultimo
  giorno di consumi per Art Resort e Santa Brigida (arancio se manca ieri), **ultimo accesso col
  PIN** alla Gestione Turnazione (`qm_pin_ultimo` {ts, chi}, lo scrive il Worker a ogni PIN giusto)
  e l'**interruttore della sola Gestione Turnazione** (`qm_bg_turnazione` {attiva}). La chiave è
  `qm_` apposta: il codice della Galleria scrive le `bg_*` e potrebbe riaccenderla. Spenta, il
  Worker (dal 2026-11-21a) risponde **423** ad apri/rinnova/dati/storico (dal 2026-11-23a anche presenze/presenze-salva) e la Galleria mostra
  «Momentaneamente spenta» al posto del PIN, chiudendo anche se era aperta.

### Stato colorato per card — `miniapp*Status()`

| App | Funzione | Verde | Ambra | Rosso | KPI mostrato |
|-----|----------|-------|-------|-------|--------------|
| Housekeeping | `miniappHkStatus()` | Piano caricato e aggiornato a oggi | Piano caricato ma non per oggi | Piano non caricato | `ore HH:MM` da `qm_ts_pianoTs` |
| Breakfast | `miniappBkfStatus()` | Report presente per oggi | Report caricato ma non per oggi | Report non caricato | `ore HH:MM` da `qm_ts_bkfTs` |
| Distribuzione Culligan | `miniappCmStatus()` (async) | Giro completato, **oppure** giro finito con qualche camera saltata | Giro in corso (ultima attività < 90 min) | Nessun controllo oggi dopo le 12 | `ore HH:MM` — max di `rs.ts` tra le camere di oggi |
| Inventari Detersivi | `miniappInvStatus()` | 0 prodotti sotto soglia | 1-2 sotto soglia | ≥3 sotto soglia | `SA gg/mm · AR gg/mm` — data ultima consegna ricevuta per magazzino (`tsRicevuto` degli ordini `status:'ricevuto'`) |
| DVR & Compliance | `miniappDvrStatus()` | Nessun contratto in scadenza | Contratti in scadenza ≤30gg | Contratti già scaduti | conteggio contratti interessati |

**"Giro in corso" non dura più fino a mezzanotte** (07/09/2026): pretendeva che risultassero
visitate **tutte e 22** le camere, ma qualcuna si salta di proposito — libera, o non c'era
bisogno di entrarci — e la scheda restava arancione su un giro chiuso alle 14. Ora dopo
`CM_FINE_GIRO_MS` (un'ora e mezza) di silenzio il giro è considerato finito e la scheda dice
**quante camere sono state fatte** (`18 camere su 22`) invece di raccontare che è ancora in
corso. Il giro dura una decina di minuti, quindi una pausa di un'ora e mezza non è una pausa.

**Nota**: i KPI mostrano un **orario/data reale** (da timestamp di aggiornamento dati), non un conteggio — prima Housekeeping/Breakfast/Culligan mostravano "N cambi camera" / "N coperti" / "N camere da visitare", giudicati poco utili; ora mostrano quando il dato è stato aggiornato l'ultima volta, coerente con lo scopo "pannello di controllo".

### Toggle on/off — `qm_app_status`

Ogni card ha un interruttore (`miniappToggleApp(key)`, key ∈ `hk|bkf|cm|inv|dvr`) che scrive su una chiave KV condivisa:

```js
const MINIAPP_KEYS = ['hk','bkf','cm','inv','dvr'];
let _appStatus = {};  // qm_app_status: { hk:true, bkf:false, ... } — assente/true = attiva
```

**Su smartphone** (30/11/2026): sotto i 640px la regola generale delle `.inv5-tab` nasconde la
4ª colonna, che nella tabella delle app (`.ms-tab`) è «Accesa», cioè gli interruttori: per qualche
giorno dal telefono non si potevano più accendere e spegnere le app. Ora la `.ms-tab` è esclusa da
quella regola e al suo posto si nasconde «Chi la usa». Sentinella in `esegui.sh`.

**Lato app standalone**: ciascuno dei 5 file (`housekeeper.html`, `breakfast.html`, `controllo-mattino.html`, `inventory.html`, `dvr.html`) ha, subito dopo la dichiarazione di `PROXY`, una funzione `qmCheckAppStatus()` che legge `qm_app_status` (`cache:'no-store'`) e, se il proprio flag è `false`, mostra un overlay fullscreen `#qm-maintenance-screen` (logo Compass + "Applicazione in aggiornamento") al posto della UI normale.

**Ricontrollo mentre l'app resta aperta**: `qmCheckAppStatus()` gira al caricamento, su `visibilitychange` (quando l'app torna in primo piano) e ogni 60s via `setInterval`, **solo mentre l'app è a schermo** — necessario perché un'app rimasta aperta in background su uno smartphone (icona home screen mai chiusa) non rileggerebbe mai lo stato senza questo. Se il fetch fallisce (rete assente), l'app **resta utilizzabile** (fail-open) — non blocca mai per un problema di connessione.

**Non implementato**: contatore accessi per dispositivo (rimosso su richiesta esplicita — "non si è rivelato utile"). Le funzioni `loadHkAccessStats`, `loadBkfAccessStats`, `loadDvrAccessStats` e il toggle "escludi questo dispositivo" sono stati eliminati insieme alle relative sezioni UI. **Dal 04/09/2026 anche le app hanno smesso di scriverlo**: `qm_hk_access` / `qm_bkf_access` / `qm_dvr_access` costavano una lettura e una scrittura a ogni apertura per un dato che nessuno leggeva più, e le scritture sul piano gratuito sono 1.000 al giorno. Se un domani servisse contare gli accessi va ripensato: non un contatore riscritto da ogni dispositivo a ogni apertura.

### Avviso toast — solo Breakfast (`qm_bkf_banner`)

Messaggio scritto dalla dashboard, mostrato come toast temporaneo (10s) su `breakfast.html`, **solo quando si è sulla tab "Analisi"** (attenzione: nel codice quella tab è `switchTab('report')` — non un sub-tab `_ddtBkfTab==='analisi'` dentro Ordini/Acquisti, che esiste ma non è mai raggiungibile da nessun bottone della UI. Il bottom-nav di `breakfast.html` è: Servizio→`day`, Acquisti→`orders`, **Analisi→`report`**).

```js
const BKF_BANNER_KEY = 'qm_bkf_banner';
let _bkfBanner = { enabled: false, message: '' };
```

- Interruttore acceso/spento **indipendente** da quello dell'app (`miniappToggleBkfBanner()` vs `miniappToggleApp('bkf')`).
- Campo testo libero + pulsante "Salva avviso" (`miniappSaveBkfBanner(btn)` — mostra "✓ Salvato" per 1.5s sul bottone stesso, poi torna al testo originale: è solo conferma visiva, non un errore se sembra "tornare indietro").
- **Il messaggio si scrive su più righe** (19/09/2026): era un `<input type="text">`, cioè una finestra da una riga su cui un avviso di due frasi si rileggeva solo scorrendo con le frecce — ed è rileggendolo che ci si accorge di un refuso. Ora è un `<textarea>`, e gli a capo sono l'unico modo di separare *cos'è successo* da *cosa devo fare*. Tre punti che devono restare allineati:
  - **il valore sta fra i tag, non in un attributo**: va protetto da `&` e `<` (con l'`<input>` bastavano le virgolette). Un nome di prodotto con una `&` sfigurerebbe la casella al primo ridisegno.
  - **gli a capo si conservano** — `_bkfBannerTesto(v)` normalizza i soli CRLF di Windows, toglie gli spazi a fine riga e taglia ai bordi (uno spazio in cima diventerebbe una riga vuota sull'avviso). **Non rimettere un `.trim()` secco sul valore grezzo**: quello va bene, è il `replace` degli a capo con spazi che romperebbe tutto.
  - **sul telefono serve `white-space:pre-line`** su `#qm-banner-toast-text` (`breakfast.html`): `textContent` conserva gli a capo nel dato, ma senza quella regola il browser li rende come semplici spazi e le righe tornano una sola — l'avviso sembrerebbe salvato male, mentre il difetto è nella resa.
- **La casella cresce con il testo** (`_bkfBannerAltezza`/`_bkfBannerAltezzaTutte`), e non ha l'angolo da trascinare (`resize:none`): un'altezza scelta a mano verrebbe sovrascritta al tasto successivo. `_bkfBannerAltezzaTutte()` va richiamata **anche all'apertura della tendina** (`miniappToggleAvvisi`): a pannello chiuso `scrollHeight` vale 0, quindi l'altezza si può misurare solo quando è a schermo.
- **Aprendo gli Avvisi la pagina ci scorre** (02/12/2026, QM: «quando clicco su avvisi app breakfast la pagina deve scorrere su avvisi»): il riquadro si apre sotto la tabella delle app, fuori dalla vista. `miniappToggleAvvisi` fa `scrollIntoView` (block `start`, morbido) su `#miniapp-avvisi-corpo` solo all'apertura; scorre `.content`, non la finestra. Controllo in `test/controlli.js` («aprendo gli Avvisi la pagina scorre»).
- In `breakfast.html`: `qmCheckBanner()` viene chiamata su `visibilitychange`→visible e dentro `switchTab()` quando `tab==='report'`; si nasconde subito se si esce da quella tab. Non è nel polling periodico (quello è solo per il check on/off dell'app).
- **Compare a ogni apertura, dura 10 secondi, si chiude al primo tocco** (19/09/2026). Tre cose che vanno tenute insieme, tutte verificate guidando l'app con Playwright:
  - **All'apertura aspetta lo splash.** Lo splash copre tutto per 3 secondi e sta a `z-index:99998` contro i 9998 del toast: l'avviso partiva sotto il velo e ne bruciava metà. `qmCheckBanner` rimanda quando trova `#qm-splash` (un'attesa sola, non una per chiamata — `_bannerAttesaSplash`).
  - **La chiamata iniziale è su `DOMContentLoaded`, non a metà script.** Più sotto c'è `let _activeTab` **nella stessa `<script>`**: in quel punto è in zona morta e `typeof _activeTab` **lancia** (non vale `'undefined'` come per una variabile mai dichiarata), il `try/catch` se lo mangiava, e **a ogni ricaricamento — compreso quello dell'aggiornamento automatico — l'avviso non compariva affatto**. Stessa famiglia del difetto `kvGet`: un `catch` attorno a una chiamata di rete che nascondeva un errore di programmazione.
  - **Il tocco che lo fa comparire non lo chiude**: gli ascoltatori (`pointerdown`/`touchstart`, in **cattura**, così vale anche toccando qualcosa che ferma la propagazione) si attaccano dopo `QM_BANNER_GRAZIA_MS=400`. Senza, il clic su una voce del menu in basso — che è ciò che fa comparire l'avviso di quella schermata — risaliva fino a `document` e lo spegneva all'istante.
  - `qmBannerNascondi()` spegne **timer e ascoltatori**, non solo `display:none`: `switchTab` faceva il solo `display:none` e il timer del vecchio avviso restava vivo, pronto a spegnere quello nuovo prima del tempo.
- **Avvisi programmati** (05/10/2026). Per ogni schermata: l'avviso **attuale** (interruttore + «Inizio»/«Fine» facoltativi, campi `dal`/`al` — l'inizio aggiunto lo stesso giorno su richiesta) e un **nuovo avviso programmato** «Inizio … Fine …» (campo `prossimo:{message,dal,al}`), che parte da solo senza accenderlo a mano. Date `AAAA-MM-GG` dalle caselle data, confrontate come testo.
  - Quale avviso va a schermo lo decide **`_bkfAvvisoDiOggi(b,oggi)`, copiata identica** in `app.js` e `breakfast.html` (`esegui.sh` lo verifica). Fino al 30/11/2026 il programmato vinceva nei suoi giorni; ora vanno a schermo tutti quelli validi (vedi sotto).
  - Sotto ogni schermata una riga «Oggi: …» dice cosa vede la cucina; il contatore a tendina chiusa conta «N attivi · M programmati».
  - La casella del nuovo avviso cresce col testo come quella dell'attuale: nel riquadro a colonna le serve `flex:none`, altrimenti il `flex:1` ereditato la schiaccia a due righe (controllo in `esegui.sh`).
- **Più avvisi programmati per schermata** (30/11/2026, richiesta del QM: «più di due avvisi»). Il campo `prossimo` (uno solo) è diventato l'elenco **`programmati:[{message,dal,al},…]`**, senza limite; «+ Programma un altro avviso» aggiunge un riquadro, «Togli» toglie quello. Il vecchio `prossimo` si legge ancora (in `_bkfAvvisoDiOggi` e in `_bkfBannerNorm`, che lo trasforma in elenco di uno) e al primo salvataggio sparisce dal cloud.
  - Programmati **negli stessi giorni** vanno a schermo **insieme**, in ordine di inizio, separati da una riga vuota (il toast ha `white-space:pre-line`). La riga «Oggi: …» lo dice («N programmati insieme») e aggiunge «in coda: N».
  - **Niente più promozione** (30/11/2026, QM: «continua a non salvarlo»). Un programmato partito diventava l'attuale (`_bkfBannerPromuovi`) e lo **sovrascriveva**: con «Gruppo A» attuale fino all'8 e «Gruppo B» aggiunto da oggi, al salvataggio A spariva e restava B — sembrava che il terzo avviso non si salvasse. Ora un programmato **non prende mai il posto dell'attuale**: `_bkfBannerPulisci` toglie solo i finiti, e `_bkfAvvisoDiOggi` (identica nelle due copie) mette a schermo **tutti** gli avvisi validi oggi, prima l'attuale poi i programmati per data di inizio, separati da una riga vuota. Il caso vero è nei controlli («gruppo B da oggi») e provato nel browser con un finto cloud in ritardo.
  - **Il cloud non cancella quello appena scritto** (30/11/2026, QM: «ho inserito il terzo avviso ma non lo salva»). La sincronizzazione continua ridisegna la vista quando un'altra postazione scrive, e `miniappRender` → `miniappLoadBkfBanner` ricaricava gli avvisi dal cloud: perdeva quelli scritti e non salvati, e dopo un salvataggio Cloudflare KV può ridare per fino a un minuto la versione vecchia, che prendeva il posto di quella giusta (e al salvataggio dopo finiva sul cloud). Ora `_bkfBannerTieniLocale`: con modifiche non salvate (`_bkfBannerModificato`, acceso da qualunque `input`/`change` nel pannello e da «+ Programma») o nei 2 minuti dopo un salvataggio (`BKF_BANNER_TIENI_MS`) il cloud non si rilegge. Controlli in `test/controlli.js`.
  - Le righe lasciate vuote restano in memoria finché la scheda è aperta, ma non vanno sul cloud (`_bkfBannerPerCloud`); al salvataggio l'elenco si riordina per data di inizio. Gli errori di date dicono quale programmato («l'avviso programmato 2 …»). Controlli in `test/controlli.js`, sezione «più di un programmato».
  - Salvando, `_bkfBannerErrore` ferma le date incoerenti (manca il «dal», fine prima dell'inizio, fine già passata). Interruttori e «Programma/Togli» rileggono prima le caselle (`_bkfBannerLeggi`), così un testo non salvato non sparisce al ridisegno.
- **Una finestra per avviso** (30/11/2026, QM, scelta su anteprima). Più avvisi in un riquadro solo, separati da una riga vuota, non si distinguevano dalle righe vuote dentro un avviso. Ora `#qm-banner-toast` è una **pila** (colonna, `gap:8px`, `max-height` + scorrimento) e `qmBannerMostra(avvisi)` riceve un **elenco** e crea una `.qm-avv` per testo (`textContent`, mai `innerHTML`), ognuna col suo campanello a destra. `qmCheckBanner` passa gli avvisi della schermata (`_bkfAvvisiDiOggiTutti({[tab]:…})`), la campanella tutti quelli di oggi. Chiusura: fuori dalla pila il primo tocco chiude come prima; **dentro** un dito appoggiato può voler scorrere, quindi chiude solo il tocco vero (`click`) e intanto i 10 secondi ripartono. Sentinelle in `esegui.sh`.
- **Campanella nell'intestazione** (30/11/2026, QM, scelta su anteprima). `#hCamp` (`.h-camp`), fra il titolo e l'ora: c'è solo se oggi ci sono avvisi; il numerino conta **ogni** avviso valido oggi di **tutte e tre** le schermate (`_bkfAvvisiDiOggiTutti`, che passa ogni avviso singolo per `_bkfAvvisoDiOggi`, così la regola delle date resta una; lo stesso testo su più schermate conta una volta). **Lampeggia** (`.nuovi`) finché non la si tocca **su quel telefono**; toccandola mostra tutti gli avvisi di oggi nel toast e diventa grigia (`.letti`); **il numero resta**, grigio anche lui (QM, 30/11/2026: si deve vedere quanti avvisi ci sono anche quando sono già letti). «Letto» è l'impronta dei testi in `localStorage` (`bkf_avvisi_letti`): un avviso nuovo o un testo cambiato la fa lampeggiare di nuovo. Si aggiorna con la stessa lettura di `qmCheckBanner` (apertura, ritorno sull'app, cambio schermata) e in `loadAll` (ogni 10 minuti). Controllo in `test/esegui.sh`, verificato togliendo il «una volta per testo».
- Toast: icona SVG bell (non emoji — sostituita due volte su richiesta, prima 📢 poi 🔔, ora SVG outline oro senza sfondo). **Dal 30/11/2026 (QM, proposta A scelta su tre immagini): testo allineato a sinistra e campanello grande (40px) a destra** — centrato, col campanello piccolo a sinistra, un avviso di più righe sembrava storto. Prima era testo centrato, posizionato `bottom:72px` (sopra la bottom-nav fissa, non sopra di essa — la prima versione a `bottom:16px` copriva i pulsanti Servizio/Acquisti/Analisi).

### Didascalie toggle

Ogni toggle ha una didascalia breve **accanto** ("Attiva/disattiva app"), non più una frase lunga su una riga a parte sopra il link — cambiato dopo feedback che il testo grigio a 9-10px era illeggibile (portato a `--fs-xs`, 13px).

---

### Registration Cards — anteprima uguale alla stampa e origine (03/12/2026)
QM: «l'anteprima non coincide con la stampa reale». Causa: il riquadro usava `.mp` (stile vecchio con
fascia nera, date in griglia) mentre la stampa usa `PRINT_CSS` (basso toner). Ora `rcPrintHtml(cards)` è
l'**unico** documento: lo usano `rcOpenPrintDialog` (stampa) e `rcAnteprima(g)` (iframe A4 scalato nel
riquadro); le regole `.mp` sono sparite da `style.css`. Non rifare uno stile a parte per l'anteprima.
**Origine** della prenotazione (`_rcOrigine`: dato della card, altrimenti l'arrivo della stessa camera) in un
**riquadro in evidenza** sopra il nome dell'ospite (`.pc-orig`, bordo nero, maiuscolo, niente fondo: toner).
`CRSVertical` si legge **«Prenotazione diretta · Direct reservation»** (`_rcOrigineTesto`, anche sulla scheda a
schermo, lì solo in italiano). **San Liborio** (`_rcSanLiborio`: struttura SL o camera «LIBORIO»): sotto
«Camera / Room» si legge «Art Suite San Liborio» (`.pc-room-l`, più piccolo) e la tipologia è sempre
«Apartment». `Booking.com 2` e simili → sempre «Booking.com». Solo Compass:
`registration-galleria.html` ha la sua card e non è stata toccata.

### Registration Cards — "Stampa selezionate" (27/09/2026)

In alto, accanto a "Stampa tutte", "Stampa selezionate (N)" ha preso il posto di "Stampa
evidenziate" (e della barra in fondo alla griglia). Le card nuove o con camera spostata partono
già spuntate, quindi un clic fa quello che faceva prima; le spunte si tolgono o aggiungono a mano.

### App Housekeeping — didascalia "Aggiornato" (28/09/2026)

La riga sotto l'intestazione di `housekeeper.html` mostra **"Aggiornato <giorno · ora>"**,
calcolato da `hkUltimoAggiornamento()`: il segnatempo **più recente** fra Piano
(`qm_piano._ts`), Prenotazioni (`qm_arriviData._ts`) e conteggi SA/BH (`qm_hk_soul/bout._ts`).
Prima mostrava solo "SA: … · BH: …" dai conteggi, che `_hkSalvaDerivato` in `app.js`
**di proposito** non riscrive se i numeri non cambiano (risparmio scritture): la data restava
ferma al primo caricamento e le cameriere credevano l'app non aggiornata. Non si "risolve"
facendo riscrivere i conteggi: si guarda il dato più fresco. Controllo in `test/esegui.sh`.

**Leggibilità (14/11/2026)**: era una riga da 10px al 55% di bianco. Ora è una pillola
(`.h-agg`, 12px grassetto bianco) che dice il momento a parole con `hkAggTesto()`:
"Aggiornato oggi alle 08:12" / "ieri alle 18:30" / "gio 12 nov alle 09:05". All'apertura e a
ogni dato nuovo **lampeggia in oro 10 volte** (`.lampo`, ~9 s; 4 erano troppo poche, 14/11) e poi resta ferma: solo
quando il testo cambia, non a ogni ridisegno. Niente pallino colorato: il QM l'ha scartato
perché sembrava un allarme. Con "riduci animazioni" del telefono non lampeggia.
**Stessa cosa nell'app Breakfast** (14/11/2026): `breakfast.html` ha la stessa pillola e lo
stesso lampeggio (CSS copiato identico, `bkAggTesto()` = `hkAggTesto()`), sul segnatempo
`bkfData._ts`. Controllo in `test/esegui.sh` su entrambe le app.

### App Housekeeping — card più definite (14/11/2026)

Tutte le card (`.hk-tile`, `.hk-scheda`, `.kpi-card`, `.no-data`, `.preview-card`,
`.room-detail-card`, e ai lati `.day-total`/`.hk-stats-box` che tengono il filo oro in alto)
hanno un filo un po' più scuro (`--card-br` #d3dae4) e un'ombra a due strati tinta
`--accent` (`--card-shadow`). Blocco unico in fondo al primo `<style>` di `housekeeper.html`.

## Nome dell'app della Galleria: «Compass OPS» (24/11/2026)

Il QM l'ha rinominata «Compass OPS» (prima «Compass Ops – Galleria»): titolo della scheda del
browser, splash, schermata di abilitazione, firma in fondo e scheda nel Pannello di Controllo.
Il logo dal 01/01/2027 è **«Compass OPS»** (QM; prima restava «Compass QM»), stesso stile, in menu, apertura, manutenzione e schermata del codice. Le chiavi `bg_*` restano.

**Nuovo indirizzo (24/11/2026, QM: «oltre la biancheria c'è tanto altro»)**: il file è ora
`compass-ops.html` (era `biancheria-galleria.html`). Il **vecchio indirizzo resta**: è una
pagina che porta subito al nuovo tenendo `?` e `#`, così collegamenti sul desktop, preferiti
e schede aperte continuano a funzionare (le schede aperte col codice vecchio si aggiornano da
sole, arrivano al rimando e quindi al nuovo indirizzo). Stesso sito: dati sul PC, codice della
Galleria e PIN restano validi. Il Worker non guarda il nome della pagina. Sentinella in
`esegui.sh`: il rimando deve esistere e puntare a `compass-ops.html`.

### Favicon, versione nell'indirizzo, PIN che resta ricaricando (25/11/2026, QM)

- **Favicon** `img/compass-ops-favicon.svg` (scelta B fra tre): badge del menu, cerchio navy,
  anello oro, rosa dei venti bianca (la stessa rosa della favicon di Compass QM). Anche sul
  vecchio indirizzo `biancheria-galleria.html`.
- **Versione nell'indirizzo** nello stesso formato di Compass (QM): `?v=<OPS_V>`, es. `33-20261125`,
  numero che cresce a ogni pubblicazione del file (lo fa `strumenti/versione.sh`) e data; con
  `history.replaceState`, senza ricaricare. L'aggiornamento automatico resta su `QM_APP_BUILD`.
- **Menu della Gestione Turnazione** (05/12/2026, QM): nell'ordine **Nuovo turno** (chiave `turni`, ex Crea
  Turnazione), **Richieste** (`preferenze`, ex Preferenze), **Statistiche di turnazione** (`statistiche`, ex
  Statistiche ricevimento), **Archivio turni**, **Presenze Cascione**. Cambiano solo le etichette (menu,
  intestazione, schermata del PIN); dentro le pagine copiate da Compass i titoli restano quelli di Compass.
- **Crea Turnazione** (04/12/2026): voce della Gestione Turnazione (ora «Nuovo turno»), dietro lo stesso PIN;
  copia di Compass, dettaglio in `docs/turni-e-staff.md`.
- **PIN della Gestione Turnazione**: ricaricando la pagina non si rimette. Il permesso del Worker
  (`_gtTp`, scadenza, ultima attività) sta in **sessionStorage** (`bg_gt_sessione`): vale solo per
  quella scheda e sparisce chiudendola; in una scheda nuova il PIN si chiede. Stesse regole di
  prima: 5 minuti senza attività, permesso che scade da solo. `_gtRipristinaSess` all'avvio (prima
  di `bgSezione`), `_gtSalvaSess` all'apertura, al rinnovo, ogni 15 s di attività e su `pagehide`;
  «Chiudi» la cancella. Nelle Preferenze, ripreso il permesso, le richieste si rileggono.

### Prima: «Compass Ops – Galleria» (16/11/2026)

Scelto dal QM: compare nello splash (sotto «Compass QM», con la riga «Strumento di gestione operativa») e nella firma in fondo («Compass Ops – Galleria fa parte della Suite Compass QM…»). Poi (stesso giorno) **ovunque**: titolo della scheda, schermata del codice, nota della stampa della giacenza, scheda nel Pannello di Controllo e riquadro del codice in Sicurezza. «Gestione Biancheria» resta solo come nome della **sezione** del menu (Consumo, Conteggio, Giacenza, Reso, Fattura). Il file resta `compass-ops.html`.


## App Breakfast: tre card e intolleranze (22/11/2026)

Sotto Colazioni / Room Only, con la scritta «Tocca le card per più info», tre card affiancate
(grafica «E»: numero al centro, titolo sotto, striscia «Apri ▾»). Il numero è sempre di
**coperti**; un tocco apre il dettaglio sotto le card (`bkCard`, ricordata in sessionStorage).

- **In check out** (anche guardando domani): camere in partenza, **room only compresi**
  (l'intestazione lo dice), da `qm_bkf_room_info`. Vedi sotto: il `tipo` vale solo se lo
  snapshot è di quel giorno.
- **Intolleranze**: elenco `qm_bkf_intolleranze` scritto dai telefoni con `_qmElencoSalva`
  (fusione a tre) e riletto ogni minuto a scheda visibile. Ogni voce: camera, testo, persone,
  `fino` = checkout dell'ospite di quella camera; dopo sparisce da sola. Le scadute da più di 7
  giorni si tolgono al salvataggio successivo. Si scrivono dall'app e, dalla sera stessa,
  anche da Compass (Overview, sotto «Ospiti BB Booking.com», `_bkfIntHtml`): la chiave è in
  `QM_ELENCHI_CONDIVISI` e nella sincronizzazione, così le due parti si fondono. Sono nella
  copia di sicurezza. Niente allergie, per scelta del QM.
  **Anche le camere in check out** (02/12/2026, QM: «anche se in checkout fanno colazione»): la
  scelta della camera (`bkIntAggiungi` nell'app, `_bkfIntCamere` in Compass) escludeva chi aveva
  `tipo` «partenza», quindi l'intolleranza di chi parte oggi non si poteva segnare. Ora chi è già
  partito lo toglie solo la data (checkout prima di oggi); chi parte oggi si sceglie e la voce
  vale fino a oggi. Nella card **In check out** le camere con un'intolleranza portano 📝.
  Controlli in `test/controlli.js` e, per l'app, in `test/esegui.sh`.
  **Solo nei giorni di colazione** (02/12/2026, QM: «il giorno del check-in inutile segnalare
  l'intolleranza, solo nei giorni in cui fanno colazione, incluso il giorno del check-out»):
  ogni voce vale dal giorno **dopo** il check-in (`dal`) al check-out (`fino`) compresi. Le
  voci nuove salvano `dal` scegliendo la camera; per quelle scritte prima `_bkIntDal`
  (app) / `_bkfIntDal` (Compass) lo ricavano dalla prenotazione della stessa camera con lo
  stesso check-out; se non la trovano vale subito, come prima (e un `dal` dopo `fino`, anno
  letto male, si ignora). Il giorno del check-in la voce **non conta** nei coperti né mette il
  📝, ma si vede in fondo al dettaglio, spenta, «a colazione dal … al … · giorno del
  check-in», così chi l'ha appena segnata sa che è salvata e la può togliere.
  **La card lampeggia** (02/12/2026, QM: «quando c'è un'intolleranza il bordo della card
  interessata lampeggia»): se nel giorno mostrato c'è almeno un'intolleranza a colazione, la
  card Intolleranze prende `.bk-allerta`: bordo rosso che pulsa (`@keyframes bkAllerta`, 1,2 s;
  il bordo spesso è un'ombra interna, la card non cambia misura). Il giorno del check-in non
  lampeggia (l'intolleranza non conta). Con «riduci movimento» del telefono resta rosso fisso.
  **Con un tocco** (12/12/2026, QM: «dall'app è scomodissimo»): toccando una camera in **In check
  out**, o «📝+» accanto all'ospite in **Booking.com**, la finestra «Nuova intolleranza» si apre
  con quella camera già scelta (`bkIntAggiungi(cam)`, camera passata con `_bkArg`). Al posto del
  testo ci sono scelte pronte da toccare, anche più d'una (`BKF_INT_SCELTE`: Senza glutine, Senza
  lattosio, Vegano, Vegetariano, Senza zucchero), e sotto «Altro (facoltativo)»; il testo salvato
  è le scelte più l'altro, separati da virgola (`_bkIntTesto`). La tastiera non si apre più da
  sola. La riga spenta del giorno del check-in ora dice «salvata · a colazione da domani, fino al
  …» (`_bkIntDopoTesto`), perché «giorno del check-in» sembrava segnata sul giorno sbagliato.
  Stesse cose in Compass (Overview): «📝+» su ogni ospite BB Booking.com (`bkfIntForm(true,cam)`),
  scelte pronte (`bkfIntScelta`, ricordate in `_bkfIntSceltePrese`, così un ridisegno non le
  perde), `_bkfIntTesto`, `_bkfIntDopoTesto`. Nota: chi arriva oggi non è ancora nella lista
  Booking.com di oggi (colazione da domani): lo si trova guardando **domani** o col menu
  «Camera». Controlli in `test/controlli.js` e `test/esegui.sh`.
- **Booking.com** (si chiamava «Ospiti Booking.com»): la lista che prima era un riquadro a sé (solo colazione inclusa),
  con le persone per camera e 📝 sulle camere che hanno un'intolleranza.
- Il riquadro «Domani» è stato tolto: domani si legge nel grafico.

## In check out e Booking.com prima del caricamento del mattino (23/11/2026)

**Caso reale**: lunedì mattina, prima del caricamento delle Prenotazioni, «In check out»
mostrava le camere partite **domenica**. Lo snapshot (`qm_bkf_room_info`) è del giorno in cui è
stato caricato, e per "oggi" l'app si fidava del `tipo` della riga: con lo snapshot di ieri,
`partenza` vuol dire partiti ieri. Stesso difetto, meno visibile, sugli Ospiti BB Booking.com
(i partiti di ieri contati ancora a colazione, gli arrivati di ieri esclusi) in app e in Overview.

Regole ora in due funzioni **identiche** in `app.js` e `breakfast.html` (controllo in
`test/esegui.sh`): `_bkfPresenteIl(r,giorno,snap)` e `_bkfInCheckout(r,giorno,snap)`. `snap` =
lo snapshot è stato caricato proprio quel giorno (`qm_bkf_room_info_date`, che l'app ora legge;
in Compass `_bkfSnapDelGiorno`). Solo allora decide il `tipo`; altrimenti decidono le date di
arrivo e partenza, che ogni riga porta. Chi parte oggi era per forza in casa ieri, quindi è già
nello snapshot di ieri: il conto è giusto anche senza caricare niente.

Nella stessa correzione: guardando **domani**, chi è arrivato oggi e parte domani ora compare in
check out (prima `tipo!=='arrivo'` lo escludeva). Controlli in `test/controlli.js` ("Colazione:
chi e' in check out anche prima del caricamento del mattino"), verificati con due sabotaggi.

## App Breakfast: scheda «Foglio», sola consultazione (27/12/2026)

Mostra il foglio colazioni **stampato da Compass** (`qm_bkf_fogli_AAAA-MM`) identico alla carta, dentro
un `iframe sandbox=""` in scala: niente caselle, niente scritture. La mattina apre quello di oggi, dalle
14 l'ultimo stampato (`_fgScegli`); con ‹ si va indietro fino a un anno, un mese per volta;
«Ingrandisci» raddoppia e si scorre col dito. Le funzioni che lo disegnano (`_esc`, `_bfoValori`,
`_bfoTotali`, `_bfoDaFoto`, `_bfoGrafico`, `_bfoStampaHtml`) sono copie identiche di `app.js`: si
cambiano là e si ricopiano (controllo in `test/controlli.js`). Un foglio non stampato non c'è.

**«Nuovo foglio caricato»** (30/12/2026, QM): appena il foglio è stampato (e quindi archiviato) da Compass,
lampeggia la didascalia nella barra, al posto del nome, e l'icona Foglio resta ferma in oro (sopra la barra copriva le date), **fino alle 7:00 del giorno del foglio**
(`_fgAtteso`, `fgNuovoControlla`), anche se è già stato aperto. Controllo ogni minuto a scheda visibile;
trovato il foglio non si legge più il cloud. Prima delle 7 vale il foglio di oggi, dopo quello di domani.

**Icone della barra in basso** (30/12/2026, QM, proposta A): tondi con icona a linea come nel menu di
Compass, al posto delle emoji; anello oro sulla scheda aperta. Scartata la B, solo linea.

## Housekeeping e Breakfast: la mattina ripartivano dal giorno di ieri (23/11/2026)

Trovato in una ricerca di difetti. Le due app ricordavano il giorno scelto con le frecce come
**posizione** nell'elenco (`hk_day_idx`, `bkf_day_idx` in `sessionStorage`), e la rimettevano a
ogni ricaricamento dei dati (ogni 10 minuti) e a ogni aggiornamento automatico della pagina.
Bastava toccare una freccia una volta: un telefono lasciato aperto la notte la mattina mostrava
ancora il giorno di ieri, e un caricamento con un periodo diverso spostava la stessa posizione
su un'altra data senza dirlo.

Ora `_qmGiornoSalva`/`_qmGiornoIdx` (copia identica nelle due app) ricordano la **data** e il
giorno in cui è stata scelta: vale solo per quel giorno, e solo se la data c'è ancora;
altrimenti si torna a oggi (`findTodayIdx`). I valori vecchi (un numero) non valgono più.
Controllo in `test/esegui.sh` (le due copie identiche, sei casi provati con Node o osascript),
verificato togliendo il controllo del giorno.

**Solo 15 minuti (30/11/2026, QM: «quando apro l'app si apre direttamente su domenica 6
dicembre»).** Sul telefono l'app aggiunta alla schermata iniziale tiene il `sessionStorage` anche
chiusa e riaperta: un giorno guardato con le frecce la mattina restava il giorno di apertura per
tutta la giornata. Ora `_qmGiornoSalva` scrive anche l'ora (`t`) e `_qmGiornoIdx` tiene il giorno
scelto solo per **15 minuti** dall'ultima freccia (abbastanza per un aggiornamento automatico o un
ricaricamento mentre si consulta); i valori senza ora non valgono più. In più, a
`visibilitychange` → visibile (l'app riaperta dal sottofondo, senza ricaricare) entrambe le app
ricalcolano il giorno e, se è scaduto, tornano a oggi. Tre casi in più nel controllo di
`esegui.sh`, verificato togliendo il limite.

### Schede uguali a Compass (28/11/2026, QM)

Le card della lista (`buildPreview`) sono le stesse schede della Registration Cards di Compass
(`.rc5-card`, CSS **copiato** nella pagina perché non carica style.css; qui `--text-dim` e `--text-muted`
sono scambiati): bianche con ombra leggera, camera grande in etichetta chiara, soggiorno su una riga,
«Tocca per l'anteprima» e Stampa in fondo; tre per riga. Prima: testa blu scura con la camera nella
pastiglia oro, scartata in Compass come «troppo pesante». **Due differenze volute**: niente striscia
«Nuova»/«Spostata» (non c'è un caricamento precedente con cui confrontare: il PDF si legge sul computer e
basta) e niente divisione per struttura (il PDF arrivi non dice a quale struttura appartiene la camera, e
non c'è un elenco camere → struttura della Galleria: dividere sarebbe indovinare). Cambiando le schede di
Compass, si ricopiano qui.

## Registration Cards nel Pannello App (23/11/2026)

Richiesta del QM: *"inseriscimela nel pannello app di Compass, attivarla e disattivarla da
remoto"*. Scheda **Registration Cards · Galleria · Ricevimento** nel Pannello di Controllo, con
interruttore, «Copia link» e «Apri».

**Come arriva l'interruttore senza chiedere codici ai colleghi**: i PC della Galleria hanno già il
codice di Compass Ops – Galleria (`bg_pass` nel `localStorage`, stesso sito). La Registration lo
usa per leggere **solo** `bg_rc_status` (`{attiva:false}` = spenta) all'apertura, al ritorno in
primo piano e ogni minuto; sul PC del QM legge col lasciapassare di Compass. Spenta mostra la
stessa schermata «Applicazione in aggiornamento» delle altre app; con l'anteprima di una scheda
aperta aspetta il giro dopo.

| Caso | Cosa fa la Registration |
|---|---|
| cloud dice «spenta», aperta dal link | «Le Registration Cards ora si fanno da Compass OPS», col pulsante che lo apre su quella voce |
| cloud dice «spenta», dentro Compass OPS | normale |
| cloud dice «accesa» o non dice niente | normale |
| PC senza codice della Galleria | normale (non chiede niente): **lì l'interruttore non arriva** |
| rete o cloud che non rispondono | normale (**scelta del QM**: le schede si stampano anche con internet instabile) |

**Ultimo utilizzo** (`bg_rc_ultimo`): a ogni PDF letto e a ogni stampa si scrive
`{ts, cosa:'caricamento'|'stampa', n}` — ora, una parola fra due, un numero. **Mai** nomi,
camere o date degli ospiti. Compass (`_miniappRcStato`) ne legge solo numeri e quella parola:
la chiave la scrivono i PC della Galleria. Una scrittura per PDF o stampa: consumo trascurabile.

Funzioni: nella pagina `rcControllaStato`, `rcSegnaUso`, `_rcPass`; in Compass `miniappLoadRc`,
`miniappRenderRc`, `miniappToggleRc` (se il cloud non risponde l'interruttore torna com'era e lo
dice), `_miniappRcStato`. Nessuna modifica al Worker: `permessoGalleria` apre già tutte le `bg_*`.

### L'interruttore spegne solo il link (01/01/2027)

Richiesta del QM: i colleghi devono poter lavorare solo da Compass OPS, a link disabilitato. Prima
la pagina nel riquadro di OPS leggeva lo stesso interruttore e si spegneva anche lei. Ora decide
`_rcLinkSpento(valore, dentro)`; `_rcDentroOps` guarda se la pagina sta davvero nel riquadro di
`compass-ops.html` (`?dentro=1` scritto a mano non basta). Per fermare le schede anche in OPS resta
l'interruttore di Compass OPS. Nel Pannello App il link spento è verde, «Solo da Compass OPS»: è
una scelta, non finisce in «Da guardare». Il controllo del codice (assente, scaduto, 401) non cambia.

## Registration Galleria: accesso riservato (10/12/2026)

**Incidente**: il QM era assente e dei colleghi di un'altra struttura si sono fatti girare il
link dalla Galleria e hanno stampato le schede. Il file è una pagina statica pubblica e fino a
quel giorno «PC senza codice» voleva dire «normale»: bastava il link. L'interruttore del
Pannello App non li fermava (non arriva ai PC senza codice).

**Oggi parte chiusa.** `rcControllaStato` mostra la schermata «incolla il codice» (`rcMostraAttivazione`,
uguale a Compass Ops; `rcAbilita` accetta solo `bg.<scadenza>.<firma>` non scaduto) quando:
codice assente, codice scaduto (scadenza letta dal codice), Worker che risponde 401. Rete o
cloud che non rispondono con un codice **valido** → resta utilizzabile (scelta del QM del
23/11, invariata). I PC della Galleria che hanno già aperto Compass Ops non vedono niente di
nuovo; un PC senza codice incolla quello che il QM gli dà (stesso codice di Compass Ops).
Il nome del file **non cambia**: i colleghi della Galleria hanno il collegamento sul desktop.

**Limite**: pagina statica, chi sa usare gli strumenti del browser la aggira; un codice
inventato ma ben formato passa senza rete finché il Worker non lo rifiuta. Chi vuole più
forza: abilitazione per dispositivo (non fatta). Il codice è pur sempre girabile a voce.

Controlli: `test/registration-accesso.js` (Chrome vero con Worker finto: 7 casi di apertura e
chiusura più l'inserimento del codice) e la sentinella di `test/esegui.sh`; provati rompendo il
blocco di proposito.

**Limite accettato**, come per `bg_app_status`: chi ha il codice della Galleria potrebbe
riscrivere a mano l'interruttore. Basta per fermare l'uso normale, non un collega che sa usare
gli strumenti del browser.

Controlli: `test/controlli.js` ("Pannello App: la Registration Galleria con interruttore e ultimo
utilizzo") e `test/esegui.sh`, che al posto del vecchio «non deve toccare il cloud» verifica: solo
le due chiamate a `bg_rc_*`, niente elenco/cancellazioni/chiavi `qm_*`/schermata del codice,
ultimo utilizzo con soli ora-parola-numero, app accesa senza codice e senza rete. Verificati con
quattro sabotaggi.

## Pannello App in due sezioni: SoulArt e Galleria (23/11/2026)

Richiesta del QM. Al posto dell'unica sezione «Applicazioni» ce ne sono due, con lo stesso
titolo a filetto (`.ms-sez`; la seconda ha `.ms-sez-spazio` per staccarla):

| Sezione | Schede (in ordine) |
|---|---|
| **SoulArt** (`#miniappGrid`) | Breakfast, Distribuzione Culligan, DVR & Compliance, Housekeeping, Inventari Detersivi |
| **Galleria** (`#miniappGridGalleria`) | Compass Ops – Galleria (larga), Registration Cards |

In ogni sezione le schede sono in **ordine alfabetico** (stesso giorno, richiesta del QM).
Inventari (che serve anche ad Art Resort), DVR (di tutto il gruppo) e Distribuzione Culligan
(sottotitolo «Art Resort») stanno nel SoulArt **per scelta del QM**. Le schede sono state solo spostate: id, interruttori e pulsanti sono gli
stessi, nessuna funzione è cambiata. Un controllo in `test/esegui.sh` verifica sezioni e ordine.

Stesso giorno: la scheda **Distribuzione Culligan** ha il sottotitolo «SoulArt», e nella sezione
Galleria **Compass Ops e Registration Cards stanno sulla stessa riga** (`.miniapp-grid-galleria`:
Compass Ops occupa due colonne su tre). Sotto i 1080 px di larghezza Compass Ops torna a tutta
riga, perché i suoi tre riquadri interni in metà schermo non si leggerebbero; sul telefono le
schede sono una sotto l'altra come sempre.

## `inventory.html` nello stile di Compass (25/11/2026, QM: «adegua a Compass»)

L'intestazione navy (scanner, magazzino, schede) resta com'era; il contenuto segue Inventari e
Ordini di Compass: riga oro + titolo per ogni scheda (`.hero`), elenchi in una scheda con righe
tratteggiate (`.scheda`/`.riga`), giacenza in navy (0 grigio, sotto zero rosso), pulsanti tondi
(`.tondo`) e icone disegnate (`ICO`) al posto delle emoji, carattere di sistema come Compass.
**Movimenti**: a settimane (le ultime 4, poi «Mostra le settimane precedenti») con Usciti /
Entrati / Conteggi, e **in ordine di data**: prima seguiva l'ordine di salvataggio. Lo stock
(`calcStock`) non è cambiato. Guida di stile: riquadro «Inventario» in «Schermate delle app».

## Applicazioni nella composizione della Registration Cards (26/11/2026, QM: «pesante», scelta C)

La vista `miniapp` non ha più le schede a mosaico. In una `.inv5-cornice`: riga oro
«Applicazioni · 7 app · N accese» (`msK`), titolo «N da guardare» / «Tutto in regola» (`msT`);
a sinistra il riquadro **Da guardare** (`msDaGuardare`), a destra la **Galleria** con i dettagli di
Compass OPS (`miniapp-bg-status`, consumi, PIN, Gestione Turnazione) e della Registration
(`miniapp-rc-status`); sotto la **tabella di tutte le app** (**divisa per albergo** dal
22/12/2026, QM: SoulArt Hotel = Breakfast, Culligan, Housekeeping SoulArt, Musica lobby; Boutique Hotel =
Housekeeping Boutique; Galleria = Compass OPS, Housekeeping Galleria, Registration Cards; Più alberghi =
DVR, Inventari, Richieste di turno; una scheda staccata `section.ms-alb[data-alb]` per gruppo, senza bordino oro né loghi (QM), solo il nome su fascia grigio chiaro (la fascia blu è stata scartata
dal QM: «troppo invasiva, stanca»); gli
Avvisi della Breakfast si aprono in fondo alla scheda SoulArt; sentinella in `esegui.sh`. L'app
«Housekeeping» si chiama **Housekeeping SoulArt** anche al suo interno; indirizzo e chiavi non cambiano) con stato, interruttore, «Copia link», «Apri» e, per la
Breakfast, «Avvisi» che apre sotto la tabella gli avvisi a schermo.
Gli stati li disegnano le funzioni di sempre negli stessi id; **`_msRiepilogo` li legge** (colore
del pallino in `_miniappStatusHTML`, parola, dettaglio; per Compass OPS le righe `.ms-ops-amber`)
e compone testata, «Da guardare» (non verde o app spenta) e le righe brevi di OPS e Registration
nella tabella (`ms-bg-breve`, `ms-rc-breve`). Si rifà da solo: `MutationObserver` sui riquadri
degli stati (`_msOsserva`) e dopo ogni interruttore. `_miniappStatusHTML` non ha più il riquadro
colorato: pallino + parola (`.miniapp-st`).

## Housekeeping Boutique — `housekeeper-boutique.html` (20/12/2026, QM)

Seconda app Housekeeping, **solo per il Boutique** (camere 200, ditta esterna). È una copia di
`housekeeper.html` con lo stesso stile; cambia solo il contenuto della pagina (`renderDay`):

- **Tre giorni nella stessa schermata**: il giorno scelto con le frecce (di norma oggi) e i due
  seguenti, con le scritte «OGGI», «Domani», «Dopodomani».
- **Oggi**, un colore per categoria: partenze **con arrivo** (cambi, rosso), partenze **senza arrivo**
  (arancio), **da controllare** = arrivi senza partenza, la camera era libera (verde), fermate (grigio);
  in alto solo partenze e fermate («da controllare» no, QM). Tutto con i **chip delle camere** come nell'app SoulArt (⇄ = cambio, B =
  Booking.com da `qm_arriviData`). **Domani e dopodomani**: solo i due numeri (QM: «partenze e
  fermate solo per oggi»). Niente divisione fra housekeeper, niente indice di
  carico.
- **Biancheria identica all'app Galleria** (QM, 25/12/2026; prima non c'era): «Biancheria minima del
  giorno» in fondo alla scheda di oggi e «Biancheria fino alla prossima consegna» in fondo alla pagina
  (consegne martedì, giovedì, sabato). Stesse funzioni `hkg…`, **copiate**: una correzione va fatta in
  tutte e due (un controllo le confronta). Partenze = set completo, fermate = consumo medio per fermata
  **del Boutique** (`pub_hkb.biaCoefBh`, `_hkgCoef('bh')`); finché Compass non l'ha pubblicato usa quello
  del SoulArt e la nota lo dice. L'app SoulArt resta sulle medie (`qm_bia_previsti`): per il Boutique può
  mostrare numeri un po' più bassi.
- **Senza codice** (QM, 20/12/2026: «non bloccarla con il codice»): l'app non chiede il
  lasciapassare (`HKB_SENZA_CODICE`) e legge **una sola chiave**, `pub_hkb`, l'unica che il Worker
  apre senza codice (`chiavePubblica` in `worker.js`, solo `/kv/get`, solo quel nome esatto).
- **Cosa c'è in `pub_hkb`** (la scrive Compass, `_hkbDati`/`_hkbPubblica` in `app.js`): per ogni
  giorno del Piano i numeri di camera del Boutique (partenze, cambi, fermate), le camere
  Booking.com di oggi (dal file Prenotazioni, solo camere del Boutique) e `spenta`
  (l'interruttore). **Mai nomi né altri dati di ospiti**: chiunque abbia il link la legge.
  Controlli in `test/controlli.js` e `test/galleria.js`.
- **Quando si aggiorna**: a ogni caricamento del Piano (`pianoSetLoaded`), dopo ogni
  caricamento (`setUploadTs`, per il segno Booking.com) e toccando l'interruttore; solo se il
  contenuto cambia. L'interruttore si prende da una lettura vera di `qm_app_status`: se non
  riesce non si pubblica (un `_appStatus` vuoto riaccenderebbe un'app spenta).
  Anche quando una postazione riceve dal cloud arrivi nuovi (sincronizzazione continua).
- **Segno Booking.com protetto (21/12/2026)**: la B era sparita dall'app perché una postazione
  senza le Prenotazioni di oggi, aprendo Compass, riscriveva `pub_hkb` con `booking:[]`. Ora
  `_hkbPubblica` **rilegge `pub_hkb` dal cloud** prima di scrivere (senza lettura non scrive) e
  `_hkbDati(prec)` tiene le camere Booking del cloud se i suoi arrivi (`arriviData._ts`) sono più
  vecchi di `pub_hkb.bookingTs` o mancano. Il confronto per non riscrivere è col cloud, non con
  l'ultima scrittura della postazione.
- **Interruttore suo** nel Pannello App: `qm_app_status.hkb` (riga «Housekeeping Boutique»),
  copiato in `pub_hkb.spenta`; lo stato colorato è lo stesso dell'app SoulArt
  (`miniappHkStatus`, il Piano).
- Chiavi locali sue (`hkb_day_idx`, `hkb_bout_cache`, `hkb_piano_cache`), così le due app sullo
  stesso telefono non si pestano il giorno scelto.
- Nella copia restano funzioni dell'app SoulArt non usate (biancheria, schede per cameriera):
  innocue, tenute per non divergere dall'originale.

## Housekeeping Galleria — `housekeeper-galleria.html` (21/12/2026, QM)

Terza app Housekeeping, per **Art Resort e Santa Brigida**. È una copia di
`housekeeper-boutique.html` (stessi colori, stesse categorie: partenze con arrivo, partenze
senza arrivo, da controllare = arrivi senza partenza, fermate; oggi con le camere, domani e
dopodomani solo i numeri). Differenze:

- **Oggi diviso in quattro schede** (`HKG_GRUPPI`, nomi del QM 21/12/2026): «Camere 100» (Art
  Resort, 4° piano), «Camere 300» (3° piano), «Camere 400» e «AS Santa Brigida» (001–006). Sopra,
  la riga del giorno `.hkg-giorno-t` e **due schede di totale** (partenze e fermate di oggi): Art
  Resort (gruppi con `ar:true`) e AS Santa Brigida, separate dalle camere da `.hkg-sep`.
- **Domani e dopodomani** (QM, 21/12/2026: «anche nel previsionale»): le stesse due schede di
  totale, «Totale previsto», senza camere.
- **Dati dal Piano settimanale di sempre** (QM: «il Piano che carichiamo da SoulArt le
  contiene»): `parsePianoItems` mette in `giorni[i].galleria` le righe il cui numero PRIMA dello
  slash è `00[1-6]` o `1xx`/`3xx`/`4xx`. Nessun conto di Compass le somma (pulizie, Room Division,
  Culligan restano SoulArt/Boutique/Liborio). Un Piano letto prima del 21/12/2026 non le ha: va
  ricaricato (l'app lo dice con un avviso).
- **Formato da verificare al primo Piano vero**: i numeri della Galleria nel PDF non erano mai
  stati visti; se il PMS li scrive diversamente (per esempio `1` invece di `001`) si corregge
  la regola in `parsePianoItems`.
- **Senza codice, nessun Worker nuovo**: legge la stessa `pub_hkb` dell'app Boutique, che ora ha
  anche `galleria` per ogni giorno e `spentaGal` (interruttore `qm_app_status.hkg`, riga
  «Housekeeping Galleria» del Pannello App nel gruppo Galleria). Solo numeri di camera.
- **Niente B di Booking.com**: la Galleria non carica il file Prenotazioni.
- **Biancheria fino alla prossima consegna** (QM, 21/12/2026: «usa i nostri consumi»), in fondo alla
  pagina, `hkgPrevisti`: una scheda per Art Resort (consegne lunedì, mercoledì, venerdì) e una per AS
  Santa Brigida (martedì, giovedì, sabato), come `GB_GIORNI_TXT_H` di Compass OPS. Giorni da domani al
  giorno prima della prossima consegna; se la consegna è domani, solo «Consegna di Raimondo domani».
  Consumo = partenze (con e senza arrivo) × **set camera completo** (`HKG_MIN_PARTENZA`, QM
  22/12/2026; prima la media per partenza, che dava meno della «minima») + fermate × consumo medio per
  fermata, voce per voce (`hkgPrevGiorno`). `biaCoef.p` si pubblica ancora ma l'app non lo usa. I numeri sono **del SoulArt** e li mette Compass in `pub_hkb.biaCoef` (`_hkgCoef`):
  partenza = `BIA_PREV` × la correzione imparata `a`, fermata = media in fermata (`mp`/`m`) × `quota`.
  Senza consumi caricati sulla postazione, `_hkbPubblica` li legge (`_qmLeggiArchivio`, sola lettura);
  se mancano lo stesso, restano quelli del cloud. Non dipende dal giorno scelto con le frecce.
- **Biancheria minima del giorno** (QM, 22/12/2026), in fondo a ogni scheda con le camere,
  `hkgMinimoHtml`: partenze (con e senza arrivo) × il set camera
  (`HKG_MIN_PARTENZA`: 2 lenzuola, 4 federe, 2 teli, 2 viso, 2 bidet, 1 scendibagno: identico a
  SoulArt e Boutique, QM 22/12/2026, non i minimi di `_biaAttPezzi`). Dal
  25/12/2026 (QM) si aggiungono le **fermate × consumo medio per fermata**, lo stesso della previsione
  (`biaCoef.f`), anche nell'app Boutique; se le medie non ci sono conta solo le partenze e la nota lo
  dice. Senza niente da contare il riquadro non c'è. Si calcola nell'app, non si inserisce e non si salva niente.
- **Camere pronte** (QM, 25/12/2026: «mosaico senza codice»). **Tocchi ancora spenti** (QM: «ti dico io
  quando»): si accendono dal Pannello App, riga «Camere pronte · tocchi» (`miniappToggleTocchi`). Il valore
  sta solo in `pub_hkb.tocchiGal` (manca = spenti): `_hkbDati` lo riporta dal cloud, lo cambia solo
  l'interruttore. Prova su un telefono solo: `?tocchi=prova`. Accesi: oggi i numeri di camera si **toccano**
  dopo il controllo → verdi con la spunta, **senza orario** (QM, 27/12/2026; l'ora si vede solo in Compass OPS); secondo tocco, si annulla. Nessuna camera parte pronta,
  neanche quelle già libere. Lettura e scrittura da `/hkg/camere` del Worker, **senza codice** ma
  stretto: solo camere del Piano di oggi (`pub_hkb`), solo oggi (Roma), al massimo `HKG_MAX_SCRITTURE`
  (300) scritture al giorno. Rischio accettato dal QM: chi ha il link può segnare una camera.
  Stato in `hkg_camere` (`{giorno,n,camere:{'101':{p,t,ts}}}`, si azzera ogni giorno): non è una `bg_*`,
  così il codice della Galleria non la scrive. Fermata o libera segnata e poi diventata partenza →
  non più pronta (`hkgPronta`). `hkgTipo`/`hkgPronta` sono in **tre copie identiche** (app, OPS, Worker).
  I tocchi restano sul telefono (`hkg_mie`) finché non arrivano; un tocco che dopo 90 s il cloud non ha
  si rimanda (due telefoni insieme). Con un Worker senza `/hkg/camere` l'app non fa toccare niente.
- **Compass OPS › Overview** (`bgSezione('camere')`, `_gbCam*`; fino al 31/12/2026 la voce era «Camere pronte»): dal 01/01/2027 (QM)
  prima voce del menu, in alto occupazione, arrivi, partenze e fermate della Galleria dal Piano di oggi, poi il **Piano del giorno** (`_gbPianoHtml`: strisce `.pw-*` di Compass, una per Art Resort e una
  per Santa Brigida, da `pub_hkb.giorni`, non cliccabili), sotto le camere pronte piano per piano (il
  riassunto pronte/arrivi pronti/da controllare è stato tolto dal QM il 01/01/2027). Dal PDF Prenotazioni caricato in OPS si farà
  semmai col Breakfast Sheet (QM, 01/01/2027: per questo riquadro basta il Piano settimanale).
  **Ancora spenta**, stesso interruttore dei tocchi. Stessi riquadri bassi (`.ov-numeri`) e stessa
  testata dell'Overview di Compass, data sotto il titolo e ora di lato (`_gbCamTestata`, solo a pagina accesa); mosaico per piano, sola lettura, ogni
  30 s. Verde pronta, **rossa partenza con arrivo** non pronta (QM), ambra già libera da controllare, grigie le altre.
  Dentro ogni piano si raggruppa per categoria (`GB_CAM_CAT`), camere vuote in fondo (`_gbCamVuote`: elenco noto
  `GB_CAM_TUTTE` + altri giorni del Piano) e fuori dai conti.
  `?camere=esempio`: metà camere pronte finte, solo a schermo, con la fascia che lo dice. **Segue l'interruttore «Camere pronte · tocchi»**
  (`pub_hkb.tocchiGal`, `_gbCamAccesa`, dal 27/12/2026; prima aveva un blocco suo nel codice e restava chiusa):
  spento = «Modulo in costruzione», acceso = mosaico entro 30 s, senza ricaricare. Coi tocchi spenti si vede con `?camere=prova`.
- Chiavi locali sue: `hkg_day_idx`, `hkg_bout_cache`, `hkg_piano_cache`, `hkg_mie`.
- Controlli in `test/controlli.js` («Housekeeping Galleria»).

### Date brevi a cavallo di Capodanno (30/12/2026)
Le prenotazioni portano date senza anno («1/1»). `_bkfParseShortDate` (app.js) e `_bkShortDate`
(breakfast.html) usavano l'anno in corso: a fine dicembre chi partiva a gennaio risultava già partito, e
a gennaio chi era arrivato a dicembre non ancora arrivato. Ora vale l'anno che porta la data più vicina a
oggi; se l'anno è scritto resta quello.

### App Breakfast — niente emoji (30/12/2026)

Le icone sono di linea, in stile Compass: `bkIco('tazza')` e simili, classe `.bk-ic` (colore e misura del
testo). Un messaggio con icona passa da `innerHTML`, quindi il testo va in `_bkEsc`. Nelle categorie di spesa
l'emoji resta solo dentro `label`, uguale a `app.js`: a schermo si toglie e si vede l'immagine.
