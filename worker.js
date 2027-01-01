// Worker Compass QM — sorgente canonica, versionata nel repository.
//
// Per aggiornare quello in produzione: Cloudflare → Workers → anthropic-proxy →
// "Modifica codice" → Cmd+A → incolla questo file → Deploy.
// Le variabili si impostano in Impostazioni → Variabili e segreti (mai nel codice).
//
// Cosa fa, in ordine di percorso:
//   /kv/get|set|delete   archivio condiviso fra i dispositivi (binding QM_STORAGE)
//   /hkg/camere          camere pronte della Galleria, senza codice (25/12/2026)
//   /turni-pref          Preferenze Turnazione nella Galleria, dietro PIN (16/11/2026)
//   qualsiasi altro      proxy verso l'API Anthropic
//
// Variabili usate:
//   QM_STORAGE (binding KV) · ANTHROPIC_API_KEY
//   QM_PASSWORD, QM_AUTH_SECRET, QM_AUTH_OBBLIGATORIA   accesso (lasciapassare)
//   CF_API_TOKEN, CF_ACCOUNT_ID, CF_KV_NAMESPACE        consumo KV (facoltative)

// Versione di questo file. Il Worker si pubblica a mano (copia-incolla su Cloudflare):
// senza un numero dichiarato dal Worker stesso non c'è modo di sapere se quello in
// produzione contiene davvero l'ultima correzione. Lo restituisce /versione.
const WORKER_VERSIONE = '2027-01-01c';

export default {
  // Copia notturna dell'archivio su R2 (09/12/2026, QM): scatta dal Cron Trigger di Cloudflare,
  // senza password ne' Google. Vedi backupR2.
  async scheduled(event, env, ctx) {
    ctx.waitUntil(backupR2(env).catch(e => backupR2Errore(env, e)));
  },
  async fetch(request, env) {
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      // X-QM-Pass va dichiarata qui, altrimenti il browser rifiuta di inviarla e ogni
      // richiesta arriverebbe senza lasciapassare — con la porta chiusa, tutto fermo.
      'Access-Control-Allow-Headers': 'Content-Type, X-QM-Pass',
      'Access-Control-Max-Age': '86400',
    };
    if (request.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

    const url = new URL(request.url);
    const json = (obj, status) => new Response(JSON.stringify(obj), {
      status: status || 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

    // ── ACCESSO: PASSWORD → LASCIAPASSARE ──
    // /kv/* era completamente aperto: chiunque conoscesse l'indirizzo di questo Worker —
    // scritto nel codice del sito, quindi pubblico — poteva LEGGERE tutti i dati di Compass
    // (nomi degli ospiti, cassa, DDT), MODIFICARLI e CANCELLARLI.
    // Verificato il 02/09/2026 con tre richieste da riga di comando, senza credenziali.
    //
    // La chiusura avviene in tre tempi, per non lasciare fuori nessuno:
    //   1. (adesso) il Worker rilascia lasciapassare, ma continua ad accettare tutto;
    //      conta pero' quanti accessi arrivano senza, per sapere quando si puo' chiudere.
    //   2. Compass e le app cominciano a usarlo: una password per dispositivo, una volta.
    //   3. quando il contatore degli accessi anonimi resta a zero per un giorno intero,
    //      si mette QM_AUTH_OBBLIGATORIA=si e la porta si chiude.
    //
    // Il lasciapassare e' firmato con QM_AUTH_SECRET e scade: non e' un segreto scritto nel
    // sito, quindi leggerne il sorgente non serve a niente.
    if (url.pathname === '/auth') {
      let corpo; try { corpo = await request.json(); } catch (e) { corpo = {}; }
      if (!env.QM_PASSWORD || !env.QM_AUTH_SECRET)
        return json({ ok: false, error: 'Accesso non ancora configurato sul Worker' }, 501);
      if (String(corpo.password || '') !== String(env.QM_PASSWORD))
        return json({ ok: false, error: 'Password non valida' }, 401);
      const scade = Date.now() + 180 * 86400000;      // sei mesi: si digita due volte l'anno
      return json({ ok: true, pass: await firmaPass(env, scade), scade });
    }

    // ── CODICE DELLA GALLERIA (12/09/2026) ──
    // Gestione Biancheria (biancheria-galleria.html) gira sui PC del Resident Manager, che
    // NON devono vedere l'archivio di Compass: ospiti, turni, cassa, fascicolo dipendenti.
    // Ricevono quindi un lasciapassare DIVERSO, "bg.<scadenza>.<firma>", che apre soltanto
    // la lettura e la scrittura delle chiavi bg_* (vedi permessoGalleria). Lo rilascia chi
    // ha già il lasciapassare di Compass, cioè il QM dal Pannello di Controllo; dura un anno
    // e l'app lo rinnova da sola. Si revoca come l'altro: cambiando QM_AUTH_SECRET.
    if (url.pathname === '/auth/galleria' || url.pathname === '/auth/galleria/rinnova') {
      const pass = request.headers.get('X-QM-Pass') || '';
      const ok = url.pathname === '/auth/galleria' ? await verificaPass(env, pass) : await verificaPassBg(env, pass);
      if (!ok) return json({ ok: false, error: 'Accesso non autorizzato' }, 401);
      const scade = Date.now() + 365 * 86400000;
      return json({ ok: true, pass: await firmaPassBg(env, scade), scade });
    }

    // ── PREFERENZE TURNAZIONE NELLA GALLERIA, DIETRO PIN (16/11/2026) ──
    // Il Resident Manager fa i turni di tutti e vede le richieste come il QM in Compass, ma
    // i PC della Galleria li usano anche i receptionist. Il modulo si apre solo con un PIN:
    // quello del Resident (lo sceglie lui al primo accesso) o quello del QM (lo sceglie il QM
    // da Compass). I PIN non sono mai salvati in chiaro: sale + PBKDF2, nelle chiavi
    // qm_pin_* — il codice della Galleria non legge chiavi qm_ (permessoGalleria).
    // Il PIN giusto restituisce un permesso "tp." che vale 5 minuti, e solo con quello
    // si leggono le richieste: l'app della Galleria non conosce l'indirizzo del foglio.
    // Cinque PIN sbagliati di fila fermano i tentativi per 15 minuti. PIN sbagliato e permesso
    // scaduto rispondono 403, non 401: il 401 nell'app vuol dire «codice del computer non valido».
    if (url.pathname === '/turni-pref') {
      let corpo; try { corpo = await request.json(); } catch (e) { corpo = {}; }
      const pass = request.headers.get('X-QM-Pass') || '';
      const qm = await verificaPass(env, pass);
      if (!qm && !(await verificaPassBg(env, pass))) return json({ ok: false, error: 'Accesso non autorizzato' }, 401);
      if (!env.QM_AUTH_SECRET) return json({ ok: false, error: 'Accesso non ancora configurato sul Worker' }, 501);
      const az = String(corpo.azione || '');
      const pinValido = p => /^\d{4,8}$/.test(String(p || ''));
      const leggi = async k => { try { return JSON.parse(await env.QM_STORAGE.get(k) || 'null'); } catch (e) { return null; } };
      const res = await leggi('qm_pin_resident'), suo = await leggi('qm_pin_qm');
      const ora = Date.now();
      const tent = (await leggi('qm_pin_tentativi')) || { n: 0, fino: 0 };
      // Interruttore della sola Gestione Turnazione, dal Pannello di Controllo di Compass
      // (21/11/2026). Sta in qm_bg_turnazione e non in una bg_*: il codice della Galleria
      // scrive le bg_*, e un interruttore che si riaccende da solo non spegne niente.
      // Spenta: non si apre e non si rinnova a nessuno, PIN giusto o no (423).
      const spenta = ((await leggi('qm_bg_turnazione')) || {}).attiva === false;
      if (spenta && ['apri', 'imposta-resident', 'dati', 'rinnova', 'storico', 'presenze', 'presenze-salva', 'bozze', 'bozze-salva'].includes(az))
        return json({ ok: false, spenta: true, error: 'La Gestione Turnazione è spenta dal Quality Manager' }, 423);
      // Ultimo accesso col PIN, per la scheda Compass OPS del Pannello: una scrittura per PIN.
      const segnaAccesso = chi => kvPut(env, 'qm_pin_ultimo', JSON.stringify({ ts: ora, chi }), 'Accesso col PIN');

      if (az === 'stato')
        return json({ ok: true, resident: !!res, qm: !!suo, spenta, bloccatoFino: tent.fino > ora ? tent.fino : 0 });

      // Il Resident sceglie il suo PIN UNA volta; per cambiarlo il QM lo azzera da Compass.
      if (az === 'imposta-resident') {
        if (res) return json({ ok: false, error: 'Il PIN del Front Office Manager c\'è già: per cambiarlo il QM lo azzera da Compass' }, 409);
        if (!pinValido(corpo.pin)) return json({ ok: false, error: 'Il PIN è di 4–8 cifre' }, 400);
        await env.QM_STORAGE.put('qm_pin_resident', JSON.stringify(await hashPin(corpo.pin)));
        await segnaAccesso('resident');
        const scade = ora + 5 * 60000;
        return json({ ok: true, tp: await firmaTp(env, scade), scade, chi: 'resident' });
      }
      // Il PIN del QM si sceglie e si cambia solo da Compass (lasciapassare del QM).
      if (az === 'imposta-qm') {
        if (!qm) return json({ ok: false, error: 'Solo da Compass' }, 403);
        if (!pinValido(corpo.pin)) return json({ ok: false, error: 'Il PIN è di 4–8 cifre' }, 400);
        await env.QM_STORAGE.put('qm_pin_qm', JSON.stringify(await hashPin(corpo.pin)));
        return json({ ok: true });
      }
      if (az === 'azzera-resident') {
        if (!qm) return json({ ok: false, error: 'Solo da Compass' }, 403);
        await env.QM_STORAGE.delete('qm_pin_resident');
        await env.QM_STORAGE.delete('qm_pin_tentativi');
        return json({ ok: true });
      }
      if (az === 'apri') {
        if (tent.fino > ora) return json({ ok: false, error: 'Troppi PIN sbagliati: riprova fra ' + Math.ceil((tent.fino - ora) / 60000) + ' minuti', bloccatoFino: tent.fino }, 429);
        let chi = '';
        if (pinValido(corpo.pin)) {
          if (res && (await hashPin(corpo.pin, res.sale)).hash === res.hash) chi = 'resident';
          else if (suo && (await hashPin(corpo.pin, suo.sale)).hash === suo.hash) chi = 'qm';
        }
        if (!chi) {
          const n = (tent.n || 0) + 1;
          await env.QM_STORAGE.put('qm_pin_tentativi', JSON.stringify(n >= 5 ? { n: 0, fino: ora + 15 * 60000 } : { n, fino: 0 }), { expirationTtl: 86400 });
          return json({ ok: false, error: n >= 5 ? 'PIN sbagliato. Tentativi fermi per 15 minuti' : 'PIN sbagliato', restano: n >= 5 ? 0 : 5 - n }, 403);
        }
        if (tent.n || tent.fino) await env.QM_STORAGE.delete('qm_pin_tentativi');
        await segnaAccesso(chi);
        const scade = ora + 5 * 60000;
        return json({ ok: true, tp: await firmaTp(env, scade), scade, chi });
      }
      if (az === 'dati') {
        if (!(await verificaTp(env, corpo.tp))) return json({ ok: false, error: 'Permesso scaduto: inserisci di nuovo il PIN' }, 403);
        try {
          const r = await fetch(env.TURNI_PREF_URL || TURNI_PREF_URL_PREDEFINITO);
          const j = await r.json();
          return json({ ok: true, richieste: (j && j.richieste) || [] });
        } catch (e) {
          return json({ ok: false, error: 'Il foglio delle richieste non risponde' }, 502);
        }
      }
      // Rinnovo (19/11/2026, QM): i 5 minuti contano dall'ultima attività sulla pagina, quindi
      // mentre si lavora l'app chiede un permesso nuovo prima che scada. Serve un permesso
      // ancora valido: scaduto, si rimette il PIN.
      if (az === 'rinnova') {
        if (!(await verificaTp(env, corpo.tp))) return json({ ok: false, error: 'Permesso scaduto: inserisci di nuovo il PIN' }, 403);
        const scade = ora + 5 * 60000;
        return json({ ok: true, tp: await firmaTp(env, scade), scade });
      }
      // Archivio dei turni (qm_turni_storico) per «Statistiche ricevimento e archivio turni»
      // della Galleria (19/11/2026): stesso permesso del PIN, sola lettura.
      if (az === 'storico') {
        if (!(await verificaTp(env, corpo.tp))) return json({ ok: false, error: 'Permesso scaduto: inserisci di nuovo il PIN' }, 403);
        let arch = {};
        try { arch = JSON.parse(await env.QM_STORAGE.get('qm_turni_storico') || '{}') || {}; } catch (e) { arch = {}; }
        return json({ ok: true, archivio: arch });
      }
      // Presenze Cascione (23/11/2026): fogli presenze per il consulente del lavoro, dietro lo
      // stesso PIN. Stanno in una chiave qm_ (il codice della Galleria non la legge da /kv).
      // Si salva UN pezzo alla volta — una società, un mese, una cella — rileggendo la chiave
      // qui: due computer che correggono insieme non si cancellano a vicenda.
      if (az === 'presenze' || az === 'presenze-salva') {
        if (!(await verificaTp(env, corpo.tp))) return json({ ok: false, error: 'Permesso scaduto: inserisci di nuovo il PIN' }, 403);
        let pr = {};
        try { pr = JSON.parse(await env.QM_STORAGE.get('qm_presenze_cascione') || '{}') || {}; } catch (e) { pr = {}; }
        if (!pr.societa || typeof pr.societa !== 'object') pr.societa = {};
        if (!pr.mesi || typeof pr.mesi !== 'object') pr.mesi = {};
        if (az === 'presenze') return json({ ok: true, presenze: pr });
        const chiave = String(corpo.chiave || ''), parte = String(corpo.parte || '');
        if (!/^[\w|-]{1,60}$/.test(chiave)) return json({ ok: false, error: 'Chiave non valida' }, 400);
        if (parte === 'societa') {
          if (corpo.dati == null) delete pr.societa[chiave];
          else if (typeof corpo.dati === 'object') pr.societa[chiave] = corpo.dati;
          else return json({ ok: false, error: 'Dati non validi' }, 400);
        } else if (parte === 'mese') {
          if (corpo.dati == null) delete pr.mesi[chiave];
          else if (typeof corpo.dati === 'object') pr.mesi[chiave] = corpo.dati;
          else return json({ ok: false, error: 'Dati non validi' }, 400);
        } else if (parte === 'cella') {
          const riga = String(corpo.riga || ''), cella = String(corpo.cella || '');
          if (!['o', 's', 'a'].includes(riga) || !cella || cella.length > 80) return json({ ok: false, error: 'Cella non valida' }, 400);
          const me = pr.mesi[chiave] || (pr.mesi[chiave] = {});
          const ri = me[riga] || (me[riga] = {});
          if (corpo.valore == null) delete ri[cella]; else ri[cella] = String(corpo.valore).slice(0, 8);
          me.ts = ora;
        } else return json({ ok: false, error: 'Parte non valida' }, 400);
        const testo = JSON.stringify(pr);
        if (testo.length > 5000000) return json({ ok: false, error: 'Troppi dati: togli un foglio vecchio' }, 413);
        await kvPut(env, 'qm_presenze_cascione', testo, 'Compass OPS');
        return json({ ok: true });
      }
      // Crea Turnazione in Compass OPS (04/12/2026, QM): la bozza dei turni (qm_turni_bozze) dietro
      // lo stesso PIN. È un elenco di record con id che Compass scrive con la fusione a tre: qui si
      // applicano SOLO i record cambiati (cambi: [{id, r}], r null = tolto) rileggendo la chiave,
      // così il FOM in OPS e il QM in Compass non si cancellano a vicenda.
      if (az === 'bozze' || az === 'bozze-salva') {
        if (!(await verificaTp(env, corpo.tp))) return json({ ok: false, error: 'Permesso scaduto: inserisci di nuovo il PIN' }, 403);
        let el = null;
        try { el = JSON.parse(await env.QM_STORAGE.get('qm_turni_bozze') || 'null'); } catch (e) { return json({ ok: false, error: 'Bozza non leggibile' }, 500); }
        if (el != null && !Array.isArray(el)) return json({ ok: false, error: 'Bozza non leggibile' }, 500);
        if (az === 'bozze') return json({ ok: true, bozze: el });
        const cambi = Array.isArray(corpo.cambi) ? corpo.cambi : null;
        if (!cambi || cambi.length > 2000) return json({ ok: false, error: 'Cambi non validi' }, 400);
        const lista = (el || []).slice();
        for (const c of cambi) {
          const id = c && typeof c.id === 'string' ? c.id : '';
          if (!id || id.length > 300) return json({ ok: false, error: 'Cambi non validi' }, 400);
          const r = c.r;
          if (r != null && (typeof r !== 'object' || Array.isArray(r) || r.id !== id)) return json({ ok: false, error: 'Cambi non validi' }, 400);
          // Date vere e basta (05/12/2026): `lun` e `giorno` finiscono nelle pagine di Compass e di OPS.
          if (r != null && ['lun', 'giorno'].some(k => r[k] != null && !/^\d{4}-\d{2}-\d{2}$/.test(String(r[k])))) return json({ ok: false, error: 'Cambi non validi' }, 400);
          const i = lista.findIndex(x => x && x.id === id);
          if (r == null) { if (i >= 0) lista.splice(i, 1); }
          else if (i >= 0) lista[i] = r; else lista.push(r);
        }
        const testo = JSON.stringify(lista);
        if (testo.length > 5000000) return json({ ok: false, error: 'Troppi dati nella bozza' }, 413);
        if (testo !== JSON.stringify(el || [])) await kvPut(env, 'qm_turni_bozze', testo, 'Compass OPS');
        return json({ ok: true, bozze: lista });
      }
      return json({ ok: false, error: 'Azione sconosciuta' }, 400);
    }

    // ── RICHIESTE DI TURNO (06/12/2026, QM) ──
    // La pagina richieste.html dei dipendenti (tutte le strutture) al posto del modulo Google.
    // Le richieste finiscono nello STESSO foglio di prima, attraverso lo script del foglio
    // (doPost), così Compass e OPS continuano a leggerle da lì. Senza lasciapassare: i
    // colleghi non hanno codici. L'interruttore è qm_rich_status e parte SPENTO (QM: «per
    // loro non cambierà niente finché non avrò approvato tutto»): spenta, la pagina dice che
    // non è attiva e l'invio si accetta solo come PROVA da un dispositivo del QM (niente riga
    // nel foglio, solo la mail di prova).
    if (url.pathname === '/richieste/elenco' || url.pathname === '/richieste/invia') {
      const script = env.TURNI_PREF_URL || TURNI_PREF_URL_PREDEFINITO;
      let st = null; try { st = JSON.parse(await env.QM_STORAGE.get('qm_rich_status') || 'null'); } catch (e) {}
      const attiva = richiesteAttiva(st);
      if (url.pathname === '/richieste/elenco') {
        try {
          const r = await fetch(script + '?elenco=1');
          const j = await r.json();
          if (!j || !Array.isArray(j.nomi)) throw new Error('elenco');
          return json({ ok: true, attiva, nomi: j.nomi, reparti: j.reparti || [], preferenze: j.preferenze || [] });
        } catch (e) {
          return json({ ok: false, attiva, error: 'Il foglio delle richieste non risponde' }, 502);
        }
      }
      if (request.method !== 'POST') return json({ ok: false, error: 'Solo POST' }, 405);
      const testo = await request.text();
      if (testo.length > 4000) return json({ ok: false, error: 'Richiesta troppo lunga' }, 413);
      let corpo; try { corpo = JSON.parse(testo); } catch (e) { return json({ ok: false, error: 'Richiesta non leggibile' }, 400); }
      const delQm = await verificaPass(env, request.headers.get('X-QM-Pass') || '');
      const esito = richiesteAmmessa(attiva, !!corpo.prova, delQm);
      if (!esito.ok) return json({ ok: false, spenta: !attiva, error: esito.error }, esito.status);
      corpo.prova = esito.prova;
      try {
        const r = await fetch(script, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(corpo), redirect: 'follow' });
        const j = await r.json();
        return json(j, j && j.ok ? 200 : 400);
      } catch (e) {
        return json({ ok: false, error: 'Il foglio delle richieste non risponde: riprova fra poco' }, 502);
      }
    }

    // Housekeeping Boutique senza codice (20/12/2026, QM: «non bloccarla con il codice»): la
    // SOLA chiave pub_hkb si LEGGE senza lasciapassare. Dentro ci sono solo numeri di camera del
    // Boutique (partenza/cambio/fermata) e il segno Booking.com: nessun nome, nessun dato di
    // ospiti. La scrive Compass (_hkbPubblica); scriverla resta riservato al lasciapassare.
    if (url.pathname === '/kv/get' && request.method === 'GET' && chiavePubblica(url.searchParams.get('key') || ''))
      return json({ value: await env.QM_STORAGE.get(url.searchParams.get('key')) });

    // Camere pronte della Galleria (25/12/2026, QM: «mosaico senza codice»). L'app Housekeeping
    // Galleria non ha lasciapassare e qui SCRIVE: per questo il percorso fa una cosa sola. Si
    // possono solo segnare/annullare camere che sono DAVVERO nel Piano di oggi (pub_hkb), solo per
    // oggi, e con un tetto di scritture al giorno (HKG_MAX_SCRITTURE): chi ha il link non può
    // consumare le 1.000 di tutto Compass. Nessun nome, nessun dato di ospiti.
    if (url.pathname === '/hkg/camere') {
      const oggi = hkgOggi();
      let st = null;
      try { st = JSON.parse(await env.QM_STORAGE.get('hkg_camere') || 'null'); } catch (e) { st = null; }
      if (!st || st.giorno !== oggi) st = { giorno: oggi, n: 0, camere: {} };   // ogni giorno da zero
      if (request.method === 'GET') return json({ ok: true, giorno: oggi, camere: st.camere });
      if (request.method !== 'POST') return json({ ok: false, error: 'Metodo non ammesso' }, 405);
      let corpo; try { corpo = await request.json(); } catch (e) { corpo = null; }
      if (!corpo || typeof corpo.camere !== 'object' || !corpo.camere) return json({ ok: false, error: 'Richiesta non valida' }, 400);
      if (corpo.giorno !== oggi) return json({ ok: false, error: 'Il giorno è cambiato: riapri l\'app' }, 409);
      let gal = null;
      try {
        const pub = JSON.parse(await env.QM_STORAGE.get('pub_hkb') || 'null');
        gal = ((pub && pub.giorni) || []).find(g => String(g.data).split('/').reverse().join('-') === oggi);
        gal = gal && gal.galleria;
      } catch (e) { gal = null; }
      if (!gal) return json({ ok: false, error: 'Il Piano di oggi non è ancora caricato' }, 409);
      const r = hkgApplica(st.camere, corpo.camere, gal, Date.now());
      if (r.cambiate) {
        if ((st.n || 0) >= HKG_MAX_SCRITTURE) return json({ ok: false, error: 'Troppe modifiche per oggi' }, 429);
        try { await kvPut(env, 'hkg_camere', JSON.stringify({ giorno: oggi, n: (st.n || 0) + 1, camere: r.camere }), 'Housekeeping Galleria', { expirationTtl: 172800 }); }
        catch (e) { return json({ ok: false, error: 'Non salvato: riprova' }, 503); }
      }
      return json({ ok: true, giorno: oggi, camere: r.camere, rifiutate: r.rifiutate });
    }

    // Vale per tutti i percorsi /kv/*. Finche' QM_AUTH_OBBLIGATORIA non e' 'si' non blocca
    // niente: si limita a contare chi passa senza lasciapassare, cosi' la decisione di
    // chiudere si prende su un numero e non a sensazione.
    if (url.pathname.startsWith('/kv/')) {
      const pass = request.headers.get('X-QM-Pass') || url.searchParams.get('pass') || '';
      let valido = await verificaPass(env, pass);
      // Codice della Galleria: vale solo per leggere e scrivere chiavi bg_*, anche a porta
      // aperta — altrimenti un codice limitato aprirebbe più di quanto dichiara.
      if (!valido && String(pass).startsWith('bg.')) {
        if (!(await verificaPassBg(env, pass))) return json({ ok: false, error: 'Accesso non autorizzato' }, 401);
        let chiave = '';
        if (url.pathname === '/kv/get') chiave = url.searchParams.get('key') || '';
        else if (url.pathname === '/kv/set') { try { chiave = String((await request.clone().json()).key || ''); } catch (e) {} }
        if (!permessoGalleria(url.pathname, chiave))
          return json({ ok: false, error: 'Questo codice apre solo i dati della Galleria' }, 403);
        valido = true;
      }
      if (!valido) {
        if (String(env.QM_AUTH_OBBLIGATORIA || '').toLowerCase() === 'si')
          return json({ ok: false, error: 'Accesso non autorizzato' }, 401);
        // Traccia gli accessi senza lasciapassare SENZA bruciare le scritture.
        //
        // La prima versione di questo contatore (02/09/2026) ne consumava una per OGNI
        // richiesta. Le letture sul piano gratuito sono 100.000 al giorno e non erano un
        // problema; le scritture sono 1.000, e ogni interrogazione di ogni dispositivo —
        // il giro di controllo ogni 30 secondi, moltiplicato per i PC e i telefoni — e'
        // diventata una scrittura. Il 03/09/2026 il limite era esaurito nel pomeriggio, e
        // da quel momento nessun dispositivo poteva piu' salvare niente.
        //
        // Ora si scrive al massimo una volta ogni 10 minuti (144 al giorno nel caso
        // peggiore). Il numero non e' piu' il totale degli accessi anonimi ma quante
        // finestre da dieci minuti hanno visto passare qualcuno senza lasciapassare: per
        // decidere se chiudere la porta serve sapere se e' zero, non quanto vale.
        try {
          const g = 'qm_auth_anon_' + new Date().toISOString().slice(0, 10);
          let st = {};
          try { st = JSON.parse(await env.QM_STORAGE.get(g) || '{}') || {}; } catch (e) { st = {}; }
          const ora = Date.now();
          if (typeof st !== 'object' || !st.ultimo || ora - st.ultimo > 600000) {
            await env.QM_STORAGE.put(g, JSON.stringify({
              n: ((st && st.n) || 0) + 1,
              ultimo: ora,
              visto: new Date(ora).toISOString(),
            }), { expirationTtl: 1209600 });
          }
        } catch (e) {}
      }
    }

    // ── ARCHIVIO KV ──
    // Elenco delle chiavi presenti nell'archivio. Serve al backup: KV non si racconta da
    // solo, e finora l'elenco di cosa salvare era scritto a mano in app.js — una chiave
    // nuova che nessuno aggiungeva restava fuori dal backup senza che si potesse
    // accorgersene, fino al giorno in cui l'originale non c'e' piu'.
    //
    // Sta sotto /kv/, quindi passa dallo stesso cancello: a porta chiusa vuole il
    // lasciapassare come tutto il resto. Le operazioni di elenco hanno un tetto proprio
    // (1.000 al giorno sul piano gratuito) e ognuna di queste ne consuma una per pagina:
    // e' pensato per il backup notturno, non per essere chiamato di continuo.
    if (url.pathname === '/kv/chiavi') {
      const chiavi = [];
      let cursore = undefined;
      // Tetto di sicurezza: 20 pagine da 1.000 = 20.000 chiavi. Oltre, meglio fermarsi e
      // dirlo che restare in giro finche' il Worker non viene ucciso per tempo di CPU.
      for (let i = 0; i < 20; i++) {
        const p = await env.QM_STORAGE.list({ limit: 1000, cursor: cursore });
        (p.keys || []).forEach(k => chiavi.push(k.name));
        if (p.list_complete || !p.cursor) return json({ ok: true, chiavi, complete: true });
        cursore = p.cursor;
      }
      return json({ ok: true, chiavi, complete: false });
    }
    // Chi ha scritto oggi, dato per dato (01/01/2027, QM). Sola lettura: una operazione di elenco.
    if (url.pathname === '/kv/scritture') {
      const giorno = new Date().toISOString().slice(0, 10), voci = [];
      let cursore = undefined;
      for (let i = 0; i < 20; i++) {
        const p = await env.QM_STORAGE.list({ limit: 1000, cursor: cursore });
        (p.keys || []).forEach(k => { const m = k.metadata; if (m && m.g === giorno && m.n > 0) voci.push({ k: k.name, n: m.n, t: m.t || 0, c: m.c || {} }); });
        if (p.list_complete || !p.cursor) break;
        cursore = p.cursor;
      }
      return json({ ok: true, giorno, voci });
    }
    if (url.pathname === '/kv/get') {
      const key = url.searchParams.get('key');
      if (!key) return new Response('missing key', { status: 400, headers: corsHeaders });
      return json({ value: await env.QM_STORAGE.get(key) });
    }
    if (url.pathname === '/kv/set') {
      const body = await request.json();
      await kvPut(env, body.key, body.value, body.da);
      return json({ ok: true });
    }
    if (url.pathname === '/kv/delete') {
      const key = url.searchParams.get('key');
      if (!key) return new Response('missing key', { status: 400, headers: corsHeaders });
      await env.QM_STORAGE.delete(key);
      return json({ ok: true });
    }

    // Il Worker si pubblica a mano: una correzione può essere scritta, versionata e non
    // attiva, senza che nessuno se ne accorga (è successo il 21/08/2026, per ore). Questo
    // punto permette a test/esegui.sh di confrontare la versione viva con quella nel
    // repository e segnalare la differenza prima di ogni pubblicazione.
    // Senza chiave di proposito: una stringa di versione non è un segreto, e un controllo
    // che richiede credenziali è un controllo che nessuno esegue.
    if (url.pathname === '/versione') {
      // `portaChiusa` serve alla scheda "Stato del sistema" di Compass: la variabile la
      // imposta il QM su Cloudflare, e da Compass non c'era modo di sapere se avesse fatto
      // presa. Non e' un segreto — dice solo se le richieste vengono filtrate, cosa che
      // chiunque scopre in un secondo provando a fare una richiesta.
      return json({
        ok: true,
        versione: WORKER_VERSIONE,
        portaChiusa: String(env.QM_AUTH_OBBLIGATORIA || '').toLowerCase() === 'si',
      });
    }


    // ── CONSUMO KV — il contatore vero di Cloudflare, tutte le postazioni ──────────
    // Il tetto stretto e' 1.000 scritture al giorno e ci e' gia' costato una giornata di
    // lavoro (03/09/2026). Ogni dispositivo puo' contare le proprie, ma il ciclo impazzito
    // puo' stare su un'altra macchina: serve il numero complessivo, e l'unico che lo conosce
    // e' Cloudflare stessa.
    //
    // Si interroga la sua interfaccia statistiche in sola lettura. Nessuna scrittura, nessun
    // dato di ospiti: solo quanti sono stati gli accessi all'archivio. Se le variabili non ci
    // sono, o il piano non espone quei dati, si risponde `disponibile:false` e Compass non
    // mostra la riga — meglio niente che un numero inventato.
    // ── COPIA SU R2 (09/12/2026, QM) ──
    // Seconda copia dell'archivio, accanto a quella su Drive: stesso formato del file di
    // «Scarica copia», nello spazio R2 (secchio compass-musica, prefisso backup/). Parte da sola
    // ogni notte (Cron Trigger) e a richiesta. Solo col lasciapassare di Compass.
    //   GET  /backup/elenco     {copie:[{k,dim,quando}], ultimo}
    //   GET  /backup/file?k=    il file JSON di una copia
    //   POST /backup/ora        la fa subito
    if (url.pathname.startsWith('/backup/')) {
      const passB = request.headers.get('X-QM-Pass') || '';
      if (!(await verificaPass(env, passB))) return json({ ok: false, error: 'Accesso non autorizzato' }, 401);
      if (!env.MUSICA) return json({ ok: false, error: 'Lo spazio R2 non è attivo su Cloudflare.' }, 503);
      if (url.pathname === '/backup/elenco' && request.method === 'GET') {
        const l = await env.MUSICA.list({ prefix: BACKUP_PREFISSO + 'compass-archivio-', limit: 1000 });
        const copie = l.objects.map(o => ({ k: o.key, dim: o.size, quando: o.uploaded })).sort((a, b) => a.k < b.k ? 1 : -1);
        let ultimo = null; try { const u = await env.MUSICA.get(BACKUP_PREFISSO + 'ultimo.json'); if (u) ultimo = JSON.parse(await u.text()); } catch (e) {}
        return json({ ok: true, copie, ultimo });
      }
      if (url.pathname === '/backup/file' && request.method === 'GET') {
        const k = url.searchParams.get('k') || '';
        if (!/^backup\/compass-archivio-\d{4}-\d{2}-\d{2}\.json$/.test(k)) return json({ ok: false, error: 'Copia non valida' }, 400);
        const o = await env.MUSICA.get(k);
        if (!o) return json({ ok: false, error: 'Copia non trovata' }, 404);
        return new Response(o.body, { headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
      }
      if (url.pathname === '/backup/ora' && request.method === 'POST') {
        try { return json({ ok: true, ...(await backupR2(env)) }); }
        catch (e) { await backupR2Errore(env, e); return json({ ok: false, error: String(e && e.message || e) }, 500); }
      }
      return json({ ok: false, error: 'Rotta non trovata' }, 404);
    }
    // ── MUSICA LOBBY (06/12/2026, QM) ──
    // Gli MP3 (e gli M4A, dal 06/12) della compilation della lobby (licenze del QM) stanno nello spazio file R2 di
    // Cloudflare, legato qui come env.MUSICA. Il lettore di Suno e' stato tolto: suonava un
    // brano per volta in un riquadro nuovo, che Chrome non fa partire a pagina nascosta, e
    // lasciava pause e ripartenze (QM: «deve essere una cosa professionale»). Solo col
    // lasciapassare di Compass, non col codice della Galleria.
    //   GET  /musica            elenco {k, titolo, durata, dim}
    //   GET  /musica/brano?k=   il file (Compass lo scarica intero e lo suona da se')
    //   POST /musica/carica?titolo=&durata=   corpo = l'MP3 o l'M4A
    //   POST /musica/elimina    {k}
    // Dal 06/12/2026 (sera) anche il catalogo condiviso fra i PC, in R2 «catalogo.json»:
    // titoli rinominati, ordine della compilation, copertine. Si cambia UNA cosa per volta
    // ({op:'titolo'} / {op:'sposta'}), riletto e riscritto qui: mai un elenco intero dal PC.
    //   POST /musica/catalogo   {op:'titolo',k,titolo} | {op:'sposta',k,prima}
    //   GET  /musica/copertina?k=        il JPG della copertina
    //   POST /musica/copertina?k=        corpo = JPG (fatto da Compass, al massimo 1 MB)
    //   POST /musica/copertina-via {k}
    // Dal 01/01/2027 quali PC stanno suonando: un oggettino R2 per PC (mai un elenco da rileggere e
    // riscrivere), i dati nei metadati. Nessuna scrittura KV.
    //   POST /musica/ascolto    {id, nome, s:'suona'|'pausa'|'bloccata', titolo, vol}
    //   GET  /musica/ascolto    {ora, pc:[{id, nome, s, titolo, vol, t}]}
    if (url.pathname === '/musica' || url.pathname.startsWith('/musica/')) {
      const passM = request.headers.get('X-QM-Pass') || '';
      if (!(await verificaPass(env, passM))) return json({ ok: false, error: 'Accesso non autorizzato' }, 401);
      if (!env.MUSICA) return json({ ok: false, error: 'Lo spazio dei brani (R2) non è ancora attivo su Cloudflare.' }, 503);
      if (url.pathname === '/musica' && request.method === 'GET') {
        const cat = await musicaCatalogo(env);
        const brani = musicaOrdina(await musicaElenco(env, cat), cat.ordine);
        return json({ ok: true, brani, ordine: cat.ordine });
      }
      if (url.pathname === '/musica/ascolto' && request.method === 'POST') {
        let d = null;
        try { d = await request.json(); } catch (e) {}
        const a = musicaAscoltoPulito(d);
        if (!a) return json({ ok: false, error: 'Richiesta non valida' }, 400);
        await env.MUSICA.put('ascolto/' + a.id, '', { customMetadata: { d: encodeURIComponent(JSON.stringify(a)) } });
        return json({ ok: true });
      }
      if (url.pathname === '/musica/ascolto' && request.method === 'GET') {
        const l = await env.MUSICA.list({ prefix: 'ascolto/', include: ['customMetadata'], limit: 100 });
        const ora = Date.now(), pc = [], vecchi = [];
        l.objects.forEach(o => {
          const t = new Date(o.uploaded).getTime();
          if (ora - t > MUSICA_ASCOLTO_MAX) { vecchi.push(o.key); return; }
          let a = null;
          try { a = musicaAscoltoPulito(JSON.parse(decodeURIComponent((o.customMetadata || {}).d || ''))); } catch (e) {}
          if (a) pc.push(Object.assign(a, { t }));
        });
        if (vecchi.length) await env.MUSICA.delete(vecchi);
        return json({ ok: true, ora, pc });
      }
      if (url.pathname === '/musica/catalogo' && request.method === 'POST') {
        let op = null;
        try { op = await request.json(); } catch (e) {}
        if (!op || !musicaChiaveValida(op.k)) return json({ ok: false, error: 'Richiesta non valida' }, 400);
        const cat = await musicaCatalogo(env);
        const brani = musicaOrdina(await musicaElenco(env, cat), cat.ordine);
        if (!brani.some(b => b.k === op.k)) return json({ ok: false, error: 'Brano non trovato' }, 404);
        const nuovo = musicaApplica(cat, op, brani.map(b => b.k));
        if (!nuovo) return json({ ok: false, error: 'Richiesta non valida' }, 400);
        await env.MUSICA.put('catalogo.json', JSON.stringify(nuovo), { httpMetadata: { contentType: 'application/json' } });
        return json({ ok: true, ordine: nuovo.ordine, titoli: nuovo.titoli });
      }
      if (url.pathname === '/musica/copertina' && request.method === 'GET') {
        const k = url.searchParams.get('k') || '';
        if (!musicaChiaveValida(k)) return json({ ok: false, error: 'Brano non valido' }, 400);
        const o = await env.MUSICA.get(musicaChiaveCop(k));
        if (!o) return json({ ok: false, error: 'Copertina non trovata' }, 404);
        return new Response(o.body, { headers: { ...corsHeaders, 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=31536000' } });
      }
      if (url.pathname === '/musica/copertina' && request.method === 'POST') {
        const k = url.searchParams.get('k') || '';
        if (!musicaChiaveValida(k)) return json({ ok: false, error: 'Brano non valido' }, 400);
        const dim = Number(request.headers.get('Content-Length') || 0);
        if (!(dim > 0) || dim > MUSICA_COP_MAX) return json({ ok: false, error: 'Immagine troppo grande o vuota' }, 413);
        const buf = await request.arrayBuffer();
        const b = new Uint8Array(buf, 0, Math.min(3, buf.byteLength));
        if (buf.byteLength !== dim || !(b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF)) return json({ ok: false, error: 'Non è un JPG' }, 415);
        if (!(await env.MUSICA.head(k))) return json({ ok: false, error: 'Brano non trovato' }, 404);
        await env.MUSICA.put(musicaChiaveCop(k), buf, { httpMetadata: { contentType: 'image/jpeg' } });
        const cat = await musicaCatalogo(env);
        const ts = Date.now();
        cat.cop[k] = ts;
        await env.MUSICA.put('catalogo.json', JSON.stringify(cat), { httpMetadata: { contentType: 'application/json' } });
        return json({ ok: true, cop: ts });
      }
      if (url.pathname === '/musica/copertina-via' && request.method === 'POST') {
        let k = '';
        try { k = String((await request.json()).k || ''); } catch (e) {}
        if (!musicaChiaveValida(k)) return json({ ok: false, error: 'Brano non valido' }, 400);
        await env.MUSICA.delete(musicaChiaveCop(k));
        const cat = await musicaCatalogo(env);
        if (cat.cop[k]) { delete cat.cop[k]; await env.MUSICA.put('catalogo.json', JSON.stringify(cat), { httpMetadata: { contentType: 'application/json' } }); }
        return json({ ok: true });
      }
      if (url.pathname === '/musica/brano' && request.method === 'GET') {
        const k = url.searchParams.get('k') || '';
        if (!musicaChiaveValida(k)) return json({ ok: false, error: 'Brano non valido' }, 400);
        // ?testa=1: solo i primi 2 MB (dove un MP3 tiene la copertina), per non scaricare tutto.
        const testa = url.searchParams.get('testa') === '1';
        const o = await env.MUSICA.get(k, testa ? { range: { offset: 0, length: 2 * 1024 * 1024 } } : undefined);
        if (!o) return json({ ok: false, error: 'Brano non trovato' }, 404);
        return new Response(o.body, { headers: { ...corsHeaders, 'Content-Type': /\.m4a$/.test(k) ? 'audio/mp4' : 'audio/mpeg', 'Cache-Control': testa ? 'no-store' : 'private, max-age=86400' } });
      }
      if (url.pathname === '/musica/carica' && request.method === 'POST') {
        const dim = Number(request.headers.get('Content-Length') || 0);
        if (!(dim > 0) || dim > MUSICA_MAX_BYTE) return json({ ok: false, error: 'File troppo grande o vuoto' }, 413);
        const titolo = musicaTitolo(url.searchParams.get('titolo'));
        const buf = await request.arrayBuffer();
        const formato = musicaFormato(new Uint8Array(buf, 0, Math.min(12, buf.byteLength)));
        if (buf.byteLength !== dim || !formato) return json({ ok: false, error: 'Non è un MP3 né un M4A' }, 415);
        const k = musicaChiave(titolo, dim, formato);
        if (await env.MUSICA.head(k)) return json({ ok: true, k, gia: true });
        await env.MUSICA.put(k, buf, { httpMetadata: { contentType: formato === 'm4a' ? 'audio/mp4' : 'audio/mpeg' }, customMetadata: { titolo, durata: String(musicaDurata(url.searchParams.get('durata'))) } });
        return json({ ok: true, k });
      }
      if (url.pathname === '/musica/elimina' && request.method === 'POST') {
        let k = '';
        try { k = String((await request.json()).k || ''); } catch (e) {}
        if (!musicaChiaveValida(k)) return json({ ok: false, error: 'Brano non valido' }, 400);
        await env.MUSICA.delete(k);
        await env.MUSICA.delete(musicaChiaveCop(k));
        const cat = await musicaCatalogo(env);
        if (cat.titoli[k] || cat.cop[k] || cat.ordine.includes(k)) {
          delete cat.titoli[k]; delete cat.cop[k]; cat.ordine = cat.ordine.filter(x => x !== k);
          await env.MUSICA.put('catalogo.json', JSON.stringify(cat), { httpMetadata: { contentType: 'application/json' } });
        }
        return json({ ok: true });
      }
      return json({ ok: false, error: 'Richiesta non valida' }, 404);
    }

    // ── ORIGINALI DEI DOCUMENTI DEI FORNITORI (01/01/2027, QM) ──
    // Foto e PDF di DDT e fatture, stesso secchio R2 dei brani, prefisso documenti/. Il collegamento
    // (`orig`) sta nel record di qm_ddt. Nessuna rotta per cancellare: un DDT eliminato per sbaglio e
    // recuperato dal backup ritrova il suo originale. Solo col lasciapassare di Compass.
    //   POST /documenti/carica?id=   corpo = JPG o PDF  →  {k}
    //   GET  /documenti/file?k=      il file
    //   GET  /documenti/spazio       {byte, n, documenti}  tutto il secchio
    if (url.pathname.startsWith('/documenti/')) {
      if (!(await verificaPass(env, request.headers.get('X-QM-Pass') || ''))) return json({ ok: false, error: 'Accesso non autorizzato' }, 401);
      if (!env.MUSICA) return json({ ok: false, error: 'Lo spazio R2 non è attivo su Cloudflare.' }, 503);
      if (url.pathname === '/documenti/carica' && request.method === 'POST') {
        const dim = Number(request.headers.get('Content-Length') || 0);
        if (!(dim > 0) || dim > DOCUMENTI_MAX) return json({ ok: false, error: 'Documento troppo grande o vuoto' }, 413);
        const buf = await request.arrayBuffer();
        const tipo = documentoTipo(new Uint8Array(buf, 0, Math.min(5, buf.byteLength)));
        if (buf.byteLength !== dim || !tipo) return json({ ok: false, error: 'Non è un JPG o un PDF' }, 415);
        const k = documentoChiave(url.searchParams.get('id'), tipo, Date.now());
        if (!k) return json({ ok: false, error: 'Richiesta non valida' }, 400);
        await env.MUSICA.put(k, buf, { httpMetadata: { contentType: tipo === 'pdf' ? 'application/pdf' : 'image/jpeg' } });
        return json({ ok: true, k });
      }
      if (url.pathname === '/documenti/file' && request.method === 'GET') {
        const k = url.searchParams.get('k') || '';
        if (!documentoValido(k)) return json({ ok: false, error: 'Documento non valido' }, 400);
        const o = await env.MUSICA.get(k);
        if (!o) return json({ ok: false, error: 'Documento non trovato' }, 404);
        return new Response(o.body, { headers: { ...corsHeaders, 'Content-Type': /\.pdf$/.test(k) ? 'application/pdf' : 'image/jpeg', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, max-age=86400' } });
      }
      if (url.pathname === '/documenti/spazio' && request.method === 'GET') {
        let byte = 0, n = 0, documenti = 0, cursor;
        for (let giro = 0; giro < 30; giro++) {
          const l = await env.MUSICA.list({ limit: 1000, cursor });
          l.objects.forEach(o => { byte += o.size; n++; if (o.key.startsWith('documenti/')) documenti++; });
          if (!l.truncated) break;
          cursor = l.cursor;
        }
        return json({ ok: true, byte, n, documenti });
      }
      return json({ ok: false, error: 'Richiesta non valida' }, 404);
    }

    if (url.pathname === '/consumo') {
      const passC = request.headers.get('X-QM-Pass') || url.searchParams.get('pass') || '';
      if (String(env.QM_AUTH_OBBLIGATORIA || '').toLowerCase() === 'si' && !(await verificaPass(env, passC)))
        return json({ ok: false, error: 'Accesso non autorizzato' }, 401);
      if (!env.CF_API_TOKEN || !env.CF_ACCOUNT_ID || !env.CF_KV_NAMESPACE)
        return json({ ok: true, disponibile: false, motivo: 'variabili non configurate sul Worker' });

      const oggi = new Date().toISOString().slice(0, 10);
      const q = `query($acct:String!,$ns:String!,$dal:Date!){
        viewer{ accounts(filter:{accountTag:$acct}){
          kvOperationsAdaptiveGroups(limit:1000, filter:{date_geq:$dal, namespaceId:$ns}){
            sum{ requests } dimensions{ actionType }
          } } } }`;
      try {
        const r = await fetch('https://api.cloudflare.com/client/v4/graphql', {
          method: 'POST',
          headers: { 'Authorization': 'Bearer ' + env.CF_API_TOKEN, 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: q, variables: { acct: env.CF_ACCOUNT_ID, ns: env.CF_KV_NAMESPACE, dal: oggi } }),
        });
        const j = await r.json();
        if (j.errors && j.errors.length)
          return json({ ok: true, disponibile: false, motivo: (j.errors[0] && j.errors[0].message) || 'la statistica non risponde' });
        const gruppi = (((j.data || {}).viewer || {}).accounts || [{}])[0];
        const righe = (gruppi && gruppi.kvOperationsAdaptiveGroups) || [];
        const per = {};
        righe.forEach(x => {
          const tipo = ((x.dimensions || {}).actionType) || 'altro';
          per[tipo] = (per[tipo] || 0) + (((x.sum || {}).requests) || 0);
        });
        return json({ ok: true, disponibile: true, giorno: oggi, operazioni: per });
      } catch (e) {
        return json({ ok: true, disponibile: false, motivo: (e && e.message) || 'errore di rete' });
      }
    }

    // ── PROXY ANTHROPIC ──
    // Anche questo vuole il lasciapassare. Non custodisce dati degli ospiti — quelli stanno
    // in /kv/ — ma gira richieste a carico di ANTHROPIC_API_KEY: senza controllo, chiunque
    // conosca l'indirizzo del Worker (che e' pubblico nel sorgente del sito) puo' spendere
    // soldi altrui. Stesso interruttore di /kv/: finche' QM_AUTH_OBBLIGATORIA non e' 'si'
    // non blocca niente, cosi' l'ordine di pubblicazione non puo' spegnere l'analisi dei PDF.
    if (String(env.QM_AUTH_OBBLIGATORIA || '').toLowerCase() === 'si') {
      const passAI = request.headers.get('X-QM-Pass') || url.searchParams.get('pass') || '';
      if (!(await verificaPass(env, passAI)))
        return json({ ok: false, error: 'Accesso non autorizzato' }, 401);
    }
    const body = await request.json();
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify(body),
    });
    return json(await response.json());
  }
};

// ────────────────────────────────────────────────────────────────────────────
// Utilità comuni
// ────────────────────────────────────────────────────────────────────────────
// Lasciapassare = scadenza + firma HMAC-SHA256 con QM_AUTH_SECRET. Non contiene dati e non
// si puo' fabbricare senza il segreto, che vive solo qui sul Worker.
// Musica lobby (06/12/2026): gli MP3 e gli M4A nello spazio file R2. Chiave = brani/<titolo
// semplificato>-<byte>.mp3 (o .m4a): lo stesso file caricato due volte (stesso nome, stessa dimensione) non si doppia.
const MUSICA_MAX_BYTE = 60 * 1024 * 1024;
function musicaTitolo(t) {
  const x = String(t == null ? '' : t).replace(/[\u0000-\u001f\u007f]/g, '').replace(/^brani\//, '').replace(/-\d+\.(mp3|m4a)$/i, '').trim();
  return (x || 'Senza titolo').slice(0, 120);
}
function musicaDurata(d) { const n = Math.round(Number(d) || 0); return n > 0 && n < 7200 ? n : 0; }
function musicaChiave(titolo, dim, formato) {
  const s = String(titolo || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'brano';
  return 'brani/' + s + '-' + Math.max(0, Math.floor(Number(dim) || 0)) + (formato === 'm4a' ? '.m4a' : '.mp3');
}
function musicaChiaveValida(k) { return /^brani\/[a-z0-9-]{1,80}-\d{1,9}\.(mp3|m4a)$/.test(String(k || '')); }
// Che file e' dai primi byte: un MP3 comincia con «ID3» (etichette) o con un fotogramma audio
// (0xFF 0xE?/0xF?); un M4A ha «ftyp» dal quinto byte. Altrimenti ''.
function musicaFormato(b) {
  if (!b || b.length < 3) return '';
  if ((b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) || (b[0] === 0xFF && (b[1] & 0xE0) === 0xE0)) return 'mp3';
  if (b.length >= 8 && b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70) return 'm4a';
  return '';
}

// Originali dei documenti (01/01/2027). Pure.
const DOCUMENTI_MAX = 20 * 1024 * 1024;
function documentoTipo(b) {
  if (b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF) return 'jpg';
  if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 && b[4] === 0x2D) return 'pdf';
  return '';
}
function documentoChiave(id, tipo, ora) {
  const i = String(id || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
  return i && tipo ? 'documenti/' + i + '-' + Number(ora).toString(36) + '.' + tipo : '';
}
function documentoValido(k) { return /^documenti\/[A-Za-z0-9_-]{1,60}\.(jpg|pdf)$/.test(String(k || '')); }
// Il segnale di un PC che suona (01/01/2027): solo campi noti e corti, null se non valido. Puro.
const MUSICA_ASCOLTO_MAX = 7 * 24 * 3600 * 1000;   // un PC che non si sente da una settimana sparisce
function musicaAscoltoPulito(d) {
  if (!d || !/^[a-z0-9]{6,24}$/.test(String(d.id || '')) || ['suona', 'pausa', 'bloccata'].indexOf(d.s) < 0) return null;
  const c = (x, n) => String(x == null ? '' : x).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, n);
  return { id: String(d.id), nome: c(d.nome, 24), s: d.s, titolo: c(d.titolo, 80), vol: Math.max(0, Math.min(100, Math.round(Number(d.vol) || 0))) };
}
// Catalogo condiviso della musica (06/12/2026): {titoli:{k:titolo}, ordine:[k], cop:{k:ts}}.
const MUSICA_COP_MAX = 1024 * 1024;
function musicaChiaveCop(k) { return 'copertine/' + String(k).replace(/^brani\//, '') + '.jpg'; }
function musicaCatalogoPulito(c) {
  c = c && typeof c === 'object' ? c : {};
  const titoli = {}, cop = {};
  Object.keys(c.titoli || {}).forEach(k => { if (musicaChiaveValida(k)) titoli[k] = musicaTitolo(c.titoli[k]); });
  Object.keys(c.cop || {}).forEach(k => { const t = Number(c.cop[k]) || 0; if (musicaChiaveValida(k) && t > 0) cop[k] = t; });
  const ordine = Array.isArray(c.ordine) ? c.ordine.filter((k, i, a) => musicaChiaveValida(k) && a.indexOf(k) === i) : [];
  return { titoli, ordine, cop };
}
async function musicaCatalogo(env) {
  const o = await env.MUSICA.get('catalogo.json');
  if (!o) return musicaCatalogoPulito(null);
  let c = null;
  try { c = JSON.parse(await o.text()); } catch (e) { c = null; }
  return musicaCatalogoPulito(c);
}
async function musicaElenco(env, cat) {
  const brani = [];
  let cursor;
  for (let giro = 0; giro < 10; giro++) {
    const l = await env.MUSICA.list({ prefix: 'brani/', include: ['customMetadata'], limit: 1000, cursor });
    l.objects.forEach(o => {
      const m = o.customMetadata || {};
      brani.push({ k: o.key, titolo: cat.titoli[o.key] || musicaTitolo(m.titolo || o.key), durata: musicaDurata(m.durata), dim: o.size, cop: cat.cop[o.key] || 0 });
    });
    if (!l.truncated) break;
    cursor = l.cursor;
  }
  return brani;
}
// L'ordine della compilation: prima i brani messi in fila a mano (nell'ordine del catalogo),
// poi tutti gli altri per titolo. La stessa funzione sta in Compass (_musOrdina). Puro.
function musicaOrdina(brani, ordine) {
  const pos = {};
  (ordine || []).forEach((k, i) => { if (!(k in pos)) pos[k] = i; });
  return (brani || []).slice().sort((a, b) => {
    const pa = a.k in pos ? pos[a.k] : Infinity, pb = b.k in pos ? pos[b.k] : Infinity;
    if (pa !== pb) return pa < pb ? -1 : 1;
    return String(a.titolo).localeCompare(String(b.titolo), 'it', { numeric: true }) || (a.k < b.k ? -1 : a.k > b.k ? 1 : 0);
  });
}
// Una modifica al catalogo. `chiavi` = tutti i brani nell'ordine che si vede adesso.
// 'sposta' mette k prima di `prima` ('' = in fondo) e fissa l'ordine di tutta la compilation. Puro.
function musicaApplica(cat, op, chiavi) {
  const c = musicaCatalogoPulito(JSON.parse(JSON.stringify(cat || {})));
  if (op.op === 'titolo') {
    const t = String(op.titolo == null ? '' : op.titolo).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 120);
    if (t) c.titoli[op.k] = t; else delete c.titoli[op.k];
    return c;
  }
  if (op.op === 'sposta') {
    const prima = String(op.prima || '');
    if (prima === op.k) return c;
    const resto = (chiavi || []).filter(k => k !== op.k);
    const i = prima ? resto.indexOf(prima) : -1;
    if (prima && i < 0) return null;
    if (i < 0) resto.push(op.k); else resto.splice(i, 0, op.k);
    c.ordine = resto;
    return c;
  }
  return null;
}

async function chiaveHmac(env) {
  return crypto.subtle.importKey('raw', new TextEncoder().encode(String(env.QM_AUTH_SECRET || '')),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}
function b64url(buf) {
  let s = '';
  const b = new Uint8Array(buf);
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
async function firmaPass(env, scade) {
  const k = await chiaveHmac(env);
  const f = await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(String(scade)));
  return scade + '.' + b64url(f);
}
async function verificaPass(env, pass) {
  try {
    if (!env.QM_AUTH_SECRET || !pass) return false;
    const i = String(pass).indexOf('.');
    if (i < 1) return false;
    const scade = Number(String(pass).slice(0, i));
    if (!(scade > Date.now())) return false;              // scaduto
    return (await firmaPass(env, scade)) === String(pass); // firma corrispondente
  } catch (e) { return false; }
}

// Il lasciapassare della Galleria: stessa firma, ma su "bg.<scadenza>", così uno non si
// può spacciare per l'altro.
async function firmaPassBg(env, scade) {
  const k = await chiaveHmac(env);
  const f = await crypto.subtle.sign('HMAC', k, new TextEncoder().encode('bg.' + scade));
  return 'bg.' + scade + '.' + b64url(f);
}
async function verificaPassBg(env, pass) {
  try {
    if (!env.QM_AUTH_SECRET || !pass) return false;
    const m = String(pass).match(/^bg\.(\d+)\./);
    if (!m) return false;
    const scade = Number(m[1]);
    if (!(scade > Date.now())) return false;
    return (await firmaPassBg(env, scade)) === String(pass);
  } catch (e) { return false; }
}
// Cosa apre il codice della Galleria: SOLO /kv/get e /kv/set, SOLO chiavi bg_*. Niente
// elenco delle chiavi, niente cancellazioni, niente proxy AI.
// Le chiavi che si leggono senza lasciapassare: una sola, scritta per intero, mai un prefisso.
function chiavePubblica(chiave) {
  return chiave === 'pub_hkb';
}
// ── Camere pronte della Galleria (25/12/2026) ──
const HKG_MAX_SCRITTURE = 300;
function hkgOggi(d) { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d || new Date()); }
// Di che tipo è oggi una camera della Galleria: 'p' partenza (con o senza arrivo), 'a' arrivo in una
// camera già libera, 'f' fermata, '' se nel Piano di oggi non c'è.
function hkgTipo(g,c){
  const ha=k=>((g&&g[k])||[]).map(String).includes(c);
  return ha('partenze')||ha('cambi')?'p':ha('arrivi')?'a':ha('fermate')?'f':'';
}
// Pronta SOLO se una housekeeper l'ha toccata (QM, 25/12/2026: le camere già pulite non risultano
// pronte finché non sono controllate). Toccata da fermata o da libera e poi diventata partenza
// (Piano ricaricato): va rifatta, il segno non vale più.
function hkgPronta(v,t){return!!(v&&v.p&&!(t==='p'&&v.t!=='p'));}
// Applica i tocchi di un telefono allo stato di oggi: vince il più recente, camera per camera. L'ora
// non può essere nel futuro; il tipo lo decide il Piano, non il telefono. Camere fuori dal Piano di
// oggi: rifiutate. Se niente cambia davvero, niente scrittura.
function hkgApplica(prima, tocchi, gal, ora) {
  const camere = Object.assign({}, prima || {}), rifiutate = [];
  let cambiate = 0;
  Object.keys(tocchi || {}).slice(0, 80).forEach(c => {
    const t = /^(00\d|[134]\d\d)$/.test(c) ? hkgTipo(gal, c) : '', x = tocchi[c] || {};
    if (!t || !(Number(x.ts) > 0)) { rifiutate.push(String(c).slice(0, 12)); return; }
    const v = camere[c], ts = Math.min(Number(x.ts), ora), p = x.p ? 1 : 0;
    if (p === (hkgPronta(v, t) ? 1 : 0) || (v && v.ts >= ts)) return;
    camere[c] = { p, t, ts }; cambiate++;
  });
  return { camere, cambiate, rifiutate };
}
// ── CHI HA SCRITTO OGGI (01/01/2027, QM) ──
// Cloudflare dice quante scritture, non di quale dato. Il conto sta nei `metadata` della chiave
// stessa, cioè dentro la scrittura che si sta già facendo: NESSUNA scrittura in più, una lettura.
// Il giorno è quello di Cloudflare (UTC), come il contatore del tetto. `_kvConta` tiene l'ultimo
// conto in memoria: a scritture ravvicinate la lettura può essere indietro. Se il conto non riesce
// si scrive lo stesso, senza: non deve mai fermare un salvataggio.
const _kvConta = new Map();
function kvContaNuovo(a, b, giorno, chi, ora) {
  const buono = x => x && x.g === giorno && x.n > 0 ? x : null;
  const A = buono(a), B = buono(b), p = A && B ? (B.n > A.n ? B : A) : (A || B || { n: 0, c: {} });
  const c = Object.assign({}, p.c);
  let nome = String(chi || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 24) || 'non indicato';
  if (!Object.prototype.hasOwnProperty.call(c, nome) && Object.keys(c).length >= 6) nome = 'altri';
  c[nome] = (Object.prototype.hasOwnProperty.call(c, nome) ? c[nome] : 0) + 1;
  return { g: giorno, n: p.n + 1, t: ora, c };
}
async function kvPut(env, chiave, valore, chi, opzioni) {
  let m = null;
  try {
    const x = await env.QM_STORAGE.getWithMetadata(chiave);
    m = kvContaNuovo(x && x.metadata, _kvConta.get(chiave), new Date().toISOString().slice(0, 10), chi, Date.now());
    _kvConta.set(chiave, m);
  } catch (e) { m = null; }
  return env.QM_STORAGE.put(chiave, valore, m ? Object.assign({}, opzioni, { metadata: m }) : opzioni);
}
function permessoGalleria(percorso, chiave) {
  if (percorso !== '/kv/get' && percorso !== '/kv/set') return false;
  return /^bg_[A-Za-z0-9_]+$/.test(String(chiave || ''));
}

// ── Richieste di turno (06/12/2026) ──
// Accesa solo se il QM l'ha accesa davvero: una chiave mancante o rovinata vuol dire spenta.
function richiesteAttiva(st) { return !!(st && st.attiva === true); }
// Chi può mandare cosa. Accesa: tutti, davvero; la prova solo dal QM. Spenta: solo la prova,
// solo dal QM — anche se la pagina chiede un invio vero, diventa una prova.
function richiesteAmmessa(attiva, prova, delQm) {
  if (prova || !attiva) {
    if (!delQm) return { ok: false, status: attiva ? 403 : 423, error: attiva ? 'La prova si fa solo dai dispositivi del Quality Manager' : 'La pagina delle richieste non è ancora attiva' };
    return { ok: true, prova: true };
  }
  return { ok: true, prova: false };
}

// ── PIN e permesso delle Preferenze Turnazione (16/11/2026) ──
// Lo stesso indirizzo che Compass usa per leggere il foglio. Si può spostare in una variabile
// TURNI_PREF_URL del Worker; finché non c'è, vale questo.
const TURNI_PREF_URL_PREDEFINITO = 'https://script.google.com/macros/s/AKfycbzCbHxJbSfxg8X49w2JlfI9xo3HqhDiOa6E_0SDstdrvpQTQfqd2euaGp1oIK3zo0CA/exec';
// PIN mai in chiaro: sale casuale + PBKDF2-SHA256 (100.000 giri, il massimo dei Worker).
async function hashPin(pin, sale) {
  const s = sale ? Uint8Array.from(atob(sale), c => c.charCodeAt(0)) : crypto.getRandomValues(new Uint8Array(16));
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(pin)), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: s, iterations: 100000 }, k, 256);
  let b = ''; s.forEach(x => { b += String.fromCharCode(x); });
  return { sale: btoa(b), hash: b64url(bits) };
}
// Permesso di 5 minuti: "tp.<scadenza>.<firma>", firmato come gli altri ma su "tp.", così
// non si scambia con un lasciapassare.
async function firmaTp(env, scade) {
  const k = await chiaveHmac(env);
  const f = await crypto.subtle.sign('HMAC', k, new TextEncoder().encode('tp.' + scade));
  return 'tp.' + scade + '.' + b64url(f);
}
async function verificaTp(env, tp) {
  try {
    if (!env.QM_AUTH_SECRET || !tp) return false;
    const m = String(tp).match(/^tp\.(\d+)\./);
    if (!m) return false;
    const scade = Number(m[1]);
    if (!(scade > Date.now())) return false;
    return (await firmaTp(env, scade)) === String(tp);
  } catch (e) { return false; }
}

// ── Copia su R2 (09/12/2026) ──────────────────────────────────────────────────
const BACKUP_PREFISSO = 'backup/';
const BACKUP_COPIE = 30;
async function backupR2(env) {
  if (!env.MUSICA) throw new Error('Lo spazio R2 non è attivo.');
  // L'elenco delle chiavi, paginato come /kv/chiavi.
  const chiavi = [];
  let cursore;
  for (let i = 0; i < 20; i++) {
    const p = await env.QM_STORAGE.list({ limit: 1000, cursor: cursore });
    (p.keys || []).forEach(k => chiavi.push(k.name));
    if (p.list_complete || !p.cursor) { cursore = null; break; }
    cursore = p.cursor;
  }
  if (cursore) throw new Error('Elenco delle chiavi incompleto: copia non fatta.');
  if (!chiavi.length) throw new Error('Nessuna chiave nel cloud: copia non fatta.');
  const dati = {};
  for (let i = 0; i < chiavi.length; i += 20) {
    const blocco = chiavi.slice(i, i + 20);
    const val = await Promise.all(blocco.map(k => env.QM_STORAGE.get(k)));
    blocco.forEach((k, j) => { if (val[j] !== null) dati[k] = val[j]; });
  }
  const n = Object.keys(dati).length;
  // Un cloud quasi vuoto non e' un archivio: non deve mai rimpiazzare una copia buona.
  if (n < chiavi.length * 0.9) throw new Error('Lette solo ' + n + ' chiavi su ' + chiavi.length + ': copia non fatta.');
  const ora = new Date();
  const giorno = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome' }).format(ora);
  const k = BACKUP_PREFISSO + 'compass-archivio-' + giorno + '.json';
  const corpo = JSON.stringify({ archivio: 'Compass QM', data: ora.toISOString(), chiavi: n, fonte: 'copia su R2 (Worker)', dati }, null, 1);
  await env.MUSICA.put(k, corpo, { httpMetadata: { contentType: 'application/json' } });
  // Si tengono le ultime BACKUP_COPIE copie.
  const l = await env.MUSICA.list({ prefix: BACKUP_PREFISSO + 'compass-archivio-', limit: 1000 });
  const nomi = l.objects.map(o => o.key).sort();
  for (const v of nomi.slice(0, Math.max(0, nomi.length - BACKUP_COPIE))) await env.MUSICA.delete(v);
  const esito = { k, chiavi: n, dim: corpo.length, quando: ora.toISOString() };
  await env.MUSICA.put(BACKUP_PREFISSO + 'ultimo.json', JSON.stringify({ ...esito, ok: true }), { httpMetadata: { contentType: 'application/json' } });
  return esito;
}
// Una copia non riuscita lascia traccia (ultimo.json con ok:false), mai in silenzio.
async function backupR2Errore(env, e) {
  try { await env.MUSICA.put(BACKUP_PREFISSO + 'ultimo.json', JSON.stringify({ ok: false, quando: new Date().toISOString(), errore: String(e && e.message || e) }), { httpMetadata: { contentType: 'application/json' } }); } catch (x) {}
}
