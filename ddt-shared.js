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
