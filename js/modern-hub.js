/* ===== Nowoczesny hub: kategorie gier, gra dnia, wyszukiwarka, ostatnio grane, motywy =====
   Nakładka na istniejący hub. Nie zmienia logiki gier ani identyfikatorów elementów –
   przenosi tylko przyciski #hubsubg do rzędów kategorii i dokłada blok startowy. */
(function(){
var hub=document.getElementById('hub'),sg=document.getElementById('hubsubg');
if(!hub||!sg)return;
var THEMES=[['noc','Baśniowa noc','#6d4aff'],['las','Leśna polana','#5be3a0'],['zmierzch','Złoty zmierzch','#ffa270'],['zima','Zimowa Baśń','#8fd8ff']];
var CATS=[
 ['Planszowe','Znane z domowego stołu',[1,26,17,23,15,3,5,7,20]],
 ['Karciane','Szybkie rundy do kawy',[24,22,25,18,19]],
 ['Strategiczne','Dla ambitnych',[6,12,3,23]],
 ['3D','Gry w trzech wymiarach',[14,29,27,32]],
 ['Słowa i zagadki','Dla ciekawych świata',[2,4,5,8,13,16,21,28,30,33,34]]];
var KT='dgw-hub-theme',KR='dgw-hub-recent';
function el(t,c,h){var e=document.createElement(t);if(c)e.className=c;if(h!=null)e.innerHTML=h;return e}
function store(k,v){try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){return null}}

/* motywy */
function setTheme(t){hub.setAttribute('data-mh',t);document.documentElement.setAttribute('data-mh',t);store(KT,t);[].forEach.call(box.children,function(b){if(b.dataset.t)b.setAttribute('aria-pressed',b.dataset.t===t)})}
var box=el('div','mh-themes');box.setAttribute('role','group');box.setAttribute('aria-label','Motyw strony');
THEMES.forEach(function(t){var b=el('button');b.type='button';b.dataset.t=t[0];b.title=t[1];b.setAttribute('aria-label',t[1]);b.style.background=t[2];b.onclick=function(){setTheme(t[0]);window.mhCustomColor(null)};box.appendChild(b)});
var KD='dgw-hub-nodecor',dec=el('button','mh-decor','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l5 6h-3l4 5h-4l3 4H7l3-4H6l4-5H7z"/><path d="M11 18h2v3h-2z"/></svg>');
dec.type='button';dec.title='Choinka i prezenty';dec.setAttribute('aria-label','Choinka i prezenty');
function setDecor(on){hub.classList.toggle('mh-nodecor',!on);dec.setAttribute('aria-pressed',on?'true':'false');store(KD,on?'0':'1')}
dec.onclick=function(){setDecor(hub.classList.contains('mh-nodecor'))};
box.appendChild(dec);setDecor(store(KD)!=='1');
/* własny kolor strony: z jednego koloru liczymy akcent, tło, poświaty i kolor tekstu na przyciskach */
var KC='dgw-hub-custom',CVARS=['--mh-acc','--mh-acc2','--mh-bg','--mh-bg2','--mh-g1','--mh-g2','--mh-on','--mh-mut','--mh-ink','--mh-tint'];
function hexRgb(h){h=String(h||'').replace('#','');if(h.length===3)h=h.replace(/(.)/g,'$1$1');if(!/^[0-9a-f]{6}$/i.test(h))return null;return [parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16)]}
function rgbHsl(r,g,b){r/=255;g/=255;b/=255;var mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,h=0,s=0,d=mx-mn;if(d){s=l>.5?d/(2-mx-mn):d/(mx+mn);h=mx===r?(g-b)/d+(g<b?6:0):mx===g?(b-r)/d+2:(r-g)/d+4;h*=60}return [h,s*100,l*100]}
function customApply(hex){
  var targets=[document.documentElement,hub];
  CVARS.forEach(function(v){targets.forEach(function(t){t.style.removeProperty(v)})});
  var rgb=hexRgb(hex);if(!rgb)return false;
  var hsl=rgbHsl(rgb[0],rgb[1],rgb[2]),h=Math.round(hsl[0]),sat=Math.max(35,Math.min(95,Math.round(hsl[1])));
  var lum=(0.299*rgb[0]+0.587*rgb[1]+0.114*rgb[2])/255;
  var acc='hsl('+h+' '+sat+'% '+Math.max(58,Math.min(78,Math.round(hsl[2])))+'%)';
  var vals={'--mh-acc':acc,'--mh-acc2':'hsl('+((h+35)%360)+' 90% 70%)','--mh-bg':'hsl('+h+' 55% 6%)','--mh-bg2':'hsl('+h+' 50% 17%)',
    '--mh-g1':'hsl('+h+' 85% 58% / .33)','--mh-g2':'hsl('+((h+40)%360)+' 85% 60% / .2)','--mh-on':lum>0.5?'#12121a':'#0c0820',
    '--mh-tint':'hsl('+h+' '+Math.max(55,sat)+'% 48%)','--mh-mut':'hsl('+h+' 22% 72%)','--mh-ink':'hsl('+h+' 60% 96%)'};
  var accLum=lum;
  Object.keys(vals).forEach(function(k){targets.forEach(function(t){t.style.setProperty(k,vals[k])})});
  return true;
}
window.mhCustomColor=function(hex){
  if(!hex){store(KC,'');customApply(null);syncCustomUi(null);return}
  if(customApply(hex)){store(KC,hex);syncCustomUi(hex)}
};
window.mhCustomGet=function(){var v=store(KC);return hexRgb(v)?v:''};
function syncCustomUi(hex){
  var i=document.getElementById('mhcustomin');if(i&&hex)i.value=hex;
  var l=document.querySelector('.mh-custom');if(l){l.classList.toggle('on',!!hex);if(hex)l.style.setProperty('--cc',hex);else l.style.removeProperty('--cc')}
  var pi=document.getElementById('accpagecol');if(pi&&hex)pi.value=hex;
}
var cl=el('label','mh-custom');cl.title='Własny kolor strony';cl.setAttribute('aria-label','Własny kolor strony');
cl.innerHTML='<input type="color" id="mhcustomin" value="#9b8cff">';
box.insertBefore(cl,dec);
cl.querySelector('input').addEventListener('input',function(e){window.mhCustomColor(e.target.value)});
(function(){var c=window.mhCustomGet();if(c){customApply(c);syncCustomUi(c)}})();

hub.appendChild(box);
var saved=store(KT);setTheme(THEMES.some(function(t){return t[0]===saved})?saved:'noc');

/* nazwa zakładki */
var rs=document.getElementById('hubsecs');if(rs)rs.textContent='Rankingi';

/* kategorie: przenosimy istniejące przyciski (zachowują onclick i klasy) */
var btn={};[].forEach.call(sg.querySelectorAll('button[data-n]'),function(b){btn[b.dataset.n]=b});
var used={},sections=[];
function addCat(name,desc,ids){
  var sec=el('section','mh-cat','<div class="mh-h"><h2>'+name+'</h2><p>'+desc+'</p></div>'),row=el('div','mh-row');
  ids.forEach(function(n){if(btn[n]){row.appendChild(btn[n]);used[n]=1}});
  if(row.children.length){
    var wrap=el('div','mh-wrap');wrap.appendChild(row);
    var pv=el('button','mh-arr mh-prev','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>'),nx=el('button','mh-arr mh-next','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>');
    pv.type=nx.type='button';pv.setAttribute('aria-label','Przewiń w lewo: '+name);nx.setAttribute('aria-label','Przewiń w prawo: '+name);
    function upd(){var m=row.scrollWidth-row.clientWidth;pv.hidden=row.scrollLeft<12;nx.hidden=m<=12||row.scrollLeft>=m-12}
    function go(d){row.scrollBy({left:d*Math.max(220,row.clientWidth*.8),behavior:'smooth'})}
    pv.onclick=function(){go(-1)};nx.onclick=function(){go(1)};
    row.addEventListener('scroll',upd,{passive:true});window.addEventListener('resize',upd);
    new MutationObserver(upd).observe(row,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
    wrap.appendChild(pv);wrap.appendChild(nx);sec.appendChild(wrap);sg.appendChild(sec);sections.push(sec);
    setTimeout(upd,0);setTimeout(upd,600);if(window.ResizeObserver)new ResizeObserver(upd).observe(row);
  }
}
/* kolejność chronologiczna = rosnące numery gier (od najstarszej); ustaw NEWEST_FIRST=true, żeby odwrócić */
var NEWEST_FIRST=false;
var chrono=Object.keys(btn).map(Number).sort(function(a,b){return a-b});
if(NEWEST_FIRST)chrono.reverse();
addCat('Wszystkie gry',NEWEST_FIRST?'Od najnowszej do najstarszej':'Od najstarszej do najnowszej',chrono);
sg.classList.add('mh-searching');   /* płaska lista kafelków, bez podziału na kategorie */
var all=Object.keys(btn).map(function(n){return btn[n]});
if(!all.length)return;
function nameOf(b){var s=b.querySelectorAll('span');return s.length?s[s.length-1].textContent:b.textContent}

/* blok startowy */
var hero=el('div','mh-hero');hero.id='mhhero';
var pick=all[Math.floor(Date.now()/864e5)%all.length],tp=pick.querySelector('.tp');
var feat=el('div','mh-feat','<div class="mh-art">'+(tp?tp.innerHTML:'')+'</div><div class="mh-fc"><small>Gra dnia</small><h2></h2><p>Wybrana na dziś. Zobacz opis i zacznij grać.</p></div>');
feat.querySelector('h2').textContent=nameOf(pick);
var fsv=feat.querySelector('svg');if(fsv)fsv.setAttribute('preserveAspectRatio','xMidYMid slice');
var fb=el('button','mh-btn','Zagraj teraz');fb.type='button';fb.onclick=function(){pick.click()};feat.querySelector('.mh-fc').appendChild(fb);
var side=el('div','mh-side','<h3>Nie wiesz w co zagrać?</h3><p>Niech los wybierze za Ciebie.</p>');
var rb=document.getElementById('randomGameBtn');if(rb){rb.textContent='Losuj grę';side.appendChild(rb)}
var find=el('div','mh-find','<h3>Szukaj gry</h3><p>Wpisz nazwę, żeby zawęzić listę.</p><input type="search" id="mhq" placeholder="np. UNO" aria-label="Szukaj gry">');
var recent=el('div','mh-recent');
hero.appendChild(feat);hero.appendChild(side);hero.appendChild(find);hero.appendChild(recent);
sg.parentNode.insertBefore(hero,sg);

/* filtry: wyszukiwarka + kategoria */
var catSel='';
function inCat(b,name){var n=+b.dataset.n,any=false;for(var i=0;i<CATS.length;i++)if(CATS[i][2].indexOf(n)>=0){any=true;if(CATS[i][0]===name)return true}return name==='Inne'&&!any}
function filter(){
  var q=document.getElementById('mhq').value.trim().toLowerCase();
  all.forEach(function(b){
    var okQ=!q||nameOf(b).toLowerCase().indexOf(q)>=0,okC=!catSel||inCat(b,catSel);
    b.classList.toggle('mh-hide',!(okQ&&okC));
  });
  sections.forEach(function(s){s.classList.toggle('mh-hide',!s.querySelector('button:not(.mh-hide)'))});
  var any=all.some(function(b){return !b.classList.contains('mh-hide')});
  var em=document.getElementById('mhempty');
  if(!any){if(!em){em=el('p','mh-empty');em.id='mhempty';em.setAttribute('role','status');sg.appendChild(em)}
    em.textContent=q?'Nie znaleziono gry „'+document.getElementById('mhq').value.trim()+'”'+(catSel?' w kategorii '+catSel:'')+'.':'Brak gier w tej kategorii.'}
  else if(em)em.remove();
}
/* pasek kategorii pod grą dnia */
(function(){
  var st=document.createElement('style');
  st.textContent='.mh-chips{display:flex;flex-wrap:wrap;gap:8px;margin:4px 0 14px}.mh-chip{font:inherit;font-size:14px;font-weight:700;cursor:pointer;padding:8px 14px;border-radius:999px;border:2px solid var(--mh-acc,#9b8cff);background:transparent;color:var(--mh-ink,#fff)}.mh-chip small{opacity:.7;margin-left:4px;font-weight:600}.mh-chip[aria-pressed=true]{background:var(--mh-acc,#9b8cff);color:var(--mh-on,#0c0820)}';
  document.head.appendChild(st);
  var names=CATS.map(function(c){return c[0]});
  if(all.some(function(b){return inCat(b,'Inne')}))names.push('Inne');
  var chips=el('div','mh-chips');chips.setAttribute('role','group');chips.setAttribute('aria-label','Filtruj gry po kategorii');
  function mk(label,val,count){var c=el('button','mh-chip',label+' <small>'+count+'</small>');c.type='button';c.dataset.cat=val;c.setAttribute('aria-pressed',val===''?'true':'false');
    c.onclick=function(){catSel=val;[].forEach.call(chips.children,function(x){x.setAttribute('aria-pressed',x.dataset.cat===val)});filter()};chips.appendChild(c)}
  mk('Wszystkie','',all.length);
  names.forEach(function(n){mk(n,n,all.filter(function(b){return inCat(b,n)}).length)});
  hero.parentNode.insertBefore(chips,sg);
})();
document.getElementById('mhq').addEventListener('input',filter);
if(rb)rb.addEventListener('click',function(){var i=document.getElementById('mhq');if(i.value){i.value='';filter()}},true);

/* ostatnio grane */
var RECENT_DAYS=7,RECENT_MS=RECENT_DAYS*864e5;
/* wpisy: {n:numer gry,t:czas ostatniego „Graj”}; stary format (same numery) dostaje czas wczytania */
var rec=[];try{rec=JSON.parse(store(KR)||'[]')}catch(e){}
if(!Array.isArray(rec))rec=[];
rec=rec.map(function(x){return x&&typeof x==='object'?{n:String(x.n),t:+x.t||Date.now()}:{n:String(x),t:Date.now()}});
function pruneRecent(){var lim=Date.now()-RECENT_MS,before=rec.length;rec=rec.filter(function(x){return x.t>=lim});if(rec.length!==before)store(KR,JSON.stringify(rec))}
pruneRecent();store(KR,JSON.stringify(rec));
function drawRecent(){
  pruneRecent();recent.innerHTML='';var list=rec.map(function(x){return x.n}).filter(function(n){return btn[n]}).slice(0,6);
  recent.classList.toggle('has',list.length>0);if(!list.length)return;
  recent.appendChild(el('h3',null,'Ostatnio grane'));
  list.forEach(function(n){var b=btn[n],t=b.querySelector('.tp'),m=el('div','mh-mini','<span class="tp">'+(t?t.innerHTML:'')+'</span><span class="mh-mn"></span><span class="mh-mt"></span>');
    m.children[1].textContent=nameOf(b);
    var secs=window.PLAYTIME?window.PLAYTIME.seconds(n):0;
    m.children[2].textContent=secs>0?'⏱ '+window.PLAYTIME.fmt(secs):'';
    m.tabIndex=0;m.setAttribute('role','button');
    m.onclick=function(){b.click()};m.onkeydown=function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();b.click()}};recent.appendChild(m)});
}
/* do „Ostatnio grane” gra trafia dopiero po kliknięciu „Graj” (wejście do właściwej gry), nie po samym wybraniu kafelka */
document.addEventListener('click',function(e){
  if(!(e.target.closest&&e.target.closest('.hubgo')))return;
  var n=null;try{n=String(HUBLAST&&HUBLAST.g)}catch(x){}
  if(!n||!btn[n])return;
  rec=[{n:n,t:Date.now()}].concat(rec.filter(function(x){return x.n!==n})).slice(0,8);store(KR,JSON.stringify(rec));drawRecent();
},true);
/* czas gry odświeża się razem z pomiarem (co 15 s i po wyjściu z gry) */
document.addEventListener('playtime-update',drawRecent);
drawRecent();

/* losowanie: przewiń do wskazanego kafelka w poziomym rzędzie */
new MutationObserver(function(ms){ms.forEach(function(r){var t=r.target;
  if(t.classList&&t.classList.contains('random-pick-active')&&t.scrollIntoView)t.scrollIntoView({block:'nearest',inline:'center',behavior:'smooth'})})
}).observe(sg,{subtree:true,attributes:true,attributeFilter:['class']});

/* ===== menu Konto (prawy górny róg): konto, portfel i osiągnięcia w jednym rozwijanym panelu ===== */
var acc=document.getElementById('accbar');
if(acc){
  acc.addEventListener('click',function(e){
    var top=e.target.closest&&e.target.closest('.acc-top');
    if(!top||!acc.contains(top))return;
    e.stopPropagation();e.preventDefault();      /* przycisk „Konto” otwiera panel (ustawienia są w środku) */
    acc.classList.toggle('mh-open');
  },true);
  document.addEventListener('click',function(e){if(acc.classList.contains('mh-open')&&!acc.contains(e.target))acc.classList.remove('mh-open')});
  document.addEventListener('keydown',function(e){if(e.key==='Escape')acc.classList.remove('mh-open')});
  function tidy(){
    var a=acc.querySelector('.acc-actions');
    if(!a||a.querySelector('.mh-set'))return;
    var b=el('button','mh-set','Ustawienia konta');b.type='button';
    b.addEventListener('click',function(){acc.classList.remove('mh-open');if(window.accOpen)window.accOpen()});
    a.appendChild(b);
  }
  new MutationObserver(tidy).observe(acc,{childList:true,subtree:true});tidy();
}
/* panel admina nie nachodzi na logo – leży w menu bocznym (pokazuje go stary kod tylko adminowi) */
/* banery wydarzeń (kalendarz adwentowy, prezenty) w jednym rzędzie nad treścią */
var ev=el('div','mh-events');
['advent-btn','winter-counter'].forEach(function(c){var b=hub.querySelector('button.'+c);if(b)ev.appendChild(b)});
hero.parentNode.insertBefore(ev,hero);
})();
