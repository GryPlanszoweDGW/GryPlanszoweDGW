/* >>>>>>>>>> imperia-commanders.js <<<<<<<<<< */
/* ==========================================================
   Imperia – DOWÓDCY (bohaterowie)
   Każda nacja ma 3 własnych, historycznych dowódców (np. Wikingowie: Ragnar Lodbrok, Iwar Bez Kości,
   Bjorn Żelaznoboki). Dowódcę zatrudniasz za złoto i przydzielasz do wojownika, łucznika lub kawalerzysty, który stoi
   w Twoim mieście (przycisk „⚜ Dowódcy” w nagłówku). Każdy dowódca daje:
   • BONUSY OSOBISTE – jednostce, którą dowodzi (atak, obrona, HP, obrażenia, ruch, zasięg),
   • AURĘ – sojusznikom w promieniu 2 pól w bitwie (+atak / +obrona),
   • BONUS KRÓLESTWA – dopóki żyje: dochód, zasięg widzenia, łupy, obrona w oblężeniu, zasadzka itd.
   Dowódca ginie razem z jednostką. Ponowne zatrudnienie jest droższe (+50% za każdy poprzedni raz).
   AI też zatrudnia dowódców (max 2).
   Portrety: pliki img/dowodcy/*.jpg (mapa PORT poniżej – dopisz kolejne dla innych nacji).
   Nie zmienia imperia-lib1.js – podpina się pod skB(), ustat(), draw(), fzDraw(), fzHud(), render(), runAI().
   Dane w stanie gry: jednostka.cm (id dowódcy), gracz.cm = {id: ile razy zatrudniony}.
   ========================================================== */
(function(){
'use strict';

/* ---------- dane dowódców ---------- */
/* self: bonusy osobiste (atk, def, hp, dmg, mov, rng) · aura: sojusznicy ≤2 pola (atk, def) · glob: bonus królestwa (klucze jak w skB) */
var CM = [
 /* 0 Polanie */ [
  {id:'pl-bol', n:'Bolesław Chrobry', t:'Pierwszy Król Polski', ic:'👑', cost:70, self:{atk:1,dmg:1,hp:2}, aura:{atk:1}, glob:{loot:1},
   lore:'Zjednoczył ziemie Piastów i sięgnął po Kijów. Jego wojowie walczą o łupy i chwałę.'},
  {id:'pl-zaw', n:'Zawisza Czarny', t:'Rycerz bez skazy', ic:'🛡️', cost:65, self:{def:1,hp:4}, aura:{def:1}, glob:{fort:1},
   lore:'Wzór rycerskiej cnoty spod Grunwaldu. Gdzie stoi Zawisza, tam linia się nie ugnie.'},
  {id:'pl-sob', n:'Jan III Sobieski', t:'Lew Lechistanu', ic:'🐎', cost:75, self:{atk:2,mov:1,hp:1}, aura:{atk:1}, glob:{amb:1},
   lore:'Zwycięzca spod Wiednia. Husarska szarża w pierwszej chwili bitwy jest nie do zatrzymania.'}
 ],
 /* 1 Wikingowie */ [
  {id:'vk-rag', n:'Ragnar Lodbrok', t:'Legendarny jarl', ic:'🪓', cost:70, self:{atk:1,dmg:1,hp:2}, aura:{atk:1}, glob:{loot:1},
   lore:'Postrach wybrzeży Europy. Z każdego najazdu wraca z pełnymi łodziami łupów.'},
  {id:'vk-iwa', n:'Iwar Bez Kości', t:'Przebiegły taktyk', ic:'🐍', cost:70, self:{def:1,hp:3,mov:1}, aura:{def:1}, glob:{amb:1},
   lore:'Nie chodził, a dowodził niesiony na tarczy – i pokonał całe królestwa sprytem. Uderza tam, gdzie wróg się nie spodziewa.'},
  {id:'vk-bjo', n:'Bjorn Żelaznoboki', t:'Żeglarz i zdobywca', ic:'⛵', cost:70, self:{atk:1,mov:1,hp:2}, aura:{atk:1}, glob:{vis:1,inc:1},
   lore:'Dotarł aż na Morze Śródziemne. Zwiad i handel to jego żywioł.'}
 ],
 /* 2 Rzymianie */ [
  {id:'rz-cez', n:'Juliusz Cezar', t:'Dyktator Rzymu', ic:'🏛️', cost:80, self:{atk:1,hp:2}, aura:{atk:1}, glob:{vis:1,disc:1},
   lore:'Przyszedł, zobaczył, zwyciężył. Jego legiony są dobrze zaopatrzone i świetnie poinformowane.'},
  {id:'rz-sci', n:'Scypion Afrykański', t:'Pogromca Hannibala', ic:'🦅', cost:70, self:{atk:1,dmg:1,mov:1}, aura:{atk:1}, glob:{amb:1},
   lore:'Pod Zamą pokonał Hannibala manewrem, którego nikt się nie spodziewał.'},
  {id:'rz-fab', n:'Fabiusz Kunktator', t:'Tarcza Rzymu', ic:'🐢', cost:65, self:{def:1,hp:4}, aura:{def:1}, glob:{fort:1,wall:1},
   lore:'Zwlekał i wyczerpywał wroga, aż ten sam się załamał. Twierdze pod jego opieką są nie do zdobycia.'}
 ],
 /* 3 Mongołowie */ [
  {id:'mg-cze', n:'Czyngis-chan', t:'Władca Stepów', ic:'🐺', cost:80, self:{atk:1,dmg:1,hp:2}, aura:{atk:1}, glob:{loot:1,inc:1},
   lore:'Zjednoczył plemiona i podbił pół świata. Pokonane ziemie płacą daninę.'},
  {id:'mg-sub', n:'Subutaj', t:'Wielki strateg', ic:'🧭', cost:75, self:{atk:1,mov:1,rng:1}, aura:{atk:1}, glob:{vis:1,amb:1},
   lore:'Planował kampanie na tysiące kilometrów. Jego zwiadowcy wiedzą o wrogu więcej niż on sam.'},
  {id:'mg-dze', n:'Dżebe „Strzała”', t:'Mistrz jazdy łuczniczej', ic:'🏹', cost:70, self:{atk:1,mov:1,rng:1}, aura:{atk:1}, glob:{bmov:1},
   lore:'Jeden strzał zabił konia samego chana – i zyskał przydomek. Jego jeźdźcy są wszędzie naraz.'}
 ],
 /* 4 Egipcjanie */ [
  {id:'eg-ram', n:'Ramzes II', t:'Faraon-Budowniczy', ic:'☀️', cost:75, self:{atk:1,def:1,hp:2}, aura:{def:1}, glob:{loot:1,inc:1},
   lore:'Bohater spod Kadesz i największy budowniczy Egiptu. Świątynie i łupy napełniają skarbiec.'},
  {id:'eg-tot', n:'Totmes III', t:'Napoleon starożytności', ic:'🦂', cost:70, self:{atk:1,rng:1,hp:1}, aura:{atk:1}, glob:{vis:1,amb:1},
   lore:'Siedemnaście kampanii, ani jednej przegranej. Zaskakuje wroga, zanim ten zdąży się rozstawić.'},
  {id:'eg-ahm', n:'Ahmose I', t:'Wyzwoliciel', ic:'🏺', cost:65, self:{def:1,hp:4}, aura:{def:1}, glob:{fort:1},
   lore:'Wypędził Hyksosów i zjednoczył kraj. Wojsko pod jego sztandarem broni się do ostatniego.'}
 ],
 /* 5 Inkowie */ [
  {id:'ik-pac', n:'Pachacuti', t:'Przebudziciel Świata', ic:'🏔️', cost:80, self:{atk:1,hp:2}, aura:{atk:1}, glob:{inc:2},
   lore:'Z małego miasta Cuzco zbudował Imperium Czterech Stron Świata. Drogi i spichlerze pracują na skarbiec.'},
  {id:'ik-rum', n:'Rumiñawi', t:'Obrońca Andów', ic:'🗿', cost:65, self:{def:1,hp:4}, aura:{def:1}, glob:{fort:1,wall:1},
   lore:'„Kamienne Oko” – stawiał opór najeźdźcom w górskich przełęczach i twierdzach.'},
  {id:'ik-tup', n:'Túpac Yupanqui', t:'Odkrywca i zdobywca', ic:'🦙', cost:70, self:{atk:1,mov:1,hp:2}, aura:{def:1}, glob:{vis:1,inc:1},
   lore:'Poprowadził Inków aż po wybrzeża Pacyfiku i dalej. Zwiad i daniny ze zdobytych krain.'}
 ]
];
var BY = {};
CM.forEach(function(l, ni){ l.forEach(function(d){ d.ni = ni; BY[d.id] = d; }); });

var L_SELF = {atk:'atak', def:'obrona', hp:'HP', dmg:'obrażenia', mov:'ruch w bitwie', rng:'zasięg (łucznik)'};
var L_AURA = {atk:'atak', def:'obrona'};
var L_GLOB = {loot:'złota za każdą zabitą jednostkę wroga', inc:'złota na turę', vis:'do zasięgu widzenia', fort:'do obrony, gdy się bronisz',
  amb:'do ataku w 1. turze bitwy (gdy atakujesz)', bmov:'do ruchu jednostek w bitwie', disc:'taniej wszystkie jednostki', wall:'osłony murów miast'};
function plus(o, L){ return Object.keys(o).map(function(k){ var v = o[k]; if (L === L_SELF && k === 'hp') v *= HP_PT; else if (L === L_SELF && k === 'dmg') v *= DMG_PT; return '+' + v + ' ' + L[k]; }).join(', '); }
function short(d){
  var a = [];
  a.push(plus(d.self, L_SELF));
  a.push('aura 2 pól: ' + plus(d.aura, L_AURA));
  return a.join(' · ');
}

/* ---------- stan ---------- */
var cmVer = 0, cache = {S: null, k: '', m: {}};
function myIdx(){ try { return meIdx(); } catch (e) { return -1; } }
function units(pi){
  if (!S || !S.units) return [];
  var k = S.nid + '|' + S.units.length + '|' + cmVer;
  if (cache.S !== S || cache.k !== k) cache = {S: S, k: k, m: {}};
  if (cache.m[pi]) return cache.m[pi];
  var out = []; S.units.forEach(function(u){ if (u.cm && u.o === pi && BY[u.cm]) out.push(u); });
  return cache.m[pi] = out;
}
function glob(pi, key){ var t = 0; units(pi).forEach(function(u){ var v = BY[u.cm].glob[key]; if (v) t += v; }); return t; }
function aliveUnit(pi, id){ var l = units(pi); for (var i = 0; i < l.length; i++) if (l[i].cm === id) return l[i]; return null; }
function costOf(pl, d){ return Math.round(d.cost * (1 + .5 * ((pl.cm && pl.cm[d.id]) || 0))); }
function cityAt(u){ return S.cities.find(function(c){ return c.q === u.q && c.r === u.r; }); }
function eligible(pi){
  return S.units.filter(function(u){ var c = cityAt(u); return u.o === pi && (u.k === 'W' || u.k === 'A' || u.k === 'K') && !u.cm && c && c.o === pi; });
}
function hire(pi, id, uid, byAI){
  var d = BY[id], pl = S.pl[pi]; if (!d || !pl || d.ni !== pl.ni) return false;
  var u = S.units.find(function(x){ return x.id === uid; });
  if (!u || u.o !== pi || u.cm || (u.k !== 'W' && u.k !== 'A' && u.k !== 'K')) return false;
  if (aliveUnit(pi, id)) return false;
  var cost = costOf(pl, d); if ((pl.g || 0) < cost) return false;
  pl.g -= cost; u.cm = id; pl.cm = pl.cm || {}; pl.cm[id] = (pl.cm[id] || 0) + 1; cmVer++;
  if (!byAI){ try { sfx('build'); } catch (e) {} try { save(); } catch (e) {} }
  return true;
}

/* ---------- podpięcie: bonusy królestwa przez skB() ---------- */
var _skB = window.skB;
if (typeof _skB === 'function'){
  window.skB = function(pi, key){
    var v = _skB.apply(this, arguments);
    try { v += glob(pi, key); } catch (e) {}
    return v;
  };
}

/* ---------- podpięcie: bonusy w bitwie przez ustat() ---------- */
var BTC = (typeof WeakMap === 'function') ? new WeakMap() : null;
function btList(Bt){
  var c = BTC && BTC.get(Bt);
  if (c && c.ver === Bt.ver && c.len === Bt.units.length) return c.l;
  var l = [];
  Bt.units.forEach(function(x){
    var g = S.units.find(function(y){ return y.id === x.gid; });
    if (g && g.cm && BY[g.cm]) l.push({u: x, d: BY[g.cm]});
  });
  if (BTC) BTC.set(Bt, {ver: Bt.ver, len: Bt.units.length, l: l});
  return l;
}
var _ustat = window.ustat;
if (typeof _ustat === 'function'){
  window.ustat = function(Bt, u){
    var st = _ustat.apply(this, arguments);
    try {
      var l = btList(Bt); if (!l.length) return st;
      var cl = (typeof FZ !== 'undefined' && FZ && FZ.battle === Bt && FZ.cells) ? FZ.cells : null, me = cl && cl[u.cell], ad = {atk: 0, def: 0};
      l.forEach(function(e){
        if (e.u.side !== u.side) return;
        if (e.u.id === u.id){
          var s = e.d.self;
          if (s.atk) st.atk += s.atk; if (s.def) st.def += s.def; if (s.hp) st.hp += s.hp * HP_PT; if (s.dmg) st.db += s.dmg * DMG_PT;
          if (s.mov) st.mov += s.mov; if (s.rng && u.k === 'A') st.rng += s.rng;
        } else if (cl && me && cl[e.u.cell] && hd(cl[e.u.cell], me) <= 2){
          if (e.d.aura.atk) ad.atk += e.d.aura.atk; if (e.d.aura.def) ad.def += e.d.aura.def;
        }
      });
      st.atk += Math.min(2, ad.atk); st.def += Math.min(2, ad.def);
    } catch (e) {}
    return st;
  };
}

/* ---------- portrety dowódców ---------- */
/* zdjęcia: pliki w img/dowodcy/ (kwadraty 256×256). Dowódcy bez zdjęcia dostają złote kółko z ikoną. */
var PORT = {'ik-pac': 'img/dowodcy/ik-pac.jpg', 'ik-rum': 'img/dowodcy/ik-rum.jpg', 'ik-tup': 'img/dowodcy/ik-tup.jpg', 'rz-cez': 'img/dowodcy/rz-cez.jpg', 'rz-sci': 'img/dowodcy/rz-sci.jpg', 'rz-fab': 'img/dowodcy/rz-fab.jpg', 'eg-ram': 'img/dowodcy/eg-ram.jpg', 'eg-tot': 'img/dowodcy/eg-tot.jpg', 'eg-ahm': 'img/dowodcy/eg-ahm.jpg', 'mg-cze': 'img/dowodcy/mg-cze.jpg', 'mg-sub': 'img/dowodcy/mg-sub.jpg', 'mg-dze': 'img/dowodcy/mg-dze.jpg', 'pl-bol': 'img/dowodcy/pl-bol.jpg', 'pl-zaw': 'img/dowodcy/pl-zaw.jpg', 'pl-sob': 'img/dowodcy/pl-sob.jpg', 'vk-rag': 'img/dowodcy/vk-rag.jpg', 'vk-iwa': 'img/dowodcy/vk-iwa.jpg', 'vk-bjo': 'img/dowodcy/vk-bjo.jpg'};
var IMG = {};
function portrait(id){
  var f = PORT[id]; if (!f) return null;
  var o = IMG[id];
  if (!o){
    o = IMG[id] = {img: new Image(), ok: false};
    o.img.onload = function(){ o.ok = true; try { if (S && S.pl) draw(vision(meIdx())); } catch (e) {} try { if (FZ && FZ.bg) fzSched(); } catch (e) {} };
    o.img.src = f;
  }
  return o.ok ? o.img : null;
}
function preload(){ Object.keys(PORT).forEach(portrait); }
preload();

/* okrągły znaczek z twarzą dowódcy (mapa i bitwa) */
function badge(g, x, y, r, d){
  var im = d ? portrait(d.id) : null;
  g.save();
  g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = r * .5; g.shadowOffsetY = r * .15;
  g.beginPath(); g.arc(x, y, r + r * .2, 0, 7); g.fillStyle = '#3a2a10'; g.fill();
  g.shadowColor = 'transparent';
  /* cienka złota obręcz: zewnętrzny rozmiar znaczka bez zmian, ale zdjęcie zajmuje więcej miejsca */
  var R = r * 1.1, w = Math.max(1.2, r * .1), ri = R - w;
  g.beginPath(); g.arc(x, y, R, 0, 7); g.fillStyle = '#f0cc83'; g.fill();
  if (im){
    g.save(); g.beginPath(); g.arc(x, y, ri, 0, 7); g.clip();
    g.drawImage(im, x - ri, y - ri, ri * 2, ri * 2); g.restore();
  } else {
    g.font = Math.round(r * 1.25) + 'px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#3a2a10'; g.fillText(d ? d.ic : '⚜', x, y + r * .06);
  }
  g.beginPath(); g.arc(x, y, R - w / 2, 0, 7); g.lineWidth = w; g.strokeStyle = '#f0cc83'; g.stroke();
  g.beginPath(); g.arc(x, y, r + r * .2, 0, 7); g.lineWidth = Math.max(1, r * .12); g.strokeStyle = '#3a2a10'; g.stroke();
  g.restore();
}
/* Znaczki dowódców rysujemy na osobnej nakładce NAD shaderem wody (imperia-fx.js) – inaczej woda je zasłaniała. */
var LV = null, cmc = null, cmg = null;
function ensureCmOv(){
  if (cmc) return;
  var st = document.createElement('style');
  st.textContent = '#icmd{position:fixed;z-index:4;pointer-events:none;display:none}';
  document.head.appendChild(st);
  cmc = document.createElement('canvas'); cmc.id = 'icmd'; cmc.setAttribute('aria-hidden', 'true');
  document.body.appendChild(cmc); cmg = cmc.getContext('2d');
}
function cmFrame(){
  requestAnimationFrame(cmFrame);
  try {
    var wrap = document.getElementById('wrap'), game = document.getElementById('game'), map = document.getElementById('cv');
    var on = typeof S !== 'undefined' && S && S.units && wrap && game && map && game.style.display !== 'none' && !document.hidden &&
      !(typeof FZ !== 'undefined' && FZ) && typeof boardW !== 'undefined' && boardW &&
      S.units.some(function(u){ return u.cm && BY[u.cm]; });
    if (!on){ if (cmc && cmc.style.display !== 'none') cmc.style.display = 'none'; return; }
    ensureCmOv();
    var rc = frameRect(wrap), cr = frameRect(map);
    if (rc.width < 10 || rc.height < 10){ cmc.style.display = 'none'; return; }
    var dpr = Math.min(2, window.devicePixelRatio || 1), cw = Math.round(rc.width * dpr), ch = Math.round(rc.height * dpr);
    if (cmc.width !== cw || cmc.height !== ch){ cmc.width = cw; cmc.height = ch; }
    if (cmc.style.display !== 'block') cmc.style.display = 'block';
    placeBox(cmc, rc.left, rc.top, rc.width, rc.height);
    var g = cmg, z = (typeof zoom !== 'undefined' ? zoom : 1);
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cmc.width, cmc.height);
    g.setTransform(dpr * z, 0, 0, dpr * z, dpr * (cr.left - rc.left), dpr * (cr.top - rc.top));
    S.units.forEach(function(u){
      if (!u.cm || !BY[u.cm]) return;
      if (LV && !LV[u.r * S.w + u.q]) return;
      var host = u;
      if (u.emb){      /* dowódca na statku: podąża za animacją floty, a nie skacze od razu na nowe pole */
        var fl = S.units.find(function(x){ return x.id === u.emb; });
        if (fl) host = fl;
      }
      var p = unitPos(host);       /* unitPos uwzględnia animację ruchu – portret jedzie razem z jednostką/flotą */
      badge(g, p[0] + 12, p[1] - 14, 9, BY[u.cm]);
    });
  } catch (e) {}
}
requestAnimationFrame(cmFrame);
var _draw = window.draw;
if (typeof _draw === 'function'){
  var wd = function(V){
    var r = _draw.apply(this, arguments);
    LV = V;
    return r;
  };
  wd.__ifx = true; wd.__fog = true;
  window.draw = wd;
}
var _fzDraw = window.fzDraw;
if (typeof _fzDraw === 'function'){
  window.fzDraw = function(){
    var r = _fzDraw.apply(this, arguments);
    try {
      var Bt = FZ && FZ.battle;
      if (Bt && FZ.bg){
        var l = btList(Bt); if (l.length){
          var g = document.getElementById('fzc').getContext('2d'), s = FZ.s;
          g.save(); g.setTransform(FZ.dpr, 0, 0, FZ.dpr, 0, 0);
          var now = performance.now(), vis = (typeof vUn === 'function') ? vUn(Bt) : Bt.units;
          l.forEach(function(e){
            if (vis.indexOf(e.u) < 0 || !FZ.cells[e.u.cell]) return;
            var p = upos(e.u, now);   /* pozycja z animacją ruchu / ataku */
            badge(g, p[0] + s * .78, p[1] - s * .78, Math.max(9, s * .72), e.d);
          });
          g.restore();
        }
      }
    } catch (e) {}
    return r;
  };
}
var _fzHud = window.fzHud;
if (typeof _fzHud === 'function'){
  window.fzHud = function(){
    var r = _fzHud.apply(this, arguments);
    try {
      var Bt = FZ && FZ.battle;
      if (Bt){
        var l = btList(Bt);
        if (l.length){
          var h = '<div class="bp-sec">⚜ Dowódcy</div>' + l.map(function(e){
            var col = Bt.col[e.u.side];
            return '<div class="sd cmhud" style="border-left-color:' + col + '">' + face(e.d, 38) + '<div><b>' + esc(e.d.n) + '</b><br><small>' + esc(short(e.d)) + '</small></div></div>';
          }).join('');
          (document.getElementById('bpx') || document.getElementById('fzhud')).insertAdjacentHTML('beforeend', h);
        }
      }
    } catch (e) {}
    return r;
  };
}
/* informacja o dowódcy przy zaznaczonej jednostce */
var _render = window.render;
if (typeof _render === 'function'){
  window.render = function(){
    try { if (S && S.inf && S.pl) S.pl.forEach(function(p){ if ((p.g || 0) < 90000) p.g = 99999; }); } catch (e) {}   /* tryb nieskończonego złota */
    var r = _render.apply(this, arguments);
    try {
      if (sel && sel.k === 'u' && S){
        var u = S.units.find(function(x){ return x.id === sel.id; });
        if (u && u.cm && BY[u.cm]){
          var d = BY[u.cm], side = document.getElementById('side');
          if (side) side.insertAdjacentHTML('afterbegin', '<div class="sd cmhud" style="border-left:4px solid #f0cc83;padding:7px 9px;margin-bottom:8px;border-radius:10px;background:rgba(240,204,131,.08)">' + face(d, 44) + '<div><b>' + esc(d.n) + '</b> <small>(' + esc(d.t) + ')</small><br><small>' + esc(short(d)) + '</small></div></div>');
        }
      }
    } catch (e) {}
    return r;
  };
}

/* ---------- AI: zatrudnia dowódców (max 2) ---------- */
function aiHire(pi){
  var pl = S.pl[pi]; if (!pl || !pl.ai || !CM[pl.ni]) return;
  if (units(pi).length >= 2 || S.round < 3 || Math.random() < .5) return;
  var el = eligible(pi); if (!el.length) return;
  var opts = CM[pl.ni].filter(function(d){ return !aliveUnit(pi, d.id) && (pl.g || 0) >= costOf(pl, d) + 25; });
  if (!opts.length) return;
  var d = opts[Math.floor(Math.random() * opts.length)], u = el[Math.floor(Math.random() * el.length)];
  hire(pi, d.id, u.id, true);
}
var _runAI = window.runAI;
if (typeof _runAI === 'function'){
  window.runAI = function(){
    try { if (S && S.pl[S.turn] && S.pl[S.turn].ai) aiHire(S.turn); } catch (e) {}
    return _runAI.apply(this, arguments);
  };
}

/* ---------- interfejs: przycisk + okno ---------- */
function face(d, px){
  var f = PORT[d.id];
  return '<span class="cmface" style="width:' + px + 'px;height:' + px + 'px;flex:0 0 ' + px + 'px">' +
    (f ? '<img src="' + f + '" alt="' + esc(d.n) + '" draggable="false">' : '<i>' + d.ic + '</i>') + '</span>';
}
var st = document.createElement('style');
st.textContent = [
  '#cmBtn{position:relative}',
  '#cmOv{position:fixed;inset:0;z-index:60;background:radial-gradient(ellipse at 50% 0,rgba(40,30,12,.55),rgba(4,8,14,.88));backdrop-filter:blur(3px);display:none;overflow:auto;padding:16px;-webkit-overflow-scrolling:touch}',
  '#cmOv.on{display:block}',
  '#cmBox{max-width:900px;margin:0 auto;background:linear-gradient(180deg,#1b2a42,#121d30);border:1px solid rgba(240,204,131,.35);border-radius:20px;padding:20px 20px 22px;box-shadow:0 30px 80px rgba(0,0,0,.6),inset 0 1px 0 rgba(255,255,255,.06);color:var(--fg,#e8edf5);animation:cmIn .25s ease-out}',
  '@keyframes cmIn{from{opacity:0;transform:translateY(12px) scale(.98)}to{opacity:1;transform:none}}',
  '#cmBox .cmtop{display:flex;align-items:center;gap:12px;justify-content:space-between;flex-wrap:wrap;padding-bottom:12px;border-bottom:1px solid rgba(240,204,131,.2)}',
  '#cmBox h2{margin:0;font-size:22px;letter-spacing:.3px;color:#f6dfa6;text-shadow:0 2px 10px rgba(240,204,131,.25)}',
  '#cmBox .cmgold{display:inline-flex;align-items:center;gap:6px;padding:7px 13px;border-radius:999px;background:rgba(240,204,131,.12);border:1px solid rgba(240,204,131,.45);color:#f6dfa6;font-weight:800;font-size:14px}',
  '#cmBox .cmtr{display:flex;align-items:center;gap:10px}',
  '#cmBox .cmsub{color:var(--muted,#9aa9bd);font-size:12.5px;line-height:1.55;margin:12px 0 4px}',
  '#cmBox .cmgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:14px;margin-top:14px}',
  '.cmc{position:relative;display:flex;flex-direction:column;border-radius:16px;overflow:hidden;background:linear-gradient(180deg,rgba(14,24,40,.85),rgba(8,15,27,.92));border:1px solid rgba(164,184,211,.18);transition:transform .2s,border-color .2s,box-shadow .2s}',
  '.cmc:hover{transform:translateY(-3px);border-color:rgba(240,204,131,.55);box-shadow:0 12px 30px rgba(0,0,0,.45)}',
  '.cmc.al{border-color:rgba(240,204,131,.85);box-shadow:0 0 0 1px rgba(240,204,131,.4),0 0 28px rgba(240,204,131,.18)}',
  '.cmc .cmpt{position:relative;height:190px;background:#0b1320;overflow:hidden}',
  '.cmc .cmpt img{width:100%;height:100%;object-fit:cover;object-position:50% 25%;display:block;transition:transform .5s}',
  '.cmc:hover .cmpt img{transform:scale(1.06)}',
  '.cmc .cmpt .cmem{width:100%;height:100%;display:flex;align-items:center;justify-content:center;font-size:76px;background:radial-gradient(circle at 35% 30%,#f6dfa6,#b9873e)}',
  '.cmc .cmpt::after{content:\"\";position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,0) 45%,rgba(10,16,28,.95) 100%);pointer-events:none}',
  '.cmc .cmnm{position:absolute;left:14px;right:14px;bottom:10px;z-index:1}',
  '.cmc h3{margin:0;font-size:18px;color:#f6dfa6;text-shadow:0 2px 8px #000}',
  '.cmc .cmt{font-size:12px;color:#d3c19a;text-shadow:0 1px 6px #000}',
  '.cmc .cmflag{position:absolute;right:10px;top:10px;z-index:2;padding:4px 10px;border-radius:999px;font-size:11.5px;font-weight:800;background:rgba(240,204,131,.95);color:#3a2a10;box-shadow:0 2px 10px rgba(0,0,0,.5)}',
  '.cmc .cmbd{padding:12px 14px 14px;display:flex;flex-direction:column;gap:9px;flex:1}',
  '.cmc .cml{font-size:12.2px;color:#b9c6d6;line-height:1.5;font-style:italic}',
  '.cmc .cmch{display:flex;flex-wrap:wrap;gap:6px;align-items:center}',
  '.cmc .cmch small{flex:0 0 100%;font-size:10.5px;letter-spacing:.8px;text-transform:uppercase;color:#8396ad;margin-top:2px}',
  '.cmc .chip{padding:3px 9px;border-radius:999px;font-size:11.8px;font-weight:700;background:rgba(240,204,131,.12);border:1px solid rgba(240,204,131,.3);color:#f0cc83}',
  '.cmc .chip.au{background:rgba(125,190,255,.12);border-color:rgba(125,190,255,.35);color:#a9d4ff}',
  '.cmc .chip.kr{background:rgba(125,220,160,.12);border-color:rgba(125,220,160,.35);color:#9fe8b8}',
  '.cmc .cmact{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:auto;padding-top:4px}',
  '.cmc select{padding:8px 9px;max-width:100%;flex:1 1 140px;font-size:12.5px}',
  '.cmc .cmact button{flex:1 1 auto}',
  '.cmc .cmst{font-size:12.5px;color:#f0cc83;font-weight:700;margin-top:auto}',
  '.cmc .cmhint{font-size:12px;color:#9aa9bd}',
  '.cmface{display:inline-block;border-radius:50%;overflow:hidden;border:2px solid #f0cc83;box-shadow:0 0 0 2px #3a2a10,0 3px 8px rgba(0,0,0,.5);background:#b9873e;vertical-align:middle}',
  '.cmface img{width:100%;height:100%;object-fit:cover;display:block}',
  '.cmface i{display:flex;width:100%;height:100%;align-items:center;justify-content:center;font-style:normal;font-size:60%}',
  '.cmhud{display:flex;gap:9px;align-items:center}',
  '@media(max-width:520px){#cmBox{padding:14px}.cmc .cmpt{height:170px}#cmBox h2{font-size:18px}}'
].join('\n');
document.head.appendChild(st);

var ov = document.createElement('div'); ov.id = 'cmOv';
ov.innerHTML = '<div id="cmBox"></div>';
document.body.appendChild(ov);
var box = ov.firstChild, selMap = {}, lastHtml = '';

function cmShow(){
  try { return !!(S && S.pl && !spec && myIdx() >= 0 && getComputedStyle(document.getElementById('game')).display !== 'none'); } catch (e) { return false; }
}
function panelHtml(){
  var mi = myIdx(), pl = S.pl[mi], ni = pl.ni, list = CM[ni] || [], mine = mineTurn(), el = eligible(mi);
  var h = '<div class="cmtop"><h2>⚜ Dowódcy – ' + esc(N[ni].n) + '</h2><div class="cmtr"><span class="cmgold">💰 ' + (pl.g || 0) + '</span><button type="button" data-cm="close">✕ Zamknij</button></div></div>';
  h += '<div class="cmsub">Zatrudnij dowódcę i przydziel go do wojownika, łucznika lub kawalerzysty stojącego w Twoim mieście. Jego twarz pojawi się przy jednostce na mapie i w bitwie. Dowódca wzmacnia swoją jednostkę, daje aurę sojusznikom (promień 2 pól) oraz bonus całemu królestwu, dopóki żyje. Gdy jednostka zginie, dowódca też – ponowne zatrudnienie kosztuje o 50% więcej za każdy poprzedni raz. Zatrudniać możesz tylko w swojej turze.</div>';
  h += '<div class="cmgrid">';
  function chips(o, L, cls){ return Object.keys(o).map(function(k){ return '<span class="chip ' + cls + '">+' + o[k] + ' ' + esc(L[k]) + '</span>'; }).join(''); }
  list.forEach(function(d){
    var au = aliveUnit(mi, d.id), cost = costOf(pl, d), can = mine && !au && el.length && (pl.g || 0) >= cost;
    var f = PORT[d.id];
    h += '<div class="cmc' + (au ? ' al' : '') + '"><div class="cmpt">' + (f ? '<img src="' + f + '" alt="' + esc(d.n) + '" draggable="false">' : '<div class="cmem">' + d.ic + '</div>') +
      (au ? '<span class="cmflag">✔ W ARMII</span>' : '') +
      '<div class="cmnm"><h3>' + esc(d.n) + '</h3><div class="cmt">' + esc(d.t) + '</div></div></div>' +
      '<div class="cmbd"><div class="cml">' + esc(d.lore) + '</div>' +
      '<div class="cmch"><small>Dowódca</small>' + chips(d.self, L_SELF, '') + '</div>' +
      '<div class="cmch"><small>Aura – sojusznicy w bitwie (2 pola)</small>' + chips(d.aura, L_AURA, 'au') + '</div>' +
      '<div class="cmch"><small>Bonus królestwa</small>' + chips(d.glob, L_GLOB, 'kr') + '</div>';
    if (au){
      var c = cityAt(au);
      h += '<div class="cmst">' + esc(UN[au.k]) + ' · pole ' + au.q + ',' + au.r + (c ? ' (' + esc(c.nm || 'miasto') + ')' : '') + '</div>';
    } else {
      var opts = el.map(function(u){ var c = cityAt(u); return '<option value="' + u.id + '"' + (String(selMap[d.id]) === String(u.id) ? ' selected' : '') + '>' + esc(UN[u.k]) + ' · ' + esc(c && c.nm || 'miasto') + ' (' + u.q + ',' + u.r + ')</option>'; }).join('');
      h += '<div class="cmact">' + (el.length ? '<select data-cmsel="' + d.id + '">' + opts + '</select>' : '') +
        '<button type="button" class="p" data-cmhire="' + d.id + '" ' + (can ? '' : 'disabled') + '>Zatrudnij – ' + cost + ' 💰</button></div>';
      var why = !mine ? 'Poczekaj na swoją turę.' : !el.length ? 'Potrzebujesz wojownika, łucznika lub kawalerzysty bez dowódcy, stojącego w Twoim mieście.' : (pl.g || 0) < cost ? 'Za mało złota.' : '';
      if (why) h += '<div class="cmhint">' + why + '</div>';
    }
    h += '</div></div>';
  });
  return h + '</div>';
}
function paintPanel(force){
  if (!ov.classList.contains('on')) return;
  if (!cmShow()){ ov.classList.remove('on'); return; }
  var a = document.activeElement; if (!force && a && box.contains(a) && a.tagName === 'SELECT') return;
  var h = panelHtml(); if (h === lastHtml && !force) return; lastHtml = h;
  var sc = ov.scrollTop; box.innerHTML = h; ov.scrollTop = sc;
}
box.addEventListener('change', function(e){ var s = e.target.getAttribute && e.target.getAttribute('data-cmsel'); if (s) selMap[s] = e.target.value; });
ov.addEventListener('click', function(e){
  var t = e.target;
  if (t === ov || (t.getAttribute && t.getAttribute('data-cm') === 'close')){ ov.classList.remove('on'); return; }
  var id = t.getAttribute && t.getAttribute('data-cmhire');
  if (id){
    var mi = myIdx(), sel_ = box.querySelector('[data-cmsel="' + id + '"]'), uid = sel_ ? +sel_.value : -1;
    if (mineTurn() && hire(mi, id, uid)){
      try { msg = '⚜ ' + BY[id].n + ' dołącza do armii!'; render(); } catch (x) {}
    }
    paintPanel(true);
  }
});
document.addEventListener('keydown', function(e){ if (e.key === 'Escape' && ov.classList.contains('on')) ov.classList.remove('on'); });
setInterval(function(){ paintPanel(false); }, 600);

function syncBtn(){
  var hdEl = document.getElementById('hd'); if (!hdEl) return;
  var b = document.getElementById('cmBtn'), show = cmShow();
  if (!show){ if (b) b.remove(); return; }
  if (!b || b.parentNode !== hdEl){
    if (b) b.remove();
    b = document.createElement('button'); b.type = 'button'; b.id = 'cmBtn'; b.textContent = '⚜ Dowódcy';
    b.onclick = function(){ ov.classList.add('on'); paintPanel(true); };
    var anchor = document.getElementById('skBtn') || [].filter.call(hdEl.querySelectorAll('button'), function(x){ return (x.getAttribute('onclick') || '').indexOf('stats()') >= 0; })[0];
    if (anchor) hdEl.insertBefore(b, anchor); else hdEl.appendChild(b);
  }
}
var hdNode = document.getElementById('hd');
if (hdNode) new MutationObserver(syncBtn).observe(hdNode, {childList: true});
setInterval(syncBtn, 500);

window.CMD = {defs: BY, hire: hire, alive: aliveUnit, portraits: PORT};
})();
;
/* >>>>>>>>>> imperia-touch.js <<<<<<<<<< */
/* ===== imperia-mobile.js ===== */
/* ==========================================================
   Imperia – obsługa telefonu (dotyk)
   Nie zmienia imperia-lib1.js. Dokłada:
   - widok przybliżonego pola / bitwy: przesuwanie jednym palcem, zoom dwoma palcami (+ przyciski − / +),
     większe pole bitwy dopasowane do ekranu, panel boczny na dole (pion) albo z lewej (poziom),
     przycisk „☰ Panel” do chowania panelu, żeby widzieć całe pole,
   - główna mapa: zoom szczypnięciem (przesuwanie palcem działa natywnie),
   - panel boczny pod mapą da się zwinąć przyciskiem,
   - brak powiększania strony dwuklikiem i „pull-to-refresh” podczas przesuwania.
   Na komputerze (mysz) nic się nie zmienia.
   ========================================================== */
(function(){
'use strict';

var coarse = false;
try { coarse = window.matchMedia('(pointer:coarse)').matches; } catch (e) {}
function isMobile(){ return coarse || window.innerWidth <= 820; }

/* ---------- style ---------- */
var st = document.createElement('style');
st.textContent = [
  'html,body{overscroll-behavior:none}',
  '#game button,#fzw button,#act button,#mbBar{touch-action:manipulation}',
  '#wrap{touch-action:pan-x pan-y}',
  '#fzw{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}',
  '#fzhtog{position:absolute;left:10px;top:10px;z-index:3;padding:9px 12px;font-size:13px;display:none}',
  '#fzw.mob #fzhtog{display:block}',
  '#fzw.mob #fzhud{font-size:12px;padding:10px 12px;-webkit-overflow-scrolling:touch}',
  '#fzw.mob:not(.land) #fzhud{left:8px;right:8px;bottom:8px;top:auto;width:auto;max-height:34%}',
  '#fzw.mob.land #fzhud{left:8px;top:56px;bottom:8px;right:auto;width:min(250px,36vw);max-height:none}',
  '#fzw.mob.fzmin #fzhud{display:none}',
  '#fzw.mob #fzhud button{padding:10px 12px;font-size:13px;min-height:40px}',
  '#fzw.mob #fzback{right:8px;top:8px;padding:9px 12px;font-size:13px}',
  '#fzw.mob #fzzoom{top:56px;right:8px;padding:4px 6px;gap:5px}',
  '#fzw.mob #fzzoom button{padding:7px 11px;font-size:14px}',
  '#fzw.mob #fzdie{width:64px;height:64px}',
  '#fzw.mob #fzdie b{font-size:22px}',
  '#fzw.mob #fzdie small{font-size:8px;margin-top:3px}',
  '#fzw.mob:not(.land) #fzdie{right:10px;bottom:calc(34% + 18px)}',
  '#fzw.mob:not(.land).fzmin #fzdie{bottom:12px}',
  '#fzw.mob.land #fzdie{right:10px;bottom:10px}',
  '#fzw.mob #fzhint{top:104px;bottom:auto;max-width:84%}',
  '#mbBar{display:none}',
  '@media(max-width:760px){',
  '  #mbBar{display:block;flex:0 0 auto;width:100%;margin:0;padding:7px;border:0;border-top:1px solid var(--bd);border-radius:0;background:#14202f;color:#f0d9ad;font-size:12px;font-weight:700}',
  '  #main.sidemin #side{display:none}',
  '  #side{max-height:38%}',
  '}'
].join('\n');
document.head.appendChild(st);

/* ---------- widok pola / bitwy ---------- */
var fzw = document.getElementById('fzw'), fzc = document.getElementById('fzc');
if (fzw && fzc){
  /* przyciski i napisy dopasowane do telefonu */
  var back = fzw.querySelector('#fzback');
  if (back && isMobile()) back.textContent = '← Mapa';
  var zoomBox = fzw.querySelector('#fzzoom');
  if (zoomBox && isMobile()){
    var sp = zoomBox.querySelector('span');
    if (sp) sp.innerHTML = '🔍 <b id="fzzv">100%</b>';
    var rs = zoomBox.querySelector('#fzreset');
    var bm = document.createElement('button'); bm.type = 'button'; bm.textContent = '−'; bm.id = 'fzzm';
    var bp = document.createElement('button'); bp.type = 'button'; bp.textContent = '+'; bp.id = 'fzzp';
    zoomBox.insertBefore(bm, rs); zoomBox.insertBefore(bp, rs);
    bm.onclick = function(){ zoomAtCenter(1 / 1.3); };
    bp.onclick = function(){ zoomAtCenter(1.3); };
  }
  var tog = document.createElement('button'); tog.type = 'button'; tog.id = 'fzhtog'; tog.textContent = '☰ Panel';
  fzw.appendChild(tog);
  tog.onclick = function(){
    fzw.classList.toggle('fzmin');
    tog.textContent = fzw.classList.contains('fzmin') ? '☰ Panel' : '✕ Panel';
    if (typeof FZ !== 'undefined' && FZ) fzSched();
  };

  /* geometria: na telefonie pole wypełnia wolne miejsce nad / obok panelu */
  var origGeom = window.fzGeom;
  if (typeof origGeom === 'function'){
    window.fzGeom = function(){
      if (!FZ || !isMobile()){ fzw.classList.remove('mob', 'land'); return origGeom.apply(this, arguments); }
      var Wd = fzw.clientWidth, Ht = fzw.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
      var land = Wd > Ht * 1.15, min = fzw.classList.contains('fzmin');
      fzw.classList.add('mob'); fzw.classList.toggle('land', land);
      tog.textContent = min ? '☰ Panel' : '✕ Panel';
      var hudW = (land && !min) ? Math.min(250, Math.round(Wd * .36)) + 8 : 0;
      var hudH = (!land && !min) ? Math.round(Ht * .34) + 8 : 0;
      var availW = Wd - hudW, availH = Ht - hudH, zm = FZ.zm || 1;
      var Rb = Math.max(70, Math.min(availW * .54, availH * .49)) * zm;
      var bcx = hudW + availW / 2, bcy = availH / 2;
      var lx = Math.max(bcx, Rb), rx = Math.max(Wd - bcx, Rb), ly = Math.max(bcy, Rb), ry = Math.max(Ht - bcy, Rb);
      FZ.ox = Math.max(-lx, Math.min(rx, FZ.ox || 0)); FZ.oy = Math.max(-ly, Math.min(ry, FZ.oy || 0));
      Object.assign(FZ, {Wd: Wd, Ht: Ht, dpr: dpr, Rb: Rb, k: Rb / R, bcx: bcx, bcy: bcy, ccx: bcx + FZ.ox, ccy: bcy + FZ.oy, s: Rb / BR});
      var z = document.getElementById('fzzv'); if (z) z.textContent = Math.round(zm * 100) + '%';
    };
  }

  /* zoom wokół punktu (px, py względem fzw) – liczony na świeżych wartościach, bo kilka zdarzeń może przyjść przed klatką */
  function zoomAt(f, px, py){
    if (!FZ || !FZ.Wd) return;
    var nz = Math.max(.5, Math.min(10, FZ.zm * f)), ff = nz / FZ.zm;
    if (ff === 1) return;
    FZ.ox = px + (FZ.bcx + FZ.ox - px) * ff - FZ.bcx;
    FZ.oy = py + (FZ.bcy + FZ.oy - py) * ff - FZ.bcy;
    FZ.zm = nz; fzSched();
  }
  function zoomAtCenter(f){ if (FZ && FZ.Wd) zoomAt(f, FZ.bcx, FZ.bcy); }

  /* dotyk: jeden palec = przesuwanie, dwa palce = zoom + przesuwanie */
  var pts = {}, g0 = null, hintTimer = 0;
  function ids(){ return Object.keys(pts); }
  function hideHint(){ var h = document.getElementById('fzhint'); if (h) h.style.display = 'none'; }
  function startPan(p){ g0 = {mode: 'pan', x: p.x, y: p.y, ox: FZ.ox, oy: FZ.oy, moved: false}; }
  function startPinch(){
    var a = pts[ids()[0]], b = pts[ids()[1]];
    g0 = {mode: 'pinch', d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, moved: true};
  }
  fzc.addEventListener('pointerdown', function(e){
    if (e.pointerType === 'mouse' || !FZ) return;
    pts[e.pointerId] = {x: e.clientX, y: e.clientY};
    try { fzc.setPointerCapture(e.pointerId); } catch (x) {}
    clearTimeout(hintTimer);
    var n = ids().length;
    if (n === 1) startPan(pts[e.pointerId]);
    else if (n === 2){ startPinch(); hideHint(); }
  });
  fzc.addEventListener('pointermove', function(e){
    if (e.pointerType === 'mouse' || !FZ || !pts[e.pointerId] || !g0) return;
    pts[e.pointerId] = {x: e.clientX, y: e.clientY};
    var rc = fzw.getBoundingClientRect();
    if (g0.mode === 'pan' && ids().length === 1){
      var dx = e.clientX - g0.x, dy = e.clientY - g0.y;
      if (!g0.moved && Math.hypot(dx, dy) > 8){ g0.moved = true; hideHint(); }
      if (g0.moved){ FZ.ox = g0.ox + dx; FZ.oy = g0.oy + dy; fzSched(); }
    } else if (g0.mode === 'pinch' && ids().length >= 2){
      var a = pts[ids()[0]], b = pts[ids()[1]];
      var d = Math.hypot(a.x - b.x, a.y - b.y) || 1, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      zoomAt(d / g0.d, mx - rc.left, my - rc.top);
      FZ.ox += mx - g0.mx; FZ.oy += my - g0.my;
      g0.d = d; g0.mx = mx; g0.my = my; fzSched();
    }
  });
  function up(e){
    if (e.pointerType === 'mouse' || !pts[e.pointerId]) return;
    delete pts[e.pointerId];
    var n = ids().length, moved = g0 && g0.moved;
    if (moved){ fzJust = true; setTimeout(function(){ fzJust = false; }, 150); }
    if (n === 0){ g0 = null; hintTimer = setTimeout(hideHint, 4000); }
    else if (n === 1 && FZ){ startPan(pts[ids()[0]]); g0.moved = true; }   /* po puszczeniu jednego palca nie skacz */
  }
  fzc.addEventListener('pointerup', up);
  fzc.addEventListener('pointercancel', up);
  fzc.addEventListener('contextmenu', function(e){ e.preventDefault(); });
}

/* ---------- główna mapa: zoom szczypnięciem ---------- */
var wrap = document.getElementById('wrap'), pin = null;
function tdist(t){ return Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY) || 1; }
function mapZoomAt(next, mx, my){
  if (typeof queueMapZoom === 'function'){ queueMapZoom(next, mx, my); return; }
  var rect = wrap.getBoundingClientRect(), px = mx - rect.left, py = my - rect.top, old = zoom;
  if (Math.abs(next - old) < .0001) return;
  var cb = cv.getBoundingClientRect(), mapX = (mx - cb.left) / old, mapY = (my - cb.top) / old;
  var cL = cb.left - rect.left + wrap.scrollLeft, cT = cb.top - rect.top + wrap.scrollTop;
  zoom = next; applyZoom();
  wrap.scrollLeft = cL + mapX * next - px; wrap.scrollTop = cT + mapY * next - py;
}
if (wrap){
  wrap.addEventListener('touchstart', function(e){
    if (e.touches.length === 2 && S && !(typeof FZ !== 'undefined' && FZ)) pin = {d: tdist(e.touches), z: zoom, any: false};
  }, {passive: true});
  wrap.addEventListener('touchmove', function(e){
    if (!pin || e.touches.length !== 2) return;
    if (e.cancelable) e.preventDefault();
    var t = e.touches, next = Math.max(.55, Math.min(8, pin.z * tdist(t) / pin.d));
    mapZoomAt(next, (t[0].clientX + t[1].clientX) / 2, (t[0].clientY + t[1].clientY) / 2);
    pin.any = true;
  }, {passive: false});
  /* telefon: przesuwanie mapy palcem robimy w JS (a nie natywnym przewijaniem) – dzięki temu woda, nazwy miast i inne nakładki
     są przesuwane w tej samej klatce co mapa i się nie rozjeżdżają. Z własną bezwładnością. */
  (function(){
    if (!(window.matchMedia && matchMedia('(pointer:coarse)').matches)) return;
    var pan = null, inert = 0, vx = 0, vy = 0;
    function stopInert(){ if (inert){ cancelAnimationFrame(inert); inert = 0; } }
    function ok(){ return S && !(typeof FZ !== 'undefined' && FZ); }
    wrap.addEventListener('touchstart', function(e){
      stopInert();
      if (e.touches.length === 1 && ok()){ var t = e.touches[0]; pan = {x: t.clientX, y: t.clientY, sl: wrap.scrollLeft, st: wrap.scrollTop, mv: false, lx: t.clientX, ly: t.clientY, lt: performance.now()}; vx = vy = 0; }
      else pan = null;
    }, {passive: true});
    wrap.addEventListener('touchmove', function(e){
      if (!pan || e.touches.length !== 1) { pan = null; return; }
      var t = e.touches[0], dx = t.clientX - pan.x, dy = t.clientY - pan.y;
      if (!pan.mv){ if (Math.hypot(dx, dy) < 8) return; pan.mv = true; }
      if (e.cancelable) e.preventDefault();
      wrap.scrollLeft = pan.sl - dx; wrap.scrollTop = pan.st - dy;
      var now = performance.now(), dt = Math.max(1, now - pan.lt);
      vx = .8 * vx + .2 * ((pan.lx - t.clientX) / dt * 16); vy = .8 * vy + .2 * ((pan.ly - t.clientY) / dt * 16);
      pan.lx = t.clientX; pan.ly = t.clientY; pan.lt = now;
    }, {passive: false});
    var end = function(e){
      if (!pan) return; var mv = pan.mv; pan = null;
      if (e.touches && e.touches.length) return;
      if (!mv) return;
      if (Math.hypot(vx, vy) < .6) return;
      (function step(){
        vx *= .94; vy *= .94;
        if (Math.hypot(vx, vy) < .25){ inert = 0; return; }
        wrap.scrollLeft += vx; wrap.scrollTop += vy; inert = requestAnimationFrame(step);
      })();
    };
    wrap.addEventListener('touchend', end, {passive: true});
    wrap.addEventListener('touchcancel', function(){ pan = null; }, {passive: true});
  })();
  var endPin = function(e){
    if (!pin || e.touches.length >= 2) return;
    var any = pin.any; pin = null;
    if (any && S && typeof queueMapZoom !== 'function'){ try { draw(vision(meIdx())); } catch (x) {} }   /* po puszczeniu – ostre przerysowanie */
  };
  wrap.addEventListener('touchend', endPin, {passive: true});
  wrap.addEventListener('touchcancel', endPin, {passive: true});
}

/* ---------- zwijany panel boczny (telefon, pion) ---------- */
var main = document.getElementById('main'), side = document.getElementById('side');
if (main && side){
  var bar = document.createElement('button'); bar.type = 'button'; bar.id = 'mbBar';
  var setBar = function(){ bar.textContent = main.classList.contains('sidemin') ? '▲ Pokaż panel' : '▼ Zwiń panel (więcej mapy)'; };
  bar.onclick = function(){ main.classList.toggle('sidemin'); setBar(); window.dispatchEvent(new Event('resize')); };
  setBar(); main.insertBefore(bar, side);
}

/* ---------- przycisk dźwięku: z nagłówka (rozpychał go do 2 linii) na pływający przycisk w lewym dolnym rogu mapy ---------- */
(function(){
  var css = document.createElement('style');
  css.textContent = '#hd button.sound{display:none!important}' +
    '@media(min-width:821px){#hd{gap:8px 12px}#hd button{padding:8px 11px}#hd .zoom-hint{display:none}}' +
    '#sndBtn{position:fixed;z-index:45;display:none;padding:5px 10px;font:600 11.5px system-ui,sans-serif;color:#f0d9ad;background:rgba(13,23,38,.72);border:1px solid rgba(214,170,91,.4);border-radius:999px;cursor:pointer;touch-action:manipulation}' +
    '#sndBtn:hover{background:rgba(30,45,68,.88)}';
  document.head.appendChild(css);
  var b = document.createElement('button'); b.type = 'button'; b.id = 'sndBtn'; b.title = 'Włącz / wyłącz dźwięk';
  document.body.appendChild(b);
  function on(){ try { return !!soundOn; } catch (e) { return true; } }
  b.onclick = function(e){ e.stopPropagation(); try { soundOn = !soundOn; } catch (x) {} sync(); };
  function sync(){ b.textContent = on() ? '🔊 Dźwięk' : '🔇 Wyciszony'; }
  function place(){
    var game = document.getElementById('game'), wr = document.getElementById('wrap');
    if (!game || !wr || game.style.display === 'none' || !window.S){ b.style.display = 'none'; return; }
    var rc = wr.getBoundingClientRect();
    if (rc.width < 40 || rc.height < 40){ b.style.display = 'none'; return; }
    b.style.display = 'block'; sync();
    b.style.left = (rc.left + 10) + 'px';
    b.style.top = Math.max(rc.top + 4, rc.bottom - b.offsetHeight - 10) + 'px';
  }
  setInterval(place, 300);
  window.addEventListener('resize', place);
})();
})();


/* ===== imperia-fixes.js ===== */
/* ==========================================================
   Imperia – drobne poprawki rozgrywki (nie zmieniają imperia-lib1.js)
   - Ustawianie wojsk przed bitwą: kliknięcie INNEJ własnej jednostki przy zaznaczonej
     tylko zmienia zaznaczenie (dotąd obie jednostki od razu zamieniały się miejscami).
     Jednostkę przestawiasz klikając ją, a potem puste zielone pole.
   ========================================================== */
(function(){
'use strict';
var orig = window.deployClick;
if (typeof orig !== 'function') return;
window.deployClick = function(px, py){
  try {
    var Bt = FZ && FZ.battle;
    if (Bt && canDeploy(Bt) && !Bt.busy){
      var cells = FZ.cells, s = FZ.s, bi = -1, bd = 1e9;
      cells.forEach(function(c){ var d = Math.pow(FZ.ccx + c.ux * s - px, 2) + Math.pow(FZ.ccy + c.uy * s - py, 2); if (d < bd){ bd = d; bi = c.i; } });
      if (bi >= 0 && bd <= s * s * 1.1 && cells[bi].play){
        var at = Bt.units.find(function(u){ return u.cell === bi; });
        var su = Bt.units.find(function(u){ return u.id === Bt.sel && u.side === 1; });
        if (at && at.side === 1 && su && su !== at){
          Bt.sel = at.id; Bt.ver++; fzHud(); fzRedraw();
          try { sfx('tap'); } catch (e) {}
          return;
        }
      }
    }
  } catch (e) {}
  return orig.apply(this, arguments);
};
})();

/* ==========================================================
   Gra lokalna: opcja „♾️ Nieskończone złoto” (jak w pokoju online – start z 99999 złota)
   ========================================================== */
(function(){
'use strict';
var opts = document.querySelector('#ilLocalPane .il-opts');
if (opts && !document.getElementById('lcInf')){
  var lb = document.createElement('label');
  lb.className = 'rm-row';
  lb.innerHTML = '<span>♾️ Nieskończone złoto</span><input type="checkbox" id="lcInf">';
  var tg = document.getElementById('ilToggles');
  if (tg) tg.insertBefore(lb, tg.firstChild); else opts.insertAdjacentElement('afterend', lb);
}
var origStart = window.start;
if (typeof origStart !== 'function') return;
window.start = function(){
  try {
    var c = document.getElementById('lcInf');
    if (local && c) RD.inf = !!c.checked;
  } catch (e) {}
  return origStart.apply(this, arguments);
};
})();
;
/* >>>>>>>>>> imperia-ports.js <<<<<<<<<< */
/* ==========================================================
   Imperia – PORTY i FLOTY
   Nie zmienia imperia-lib1.js ani imperia-skills.js – podpina się pod nie (jak imperia-fixes.js).
   Wczytaj PO imperia-fixes.js.

   Jak to działa:
   - W drzewku umiejętności (gałąź ZWIAD) jest nowa umiejętność ⚓ „Port” (każda nacja ma własną nazwę).
     Wikingowie (drakary) mają ją od razu przy środku drzewka i taniej, reszta głębiej (po 2. umiejętności zwiadu).
   - Z odblokowaną umiejętnością w mieście NAD WODĄ (sąsiaduje z polem wody/jeziora) budujesz Port
     (panel miasta → „Rozwój miasta”, koszt PORT_COST). Port jest częścią miasta.
   - W mieście z portem kupujesz Flotę (FLEET_PRICE). Jedna flota = 5 statków = przewozi JEDNĄ armię
     (jednostkę = 100 żołnierzy). Flota pojawia się na początku Twojej następnej tury na wodzie obok miasta.
   - Załadunek: zaznacz oddział na brzegu i kliknij sąsiednie pole wody z Twoją flotą.
   - Rejs: zaznacz flotę i klikaj sąsiednie pola wody. Wysadzenie: kliknij sąsiedni brzeg.
   - Statki nie walczą, ale armia z pokładu może DESANTEM zaatakować pole z wrogimi wojskami: zaznacz flotę
     i kliknij sąsiedni brzeg z wrogiem (oddział na pokładzie musi mieć ruch). Atak z wody: napastnicy −1 do
     ataku, obrońcy +1 do obrony; zwycięzcy lądują na zdobytym polu, a przy przegranej/wycofaniu zostają na statkach.
   - Flota kosztuje utrzymanie (2 złota/turę). Zdobyte miasto z portem zachowuje port.
   Dane w stanie gry: miasto.port = 1, jednostka {k:'F'}, załadowany oddział ma pole emb = id floty.
   ========================================================== */
(function(){
'use strict';

var PORT_COST = 60, FLEET_PRICE = 25, FLEET_SHIPS = 5, FLEET_CAP = 1, FLEET_UPKEEP_EXTRA = 1;
var SHIP = [
  {n:'Flota kog',            s:'kogi',            port:'Port Gdański'},
  {n:'Flota drakarów',       s:'drakary',         port:'Port Drakarów'},
  {n:'Flota trirem',         s:'triremy',         port:'Port Ostia'},
  {n:'Flota dżonek',         s:'dżonki',          port:'Stocznia Yuan'},
  {n:'Flota barek nilowych', s:'barki nilowe',    port:'Port Pi-Ramzes'},
  {n:'Flota tratw balsowych',s:'tratwy balsowe',  port:'Port Chan Chan'}
];
function shipOf(ni){ return SHIP[ni] || SHIP[0]; }
/* koszt ruchu po wodzie (zapas ruchu jak u innych jednostek, więc statki płyną 4 pola; drakary 5) */
function spdCost(ni){ var b = ni === 1 ? .4 : .5; try { return b * (window.wxSeaMul ? window.wxSeaMul(ni) : 1); } catch (e) { return b; } }   /* sztorm / flauta (imperia-seastorm.js) */
function r2(x){ return Math.round(x * 100) / 100; }
function me(){ try { return meIdx(); } catch (e) { return -1; } }

UN.F = 'Flota'; UIC.F = '⛵';

/* ---------- drzewko umiejętności: węzeł „Port” ---------- */
if (typeof SK_CAP !== 'undefined') SK_CAP.port = 1;
if (typeof SK_ICON !== 'undefined') SK_ICON.port = '⚓';
(function(){
  var base = window.skTree, cache = {};
  if (typeof base === 'function'){
    window.skTree = function(ni){
      if (cache[ni]) return cache[ni];
      var nodes = base(ni), vk = ni === 1, step = (typeof SK_STEP !== 'undefined' ? SK_STEP : 96);
      /* gałąź zwiadu rośnie w dół: x = −odchylenie·krok, y = odległość·krok */
      var a = vk ? 2 : 4, l = 2;
      var node = {id: ni + '-zport', br: 'z', idx: 99, name: shipOf(ni).port, cost: vk ? 25 : 60, eff: {port: 1}, key: 'port', ic: '⚓',
        x: -l * step, y: a * step, par: vk ? ['hub'] : [ni + '-z2']};
      return cache[ni] = nodes.concat([node]);
    };
  }
  var d0 = window.skDesc;
  if (typeof d0 === 'function'){
    window.skDesc = function(n){
      if (n && n.eff && n.eff.port){
        var ni = +String(n.id).split('-')[0];
        return '⚓ Pozwala budować Port w miastach nad wodą i werbować „' + shipOf(ni).n + '” (' + FLEET_SHIPS + ' statków = przewóz 1 armii, 100 żołnierzy).';
      }
      return d0.apply(this, arguments);
    };
  }
})();
function hasPortSkill(pi){ try { return skB(pi, 'port') > 0; } catch (e) { return false; } }

/* ---------- pomocnicze ---------- */
function coastal(q, r){
  var nb = NB(r), k, nq, nr;
  for (k = 0; k < 6; k++){ nq = q + nb[k][0]; nr = r + nb[k][1]; if (nq >= 0 && nr >= 0 && nq < S.w && nr < S.h && tt(nq, nr) < 2) return true; }
  return false;
}
/* pola wody sąsiadujące z oddziałem, na których stoi Twoja flota z wolnym miejscem (można do niej wsiąść) */
function boardable(u, mi){
  var out = [];
  if (!u || u.emb || u.k === 'F' || u.k === 'K' || u.o !== mi || u.mp <= 0) return out;   /* kawaleria nie wsiada na statki */
  NB(u.r).forEach(function(d){
    var q = u.q + d[0], r = u.r + d[1];
    if (q < 0 || r < 0 || q >= S.w || r >= S.h || tt(q, r) >= 2) return;
    if (S.units.some(function(f){ return f.k === 'F' && f.o === mi && f.q === q && f.r === r && cargoOf(f).length < FLEET_CAP; }) || enemyEmptyFleets(mi, q, r).length) out.push([q, r]);
  });
  return out;
}
/* wrogie, PUSTE floty na polu wody (bez załogi i bez innych wrogich jednostek) – można je przejąć, wchodząc do nich z brzegu */
function enemyEmptyFleets(mi, q, r){
  if (q < 0 || r < 0 || q >= S.w || r >= S.h || tt(q, r) >= 2) return [];
  var fl = S.units.filter(function(f){ return f.k === 'F' && f.o !== mi && f.q === q && f.r === r && !f.emb; });
  if (!fl.length) return [];
  if (fl.some(function(f){ return cargoOf(f).length; })) return [];
  if (S.units.some(function(x){ return x.o !== mi && x.k !== 'F' && x.q === q && x.r === r; })) return [];
  if (fl.some(function(f){ return f.o !== fl[0].o; })) return [];
  return fl;
}
function cargoOf(f){ return S.units.filter(function(x){ return x.emb === f.id; }); }
function adjXY(a, q, r){ return NB(a.r).some(function(d){ return a.q + d[0] === q && a.r + d[1] === r; }); }
function waterSpot(s, o, q, r){
  var best = null, bs = 1e9;
  NB(r).forEach(function(d){
    var nq = q + d[0], nr = r + d[1];
    if (nq < 0 || nr < 0 || nq >= s.w || nr >= s.h || +s.t[nr * s.w + nq] >= 2) return;
    if (s.units.some(function(u){ return u.o !== o && u.q === nq && u.r === nr; })) return;
    var sc = s.units.filter(function(u){ return u.k === 'F' && u.q === nq && u.r === nr; }).length;
    if (sc < bs){ bs = sc; best = [nq, nr]; }
  });
  return best;
}

/* ---------- podpięcia pod logikę gry ---------- */
var _add = window.add;
window.add = function(s, o, k, q, r){
  if (k !== 'F') return _add.apply(this, arguments);
  var spot = waterSpot(s, o, q, r);
  if (!spot){ s.pl[o].g = (s.pl[o].g || 0) + FLEET_PRICE; return; }   /* brak miejsca na wodzie – zwrot złota */
  s.units.push({id: s.nid++, o: o, k: 'F', q: spot[0], r: spot[1], mp: mx(s, o)});
};
var _up = window.unitPrice;
window.unitPrice = function(i, k){
  if (k === 'F') return Math.max(10, FLEET_PRICE - skB(i, 'disc'));
  return _up.apply(this, arguments);
};
var _upk = window.upkeep;
window.upkeep = function(i){
  var v = _upk.apply(this, arguments);
  try { v += FLEET_UPKEEP_EXTRA * (S.units.filter(function(u){ return u.o == i && u.k == 'F'; }).length + (S.q || []).filter(function(x){ return x.o == i && x.k == 'F'; }).length); } catch (e) {}
  return v;
};
var _moveU = window.moveU;
window.moveU = function(u, q, r){
  if (u && u.k === 'F'){ msg = 'Flota pływa tylko po wodzie – kliknij sąsiednie pole morza.'; return render(); }
  if (u && u.emb) return;
  return _moveU.apply(this, arguments);
};
var _isCut = window.isCut;
window.isCut = function(o, q, r){ if (S && S.t && tt(q, r) < 2) return false; return _isCut.apply(this, arguments); };
/* jednostki na wodzie nie dzielą wspólnego zapasu ruchu (inaczej flota dostawałaby ruch od załadowanego oddziału) */
['normStack', 'mergeStack'].forEach(function(n){
  var o = window[n]; if (typeof o !== 'function') return;
  window[n] = function(ow, q, r){ if (S && S.t && tt(q, r) < 2) return; return o.apply(this, arguments); };
});

/* ---------- akcje ---------- */
window.buildPort = function(){
  if (!mineTurn() || !sel || sel.k != 'c') return;
  var c = S.cities[sel.i], p = S.pl[S.turn]; if (!c || c.o != S.turn || c.port) return;
  if (!hasPortSkill(S.turn)){ msg = 'Najpierw odblokuj Port w drzewku umiejętności (🌳 Umiejętności → Zwiad).'; return render(); }
  if (!coastal(c.q, c.r)){ msg = 'Port można zbudować tylko w mieście nad wodą.'; return render(); }
  if ((p.g || 0) < PORT_COST){ msg = 'Za mało złota (' + PORT_COST + ').'; return render(); }
  p.g -= PORT_COST; c.port = 1; sfx('build'); msg = 'Port w mieście ' + (c.nm || '') + ' gotowy – możesz werbować ' + shipOf(p.ni).s + '!'; save(); render();
};
window.buyFleet = function(){
  if (!mineTurn() || !sel || sel.k != 'c') return;
  var c = S.cities[sel.i], p = S.pl[S.turn]; if (!c || c.o != S.turn) return;
  if (!c.port){ msg = 'W tym mieście nie ma portu.'; return render(); }
  if (!hasPortSkill(S.turn)){ msg = 'Nie znasz jeszcze żeglugi – odblokuj Port w drzewku umiejętności.'; return render(); }
  if (!waterSpot(S, S.turn, c.q, c.r)){ msg = 'Brak wolnej wody obok miasta (zajęta przez wroga).'; return render(); }
  var cost = unitPrice(S.turn, 'F');
  if ((p.g || 0) < cost){ msg = 'Za mało złota (' + cost + ').'; return render(); }
  p.g -= cost; (S.q = S.q || []).push({o: S.turn, k: 'F', q: c.q, r: c.r});
  msg = shipOf(p.ni).n + ' zwodowana – pojawi się na wodzie obok miasta na początku Twojej następnej tury.'; sfx('build'); save(); render();
};

function fleetGo(f, q, r){
  var t = tt(q, r), mi = f.o, old = {q: f.q, r: f.r}, ni = S.pl[mi].ni;
  /* wszystkie Twoje floty stojące razem na jednym polu płyną razem (jak grupa jednostek na lądzie) */
  var stack = S.units.filter(function(x){ return x.k === 'F' && x.o === mi && x.q === f.q && x.r === f.r; });
  stack.sort(function(a, b){ return ((b === f) - (a === f)) || ((b.mp > 0) - (a.mp > 0)); });
  if (t < 2){
    /* pusta flota (bez nikogo na pokładzie) nie może płynąć – płyną tylko floty z załogą */
    stack = stack.filter(function(x){ return cargoOf(x).length; });
    if (!stack.length){ grpN = 0; msg = '⚓ Pusta flota nie może płynąć – ktoś musi być na pokładzie. Zaznacz oddział na brzegu i kliknij pole z flotą, aby wsiadł.'; render(); return true; }
  }
  var cur = (grpN > 0 && grpN <= stack.length) ? grpN : stack.length;   /* suwak „Ile jednostek ruszyć?” */
  stack = stack.slice(0, cur); grpN = 0;
  if (t < 2){
    var cst = spdCost(ni);
    if (f.mp < cst - 1e-6){ msg = 'Flota nie ma już ruchu w tej turze.' + (window.wxSeaMul && window.wxSeaMul(ni) > 1 ? ' Pogoda na morzu spowalnia żeglugę.' : ''); render(); return true; }
    if (S.units.some(function(x){ return x.o !== mi && x.q === q && x.r === r; })){ msg = 'Pole zajęte przez wrogą jednostkę – statki nie walczą, opłyń je.'; render(); return true; }
    var moved = 0;
    stack.forEach(function(x){
      if (x.mp < cst - 1e-6) return;
      x.q = q; x.r = r; cargoOf(x).forEach(function(c){ c.q = q; c.r = r; });
      x.mp = r2(x.mp - cst); animateMove(x, old, {q: q, r: r}); moved++;
    });
    sfx('move'); msg = moved > 1 ? '⛵ Płynie razem ' + moved + ' flot.' + (moved < stack.length ? ' Pozostałe nie miały już ruchu.' : '') : ''; chk(); save(); render(); return true;
  }
  var carriers = stack.filter(function(x){ return cargoOf(x).length; });
  if (!carriers.length){ msg = 'Flota nie wiezie armii. Aby załadować: zaznacz oddział na brzegu i kliknij pole z flotą.'; render(); return true; }
  var foes = S.units.filter(function(x){ return x.o !== mi && x.q === q && x.r === r; });
  if (foes.length){
    /* DESANT: atak prosto ze statków na wrogie pole (obrońcy +1 do obrony, napastnicy −1 do ataku) */
    var landers = [];
    carriers.forEach(function(x){ cargoOf(x).forEach(function(u){ if (MIL(u.k) && u.mp > 0) landers.push(u); }); });
    if (!landers.length){ msg = 'Desant: oddziały na pokładzie nie mają już ruchu (po wejściu na statek trzeba poczekać do następnej tury) albo nie są bojowe.'; render(); return true; }
    if (S.bt || (typeof FZ !== 'undefined' && FZ) || typeof beginBattle !== 'function'){ render(); return true; }
    if (S.pl[mi].seen[r * S.w + q] != '1'){ msg = 'Nie widzisz tego pola – nie możesz tam przeprowadzić desantu.'; render(); return true; }
    try { atkFx(landers[0], {q: q, r: r}, true, true); } catch (e) {}
    grpN = 0; beginBattle(landers, foes, q, r); return true;
  }
  if (S.cities.some(function(c){ return c.o !== mi && c.q === q && c.r === r; })){
    msg = 'Nie można lądować w pustym wrogim mieście – wysadź armię obok. (Jeśli w mieście stoją wojska, możesz zaatakować je desantem.)'; render(); return true; }
  var first = null;
  carriers.forEach(function(x){
    var u = cargoOf(x)[0]; delete u.emb; u.q = q; u.r = r; u.mp = 0;
    if (u.k !== 'C') claim(u.o, q, r, u.k === 'S' ? 1 : 0, 1);
    animateMove(u, old, {q: q, r: r}); if (!first) first = u;
  });
  sfx('move'); sel = {k: 'u', id: first.id};
  msg = carriers.length > 1 ? 'Wylądowało razem ' + carriers.length + ' armii (tracą resztę ruchu w tej turze).' : 'Armia wylądowała (traci resztę ruchu w tej turze).';
  chk(); save(); render(); return true;
}
/* desant: kara jak za przeprawę przez rzekę + po wygranej zwycięzcy schodzą ze statków na zdobyte pole */
var _initB = window.initBattle;
if (typeof _initB === 'function') window.initBattle = function(atkP, A0, D0, q, r){
  var Bt = _initB.apply(this, arguments);
  try {
    var ids = {}, n = 0; (A0 || []).forEach(function(a){ if (a.emb){ ids[a.id] = 1; n++; } });
    if (n){
      Bt.amph = 1; Bt.defB = Math.max(Bt.defB || 0, 1); Bt.rvx = true;
      Bt.units.forEach(function(u){ if (u.side === 0 && ids[u.gid]) u.rv = true; });
      blog(Bt, '⚓ Desant z morza! Napastnicy −1 do ataku, obrońcy +1 do obrony.', 'win');
    }
  } catch (e) { if (window.console) console.warn('Imperia desant init:', e); }
  return Bt;
};
var _finB = window.finishBattle;
if (typeof _finB === 'function') window.finishBattle = function(){
  var B = (typeof FZ !== 'undefined' && FZ) ? FZ.battle : null, ids = (B && B.amph && B.atkIds) ? B.atkIds.slice() : null, bq = B && B.q, br = B && B.r;
  var r = _finB.apply(this, arguments);
  try {
    if (ids) S.units.forEach(function(x){ if (x.emb && ids.indexOf(x.id) >= 0 && x.q === bq && x.r === br) delete x.emb; });
    if (ids) save();
  } catch (e) {}
  return r;
};
function boardTo(u, fleets, q, r){
  if (u.mp <= 0){ msg = 'Ten oddział nie ma już ruchu – załadunek wymaga punktu ruchu.'; render(); return true; }
  /* cała grupa z tego pola wsiada naraz (tyle, ile ustawiono suwakiem „Ile jednostek ruszyć?”) – każdy oddział na osobną flotę */
  var gl = [u];
  if (u.k === 'K'){ msg = '🏇 Kawaleria nie wsiada na statki – konie nie nadają się do rejsu.'; render(); return true; }
  try {
    if (typeof grpMode === 'undefined' || grpMode){
      gl = S.units.filter(function(x){ return x.o === u.o && x.k !== 'F' && x.k !== 'K' && !x.emb && x.q === u.q && x.r === u.r && x.mp > 0; });
      if (grpN > 0) gl = [u].concat(gl.filter(function(x){ return x !== u; })).slice(0, grpN);
      else gl = [u].concat(gl.filter(function(x){ return x !== u; }));
    }
  } catch (e) { gl = [u]; }
  var free = fleets.filter(function(f){ return cargoOf(f).length < FLEET_CAP; });
  if (!free.length){ msg = 'Ta flota jest już załadowana (1 armia = 100 żołnierzy na flotę).'; render(); return true; }
  var boarded = 0, first = null;
  gl.forEach(function(x){
    var f = free.find(function(ff){ return cargoOf(ff).length < FLEET_CAP; });
    if (!f) return;
    x.emb = f.id; x.q = q; x.r = r; x.mp = 0; boarded++; if (!first) first = f;
  });
  sel = {k: 'u', id: first.id}; grpN = 0; sfx('move');
  msg = boarded > 1
    ? '⚓ ' + boarded + ' oddziałów wsiadło naraz na floty.' + (boarded < gl.length ? ' Dla pozostałych (' + (gl.length - boarded) + ') zabrakło wolnych flot.' : '') + ' Kliknij sąsiednie pole wody, aby płynąć, albo brzeg, aby wylądować.'
    : '⚓ Oddział wsiadł na flotę. Kliknij sąsiednie pole wody, aby płynąć, albo brzeg, aby wylądować.';
  save(); render(); return true;
}
function portTap(q, r){
  if (!S || !S.pl || spec) return false;
  var mi = me(); if (mi < 0) return false;
  var su = (sel && sel.k === 'u') ? S.units.find(function(u){ return u.id === sel.id; }) : null;
  if (su && su.emb) su = null;
  var here = S.units.filter(function(u){ return u.o === mi && u.k === 'F' && u.q === q && u.r === r }), my = mineTurn();
  if (su && su.o === mi && su.k === 'F' && my && !(su.q === q && su.r === r) && adjXY(su, q, r)) return fleetGo(su, q, r);
  if (su && su.o === mi && su.k !== 'F' && su.k !== 'K' && my && su.mp > 0 && !here.length && adjXY(su, q, r)){
    /* pusta wroga flota – wchodzimy na pokład i przejmujemy ją */
    var ef = enemyEmptyFleets(mi, q, r);
    if (ef.length){
      ef.forEach(function(f){ f.o = mi; f.mp = 0; });
      var gotF = ef.slice();
      msg = '🏴‍☠️ Przejęto pustą wrogą flotę! ';
      var rr = boardTo(su, gotF, q, r);
      msg = '🏴‍☠️ Przejęto pustą wrogą flotę!' + (msg ? ' ' + msg.replace(/^⚓ /, '') : '');
      render(); return rr;
    }
  }
  if (su && su.o === mi && su.k !== 'F' && my && here.length && adjXY(su, q, r)) return boardTo(su, here, q, r);
  if (here.length){
    var i = (su && su.k === 'F') ? here.findIndex(function(f){ return f.id === su.id; }) : -1;
    if (!(su && su.k === 'F' && su.q === q && su.r === r)) grpN = 0;
    sel = {k: 'u', id: here[(i + 1) % here.length].id}; msg = ''; try { sfx('select'); } catch (e) {} render(); return true;
  }
  return false;
}
var _tap = window.tap;
window.tap = function(q, r){
  try { if (portTap(q, r)) return; } catch (e) { if (window.console) console.warn('Imperia porty:', e); }
  return _tap.apply(this, arguments);
};

/* ---------- panel miasta i floty ---------- */
function tileHtml(g, e, n, sub, pr, ok, on, tip){
  return '<button class="tile" ' + (ok ? '' : 'disabled') + ' onclick="' + on + '" title="' + esc(tip || '') + '"><span class="e">' + e + '</span><span class="n">' + n + '</span>' +
    (sub ? '<span class="s">' + sub + '</span>' : '') +
    (pr == null ? '' : '<span class="pr' + (typeof pr == 'object' ? (pr.cls ? ' ' + pr.cls : '') : (g < pr ? ' short' : '')) + '">' + (typeof pr == 'object' ? pr.t : pr + ' <i class="coin"></i>') + '</span>') + '</button>';
}
function decorateAct(mi){
  if (!sel || !S || S.over >= 0 || !S.pl[mi] || !ACT.classList.contains('on')) return;
  var my = mineTurn(), g = S.pl[mi].g || 0, ni = S.pl[mi].ni, sh = shipOf(ni);
  if (sel.k === 'c'){
    var c = S.cities[sel.i]; if (!c || c.o !== mi) return;
    var boxes = ACT.querySelectorAll('.tiles'); if (boxes.length < 2) return;
    var sk = hasPortSkill(mi), lock = '🔒 Odblokuj „' + sh.port + '” w drzewku umiejętności';
    if (c.port){
      boxes[1].insertAdjacentHTML('beforeend', tileHtml(g, '⚓', 'Port', 'Tu powstają statki', {t: '✔ gotowe', cls: 'free'}, false, '', ''));
      var fp = unitPrice(mi, 'F');
      boxes[0].insertAdjacentHTML('beforeend', sk
        ? ucardHtml(g, '⛵', sh.n, [['🌊', FLEET_SHIPS + ' statków'], ['📦', '1 armia']], '', 1 + FLEET_UPKEEP_EXTRA, fp, my && g >= fp, 'buyFleet()', 'Zwodowanie floty')
        : ucardHtml(g, '⛵', sh.n, [], lock, null, null, false, '', ''));
    } else {
      var coast = coastal(c.q, c.r);
      boxes[1].insertAdjacentHTML('beforeend', tileHtml(g, '⚓', 'Port', !sk ? lock : (!coast ? 'Tylko miasta nad wodą' : 'Pozwala werbować ' + sh.s), PORT_COST, my && sk && coast && g >= PORT_COST, 'buildPort()', ''));
    }
    var nq = (S.q || []).filter(function(x){ return x.o === mi && x.k === 'F' && x.q === c.q && x.r === c.r; }).length, note = ACT.querySelector('.ac-n');
    if (nq && note) note.insertAdjacentHTML('afterbegin', '⛵ W kolejce: flota ×' + nq + '<br>');
  } else if (sel.k === 'u'){
    var u = S.units.find(function(x){ return x.id === sel.id; });
    if (u && u.o === mi && u.k !== 'F' && my && boardable(u, mi).length){
      var hd = ACT.querySelector('.ac-h');
      if (hd) hd.insertAdjacentHTML('afterend', '<div class="ac-n" style="margin:0 0 6px">⛵ Obok stoi Twoja flota – kliknij jej (zielone) pole, aby wsiąść.</div>');
      return;
    }
    if (!u || u.o !== mi || u.k !== 'F') return;
    var cst = spdCost(ni), left = Math.floor(u.mp / cst + 1e-6), max = Math.floor(mx(S, mi) / cst + 1e-6), cu = cargoOf(u)[0], h;
    h = '<div class="ac-h"><div class="ac-ic">⛵</div><div class="ac-t"><b>' + sh.n + ' <small style="font-weight:600;color:var(--muted)">(' + FLEET_SHIPS + ' statków)</small></b><small>' + tName(u.q, u.r) +
      ' · ruch <span class="mpd">' + '●'.repeat(Math.min(left, 9)) + '○'.repeat(Math.max(0, Math.min(max, 9) - left)) + '</span> ' + left + '/' + max + ' pól</small></div><button class="ac-x" onclick="closeAct()" title="Zamknij (Esc)">✕</button></div>';
    h += '<div class="ac-l">Ładunek</div><div class="ac-n" style="margin:0 0 6px">' + (cu
      ? UIC[cu.k] + ' <b>' + UN[cu.k] + '</b>' + (MIL(cu.k) ? ' (100 żołnierzy)' : '') + '<br>👉 Kliknij sąsiedni brzeg, aby wysadzić armię, albo sąsiednie pole wody, aby płynąć.'
      : 'Pusta – pojemność: 1 armia (100 żołnierzy).<br>👉 Aby załadować: zaznacz oddział na brzegu i kliknij pole z flotą. Kliknij sąsiednie pole wody, aby płynąć.') + '</div>';
    var here = S.units.filter(function(x){ return x.k === 'F' && x.o === mi && x.q === u.q && x.r === u.r; }), n = here.length;
    if (n > 1){
      h += '<div class="ac-l">Jednostki na polu</div><div class="ulist">' + here.map(function(x){
        var lt = Math.floor(x.mp / cst + 1e-6);
        return '<button class="uc' + (x.id == u.id ? ' on' : '') + '" onclick="selU(' + x.id + ')" title="' + sh.n + '">⛵' + (cargoKind(x) ? UIC[cargoKind(x)] : '') + '<small>' + lt + '/' + max + '</small></button>'; }).join('') + '</div>';
      var cu2 = (grpN > 0 && grpN <= n) ? grpN : n;
      h += '<div class="grp"><div class="grp-top"><b>Ile jednostek ruszyć?</b><span class="big"><span id="gcur">' + cu2 + '</span> <small>/ ' + n + '</small></span></div>' +
        '<div class="stp"><button class="sq" onclick="fgSet(' + (cu2 - 1) + ',' + n + ')" ' + (cu2 <= 1 ? 'disabled' : '') + '>−</button><input type="range" min="1" max="' + n + '" value="' + cu2 + '" oninput="fgLive(this.value,' + n + ')" onchange="render()"><button class="sq" onclick="fgSet(' + (cu2 + 1) + ',' + n + ')" ' + (cu2 >= n ? 'disabled' : '') + '>+</button></div>' +
        '<div class="chips"><button class="chip' + (cu2 == n ? ' on' : '') + '" onclick="fgSet(' + n + ',' + n + ')">Wszystkie</button><button class="chip' + (cu2 == Math.ceil(n / 2) && n > 2 ? ' on' : '') + '" onclick="fgSet(' + Math.ceil(n / 2) + ',' + n + ')">Połowa</button><button class="chip' + (cu2 == 1 ? ' on' : '') + '" onclick="fgSet(1,' + n + ')">Tylko ta</button></div></div>';
    }
    if (!my) h += '<div class="ac-w">⏳ To nie Twoja tura – akcje odblokują się, gdy przyjdzie na Ciebie kolej.</div>';
    ACT.innerHTML = '<div class="ac">' + h + '</div>';
  }
}
window.fgSet = function(n, max){ n = Math.max(1, Math.min(max, n | 0)); grpN = n >= max ? 0 : n; render(); };
window.fgLive = function(v, max){
  var n = Math.max(1, Math.min(max, v | 0)), a = document.getElementById('gcur'), b = document.getElementById('gcomp'), mi = me();
  grpN = n >= max ? 0 : n; if (a) a.textContent = n; if (b) b.textContent = n + '× ' + shipOf(S.pl[mi].ni).n;
};
var _renderAct = window.renderAct;
window.renderAct = function(mi){
  var r = _renderAct.apply(this, arguments);
  try { decorateAct(mi); } catch (e) { if (window.console) console.warn('Imperia porty (panel):', e); }
  return r;
};

/* ---------- grafika ---------- */
function ship(g, x, y, s, col, ni){
  var j, yy, dk = '#3b2a18';
  g.save(); g.translate(x, y); g.scale(s, s);
  g.strokeStyle = dk; g.lineWidth = .9;
  if (ni === 5){            /* tratwa z trzciny */
    g.fillStyle = '#d9c27a';
    for (j = -1; j <= 1; j++){ g.beginPath(); g.moveTo(-6, j * 1.6 + 1.2); g.quadraticCurveTo(0, j * 1.6 + 3, 6.5, j * 1.6 - 1.2); g.lineTo(6.5, j * 1.6); g.quadraticCurveTo(0, j * 1.6 + 4, -6, j * 1.6 + 2.6); g.closePath(); g.fill(); g.stroke(); }
  } else {
    g.fillStyle = ni === 4 ? '#c9a24a' : (ni === 2 ? '#7a4b2a' : '#6b4a2a');
    g.beginPath(); g.moveTo(-6, -.6); g.quadraticCurveTo(0, 4.2, 6, -.6); g.lineTo(5, -1.4); g.lineTo(-5, -1.4); g.closePath(); g.fill(); g.stroke();
    if (ni === 1){ g.strokeStyle = '#d8c08a'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(6, -.6); g.quadraticCurveTo(8, -2, 7, -4.2); g.moveTo(-6, -.6); g.quadraticCurveTo(-7.5, -2, -6.5, -3.6); g.stroke(); }
    if (ni === 2){ g.fillStyle = '#b8a070'; g.beginPath(); g.moveTo(6, -.2); g.lineTo(8.5, .6); g.lineTo(6, 1); g.fill();
      g.strokeStyle = 'rgba(60,40,20,.9)'; g.lineWidth = .6; for (j = -3; j <= 3; j += 3){ g.beginPath(); g.moveTo(j, .4); g.lineTo(j - 1.4, 2.8); g.stroke(); } }
  }
  g.strokeStyle = dk; g.lineWidth = .9; g.beginPath(); g.moveTo(0, -1); g.lineTo(0, -8.4); g.stroke(); g.lineWidth = .7;
  if (ni === 3){            /* dżonka: żagiel z listwami */
    g.fillStyle = col; g.beginPath(); g.moveTo(-.4, -8); g.lineTo(4.6, -7.2); g.lineTo(4.2, -2); g.lineTo(-.4, -2.4); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); for (j = 1; j <= 3; j++){ yy = -8 + j * 1.5; g.moveTo(-.4, yy + .2); g.lineTo(4.4, yy + .6); } g.stroke();
  } else if (ni === 4 || ni === 5){
    g.fillStyle = '#f1e6c4'; g.beginPath(); g.moveTo(.4, -8.4); g.quadraticCurveTo(6.2, -5, 4.8, -2); g.lineTo(.4, -2.2); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = col; g.fillRect(.4, -4.1, 4.3, 1.1);
  } else {
    g.fillStyle = ni === 1 ? '#f1ead8' : (ni === 2 ? '#d9d2c0' : '#efe7d2'); g.beginPath(); g.rect(-3.6, -8, 7.2, 5.4); g.fill(); g.stroke();
    g.fillStyle = col;
    if (ni === 1){ g.fillRect(-3.6, -8, 1.8, 5.4); g.fillRect(0, -8, 1.8, 5.4); }
    else if (ni === 2) g.fillRect(-3.6, -5.9, 7.2, 1.3);
    else { g.fillRect(-3.6, -8, 7.2, 1.4); g.beginPath(); g.moveTo(0, -8.4); g.lineTo(3.2, -9.6); g.lineTo(0, -10.4); g.closePath(); g.fill(); }
  }
  g.restore();
}
function drawFleet(g, x, y, col, selected, ni, cargoKind, u){
  if (window.IMEDIA && window.IMEDIA.fleet(g, x, y, col, selected, ni, cargoKind, u)) return;   /* grafika z folderu img/ */
  g.save(); g.translate(x, y);
  var gl = g.createRadialGradient(0, 0, 2, 0, 0, 24); gl.addColorStop(0, col + '66'); gl.addColorStop(1, col + '00');
  g.fillStyle = gl; g.beginPath(); g.arc(0, 0, 24, 0, 7); g.fill();
  if (selected){ g.strokeStyle = '#fff'; g.lineWidth = 1.8; g.beginPath(); g.ellipse(0, 5, 16, 10.5, 0, 0, 7); g.stroke(); }
  g.fillStyle = 'rgba(235,250,255,.22)'; g.beginPath(); g.ellipse(0, 7, 19, 6.5, 0, 0, 7); g.fill();
  [[0, -1], [-9, 2], [9, 2], [-5, 8], [5, 8]].forEach(function(p){ ship(g, p[0], p[1], .8, col, ni); });
  if (cargoKind){
    g.beginPath(); g.arc(12, -12, 6.6, 0, 7); g.fillStyle = '#f3e6c8'; g.fill(); g.strokeStyle = '#253243'; g.lineWidth = 1.2; g.stroke();
    g.font = '9px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#253243'; g.fillText(UIC[cargoKind] || '?', 12, -11.5);
  }
  g.restore();
}
function cargoKind(u){ var c = cargoOf(u)[0]; return c ? c.k : null; }

var _drawAny = window.drawAny;
window.drawAny = function(u, x, y, col, selected, frac, niOverride){
  if (u && u.emb) return;
  if (u && u.k === 'F'){
    var ni = niOverride == null ? ((S.pl[u.o] && S.pl[u.o].ni) || 0) : niOverride;
    drawFleet(cx, x, y, col, selected, ni, cargoKind(u), u); return;
  }
  return _drawAny.apply(this, arguments);
};

function dashHex(g, q, r, col, dot, pulse){
  var p = C(q, r); hex(p[0], p[1], R - 2); g.globalAlpha = pulse ? .28 + .18 * Math.sin(Date.now() / 250) : .3; g.fillStyle = col; g.fill(); g.globalAlpha = 1;
  g.setLineDash([5, 3]); g.strokeStyle = col; g.lineWidth = 2.5; g.stroke(); g.setLineDash([]);
  if (dot){ g.beginPath(); g.arc(p[0], p[1] + 8, 3, 0, 7); g.fillStyle = col; g.fill(); }
}
function paintPorts(V, selF){
  if (!S || !S.pl || typeof cv === 'undefined' || !boardW) return;
  var g = cv.getContext('2d'), pr = cv.width / boardW, mi = me(), prev = cx;
  g.save(); g.setTransform(pr, 0, 0, pr, 0, 0); cx = g;
  try {
    S.cities.forEach(function(c){
      if (!c.port || (V && !V[c.r * S.w + c.q])) return;
      var p = C(c.q, c.r), x = p[0] + 13, y = p[1] + 8;
      g.fillStyle = '#7a5a34'; g.strokeStyle = '#2b1d0e'; g.lineWidth = 1; g.beginPath(); g.rect(x - 6, y - 1.5, 12, 3.5); g.fill(); g.stroke();
      g.font = '10px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f6e9c6'; g.fillText('⚓', x, y - 6);
    });
  } finally { cx = prev; g.restore(); }
}
/* ---------- floty i podświetlenia na osobnej nakładce NAD shaderami wody (imperia-fx.js) ---------- */
var LASTV = null, oc = null, og = null;
function ensureOv(){
  if (oc) return;
  var st = document.createElement('style');
  st.textContent = '#iport{position:fixed;z-index:4;pointer-events:none;display:none}';
  document.head.appendChild(st);
  oc = document.createElement('canvas'); oc.id = 'iport'; oc.setAttribute('aria-hidden', 'true');
  document.body.appendChild(oc); og = oc.getContext('2d');
}
var lastFleetFrame = 0, fleetViewKey = null;
function ovFrame(ts){
  requestAnimationFrame(ovFrame);
  var wrap = document.getElementById('wrap'), game = document.getElementById('game'), map = document.getElementById('cv');
  var on = S && S.pl && S.units && wrap && game && map && game.style.display !== 'none' && !document.hidden && !(typeof FZ !== 'undefined' && FZ) && typeof boardW !== 'undefined' && boardW &&
    (S.units.some(function(u){ return u.k === 'F' && !u.emb; }) || (window.CUTB && window.CUTB.length > 0));
  if (!on){ if (oc && oc.style.display !== 'none') oc.style.display = 'none'; return; }
  ensureOv();
  var rc = frameRect(wrap), cr = frameRect(map);
  if (rc.width < 10 || rc.height < 10){ oc.style.display = 'none'; return; }
  var viewKey = [rc.left,rc.top,rc.width,rc.height,cr.left,cr.top,cr.width].join('|');
  if (viewKey === fleetViewKey && ts-lastFleetFrame < 16) return;
  fleetViewKey = viewKey; lastFleetFrame = ts;
  var dpr = Math.min(2, window.devicePixelRatio || 1), cw = Math.round(rc.width * dpr), ch = Math.round(rc.height * dpr);
  if (oc.width !== cw || oc.height !== ch){ oc.width = cw; oc.height = ch; }
  if (oc.style.display !== 'block') oc.style.display = 'block'; placeBox(oc, rc.left, rc.top, rc.width, rc.height);
  var g = og, z = (typeof zoom !== 'undefined' ? zoom : 1), V = LASTV, mi = me(), prev = cx;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, oc.width, oc.height);
  g.setTransform(dpr * z, 0, 0, dpr * z, dpr * (cr.left - rc.left), dpr * (cr.top - rc.top));
  cx = g;
  try {
    var selF = null;
    if (sel && sel.k === 'u'){ selF = S.units.find(function(u){ return u.id === sel.id; }); if (!(selF && selF.k === 'F' && selF.o === mi)) selF = null; }
    if (selF && mineTurn()){
      var sp = C(selF.q, selF.r); hex(sp[0], sp[1], R - 1); g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke();
      var hasC = cargoOf(selF).length > 0;
      var anyLoaded = S.units.some(function(x){ return x.k === 'F' && x.o === mi && x.q === selF.q && x.r === selF.r && cargoOf(x).length; });
      NB(selF.r).forEach(function(d){
        var q = selF.q + d[0], r = selF.r + d[1];
        if (q < 0 || r < 0 || q >= S.w || r >= S.h) return;
        if (S.units.some(function(x){ return x.o !== mi && x.q === q && x.r === r; })) return;
        if (tt(q, r) < 2){ if (anyLoaded && selF.mp >= spdCost(S.pl[mi].ni) - 1e-6) dashHex(g, q, r, '#ffffff', true); }
        else if (hasC && !S.cities.some(function(c){ return c.o !== mi && c.q === q && c.r === r; })) dashHex(g, q, r, '#7dffa0', true);
      });
    }
    var selU = (sel && sel.k === 'u') ? S.units.find(function(u){ return u.id === sel.id; }) : null;
    if (selU && mineTurn()) boardable(selU, mi).forEach(function(p){
      dashHex(g, p[0], p[1], '#7dffa0', false, true);
      var c = C(p[0], p[1]); g.save(); g.font = 'bold 8px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 2.4; g.strokeStyle = 'rgba(8,15,24,.95)'; g.fillStyle = '#d7ffe2';
      g.strokeText('wsiądź ⚓', c[0], c[1] - 17); g.fillText('wsiądź ⚓', c[0], c[1] - 17); g.restore();
    });
    var gr = {};
    S.units.forEach(function(u){ if (u.k !== 'F' || u.emb) return; var k = u.r * S.w + u.q; if (V && !V[k]) return; (gr[k] = gr[k] || []).push(u); });
    Object.keys(gr).forEach(function(k){
      var all = gr[k], m = all.length;
      /* jeden statek na heks, niezależnie ile flot – rośnie tylko liczba w odznace */
      var selId = (sel && sel.k === 'u') ? sel.id : -1;
      var one = all.find(function(u){ return u.id === selId; }) || all[0], list = [one];
      var pp = unitPos(one), col = N[S.pl[one.o].ni].c;
      var screenX = cr.left-rc.left+pp[0]*z, screenY = cr.top-rc.top+pp[1]*z;
      if (screenX < -120*z || screenY < -60*z || screenX > rc.width+120*z || screenY > rc.height+60*z) return;
      g.save(); g.translate(pp[0], pp[1]); g.globalAlpha = (one.o === mi && one.mp <= .001) ? .62 : 1;
      drawFleet(g, 0, 0, col, one.id === selId, S.pl[one.o].ni, cargoKind(one), one); g.restore();
      var p0 = unitPos(list[0]), bx = p0[0] + 13, by = p0[1] + 15, txt = '\u26f5' + (m * FLEET_SHIPS);
      g.save(); g.font = 'bold 9px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f3e6c8'; g.strokeStyle = '#253243'; g.lineWidth = 1.3;
      g.beginPath(); var bw = Math.max(18, 10 + String(m * FLEET_SHIPS).length * 6); g.rect(bx - bw / 2, by - 6, bw, 12); g.fill(); g.stroke(); g.fillStyle = '#253243'; g.fillText(txt, bx, by + .5); g.restore();
    });
    /* znaczniki okrążenia „!” – na nakładce nad wodą, żeby shader wody nie zasłaniał ich połowy */
    (window.CUTB || []).forEach(function(b){
      g.save(); g.beginPath(); g.arc(b[0], b[1], 8.5, 0, 7); g.fillStyle = '#d62d20'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.8; g.stroke();
      g.font = 'bold 13px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText('!', b[0], b[1] + .5); g.restore();
    });
  } finally { cx = prev; }
}
requestAnimationFrame(ovFrame);

function hookDraw(){
  var orig = window.draw; if (typeof orig !== 'function' || orig.__port) return;
  var w = function(V){
    LASTV = V;
    var units = null, savedSel = sel, hid = false, selF = null, res;
    try {
      if (S && S.units && S.pl){
        units = S.units;
        if (units.some(function(u){ return u.emb; })){ S.units = units.filter(function(u){ return !u.emb; }); hid = true; }
        if (sel && sel.k === 'u'){
          selF = units.find(function(u){ return u.id === sel.id; });
          if (selF && selF.k === 'F' && selF.o === me()) sel = null; else selF = null;
        }
      }
    } catch (e) { selF = null; }
    try { res = orig.apply(this, arguments); }
    finally { if (hid) S.units = units; if (selF) sel = savedSel; }
    try { paintPorts(V, selF); } catch (e) { if (window.console) console.warn('Imperia porty (rysowanie):', e); }
    return res;
  };
  w.__port = true; w.__ifx = true; w.__fog = true;
  window.draw = w;
}
hookDraw();
/* ---------- AI: umiejętności, porty, floty i desanty ----------
   AI kupuje umiejętności z drzewka (gospodarka najpierw; gdy ma miasto nad wodą – dąży do umiejętności Port),
   buduje porty i floty, ładuje wojska na statki, płynie do wrogich/nieznanych wybrzeży i wysadza desant. */
function aiSkills(p){
  var P = S.pl[p]; if (typeof skStates !== 'function') return;
  var mine = S.cities.filter(function(c){ return c.o === p; }).length, reserve = 14 + 4 * mine, guard = 3;
  if (income(p) < 1 && (P.g || 0) < 120) return;
  var BASE = {inc: 10, disc: 6, atk: 6, def: 5, fort: 4, hp: 5, vis: 4, mov: 5, dmg: 5, crit: 4, rng: 3, bmov: 3, loot: 3, amb: 2, wall: 3, cinc: 8, upk: 6, port: 9};
  while (guard-- > 0){
    var info = skStates(p), byId = {}, anc = {};
    info.nodes.forEach(function(n){ byId[n.id] = n; });
    var wantPort = !hasPortSkill(p) && S.round >= 4 && !!aiSeaPlan(p);   /* port tylko wtedy, gdy flota ma realny sens */
    if (wantPort){
      var pn = info.nodes.filter(function(n){ return n.key === 'port'; })[0], stack = pn ? [pn] : [];
      while (stack.length){ var x = stack.pop(); anc[x.id] = 1; (x.par || []).forEach(function(i){ if (byId[i] && !anc[i]) stack.push(byId[i]); }); }
    }
    var best = null, bs = -1e9;
    info.nodes.forEach(function(n){
      if (info.st[n.id] !== 'av') return;
      var sc = (BASE[n.key] || 2) - n.cost * .04 + (anc[n.id] ? 30 : 0) + Math.random() * 1.5;
      if (sc > bs){ bs = sc; best = n; }
    });
    if (!best || (P.g || 0) < best.cost + reserve) break;
    P.g -= best.cost; (P.sk = P.sk || []).push(best.id);
  }
}
function waterBfs(sq, sr, occ){
  var dist = {}, prev = {}, qu = [[sq, sr]]; dist[sr * S.w + sq] = 0;
  for (var i = 0; i < qu.length && i < 2500; i++){
    var c = qu[i], d0 = dist[c[1] * S.w + c[0]], nb = NB(c[1]);
    for (var j = 0; j < nb.length; j++){
      var q = c[0] + nb[j][0], r = c[1] + nb[j][1]; if (q < 0 || r < 0 || q >= S.w || r >= S.h || tt(q, r) >= 2) continue;
      var k = r * S.w + q; if (dist[k] !== undefined || occ[k]) continue;
      dist[k] = d0 + 1; prev[k] = c[1] * S.w + c[0]; qu.push([q, r]);
    }
  }
  return {dist: dist, prev: prev};
}
function landDist(sq, sr, keys){
  var dist = {}, qu = [[sq, sr]]; dist[sr * S.w + sq] = 0;
  for (var i = 0; i < qu.length; i++){
    var c = qu[i], d0 = dist[c[1] * S.w + c[0]]; if (keys[c[1] * S.w + c[0]]) return d0;
    var nb = NB(c[1]);
    for (var j = 0; j < nb.length; j++){
      var q = c[0] + nb[j][0], r = c[1] + nb[j][1]; if (q < 0 || r < 0 || q >= S.w || r >= S.h || tt(q, r) < 2 || hmAt(q, r)) continue;
      var k = r * S.w + q; if (dist[k] !== undefined) continue; dist[k] = d0 + 1; qu.push([q, r]);
    }
  }
  return Infinity;
}
function aiLandTargets(p){
  var sn = S.pl[p].seen || '', t = [], i;
  S.cities.forEach(function(c){ if (c.o !== p && sn[c.r * S.w + c.q] === '1') t.push([c.q, c.r]); });
  if (!t.length && S.round >= 6){
    var un = [];
    for (i = 0; i < S.w * S.h; i++) if (sn[i] !== '1' && +S.t[i] >= 2 && +S.t[i] !== 4) un.push(i);
    for (i = 0; i < 30 && un.length; i++){ var k = un.splice(Math.floor(Math.random() * un.length), 1)[0]; t.push([k % S.w, Math.floor(k / S.w)]); }
  }
  return t;
}
function aiBestLanding(p, f, tg, occ){
  var bf = waterBfs(f.q, f.r, occ), best = null, bs = 1e9;
  Object.keys(bf.dist).forEach(function(k){
    var wq = k % S.w, wr = (k - wq) / S.w;
    NB(wr).forEach(function(d){
      var lq = wq + d[0], lr = wr + d[1]; if (lq < 0 || lr < 0 || lq >= S.w || lr >= S.h || tt(lq, lr) < 2 || hmAt(lq, lr) || occ[lr * S.w + lq]) return;
      var dd = 99; for (var i = 0; i < tg.length; i++){ var h = HD(lq, lr, tg[i][0], tg[i][1]); if (h < dd) dd = h; }
      var sc = bf.dist[k] * .6 + dd * 1.4;
      if (sc < bs){ bs = sc; best = {w: [wq, wr], l: [lq, lr], steps: bf.dist[k], dd: dd, bf: bf}; }
    });
  });
  return best;
}
/* ---------- AI: czy flota ma sens? ----------
   Port i statki AI buduje WYŁĄCZNIE, gdy znane wrogie miasta są nieosiągalne lądem (inna wyspa) albo – po 10. rundzie –
   gdy cała nieodkryta lądowa reszta mapy jest za wodą. Gdy wróg jest osiągalny pieszo, armia idzie lądem i nie marnuje złota na statki.
   wave = ile statków (po 1 oddziale) potrzeba na jedną falę desantu. */
var _seaC = {};
function aiSeaPlan(p){
  var key = p + ':' + S.round + ':' + S.cities.length + ':' + S.turn;
  if (_seaC.k === key) return _seaC.v;
  _seaC = {k: key, v: null};
  try { _seaC.v = aiSeaPlan0(p); } catch (e) { _seaC.v = null; }
  return _seaC.v;
}
function aiSeaPlan0(p){
  var P = S.pl[p], mine = S.cities.filter(function(c){ return c.o === p; }), i;
  if (!mine.length || !mine.some(function(c){ return coastal(c.q, c.r); })) return null;
  var sn = P.seen || '', keys = {}, tg = [], explore = false;
  S.cities.forEach(function(c){ if (c.o !== p && !isAlly(c.o, p) && sn[c.r * S.w + c.q] === '1'){ keys[c.r * S.w + c.q] = 1; tg.push([c.q, c.r]); } });
  if (!tg.length){
    if (S.round < 10) return null;
    var un = [];
    for (i = 0; i < S.w * S.h; i++) if (sn[i] !== '1' && +S.t[i] >= 2 && +S.t[i] !== 4){ keys[i] = 1; un.push(i); }
    if (!un.length) return null;
    for (i = 0; i < 30 && un.length; i++){ var k = un.splice(Math.floor(Math.random() * un.length), 1)[0]; tg.push([k % S.w, Math.floor(k / S.w)]); }
    explore = true;
  }
  var best = Infinity;
  mine.forEach(function(c){ var d = landDist(c.q, c.r, keys); if (d < best) best = d; });
  if (best !== Infinity) return null;                      /* da się dojść lądem – żadnych statków */
  var est = Math.min(10, 2 + Math.floor(S.round / 8));
  return {tg: tg, explore: explore, wave: explore ? 3 : Math.max(4, Math.min(8, Math.ceil(est * 1.3) + 2))};
}
function aiShipHome(f, ports, occ, cst){
  if (f.mp < cst - 1e-6 || ports.some(function(c){ return adjXY(f, c.q, c.r); })) return;
  var bf = waterBfs(f.q, f.r, occ), best = null, bd = 1e9;
  ports.forEach(function(c){ NB(c.r).forEach(function(d){
    var q = c.q + d[0], r = c.r + d[1]; if (q < 0 || r < 0 || q >= S.w || r >= S.h || tt(q, r) >= 2) return;
    var k = r * S.w + q; if (bf.dist[k] !== undefined && bf.dist[k] < bd){ bd = bf.dist[k]; best = k; }
  }); });
  if (best === null) return;
  var path = [], k = best, k0 = f.r * S.w + f.q, guard = 400;
  while (k !== k0 && k !== undefined && guard--){ path.push(k); k = bf.prev[k]; }
  path.reverse();
  for (var i = 0; i < path.length; i++){
    if (f.mp < cst - 1e-6) break;
    var q = path[i] % S.w, r = (path[i] - q) / S.w, old = {q: f.q, r: f.r};
    f.q = q; f.r = r; f.mp = r2(f.mp - cst);
    try { animateMove(f, old, {q: q, r: r}); } catch (e) {}
  }
}
function aiNavy(p){
  var P = S.pl[p]; if (!P || !P.ai || P.alive === false) return;
  aiSkills(p);
  var mem = window.aiMem ? window.aiMem(p) : {}, mine = S.cities.filter(function(c){ return c.o === p; });
  if (!mine.length || !hasPortSkill(p)) return;
  var sea = aiSeaPlan(p);
  if (!sea){ mem.inv = 0; mem.wave = 0; return; }       /* wróg osiągalny lądem albo brak celu: nie budujemy ani nie wysyłamy statków */
  mem.wave = sea.wave;
  var ports = mine.filter(function(c){ return c.port; }), ml = milCount(p);
  if (!ports.length && S.round >= 3 && ml >= sea.wave + 1 && (P.g || 0) >= PORT_COST + 30){
    var cand = mine.filter(function(c){ return !c.port && coastal(c.q, c.r) && waterSpot(S, p, c.q, c.r); });
    if (cand.length){
      var dt = function(c){ var d = 99; sea.tg.forEach(function(t){ d = Math.min(d, HD(c.q, c.r, t[0], t[1])); }); return d; };
      cand.sort(function(a, b){ return dt(a) - dt(b) || Math.random() - .5; });
      cand[0].port = 1; P.g -= PORT_COST; ports.push(cand[0]);
    }
  }
  if (!ports.length) return;
  var fl = S.units.filter(function(u){ return u.o === p && u.k === 'F'; }), queued = (S.q || []).filter(function(x){ return x.o === p && x.k === 'F'; }).length, price = unitPrice(p, 'F');
  /* statki kupujemy tylko, gdy jest czym je załadować (armia ≥ fala + 2) i stać nas na utrzymanie */
  if (fl.length + queued < sea.wave && ml >= sea.wave + 2 && income(p) >= 4 && (P.g || 0) >= price + 25){
    var pc = ports.filter(function(c){ return waterSpot(S, p, c.q, c.r); });
    if (pc.length){ var c2 = pc[Math.floor(Math.random() * pc.length)]; P.g -= price; (S.q = S.q || []).push({o: p, k: 'F', q: c2.q, r: c2.r}); }
  }
  aiFleetOps(p, fl, ports, mem, sea);
}
function aiFleetOps(p, fl, ports, mem, sea){
  if (!fl.length) return;
  var occ = {}, ni = S.pl[p].ni, cst = spdCost(ni);
  S.units.forEach(function(u){ if (u.o !== p && !u.emb) occ[u.r * S.w + u.q] = 1; });
  S.cities.forEach(function(c){ if (c.o !== p) occ[c.r * S.w + c.q] = 1; });
  var tg = sea.tg; if (!tg.length){ mem.inv = 0; return; }
  var loaded = fl.filter(function(f){ return cargoOf(f).length; }), empty = fl.filter(function(f){ return !cargoOf(f).length; });
  var ref = loaded[0] || fl[0], plan = aiBestLanding(p, ref, tg, occ); if (!plan) return;
  var hub = ports.slice().sort(function(a, b){ return HD(a.q, a.r, ref.q, ref.r) - HD(b.q, b.r, ref.q, ref.r); })[0];
  var go = true;
  mem.inv = 1; mem.hub = [hub.q, hub.r];
  empty.forEach(function(f){ aiShipHome(f, ports, occ, cst); });   /* po desancie statki wracają do portu po następną falę */
  /* załadunek: oddziały stojące na polu sąsiadującym z pustą flotą (nie ostatni obrońca miasta, bez kawalerii) */
  if (go) empty.forEach(function(f){
    var c = S.units.filter(function(u){
      if (u.o !== p || u.emb || u.k === 'F' || u.k === 'K' || u.k === 'S' || !(u.mp > 0) || !adjXY(u, f.q, f.r) || !MIL(u.k)) return false;
      var here = S.units.filter(function(x){ return x.o === p && MIL(x.k) && !x.emb && x.q === u.q && x.r === u.r; }).length, isCity = S.cities.some(function(k){ return k.o === p && k.q === u.q && k.r === u.r; });
      return here >= 2 || !isCity;
    })[0];
    if (c){ c.emb = f.id; c.q = f.q; c.r = f.r; c.mp = 0; }
  });
  loaded = fl.filter(function(f){ return cargoOf(f).length; });
  if (!loaded.length) return;
  var need = Math.min(fl.length, sea.wave); mem.wt = (mem.wt || 0) + 1;
  if (loaded.length < need && mem.wt < 6) return;   /* płyną razem, całą falą */
  mem.wt = 0;
  loaded.forEach(function(f){
    var pl = aiBestLanding(p, f, tg, occ); if (!pl) return;
    var path = [], k = pl.w[1] * S.w + pl.w[0], k0 = f.r * S.w + f.q, guard = 400;
    while (k !== k0 && k !== undefined && guard--){ path.push(k); k = pl.bf.prev[k]; }
    path.reverse();
    for (var i = 0; i < path.length; i++){
      if (f.mp < cst - 1e-6) break;
      var q = path[i] % S.w, r = (path[i] - q) / S.w, old = {q: f.q, r: f.r};
      f.q = q; f.r = r; cargoOf(f).forEach(function(c){ c.q = q; c.r = r; }); f.mp = r2(f.mp - cst);
      try { animateMove(f, old, {q: q, r: r}); } catch (e) {}
    }
    if (f.q === pl.w[0] && f.r === pl.w[1]){
      var spots = [pl.l].concat(NB(f.r).map(function(d){ return [f.q + d[0], f.r + d[1]]; })).filter(function(t){ return t[0] >= 0 && t[1] >= 0 && t[0] < S.w && t[1] < S.h && tt(t[0], t[1]) >= 2 && !hmAt(t[0], t[1]) && !occ[t[1] * S.w + t[0]]; });
      var u = cargoOf(f)[0];
      if (u && spots.length){
        var old2 = {q: f.q, r: f.r}; delete u.emb; u.q = spots[0][0]; u.r = spots[0][1]; u.mp = 0;
        if (u.k !== 'C') claim(u.o, u.q, u.r, 0, 1);
        try { animateMove(u, old2, {q: u.q, r: u.r}); } catch (e) {}
      }
    }
  });
}
/* uczenie z bitew: AI dostosowuje agresję i skład armii do tego, z kim walczyło */
function aiLearnBattle(){
  var Bt = FZ && FZ.battle; if (!Bt || Bt.phase !== 'over' || Bt.__ail || !window.aiMem) return; Bt.__ail = true;
  [0, 1].forEach(function(side){
    var p = side ? Bt.defP : Bt.atkP; if (p == null || !S.pl[p] || !S.pl[p].ai) return;
    var m = window.aiMem(p), won = Bt.win === side, foeIds = side ? Bt.atkIds : Bt.defIds, c = {W: 0, A: 0, K: 0}, n = 0;
    (foeIds || []).forEach(function(id){ var u = S.units.find(function(x){ return x.id == id; }); if (u && c[u.k] != null){ c[u.k]++; n++; } });
    m.ag = Math.max(.6, Math.min(1.5, m.ag * (won ? 1.07 : .88)));
    if (n){
      if (c.A / n >= .4) m.w.K = Math.min(2, m.w.K * 1.15);
      if (c.K / n >= .3) m.w.W = Math.min(2, m.w.W * 1.15);
      if (c.W / n >= .6) m.w.A = Math.min(2, m.w.A * 1.15);
    }
    ['W', 'A', 'K'].forEach(function(k){ m.w[k] = Math.max(.6, 1 + (m.w[k] - 1) * .97); });
  });
}
var _fbAI = window.finishBattle;
if (typeof _fbAI === 'function' && !_fbAI.__ail){
  window.finishBattle = function(){ try { aiLearnBattle(); } catch (e) {} return _fbAI.apply(this, arguments); };
  window.finishBattle.__ail = true;
}
var _runAI3 = window.runAI;
if (typeof _runAI3 === 'function'){
  window.runAI = function(){
    try { if (S && S.pl[S.turn] && S.pl[S.turn].ai) aiNavy(S.turn); } catch (e) { if (window.console) console.warn('Imperia AI (flota):', e); }
    return _runAI3.apply(this, arguments);
  };
}
window.IPORT = {drawFleet: drawFleet, shipOf: shipOf};

try { if (S && S.pl && typeof draw === 'function') draw(vision(meIdx())); } catch (e) {}
})();
