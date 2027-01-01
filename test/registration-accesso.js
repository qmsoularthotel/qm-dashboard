// Registration Galleria: accesso riservato (10/12/2026).
// Dei colleghi di un'altra struttura si erano fatti girare il link e stampavano le schede.
// Qui la pagina si apre davvero in Chrome (Playwright) con un Worker finto, e si controlla
// quando compare la schermata «incolla il codice». Nomi e codici inventati.
// Senza Playwright/Chromium la prova si salta e lo dice (esce con 0).
const http = require('http'), fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; } catch (e) { console.log('  (prova accesso Registration saltata: Playwright non disponibile)'); process.exit(0); }

const radice = path.resolve(__dirname, '..');
const srv = http.createServer((req, res) => {
  const f = path.join(radice, decodeURIComponent(req.url.split('?')[0]));
  if (!f.startsWith(radice) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = 404; return res.end(); }
  const t = f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.js') ? 'application/javascript; charset=utf-8' : 'application/octet-stream';
  res.setHeader('Content-Type', t); res.end(fs.readFileSync(f));
});

let ko = 0;
function ok(nome, got, atteso) {
  const bene = got === atteso;
  console.log((bene ? '  ok   ' : '  ERRORE ') + nome + (bene ? '' : '  (trovato ' + got + ', atteso ' + atteso + ')'));
  if (!bene) ko++;
}

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const futuro = 'bg.' + (Date.now() + 90 * 86400000) + '.firmaFinta';
  const scaduto = 'bg.' + (Date.now() - 86400000) + '.firmaFinta';

  // codice: valore di bg_pass (o null); worker: 'ok' | '401' | 'spenta' | 'rete'
  async function apri(codice, worker, query) {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.route('**/anthropic-proxy.qm-d82.workers.dev/**', route => {
      if (worker === 'rete') return route.abort();
      if (worker === '401') return route.fulfill({ status: 401, contentType: 'application/json', body: '{"ok":false}' });
      const v = worker === 'spenta' ? JSON.stringify({ attiva: false }) : JSON.stringify({ attiva: true });
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ value: v }) });
    });
    if (codice) await page.addInitScript(c => { try { localStorage.setItem('bg_pass', c); } catch (e) {} }, codice);
    await page.goto(base + '/registration-galleria.html' + (query || ''));
    await page.waitForTimeout(700);
    const velo = await page.evaluate(() => !!document.getElementById('rc-velo'));
    const manut = await page.evaluate(() => { const s = document.getElementById('qm-maintenance-screen'); return !!s && getComputedStyle(s).display !== 'none'; });
    await ctx.close();
    return { velo, manut };
  }

  ok('chi ha solo il link (nessun codice): chiusa', (await apri(null, 'ok')).velo, true);
  ok('nessun codice e nessuna rete: chiusa lo stesso', (await apri(null, 'rete')).velo, true);
  ok('codice scaduto: chiusa', (await apri(scaduto, 'ok')).velo, true);
  ok('codice rifiutato dal Worker (401): chiusa', (await apri(futuro, '401')).velo, true);
  ok('codice valido: aperta', (await apri(futuro, 'ok')).velo, false);
  ok('codice valido ma rete assente: resta utilizzabile', (await apri(futuro, 'rete')).velo, false);
  ok('codice valido, link spento: rimando a Compass OPS', (await apri(futuro, 'spenta')).manut, true);
  ok('link spento: ?dentro=1 scritto a mano non lo riapre', (await apri(futuro, 'spenta', '?dentro=1')).manut, true);

  // la schermata accetta solo un codice della Galleria
  {
    const ctx = await browser.newContext(); const page = await ctx.newPage();
    await page.route('**/anthropic-proxy.qm-d82.workers.dev/**', r => r.abort());
    await page.goto(base + '/registration-galleria.html'); await page.waitForTimeout(500);
    await page.fill('#rc-velo-codice', 'password-a-caso'); await page.click('#rc-velo button');
    ok('un testo qualsiasi non abilita', await page.evaluate(() => localStorage.getItem('bg_pass')), null);
    await page.fill('#rc-velo-codice', scaduto); await page.click('#rc-velo button');
    ok('un codice scaduto non abilita', await page.evaluate(() => localStorage.getItem('bg_pass')), null);
    await page.fill('#rc-velo-codice', futuro); await page.click('#rc-velo button');
    await page.waitForTimeout(700);
    ok('un codice della Galleria abilita il PC', await page.evaluate(() => localStorage.getItem('bg_pass')), futuro);
    ok('dopo l\'abilitazione la schermata non c\'e\' piu\'', await page.evaluate(() => !!document.getElementById('rc-velo')), false);
    await ctx.close();
  }

  await browser.close(); srv.close();
  process.exit(ko ? 1 : 0);
})().catch(e => { console.log('  ERRORE prova accesso Registration: ' + e.message); process.exit(1); });
