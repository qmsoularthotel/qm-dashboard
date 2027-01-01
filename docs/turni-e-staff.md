# Turni, staff e preferenze

> Dettaglio spostato da CLAUDE.md il 24/09/2026. Si legge quando si lavora su questa parte.

## Turno Settimanale

### Come funziona

Il turno si carica **manualmente ogni settimana** con uno screenshot o PDF del planning:

1. Aprire il Google Sheet del turno (anche solo in visualizzazione)
2. **Cmd+Shift+4** → selezionare le celle con i turni → screenshot salvato sul Desktop
3. Cliccare l'accordione **"Turno"** nell'Upload Center sidebar → appare il box 📷
4. Cliccare il box → selezionare lo screenshot → Claude analizza e carica il planning

**Formati accettati**: immagini (PNG, JPG), PDF, Excel/TSV.

### L'anno NON lo indovina il modello (`_annoPlausibile`)

Il planning fotografato riporta "lunedì 30 marzo" **senza anno**. Il prompt dichiara quindi
la data odierna (`OGGI È ${_oggiIso}`) e istruisce a usare l'anno corrente; anche gli
esempi dentro il prompt si generano da `_annoOggi`, non sono scritti a mano.

In più, ogni data restituita passa da `_annoPlausibile()`, che corregge l'anno quando è
palesemente sbagliato — è già successo: un turno di agosto 2026 caricato e datato 2025,
con l'intestazione dell'Overview che mostrava l'anno sbagliato tutti i giorni.

La regola è **deliberatamente prudente**, e la prima versione ("scegli l'anno più vicino a
oggi") era sbagliata — spostava al 2027 un planning di gennaio 2026, che è legittimo:

> Si corregge **solo** se la data dista più di **180 giorni** da oggi **e** se cambiando
> anno (±3) torna entro **90 giorni**. Altrimenti si lascia com'è.

La scelta è **per singolo giorno**, non per l'intera settimana, così le settimane a cavallo
di capodanno restano corrette (giorni della stessa settimana possono appartenere ad anni
diversi).

**Attenzione**: agisce al caricamento. Un turno **già in memoria** con l'anno sbagliato non
si corregge da solo — va ricaricato il planning, oppure corretto direttamente il valore
`qm_weekData` su KV (fatto il 2026-08-20; ricordarsi che il browser adotta la versione dal
cloud solo se `_ts` è **maggiore** di `qm_ts_turnoTs` in localStorage).


**Una settimana che comincia di lunedì ha già l'anno giusto** (29/11/2026, `_annoSettimana`). Il
controllo «l'archivio conta dal 2026, anche gennaio» ha cominciato a fallire il 29/11/2026 senza nessuna
modifica: la settimana **29/12/2025–04/01/2026** (caricata a ritroso) cadeva a **30 giorni esatti** dal
29/12/2026, e la regola del 21/11 («mai più di 30 giorni nel futuro», `c-oggi>30*G`) non scattava più —
fino al 29/12 quella settimana vera del 2025 sarebbe diventata dicembre 2026 (archivio, statistiche).
Abbassare i 30 giorni sposta solo il problema. Ora `_annoSettimana(date)` guarda il **primo giorno**:
se è un lunedì la settimana resta com'è — con l'anno sbagliato di 1, 2 o 3 il giorno della settimana
scorre sempre, quindi un lunedì non può venire da un anno sbagliato; altrimenti ogni data passa da
`_annoPlausibile` come prima. Usata nella lettura del planning (`handleTurniFile`) e in
`turniVoceStorico`; copiata in Compass OPS (`_gtuAnnoSettimana`, controllo d'identità in
`test/galleria.js`). Controlli: «Anno della settimana del planning: un lunedì ha già l'anno giusto».

### Niente più auto-sync da Google Sheets

Il vecchio sistema di aggiornamento automatico dal foglio Google è stato rimosso. Rimane solo il **KV sync tra dispositivi**: quando si carica il turno su un PC, appare su tutti gli altri PC dell'hotel entro un minuto (subito, su una postazione che torna in primo piano).

### Upload box in index.html

Il pannello `#uc-turno-panel` contiene un `div#turniUploadBox` che triggera `turniFileInput.click()`. Senza questo elemento il click non funziona — non rimuoverlo.

### Prompt `handleTurniFile` — logica nomi

Il prompt differenzia il trattamento per reparto:
- **FO / BKF / MT**: Claude mappa i nomi dell'immagine sui nomi canonici in `DEPTS` (es. "MADDALONI" → "Maddaloni M.")
- **HK**: Claude usa il nome **esattamente come scritto** nell'immagine — il personale HK cambia ogni settimana, non mappare su lista fissa

### `renderDay()` — extra HK

`renderDay` mostra non solo i `DEPTS.hk.members` ma anche chiunque compaia nei `shifts` e non sia in nessun reparto DEPTS. Questi vengono aggiunti alla card Housekeeping.

```js
// Per HK: aggiungi nomi dal turno non presenti in nessun reparto
extras = Object.keys(shifts).filter(n => !IS_REST(...) && !allStaffLow.has(n.toLowerCase()));
```

### Confronto date in `refreshOverviewForDate`

Il confronto per trovare il giorno corrente nel weekData usa **anno/mese/giorno** (non `getTime()`):

```js
gd.getFullYear()===ref.getFullYear() && gd.getMonth()===ref.getMonth() && gd.getDate()===ref.getDate()
```

Questo evita falsi mismatch da timezone.

### `paoloTurno` (sidebar)

L'elemento `#paoloTurno` nella sidebar mostra il turno di Presta P. leggendo da `weekData` (non più dalla costante WEEK rimossa). Se `weekData` è null, mostra "Quality Manager".

### "Turnazione Corrente" (`view-turnazione`) — specchio del pannello turno

Voce di menu nella sezione **Reception**, non un pannello indipendente: mostra lo stesso identico contenuto del pannello "Turno di oggi" in Overview, senza duplicare la logica.

- `renderDay(idx)` non scrive più direttamente su `#staffArea`: l'ultima riga chiama `_setStaffAreaHTML(html)`, che fa `document.querySelectorAll('.staff-area-mirror').forEach(el=>el.innerHTML=html)`. Sia `#staffArea` (Overview) sia `#staffAreaMirror` (`view-turnazione`) hanno la classe `.staff-area-mirror` — un solo render li aggiorna entrambi.
- Stesso trattamento per gli altri due punti che scrivono nel pannello turno: `resetTurni()` (stato vuoto) e il fallback "turni settimana precedente" dentro `refreshOverviewForDate`. Se si aggiunge un quarto punto di scrittura in futuro, usare `_setStaffAreaHTML()` invece di `document.getElementById('staffArea').innerHTML=`, altrimenti quello specifico stato non comparirebbe nello specchio.
- `setView('turnazione',...)` richiama `renderDay(activeDay)` solo per popolare lo specchio se la vista viene aperta prima che Overview l'abbia mai fatto in questa sessione (altrimenti resterebbe vuoto finché non cambia giorno).
- I click sui pulsanti giorno dentro `renderDay()` (`wday-btn`, generati inline nell'HTML) funzionano identici in entrambe le copie: chiamano `renderDay(wi)` globale, non legato a un contenitore specifico.

### Statistiche ricevimento e archivio dei turni

Ogni turno caricato viene **conservato**: `turniVoceStorico()` ne ricava una voce per
settimana (indicizzata sul lunedì) e `turniArchivia()` la fonde con quella già sul cloud
(`qm_turni_storico`). Per la stessa settimana **vince la versione più recente**: il planning
cambia più volte in settimana e si ricarica, e il ricaricamento è la via normale per
correggerlo — non crea doppioni.

**Il conteggio parte dal 17/08/2026**, la prima settimana archiviata: è scritto nell'intestazione
del pannello perché nessuno legga i totali come se coprissero l'anno.

#### Cosa si conta (`turniStatistiche()`) — solo `DEPTS.fo`

Housekeeping, breakfast e manutenzione usano codici tutti loro (`9-17`, `SOUL N.`, `BKF GALL`):
mescolarli renderebbe i totali privi di significato.

| Colonna | Cosa contiene |
|---|---|
| P | turni `P` (Presta/Maddaloni, sede unica) |
| Mattine | `AC` + `AG` |
| Pomeriggi | `CC` + `CG` |
| Intermedi | `INT CAR` + `INT GALL` |
| Notti | `NC` + `NG`, col dettaglio `<n>AR-<n>SA` |
| Riposo domenicale | domeniche **di riposo** |
| Art Resort / SoulArt | dove ha lavorato: `AG`/`CG`/`INT GALL` da un lato, `AC`/`CC`/`INT CAR` dall'altro |
| Malattia / Ferie | assenze esplicite |

**Dal 19/11/2026 (QM)** le colonne sono, in quest'ordine: **P, Intermedi, Mattine, Pomeriggi,
Notti, Riposo domenicale, Malattia, Ferie**. Le colonne Art Resort / SoulArt sono state tolte (i
conteggi per sede restano calcolati in `turniStatistiche`, basta rimetterle nella tabella). La
colonna Persona è larga quanto il nome più lungo (`width:1%`). Stessa tabella nella Galleria.

#### Elenchi ESPLICITI, mai dedotti dai dati

```js
TURNI_NOTTURNI    = ["D'Andrea F.", 'Iannario R.', 'Grieco V.']
TURNI_ORDINE_TESTA= ['Maddaloni M.', 'Presta P.']
TURNI_SEDE_UNICA  = ['Presta P.', 'Maddaloni M.']
```

La prima versione **deduceva** chi fosse notturno da quante notti aveva fatto, e Vatiero —
che le notti le ha fatte in emergenza — finiva fra i notturni. Un elenco scritto a mano è
l'unica cosa che regge: chi fa le notti di ruolo lo si sa, non lo si calcola. Stessa cosa per
chi lavora in una sede sola: a Presta e Maddaloni le colonne Art Resort/SoulArt non si
compilano affatto, perché un `0` farebbe pensare che non abbiano lavorato.

I notturni stanno **in fondo** alla tabella e per loro si mostrano solo notti, domeniche,
ferie e malattie: mattine e pomeriggi non descrivono il loro lavoro.

#### Notturni e personale uscito

`TURNI_NOTTURNI` è un elenco esplicito: D'Andrea, Grieco, Iannario e, dal 31/10/2026,
**Abdelrahim A.** (prima «Abdalla», vedi sotto). Chi non lavora più con noi sta in `STAFF_CESSATI` con il primo giorno di assenza
(Iannario dal 01/10/2026): **resta in `DEPTS`** perché archivio e statistiche lo devono
riconoscere, ma esce dall'elenco dei nomi dato all'AI per i turni nuovi, e nelle statistiche
chiude la tabella, sbiadito, con "fino al 30/09".

#### Codici scritti a mano — `turniNormalizza()`

I turni arrivano da una foto del planning, scritti da persone diverse: `R`, `R RICHIESTO`,
`R RECUPERO 23/08`, `P (EX R)`, `INT CAR 9/17`. Vengono ricondotti a categorie.

**Una nota fra parentesi non fa un turno diverso**: `AC (CALL)` è un `AC`. Si prova prima il
codice così com'è — esistono sigle che le parentesi le usano davvero, come `INT (GALL)` — e
solo se non lo si riconosce si riprova senza la nota. Allo stesso modo un turno **richiesto**
(`AC RICHIESTO`) è quel turno, mentre `FERIE RICHIESTE` sono ferie e `REC RIP` è riposo
(31/10/2026). Nel turno del giorno (`IS_REST`/`IS_ABSENT`) "RICHIESTO" vuol dire riposo solo
dopo una `R`: prima anche `AC RICHIESTO` finiva fra chi non è in servizio.
`13/21 EVENTO` (e ogni codice con «EVENTO») conta come **P** (QM, 19/11/2026). `GALL/CAR 12-20` è un intermedio e conta con l'**Art Resort** (scelta del QM, 31/10/2026). Gli intermedi si leggono anche scritti
`INT. GALL`, `INT/GALL`, `INTGALL`, e i caratteri invisibili incollati dal foglio si tolgono. Un codice davvero sconosciuto resta
"non riconosciuto" ed è segnalato in un riquadro: **non entra in nessun conteggio**, ed è
giusto che si veda.

#### Turni archiviati — sfogliare una settimana passata

Sotto le statistiche, il pannello **Turni archiviati**: un pulsante per settimana
(`turniArchivioSettimane()`), e cliccandone uno la tabella persone × 7 giorni con i codici
originali (`turniRenderArchivio()`). Mostra **chi compare in quella settimana**, non chi è in
organico oggi: un extra di tre settimane fa deve restare visibile, altrimenti il turno
archiviato non è più quello che era. Ricevimento in alto, poi housekeeping e altri; riposi,
ferie e malattie **in rosso**, con filetto verticale fra i giorni.

**Si apre sull'ultimo turno caricato** (19/11/2026, QM): `_turniSettSel` parte `undefined` e alla prima apertura diventa la settimana più recente (anche nella Galleria, `_gtuSettSel`, rimesso a `undefined` a ogni ingresso nella vista); `null` = chiusa a mano.

**Settimane mancanti** (19/11/2026, QM): `_turniSettimaneMancanti(chiavi,oggi)` cerca i lunedì
che mancano fra la prima settimana archiviata e quella in corso; nel pannello compaiono come
pulsante rosso tratteggiato «… · manca» al loro posto e con un avviso rosso sotto i pulsanti
(«carica quel turno, altrimenti le statistiche non la contano»).

**Ordine** (19/11/2026, QM): nel ricevimento (statistiche e archivio, `turniOrdina`) Vatiero
sta subito dopo Perez (`TURNI_DOPO`), il resto in ordine alfabetico. In «Housekeeping e altri»
l'ordine è fisso (`TURNI_ORDINE_ALTRI`): Matarese, Cavaliere, Sarnataro, Anushka, Roberta,
Ditta (dopo Roberta), Amorese, Extra BKF, Ferace, Panagodage, Basile (`TURNI_GRUPPI_ALTRI`: housekeeping, colazione, manutenzione); chi non è nell'elenco va in fondo. **Linea più spessa** (2px) dopo Presta, prima di Amorese e prima di Basile (`_turniDopoTesta`, `_turniGruppoAltri`); quella dopo Presta anche nelle statistiche.

**Nomi nell'archivio** (19/11/2026): la tabella di una settimana passa i nomi da
`_turniSenzaEsclusi` su una **copia** (nessuna scrittura), così le settimane vecchie con
«EXTRA ANU»/«EXTRA ROB» e i nuovi «Ditta A»/«Ditta R» si leggono **Anushka** e **Roberta**.

#### L'anno sbagliato e la settimana doppia

Il planning è una foto e l'anno spesso non c'è. Il 24/08/2026 la settimana 17-23 agosto è
finita in archivio **due volte**, una col 2025 e una col 2026: le statistiche la contavano
due volte, la prima con i dati vecchi, e nessun avviso da nessuna parte — i numeri sembravano
solo un po' alti. Ora `turniVoceStorico()` normalizza l'anno con `_annoPlausibile()`, e
`turniRipuliArchivio()` fonde **in lettura** le voci già scritte (nessuna scrittura KV),
ripulendo l'archivio vero al caricamento successivo.

### Riorganizzazione sezione "Reception" (menu)

La sezione menu **Staff** è stata eliminata: "Preferenze Turni" si è spostata dentro **Reception**, insieme a "Turnazione Corrente" (e a "Passaggi di Cassa", tolta il 10/11/2026). `breadcrumbs['turni-pref']` e `breadcrumbs['turnazione']` sono ora `'Reception'` (prima `'turni-pref'` era `'Operativo Quotidiano'`).

### Nuova sezione "Housekeeping" (menu)

Creata una sezione menu propria **Housekeeping**, tra "Operativo Quotidiano" e "Reception", che raggruppa:
- **Operativa HKP** — voce diretta su `view-hkpsheet` (SoulArt). Dal 17/08/2026 **Art Resort è stato rimosso**: restando una sola struttura, il gruppo a fisarmonica e la scelta nel menu non avevano più ragione d'essere. Rimossi anche `view-hkpsheetar`, la chiave `ar` in `HKP_URL_DEFAULTS`/`HKP_CONFIG` e la funzione `toggleHkpGroup`.
- **Bilanciamento Camere** (ex "Room Division", poi "Suddivisione Camere", `view-room-division`) — stesso `onclick="setView('room-division',this)"` e stessa icona di prima, solo spostata di sezione e rinominata.

Entrambe le voci prima vivevano dentro **Operativo Quotidiano**. `pageTitles['room-division']` è ora `'Bilanciamento Camere'`, `breadcrumbs['room-division']` è `'Housekeeping'`, `breadcrumbs.hkpsheet`/`breadcrumbs.hkpsheetar` sono `'Housekeeping · Operativa HKP'`. Il `<span class="panel-title">` della vista `view-room-division` è stato aggiornato allo stesso modo.

---

## Staff Attuale (DEPTS)

### Front Office (`fo`)

Membri attuali (aggiornare in `app.js` sezione `§§ COSTANTI & CONFIG`):

`Maddaloni M., Presta P., De Rosa T., Pennacchio V., Perez L., Imparato G., Vatiero R., Barbosa D., D'Andrea F., Grieco V., Extra Night, Iannario R., Extra Angelica, Extra Benedetta, Raucci A., Ruggiero B.`

### Housekeeping (`hk`)

Il personale HK **cambia ogni settimana** (tante extra/interinali). I membri fissi in DEPTS sono quelli stabili; gli extra settimanali vengono mostrati dinamicamente da `renderDay` leggendo i nomi direttamente dai dati di turno caricati.

Membri fissi: `Matarese A., Nacci M., De Masi C., Chiantese M., Ditta Antonella, Anushka, Ditta Giuditta, Ditta Nunzia, Roberta, Scognamillo E., Esposito M., Branno M., Sarnataro A.`

### Conteggio "non in servizio" — IS_ABSENT

**IMPORTANTE**: `IS_REST(v)` ritorna `true` anche per valori vuoti/null. Per contare chi è assente usare `IS_ABSENT`:

```js
const IS_ABSENT = v => {
  if (!v) return false;
  const u = v.trim().toUpperCase();
  if (['R','RIPOSO','RIPOSO RICHIESTO','R RICHIESTO','RECUPERO','MALATTIA','OFF','FERIE'].includes(u)) return true;
  return u.includes('RECUPER')||u.includes('RIPOSO')||u.includes('MALATTIA')||u.includes('FERIE')||u.includes('RICHIEST');
};
```

`IS_ABSENT` ritorna `true` solo per valori espliciti di assenza, non per chi semplicemente non è in turno (cella vuota/`undefined`, che resta `false`). **`R Richiesto`** (riposo richiesto dal dipendente, scritto abbreviato nel turno) conta come riposo tanto in `IS_ABSENT` quanto in `IS_REST` — entrambe matchano via `u.includes('RICHIEST')`, non solo la stringa "RIPOSO RICHIESTO" per esteso.

### Trattino nel turno — non è un riposo, è "non pertinente"

Un **trattino** (`-`/`–`/`—`) nella cella del turno è diverso sia da una cella vuota sia da un vero riposo: significa che quella persona/giorno non è pertinente (es. non ancora assunta, fuori roster quella settimana), non che abbia richiesto un giorno libero. `IS_REST('-')` è comunque `true` (va escluso da "in turno", corretto: non sta lavorando), ma non deve MAI comparire come "Riposo" — né nella striscia "Non in servizio" di `renderDay()`, né nel widget `paoloTurno` della sidebar. Per questo esiste `IS_DASH(v)`, usata per escludere esplicitamente il trattino da quelle liste anche se `IS_REST` lo classificherebbe come riposo:

```js
const IS_DASH = v => {
  if (!v) return false;
  const u = v.trim();
  return u==='-'||u==='–'||u==='—';
};
```

Applicata in due punti:
- `renderDay()`, calcolo di `nonServizio`: `IS_REST(...) && !IS_DASH(...)` — chi ha il trattino non entra nella striscia "Non in servizio".
- `paoloTurno` (sidebar, `refreshOverviewForDate`): se il turno di Presta P. è un trattino mostra `'Quality Manager'` (stato neutro) invece di `'Riposo'` in rosso.

`IS_ABSENT` resta senza il trattino nell'elenco esplicito (di proposito — vedi tabella "Global Variables & Constants"): un trattino non deve contare né tra gli "in turno" né tra i "non in servizio" nei conteggi della sidebar (`updateSidebarInfo`).

**Il trattino deve arrivare intatto dal parsing.** `IS_DASH` funziona solo se il valore del turno salvato è davvero il carattere `"-"`. Il prompt di `handleTurniFile` (upload screenshot/PDF via Claude) ha una regola dedicata per questo — **regola 4**, che PRIMA convertiva ogni cella con trattino in `"R"` prima di salvarla, rendendo `IS_DASH` inutile perché il dato originale era già perso. Ora la regola dice esplicitamente di scrivere `"-"` nel JSON:

> `4. Celle con solo un trattino ("-") → metti esattamente "-" nel JSON, NON convertirlo in "R" [...]. Celle con solo "." o completamente vuote → metti "R".`

Se il trattino torna a comparire come "Riposo" nonostante `IS_DASH` sia presente, il primo sospetto è questa regola nel prompt (non la logica JS): un caricamento del turno fatto PRIMA di questa correzione ha già salvato "R" al posto del trattino in `weekData`, quindi serve un **nuovo upload** per rigenerare i dati corretti — il vecchio weekData in localStorage/KV non si autocorregge.

### Manutenzione (`mt`) — non deve mai sparire

Il reparto `mt` ha un solo addetto fisso (Basile G.). Le altre card in `renderDay()` restano nascoste quando nessuno è in turno (`if(!showMembers.length)return;`), ma per `mt` questo dava l'impressione di un dato mancante quando l'addetto è a riposo/ferie — la card spariva del tutto invece di mostrare "nessuno in turno". Fix: solo per `key==='mt'`, quando `showMembers` è vuoto viene comunque renderizzata la card con un placeholder ("Nessuno in turno") invece di fare `return` senza stampare nulla. Le altre card (fo/hk/bkf) restano nascoste come prima quando vuote.

---

## Preferenze Turni

**Dal 16/11/2026 l'etichetta è «Preferenze Turnazione»** (menu e titolo della pagina); la chiave della vista resta `turni-pref`.

### Foglio Google collegato

`https://docs.google.com/spreadsheets/d/1KysJxvGY-PxCSrjdWMjYCz_7KlFOIG6bSe3fXCVfObo`

Apps Script: `TURNI_PREF_URL = 'https://script.google.com/macros/s/AKfycbzCbHxJbSfxg8X49w2JlfI9xo3HqhDiOa6E_0SDstdrvpQTQfqd2euaGp1oIK3zo0CA/exec'`

Usa `typeof v.getTime === 'function'` invece di `instanceof Date` per evitare bug Apps Script.

### Click su un giorno del calendario — lista piatta, non raggruppata per mese

`turniPrefRender()` filtra correttamente `items` per `_tpCalDay` (giorno **richiesto**, `r.giornoRichiesto`), ma il rendering della lista raggruppava comunque i risultati per **mese di invio** della richiesta (`r.ts`) — due richieste per lo stesso giorno ma inviate in mesi diversi finivano sotto etichette di mese diverse, invece di comparire subito insieme. Quando `_tpCalDay` è valorizzato, la lista è ora **piatta** (un solo titolo "Richieste per il gg/MM/yyyy", tutte le righe sotto, nessun raggruppamento) — il raggruppamento per mese resta solo quando non è selezionato nessun giorno (vista di navigazione libera di tutte le richieste).

### Settimana prossima riquadrata ed elencata (16/11/2026)

Il QM: *"evidenzia la settimana successiva a quella corrente creando un riquadro nel
calendario; sotto il calendario elenca tutte le richieste per quella settimana"*.

- `_tpSettimanaProssima(oggi)` → `{da,a,giorni:[dd/MM/yyyy ×7]}`, da lunedì a domenica della
  settimana dopo quella di oggi (di domenica è ancora quella che inizia domani).
- Nel calendario ogni cella ha **riga e colonna esplicite** (`grid-row`/`grid-column`): solo
  così il riquadro oro (`title="Settimana prossima"`, `var(--gold)`/`var(--gold-bg)`) può stare
  sotto le celle della settimana — in una griglia gli elementi posizionati a mano si
  sovrappongono, quelli automatici no. Una settimana a cavallo di mese è riquadrata per la
  parte del mese mostrato. Legenda sotto il calendario.
- Pannello **«Richieste per la settimana prossima»** fra calendario ed elenco: giorno per
  giorno, nomi in ordine alfabetico, col filtro di **reparto** ma **non** col giorno cliccato
  (è l'elenco su cui si prepara il turno, non deve sparire).

9 controlli in `test/controlli.js` (sabotaggio: settimana corrente al posto della prossima ed
elenco tolto → 7 falliscono).

### Settimana prossima «stile E», un reparto solo, consuntivo del trimestre (16/11/2026)

- **Stile E** scelto dal QM fra sei proposte (artefatto): riquadro a **filo oro** senza fondo,
  e i giorni **fuori** dalla settimana prossima a `opacity:.38` (il giorno selezionato resta pieno).
- **Due filtri «Housekeeping»**: il foglio scrive lo stesso reparto come `HOUSEKEEPING` e
  `Housekeeping`. `_tpRepNorm` porta tutto a iniziale maiuscola all'inizio di `turniPrefRender`
  (anche `_tpFilter`), prima di contare e filtrare.
- **Consuntivo per persona** accanto al calendario (`flex-wrap`: su telefono va sotto):
  `_tpConsuntivo(dati,filtro,oggi)` conta le richieste per **giorno richiesto** nel trimestre in
  corso (`_tpTrimestre`), una riga per persona anche se scritta in modi diversi, col filtro di
  reparto; ordinato per numero, con totale.

13 controlli nuovi; sabotaggio (niente normalizzazione, niente limite di trimestre) → 6 falliscono.

**Poi, stesso giorno (QM):** il consuntivo mostra **solo chi ha almeno una richiesta per la
settimana prossima** («Chi chiede la settimana prossima · N° trimestre»), con due colonne:
*Sett. prossima* (oro) e *Nel trimestre*. Se la settimana prossima cade già nel trimestre dopo,
la persona compare lo stesso con 0 nel trimestre. Fra le scritture dello stesso nome si mostra
quella «ben scritta» (Rossi Anna). La legenda sotto il calendario è sostituita da una
**didascalia «Settimana prossima»** appoggiata sul bordo del riquadro (z-index 2, fondo
`var(--bg)` che interrompe il filo oro).

**Trimestre a ritroso (QM, 16/11/2026):** la colonna *3 mesi prima* conta le richieste nei tre
mesi che finiscono il giorno prima del lunedì della settimana prossima, **esclusa** la settimana
stessa (lunedì 23/11 → 23/08 – 22/11), non più il trimestre di calendario. `_tpTrimestre(oggi)`
→ `{da,a}`; l'intervallo è scritto nell'intestazione del riquadro. Sabotaggio (settimana inclusa)
→ 3 controlli falliscono.

**Ritocchi del QM (16/11/2026, sera):**
- Riquadro con **linguetta oro piena** «SETTIMANA PROSSIMA» attaccata all'angolo in alto a sinistra
  (disegno del QM): bordo 2px, angolo in alto a sinistra squadrato; la linguetta copre in parte
  la riga sopra (z-index 2).
- Riepilogo: il numero di *3 mesi prima* è un pulsante che apre/chiude l'elenco delle richieste
  di quella persona nel periodo (`turniPrefToggleCons`, `_tpConsAperto`; `x.lista` da
  `_tpConsuntivo`). Barra a scala fissa 21 colorata da `_tpConsColore`: **verde 0–7, arancio
  8–15, rosso da 16**. Tolta la riga *Totale*. `prefColor` è stato spostato prima del riepilogo
  (era una `const` dichiarata più in basso nella stessa funzione).
- Elenco: i mesi degli **anni precedenti** stanno raccolti sotto il loro anno (chiave
  `anno:AAAA` in `_tpMesiAperti`), chiuso; aperto mostra i suoi mesi, chiusi anche loro.
- Poi: riepilogo più stretto (`flex:0 1 520px`) e più distante dal calendario (gap 56px);
  titolo «Chi chiede la settimana gg/mm – gg/mm», colonne «Settimana gg/mm – gg/mm» e
  «Trimestre in corso» (è sempre il trimestre a ritroso descritto sopra, il QM lo chiama così).
  L'arancio della barra è il nuovo token **`--orange`** (`style.css`, chiaro e scuro): `--amber`
  accanto al rosso non si distingueva.

### Mesi precedenti chiusi nell'elenco (16/11/2026)

Nell'elenco raggruppato per mese di invio il **mese in corso** resta aperto, i **precedenti**
partono chiusi: intestazione cliccabile con ▸/▾ e «· N richieste» (`turniPrefToggleMese`,
`_tpMesiAperti` fuori dal render, ridisegno con `_qmSenzaSalto`). 4 controlli.

---

## Persone escluse dall'elaborazione (02/10/2026)

`TURNI_ESCLUSI` (cognomi, minuscolo): chi compare nel planning ma non va in Compass. Oggi **Grasso E.**
(Amministrazione), che senza reparto finiva fra gli extra Housekeeping. Si toglie a ogni caricamento
(`loadWeekData` → `_turniSenzaEsclusi`, quindi anche dai turni già salvati). **Dal 25/11/2026 non si
butta più**: l'AI la legge e la si mette da parte in `g.esclusi` (fuori da turni e statistiche, ma in
archivio), perché Presenze Cascione di Compass OPS compila la sua riga — vedi Presenze Cascione.

## Housekeeping: "Extra" → "Ditta" (02/10/2026)

Le camere 200 le pulisce la ditta esterna: nel turno chi è scritto "Extra …" in Housekeeping diventa
"Ditta …" (`_turnoNomeHK`, applicata a ogni caricamento da `_turniSenzaEsclusi`). Eccezioni interne:
"Extra Rob…" → **Roberta**, "Extra Anu…" → **Anushka**. Dal 19/11/2026 anche "Extra A"/"Ditta A" → **Anushka** e "Extra R"/"Ditta R" → **Roberta**. Gli Extra della reception (Extra Night, Extra
Angelica, Extra Benedetta) restano come sono. In `DEPTS.hk` i nomi sono aggiornati di conseguenza.

**Le camere 200 sono solo della ditta** (02/10/2026): un "200" su chi non è "Ditta …" è un errore di
lettura (l'AI scivola di una riga quando due righe vicine hanno il trattino: Roberta il 2/10). Torna alla
ditta e la persona va a "-". Anche il prompt ora chiede di non spostare i valori fra le righe.

**Non tutti gli Extra sono Housekeeping** (06/10/2026): "Extra ABD" → **Abdelrahim A.** (Ricevimento, in `DEPTS.fo`; fino al 28/11/2026 si chiamava «Abdalla»);
"Extra BKF" resta **Extra BKF** (Breakfast, in `DEPTS.bkf`), mai "Ditta BKF".

**Gli extra numerati sono nostri** (01/01/2027, QM): «EXTRA 1 A.», «EXTRA 2 R.», «EXTRA 3» lavorano al SoulArt. «Extra 1 A.» è **Anushka**, «Extra 2 R.» è **Roberta** (confermato dal QM); gli altri restano Extra N. Diventavano
«Ditta 1 A.»… e sparivano dal Turno di oggi (che nasconde la ditta). Ora si leggono così (anche quelli già salvati come
«Ditta N»), dopo Roberta in tabella; così anche un «Extra Nome» che nella settimana ha SOUL e mai 200. Casella bianca = non
in turno, non «Non in servizio» (`_turnoExtraNostra`). Crea turnazione non li aggiunge: ha già EXTRA A. / EXTRA R.

## Preferenze Turnazione nella Galleria, dietro PIN (16/11/2026)

Il Resident Manager fa i turni di tutti e vede **tutte** le richieste, come il QM in Compass;
sui PC della Galleria però lavorano anche i receptionist. Voce **Preferenze Turnazione** (sezione
*Turni* del menu) nell'app della Galleria, copia del modulo di Compass (rinomino `_tp`→`_gt`,
`turniPref`→`gtPref`), che si apre **solo col PIN**:

- **due PIN**: quello del **Resident** (lo sceglie lui al primo accesso, una volta sola; per
  cambiarlo il QM lo azzera) e quello del **QM** (lo sceglie il QM da Compass → Sicurezza →
  «PIN di Preferenze Turnazione — Galleria», dove può anche azzerare quello del Resident);
- li controlla il **Worker** (`/turni-pref`, azioni `stato`, `imposta-resident`, `imposta-qm`,
  `azzera-resident`, `apri`, `dati`): PIN mai in chiaro (sale + PBKDF2, chiavi `qm_pin_*`, che il
  codice della Galleria non legge); 5 PIN sbagliati fermano i tentativi 15 minuti;
- il PIN giusto dà un permesso `tp.` di **5 minuti**; le richieste si leggono solo con quello.
  L'app della Galleria **non conosce l'indirizzo del foglio** e **non salva** le richieste nel
  browser (restano in memoria e si cancellano chiudendo);
- si chiude **dopo 5 minuti** e con «Chiudi ora». **Cambiando voce** la pagina si svuota ma il
  permesso resta: tornando entro i 5 minuti non si rimette il PIN (`gtPrefEntra` → `_gtAperto`).
  Il QM l'ha chiesto il 16/11/2026: chiudere a ogni cambio di voce era troppo pesante (prima
  `bgSezione` chiamava `gtPrefChiudi`). Conto alla rovescia senza ridisegno (`#gt-resta`).
- Compass continua a leggere il foglio direttamente: l'indirizzo resta nel suo codice. Per
  chiuderlo davvero si potrà far passare anche Compass dal Worker e ripubblicare lo script
  Google con un indirizzo nuovo (variabile `TURNI_PREF_URL` del Worker).

Worker `2026-11-16a` (= `WORKER_VERSIONE_ATTESA`). Controlli in `test/galleria.js`; sabotaggio
(niente chiusura uscendo, niente scadenza, niente verifica del permesso) → 3 falliscono.

### Galleria: «Statistiche ricevimento e archivio turni» (19/11/2026)

Sottovoce di Preferenze Turnazione nell'app della Galleria (rientrata, con lucchetto), dietro lo
**stesso PIN** e gli stessi 5 minuti: chi ha aperto una delle due voci apre anche l'altra. Contiene
le card **Statistiche ricevimento** e **Turni archiviati**, copiate da Compass con rinomino
meccanico (`turni`→`gtu`, `_turni`→`_gtu`, `_turno`→`_gtuT`, `TURNI_`→`GTU_`, `DEPTS`→`GTU_DEPTS`):
**ogni correzione alle statistiche o all'archivio di Compass va riportata qui**. L'archivio
(`qm_turni_storico`) lo dà il Worker con l'azione `storico` di `/turni-pref`, solo col permesso
`tp.`; resta in memoria (`_gtuArch`) e si butta chiudendo. `gtPrefRender` instrada su `gtuRender`
quando la sezione è `statistiche`; schermata del PIN e barra «Aperto col PIN» sono comuni
(`_gtSchermataPin`, `_gtBanner`). Worker `2026-11-19a`.

**5 minuti dall'ultima attività** (19/11/2026, QM): non più dall'apertura. Ogni movimento sulla
pagina (`pointerdown`, `pointermove`, `keydown`, `wheel`, `touchstart`, `scroll`) aggiorna
`_gtUltimaAttivita` (`_gtAttivita`); `_gtAperto()` vuole permesso valido **e** meno di 5 minuti da
lì. Il permesso del Worker dura 5 minuti: con meno di 3 rimasti `_gtAttivita` chiede l'azione
`rinnova` (Worker `2026-11-19b`, serve un permesso ancora valido). L'orologio ogni secondo chiude
se si è fermi da 5 minuti; la barra dice «senza attività si chiude fra m:ss». Un movimento dopo la
chiusura non riapre: si rimette il PIN.

**Menu «B»** (19/11/2026, QM): nella Galleria il gruppo **Gestione Turnazione** ha un lucchetto solo,
sul titolo, e tre voci su una riga: **Preferenze**, **Statistiche ricevimento**, **Archivio turni**
(sezioni `preferenze`, `statistiche`, `archivio`; contenitori `gt-pref-content`, `gtu-content`,
`gtu-arch-content`). Il PIN è uno per tutto il gruppo: aperta una voce, le altre si aprono senza
rimetterlo finché non si chiude. `gtuRender` disegna statistiche o archivio secondo la sezione.

**Lucchetto sullo sfondo** (30/11/2026, QM): col solo lucchettino sul titolo non si capiva che il
gruppo è riservato. Ora le voci di Gestione Turnazione stanno in `.gb-nav-riservata` con dietro un
lucchetto grande oro, sbiadito e inclinato (`.gb-nav-filigrana`, `pointer-events:none`, voci sopra
con `z-index`). Scelto su anteprime: le prime forme (corpo largo, arco sottile) «sembrano borse»,
quindi arco spesso e alto e corpo stretto. Sentinella in `esegui.sh`.
**Non farlo lampeggiare**: provato il 25/12/2026 (prima il piccolo, poi il grande) e tolto lo stesso
giorno, «dà fastidio» (QM). Restano fermi tutti e due.

**Presenze Cascione** (19/11/2026 voce vuota; **modulo vero dal 23/11/2026**, QM): quarta voce del
gruppo Gestione Turnazione nella Galleria (sezione `presenze`, `_gbRenderPresenze`), dietro lo
stesso PIN (`gtPresenzeEntra`). Ogni mese il Front Office Manager manda al consulente Cascione un
foglio presenze **per società** (oggi Ge.Ri.Art., Booking Elite, Geriart Group).

- **Il modello è il foglio di Cascione**, caricato una volta per società («+ Carica foglio di
  Cascione»): nomi, numeri d'ordine (anche doppi: due «11» in Ge.Ri.Art.), ore al giorno (il numero
  più frequente della riga O: 8, 6, 5) e chi scrive le notti **NL** (chi le ha NL nel foglio,
  `notte`). **Il DVR non si usa** (scelta del QM). `_gpModello` cerca la riga «Cognome e nome» coi
  giorni 1–31 e le colonne dei totali **S**/**A** (Geriart Group ha solo la A), la cella dopo
  «Periodo» e per ogni persona le righe con D = O, S, A. Ricaricare il foglio di una società lo
  sostituisce (stesso nome → stesso id) e tiene gli agganci ai turni già scelti.
- **Aggancio ai turni** (`_gpAbbina`): cognome uguale al nome dei turni senza l'iniziale
  (nomi di esempio: «DE LUCA ANNA» = «De Luca A.», «Rossi Maria» = «Rossi L.» anche con l’iniziale diversa); con due candidati non sceglie.
  Si corregge in «Persone del foglio · nome nei turni». Chi non è agganciato, o non compare in
  nessun giorno del mese (es. l'amministrazione: `assente`), è **a mano** e lo dice un avviso.
- **Dal turno al foglio** (`_gpDaTurno`): lavoro = ore della persona; R/RIPOSO/RECUPERO/REC RIP =
  **R**; FERIE (anche «richieste») = **FE**; MALATTIA = **ML**; PERMESSO = **PE**; NC/NG = **NL**
  per i notturni, ore per gli altri (una notte fatta in emergenza = 8); vuoto o «-» = **-**. Un riposo o
  una ferie scritti in mezzo al codice («BRIGIDA RIPOSO SAL») contano lavoro ma vanno controllati.
  Giorni senza planning in archivio: vuoti, con l'avviso «Turni non caricati».
- **Prova su ottobre 2026**: ricostruito dall'archivio coincide coi tre fogli veri di Cascione giorno
  per giorno, tranne pochi cambi dell'ultimo minuto non ricaricati in Compass (si correggono a mano).
- **Niente riquadri** Persone / Da controllare / Corretti a mano (tolti il 23/11/2026, QM: non servono): in cima solo «Prima di inviare».
- **«+ Carica foglio di Cascione»** in alto solo finché non c'è nessun foglio; poi sta in fondo a «Persone del foglio» (QM, 23/11/2026). **R in rosso** come ML.
- **Chi non c'è più** (QM, 23/11/2026): in «Persone del foglio» il pulsante «Non c'è più da <mese
  mostrato>» mette `uscita` = 'AAAA-MM'. Da quel mese la persona sparisce dalla griglia e
  dall'Excel: `_gpTogliRighe` elimina le sue tre righe e sposta in su righe, celle, formule
  (`A18+1` → `A15+1`, `SUM(E14:AF14)` → `SUM(E11:AF11)`), celle unite (quelle tutte dentro le righe
  tolte spariscono), riquadro bloccato, selezione e dimensione. I mesi prima restano com'erano;
  «Rimetti» la riporta. Ricaricando il foglio l'uscita resta.
- **Verifica accurata del 23/11/2026** (QM: «il file deve essere esatto»). Trovato e corretto:
  - un **foglio di Cascione vuoto** (senza ore e senza data del periodo) faceva mettere **8 ore a
    chi ne fa 6** e lasciava il periodo vuoto, in silenzio. Ora le ore vengono SOLO dal foglio
    (`ore:''` se non ci sono); si indicano in «Persone del foglio» (`gpOre`, `oreAMano`, che resta
    ricaricando un foglio vuoto; stesso per «notti NL», `gpNotte`). Il periodo è la cella dopo
    la cella unita di «Periodo» (P5:V5 → W5) anche se vuota (`_gpUnite`). Senza ore o senza
    periodo **l'Excel non si scarica** (`_gpBloccanti`, avviso rosso «Da sistemare»);
  - chi **non compare nel turno di un giorno** ma c'è negli altri giorni della stessa settimana
    (un nome saltato leggendo il planning) ha «-» **da controllare** (`_gpNellaSettimana`);
  - con giorni da controllare lo scaricamento chiede conferma;
  - **formule condivise**: riscrivendo la cella madre le figlie restano col valore (`_gpScrivi`),
    altrimenti Excel chiederebbe di riparare;
  - giorni mancanti scritti come intervalli («3–5, 9»), non «primo–ultimo».
  Prova sui fogli veri con l'archivio del 23/11: i tre file di novembre coincidono **cella per
  cella** con un controllo scritto a parte in Python (zero differenze, periodo novembre 2026), e
  fuori dalle celle dei giorni restano **identici** al foglio di Cascione (valori, stili, celle
  unite, tutti gli altri file dello xlsx).
- **Righe S e A: le compila Cascione** (QM, 23/11/2026). Nella griglia sono vuote e non si toccano;
  nell'Excel i giorni S/A escono vuoti e i totali restano **la formula di Cascione** se c'è
  (Geriart Group `SUM(E11:AF11)`), mentre un numero scritto nel foglio caricato (i totali di ottobre
  di Ge.Ri.Art.) si svuota (`{svuota:true}` in `_gpCelleExport` / `_gpScrivi`).
- **Correzioni a mano** cella per cella (finestrella: ore, R, FE, ML, NL, PE o «Altro»; righe S e A di Cascione), segnate col pallino oro; «Rimetti dai turni» toglie la singola correzione,
  «Rimetti tutto dai turni» quelle del mese. Una correzione non salvata si dice e si annulla.
- **Scarica Excel per Cascione**: si riapre il SUO file e si riscrivono solo le celle dei giorni
  (oltre fine mese vuote), i totali S e A (al posto delle formule) e il periodo
  (`_gpCelleExport`, `_gpScrivi`: stile della cella tenuto, celle mancanti inserite in ordine).
  Lo zip si legge (`DecompressionStream`) e si riscrive senza compressione (`_gpZip`) qui, senza
  librerie da internet. Nome: «Novembre Presenze <società>.xlsx».
- **Dati**: `qm_presenze_cascione` = `{societa:{id:{…modello, persone, file base64}}, mesi:{'AAAA-MM|id':{o,s,a}}}`.
  Solo dal Worker col permesso del PIN: azioni `presenze` (lettura) e `presenze-salva` (una
  società, un mese o **una cella** per volta, rileggendo la chiave: due computer non si cancellano
  le correzioni). Bloccate anche dall'interruttore della Gestione Turnazione. Worker `2026-11-23a`.
  Nel backup di Compass (`QM_BACKUP_FISSE`). Chiudendo il PIN i dati si buttano dalla pagina.
- **Grasso si compila dal planning** (25/11/2026, QM: è nel foglio di Ge.Ri.Art. e «non si
  compilava»). Compass la toglieva dal planning (`TURNI_ESCLUSI`) e l'archivio non l'aveva mai.
  Ora l'AI la legge («compresa Grasso») e `_turniSenzaEsclusi` la **mette da parte** in
  `g.esclusi` invece di buttarla: turni, statistiche e Bilanciamento leggono solo `g.shifts`, quindi
  per loro non cambia niente; `turniVoceStorico`/`turniRipuliArchivio` (e le copie `gtu*` di Compass
  OPS) la portano in archivio (`_turniConEsclusi`); `_gpGiorniTurni` la unisce ai turni del giorno.
  Le settimane caricate PRIMA del 25/11 non la hanno: vanno ricaricate in Compass.
- **Persona aggiunta** (25/11/2026, QM: Cavaliere passata da Geriart Group a Ge.Ri.Art. da
  novembre, nel foglio di Cascione non c'è): «+ Aggiungi persona da <mese>» in alto sulla griglia e in
  fondo a «Persone del foglio» (`gpAggiungi`: nome come lo scrive Cascione, ore; aggancio ai turni dal cognome; numero =
  il più alto + 1). `aggiunta:true`, `entrata:'AAAA-MM'`: prima di quel mese non c'è (`_gpNelMese`),
  non conta fra chi non c'è più (`_gpUsciti`), «Togli» la toglie del tutto. Nell'Excel
  (`_gpConAggiunte` → `_gpInserisci`): le sue righe vanno **sotto l'ultima persona del foglio**,
  copiate dal blocco di quella (stile, altezza, celle unite, colonna D O/S/A; formule spostate come
  «copia e incolla» di Excel, le condivise riscritte per intero; valori vecchi tolti) e tutto quello
  che sta sotto scende (`_gpApriRighe`: righe, formule, celle unite, dimensione, selezioni). Nome e
  numero li scrive `_gpCelleExport` (il numero solo se la cella non ha la formula «=A12+1»:
  `tieniFormula`). Ricaricando il foglio di Cascione le aggiunte restano finché il foglio non le ha.
  Nell'altra società si usa «Non c'è più da <mese>».
- **Riferimento circolare corretto** (25/11/2026, trovato aprendo un Excel vero): togliendo una
  persona a metà elenco, il numero d'ordine «=A12+1» di quella dopo diventava «=A12+1» dentro A12.
  `_gpTogliRighe(xml,togli,h)`: una formula che nomina una riga tolta punta alla stessa riga della
  persona sopra (salto di `h` righe), così la numerazione continua. Con righe tolte o aggiunte
  l'Excel si ricalcola all'apertura (`_gpRicalcolaAllApertura`, `fullCalcOnLoad`). Provato con un
  .xlsx creato con openpyxl, passato nel browser e riaperto: file valido, numerazione 1-2-3.
- Controlli: «Presenze Cascione: foglio del consulente compilato dai turni» in `test/galleria.js`
  (foglio finto con nomi inventati; sabotaggi provati: codici, legenda, stile, formula, ordine
  delle celle, permesso del Worker, correzione non salvata).

**Attesa dopo il PIN** (19/11/2026, QM): mentre il Worker controlla il PIN e la pagina si apre,
al posto della schermata del PIN compare la bussola dello splash in piccolo, con l'ago che gira
(`_gtAttesa`, `_gtMostraAttesa`; «Verifica del PIN…», poi «Apertura…»). Ferma con
`prefers-reduced-motion`. Nello stesso giorno è stata tolta la rosa dei venti dal menu della
Galleria: con le voci nuove il menu è cresciuto e finiva sotto le voci.

**Finestrella del giorno** (19/11/2026, QM): nella settimana evidenziata, cliccando un giorno con
richieste (col filtro di reparto) si apre una finestra agganciata alla data (`turniPrefApriGiorno`,
`#tp-giorno-pop` dentro `#tp-cal-box`): giorno, numero di richieste e per ognuna nome, reparto,
tipo colorato, motivazione e data d'invio. Si chiude con la ×, cliccando fuori o con Esc. Gli
altri giorni filtrano l'elenco come prima. Stessa cosa nella Galleria (`gtPrefApriGiorno`).

**Scritte** (19/11/2026, QM): in alto a destra «Totale richieste fino alla settimana in oggetto · gg/mm – gg/mm», colonna «Totale richieste». Il conto resta quello dei 3 mesi prima della settimana (scelta confermata dal QM): cambia solo la scritta.

**Invito a cliccare** (20/11/2026, QM, dopo aver scartato l'anello che pulsava sui giorni): un
**fumetto blu a destra della settimana evidenziata**, alla sua altezza, con la punta verso i giorni,
che si avvicina e si allontana piano: «Clicca su un giorno per vedere le richieste — della settimana
evidenziata». Lo mette `_tpPosaInvito` dopo il disegno, agganciato all'ultimo giorno della riga
(`data-tp-sett`); sparisce al primo giorno aperto (`_tpInvitoVisto`) e si rimette a posto se cambia
la finestra. Stile `.tp-invito-fum` in `style.css`. Uguale nella Galleria (`_gtPosaInvito`).

**21/11/2026 (QM)**: codici nuovi in `turniNormalizza` — `INT` da solo = **P**, `P GALL` = **P Gall**,
`P RIP SPOST AL 18/7` e `RIP.REC. DEL 11/07` (tutto ciò che comincia con «RIP» o «P RIP») =
**riposo**. Con l'archivio del 21/11 non resta nessun codice non riconosciuto. **Abdalla** si conta
dal **01/10/2026** (`TURNI_DAL`, scritto «· dal 01/10» accanto al nome); fino al 30/09 c'era
Iannario. **Turni archiviati** raccolti per **anno** e **mese** (`turniArchivioGruppo`,
`_turniGruppi`): aperti l'anno in corso e il mese della settimana mostrata. Tutto uguale nella
Galleria (`gtu…`).

**21/11/2026, correzioni (QM):** tornano le colonne **Art Resort (Galleria)** e **SoulArt (Carità)**,
tolte per errore il 19/11 (l'elenco del QM non le nominava, ma non andavano tolte): ordine P,
Intermedi, Mattine, Pomeriggi, Notti, Riposo domenicale, Art Resort, SoulArt, Malattia, Ferie.
Nella Galleria mancava **D'Andrea**: `_gbJson` toglie l'apostrofo dalle chiavi e nell'archivio le
persone sono chiavi. `_gtChiedi` usa ora `_gtJson`, che lo lascia. Un controllo in
`test/galleria.js` confronta **ogni funzione** di statistiche e archivio della Galleria con
quella di Compass (rinominata all'indietro) e gli elenchi: devono essere identici.

### Planning caricati a ritroso (21/11/2026)

Il QM carica i planning vecchi, fino a gennaio 2026, per avere le statistiche reali del 2026.
(Un primo tentativo dello stesso giorno li bloccava come «date lette male»: era sbagliato ed è
stato tolto.) Ora:
- una settimana **già finita** (`_turnoPassato`) si **archivia** e basta: `handleTurniFile` non
  scrive `qm_weekData` e dice «Archiviata: …»; il turno corrente salvato non cambia;
- `loadWeekData` archivia sempre e, se la settimana è passata, mostra nella Turnazione corrente la
  settimana in corso presa dall'archivio (`_turnoCorrenteDaArchivio`);
- l'archivio conta dal **01/01/2026** (`TURNI_INIZIO`, anche nella Galleria);
- `_annoPlausibile`: una data passata dell'anno in corso resta nell'anno; nessuna correzione
  sposta una data più di 30 giorni nel futuro (la settimana 29/12/2025–04/01/2026 resta lì);
- il prompt dell'AI dice che il planning può essere di una settimana passata: leggere le date
  scritte senza spostarle verso oggi.


### Preferenze Turnazione: settimana prossima intera a cavallo del mese (23/11/2026)

**Difetto** (segnalato dal QM con una foto): con la settimana prossima 30/11 – 06/12, il
calendario di novembre mostrava solo il 30. Il riquadro oro copriva quindi una colonna sola, e la
sua linguetta «Settimana prossima» (testo su una riga) allargava quella colonna; le colonne erano
`1fr`, tutte uguali, e il calendario usciva dai suoi 360 px finendo sotto la tabella «Chi chiede».

**Correzione**, in Compass e identica nella Galleria:
- `_tpCelleMese(anno,mese,settimana)` (`_gtCelleMese` nella Galleria) dà le celle del mese con
  riga e colonna e, se la settimana prossima tocca il mese, aggiunge **nella stessa riga** i suoi
  giorni del mese accanto (`fuori:true`, con il mese scritto piccolo: «1 dic», «30 nov»).
  Le celle escono ordinate per riga e colonna: il riquadro prende la prima e l'ultima (a dicembre
  il 30/11 finiva in fondo e il riquadro si sarebbe disegnato al contrario).
- Griglia in classe `.tp-cal-griglia` con `repeat(7,minmax(0,1fr))`: nessun contenuto può più
  allargare le colonne. Regola generale: mai `1fr` da solo in una griglia che contiene testo che
  non va a capo.

Controlli in `test/controlli.js` ("Preferenze Turnazione: la settimana prossima intera anche a
cavallo del mese") e `test/galleria.js` (copia identica), verificati con tre sabotaggi.

Stesso giorno, richiesta del QM («da fastidio»): quando la settimana prossima è la **prima riga**
del mese, la linguetta oro copriva le lettere dei giorni (L M M…). Ora in quel caso la griglia
prende la classe `tp-sett-prima` e le intestazioni (`.tp-cal-int`) hanno 20 px di spazio sotto,
dove sta la linguetta. Negli altri mesi il calendario resta com'era. Controlli in
`test/controlli.js`, `test/galleria.js` e `test/esegui.sh` (regola CSS).


## Abdelrahim, Battaglia, Anushka e Roberta (28/11/2026, QM)

- **Abdelrahim A. è della reception** (notturno). È la stessa persona che fino a ottobre il planning
  scriveva «Abdalla» o «Extra ABD» (Abdalla è il nome, Abdelrahim il cognome: confermato dal QM il 28/11/2026): dal 02/11/2026 il foglio scrive «Abdelrahim A.», che non era
  nell'organico e finiva fra gli extra **Housekeeping** (e usciva dalle statistiche del ricevimento).
  Ora il nome dell'organico è «Abdelrahim A.» (`DEPTS.fo`, `TURNI_NOTTURNI`, `TURNI_DAL`) e
  `_turnoNomeHK` riporta a lui «Abdalla», «Extra ABD», «ABDELRAHIM…». Le settimane già archiviate
  si leggono coi nomi giusti (`turniRipuliArchivio` → `_turniNomiCanonici`, pura; nella Galleria
  `_gtuNomiCanonici`): vecchie e nuove si sommano. Presenze Cascione non cambia: aggancia già
  «Abdelrahim A.».
- **Battaglia A. è della colazione** (`DEPTS.bkf`, gruppo colazione in `TURNI_GRUPPI_ALTRI`), non
  più fra gli extra Housekeeping.
- **Anushka e Roberta sono lavoratrici extra** (`TURNI_EXTRA_HK`, `_turnoExtraHK`): quando non sono
  in turno la loro casella nel planning è **bianca**, quindi non vanno nella striscia «Non in
  servizio» né nel conteggio della sidebar. Compaiono solo quando hanno un turno (in Housekeeping).
- Controlli: «Turno: Abdelrahim reception, Battaglia colazione…» in `test/controlli.js`, provati
  rompendo il codice; la copia della Galleria è confrontata in `test/galleria.js`.

## Turno di oggi: settimana successiva e colori (28/11/2026, QM)

- **Planning della settimana dopo caricato in anticipo**: prima il «Turno di oggi», non trovando
  la data di oggi, prendeva lo stesso giorno della settimana dopo (sabato 28/11 → sabato 05/12).
  Ora `loadWeekData` fa come per le settimane passate: se il planning è futuro (`_turnoFuturo`)
  resta sulla settimana in corso presa dall'archivio.
- **Pulsante «Settimana dopo ›»** in fondo ai giorni, solo se la settimana successiva è
  nell'archivio (`_turnoSettimanaDopo`). Apre quella settimana in `_turnoVista` (col suo giorno
  `_turnoVistaGiorno`) senza toccare `weekData`: il turno del QM, l'Agenda e il polling restano
  su oggi. «‹ Questa settimana» torna indietro; un nuovo caricamento torna alla settimana in corso.
  Le correzioni a mano (`editShift`) valgono per la settimana mostrata e finiscono anche
  nell'archivio (`turniArchivia`).
- **Colori di «Non in servizio»**: Riposo **rosso** (`--red`), Ferie **arancio** (`--amber`),
  Malattia **blu** (`--blue`), per non confondersi col riposo. La riga dei giorni va a capo su
  smartphone.
- Controlli: «Turno di oggi: settimana successiva e colori» in `test/controlli.js`.

### Richieste di fila contano una volta (28/11/2026, QM)

Ferie l'1, 2, 3 e 4 maggio sono **una** richiesta, non quattro; riposo l'8 e il 9 ottobre una, non
due. `_tpBlocchi(lista)` (pura) raggruppa le richieste di una persona per giorni consecutivi con la
**stessa preferenza** (riposo poi ferie restano due; lo stesso giorno scritto due volte resta uno;
vale a cavallo del mese). `_tpConsuntivo` conta i blocchi sia nella colonna della settimana
prossima sia nel *Totale richieste* dei tre mesi prima; l'elenco aperto mostra una riga per
richiesta («08/11 – 09/11/2026 · 2 giorni · RIPOSO»). Un blocco a cavallo dell'inizio della
settimana prossima conta una volta per parte. Il numerino dei giorni nel calendario resta per
giorno. Copia identica nella Galleria (`_gtBlocchi`, `_gtConsuntivo`, confrontate in
`test/galleria.js`). Sabotaggio (niente raggruppamento) → 8 controlli falliscono.

**Riposi e ferie attaccati** (28/11/2026, QM): sono un'unica assenza: 8/10 riposo, 9/10 ferie,
10/10 riposo = **una** richiesta, che nell'elenco si legge «RIPOSO + FERIE». In `_tpBlocchi` ogni
preferenza con FERIE o RIPOSO vale come «giorno libero»; le richieste di turno (apertura, chiusura…)
restano per tipo, quindi chiusura e riposo di fila sono ancora due.

**Qualsiasi richiesta di fila** (30/11/2026, QM: «non solo riposo e ferie»): ora `_tpBlocchi`
(e la copia `_gtBlocchi` della Galleria) unisce **tutti** i giorni consecutivi della stessa
persona, di qualunque tipo: chiusura il 9 e riposo il 10 sono **una** richiesta («CHIUSURA +
RIPOSO»), come tre aperture di fila. Giorni non di fila restano richieste separate. La regola del
28/11 qui sopra (unire solo riposi e ferie) non vale più. Controlli in `test/controlli.js`;
sabotaggio (unire solo preferenze uguali) → 8 controlli falliscono.

**Elenco più semplice e ordinato** (30/11/2026, QM: «confusionario»; scelta la versione semplice
fra due anteprime). Aprendo il totale di una persona, ogni richiesta è una riga di **tre colonne
allineate**: data · tipo · nota (`.tp-ric` in `style.css`, nella guida di stile). La riga la
prepara `_tpRichiestaRiga(blocco)` (pura, copia identica `_gtRichiestaRiga` nella Galleria,
confrontata in `test/galleria.js`): data «05/11/2026», «22 – 23/10/2026», «31/10 – 01/11/2026»;
tipo in parole brevi (Ferie, Riposo, Apertura, Chiusura, Malattia; «RECEPTION» tolto perché è già
il reparto; un tipo sconosciuto resta, con la sola iniziale maiuscola); in un blocco di più giorni
con tipi diversi i giorni di ciascuno, «Ferie 1–5 · Riposo 6». Tolta la scritta «· N giorni».
Controlli «riga: …» in `test/controlli.js`; sabotaggio (niente giorni per tipo) → 3 falliscono.

## Turno di oggi senza la ditta (28/11/2026, QM)

La ditta esterna che pulisce le camere 200 della Boutique («Ditta», «Ditta Maria»…, `_turnoDitta`)
non compare nel Turno di oggi (Overview e specchio in Turnazione Corrente, stesso `renderDay`): né in
Housekeeping né in «Non in servizio». Resta nel turno salvato, nell'archivio e nelle statistiche.

### Anno scritto «0026» nel modulo (01/12/2026, QM)

**Difetto**: «non risulta la richiesta di Amorese per il 25/12». Nel foglio la richiesta c'era, ma
il giorno era scritto **25/12/0026**: Google lo prende per l'anno 26 d.C., quindi la richiesta non
cadeva in nessun mese del calendario, né nella settimana prossima né nel riepilogo. Non è la prima
volta (la stessa persona ha scritto «0025» più volte nel 2025): il modulo Google non controlla l'anno.

**Correzione**: `_tpFmtDate` (e la copia `_gtFmtDate` di Compass OPS) legge un anno sotto il 1000
come 2000 + le ultime due cifre (0026 → 2026). La vecchia lettura sta in `_tpFmtDateGrezza`. Vale per
tutte le date delle preferenze (giorno richiesto e data dell'invio). Il foglio non si tocca.
Controlli in `test/controlli.js` e `test/galleria.js` (copia identica); sabotaggio (anno lasciato
com'è) → 3 controlli falliscono.

## Crea Turnazione (02/12/2026, QM) — pagina di prova in Compass

Il QM: «dobbiamo dare al Front Office Manager in OPS di fare la turnazione; l'output deve essere un
foglio Excel come il modello; mettilo in una pagina provvisoria su Compass dove possiamo lavorarci
prima di passarlo su OPS». Fra tre proposte ha scelto la **B** (griglia con le richieste delle
Preferenze già scritte); il FOM fa la turnazione di **tutti i reparti**; codici confermati;
**niente calcoli di copertura** (si guarda a occhio); Excel con **più settimane**; «Pubblica» (la
bozza diventa il turno di Compass, fine degli screenshot) **non ancora deciso**. Per ora la pagina
è **solo in Compass** (QM: «per adesso la pagina creala solo su compass»).

- **Dove**: menu Reception › **Crea Turnazione** (bollino NEW fino al 06/12), vista `turni-crea`,
  `§§ CREA TURNAZIONE` in app.js, stile `.tc-*`.
- **Settimane**: «+ Nuova settimana» crea la settimana dopo l'ultima in bozza (la prima volta: la
  settimana prossima). Persone di partenza: quelle della bozza precedente; senza, quelle dell'ultimo
  turno caricato nell'ordine della Turnazione corrente (`turniOrdina`, `turniOrdinaAltri`), senza i
  cessati. Reparto da `DEPTS`, poi dai gruppi della Turnazione corrente, altrimenti Housekeeping.
  «+ persona» per reparto (`cqChiedi`), × per toglierla dalla sola settimana (con conferma).
- **Richieste**: dalle Preferenze (`_tpData`). Il nome per esteso («Rossi Anna», anche al
  contrario) si riconosce dal cognome e dall'iniziale (`_tcStessaPersona`). Riposo → **RIPOSO
  RICHIESTO**, ferie → **RICHIESTA FERIE**, scritti alla creazione della settimana; le altre
  (apertura, chiusura) solo come nota. Le caselle con una richiesta hanno la cornice rossa e la
  richiesta nel suggerimento. «Inserisci richieste» riscrive solo le caselle vuote.
- **Caselle**: si scrive il codice a mano (la tendina è stata tolta su richiesta del QM, «non necessaria»), maiuscolo;
  frecce e Invio come in Excel. Si salva da solo, senza ridisegnare sotto le dita; il salvataggio
  in attesa si **anticipa** cambiando settimana, vista o scheda.
- ~~Copia la settimana prima~~: tolta il 02/12/2026 (vedi sotto).
- **Dati**: `qm_turni_bozze`, elenco con fusione a tre (`QM_ELENCHI_CONDIVISI`, backup). Un
  record per settimana (persone in ordine) e uno **per casella**, così due postazioni che
  scrivono caselle diverse non si pestano. **Non** una chiave `bg_*`: quelle le legge chiunque
  abbia il codice del PC della Galleria, senza PIN. Passando a OPS la bozza andrà letta e scritta
  dal Worker dietro il PIN della Gestione Turnazione, come l'archivio dei turni (da fare).
- **Excel** (`_tcXlsx`): costruito da zero sul computer, senza librerie da internet (zip senza
  compressione come `_gpZip` di Compass OPS). Un foglio per settimana spuntata («07.12 - 13.12»):
  intestazione PERSONA + LUN 07/12…, Ricevimento, fascia HOUSEKEEPING E ALTRI, Breakfast e
  Manutenzione con la riga più spessa sopra, linea più spessa dopo Presta; R e richieste in rosso,
  FERIE e RICHIESTA FERIE in rosso grassetto; prima riga e prima colonna bloccate, A4 orizzontale
  in una pagina. Verificato aprendolo con openpyxl e LibreOffice.
- **Turni obbligatori** (QM, 02/12/2026: «non devono mai mancare»), per reparto (`TC_FOND_REP`):
  Ricevimento AG, CG, AC, CC, NG, NC · Housekeeping SOUL, SOUL N. · Breakfast BKF GALL, BKF SOUL
  (`TC_FONDAMENTALI` è lo stesso elenco tutto insieme, per l'avviso dell'Excel). La **colonna di un
  giorno dentro il blocco del reparto resta rosata** (`td.tc-manca`) finché quel giorno mancano i
  suoi obbligatori; passandoci sopra si legge quali (`_tcTitolo`). Il codice vale chiunque lo abbia
  nella settimana (`_tcMancantiRep`; maiuscole, punti e spazi non contano: «soul n» vale SOUL N.,
  ma SOUL N. non copre SOUL). Manutenzione e Amministrazione non si colorano mai. Si aggiorna
  scrivendo, senza ridisegnare (`_tcAggiornaMancanti`). Scaricando l'Excel con dei buchi si chiede
  prima (`cqConferma`, «Scarica lo stesso»). Storia dello stesso giorno: prima una riga «Mancano»
  in fondo, poi caselle vuote rosate con un avviso a elenco sopra la griglia; il QM ha tolto
  entrambi e scelto la colonna per reparto. È un controllo di presenza, non il calcolo della
  copertura che il QM aveva chiesto di lasciare manuale.
- **Housekeeping** (QM, 02/12/2026, seconda richiesta): la colonna diventa bianca solo se c'è
  anche **PR/MS**; se manca, nella fascia Housekeeping compare «no PR/MS» per quel giorno: il FOM lo
  tocca quando volutamente nessuno andrà a PR/MS. Se **Matarese o Cavaliere** sono a riposo o in
  ferie (`TC_HK_ASSENZA`, qualunque codice di `_tcTipo`) serve anche un **EXTRA** (EXTRA A. o
  EXTRA R. con un turno vero, non R): finché manca resta rosa, con «no EXTRA» per dire che non
  serve. Le deroghe sono caselle speciali `~prms|giorno` / `~extra|giorno` nello stesso elenco (non
  sono persone: non vanno nell'Excel e «Copia la settimana prima» non le copia). `_tcHkInfo`,
  `_tcHkPulsanti`, `tcDeroga`.
- **Richieste, terza versione** (QM, 02/12/2026): la parola RICHIESTO è **sempre in seconda
  posizione**, accordata (`_tcCodiceRichiesta`): RIPOSO RICHIESTO, **FERIE RICHIESTE** (prima
  «RICHIESTA FERIE»), APERTURA RICHIESTA, CHIUSURA RICHIESTA; malattia resta MALATTIA. Ora **ogni**
  richiesta va nella casella, non solo riposi e ferie. Niente più cornice rossa: la **scritta
  lampeggia sempre** (`.tc-lampeggia`, `_tcRichiesto`). `_tcTipo` non tratta più «richiesto» come
  riposo (AC RICHIESTO o APERTURA RICHIESTA non sono rossi). **Più richieste nello stesso giorno**
  (`_tcRichieste` → `scelte`, la stessa richiesta scritta due volte è una scelta sola): la casella
  resta vuota e sotto compaiono le scelte con la **×** (`tcRifiuta`, con conferma). Il rifiuto è un
  record `{id:'x|<reqid>', tipo:'rifiuto', reqid}` nello stesso elenco `qm_turni_bozze` (senza
  `lun`: resta anche eliminando la settimana); `_tcReqId` = giorno, nome, preferenza, ts. Se resta
  una richiesta sola e la casella è vuota, si scrive quella. In **Preferenze Turnazione** di Compass
  la richiesta rifiutata è barrata con «RIFIUTATA» (`_tcRifiutata` in `turniPrefRender`). Non nella
  copia della Galleria in Compass OPS (OPS per ora non si tocca) e non nel foglio Google.
- **Ritocchi** (QM, 02/12/2026): la prima colonna si intitola **«Ricevimento»** (pagina ed Excel:
  il primo blocco è il ricevimento, senza fascia). **Colonne larghe quanto il contenuto**: nella
  pagina la tabella è `width:auto` e ogni casella ha la larghezza della colonna in `ch`, dal codice
  più lungo (`_tcLargCol`, ricalcolata scrivendo in `tcCella`); nell'Excel `<cols>` da
  `_tcLarghezze` (le fasce unite non contano). Le **richieste non sono in grassetto**, nemmeno
  FERIE RICHIESTE (pagina `.tc-lampeggia{font-weight:400}` dopo `.tc-ferie`, sentinella in
  `esegui.sh`; Excel rosso normale): il grassetto resta alle FERIE vere. «no EXTRA» rende bianca la
  colonna Housekeeping come «no PR/MS» (verificato in Chrome: con tutte e due le deroghe e SOUL,
  SOUL N. la colonna è bianca; con una sola resta rosa se manca l'altra).
- **Quarta tornata** (QM, 02/12/2026):
  - **«no EXTRA» basta da solo**: quel giorno la colonna Housekeeping è bianca anche senza PR/MS
    (servono sempre SOUL e SOUL N.). «no PR/MS» invece non toglie l'EXTRA.
  - **Richieste inserite in automatico**, tolto il pulsante «Inserisci richieste»
    (`_tcAutoRichieste`, in `tcRender`, alla creazione della settimana, dopo una × e quando
    arrivano le Preferenze). Ogni richiesta si scrive **una volta sola** nella sua casella se è
    vuota e si segna con un record `{id:'i|<reqid>', tipo:'ins'}`: se il FOM svuota la casella
    non torna, e una casella già scritta non si tocca. Con più richieste nello stesso giorno non
    si scrive niente finché il FOM non sceglie con la ×.
  - **Caselle come in Excel**: clic = casella attiva con il testo tutto selezionato (scrivendo si
    sostituisce; un secondo clic mette il cursore per correggere); **frecce sempre** per
    spostarsi, **Invio scende**, Maiusc+Invio sale; **selezione multipla** con Maiusc+clic,
    Maiusc+frecce o trascinando (`_tcSelA`/`_tcSelB`, `td.tc-sel`); **Canc o Backspace svuotano**
    tutte le caselle selezionate. Il QM aveva scritto «cancellare il contenuto con enter», ma
    Invio serve anche a scendere: si cancella con Canc (sul Mac il tasto «delete»), da chiarire
    col QM se vuole davvero Invio.
- **Cosa manca, in chiaro** (02/12/2026): il QM segnalava «non risolto» con Housekeeping rosa e
  «✓ no EXTRA» premuto: la regola funzionava, mancava **SOUL**, ma si leggeva solo passando col
  mouse. Ora sopra ogni colonna rosata c'è «manca …» in rosso (`_tcMancaHtml`): nella fascia di
  Housekeeping e Breakfast (`.tc-sez-g`, `_tcSezG`, con i pulsanti «no PR/MS»/«no EXTRA») e per il
  Ricevimento nell'intestazione del giorno (`.tc-testa-m`). Si aggiorna scrivendo. Serve anche al
  telefono, dove non si può passare col mouse. L'EXTRA mancante si scrive solo «EXTRA».
- **«no EXTRA» rende bianca la colonna Housekeeping, sempre** (QM, 02/12/2026: «capita che una sola
  hkp faccia sia SOUL che SOUL N. e quindi l'extra non serve»): con «no EXTRA» acceso quel giorno
  Housekeeping non ha nessun obbligo (nemmeno SOUL, SOUL N. o PR/MS). Il pulsante compare quando la
  colonna è rosa per qualunque motivo (EXTRA, SOUL/SOUL N., PR/MS: `soulManca` in `_tcHkInfo`) e
  resta finché è acceso, per poterlo annullare. Sostituisce le due regole precedenti dello stesso
  giorno («serve anche SOUL», «basta anche senza PR/MS»).
  Nella fascia Housekeeping la scritta «manca …» **non** si mostra quando «no EXTRA» o «no PR/MS»
  sono accesi (verdi): il FOM ha già deciso per quel giorno (QM, 02/12/2026, dopo aver provato
  per pochi minuti a tenerla come promemoria).
- **Pulsanti solo se servono** (QM, 02/12/2026, con una foto: tutti i giorni vuoti avevano i due
  pulsanti). «no PR/MS» compare quando SOUL e SOUL N. ci sono e manca solo PR/MS; «no EXTRA» quando
  serve un EXTRA (Matarese o Cavaliere a riposo) o quando c'è uno solo fra SOUL e SOUL N.
  (`soulUno`: una cameriera fa tutti e due). A giorno vuoto nessun pulsante. Acceso, ciascuno resta
  per poterlo annullare.
- **Colonne dei giorni tutte uguali, senza «manca»** (QM, 02/12/2026): sopra le colonne rosate
  restano solo i codici («AG, CG, NC»). I sette giorni hanno la stessa larghezza, quella del codice
  più lungo della settimana, misurata col carattere vero (`_tcAdatta`, canvas, dopo il disegno e a
  ogni casella scritta; la stima in `ch` di `_tcLargCol` resta solo come partenza). Nell'Excel i
  giorni hanno tutti la larghezza del più largo (`_tcLarghezze`). Le scelte con la × vanno a capo
  invece di allargare la colonna.
- **Riposi del Ricevimento** (QM, 02/12/2026: «per il ricevimento che ha fatto un solo riposo una
  settimana, nella settimana successiva dovrà fare due riposi. solo per ricevimento»): accanto a ogni
  nome del Ricevimento **un pallino per ogni riposo dovuto** nella settimana (proposta B scelta dal QM,
  02/12/2026), incolonnati a destra della colonna dei nomi (riga `.tc-nome-r` in flex, nome `.tc-nome-n`, pallini
  `.tc-rip-box[data-rip]` con `margin-left:auto`, allineati al bordo destro, QM 02/12/2026; il primo tentativo con `float:right` in Safari non
  allargava la colonna e i pallini finivano sopra i nomi, 02/12/2026):
  verde pieno «R» se inserito (`.tc-rip-si`), tratteggiato rosso se da inserire (`.tc-rip-no`), «+»
  arancio per ognuno in più (`.tc-rip-piu`). Sopra la griglia la legenda (`TC_RIP_LEGENDA`,
  `.tc-rip-leg`); accanto ai notturni «notte» (`_tcNomeHtml`, `.tc-nott`). Passandoci sopra si legge
  il conto («settimana prima 1 riposo: questa settimana 2 · inseriti 1 · ne manca 1»). Storia: prima
  era un numerino con quanti riposi *restavano*: Maddaloni, con la R fissa della domenica già
  scritta, aveva «1» invece di 2 e il QM lo ha letto, giustamente, come un conto sbagliato
  (verificato sul backup: settimana 30/11–6/12 una sola R, il sabato); poi il numero dei dovuti,
  ancora poco chiaro. Si aggiorna scrivendo
  (`_tcAggiornaMancanti`). Regola (`_tcRiposiFo`): **1 riposo la settimana prima → 2**; in ogni altro
  caso (2 o più, oppure 0 per ferie/malattia, oppure settimana prima non trovata) → **1**. La
  settimana prima si cerca (`_tcSettPrima`) nella **bozza** di Crea Turnazione, se c'è; altrimenti nel
  **turno caricato** (`weekData`, date anche come oggetti `Date`) o nell'**archivio dei turni**
  (`_agArch`); i nomi lunghi del planning si riconoscono con `_tcStessaPersona`. Nel giro 1-2-1
  contano **solo** i riposi e i riposi richiesti (`_tcRiposo`: R, RIPOSO, R RICHIESTO, RIPOSO
  RICHIESTO — QM, 02/12/2026); **non** contano i recuperi (RECUPERO RIPOSO, R RECUPERO, REC RIP,
  RIP.REC., P RIP SPOST…), né ferie e malattia. Per questo non si usa `turniNormalizza`, che per le
  statistiche li chiama tutti riposo. I **notturni** (`TURNI_NOTTURNI`: D'Andrea, Grieco, Abdelrahim) fanno **sempre 2 riposi**, fuori dal
  giro (QM, 02/12/2026). Ci sono **anche Maddaloni e Presta** (QM, 02/12/2026: la prima
  versione li escludeva); la R fissa della domenica di Maddaloni conta come riposo. Solo un avviso:
  l'Excel si scarica comunque.
- **Richieste ritirate si tolgono dalla bozza** (QM, 02/12/2026: Ruggiero aveva FERIE RICHIESTE in
  bozza ma la richiesta non c'era più in Preferenze). `_tcTogliRitirate` (in `tcRender`, prima di
  `_tcAutoRichieste`): per ogni segno `ins` della settimana la cui richiesta non è più nell'elenco,
  svuota la casella **solo se** ha ancora il codice scritto in automatico (se il FOM l'ha cambiata,
  resta) e nessun'altra richiesta viva chiede lo stesso codice lì; poi toglie il segno `ins`, così se
  la richiesta torna si riscrive. Giorno, nome e preferenza si ricavano dall'id della richiesta
  (`_tcReqDaId`), quindi vale anche per le richieste inserite prima di questa correzione. Parte
  **solo** con le Preferenze appena lette dal foglio (`_tpFresco`, acceso in `turniPrefLoad` solo se
  la risposta ha davvero l'elenco `richieste`): con la copia locale o un errore di rete non si
  svuota niente.
- **Preferenze in tempo reale** (QM, 02/12/2026: «crea turnazione deve sempre essere sincronizzato
  in tempo reale con preferenze turnazione»). Aprendo la pagina le Preferenze si rileggono subito
  (`tcLoad` → `turniPrefLoad`); con la pagina aperta ogni **20 secondi** (`TC_PREF_OGNI_MS`, tramite
  `_qmPolling`: ferma a scheda nascosta e dopo 30 minuti senza nessuno; è il foglio Google, non il KV,
  quindi nessuna lettura in più sul piano gratuito); in più c'è il giro generale di Compass ogni 60 s.
  `turniPrefLoad` confronta l'elenco con l'ultimo letto (`_tpUltimo`): se è uguale non tocca niente.
  Se è cambiato: senza nessuno nelle caselle ridisegna (`tcRender`); se il FOM ha il cursore in una
  casella (`_qmOccupato`, quasi sempre in questa pagina) aggiorna **solo le caselle che cambiano**
  (`_tcRichiesteDalVivo`: scrive le richieste nuove, toglie le ritirate, aggiorna valore, colori,
  lampeggio, rosato e avvisi; la casella col cursore non si tocca). Se cambiano le scelte con la ×
  serve la griglia intera: `_tcRidisegnaDopo`, eseguito appena il cursore lascia le caselle
  (`focusout`).
  Pulsante **«↻ Aggiorna preferenze»** fra le azioni della settimana (QM, 02/12/2026, «per
  velocizzare»): `tcAggiornaPref` rilegge subito il foglio; il pulsante dice «Aggiorno…», poi
  «✓ Aggiornate» per 2,5 s; passandoci sopra l'ora dell'ultima lettura (`_tpLetteAlle`). Se il foglio
  non risponde lo dice con `cqAvviso` (`turniPrefLoad` ora restituisce `true`/`false`).
- **Schede larghe quanto la tabella** (QM, 02/12/2026: «riduci scheda fino al limite della tabella
  del turno»): `_tcStringi` (chiamata da `_tcAdatta`, quindi dopo ogni disegno e ogni casella scritta)
  dà a `#turni-crea-content` come `max-width` la larghezza della tabella più i suoi margini nel
  pannello; le due schede (bozze e settimana) finiscono lì. Su schermo più stretto vale lo schermo e la
  tabella scorre in `.tc-tw`. Senza settimana aperta torna a tutta larghezza.
- **Archivio dal 1 giugno, in sola lettura** (QM, 02/12/2026: «importa in crea turnazione tutti i
  turni dal 1 giugno come in turnazione corrente»). Sotto le bozze, la riga «Turnazione corrente dal
  1 giugno · sola lettura» elenca, **raggruppate per mese** (QM, 02/12/2026: una fila di mesi
  `.tc-chip-mese` col numero di settimane; toccando un mese si aprono sotto le sue settimane, di nuovo
  si chiude; stato `_tcArchMese`, aperto da solo sul mese della settimana aperta), le settimane dell'archivio dei planning
  (`turniStoricoLeggi` via `_agArch`) più il turno caricato ora (`weekData`, che vince per i suoi
  giorni): `_tcArchivio(arch,wd)` → `{lun:{nome:[7]}}`, da `TC_ARCH_DAL` = 2026-06-01, con i messi da
  parte (`g.esclusi`, Grasso), senza la Ditta, Anushka/Roberta → EXTRA A./R. Le settimane già in bozza
  non si ripetono. Toccandone una (`tcApriArch`, stato `_tcArch`) si vede la griglia con gli stessi
  reparti e il numerino dei riposi 1-2-1 di quella settimana, caselle `readonly`
  (`.tc-cella-sola`); `tcApri` torna alle bozze. **Non si copiano** in `qm_turni_bozze`, di proposito:
  sono già sul cloud (`qm_turni_storico`) e qualche migliaio di caselle in più renderebbe pesante ogni
  salvataggio delle bozze. Per correggerle si ricarica il planning in Turnazione.
- **«Copia la settimana prima» tolto** (QM, 02/12/2026), con `_tcCopiaDa`.
- **Grasso** a riposo anche il **sabato** (`TC_FISSI`); le settimane già in bozza aggiornate una
  volta sola (`s.v3`, `_tcAggiornaV3`: sabato P → R, RICHIESTA FERIE → FERIE RICHIESTE).
- **Righe mai rosa**: Maddaloni e Presta (`TC_MAI_ROSA`), come Manutenzione e Amministrazione.
- **Persone**: la **Ditta** non entra nella turnazione; **Anushka e Roberta** sono **EXTRA A.** e
  **EXTRA R.** (`TC_RINOMINA`, come nel planning). `_tcSistemaPersone`.
- **Turni fissi** (`TC_FISSI`, scritti nelle caselle vuote delle settimane nuove, modificabili a
  mano): Maddaloni R la domenica; Basile 9-17 lun–ven, 9-14 il sabato, R la domenica; Grasso P
  lun–ven, R sabato e domenica. Le settimane già in bozza sono state aggiornate una volta sola (`s.v2`,
  `_tcAggiornaSettimana`: Ditta tolta con le sue caselle, EXTRA rinominati con le loro, fissi).
- **Reparti** (QM, 02/12/2026): Ricevimento (senza fascia, come nel modello), Housekeeping (non più
  «Housekeeping e altri», anche nell'Excel), Breakfast, Manutenzione, **Amministrazione** — tutte
  con la fascia grigia e senza pulsanti. Un solo **«+ Persona»** fra le azioni chiede nome e
  reparto (vuoto = quello dell'organico; `_tcRepartoDaTesto`). Amministrazione = `TC_AMM`
  (Grasso E., che nel turno caricato è messa da parte in `g.esclusi`): c'è sempre nelle settimane
  nuove (`_tcConAmm`) ed è stata aggiunta una volta sola alle settimane già in bozza (`s.amm`),
  così se il FOM la toglie con × non ricompare. Nell'Excel ha la riga spessa sopra come Breakfast
  e Manutenzione.
- Controlli in `test/controlli.js` («Crea Turnazione»), provati con sabotaggi (sei, più quattro per le presenze fondamentali).
- **Limiti da riprendere col QM** (02/12/2026, «ne parliamo dopo»): rifiuto visibile solo in
  Compass (non in OPS né nel foglio Google), rifiuto non annullabile, telefono, «Pubblica»,
  passaggio a OPS dietro PIN. Elenco completo in `docs/riferimenti.md`, «Da riprendere col QM».

### Excel di Crea turnazione: solo la settimana aperta (03/12/2026)
QM: «non è necessario scegliere quale inserire in Excel: va sempre quello della settimana su cui si
lavora». Tolta la riga «Nell'Excel» con le spunte (`_tcExcel`, `tcExcelScelta`, `.tc-excel*`):
**Scarica Excel** sta ora a destra della riga delle settimane in bozza (`.tc-barra .tc-scarica`) e
scarica solo `_tcSett`; non compare mentre si guarda un turno archiviato. Il file ha quindi un foglio solo.

### Crea Turnazione anche in Compass OPS, dietro il PIN (04/12/2026)
QM: «inserisci in OPS la pagina provvisoria crea turnazione in modo da poterla mostrare al FOM;
mettila nel menu accessibile da PIN come le altre sue pagine». Voce **Crea Turnazione** nel gruppo
**Gestione Turnazione** di Compass OPS (sotto Presenze Cascione, bollino NEW fino al 09/12), sezione
`turni`, contenitori `#gtc-banner` (barra «Aperto col PIN») e `#gtc-content`. Stesso PIN delle altre
voci (Front Office Manager o QM), stessi 5 minuti, stesso interruttore del Pannello.
- **Copia identica** del `§§ CREA TURNAZIONE` di Compass col rinomino meccanico `_tc`→`_gtc`,
  `tc`→`gtc`, `TC_`→`GTC_`; organico e turni dalle copie `gtu` (`GTU_DEPTS`, `gtuOrdina`,
  `GTU_NOTTURNI`…), conferme `_gb*`, `_esc`→`_gtEsc`. Stesso `style.css` (`.tc-*`). In alto a
  destra «Pagina di prova» (`GTC_PROVA`; in Compass ora «Pagina di prova · Compass», `TC_PROVA`).
  `test/galleria.js` rifà il rinomino su **ogni** nome `_tc*`/`tc*`/`TC_*` di Compass e lo confronta
  con OPS: **ogni correzione a Crea Turnazione di Compass va copiata in OPS**, altrimenti il
  controllo si ferma. Diverse di proposito solo `_tcLeggi`, `_tcScrivi`, `_tcAnticipa`,
  `_tcDopoFusione`, `tcLoad` (dove sta la bozza) e `TC_PROVA`.
- **La bozza è la stessa** (`qm_turni_bozze`): ciò che scrive il FOM in OPS si vede in Compass e
  viceversa. In OPS non sta nel browser ma **in memoria** finché il PIN è aperto (`_gtcLista`,
  `_gtcBase` = ultima copia del Worker); chiudendo il PIN il salvataggio in attesa parte col
  permesso di prima (`_gtcChiudi`, chiamata all'inizio di `gtPrefChiudi`) e poi la bozza si butta.
- **Worker** (`/turni-pref`, versione `2026-12-04a`): azione `bozze` (legge) e `bozze-salva`
  (`cambi:[{id, r}]`, `r` null = tolto), solo col permesso del PIN e non con la Gestione spenta. Il
  Worker rilegge la chiave e applica **solo i record cambiati** (`_gtcCambi`), quindi OPS e Compass
  (che scrive con la fusione a tre) non si cancellano a vicenda; risponde con l'elenco intero, che
  OPS fonde con `_gtcTre` (copia identica di `_qmTre`). Una scrittura non arrivata si dice in rosso
  nella barra del PIN (`_gtcErrore`). Gli id dei record contengono «|» e spazi: `_gtChiedi(corpo,
  true)` li lascia interi (`_gtJson(s, liberi)`).
- **Preferenze** dal Worker (azione `dati`, come la voce Preferenze), rilette ogni 20 secondi con
  la bozza (`_gtcPrefLoad`, `_gtcRicarica`), solo a scheda visibile e col PIN aperto. Le richieste
  ritirate si tolgono solo con le Preferenze lette col PIN aperto adesso (`_gtcFresco`).
- **Turni passati** (riposi 1-2-1, archivio dal 1 giugno) dall'archivio dei turni (azione `storico`,
  la stessa di Statistiche/Archivio). Il «turno caricato» di Compass (`weekData`) qui è l'ultima
  settimana dell'archivio (`_gtcWd`, `_gtcUltimaSettimana`).
- Resta aperto il punto 1 di «Da riprendere col QM» (`docs/riferimenti.md`): il rifiuto di una
  richiesta in OPS si vede barrato in Preferenze di **Compass**, non nelle Preferenze di OPS.


### Crea Turnazione: planning caricati sempre visibili, settimane a cavallo del mese (05/12/2026)
QM: «ho caricato il turno della prossima settimana ma crea turnazione non si è aggiornata; manca la
prima settimana di dicembre». Due cause nella riga «Turnazione corrente dal 1 giugno»:
- le settimane **già in bozza** erano escluse (`!bozze.has`), quindi il planning appena caricato di
  una settimana su cui il FOM aveva già una bozza non compariva da nessuna parte. Ora c'è sempre (la
  bozza resta com'è, nella riga sopra; niente si sovrascrive);
- il mese di una settimana era solo quello del **lunedì**: 30/11–06/12 stava in Novembre. Ora una
  settimana a cavallo sta in **tutti e due** i mesi (`_tcArchMesiDi`); aprendola resta aperto il mese
  in cui la si è trovata.
Stessa correzione nella copia di Compass OPS (`_gtcArchMesiDi`). Controlli in `test/controlli.js`
(«barra: anche la settimana già in bozza», «a cavallo del mese»), provati con un sabotaggio.

### Crea Turnazione: il turno caricato entra nella bozza (05/12/2026)
QM: «se carico un turno la griglia si deve aggiornare» (bozza 07–13/12 vuota dopo aver caricato il
planning della settimana). `_tcDaCaricato` (chiamata in `tcRender`, dopo `v2`/`v3`): se l'archivio dei
turni ha per la settimana un planning con segnatempo (`_tcCaricatoTs`, il `ts` più recente fra le voci
d'archivio che toccano quei giorni) più nuovo di `s.caricato`, le sue caselle **piene** si scrivono
nella bozza (il planning vince anche sulle richieste già scritte); le caselle vuote del planning non
svuotano niente; chi è nel planning ma non nella bozza si aggiunge (non chi è uscito). Poi
`s.caricato = ts`: le correzioni fatte dopo restano finché non si carica un planning **diverso**
(ricaricandolo identico `turniArchivia` non riscrive e il `ts` non cambia). Stessa cosa in Compass OPS
(copia identica, `_gtcDaCaricato`). Controlli «caricato: …» in `test/controlli.js`, provati con due sabotaggi.

### Crea Turnazione: richieste non accolte dal planning → rifiutate (05/12/2026)
QM: «le richieste presenti nella bozza che non si ritrovano nel planning caricato devono risultare
come non accettate». `_tcRifiutiDaCaricato` (in `tcRender`, dopo `_tcDaCaricato`, solo se la
settimana ha un planning in archivio): per ogni richiesta delle Preferenze della settimana guarda la
casella del planning con `_tcAccolta` — riposo → un riposo (R, RIPOSO, R RECUPERO…, non malattia);
ferie → FERIE; apertura → AG/AC; chiusura → CG/CC; turno preciso → quel codice; malattia non si giudica.
Non accolta → record di rifiuto come la × ma con `auto:1`; accolta, **casella vuota** o persona assente
dal planning → in sospeso, e l'eventuale rifiuto automatico si toglie (così un planning corretto
rimette a posto). I rifiuti a mano (senza `auto`) non si toccano mai. Il rifiuto si vede, come prima,
**solo** in Preferenze Turnazione di Compass («RIFIUTATA»): foglio Google e Preferenze di OPS «per
adesso non procedere» (QM). Copia identica in OPS (`_gtc…`) perché il test della Galleria la pretende.

## Nomi delle voci e riposi alternati forzati (05/12/2026, QM)

- **Nomi**: in Compass e in Compass OPS «Crea Turnazione» si chiama **Nuovo turno**, «Preferenze Turnazione»
  si chiama **Richieste**, «Statistiche ricevimento» si chiama **Statistiche di turnazione**. In Compass il
  menu è Nuovo turno, Richieste, Turnazione Corrente; in OPS Nuovo turno, Richieste, Statistiche di
  turnazione, Archivio turni, Presenze Cascione. Le chiavi (`turni-crea`, `turni-pref`, `turni`,
  `preferenze`, `statistiche`) restano.
- **Riposi alternati forzati** (`TC_RIP_ALTERNATI`, `_tcRipForzati`): Ruggiero B. fa 2 riposi nella
  settimana del 07/12/2026 e da lì 2-1-2-1, qualunque cosa abbia fatto la settimana prima. Prima di quella
  data vale la regola solita (un riposo la settimana prima → due). Per aggiungere qualcuno: nome e lunedì
  della prima settimana con due riposi.
