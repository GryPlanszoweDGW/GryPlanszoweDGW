/* ==========================================================
   Imperia – tryb SOJUSZU (🤝 Gracze razem kontra boty)
   Opcja w pokoju (host) i w grze lokalnej. Ludzie są w jednej drużynie, boty w drugiej:
   sojusznicy nie mogą atakować swoich oddziałów ani zdobywać swoich miast.
   Boty od razu znają miasta graczy i ruszają na nich agresywnie (patrz runAI w 1-silnik.js).
   ========================================================== */
(function(){
'use strict';
var _mv = window.moveU;
if (typeof _mv === 'function'){
  window.moveU = function(u, q, r){
    try {
      if (S && S.coop && u){
        var foe = S.units.some(function(x){ return x.q == q && x.r == r && x.o != u.o && !isAlly(x.o, u.o); });
        var alC = S.cities.some(function(c){ return c.q == q && c.r == r && c.o != u.o && isAlly(c.o, u.o); });
        var alU = S.units.some(function(x){ return x.q == q && x.r == r && x.o != u.o && isAlly(x.o, u.o); });
        if (!foe && (alU || alC)){
          /* wejście na pole sojusznika: zwykły ruch, bez walki i bez przejmowania terenu – wojska stoją razem */
          var t = tt(q, r); if (hmAt(q, r) || t < 2) return _mv.apply(this, arguments);
          var old = {q: u.q, r: u.r}; u.q = q; u.r = r;
          try { animateMove(u, old, {q: q, r: r}); sfx('move'); } catch (e) {}
          u.mp = Math.max(0, u.mp - COST[t] - (typeof wxTerr === 'function' ? wxTerr(t) : 0) - (riverX(old.q, old.r, q, r) ? 2 : 0));
          msg = '🤝 Twoje wojska stoją razem z sojusznikiem – zaatakujcie wspólnie!';
          chk(); save(); render(); return;
        }
      }
    } catch (e) {}
    return _mv.apply(this, arguments);
  };
}
var _st = window.start;
if (typeof _st === 'function'){
  window.start = function(){
    try { var c = document.getElementById('lcoop'); if (local && c) RD.coop = !!c.checked; } catch (e) {}
    return _st.apply(this, arguments);
  };
}
})();

/* >>>>>>>>>> imperia-tactics.js <<<<<<<<<< */
/* ==========================================================
   Imperia – MĄDRZEJSZE AI (obrona, kontrataki, wywiad)
   Wczytaj PO pliku 9-sojusz.js. Nie zmienia plików 1–9 – podpina się pod runAI().
   Co robi przed zwykłą turą AI:
   1) Wywiad  – po kilku rundach AI wie, gdzie jest najbliższe wrogie miasto (żeby nie stało bezczynnie we mgle).
   2) Obrona  – wykrywa wrogie wojska blisko swoich miast, ściąga posiłki i werbuje awaryjnie.
   3) Kontratak – bije wrogie oddziały stojące obok, gdy ma przewagę, a pustych wrogich miast nie przepuszcza.
   4) Garnizon – obrońcy zagrożonego miasta okopują się i nie odchodzą.
   ========================================================== */
(function(){
'use strict';
var _base = window.runAI;
if (typeof _base !== 'function' || _base.__tac) return;

function foeOf(o, p){ return o != p && !isAlly(o, p); }
function inMap(q, r){ return q >= 0 && r >= 0 && q < S.w && r < S.h; }
function passable(q, r){ return inMap(q, r) && tt(q, r) >= 2 && !hmAt(q, r); }
function milAt(o, q, r){ return S.units.filter(function(x){ return x.o == o && MIL(x.k) && !x.emb && x.q == q && x.r == r; }); }

/* 1) wywiad: od 4. rundy AI zna najbliższe miasto każdego wroga */
function intel(p){
  if (S.round < 4) return;
  var P = S.pl[p], sn = (P.seen || '').split(''), mine = S.cities.filter(function(c){ return c.o == p; });
  if (!mine.length) return;
  var byOwner = {};
  S.cities.forEach(function(c){
    if (!foeOf(c.o, p) || S.pl[c.o].alive === false) return;
    var h = Math.min.apply(null, mine.map(function(m){ return HD(m.q, m.r, c.q, c.r); }));
    if (!byOwner[c.o] || h < byOwner[c.o].h) byOwner[c.o] = {c: c, h: h};
  });
  Object.keys(byOwner).forEach(function(o){ var c = byOwner[o].c; sn[c.r * S.w + c.q] = '1'; });
  P.seen = sn.join('');
}

/* krok w stronę celu po polu odległości f (BFS z aiField), bez wchodzenia na wroga */
function stepToward(u, f, p){
  for (var k = 0; k < 4 && u.mp > 0 && S.units.indexOf(u) >= 0; k++){
    var ui = u.r * S.w + u.q; if (f[ui] <= 0) return;
    var best = null;
    NB(u.r).forEach(function(d){
      var q = u.q + d[0], r = u.r + d[1]; if (!passable(q, r)) return;
      var v = f[r * S.w + q]; if (v < 0 || v >= f[ui]) return;
      if (S.units.some(function(x){ return x.q == q && x.r == r && x.o != p; })) return;
      if (!best || v < best[2]) best = [q, r, v];
    });
    if (!best) return;
    var mp0 = u.mp; moveU(u, best[0], best[1]); if (u.mp >= mp0) return;
  }
}

function tactics(p){
  var P = S.pl[p], V = vision(p), W = S.w, m = aiMem(p);
  if (m._tk == null || m._tk.rd !== S.round) m._tk = {rd: S.round, hit: {}, rec: 0, hold: {}};
  var TK = m._tk;
  var mine = S.cities.filter(function(c){ return c.o == p; });
  var enemies = S.units.filter(function(x){ return foeOf(x.o, p) && MIL(x.k) && !x.emb && (S.coop || V[x.r * W + x.q]); });

  /* 2) obrona miast */
  var threats = mine.map(function(c){
    var n = enemies.filter(function(e){ return HD(e.q, e.r, c.q, c.r) <= 4; }).length;
    var close = enemies.filter(function(e){ return HD(e.q, e.r, c.q, c.r) <= 2; }).length;
    return {c: c, n: n, w: n + close};
  }).filter(function(t){ return t.n > 0; }).sort(function(a, b){ return b.w - a.w; });

  var used = {};
  threats.forEach(function(t){
    var c = t.c, need = Math.min(BMAX || 12, Math.ceil(t.n * 1.2) + 1);
    var have = milAt(p, c.q, c.r).length + (S.q || []).filter(function(x){ return x.o == p && MIL(x.k) && x.q == c.q && x.r == c.r; }).length;
    /* awaryjny werunek – bez trzymania rezerwy złota */
    var guard = 0;
    while (have < need && guard++ < 6 && TK.rec < 8){
      var k = (have % 3 == 2) ? 'A' : 'W', cost = unitPrice(p, k);
      if ((P.g || 0) < cost) break;
      P.g -= cost; (S.q = S.q || []).push({o: p, k: k, q: c.q, r: c.r}); have++; TK.rec++;
    }
    /* posiłki z okolicy */
    if (have < need){
      var f = aiField(c.q, c.r);
      S.units.filter(function(x){
        if (x.o != p || !MIL(x.k) || x.emb || x.mp <= 0 || used[x.id]) return false;
        var d = f[x.r * W + x.q]; return d > 0 && d <= 9;
      }).sort(function(a, b){ return f[a.r * W + a.q] - f[b.r * W + b.q]; }).forEach(function(x){
        if (have >= need) return; used[x.id] = 1; stepToward(x, f, p); have++;
      });
    }
    TK.hold[c.r * W + c.q] = Math.min(need, milAt(p, c.q, c.r).length);
  });

  /* 3) kontrataki i zajmowanie pustych miast */
  var hexes = {};
  S.units.forEach(function(x){ if (foeOf(x.o, p) && !x.emb && (S.coop || V[x.r * W + x.q])) { var i = x.r * W + x.q; (hexes[i] = hexes[i] || []).push(x); } });
  S.cities.forEach(function(c){ if (foeOf(c.o, p)) { var i = c.r * W + c.q; if (!hexes[i]) hexes[i] = []; } });
  var targets = Object.keys(hexes).map(function(i){
    i = +i; var q = i % W, r = (i - q) / W, fu = hexes[i], ct = S.cities.find(function(c){ return c.q == q && c.r == r; });
    var dfn = fu.filter(function(x){ return MIL(x.k); }).length + (ct ? (ct.lv || 1) : 0) + ((tt(q, r) == 3 || tt(q, r) == 4) ? 1 : 0);
    var nearMine = mine.some(function(c){ return HD(c.q, c.r, q, r) <= 3; });
    return {i: i, q: q, r: r, fu: fu, ct: ct, dfn: dfn, pri: (ct ? 6 : 0) + (nearMine ? 4 : 0) - dfn};
  }).filter(function(t){ return !TK.hit[t.i] && passable(t.q, t.r); }).sort(function(a, b){ return b.pri - a.pri; });

  var ag = Math.max(.8, m.ag || 1);
  for (var ti = 0; ti < targets.length; ti++){
    var t = targets[ti];
    var grp = S.units.filter(function(x){
      if (x.o != p || !MIL(x.k) || x.emb || x.mp <= 0 || !adj(x, t.q, t.r)) return false;
      var hi = x.r * W + x.q; if (TK.hold[hi] > 0 && milAt(p, x.q, x.r).length <= TK.hold[hi] && !(t.dfn <= 1)) return false;
      return true;
    });
    if (!grp.length) continue;
    var defending = mine.some(function(c){ return HD(c.q, c.r, t.q, t.r) <= 2; });
    var ratio = defending ? 0.9 : 1.2;
    if (t.dfn > 0 && grp.length * ag < t.dfn * ratio) continue;
    TK.hit[t.i] = 1;
    if (!t.fu.length){
      /* puste wrogie miasto obok – bierzemy je */
      moveU(grp[0], t.q, t.r); continue;
    }
    var owner = t.fu[0].o;
    if (!S.pl[owner].ai){
      var g = grp.slice(0, BMAX); g.forEach(function(x){ used[x.id] = 1; });
      startAIBattle(g, t.fu, t.q, t.r);
      return true; /* bitwa z człowiekiem – reszta tury po bitwie */
    }
    _mvB = new Set(grp.map(function(x){ return x.id; }));
    try { grp.forEach(function(x){ if (S.units.indexOf(x) >= 0 && x.mp > 0 && S.units.some(function(e){ return e.q == t.q && e.r == t.r && e.o != p; })) moveU(x, t.q, t.r); else if (S.units.indexOf(x) >= 0 && x.mp > 0 && !S.units.some(function(e){ return e.q == t.q && e.r == t.r && e.o != p; }) && t.ct && t.ct.o != p) moveU(x, t.q, t.r); }); }
    finally { _mvB = new Set(); }
  }

  /* 4) garnizon zagrożonych miast okopuje się */
  Object.keys(TK.hold).forEach(function(i){
    i = +i; var q = i % W, r = (i - q) / W, n = TK.hold[i];
    milAt(p, q, r).slice(0, n).forEach(function(x){ x.mp = 0; });
  });
  return false;
}

window.runAI = function(){
  try {
    if (S && S.over < 0 && !S.bt && S.pl[S.turn] && S.pl[S.turn].ai){
      var p = S.turn; quiet = true; var stop = false;
      try { intel(p); stop = tactics(p); }
      catch (e) { if (window.console) console.warn('Imperia AI (taktyka):', e); }
      finally { quiet = false; }
      if (stop){ aiBusy = false; msg = ''; try { save(); } catch (e) {} try { render(); } catch (e) {} return; }
    }
  } catch (e) { if (window.console) console.warn('Imperia AI (taktyka):', e); }
  return _base.apply(this, arguments);
};
window.runAI.__tac = 1;
})();


/* >>>>>>>>>> AI 2.0 (dopisane na końcu 9-sojusz.js) <<<<<<<<<< */
/* ==========================================================
   Imperia – AI 2.0 (mądrzejsze boty: bitwy taktyczne + mapa strategiczna)
   Wczytaj PO pliku 9-sojusz.js (jako ostatni). Nie zmienia plików 1–9 – podpina się pod
   aiAct(), battleAIRun(), aiPlan() i runAI(). Każda część ma zabezpieczenie: gdy coś się wysypie,
   gra wraca do dotychczasowego zachowania AI.

   BITWY TAKTYCZNE
   1) Ocena ryzyka  – bot liczy, ile obrażeń dostanie w kontrze i w turze wroga na danym polu,
                      zamiast bić "na oślep" w najbliższy cel.
   2) Skupianie ognia – wybiera cele, które da się zabić / mocno osłabić, łucznicy są priorytetem.
   3) Łucznicy kitują – trzymają dystans 2–3 pól, nie wchodzą do zwarcia, stoją za wojownikami.
   4) Kolejność ruchów – wojownicy → kawaleria → łucznicy (oskrzydlenie i szarża w bok działają od razu).
   5) Obrońca na fortyfikacji czeka tylko w 1. turze, potem aktywnie walczy.
   6) Ranni uciekają z linii ognia, a spójny szyk nie rozłazi się po planszy.

   MAPA STRATEGICZNA
   7) Lepszy wybór celu – omija ufortyfikowane i bronione miasta, dobija gracza z ostatnim miastem,
                         nie zmienia celu co turę.
   8) Odwrót – oddziały w polu, którym grozi przewaga 2:1, wracają do najbliższego miasta.
   9) Zdobywanie pustych miast wroga w zasięgu kilku pól.
  10) Zagrożone miasta dostają ulepszenie (mury) w pierwszej kolejności.
  11) Nadwyżki złota idą na wojsko (z zachowaniem bufora i dodatniego bilansu), a w spokoju – na osadników.
   ========================================================== */
(function(){
'use strict';
if (window.__ai2) return;
window.__ai2 = 1;

function warn(t, e){ try { if (window.console) console.warn('Imperia AI 2.0 (' + t + '):', e); } catch (_) {} }
function clamp(v, a, b){ return v < a ? a : v > b ? b : v; }
function foeOf(o, p){ return o != p && !isAlly(o, p); }
function inMap(q, r){ return q >= 0 && r >= 0 && q < S.w && r < S.h; }
function passable(q, r){ return inMap(q, r) && tt(q, r) >= 2 && !hmAt(q, r); }

/* ==========================================================
   CZĘŚĆ 1: BITWY TAKTYCZNE
   ========================================================== */

function bStat(Bt, e){
  var s = ustat(Bt, e);
  return {atk: s.atk, mov: s.mov, rng: s.rng, die: s.die, db: s.db, avg: (s.die + 1) / 2 + s.db, hpMax: Math.max(1, s.hp)};
}

/* przewidywane obrażenia, jakie wróg zada jednostce stojącej na polu ci w swojej turze */
function threatAt(Bt, ci, foes, fst, cells, D){
  var c = cells[ci], need = Math.max(4, 10 + D.def + c.sub.cov), list = [];
  for (var i = 0; i < foes.length; i++){
    var e = foes[i], s = fst[e.id], ec = cells[e.cell];
    if (!s || !ec) continue;
    var d = hd(c, ec);
    if (d < 1 || d > s.mov + s.rng) continue;
    list.push({s: s, d: d});
  }
  var tot = 0;
  list.forEach(function(o, k){
    var mod = o.s.atk + Math.min(3, k) - (o.s.rng > 1 && o.d === 1 ? 2 : 0);
    tot += hitProb(mod, need) * o.s.avg;
  });
  return tot;
}

function minFoeDist(cells, ci, foes){
  var m = 99;
  for (var i = 0; i < foes.length; i++){ var d = hd(cells[ci], cells[foes[i].cell]); if (d < m) m = d; }
  return m;
}

/* spójność szyku: średnia odległość do dwóch najbliższych sojuszników */
function cohesion(cells, ci, allies){
  if (!allies.length) return 0;
  var ds = allies.map(function(a){ return hd(cells[ci], cells[a.cell]); }).sort(function(a, b){ return a - b; });
  return ds.length > 1 ? (ds[0] + ds[1]) / 2 : ds[0];
}

async function smartAct(Bt, u){
  if (u.k === 'S') return false;                       /* osadnika zostawiamy starej logice */
  var cells = FZ.cells, st = ustat(Bt, u);
  u.mvLeft = st.mov; u.attacked = false;
  var foes = Bt.units.filter(function(x){ return x.side !== u.side; });
  if (!foes.length) return true;
  var allies = Bt.units.filter(function(x){ return x.side === u.side && x.id !== u.id; });
  var fst = {}; foes.forEach(function(e){ fst[e.id] = bStat(Bt, e); });

  var owner = u.own != null ? u.own : (u.side ? Bt.defP : Bt.atkP), ag = 1;
  try { var mm = aiMem(owner); if (mm && mm.ag > 0) ag = mm.ag; } catch (e) {}
  var myHp = allies.reduce(function(a, x){ return a + x.hp; }, u.hp), foeHp = foes.reduce(function(a, x){ return a + x.hp; }, 0);
  var power = myHp / Math.max(1, foeHp), late = Bt.round >= 9;
  var riskW = .45 / clamp(ag, .7, 1.5);
  if (power >= 1.5) riskW *= .7; else if (power <= .67) riskW *= 1.25;
  if (late) riskW *= .6;
  if (u.hp < 40) riskW *= 1.6;

  var R_ = getReach(Bt, u), opts = [[u.cell, 0]];
  R_.forEach(function(cost, ci){ opts.push([ci, cost]); });
  var avgR = (st.die + 1) / 2 + st.db;
  var ffAt = function(uc){ var f = formBonus(Bt, uc); return (f.atk + f.def) * 3; };

  /* ----- 1) najlepszy atak ----- */
  var best = null;
  opts.forEach(function(o){
    var ci = o[0], cost = o[1], c = cells[ci], uc = Object.assign({}, u, {cell: ci}), risk = null, ff = null;
    foes.forEach(function(e){
      var d = hd(c, cells[e.cell]); if (d > st.rng || d < 1) return;
      var h = calcHit(Bt, uc, e, ci, 0), p = hitProb(h.mod, h.need), es = fst[e.id];
      var gain = Math.min(e.hp, p * avgR);
      var kp = p * clamp((st.die + st.db - e.hp + 1) / st.die, 0, 1);
      var val = gain + kp * 45 + (e.k === 'A' ? 6 : 0) + (1 - clamp(e.hp / es.hpMax, 0, 1)) * 10;
      var counter = 0;
      if (d <= es.rng && !(e.k === 'A' && d < 2)){
        var hc = calcHit(Bt, e, uc, e.cell, -2), pc = hitProb(hc.mod, hc.need);
        counter = pc * es.avg * (1 - kp);
        if (u.hp <= es.avg * 1.2) counter *= 1.5;
      }
      if (risk === null){ risk = threatAt(Bt, ci, foes, fst, cells, ustat(Bt, uc)); ff = ffAt(uc); }
      var sc = val - counter - risk * riskW + c.sub.cov * 1.5 + c.sub.hgt * 1.2 + ff - cost * .3 + (st.rng > 1 && d > 1 ? 3 : 0);
      if (!best || sc > best.sc) best = {sc: sc, ci: ci, cost: cost, e: e, risk: risk, kp: kp};
    });
  });

  /* ----- 2) pozycjonowanie (gdy nie ma ataku albo atak to samobójstwo) ----- */
  var curRisk = threatAt(Bt, u.cell, foes, fst, cells, st);
  var evade = !!best && u.hp < 35 && best.risk > u.hp * .9 && best.kp < .35 && foes.length > 1;
  var scared = u.hp < 35 && curRisk > u.hp * .7;

  function positional(flee){
    var bc = null;
    opts.forEach(function(o){
      var ci = o[0], cost = o[1], c = cells[ci], uc = Object.assign({}, u, {cell: ci});
      var near = minFoeDist(cells, ci, foes), th = threatAt(Bt, ci, foes, fst, cells, ustat(Bt, uc)), coh = cohesion(cells, ci, allies), ff = ffAt(uc), sc;
      if (flee){
        sc = -th * 1.2 + Math.min(near, 8) * 1.2 + c.sub.cov * 1.5 - Math.max(0, coh - 3) - cost * .05;
      } else if (st.rng > 1){
        sc = -Math.abs(near - Math.min(st.rng, 3)) * 5 - th * .9 * (riskW / .45) * .6 + c.sub.cov * 1.5 + c.sub.hgt * 1.5 + ff - Math.max(0, coh - 2) * 1.5 - cost * .1;
        if (near < 2) sc -= 8;
      } else {
        sc = -near * 7 - th * riskW * .5 + c.sub.cov * 1.2 + c.sub.hgt + ff - Math.max(0, coh - 1.5) * 2 - cost * .05;
      }
      if (!bc || sc > bc.sc) bc = {sc: sc, ci: ci, cost: cost};
    });
    return bc;
  }

  if (best && !evade){
    if (best.ci !== u.cell){ await moveUnit(Bt, u, best.ci, best.cost); if (!FZ || FZ.battle !== Bt) return true; }
    await doAttack(Bt, u, best.e, false);
    return true;
  }
  if (evade || scared){
    var fl = positional(true);
    if (fl && fl.ci !== u.cell){
      var gain2 = curRisk - threatAt(Bt, fl.ci, foes, fst, cells, ustat(Bt, Object.assign({}, u, {cell: fl.ci})));
      if (gain2 > 3 || !best){ await moveUnit(Bt, u, fl.ci, fl.cost); blog(Bt, nmU(Bt, u) + ' wycofuje się z linii ognia.'); fzHud(); return true; }
    }
    if (best){ /* nie ma gdzie uciec – walczymy */
      if (best.ci !== u.cell){ await moveUnit(Bt, u, best.ci, best.cost); if (!FZ || FZ.battle !== Bt) return true; }
      await doAttack(Bt, u, best.e, false);
      return true;
    }
    return true;
  }

  /* wojownicy atakujący mury zostają pod opieką starego kodu (5-bitwa.js), gdy nie ma kogo bić */
  if (u.side === 0 && u.k === 'W' && Bt.walls && Object.keys(Bt.walls).some(function(ci){ return Bt.walls[ci].h > 0; })) return false;

  /* obrońca z osłoną/fortyfikacją trzyma pozycję, dopóki wróg nie podejdzie */
  if (u.side === 1 && Bt.round <= 1){
    var cc = cells[u.cell], tight = foes.some(function(e){ var s = fst[e.id]; return hd(cc, cells[e.cell]) <= s.mov + s.rng + 1; });
    if (!tight && (cc.sub.st || cc.sub.cov >= 1)) return true;
  }

  var mv = positional(false);
  if (mv && mv.ci !== u.cell){
    await moveUnit(Bt, u, mv.ci, mv.cost);
    blog(Bt, nmU(Bt, u) + (st.rng > 1 ? ' zajmuje pozycję.' : ' nacierra.'));
    fzHud();
  }
  return true;
}

var _aiActPrev = window.aiAct;
if (typeof _aiActPrev === 'function'){
  window.aiAct = async function(Bt, u){
    var done = false;
    try { done = await smartAct(Bt, u); }
    catch (e) { warn('bitwa', e); done = false; }
    if (done) return;
    return _aiActPrev.apply(this, arguments);
  };
}

/* kolejność ruchów AI w bitwie: wojownicy → kawaleria → łucznicy (najbliżsi wroga pierwsi) */
function orderUnits(Bt, side){
  var cells = FZ.cells, foes = Bt.units.filter(function(x){ return x.side !== side; }), w = {W: 0, K: 1, A: 2};
  function nd(u){ return foes.length && cells[u.cell] ? minFoeDist(cells, u.cell, foes) : 0; }
  return Bt.units.filter(function(x){ return x.side === side; })
    .map(function(u){ return {u: u, k: w[u.k] != null ? w[u.k] : 3, d: nd(u)}; })
    .sort(function(a, b){ return a.k - b.k || a.d - b.d; })
    .map(function(o){ return o.u; });
}

var _bar = window.battleAIRun;
if (typeof _bar === 'function'){
  window.battleAIRun = async function(Bt){
    if (!FZ || FZ.battle !== Bt || Bt.phase !== 'play' || !aiSide(Bt, Bt.turnSide) || !isPart(Bt) || Bt.aiRun || Bt.busy) return;
    if (!hot && Bt.al && meIdx() !== (S.pl[Bt.atkP].ai ? Bt.defP : Bt.atkP)) return;
    var side = Bt.turnSide, order;
    try { order = orderUnits(Bt, side); } catch (e) { warn('kolejnosc', e); return _bar.apply(this, arguments); }
    Bt.aiRun = true; Bt.busy = true; Bt.sel = null; fzHud(); fzRedraw();
    try {
      await sleep(450);
      for (var i = 0; i < order.length; i++){
        var u = order[i];
        if (!FZ || FZ.battle !== Bt) return;
        if (Bt.units.indexOf(u) < 0) continue;
        await aiAct(Bt, u);
        if (!FZ || FZ.battle !== Bt || Bt.phase === 'over') return;
        await bsl(220);
      }
      if (Bt.phase === 'play') await passTurn(Bt, side);
    } finally {
      Bt.aiRun = false; Bt.busy = false;
      if (FZ && FZ.battle === Bt){ fzHud(); fzRedraw(); }
    }
  };
}

/* ==========================================================
   CZĘŚĆ 2: MAPA STRATEGICZNA
   ========================================================== */

/* ----- lepszy wybór celu ataku ----- */
function plan2(p, V){
  var m = aiMem(p), mine = S.cities.filter(function(c){ return c.o == p; }), w = S.w;
  m.plan = null; if (!mine.length) return null;
  var sn = S.pl[p].seen || '', prev = m._pt, cityBy = {};
  S.cities.forEach(function(c){ cityBy[c.o] = (cityBy[c.o] || 0) + 1; });
  var tg = S.cities.filter(function(c){ return foeOf(c.o, p) && S.pl[c.o].alive !== false && (S.coop || sn[c.r * w + c.q] == '1'); })
    .map(function(c){ return {c: c, h: Math.min.apply(null, mine.map(function(x){ return HD(x.q, x.r, c.q, c.r); }))}; })
    .sort(function(a, b){ return a.h - b.h; }).slice(0, 8);
  var best = null;
  tg.forEach(function(o){
    var c = o.c, f = aiField(c.q, c.r);
    var hub = mine.filter(function(x){ return f[x.r * w + x.q] >= 0; }).sort(function(a, b){ return f[a.r * w + a.q] - f[b.r * w + b.q]; })[0];
    if (!hub) return;
    var d = f[hub.r * w + hub.q], df = aiDef(c, p, V);
    var vis = S.units.filter(function(x){ return foeOf(x.o, p) && MIL(x.k) && !x.emb && HD(x.q, x.r, c.q, c.r) <= 4 && (S.coop || (V && V[x.r * w + x.q])); }).length;
    var sc = d + df * 2.2 + ((c.lv || 1) - 1) * 1.5 + vis * .4 - (cityBy[c.o] == 1 ? 2.5 : 0) - (prev === c.q + ',' + c.r ? 2 : 0);
    if (!best || sc < best.sc) best = {sc: sc, t: [c.q, c.r], hub: [hub.q, hub.r], d: d, df: df, f: f};
  });
  if (!best){ m._pt = null; return null; }
  m._pt = best.t[0] + ',' + best.t[1];
  var ag = Math.max(m.ag, S.coop ? 1.5 : 0);
  var need = Math.max(4, Math.min(16, 4 + Math.ceil(best.df * 1.3 / ag) + Math.floor(S.round / 12)));
  if (S.coop) need = Math.max(3, need - 2);
  m.plan = {t: best.t, hub: best.hub, d: best.d, df: best.df, need: need, ne: Math.max(3, need - Math.floor((m.gs || 0) / 6))};
  return best.f;
}

var _aiPlanPrev = window.aiPlan;
if (typeof _aiPlanPrev === 'function'){
  window.aiPlan = function(p, V){
    try { return plan2(p, V); }
    catch (e) { warn('plan', e); return _aiPlanPrev.apply(this, arguments); }
  };
}

/* ----- narzędzia ruchu ----- */
function milAt(o, q, r){ return S.units.filter(function(x){ return x.o == o && MIL(x.k) && !x.emb && x.q == q && x.r == r; }); }

function stepToward(u, f, p){
  for (var k = 0; k < 4 && u.mp > 0 && S.units.indexOf(u) >= 0; k++){
    var ui = u.r * S.w + u.q; if (f[ui] <= 0) return;
    var best = null;
    NB(u.r).forEach(function(d){
      var q = u.q + d[0], r = u.r + d[1]; if (!passable(q, r)) return;
      var v = f[r * S.w + q]; if (v < 0 || v >= f[ui]) return;
      if (S.units.some(function(x){ return x.q == q && x.r == r && x.o != p; })) return;
      if (!best || v < best[2]) best = [q, r, v];
    });
    if (!best) return;
    var mp0 = u.mp; moveU(u, best[0], best[1]); if (u.mp >= mp0) return;
  }
}

function visFoes(p){
  var V = vision(p), W = S.w;
  return S.units.filter(function(x){ return foeOf(x.o, p) && MIL(x.k) && !x.emb && (S.coop || V[x.r * W + x.q]); });
}

/* ----- odwrót oddziałów w polu, którym grozi przewaga wroga ----- */
function retreat(p){
  var mine = S.cities.filter(function(c){ return c.o == p; }); if (!mine.length) return;
  var mil = S.units.filter(function(x){ return x.o == p && MIL(x.k) && !x.emb; }), foes = visFoes(p);
  if (!foes.length || !mil.length) return;
  var cache = {};
  mil.slice().forEach(function(u){
    if (S.units.indexOf(u) < 0 || u.mp <= 0) return;
    if (mine.some(function(c){ return c.q == u.q && c.r == u.r; })) return;      /* garnizonu miasta nie ruszamy */
    var fr = mil.filter(function(x){ return S.units.indexOf(x) >= 0 && HD(x.q, x.r, u.q, u.r) <= 1; }).length;
    var en = foes.filter(function(e){ return S.units.indexOf(e) >= 0 && HD(e.q, e.r, u.q, u.r) <= 3; }).length;
    if (en < 3 || en < fr * 2) return;
    var c = mine.slice().sort(function(a, b){ return HD(a.q, a.r, u.q, u.r) - HD(b.q, b.r, u.q, u.r); })[0];
    var key = c.q + ',' + c.r, f = cache[key] || (cache[key] = aiField(c.q, c.r));
    stepToward(u, f, p);
    if (S.units.indexOf(u) >= 0) u.mp = 0;
  });
}

/* ----- zajmowanie pustych (widocznych) miast wroga ----- */
function grab(p){
  var W = S.w, V = vision(p), mine = S.cities.filter(function(c){ return c.o == p; }), foes = visFoes(p), used = {};
  var empties = S.cities.filter(function(c){
    return foeOf(c.o, p) && S.pl[c.o].alive !== false && (S.coop || V[c.r * W + c.q]) && !S.units.some(function(x){ return x.q == c.q && x.r == c.r; });
  });
  empties.forEach(function(c){
    var f = aiField(c.q, c.r);
    var cand = S.units.filter(function(x){
      if (x.o != p || !MIL(x.k) || x.emb || x.mp <= 0 || used[x.id]) return false;
      var d = f[x.r * W + x.q]; if (d <= 0 || d > 6) return false;
      var mc = mine.find(function(k){ return k.q == x.q && k.r == x.r; });
      if (mc){
        var here = milAt(p, mc.q, mc.r).length, thr = foes.some(function(e){ return HD(e.q, e.r, mc.q, mc.r) <= 4; });
        if ((thr && here <= 2) || (here <= 1 && S.round >= 8)) return false;
      }
      return true;
    }).sort(function(a, b){ return f[a.r * W + a.q] - f[b.r * W + b.q]; });
    cand.slice(0, 2).forEach(function(x){ used[x.id] = 1; stepToward(x, f, p); });
  });
}

/* ----- ekonomia: mury w zagrożonych miastach, nadwyżki na wojsko, osadnicy w spokoju ----- */
function cnt(p, k){ return S.units.filter(function(x){ return x.o == p && x.k == k; }).length + (S.q || []).filter(function(x){ return x.o == p && x.k == k; }).length; }

function econ(p){
  var P = S.pl[p], mine = S.cities.filter(function(c){ return c.o == p; }); if (!mine.length) return;
  var m = aiMem(p), foes = visFoes(p);
  var foeCities = S.cities.filter(function(c){ return foeOf(c.o, p) && S.pl[c.o].alive !== false; });
  var thr = function(c){
    return foes.filter(function(e){ return HD(e.q, e.r, c.q, c.r) <= 6; }).length * 2 +
      (foeCities.some(function(f){ return HD(f.q, f.r, c.q, c.r) <= 8; }) ? 1 : 0);
  };
  /* 1) mury tam, gdzie grozi wróg */
  var up = mine.filter(function(c){ return (c.lv || 1) < 3 && thr(c) > 0; }).sort(function(a, b){ return thr(b) - thr(a); })[0];
  if (up){
    var cst = CITY_UP[(up.lv || 1) + 1];
    if ((P.g || 0) >= cst + 25){ P.g -= cst; up.lv = (up.lv || 1) + 1; }
  }
  /* 2) nadwyżki złota → wojsko, kierowane do najbardziej zagrożonego / najbliższego frontu miasta */
  var ml = milCount(p), cap = Math.min(48, 8 + 4 * mine.length + Math.floor(S.round / 5)), keep = 30 + 5 * mine.length;
  var fd = function(c){ return foeCities.length ? Math.min.apply(null, foeCities.map(function(f){ return HD(f.q, f.r, c.q, c.r); })) : 99; };
  var front = mine.slice().sort(function(a, b){ return (thr(b) - thr(a)) || (fd(a) - fd(b)); })[0];
  for (var n = 0; n < 4 && ml < cap; n++){
    var wg = {W: .5 * m.w.W, A: .3 * m.w.A, K: ml >= 3 ? .2 * m.w.K : 0}, tot = wg.W + wg.A + wg.K;
    var k = ['W', 'A', 'K'].map(function(x){ return [x, wg[x] / tot * (ml + 1) - cnt(p, x)]; }).sort(function(a, b){ return b[1] - a[1]; })[0][0];
    var cost = unitPrice(p, k);
    if ((P.g || 0) - cost < keep) break;
    if (income(p) - (armyUpkeep(ml + 1) - armyUpkeep(ml)) < 2) break;
    P.g -= cost; (S.q = S.q || []).push({o: p, k: k, q: front.q, r: front.r}); ml++;
  }
  /* 3) w spokoju – osadnik na nowe miasto */
  if (!foes.length && S.round >= 3 && mine.length < Math.min(9, 4 + Math.floor(S.round / 6)) && cnt(p, 'S') < 1){
    var sc = unitPrice(p, 'S'), hb = (m.plan && m.plan.hub) || null;
    if ((P.g || 0) >= sc + 40 && income(p) >= 3){
      var c0 = (hb && mine.find(function(c){ return c.q == hb[0] && c.r == hb[1]; })) || mine[Math.floor(Math.random() * mine.length)];
      P.g -= sc; (S.q = S.q || []).push({o: p, k: 'S', q: c0.q, r: c0.r});
    }
  }
}

function pre(p){
  var m = aiMem(p), stamp = S.round + ':' + p;
  try { retreat(p); } catch (e) { warn('odwrot', e); }
  try { grab(p); } catch (e) { warn('zdobywanie', e); }
  if (m._ec !== stamp){
    m._ec = stamp;
    try { econ(p); } catch (e) { warn('ekonomia', e); }
  }
}

var _runPrev = window.runAI;
if (typeof _runPrev === 'function'){
  window.runAI = function(){
    try {
      if (S && S.over < 0 && !S.bt && S.pl[S.turn] && S.pl[S.turn].ai){
        quiet = true;
        try { pre(S.turn); } finally { quiet = false; }
      }
    } catch (e) { warn('tura', e); }
    return _runPrev.apply(this, arguments);
  };
  window.runAI.__tac = _runPrev.__tac;
  window.runAI.__ai2 = 1;
}

window.IAI2 = {version: '2.0', smartAct: smartAct, plan: plan2, retreat: retreat, grab: grab, econ: econ};
})();
