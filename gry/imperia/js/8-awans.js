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

function capture(updateCurrent){
  try {
    if (typeof S === 'undefined' || !S || !S.own || !S.t || !S.pl || !S.w || !S.h) return;
    if (!Array.isArray(S.tl)) S.tl = [];
    var rd = S.round || 1;
    var enc = rleEnc(S.own);
    var cit = snapCities();
    var last = S.tl.length ? S.tl[S.tl.length - 1] : null;
    if (!last || rd > last.r){
      S.tl.push({r: rd, o: enc, c: cit});
      if (S.tl.length > 600) S.tl.splice(1, S.tl.length - 600);
    } else if (updateCurrent && rd === last.r){
      if (last.o !== enc || last.c.length !== cit.length){
        last.o = enc;
        last.c = cit;
      }
    }
  } catch (e) {}
}

/* ---------- podpięcie nagrywania pod doEnd() i render() ---------- */
var _doEnd = window.doEnd;
if (typeof _doEnd === 'function'){
  window.doEnd = function(){
    capture(false);
    var res = _doEnd.apply(this, arguments);
    capture(false);
    return res;
  };
}
var _render = window.render;
if (typeof _render === 'function'){
  window.render = function(){
    try {
      if (typeof S !== 'undefined' && S && S.own && S.pl){
        if (!Array.isArray(S.tl) || !S.tl.length || (S.round || 1) > S.tl[S.tl.length - 1].r){
          capture(false);
        } else if (S.over >= 0){
          capture(true);
        }
      }
    } catch (e) {}
    return _render.apply(this, arguments);
  };
}

/* ---------- style nakładki timelapse ---------- */
var css = document.createElement('style');
css.textContent = [
  '.tl-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:10px 0 12px;padding:10px 12px;border-radius:12px;border:1px solid rgba(240,204,131,.32);background:linear-gradient(135deg,rgba(240,204,131,.12),rgba(20,34,56,.65))}',
  '.tl-bar .tl-meta{font-size:12px;color:#c9d4e4}',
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
function buildBg(){
  var w = S.w, h = S.h;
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
  var key = w + 'x' + h + '|' + cssW + 'x' + cssH + '|' + dpr + '|' + (S.t ? S.t.slice(0, 24) : '');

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
  buildBg();
  var fr = frames[idx] || frames[0];
  var own = fr.dec || (fr.dec = rleDec(fr.o, S.w * S.h));
  var w = S.w, h = S.h, mi = myPlayerIdx();
  var fullVis = (mi < 0) || !!S.reveal || (S.over >= 0);
  var seen = (!fullVis && S.pl[mi] && S.pl[mi].seen) ? S.pl[mi].seen : null;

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
      if (seen && o !== mi && seen.charAt(ti) !== '1') continue;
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
      if (seen && o2 !== mi && seen.charAt(ti2) !== '1') continue;
      var bx = geom.ox + (x2 + (y2 & 1) * 0.5) * geom.hw;
      var by = geom.oy + y2 * 1.5 * geom.r;
      g.strokeStyle = (mode === 'mine' && o2 === mi) ? '#fff4cf' : 'rgba(255,255,255,.72)';
      g.lineWidth = Math.max(1.2, geom.r * 0.16);
      g.beginPath();
      for (var k = 0; k < 6; k++){
        var nb = edgeNb(x2, y2, k);
        var nq = nb[0], nr = nb[1];
        var no = (nq >= 0 && nr >= 0 && nq < w && nr < h) ? ((+own.charAt(nr * w + nq) || 0) - 1) : -1;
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
    if (seen && co !== mi && seen.charAt(ti) !== '1') return;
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
      for (var p = 0; p < prevOwn.length; p++) if (prevOwn.charAt(p) === targetCh) prevCnt++;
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
      return '<span class="tl-pill"><i class="tl-dot" style="background:' + pCol(x.i) + '"></i><b>' + esc(pName(x.i)) + '</b> ' + x.n + ' (' + pct2 + '%)</span>';
    }).join('');
  }

  if (frames.length <= 1){
    hintEl.textContent = 'Historia zapisuje się automatycznie co rundę. Zagraj kilka tur, a potem wróć tutaj, żeby obejrzeć rozwój granic swojego państwa!';
  } else {
    hintEl.textContent = (!fullVis && mode === 'all')
      ? 'W trybie „Cały świat” podczas trwającej gry widać tylko odkryte przez Ciebie ziemie. Spacja = pauza/odtwarzanie, strzałki ←/→ = krok.'
      : 'Spacja = pauza/odtwarzanie, strzałki ←/→ = pojedyncza runda, Esc = zamknij.';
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
  timer = setInterval(function(){
    if (idx < frames.length - 1){
      idx++;
      drawFrame();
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
  capture(false);
  frames = (S.tl || []).map(function(f){ return {r: f.r, o: f.o, c: f.c}; });
  /* jeśli bieżący stan różni się od ostatniej nagranej rundy, dopisz klatkę „teraz” */
  var curEnc = rleEnc(S.own);
  var last = frames.length ? frames[frames.length - 1] : null;
  if (!last || last.o !== curEnc){
    frames.push({r: S.round || 1, o: curEnc, c: snapCities(), live: true});
  }
  rangeEl.max = String(Math.max(0, frames.length - 1));
  idx = 0;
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


/* ===== imperia-szyk.js ===== */
/* ==========================================================
   Imperia – SZYK BOJOWY (taktyczne formacje)
   1) Nowe formacje liczone z pozycji:
      - Zwarty szyk: jednostka bojowa z 3+ sojusznikami tuż obok  → +1 obrona
      - Klin kawalerii: kawaleria obok innej kawalerii            → +1 atak
      - Osamotniony: jednostka bojowa bez żadnego sojusznika obok → −1 obrona
   2) Widać szyk: zwarte grupy jednostek mają wspólny obrys w kolorze strony
      i chorągiewkę „Szyk ×N”.
   3) MARSZ SZYKIEM (przycisk „⚔ Marsz szykiem” lub klawisz G):
      zaznacz jednostkę i kliknij puste pole – cały zwarty oddział (jednostki
      stykające się ze sobą) przesuwa się razem, zachowując kształt.
   ========================================================== */
(function(){
'use strict';
if (typeof window.formBonus !== 'function' || typeof window.fzDraw !== 'function') return;

var DIRS = [[1,0],[0,1],[-1,1],[-1,0],[0,-1],[1,-1]]; /* kierunki zgodne z krawędziami heksa (kąt 60·k) */
var MILK = {W:1, A:1, K:1, C:1};
var march = false;
var ASSAULT = null; /* {id: premia} – jednostki w trakcie natarcia szykiem */

try { FC.zw = ['#9be36b','⛨','Zwarty szyk']; FC.klin = ['#c99bff','🐎','Klin kawalerii']; } catch (e) {}

function cellMap(){
  var m = FZ._abm;
  if (m && m.cells === FZ.cells) return m.map;
  var map = Object.create(null);
  FZ.cells.forEach(function(c){ map[c.a + ',' + c.b] = c; });
  FZ._abm = {cells: FZ.cells, map: map};
  return map;
}
function occMap(Bt){ var o = Object.create(null); Bt.units.forEach(function(u){ o[u.cell] = u; }); return o; }
function allyNb(Bt, u, occ){
  var c = FZ.cells[u.cell], map = cellMap(), out = [];
  if (!c) return out;
  for (var k = 0; k < 6; k++){
    var n = map[(c.a + DIRS[k][0]) + ',' + (c.b + DIRS[k][1])];
    var x = n && occ[n.i];
    if (x && x.side === u.side && x.id !== u.id) out.push(x);
  }
  return out;
}

/* ---------- 1) nowe formacje ---------- */
var oFB = window.formBonus;
window.formBonus = function(Bt, u){
  var r = oFB.apply(this, arguments);
  try {
    if (!r || !u || !MILK[u.k] || !FZ || !FZ.cells || !FZ.cells[u.cell]) return r;
    var occ = occMap(Bt), adj = allyNb(Bt, u, occ);
    var n = {atk: r.atk, def: r.def, names: r.names.slice(), links: r.links.slice(), tp: r.tp.slice()};
    if (adj.length >= 3){ n.def++; n.names.push('Zwarty szyk (+1 obrona)'); n.tp.push({k:'zw', ids: adj.map(function(x){ return x.id; })}); }
    if (u.k === 'K'){ var kk = adj.filter(function(x){ return x.k === 'K'; }); if (kk.length){ n.atk++; n.names.push('Klin kawalerii (+1 atak)'); n.tp.push({k:'klin', ids: kk.map(function(x){ return x.id; })}); } }
    if (ASSAULT && ASSAULT[u.id]){ n.atk += ASSAULT[u.id]; n.names.push('Natarcie szykiem (+' + ASSAULT[u.id] + ' atak)'); }
    if (!adj.length && Bt.units.some(function(x){ return x.side === u.side && x.id !== u.id; })){ n.def--; n.names.push('Osamotniony (−1 obrona)'); }
    return n;
  } catch (e) { return r; }
};

/* ---------- zwarte grupy (jednostki stykające się ze sobą) ---------- */
function groupOf(Bt, u, occ){
  occ = occ || occMap(Bt);
  var seen = Object.create(null), out = [], st = [u]; seen[u.id] = 1;
  while (st.length){ var x = st.pop(); out.push(x); allyNb(Bt, x, occ).forEach(function(y){ if (!seen[y.id]){ seen[y.id] = 1; st.push(y); } }); }
  return out;
}
function groups(Bt, list){
  var occ = Object.create(null); list.forEach(function(u){ occ[u.cell] = u; });
  var seen = Object.create(null), res = [];
  list.forEach(function(u){ if (seen[u.id]) return; var g = []; var st = [u]; seen[u.id] = 1;
    while (st.length){ var x = st.pop(); g.push(x); allyNb(Bt, x, occ).forEach(function(y){ if (!seen[y.id]){ seen[y.id] = 1; st.push(y); } }); }
    res.push(g); });
  return res;
}

/* ---------- 2) rysowanie obrysu szyku ---------- */
var oDraw = window.fzDraw;
window.fzDraw = function(){
  var r = oDraw.apply(this, arguments);
  try { var Bt = FZ && FZ.battle; if (Bt && FZ.cells && typeof fzc !== 'undefined') overlay(Bt); } catch (e) { if (window.console) console.warn('Imperia szyk:', e); }
  return r;
};
function overlay(Bt){
  var g = fzc.getContext('2d'), dpr = FZ.dpr, s = FZ.s, now = performance.now(), vis = vUn(Bt), map = cellMap();
  var gs = groups(Bt, vis), selU = Bt.units.find(function(u){ return u.id === Bt.sel; });
  var selG = march && selU && canAct(Bt) ? groupOf(Bt, selU) : null, selSet = Object.create(null);
  if (selG) selG.forEach(function(x){ selSet[x.id] = 1; });
  g.save(); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.lineCap = 'round'; g.lineJoin = 'round';
  gs.forEach(function(grp){
    if (grp.length < 2) return;
    var side = grp[0].side, col = Bt.col[side] || '#fff', ids = Object.create(null), R = s * .97;
    grp.forEach(function(u){ ids[u.cell] = 1; });
    var path = new Path2D(), fill = new Path2D(), top = null;
    grp.forEach(function(u){
      var c = FZ.cells[u.cell], p = upos(u, now), o = curOff(u.id, now), x = p[0] - o[0], y = p[1] - o[1];
      if (!top || y < top[1]) top = [x, y];
      for (var k = 0; k < 6; k++){
        var a0 = Math.PI / 180 * (60 * k - 30), a1 = Math.PI / 180 * (60 * k + 30);
        if (k === 0) fill.moveTo(x + R * Math.cos(a0), y + R * Math.sin(a0));
        fill.lineTo(x + R * Math.cos(a1), y + R * Math.sin(a1));
        var n = map[(c.a + DIRS[k][0]) + ',' + (c.b + DIRS[k][1])];
        if (n && ids[n.i]) continue;
        path.moveTo(x + R * Math.cos(a0), y + R * Math.sin(a0)); path.lineTo(x + R * Math.cos(a1), y + R * Math.sin(a1));
      }
      fill.closePath();
    });
    var hl = selG && selSet[grp[0].id];
    g.globalAlpha = hl ? .22 : .08; g.fillStyle = hl ? '#fff1a8' : col; g.fill(fill);
    g.globalAlpha = .85; g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = Math.max(3, s * .2); g.stroke(path);
    g.globalAlpha = 1; g.strokeStyle = hl ? '#fff1a8' : col; g.lineWidth = Math.max(1.6, s * .1); g.stroke(path);
    if (grp.length >= 3 && top){
      var fs = Math.max(9, s * .42), tx = hl ? '⚔ Szyk ×' + grp.length + ' – pole: marsz · wróg: natarcie' : '⚜ Szyk ×' + grp.length;
      g.font = '700 ' + fs + 'px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      var w = g.measureText(tx).width + fs, yy = top[1] - s * 1.35;
      g.fillStyle = 'rgba(8,14,24,.85)'; g.fillRect(top[0] - w / 2, yy - fs * .75, w, fs * 1.5);
      g.fillStyle = col; g.fillRect(top[0] - w / 2, yy - fs * .75, 3, fs * 1.5);
      g.fillStyle = hl ? '#fff1a8' : '#f0d9ad'; g.fillText(tx, top[0], yy);
    }
  });
  if (selG && selG.length >= 2){
    var tm = assaultTargets(Bt, selG), pulse = .6 + .4 * Math.sin(now / 180);
    vis.forEach(function(e){
      var cnt = tm[e.id]; if (!cnt) return;
      var p = upos(e, now), o = curOff(e.id, now), x = p[0] - o[0], y = p[1] - o[1];
      g.globalAlpha = pulse; g.strokeStyle = '#ff4d3d'; g.lineWidth = Math.max(2, s * .14);
      g.setLineDash([s * .3, s * .18]); g.beginPath(); g.arc(x, y, s * .78, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
      var fs = Math.max(9, s * .4), tx = '⚔×' + cnt;
      g.globalAlpha = 1; g.font = '800 ' + fs + 'px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      var w = g.measureText(tx).width + fs * .8, yy = y + s * .95;
      g.fillStyle = 'rgba(60,6,6,.9)'; g.fillRect(x - w / 2, yy - fs * .7, w, fs * 1.4);
      g.fillStyle = '#ffd0c8'; g.fillText(tx, x, yy);
    });
    g.globalAlpha = 1;
  }
  g.restore();
}

/* ---------- 3) marsz szykiem ---------- */
async function marchTo(Bt, lead, bi){
  var cells = FZ.cells, map = cellMap(), lc = cells[lead.cell], tc = cells[bi];
  var da = tc.a - lc.a, db = tc.b - lc.b;
  var grp = groupOf(Bt, lead).filter(function(u){ return !u.attacked && u.mvLeft > 0; });
  if (!grp.length) return false;
  /* kierunek marszu – najpierw ruszają jednostki z czoła */
  var dx = tc.ux - lc.ux, dy = tc.uy - lc.uy;
  grp.sort(function(a, b){ return (cells[b.cell].ux * dx + cells[b.cell].uy * dy) - (cells[a.cell].ux * dx + cells[a.cell].uy * dy); });
  var now = performance.now(), moved = 0, stuck = 0, taken = Object.create(null);
  for (var i = 0; i < grp.length; i++){
    var u = grp[i], c = cells[u.cell], want = map[(c.a + da) + ',' + (c.b + db)];
    Bt.ver++; var R = getReach(Bt, u), best = null;
    R.forEach(function(cost, ci){
      if (taken[ci]) return;
      var d = want ? hd(cells[ci], want) : 99;
      if (!best || d < best.d || (d === best.d && cost < best.cost)) best = {ci: ci, cost: cost, d: d};
    });
    var stay = want ? hd(c, want) : 99;
    if (!best || best.d >= stay){ stuck++; taken[u.cell] = 1; continue; }
    u.anim = {from: u.cell, t0: now, dur: 300}; u.cell = best.ci; u.mvLeft -= best.cost; taken[best.ci] = 1; moved++;
    if (best.d) stuck++;
  }
  if (!moved) return false;
  Bt.ver++;
  blog(Bt, '⚔ ' + sideLabel(Bt, lead.side) + ': oddział (' + moved + ' jedn.) maszeruje w szyku' + (stuck ? ' – ' + stuck + ' nie nadąża' : '') + '.', '');
  try { sfx('tap'); } catch (e) {}
  bsave(Bt); fzHud(); fzRedraw();
  await bsl(320);
  grp.forEach(function(u){ u.anim = null; });
  return true;
}


/* ---------- 4) NATARCIE SZYKIEM – cały oddział uderza naraz ---------- */
function alive(Bt, u){ return Bt.units.indexOf(u) >= 0; }
/* najtańsza pozycja, z której u może trafić cel e (null = nie dosięgnie) */
function strikeSpot(Bt, u, e){
  var cells = FZ.cells, st = ustat(Bt, u), ec = cells[e.cell], d0 = hd(cells[u.cell], ec);
  var okD = function(d){ return d >= 1 && d <= st.rng; };
  if (okD(d0)) return {ci: u.cell, cost: 0};
  if (u.attacked || u.mvLeft <= 0) return null;
  Bt.ver++; var R = getReach(Bt, u), best = null;
  R.forEach(function(cost, ci){
    var d = hd(cells[ci], ec); if (!okD(d)) return;
    var sc = cost + (st.rng > 1 ? (st.rng - d) * .4 : 0) - cells[ci].sub.cov * .3;
    if (!best || sc < best.sc) best = {ci: ci, cost: cost, sc: sc};
  });
  return best;
}
var _tc = {ver: -1};
function assaultTargets(Bt, grp){
  if (_tc.ver === Bt.ver && _tc.key === grp.map(function(x){ return x.id; }).join()) return _tc.m;
  var m = Object.create(null), ver = Bt.ver, foes = vUn(Bt).filter(function(x){ return x.side !== grp[0].side; });
  grp.forEach(function(u){ if (u.attacked || u.k === 'S') return; foes.forEach(function(e){ if (strikeSpot(Bt, u, e)) m[e.id] = (m[e.id] || 0) + 1; }); });
  Bt.ver = ver; _tc = {ver: ver, key: grp.map(function(x){ return x.id; }).join(), m: m};
  return m;
}
async function assault(Bt, lead, target){
  var cells = FZ.cells, live = function(){ return FZ && FZ.battle === Bt && Bt.phase === 'play'; };
  var grp = groupOf(Bt, lead).filter(function(u){ return !u.attacked && u.k !== 'S'; });
  if (grp.length < 2) return false;
  /* kolejność: najpierw ci, którzy już stoją w zasięgu, potem najbliżsi */
  grp.sort(function(a, b){ return hd(cells[a.cell], cells[target.cell]) - hd(cells[b.cell], cells[target.cell]) || (a.id === lead.id ? -1 : 1); });
  var tc0 = target.cell, n = 0, kills = 0, skip = 0;
  blog(Bt, '⚔ ' + sideLabel(Bt, lead.side) + ': NATARCIE SZYKIEM (' + grp.length + ' jedn.)!', 'crit');
  ASSAULT = Object.create(null);
  try {
    for (var i = 0; i < grp.length; i++){
      var u = grp[i]; if (!alive(Bt, u) || u.attacked) continue;
      var e = target, sp = alive(Bt, e) ? strikeSpot(Bt, u, e) : null;
      if (!sp){ /* cel padł albo poza zasięgiem – najbliższy inny wróg przy celu */
        var foes = Bt.units.filter(function(x){ return x.side !== u.side; }), bb = null;
        foes.forEach(function(f){ var s2 = strikeSpot(Bt, u, f); if (!s2) return; var d = hd(cells[f.cell], cells[tc0]); if (d > 2) return; if (!bb || d < bb.d || (d === bb.d && s2.cost < bb.sp.cost)) bb = {f: f, sp: s2, d: d}; });
        if (!bb){ skip++; continue; } e = bb.f; sp = bb.sp;
      }
      if (sp.ci !== u.cell){ await moveUnit(Bt, u, sp.ci, sp.cost); if (!live()) return true; }
      ASSAULT[u.id] = Math.min(2, n); /* każdy kolejny uderzający w natarciu: +1, od trzeciego +2 */
      var had = alive(Bt, e);
      await doAttack(Bt, u, e, false); n++;
      if (had && !alive(Bt, e)) kills++;
      if (!live()) return true;
      await bsl(160);
    }
  } finally { ASSAULT = null; }
  Bt.ver++;
  blog(Bt, '⚔ Natarcie zakończone: ' + n + ' uderzeń' + (kills ? ', poległo wrogów: ' + kills : '') + (skip ? ', ' + skip + ' nie dosięgło' : '') + '.', kills ? 'win' : '');
  bsave(Bt);
  return n > 0;
}

var _bc = window.battleClick;
window.battleClick = async function(px, py){
  var Bt = FZ && FZ.battle;
  try {
    if (march && Bt && Bt.phase === 'play' && !Bt.busy && canAct(Bt)){
      var cells = FZ.cells, s = FZ.s, bi = -1, bd = 1e9;
      cells.forEach(function(c){ var d = Math.pow(FZ.ccx + c.ux * s - px, 2) + Math.pow(FZ.ccy + c.uy * s - py, 2); if (d < bd){ bd = d; bi = c.i; } });
      var su = Bt.units.find(function(u){ return u.id === Bt.sel && u.side === Bt.turnSide; });
      var foe = bi >= 0 && Bt.units.find(function(u){ return u.cell === bi && u.side !== Bt.turnSide; });
      if (su && foe && bd <= s * s * 1.1 && groupOf(Bt, su).length >= 2 && (assaultTargets(Bt, groupOf(Bt, su))[foe.id] || 0) >= 1){
        Bt.busy = true; fzHud();
        var ok2 = false;
        try { ok2 = await assault(Bt, su, foe); } finally { if (FZ && FZ.battle === Bt && Bt.phase === 'play') Bt.busy = false; }
        fzHud(); fzRedraw();
        if (ok2) return;
      }
      if (su && bi >= 0 && bd <= s * s * 1.1 && cells[bi].play && !cells[bi].block && !Bt.units.some(function(u){ return u.cell === bi; })){
        Bt.busy = true;
        var ok = false;
        try { ok = await marchTo(Bt, su, bi); } finally { if (FZ && FZ.battle === Bt && Bt.phase === 'play') Bt.busy = false; }
        fzHud(); fzRedraw();
        if (ok) return;
      }
    }
  } catch (e) { if (window.console) console.warn('Imperia marsz:', e); if (Bt) Bt.busy = false; }
  return _bc.apply(this, arguments);
};

/* ---------- przycisk i klawisz G ---------- */
var mbtn = null;
function setMarch(on){
  march = on == null ? !march : !!on;
  if (mbtn){ mbtn.textContent = march ? '⚔ Rozkazy szyku: WŁ.' : '⚔ Rozkazy szyku (G)'; mbtn.classList.toggle('on', march); }
  try { if (FZ && FZ.battle){ FZ.battle.ver++; fzRedraw(); } } catch (e) {}
}
window.szykMarch = setMarch;
(function ui(){
  var fzw = document.getElementById('fzw'); if (!fzw) return;
  var st = document.createElement('style');
  st.textContent = '#szMBtn{position:absolute;right:14px;top:58px;z-index:4;display:none;padding:9px 12px;font-size:13px}body.inbattle #szMBtn{display:block}'
    + '#szMBtn.on{background:#f0d9ad;color:#1a1206;box-shadow:0 0 0 2px #fff1a8,0 0 14px rgba(255,241,168,.6)}'
    + '@media(max-width:820px){#fzw.mob #szMBtn{top:52px;right:8px}}';
  document.head.appendChild(st);
  mbtn = document.createElement('button'); mbtn.type = 'button'; mbtn.id = 'szMBtn'; mbtn.title = 'Rozkazy dla całego oddziału: puste pole = marsz, wróg = natarcie (klawisz G)';
  mbtn.onclick = function(){ setMarch(); };
  fzw.appendChild(mbtn); setMarch(false);
})();
document.addEventListener('keydown', function(e){
  if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  if ((e.key === 'g' || e.key === 'G') && FZ && FZ.battle) setMarch();
});
setInterval(function(){ if (march && !(FZ && FZ.battle)) setMarch(false); }, 1000);

/* ---------- opis w panelu ⚜ Formacje ---------- */
var _sgf = window.sgFormations;
if (typeof _sgf === 'function'){
  window.sgFormations = function(){
    var r = _sgf.apply(this, arguments);
    try {
      var p = document.getElementById('sgFPanel');
      if (p && p.style.display !== 'none' && !p.querySelector('.sz-extra')){
        var d = document.createElement('div'); d.className = 'sz-extra';
        d.innerHTML = '<p class="sgf-p"><b style="color:#f0d9ad">⚔ Szyk bojowy</b> – jednostki stykające się ze sobą tworzą zwarty oddział (wspólny obrys w kolorze strony).</p>'
          + '<div class="sgf-c" style="border-left-color:#9be36b"><div><b>Zwarty szyk</b> <span class="sgf-b" style="background:#9be36b">+1 obrona</span><br>Jednostka bojowa z co najmniej 3 sojusznikami tuż obok.</div></div>'
          + '<div class="sgf-c" style="border-left-color:#c99bff"><div><b>Klin kawalerii</b> <span class="sgf-b" style="background:#c99bff">+1 atak</span><br>Kawaleria stojąca obok innej kawalerii.</div></div>'
          + '<div class="sgf-c" style="border-left-color:#ff6b5e"><div><b>Osamotniony</b> <span class="sgf-b" style="background:#ff6b5e">−1 obrona</span><br>Jednostka bez żadnego sojusznika obok – nie odrywaj się od szyku!</div></div>'
          + '<p class="sgf-p"><b>Marsz szykiem</b> (przycisk lub klawisz <b>G</b>): zaznacz jednostkę i kliknij puste pole – cały oddział przesuwa się razem i zachowuje kształt. Jednostki, które nie mają dość ruchu, podchodzą jak najbliżej. </p><p class="sgf-p"><b style="color:#ff8a7a">Natarcie szykiem</b>: przy włączonych rozkazach kliknij wroga oznaczonego czerwonym kółkiem (⚔×N = ilu twoich go dosięgnie). Cały oddział uderza po kolei w jednej akcji – każdy podchodzi na pozycję i atakuje. Drugi uderzający dostaje +1 do ataku, kolejni +2. Gdy cel padnie, reszta bije najbliższego wroga obok.</p>';
        p.appendChild(d);
      }
    } catch (e) {}
    return r;
  };
}
})();
