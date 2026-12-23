// Auguri di Buon Natale del QM e menu addobbato (23/12/2026) — un solo file per Compass, Compass OPS
// e tutte le app: si apre a tutto schermo il 25 e il 26 dicembre di ogni anno, da solo, e gli altri
// giorni non fa niente. Il 25 dice «Buon Natale», il 26 «Buone Feste».
// Si chiude toccando in qualunque punto, con la × o con Esc (niente pulsante: QM, 23/12/2026).
//
// Chi lo chiude non lo rivede fino al turno dopo (AUG_TURNI): i PC e i tablet sono di tutti, e
// così lo vede anche chi arriva il pomeriggio. Per vederlo in un altro giorno: ?auguri=1 (o ?auguri=26).
//
// Non legge e non scrive niente sul cloud. Sta in uno shadow DOM: lo stile della pagina non lo
// tocca e il suo non tocca la pagina. Il tag <script> va nell'<head> (i controlli prendono
// l'ULTIMO script delle pagine come codice dell'app).
(function(){
'use strict';
var AUG_TITOLI={25:'Buon Natale',26:'Buone Feste'};
var AUG_TESTO=['A chi oggi è in turno: grazie.',
  'Dietro ogni camera pronta, ogni colazione servita e ogni sorriso all’arrivo ci siete voi. Vi auguro una giornata serena, piena di calore e di affetto.'];
var AUG_FIRMA='Paolo P.', AUG_RUOLO='Quality Manager';
var AUG_GIORNI=[25,26];               // di dicembre
var AUG_TURNI=[0,7,15];               // ore in cui comincia un turno: notte, mattina, pomeriggio
var AUG_PAGINA=(location.pathname.split('/').pop()||'index.html').replace('.html','');
var AUG_CHIAVE='qm_auguri_'+AUG_PAGINA;

// Il turno di Natale in cui siamo ('2026-25-7'), oppure '' se non è il 25 o il 26 dicembre.
function augTurno(d){
  if(d.getMonth()!==11||AUG_GIORNI.indexOf(d.getDate())<0)return '';
  var t=0;
  AUG_TURNI.forEach(function(h){if(d.getHours()>=h)t=h;});
  return d.getFullYear()+'-'+d.getDate()+'-'+t;
}
function augTitolo(g){return AUG_TITOLI[g]||AUG_TITOLI[25];}
// Si apre? Solo a Natale, e solo se in questo turno non è già stato chiuso qui.
function augServe(d,visto){var t=augTurno(d);return !!t&&t!==visto;}

// ── Il menu laterale addobbato (23/12/2026, QM): dal 23 dicembre al 6 gennaio ──
function augMenuFesta(d){var m=d.getMonth(),g=d.getDate();return (m===11&&g>=23)||(m===0&&g<=6);}

var chiusoOra='';   // se il browser non ricorda (navigazione privata), almeno non insiste
function visto(){try{return localStorage.getItem(AUG_CHIAVE)||chiusoOra;}catch(e){return chiusoOra;}}
function segna(){
  chiusoOra=augTurno(new Date());
  if(chiusoOra)try{localStorage.setItem(AUG_CHIAVE,chiusoOra);}catch(e){}
}

// Compass cambia indirizzo appena si apre (numero di versione) e perderebbe ?auguri=1.
var prova='';
try{
  var chiesto=/[?&]auguri=(\d+)/.exec(location.search);
  if(chiesto)sessionStorage.setItem('qm_auguri_prova',chiesto[1]);
  prova=sessionStorage.getItem('qm_auguri_prova')||'';
}catch(e){}

// ── Il disegno: il golfo di notte, il Vesuvio innevato, la cupola della Galleria ──
// Caso con il seme fisso: le finestre accese sono sempre le stesse.
function dado(seme){return function(){seme=(seme*16807)%2147483647;return seme/2147483647;};}

function palazzi(seme,yBase,hMin,hMax,colore,luci,salta){
  var r=dado(seme),x=0,o='';
  while(x<2400){
    var w=54+Math.round(r()*62),h=hMin+Math.round(r()*(hMax-hMin)),y=yBase-h;
    if(!salta||x+w<salta[0]||x>salta[1]){
      o+='<rect x="'+x+'" y="'+y+'" width="'+(w+1)+'" height="'+(h+60)+'" fill="'+colore+'"/>'
        +'<path d="M'+(x-2)+' '+(y+1)+'q'+(w/4)+' -9 '+(w/2)+' -5t'+(w/2+4)+' 5v4h-'+(w+4)+'z" fill="#dfe9f5" opacity=".9"/>';
      if(luci)for(var fx=x+10;fx<x+w-12;fx+=17)for(var fy=y+17;fy<yBase+40;fy+=24)
        if(r()<.42)o+='<rect x="'+fx+'" y="'+fy+'" width="7" height="11" rx="1" fill="'+(r()<.7?'#ffd27a':'#ffb95e')+'" opacity="'+(.55+r()*.45).toFixed(2)+'"/>';
    }
    x+=w;
  }
  return o;
}

function cupola(){   // Galleria Umberto I
  var o='<g transform="translate(1335 0)">',i;
  o+='<rect x="-92" y="408" width="184" height="130" fill="#132c4a"/><rect x="-98" y="402" width="196" height="9" fill="#dfe9f5"/>';
  for(i=0;i<5;i++)o+='<path d="M'+(-78+i*33)+' 470v-26a12 12 0 0 1 24 0v26z" fill="#ffd27a" opacity=".85"/>';
  o+='<rect x="-62" y="376" width="124" height="28" fill="#1a3a5f"/>';
  for(i=0;i<8;i++)o+='<rect x="'+(-54+i*14.4)+'" y="382" width="8" height="17" rx="4" fill="#ffd27a" opacity=".9"/>';
  o+='<path d="M-60 376C-58 318 -30 292 0 288C30 292 58 318 60 376Z" fill="url(#augCup)"/>'
    +'<g fill="none" stroke="#c9952f" stroke-width="1.6" opacity=".85"><path d="M0 288V376M-20 376C-20 330 -12 300 0 288C12 300 20 330 20 376M-41 376C-40 326 -22 298 0 288C22 298 40 326 41 376M-56 352H56M-46 326H46"/></g>'
    +'<path d="M-42 312C-30 296 -14 289 0 287C14 289 30 296 42 312C24 302 10 306 0 302C-12 307 -26 302 -42 312Z" fill="#eef4fb"/>'
    +'<rect x="-9" y="268" width="18" height="21" fill="#1a3a5f"/><rect x="-4" y="272" width="8" height="13" fill="#ffd27a"/><path d="M-12 268L0 254L12 268Z" fill="#eef4fb"/></g>';
  return o;
}

function albero(){
  var o='<g transform="translate(1062 0)">',
      colori=['#ffd27a','#ff7b6b','#ffd27a','#8fd0ff'],
      palle=[[-8,372],[12,382],[-20,404],[4,410],[25,414],[-32,440],[-10,446],[15,442],[36,450],[-42,480],[-19,486],[6,480],[29,487],[47,482]];
  o+='<rect x="-7" y="494" width="14" height="30" fill="#4a2f1c"/>'
    +'<path d="M0 338L30 392H18L44 436H29L62 496H-62L-29 436H-44L-18 392H-30Z" fill="#17513a"/>'
    +'<path d="M0 338L30 392H18L44 436H29L62 496H0Z" fill="#0f3d2c"/>'
    +'<g fill="none" stroke="#e8c677" stroke-width="2" opacity=".75"><path d="M-22 386Q4 400 22 380M-34 430Q4 448 34 420M-50 476Q4 496 48 462"/></g>'
    +'<g fill="#eef4fb"><path d="M-30 392q10 -8 14 0t14 0t14 0t18 0l-7 -9h-46z" opacity=".55"/><path d="M-44 436q12 -9 20 0t22 0t22 0t24 0l-7 -10h-74z" opacity=".5"/></g>';
  palle.forEach(function(p,i){o+='<circle class="luce" style="animation-delay:-'+(i*.47).toFixed(2)+'s" cx="'+p[0]+'" cy="'+p[1]+'" r="4.2" fill="'+colori[i%4]+'"/>';});
  return o+'<g transform="translate(0 334) scale(.19)">'+stella()+'</g></g>';
}

// La stella di Compass (la rosa dei venti del logo), centrata su 0,0 e alta 200.
function stella(){
  var o='',i;
  for(i=0;i<4;i++)o+='<g transform="rotate('+(i*90)+')"><path d="M-2.5 -100L-2.5 -19L-19 -26Z" fill="#f3d48c"/><path d="M2.5 -100L2.5 -19L19 -26Z" fill="#c9952f"/></g>';
  return o;
}

function scena(){
  var r=dado(77),i,rif='';
  for(i=0;i<70;i++)rif+='<rect x="'+Math.round(r()*2400)+'" y="'+Math.round(384+r()*36)+'" width="'+Math.round(14+r()*46)+'" height="1.6" rx=".8" fill="'+(r()<.5?'#ffd27a':'#9fc0e4')+'" opacity="'+(.15+r()*.4).toFixed(2)+'"/>';
  var costa='';
  for(i=0;i<120;i++)costa+='<circle cx="'+Math.round(r()*2400)+'" cy="'+Math.round(366+r()*13)+'" r="'+(1+r()*1.3).toFixed(1)+'" fill="#ffd27a" opacity="'+(.4+r()*.6).toFixed(2)+'"/>';
  return '<svg class="scena" viewBox="0 0 2400 540" preserveAspectRatio="xMidYMax slice" aria-hidden="true">'
    +'<defs><linearGradient id="augVes" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a7099"/><stop offset="1" stop-color="#1f4066"/></linearGradient>'
    +'<linearGradient id="augMare" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b5380"/><stop offset="1" stop-color="#12294a"/></linearGradient>'
    +'<linearGradient id="augCup" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5f8db8"/><stop offset="1" stop-color="#27507c"/></linearGradient></defs>'
    // Vesuvio: Monte Somma a sinistra, il Gran Cono a destra
    +'<path d="M380 380C640 366 800 316 930 232C968 206 1000 176 1028 166C1050 160 1066 178 1090 190C1106 197 1118 186 1134 168C1160 138 1182 108 1204 96C1218 104 1232 104 1250 95C1300 134 1350 196 1430 250C1560 330 1740 368 2020 380Z" fill="url(#augVes)"/>'
    +'<path d="M930 232C968 206 1000 176 1028 166C1050 160 1066 178 1090 190C1106 197 1118 186 1134 168C1160 138 1182 108 1204 96C1218 104 1232 104 1250 95C1290 126 1330 174 1390 222C1364 216 1350 206 1336 208C1322 214 1318 236 1304 226C1290 208 1280 190 1266 200C1254 214 1252 244 1240 236C1226 212 1216 196 1202 210C1190 226 1186 246 1172 236C1160 222 1148 216 1134 226C1116 240 1108 226 1092 226C1076 230 1072 246 1058 234C1044 214 1034 206 1020 216C1004 230 998 240 984 230C970 222 952 226 930 232Z" fill="#eef4fb"/>'
    +'<path d="M1250 95C1290 126 1330 174 1390 222C1364 216 1350 206 1336 208C1322 214 1318 236 1304 226C1290 208 1280 190 1266 200C1262 160 1256 130 1250 95Z" fill="#c4d6ea"/>'
    +'<rect x="0" y="378" width="2400" height="80" fill="url(#augMare)"/>'+costa+rif
    +palazzi(4211,470,18,62,'#1b3b60',false)
    +palazzi(9173,500,20,84,'#132c4a',true,[1235,1432])
    +cupola()+albero()
    +'<path d="M0 512Q300 496 620 510T1200 506T1800 511T2400 504V540H0Z" fill="#eef4fb"/><path d="M0 526Q400 514 800 525T1600 522T2400 525V540H0Z" fill="#cfdeee"/></svg>';
}

var CSS=':host{all:initial;position:fixed;inset:0;z-index:2147483000;display:block;}'
+'@media print{:host{display:none!important;}}'
+'*{box-sizing:border-box;margin:0;padding:0;}'
+'.aug{position:absolute;inset:0;overflow:hidden;background:linear-gradient(#081627 0%,#12294a 45%,#2a527f 100%);color:#fff;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",sans-serif;opacity:0;transition:opacity .6s ease;}'
+'.aug.si{opacity:1;}.aug:focus{outline:none;}'
+'.scena{position:absolute;left:0;right:0;bottom:0;width:100%;height:44%;}'
+'canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;}'
// Il testo occupa solo il cielo; se lo schermo è basso scorre, e il pulsante si raggiunge sempre.
+'.corpo{position:absolute;inset:0;overflow-y:auto;display:flex;flex-direction:column;align-items:center;text-align:center;padding:max(3.5vh,env(safe-area-inset-top)) 26px 24px;}'
+'.astro{width:min(17vh,150px);height:min(17vh,150px);flex-shrink:0;overflow:visible;}'
+'.astro .viva{animation:pulsa 4s ease-in-out infinite;}'
+'h1{font-family:Didot,"Bodoni 72","Playfair Display","Noto Serif Display",Georgia,serif;font-weight:400;font-size:clamp(44px,min(8.5vw,10vh),92px);line-height:1.05;margin-top:1.4vh;color:#f6dfa6;}'
+'p{max-width:33em;font-size:clamp(16px,2.1vh,20px);line-height:1.5;margin-top:1.4vh;color:#eef4fb;text-wrap:balance;text-shadow:0 1px 8px rgba(8,22,39,.7);}'
+'.firma{margin-top:1.6vh;font-size:clamp(16px,2.1vh,20px);font-weight:600;line-height:1.35;color:#f6dfa6;text-shadow:0 1px 8px rgba(8,22,39,.7);}'
+'.firma span{display:block;font-size:14px;font-weight:400;color:#dbe6f3;}'
+'button{position:absolute;top:max(14px,env(safe-area-inset-top));right:14px;width:46px;height:46px;border:0;border-radius:50%;background:rgba(255,255,255,.14);color:#fff;font-family:inherit;font-size:26px;line-height:1;cursor:pointer;}'
+'button:hover{background:rgba(255,255,255,.28);}button:focus-visible{outline:3px solid #fff;outline-offset:2px;}'
+'.luce{animation:luce 2.8s ease-in-out infinite;}'
+'@keyframes luce{50%{opacity:.35;}}@keyframes pulsa{50%{transform:scale(1.07);}}'
+'@media (max-width:600px){.scena{height:38%;}.astro{width:min(13vh,110px);height:min(13vh,110px);}}'
+'@media (max-height:520px){.scena{opacity:.45;}.astro{display:none;}}'
+'@media (prefers-reduced-motion:reduce){.aug{transition:none;}.astro .viva,.luce{animation:none;}}';

function neve(cv,vivo){
  var fermo=window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches;
  var c=cv.getContext('2d'),w=0,h=0,r=dado(31),f=[],s=[],i,prima=0;
  if(!c)return;
  for(i=0;i<130;i++)s.push([r(),r()*.6,.5+r()*1.1,.25+r()*.65]);
  for(i=0;i<110;i++)f.push({x:r(),y:r(),r:1+r()*2.6,v:.03+r()*.05,o:r()*6.28,a:.45+r()*.5});
  function misura(){
    var k=Math.min(window.devicePixelRatio||1,2);
    w=cv.clientWidth;h=cv.clientHeight;cv.width=w*k;cv.height=h*k;c.setTransform(k,0,0,k,0,0);
  }
  function passo(t){
    if(!vivo())return window.removeEventListener('resize',ridisegna);
    var dt=Math.min((t-prima)/1000,.1);prima=t;
    disegna(t,dt);
    if(!fermo)requestAnimationFrame(passo);
  }
  function disegna(t,dt){
    c.clearRect(0,0,w,h);c.fillStyle='#fff';
    s.forEach(function(p){c.globalAlpha=p[3];c.beginPath();c.arc(p[0]*w,p[1]*h,p[2],0,6.29);c.fill();});
    var n=w<600?60:f.length;
    for(var j=0;j<n;j++){
      var q=f[j];
      q.y+=q.v*dt;if(q.y>1.02)q.y=-.02;
      c.globalAlpha=q.a;c.beginPath();c.arc(q.x*w+Math.sin(t/1700+q.o)*16,q.y*h,q.r,0,6.29);c.fill();
    }
    c.globalAlpha=1;
  }
  function ridisegna(){misura();if(fermo)disegna(0,0);}
  misura();window.addEventListener('resize',ridisegna);requestAnimationFrame(passo);
}

var aperto=null,apertoIl=0;   // la finestra e il giorno in cui si è aperta
function apri(){
  if(aperto||!document.body)return;
  var el=document.createElement('div'),prima=document.activeElement;
  el.id='qmAuguri';
  var ombra=el.attachShadow({mode:'open'});
  ombra.innerHTML='<style>'+CSS+'</style><div class="aug" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="t">'
    +scena()+'<canvas></canvas><div class="corpo">'
    +'<svg class="astro" viewBox="-110 -110 220 220" aria-hidden="true"><defs><radialGradient id="augAlone"><stop offset="0" stop-color="#ffe9b8" stop-opacity=".75"/><stop offset=".35" stop-color="#f6dfa6" stop-opacity=".22"/><stop offset="1" stop-color="#f6dfa6" stop-opacity="0"/></radialGradient>'
    +'<linearGradient id="augCoda" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#ffe9b8" stop-opacity=".6"/><stop offset="1" stop-color="#ffe9b8" stop-opacity="0"/></linearGradient></defs>'
    +'<path d="M-6 -14Q190 -84 430 -92Q200 -40 14 6Z" fill="url(#augCoda)"/><path d="M0 -4Q170 -46 330 -44Q170 -14 6 10Z" fill="url(#augCoda)"/>'
    +'<circle r="175" fill="url(#augAlone)"/><g class="viva">'+stella()+'</g></svg>'
    +'<h1 id="t">'+augTitolo(prova||new Date().getDate())+'</h1>'
    +AUG_TESTO.map(function(p){return '<p>'+p+'</p>';}).join('')
    +'<div class="firma">'+AUG_FIRMA+'<span>'+AUG_RUOLO+'</span></div>'
    +'</div><button type="button" aria-label="Chiudi">×</button></div>';
  document.body.appendChild(el);
  aperto=el;apertoIl=new Date().getDate();
  var box=ombra.querySelector('.aug'),btn=ombra.querySelector('button');
  function chiudi(){
    if(aperto!==el)return;
    segna();prova='';
    try{sessionStorage.removeItem('qm_auguri_prova');}catch(e){}
    aperto=null;box.classList.remove('si');
    setTimeout(function(){el.remove();},600);
    try{if(prima&&prima.focus)prima.focus();}catch(e){}
  }
  box.addEventListener('click',chiudi);   // ovunque, × compresa
  // I tasti restano qui: sotto c'è la pagina, che ha le sue scorciatoie.
  el.addEventListener('keydown',function(e){
    e.stopPropagation();
    if(e.key==='Escape'||e.key==='Enter')chiudi();
    if(e.key==='Tab'){e.preventDefault();btn.focus();}   // un solo pulsante: il fuoco non esce
  });
  neve(ombra.querySelector('canvas'),function(){return el.isConnected;});
  void box.offsetWidth;box.classList.add('si');
  try{box.focus({preventScroll:true});}catch(e){}
}

// Festone di pino con luci e palline sotto il logo, berretto sulla stella, neve in fondo al menu.
// Solo Compass e Compass OPS hanno questo menu. Niente si clicca e nessuna voce viene coperta.
function festone(){
  var r=dado(5),aghi=['','',''],o='',verdi=['#0f4a31','#1c6b47','#2f8a5e'],
      luci=['#ffd27a','#ff6f61','#7cc4ff','#ffd27a','#9be28f'],n=3,w=300/n,i,k;
  function y(x){var t=(x%w)/w;return 7+15*4*t*(1-t);}
  for(i=0;i<620;i++){
    var x=r()*300,a=r()*6.28,l=4+r()*4.5,py=y(x)+(r()-.5)*4;
    aghi[i%3]+='M'+x.toFixed(1)+' '+py.toFixed(1)+'l'+(Math.cos(a)*l).toFixed(1)+' '+(Math.sin(a)*l*.8).toFixed(1);
  }
  verdi.forEach(function(c,j){o+='<path d="'+aghi[j]+'" stroke="'+c+'" stroke-width="1.3" stroke-linecap="round" fill="none"/>';});
  for(i=0;i<n;i++){
    [.28,.72].forEach(function(t,j){k=(i+t)*w;
      o+='<path d="M'+k+' '+y(k)+'v5" stroke="#b98a2b" stroke-width="1"/><circle cx="'+k+'" cy="'+(y(k)+9)+'" r="4.6" fill="'+((i+j)%2?'#c9952f':'#c62828')+'"/><circle cx="'+(k-1.5)+'" cy="'+(y(k)+7.4)+'" r="1.3" fill="#fff" opacity=".75"/>';});
    [.12,.4,.5,.6,.88].forEach(function(t,j){k=(i+t)*w;
      o+='<circle class="aug-luce" style="animation-delay:-'+((i*5+j)*.63).toFixed(2)+'s;color:'+luci[(i*2+j)%5]+'" cx="'+k+'" cy="'+(y(k)+(j%2?-2:2))+'" r="2.3" fill="currentColor"/>';});
  }
  for(i=1;i<n;i++)o+='<g transform="translate('+(i*w)+' 7)"><path d="M0 1L-6 13L-1.5 11.5L0 3L1.5 11.5L6 13Z" fill="#9f1f1f"/><path d="M0 0C-4 -7 -11 -6 -10 0C-11 6 -4 6 0 0C4 -7 11 -6 10 0C11 6 4 6 0 0Z" fill="#d23434"/><circle r="2.4" fill="#9f1f1f"/></g>';
  return '<svg viewBox="0 0 300 38" aria-hidden="true">'+o+'</svg>';
}
function boschetto(){
  var o='',alberi=[[22,30,'#2f6b50'],[48,42,'#17513a'],[74,26,'#3c7c60'],[214,28,'#3c7c60'],[240,44,'#17513a'],[270,32,'#2f6b50']];
  alberi.forEach(function(a){var h=a[1],w=h*.34;
    o+='<g transform="translate('+a[0]+' 50)"><rect x="-1.5" y="-4" width="3" height="6" fill="#5b3a22"/><path d="M0 '+(-h)+'L'+w*.6+' '+(-h*.55)+'H'+w*.35+'L'+w+' -3H'+(-w)+'L'+(-w*.35)+' '+(-h*.55)+'H'+(-w*.6)+'Z" fill="'+a[2]+'"/><path d="M0 '+(-h)+'L'+w*.36+' '+(-h*.73)+'Q0 '+(-h*.64)+' '+(-w*.36)+' '+(-h*.73)+'Z" fill="#fff"/></g>';});
  // il Vesuvio innevato, come nel messaggio degli auguri
  return '<svg viewBox="0 0 300 56" aria-hidden="true"><path d="M76 52C104 48 118 34 130 25Q137 20 143 24C150 18 154 10 159 8Q162 10 166 8C178 22 192 46 226 52Z" fill="#b9cbe0"/><path d="M130 25Q137 20 143 24C150 18 154 10 159 8Q162 10 166 8C171 14 176 21 181 28C175 25 172 31 167 27C162 23 159 31 154 28C149 25 146 32 141 28Q136 25 130 25Z" fill="#fff" stroke="#b9cbe0" stroke-width=".6"/>'
    +o+'<path d="M0 49Q60 42 130 48T300 46V56H0Z" fill="#dfe9f5"/><path d="M0 53Q90 48 170 52T300 51V56H0Z" fill="#cbdaea"/></svg>';
}
var CSS_MENU='.aug-festone{flex-shrink:0;height:0;padding-bottom:12.7%;margin-top:-5px;position:relative;z-index:2;pointer-events:none;}'
+'.aug-festone svg,.aug-bosco svg{position:absolute;inset:0;width:100%;height:100%;display:block;overflow:visible;}'
+'.aug-bosco{flex-shrink:0;height:0;padding-bottom:18.6%;position:relative;pointer-events:none;background:linear-gradient(rgba(159,190,222,0),rgba(159,190,222,.55));}'
+'.sidebar .logo.aug-logo{position:relative;}'
+'.aug-berretto{position:absolute;width:21px;height:19px;pointer-events:none;}'
+'.aug-luce{animation:augLuce 3.2s ease-in-out infinite;filter:drop-shadow(0 0 2px currentColor);}'
+'@keyframes augLuce{50%{opacity:.35;}}'
+'body.dark .aug-bosco{opacity:.7;}'
+'@media (max-height:700px){.aug-bosco{display:none;}}'   // schermi bassi: il posto serve alle voci
+'@media (prefers-reduced-motion:reduce){.aug-luce{animation:none;}}';
function pezzo(classe,html){var e=document.createElement('div');e.className='aug-menu '+classe;e.setAttribute('aria-hidden','true');e.innerHTML=html;return e;}
function addobba(){
  var sb=document.querySelector('aside.sidebar'),logo=sb&&sb.querySelector('.logo'),nav=sb&&sb.querySelector('.nav');
  if(!logo||!nav)return;
  var si=augMenuFesta(new Date())||!!prova,gia=sb.querySelector('.aug-menu');
  if(!si){
    if(gia){sb.querySelectorAll('.aug-menu').forEach(function(e){e.remove();});logo.classList.remove('aug-logo');}
    return;
  }
  if(gia)return;
  if(!document.getElementById('augMenuStile')){
    var st=document.createElement('style');st.id='augMenuStile';st.textContent=CSS_MENU;document.head.appendChild(st);
  }
  logo.classList.add('aug-logo');
  var img=logo.querySelector('img');
  if(img){
    var b=pezzo('aug-berretto','<svg viewBox="0 0 42 38" width="21" height="19"><path d="M5 28C8 12 18 3 27 4C34 5 38 12 38 20C34 15 31 14 29 15C32 19 33 24 33 28Z" fill="#d23434"/><path d="M29 15C32 19 33 24 33 28H24C26 22 26 17 29 15Z" fill="#a82323"/><rect x="2" y="26" width="34" height="9" rx="4.5" fill="#fff"/><circle cx="38" cy="22" r="4" fill="#fff"/></svg>');
    // la punta della stella (ruotata di 22°) dentro l'immagine 52×52
    b.style.transform='rotate(16deg)';
    img.parentNode.insertBefore(b,img.nextSibling);
    b.style.left=(img.offsetLeft+22)+'px';b.style.top=(img.offsetTop-3)+'px';
  }
  sb.insertBefore(pezzo('aug-festone',festone()),nav);
  sb.insertBefore(pezzo('aug-bosco',boschetto()),nav.nextSibling);
}

// Mentre qualcuno scrive in una casella non si copre niente: si riprova al minuto dopo.
function scrive(){
  var a=document.activeElement;
  return !!a&&(/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)||a.isContentEditable);
}
function avvia(){
  addobba();
  if(prova||augServe(new Date(),visto()))apri();
  // Le pagine restano aperte per giorni: a mezzanotte, e a ogni cambio turno, si apre da solo.
  setInterval(function(){
    addobba();
    // Rimasto aperto da ieri: via, e se è ancora festa si riapre col titolo di oggi.
    if(aperto&&apertoIl!==new Date().getDate()){aperto.remove();aperto=null;prova='';}
    if(!document.hidden&&!scrive()&&augServe(new Date(),visto()))apri();
  },60000);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',avvia);
else avvia();
})();
