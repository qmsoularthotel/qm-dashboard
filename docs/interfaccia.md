# Interfaccia — smartphone, icone, viste

> Dettaglio spostato da CLAUDE.md il 24/09/2026. Si legge quando si lavora su questa parte.

## Icone Sidebar — badge SVG navy/oro (`.nav-icon-badge`)

13 delle voci del menu principale usano un badge SVG inline (cerchio navy `var(--accent)`, anello oro `var(--gold)`, icona bianca stroke/fill 18px) al posto della foto PNG originale — stesso linguaggio visivo dei bottoni di Reception (`.btn-badge` in `reception.html`). Classe `.nav-icon-badge` in `style.css`, stesso ingombro 38px di `.nav-icon-img` così l'allineamento con le voci rimaste a icona PNG non cambia.

**Voci convertite**: Overview (casa), Registration Cards (passaporto), Bilanciamento Camere (ex "Room Division"/"Suddivisione Camere", chiave), Distribuzione Culligan (goccia d'acqua), Breakfast Sheet (tazza), Operativa HKP (ex "Operativa Housekeeping", scopa), Passaggi di Cassa (glifo € pieno — stessa icona del bottone "Conta e conferma fondo cassa"), Preferenze Turni (calendario con spunta), Turnazione Corrente (gruppo persone), Recensioni Booking (stella piena), Recensioni Expedia (stella outline), DVR (scudo), Inventari e Ordini (scatola), Spese Fornitori (grafico a barre), Pannello App (griglia app).

**Menu Housekeeping e Gestione Biancheria (QM, 13/12/2026)**: in «Housekeeping» restano solo Operativa HKP
e Bilanciamento Camere. La biancheria ha una sezione sua, «Gestione Biancheria», con le voci rinominate
Consumi e consegne, Conteggi, Resi, Giacenze, Previsionali (consumi previsti e previsto/consumato) e Fatturazione (riscontro fatturazioni; titoli di pagina: «Consumi e consegne Biancheria», «Conteggi Biancheria», «Resi
Biancheria», «Giacenze Biancheria»). Le chiavi delle viste (`biancheria`, `conteggio-biancheria`,
`resi-biancheria`, `giacenza`) non cambiano. Compass OPS della Galleria non è toccato.

Non c'è generazione di file immagine: sono tutti `<svg>` inline nel markup di `index.html`, nessun asset in `img/icons/` aggiunto o modificato — i PNG originali restano nella cartella ma non più referenziati da queste voci.

### Icone Upload Center — `.uc-icon-badge`

Stesso trattamento applicato alle 4 card visibili dell'Upload Center in sidebar (`.uc-slot`): classe `.uc-icon-badge` in `style.css` (32px, stesso ingombro di `.uc-icon-img`) — Turno (griglia turni), Riepilogo Reception (campanello), Piano Settimanale (calendario settimana), Report pasti (posate). Le card nascoste (`uc-pul`, `uc-soul`, `uc-bout` — non più nel flusso upload da quando `HKP_DERIVE_FROM_PIANO=true`, vedi sezione "Upload quotidiani") restano con l'icona PNG originale, irraggiungibili comunque dall'interfaccia.

### Layout Upload Center — `.uc-row` / `.uc-row-cards` (non più CSS grid condivisa)

Ogni "riga" di card è un `<div class="uc-row">` indipendente che contiene un `.uc-row-cards` (flex, le card sempre affiancate) seguito dai `.uc-panel` di quella riga (block, non più `grid-column:1/-1` dentro una grid unica). Prima tutte le card e tutti i pannelli condividevano un'unica `.uc-grid{display:grid}`: aprire il pannello di una card a metà lista (es. "Piano Settimanale") spingeva in basso, fuori dal loro allineamento a coppia, tutte le card successive — e per "Report pasti" il pannello finiva addirittura sotto la tile del logo Compass invece che sotto la propria card, perché quest'ultima ha `grid-column:1/-1` e la ricalcolava fuori posto nell'auto-placement della grid condivisa.

Righe attuali: (Turno, Riepilogo Reception) · `uc-row-derived` (Report pulizie, Compass Housekeeper SoulArt, Compass Housekeeper Boutique — nascosta in blocco da `ucHideDerivedSlots()` quando `HKP_DERIVE_FROM_PIANO=true`, non più le singole card) · (Piano Settimanale, Report pasti) · tile logo Compass da sola. Ogni pannello resta un fratello diretto delle sue card nello stesso `.uc-row`, quindi si apre sempre subito sotto di esse indipendentemente da cosa c'è nelle righe successive.

---

## Inventario Viste Obbligatorie (index.html)

Tutte le view devono essere presenti. Verifica con:

```bash
grep -n 'id="view-' index.html
```

| View ID | Descrizione |
|---------|-------------|
| `view-overview` | Dashboard principale con KPI e turni (il meteo è stato tolto il 29/11/2026) |
| `view-agenda` | **Agenda** — to-do personale della settimana del QM (vedi sotto) |
| `view-registrazione` | Registration cards ospiti |
| `view-istat` | **ISTAT JS** (Dichiarazione ISTAT) — modello C/59 del SoulArt (Art 1-3) dai PDF «Registrazioni» di Hotel in Cloud |
| `view-recensioni-sa` | Recensioni SoulArt |
| `view-recensioni-bh` | Recensioni Boutique |
| `view-recensioni-sl` | Recensioni San Liborio |
| `view-recensioni-pr` | Recensioni Principe |
| `view-recensioni-ms` | Recensioni Mastrangelo |
| `view-recensioni-ar` | Recensioni Art Resort |
| `view-recensioni-sb` | Recensioni Santa Brigida |
| `view-bkfsheet` | Operativa Breakfast — SoulArt |
| `view-bkfsheetar` | Operativa Breakfast — Art Resort |
| `view-hkpsheet` | Operativa HKP (Housekeeping) — SoulArt Hotel |
| `view-miniapp` | **Applicazioni stand alone** — accensione/spegnimento delle 5 app (ex "Pannello App", ex "Mini App") |
| `view-sicurezza` | **Sicurezza** — dispositivi abilitati e copia di sicurezza dell'archivio |
| `view-inventario` | Inventario detersivi (stock + movimenti + analisi + ordini) |
| `view-turni-pref` | Preferenze turni staff (da Google Forms) |
| `view-turnazione` | "Turnazione Corrente" — specchio del pannello turno di Overview (`.staff-area-mirror`) |
| `view-controllo-mattino` | Dashboard distribuzione Culligan (stats + QC settimanale + Stampa A4) |
| `view-conteggio-biancheria` | **Conteggio Biancheria** (16/11/2026) — Conteggio a scorrere (dietro l'interruttore del dispositivo) e Riscontro fatturazioni, tolti da Consumo Biancheria (`biaRenderConteggio`, `#biac-content`) |
| `view-giacenza` | **Giacenza Biancheria** — magazzino e pezzi in mano alle cameriere |
| `view-resi-biancheria` | Resi biancheria inidonea al fornitore Raimondo (solo SoulArt, solo QM) |

---

## Adattamento a smartphone — regola generale

**Gli stili in linea non si adattano.** Gran parte delle viste è costruita in JS con
`style="..."`: nessuna `@media` può raggiungerli. Ogni volta che una misura deve cambiare
su smartphone va **spostata in una classe CSS**, lasciando in linea solo ciò che è
davvero dinamico (colori calcolati, stati). Le classi nate così:

| Classe | Dove | Perché esiste |
|---|---|---|
| `.ov-pad` | Blocchi del Piano del giorno | 20px per lato mangiavano un sesto della larghezza su 375px |
| `.ov-bkf-mid`, `.ov-bkf-right` | Pannello Breakfast | Impilandosi, i bordi **verticali** fra le tre celle restavano ai lati come linee nel nulla: diventano sopra/sotto |
| `.ov-week-wrap` | Striscia 7 giorni | Margine ridotto per lasciare larghezza alle schede |
| `.piano-cols`, `.piano-col`, `.piano-cols-div` | Housekeeping in Overview | Le due strutture **si impilano** su smartphone (vedi sotto) |
| `.room-chip-grid` | Camere (Overview + Bilanciamento) | Griglia a colonne uguali invece del capo libero |
| `.ov-room-grid` | Card stato preparazione | Celle fisse: l'ultima card sola non si allarga |
| `.non-servizio-strip`, `.ns-*` | Turno di oggi | Pastiglie tutte uguali, motivo mai a capo |
| `.s-ini` | Nomi del turno | Nasconde l'iniziale del nome (solo cognomi su smartphone) |

### Il collo di bottiglia è la larghezza disponibile, non la dimensione del testo

Due errori commessi e corretti, entrambi risolti guardando **cosa occupa la larghezza**
invece di rimpicciolire:

- **Striscia dei 7 giorni**: si stringevano le schede a 48px per farceli stare tutti, e i
  numeri scendevano a 14px. Ma la larghezza minima la imponevano le **due cifre
  affiancate**. Impilandole, ogni riga usa tutta la scheda e il numero **sale** a 16px pur
  con schede più strette.
- **Camere Housekeeping**: le pastiglie non erano il problema — lo era il fatto che le due
  strutture stessero **affiancate**, con ~170px a testa. Impilate, si passa da 1-2 colonne
  a 3-4 e la pagina si accorcia molto.

### Nomi: separare, non troncare

L'iniziale del nome (`Maddaloni M.`) è racchiusa in `<span class="s-ini">` da `_nomeIniz()`
e **nascosta dal CSS** su smartphone, invece di essere tolta in JS. Così non serve
ridisegnare al ridimensionamento della finestra.

### Attenzione a `window.innerWidth` letto al momento del disegno

`pianoRenderWeek` sceglie la disposizione leggendo `window.innerWidth`. Il valore resta
quello del **momento del disegno**: ridimensionando la finestra il layout restava sbagliato
fino al ridisegno successivo (che il polling fa solo al giro dopo), col risultato di vedere il
layout da telefono su desktop e di vederlo "guarire da solo" dopo mezzo minuto. C'è ora un
listener su `resize` che ridisegna **solo quando la soglia dei 768px viene attraversata**.
Se si aggiunge altrove una scelta di layout basata su `innerWidth`, serve lo stesso
accorgimento.

---

### Emblema del logo: la rosa dei venti inclinata (25/09/2026)

Su richiesta del QM il simbolo del logo (la bussola disegnata in SVG, 36×36, con 8 punte) è
stato sostituito **ovunque** dalla rosa dei venti delle finestre di conferma, inclinata di 22°:
logo del menu di Compass e della Gestione Biancheria, intestazione di `reception.html`, schermata
"Applicazione in aggiornamento" di tutte le app. Sul fondo blu la `compass-stella.png` originale
non si leggeva (linee scure): si usa **`img/compass-stella-chiara.png`**, la stessa immagine con
le linee schiarite e l'oro invariato, senza alone. Misura: 1,45 volte il vecchio SVG (36 → 52).
**Restano gli splash** delle app, che hanno un'altra bussola con l'ago animato.
- Anche la stellina della barra in alto (`.topbar-spark`, accanto alla freccia) è ora la rosa dei venti `img/compass-stella.png` inclinata di 22° (fondo bianco: immagine originale), in Compass e nella Galleria (25/09/2026).

### Icone dei pannelli dell'Overview — `.ov-icon-badge` (26/09/2026)

Le emoji e le foto PNG nelle intestazioni dell'Overview (Turno di oggi, Piano del giorno,
Camere con check-in oggi, Housekeeping, Breakfast, Recensioni) e di Turnazione Corrente sono
diventate badge navy/oro come il menu: classe `.ov-icon-badge` (24px, SVG bianco 12px), stesse
icone delle voci corrispondenti del menu (persone, calendario, chiave, righe HKP, tazza, stella).
Estesa lo stesso giorno a Registration Cards (passaporto), Distribuzione Culligan (goccia),
riga "Prenotazioni (PMS) caricato" (documento) e, nel Culligan,
"Portare bottiglia riempita" (goccia), "Non ancora visitate" (orologio), "Camere controllate
nella settimana" (grafico). Per i titoli costruiti in JavaScript c'è `_ovIcona(nome)` in app.js.
Terzo giro (26/09): Breakfast Sheet (Aggiornamento giornaliero = tazza, Gruppi colazione =
persone, Note operative = blocco note), Occupazione giornaliera (grafico), Bilanciamento Camere
(bilancia), Suddivisione cameriere (persone), Come bilanciare (lampadina), Riepilogo
Housekeepers (righe HKP), Reso Biancheria (cesto), Reception (€), obiettivo recensioni delle 7
strutture (bersaglio), Recensioni in scadenza (clessidra), Preferenze turni "Per il" (calendario
piccolo, `_ovIcona(n,1)` → `.ov-icon-mini` 18px). Le ⚠️ di avviso restano: sono segnali, non icone.

### Inventario e Ordini — icone a linea `_invIco` (26/09/2026)

Tutte le emoji della vista (schede, contatori esauriti/allerta/ok, filtri, matita, rifornimento,
cestino, movimenti, ordini, modali, Stampa A4, Apri scanner) sono icone SVG a linea col colore
del testo (`_invIco(nome,px)` in testa alla sezione §§ INVENTARIO), stesso disegno di
`RECEPTION_ICON_*`. Restano le emoji solo nel testo del messaggio WhatsApp al fornitore.


### DVR — icone stile Compass (27/09/2026)

Pannelli con badge navy/oro `.ov-icon-badge` (Dipendenti persona, Visite cuore, Art. 37 tocco,
Antincendio fiamma, Primo Soccorso croce, Estintori, Legionella goccia, RLS elmetto, Preposto
chiave, Documento DVR documento). Etichette di gruppo, pulsanti delle società e titoli delle
finestre senza emoji (`DVR_CATS[].label` è testo puro). Modifica/Elimina con `_invIco`.
L'app `dvr.html` non è stata toccata.

---

## Agenda personale della settimana (08/11/2026)

Voce **Agenda** subito sotto Overview, `§§ AGENDA` in app.js, stile `.ag-*` in style.css.
Un'agendina, non un calendario fisso: sette schede da lunedì a domenica, si va avanti e
indietro di settimana. In ogni giorno si **aggiunge** (Invio o "+", ora facoltativa), si
**spunta**, si **corregge** toccando il testo, si **sposta** su un altro giorno (⋯ → Sposta) o
trascinando con la maniglia, si **mette in ordine** con la maniglia (anche col dito), si **elimina** (⋯ → Elimina, senza conferma: è un appunto).
"Togli i fatti della settimana" chiede conferma con `cqConferma`.

- **Rimasti indietro**: dal 14/11/2026 **non c'è più il riquadro in cima** (né "Porta tutti a
  oggi"): il QM l'ha giudicato inutile. Gli impegni non spuntati di un giorno passato restano nel
  loro giorno, in rosso. Niente sparisce da solo.
- **La freccia chiede il giorno** (14/11/2026; dal 17/11 è la voce «Sposta a un altro giorno» del ⋯): *"a oggi"* / *"al giorno dopo"* non andava bene.
  `agScegliGiorno` apre la finestra Compass (`cqAvviso`, pulsante Annulla) con i 14 giorni di
  questa settimana e della prossima (`_agScelta`, griglia `.ag-scegli`, 4 colonne su telefono):
  oggi in oro, il giorno previsto in rosso, quello attuale spento. Se il giorno previsto è prima
  di questa settimana c'è *"Riporta al giorno previsto"*. `agSpostaA` sposta con `_agSposta`:
  riportato al giorno previsto l'impegno **torna in ritardo** (rosso), non evaso.
- **Il giorno previsto non si perde** (14/11/2026). Il QM: *"i task rimasti indietro non devono
  essere tolti dai riquadri… non so in che giorno era previsto (la pill rossa non basta)"*.
  Un impegno non fatto resta nel riquadro del suo giorno, in rosso con *in ritardo* (`.ag-ritardo`).
  Spostato da un giorno passato (freccia o trascinamento) prende
  `previsto` = il giorno d'origine (`_agSposta`, solo la prima volta): quel riquadro tiene una
  traccia tratteggiata *"spostato a oggi / al gio 5 nov"* (o *fatto il …*), e la riga nel nuovo
  giorno porta *"previsto mar 3 nov"* (`.ag-da`). Riportato al suo giorno, `previsto` si toglie. Controlli in
  `test/controlli.js` ("lascia la traccia nel suo giorno").
- **Ordine degli impegni a mano** (17/11/2026). Il QM: *"dai la possibilità di spostare l'ordine
  degli impegni"*. Messi in fila, gli impegni da fare del giorno prendono `pos` 0,1,2…
  (`_agMettiInFila`); `_agOrdina` ordina per (fatto, `pos`, ora, ts): chi non ha `pos` (nuovo o
  arrivato con la freccia da un altro giorno: `_agSposta` lo toglie) va **dopo** quelli in fila,
  con la regola di sempre. Senza spostamenti l'ordine è quello di prima. `pos` viaggia nella
  fusione a tre come ogni altro campo.
- **La riga dell'impegno: maniglia a sinistra, ⋯ a destra** (17/11/2026, sostituisce le frecce
  su/giù dello stesso giorno). Il QM: *"ci sono troppi segni dopo il task, accorciano il task"*;
  fra tre proposte (menu ⋯ / comandi al tocco / maniglia) ha scelto la **maniglia**.
  - **Maniglia ⠿** (`agPrendi`, pointer events: mouse **e dito**, `touch-action:none`): si tiene
    premuta e si porta l'impegno sopra un altro, anche di un altro giorno. Metà alta della riga =
    prima di quello, metà bassa = prima del successivo (`_agDoveCade`); spazio vuoto del giorno =
    in fondo. Lasciato, `_agFineTrascina` → `_agTrascinaFine` (cambia giorno con `_agSposta`,
    quindi con la traccia del previsto, poi mette in fila) → `_agScrivi`. Il giorno sotto il
    dito si trova con `elementFromPoint` e `data-iso` sul riquadro; vicino al bordo `.content`
    scorre da sola. Gli impegni fatti non hanno maniglia. Il vecchio trascinamento HTML5
    (`draggable`, solo computer) è stato tolto: la maniglia fa lo stesso anche da telefono.
  - **⋯** (`agMenu`, `_agMenuAperto`): Sposta a un altro giorno (la scelta dei 14 giorni di
    prima, non per i fatti), Modifica, Elimina. Si chiude toccando fuori o con Esc. Toccare il
    testo continua a correggerlo.
  - Le pillole (*in ritardo*, *previsto …*) stanno **sotto** il testo (`.ag-sotto`).
  - Durante un trascinamento o col menu aperto, un aggiornamento dal cloud **non** ridisegna
    (`_agDopoFusione`). Controlli in `test/controlli.js` ("ordine degli impegni a mano").
- **Il mio turno in ogni giorno** (17/11/2026). Il QM: *"metti su ogni giorno il mio turno del
  giorno"*. Nella testa di ogni giorno, accanto alla data, una pillola col turno di `Presta P.`
  (`AG_QM`): verde *Turno P*, rossa *Riposo* / *Ferie* / *Malattia*; niente col trattino o senza
  turno. `_agTurnoQM(iso, weekData, archivio)` legge prima il turno caricato, poi l'archivio
  `qm_turni_storico` (`turniStoricoLeggi`) per le altre settimane, **solo a data esatta**:
  `findWeekDayIndex` ripiega sul giorno della settimana e qui darebbe il turno di un'altra
  settimana. Un turno nuovo (`loadWeekData`) ridisegna l'Agenda se è aperta, non sotto le dita.
  Controlli in `test/controlli.js` ("il mio turno in ogni giorno"), provati con sei sabotaggi.
- **Badge del menu**: impegni da fare di oggi + rimasti indietro.
- **Dati**: `qm_agenda`, elenco `[{id, giorno:'AAAA-MM-GG', testo, ora, fatto, ts, previsto?, pos?}]`, scritto
  dai due Mac e dal telefono: passa **solo** da `_qmElencoSalva` (fusione a tre), è in
  `QM_ELENCHI_CONDIVISI` e nel backup. Si rilegge il cloud aprendo la vista e tornando sulla
  scheda; **non** è nel polling dei 30 secondi (nessuna lettura in più a pagina aperta).
- Date ISO costruite a mezzogiorno (`_agDaIso`): il cambio d'ora non sposta i giorni.
- 15 controlli in `test/controlli.js` ("Agenda della settimana"), verificati con quattro
  sabotaggi (lunedì sbagliato, `kvSet` diretto, ridisegno sotto le dita, testo senza `_esc`).

---

## Firma in fondo a ogni pagina (24/11/2026)

Richiesta del QM: «il footer ovunque». `.firma` (in `style.css`, nata in Compass OPS) chiude
Compass (in fondo a `.content`, uguale per tutte le viste), Compass OPS, la guida di stile e,
copiata nello stile proprio di ognuna, le app: Housekeeping, Breakfast, Inventario,
Distribuzione Culligan, DVR, Registration Cards. Testo: «<nome> fa parte della Suite Compass
QM, interamente ideata e creata dal Quality Manager Pierpaolo Presta. Per esclusivo uso
interno.» Una frase in più solo se è vera e verificata nel codice: Compass OPS (dati a cui
accede, PDF delle Registration letto solo sul computer) e Registration Cards (dati degli
ospiti non inviati). **Compass OPS ha una firma sua** (24/11/2026, scelta del QM fra tre proposte, la «firma
d'autore»): `.firma.firma-ops` — marchio «Compass **OPS**» (navy + oro) e «Suite Compass QM» a
sinistra, filo oro verticale, a destra «*Ideazione e creazione del Quality Manager*
**Pierpaolo Presta***, nell'ottica del miglioramento continuo e della qualità dei processi.*
Per esclusivo uso interno.» e, più piccola, la frase sui dati. Su smartphone si impila e
centra. Compass e le altre app tengono la firma comune.
Nelle app con i nomi dei grigi scambiati la copia usa i nomi scambiati,
così il colore è identico. Dentro Compass OPS la Registration nasconde la sua
(`.rc-dentro .firma`). `esegui.sh` si ferma se una pagina `.html` non ha `class="firma"`.


## Agenda: impegni in maiuscoletto (28/11/2026, QM)

Il testo degli impegni (`.ag-tt`, in `_agRiga` e `_agTraccia`) e la casella in cui si scrivono
(`.ag-testo-in`) si vedono in maiuscoletto comunque siano scritti. Solo aspetto: il testo salvato
resta com'è. `font-variant-caps:all-small-caps` è stato provato e scartato: il carattere di Compass
non ha un vero maiuscoletto e il browser lasciava alcune lettere minuscole; si usano maiuscole
all'88% con un filo di spaziatura. Su smartphone la casella resta a 16px (iOS).


## Agenda: impegni da pianificare, senza data (29/11/2026, QM)

Il QM: «dai la possibilità di segnare dei to do non ancora inseriti in un calendario». Sopra la
settimana c'è il riquadro **Da pianificare** (`_agRiquadroSenza`, `.ag-day.ag-senza`), uguale in
ogni settimana: si aggiunge senza ora, si spunta, si corregge, si elimina come negli altri giorni.
- **Dati**: stesso elenco `qm_agenda`, con `giorno` = `AG_SENZA` (`'senza-data'`). Un segnaposto
  e non `''` di proposito: `_agLeggi` delle versioni vecchie scarta chi non ha `giorno` e, alla
  prima scrittura, la fusione a tre lo avrebbe tolto dal cloud. `'senza-data'` viene dopo ogni
  data ISO, quindi non è mai *in ritardo* né nel badge del menu.
- **Metterlo in un giorno**: trascinandolo con la maniglia su un giorno (il riquadro ha
  `data-iso`, quindi il trascinamento va anche al contrario), oppure ⋯ → *Metti in un giorno*
  (la solita scelta dei 14 giorni).
- **Toglierlo dal calendario**: nella scelta del giorno c'è *Togli dal calendario · Da
  pianificare* (`.ag-scegli-senza`). `_agSposta` verso `AG_SENZA` toglie `previsto` e `pos`:
  nessuna traccia nel giorno lasciato.
- *Togli i fatti della settimana* toglie anche i fatti senza data.
- Controlli in `test/controlli.js` ("impegni da pianificare, senza data"), provati con quattro
  sabotaggi (eccezione in `_agSposta`, segnaposto vuoto, riquadro tolto, testo senza `_esc`).


## Agenda nella composizione della Registration Cards (01/12/2026, QM: «va bene procedi»)

Il QM: «anche agenda nuovo stile». `_agTesta` disegna la testata e **apre** la `.inv5-cornice.ag5`,
che `agRender` chiude dopo la settimana.
- Riga oro «Agenda · giorno · Turno …» (il turno da `_agTurnoQM`), **titolo-verdetto** sugli impegni
  di oggi: «N cose da fare oggi» / «Tutto fatto per oggi» / «Niente in programma oggi». A destra le
  settimane (`.bia5-seg` ‹ Questa settimana ›) e «Togli i fatti della settimana».
- A sinistra **Oggi** (`.inv5-grande`): gli impegni da fare di oggi numerati, la spunta a destra
  (`agSpunta`), il testo porta al giorno nella settimana (`_agVaiOggi`; da un'altra settimana torna
  prima a questa). Le voci **non** hanno `data-id` e non sono `.ag-day`: il trascinamento le ignora.
- A destra **Da pianificare** (`_agRiquadroSenza` dentro `.inv5-lato.ag5-lato`): lo stesso riquadro
  di prima, con `data-iso` = `AG_SENZA`, quindi ci si trascina dentro e fuori come prima.
- Tre riquadri: **In ritardo** (rosso se più di zero; niente «Rimasti indietro»: il riquadro con
  quel nome il QM l'aveva tolto il 14/11), **Fatti** nella settimana mostrata, **Settimana prossima**.
- Sotto, la settimana di sempre (`.ag5-sett`), giorni bianchi arrotondati, oggi col bordo oro.
- Controlli in `test/controlli.js` («Agenda nella composizione della Registration Cards»).


## Agenda: impegni fissi (02/12/2026, QM)

Il QM: «lunedì, mercoledì e venerdì: distinte Raimondo; tutti i giorni consumi Raimondo; nei
giorni in cui sono di riposo queste voci non metterle». `AG_FISSI` in app.js: **Distinte
Raimondo** lun/mer/ven, **Consumi Raimondo** ogni giorno, da `AG_FISSI_DAL` (02/12/2026: prima
niente, per non inventare ritardi). Per cambiarli o aggiungerne si tocca solo `AG_FISSI`
(`giorni`: 0 = lunedì … 6 = domenica).
- **Ordine DECA e carrelli** (02/12/2026, QM; DECA dal 18/12/2026 sul nuovo ritmo: 25/12, 8/1… — `fino` chiude il vecchio): **Ordine DECA SoulArt e Art Resort** ogni 2
  venerdì dal 4/12 (`ogni:2`, settimane contate da `dal`); se il venerdì sono di riposo va al
  **giovedì prima** (`riposo:-1`). **Distribuzione ai carrelli SoulArt** ogni mercoledì; di riposo
  va al **giovedì** (`riposo:1`). Distinte e Consumi invece, di riposo, non ci sono
  (`riposo:'salta'`). Ogni voce di `AG_FISSI` ha il suo `dal`. Spostato, l'impegno tiene l'id del
  giorno in programma e sotto il testo dice «in programma ven 18 dic · riposo» (`daGiorno`).
  Lo spostamento non guarda se anche il giovedì è di riposo: l'impegno ci va comunque, per non
  perderlo. Il badge del menu guarda fino a domani, così un venerdì anticipato a oggi conta.
- **Non si scrivono in anticipo** nel cloud: il turno di una settimana futura arriva dopo, e un
  impegno già scritto resterebbe sul giorno diventato di riposo. Si **calcolano a ogni disegno**
  (`_agVista` / `_agFissiDel`) con un id fisso per giorno (`agf-<chiave>-<giorno>`) e diventano un
  impegno vero di `qm_agenda` solo quando li si tocca (spunta, modifica, sposta, trascina:
  `_agMaterializza`). Nessuna scrittura in più finché non si fa niente.
- **Riposo**: il giorno in cui `_agTurnoQM` dice riposo, ferie o malattia (o il planning c'è ma
  senza il mio nome) non compaiono. Turno non ancora caricato: compaiono. Un fisso già spuntato
  resta anche se poi il giorno diventa di riposo.
- **Eliminato** (o tolto con «Togli i fatti») resta una **lapide** `tolto:true, fatto:true`:
  senza, ricomparirebbe al disegno dopo. `_agVista` non la mostra; una postazione con l'app.js
  vecchia la vede come un impegno spuntato.
- Non spuntati, restano **in ritardo** nel loro giorno come gli altri e contano nel badge.
  Il riquadro «Settimana prossima» non li conta (ci sarebbero sempre).
- Controlli in `test/controlli.js` («impegni fissi»), provati con quattro sabotaggi (riposo
  ignorato, giorni sbagliati, eliminazione senza lapide, spunta senza materializzare). I vecchi
  controlli che contano gli impegni di oggi spengono `AG_FISSI` per il tempo del controllo.


### Legionella e giorni AC/CC (05/12/2026, QM)
- **Legionella** ogni venerdì dall'11/12 (`k:'legionella'`), di riposo al **giorno dopo** (`riposo:1`).
- QM: «tutti gli impegni fissi, se capitano che sono AC o CC, sposta sempre al giorno prima o al giorno
  dopo; se sono di riposo idem», poi: «distinte e consumi spariscono nei giorni di riposo ma restano in
  AC e CC». Quindi gli impegni che si spostano (`riposo` = -1/+1: DECA, Carrelli, Legionella) lasciano
  anche i giorni **AC/CC** (`_agOccupato`, `AG_TURNI_OCCUPATI`); quelli `'salta'` (Distinte, Consumi)
  guardano solo il riposo. Il lato è quello della voce; se anche lì sono AC/CC/riposo si prova
  **l'altro lato**; occupati tutti e due, resta il lato della voce. Turno non noto = libero.
  Sotto il testo il motivo vero: «in programma ven 18 dic · CC» (`daMotivo`, `_agMotivo`).
- Controlli in `test/controlli.js` (Legionella, «venerdì CC», «AC: Distinte e Consumi restano»…),
  provati con due sabotaggi.

### «Consumi Raimondo» diventa «Consumi Biancheria» (05/12/2026, QM)
Cambia solo il testo in `AG_FISSI` (la chiave `consumi` e gli id `agf-consumi-…` restano). Quelli già
toccati e salvati nel cloud col nome vecchio si **mostrano** col nome nuovo (`AG_FISSI_VECCHI`,
`_agNomeNuovo` in `_agVista`), senza riscriverli; un impegno scritto a mano con lo stesso nome non cambia.

## Finestre affiancate (01/12/2026, QM: «lavoro spesso su finestre affiancate»)

Le `@media` guardano lo **schermo**: con la finestra a metà schermo il menu resta e la pagina è
stretta, ma le regole la trattavano da larga. `_qmPagLarghezza` (in app.js, prima di `§§ MOBILE
SIDEBAR`) misura `.content` con un `ResizeObserver` e mette **`.pag-stretta`** sotto 1100px e
**`.pag-strettissima`** sotto 700px. Le regole in fondo a `style.css`:
- `.pag-stretta`: il DVR resta su **due colonne compatte** (dipendenti 1.9fr, organigramma con
  ruolo sopra e nome sotto, pastiglie sotto il nome). **Prima prova scartata** dal QM («non mi
  piace»): tutte le `.inv5-griglia` in una colonna sotto i 1100px.
- `.pag-strettissima`: tutte le `.inv5-griglia` e i tre riquadri in una colonna, come lo smartphone.
- **Niente container query di proposito**: renderebbero i riquadri «contenitori» e le finestre
  `position:fixed` disegnate dentro (ordini, schede DVR) non coprirebbero più la pagina.
- Controlli in `test/controlli.js` (DVR, «finestra a meta' schermo») e sentinella in `esegui.sh`.
Le altre pagine non sono state toccate: se una si schiaccia, si aggiunge la sua regola `.pag-stretta`.
- **Pannello App** (02/12/2026, QM: «a metà schermo non si adatta»): la tabella `.ms-tab` sbordava e i
  pulsanti Avvisi / Copia link / Apri finivano fuori dal riquadro. Con `.pag-stretta` i pulsanti
  vanno uno sotto l'altro (in una colonna stretta di 112px, tutti della stessa larghezza, testo al
  centro, contatore degli Avvisi sotto la parola, una parte per riga, «1 attivo» sopra e «1 programmato» sotto. Scartati: allargati a tutta la colonna, «troppo
  grandi»; alla loro misura allineati a destra, «incolonna meglio», QM) e nome e «Chi la usa» vanno a capo; con `.pag-strettissima` «Chi la usa»
  si toglie, come su smartphone. Provata in Chrome a 880, 1000, 1150 e 1300px: niente più sbordo.

## Musica lobby (05-06/12/2026, QM)

Musica della lobby suonata **dentro Compass, sul PC della reception**, in sottofondo mentre si
lavora. Il QM ha escluso: app di Suno sul PC, dispositivo dedicato, finestre da tenere in primo
piano. Richiesta (06/12): «deve essere una cosa professionale» — non fermarsi, non ripartire dal
primo brano ricaricando, niente pause o brani che partono e si fermano fra un brano e l'altro.

Lettore piccolo fisso sopra «Quality Manager» (▶/❚❚/⏭), senza voce nel menu; il titolo apre la
finestra dei brani (`musApri`): elenco, «＋ Aggiungi brani», × per togliere un brano, Diario.
La barra di avanzamento si clicca o si trascina per spostarsi nel brano (`musCerca`, `_musPosDa`;
06/12/2026); la posizione nuova si salva subito, quindi vale anche per la ripresa.

**Come funziona dal 06/12** (sezione `§§ MUSICA LOBBY` in `app.js`):
- gli MP3 e gli M4A (scaricati da Suno dal QM, che ha le licenze; M4A accettati dal 06/12) stanno nello spazio file **R2** di
  Cloudflare, legato al Worker come `MUSICA` (rotte `/musica…`, vedi `docs/sincronizzazione-e-accesso.md`);
- si caricano trascinando la cartella sulla finestra o con «Aggiungi brani»: uno alla volta in
  sottofondo, lo stesso file (stesso nome e dimensione) non si carica due volte;
- **due lettori** `<audio>` (`_musL`): mentre uno suona l'altro ha già scaricato il brano dopo
  (`_musPreparaProssimo`); all'evento `ended` parte subito (`_musPassa`). Misurato nel Chrome del
  QM: 1-5 ms fra un brano e l'altro, **anche con Compass nascosto**;
- ripresa: `cq_musica_ora` ({k,pos}) salvato ogni 5 s e all'uscita dalla pagina; ricaricando si
  riparte dallo stesso brano e secondo (`_musDaRiprendere`, 10 minuti). L'elenco è anche in
  `cq_musica_elenco` e gli ultimi 4 brani nella cache del browser `cq-musica` (il service worker
  NON la cancella): la ripresa non aspetta la rete;
- se Chrome chiede un clic per ripartire (`NotAllowedError`), il lettore dice «Tocca ▶» e
  **qualunque clic** su Compass la fa ripartire;
- **ripartenza senza clic dopo il ↻ di Chrome**: Chrome non lascia partire l'audio dopo un
  ricaricamento dal pulsante. Rimedio provato e funzionante sul Mac di casa (06/12/2026): il profilo
  di configurazione `strumenti/chrome-musica-compass.mobileconfig` (criterio di Chrome
  `AutoplayAllowlist` = `[*.]compass-qm.com`). Si installa con doppio clic → Impostazioni di
  Sistema → Generali → Gestione dispositivi → Installa (password del Mac), poi Chrome chiuso con
  Cmd+Q e riaperto; Chrome mostra «Gestito dalla tua organizzazione». `defaults write
  com.google.Chrome AutoplayAllowlist` da solo NON funziona (provato: Chrome lo ignora).
  **Da fare anche sul Mac dell'hotel/reception.**
- Cmd+R / F5 con la musica accesa non ricaricano: aggiornano i dati (`window._qmGiroSync`) e la
  vista (`_qmRidisegnaVista`); la versione nuova di Compass (`qmCheckVersione`) aspetta la pausa;
- tutto sul dispositivo (`cq_`), niente cloud né backup; ogni PC suona per conto suo.

**Perché non più il lettore di Suno (05/12)**: i file di Suno sono cifrati, si suonano solo col
loro lettore in un riquadro, uno per brano. Il **Diario del lettore** (`cq_musica_diario`, resta)
ha mostrato che a pagina nascosta Chrome non fa partire un riquadro nuovo: la musica si fermava a
fine brano. In più pause di 2-3 s e un attimo di un altro brano a ogni cambio. Attenzione alle
prove: il browser del pannello di Claude (Electron) fa partire l'audio sempre; per l'audio vale
solo il Chrome vero del QM.


### Copertine, titoli, ordine, ripeti, volume, orari (06/12/2026 sera, QM)
Richiesta del QM: copertine (dal file, importate, create), rinomina, ordine, ripeti brano / tutto;
scelti anche tasti multimediali, orari automatici, volume e dissolvenza, ricerca.
- **Condiviso fra i PC** (catalogo sul Worker, vedi `docs/sincronizzazione-e-accesso.md`): titoli,
  ordine della compilation (trascinando le righe, presa ⋮⋮; non mentre si cerca), copertine.
- **Del singolo PC** (`cq_musica`, `_musPrefDa`): casuale, ripeti (`tutti` predefinito | `uno` = `loop`
  dell'audio | `no` = si ferma in fondo), volume 0-100 (in curva, `_musVolDa`), dissolvenza 0/3/6/10 s
  (`_musControllaIncrocio`: il brano dopo parte a zero nell'altro lettore e i due volumi si incrociano;
  solo se il dopo è già scaricato, altrimenti finisce normale), orari automatici (`_musOrarioAzione`,
  ogni 20 s: avvio sfumato in 5 s una volta per fascia — una pausa a mano resta pausa; stop sfumato in
  8 s solo nell'ora dopo la fine; `cq_musica_orari_fatti`).
- **Copertine**: caricando un brano la disegna Compass (dal 30/12/2026); quella dentro il file (`_musCopEstrai`: ID3 APIC/PIC,
  M4A `covr`) si prende solo a richiesta: nella scheda del brano (✎ o clic sulla copertina) «Dal file», «Importa immagine»,
  «Crea» (tela: token chiari fissi + rosa dei venti oro + titolo, «Altra variante»), «Togli». Tutto
  diventa un JPG 600×600 (`_musCopJpeg`). Senza copertina si mostra quella creata da Compass, senza
  salvarla. In «Impostazioni» «Cerca le copertine nei file» per i brani già caricati. Memoria del
  browser `cq-musica-cop` (sw.js la lascia stare).
- **Tasti multimediali / Centro di Controllo**: Media Session (`_musMedia`) con titolo e copertina.
- **Ricerca**: `_musFiltra` nasconde le righe senza ridisegnare (la casella sta fuori da `#musCorpo`).
- **Finestra, versione B** (06/12/2026 sera, QM «ridisegna la finestra», scelta fra tre proposte): testata blu `.mus-testa` col brano in ascolto (copertina, «Ora in lobby», tempi ai due lati della barra oro, play tondo oro, icone casuale/ripeti, volume), sotto la riga di ricerca con conteggio e «＋ Aggiungi brani».
- **Mescola da solo** (01/01/2027, QM: «evitare che la riproduzione sia sempre uguale, i colleghi non usano lo shuffle»):
  interruttore nella pagina Musica lobby, sopra l'elenco, valido per **tutti i PC** (`qm_musica_mescola` sul cloud, `{on,seme}`;
  copia in `cq_musica_mescola`). Ordine nuovo ogni giorno, a ogni giro completo e a ogni avvio da fermo; «Mescola adesso» cambia il
  seme. L'ordine si calcola (`_musOrdineAuto`, `cq_musica_giro` tiene il giro), quindi ricaricare la pagina non lo cambia. Gli altri
  PC lo rileggono ogni 10 minuti mentre suonano (`_musMescGiro`) e all'apertura; il brano in corso non si interrompe. Il catalogo non
  si tocca: spegnendo si torna all'ordine messo a mano. Il ⤮ del singolo PC, se acceso, vince. La finestra di ascolto mostra i
  brani nell'ordine in cui suonano; la pagina di gestione nell'ordine del catalogo.
- **Pagina rifatta** (01/01/2027, QM: «bruttissimo, stile Compass»): composizione delle Registration Cards (`.inv5-griglia`): PC nel
  riquadro grande, scelte a destra (`.mus-set` + interruttore `.mus-sw`, prima quelle di tutti i PC poi quelle di questo), sotto i
  brani a tutta larghezza e il diario chiuso. Niente colonne di pannelli con pulsanti `.btn-ghost` grandi.
- **PC che suonano** (01/01/2027, QM): riquadro nella pagina Musica lobby. Chi suona manda `POST /musica/ascolto` quando parte, va
  in pausa o cambia volume, e ogni 10 minuti (`_musSegnala`, `_musSegServe`); oltre 15 minuti di silenzio = «Nessun segnale». Una
  scheda ferma non dice «pausa» se suona un'altra scheda dello stesso PC. Il titolo è quello dell'ultimo segnale, perciò ha l'ora.
  Da localhost non si manda niente. Si legge ogni minuto, solo con la pagina davanti. Non si sa se le casse sono spente.
- **Animazioni leggere** (01/01/2027, QM: musica a scatti su un solo Mac): onde e barra usano solo `transform` (prima `height`/`width`,
  pagina ricalcolata a ogni fotogramma) e la barra non arrotonda più all'1%. Il brano è tutto in memoria (blob): gli scatti dell'audio non
  vengono dalla rete. Quel Mac suonava su un dispositivo Bluetooth che era anche microfono, con la memoria quasi piena.
- **Lettore della barra laterale**: dal 06/12/2026 ⏮ ▶ ⏭ a sinistra sotto il titolo (`.mus-mini-tasti` in `.mus-mini-com`), tempo a destra. «Ora in lobby» (06/12/2026 sera, QM: idea C con le onde, senza il brano dopo): `_musMiniHtml` fa lo scheletro una volta, `_musAggiorna` cambia solo titolo, pulsante, onde (`.mus-onde.on` solo mentre suona) e copertina; `_musTempoOra` il tempo che manca e la barra.
- **Brano in corso**: nelle due liste al posto del numero le onde oro (`_musNumeroHtml`, aggiornate da `_musAggiorna` solo dove cambiano; ferme in pausa).
- **Dentro Applicazioni** (06/12/2026, QM: «trattarla come una card applicazioni anche se non lo è»): nessuna voce di menu; riga `tr[data-ms="mus"]` nella tabella delle Applicazioni (fuori da `MS_APPS`, non entra nei conteggi), stato `_musStatoApp()` (quanti brani, in ascolto/ferma; lo aggiorna `_musAggiorna`), un trattino al posto dell'interruttore, «Gestisci» → `musApriGestione()`; nella pagina «← Applicazioni» → `musTornaApp()`.
- **Gestione nel Pannello di Controllo** (06/12/2026, QM, scelta 2: «così i receptionist non mettono mano… basta che non siano sotto il loro naso», nessuna protezione): voce «Musica lobby» del Pannello (`setView('musica')` → `musGestioneRender()` + `musCarica()`), pagina `#view-musica` con «＋ Aggiungi brani», cartella trascinata sul pannello dei brani (solo con la pagina aperta, `_musGestioneVista`), elenco con presa/✎/× e scheda del brano (`#musGCorpo`), coda dei caricamenti `#musCoda`, «Impostazioni di questo PC» (dissolvenza, orari, cerca copertine) e «Diario del lettore». La finestra della barra laterale è **solo ascolto**: lettore, ricerca, elenco cliccabile (`_musListaHtml(false)`); la copertina non apre più la scheda. `_musCorpo` disegna tutte e due le liste; la ricerca filtra solo `#musCorpo`.
  Al posto della copertina c'è il disco SoulArt (`img/logo-soulart-round.png`, `.mus-mini-vinile`), che gira solo con `.mus-mini.on`, cioè mentre suona (QM, 06/12/2026, versione B fra tre proposte).
  Spento (QM, 08/12/2026, versione B fra sei): `.mus-mini.off` → etichetta «Lobby in pausa», disco grigio e titolo smorzati; `.vuoto` (nessun brano scelto) mostra «Premi play per avviare» (`#musMiniSub`). Da spento il play (`#musMiniPP`) sta a destra, centrato sulla riga; ⏮ ⏭ nascosti finché non suona (09/12/2026).
- **Fondo del menu** (06/12/2026 sera, QM: «il lettore porta via spazio al menu… togli questo»):
  tolti il riquadro «Quality Manager» con il turno del giorno (`#paoloTurno`) e la riga
  «Sincronizzato ✓ · v…» (`#syncIndicator`, `#syncDot`, `#syncLabel`, `#appVer`). In fondo
  resta solo il lettore. `setSyncStatus`, `refreshOverviewForDate` e la riga della versione
  controllano che l'elemento esista e si fermano da soli. La versione si legge in Stato del
  sistema («Compass v…»); una scrittura non arrivata la dice la fascia rossa. Restano in
  attesa le proposte 3 (lettore nella barra in alto) e 4 (lettore richiudibile su una riga).
- **Titoli nuovi** (06/12/2026 sera, QM: «rinominare in blocco i titoli dei brani, li inventi tu,
  in inglese», stile Suno nu-disco lounge house con voce soprano): pulsante «Titoli nuovi» nella
  pagina Musica lobby → `musTitoliNuovi()`. Chiede conferma, poi dà a ogni brano, nell'ordine
  dell'elenco, un titolo di `MUS_TITOLI_NU` (60 titoli inventati; oltre si riparte con
  «(Reprise)», `_musTitoliNuovi`). Si salva un brano alla volta con `_musCatalogo({op:'titolo'})`,
  quindi una scrittura per brano. Quelli non salvati si dicono. Il singolo titolo si cambia
  ancora con ✎.
- **Copertine inventate** (06/12/2026 sera, QM: «copertine dei brani con grafica inventata»):
  `_musCopDisegna` ora disegna sette soggetti in stile nu-disco (`MUS_COP_STILI`: sole con griglia,
  palla da discoteca, vinile, onde, forme, archi al neon, Vesuvio) con otto tavolozze
  (`MUS_COP_TAVOLE`). **Rifatte il 10/12/2026** (QM): cinque soggetti — ventaglio art déco, cupola della Galleria, luna sul golfo col Vesuvio, tramonto con palme, notte stellata con falce di luna — e otto tavolozze nuove (blu/oro, prugna, petrolio, bordeaux, oliva, caffè…). **Maioliche, cerchi Bauhaus, nastri ondulati ed equalizzatore** sono stati provati e scartati dal QM («questo genere no»): niente motivi astratti o a piastrella, solo soggetti riconoscibili. Lo stesso giorno sono stati provati in anteprima e **scartati** anche 14 oggetti a colori vivaci (giradischi, cocktail, microfono, cassetta, pianoforte, cuffie, vela, limoni, lampadario, caffè, faro, mongolfiera, palla da discoteca, scooter: «orribili») e 10 astratti raffinati (aura sfumata, curve di livello, retino, vetro, fili di seta, moiré, gradienti, scie di luce): il QM ha deciso di **tenere i cinque attuali**. Dal 09/12/2026 (QM) **senza scritte né velatura**: niente «LOBBY SESSIONS» e niente titolo; le copertine già salvate sul cloud le conservano finché non si preme «Copertine nuove». Senza indice decide il titolo (stessa copertina
  su tutti i PC); il pulsante «Copertine nuove» (`musCopNuove`, in «Impostazioni di questo PC»)
  passa il posto nell'elenco (`_musCopScelta(…, idx)`), così i disegni girano in ordine e due brani
  vicini non hanno mai la stessa tavolozza. Le salva tutte con `_musCopSalva` (una scrittura per
  brano) e sostituisce anche quelle prese dai file. «Crea» nella scheda del brano usa lo stesso
  disegno, cambiando seme a ogni clic.
- **Brani nuovi: titolo e copertina da soli** (30/12/2026, QM: «quando carico nuovi brani rinominali senza
  cambiare i nomi di quelli già caricati»): `_musCodaGira`, appena un file è sul cloud, gli dà il primo
  titolo di `MUS_TITOLI_NU` (ora 120) che nessun brano usa (`_musTitoloLibero`) e una copertina disegnata
  (`_musCopNuova`, posto = numero di brani già presenti, così i soggetti girano). La copertina dentro il
  file **non si usa più** al caricamento (resta «Dal file» nella scheda). Prima si rilegge sempre l'elenco:
  se non arriva, non si carica. Un file già presente si riconosce dalla **chiave** (nome del file +
  dimensione, `_musGiaCaricato`), non dal titolo, e non si tocca. «Titoli nuovi» e «Copertine nuove»
  restano per rifare tutta la compilation, con conferma.
  Per i brani caricati prima: «Rinomina i nuovi» (`musRinominaNuovi`) trova quelli col titolo ancora uguale al
  nome del file (`_musNomeDelFile`, confronto con la chiave), li elenca nella conferma e cambia solo loro.
  Il pulsante «Titoli nuovi» si chiama ora «Rinomina tutti».
- **Miniature nella pagina Musica lobby** (06/12/2026 sera): `_musMiniature` caricava le copertine
  solo nella lista della finestra (`#musCorpo`); nella pagina di gestione (`#musGCorpo`) restavano
  quadrati blu. Ora guarda tutte e due (`MUS_MINI_LISTE`, un osservatore per lista). Un brano senza
  copertina salvata mostra quella disegnata (`_musCopGenerata`), non più il ♪.
- **Scarica il brano** (16/12/2026, QM): nell'elenco della pagina Musica lobby (solo lì, non nella
  finestra di ascolto) il pulsante ⤓ (`.mus-via.mus-via-mod`, prima di ✎) → `musScarica(i)`. Prende il
  file dalla memoria `cq-musica` se c'è, altrimenti da `/musica/brano`, **senza** metterlo in memoria
  (non deve scalzare i brani pronti per la lobby). Nome del file = titolo del brano ripulito +
  estensione originale (`_musNomeScarica`). Se il cloud non risponde lo dice con `cqAvviso`.

## Auguri di Buon Natale — `auguri.js` (23/12/2026, QM)

Messaggio del QM a tutto schermo **il 24, il 25 e il 26 dicembre di ogni anno** (`AUG_GIORNI`), in Compass, Compass OPS e tutte le app
(11 pagine, un solo file). Grafica disegnata nel codice (nessuna immagine): golfo di notte, Vesuvio
innevato, cupola della Galleria, albero, neve, e la **stella di Compass** come cometa.
- Si apre all'apertura della pagina o da solo a mezzanotte se era già aperta (controllo ogni minuto,
  mai mentre si scrive in una casella). **Il 24 e il 25 compare a ogni apertura** (`AUG_SEMPRE`, QM
  24/12/2026), tranne nel minuto dopo averlo chiuso; sul telefono vale anche tornare all'app dopo un minuto
  fuori. Il 26, e sulle pagine lasciate aperte, chiuso su quel dispositivo e in quella pagina torna solo al
  turno dopo (`AUG_TURNI`: 0, 7, 15), perché PC e tablet sono di più persone. `localStorage`
  `qm_auguri_<pagina>`; niente cloud.
- **Solo quando si accede, mai girando tra i menu** (QM, 25/12/2026): Registration Cards in Compass OPS è un
  riquadro con dentro `registration-galleria.html`, e apriva i suoi auguri. In un riquadro `auguri.js` ora non
  parte; una pagina **ricaricata** (versione nuova) vale una volta per turno; su una pagina già aperta il cambio
  turno aspetta `AUG_FERMA` (5) minuti senza che nessuno la tocchi (il riquadro lo segnala con `qm-tocco`).
- Su un dispositivo non abilitato resta **sotto** la richiesta del codice e si vede dopo.
- Se nessuno tocca, **si chiude da solo dopo 10 secondi** (`AUG_SECONDI`, QM 24/12/2026; 15 erano troppi); una riga d'oro in
  basso si accorcia. Il tempo conta solo mentre il messaggio si vede (scheda in primo piano, niente richiesta
  del codice davanti); se si è aperto da solo su una pagina lasciata accesa, parte quando arriva qualcuno.
- Il 24 e il 25 il titolo è «Buon Natale», il 26 «Buone Feste» (`AUG_TITOLI`). Il pulsante «Grazie, auguri anche a te»
  è stato **tolto** (QM, 23/12/2026): si chiude toccando ovunque, con «Chiudi ×» in alto a destra (la sola × non si capiva, QM 24/12/2026) o con Esc.
- **Capodanno (QM, 29/12/2026)**: stessa schermata **dalla mezzanotte del 31 dicembre e per tutto il 1° gennaio** (a ogni apertura,
  come il 24 e il 25); il 31 niente. Sulle pagine già aperte si apre **a mezzanotte precisa** (`augAttesa`) anche se qualcuno le sta
  usando, senza aspettare `AUG_FERMA`; solo se sta scrivendo in una casella si riprova al minuto dopo. Titolo «Buon 2027» con
  l'anno calcolato (`augAnno`), testo in `AUG_CAPO_TESTO`; **fuochi d'artificio** (`fuochi`) al posto della neve, ai lati del testo
  (sul telefono sotto, sopra il Vesuvio), e **orologio** a mezzanotte con la stella di Compass al posto della cometa.
- **Vederlo prima**: aggiungere all'indirizzo `?auguri=` e il giorno: 24, 25, 26 o 1 (dal 29/12/2026 `1` è il 1° gennaio, non più Natale).
- Testo e firma: `AUG_TITOLI`, `AUG_TESTO`, `AUG_FIRMA` in cima al file.
- Il tag `<script>` sta nell'`<head>`: i controlli prendono l'ultimo script della pagina come codice
  dell'app. In `index.html` è senza `defer` e prima del controllo di versione, che toglierebbe `?auguri=`.

## Menu laterale addobbato (23/12/2026, QM)

Sempre in `auguri.js` (`addobba`), **dal 23 dicembre al 6 gennaio** di ogni anno (`augMenuFesta`), solo
dove c'è il menu di Compass (Compass e Compass OPS). Versione **«Abete senza base»**, scelta dal QM: rami
d'abete con palline rosse e oro in una fascia di 66px sotto il logo, 17 **lucine che luccicano** (le
palline no: «le lucine»), tre palline (rossa, oro, rossa) appese alla riga d'oro dei titoli delle sezioni. Il fondo del menu resta quello
di sempre. Si mette e si toglie da solo, anche a pagina aperta. Un solo pezzo aggiunto (`.aug-menu`);
le palline dei titoli sono lo sfondo di `.nav-section::before`. Niente si clicca, nessuna voce è coperta. Le palline mancano
sull'Upload Center (coprivano «Mancano: …») e si spostano a sinistra se la prima voce ha un bollino.

**Luccichio alternato** (`.aug-spark`, 25/12/2026, QM; prima era solo sulla pallina d'oro di Gestione
Turnazione): in Compass e in Compass OPS, una stellina per titolo che si accende a turno sulle tre palline
(giro di 7,2 secondi), sfasata da una sezione all'altra; va via col resto degli addobbi.

Provati e **scartati** dal QM lo stesso giorno, da non riproporre: festone a fumetto con fiocchi e
berretto sulla stella; pendenti e golfo in linea d'oro; luci sfocate; neve e cristalli; lampadine
colorate; golfo di notte; pacco regalo; luminarie; cometa con polvere d'oro lungo la colonna («non sembra
una cosa per le festività natalizie»); presepe e albero con i regali in fondo al menu.
Il 24/12/2026 anche l'agrifoglio sui titoli («non mi piace la ghirlanda»): scelte le palline appese al posto
di palline appoggiate, stella di Compass, fiocco rosso e rametto con palline.
