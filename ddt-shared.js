// Condiviso tra index.html (app.js) e breakfast.html — evita di dover
// aggiornare la stessa logica in due punti quando cambiano le regole.
const DDT_MON=['Gennaio','Febbraio','Marzo','Aprile','Maggio','Giugno','Luglio','Agosto','Settembre','Ottobre','Novembre','Dicembre'];
function ddtSupplierHidden(nome,mon){
  return (nome==='MARR'&&mon==='2026-01')||(nome==='Valgarda'&&mon<'2026-05');
}
// Normalizza il nome fornitore scritto sul DDT sulla chiave canonica.
// supplierObj è l'elenco fornitori di CHI chiama (DDT_FORNITORI in app.js,
// DDT_BKF in breakfast.html) — ognuno vede solo il proprio elenco, invariato.
function ddtNormFornGeneric(s,supplierObj){
  if(!s)return s;
  const norm=s.toLowerCase().replace(/[\s.\-_]/g,'');
  return Object.keys(supplierObj).find(k=>norm.includes(k.toLowerCase().replace(/[\s.\-_]/g,'')))||s;
}
// Ricalcolo in tempo reale nella maschera di modifica/inserimento DDT (usato sia da
// index.html/app.js — Compass — sia da breakfast.html): modificare quantità o prezzo
// unitario di una riga deve aggiornare da sola il totale della riga, e qualunque
// modifica (riga o totale digitato a mano) deve aggiornare il totale del DDT.
function ddtRecalcRowTotale(articoli,i){
  const a=articoli&&articoli[i];if(!a)return;
  const q=Number(a.qta),p=Number(a.prezzo_unit);
  if(!isNaN(q)&&!isNaN(p))a.totale=Math.round(q*p*100)/100;
}
function ddtRecalcTotaleOrdine(d){
  const somma=(d.articoli||[]).reduce((s,a)=>{const t=Number(a.totale);return isNaN(t)?s:s+t;},0);
  d.totale_ordine=Math.round(somma*100)/100;
}
// Anno letto male (01/01/2027): l'AI a volte scrive l'anno sbagliato (il 30/11/2026 letto 30/11/2025) e
// il documento finisce in un mese che nessuno guarda. Si corregge SOLO se la data letta e' lontana da oggi
// (futura, o oltre 300 giorni fa) e cambiando anno cade fra 90 giorni fa e una settimana avanti. Vale alla
// lettura, mai su una data scritta a mano; la nota lo dice a chi carica. Pura.
function ddtAnnoGiusto(data,oggi){
  const m=String(data||'').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
  if(!m)return{data:data||'',nota:''};
  const o=oggi?new Date(oggi):new Date();o.setHours(12,0,0,0);
  const a0=+m[3]<100?2000+(+m[3]):+m[3];
  const gg=a=>Math.round((new Date(a,+m[2]-1,+m[1],12)-o)/86400000);
  const scrivi=a=>m[1].padStart(2,'0')+'/'+m[2].padStart(2,'0')+'/'+a;
  const g=gg(a0);
  if(g<=7&&g>=-300)return{data:scrivi(a0),nota:''};
  const a=[o.getFullYear(),o.getFullYear()-1,o.getFullYear()+1].find(x=>gg(x)<=7&&gg(x)>=-90);
  if(!a||a===a0)return{data:scrivi(a0),nota:''};
  return{data:scrivi(a),nota:'Sul documento era stato letto '+scrivi(a0)+': ho messo '+scrivi(a)+'. Se non è giusto, correggi la data prima di salvare.'};
}
// Documento già caricato (01/01/2027: il n° 10240 di SDM contato due volte). Stesso fornitore e stesso
// numero; i fornitori però ricominciano a numerare ogni anno, quindi serve anche lo stesso anno oppure lo
// stesso totale (l'anno può essere stato letto male). Una data che manca non esclude. Pura.
function ddtDoppio(tutti,d,norm){
  const num=s=>String(s==null?'':s).toUpperCase().replace(/[^A-Z0-9]/g,'').replace(/^0+/,''),forn=s=>String(norm(s)||'').trim().toLowerCase();
  const anno=s=>(String(s||'').match(/(\d{4})\s*$/)||[])[1]||'',n=num(d.numero_ddt),f=forn(d.fornitore),a=anno(d.data);
  if(!n||!f)return null;
  return(tutti||[]).find(x=>{
    if(!x||num(x.numero_ddt)!==n||forn(x.fornitore)!==f)return false;
    const b=anno(x.data);
    return !a||!b||a===b||(+d.totale_ordine>0&&Math.abs((+x.totale_ordine||0)-d.totale_ordine)<.005);
  })||null;
}
// ── ORIGINALE DEL DOCUMENTO (01/01/2027, QM: «di tutti i fornitori, anche Raimondo») ──
// La foto o il PDF letto dall'AI prima si buttava. Ora, DOPO aver salvato il documento, va nello spazio
// file (Worker /documenti, R2) e nel record resta solo `orig`. Se il caricamento non riesce il documento è
// salvo lo stesso e lo si dice. Ogni pagina mette la sua ddtOrigSegna(id,k), che scrive `orig` nel record.
const DDT_ORIG_LATO=2200,DDT_ORIG_MAX=20*1024*1024;
const _ddtOrigStato={},_ddtOrigK={};
const DDT_ORIG_STILE='font-size:var(--fs-xxs,12px);padding:5px 14px;border-radius:8px;background:var(--accent-bg,#eef4ff);border:1px solid var(--accent);color:var(--accent);cursor:pointer;font-weight:600;font-family:inherit;text-decoration:none;';
function ddtOrigValido(k){return /^documenti\/[A-Za-z0-9_-]{1,60}\.(jpg|pdf)$/.test(String(k||''));}
// Una foto del telefono (4-8 MB) diventa un JPG leggibile da qualche centinaio di KB; un PDF resta com'è.
async function ddtOrigPrepara(file){
  if(file.type==='application/pdf'||/\.pdf$/i.test(file.name||'')){
    if(file.size>DDT_ORIG_MAX)throw new Error('il PDF supera 20 MB');
    return file;
  }
  const u=URL.createObjectURL(file);
  try{
    const im=await new Promise((ok,no)=>{const x=new Image();x.onload=()=>ok(x);x.onerror=()=>no(new Error('formato della foto non leggibile'));x.src=u;});
    const s=Math.min(1,DDT_ORIG_LATO/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');
    c.width=Math.max(1,Math.round(im.naturalWidth*s));c.height=Math.max(1,Math.round(im.naturalHeight*s));
    const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(im,0,0,c.width,c.height);
    const b=await new Promise(r=>c.toBlob(r,'image/jpeg',.82));
    if(!b)throw new Error('foto non convertita');
    return b;
  }finally{URL.revokeObjectURL(u);}
}
async function _ddtOrigCarica(id,b){
  const ab=new AbortController(),t=setTimeout(()=>ab.abort(),90000);
  try{
    const r=await fetch(PROXY+'/documenti/carica?id='+encodeURIComponent(id),{method:'POST',body:b,signal:ab.signal});
    const j=await r.json().catch(()=>null);
    if(!r.ok||!j||!j.ok||!ddtOrigValido(j.k))throw new Error(j&&j.error||'errore '+r.status);
    return j.k;
  }finally{clearTimeout(t);}
}
async function ddtOrigManda(id,file){
  if(!file||_ddtOrigStato[id]==='carico')return false;
  _ddtOrigStato[id]='carico';ddtOrigMostra(id);
  let err='';
  try{
    const b=await ddtOrigPrepara(file);
    let k='';
    try{k=await _ddtOrigCarica(id,b);}catch(e){await new Promise(r=>setTimeout(r,3000));k=await _ddtOrigCarica(id,b);}
    if(await ddtOrigSegna(id,k)===false)throw new Error('collegamento non salvato');
    _ddtOrigK[id]=k;
  }catch(e){err=e&&e.name==='AbortError'?'connessione troppo lenta':String(e&&e.message||e);}
  delete _ddtOrigStato[id];ddtOrigMostra(id);
  if(err)cqAvviso('Originale non conservato','I dati del documento sono salvi, ma la foto o il PDF no ('+err.replace(/[<>&]/g,'')+'). Apri il documento nell\'elenco e premi «Allega originale».');
  return !err;
}
// Il pulsante nella riga aperta del documento. `cls` = la classe della pagina, se ne ha una sua.
function _ddtOrigDentro(id,k,cls){
  const st=cls?`class="${cls}"`:`style="${DDT_ORIG_STILE}"`;
  if(_ddtOrigStato[id]==='carico')return `<button ${st} disabled>Conservo l'originale…</button>`;
  if(ddtOrigValido(k))return `<button ${st} onclick="event.stopPropagation();ddtOrigVedi('${id}','${k}')">Vedi originale</button>`;
  return `<button ${st} onclick="event.stopPropagation();ddtOrigAllega('${id}')">Allega originale</button>`;
}
function ddtOrigHtml(d,cls){
  const id=String(d.id);if(!/^[A-Za-z0-9_-]+$/.test(id))return '';
  const k=_ddtOrigK[id]||d.orig||'';
  return `<span data-ddt-orig="${id}" data-k="${ddtOrigValido(k)?k:''}" data-cls="${cls||''}" style="margin-right:auto;">${_ddtOrigDentro(id,k,cls)}</span>`;
}
// Solo il pulsante, senza ridisegnare l'elenco (le righe aperte restano aperte).
function ddtOrigMostra(id){
  document.querySelectorAll('[data-ddt-orig="'+id+'"]').forEach(s=>{const k=_ddtOrigK[id]||s.dataset.k;s.innerHTML=_ddtOrigDentro(id,k,s.dataset.cls);});
}
function ddtOrigAllega(id){
  const i=document.createElement('input');i.type='file';i.accept='image/*,.pdf,application/pdf';
  i.onchange=()=>{if(i.files[0])ddtOrigManda(id,i.files[0]);};i.click();
}
// Il documento a tutto schermo. Il tipo lo decidiamo noi dalla chiave, mai quello dichiarato dal file.
async function ddtOrigVedi(id,k){
  if(!ddtOrigValido(k))return;
  ddtOrigChiudi();
  const pdf=/\.pdf$/.test(k),o=document.createElement('div');
  o.id='ddtOrigModal';o.style.cssText='position:fixed;inset:0;z-index:1200;background:rgba(12,31,51,.72);display:flex;flex-direction:column;padding:12px;gap:10px;';
  o.innerHTML=`<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;background:var(--surface);border-top:4px solid var(--gold);border-radius:8px;padding:10px 14px;"><b style="margin-right:auto;font-size:14px;color:var(--text);">Documento originale</b><a id="ddtOrigApri" target="_blank" rel="noopener" style="${DDT_ORIG_STILE}display:none;">Apri in una scheda</a>${id?`<button style="${DDT_ORIG_STILE}" onclick="ddtOrigChiudi();ddtOrigAllega('${id}')">Sostituisci</button>`:''}<button style="${DDT_ORIG_STILE}" onclick="ddtOrigChiudi()">Chiudi</button></div><div id="ddtOrigCorpo" style="flex:1;min-height:0;overflow:auto;background:var(--surface);border-radius:8px;text-align:center;color:var(--text-dim);font-size:13px;"><div style="padding:40px 16px;">Apro il documento…</div></div>`;
  o.onclick=e=>{if(e.target===o)ddtOrigChiudi();};
  document.body.appendChild(o);
  const corpo=o.querySelector('#ddtOrigCorpo');
  try{
    const r=await fetch(PROXY+'/documenti/file?k='+encodeURIComponent(k));
    if(!r.ok)throw new Error(r.status===404?'il file non c\'è più':'errore '+r.status);
    const u=URL.createObjectURL(new Blob([await r.arrayBuffer()],{type:pdf?'application/pdf':'image/jpeg'}));
    if(!o.isConnected){URL.revokeObjectURL(u);return;}
    o.dataset.u=u;
    const a=o.querySelector('#ddtOrigApri');a.href=u;a.style.display='';
    corpo.innerHTML=pdf?`<iframe src="${u}" title="Documento originale" style="width:100%;height:100%;border:none;display:block;"></iframe>`:`<img src="${u}" alt="Documento originale" title="Tocca per ingrandire" style="max-width:min(100%,900px);cursor:zoom-in;display:block;margin:0 auto;" onclick="const z=this.style.maxWidth==='none';this.style.maxWidth=z?'min(100%,900px)':'none';this.style.cursor=z?'zoom-in':'zoom-out';">`;
  }catch(e){if(o.isConnected)corpo.innerHTML='<div style="padding:40px 16px;">Il documento non si apre: controlla la connessione e riprova.</div>';}
}
function ddtOrigChiudi(){
  const o=document.getElementById('ddtOrigModal');if(!o)return;
  const u=o.dataset.u;o.remove();if(u)setTimeout(()=>URL.revokeObjectURL(u),60000);
}
