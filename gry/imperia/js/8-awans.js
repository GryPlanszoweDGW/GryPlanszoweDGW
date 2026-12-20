/* >>>>>>>>>> imperia-awans.js <<<<<<<<<< */
/* ==========================================================
   Imperia – AWANS DOWÓDCÓW (doświadczenie + własne drzewko)
   • Dowódca zdobywa XP po każdej bitwie, w której przeżył: 10 + 6 za każdego zabitego wroga + 15 za wygraną.
   • Każdy poziom daje 1 punkt do wydania w drzewku dowódcy (przycisk „⭐ Awans” w nagłówku).
   • 3 ścieżki po 3 stopnie: ⚔️ Szarża · 🛡️ Bastion · 🧭 Strateg. Punktów jest mniej niż węzłów (max 8) – trzeba wybierać.
   • Postęp jest zapisany na jednostce (u.cxp, u.csk) – ginie razem z dowódcą, jak reszta jego danych.
   • AI wydaje punkty automatycznie. Nie zmienia plików 1–7 – podpina się pod finishBattle(), ustat(), skB(), runAI().
   ========================================================== */
(function(){
'use strict';

var XP_AT = [0, 15, 35, 60, 90, 125, 165, 210, 260];   /* próg XP dla poziomu 1..9 (poziom 1 = start) */
var MAXLV = XP_AT.length;                                 /* 9 poziomów → 8 punktów */

/* self: bonus osobisty · aura: sojusznicy ≤2 pola · glob: bonus królestwa (jak w skB) */
var TREE = [
  {k:'a', n:'Szarża', ic:'⚔️', nodes:[
    {id:'a1', n:'Ostre Miecze',   ic:'🗡️', self:{atk:1}, d:'+1 atak dowódcy'},
    {id:'a2', n:'Cios Zabójcy',   ic:'💥', self:{dmg:1}, d:'+6 obrażeń dowódcy', req:'a1'},
    {id:'a3', n:'Okrzyk Bojowy',  ic:'📯', aura:{atk:1}, d:'+1 atak sojuszników w promieniu 2 pól', req:'a2'}]},
  {k:'b', n:'Bastion', ic:'🛡️', nodes:[
    {id:'b1', n:'Hartowana Zbroja', ic:'🛡️', self:{def:1}, d:'+1 obrona dowódcy'},
    {id:'b2', n:'Twardy Żołnierz',  ic:'❤️', self:{hp:3},  d:'+24 HP dowódcy', req:'b1'},
    {id:'b3', n:'Mur Tarcz',        ic:'🏰', aura:{def:1}, d:'+1 obrona sojuszników w promieniu 2 pól', req:'b2'}]},
  {k:'c', n:'Strateg', ic:'🧭', nodes:[
    {id:'c1', n:'Szybki Marsz',   ic:'👟', self:{mov:1}, d:'+1 ruch dowódcy w bitwie'},
    {id:'c2', n:'Kontrybucje',    ic:'💰', glob:{inc:1},  d:'+1 złota na turę, dopóki żyje', req:'c1'},
    {id:'c3', n:'Prawo Łupu',     ic:'💎', glob:{loot:1}, d:'+1 złota za każdego zabitego wroga', req:'c2'}]}
];
var NODE = {};
TREE.forEach(function(b){ b.nodes.forEach(function(n){ n.br = b.k; NODE[n.id] = n; }); });

/* ---------- dane ---------- */
function defs(){ return (window.CMD && window.CMD.defs) || {}; }
function lvOf(xp){ var l = 1; for (var i = 1; i < MAXLV; i++) if ((xp || 0) >= XP_AT[i]) l = i + 1; return l; }
function spent(u){ return (u.csk || []).length; }
function pts(u){ return Math.max(0, lvOf(u.cxp) - 1 - spent(u)); }
function has(u, id){ return (u.csk || []).indexOf(id) >= 0; }
function cmUnits(pi){
  if (!S || !S.units) return [];
  return S.units.filter(function(u){ return u.cm && u.o === pi && defs()[u.cm]; });
}
function addXp(u, n){
  var before = lvOf(u.cxp); u.cxp = (u.cxp || 0) + n;
  return lvOf(u.cxp) - before;                      /* ile poziomów zdobył */
}
function canBuy(u, id){
  var n = NODE[id]; if (!n || has(u, id) || pts(u) < 1) return false;
  return !n.req || has(u, n.req);
}
function buy(u, id, byAI){
  if (!canBuy(u, id)) return false;
  u.csk = (u.csk || []).concat(id);
  if (!byAI){ try { sfx('build'); } catch (e) {} try { save(); } catch (e) {} }
  return true;
}
function bonus(u, part){                            /* suma bonusów z drzewka: part = self|aura|glob */
  var t = {};
  (u.csk || []).forEach(function(id){
    var n = NODE[id]; if (!n || !n[part]) return;
    Object.keys(n[part]).forEach(function(k){ t[k] = (t[k] || 0) + n[part][k]; });
  });
  return t;
}

/* ---------- XP po bitwie ---------- */
var _fin = window.finishBattle;
if (typeof _fin === 'function'){
  window.finishBattle = function(){
    var note = '';
    try {
      var Bt = FZ && FZ.battle;
      if (Bt && Bt.phase === 'over' && !Bt.fin){
        var alive = {}; Bt.units.forEach(function(u){ alive[u.gid] = 1; });
        var dead = [0, 0];
        Bt.atkIds.forEach(function(i){ if (!alive[i]) dead[0]++; });
        Bt.defIds.forEach(function(i){ if (!alive[i]) dead[1]++; });
        var mi = -1; try { mi = meIdx(); } catch (e) {}
        Bt.units.forEach(function(bu){
          var g = S.units.find(function(y){ return y.id === bu.gid; });
          if (!g || !g.cm || !defs()[g.cm]) return;
          var kills = dead[1 - bu.side], won = Bt.win === bu.side && !Bt.retreat;
          var gain = Bt.retreat ? 5 : 10 + 6 * kills + (won ? 15 : 0);
          var up = addXp(g, gain);
          if (g.o === mi){
            note += ' ⭐ ' + defs()[g.cm].n + ' +' + gain + ' XP' + (up ? ' – NOWY POZIOM (' + lvOf(g.cxp) + ')!' : '.');
          } else if (S.pl[g.o] && S.pl[g.o].ai) aiSpend(g);
        });
      }
    } catch (e) {}
    var r = _fin.apply(this, arguments);
    try { if (note){ msg = (msg || '') + note; render(); } } catch (e) {}
    return r;
  };
}

/* ---------- bonusy w bitwie przez ustat() ---------- */
var _ustat = window.ustat;
if (typeof _ustat === 'function'){
  window.ustat = function(Bt, u){
    var st = _ustat.apply(this, arguments);
    try {
      var cl = (typeof FZ !== 'undefined' && FZ && FZ.battle === Bt && FZ.cells) ? FZ.cells : null;
      var me = cl && cl[u.cell], ad = {atk: 0, def: 0};
      Bt.units.forEach(function(e){
        if (e.side !== u.side) return;
        var g = S.units.find(function(y){ return y.id === e.gid; });
        if (!g || !g.cm || !g.csk || !g.csk.length) return;
        if (e.id === u.id){
          var s = bonus(g, 'self');
          if (s.atk) st.atk += s.atk; if (s.def) st.def += s.def; if (s.hp) st.hp += s.hp * HP_PT;
          if (s.dmg) st.db += s.dmg * DMG_PT; if (s.mov) st.mov += s.mov;
        } else if (cl && me && cl[e.cell] && hd(cl[e.cell], me) <= 2){
          var a = bonus(g, 'aura'); ad.atk += a.atk || 0; ad.def += a.def || 0;
        }
      });
      st.atk += Math.min(2, ad.atk); st.def += Math.min(2, ad.def);
    } catch (e) {}
    return st;
  };
}

/* ---------- bonusy królestwa przez skB() ---------- */
var _skB = window.skB;
if (typeof _skB === 'function'){
  window.skB = function(pi, key){
    var v = _skB.apply(this, arguments);
    try { cmUnits(pi).forEach(function(u){ var g = bonus(u, 'glob'); if (g[key]) v += g[key]; }); } catch (e) {}
    return v;
  };
}

/* ---------- AI: wydaje punkty ---------- */
function aiSpend(u){
  var guard = 12;
  while (pts(u) > 0 && guard--){
    var opts = Object.keys(NODE).filter(function(id){ return canBuy(u, id); });
    if (!opts.length) break;
    buy(u, opts[Math.floor(Math.random() * opts.length)], true);
  }
}
var _runAI = window.runAI;
if (typeof _runAI === 'function'){
  window.runAI = function(){
    try { if (S && S.pl[S.turn] && S.pl[S.turn].ai) cmUnits(S.turn).forEach(aiSpend); } catch (e) {}
    return _runAI.apply(this, arguments);
  };
}

/* ---------- interfejs ---------- */
var css = document.createElement('style');
css.textContent = [
  '#lvBtn{position:relative}',
  '#lvBtn.dot::after{content:"";position:absolute;right:-3px;top:-3px;width:9px;height:9px;background:#f0a030;border-radius:50%;box-shadow:0 0 8px #f0a030}',
  '#lvOv{position:fixed;inset:0;z-index:61;background:radial-gradient(ellipse at 50% 0,rgba(40,30,12,.55),rgba(4,8,14,.9));backdrop-filter:blur(3px);display:none;overflow:auto;padding:16px;-webkit-overflow-scrolling:touch}',
  '#lvOv.on{display:block}',
  '#lvBox{max-width:900px;margin:0 auto;background:linear-gradient(180deg,#1b2a42,#121d30);border:1px solid rgba(240,204,131,.35);border-radius:20px;padding:20px;box-shadow:0 30px 80px rgba(0,0,0,.6);color:var(--fg,#e8edf5)}',
  '#lvBox .lvtop{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding-bottom:12px;border-bottom:1px solid rgba(240,204,131,.2)}',
  '#lvBox h2{margin:0;font-size:22px;color:#f6dfa6}',
  '#lvBox .lvsub{color:var(--muted,#9aa9bd);font-size:12.5px;line-height:1.55;margin:12px 0 4px}',
  '.lvc{margin-top:14px;border-radius:16px;border:1px solid rgba(164,184,211,.18);background:rgba(8,15,27,.8);padding:14px}',
  '.lvc.pt{border-color:rgba(240,204,131,.7);box-shadow:0 0 22px rgba(240,204,131,.15)}',
  '.lvh{display:flex;gap:12px;align-items:center;flex-wrap:wrap}',
  '.lvh .lvnm{flex:1 1 180px}',
  '.lvh b{font-size:17px;color:#f6dfa6}',
  '.lvh small{display:block;color:#9aa9bd}',
  '.lvlv{padding:5px 12px;border-radius:999px;font-weight:800;font-size:13px;background:rgba(240,204,131,.95);color:#3a2a10}',
  '.lvpt{padding:5px 12px;border-radius:999px;font-weight:800;font-size:13px;background:rgba(125,220,160,.15);border:1px solid rgba(125,220,160,.5);color:#9fe8b8}',
  '.lvbar{height:9px;border-radius:9px;background:rgba(255,255,255,.08);overflow:hidden;margin:10px 0 2px}',
  '.lvbar i{display:block;height:100%;background:linear-gradient(90deg,#b9873e,#f6dfa6);transition:width .4s}',
  '.lvxp{font-size:11.5px;color:#9aa9bd}',
  '.lvtree{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:12px}',
  '.lvbr{display:flex;flex-direction:column;gap:6px;align-items:stretch}',
  '.lvbr h4{margin:0 0 2px;text-align:center;font-size:12px;letter-spacing:.8px;text-transform:uppercase;color:#d3c19a}',
  '.lvn{position:relative;display:flex;gap:8px;align-items:center;text-align:left;padding:8px 9px;border-radius:12px;border:1px solid rgba(164,184,211,.2);background:rgba(14,24,40,.9);color:inherit;font:inherit;cursor:pointer}',
  '.lvn+.lvn::before{content:"";position:absolute;left:50%;top:-7px;width:2px;height:7px;background:rgba(164,184,211,.3)}',
  '.lvn .ic{font-size:20px;flex:0 0 auto}',
  '.lvn b{display:block;font-size:12.5px}',
  '.lvn small{display:block;font-size:11px;color:#9aa9bd;line-height:1.35}',
  '.lvn.own{border-color:#f0cc83;background:rgba(240,204,131,.16);cursor:default}',
  '.lvn.can{border-color:rgba(125,220,160,.7);box-shadow:0 0 14px rgba(125,220,160,.2)}',
  '.lvn.can:hover{transform:translateY(-2px)}',
  '.lvn.lock{opacity:.45;cursor:not-allowed}',
  '@media(max-width:560px){.lvtree{grid-template-columns:1fr}.lvn+.lvn::before{display:none}#lvBox{padding:14px}}'
].join('\n');
document.head.appendChild(css);

var ov = document.createElement('div'); ov.id = 'lvOv'; ov.innerHTML = '<div id="lvBox"></div>';
document.body.appendChild(ov);
var box = ov.firstChild, lastHtml = '';

function show(){
  try { return !!(S && S.pl && !spec && meIdx() >= 0 && getComputedStyle(document.getElementById('game')).display !== 'none'); } catch (e) { return false; }
}
function face(id, px){
  var f = window.CMD && window.CMD.portraits && window.CMD.portraits[id], d = defs()[id];
  return '<span class="cmface" style="width:' + px + 'px;height:' + px + 'px;flex:0 0 ' + px + 'px">' +
    (f ? '<img src="' + f + '" alt="" draggable="false">' : '<i>' + (d ? d.ic : '⚜') + '</i>') + '</span>';
}
function panelHtml(){
  var mi = meIdx(), list = cmUnits(mi), mine = false;
  try { mine = !!mineTurn(); } catch (e) {}
  var total = list.reduce(function(a, u){ return a + pts(u); }, 0);
  var h = '<div class="lvtop"><h2>⭐ Awans dowódców</h2><div style="display:flex;gap:10px;align-items:center">' +
    (total ? '<span class="lvpt">Wolne punkty: ' + total + '</span>' : '') +
    '<button type="button" data-lv="close">✕ Zamknij</button></div></div>';
  h += '<div class="lvsub">Dowódca zdobywa doświadczenie w bitwach: <b>10 XP</b> za udział, <b>+6</b> za każdego zabitego wroga i <b>+15</b> za wygraną. Każdy poziom to 1 punkt do drzewka. Poziomów jest 9, ale węzłów tylko trzy ścieżki po trzy – wybierz, kim będzie Twój dowódca. Punkty wydasz w swojej turze.</div>';
  if (!list.length) return h + '<div class="lvsub">Nie masz jeszcze żadnego dowódcy. Zatrudnij go w oknie „⚜ Dowódcy”.</div>';
  list.forEach(function(u){
    var d = defs()[u.cm], xp = u.cxp || 0, lv = lvOf(xp), p = pts(u);
    var lo = XP_AT[lv - 1], hi = lv >= MAXLV ? null : XP_AT[lv];
    var pct = hi == null ? 100 : Math.round(100 * (xp - lo) / (hi - lo));
    h += '<div class="lvc' + (p ? ' pt' : '') + '"><div class="lvh">' + face(u.cm, 54) +
      '<div class="lvnm"><b>' + esc(d.n) + '</b><small>' + esc(d.t) + ' · pole ' + u.q + ',' + u.r + '</small></div>' +
      '<span class="lvlv">Poz. ' + lv + (lv >= MAXLV ? ' MAX' : '') + '</span>' +
      (p ? '<span class="lvpt">⭐ ' + p + ' pkt</span>' : '') + '</div>' +
      '<div class="lvbar"><i style="width:' + pct + '%"></i></div>' +
      '<div class="lvxp">' + xp + ' XP' + (hi == null ? '' : ' / ' + hi + ' do poziomu ' + (lv + 1)) + '</div><div class="lvtree">';
    TREE.forEach(function(b){
      h += '<div class="lvbr"><h4>' + b.ic + ' ' + esc(b.n) + '</h4>';
      b.nodes.forEach(function(n){
        var own = has(u, n.id), can = mine && canBuy(u, n.id), lock = !own && n.req && !has(u, n.req);
        h += '<button type="button" class="lvn' + (own ? ' own' : can ? ' can' : lock ? ' lock' : '') + '"' +
          (can ? ' data-lvb="' + u.id + ':' + n.id + '"' : ' disabled') + '>' +
          '<span class="ic">' + n.ic + '</span><span><b>' + esc(n.n) + (own ? ' ✔' : '') + '</b><small>' + esc(n.d) + '</small></span></button>';
      });
      h += '</div>';
    });
    h += '</div></div>';
  });
  return h;
}
function paint(force){
  if (!ov.classList.contains('on')) return;
  if (!show()){ ov.classList.remove('on'); return; }
  var h = panelHtml(); if (h === lastHtml && !force) return; lastHtml = h;
  var sc = ov.scrollTop; box.innerHTML = h; ov.scrollTop = sc;
}
ov.addEventListener('click', function(e){
  var t = e.target; while (t && t !== ov && !(t.getAttribute && (t.getAttribute('data-lv') || t.getAttribute('data-lvb')))) t = t.parentNode;
  if (e.target === ov || (t && t.getAttribute && t.getAttribute('data-lv') === 'close')){ ov.classList.remove('on'); return; }
  var k = t && t.getAttribute && t.getAttribute('data-lvb');
  if (k){
    var parts = k.split(':'), uid = +parts[0], id = parts[1];
    var u = S.units.find(function(x){ return x.id === uid; });
    try {
      if (u && mineTurn() && buy(u, id)){ msg = '⭐ ' + defs()[u.cm].n + ' uczy się: ' + NODE[id].n + '!'; render(); }
    } catch (x) {}
    paint(true);
  }
});
document.addEventListener('keydown', function(e){ if (e.key === 'Escape' && ov.classList.contains('on')) ov.classList.remove('on'); });
setInterval(function(){ paint(false); }, 600);

function syncBtn(){
  var hdEl = document.getElementById('hd'); if (!hdEl) return;
  var b = document.getElementById('lvBtn'), cm = document.getElementById('cmBtn'), on = false, any = false;
  try { on = show() && cmUnits(meIdx()).length > 0; any = on && cmUnits(meIdx()).some(function(u){ return pts(u) > 0; }); } catch (e) {}
  if (!on){ if (b) b.remove(); return; }
  if (!b || b.parentNode !== hdEl){
    if (b) b.remove();
    b = document.createElement('button'); b.type = 'button'; b.id = 'lvBtn'; b.textContent = '⭐ Awans';
    b.onclick = function(){ ov.classList.add('on'); paint(true); };
    if (cm && cm.parentNode === hdEl) hdEl.insertBefore(b, cm.nextSibling); else hdEl.appendChild(b);
  }
  b.classList.toggle('dot', any);
}
var hdNode = document.getElementById('hd');
if (hdNode) new MutationObserver(syncBtn).observe(hdNode, {childList: true});
setInterval(syncBtn, 500);

window.CMLV = {xp: addXp, level: lvOf, points: pts, tree: TREE, buy: buy};
})();

/* Lekko pomniejsza jednostki, statki, miasta, domy i wieże na mapie (SKALA: 1 = jak dawniej). */
(function(){
  var SKALA = 0.76;
  function wrapG(name){ // funkcje (g, x, y, ...)
    var f = window[name]; if (typeof f !== 'function') return;
    window[name] = function(g, x, y){
      g.save(); g.translate(x, y); g.scale(SKALA, SKALA); g.translate(-x, -y);
      try { return f.apply(this, arguments); } finally { g.restore(); }
    };
  }
  ['gfxCastle', 'gfxHouse', 'gfxTower'].forEach(wrapG);

  var da = window.drawAny; // jednostki, armie i statki: (u, x, y, ...) rysują na globalnym cx
  if (typeof da === 'function') window.drawAny = function(u, x, y){
    var g = typeof cx !== 'undefined' ? cx : null;
    if (!g || !g.save) return da.apply(this, arguments);
    g.save(); g.translate(x, y); g.scale(SKALA, SKALA); g.translate(-x, -y);
    try { return da.apply(this, arguments); } finally { g.restore(); }
  };

  var sa = window.subArt, SC = {house: 1, roofs: 1, keep: 1, gate: 1, tower: 1}; // mury/palisady bez zmian, żeby się łączyły
  if (typeof sa === 'function') window.subArt = function(g, art, x, y){
    if (!SC[art]) return sa.apply(this, arguments);
    g.save(); g.translate(x, y); g.scale(SKALA, SKALA); g.translate(-x, -y);
    try { return sa.apply(this, arguments); } finally { g.restore(); }
  };
})();

/* Wrażenie ogromnej mapy: na każdym polu rysuj ten sam krajobraz kilka razy w mniejszej skali
   (więcej, drobniejszych drzew, wydm, trzcin i fal), żeby jedna kratka wyglądała jak cała kraina. */
(function(){
  var DROB = 0.5, MIEJSCA = [[-0.42, -0.3], [0.42, -0.3], [-0.42, 0.32], [0.42, 0.32], [0, 0]];
  ['gArtForest', 'gArtPlains', 'gArtDesert', 'gArtSwamp', 'gArtWater', 'gArtMountain'].forEach(function(n){
    var f = window[n]; if (typeof f !== 'function') return;
    window[n] = function(g){
      var r = typeof R === 'number' ? R : 30, a = arguments, self = this;
      MIEJSCA.forEach(function(m){
        g.save(); g.translate(m[0] * r, m[1] * r); g.scale(DROB, DROB);
        try { f.apply(self, a); } finally { g.restore(); }
      });
    };
  });
})();

/* ==========================================================
   Imperia – TIMELAPSE PAŃSTWA (historia granic na mapie)
   • Automatycznie zapisuje stan terytoriów i miast co rundę (kompresja RLE w S.tl).
   • Dodaje przycisk „🎞 Timelapse państwa” w oknie Statystyki.
   • Pozwala odtwarzać rozwój swojego państwa lub całego świata z suwakiem i prędkością.
   ========================================================== */
(function(){
'use strict';

/* ---------- kompresja RLE dla S.own (tylko cyfry 0-9) ---------- */
function rleEnc(str){
  if (!str) return '';
  var out = '', n = str.length, i = 0;
  while (i < n){
    var ch = str.charAt(i), j = i + 1;
    while (j < n && str.charAt(j) === ch) j++;
    var len = j - i;
    out += len >= 4 ? (ch + 'x' + len + '.') : str.slice(i, j);
    i = j;
  }
  return out;
}
function rleDec(str, expected){
  if (!str) return '';
  var out = '', n = str.length, i = 0;
  while (i < n){
    var ch = str.charAt(i);
    if (i + 1 < n && str.charAt(i + 1) === 'x'){
      var dot = str.indexOf('.', i + 2);
      if (dot > i + 2){
        var cnt = parseInt(str.slice(i + 2, dot), 10) || 0;
        if (cnt > 0) out += ch.repeat(cnt);
        i = dot + 1;
        continue;
      }
    }
    out += ch;
    i++;
  }
  if (expected && out.length < expected) out += '0'.repeat(expected - out.length);
  return out;
}

function snapCities(){
  if (!S || !S.cities) return [];
  return S.cities.map(function(c){ return [c.q, c.r, c.o, c.lv || 1]; });
}

/* Maska odkrycia jest zapisywana osobno dla każdego gracza i każdej rundy.
   Stare zapisy nie mają masek: korzystamy z aktualnie odkrytych pól,
   a brak maski gracza nigdy nie oznacza odsłonięcia całej mapy. */
function snapSeen(){
  return S.pl.map(function(p){ return rleEnc(p.seen || ''); });
}
function fullMapVisible(){
  return !!((typeof spec !== 'undefined' && spec) || S.reveal || S.over >= 0);
}
function seenFor(fr, mi){
  if (fullMapVisible()) return null;
  if (fr && Array.isArray(fr.v) && typeof fr.v[mi] === 'string') return rleDec(fr.v[mi]);
  return S.pl[mi] && S.pl[mi].seen || '';
}
function known(seen, ti){ return seen === null || seen.charAt(ti) === '1'; }

function capture(updateCurrent){
  try {
    if (typeof S === 'undefined' || !S || !S.own || !S.t || !S.pl || !S.w || !S.h) return;
    if (!Array.isArray(S.tl)) S.tl = [];
    var rd = S.round || 1;
    var enc = rleEnc(S.own);
    var cit = snapCities(), vis = snapSeen();
    var last = S.tl.length ? S.tl[S.tl.length - 1] : null;
    if (!last || rd > last.r){
      S.tl.push({r: rd, o: enc, c: cit, v: vis});
      if (S.tl.length > 600) S.tl.splice(1, S.tl.length - 600);
    } else if (updateCurrent && rd === last.r){
      last.o = enc;
      last.c = cit;
      last.v = vis;
    }
  } catch (e) {}
}

/* ---------- podpięcie nagrywania pod doEnd() i render() ---------- */
var _doEnd = window.doEnd;
if (typeof _doEnd === 'function'){
  window.doEnd = function(){
    capture(true);
    var res = _doEnd.apply(this, arguments);
    capture(false);
    return res;
  };
}
var _render = window.render;
if (typeof _render === 'function'){
  window.render = function(){
    var res = _render.apply(this, arguments);
    capture(true); /* render najpierw aktualizuje pola odkryte przez gracza */
    return res;
  };
}

/* ---------- KRONIKA BITEW: zapis każdej bitwy do S.btl ---------- */
var _lastMv = null;
if (typeof window.moveU === 'function'){
  var _moveU = window.moveU;
  window.moveU = function(u, q, r){
    _lastMv = {q: q, r: r};
    try { return _moveU.apply(this, arguments); } finally { _lastMv = null; }
  };
}
function logBattle(w, l, kw, kl){
  if (typeof S === 'undefined' || !S || !S.pl) return;
  if (!Array.isArray(S.btl)) S.btl = [];
  var B = null;
  try { if (typeof FZ !== 'undefined' && FZ && FZ.battle && FZ.battle.phase === 'over') B = FZ.battle; } catch (e) {}
  var e = {r: S.round || 1, w: w, l: l, kw: kw || 0, kl: kl || 0};
  if (B){
    if (B._tlRec) return;
    B._tlRec = 1;
    e.n = B.name || 'Bitwa';
    e.q = B.q; e.y = B.r;
    var milCnt = function(ids){
      return (ids || []).filter(function(id){
        try { var u = S.units.find(function(x){ return x.id == id; }); return !u || typeof MIL !== 'function' || MIL(u.k); } catch (er) { return true; }
      }).length;
    };
    var na = milCnt(B.atkIds), nd = milCnt(B.defIds);
    /* liczebność armii: zwycięzcy (ws) i przegranego (ls) */
    if (w === B.atkP){ e.ws = na; e.ls = nd; } else { e.ws = nd; e.ls = na; }
    e.a = na + nd;
    e.big = 1;
    if (B.retreat) e.rt = 1;
  } else {
    e.n = 'Potyczka';
    e.a = 2; e.ws = 1; e.ls = 1;
    if (_lastMv){ e.q = _lastMv.q; e.y = _lastMv.r; }
  }
  S.btl.push(e);
  if (S.btl.length > 800) S.btl.splice(0, S.btl.length - 800);
}
if (typeof window.recB === 'function'){
  var _recB = window.recB;
  window.recB = function(w, l, kw, kl){
    var res = _recB.apply(this, arguments);
    try { logBattle(w, l, kw, kl); } catch (e) {}
    return res;
  };
}
function bScore(b){ return (b.kw + b.kl) * 3 + (b.a || 0) + (b.big ? 4 : 0); }
function fmtN(n){ try { return Number(n).toLocaleString('pl-PL'); } catch (e) { return String(n); } }
function soldiers(n){ return fmtN(n * 100); }

/* ---------- style nakładki timelapse ---------- */
var css = document.createElement('style');
css.textContent = [
  '.tl-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:10px 0 12px;padding:10px 12px;border-radius:12px;border:1px solid rgba(240,204,131,.32);background:linear-gradient(135deg,rgba(240,204,131,.12),rgba(20,34,56,.65))}',
  '.tl-bar .tl-meta{font-size:12px;color:#c9d4e4}',
  '.tl-pick{cursor:pointer;transition:border-color .15s,background .15s}',
  '.tl-pick:hover{border-color:rgba(240,204,131,.55);background:rgba(240,204,131,.1)}',
  '.tl-pick.on{border-color:#f0cc83;background:rgba(240,204,131,.22);box-shadow:0 0 0 1px rgba(240,204,131,.4)}',
  '.tl-ep{margin-top:10px;padding:12px 14px;border-radius:14px;background:linear-gradient(160deg,rgba(240,204,131,.13),rgba(10,18,32,.85) 55%);border:1px solid rgba(240,204,131,.3)}',
  '.tl-ep h3{margin:0 0 10px;font-size:14px;color:#f6dfa6;letter-spacing:.04em;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap}',
  '.tl-ep h3 small{font-weight:600;color:#9aa9bd;font-size:11.5px}',
  '.tl-epc{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;margin-bottom:10px}',
  '.tl-epc>div{position:relative;padding:9px 11px 9px 40px;border-radius:11px;background:rgba(0,0,0,.3);border:1px solid rgba(255,255,255,.07);font-size:11.5px;color:#a9b5c6;line-height:1.35;cursor:pointer;transition:transform .15s,border-color .15s}',
  '.tl-epc>div:hover{transform:translateY(-2px);border-color:rgba(240,204,131,.5)}',
  '.tl-epc i{position:absolute;left:10px;top:9px;font-style:normal;font-size:20px}',
  '.tl-epc b{display:block;font-size:14px;color:#fff1dc}',
  '.tl-epc .gold{background:linear-gradient(135deg,rgba(240,204,131,.28),rgba(60,40,10,.45));border-color:rgba(240,204,131,.6)}',
  '.tl-epc .gold b{color:#ffe7a8}',
  '.tl-eps{display:block;width:100%;height:120px;cursor:pointer}',
  '.tl-ept{margin-top:6px;font-size:12.5px;color:#e6d6b5;font-style:italic;line-height:1.45}',
  '#tlOv{position:fixed;inset:0;z-index:70;background:radial-gradient(ellipse at 50% 0,rgba(40,30,12,.58),rgba(4,8,14,.92));backdrop-filter:blur(4px);display:none;overflow:auto;padding:16px;-webkit-overflow-scrolling:touch}',
  '#tlOv.on{display:flex;align-items:flex-start;justify-content:center}',
  '#tlBox{width:100%;max-width:920px;margin:auto;background:linear-gradient(180deg,#1b2a42,#121d30);border:1px solid rgba(240,204,131,.38);border-radius:20px;padding:18px;box-shadow:0 30px 80px rgba(0,0,0,.65);color:var(--fg,#e8edf5)}',
  '#tlBox .tl-top{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding-bottom:12px;border-bottom:1px solid rgba(240,204,131,.2)}',
  '#tlBox h2{margin:0;font-size:20px;color:#f6dfa6;display:flex;align-items:center;gap:8px}',
  '.tl-tabs{display:inline-flex;background:rgba(6,12,22,.7);border:1px solid rgba(164,184,211,.22);border-radius:10px;padding:3px;gap:3px}',
  '.tl-tabs button{border:0;background:transparent;color:#9aa9bd;padding:5px 11px;border-radius:7px;font-size:12.5px;font-weight:700;cursor:pointer}',
  '.tl-tabs button.on{background:rgba(240,204,131,.92);color:#2c1f0a}',
  '.tl-stage{position:relative;margin-top:12px;border-radius:14px;overflow:hidden;border:1px solid rgba(164,184,211,.2);background:#0c1726;display:flex;align-items:center;justify-content:center;min-height:260px}',
  '#tlCv{display:block;width:100%;height:auto;max-height:58vh}',
  '.tl-badge{position:absolute;top:10px;left:10px;padding:5px 11px;border-radius:999px;background:rgba(8,14,24,.78);border:1px solid rgba(240,204,131,.4);color:#f6dfa6;font-size:13px;font-weight:800;pointer-events:none;backdrop-filter:blur(3px)}',
  '.tl-ctrl{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:12px;padding:10px 12px;border-radius:12px;background:rgba(8,15,27,.75);border:1px solid rgba(164,184,211,.16)}',
  '.tl-ctrl button{min-width:36px;padding:6px 11px;border-radius:8px;font-weight:700;cursor:pointer}',
  '.tl-rng{flex:1 1 180px;accent-color:#f0cc83;cursor:pointer;height:6px}',
  '.tl-spd{display:inline-flex;gap:3px;background:rgba(255,255,255,.05);padding:3px;border-radius:8px}',
  '.tl-spd button{border:0;background:transparent;color:#9aa9bd;padding:4px 8px;min-width:0;border-radius:6px;font-size:12px}',
  '.tl-spd button.on{background:rgba(240,204,131,.25);color:#f6dfa6;border:1px solid rgba(240,204,131,.5)}',
  '.tl-info{margin-top:10px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;font-size:13px}',
  '.tl-pill{display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:10px;background:rgba(8,15,27,.75);border:1px solid rgba(164,184,211,.18)}',
  '.tl-dot{width:10px;height:10px;border-radius:50%;display:inline-block;flex:0 0 10px}',
  '.tl-up{color:#7ee2a8;font-weight:700;font-size:12px}',
  '.tl-dn{color:#f08080;font-weight:700;font-size:12px}',
  '.tl-hint{margin-top:8px;font-size:12px;color:#9aa9bd;line-height:1.45}',
  '.tl-toast{position:absolute;right:10px;top:10px;max-width:min(440px,80%);padding:10px 13px;border-radius:12px;background:linear-gradient(135deg,rgba(70,14,14,.92),rgba(20,12,10,.92));border:1px solid rgba(255,120,90,.55);box-shadow:0 10px 30px rgba(0,0,0,.5);color:#ffe9d6;font-size:12.5px;line-height:1.4;pointer-events:none;opacity:0;transform:translateY(-8px) scale(.97);transition:opacity .25s,transform .25s}',
  '.tl-toast.on{opacity:1;transform:none}',
  '.tl-toast .tt{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#ff9d7a;font-weight:800}',
  '.tl-toast .tn{font-size:15px;font-weight:800;color:#fff3e0;margin:2px 0 4px}',
  '.tl-chron{margin-top:10px;padding:10px 12px;border-radius:12px;background:linear-gradient(135deg,rgba(60,16,16,.35),rgba(8,15,27,.8));border:1px solid rgba(255,120,90,.22)}',
  '.tl-chron h3{margin:0 0 8px;font-size:14px;color:#ffb89a;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}',
  '.tl-tot{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:6px;margin-bottom:8px}',
  '.tl-tot div{padding:6px 9px;border-radius:9px;background:rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.06);font-size:11px;color:#a9b5c6}',
  '.tl-tot b{display:block;font-size:17px;color:#fff1dc;font-variant-numeric:tabular-nums}',
  '.tl-tot .bump b{animation:tlBump .5s}',
  '@keyframes tlBump{0%{color:#ff8a65;transform:scale(1.18)}100%{color:#fff1dc;transform:none}}',
  '.tl-bl{display:flex;flex-direction:column;gap:5px}',
  '.tl-b{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 9px;border-radius:9px;background:rgba(0,0,0,.25);font-size:12.5px;animation:tlIn .35s}',
  '.tl-b.big{border:1px solid rgba(255,140,100,.35);background:rgba(90,20,14,.3)}',
  '.tl-b .bn{font-weight:800;color:#ffd9b8}',
  '.tl-b .bc{margin-left:auto;color:#ff9b8a;font-weight:700;font-variant-numeric:tabular-nums}',
  '@keyframes tlIn{from{opacity:0;transform:translateX(-8px)}to{opacity:1;transform:none}}',
  '.tl-army{flex-basis:100%;display:flex;flex-direction:column;gap:3px;font-size:11.5px;color:#c9d4e4}',
  '.tl-army .ar{display:flex;align-items:center;gap:6px}',
  '.tl-army .nm{min-width:110px;max-width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
  '.tl-army .br{flex:1;height:9px;border-radius:5px;background:rgba(255,255,255,.07);overflow:hidden;display:flex}',
  '.tl-army .br i{display:block;height:100%}',
  '.tl-army .nb{min-width:150px;text-align:right;font-variant-numeric:tabular-nums}',
  '.tl-none{font-size:12px;color:#8b98ab;font-style:italic}',
  '@media(max-width:560px){#tlBox{padding:12px}.tl-ctrl{gap:6px;padding:8px}}'
].join('\n');
document.head.appendChild(css);

/* ---------- DOM modalu ---------- */
var ov = document.createElement('div');
ov.id = 'tlOv';
ov.innerHTML =
  '<div id="tlBox">' +
    '<div class="tl-top">' +
      '<h2>🎞 Timelapse państwa</h2>' +
      '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">' +
        '<div class="tl-tabs" id="tlTabs">' +
          '<button type="button" data-mode="mine" class="on">Moje państwo</button>' +
          '<button type="button" data-mode="all">Cały świat</button>' +
        '</div>' +
        '<button type="button" id="tlClose">✕ Zamknij</button>' +
      '</div>' +
    '</div>' +
    '<div class="tl-stage">' +
      '<canvas id="tlCv"></canvas>' +
      '<div class="tl-badge" id="tlBadge">Runda 1</div>' +
      '<div class="tl-toast" id="tlToast"></div>' +
    '</div>' +
    '<div class="tl-ctrl">' +
      '<button type="button" id="tlPlay" class="p">▶ Odtwórz</button>' +
      '<button type="button" id="tlRestart" title="Od początku">↺</button>' +
      '<input type="range" id="tlRange" class="tl-rng" min="0" max="0" value="0">' +
      '<span id="tlStep" style="font-size:12.5px;min-width:74px;text-align:center;color:#f6dfa6;font-weight:700">1 / 1</span>' +
      '<div class="tl-spd" id="tlSpd">' +
        '<button type="button" data-sp="0.5">0.5×</button>' +
        '<button type="button" data-sp="1" class="on">1×</button>' +
        '<button type="button" data-sp="2">2×</button>' +
        '<button type="button" data-sp="4">4×</button>' +
      '</div>' +
    '</div>' +
    '<div class="tl-info" id="tlInfo"></div>' +
    '<div class="tl-ep" id="tlEpoch"></div>' +
    '<div class="tl-chron" id="tlChron"></div>' +
    '<div class="tl-hint" id="tlHint"></div>' +
  '</div>';
document.body.appendChild(ov);

var cvEl = document.getElementById('tlCv');
var badgeEl = document.getElementById('tlBadge');
var playBtn = document.getElementById('tlPlay');
var restartBtn = document.getElementById('tlRestart');
var rangeEl = document.getElementById('tlRange');
var stepEl = document.getElementById('tlStep');
var infoEl = document.getElementById('tlInfo');
var hintEl = document.getElementById('tlHint');
var tabsEl = document.getElementById('tlTabs');
var spdEl = document.getElementById('tlSpd');
var toastEl = document.getElementById('tlToast');
var chronEl = document.getElementById('tlChron');
var toastT = 0, lastTot = null;

/* ---------- stan odtwarzacza ---------- */
var frames = [], idx = 0, playing = false, timer = 0, speed = 1, mode = 'mine';
var bgCanvas = null, bgKey = '', geom = null, landCount = 1;

function pCol(i){
  if (!S || !S.pl || !S.pl[i]) return '#888888';
  var p = S.pl[i];
  if (p.col) return p.col;
  if (typeof N !== 'undefined' && N[p.ni] && N[p.ni].c) return N[p.ni].c;
  return '#888888';
}
function pName(i){
  if (!S || !S.pl || !S.pl[i]) return 'Państwo';
  return S.pl[i].kingdom || S.pl[i].name || ('Gracz ' + (i + 1));
}
function myPlayerIdx(){
  try {
    if (typeof spec !== 'undefined' && spec) return -1;
    return typeof meIdx === 'function' ? meIdx() : -1;
  } catch (e) { return -1; }
}

function hexPoly(g, x, y, r){
  g.beginPath();
  for (var k = 0; k < 6; k++){
    var a = Math.PI / 180 * (60 * k - 30);
    if (k) g.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
    else g.moveTo(x + r * Math.cos(a), y + r * Math.sin(a));
  }
  g.closePath();
}

function hexVert(x, y, r, k){
  var a = Math.PI / 180 * (60 * (k % 6) - 30);
  return [x + r * Math.cos(a), y + r * Math.sin(a)];
}

/* sąsiedzi w kolejności odpowiadającej krawędziom k=0..5 heksa pointy-top */
function edgeNb(q, r, k){
  var odd = r & 1;
  var d = odd
    ? [[1,0],[1,1],[0,1],[-1,0],[0,-1],[1,-1]]
    : [[1,0],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1]];
  return [q + d[k][0], r + d[k][1]];
}

/* dopasowanie rozmiaru canvasu i cache podkładu terenu */
function buildBg(fr){
  var w = S.w, h = S.h, seen = seenFor(fr, myPlayerIdx());
  var dpr = Math.min(2, window.devicePixelRatio || 1);
  var cssW = Math.min(860, Math.max(300, (cvEl.parentElement && cvEl.parentElement.clientWidth) || 720));
  var sq3 = Math.sqrt(3);
  var unitsW = (w + 0.5) * sq3;
  var unitsH = (h - 1) * 1.5 + 2;
  var maxCssH = Math.max(240, Math.min(500, Math.round(window.innerHeight * 0.54)));
  var pad = 14;
  var rFit = Math.min((cssW - pad * 2) / unitsW, (maxCssH - pad * 2) / unitsH);
  var r = Math.max(3, rFit);
  var mapW = unitsW * r, mapH = unitsH * r;
  var cssH = Math.round(mapH + pad * 2);
  var key = w + 'x' + h + '|' + cssW + 'x' + cssH + '|' + dpr + '|' + (S.t || '') + '|' + (seen === null ? '*' : seen);

  geom = {
    r: r,
    hw: sq3 * r,
    ox: (cssW - mapW) / 2 + (sq3 * r) / 2,
    oy: (cssH - mapH) / 2 + r,
    cssW: cssW,
    cssH: cssH,
    dpr: dpr
  };

  if (bgCanvas && bgKey === key) return;
  bgKey = key;

  cvEl.width = Math.round(cssW * dpr);
  cvEl.height = Math.round(cssH * dpr);
  cvEl.style.width = cssW + 'px';
  cvEl.style.height = cssH + 'px';

  bgCanvas = document.createElement('canvas');
  bgCanvas.width = cvEl.width;
  bgCanvas.height = cvEl.height;
  var g = bgCanvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = '#0c1726';
  g.fillRect(0, 0, cssW, cssH);

  var terrCols = ['#1b4870', '#3176a3', '#8c7a49', '#2b5936', '#5c646b', '#527045', '#877f5c', '#3c5240'];
  landCount = 0;
  for (var y = 0; y < h; y++){
    for (var x = 0; x < w; x++){
      if (!known(seen, y * w + x)) continue;
      var ty = +S.t.charAt(y * w + x) || 0;
      if (ty >= 2) landCount++;
      var cx_ = geom.ox + (x + (y & 1) * 0.5) * geom.hw;
      var cy_ = geom.oy + y * 1.5 * geom.r;
      hexPoly(g, cx_, cy_, geom.r + 0.35);
      g.fillStyle = terrCols[ty] || '#3a4a3a';
      g.fill();
      if (geom.r >= 6){
        g.strokeStyle = 'rgba(0,0,0,.18)';
        g.lineWidth = 0.6;
        g.stroke();
      }
    }
  }
  if (!landCount) landCount = 1;
}

function drawFrame(){
  if (!frames.length || !S) return;
  var fr = frames[idx] || frames[0];
  buildBg(fr);
  var own = fr.dec || (fr.dec = rleDec(fr.o, S.w * S.h));
  var w = S.w, h = S.h, mi = myPlayerIdx();
  var fullVis = fullMapVisible();
  var seen = seenFor(fr, mi);

  var g = cvEl.getContext('2d');
  g.setTransform(geom.dpr, 0, 0, geom.dpr, 0, 0);
  g.drawImage(bgCanvas, 0, 0, geom.cssW, geom.cssH);

  var counts = new Array(S.pl.length).fill(0);
  var cityCounts = new Array(S.pl.length).fill(0);

  /* 1) wypełnienie terytoriów */
  for (var y = 0; y < h; y++){
    for (var x = 0; x < w; x++){
      var ti = y * w + x;
      var o = (+own.charAt(ti) || 0) - 1;
      if (o < 0) continue;
      if (!known(seen, ti)) continue;
      counts[o]++;
      var isMine = (o === mi);
      if (mode === 'mine' && mi >= 0 && !isMine){
        /* delikatny cień innych odkrytych państw dla kontekstu */
        var cx0 = geom.ox + (x + (y & 1) * 0.5) * geom.hw;
        var cy0 = geom.oy + y * 1.5 * geom.r;
        hexPoly(g, cx0, cy0, geom.r + 0.25);
        g.fillStyle = pCol(o);
        g.globalAlpha = 0.22;
        g.fill();
        g.globalAlpha = 1;
        continue;
      }
      var cx_ = geom.ox + (x + (y & 1) * 0.5) * geom.hw;
      var cy_ = geom.oy + y * 1.5 * geom.r;
      hexPoly(g, cx_, cy_, geom.r + 0.25);
      g.fillStyle = pCol(o);
      g.globalAlpha = (mode === 'mine' && isMine) ? 0.86 : 0.78;
      g.fill();
      g.globalAlpha = 1;
    }
  }

  /* 2) wyraźne zewnętrzne granice państw */
  g.lineCap = 'round';
  for (var y2 = 0; y2 < h; y2++){
    for (var x2 = 0; x2 < w; x2++){
      var ti2 = y2 * w + x2;
      var o2 = (+own.charAt(ti2) || 0) - 1;
      if (o2 < 0) continue;
      if (mode === 'mine' && mi >= 0 && o2 !== mi) continue;
      if (!known(seen, ti2)) continue;
      var bx = geom.ox + (x2 + (y2 & 1) * 0.5) * geom.hw;
      var by = geom.oy + y2 * 1.5 * geom.r;
      g.strokeStyle = (mode === 'mine' && o2 === mi) ? '#fff4cf' : 'rgba(255,255,255,.72)';
      g.lineWidth = Math.max(1.2, geom.r * 0.16);
      g.beginPath();
      for (var k = 0; k < 6; k++){
        var nb = edgeNb(x2, y2, k);
        var nq = nb[0], nr = nb[1];
        var no = (nq >= 0 && nr >= 0 && nq < w && nr < h) ? (known(seen, nr * w + nq) ? ((+own.charAt(nr * w + nq) || 0) - 1) : -1) : -1;
        if (no !== o2){
          var v1 = hexVert(bx, by, geom.r, k);
          var v2 = hexVert(bx, by, geom.r, k + 1);
          g.moveTo(v1[0], v1[1]);
          g.lineTo(v2[0], v2[1]);
        }
      }
      g.stroke();
    }
  }

  /* 3) miasta */
  (fr.c || []).forEach(function(c){
    var cq = c[0], cr = c[1], co = c[2], clv = c[3] || 1;
    var ti = cr * w + cq;
    if (!known(seen, ti)) return;
    if (co >= 0 && co < cityCounts.length) cityCounts[co]++;
    if (mode === 'mine' && mi >= 0 && co !== mi) return;
    var mx = geom.ox + (cq + (cr & 1) * 0.5) * geom.hw;
    var my = geom.oy + cr * 1.5 * geom.r;
    var rad = Math.max(2.6, geom.r * (0.28 + (clv - 1) * 0.08));
    g.beginPath();
    g.arc(mx, my, rad, 0, Math.PI * 2);
    g.fillStyle = '#fff8df';
    g.fill();
    g.lineWidth = Math.max(1.2, geom.r * 0.13);
    g.strokeStyle = '#111927';
    g.stroke();
    if (clv >= 2 && rad >= 3.2){
      g.beginPath();
      g.arc(mx, my, rad * 0.42, 0, Math.PI * 2);
      g.fillStyle = pCol(co);
      g.fill();
    }
  });

  /* 3b) bitwy tej rundy i kilku poprzednich (wygasające znaczniki) */
  drawBattles(g, mi);

  /* 4) HUD i statystyki tej klatki */
  var label = fr.live ? ('Runda ' + fr.r + ' (teraz)') : ('Runda ' + fr.r);
  badgeEl.textContent = label;
  stepEl.textContent = (idx + 1) + ' / ' + frames.length;
  rangeEl.value = String(idx);

  if (mode === 'mine' && mi >= 0){
    var prevOwn = idx > 0 ? (frames[idx - 1].dec || (frames[idx - 1].dec = rleDec(frames[idx - 1].o, w * h))) : null;
    var prevCnt = 0;
    if (prevOwn){
      var targetCh = String(mi + 1);
      var prevSeen = seenFor(frames[idx - 1], mi);
      for (var p = 0; p < prevOwn.length; p++) if (known(prevSeen, p) && prevOwn.charAt(p) === targetCh) prevCnt++;
    }
    var curCnt = counts[mi] || 0;
    var diff = idx > 0 ? (curCnt - prevCnt) : 0;
    var diffHtml = diff > 0 ? ' <span class="tl-up">+' + diff + '</span>' : diff < 0 ? ' <span class="tl-dn">' + diff + '</span>' : '';
    var pct = Math.round(curCnt / landCount * 100);
    infoEl.innerHTML =
      '<span class="tl-pill"><i class="tl-dot" style="background:' + pCol(mi) + '"></i><b>' + esc(pName(mi)) + '</b></span>' +
      '<span class="tl-pill">◈ Ziemia: <b>' + curCnt + '</b> pól (' + pct + '% lądu)' + diffHtml + '</span>' +
      '<span class="tl-pill">🏰 Miasta: <b>' + (cityCounts[mi] || 0) + '</b></span>';
  } else {
    var rows = S.pl.map(function(pl, i){ return {i: i, n: counts[i] || 0, c: cityCounts[i] || 0}; })
      .filter(function(x){ return x.n > 0 || x.c > 0; })
      .sort(function(a, b){ return b.n - a.n; });
    infoEl.innerHTML = rows.map(function(x){
      var pct2 = Math.round(x.n / landCount * 100);
      return '<span class="tl-pill tl-pick' + (x.i === epSel ? ' on' : '') + '" data-pi="' + x.i + '" title="Pokaż dzieje tego państwa"><i class="tl-dot" style="background:' + pCol(x.i) + '"></i><b>' + esc(pName(x.i)) + '</b> ' + x.n + ' (' + pct2 + '%)</span>';
    }).join('');
  }

  if (frames.length <= 1){
    hintEl.textContent = 'Historia zapisuje się automatycznie co rundę. Zagraj kilka tur, a potem wróć tutaj, żeby obejrzeć rozwój granic swojego państwa!';
  } else {
    hintEl.textContent = (!fullVis && mode === 'all')
      ? 'W trybie „Cały świat” podczas trwającej gry widać tylko odkryte przez Ciebie ziemie. Spacja = pauza/odtwarzanie, strzałki ←/→ = krok.'
      : 'Spacja = pauza/odtwarzanie, strzałki ←/→ = pojedyncza runda, Esc = zamknij.';
  }
  renderChron(mi);
  try { renderEpoch(mi); } catch (e) {}
}

/* ---------- DZIEJE PAŃSTWA: apogeum, złoty wiek, kryzys ---------- */
var epochEl = document.getElementById('tlEpoch');
function e2(t){ return typeof esc === 'function' ? esc(t) : String(t).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
function frameCounts(i){
  var f = frames[i];
  if (f.cnt) return f.cnt;
  var own = f.dec || (f.dec = rleDec(f.o, S.w * S.h)), n = S.pl.length;
  var cnt = new Array(n).fill(0), cit = new Array(n).fill(0);
  var seen = seenFor(f, myPlayerIdx());
  for (var p = 0; p < own.length; p++){ var o = own.charCodeAt(p) - 49; if (known(seen, p) && o >= 0 && o < n) cnt[o]++; }
  (f.c || []).forEach(function(c){ if (known(seen, c[1] * S.w + c[0]) && c[2] >= 0 && c[2] < n) cit[c[2]] += 1; });
  f.cnt = cnt; f.cit = cit;
  return cnt;
}
function epochOf(pi){
  var land = [], city = [];
  for (var i = 0; i < frames.length; i++){ land.push(frameCounts(i)[pi] || 0); city.push(frames[i].cit[pi] || 0); }
  var n = land.length, best = 0;
  for (i = 1; i < n; i++) if (land[i] > land[best] || (land[i] === land[best] && city[i] > city[best])) best = i;
  var W = Math.max(2, Math.min(n, Math.round(n / 5))), gs = 0, gv = -1;
  for (i = 0; i + W <= n; i++){
    var sum = 0; for (var k = i; k < i + W; k++) sum += land[k] + city[k] * 3;
    if (sum > gv){ gv = sum; gs = i; }
  }
  var rise = 0, rs = 0, fall = 0, fs = -1;
  for (i = 0; i + W <= n; i++){
    var d = land[i + W - 1] - land[i];
    if (d > rise){ rise = d; rs = i; }
    if (d < fall){ fall = d; fs = i; }
  }
  var r0 = frames[gs].r, r1 = frames[gs + W - 1].r, won = 0, lost = 0;
  (S.btl || []).forEach(function(b){ if (b.r >= r0 && b.r <= r1 && battleKnown(b, myPlayerIdx(), frames[gs + W - 1])){ if (b.w === pi) won++; else if (b.l === pi) lost++; } });
  return {land: land, city: city, best: best, gs: gs, ge: gs + W - 1, won: won, lost: lost, rise: rise, rs: rs, re: rs + W - 1, fall: fall, fs: fs, fe: fs + W - 1, W: W};
}
function verdict(E, pi){
  var n = E.land.length, cur = E.land[n - 1], peak = E.land[E.best] || 1, r = cur / peak;
  if (!cur) return 'Państwo upadło – zostało już tylko w kronikach.';
  if (E.best === n - 1) return 'To właśnie teraz! ' + e2(pName(pi)) + ' przeżywa swoje apogeum – granice nigdy nie były szersze.';
  if (r >= .85) return 'Państwo trzyma się blisko szczytu potęgi – złoty wiek wciąż trwa.';
  if (r >= .5) return 'Szczyt potęgi już minął, ale państwo wciąż jest silne. Czas odzyskać utracone ziemie!';
  return 'Dni chwały minęły – państwo ma dziś mniej niż połowę ziem z czasów apogeum.';
}
var epochKey = '', epSel = -1;
infoEl.addEventListener('click', function(ev){
  var el = ev.target.closest && ev.target.closest('[data-pi]');
  if (!el) return;
  epSel = +el.getAttribute('data-pi'); epochKey = '';
  drawFrame();
  if (epochEl.scrollIntoView) epochEl.scrollIntoView({behavior: 'smooth', block: 'nearest'});
});
function renderEpoch(mi){
  if (!epochEl) return;
  var pi = mi >= 0 ? mi : -1;
  if (pi < 0){
    var cur = frameCounts(frames.length - 1), m = -1;
    for (var j = 0; j < cur.length; j++) if (m < 0 || cur[j] > cur[m]) m = j;
    var peakP = 0, peakV = -1;
    for (var i = 0; i < frames.length; i++){ var c = frameCounts(i); for (j = 0; j < c.length; j++) if (c[j] > peakV){ peakV = c[j]; peakP = j; } }
    pi = mode === 'mine' ? m : peakP;
  }
  if (mode === 'all' && epSel >= 0 && S.pl[epSel]) pi = epSel;
  if (frames.length < 2 || pi < 0){
    epochEl.innerHTML = '<h3>📜 Dzieje państwa</h3><div class="tl-ept">Rozegraj kilka rund, a kronikarz opisze apogeum i złoty wiek Twojego państwa.</div>';
    epochKey = ''; return;
  }
  var key = pi + '|' + frames.length;
  if (key !== epochKey){
    epochKey = key;
    var E = epochOf(pi), col = pCol(pi), n = E.land.length;
    var max = Math.max.apply(null, E.land) || 1, Wd = 600, H = 120, pad = 6;
    var X = function(i){ return n > 1 ? i / (n - 1) * Wd : 0; };
    var Y = function(v){ return H - pad - v / max * (H - pad * 2 - 14); };
    var pts = E.land.map(function(v, i){ return X(i).toFixed(1) + ',' + Y(v).toFixed(1); }).join(' ');
    var bx = X(E.best), by = Y(E.land[E.best]);
    var svg = '<svg class="tl-eps" id="tlEpSvg" viewBox="0 0 ' + Wd + ' ' + H + '" preserveAspectRatio="none">' +
      '<defs><linearGradient id="tlEpG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + col + '" stop-opacity=".55"/><stop offset="1" stop-color="' + col + '" stop-opacity="0"/></linearGradient></defs>' +
      '<rect x="' + X(E.gs) + '" y="0" width="' + Math.max(4, X(E.ge) - X(E.gs)) + '" height="' + H + '" fill="rgba(240,204,131,.16)" stroke="rgba(240,204,131,.45)" stroke-dasharray="4 3"/>' +
      '<text x="' + (X(E.gs) + 4) + '" y="12" font-size="10" fill="#f6dfa6" font-weight="700">ZŁOTY WIEK</text>' +
      '<polygon points="0,' + H + ' ' + pts + ' ' + Wd + ',' + H + '" fill="url(#tlEpG)"/>' +
      '<polyline points="' + pts + '" fill="none" stroke="' + col + '" stroke-width="2.2" vector-effect="non-scaling-stroke"/>' +
      '<line x1="' + bx + '" y1="' + by + '" x2="' + bx + '" y2="' + H + '" stroke="#ffe7a8" stroke-dasharray="2 3" vector-effect="non-scaling-stroke"/>' +
      '<circle cx="' + bx + '" cy="' + by + '" r="4.5" fill="#ffe7a8" stroke="#2c1f0a" stroke-width="1.5"/>' +
      '<line id="tlEpCur" x1="0" y1="0" x2="0" y2="' + H + '" stroke="#fff" stroke-opacity=".7" stroke-width="1.5" vector-effect="non-scaling-stroke"/>' +
      '</svg>';
    var R = function(i){ return frames[i].r; };
    var cards = '<div class="gold" data-go="' + E.best + '"><i>👑</i><b>Apogeum · runda ' + R(E.best) + '</b>' + E.land[E.best] + ' pól (' + Math.round(E.land[E.best] / landCount * 100) + '% lądu), ' + E.city[E.best] + ' miast</div>' +
      '<div class="gold" data-go="' + E.gs + '"><i>🌟</i><b>Złoty wiek · rundy ' + R(E.gs) + '–' + R(E.ge) + '</b>Najlepszy okres państwa · bitwy: ' + E.won + ' wygr. / ' + E.lost + ' przegr.</div>' +
      (E.rise > 0 ? '<div data-go="' + E.rs + '"><i>📈</i><b>Wielka ekspansja</b>rundy ' + R(E.rs) + '–' + R(E.re) + ': +' + E.rise + ' pól</div>' : '') +
      (E.fall < 0 ? '<div data-go="' + E.fs + '"><i>🔥</i><b>Czas kryzysu</b>rundy ' + R(E.fs) + '–' + R(E.fe) + ': ' + E.fall + ' pól</div>' : '');
    epochEl.innerHTML = '<h3><span>📜 Dzieje państwa · <span style="color:' + col + '">' + e2(pName(pi)) + '</span></span><small>kliknij kartę lub wykres, by przeskoczyć</small></h3>' +
      '<div class="tl-epc">' + cards + '</div>' + svg + '<div class="tl-ept">„' + verdict(E, pi) + '”</div>';
    epochEl.querySelectorAll('[data-go]').forEach(function(el){
      el.onclick = function(){ stopPlay(); idx = +el.getAttribute('data-go'); drawFrame(); };
    });
    var sv = document.getElementById('tlEpSvg');
    sv.onclick = function(ev){
      var b = sv.getBoundingClientRect(); stopPlay();
      idx = Math.max(0, Math.min(frames.length - 1, Math.round((ev.clientX - b.left) / b.width * (frames.length - 1))));
      drawFrame();
    };
  }
  var cl = document.getElementById('tlEpCur');
  if (cl){ var xx = frames.length > 1 ? idx / (frames.length - 1) * 600 : 0; cl.setAttribute('x1', xx); cl.setAttribute('x2', xx); }
}

/* ---------- kronika bitew w timelapsie ---------- */
function frameRange(i){
  var fr = frames[i];
  var lo = i > 0 ? frames[i - 1].r : -1e9;
  return [lo, fr ? fr.r : 0];
}
function battleKnown(b, mi, fr){
  if (fullMapVisible() || b.w === mi || b.l === mi) return true;
  if (b.q == null || b.y == null) return false;
  return known(seenFor(fr, mi), b.y * S.w + b.q);
}
function involved(b, mi){
  return (mode !== 'mine' || mi < 0 || b.w === mi || b.l === mi) && battleKnown(b, mi, frames[idx]);
}
function battlesIn(lo, hi, mi){
  return (S.btl || []).filter(function(b){ return b.r > lo && b.r <= hi && involved(b, mi); });
}
function drawBattles(g, mi){
  if (!S.btl || !S.btl.length) return;
  var hiR = frames[idx].r;
  var w = S.w;
  var seen = seenFor(frames[idx], mi);
  var lo0 = frameRange(Math.max(0, idx - 3))[0];
  battlesIn(lo0, hiR, mi).forEach(function(b){
    if (b.q == null || b.y == null) return;
    if (!known(seen, b.y * w + b.q)) return;
    var age = 0;
    for (var k = idx; k >= 0; k--){ var rg = frameRange(k); if (b.r > rg[0] && b.r <= rg[1]) break; age++; }
    var alpha = age === 0 ? 1 : Math.max(0.18, 0.6 - age * 0.18);
    var mx = geom.ox + (b.q + (b.y & 1) * 0.5) * geom.hw;
    var my = geom.oy + b.y * 1.5 * geom.r;
    var dead = b.kw + b.kl;
    var rad = geom.r * (1.2 + Math.min(2.4, dead * 0.35) + (b.big ? 0.5 : 0));
    g.globalAlpha = alpha;
    var gr = g.createRadialGradient(mx, my, 0, mx, my, rad);
    gr.addColorStop(0, 'rgba(255,90,50,.85)');
    gr.addColorStop(0.5, 'rgba(200,30,20,.35)');
    gr.addColorStop(1, 'rgba(120,0,0,0)');
    g.fillStyle = gr;
    g.beginPath(); g.arc(mx, my, rad, 0, Math.PI * 2); g.fill();
    if (age === 0 || b.big){
      g.font = Math.max(10, Math.round(geom.r * (b.big ? 2 : 1.4))) + 'px serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(b.big ? '⚔️' : '✕', mx, my);
    }
    g.globalAlpha = 1;
  });
}
function sideHtml(i){
  return '<span style="white-space:nowrap"><i class="tl-dot" style="background:' + pCol(i) + '"></i> ' + esc(pName(i)) + '</span>';
}
function armyHtml(b){
  var ws = b.ws != null ? b.ws : null, ls = b.ls != null ? b.ls : null;
  if (ws == null || ls == null) return '';
  var mx = Math.max(1, ws, ls);
  var row = function(i, n, lost){
    lost = Math.min(lost, n);
    var alive = n - lost;
    return '<div class="ar"><span class="nm">' + sideHtml(i) + '</span><span class="br">' +
      '<i style="width:' + (alive / mx * 100) + '%;background:' + pCol(i) + '"></i>' +
      '<i style="width:' + (lost / mx * 100) + '%;background:repeating-linear-gradient(45deg,#7a1d1d 0 3px,#3a0e0e 3px 6px)"></i></span>' +
      '<span class="nb">👥 <b>' + soldiers(n) + '</b> · 💀 ' + soldiers(lost) + ' · ✔ ' + soldiers(alive) + '</span></div>';
  };
  /* kl = straty zwycięzcy, kw = straty przegranego */
  return '<div class="tl-army">' + row(b.w, ws, b.kl) + row(b.l, ls, b.kw) + '</div>';
}
function battleRow(b, mi){
  var you = mi >= 0 && (b.w === mi || b.l === mi);
  var verb = b.rt ? ' – odwrót – ' : ' pokonuje ';
  var lossTxt = '';
  if (b.ws != null) lossTxt = ' <small style="color:#f6dfa6">👥 ' + soldiers(b.ws + b.ls) + ' w boju</small>' + (b.big ? armyHtml(b) : '');
  else if (b.big) lossTxt = ' <small style="color:#a9b5c6">(straty: ' + esc(pName(b.w)) + ' ' + soldiers(b.kl) + ', ' + esc(pName(b.l)) + ' ' + soldiers(b.kw) + ')</small>';
  var res = you ? (b.w === mi ? ' <span class="tl-up">ZWYCIĘSTWO</span>' : ' <span class="tl-dn">PORAŻKA</span>') : '';
  return '<div class="tl-b' + (b.big ? ' big' : '') + '"><span class="bn">' + (b.big ? '⚔️ ' : '🗡 ') + esc(b.n) + '</span>' +
    '<span>' + sideHtml(b.w) + verb + sideHtml(b.l) + '</span>' + res + lossTxt +
    '<span class="bc">💀 ' + soldiers(b.kw + b.kl) + '</span></div>';
}
function renderChron(mi){
  var all = S.btl || [];
  var hiR = frames[idx].r;
  if (!all.length){
    chronEl.innerHTML = '<h3>⚔ Kronika bitew</h3><div class="tl-none">Brak zapisanych bitew. Kronika zapisuje każdą walkę od teraz – stocz kilka bitew i wróć tu, by zobaczyć je w timelapsie.</div>';
    toastEl.classList.remove('on');
    return;
  }
  var upto = all.filter(function(b){ return b.r <= hiR && involved(b, mi); });
  var engaged = 0, myArmy = 0;
  upto.forEach(function(b){ if (b.ws != null) engaged += b.ws + b.ls; });
  var nB = upto.length, dead = 0, kills = 0, loss = 0, won = 0, lost = 0, best = null;
  upto.forEach(function(b){
    dead += b.kw + b.kl;
    if (mi >= 0){
      if (b.w === mi){ won++; kills += b.kw; loss += b.kl; }
      else if (b.l === mi){ lost++; kills += b.kl; loss += b.kw; }
    }
    if (!best || bScore(b) > bScore(best)) best = b;
    if (mi >= 0 && b.ws != null){ if (b.w === mi) myArmy += b.ws; else if (b.l === mi) myArmy += b.ls; }
  });
  var mineMode = mode === 'mine' && mi >= 0;
  var tot = mineMode
    ? [['⚔ Bitwy', fmtN(nB)], ['👥 Twoich w boju', soldiers(myArmy)], ['🏆 Wygrane / przegrane', won + ' / ' + lost], ['🗡 Zabici wrogowie', soldiers(kills)], ['💀 Twoje straty', soldiers(loss)]]
    : [['⚔ Bitwy na świecie', fmtN(nB)], ['👥 Żołnierzy w boju', soldiers(engaged)], ['💀 Polegli łącznie', soldiers(dead)], ['🗡 Średnio na bitwę', nB ? soldiers(Math.round(dead / nB * 10) / 10) : '0']];
  var prev = lastTot; lastTot = tot.map(function(t){ return t[1]; });
  var totHtml = '<div class="tl-tot">' + tot.map(function(t, i){
    var bump = prev && prev[i] !== t[1] ? ' class="bump"' : '';
    return '<div' + bump + '>' + t[0] + '<b>' + t[1] + '</b></div>';
  }).join('') + '</div>';

  var rg = frameRange(idx);
  var now = battlesIn(rg[0], rg[1], mi).sort(function(a, b){ return bScore(b) - bScore(a); });
  var isEnd = idx === frames.length - 1;
  var listHtml, title;
  if (isEnd){
    title = '🏛 Najważniejsze bitwy w historii';
    var top = upto.slice().sort(function(a, b){ return bScore(b) - bScore(a); }).slice(0, 5);
    listHtml = top.map(function(b){ return '<div style="display:flex;gap:6px;align-items:center"><small style="color:#f6dfa6;min-width:58px">Runda ' + b.r + '</small><div style="flex:1">' + battleRow(b, mi) + '</div></div>'; }).join('');
  } else {
    title = '📜 Bitwy w tej rundzie' + (now.length ? ' (' + now.length + ')' : '');
    listHtml = now.length
      ? now.slice(0, 4).map(function(b){ return battleRow(b, mi); }).join('') + (now.length > 4 ? '<div class="tl-none">…i jeszcze ' + (now.length - 4) + ' potyczek</div>' : '')
      : '<div class="tl-none">Spokojna runda – bez walk.</div>';
  }
  chronEl.innerHTML = '<h3><span>⚔ Kronika bitew</span>' +
    (best ? '<small style="color:#c9d4e4;font-weight:600">Największa dotąd: <b style="color:#ffd9b8">' + esc(best.n) + '</b> (runda ' + best.r + (best.ws != null ? ', 👥 ' + soldiers(best.ws + best.ls) : '') + ', 💀 ' + soldiers(best.kw + best.kl) + ')</small>' : '') +
    '</h3>' + totHtml + '<div style="font-size:12px;color:#f6dfa6;font-weight:700;margin-bottom:5px">' + title + '</div><div class="tl-bl">' + listHtml + '</div>';

  /* wyskakująca karta dla najważniejszej bitwy tej rundy */
  var top1 = now[0];
  if (top1 && !isEnd && (top1.big || top1.kw + top1.kl >= 2 || now.length >= 3)){
    toastEl.innerHTML = '<div class="tt">' + (top1.big ? 'Wielka bitwa · runda ' : 'Walki · runda ') + top1.r + '</div>' +
      '<div class="tn">' + esc(top1.n) + '</div>' +
      sideHtml(top1.w) + ' pokonuje ' + sideHtml(top1.l) +
      (top1.ws != null ? '<div style="margin-top:4px">👥 Walczyło <b>' + soldiers(top1.ws + top1.ls) + '</b> (' + soldiers(top1.ws) + ' vs ' + soldiers(top1.ls) + ')</div>' + armyHtml(top1) : '') +
      '<div style="margin-top:4px">💀 Poległo <b>' + soldiers(top1.kw + top1.kl) + '</b> żołnierzy' + (now.length > 1 ? ' · ' + now.length + ' starć w rundzie' : '') + '</div>';
    toastEl.classList.add('on');
    clearTimeout(toastT);
    toastT = setTimeout(function(){ toastEl.classList.remove('on'); }, Math.max(900, 1600 / speed));
  } else if (!top1 || isEnd){
    toastEl.classList.remove('on');
  }
}

function stopPlay(){
  playing = false;
  if (timer){ clearInterval(timer); timer = 0; }
  playBtn.textContent = '▶ Odtwórz';
}

function startPlay(){
  if (frames.length <= 1) return;
  if (idx >= frames.length - 1) idx = 0;
  stopPlay();
  playing = true;
  playBtn.textContent = '⏸ Pauza';
  var ms = Math.max(90, Math.round(520 / speed));
  var hold = 0;
  timer = setInterval(function(){
    if (hold > 0){ hold--; return; }
    if (idx < frames.length - 1){
      idx++;
      drawFrame();
      /* przy wielkiej bitwie timelapse na chwilę zwalnia, żeby dało się przeczytać */
      var rg = frameRange(idx), mi = myPlayerIdx();
      if (battlesIn(rg[0], rg[1], mi).some(function(b){ return b.big; })) hold = 2;
    } else {
      stopPlay();
    }
  }, ms);
}

function syncTabs(){
  var mi = myPlayerIdx();
  var btns = tabsEl.querySelectorAll('button');
  btns[0].style.display = mi >= 0 ? '' : 'none';
  if (mi < 0) mode = 'all';
  for (var i = 0; i < btns.length; i++){
    btns[i].classList.toggle('on', btns[i].getAttribute('data-mode') === mode);
  }
}

function openModal(){
  if (typeof S === 'undefined' || !S || !S.own || !S.t) return;
  capture(true);
  frames = (S.tl || []).map(function(f){ return {r: f.r, o: f.o, c: f.c, v: f.v}; });
  /* jeśli bieżący stan różni się od ostatniej nagranej rundy, dopisz klatkę „teraz” */
  var curEnc = rleEnc(S.own);
  var last = frames.length ? frames[frames.length - 1] : null;
  var curCities = snapCities(), curSeen = snapSeen();
  if (!last || last.o !== curEnc || JSON.stringify(last.c) !== JSON.stringify(curCities) || JSON.stringify(last.v) !== JSON.stringify(curSeen)){
    frames.push({r: S.round || 1, o: curEnc, c: curCities, v: curSeen, live: true});
  }
  rangeEl.max = String(Math.max(0, frames.length - 1));
  idx = 0; epochKey = ''; epSel = -1;
  lastTot = null;
  mode = myPlayerIdx() >= 0 ? 'mine' : 'all';
  syncTabs();
  bgKey = '';
  ov.classList.add('on');
  drawFrame();
  if (frames.length > 1) startPlay();
  else stopPlay();
}

function closeModal(){
  stopPlay();
  ov.classList.remove('on');
}

/* ---------- zdarzenia UI ---------- */
document.getElementById('tlClose').onclick = closeModal;
ov.addEventListener('click', function(e){ if (e.target === ov) closeModal(); });
playBtn.onclick = function(){ if (playing) stopPlay(); else startPlay(); };
restartBtn.onclick = function(){ idx = 0; drawFrame(); if (frames.length > 1) startPlay(); };
rangeEl.addEventListener('input', function(){
  stopPlay();
  idx = Math.max(0, Math.min(frames.length - 1, parseInt(rangeEl.value, 10) || 0));
  drawFrame();
});
tabsEl.addEventListener('click', function(e){
  var b = e.target && e.target.closest && e.target.closest('button[data-mode]');
  if (!b) return;
  mode = b.getAttribute('data-mode') || 'mine';
  syncTabs();
  drawFrame();
});
spdEl.addEventListener('click', function(e){
  var b = e.target && e.target.closest && e.target.closest('button[data-sp]');
  if (!b) return;
  speed = parseFloat(b.getAttribute('data-sp')) || 1;
  var all = spdEl.querySelectorAll('button');
  for (var i = 0; i < all.length; i++) all[i].classList.toggle('on', all[i] === b);
  if (playing) startPlay();
});
window.addEventListener('keydown', function(e){
  if (!ov.classList.contains('on')) return;
  if (e.key === 'Escape'){ closeModal(); }
  else if (e.key === ' '){ e.preventDefault(); if (playing) stopPlay(); else startPlay(); }
  else if (e.key === 'ArrowLeft'){ e.preventDefault(); stopPlay(); if (idx > 0){ idx--; drawFrame(); } }
  else if (e.key === 'ArrowRight'){ e.preventDefault(); stopPlay(); if (idx < frames.length - 1){ idx++; drawFrame(); } }
});
window.addEventListener('resize', function(){
  if (ov.classList.contains('on')){ bgKey = ''; drawFrame(); }
});

/* ---------- przycisk w oknie Statystyki ---------- */
var _stats = window.stats;
if (typeof _stats === 'function'){
  window.stats = function(){
    capture(false);
    var res = _stats.apply(this, arguments);
    try {
      var stc = document.getElementById('stc');
      if (stc && !document.getElementById('tlOpenBtn')){
        var cnt = (typeof S !== 'undefined' && S && Array.isArray(S.tl)) ? S.tl.length : 1;
        var bar = document.createElement('div');
        bar.className = 'tl-bar';
        bar.innerHTML =
          '<button type="button" id="tlOpenBtn" class="p">🎞 Timelapse państwa</button>' +
          '<span class="tl-meta">Historia mapy: <b>' + cnt + '</b> ' + (cnt === 1 ? 'runda' : (cnt >= 2 && cnt <= 4 ? 'rundy' : 'rund')) + '</span>';
        var h3 = stc.querySelector('h3');
        if (h3 && h3.nextSibling) stc.insertBefore(bar, h3.nextSibling);
        else stc.insertBefore(bar, stc.firstChild);
        document.getElementById('tlOpenBtn').onclick = openModal;
      }
    } catch (e) {}
    return res;
  };
}

window.TIMELAPSE = {open: openModal, close: closeModal, capture: capture};
})();


/* >>>>>>>>>> GALERIA SŁAW – zapis i powtórki bitew <<<<<<<<<< */
(function(){
'use strict';
var KEY='imp_fame', MAXB=20, MAXF=600, rec=null;
function load(){try{return JSON.parse(localStorage.getItem(KEY)||'[]')||[]}catch(e){return[]}}
function store(a){for(var n=a.length;n>0;n--){try{localStorage.setItem(KEY,JSON.stringify(a.slice(0,n)));return}catch(e){}}}
function snap(B){return{u:B.units.map(function(u){return[u.id,u.cell,u.hp,u.side,u.k]}),l:(B.log&&B.log.length?B.log[B.log.length-1].t:''),rd:B.round}}
function tick(){
  try{
    var B=(typeof S!=='undefined'&&S)?S.bt:null, F=(typeof FZ!=='undefined')?FZ:null;
    if(!B){rec=null;return}
    if(!rec||rec.id!==B.id){
      if(!F||!F.cells||F.battle!==B)return;
      rec={id:B.id,name:B.name,a:(S.pl[B.atkP]||{}).name||'Napastnik',d:(S.pl[B.defP]||{}).name||'Obrońca',col:B.col.slice(),
        cells:F.cells.filter(function(c){return c.play}).map(function(c){return[c.i,+c.ux.toFixed(2),+c.uy.toFixed(2),c.block?1:0]}),
        walls:B.walls?Object.keys(B.walls):[],f:[],key:''};
    }
    var s=snap(B),k=JSON.stringify(s.u)+s.rd;
    if(k!==rec.key&&rec.f.length<MAXF){rec.key=k;rec.f.push(s)}
  }catch(e){}
}
setInterval(tick,250);
var _fin=window.finishBattle;
if(typeof _fin==='function')window.finishBattle=function(){
  try{
    var B=(typeof FZ!=='undefined'&&FZ)?FZ.battle:null;tick();
    if(B&&B.phase==='over'&&!B.fin&&rec&&rec.id===B.id&&rec.f.length){
      var R=null;try{R=battleLosses(B)}catch(e){}
      var e={id:rec.id,name:rec.name,a:rec.a,d:rec.d,col:rec.col,date:Date.now(),win:B.win,retreat:!!B.retreat,
        la:R?R[0].n:0,ld:R?R[1].n:0,na:rec.f[0].u.filter(function(u){return u[3]===0}).length,nd:rec.f[0].u.filter(function(u){return u[3]===1}).length,
        rounds:B.round,cells:rec.cells,walls:rec.walls,f:rec.f.map(function(x){return{u:x.u,l:x.l,rd:x.rd}})};
      var a=load().filter(function(x){return x.id!==e.id});a.unshift(e);store(a.slice(0,MAXB));
    }
  }catch(err){if(window.console)console.warn('Galeria Sław:',err)}
  return _fin.apply(this,arguments);
};
function h(t){return String(t==null?'':t).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
window.fameList=function(el){
  el=el||document.getElementById('igMine');if(!el)return;var a=load();
  if(!a.length){el.innerHTML='<p class="ig-empty">Nie stoczyłeś jeszcze żadnej bitwy. Każda bitwa z Twoich gier zapisze się tutaj razem z powtórką.</p>';return}
  el.innerHTML=a.map(function(b,i){var w=b.win===0?b.a:b.d;
    return '<div class="ig-card"><div class="ig-top"><span class="ig-ic">'+(b.win===0?'⚔️':'🛡️')+'</span><div><b>'+h(b.name)+'</b><small>📅 '+new Date(b.date).toLocaleString('pl-PL')+' · rund: '+(b.rounds||1)+'</small></div></div>'+
    '<p><span style="color:'+h(b.col[0])+'">⚔ '+h(b.a)+'</span> ('+b.na+' jedn.) vs <span style="color:'+h(b.col[1])+'">🛡 '+h(b.d)+'</span> ('+b.nd+' jedn.)<br>🏆 Zwycięzca: <b>'+h(w)+'</b>'+(b.retreat?' (wróg się wycofał)':'')+' · straty: '+b.la+' / '+b.ld+'</p>'+
    '<div class="ig-btns"><button type="button" class="ig-play" data-i="'+i+'">▶ Obejrzyj powtórkę</button><button type="button" class="ig-del" data-i="'+i+'">🗑</button></div></div>'}).join('');
  el.querySelectorAll('.ig-play').forEach(function(b){b.onclick=function(){replay(load()[+b.dataset.i])}});
  el.querySelectorAll('.ig-del').forEach(function(b){b.onclick=function(){if(!confirm('Usunąć tę bitwę z Galerii?'))return;var a=load();a.splice(+b.dataset.i,1);store(a);fameList(el)}});
};
var NM={W:'⚔',A:'🏹',S:'⛺',C:'👁',K:'🐎'};
function replay(b){
  if(!b)return;var ov=document.createElement('div');ov.className='ig-rp';
  ov.innerHTML='<div class="ig-rpc"><div class="ig-rph"><b>🎬 '+h(b.name)+'</b><button type="button" class="ig-x">✖</button></div><canvas></canvas><div class="ig-log"></div>'+
    '<div class="ig-ctl"><button type="button" class="ig-pp">⏸</button><input type="range" min="0" value="0"><select><option value="1">1×</option><option value="2">2×</option><option value="4">4×</option></select><span class="ig-fr"></span></div></div>';
  document.body.appendChild(ov);
  var cv=ov.querySelector('canvas'),g=cv.getContext('2d'),sl=ov.querySelector('input'),pp=ov.querySelector('.ig-pp'),sp=ov.querySelector('select'),lg=ov.querySelector('.ig-log'),fr=ov.querySelector('.ig-fr');
  var pos={},x0=1e9,x1=-1e9,y0=1e9,y1=-1e9,wl={};(b.walls||[]).forEach(function(w){wl[w]=1});
  b.cells.forEach(function(c){pos[c[0]]=c;x0=Math.min(x0,c[1]);x1=Math.max(x1,c[1]);y0=Math.min(y0,c[2]);y1=Math.max(y1,c[2])});
  sl.max=b.f.length-1;var i=0,play=true,last=0,timer;
  function draw(){
    var W=Math.min(640,innerWidth-40),H=Math.round(W*0.75),dpr=window.devicePixelRatio||1;cv.width=W*dpr;cv.height=H*dpr;cv.style.width=W+'px';cv.style.height=H+'px';g.setTransform(dpr,0,0,dpr,0,0);
    var sc=Math.min((W-40)/((x1-x0)||1),(H-40)/((y1-y0)||1)),ox=(W-(x1-x0)*sc)/2-x0*sc,oy=(H-(y1-y0)*sc)/2-y0*sc,r=Math.max(6,sc*0.48);
    g.fillStyle='#3d5a2e';g.fillRect(0,0,W,H);
    b.cells.forEach(function(c){var x=c[1]*sc+ox,y=c[2]*sc+oy;g.beginPath();for(var k=0;k<6;k++){var a=Math.PI/3*k+Math.PI/6;g.lineTo(x+Math.cos(a)*r*1.15,y+Math.sin(a)*r*1.15)}g.closePath();g.fillStyle=wl[c[0]]?'#8a8172':c[3]?'#6b5a3a':'#5c7d45';g.fill();g.strokeStyle='#0002';g.stroke()});
    var f=b.f[i];(f.u||[]).forEach(function(u){var c=pos[u[1]];if(!c)return;var x=c[1]*sc+ox,y=c[2]*sc+oy;
      g.beginPath();g.arc(x,y,r*0.78,0,7);g.fillStyle=b.col[u[3]]||'#fff';g.fill();g.lineWidth=2;g.strokeStyle=u[3]?'#fff':'#000';g.stroke();
      g.font=Math.round(r*0.9)+'px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#fff';g.fillText(NM[u[4]]||'●',x,y);
      g.font='bold '+Math.max(9,Math.round(r*0.55))+'px sans-serif';g.fillStyle='#fff';g.strokeStyle='#000';g.lineWidth=3;g.strokeText(u[2],x+r*0.6,y-r*0.6);g.fillText(u[2],x+r*0.6,y-r*0.6)});
    lg.textContent=f.l||'';fr.textContent='Runda '+(f.rd||1)+' · '+(i+1)+'/'+b.f.length;sl.value=i;
  }
  function step(t){if(!ov.isConnected)return;if(play&&t-last>700/(+sp.value)){last=t;if(i<b.f.length-1){i++;draw()}else{play=false;pp.textContent='▶'}}timer=requestAnimationFrame(step)}
  pp.onclick=function(){if(!play&&i>=b.f.length-1)i=0;play=!play;pp.textContent=play?'⏸':'▶';draw()};
  sl.oninput=function(){i=+sl.value;draw()};
  ov.querySelector('.ig-x').onclick=function(){cancelAnimationFrame(timer);ov.remove()};
  draw();timer=requestAnimationFrame(step);
}
window.fameReplay=replay;
})();
