// Script del foglio «RISPOSTE AL LINK TURNAZIONE» (Compass QM).
// - doGet senza parametri: l'elenco delle richieste per Compass e Compass OPS (com'era).
// - doGet ?elenco=1: nomi, reparti e preferenze per la pagina richieste.html, presi dal
//   modulo Google (si aggiornano lì, come sempre).
// - doPost: una richiesta dalla pagina richieste.html (passa dal Worker di Compass). Scrive
//   una riga nella scheda delle risposte, nello stesso ordine di colonne del modulo, e manda
//   la mail di conferma. In prova (solo dai dispositivi del QM) manda solo la mail.
// Aggiornato il 06/12/2026.

const FOGLIO_RISPOSTE = 'Risposte del modulo 1';
const MODULO_ID = '1Fw7Qr65b63pcj6UYuGbKP1EesbAgSqjD2MNJ65ITFPw';

function doGet(e) {
  if (e && e.parameter && e.parameter.elenco) return resp(elencoRichieste_());
  const sheet = SpreadsheetApp.getActiveSpreadsheet()
    .getSheetByName(FOGLIO_RISPOSTE);
  if (!sheet) return resp({error:'sheet not found'});
  const rows = sheet.getDataRange().getValues();
  if (rows.length < 2) return resp({richieste:[], total:0});

  const isDate = v => v && typeof v.getTime === 'function';
  const fmt = v => isDate(v) ? Utilities.formatDate(v,'Europe/Rome','dd/MM/yyyy') : String(v||'').trim();

  const data = rows.slice(1).map(row => ({
    ts:              isDate(row[0]) ? row[0].toISOString() : String(row[0]||''),
    nome:            String(row[1]||'').trim(),
    reparto:         String(row[2]||'').trim(),
    dataRichiesta:   fmt(row[3]),
    giornoRichiesto: fmt(row[4]),
    preferenza:      String(row[5]||'').trim(),
    motivazione:     String(row[6]||'').trim()
  })).filter(r => r.nome);

  data.sort((a,b) => new Date(b.ts) - new Date(a.ts));
  return resp({richieste: data, total: data.length});
}

function resp(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// Le scelte del modulo Google: il menu a tendina dei nomi, «Reparto», la preferenza.
// Tenute 10 minuti in memoria per non aprire il modulo a ogni visita.
function elencoRichieste_() {
  const cache = CacheService.getScriptCache();
  const c = cache.get('elenco');
  if (c) return JSON.parse(c);
  const nomi = [], reparti = [], preferenze = [];
  FormApp.openById(MODULO_ID).getItems().forEach(it => {
    const t = it.getType(), tit = String(it.getTitle() || '');
    const scelte = q => q.getChoices().map(x => String(x.getValue() || '').trim())
      .filter(v => v && !/^scegli$/i.test(v));
    if (t === FormApp.ItemType.LIST) nomi.push.apply(nomi, scelte(it.asListItem()));
    else if (t === FormApp.ItemType.MULTIPLE_CHOICE && /reparto/i.test(tit)) reparti.push.apply(reparti, scelte(it.asMultipleChoiceItem()));
    else if (t === FormApp.ItemType.MULTIPLE_CHOICE && /preferenza/i.test(tit)) preferenze.push.apply(preferenze, scelte(it.asMultipleChoiceItem()));
  });
  const el = {nomi, reparti, preferenze};
  cache.put('elenco', JSON.stringify(el), 600);
  return el;
}

// Il primo giorno che si può ancora chiedere: le richieste vanno fatte entro il mercoledì
// della settimana prima. Da lunedì a mercoledì vale da lunedì prossimo, da giovedì a
// domenica da lunedì fra due settimane. (Stessa regola di richieste.html.)
function primoGiorno_(oggi) {
  const d = new Date(oggi.getFullYear(), oggi.getMonth(), oggi.getDate(), 12);
  const g = d.getDay() || 7;               // lunedì 1 … domenica 7
  d.setDate(d.getDate() + (8 - g) + (g > 3 ? 7 : 0));
  return d;
}

function doPost(e) {
  let d;
  try { d = JSON.parse(e.postData.contents); } catch (x) { return resp({ok:false, error:'Richiesta non leggibile'}); }
  const el = elencoRichieste_();
  const t = v => String(v || '').trim();
  const nome = t(d.nome), reparto = t(d.reparto), preferenza = t(d.preferenza);
  const motivazione = t(d.motivazione).slice(0, 500), email = t(d.email).toLowerCase();
  const prova = d.prova === true;
  if (el.nomi.indexOf(nome) < 0) return resp({ok:false, error:'Scegli il tuo nome dall\'elenco'});
  if (el.reparti.indexOf(reparto) < 0) return resp({ok:false, error:'Scegli il reparto'});
  if (el.preferenze.indexOf(preferenza) < 0) return resp({ok:false, error:'Scegli la preferenza'});
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return resp({ok:false, error:'L\'indirizzo email non è valido'});
  // Più giorni in una richiesta solo per le ferie (QM, 06/12/2026): una riga per giorno.
  const ferie = /ferie/i.test(preferenza);
  let lista = Array.isArray(d.giorni) && d.giorni.length ? d.giorni.map(t) : [t(d.giorno)];
  lista = lista.filter((x, i) => lista.indexOf(x) === i);
  if (lista.length > 1 && !ferie) return resp({ok:false, error:'Più giorni insieme si possono chiedere solo per le ferie'});
  if (lista.length > 15) return resp({ok:false, error:'Al massimo 15 giorni di ferie per richiesta'});
  const oggi = new Date();
  const primo = primoGiorno_(oggi), ultimo = new Date(oggi.getTime() + 400 * 86400000);
  const giorni = [];
  for (const x of lista) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(x);
    if (!m) return resp({ok:false, error:'Scegli il giorno'});
    const g = new Date(+m[1], +m[2] - 1, +m[3], 12);
    if (g.getMonth() !== +m[2] - 1) return resp({ok:false, error:'Il giorno non esiste'});
    if (g < primo) return resp({ok:false, error:'Per quel giorno la scadenza del mercoledì è passata'});
    if (g > ultimo) return resp({ok:false, error:'Il giorno è troppo lontano'});
    giorni.push(g);
  }
  giorni.sort((a, b) => a - b);

  // Freno contro gli invii a raffica: 5 all'ora per indirizzo, 60 all'ora in tutto.
  const cache = CacheService.getScriptCache();
  const kE = 'n_' + email, kT = 'n_tutti';
  const nE = +(cache.get(kE) || 0), nT = +(cache.get(kT) || 0);
  if (nE >= 5 || nT >= 60) return resp({ok:false, error:'Troppe richieste in poco tempo: riprova fra un\'ora'});
  cache.put(kE, String(nE + 1), 3600); cache.put(kT, String(nT + 1), 3600);

  if (!prova) {
    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(FOGLIO_RISPOSTE);
      const oggi12 = new Date(oggi.getFullYear(), oggi.getMonth(), oggi.getDate(), 12);
      // Stesse colonne del modulo: ora, nome, reparto, data della richiesta, giorno,
      // preferenza, motivazione, email.
      giorni.forEach(giorno => sh.appendRow([oggi, nome, reparto, oggi12, giorno, preferenza, motivazione, email]));
    } finally { lock.releaseLock(); }
  }
  const GG = ['Domenica','Lunedì','Martedì','Mercoledì','Giovedì','Venerdì','Sabato'];
  const MM = ['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'];
  const testi = giorni.map(g => GG[g.getDay()] + ' ' + g.getDate() + ' ' + MM[g.getMonth()] + ' ' + g.getFullYear());
  try { mandaConferma_(email, nome, reparto, testi, preferenza, motivazione, prova); }
  catch (x) { return resp({ok:true, prova, giorno: testi.join(', '), giorni: testi, mail:false}); }
  return resp({ok:true, prova, giorno: testi.join(', '), giorni: testi, mail:true});
}

function esc_(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

// La mail di conferma: cosa è stato inviato, niente altro. Non dice se la richiesta sarà
// accolta (QM, 06/12/2026: nessuno vede l'esito, per evitare attriti).
function mandaConferma_(email, nome, reparto, testi, preferenza, motivazione, prova) {
  const giornoTesto = testi.length > 1 ? testi.length + ' giorni dal ' + testi[0].replace(/^\S+ /, '') : testi[0];
  const parti = nome.split(/\s+/);
  const saluto = parti.length > 1 ? parti.slice(1).join(' ') : nome;
  const cap = s => s.toLowerCase().replace(/(^|[\s'])\S/g, x => x.toUpperCase());
  const riga = (k, v) => '<tr><td style="padding:8px 0;color:#4a5568;font-size:13px;width:120px;vertical-align:top">' + k + '</td><td style="padding:8px 0;color:#0c1f33;font-size:15px;font-weight:600">' + esc_(v) + '</td></tr>';
  const html =
    '<div style="background:#eef1f5;padding:24px 12px;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif">' +
    '<div style="max-width:520px;margin:0 auto;background:#fff;border-radius:10px;overflow:hidden;border:1px solid #dde2ea">' +
    '<div style="background:#1c3a5e;border-bottom:4px solid #c9952f;padding:18px 22px;color:#fff">' +
    '<div style="font-family:Helvetica Neue,Helvetica,Arial,sans-serif;font-size:20px;font-weight:700">Compass <span style="color:#c9952f">QM</span></div>' +
    '<div style="font-size:11px;letter-spacing:.12em;color:#c9952f;margin-top:6px;font-weight:600">RICHIESTA DI TURNO</div></div>' +
    '<div style="padding:22px">' +
    (prova ? '<div style="background:#fff4e0;color:#8a5a0b;border-radius:6px;padding:8px 10px;font-size:13px;margin-bottom:14px">Questa è una PROVA: la richiesta non è stata scritta nel foglio.</div>' : '') +
    '<div style="font-size:16px;color:#0c1f33">Ciao ' + esc_(cap(saluto)) + ',</div>' +
    '<div style="font-size:14px;color:#0c1f33;margin-top:8px;line-height:1.5">abbiamo ricevuto la tua richiesta di turno. Eccola:</div>' +
    '<table style="width:100%;border-collapse:collapse;margin-top:12px;border-top:1px solid #dde2ea">' +
    (testi.length > 1 ? '<tr><td style="padding:8px 0;color:#4a5568;font-size:13px;width:120px;vertical-align:top">Giorni</td><td style="padding:8px 0;color:#0c1f33;font-size:15px;font-weight:600">' + testi.map(esc_).join('<br>') + '</td></tr>' : riga('Giorno', giornoTesto)) + riga('Preferenza', preferenza) + riga('Reparto', reparto) +
    (motivazione ? riga('Motivazione', motivazione) : '') + '</table>' +
    '<div style="font-size:13px;color:#4a5568;margin-top:16px;line-height:1.5">Questa mail conferma solo che la richiesta è arrivata: il turno della settimana resta quello pubblicato.</div>' +
    '</div><div style="padding:12px 22px;border-top:1px solid #dde2ea;font-size:11px;color:#888">Compass QM · mail automatica, non rispondere</div></div></div>';
  const testo = 'Ciao ' + cap(saluto) + ',\nabbiamo ricevuto la tua richiesta di turno.\n\n' + (testi.length > 1 ? 'Giorni:\n' + testi.join('\n') : 'Giorno: ' + giornoTesto) +
    '\nPreferenza: ' + preferenza + '\nReparto: ' + reparto + (motivazione ? '\nMotivazione: ' + motivazione : '') +
    '\n\nQuesta mail conferma solo che la richiesta è arrivata.\nCompass QM';
  const opz = {to: email, subject: (prova ? '[PROVA] ' : '') + 'Richiesta di turno ricevuta – ' + giornoTesto, body: testo, htmlBody: html, name: 'Compass QM'};
  try { MailApp.sendEmail(Object.assign({noReply: true}, opz)); }
  catch (x) { MailApp.sendEmail(opz); }
}

// Da eseguire una volta dall'editor (Esegui) dopo aver incollato questo codice: Google chiede
// al QM il permesso di leggere il modulo e di mandare mail. Va fatto PRIMA di ripubblicare il
// deployment, altrimenti anche la lettura di Compass si fermerebbe in attesa del permesso.
function controllaPermessi() {
  const el = elencoRichieste_();
  Logger.log('Nomi: ' + el.nomi.length + ' · reparti: ' + el.reparti.length + ' · preferenze: ' + el.preferenze.length);
  Logger.log('Mail ancora disponibili oggi: ' + MailApp.getRemainingDailyQuota());
}
