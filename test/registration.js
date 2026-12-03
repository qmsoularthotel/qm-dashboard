// Controlli sulla pagina registration-galleria.html (le card della Galleria, 03/12/2026).
// Gira in un contesto a parte (test/node.js): la pagina ha nomi suoi (PRINT_CSS, RC_HOTELS…)
// che si scontrerebbero con quelli di app.js. Il testo del PDF è inventato, nel formato vero:
// «101 / AR_GL TRP Cognome Nome 3 BB 3/12 - 5/12 note».
sez('Registration Galleria: card identica a Compass');
var _rgT = 'Arrivi - 03/12/2026 Totali 38/38 Numero/ Tipo Ospite Pax Trattamento Periodo Azienda Gruppo Note aggiuntive ' +
  '001 / SB TPL Rossi Mario 2 RO 3/12 - 4/12 - DBL RO - ROOM SALDATA ' +
  '002 / SB CLS Blocco la barbera 0 RO 3/12 - 4/12 - ' +
  '010 / SB SUP VERDI ANNA 1 RO 3/12 - 4/12 - DUS SUP RO ' +
  '101 / AR_GL TRP Bianchi Luca 3 BB 3/12 - 5/12 - TPL BB - VCC EXPEDIA ' +
  '106 / AR_GL DLX Blocco 0 RO 3/12 - 4/12 - ' +
  '405 / AR_SC JS Neri Sara 1 BB 3/12 - 4/12 - DUS SUP BB';
var _rg = parseGuests(_rgT);
ok('i blocchi (0 persone) non hanno card',          _rg.map(function (g) { return g.nome; }).join('|'), 'Rossi Mario|Verdi Anna|Bianchi Luca|Neri Sara');
ok('Santa Brigida: 001 diventa SB1, 010 SB10',       _rg.filter(function (g) { return g.struttura === 'SB'; }).map(function (g) { return g.camera; }).join(','), 'SB1,SB10');
ok('Art Resort: il numero resta (AR_GL e AR_SC)',    _rg.filter(function (g) { return g.struttura === 'AR'; }).map(function (g) { return g.camera; }).join(','), '101,405');
ok('tipologia dal codice del PDF',                   _rg.map(function (g) { return rcRoomTypeLabel(g.tipoCamera); }).join(','), 'Triple,Superior,Triple,Junior Suite');
ok('nome in maiuscolo ammorbidito',                  _rg[1].nome, 'Verdi Anna');
ok('NIENTE origine, neanche con «VCC EXPEDIA»',      _rg.some(function (g) { return g.origine; }), false);
var _rgC = cardHTML(_rg[2]), _rgS = cardHTML(_rg[0]);
ok('Art Resort: intestazione col nome lungo',        />Art Resort Galleria Umberto</.test(_rgC), true);
ok('Santa Brigida: intestazione',                    />Santa Brigida</.test(_rgS), true);
ok('la camera SB1 sta sulla card',                   /class="pc-room">SB1</.test(_rgS), true);
ok('niente riquadro origine',                        /pc-orig"/.test(_rgC + _rgS), false);
ok('stesse sei caselle di Compass',                  (_rgC.match(/class="pc-dc"/g) || []).length, 6);
ok('anno a due cifre',                               /03\/12\/26</.test(_rgC) && !/2026</.test(_rgC), true);
ok('stampa e anteprima: stesso documento',           /rcPrintHtml\(\[g\]\)/.test(String(rcAnteprima)) && /rcPrintHtml\(cards\)/.test(String(triggerPrint)), true);
ok('niente fascia nera in testa',                    /\.pc-header\{[^}]*background:#1A1916/.test(PRINT_CSS), false);
ok('vecchio formato di PDF: ancora letto',           parseGuests('Arrivi - 03/12/2026 Art 5 / AS Superior Rossi Mario 2 BB 3/12 - 5/12').length, 1);
