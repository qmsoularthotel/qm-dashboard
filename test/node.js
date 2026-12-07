// Esecutore della rete di sicurezza per ambienti con Node (Linux, claude.ai).
// Su Mac senza Node c'è la strada alternativa con osascript: vedi test/esegui.sh.
// Fanno esattamente la stessa cosa, sugli stessi file.
const fs = require('fs');
const path = require('path');
process.chdir(path.join(__dirname, '..'));

const leggi = (p) => fs.readFileSync(p, 'utf8');

// 1. Sintassi: se app.js non si carica, i controlli non avrebbero senso.
try {
  new Function(leggi('app.js'));
} catch (e) {
  console.log('ERRORE DI SINTASSI in app.js: ' + e.message);
  console.log('ESITO:FALLITO');
  process.exit(0);
}
console.log('sintassi di app.js: ok');

// 2. Controlli. const e let al primo livello resterebbero chiusi dentro la funzione e
//    non sarebbero raggiungibili dai controlli: si convertono in var.
const ambiente = leggi('test/ambiente.js');
const app      = leggi('app.js').replace(/^(\s*)(const|let)\s/gm, '$1var ');
// worker.js e' un modulo (export): si neutralizza la riga e si carica come gli altri.
const worker   = leggi('worker.js')
  .replace('export default {', 'var _workerFetch = {')
  .replace(/^(\s*)(const|let)\s/gm, '$1var ');
// compass-ops.html e' un'app a se', fuori da Compass e fuori dal cloud: non ha
// nessun'altra rete sotto. Si estrae il suo script principale (l'ULTIMO blocco <script>
// del file) e lo si carica come app.js. La direttiva 'use strict' va tolta: in eval
// stretto le var resterebbero chiuse dentro e le funzioni non sarebbero raggiungibili.
const galleriaHtml = leggi('compass-ops.html');
const gFine   = galleriaHtml.lastIndexOf('</script>');
const gInizio = galleriaHtml.lastIndexOf('<script>', gFine);
const galleria = galleriaHtml.slice(gInizio + 8, gFine)
  .replace(/\x27use strict\x27;/, '')
  .replace(/^(\s*)(const|let)\s/gm, '$1var ');
const casi     = leggi('test/controlli.js') + '\n' + leggi('test/galleria.js');

// I controlli leggono anche altri file (richieste.html…) con leggi(), come in esegui.sh su Mac:
// qui la const resta chiusa nel modulo, quindi va resa globale (07/12/2026).
globalThis.leggi = leggi;
globalThis.gHtml = galleriaHtml;   // in esegui.sh si chiama cosi' e i controlli la usano

try {
  // indirect eval: esegue nello scope globale, così le funzioni restano raggiungibili
  const globalEval = eval;
  globalEval(ambiente + '\n' + app + '\n' + worker + '\n' + galleria + '\n' + casi);
  // La pagina delle Registration Cards della Galleria ha nomi suoi: contesto a parte, stesse ok()/sez().
  {
    const vm = require('vm');
    const h = leggi('registration-galleria.html'), f = h.lastIndexOf('</script>'), i = h.lastIndexOf('<script>', f);
    const src = h.slice(i + 8, f);
    const pezzi = [
      src.slice(src.indexOf('const ROOM_CODES'), src.indexOf('const uploadZone')),
      src.slice(src.indexOf('function cleanName'), src.indexOf('let guestsData')),
      src.slice(src.indexOf('// ── Card identica a quella di Compass'), src.indexOf('function closeModal()')),
    ].join('\n').replace(/^(\s*)(const|let)\s/gm, '$1var ');
    const ctx = vm.createContext({ ok: globalThis.ok, sez: globalThis.sez, document: {}, modalBody: {}, modalOverlay: {}, modalTitle: {}, modalPrintBtn: {}, printIframe: {}, rcSegnaUso() {}, closeModal() {}, guestsData: [] });
    vm.runInContext(pezzi + '\n' + leggi('test/registration.js'), ctx);
  }
  console.log(typeof KO !== 'undefined' && KO > 0 ? 'ESITO:FALLITO' : 'ESITO:OK');
} catch (e) {
  console.log('\nERRORE DURANTE I CONTROLLI: ' + (e && e.message ? e.message : e));
  console.log('ESITO:FALLITO');
}
