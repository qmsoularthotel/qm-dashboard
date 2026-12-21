# Housekeeping — Operativa HKP e Bilanciamento Camere

> Dettaglio spostato da CLAUDE.md il 24/09/2026. Si legge quando si lavora su questa parte.

## Operativa HKP (ex "Operativa Housekeeping")

### Scopo

Mostra i consuntivi di lavoro delle cameriere (camere fatte per giorno, classifica mensile, sparkline trend). I dati vengono da Google Sheets aggiornati dalla governante.

### Apps Script Endpoints (URL aggiornati)

```js
HKP_URLS = {
  sa: 'https://script.google.com/macros/s/AKfycbyagJEmayDGyuXxN_gdt_GpcF61P9SETlhBvGfMxPXZxLWa9iyZjso2ifL8LXqU3Wgz/exec',
  ar: 'https://script.google.com/macros/s/AKfycbw1M5jjfv-Kq8MuoTaI3zkH7u9Qha6OrHO_vq4QXpQk6FHlK0AyTILLBPjR22PQ3pg/exec'
}
```

### Struttura Fogli Google — SoulArt

| Range | Contenuto |
|-------|-----------|
| `A38:AG47` | Cameriere per giorno: nome in col B (idx 1), giorni 1-31 in col C-AG (idx `d+1`) |
| `C48:AG57` | Duplex totale (camere duplex per giorno) |
| `B61:C70` | Totali mensili per cameriera: nome in B, totale in C (usato come fallback) |

**Logica colonne nel range A38:AG47:**
- `values[i][0]` = col A (vuota o etichetta gruppo)
- `values[i][1]` = col B = nome cameriera
- `values[i][d+1]` = col corrispondente al giorno `d` (d=1 → col C, d=31 → col AG)

### Struttura Fogli Google — Art Resort

| Range | Contenuto |
|-------|-----------|
| `A32:AG39` | Cameriere per giorno: nome in col B (idx 1), giorni 1-31 in col C-AG (idx `d+1`) |
| `C36:AG39` | Duplex totale |
| `B43:C46` | Totali mensili per cameriera: nome in B, totale in C |
| Riga 41 | Totali giornalieri (TOT. CAMERE) |

### Struttura Dati HKP (JSON restituito dall'Apps Script)

```js
{
  cameriere: [{ nome, camere_tot, camere_per_giorno: { "1": 4, ... } }],
  tot_mese: number,
  tot_duplex: number,
  totale_per_giorno: { "1": 31, ... },
  mese: string,        // es. "aprile 2026"
  giorni_elaborati: number,
  giorni_mese: number
}
```

### Tab Disponibili

- **Riepilogo mensile**: classifica cameriere + barra duplex + sparkline trend giornaliero
- **Per giorno**: dettaglio camere per ogni giorno del mese

---

## Bilanciamento Camere (ex "Room Division", poi "Suddivisione Camere") — Suggerimenti di bilanciamento (`hkSuggestMoves()`)

### Scopo

`hkSuggestMoves(maxN, focusIdx)` in `app.js` propone scambi di camere (stessa tipologia, solo soggiorni non ancora iniziati) tra Matarese e le altre cameriere, per pareggiare il **carico pesato** (`_hkDayScore`) giorno per giorno — non sui totali di settimana, perché è il singolo giorno che le cameriere si confrontano tra loro.

### Le partenze pesano più del carico generale — `HK_PESO_PARTENZE`

Una partenza pesa già 2 nel carico (2,5 sulle camere Art 1/2/3/8/9/13). Lo squilibrio di un giorno è `|differenza carico| + HK_PESO_PARTENZE × |differenza partenze|`, e una mossa viene proposta solo se **migliora** questo punteggio complessivo (mai peggiora la settimana).

Le cameriere non ragionano in carico pesato — è un concetto astratto per loro — guardano il numero di partenze assegnate a testa: "perché io ne ho di più?". `HK_PESO_PARTENZE` era 3 (bastava a spareggiare a parità di carico), ma troppe mosse che pareggiavano perfettamente le partenze venivano scartate perché peggioravano di poco il carico generale altrove, risultando in un guadagno complessivo negativo — pochi suggerimenti mostrati. Alzato a **8** (una partenza in meno/in più vale come 4 camere intere di carico): il motore ora accetta anche mosse che peggiorano il carico pur di pareggiare le partenze, proponendo più soluzioni.

Alzare ulteriormente `HK_PESO_PARTENZE` rende il bilanciamento delle partenze ancora più prioritario rispetto al carico; abbassarlo torna a dare più peso al carico generale.

### Soglie di "sbilanciato" (non toccate da questo cambio)

- Un giorno entra tra i `sbilanciati` solo se `|pM-pA|>=2` (uno scarto di 1 è inevitabile con un totale dispari e nessuno lo percepisce come ingiusto).
- Col focus su un giorno specifico, è "sbilanciato" solo se `|pM-pA|>=2`. Fino al 28/10/2026 bastava anche `|cM-cA|>=2`: vedi "Solo le partenze" più sotto.

### Vincoli strutturali

- Solo camere della **stessa tipologia** possono essere scambiate (mai tra tipologie diverse) — vincolo non negoziabile, unico bacino da cui `hkSuggestMoves()` pesca le camere candidate per tutti e tre i tipi di mossa (sposta/scambia/catena).
- `HK_TIPI_FISSE`/`HK_CAMERE_FISSE` (Junior Suite, Suite: Art 1,2,3,8,9,13) non si spostano mai.
- **`spostabile(b)` = soggiorno con arrivo DOPO oggi** (`b.start>todayIdx`, non `>=`): un arrivo previsto **proprio oggi** non va mai proposto come riassegnabile, anche se il check-in non è ancora avvenuto — reception/HK possono già lavorare su quella camera per la giornata odierna, quindi spostarla creerebbe confusione operativa. Restano fuori sia gli ospiti già in casa sia gli arrivi di oggi.

- **Oggi non si propone mai** (26/09/2026): siccome si spostano solo soggiorni che arrivano dopo oggi, nessuna mossa può cambiare le partenze o il carico di oggi. `_hkPrimoGiorno()` = indice di oggi + 1 (0 se oggi non è nel Piano): da lì partono `sbilanciati`, il punteggio della settimana e i pulsanti dei giorni del pannello "Come bilanciare". Oggi e i giorni passati non hanno pulsante, e se il giorno selezionato in cima è oggi (quello con cui si apre la vista) i suggerimenti aprono direttamente domani. La "Suddivisione cameriere" in cima resta invece su oggi.

- **Anche dalle Altre a una camera di Matarese libera** (01/11/2026): il giro di `hkSuggestMoves` parte dalle camere di Matarese (A sempre lato Matarese), quindi un soggiorno delle Altre arrivava da lei solo come contropartita di uno scambio. Ven 6/11 a 2 · 5, con Art 5 vuota tutta la settimana e Art 6 libera, non proponeva niente. Ora c'è anche lo `sposta` inverso (camera delle Altre → camera di Matarese libera, stessa tipologia, mai JS/SUI, solo soggiorni `spostabile`): `m.from` è la camera delle Altre, il resto (righe, "Fatto nel PMS", resa) è uguale. Controlli: "Bilanciamento: dalle Altre a una camera di Matarese libera".

Se non c'è nessuna mossa possibile, `out.ostacoli` spiega camera per camera perché (tipologia senza corrispettivo dall'altro lato, oppure occupata in quelle notti).

### "Occupata" non vuol dire bloccata — anche con più di un occupante

Una camera candidata occupata in quelle notti non è automaticamente uno scarto: se c'è **un solo** soggiorno che si sovrappone, il motore prova già uno scambio diretto (`tipo:'scambia'`) o una catena a tre (`tipo:'catena'`, il soggiorno che occupa si sposta in una terza camera libera della stessa tipologia). Prima però, se la camera candidata era occupata da **più soggiorni diversi** sovrapposti in periodi differenti, il motore rinunciava subito senza nemmeno provare.

Aggiunto un quarto caso, `tipo:'catena-multi'`: se tutti gli occupanti in conflitto sono spostabili (nessuno già in casa), il motore prova a ricollocare **ognuno** in una camera libera diversa della stessa tipologia (assegnazione greedy, una camera a testa — niente scambi incrociati tra loro, per restare un'operazione eseguibile a mano nel PMS). Se anche solo uno degli occupanti non trova posto altrove, la mossa non viene proposta (mai un suggerimento che in pratica non si può eseguire).

**La camera di partenza (A) stessa è una destinazione valida** per uno degli occupanti multipli di B: si è appena liberata con la partenza di X, quindi va inclusa tra i candidati (`candidatiMulti=[A, ...altre stesso tipo]`), non solo le "terze camere". Prima A era esclusa a priori (`usate=new Set([A,B])`), scartando soluzioni valide quando uno dei soggiorni sovrapposti in B poteva semplicemente entrare nella camera appena svuotata. Ogni candidato riceve al massimo un occupante (nessuna verifica di compatibilità tra due occupanti nella stessa camera di destinazione, anche se in teoria non si sovrappongono tra loro — semplificazione voluta, per restare un'assegnazione facile da eseguire a mano).

**Etichette leggibili**: `HK_TIPO_LABELS`/`_hkTipoLbl()` traducono i codici grezzi del Piano ("AS SUP"→Superior, "AS DLX DP"→Deluxe) ovunque una tipologia viene mostrata nei suggerimenti e nella diagnostica ostacoli.

**Diagnostica più precisa**: il messaggio "occupata in quelle notti" era generico e non distingueva perché il blocco fosse reale. Ora, guardando la prima camera candidata come esempio rappresentativo (non un'analisi esaustiva di tutte), il messaggio specifica: occupata da un ospite già in casa, occupata da un soggiorno che non entra altrove, occupata da più soggiorni incluso un ospite già in casa, oppure occupata da più soggiorni sovrapposti non ricollocabili tutti.

### Scambio in blocco — tutta la settimana tra due camere, non un soggiorno alla volta

Tutti i tipi di mossa sopra ragionano su **un singolo soggiorno** che si sposta. Ma spesso la richiesta reale è diversa: "scambia Art 11 con Art 14 per tutta la settimana" — cioè scambiare **tutte** le prenotazioni future delle due camere in un colpo solo, non una alla volta. Prima questo tipo di mossa non veniva cercato affatto.

`tipo:'scambio-blocco'`: per ogni coppia di camere A/B della stessa tipologia con almeno un soggiorno futuro ciascuna, prende **tutte** le prenotazioni future di A (`spostabile`) e le scambia con tutte quelle future di B — chi è già in casa (non spostabile) resta fisicamente dov'è, non viene mai toccato. È sempre strutturalmente valido (stessa tipologia) **a patto che** i soggiorni futuri di A entrino tra gli ospiti già in casa di B e viceversa (verificato con `_hkFits`, altrimenti scartato — mai un suggerimento che creerebbe una doppia prenotazione).

Nato da un caso reale: l'utente indicava una data (evidenziata come "oggi" nel Piano) in cui un soggiorno breve aveva appena fatto check-in/check-out lo stesso giorno (turnover), seguito da un soggiorno più lungo che iniziava il giorno dopo — lo scambio che l'utente aveva in mente riguardava **l'intera sequenza futura della camera**, non il singolo soggiorno più lungo. Verificato con test sintetico: scambio valido quando i soggiorni futuri non si sovrappongono con chi è già in casa nell'altra camera, correttamente scartato quando lo farebbero.

**Non filtrato sul singolo giorno in focus**: `valuta()` scarta le mosse su un singolo soggiorno se non migliorano proprio il giorno selezionato (`hasFocus`) — corretto per sposta/scambia/catena/catena-multi, che riguardano un giorno alla volta. Ma `scambio-blocco` riguarda **tutta la settimana** per costruzione: filtrarlo sul giorno in focus lo scartava ingiustamente anche quando migliorava tutti gli altri giorni della vista settimanale. Per questo tipo di mossa il filtro per-giorno è disattivato (basta il guadagno complessivo sulla settimana, già verificato); `gFocus` viene comunque calcolato per l'ordinamento (a parità di guadagno, si preferisce comunque la mossa che aiuta anche il giorno che si sta guardando), solo non usato per scartarla. La ricerca stessa non è mai stata limitata a coppie di camere specifiche — cicla già su tutte le camere `ART` della stessa tipologia.

**`m.start` di uno scambio in blocco NON è l'inizio di un soggiorno** (fix 03/09/2026). È il primo giorno toccato dallo scambio, calcolato come minimo fra i soggiorni futuri di **entrambe** le camere — quindi può benissimo venire dall'altra. La riga del suggerimento lo mostrava però con la stessa formula degli altri tipi di mossa (`soggiorno ${lbl(m.start)} → ${lbl(m.end)}`), e siccome `end` non esiste per un blocco si leggeva:

> `Art 12 ⇄ Art 14 (tutta la settimana)` — *soggiorno Sab 5/9 → —*

mentre il 5 settembre **Art 12 era vuota**: il suo unico soggiorno futuro cominciava martedì 8, e il 5 veniva da Art 14. La mossa era corretta (proprio perché Art 12 è libera da sabato a lunedì può accogliere i soggiorni di Art 14), **a sbagliare era solo il racconto** — che è il caso peggiore: chi verifica sul Piano trova la camera vuota e smette di fidarsi dell'intero pannello.

Ora la mossa porta i periodi veri di ciascuna camera (`perA`/`perB`, costruiti da `_hkPeriodo`) e la riga li elenca: *"Art 12 cede 1 prenotazione (Mar 8/9 in poi) · Art 14 cede 3 prenotazioni (Sab 5/9 → Dom 6/9, …)"*. Il prefisso `soggiorno …` non viene più stampato per questo tipo di mossa. `end:null` significa soggiorno ancora aperto a fine settimana e si scrive *"in poi"*, non una data di partenza inventata. `m.start` resta per l'ordinamento e per la chiave di deduplicazione.

**Regola che ne esce**: una mossa che tocca più soggiorni non ha un "soggiorno" da esibire. Aggiungendo un nuovo tipo di mossa, se non riguarda un singolo soggiorno non riusare `periodo` — porta i suoi periodi veri.

Coperto da **13 controlli** in `test/controlli.js` ("Bilanciamento camere: lo scambio in blocco non inventa soggiorni"), verificati sabotando sia la riga sia i periodi: 1 e 6 falliscono.

### "Ci sono altre possibilità?" — mostra alternative già calcolate, non ne cerca di nuove

`hkSuggestMoves()` calcola sempre **tutte** le mosse valide e migliorative, poi le taglia a `maxN` (default 3) — `out.totMosse` tiene il conteggio prima del taglio, `out.mosse` è la lista tagliata. Il bottone "Ci sono altre possibilità?" (visibile solo se `totMosse>mosse.length`, altrimenti non c'è nulla in più da mostrare) chiama `hkSuggMore()`, che alza `_hkSuggMoreN` di 5 e rirenderizza — non ricalcola l'algoritmo da capo con criteri diversi, semplicemente alza il tetto e mostra alternative che esistevano già. `_hkSuggMoreN` si azzera in `pianoNavRender()` solo quando il giorno selezionato **cambia davvero** (non ad ogni refresh del polling sullo stesso giorno, altrimenti l'espansione sparirebbe da sola pochi secondi dopo averla aperta).

---

### Come si legge un suggerimento (rifatto il 03/09/2026)

Prima l'azione era una frase ("sposta prima X, poi Y") e a destra quattro numeri senza
etichetta: l'ordine delle operazioni andava ricostruito ogni volta, **molte volte al giorno**.

Ora ogni spostamento è una **riga a sé, da eseguire dall'alto in basso**, sotto intestazioni
fisse `SPOSTO` / `QUANDO` / `COSA CAMBIA`. Camera di partenza grigia, camera di arrivo blu
piena: la direzione si vede senza leggere. Quando i passi sono più d'uno compaiono numerati,
con l'etichetta ambra "N spostamenti, in quest'ordine".

**Le partenze sono l'obiettivo, il carico è un dettaglio.** Le cameriere confrontano fra loro
le partenze pro capite: il carico (lavoro pesato, con le fermate che valgono meno di una
partenza) è una grandezza interna al motore. Ogni giorno toccato mostra quindi sempre le
**partenze** prima → dopo; il carico si nomina solo quando le partenze non cambiano ("cambia
solo il carico"), altrimenti la riga sembrerebbe senza effetto. L'esito in alto a destra
nomina la cosa e il giorno ("pareggia le partenze di Sab 5/9"), ed è costruito sui giorni in
cui le partenze cambiano davvero, non sul primo dell'elenco.

**Lo scambio in blocco** elenca una riga **per prenotazione**, ciascuna con le sue date. Il
viaggio di ritorno (le prenotazioni dell'altra camera) non è un passo: è una conseguenza
obbligata, detta una volta sola in una riga — elencarla raddoppiava le righe senza aggiungere
una decisione.

**Selettore dei giorni nell'intestazione**: gli stessi sette pulsanti del pannello in alto
(chiamano `pianoNavRender()`, non un secondo stato), con sotto ciascuno le **partenze del
giorno** `Matarese · Altre`, verdi se in pari e rosse se sbilanciate. Soglia identica a quella
del motore (≥2 di scarto): uno di scarto con numeri dispari è inevitabile, segnarlo in rosso
manderebbe a cercare una soluzione che non esiste. I giorni passati sono in grigio.

**Terza riga: quante mosse ci sono per quel giorno** (06/09/2026). Le partenze dicono se il
giorno è **storto**, non se c'è **qualcosa da fare**, e sono due cose diverse: un giorno con
le partenze in pari può avere mosse (il motore guarda anche il carico — è il caso della
schermata che ha fatto nascere la riga: `8 · 8` verdi ma *da sistemare*, carico 17,5 · 20,5),
e un giorno rosso può non averne nessuna (tipologie tutte da un lato, camere occupate).
L'unico modo di saperlo era **aprire i giorni uno per uno**, ogni giorno.

Ora ogni pulsante porta `2 mosse` in ambra, oppure **`—`** dove non c'è niente da proporre.
Il trattino si stampa sempre: se la riga comparisse solo dove c'è qualcosa, un giorno senza
mosse sarebbe indistinguibile da uno non ancora calcolato, e i pulsanti avrebbero altezze
diverse fra loro. La didascalia (`title`) dice la stessa cosa a parole.

**Costa poco, e per un motivo preciso**: `hkSuggestMoves` esce subito (`return out`) per un
giorno passato o già in pari, quindi il giro completo del motore lo pagano **solo i giorni
davvero sbilanciati** — misurato ~20 ms per tutta la settimana su un piano da 20 camere,
contro i 2 ms di una chiamata sola. Il giorno aperto non si ricalcola: il suo conteggio è
già in `s.totMosse`. Se un domani il motore perdesse quell'uscita anticipata, questa riga
diventerebbe cara: è la condizione da non toccare.

**Il numero non può mentire**: dev'essere quello che si trova aprendo quel giorno
(`s.totMosse`, il conteggio *prima* del taglio a `maxN`). Una chip che promette suggerimenti
e poi non ne mostra è peggio di nessuna chip — si smette di fidarsi del pannello e si torna
ad aprirli tutti a mano. È l'invariante verificata dai controlli.

Coperto da **13 controlli** in `test/controlli.js` ("Bilanciamento camere: le chip dicono
dove ci sono suggerimenti"), verificati con tre sabotaggi (la chip non dichiara mai niente;
conta il giorno sbagliato; riga vuota invece del trattino): 3, 4 e 1 falliscono.

**Giorno per giorno = solo mosse che migliorano quel giorno** (28/10/2026). Prima gli
`scambio-blocco` saltavano il filtro sul giorno in focus e comparivano col badge grigio
*non tocca \<giorno\>*. Caso reale: Gio 29/10 a 1-4, e il pannello elencava due scambi in
blocco *non tocca Gio 29/10 — cambia solo il carico* di martedì. Il QM: "così mi fai perdere
solo tempo". L'eccezione è tolta: le mosse sulla settimana intera stanno nel **Piano della
settimana**. **Non reintrodurla.**

Lo stesso giorno: se le partenze del giorno sono **tutte di ospiti già in casa** (sempre il
caso di domani: chi parte domani è già arrivato), il pannello lo dice in una frase
("Nessuno spostamento possibile: le partenze di … sono tutte di ospiti già in casa") invece
dell'elenco camera per camera. Il motivo per camera usa `spostabile` (arrivato oggi = in
casa), non più `start<oggi`, che mandava gli arrivi di oggi nella diagnosi sbagliata. Il
consiglio "scambi tra tipologie diverse" compare solo se il blocco è davvero la tipologia.
Controlli in `test/controlli.js` ("giorno per giorno solo mosse che aiutano quel giorno").

---

## "Fatto nel PMS", Piano della settimana, partenze del mese, avviso (27/09/2026)

**Fatto nel PMS** (`hkSegnaFatto`, chiave condivisa `qm_hk_fatte`, fusione a tre come gli
altri elenchi condivisi, riletta a ogni giro da `_qmSyncGiro`). Una mossa fatta diventa
`{id,ts,cat,righe:[{da,a,s,e}]}`: ogni soggiorno spostato, riconosciuto da camera + data
d'arrivo (`s`, dd/mm/yyyy — non l'indice: il Piano nuovo può partire da un altro giorno).
`renderRoomDivision` disegna sul **Piano effettivo** (`_hkPianoEffettivo`): il Piano caricato
con quegli spostamenti applicati; per la durata del disegno `pianoData` è quello effettivo e
`_hkPianoVero` il caricato. Il resto di Compass vede il Piano caricato. Esiti per mossa:
`attesa` (ancora dov'era: si applica), `nelPiano` (il Piano nuovo lo contiene: esce
dall'elenco), `sparito` (né dov'era né dove doveva andare: riga ambra "Non trovato", pulsante
Togli; solo col Piano di prima della spunta), `fuori` (date fuori dal Piano: esce). In uno scambio i soggiorni si tolgono tutti
prima di rimetterli, perché possono arrivare lo stesso giorno.

**Una mossa fatta non si applica due volte** (01/11/2026). Una partenza sull'ultimo giorno del
Piano non ha data (`fine`=null, e `_hkRigheDaMossa` scrive `e:null`) e quindi "andava bene" per
qualunque riga. Caso vero: Art 7 → Art 15 (Gio 5 → Ven 6/11) già nel Piano nuovo, ma in Art 7
c'era un altro soggiorno Gio → Sab: la riga lo prendeva per "ancora dov'era", la mossa restava
`attesa` e veniva applicata una seconda volta (Sab 7/11 3·5 invece di 4·4, Ven 3·4 invece di
2·5). Ora `_hkPianoEffettivo` riconosce in **due giri**: prima solo le corrispondenze con la
data di partenza uguale (camera di partenza, poi camera d'arrivo), poi le righe rimaste con la
tolleranza; un soggiorno già riconosciuto da una riga non si riusa per un'altra della stessa
mossa. Controlli: "partenza sull'ultimo giorno" in `test/controlli.js`.

**Piano caricato dopo la spunta: la spunta è superata** (10/11/2026, sostituisce la regola del
03/11). Il 03/11 una mossa fatta solo in parte restava in elenco col Piano nuovo già caricato,
in ambra "Non risulta nel nuovo Piano" passo per passo ("già nel Piano" / "ancora in Art N"),
e una non ritrovata diceva "Non trovato nel nuovo Piano". Il QM, dopo aver fatto le modifiche
nel PMS e ricaricato il Piano, la trovava un'informazione che non serve. Ora in
`_hkPianoEffettivo`, se `_ts` del Piano è **dopo** `ts` della spunta, l'esito è `superata`:
la spunta non si applica, non si mostra e `_hkFattePulisci` la toglie. Il Piano nuovo è la
verità: se lo spostamento non risulta fatto, il motore lo ripropone da solo. Le mosse virtuali
del Piano della settimana non hanno `ts` e non sono toccate. "Non trovato nel Piano" e "Camera
ora occupata" restano solo col Piano di prima della spunta. Controlli: "Piano caricato dopo la
spunta" in `test/controlli.js`. **Non reintrodurre** l'avviso "Non risulta nel nuovo Piano".

**Piano della settimana** (`hkPianoSettimana`, selettore "Giorno per giorno / Piano della
settimana", preferenza del browser `hkModo`): la mossa migliore sull'intera settimana, poi la
migliore sul Piano con quella mossa, fino a 8 passi o finché non migliora più. Il pulsante
"Fatto nel PMS" c'è solo sul primo passo: gli altri sono calcolati sul Piano dopo i precedenti.

**Partenze del mese** (`qm_hk_mese`, `{ 'YYYY-MM-DD': {m,a} }`, elenco condiviso): a ogni
disegno si registrano i giorni del Piano effettivo fino a oggi (partenze + cambi, come
"Totale settimana"); si scrive solo se cambia qualcosa. Il riquadro mostra il **mese intero**: i
giorni passati registrati più quelli ancora in programma nel Piano fino a fine mese
(`_hkMeseTotali(oggi,piano)`) — solo i passati davano "Matarese 5" quando il Piano ne
mostrava 17 da domani al 30 (28/09/2026). Il conto parte dal **28/09/2026**
(`HK_MESE_DAL`, scelta del QM): prima non esiste. Spareggio nel motore: a parità di beneficio, se Matarese è in
credito nel mese vince la mossa che le toglie più partenze (`dM`), e viceversa.

**Avviso** (`_hkAvvisoHtml`): in cima alla vista, solo se nei prossimi tre giorni c'è uno
squilibrio di almeno 2 partenze **e** ci sono mosse possibili. "Vedi le mosse" apre il giorno
in modalità giorno per giorno e scorre ai suggerimenti (`hkVaiAlGiorno`).

I pulsanti dei giorni chiamano `hkGiorno(i)` (torna a "giorno per giorno"), non più
`pianoNavRender(i)` direttamente. Controlli: "Bilanciamento: mosse fatte nel PMS, piano della
settimana, mese" in `test/controlli.js`.

### Operativa HKP: SoulArt e Boutique (ditta esterna) — 28/09/2026

Da settembre 2026 le camere del Boutique (200) le pulisce una ditta esterna: Betty (BE), Rita
(RI), Tiziana (TI), Martina (MA), Pina (PI, aggiunta il 04/10/2026) in `HKP_HW_NAMES`, sigle della ditta in `HKP_DITTA_ESTERNA` (con DI). Arabella (AR, 04/10/2026) è solo un nome in `HKP_HW_NAMES`: conta come interna.
Nel tab Camere della SoulArt le card del periodo sono divise **per area**: "SoulArt" (camere
Art) e "Boutique · ditta esterna" (camere 200 e San Liborio — Liborio sta col Boutique come nel
Bilanciamento). Nel mese del passaggio (`HKP_MESE_PASSAGGIO='2026-09'`) le interne che
compaiono nelle 200 hanno bordo e sigla ambra e l'etichetta "interna", e stanno tutte insieme in un gruppo a parte
("Interne che a settembre hanno lavorato nelle 200") sotto le card della ditta. De Masi (CD) e Daniela
(DA) escono dall'azienda dopo settembre: restano nei nomi per i mesi passati.
Le card dei simboli (camere libere, ripassi, non disturbare) hanno una sezione loro, "Camere libere,
ripassi e non disturbare", sotto quelle delle cameriere.
Nel tab Camere della SoulArt quella sezione è divisa per struttura (SoulArt / Boutique · ditta esterna,
`symArt`/`symBou`). In Bilanciamento Camere il "Riepilogo Housekeepers Boutique" evidenzia e raggruppa
le interne nelle 200 nel mese del passaggio, come Operativa HKP.
**San Liborio resta alle interne** (28/09/2026): dal 21/09/2026 (`HKP_DATA_PASSAGGIO`) la riga LIBORIO conta
con la SoulArt — card delle cameriere e LIB/ND/RP — prima col Boutique (`_hkpAreaSoulArt(p,row,giorno)`,
usata da Operativa HKP e dai riepiloghi del Bilanciamento).
La scritta del riempimento segue lo spostamento (`_hkpCapienza`): 22/11 camere fino ad agosto, "22 camere, 23 dal 21/9"
e "11 camere, 10 dal 21/9" a settembre, 23/10 da ottobre.
Titoli: "SoulArt · San Liborio" e "Boutique 200 · ditta esterna" (la ditta ha solo le 200).
**Griglia Camere: San Liborio nel riquadro ART 8–9 / 13–21** (04/10/2026). Si cambia solo come si
**mostra** (`HKP_ROOMS.sa.vistaCamere`, letta da `hkpNRigheVista`): le celle sono salvate per posizione
nella lista `camere` (`camere:{ri}_{giorno}`, LIBORIO = riga 32), che **non va riordinata** — spostare
LIBORIO lì sposterebbe di una riga i dati di tutte le 200 in tutti i mesi. Griglia e stampa usano la
vista; le frecce/Invio si muovono per posizione a schermo (`data-vi`), non per `data-ri`.
**Clic su una card cameriera** (04/10/2026): le sue caselle nella griglia si colorano d'arancio
(`hkpNEvidenzia` → `_hkpNEvidApplica`, classe `td.hkp-evid`); secondo clic sulla stessa card spegne.
Conta l'area della card: dalla card SoulArt solo camere ART e San Liborio (dal 21/09), dalla card
Boutique solo le 200. È **solo colore, non selezione**: con `_hkpNsel` un Canc per sbaglio
cancellerebbe tutte le sue camere del mese. Si rimette dopo ogni ridisegno. Le card del
Bilanciamento Camere non sono cliccabili (lì non c'è la griglia): il 6° parametro `area` di
`hkpMonthlyCameriereHtml` lo passa solo Operativa HKP.

### Revisione del 28/09/2026 — difetti trovati e chiusi

- **Scambio fra soggiorni con lo stesso giorno d'arrivo.** Il soggiorno si riconosceva solo
  da camera + arrivo: caricato il Piano nuovo, nella camera di partenza c'era l'ALTRO
  soggiorno con la stessa data, la mossa risultava "ancora da fare" e veniva applicata al
  contrario (i numeri disfacevano lo scambio vero). Ora conta anche la partenza (`r.e`),
  quando è nota: non lo è sull'ultimo giorno del Piano, dove non si distingue una partenza
  da un soggiorno che continua.
- **Camera d'arrivo occupata nel frattempo** (nuova prenotazione nel PMS): applicare la mossa
  metteva due ospiti nella stessa camera. Ora l'esito è `conflitto` — riga ambra "Camera ora
  occupata", i numeri non la contano, pulsante Togli.
- **Ridisegno a vista nascosta.** Il polling richiama `pianoNavRender` ogni minuto, e con lui
  il Bilanciamento: Piano della settimana, conteggio mosse per giorno e avviso giravano anche
  con la vista chiusa, su ogni postazione. Ora `renderRoomDivision` disegna solo se la vista è
  aperta (registra comunque le partenze del mese) e `setView('room-division')` la ridisegna
  all'apertura.

### Soggiorni oltre il Piano e proposte doppie (28/10/2026)

- **Partenza inventata.** Un soggiorno ancora in corso all'ultimo giorno del Piano (`openEnd`)
  veniva scritto "Dom 1/11 → Mar 3/11" anche se l'ospite partiva il 5/11: `m.end` di un
  soggiorno aperto è l'ultimo giorno del Piano, non una partenza. Ora le mosse portano
  `xOpen`/`yOpen` (e `open` nei `vias`) e la riga dice **"Dom 1/11 in poi"** (`perTxt`, come lo
  scambio in blocco), con l'avviso "il Piano finisce lì, le notti dopo vanno controllate nel
  PMS": oltre il Piano Compass non sa se la camera d'arrivo è libera.
- **Proposte identiche.** "Art 12 → Art 14" e "Art 6 → Art 14", stesse date e stesso effetto,
  comparivano una sotto l'altra (e così le varianti verso Art 16). La deduplicazione guardava
  solo `from>to>start`; ora tiene una sola mossa per **firma** (`_firma`: tipo, date dei
  soggiorni, aperto/chiuso, e partenze/carico di ogni giorno dopo la mossa). Lo scambio in
  blocco resta fuori dalla firma.

Controlli: "Bilanciamento camere: chi resta oltre il Piano non parte l'ultimo giorno",
provati sabotando la riga (2 falliscono) e la firma (1 fallisce).

**Prenotazioni gemelle (stesse date in due camere)** — `_hkStessoPeriodo`. Esempio del QM:
Art 12 e Art 14 dal 2/11 al 3/11, e la proposta "1) Art 14 → Art 16, 2) Art 12 → Art 14",
cioè un giro lungo per "Art 12 → Art 16". Ora:
- **catena** e **catena-multi**: se il soggiorno che sta in mezzo ha le stesse date di quello
  da spostare, la mossa non si propone (resta lo spostamento diretto);
- **scambio** fra gemelle: già escluso (non cambia niente, guadagno zero), ora anche esplicito;
- **scambio in blocco**: le coppie gemelle restano dove sono (`m.gemelle`, detto nella riga);
  se resta un lato solo diventa "spostamento in blocco" (passi = prenotazioni di B che vanno
  in A), purché i soggiorni siano almeno due (uno solo è già uno spostamento).
Il controllo dello scambio in blocco del 03/09 usava proprio due gemelle (Art 12 e Art 14 da
Mar 8/9 in poi): il caso è stato cambiato (Art 14 arriva mercoledì).
Controlli: "Bilanciamento camere: mai uno scambio fra prenotazioni identiche" (sabotando la
catena 1 fallisce, sabotando il blocco 4).

### San Liborio con la SoulArt nell'app Housekeeping e nell'Overview (06/10/2026)

Nell'app `housekeeper.html` San Liborio sta sotto "SoulArt Hotel - San Liborio": le sue camere vanno fra le
"Altre housekeeper" e nei conteggi SoulArt (anche nell'anteprima dei giorni successivi); il Boutique resta da
solo ("Boutique Hotel", ditta esterna). Stessa cosa nel riquadro Housekeeping dell'Overview di Compass
(`renderPianoGiorno`: "SoulArt - San Liborio" e "Boutique").

### App Housekeeping: schede per cameriera (06/10/2026)

Disegno "idea A" approvato dal QM. Per ogni struttura: tre numeri (partenze, fermate, camere) con icone a linea,
poi una **scheda per cameriera** — "Matarese", "Altre housekeeper" (SoulArt + San Liborio), "Ditta esterna"
(Boutique 200) — con a destra il riquadro arancione delle **partenze** (numero grande), sotto il nome le fermate
e il **carico** (`hkCarico`: partenza 2, fermata 1; Art 1-2-3-8-9-13 2,5 e 1,5, come Compass), e le camere in
due gruppi, "Partenze" (⇄ = con arrivo) e "Fermate". Camere SoulArt sempre "Art N", Liborio "San Liborio".
Icone (`hkIco`) al posto delle emoji, "B" di Booking come in Compass (`HK_BK`), legenda in fondo. Tolte
`renderRoomDetail` e `renderKpi` (vecchio disegno). Il riquadro di confronto del carico in alto è stato provato
e scartato dal QM.
Tolti su richiesta del QM (06/10/2026) la legenda in fondo e il riquadro "Totale giorno — entrambe le strutture".

Numeri ingranditi (06/10/2026): tessere 30px, partenze della scheda 30px (40 provato e scartato), camere 17px, anteprime 26px.

**Settimana nella scheda** (06/10/2026, variante B): sotto fermate e carico, "Settimana: N partenze · N fermate · N totale"
(`hkSettimana`), Altre con San Liborio. In Compass "Totale settimana" e il grafico del carico usano ora
`_hkSplitConLiborio` (San Liborio fra le Altre), così app e Compass danno gli stessi numeri; il motore dei
suggerimenti resta sulle sole camere Art.
Testata della scheda (06/10/2026): "INDICE DI CARICO OGGI" con la pillola azzurra (bilancia + numero), poi "CARICO
SETTIMANA" con partenze · fermate · totale della settimana. Le fermate del giorno non sono più nella testata.


### Niente giri a vuoto fra camere (28/10/2026)

Caso reale: il pannello faceva spostare una prenotazione da Art 15 ad Art 5 e un'altra con
**le stesse date** da Art 5 ad Art 17. Art 5 resta com'era, 15 e 17 sono dallo stesso lato:
due passaggi nel PMS che non cambiano niente. `_hkGiroAVuoto` in `hkSuggestMoves` scarta ogni
mossa che fa uscire da una camera un soggiorno con le stesse date di uno che ci entra, sia
dentro la mossa stessa sia rispetto agli spostamenti già segnati **Fatto nel PMS** e ai passi
precedenti del **Piano della settimana**. Vale anche al contrario: non rientra in una camera un
soggiorno con le stesse date di uno appena uscito (così il motore non propone nemmeno di
annullare uno spostamento fatto). La memoria la scrive `_hkPianoEffettivo` in
`piano._hkMossi` (`entrate`/`uscite` per camera); col Piano nuovo caricato gli spostamenti
fatti escono dall'elenco e la memoria si azzera. Controlli in `test/controlli.js`
("niente giri a vuoto fra camere").

### Solo le partenze (28/10/2026)

Caso reale, Piano del 28/10: Mar 3/11 con le partenze **1 · 1** ma il carico 7 · 4 era
*da sistemare*. Proponeva uno scambio Art 5 ⇄ Art 15 e uno scambio in blocco Art 5 ⇄ Art 17,
tutti e due *non cambia le partenze, alleggerisce solo il carico*. Il QM: "non hai risolto".
Ora il motore propone una mossa **solo se migliora le partenze**: sulla settimana (somma
degli scarti `|pM-pA|` dai giorni proponibili) e, in "Giorno per giorno", proprio del giorno
scelto. Un giorno è da sistemare solo per le partenze (scarto ≥2); se nessun giorno lo è,
`hkSuggestMoves` esce subito. Il carico resta solo come spareggio nell'ordinamento
(`guadagno`). Questo supera la riga "carico" del 06/09 (8 · 8 verdi ma *da sistemare*): quel
caso oggi non propone niente, **di proposito**.

Conseguenza: spostare da solo un soggiorno che continua oltre il Piano non cambia nessuna
partenza, quindi compare solo dentro uno scambio.

Provato sul PDF vero (`parsePianoItems` sulle parole di `pdftotext -bbox-layout`): prima
2 mosse su Mar 3/11 e 1 passo nel Piano della settimana, dopo nessuna; Gio 29/10 dice che le
partenze (Art 14, 16, 18, 21) sono tutte di ospiti già in casa.

### Numeri in alto dal Piano (05/11/2026)

Caso reale: SoulArt **12 camere** nelle tessere in alto, **14** nelle schede delle cameriere. Le schede
leggevano già il Piano (`qm_piano`), le tessere e l'anteprima dei prossimi giorni invece `qm_hk_soul`/`qm_hk_bout`,
la copia dei conteggi che `hkpDeriveFromPiano` in Compass ricava dal Piano e che può restare indietro (scritta solo
se cambia, confrontando con la copia locale di quella postazione). Ora `hkContaPiano` conta dal Piano anche le
tessere e l'anteprima (cambio = partenza, San Liborio con la SoulArt); i conteggi salvati servono solo per un giorno
che il Piano non ha. Controllo in `test/esegui.sh` ("numeri in alto … dal Piano").

### San Liborio nelle tessere del Bilanciamento (18/11/2026)

Caso reale: dom 22/11/2026 San Liborio in partenza, ma la tessera del giorno diceva **6 · 7**
invece di **6 · 8**: `hkSuggestMoves` contava solo le camere Art. Il QM: San Liborio è **sempre
delle Altre housekeeper** e **non entra mai negli spostamenti**. Ora in `hkSuggestMoves`, dopo
`hkDayTotalsFrom`, le partenze/cambi di `giorni[i].liborio` si sommano a `pA` e il carico
(partenza 2, fermata 1) a `cA`: è un carico fisso, le simulazioni (`_hkEffetto`) partono da lì e
muovono solo le Art (`ART` = camere `Art …`). Anche il conteggio del mese (`_hkMeseRegistra`,
`_hkMeseTotali`) e le schede Matarese/Altre del giorno usano `_hkSplitConLiborio`. I giorni del
mese già registrati prima del 18/11 e non più nel Piano restano senza Liborio. 5 controlli.

**Schedine** (18/11/2026, QM): sotto le mosse, «con S. Liborio» in oro nei giorni in cui San Liborio è **in partenza** (non per le fermate). La riga c'è su tutte le schedine solo se almeno un giorno ce l'ha, così restano alte uguali; il suggerimento al passaggio del mouse lo ripete. 2 controlli.

### Numero della camera nelle caselle (21/11/2026)

Nella griglia **Camere** di Operativa HKP ogni casella ha, in alto a sinistra, il numero della
camera piccolo e sbiadito (`_hkpNumCella`, `.hkp-num-cella` in `style.css`): **A01…A22** per le
camere Art della SoulArt, **201…** per il Boutique, **LIB** per San Liborio. Sta sotto la casella
di testo (z-index), non entra nei dati e non si stampa. Variante «B» scelta dal QM su anteprima.

Poi (stesso giorno, QM): il numero compare **solo nelle caselle vuote**. Le caselle hanno `placeholder=" "` e il CSS nasconde `.hkp-num-cella` quando l'input non mostra il placeholder (`td:has(> input:not(:placeholder-shown))`): sparisce appena si scrive una sigla e torna se la si cancella, senza ridisegnare.

### Dati di ottobre spariti e salvataggio a caselle (21/11/2026)

Caso reale: il 21/11/2026 il QM ha trovato vuota la griglia di **ottobre dal 21/10**. Il backup su
Drive delle 02:06 dello stesso giorno l'aveva completa (995 caselle, giorni 1–31): i dati sono
spariti in giornata. Causa: `hkpNSave` scriveva sul cloud il **mese intero** di quella postazione
senza rileggere il cloud — una postazione con una copia vecchia di ottobre (un Mac fermo da
settimane) che tocca una casella rimette la sua copia e cancella il resto. Era contro la regola
«mai scrivere un elenco condiviso per intero senza rileggere il cloud».

Ora: `hkpNSetCell` segna le caselle cambiate qui (`_hkpNdirty`); `hkpNSave` → `_hkpNScrivi`
rilegge il cloud, ci applica **solo** quelle caselle (`_hkpNUnisci`) e scrive; senza aver letto
il cloud non scrive e riprova dopo 20 secondi; un salvataggio per volta (`_hkpNcoda`). Anche
`hkpNSyncFromCloud` tiene le caselle non ancora salvate.

**Com'è finita**: dopo il ricaricamento con la correzione i dati di ottobre sono ricomparsi da
soli — sul cloud c'erano ancora; era la **copia di quella postazione** a essere vecchia (e con il
vecchio `hkpNSave` bastava toccare una casella per rimetterla sul cloud e perderli davvero).

**Recupero**: Compass → Sicurezza → «Recupera Operativa HKP da una copia» (`qmHkpRecuperaFile`,
`qmHkpRecuperaEsegui`): si sceglie un `compass-archivio-*.json`, Compass confronta mese per mese
e rimette **solo le caselle che sul cloud sono vuote** (`_qmHkpMancanti`), una scrittura per mese.


### La griglia si apre sulla colonna di oggi (22/11/2026)

Richiesta del QM: *"aprire il modulo con la colonna della data odierna più centrata nel monitor"*.
La griglia Camere / Aree Comuni si apriva sempre dal giorno 1, e a fine mese oggi stava fuori
schermo o sul bordo destro.

- La colonna di oggi ha `data-hkpoggi`. `_hkpNCentraOggi(p)` sposta la parte scorrevole
  (`[data-hkpnr]`) in modo che quella colonna stia al centro dell'area visibile della pagina
  (`.content`), non della sola parte scorrevole: a sinistra gruppo e camera sono fissi.
- Si ricentra **aprendo il modulo** (`setView('hkpsheet')` mette `_hkpNCentra.sa=true`),
  cambiando scheda o mese (`_hkpNPos[p]`='scheda|mese' cambia). Un mese diverso dal corrente
  non ha la colonna di oggi e resta dal giorno 1.
- **Ridisegnando la stessa griglia si resta dove si era**: prima ogni ridisegno (un simbolo
  inserito, il cloud che aggiorna) ripartiva dal giorno 1, sotto le dita di chi lavorava.
- Il limite è quello dello scorrimento: nei primi e negli ultimi giorni del mese la colonna non
  può arrivare al centro esatto (non c'è altro da scorrere), resta il più vicino possibile.

Controlli in `test/controlli.js` ("Operativa HKP: si apre con la colonna di oggi al centro"),
verificati togliendo lo spostamento e il ripristino della posizione.

### Una sigla scritta subito prima di cambiare mese andava persa (23/11/2026)

Trovato in una ricerca di difetti. Il salvataggio di Operativa HKP parte **2 secondi** dopo
l'ultima casella (`_hkpNdebounce`). `hkpNNavMon` faceva solo `clearTimeout`: scrivendo una sigla
e premendo subito la freccia del mese, il salvataggio in attesa veniva **annullato** e la sigla
restava solo in memoria — né sul cloud né in questo browser, persa alla chiusura della pagina.
Ora, se ci sono caselle cambiate, il mese lasciato si salva prima di cambiare (`hkpNSave` fissa
il mese al momento della chiamata).

Nello stesso punto: il nuovo tentativo dopo un errore di rete (20 secondi dopo) chiamava
`hkpNSave(p)`, cioè salvava il mese **mostrato in quel momento**. Ora `hkpNSave(p,mon)` riceve il
mese delle caselle rimaste indietro. Controlli in `test/controlli.js` ("Operativa HKP: una sigla
scritta prima di cambiare mese si salva lo stesso"), verificati togliendo le due correzioni.

### Griglia nello stile di Compass (26/11/2026, QM: «suggerimenti di redesign»)

Testata come Stock e Registration: riga oro «SoulArt Hotel · camere» (`hkpN-sa-k`, cambia con
la scheda) e titolo = mese (`hkpN-sa-titolo`), a destra mese ‹ ›, Salva, Stampa. In
`hkpNRenderGrid`:
- **gruppi come righe di titolo** (`.hkx-banda`) in TUTTE E DUE le tabelle — prima una colonna
  larga a sinistra col `rowspan`. Il nome del gruppo sta nella parte che scorre, fermo a sinistra
  (`position:sticky`). `hkpNSyncRowHeights` allinea per posizione: le righe di titolo devono
  esserci da entrambe le parti (controllo in `test/controlli.js`). Le frecce/Invio usano `data-vi`,
  che le righe di titolo non hanno: i movimenti non cambiano;
- **colonne tutte uguali** (42px) con la lettera del giorno; due sigle («AM/LC») più piccole
  (`.hkx-due`) invece di allargare la colonna; sabato e domenica velati, **oggi in oro**;
- **simboli: i disegni di sempre** (`img/hkp-*.png`, `_hkpNSimbolo`). Le pastiglie (R blu, ND
  rosso…) erano nell'anteprima, il QM le ha scartate («non cambiare i simboli»). La tavolozza
  sopra la griglia usa gli stessi disegni in piccolo; «Cancella» è diventato «Svuota», discreto;
- riga dei totali «Fatte» in fondo (solo le assegnazioni a una cameriera, come prima).
**La stampa (`hkpNPrint`) e l'app `housekeeper.html` non sono cambiate**: usano ancora i disegni.

### Sigle doppie a grandezza piena (27/11/2026)
Il QM: *«con doppio nome non ridurre la dimensione del font»*. Tolta la regola `.hkx-due .hkx-in`
(10,5 px): le sigle doppie (PA/TI, AM/LC, LC/ANU…) hanno lo stesso carattere delle singole (13,5 px).
Perché ci stiano, le colonne dei giorni di `hkpNRenderGrid` non sono più fisse a 42 px:
`_hkpNLargCol(valori)` misura (canvas, `600 13.5px`) la doppia più larga del mese e dà
`max(42, larghezza+6)` — es. AM/LC 51 px, AM/ANT 63 px; senza doppie resta 42. Una doppia più lunga
scritta adesso allarga la colonna al prossimo ridisegno della griglia. Guida di stile aggiornata
(esempio AM/LC a 13 px). Controlli in `test/controlli.js`.

### Numero nel menu accanto a «Bilanciamento Camere» (29/11/2026, QM)

Richiesta del QM: l'avviso «c'è da bilanciare» **nel menu**, accanto alla voce, non nell'Overview.
`_hkNavBadge(vero,pianoEff)` scrive in `#rdNavBadge` (ambra, come il DVR) **quanti dei prossimi tre
giorni** hanno le partenze sbilanciate (scarto ≥2) **e** almeno una mossa possibile:
`_hkGiorniDaSistemare()`, la stessa funzione dell'avviso ambra dentro la vista (`_hkAvvisoHtml`), così
menu e vista dicono la stessa cosa. Nel suggerimento al passaggio del mouse, quali giorni. Si conta sul
**Piano effettivo** (con le mosse segnate «Fatto nel PMS»): un giorno appena sistemato esce dal numero.
Lo chiama `renderRoomDivision` a ogni giro (anche a vista chiusa), ma il conto (`hkSuggestMoves` per
giorno) si rifà solo se cambia la firma: `_ts` e giorni del Piano, mosse fatte, data di oggi. Sparisce
quando non c'è niente da fare. Controlli: «Bilanciamento Camere: numero nel menu», provati sabotando la
firma (1 fallisce) e il conto (2 falliscono).

Proposte discusse e **scartate dal QM** lo stesso giorno (da non riproporre): codice della prenotazione
nei suggerimenti (poche camere, la prenotazione si trova a occhio); «Fatto nel PMS» automatico (lo
segna sempre); tener conto di chi lavora dalla Turnazione (il bilanciamento vale indipendentemente da
chi lavora); suggerire la camera per le nuove prenotazioni (le assegna il PMS, poi si interviene); avviso
nell'Overview (meglio nel menu). Da ricordare: alle cameriere interessa che **il numero di camere** sia
uguale fra l'una e l'altra, non il carico pesato — il motore bilancia già le partenze, il carico è solo
spareggio.

### Partenze pesate per tipologia (29/11/2026, QM)

Il QM: *«l'unica cosa su cui le cameriere non danno fastidio è il tipo di camera: se una ha tre suite
in partenza e l'altra 5 superior, quella che ne ha 5 non dice niente»*, e *«i pesi sono già stati
calcolati»*. Sono quelli del carico: partenza 2, **2,5** in Art 1, 2, 3, 8, 9, 13 (Junior Suite e
Suite). Il motore ora conta le partenze **pesate**: `_hkPesoPart(r)` = 1, oppure 1,25 nelle camere
pesanti. `hkDayTotalsFrom` e `_hkEffetto` portano accanto ai numeri veri `pM/pA` le partenze pesate
`qM/qA` (e `daQ/aQ` negli effetti). Decidono con `qM/qA`: lo squilibrio del giorno (`_hkDayScore`),
«da sistemare» (`_hkSbil`, scarto ≥ `HK_SOGLIA_PART` = 2, come prima), il giorno in focus, se una
mossa migliora le partenze, il verde/rosso dei giorni e «pareggia le partenze di …». **I numeri che si
vedono restano quelli veri** («3 · 5»). Esempio: 3 suite (3,75) contro 5 Superior (5) = 1,25 → in pari;
3 Superior contro 5 Superior = 2 → da sistemare come prima. San Liborio vale 1 (nessun peso suo).
Controlli: «Bilanciamento Camere: partenze pesate per tipologia» (sabotando il peso, 3 falliscono).

**San Liborio, 11 contro 12 camere** (QM, stesso giorno): con San Liborio alle Altre, Matarese ha 11
camere (Art 1-7, 10-12, 22) e le Altre 12 (Art 8, 9, 13-21 e San Liborio, fuori dall'edificio,
occupata poco). Il motore lo tiene già presente: dal 18/11 le partenze di San Liborio si sommano a
quelle delle Altre (`pA`/`qA`, carico fisso, la camera non si sposta), quindi nei giorni in cui parte il
pareggio chiede a Matarese una partenza in più. Nessun peso in più per la distanza: il QM ha chiesto di
usare i pesi già calcolati.

### San Liborio nel riepilogo del mese: «andata N giorni» dall'Operativa HKP (29/11/2026, QM)

Il QM: con San Liborio le Altre hanno 12 camere, Matarese 11, e San Liborio è spesso vuota: va tenuto
presente nel riquadro «Partenze di novembre». Limite dei dati: `qm_hk_mese` salvava solo `{m,a}`; per
le Altre San Liborio non c'è fino al 17/11 e dal 18/11 è dentro `a`, non separabile. Soluzione scelta
dal QM (esatta, senza stime):
- `_hkMeseRegistra` salva ora anche **`l`** = partenze di San Liborio (già comprese in `a`).
- `_hkMeseTotali` restituisce `L` e **`completo`** = ogni giorno passato del mese ha `l`. Solo allora (da
  dicembre 2026) il verdetto si fa **sulle sole Art** (`M` contro `A−L`, «… sulle camere Art») e San
  Liborio si dice a parte («N partenze, contate a parte»). A novembre resta sui totali, con la riga
  «con San Liborio le Altre hanno 12 camere, Matarese 11».
- Riga **«San Liborio a <mese> (1–oggi): andata N giorni»**: dalla griglia Camere dell'Operativa HKP,
  riga LIBORIO (`HKP_RIGA_LIBORIO` = 32: le caselle sono salvate per posizione in `HKP_ROOMS.sa.camere`).
  Andata = **sigla o scopino (RP)**; **LIB, ND, NE** e la casella vuota no (QM: «se lib e nd non è andata,
  solo scopino e sigle dicono che è andata»). `_hkLiborioAndata(dati,ym,finoA)`; i dati da
  `_hkLiborioDati`: memoria dell'Operativa HKP se aperta su quel mese, poi il cloud (riletto al massimo
  ogni 5 minuti, ridisegna se cambia), poi il browser. Al passaggio del mouse, i giorni.
Controlli: «Bilanciamento Camere: San Liborio nel riepilogo del mese».

**Blocco «Totale mese» leggibile al primo sguardo** (29/11/2026, QM: «sopra 106 e 113 metti totale mese
come sopra sta totale settimana … in modo che non debba essere interpretata ma afferrata immediatamente»).
In `renderHkWeekViewContainer` il blocco del mese ha il titolo **«Totale mese · novembre»** (`kpi-label`,
come «Totale settimana»), poi «Partenze» con i due numeri e i nomi sotto, poi il verdetto in parole
(**«Altre: 7 partenze in più»** / «Matarese: 2 partenze in più» / «In pari», più «(camere Art)» quando il
mese ha San Liborio a parte), poi righe con l'etichetta sopra e i numeri **con i nomi** sotto: «Già fatte ·
dal 1 nov al 29 nov — Matarese 104 · Altre 111», «San Liborio · camera delle Altre — ci sono andate 5 giorni su 29» con la nota delle 12 camere contro 11.
Prima: «passati: 1/11–29/11 104 · 111», da interpretare.

Riga «Ancora da fare» (giorni del mese ancora nel Piano) **tolta** lo stesso giorno (QM: «info non utile»): il totale del mese li comprende comunque.

**Totale mese solo fino a oggi e San Liborio solo coi giorni** (29/11/2026, QM: «totale mese conta sempre
fino al giorno corrente, non fare previsioni sui giorni successivi»; «lascia solo il numero di giorni in cui è
stato visitato»). Il blocco usa `Mp/Ap/Lp` di `_hkMeseTotali` (giorni registrati fino a oggi compreso), mai i
giorni ancora nel Piano: titolo «Totale mese · novembre · fino al 29 nov», «Partenze», verdetto. Tolta la riga
«Già fatte» (ora uguale al totale). San Liborio: solo «San Liborio — visitato N giorni» (i giorni nel
suggerimento al passaggio del mouse). `_hkMeseTotali` continua a dare anche `M/A/L` col Piano: nessuno li
mostra più. Controlli: «il totale del mese conta solo fino a oggi» (sabotando il totale, 2 falliscono).

### San Liborio pesa come le Junior Suite (29/11/2026, QM)

Il QM: *«diamo a San Liborio lo stesso peso delle JS … la cameriera deve uscire dall'albergo, cambiare
edificio portando con sé la biancheria e riportando indietro la biancheria sporca: è un coefficiente di
carico in più»*. `'Liborio'` (nome della camera nel Piano) entra in `HK_HEAVY_ROOMS`: partenza **2,5**,
fermata **1,5** nel carico, **1,25** nelle partenze pesate (`_hkPesoPart`). Lo usano `hkRoomWeight`/
`hkCarico` (schede del giorno, grafico, Totale settimana) e il carico fisso di San Liborio in
`hkSuggestMoves` (prima scritto con i pesi normali). Supera «San Liborio vale 1» delle partenze pesate.
Stesso elenco nell'app delle cameriere (`HK_GRANDI` in housekeeper.html): `esegui.sh` si ferma se i due
elenchi divergono. I due controlli del 18/11 («pesa sul loro carico (partenza 2)», «anche la fermata
(1)») sono passati a 2,5 e 1,5. Il **totale del mese** resta un conteggio di partenze vere (non pesate).

### Con le partenze dispari si bilancia il carico della settimana (29/11/2026, QM)

Il QM: *«quando le camere in partenza sono dispari c'è per forza uno sbilanciamento: approfittane per
proporre comunque dei cambi che possono bilanciare meglio il carico settimanale»*. Prima il motore
proponeva una mossa solo se migliorava le partenze: un 5 · 6 (in pari) non generava mai niente, anche
con la settimana a «Altre +6,5» di carico.
- `hkSuggestMoves(n,null,'carico')`: stesse mosse e vincoli di sempre (stessa tipologia, mai JS/SUI,
  solo soggiorni che arrivano dopo oggi, niente giri a vuoto), ma accetta una mossa se **nessun giorno**
  peggiora le partenze pesate fino a diventare sbilanciato (un 5 · 6 può diventare 6 · 5, non 4 · 7), il
  **totale** degli scarti di partenze non peggiora, e il **carico della settimana** (da oggi a fine Piano,
  come il grafico: `out.caricoSett.gap` = Σ cM−cA) si avvicina di almeno **0,5**. Ordinate per quanto
  avvicinano; `m.settimana={da,a}`; «Cosa cambia» = i giorni in cui partenze o carico si muovono.
- In «Giorno per giorno», sotto i suggerimenti di sempre, il riquadro **«Bilanciare il carico della
  settimana»** (`caricoSez` in `renderHkSuggestions`), anche quando il giorno scelto è in pari: carico
  della settimana in parole (`_hkChiCarico`: «Altre +6,5»), le mosse con «Fatto nel PMS», esito «carico
  della settimana: Altre +7 → Altre +3». Non compare se non ci sono mosse o se la settimana è già entro 1.
  Per farlo comparire anche col giorno in pari, il blocco delle uscite anticipate («in pari», «nessuno
  scambio», ostacoli) è stato spostato dopo la definizione di `rigaMossa` e usa `fin()`.
Controlli: «con le partenze dispari si bilancia il carico della settimana» (sabotando la soglia, 3 falliscono).

**Il carico di ogni giorno non si rovina** (29/11/2026, QM: «così il carico di martedì è passato da 5,5/6 a
7,5/4, non va bene»). La prima versione guardava le partenze di ogni giorno e il carico della settimana, non
il carico del singolo giorno: una partenza invertita su un giorno dispari (o un soggiorno con le sue fermate)
avvicinava la settimana e lasciava storto un giorno che era pari. Ora in modo `'carico'` una mossa si scarta se
un giorno finisce con `|cM−cA|` più grande di **max(com'era, 2)** (2 = il peso di una partenza): un giorno pari
può arrivare al massimo a 2 di differenza, un 10 · 12 può diventare 12 · 10. Controlli: «bilanciare la
settimana non rovina il carico di un giorno pari» (caso ricostruito: G3 a 1 · 2 partenze e 4 · 4 di carico;
sabotando la regola, fallisce).

### Carico: giorni e settimana insieme (29/11/2026)

Con le partenze in pari, Compass propone anche mosse che migliorano il **carico** (modo
`'carico'` di `hkSuggestMoves`). Il QM ha scelto «tutti e due»: una mossa si propone se

- rende i giorni più in pari (almeno mezzo punto in meno di differenza, sommata sui giorni da
  oggi in poi) **senza peggiorare la settimana di più di 2** (`HK_WEIGHT_PARTENZA`), oppure
- avvicina la settimana (almeno mezzo punto) **senza peggiorare i giorni**.

Resta la regola di prima: nessun giorno può finire con una differenza di carico più grande di
quella che aveva (o di 2, se era sotto). L'esito della proposta dice «giorni più in pari ·
settimana: … → …». Controlli: «giorni e settimana insieme» in `test/controlli.js`.

### Prima si raddrizzano i giorni storti (29/11/2026, sera)

Caso vero: martedì 1/12 a carico **7,5 · 4**. Il QM: *«se sposti 22 in 21 risolvi, ma non dovrei
dirtelo io»*. Compass non lo proponeva per la regola qui sopra: spostare il soggiorno di una notte
(Art 22 → Art 21/19) porta martedì a 5,5 · 6, ma la settimana passa da −0,5 a −4,5 (peggiora di 4).
Per costruzione, raddrizzare un giorno sposta la settimana almeno di altrettanto: col tetto di 2
sulla settimana un giorno davvero storto non si poteva **mai** sistemare.

Ora una mossa si propone anche se **raddrizza un giorno storto** (oltre 2 di differenza), comunque
cambi la settimana, e queste mosse vengono per prime (`raddrizza`, esito «raddrizza il carico di
Mar 1/12 · settimana: …»). Restano sempre: nessun giorno finisce più storto di com'era (oltre 2) e le
partenze non si sbilanciano. Controllo provato rompendo la regola sul Piano vero del 29/11 (letto
dal PDF con `parsePianoItems`): zero proposte prima, «Art 22 → Art 19» dopo (Art 21 è la gemella,
stesse date e stesso effetto, e il doppione si toglie).

### Indice di carico per persona (29/11/2026)

Richieste del QM, in ordine: *«dammi solo l'indice di carico»*, *«mi interessano le persone, non i
gruppi di camere: parlo con loro, non con gli specchi dei bagni»*, *«il carico fino a quel giorno, non
in previsione»*. Una prima versione per **gruppi di camere** (Matarese / Altre) e con i giorni futuri
del Piano è stata pubblicata e tolta lo stesso giorno: non riproporla.

L'indice è il **carico medio dei giorni in cui la persona ha lavorato** (`_hkIndicePersone(dal, al)`):
le camere Art e San Liborio che ha siglato nell'Operativa HKP — anche quelle dell'altra: si spostano,
nei riposi si coprono, e ci sono le extra Roberta (RO) e Anushka (ANU) — pesate come partenza (2) o
fermata (1) secondo il registro del mese (2,5 e 1,5 per Art 1, 2, 3, 8, 9, 13 e San Liborio), diviso per
i giorni con almeno una sua sigla. Due sigle sulla stessa casella dividono il peso. ND, RP, NE e LIB
non sono sigle e **non contano**. I giorni del registro senza le camere (prima di novembre) non entrano.

Dove: **Totale settimana** (da lunedì a oggi), **Totale mese** (dal 1° a oggi), schede del
**Riepilogo Housekeepers SoulArt** (stesso calcolo sulle caselle della griglia; non nelle 200).
Numeri al 28/11: mese Matarese 12,7 (24 giorni), Cavaliere 11,3 (22), Roberta 7,5 (2); settimana
23–28/11 Matarese 14,8, Cavaliere 13,4.

**Registro del mese**: ora salva anche *quali* camere (`P` partenze con i cambi, `F` fermate, San
Liborio come `Liborio`) e si scrive anche al caricamento del Piano (`pianoSetLoaded`), non solo
aprendo il Bilanciamento: l'8, l'11, il 25 e il 27/11 i cambi dell'ultimo momento erano rimasti fuori.
Dal 10/12/2026 salva anche le camere del **Boutique** (`B` partenze con i cambi, `BF` fermate): servono ai
consumi attesi della biancheria (docs/biancheria.md).
**Novembre 2026** (1–28) è ricostruito dai backup giornalieri su Drive — per ogni giorno l'ultimo
Piano caricato — in `HK_MESE_STORICO`, che vale più del registro (partenze 111 · 121 al 29/11
invece di 104 · 111). I giorni ricostruiti non hanno `l`: il confronto di novembre resta sui totali.

### Totale settimana e Totale mese: solo persone (29/11/2026, sera)

QM: *«ti ho detto che non mi interessano i gruppi di camere ma solo le persone»* — dopo aver visto
«Altre: 10 partenze in più» accanto a un indice più basso per Cavaliere (le «Altre» erano le camere,
fatte anche da Matarese e Roberta nei riposi; Matarese ha fatto 101,5 partenze, Cavaliere 87,5).
Nel riquadro a destra del grafico **non ci sono più** partenze, fermate, totali, «Bilanciamento» e
la frase sulle partenze del mese per Matarese / Altre come gruppi di camere: c'è una tabella per
persona (`_hkPersoneTabella`) con **partenze, fermate e indice di carico** fatti da ciascuna, dalle
sue sigle — Totale settimana da lunedì a oggi, Totale mese dal 1° a oggi — più San Liborio
(giorni visitati). Mezza partenza = camera siglata in due. Non rimettere i gruppi in questo riquadro.
Il grafico «Vista settimanale» e i suggerimenti restano sul Piano (gruppi di camere): servono a
decidere gli spostamenti. Il registro del mese (`_hkMeseTotali`) resta: lo usa lo spareggio delle mosse.

**Indice con pochi giorni (29/11/2026, QM sceglie «1»)**: con meno di 3 giorni lavorati nel periodo
l'indice non si mostra («—» in tabella, nessuna riga nella scheda del Riepilogo), partenze e fermate
sì (`HK_IDX_MIN_GG`). Caso: Roberta 21,5 con un giorno solo — la domenica 29/11, la più pesante della
settimana — accanto alle medie di 6 giorni di Matarese (15,2) e Cavaliere (14,8).
**Cambiata il 13/12/2026 (QM)**: la soglia ora è **1 giorno** (`HK_IDX_MIN_GG=1`) — «spesso
transitano degli extra che lavorano meno di tre giorni» (es. ANT, 1 giorno, mostrava «—»). L'indice
si vede per chiunque abbia almeno un giorno lavorato, anche nel Riepilogo e nello spareggio di Matarese.

### Proposta scartata: date anche in fondo all'Operativa HKP (29/11/2026)

Su richiesta del QM era stata aggiunta sotto «Fatte» una seconda riga con le date (`tr.hkx-piede`);
vista pubblicata, il QM: *«non mi piace, toglila»*. Tolta lo stesso giorno: non riproporla così.

### Il carico già fatto nel mese conta, con gli indici (05/12/2026, QM)

QM: «il bilanciamento futuro tiene presente i primi giorni del mese? … non si calcolano solo
numericamente le camere ma si deve tenere conto degli indici». Prima il mese entrava solo come
spareggio e sulle **partenze** (`_hkMeseTotali`, M−A); il carico pesato contava solo da oggi a fine Piano.
- `_hkMeseScarto(lista)` (pura) sulla tabella per persona del «Totale mese» (`_hkIndicePersone`, sigle
  dell'Operativa HKP): (indice di Matarese `AM` − indice medio delle altre, pesato sui giorni) × giorni
  di Matarese; 0 se Matarese ha meno di `HK_IDX_MIN_GG` giorni. `_hkMeseGap()` la calcola dal 1 del mese
  a **ieri** (oggi è già nel Piano).
- **Spareggio** (QM: «1»): `_scMese = GF + GP` (carico del Piano da oggi + scarto dei giorni passati);
  a parità vince la mossa che sposta carico (`dC`, non più `dM`) verso chi ne ha avuto meno.
- **Bilanciare il carico** (QM: «2»): in modo `'carico'` `G0 = GF + GP`, quindi le mosse avvicinano il
  **mese** e non solo la settimana; `out.caricoSett = {gap, piano:GF, mese:GP}`. I vincoli sui giorni
  restano tutti. Testi: «Carico del mese (giorni già fatti + Piano) … di cui già fatti …», esito «mese: … → …».
- Limite noto: se il Piano va oltre fine mese, lo scarto del mese vecchio spinge ancora le mosse dei
  primi giorni del mese nuovo.
Controlli «il carico già fatto nel mese conta, con gli indici» in `test/controlli.js` (sabotati: 4 falliscono).
- **Senza mosse si dice com'è il mese** (05/12/2026, QM: «non vedo nessuna proposta, è ok?»): se il modo
  `'carico'` non trova mosse, sotto i suggerimenti compare comunque la riga `_hkCaricoRiga` — «Carico del
  mese (giorni già fatti + Piano): Altre +2,2 (di cui già fatti: Matarese +1,8) — nessuna mossa possibile
  senza sbilanciare le partenze o peggiorare il carico di un giorno» (sotto 1 di scarto: «nessuna mossa
  necessaria»). Controlli «senza mosse …».

### Totale mese: mesi passati e stampa (08/12/2026)

Nel riquadro «Totale mese» del Bilanciamento Camere le frecce ‹ › scelgono il mese (`_hkMeseSel`, null =
mese in corso fino a oggi; un mese passato si conta dal 1 all'ultimo giorno, senza il Piano della
settimana). Non si va prima di `HK_PERS_DAL_MESE` ('2026-11'): prima il registro non sapeva quali camere
erano partenze e quali fermate. «Stampa» (`hkMeseStampa`, HTML in `_hkMeseStampaHtml`) apre la tabella
del mese scelto in A4, con il totale del reparto. Controlli: "Totale mese anche dei mesi passati".

## Totale settimana / mese: Matarese e Altre (09/12/2026, QM)

Le due tabelle a destra del grafico del Bilanciamento (`_hkGruppiTabella`, al posto di `_hkPersoneTabella` solo lì) hanno **due righe**: Matarese (sigla `AM`) e Altre (tutte le altre sigle sommate: partenze, fermate, giorni di lavoro; indice = carico totale / giorni, come `_hkMeseScarto`). Sotto «Altre», una riga piccola (`tr.hk5-sub`) per ciascuna, con i suoi numeri. `_hkPersoneTabella` resta per le altre schermate.

Sotto la tabella, `_hkAvvisoConto` (`.hk5-avviso`, ambra) dice cosa **non** è entrato nel conto: i giorni con sigle ma senza registro delle partenze e fermate (`lista.saltati`, prima si saltavano in silenzio; i giorni senza sigle non fanno avviso) e le camere con sigla che nel registro non sono né partenza né fermata (`lista.senzaTipo`). Una sigla su una camera sola non fa sapere se è stato un aiuto: per dividerla si scrivono due sigle (`AM/LC`, metà ciascuna).

### Il registro dei giorni passati non si riscrive (09/12/2026, QM)

`_hkMeseRegistra` scriveva ogni giorno ≤ oggi con qualunque Piano venisse caricato dopo: il 4/12 era passato
da 11 a 8 partenze (copia del 5/12 contro quella del 9/12) e il 5/12 da Art 1 ad Art 2, e le camere con sigla
nell'Operativa risultavano «senza tipo» (avviso `_hkAvvisoConto`). Ora un giorno già registrato si
riscrive solo dal Piano **stampato quel giorno** (`piano.stampato`); un Piano più vecchio o più nuovo non lo tocca.
Un giorno senza registro si riempie anche da una previsione (meglio di niente). I giorni già rovinati si
rimettono in `HK_MESE_STORICO` ricostruendoli dalle copie notturne.
Dicembre 1-5 rimesso a posto il 09/12/2026 in `HK_MESE_STORICO` (1-3 dalla copia notturna del 4/12, 4-5 dalla copia del 5/12 sera): delle 9 camere «senza tipo» ne tornano 7. Restano Art 12 il 2/12 e Art 2 il 5/12 (probabilmente camere pulite per un arrivo: nel Piano sono solo arrivi, e l'avviso le segnala).

L'avviso si clicca: `hkAvvisoDettaglio` apre un `cqAvviso` con l'elenco «2 dic · Art 12 · Matarese» (`lista.dett`, `_hkAvvisoTesto`) e i giorni senza registro.

## App Housekeeper: Ditta esterna senza dettaglio (12/12/2026, QM)

La scheda «Ditta esterna» (Boutique) mostra solo il numero di partenze (arancio, con i cambi) e di
fermate (grigio), senza le camere, senza indice di carico e carico settimana: `hkSchedaSemplice`.
Le schede del personale interno restano dettagliate (`hkScheda`). Sopra non ci sono più i tre
riquadri del Boutique (partenze, fermate, camere): stessi numeri, tolti su richiesta del QM.

### Recupero del mese oltre il 10%, fino al 5% (13/12/2026, QM)

Caso: a dicembre (1–13) Matarese 66 partenze e indice 19,1, le Altre 44 e 12,0. Anushka poteva
lavorare solo dalle 13 e Matarese ha fatto partenze non programmate; il motore pareggiava ogni giorno
da capo e lo scarto (che entrava solo come spareggio e nel riquadro del carico, senza mai poter
sbilanciare un giorno) non si recuperava. Scelte del QM: **mese solare**, **soglia 25%**, **+1 quando
serve, fino a tutti i giorni nei casi limite**, e **traccia e avvisi** di quello che succede.
- `_hkRecuperoCalc(lista)` (pura, sulla lista di `_hkIndicePersone` dal 1 a **ieri**, Operativa HKP):
  indice di Matarese contro le Altre sommate. Oltre `HK_RECUPERO_SOGLIA` (0,25) in una delle due
  direzioni → `attivo`, `verso` ('altre'/'matarese'), `giorni` = carico da spostare per tornare a 1,25
  volte diviso `HK_WEIGHT_PARTENZA` (una partenza spostata), arrotondato in su. 19,1 · 12,0 in 11 giorni
  → 11 giorni, cioè tutta la settimana. `_hkRecupero()` = quella di oggi (cache 3 s).
- `_hkObiettivoDa(rec,giorni,primo)`: i primi `rec.giorni` giorni del Piano da domani, **solo del
  mese del recupero**; `_hkObiettivo[i]` = −1,5 (verso le Altre) o +1,5. Lo scrive `hkSuggestMoves`.
- Nei giorni di recupero l'obiettivo delle partenze pesate non è 0 ma `t`: `_hkSbil(a,b,i)` è «da
  sistemare» se `|a−b−t| ≥ 1,5` (pari e Matarese +1 sì, Altre +1 e +2 no, Altre +3 sì), `_hkDayScore(d,i)`
  e i confronti del modo `'carico'` misurano dall'obiettivo (carico: `HK_WEIGHT_PARTENZA×t`). Cioè una
  partenza spostata: giorno dispari → Altre +1, giorno pari → Altre +2. Gli altri vincoli restano.
- **Avvisi**: fascia ambra in cima al Bilanciamento (`_hkRecuperoFascia`, con indici, percentuale,
  giorni e pulsante «Traccia»); sulle schedine dei giorni la riga «recupero»; esito delle mosse
  «recupero del mese: una partenza alle Altre …»; nel menu il suggerimento del numero dice «recupero
  del mese attivo»; sotto la tabella del **Totale mese** sempre una riga (`_hkRecuperoRiga`): «non serve
  (+8%…)», «attivo dal …» o «chiuso: acceso N giorni dal …». Cliccandola (o «Traccia») si apre la
  **traccia giorno per giorno** (`_hkRecuperoStorico`, calcolata dai dati, nessuna chiave nuova): ogni
  mattina gli indici, se il recupero era acceso e le partenze fatte quel giorno. Dal 13/12 sera è una
  tabella (Giorno · Indice · Scarto · Recupero · Partenze, giorni di recupero in ambra) con un riassunto
  sopra; niente a capo nell'HTML: `cqAvviso` li trasforma in `<br>`.
**Percentuali cambiate la sera del 13/12/2026 (QM: «metti le percentuali idonee»)**: il 25% era troppo largo
sul mese (~4 partenze in più al giorno, ~90 in un mese). Ora doppia soglia: si **accende oltre il 10%**
(`HK_RECUPERO_SOGLIA`, ~35 partenze di differenza in un mese = tendenza) e **resta acceso finché non torna
sotto il 5%** (`HK_RECUPERO_RIENTRO`, ~18 partenze = rumore dei giorni dispari); i giorni da recuperare si
contano per tornare a 1,05. `_hkRecuperoCalc(lista,giaAcceso)`: con `giaAcceso` vale la soglia del 5%.
Lo stato del giorno prima lo passa `_hkRecuperoStorico`, che scorre il mese dal 1; `_hkRecupero()` prende
l'ultima riga di quella traccia, così fascia, schedine e traccia dicono sempre la stessa cosa. Senza doppia
soglia si spegnerebbe a 9,9% e si riaccenderebbe a 10,1%.
**Almeno 7 giorni lavorati (13/12/2026, QM)**: il recupero non si accende finché Matarese o le Altre
(giorni-persona sommati) hanno meno di `HK_RECUPERO_MIN_GG` (7) giorni nel mese: `_hkRecuperoCalc` torna
`pochi:true` e la riga sotto il Totale mese dice «in attesa di 7 giorni lavorati». Simulazione di novembre
dal backup: senza, il 4/11 si accendeva a +35% con 2 giorni; dal 7 al 29 lo scarto è rimasto fra +13% e
+21% (Matarese 12,5 contro 11,5 a fine mese, +9%), quindi col 10%/5% il recupero sarebbe stato acceso
tutto il mese; col 25% mai dopo il 6. 16 camere con sigla senza partenza/fermata nel registro (5 di
Cavaliere il 10/11): contate, lo scarto vero era circa +5–6%.
Controlli: «Bilanciamento Camere: recupero del mese oltre il 10%, fino a rientrare sotto il 5%».

### Il 10/11 contato da una previsione (13/12/2026, QM)

Il QM ha verificato sul PMS il 10/11: Art 1 e Art 14 in partenza, Art 4 e Art 22 in fermata, tutte
siglate da Cavaliere ma nel registro né partenza né fermata (peso zero). **Causa**: quel giorno non era
stato caricato il Piano del 10/11. Il registro (allora riscritto da ogni Piano che conteneva il giorno)
è rimasto con la previsione di un Piano stampato prima: 1 partenza (Art 19) invece di 3, senza i
soggiorni dell'ultimo momento. La ricostruzione di novembre (`HK_MESE_STORICO`, 29/11) ha ripreso
quel dato: le copie notturne su Drive partono dal 14/11. Corretto il 10/11 a mano dal PMS.
La stessa cosa poteva ripetersi in silenzio anche con la regola del 09/12 («un giorno si registra una
volta, dal Piano di quel giorno o da una previsione»): se il Piano del giorno non arriva mai, la
previsione resta per sempre. Ora:
- il registro salva `s` = giorno di stampa del Piano; `s` prima del giorno = **previsione**. Una
  previsione si sostituisce con un Piano stampato più tardi (fino al giorno stesso), mai con uno più vecchio;
- `_hkIndicePersone` raccoglie `previsti` e l'avviso sotto la tabella dice «Giorni contati da una
  previsione: …», col dettaglio «10 · dal Piano del 9 nov»;
- **il giorno stesso**, in cima al Bilanciamento, `_hkPianoOggiHtml`: «Il Piano di oggi non è ancora caricato».
I giorni di novembre ricostruiti non hanno `s`: lì l'unico segnale resta «camere con sigla che non
sono né partenza né fermata». Controlli: «previsione: …» e «Piano di oggi non caricato» (sabotati: 3 falliscono).

### Una postazione ferma a un Piano vecchio riscriveva i giorni buoni (20/12/2026, QM)

L'avviso «Cosa non è entrato nel conto» diceva che il 14/12 non era stato caricato il Piano di quel giorno
(«dal Piano del 8 dic»), e Art 2, Art 4, Art 12, Art 17 e Liborio risultavano a peso zero. Il QM: «il Piano
viene caricato tutti i giorni». Aveva ragione: le copie notturne del 15–18/12 avevano il 14/12 giusto, dal
Piano stampato il 14/12; quella del 19/12 aveva i giorni 8–14 riscritti dalla previsione dell'8/12.
**Causa**: una postazione rimasta ferma all'8/12 (registro locale senza i giorni 9–14, Piano dell'8/12 in
memoria) ha aperto il Bilanciamento; `_hkMeseRegistra` ha trattato quei giorni come nuovi e la fusione a tre
(`_qmTre`: chiave assente nella base = cambiata qui) ha dato ragione a lei.
- **Ripristino**: 9–14/12 in `HK_MESE_STORICO` dalla copia notturna del 18/12, con le camere della Boutique
  (`_hkStoricoGiorno` ora porta anche `B`/`BF` se ci sono). L'8/12 non è cambiato (stesso Piano).
- **Seconda difesa, alla fonte** (QM: «fai in modo che non possa ripetersi»): all'avvio `pianoSetLoaded`
  chiama `_hkMeseRegistra` col Piano che la postazione ha in memoria, **prima** di leggere dal cloud quello
  nuovo. Ora `_hkMesePianoFresco` lo ferma se il Piano è stampato prima di **ieri** (si carica tutti i giorni)
  o è più vecchio dell'ultimo `s` già nel registro. Un giorno senza Piano resta vuoto e l'avviso lo segnala
  (meglio vuoto e detto che sbagliato in silenzio); una previsione ora può venire solo dal Piano di ieri.
  Una pagina aperta col codice vecchio si ricarica da sola (`qmCheckVersione`) e quello che scrive lo
  correggono le postazioni col codice nuovo alla fusione (`_hkMeseFondi`, che riscrive sul cloud).
  Controlli: «Piano dell'8/12 aperto il 18/12: non scrive», «Piano più vecchio dell'ultimo registrato».
- **Controllo di tutti i giorni dal 20/11 al 14/12** contro il Piano stampato quel giorno nella copia
  notturna della notte dopo (le copie su Drive partono dal 21/11): giusti tutti tranne il **29/11** (senza
  Art 5 e Art 15 in partenza, riscritto tra il 1 e il 2/12) e il **30/11** (senza Art 6 in fermata, tra il 2
  e il 9/12), stessa causa; rimessi in `HK_MESE_STORICO`. Il 25/11 non si può verificare (la copia del 26/11
  è delle 12:41, col Piano del 26). Dall'1 al 19/11 non ci sono più copie.
- **Protezione**: `_qmElencoAssorbi`, per `HK_MESE_KEY`, passa il risultato a `_hkMeseFondi`: se due copie
  hanno lo stesso giorno vince il Piano migliore (`_hkMeseGrado`): stampato quel giorno > senza data di
  stampa (registro prima del 13/12) > previsione più recente. Controlli: «una postazione ferma a un Piano
  vecchio non riscrive i giorni buoni» (sabotati: 3 falliscono).

### Recupero: 2 camere in più alle Altre · riquadro che non schiaccia più il grafico (19/12/2026, QM)

QM: *«metti in conto anche di dare 2 camere in più alle altre per recuperare il carico quando necessario»*.
Nei giorni di recupero del mese l'obiettivo era «una partenza spostata» (±1,5: un giorno dispari a
Altre +1 andava già bene, cioè di fatto niente da recuperare). Ora `HK_RECUPERO_CAMERE=2`: obiettivo
±2,5, cioè chi ha lavorato meno deve avere **almeno 2 camere in partenza in più** (vanno bene +2 e +3,
non +1 né +4): pari 5 · 5 → 4 · 6, dispari 5 · 6 → 4 · 7. Quanti giorni (`rec.giorni`) e soglie
(10% / 5%) invariati: il calcolo si rifà ogni mattina e si spegne da solo. Testi della fascia, schedine
ed esito delle mosse dicono «2 camere in più». Controlli: «recupero: 2 camere in più alle Altre».

**Impaginazione**: con la finestra stretta (non smartphone) il riquadro a destra, largo quanto le sue
tabelle e le note ambra lunghe, schiacciava spiegazione e grafico in una colonna di una parola (la
`@media` guarda lo schermo, non lo spazio). Ora la vista settimanale è in `.side-split-box`: riquadro
al massimo 460px e, sotto 860px di spazio, grafico e tabelle impilati (`@container`). Nella guida di stile.

**Giorni oltre la fine del mese (19/12/2026, QM: «dice che servono 25 giorni ma oggi siamo al 19»)**: il
conto dei giorni (`rec.giorni`) può superare quelli rimasti nel mese, ma il recupero vale solo nel mese.
Ora fascia e riga sotto il Totale mese usano `_hkRecGiorniTesto`: se bastano, «servono N giorni con 2
camere in partenza in più alle Altre»; se no, «nel mese restano 12 giorni e ne servirebbero 25: … in tutti
i giorni fino a fine mese, che recuperano circa il 48% dello scarto». La traccia giorno per giorno continua
a mostrare i giorni che sarebbero serviti. Controlli: «giorni del recupero: …».

### Sigle nuove: AB = Botta, CA = Carola (19/12/2026, QM)

In `HKP_HW_NAMES`: nelle tabelle del Bilanciamento e nei riepiloghi dell'Operativa HKP compaiono col nome
invece che con la sigla. Interne (non in `HKP_DITTA_ESTERNA`), quindi contano fra le «Altre».

### Vista mensile (indice) sotto la Vista settimanale (21/12/2026, QM)
«Un grafico uguale ma solo per il mese… mi basta il mese intero»: sotto il grafico settimanale del
Bilanciamento c'è `#hk-month-chart` (`renderHkMonthChart`, chiamato da `renderRoomDivision` dopo
`renderHkWeekChart`). Stesse colonne Matarese / Altre, una coppia per **mese** (da `HK_PERS_DAL_MESE`,
al massimo 12, il mese in corso fino a oggi). Il valore è l'**indice** della tabella «Totale mese»
(`_hkMesiIndici` → `_hkIndicePersone`, sigle dell'Operativa HKP; Altre = carico totale / giorni), non il
Piano: è il carico medio di un giorno lavorato, quindi sulla stessa scala del grafico settimanale. Il
mese scelto con ‹ › del Totale mese ha l'etichetta in grassetto. Nessuno stile nuovo: stesso SVG del
grafico settimanale.
