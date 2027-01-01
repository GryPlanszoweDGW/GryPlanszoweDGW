/* ===== Nowoczesny hub: kategorie gier, gra dnia, wyszukiwarka, ostatnio grane, motywy =====
   Nakładka na istniejący hub. Nie zmienia logiki gier ani identyfikatorów elementów –
   przenosi tylko przyciski #hubsubg do rzędów kategorii i dokłada blok startowy. */
(function(){
var hub=document.getElementById('hub'),sg=document.getElementById('hubsubg');
if(!hub||!sg)return;
var THEMES=[['noc','Baśniowa noc','#6d4aff'],['las','Leśna polana','#5be3a0'],['zmierzch','Złoty zmierzch','#ffa270'],['zima','Zimowa Baśń','#8fd8ff']];
/* Kategorie (filtr pod „Grą dnia”) – zgodnie z podziałem ze zdjęcia. Gra może należeć do kilku kategorii.
   Numery to numery gier z hubTab(n); rosnący numer = kolejność dodawania, więc sortowanie po numerze = chronologia. */
var CATS=[
 ['Planszowe',[1,26,17,23,15,3,5,7,20]],
 ['Karciane',[24,22,25,18,19]],
 ['Strategiczne',[6,12,3,23]],
 ['3D',[14,29,27,32]],
 ['Zręcznościowe',[27,40,41,42]],
 ['Słowa i zagadki',[2,4,5,8,13,16,21,28,30,33,34,39,43,44]]];
/* Liczba graczy dla każdej gry: [min,max]; max=0 oznacza „bez limitu" (2+). Gra bez wpisu (Szept) nie jest filtrowana. */
var PLAYERS={1:[2,0],2:[2,0],3:[2,0],4:[2,0],5:[2,0],6:[2,4],7:[2,2],8:[2,0],12:[2,6],13:[2,2],14:[1,0],15:[2,2],16:[2,2],17:[2,0],18:[2,0],19:[2,0],20:[2,4],21:[2,0],22:[2,4],23:[2,0],24:[2,0],25:[2,10],26:[2,4],27:[1,0],28:[2,0],30:[2,0],32:[2,0],33:[1,0],34:[2,0],39:[2,0],40:[1,1],41:[1,0],42:[1,2],43:[1,0],44:[2,10]};
function plLabel(n){var p=PLAYERS[n];if(!p)return '';return p[1]===0?p[0]+'+':p[0]===p[1]?String(p[0]):p[0]+' do '+p[1]}
var curPlayers=0;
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

/* wszystkie gry w jednej liście, chronologicznie (od najstarszej do najnowszej); kategorie działają jako filtr */
var btn={};[].forEach.call(sg.querySelectorAll('button[data-n]'),function(b){btn[b.dataset.n]=b});
var ids=Object.keys(btn).map(Number).sort(function(a,b){return a-b});
var catSec=el('section','mh-cat','<div class="mh-h"><h2></h2><p></p></div>'),catRow=el('div','mh-row mh-grid');
ids.forEach(function(n){catRow.appendChild(btn[n])});
catSec.appendChild(catRow);sg.appendChild(catSec);
var sections=[catSec],curCat=-1;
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
var chips=el('div','mh-chips');chips.setAttribute('role','group');chips.setAttribute('aria-label','Filtr kategorii gier');
function chip(label,idx){var c=el('button',null,'');c.type='button';c.textContent=label;c.dataset.c=idx;c.setAttribute('aria-pressed',idx===curCat?'true':'false');
  c.onclick=function(){curCat=(curCat===idx&&idx!==-1)?-1:idx;filter()};chips.appendChild(c)}
chip('Wszystkie',-1);chip('♥ Ulubione',-2);CATS.forEach(function(c,i){chip(c[0],i)});
var favChip=chips.children[1];favChip.hidden=true;
/* „Ilu was jest?": wpisana liczba osób zawęża listę do gier, w które da się zagrać w tylu graczy */
var pb=el('button','mh-pl-btn','👥 Ilu was jest?');pb.type='button';pb.setAttribute('aria-expanded','false');
var pp=el('div','mh-pl-panel','<label for="mhpl">Liczba osób:</label><input type="number" id="mhpl" min="1" max="99" step="1" inputmode="numeric" placeholder="np. 3" aria-label="Ilu was jest"><button type="button" class="mh-pl-clear">Wyczyść</button>');pp.hidden=true;
var plIn=pp.querySelector('input');
pb.onclick=function(){pp.hidden=!pp.hidden;pb.setAttribute('aria-expanded',pp.hidden?'false':'true');if(!pp.hidden)setTimeout(function(){try{plIn.focus()}catch(e){}},0)};
plIn.addEventListener('input',function(){var v=parseInt(plIn.value,10);curPlayers=v>0?Math.min(v,99):0;filter()});
pp.querySelector('.mh-pl-clear').onclick=function(){plIn.value='';curPlayers=0;filter()};
chips.appendChild(pb);
var left=el('div','mh-left');left.appendChild(feat);left.appendChild(chips);left.appendChild(pp);
hero.appendChild(left);hero.appendChild(side);hero.appendChild(find);
sg.insertBefore(recent,catSec);
sg.parentNode.insertBefore(hero,sg);

/* ulubione: serduszko w lewym górnym rogu kafelka (po najechaniu), zapis w przeglądarce */
var KF='dgw-hub-fav',favs=[];
try{favs=JSON.parse(store(KF)||'[]')}catch(e){}
favs=(Array.isArray(favs)?favs:[]).map(String).filter(function(n){return btn[n]});
function isFav(n){return favs.indexOf(String(n))>=0}
function toggleFav(n){n=String(n);favs=isFav(n)?favs.filter(function(x){return x!==n}):favs.concat(n);store(KF,JSON.stringify(favs));paintFav(n);if(isFav(n)){beat(n);filter()}else{snap(n);if(curCat===-2)setTimeout(filter,700);else filter()}}
/* odklikanie: czerwone serce pęka na dwie połówki, które odpadają na boki */
function snap(n){var h=btn[n]&&btn[n].querySelector('.mh-heart');if(!h)return;
  var old=h.querySelector('.mh-break');if(old)old.remove();
  var w=el('span','mh-break','<svg class="l" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg><svg class="r" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>');
  h.classList.remove('pop');h.classList.add('breaking');h.appendChild(w);
  setTimeout(function(){w.remove();h.classList.remove('breaking')},750)}
function beat(n){var h=btn[n]&&btn[n].querySelector('.mh-heart');if(!h)return;h.classList.remove('pop');void h.offsetWidth;h.classList.add('pop');setTimeout(function(){h.classList.remove('pop')},800)}
function paintFav(n){var h=btn[n]&&btn[n].querySelector('.mh-heart');if(!h)return;var on=isFav(n);h.classList.toggle('on',on);h.setAttribute('aria-pressed',on?'true':'false');h.setAttribute('aria-label',(on?'Usuń z ulubionych: ':'Dodaj do ulubionych: ')+nameOf(btn[n]));h.title=on?'Usuń z ulubionych':'Dodaj do ulubionych';
  [].forEach.call(recent.querySelectorAll('button[data-n="'+n+'"] .mh-heart'),function(c){c.classList.toggle('on',on);c.setAttribute('aria-pressed',on?'true':'false');c.setAttribute('aria-label',h.getAttribute('aria-label'));c.title=h.title})}
all.forEach(function(b){
  var pl=PLAYERS[b.dataset.n];if(pl){b.dataset.min=pl[0];b.dataset.max=pl[1];b.title=(b.title?b.title+' · ':'')+'Liczba graczy: '+plLabel(b.dataset.n)}
  var h=el('span','mh-heart','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>');
  h.setAttribute('role','button');h.tabIndex=0;b.appendChild(h);paintFav(b.dataset.n);
  h.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();toggleFav(b.dataset.n)}});
});
/* klik w serduszko nie może otwierać gry – przechwytujemy go na oknie, przed pozostałymi nasłuchiwaczami */
window.addEventListener('click',function(e){
  var h=e.target.closest&&e.target.closest('.mh-heart');if(!h)return;
  e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();toggleFav(h.parentNode.dataset.n);
},true);

/* filtr kategorii + wyszukiwarka */
function inPl(b){var p=PLAYERS[b.dataset.n];return !curPlayers||!p||(curPlayers>=p[0]&&(p[1]===0||curPlayers<=p[1]))}
function inCat(b){return curCat===-1||(curCat===-2?isFav(b.dataset.n):CATS[curCat][1].indexOf(+b.dataset.n)>=0)}
function catName(){return curCat===-2?'Ulubione':CATS[curCat][0]}
function plGames(n){var m=n%10,c=n%100;return n===1?'gra':(m>=2&&m<=4&&(c<12||c>14))?'gry':'gier'}
function filter(){
  favChip.hidden=!favs.length;if(curCat===-2&&!favs.length)curCat=-1;
  var q=document.getElementById('mhq').value.trim().toLowerCase(),shown=0;
  all.forEach(function(b){var hide=!inCat(b)||!inPl(b)||(!!q&&nameOf(b).toLowerCase().indexOf(q)<0);b.classList.toggle('mh-hide',hide);if(!hide)shown++});
  [].forEach.call(chips.children,function(c){c.setAttribute('aria-pressed',+c.dataset.c===curCat?'true':'false')});
  var h=catSec.querySelector('h2'),p=catSec.querySelector('p');
  h.textContent=curCat===-1?'Wszystkie gry':catName();
  p.textContent=shown+' '+plGames(shown)+(curPlayers?' dla '+curPlayers+' '+(curPlayers===1?'osoby':'osób'):'')+' · od najstarszej do najnowszej';
  pb.classList.toggle('on',curPlayers>0);pb.textContent=curPlayers>0?'👥 Ilu was jest: '+curPlayers:'👥 Ilu was jest?';
  catSec.classList.toggle('mh-hide',!shown);
  var em=document.getElementById('mhempty');
  if(!shown){if(!em){em=el('p','mh-empty');em.id='mhempty';em.setAttribute('role','status');sg.appendChild(em)}
    em.textContent=q?'Nie znaleziono gry „'+document.getElementById('mhq').value.trim()+'”'+(curCat===-1?'.':' w kategorii '+catName()+'.'):(curPlayers?'Brak gier dla '+curPlayers+' '+(curPlayers===1?'osoby':'osób')+(curCat===-1?'.':' w tej kategorii.'):curCat===-2?'Nie masz jeszcze ulubionych gier.':'Brak gier w tej kategorii.')}
  else if(em)em.remove();
}
document.getElementById('mhq').addEventListener('input',filter);
filter();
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
  var row=el('div','mh-row');recent.appendChild(row);
  list.forEach(function(n){var b=btn[n],m=b.cloneNode(true);   /* pełna kopia kafelka ze wszystkimi elementami */
    m.classList.remove('on','mh-hide','random-pick-active');
    ['onclick','id','role','aria-selected'].forEach(function(a){m.removeAttribute(a)});
    m.type='button';
    var br=m.querySelector('.mh-break');if(br)br.remove();
    var h=m.querySelector('.mh-heart');
    if(h){h.classList.remove('pop','breaking');h.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();toggleFav(n)}})}
    var secs=window.PLAYTIME?window.PLAYTIME.seconds(n):0;
    if(secs>0){var mt=el('span','mh-mt');mt.textContent='⏱ '+window.PLAYTIME.fmt(secs);m.appendChild(mt)}
    m.onclick=function(e){e.stopPropagation();b.click()};
    row.appendChild(m)});
}
/* inne skrypty mogą dodać coś do kafelków później – wtedy odśwież kopie */
var recentTimer;
new MutationObserver(function(){clearTimeout(recentTimer);recentTimer=setTimeout(drawRecent,100)}).observe(catRow,{childList:true,subtree:true,characterData:true});
window.addEventListener('load',drawRecent);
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
