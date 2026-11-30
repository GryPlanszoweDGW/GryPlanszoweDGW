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

/* Teren jak w bitwie: rysuje się tylko to, co widać na ekranie. Po przesunięciu lub przybliżeniu
   mapy nowy fragment terenu dorysowuje się po chwili, a dookoła nic nie jest przygotowane wcześniej. */
(function(){
  var MARGINES = 0.6;   /* zapas wokół ekranu, w kratkach (0 = dokładnie to, co widać) */
  var WID = null;       /* widoczny obszar w współrzędnych mapy */
  function widok(){
    var w = document.getElementById('wrap'); if (!w || typeof cv === 'undefined' || typeof zoom === 'undefined') return null;
    var a = w.getBoundingClientRect(), b = cv.getBoundingClientRect(), m = R * 2 * MARGINES + R;
    /* ukryta gra / jeszcze nieułożona mapa: nie przycinaj niczego (inaczej cały teren znika) */
    if (!(w.clientWidth > 50 && w.clientHeight > 50 && b.width > 0 && b.height > 0 && zoom > 0)) return null;
    return {x0: (a.left - b.left) / zoom - m, y0: (a.top - b.top) / zoom - m, x1: (a.right - b.left) / zoom + m, y1: (a.bottom - b.top) / zoom + m};
  }
  var oTile = window.gfxTile;
  if (typeof oTile === 'function') window.gfxTile = function(ty, q, r, x, y){
    if (WID && (x < WID.x0 || x > WID.x1 || y < WID.y0 || y > WID.y1)) return;
    return oTile.apply(this, arguments);
  };
  var oDraw = window.draw, wTrakcie = false;
  function zmienil(a, b){
    return !a || !b || Math.abs(a.x0 - b.x0) > 1 || Math.abs(a.y0 - b.y0) > 1 || Math.abs(a.x1 - b.x1) > 1 || Math.abs(a.y1 - b.y1) > 1;
  }
  if (typeof oDraw === 'function') window.draw = function(){
    var nowy = widok(), BL = window.__baseLayer, res;
    if (zmienil(nowy, WID) && BL) BL.sg = null;   /* wymuś przerysowanie terenu dla nowego widoku */
    WID = nowy;
    res = oDraw.apply(this, arguments);
    /* draw() układa mapę (layoutPan, wyśrodkowanie) dopiero w trakcie – jeśli widok po układzie jest inny
       niż ten, dla którego przycięliśmy teren, narysuj jeszcze raz z poprawnym widokiem */
    if (!wTrakcie){
      var po = widok();
      if (zmienil(po, WID)){
        wTrakcie = true;
        try { WID = po; if (window.__baseLayer) window.__baseLayer.sg = null; res = oDraw.apply(this, arguments); }
        finally { wTrakcie = false; }
      }
    }
    return res;
  };
  var t = 0;
  function poRuchu(){
    clearTimeout(t);
    t = setTimeout(function(){
      var g = document.getElementById('game');
      if (typeof S !== 'undefined' && S && S.pl && g && g.style.display !== 'none' && !(typeof FZ !== 'undefined' && FZ)) window.draw(vision(meIdx()));
    }, 140);
  }
  function podepnij(){ var w = document.getElementById('wrap'); if (w) w.addEventListener('scroll', poRuchu, {passive: true}); else setTimeout(podepnij, 300); }
  podepnij();
  window.addEventListener('resize', poRuchu);
})();
