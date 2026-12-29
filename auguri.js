// Auguri di Buon Natale del QM e menu addobbato (23/12/2026) — un solo file per Compass, Compass OPS
// e tutte le app: si apre a tutto schermo il 24, il 25 e il 26 dicembre di ogni anno, da solo, e gli altri
// giorni non fa niente. Il 24 e il 25 dice «Buon Natale», il 26 «Buone Feste».
// Dalla mezzanotte del 31 dicembre, per tutto il 1° gennaio, gli auguri di Capodanno (QM, 29/12/2026): «Buon 2027» (l'anno si calcola da
// solo), fuochi d'artificio sul golfo al posto della neve e l'orologio della mezzanotte al posto della cometa.
// Si chiude toccando in qualunque punto, con «Chiudi ×» in alto o con Esc (niente pulsante: QM, 23/12/2026),
// oppure da solo dopo AUG_SECONDI, il tempo di leggerlo (QM, 24/12/2026).
//
// Il 24, il 25 e il 1° compare a ogni apertura (AUG_SEMPRE). Per il resto, e il 26, chi lo chiude non lo
// rivede fino al turno dopo (AUG_TURNI): i PC e i tablet sono di tutti, e
// così lo vede anche chi arriva il pomeriggio. Per vederlo in un altro giorno: ?auguri=25 (o 24, 26, 1).
//
// Non legge e non scrive niente sul cloud. Sta in uno shadow DOM: lo stile della pagina non lo
// tocca e il suo non tocca la pagina. Il tag <script> va nell'<head> (i controlli prendono
// l'ULTIMO script delle pagine come codice dell'app).
// Solo quando si accede, mai girando tra i menu (QM, 25/12/2026): dentro un riquadro (le Registration
// Cards di Compass OPS) non fa niente, una pagina che si ricarica da sola non è un accesso, e su una
// pagina lasciata aperta aspetta che nessuno la tocchi da AUG_FERMA minuti.
(function(){
'use strict';
// In un riquadro si limita a dire alla pagina che lo contiene che qualcuno sta lavorando.
if(window.top!==window.self){
  ['pointerdown','keydown','wheel'].forEach(function(n){
    document.addEventListener(n,function(){try{parent.document.dispatchEvent(new Event('qm-tocco'));}catch(e){}},{capture:true,passive:true});
  });
  return;
}
var AUG_TITOLI={24:'Buon Natale',25:'Buon Natale',26:'Buone Feste'};
var AUG_TESTO=['A chi oggi è in turno: grazie.',
  'Dietro ogni camera pronta, ogni colazione servita e ogni sorriso all’arrivo ci siete voi. Vi auguro una giornata serena, piena di calore e di affetto.'];
// Capodanno: ANNO diventa l'anno che comincia.
var AUG_CAPO_TITOLO='Buon ANNO';
var AUG_CAPO_TESTO=['A chi comincia l’anno lavorando: grazie.',
  'Dietro ogni ospite ripartito contento ci siete stati voi. Vi auguro un ANNO sereno, in salute e pieno di soddisfazioni, per voi e per chi vi vuole bene.'];
var AUG_FIRMA='Paolo P.', AUG_RUOLO='Quality Manager';
var AUG_GIORNI=[24,25,26];            // di dicembre (più il 1° gennaio)
var AUG_SECONDI=10;                   // scelti dal QM (15 erano troppi)
var AUG_SEMPRE=[24,25,1];               // giorni in cui compare a OGNI apertura (QM, 24/12/2026)
var AUG_TURNI=[0,7,15];               // ore in cui comincia un turno: notte, mattina, pomeriggio
var AUG_FERMA=5;                      // minuti senza toccare niente, prima di aprirsi da solo
var AUG_PAGINA=(location.pathname.split('/').pop()||'index.html').replace('.html','');
var AUG_CHIAVE='qm_auguri_'+AUG_PAGINA;

// Il turno di Natale in cui siamo ('2026-25-7'), oppure '' se non è un giorno di auguri.
function augTurno(d){
  if(!(d.getMonth()===11&&AUG_GIORNI.indexOf(d.getDate())>=0)&&!(d.getMonth()===0&&d.getDate()===1))return '';
  var t=0;
  AUG_TURNI.forEach(function(h){if(d.getHours()>=h)t=h;});
  return d.getFullYear()+'-'+d.getDate()+'-'+t;
}
function augCapodanno(g){return +g===1;}
// L'anno che si festeggia: quello in corso (a dicembre, guardandolo in prova, quello dopo).
function augAnno(d){return d.getFullYear()+(d.getMonth()===11?1:0);}
function augTitolo(g,d){return augCapodanno(g)?AUG_CAPO_TITOLO.replace('ANNO',augAnno(d)):AUG_TITOLI[g]||AUG_TITOLI[25];}
function augTesto(g,d){return augCapodanno(g)?AUG_CAPO_TESTO.map(function(p){return p.replace('ANNO',augAnno(d));}):AUG_TESTO;}
// Si apre? Solo nei giorni di auguri, e solo se in questo turno non è già stato chiuso qui.
function augServe(d,visto){var t=augTurno(d);return !!t&&t!==visto;}
// Aprendo la pagina: nei giorni di AUG_SEMPRE sempre, tranne nel minuto dopo averlo chiuso (le app si
// ricaricano da sole quando esce una versione nuova: comparirebbe due volte di fila).
// Ricaricata (versione nuova, o tasto Aggiorna) non è un accesso: vale una volta per turno.
function augServeAprendo(d,visto,chiusoMs,ricaricata){
  if(!augTurno(d))return false;
  if(ricaricata||AUG_SEMPRE.indexOf(d.getDate())<0)return augServe(d,visto);
  var passati=d.getTime()-(chiusoMs||0);
  return passati<0||passati>60000;
}
// Da sola, su una pagina già aperta: solo se nessuno la sta usando. Alla mezzanotte di Capodanno
// invece subito, anche se qualcuno ci lavora (QM, 29/12/2026): i minuti fermi non si aspettano.
function augServeDaSolo(d,visto,toccoMs){
  var mezzanotte=d.getMonth()===0&&d.getDate()===1&&d.getHours()===0;
  return augServe(d,visto)&&(mezzanotte||d.getTime()-toccoMs>=AUG_FERMA*60000);
}
// Quanto manca alla mezzanotte di Capodanno, se è questione di un minuto; altrimenti 0.
function augAttesa(d){
  var m=new Date(d.getFullYear()+1,0,1).getTime()-d.getTime();
  return m<=60000?m:0;
}

// ── Il menu laterale addobbato (23/12/2026, QM): dal 23 dicembre al 6 gennaio ──
function augMenuFesta(d){var m=d.getMonth(),g=d.getDate();return (m===11&&g>=23)||(m===0&&g<=6);}

var chiusoOra='';   // se il browser non ricorda (navigazione privata), almeno non insiste
function visto(){try{return localStorage.getItem(AUG_CHIAVE)||chiusoOra;}catch(e){return chiusoOra;}}
function chiusoAlle(){try{return +localStorage.getItem(AUG_CHIAVE+'_ora')||0;}catch(e){return 0;}}
function segna(){
  try{localStorage.setItem(AUG_CHIAVE+'_ora',Date.now());}catch(e){}
  chiusoOra=augTurno(new Date());
  if(chiusoOra)try{localStorage.setItem(AUG_CHIAVE,chiusoOra);}catch(e){}
}

// Compass cambia indirizzo appena si apre (numero di versione) e perderebbe ?auguri=…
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

// Capodanno: l'orologio che segna la mezzanotte, con la stella di Compass per quadrante.
function orologioCapodanno(){
  var o='<circle r="98" fill="#0c1f36" stroke="#c9952f" stroke-width="5"/><circle r="90" fill="none" stroke="#f3d48c" stroke-width="1.2" opacity=".7"/>',i;
  for(i=0;i<12;i++)if(i%3)o+='<circle cx="0" cy="-78" r="3.4" fill="#f3d48c" transform="rotate('+(i*30)+')"/>';
  o+='<g transform="scale(.84)" opacity=".8">'+stella()+'</g><g stroke="#fff" stroke-linecap="round">'
    +'<path d="M0 12V-46" stroke-width="7"/>'
    +'<path d="M0 16V-74" stroke-width="4"/></g>';
  return o+'<circle r="7" fill="#c9952f" stroke="#fff" stroke-width="2"/>';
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
+'.aug{cursor:pointer;touch-action:manipulation;}'
+'.tempo{position:absolute;left:0;right:0;bottom:0;height:4px;background:#c9952f;transform-origin:left;transition:transform .25s linear;}'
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
+'button{position:absolute;top:max(14px,env(safe-area-inset-top));right:14px;min-height:44px;padding:0 16px;border:1px solid rgba(255,255,255,.45);border-radius:22px;background:rgba(12,31,54,.72);color:#fff;font-family:inherit;font-size:15px;font-weight:600;line-height:1;cursor:pointer;}'
+'button:hover{background:rgba(255,255,255,.28);}button:focus-visible{outline:3px solid #fff;outline-offset:2px;}'
+'.luce{animation:luce 2.8s ease-in-out infinite;}'
+'@keyframes luce{50%{opacity:.35;}}@keyframes pulsa{50%{transform:scale(1.07);}}'
+'@media (max-width:600px){.scena{height:38%;}.astro{width:min(13vh,110px);height:min(13vh,110px);}}'
+'@media (max-height:520px){.scena{opacity:.45;}.astro{display:none;}}'
+'@media (prefers-reduced-motion:reduce){.aug{transition:none;}.astro .viva,.luce{animation:none;}}';

// I fuochi: ognuno sale, si apre a sfera e ricade. Il disegno dipende solo dal tempo t, niente da ricordare.
// Restano ai lati del testo; sul telefono, dove il testo è largo quanto lo schermo, sotto, sopra il Vesuvio.
var AUG_FUOCHI=['255,210,122','255,123,107','143,208,255','255,244,214','160,226,178'];
function fuochi(c,w,h,t){
  var stretto=w<760,quanti=stretto?4:7,ciclo=5.2,k,i,j;
  c.save();c.globalCompositeOperation='lighter';c.lineCap='round';
  for(k=0;k<quanti;k++){
    var s=t/1000+40+k*ciclo/quanti,n=Math.floor(s/ciclo),a=s-n*ciclo,r=dado(7919*(k+1)+104729*(n%5000+1));
    r();r();
    var lato=(k+n)%2,cx=w*(stretto?.12+r()*.76:lato?.74+r()*.2:.06+r()*.2),cy=h*(stretto?.6+r()*.09:.13+r()*.36),
        R=(stretto?.13*h:.19*h)*(.7+r()*.5),tinta=AUG_FUOCHI[(k*2+n)%5],punta=AUG_FUOCHI[(k*2+n+3)%5];
    if(a<1){   // sale
      var su=1-(1-a)*(1-a),y=h*.86+(cy-h*.86)*su,coda=h*.07*(1-a);
      c.strokeStyle='rgba(255,226,160,'+(.75*(1-a*.6)).toFixed(2)+')';c.lineWidth=2;
      c.beginPath();c.moveTo(cx,y+coda);c.lineTo(cx,y);c.stroke();
      continue;
    }
    a-=1;if(a>3)continue;
    var vita=1-a*a/9,alone=c.createRadialGradient(cx,cy,0,cx,cy,R*1.3);
    alone.addColorStop(0,'rgba('+tinta+','+(.2*vita).toFixed(3)+')');alone.addColorStop(1,'rgba('+tinta+',0)');
    c.fillStyle=alone;c.fillRect(cx-R*1.3,cy-R*1.3,R*2.6,R*2.6);
    for(j=0;j<3;j++){   // tre corone una dentro l'altra
      var raggi=[34,24,14][j],largo=R*[1,.68,.36][j];
      for(i=0;i<raggi;i++){
        var ang=(i+r()*.5)/raggi*6.283,lungo=largo*(.88+r()*.2),
            p=1-Math.exp(-2.6*a),q=1-Math.exp(-2.6*Math.max(0,a-.28)),
            x1=cx+Math.cos(ang)*lungo*p,y1=cy+Math.sin(ang)*lungo*p+R*.055*a*a,
            x0=cx+Math.cos(ang)*lungo*q,y0=cy+Math.sin(ang)*lungo*q+R*.055*Math.pow(Math.max(0,a-.28),2);
        c.strokeStyle='rgba('+(j===1?punta:tinta)+','+(vita*.75).toFixed(2)+')';c.lineWidth=1.5;
        c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.stroke();
        c.fillStyle='rgba(255,250,235,'+(vita*(.65+r()*.35)).toFixed(2)+')';
        c.beginPath();c.arc(x1,y1,1.7,0,6.29);c.fill();
      }
    }
  }
  c.restore();
}

function neve(cv,vivo,capo){   // a Capodanno, al posto dei fiocchi, i fuochi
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
    if(capo){c.globalAlpha=1;return fuochi(c,w,h,t);}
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
function apri(daSolo){
  if(aperto||!document.body)return;
  var el=document.createElement('div'),prima=document.activeElement;
  el.id='qmAuguri';
  var oggi=new Date(),g=+(prova||oggi.getDate()),capo=augCapodanno(g);
  var ombra=el.attachShadow({mode:'open'});
  ombra.innerHTML='<style>'+CSS+'</style><div class="aug" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="t">'
    +scena()+'<canvas></canvas><div class="corpo">'
    +'<svg class="astro" viewBox="-110 -110 220 220" aria-hidden="true"><defs><radialGradient id="augAlone"><stop offset="0" stop-color="#ffe9b8" stop-opacity=".75"/><stop offset=".35" stop-color="#f6dfa6" stop-opacity=".22"/><stop offset="1" stop-color="#f6dfa6" stop-opacity="0"/></radialGradient>'
    +'<linearGradient id="augCoda" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#ffe9b8" stop-opacity=".6"/><stop offset="1" stop-color="#ffe9b8" stop-opacity="0"/></linearGradient></defs>'
    +(capo?'<circle r="175" fill="url(#augAlone)"/><g>'+orologioCapodanno()+'</g></svg>':'<path d="M-6 -14Q190 -84 430 -92Q200 -40 14 6Z" fill="url(#augCoda)"/><path d="M0 -4Q170 -46 330 -44Q170 -14 6 10Z" fill="url(#augCoda)"/>'
    +'<circle r="175" fill="url(#augAlone)"/><g class="viva">'+stella()+'</g></svg>')
    +'<h1 id="t">'+augTitolo(g,oggi)+'</h1>'
    +augTesto(g,oggi).map(function(p){return '<p>'+p+'</p>';}).join('')
    +'<div class="firma">'+AUG_FIRMA+'<span>'+AUG_RUOLO+'</span></div>'
    +'</div><button type="button">Chiudi ×</button><div class="tempo"></div></div>';
  document.body.appendChild(el);
  aperto=el;apertoIl=new Date().getDate();
  var box=ombra.querySelector('.aug'),btn=ombra.querySelector('button');
  var orologio;
  function chiudi(){
    if(aperto!==el)return;
    segna();prova='';
    try{sessionStorage.removeItem('qm_auguri_prova');}catch(e){}
    clearInterval(orologio);
    aperto=null;box.classList.remove('si');
    setTimeout(function(){el.remove();},600);
    try{if(prima&&prima.focus)prima.focus();}catch(e){}
  }
  // Il tempo scorre solo mentre il messaggio si vede davvero: scheda in primo piano e niente
  // davanti (la richiesta del codice sta sopra). Se si è aperto da solo su una pagina lasciata
  // accesa aspetta che arrivi qualcuno, altrimenti si chiuderebbe senza che nessuno l'abbia letto.
  var letto=0,presente=!daSolo,barra=ombra.querySelector('.tempo');
  if(daSolo)box.addEventListener('pointermove',function(){presente=true;},{once:true});
  orologio=setInterval(function(){
    if(!el.isConnected)return clearInterval(orologio);
    if(!presente||document.hidden||document.elementFromPoint(innerWidth/2,innerHeight/2)!==el)return;
    letto+=.25;barra.style.transform='scaleX('+Math.max(0,1-letto/AUG_SECONDI)+')';
    if(letto>=AUG_SECONDI)chiudi();
  },250);
  box.addEventListener('click',chiudi);   // ovunque, × compresa
  // I tasti restano qui: sotto c'è la pagina, che ha le sue scorciatoie.
  el.addEventListener('keydown',function(e){
    e.stopPropagation();
    if(e.key==='Escape'||e.key==='Enter')chiudi();
    if(e.key==='Tab'){e.preventDefault();btn.focus();}   // un solo pulsante: il fuoco non esce
  });
  neve(ombra.querySelector('canvas'),function(){return el.isConnected;},capo);
  void box.offsetWidth;box.classList.add('si');
  try{box.focus({preventScroll:true});}catch(e){}
}

// «Abete senza base» (scelto dal QM fra una ventina di prove, vedi docs/interfaccia.md): rami con
// palline rosse e oro sotto il logo, lucine che luccicano, tre palline appese alla riga dei titoli.
// Solo Compass e Compass OPS hanno questo menu. Niente si clicca e nessuna voce viene coperta.
var AUG_ALTO=66, AUG_SOPRA=16;        // altezza della fascia, e quanto i rami salgono sul logo
function tela(w,h){
  var c=document.createElement('canvas');c.width=w*3;c.height=h*3;
  var x=c.getContext('2d');if(x)x.scale(3,3);
  return {c:c,x:x};
}
function sfera(x,cx,cy,r,tinte){
  var g=x.createRadialGradient(cx-r*.35,cy-r*.4,r*.05,cx,cy,r*1.05);
  g.addColorStop(0,tinte[0]);g.addColorStop(.4,tinte[1]);g.addColorStop(1,tinte[2]);
  x.fillStyle=g;x.beginPath();x.arc(cx,cy,r,0,7);x.fill();
}
function pallina(x,cx,cy,r,tinte){
  x.strokeStyle='#d9b45f';x.lineWidth=.7;x.beginPath();x.moveTo(cx,cy-r-9);x.lineTo(cx,cy-r);x.stroke();
  x.save();x.shadowColor='rgba(0,0,0,.45)';x.shadowBlur=5;x.shadowOffsetY=6;sfera(x,cx,cy,r,tinte);x.restore();
  x.fillStyle='#e9cf8f';x.fillRect(cx-r*.22,cy-r-2,r*.44,2.6);
  x.fillStyle='rgba(255,255,255,.55)';x.beginPath();x.ellipse(cx-r*.38,cy-r*.45,r*.2,r*.12,-.7,0,7);x.fill();
}
function ramo(x,r,x0,y0,ang,lungo,curva){
  var px=x0,py=y0,a=ang,punti=[],i,L;
  for(i=0;i<lungo;i++){punti.push([px,py,a,1-i/lungo]);px+=Math.cos(a);py+=Math.sin(a);a+=curva;}
  for(L=0;L<3;L++)punti.forEach(function(p){
    [-1,1].forEach(function(lato){
      var l=(5+9*Math.min(1,p[3]*1.6))*.92*(.75+r()*.5),d=p[2]+lato*(.55+r()*.5),m=p[2]+lato*.9;
      x.strokeStyle=['#0d3326','#1b5a41','#4b8a6a'][L];x.globalAlpha=L===2?.55:.95;x.lineWidth=L===2?.55:.85;
      x.beginPath();x.moveTo(p[0],p[1]);
      x.quadraticCurveTo(p[0]+Math.cos(m)*l*.5,p[1]+Math.sin(m)*l*.5,p[0]+Math.cos(d)*l,p[1]+Math.sin(d)*l);x.stroke();
    });
  });
  x.globalAlpha=1;x.strokeStyle='#5a4028';x.lineWidth=1.1;x.beginPath();
  punti.forEach(function(p,n){if(n)x.lineTo(p[0],p[1]);else x.moveTo(p[0],p[1]);});x.stroke();
}
function rami(w){
  var t=tela(w,AUG_ALTO+AUG_SOPRA),x=t.x,r=dado(7932),y=AUG_SOPRA+9;
  if(!x)return t.c;
  [[-6,y-4,.34,82,-.0035],[-6,y+12,.1,66,-.004],[-6,y-2,.07,w*.56,.0006]].forEach(function(p){
    ramo(x,r,p[0],p[1],p[2],p[3],p[4]);
    x.save();x.translate(w,0);x.scale(-1,1);ramo(x,r,p[0],p[1],p[2],p[3],p[4]);x.restore();
  });
  var R=['#ffd9d2','#c31f29','#5c0a11'],O=['#fff6da','#d9a945','#7c5312'];
  pallina(x,36,y+42,10,R);pallina(x,w-36,y+42,10,R);pallina(x,w*.3,y+34,7.5,O);pallina(x,w*.7,y+34,7.5,O);
  pallina(x,w/2-15,y+36,7,R);pallina(x,w/2+15,y+36,7,R);pallina(x,w/2,y+44,10.5,O);
  return t.c;
}
// Le lucine sono pezzi a parte, sopra il disegno: ognuna si accende e si spegne coi suoi tempi.
function lucine(){
  var o='',i,r=dado(41);
  for(i=0;i<17;i++)o+='<i style="left:'+(2.2+i*95.6/16).toFixed(2)+'%;top:'+(15+Math.sin(i*2.4)*7).toFixed(1)+'px;animation-duration:'+(1.5+r()*1.7).toFixed(2)+'s;animation-delay:-'+(r()*3).toFixed(2)+'s"></i>';
  return o;
}
// Tre palline appese alla riga d'oro dei titoli (QM, 24/12/2026: l'agrifoglio non piaceva).
function palline(){
  var t=tela(46,24),x=t.x,R=['#ffd9d2','#c31f29','#5c0a11'],O=['#fff6da','#d9a945','#7c5312'];
  if(!x)return '';
  [[8,11,5,R],[23,16,6.5,O],[38,11,5,R]].forEach(function(p){
    var cx=p[0],cy=p[1],r=p[2];
    x.strokeStyle='#c9952f';x.lineWidth=.8;x.beginPath();x.moveTo(cx,0);x.lineTo(cx,cy-r);x.stroke();
    sfera(x,cx,cy,r,p[3]);
    x.fillStyle='#d9b45f';x.fillRect(cx-r*.28,cy-r-1.6,r*.56,2.2);
    x.fillStyle='rgba(255,255,255,.6)';x.beginPath();x.ellipse(cx-r*.38,cy-r*.42,r*.2,r*.12,-.7,0,7);x.fill();
  });
  return t.c.toDataURL();
}
function cssMenu(){
  return '.sidebar .logo.aug-logo{background:linear-gradient(#1c3a5e,#152e4c);border-bottom:0;}'
  +'.aug-abete{flex-shrink:0;height:'+AUG_ALTO+'px;position:relative;z-index:1;pointer-events:none;background:linear-gradient(#152e4c,#0c1f36);border-bottom:1px solid #c9952f;}'
  +'.aug-abete canvas{position:absolute;left:0;top:-'+AUG_SOPRA+'px;width:100%;height:'+(AUG_ALTO+AUG_SOPRA)+'px;}'
  +'.aug-abete i{position:absolute;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;background:radial-gradient(circle,#fffbef 0,#fff0c4 9%,rgba(255,208,112,.85) 16%,rgba(255,186,84,.32) 36%,rgba(255,180,80,0) 68%);animation:augLuccica 2s ease-in-out infinite;}'
  +'@keyframes augLuccica{0%,100%{opacity:1;transform:scale(1.12);}50%{opacity:.18;transform:scale(.6);}}'
  // le palline sono uno sfondo del titolo: nessun pezzo aggiunto tra le voci
  +'aside.sidebar .nav-section{position:relative;overflow:visible;}'
  +'aside.sidebar .nav-section::before{content:"";position:absolute;right:16px;bottom:-24px;width:46px;height:24px;background:url('+palline()+') center/100% 100% no-repeat;z-index:1;pointer-events:none;}'
  // una stellina per titolo, che si accende a turno sulle tre palline: rossa, oro, rossa (25/12/2026, QM)
  +'aside.sidebar .aug-spark{position:absolute;right:28px;bottom:-27px;width:22px;height:22px;z-index:2;pointer-events:none;background:radial-gradient(circle,rgba(255,205,90,.5) 25%,rgba(255,196,70,.5) 48%,rgba(255,190,60,0) 70%);animation:augSpark 7.2s ease-in-out infinite;}'
  +'.aug-spark::before{content:"";position:absolute;inset:4px;background:#fff;clip-path:polygon(50% 0,60% 40%,100% 50%,60% 60%,50% 100%,40% 60%,0 50%,40% 40%);}'
  +'@keyframes augSpark{0%,12%{opacity:0;transform:translate(-15px,-5px) scale(.3) rotate(0);}22%{opacity:1;transform:translate(-15px,-5px) scale(.95) rotate(30deg);}32%{opacity:0;transform:translate(-15px,-5px) scale(.3) rotate(60deg);}32.1%,45%{opacity:0;transform:scale(.3) rotate(0);}55%{opacity:1;transform:scale(1.15) rotate(30deg);}65%{opacity:0;transform:scale(.3) rotate(60deg);}65.1%,78%{opacity:0;transform:translate(15px,-5px) scale(.3) rotate(0);}88%{opacity:1;transform:translate(15px,-5px) scale(.95) rotate(30deg);}98%,100%{opacity:0;transform:translate(15px,-5px) scale(.3) rotate(60deg);}}'
  // Upload Center ha sotto la riga «Mancano: …»: lì niente palline. Se la prima voce ha un bollino, si spostano.
  +'aside.sidebar .nav-section[style*="space-between"]::before{display:none;}'
  +'aside.sidebar .nav-section[style*="space-between"] .aug-spark{display:none;}'
  +'aside.sidebar .nav-section:has(+ .nav-item > .nav-badge:not([style*="display:none"]):not([style*="display: none"]))::before{right:60px;}'
  +'aside.sidebar .nav-section:has(+ .nav-item > .nav-badge:not([style*="display:none"]):not([style*="display: none"])) .aug-spark{right:72px;}'
  +'aside.sidebar .nav-section::after{background:linear-gradient(90deg,#c9952f,rgba(201,149,47,.15));}'
  +'@media (prefers-reduced-motion:reduce){.aug-abete i,aside.sidebar .aug-spark{animation:none;}}';
}
function addobba(){
  var sb=document.querySelector('aside.sidebar'),logo=sb&&sb.querySelector('.logo'),nav=sb&&sb.querySelector('.nav');
  if(!logo||!nav)return;
  var st=document.getElementById('augMenuStile'),gia=sb.querySelector('.aug-menu');
  if(!augMenuFesta(new Date())&&!prova){
    if(gia)gia.remove();
    sb.querySelectorAll('.aug-spark').forEach(function(e){e.remove();});
    if(st)st.remove();
    logo.classList.remove('aug-logo');
    return;
  }
  if(gia)return;
  st=document.createElement('style');st.id='augMenuStile';st.textContent=cssMenu();document.head.appendChild(st);
  logo.classList.add('aug-logo');
  var d=document.createElement('div');
  d.className='aug-menu aug-abete';d.setAttribute('aria-hidden','true');d.innerHTML=lucine();
  d.insertBefore(rami(sb.clientWidth||270),d.firstChild);
  sb.insertBefore(d,nav);
  // Sfasate da un titolo all'altro, così non si accendono tutte insieme.
  nav.querySelectorAll('.nav-section').forEach(function(tit,n){
    var k=document.createElement('span');k.className='aug-spark';k.setAttribute('aria-hidden','true');
    k.style.animationDelay='-'+(n*3.1%7.2).toFixed(1)+'s';tit.appendChild(k);
  });
}

// Mentre qualcuno scrive in una casella non si copre niente: si riprova al minuto dopo.
function scrive(){
  var a=document.activeElement;
  return !!a&&(/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)||a.isContentEditable);
}
function ricaricata(){
  try{return performance.getEntriesByType('navigation')[0].type==='reload';}catch(e){return false;}
}
var tocco=Date.now();   // l'ultima volta che qualcuno ha usato la pagina
function avvia(){
  addobba();
  ['pointerdown','keydown','wheel','qm-tocco'].forEach(function(n){
    document.addEventListener(n,function(){tocco=Date.now();},{capture:true,passive:true});
  });
  if(prova||augServeAprendo(new Date(),visto(),chiusoAlle(),ricaricata()))apri();
  // Sul telefono riaprire l'app spesso non ricarica la pagina, la riporta solo in primo piano:
  // dopo un minuto fuori vale come un'apertura. Sui PC no, basterebbe cambiare scheda.
  var uscito=0;
  document.addEventListener('visibilitychange',function(){
    if(document.hidden){uscito=Date.now();return;}
    if(uscito&&Date.now()-uscito>60000&&matchMedia('(pointer:coarse)').matches&&!scrive()
      &&augServeAprendo(new Date(),visto(),chiusoAlle()))apri();
  });
  // Le pagine restano aperte per giorni: a mezzanotte, e a ogni cambio turno, si apre da solo (se nessuno la usa).
  function giro(){
    addobba();
    // Rimasto aperto da ieri: via, e se è ancora festa si riapre col titolo di oggi.
    if(aperto&&apertoIl!==new Date().getDate()){aperto.remove();aperto=null;prova='';}
    if(!document.hidden&&!scrive()&&augServeDaSolo(new Date(),visto(),tocco))apri(true);
    // Ultimo minuto dell'anno: il prossimo giro è a mezzanotte precisa.
    var m=augAttesa(new Date());
    if(m)setTimeout(giro,m+50);
  }
  setInterval(giro,60000);giro();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',avvia);
else avvia();
})();
