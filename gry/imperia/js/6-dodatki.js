/* >>>>>>>>>> imperia-late.js <<<<<<<<<< */
/* ===== imperia-form.js ===== */
/* ==========================================================
   Imperia – lżejsze i czytelniejsze pokazywanie formacji w bitwie (nie zmienia imperia-lib1.js)

   Co było ciężkie w oryginale (dla KAŻDEJ jednostki w KAŻDEJ klatce):
   - przerywane linie do każdego partnera formacji (każda para rysowana 2x, setLineDash, osobny stroke),
   - po kilka koncentrycznych sześciokątów dookoła jednostki,
   - kółka z emoji (fillText z emoji to jedna z najwolniejszych operacji canvasu) nad każdą jednostką,
   - Bt.units.find() dla każdego partnera (O(n²)).
   Efekt: bitwa z dużą liczbą jednostek zamieniała się w „wizualny śnieg” i się zacinała.

   Jak jest teraz:
   - nad każdą jednostką w formacji: małe kolorowe kropki (1 kropka = 1 formacja, kolory jak w panelu ⚜ Formacje),
     rysowane hurtem – jeden path na kolor, zero tekstu i emoji,
   - po ZAZNACZENIU jednostki: cienkie ciągłe linie tylko do jej partnerów + jasna obwódka partnerów
     (czyli szczegóły widać tylko tam, gdzie patrzysz),
   - mapa id→jednostka budowana raz na klatkę.
   Oryginalne rysowanie formacji jest wyłączane tylko na czas rysowania (bonusy atak/obrona liczą się normalnie).

   Wyłączanie (powrót do starego wyglądu): window.IFORM_OFF = true albo localStorage imp_form = 'old'.
   Wczytaj PO imperia-siege.js, a PRZED imperia-perf.js:
   ... imperia-siege.js, imperia-form.js, imperia-perf.js
   ========================================================== */
(function(){
'use strict';
try { if (window.IFORM_OFF || localStorage.getItem('imp_form') === 'old') return; } catch (e) {}
if (typeof window.fzDraw !== 'function' || typeof window.formBonus !== 'function') return;

var stripTp = false, stripped = new WeakMap();

/* na czas rysowania oryginał dostaje formBonus bez .tp – więc nie rysuje swoich linii, kółek i obwódek */
var oFB = window.formBonus;
window.formBonus = function(Bt, u){
  var r = oFB.apply(this, arguments);
  if (!stripTp || !r || !r.tp || !r.tp.length) return r;
  var s = stripped.get(r);
  if (!s){ s = {atk: r.atk, def: r.def, names: r.names, links: r.links, tp: []}; stripped.set(r, s); }
  return s;
};

var oDraw = window.fzDraw;
window.fzDraw = function(){
  var Bt = (typeof FZ !== 'undefined' && FZ) ? FZ.battle : null;
  if (!Bt || !FZ.bg || !FZ.cells) return oDraw.apply(this, arguments);

  /* 1) zbierz dane formacji (na prawdziwym formBonus, z cache z siege/perf) */
  var list = [], byId = null;
  try {
    var vis = vUn(Bt), n = vis.length, i;
    for (i = 0; i < n; i++){
      var tp = oFB.call(window, Bt, vis[i]).tp;
      if (tp && tp.length) list.push({u: vis[i], tp: tp});
    }
  } catch (e) { list = []; }

  /* 2) oryginalne rysowanie – bez swoich ozdobników formacji */
  var r;
  stripTp = true;
  try { r = oDraw.apply(this, arguments); } finally { stripTp = false; }

  /* 3) nasza lekka nakładka */
  if (list.length){ try { overlay(Bt, list); } catch (e) { if (window.console) console.warn('Imperia formacje:', e); } }
  return r;
};

function overlay(Bt, list){
  var g = fzc.getContext('2d'), dpr = FZ.dpr, s = FZ.s, now = performance.now(), i, j, k;
  g.save();
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.lineCap = 'round';

  /* pozycja środka heksa jednostki (jak w oryginale: bez chwilowego przesunięcia animacji) */
  var pos = Object.create(null), sel = Bt.sel, selU = null;
  for (i = 0; i < list.length; i++){
    var u = list[i].u, p = upos(u, now), o = curOff(u.id, now);
    pos[u.id] = [p[0] - o[0], p[1] - o[1], p[0], p[1]];
    if (u.id === sel) selU = list[i];
  }

  /* kropki: jeden path na kolor formacji */
  var buckets = {}, rad = Math.max(2.2, s * .15), step = rad * 2.7;
  for (i = 0; i < list.length; i++){
    var it = list[i], pp = pos[it.u.id], m = it.tp.length;
    for (j = 0; j < m; j++){
      var key = it.tp[j].k, b = buckets[key] || (buckets[key] = []);
      b.push(pp[0] + (j - (m - 1) / 2) * step, pp[1] - s * .78);
    }
  }
  g.lineWidth = Math.max(1, rad * .45); g.strokeStyle = 'rgba(0,0,0,.75)';
  for (k in buckets){
    var pts = buckets[k];
    g.beginPath();
    for (i = 0; i < pts.length; i += 2){ g.moveTo(pts[i] + rad, pts[i + 1]); g.arc(pts[i], pts[i + 1], rad, 0, 6.2832); }
    g.fillStyle = FC[k][0]; g.fill(); g.stroke();
  }

  /* zaznaczona jednostka: linie do partnerów + obwódka (tylko tutaj, więc tanio) */
  if (selU){
    var a = pos[selU.u.id], seen = Object.create(null);
    g.globalAlpha = .95;
    selU.tp.forEach(function(f){
      g.strokeStyle = FC[f.k][0]; g.lineWidth = Math.max(2, s * .12);
      g.beginPath();
      f.ids.forEach(function(id){
        var q = pos[id]; if (!q) return;
        g.moveTo(a[0], a[1]); g.lineTo(q[0], q[1]); seen[id] = f.k;
      });
      g.stroke();
    });
    g.lineWidth = Math.max(2, s * .09);
    for (var id in seen){
      var q = pos[id]; if (!q) continue;
      g.strokeStyle = FC[seen[id]][0];
      g.beginPath();
      for (k = 0; k < 6; k++){ var an = Math.PI / 180 * (60 * k - 30), px = q[0] + (s - 3) * Math.cos(an), py = q[1] + (s - 3) * Math.sin(an); k ? g.lineTo(px, py) : g.moveTo(px, py); }
      g.closePath(); g.stroke();
    }
  }
  g.restore();
}
})();


/* ===== imperia-labels.js ===== */
/* ==========================================================
   Imperia – nazwy miast zawsze na wierzchu (nie zmienia imperia-lib1.js)
   Problem: woda (i cienie/mgła) to nakładka WebGL (#ifx) rysowana NAD płótnem mapy,
   więc nazwa miasta, która wystaje na sąsiednie pole wodne, była przez nią zasłaniana.
   Rozwiązanie: nazwy miast rysowane są drugi raz na osobnej, lekkiej nakładce nad wodą
   (ten sam styl i miejsce, tylko nic ich nie zasłania). Nakładka przerysowuje się tylko
   gdy coś się zmieni (przesunięcie, zoom, nowa klatka mapy), więc nie obciąża gry.
   Wczytaj PO imperia-fx.js / imperia-fog.js / imperia-ports.js (najlepiej obok imperia-form.js).
   ========================================================== */
(function(){
'use strict';
var oc = null, og = null, lastV = null, dirty = true, sig = '';

function ensure(){
  if (oc) return true;
  oc = document.createElement('canvas'); oc.id = 'iflbl'; oc.setAttribute('aria-hidden', 'true');
  oc.style.cssText = 'position:fixed;z-index:4;pointer-events:none;display:none';
  document.body.appendChild(oc); og = oc.getContext('2d');
  return true;
}
function hide(){ if (oc && oc.style.display !== 'none'){ oc.style.display = 'none'; sig = ''; } }

function frame(){
  requestAnimationFrame(frame);
  try { tick(); } catch (e) {}
}
function tick(){
  var wrap = document.getElementById('wrap'), game = document.getElementById('game');
  if (typeof S === 'undefined' || !S || !S.cities || !wrap || !game || game.style.display === 'none' || document.hidden ||
      (typeof FZ !== 'undefined' && FZ) || typeof boardW === 'undefined' || !boardW){ hide(); return; }
  var rc = frameRect(wrap), cb = frameRect(cv);
  if (rc.width < 10 || rc.height < 10){ hide(); return; }
  ensure();
  var s = [Math.round(rc.left), Math.round(rc.top), Math.round(rc.width), Math.round(rc.height),
           Math.round(cb.left * 10), Math.round(cb.top * 10), Math.round(cb.width * 10), S.cities.length, S.round].join(',');
  if (!dirty && s === sig) return;
  dirty = false; sig = s;

  var dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.round(rc.width), h = Math.round(rc.height);
  if (oc.width !== Math.round(w * dpr) || oc.height !== Math.round(h * dpr)){ oc.width = Math.round(w * dpr); oc.height = Math.round(h * dpr); }
  oc.style.display = 'block'; placeBox(oc, rc.left, rc.top, w, h);

  var g = og, k = cb.width / boardW, ox = cb.left - rc.left, oy = cb.top - rc.top;
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  var V = lastV;
  g.textAlign = 'center'; g.font = 'bold ' + (9 * k).toFixed(1) + 'px system-ui'; g.lineWidth = 2.6 * k; g.lineJoin = 'round';
  g.strokeStyle = 'rgba(8,15,24,.92)'; g.fillStyle = '#f6e9c6';
  S.cities.forEach(function(c){
    if (!c.nm) return;
    if (V && !V[c.r * S.w + c.q]) return;
    var p = C(c.q, c.r), x = ox + p[0] * k, y = oy + p[1] * k;
    if (x < -80 || y < -40 || x > w + 80 || y > h + 40) return;
    var lv = c.lv || 1, t = c.nm + (lv > 1 ? ' ' + '\u2605'.repeat(lv - 1) : '');
    g.strokeText(t, x, y + 19 * k); g.fillText(t, x, y + 19 * k);
  });
}

function hook(){
  var orig = window.draw;
  if (typeof orig !== 'function' || orig.__lbl) return;
  /* oryginalny rysunek nazwy (lib1) jest pomijany – rysuje ją tylko nakładka, więc nie ma dubli */
  var w = function(V){
    lastV = V || lastV; dirty = true;
    var hid = [];
    try { (S.cities || []).forEach(function(c){ if (c && c.nm){ hid.push([c, c.nm]); c.nm = ''; } }); } catch (e) {}
    try { return orig.apply(this, arguments); }
    finally { hid.forEach(function(h){ h[0].nm = h[1]; }); }
  };
  w.__lbl = true; w.__ifx = orig.__ifx; w.__fog = orig.__fog;
  window.draw = w;
}
hook();
requestAnimationFrame(frame);
})();


/* ===== imperia-maps.js ===== */
/* ==========================================================
   Imperia – więcej wody na mapie (nie zmienia imperia-lib1.js)
   Generator jest TEN SAM co w oryginale (poszarpane lądy z wygładzonego szumu, te same typy terenu),
   tylko poziom morza jest wyższy: wody jest ok. WATER (domyślnie 20%).
   Przez to lądy rozpadają się na kilka kontynentów i wiele wysp (jak na realnej mapie),
   a porty i statki mają sens. Proporcje terenu na lądzie (góry, pustynie, lasy, bagna) zostają jak były.
   Pozycje startowe: tylko na większych lądach (nie na maleńkich wyspach), reszta jak w oryginale.
   Zmiana ilości wody: window.IMAP_WATER = 0.3 … 0.5 (przed startem gry) albo stała WATER niżej.
   Wczytaj po imperia-lib1.js.
   ========================================================== */
(function(){
'use strict';
if (typeof window.genMap !== 'function') return;
var WATER = .20, oStarts = window.starts;

window.genMap = function(w, h){
  var wt = Math.max(.15, Math.min(.6, +window.IMAP_WATER || WATER)), sc = (1 - wt) / .8;   /* sc: przeskalowanie wysokości lądu */
  var g = function(){ return rk(smooth(Array.from({length: w * h}, Math.random), w, h, 3)); };
  /* kontynenty: mocno wygładzony szum daje kilka dużych lądów, drobny szum poszarpuje brzegi */
  var big = smooth(Array.from({length: w * h}, Math.random), w, h, 9), det = smooth(Array.from({length: w * h}, Math.random), w, h, 2);
  var bigR = rk(big), detR = rk(det);
  var e = rk(bigR.map(function(v, i){ return v * .8 + detR[i] * .2; })), m = g();
  var t = e.map(function(v, i){
    if (v < wt) return 0;
    var le = (v - wt) / (1 - wt);                                 /* 0..1 po lądzie (oryg.: (v-.2)/.8) */
    if (le < .0875 && m[i] > .6) return 0;                        /* dawne jeziora / płycizny (jasne heksy) – teraz zwykłe morze */
    return le > .85 ? 4 : m[i] < .22 ? 2 : m[i] > .66 ? 3 : (le < .375 && m[i] > .38) ? 7 : 5;
  });
  /* wybrzeże – jak w oryginale */
  var o = t.slice();
  for (var r = 0; r < h; r++) for (var q = 0; q < w; q++){
    var ty = o[r * w + q]; if (ty < 2 || ty === 4 || ty === 7) continue;
    if (ty === 3 && Math.random() > .4) continue;
    if (NB(r).some(function(d){ var x = q + d[0], y = r + d[1]; return x >= 0 && y >= 0 && x < w && y < h && o[y * w + x] < 2; })) t[r * w + q] = 6;
  }
  return t;
};

/* ---- starty tylko na większych lądach ---- */
window.starts = function(t, w, n){
  try {
    var h = Math.round(t.length / w), comp = new Array(t.length).fill(-1), list = [], i, k;
    for (i = 0; i < t.length; i++){
      if (t[i] < 2 || comp[i] >= 0) continue;
      var st = [i], cells = []; comp[i] = list.length;
      while (st.length){
        var cur = st.pop(); cells.push(cur);
        var cq = cur % w, cr = Math.floor(cur / w), nb = NB(cr);
        for (k = 0; k < 6; k++){
          var nq = cq + nb[k][0], nr = cr + nb[k][1]; if (nq < 0 || nr < 0 || nq >= w || nr >= h) continue;
          var ni = nr * w + nq; if (t[ni] >= 2 && comp[ni] < 0){ comp[ni] = list.length; st.push(ni); }
        }
      }
      list.push(cells);
    }
    var mx = Math.max.apply(null, list.map(function(c){ return c.length; })), min = Math.max(12, Math.round(mx * .25));
    var masked = t.slice(), kept = 0;
    list.forEach(function(c){ if (c.length < min) c.forEach(function(x){ masked[x] = 0; }); else kept += c.length; });
    if (kept >= 20) return oStarts.call(this, masked, w, n);
  } catch (e) {}
  return oStarts.apply(this, arguments);
};
})();


/* ===== imperia-perf.js ===== */
/* ==========================================================
   Imperia – wydajność bitwy / dużej liczby jednostek (nie zmienia imperia-lib1.js)
   Co było nie tak:
   - przy każdej klatce rysowania pola formBonus() (bonusy formacji) i ustat() liczyły się
     po kilka razy dla KAŻDEJ jednostki, a każde wywołanie przegląda wszystkie jednostki
     (czyli ~N² x kilka na klatkę) – przy 40+ jednostkach to główny powód zacinania,
   - płótno bitwy rysowało się w pełnym dpr (2x na ekranach retina) i bez limitu klatek.
   Co robi ta poprawka:
   1) w obrębie jednej klatki wyniki formBonus()/ustat() są liczone raz na jednostkę (cache tylko
      podczas rysowania – logika gry zawsze liczy na świeżo),
   2) przy dużej bitwie (>18 jednostek) rysowanie jest ograniczone do ~45 kl/s (>40 jednostek: ~30 kl/s),
      z gwarantowanym ostatnim przerysowaniem, więc nic nie „zamarza” w połowie animacji,
   3) dpr widoku pola/bitwy ograniczony do 1.5 (mniej pikseli do wypełnienia, różnica prawie niewidoczna).
   Wyłączanie: window.IPERF_OFF = true albo localStorage imp_perf = '0'.
   Wczytaj NA KOŃCU (po imperia-siege.js).
   ========================================================== */
(function(){
'use strict';
try { if (window.IPERF_OFF || localStorage.getItem('imp_perf') === '0') return; } catch (e) {}

var inFrame = false, fbC = null, usC = null;

/* 1) cache bonusów formacji i statystyk – tylko w trakcie fzDraw */
var oFB = window.formBonus, oUS = window.ustat;
if (typeof oFB === 'function'){
  window.formBonus = function(Bt, u){
    if (!inFrame || !u) return oFB.apply(this, arguments);
    var r = fbC[u.id];
    if (r === undefined){ r = oFB.apply(this, arguments); fbC[u.id] = r; }
    return r;
  };
}
if (typeof oUS === 'function'){
  window.ustat = function(Bt, u){
    if (!inFrame || !u) return oUS.apply(this, arguments);
    var r = usC[u.id];
    if (r === undefined){ r = oUS.apply(this, arguments); usC[u.id] = r; }
    return r;
  };
}

/* 2) cache w obrębie jednej klatki (limit klatek przy dużej bitwie USUNIĘTY – rysowanie bez ograniczeń) */
var oDraw = window.fzDraw;
function run(self, args){
  inFrame = true; fbC = Object.create(null); usC = Object.create(null);
  try { return oDraw.apply(self, args); }
  finally { inFrame = false; fbC = usC = null; }
}
if (typeof oDraw === 'function'){
  window.fzDraw = function(){ return run(this, arguments); };
}

/* 3) dpr widoku pola/bitwy max 1.5 */
var oGeom = window.fzGeom;
if (typeof oGeom === 'function'){
  window.fzGeom = function(){
    var r = oGeom.apply(this, arguments);
    try { if (FZ && FZ.dpr > 1.5) FZ.dpr = 1.5; } catch (e) {}
    return r;
  };
}
})();


/* ===== imperia-media.js ===== */
/* ==========================================================
   Imperia – grafiki jednostek z folderu img/
   - flota (jednostka 'F') cywilizacji, która ma wpis w SHIPS, jest rysowana obrazkiem,
   - obrazek jest narysowany ZWRÓCONY W PRAWO; gdy flota płynie w lewo – gra odbija go w poziomie,
     gdy w prawo – rysuje normalnie (kierunek zapamiętany też, gdy flota stoi),
   - cywilizacje bez wpisu zostają przy starych rysunkach z kodu.
   Grafiki statków leżą w img/statki/ (statekpolanie, statekwiking, statekrzym, statekmongol, statekegipt, statekink – PNG). Zmiana: edytuj wiersz w SHIPS
   (klucz = numer cywilizacji ni: 0 Polanie, 1 Wikingowie, 2 Rzymianie, 3 Chiny, 4 Egipt, 5 Inkowie).
   Wczytaj PO imperia-ports.js.
   ========================================================== */
(function(){
'use strict';
var SHIPS = {
  0: {src: 'img/statki/polanie.webp', w: 36},      /* Polanie */
  1: {src: 'img/statki/wikingowie.webp',  w: 36},      /* Wikingowie (drakar) */
  2: {src: 'img/statki/rzymianie.webp',    w: 38},      /* Rzymianie */
  3: {src: 'img/statki/mongolowie.webp',  w: 36},      /* Mongołowie */
  4: {src: 'img/statki/egipcjanie.webp',   w: 38},      /* Egipcjanie */
  5: {src: 'img/statki/inkowie.webp',     w: 36}       /* Inkowie  (w = szerokość na mapie w px; heks ma ~38) */
};

var imgs = {}, stt = {};
function load(ni){
  var d = SHIPS[ni]; if (!d) return null;
  var e = imgs[ni];
  if (!e){
    e = imgs[ni] = {img: new Image(), ok: false, fail: false};
    e.img.onload = function(){ e.ok = true; try { if (S && S.pl) draw(vision(meIdx())); } catch (x) {} };
    e.img.onerror = function(){ e.fail = true; if (window.console) console.warn('Imperia media: brak pliku ' + d.src); };
    e.img.src = d.src;
  }
  return e.ok ? e.img : null;
}

/* kierunek: 1 = w prawo, -1 = w lewo (zapamiętany na jednostce, więc zapis gry go pamięta) */
function face(u){
  if (!u) return 1;
  var e = stt[u.id];
  if (!e){ e = stt[u.id] = {q: u.q, r: u.r}; if (u.face !== 1 && u.face !== -1) u.face = 1; return u.face; }
  if (e.q !== u.q || e.r !== u.r){
    try {
      var a = C(e.q, e.r), b = C(u.q, u.r), dx = b[0] - a[0];
      if (Math.abs(dx) > .5) u.face = dx < 0 ? -1 : 1;
    } catch (x) {}
    e.q = u.q; e.r = u.r; e.mv = performance.now();   /* chwila ostatniego ruchu – steruje falami za rufą */
  }
  return u.face === -1 ? -1 : 1;
}

/* Kilwater zostaje na wodzie w miejscach przepłynięcia, zamiast przesuwać się razem ze statkiem. */
function wake(g, w, h, u, e, now, moving){
  if (!u || !e) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches){ e.trail = []; return; }
  var life = 1900, pos = unitPos(u), trail = e.trail || (e.trail = []);
  e.trail = trail = trail.filter(function(p){ return now - p.time < life; });
  var motion = typeof motions !== 'undefined' && motions.find(function(m){ return m.id === u.id; });
  if (moving && motion){
    var a = motion.fromPos || C(motion.from.q, motion.from.r), b = C(motion.to.q, motion.to.r);
    var dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
    var nx = dx / len, ny = dy / len;
    if (e.trip !== motion.start){
      e.trip = motion.start;
      trail.push({x:a[0] - u.face * w * .4, y:a[1] + h * .33, time:now, nx:nx, ny:ny});
    }
    var sx = pos[0] - u.face * w * .4, sy = pos[1] + h * .33, last = trail[trail.length - 1];
    if (!last || (now - last.time > 24 && Math.hypot(sx - last.x, sy - last.y) > .35)){
      trail.push({x:sx, y:sy, time:now, nx:nx, ny:ny});
    }
  }
  if (!trail.length) return;
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  for (var i = 1; i < trail.length; i++){
    var p = trail[i - 1], q = trail[i], age = Math.max(0, (now - q.time) / life);
    var fade = Math.pow(1 - age, 1.6), spread = 1.3 + age * 9;
    /* Miękki jasnoturkusowy pas i dwie rozszerzające się linie piany. */
    g.strokeStyle = 'rgba(173,235,236,' + (.19 * fade).toFixed(3) + ')';
    g.lineWidth = 3 + age * 8;
    g.beginPath(); g.moveTo(p.x-pos[0], p.y-pos[1]); g.lineTo(q.x-pos[0], q.y-pos[1]); g.stroke();
    for (var side = -1; side <= 1; side += 2){
      var pa = Math.max(0, (now - p.time) / life), ps = 1.3 + pa * 9;
      var ripple = Math.sin(q.time * .019 + age * 5) * .55;
      g.strokeStyle = 'rgba(238,253,250,' + (.68 * fade).toFixed(3) + ')'; g.lineWidth = 1.25 - age * .55;
      g.beginPath();
      g.moveTo(p.x-pos[0]-p.ny*ps*side, p.y-pos[1]+p.nx*ps*side);
      g.lineTo(q.x-pos[0]-q.ny*(spread+ripple)*side, q.y-pos[1]+q.nx*(spread+ripple)*side); g.stroke();
    }
    if (i % 3 === 0){
      var drift = Math.sin(q.time * .031) * (1 + age * 4);
      g.fillStyle = 'rgba(247,255,252,' + (.55 * fade).toFixed(3) + ')';
      g.beginPath(); g.ellipse(q.x-pos[0]-q.ny*drift, q.y-pos[1]+q.nx*drift, .6+age*.7, .45+age*.5, 0, 0, 7); g.fill();
    }
  }
  if (moving){
    /* Niewielka fala dziobowa, bez przesadnych iskier i bryzgów. */
    g.strokeStyle = 'rgba(238,253,250,.65)'; g.lineWidth = 1.2;
    g.beginPath(); g.ellipse(u.face*w*.45, h*.33, 2.5, 1.6, 0, u.face===1?1.1:-2, u.face===1?5.2:2); g.stroke();
  }
  g.restore();
}
/* zwraca true, jeśli narysował flotę obrazkiem */
function fleet(g, x, y, col, selected, ni, cargoKind, u){
  var d = SHIPS[ni]; if (!d) return false;
  var img = load(ni); if (!img) return false;
  var f = face(u), w = d.w, h = w * img.naturalHeight / img.naturalWidth;
  g.save(); g.translate(x, y);
  var gl = g.createRadialGradient(0, 0, 2, 0, 0, 26); gl.addColorStop(0, col + '55'); gl.addColorStop(1, col + '00');
  g.fillStyle = gl; g.beginPath(); g.arc(0, 0, 26, 0, 7); g.fill();
  if (selected){ g.strokeStyle = '#fff'; g.lineWidth = 1.8; g.beginPath(); g.ellipse(0, 5, 16, 10, 0, 0, 7); g.stroke(); }
  g.fillStyle = 'rgba(10,30,50,.28)'; g.beginPath(); g.ellipse(0, h * .38, w * .46, 4.2, 0, 0, 7); g.fill();   /* cień na wodzie */
  var e = u && stt[u.id], now = performance.now(), mv = false;
  try { mv = !!(u && typeof motions !== 'undefined' && motions.some(function(m){ return m.id === u.id && now-m.start<m.duration; })); } catch (x) {}
  /* Ślad rysujemy przed kołysaniem i odbiciem obrazka: pozostaje nieruchomy na mapie. */
  wake(g, w, h, u, e, now, mv);
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var bob = reduced ? 0 : Math.sin(now / 700 + (u ? String(u.id).length * 1.7 : 0)) * .65;
  g.translate(0, bob);
  g.scale(f, 1);
  /* kołysanie na falach: przechył + przechył dziobu przy płynięciu */
  var tt2 = now / 1000 + (u ? String(u.id).length * 1.7 : 0);
  g.translate(0, h * .3); g.rotate(reduced ? 0 : Math.sin(tt2 * 2.2) * .016 + (mv ? Math.sin(tt2 * 4.6) * .022 - .02 : 0)); g.translate(0, -h * .3);
  g.translate(0, !reduced && mv ? Math.sin(tt2 * 4.6) * .75 : 0);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(img, -w / 2, -h * .62, w, h);
  g.restore();
  if (cargoKind){
    g.save(); g.translate(x, y);
    g.beginPath(); g.arc(14, -15, 6.6, 0, 7); g.fillStyle = '#f3e6c8'; g.fill(); g.strokeStyle = '#253243'; g.lineWidth = 1.2; g.stroke();
    g.font = '9px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#253243'; g.fillText((typeof UIC !== 'undefined' && UIC[cargoKind]) || '?', 14, -14.5);
    g.restore();
  }
  return true;
}

/* płynniejszy, dłuższy rejs statków: łagodny rozpęd i wyhamowanie (smoothstep) zamiast krótkiego skoku */
var DUR = 850, _am = window.animateMove, _up = window.unitPos;
function hasImg(u){ try { return !!(u && u.k === 'F' && SHIPS[(S.pl[u.o] || {}).ni]); } catch (x) { return false; } }
if (typeof _am === 'function') window.animateMove = function(u, from, to){
  var r = _am.apply(this, arguments);
  try { if (hasImg(u)){ var m = motions.find(function(x){ return x.id === u.id; }); if (m) m.duration = DUR; } } catch (x) {}
  return r;
};
if (typeof _up === 'function') window.unitPos = function(u){
  try {
    if (hasImg(u)){
      var m = motions.find(function(x){ return x.id === u.id; });
      if (m){
        var t = Math.max(0, Math.min(1, (performance.now() - m.start) / m.duration)); t = t * t * (3 - 2 * t);
        var a = m.fromPos || C(m.from.q, m.from.r), b = C(m.to.q, m.to.r);
        return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      }
    }
  } catch (x) {}
  return _up.apply(this, arguments);
};

window.IMEDIA = {fleet: fleet, face: face, ships: SHIPS};
Object.keys(SHIPS).forEach(function(k){ load(+k); });   /* wczytaj wcześniej */
})();


/* ===== imperia-flank.js ===== */
/* ==========================================================
   Imperia – atak z kilku stron naraz (oskrzydlenie / okrążenie)
   Nie zmienia imperia-lib1.js. Wczytaj NA KOŃCU (po imperia-perf.js).

   Jak to działa w grze:
   1) Zaznacz swoją armię, kliknij sąsiednie pole z wrogiem (tak jak dotąd).
   2) Jeśli wokół wroga stoją jeszcze INNE Twoje wojska (z punktami ruchu), bitwa NIE startuje
      od razu – pojawiają się strzałki:
        • złota, ciągła  = grupa, którą zaznaczyłeś (zawsze bierze udział),
        • niebieska, przerywana = dodatkowa grupa; kliknij jej pole, żeby ją DOŁĄCZYĆ (złota)
          albo kliknij jeszcze raz, żeby ją odłączyć.
   3) Kliknij pole wroga (albo przycisk „⚔️ Uderz”) – wszystkie wybrane grupy uderzają jednocześnie.
      Kliknięcie gdzie indziej / „✕” / Esc anuluje.
   4) W bitwie każda grupa startuje po SWOJEJ stronie pola (okrążenie), a nie w jednej kupie.
   Jeśli nie ma dodatkowych wojsk wokół – wszystko działa jak dawniej (od razu bitwa).
   ========================================================== */
(function(){
'use strict';
if (typeof window.tap !== 'function' || typeof window.initBattle !== 'function' || typeof window.beginBattle !== 'function') return;

var oTap = window.tap, oInit = window.initBattle;
var FL = null, ov = null, og = null, bar = null, raf = 0;

function key(q, r){ return q + ',' + r; }
function inFZ(){ return typeof FZ !== 'undefined' && FZ; }
function milAt(o, q, r){ return S.units.filter(function(x){ return x.o == o && x.q == q && x.r == r && MIL(x.k) && x.mp > 0; }); }

/* ---------- start wyboru stron ---------- */
function tryStart(q, r){
  if (!S || !S.pl || S.bt || inFZ() || (typeof spec !== 'undefined' && spec)) return false;
  var mi = meIdx();
  var su = (typeof sel !== 'undefined' && sel && sel.k == 'u') ? S.units.find(function(u){ return u.id == sel.id; }) : null;
  if (!su || su.o != mi || !mineTurn() || su.mp <= 0 || (su.q == q && su.r == r) || !adj(su, q, r)) return false;
  if (typeof hold !== 'undefined' && hold) return false;
  var en = S.units.filter(function(x){ return x.q == q && x.r == r && x.o != su.o && !isAlly(x.o, su.o); });
  if (!en.length || tt(q, r) < 2 || S.pl[mi].seen[r * S.w + q] != '1') return false;
  try { if (typeof normStack === 'function') normStack(su.o, su.q, su.r); } catch (e) {}

  /* grupa główna – tak samo jak w oryginale (tryb grupowy / liczba jednostek) */
  var gl = [su];
  try {
    if (typeof grpMode !== 'undefined' && grpMode){
      gl = S.units.filter(function(x){ return x.o == su.o && x.q == su.q && x.r == su.r && x.mp > 0; });
      if (typeof grpN !== 'undefined' && grpN > 0) gl = [su].concat(gl.filter(function(x){ return x !== su; })).slice(0, grpN);
    }
  } catch (e) {}
  gl = gl.filter(function(x){ return S.units.indexOf(x) >= 0 && x.mp > 0 && ATKOK(x.k); });
  if (!gl.some(function(x){ return MIL(x.k); })) return false;

  var cand = {}, n = 0, mk = key(su.q, su.r);
  NB(r).forEach(function(d){
    var cq = q + d[0], cr = r + d[1];
    if (cq < 0 || cr < 0 || cq >= S.w || cr >= S.h) return;
    var k = key(cq, cr); if (k === mk) return;
    if (milAt(su.o, cq, cr).length){ cand[k] = {q: cq, r: cr, on: false}; n++; }
  });
  if (!n) return false;                       /* brak dodatkowych wojsk wokół → stare zachowanie */

  FL = {q: q, r: r, o: su.o, su: su.id, main: {q: su.q, r: su.r, k: mk}, mainIds: gl.map(function(x){ return x.id; }), cand: cand};
  ensure(); refresh();
  try { sfx('select'); } catch (e) {}
  try { showToast('⚔️ Wybierz strony ataku: kliknij niebieskie pola, by dołączyć wojska, potem kliknij wroga.'); } catch (e) {}
  startLoop();
  return true;
}

function sources(){
  /* lista wybranych grup: [ {q,r,units[]} ], pierwsza = główna */
  var out = [];
  var mu = FL.mainIds.map(function(id){ return S.units.find(function(x){ return x.id == id; }); }).filter(function(x){ return x && x.mp > 0 && ATKOK(x.k); });
  if (mu.some(function(x){ return MIL(x.k); })) out.push({q: FL.main.q, r: FL.main.r, units: mu});
  Object.keys(FL.cand).forEach(function(k){
    var c = FL.cand[k]; if (!c.on) return;
    var u = milAt(FL.o, c.q, c.r); if (u.length) out.push({q: c.q, r: c.r, units: u});
  });
  return out;
}

function valid(){
  if (!FL || !S || !S.pl || S.bt || inFZ()) return false;
  try { if (!mineTurn()) return false; } catch (e) { return false; }
  var su = S.units.find(function(u){ return u.id == FL.su; });
  if (!su || su.mp <= 0 || su.q != FL.main.q || su.r != FL.main.r) return false;
  return S.units.some(function(x){ return x.q == FL.q && x.r == FL.r && x.o != FL.o && !isAlly(x.o, FL.o); });
}

function launch(){
  if (!valid()){ cancel(); return; }
  var src = sources(); if (!src.length){ cancel(); return; }
  var q = FL.q, r = FL.r, o = FL.o;
  var en = S.units.filter(function(x){ return x.q == q && x.r == r && x.o != o && !isAlly(x.o, o); });
  if (S.coop){ var alU = S.units.filter(function(x){ return isAlly(x.o, o) && x.q == FL.main.q && x.r == FL.main.r && MIL(x.k) && !x.emb; }); if (alU.length) src.push({q: FL.main.q, r: FL.main.r, units: alU}); }
  var MAXU = (typeof BMAX !== 'undefined') ? BMAX : 40, atk = [], total = 0;
  src.forEach(function(s){ total += s.units.length; });
  if (total <= MAXU) src.forEach(function(s){ atk = atk.concat(s.units); });
  else {                                         /* za dużo jednostek: bierzemy po równo z każdej strony */
    var i = 0, more = true;
    while (atk.length < MAXU && more){
      more = false;
      src.forEach(function(s){ if (atk.length < MAXU && i < s.units.length){ atk.push(s.units[i]); more = true; } });
      i++;
    }
  }
  /* osadnicy/zwiadowcy z grupy głównej zawsze mieszczą się w limicie – wojsko ustępuje im miejsca */
  var sup = []; src.forEach(function(s){ s.units.forEach(function(u){ if (!MIL(u.k)) sup.push(u); }); });
  if (sup.length){ atk = atk.filter(function(u){ return MIL(u.k); }); atk = atk.slice(0, Math.max(0, MAXU - sup.length)).concat(sup); }
  var su = S.units.find(function(u){ return u.id == FL.su; });
  /* główna grupa musi być pierwsza (kierunek startu, atakujący gracz) */
  try { src.forEach(function(s, j){ if (j < 4) atkFx(s.units[0], {q: q, r: r}, true, true); }); } catch (e) {}
  cancel();
  beginBattle(atk, en, q, r);
}

function cancel(){
  FL = null;
  if (bar) bar.style.display = 'none';
  if (ov) ov.style.display = 'none';
}

function toggle(k){ var c = FL.cand[k]; if (c){ c.on = !c.on; refresh(); try { sfx('tap'); } catch (e) {} } }

/* ---------- podpięcie pod tap() ---------- */
window.tap = function(q, r){
  try {
    if (FL){
      if (valid()){
        if (q == FL.q && r == FL.r){ launch(); return; }
        var k = key(q, r);
        if (FL.cand[k]){ toggle(k); return; }
        if (k === FL.main.k) return;             /* główna grupa zawsze bierze udział */
        cancel();                                 /* klik gdzie indziej – anuluj i zachowuj się normalnie */
      } else cancel();
    } else if (tryStart(q, r)) return;
  } catch (e) { if (window.console) console.warn('Imperia flank:', e); cancel(); }
  return oTap.apply(this, arguments);
};

/* ---------- rozmieszczenie atakujących po swoich stronach pola bitwy ---------- */
window.initBattle = function(atkP, A0, D0, q, r){
  var Bt = oInit.apply(this, arguments);
  try { spread(Bt, A0, q, r); } catch (e) { if (window.console) console.warn('Imperia flank init:', e); }
  return Bt;
};
function spread(Bt, A0, q, r){
  var MAXU = (typeof BMAX !== 'undefined') ? BMAX : 40, A = A0.slice(0, MAXU);
  if (!A.length) return;
  var org = {}, kinds = {};
  A.forEach(function(g){ org[g.id] = key(g.q, g.r); kinds[key(g.q, g.r)] = [g.q, g.r]; });
  var mainK = key(A[0].q, A[0].r);
  if (Object.keys(kinds).length < 2) return;     /* wszyscy z jednego pola – nic nie ruszamy */

  var ty = tt(q, r), i0 = r * S.w + q;
  var cells = makeCells(q, r, ty);
  applyStructs(cells, {city: S.cities.find(function(c){ return c.q == q && c.r == r; }), house: (S.hs || []).includes(i0), tower: (S.tw || []).includes(i0), q: q, r: r});
  var mid = cells.find(function(c){ return c.a == 0 && c.b == 0; }), nmax = 0;
  if (Bt.walls && mid) Object.keys(Bt.walls).forEach(function(ci){ nmax = Math.max(nmax, hd(cells[ci], mid)); });
  var free = cells.filter(function(c){ return c.play && c.sub.mv < 99 && !c.block && (nmax <= 0 || hd(c, mid) > nmax); });

  var mine = Bt.units.filter(function(u){ return u.side === 0; });
  var occ = {};
  Bt.units.forEach(function(u){ if (u.side !== 0 || org[u.gid] === mainK) occ[u.cell] = 1; });

  var nA = mine.length, anc = BR - 1;   /* sam kraniec planszy */
  var t = C(q, r), sides = 1;
  Object.keys(kinds).forEach(function(k){
    if (k === mainK) return;
    var o = C(kinds[k][0], kinds[k][1]), vx = o[0] - t[0], vy = o[1] - t[1], n = Math.hypot(vx, vy);
    if (n < 1) return;
    vx /= n; vy /= n; sides++;
    var ax = vx * anc, ay = vy * anc;
    var ord = free.slice().sort(function(a, b){ return Math.hypot(a.ux - ax, a.uy - ay) - Math.hypot(b.ux - ax, b.uy - ay); });
    mine.filter(function(u){ return org[u.gid] === k; }).forEach(function(u){
      var c = ord.find(function(c){ return !occ[c.i]; });
      if (c){ occ[c.i] = 1; u.cell = c.i; u.c0 = c.i; }
    });
  });
  if (sides > 1 && typeof blog === 'function') blog(Bt, '⚔️ Atak z ' + sides + ' stron! Wojska uderzają z kilku kierunków jednocześnie.', 'win');
}

/* ---------- nakładka ze strzałkami + pasek przycisków ---------- */
function ensure(){
  if (ov) return;
  var st = document.createElement('style');
  st.textContent =
    '#ifflank{position:fixed;z-index:6;pointer-events:none;display:none}' +
    '#iflbar{position:fixed;left:50%;bottom:88px;transform:translateX(-50%);z-index:22;display:none;align-items:center;gap:10px;padding:8px 12px;' +
    'border-radius:14px;background:rgba(20,31,49,.96);border:1px solid rgba(214,170,91,.6);color:#f5e7cb;font:600 13px system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.45)}' +
    '#iflbar button{padding:9px 14px;font-size:13px;font-weight:700;border-radius:10px;cursor:pointer;touch-action:manipulation}' +
    '#iflgo{background:#c8382e;color:#fff;border:1px solid #ffb4a8}#iflx{background:#14202f;color:#f0d9ad;border:1px solid rgba(214,170,91,.5)}';
  document.head.appendChild(st);
  ov = document.createElement('canvas'); ov.id = 'ifflank'; ov.setAttribute('aria-hidden', 'true');
  document.body.appendChild(ov); og = ov.getContext('2d');
  bar = document.createElement('div'); bar.id = 'iflbar';
  bar.innerHTML = '<span id="iflinfo"></span><button type="button" id="iflgo">⚔️ Uderz</button><button type="button" id="iflx">✕</button>';
  document.body.appendChild(bar);
  document.getElementById('iflgo').onclick = function(e){ e.stopPropagation(); launch(); };
  document.getElementById('iflx').onclick = function(e){ e.stopPropagation(); cancel(); };
  document.addEventListener('keydown', function(e){ if (FL && e.key === 'Escape') cancel(); });
}
function refresh(){
  if (!FL || !bar) return;
  var s = sources(), n = 0; s.forEach(function(g){ n += g.units.length; });
  document.getElementById('iflinfo').textContent = 'Atak z ' + s.length + ' ' + (s.length === 1 ? 'strony' : 'stron') + ' · ' + n + ' jedn.';
  bar.style.display = 'flex';
}
function startLoop(){ if (!raf) raf = requestAnimationFrame(frame); }
function frame(ts){
  raf = 0;
  if (!FL) return;
  raf = requestAnimationFrame(frame);
  try { if (!valid()){ cancel(); return; } paint(ts / 1000); } catch (e) {}
}

function arrow(g, x1, y1, x2, y2, k, on, t, pulse){
  var dx = x2 - x1, dy = y2 - y1, n = Math.hypot(dx, dy) || 1, ux = dx / n, uy = dy / n, px = -uy, py = ux;
  var sx = x1 + ux * R * k * .5, sy = y1 + uy * R * k * .5, ex = x2 - ux * R * k * .62, ey = y2 - uy * R * k * .62;
  var bend = n * .07, cxp = (sx + ex) / 2 + px * bend, cyp = (sy + ey) / 2 + py * bend;   /* lekko wygięta linia */
  var col = on ? '#ffd45e' : 'rgba(130,195,255,' + (.6 + .3 * pulse).toFixed(2) + ')', w = (on ? 2.2 : 1.7) * k;
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.setLineDash([]); g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = w + 1.8 * k;
  g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(cxp, cyp, ex, ey); g.stroke();
  g.strokeStyle = col; g.lineWidth = w;
  if (!on) g.setLineDash([6 * k, 4 * k]);
  g.lineDashOffset = -t * 24 * k;
  g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(cxp, cyp, ex, ey); g.stroke();
  g.setLineDash([]);
  /* mały, smukły grot wzdłuż końca krzywej */
  var tx = ex - cxp, ty = ey - cyp, tn = Math.hypot(tx, ty) || 1; tx /= tn; ty /= tn;
  var hl = 8 * k, hw = 3.6 * k, qx = -ty, qy = tx;
  g.beginPath(); g.moveTo(ex + tx * hl * .5, ey + ty * hl * .5);
  g.lineTo(ex - tx * hl * .5 + qx * hw, ey - ty * hl * .5 + qy * hw);
  g.lineTo(ex - tx * hl * .25, ey - ty * hl * .25);
  g.lineTo(ex - tx * hl * .5 - qx * hw, ey - ty * hl * .5 - qy * hw); g.closePath();
  g.fillStyle = col; g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 1 * k; g.stroke(); g.fill();
}
function ring(g, x, y, rad, col, lw, dash){
  g.setLineDash(dash || []); g.strokeStyle = col; g.lineWidth = lw; g.beginPath();
  for (var i = 0; i < 6; i++){ var a = Math.PI / 180 * (60 * i - 30); g[i ? 'lineTo' : 'moveTo'](x + rad * Math.cos(a), y + rad * Math.sin(a)); }
  g.closePath(); g.stroke(); g.setLineDash([]);
}
function paint(t){
  var wrap = document.getElementById('wrap'); if (!wrap || typeof boardW === 'undefined' || !boardW) return;
  var rc = frameRect(wrap), cb = frameRect(cv);
  if (rc.width < 10 || rc.height < 10){ ov.style.display = 'none'; return; }
  var dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.round(rc.width), h = Math.round(rc.height);
  if (ov.width !== Math.round(w * dpr) || ov.height !== Math.round(h * dpr)){ ov.width = Math.round(w * dpr); ov.height = Math.round(h * dpr); }
  ov.style.display = 'block'; placeBox(ov, rc.left, rc.top, w, h);
  var g = og, k = cb.width / boardW, ox = cb.left - rc.left, oy = cb.top - rc.top, pulse = .5 + .5 * Math.sin(t * 5);
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  function P(q, r){ var p = C(q, r); return [ox + p[0] * k, oy + p[1] * k]; }
  var T = P(FL.q, FL.r);
  /* cel */
  ring(g, T[0], T[1], R * k * (1 + .05 * pulse), 'rgba(0,0,0,.45)', 4.5 * k);
  ring(g, T[0], T[1], R * k * (1 + .05 * pulse), '#ff5a4d', 2.4 * k);
  /* dodatkowe grupy (niebieskie / złote) */
  Object.keys(FL.cand).forEach(function(kk){
    var c = FL.cand[kk], p = P(c.q, c.r);
    ring(g, p[0], p[1], R * k * .9, c.on ? '#ffcf4d' : 'rgba(110,185,255,.8)', (c.on ? 2.2 : 1.6) * k, c.on ? null : [5 * k, 4 * k]);
    arrow(g, p[0], p[1], T[0], T[1], k, c.on, t, pulse);
  });
  /* grupa główna */
  var m = P(FL.main.q, FL.main.r);
  ring(g, m[0], m[1], R * k * .9, '#ffd45e', 2.2 * k);
  arrow(g, m[0], m[1], T[0], T[1], k, true, t, pulse);
}
})();
;
/* >>>>>>>>>> imperia-peaks.js <<<<<<<<<< */
/* ==========================================================
   Imperia – Wysokie Góry (nowy teren, nieprzekraczalny)
   - S.hm = napis '0'/'1' (jak S.own): 1 = pole to Wysokie Góry. Pod spodem pole nadal ma teren 4 (Góry),
     dzięki czemu rzeki, ekran pola i reszta kodu działają bez zmian – ale nie wejdzie tam żadna jednostka,
     nie rozszerzy się tam terytorium i AI tego pola nie wybierze.
   - Wysokie Góry powstają w środkach łańcuchów górskich (pole górskie otoczone głównie górami) i nigdy nie
     odcinają fragmentu lądu od reszty (każde pole jest sprawdzane lokalnie).
   - Stare zapisy (bez S.hm) działają jak dawniej.
   Wczytaj po imperia-gfx.js, imperia-view.js i imperia-late.js.
   ========================================================== */
(function(){
'use strict';

/* ---------- generowanie ---------- */
var CYC = [0, 2, 3, 1, 5, 4];            /* kolejność NB(r) po okręgu: E, NE, NW, W, SW, SE */
window.genPeaks = function(t, w, h){
  var hm = new Array(t.length).fill('0'), cand = [], i, q, r;
  function pass(x, y){ return x >= 0 && y >= 0 && x < w && y < h && +t[y * w + x] >= 2 && hm[y * w + x] !== '1'; }
  for (r = 0; r < h; r++) for (q = 0; q < w; q++){
    if (+t[r * w + q] !== 4) continue;
    var nb = NB(r), mt = 0;
    for (i = 0; i < 6; i++){ var x = q + nb[i][0], y = r + nb[i][1]; if (x >= 0 && y >= 0 && x < w && y < h && +t[y * w + x] === 4) mt++; }
    if (mt >= 4) cand.push([q, r]);
  }
  for (i = cand.length - 1; i > 0; i--){ var j = Math.floor(Math.random() * (i + 1)), tmp = cand[i]; cand[i] = cand[j]; cand[j] = tmp; }
  cand.forEach(function(c){
    if (Math.random() > .9) return;
    var q = c[0], r = c[1], nb = NB(r), p = [], k;
    for (k = 0; k < 6; k++){ var d = nb[CYC[k]]; p.push(pass(q + d[0], r + d[1])); }
    var arcs = 0; for (k = 0; k < 6; k++) if (p[k] && !p[(k + 1) % 6]) arcs++;
    if (arcs > 1) return;                  /* postawienie tu odcięłoby kawałek lądu */
    hm[r * w + q] = '1';
  });
  return hm.join('');
};

/* ---------- grafika ---------- */
var PAD = 0.78;                            /* ile promienia szczyt może wystawać ponad górną krawędź pola */
/* styl „Malowany”: Wysokie Góry z granitowymi ścianami, granią i lodowcową czapą */
function paintPeakBase(g, v, se){
  var rn = gRng(7711 + v * 47 + se * 13), win = se === 3, i;
  gfxTerrain(g, 4, v, se);
  g.save(); gHexPath(g, R + .6); g.clip();
  /* głębszy skalny cień wąwozów i chłodny ton nieprzekraczalnego masywu */
  var rg = g.createRadialGradient(0, R * .15, R * .1, 0, 0, R * 1.05);
  rg.addColorStop(0, 'rgba(14,22,36,.44)');
  rg.addColorStop(.75, 'rgba(18,28,44,.28)');
  rg.addColorStop(1, 'rgba(14,22,36,.12)');
  g.fillStyle = rg; g.fillRect(-W, -R - 3, 2 * W, 2 * R + 6);
  /* drobne piargi i cień rzucany przez główny masyw */
  gEll(g, W * .06, R * .54, W * .42, R * .22, 'rgba(8,14,24,.44)');
  for (i = 0; i < 4; i++){
    var bx = (rn() - .5) * W * .62, by = R * .45 + (rn() - .5) * R * .28;
    gEll(g, bx, by, 2.2 + rn() * 1.4, 1.2 + rn() * .6, win ? 'rgba(205,220,232,.55)' : 'rgba(92,104,116,.55)');
  }
  g.restore();
  /* subtelna, rzeźbiona krawędź masywu (czytelna granica bez twardej czarnej ramki) */
  g.strokeStyle = 'rgba(14,22,36,.42)'; g.lineWidth = 1.25; gHexPath(g, R - .6); g.stroke();
}
function paintPeakTop(g, v, se){
  var rn = gRng(8888 + v * 61 + se * 7), snowy = se === 3, i;
  var peaks = [
    {x: -W * .24, b: R * .48, h: R * 1.12, w: W * .22},
    {x:  W * .24, b: R * .52, h: R * 1.26, w: W * .23},
    {x:  0,       b: R * .58, h: R * 2.12, w: W * .36}
  ];
  peaks.forEach(function(p, idx){
    var ax = p.x + (rn() - .5) * W * .07, ay = p.b - p.h, lx = p.x - p.w, rx = p.x + p.w;
    var mx = p.x + p.w * .08 + (rn() - .5) * p.w * .18;
    var midY = p.b - p.h * .46;
    /* nasłoneczniona zachodnia ściana granitowa */
    g.fillStyle = gLin(g, lx, ay, mx, p.b, snowy ? '#dce6ec' : '#b7c1c8', '#687681');
    g.beginPath(); g.moveTo(lx, p.b); g.lineTo(lx + p.w * .32, p.b - p.h * .42); g.lineTo(ax, ay); g.lineTo(mx * .6 + ax * .4, midY); g.lineTo(mx, p.b); g.closePath(); g.fill();
    /* chłodna zacieniona ściana wschodnia */
    g.fillStyle = gLin(g, ax, ay, rx, p.b, '#5e6f7e', '#283440');
    g.beginPath(); g.moveTo(mx, p.b); g.lineTo(mx * .6 + ax * .4, midY); g.lineTo(ax, ay); g.lineTo(rx - p.w * .28, p.b - p.h * .45); g.lineTo(rx, p.b); g.closePath(); g.fill();
    /* rzeźbione żebra skalne i grań */
    g.strokeStyle = 'rgba(18,26,36,.34)'; g.lineWidth = .9; g.beginPath();
    g.moveTo(ax, ay); g.lineTo(mx * .6 + ax * .4, midY); g.lineTo(mx, p.b);
    for (i = 0; i < 2; i++){
      var f = .30 + i * .26, sx = ax + (mx - ax) * f + (rn() - .5) * 2.4;
      g.moveTo(ax + (mx - ax) * f * .2, ay + p.h * f * .28); g.lineTo(sx, p.b - p.h * .08);
    }
    g.stroke();
    /* słoneczny poblask lewej grani */
    g.strokeStyle = 'rgba(255,252,244,.32)'; g.lineWidth = .85; g.beginPath();
    g.moveTo(lx + p.w * .14, p.b - p.h * .16); g.lineTo(lx + p.w * .32, p.b - p.h * .42); g.lineTo(ax, ay); g.stroke();
    /* rozbudowana lodowcowa czapa śnieżna */
    var sy = ay + p.h * (snowy ? .54 : .45), zl = p.x - p.w * (snowy ? .48 : .43), zr = p.x + p.w * (snowy ? .48 : .43);
    g.fillStyle = '#f8fbfd';
    g.beginPath(); g.moveTo(ax, ay); g.lineTo(zl, sy);
    g.lineTo(zl + (ax - zl) * .36, sy - p.h * .09);
    g.lineTo(ax - p.w * .08, sy + p.h * .07);
    g.lineTo(ax + p.w * .10, sy - p.h * .06);
    g.lineTo(ax + p.w * .26, sy + p.h * .05);
    g.lineTo(zr, sy - p.h * .02); g.closePath(); g.fill();
    g.fillStyle = 'rgba(130,164,192,.48)';
    g.beginPath(); g.moveTo(ax, ay); g.lineTo(zr, sy - p.h * .02);
    g.lineTo(ax + p.w * .26, sy + p.h * .05); g.lineTo(ax + p.w * .10, sy - p.h * .06); g.closePath(); g.fill();
    /* lekka mgiełka wysokogórska u podnóża głównego szczytu */
    if (idx === 2){
      gBlot(g, p.x - p.w * .2, p.b - p.h * .16, p.w * .55, '225,238,248', .20);
      gBlot(g, p.x + p.w * .28, p.b - p.h * .12, p.w * .48, '215,230,242', .16);
    }
  });
}

window.gfxPeakBase = function(g, v, se){
  if (paintOn()) return paintPeakBase(g, v, se);
  var i;
  if (flatOn()){ g.save(); gHexPath(g, R + .6); g.clip(); g.fillStyle = gPal(4, se)[0]; g.fillRect(-W, -R - 3, 2 * W, 2 * R + 6); g.fillStyle = 'rgba(16,22,38,.3)'; g.fillRect(-W, -R - 3, 2 * W, 2 * R + 6); g.restore(); return; }
  gfxTerrain(g, 4, v, se);
  g.save(); gHexPath(g, R + .6); g.clip(); g.fillStyle = flatOn() ? 'rgba(16,22,38,.3)' : atlasOn() ? 'rgba(58,40,22,.4)' : 'rgba(16,22,38,.42)'; g.fillRect(-W, -R - 3, 2 * W, 2 * R + 6); g.restore();
  if (flatOn()) return;
  gEll(g, 0, R * .56, W * .38, R * .18, 'rgba(0,0,0,.4)');
  /* ciemna obwódka – pole „zamknięte” */
  g.strokeStyle = atlasOn() ? 'rgba(46,30,16,.7)' : 'rgba(8,12,22,.6)'; g.lineWidth = 1.6; g.beginPath();
  for (i = 0; i < 6; i++){ var a = Math.PI / 180 * (60 * i - 30), px = (R - .8) * Math.cos(a), py = (R - .8) * Math.sin(a); i ? g.lineTo(px, py) : g.moveTo(px, py); }
  g.closePath(); g.stroke();
};

window.gfxPeakTop = function(g, v, se){
  if (paintOn()) return paintPeakTop(g, v, se);
  if (atlasOn()){ gAtlasPeaks(g, v, se); return; }   /* styl Atlas: odręczne szczyty z kreskowaniem */
  if (flatOn()){   /* styl Prosty: trzy płaskie trójkąty z białymi czapami */
    [[-W * .22, R * .48, R * 1.05, W * .21, '#8e959b'], [W * .22, R * .52, R * 1.18, W * .22, '#7b838a'], [0, R * .58, R * 2.05, W * .34, '#a3aaaf']].forEach(function(p){
      g.fillStyle = p.length > 4 ? p[4] : '#999'; g.beginPath(); g.moveTo(p[0] - p[3], p[1]); g.lineTo(p[0], p[1] - p[2]); g.lineTo(p[0] + p[3], p[1]); g.closePath(); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(p[0], p[1] - p[2]); g.lineTo(p[0] + p[3] * .36, p[1] - p[2] * .64); g.lineTo(p[0] - p[3] * .36, p[1] - p[2] * .64); g.closePath(); g.fill();
    });
    return;
  }
  var rn = gRng(8888 + v * 61 + se * 7), snowy = se === 3, i, nv = novaOn();
  var peaks = [
    {x: -W * .22, b: R * .48, h: R * 1.05, w: W * .21},
    {x:  W * .22, b: R * .52, h: R * 1.18, w: W * .22},
    {x:  0,       b: R * .58, h: R * 2.05, w: W * .34}
  ];
  peaks.forEach(function(p){
    var ax = p.x + (rn() - .5) * W * .08, ay = p.b - p.h, lx = p.x - p.w, rx = p.x + p.w;
    var mx = p.x + (rn() - .5) * p.w * .35;
    /* jasna ściana (lewa) i ciemna (prawa) */
    g.fillStyle = gLin(g, lx, ay, mx, p.b, snowy ? '#d8e2e7' : (nv ? '#bcc6cc' : '#a9b4bb'), nv ? '#7a8892' : '#69767f');
    g.beginPath(); g.moveTo(lx, p.b); g.lineTo(lx + p.w * .35, p.b - p.h * .38); g.lineTo(ax, ay); g.lineTo(mx, p.b); g.closePath(); g.fill();
    g.fillStyle = gLin(g, ax, ay, rx, p.b, nv ? '#56636e' : '#5d6a73', nv ? '#283440' : '#2f3a43');
    g.beginPath(); g.moveTo(mx, p.b); g.lineTo(ax, ay); g.lineTo(rx - p.w * .3, p.b - p.h * .42); g.lineTo(rx, p.b); g.closePath(); g.fill();
    /* skalne żebra */
    g.strokeStyle = 'rgba(15,22,30,.35)'; g.lineWidth = 1; g.beginPath();
    for (i = 0; i < 3; i++){ var f = .25 + i * .22, sx = ax + (mx - ax) * f + (rn() - .5) * 3; g.moveTo(ax + (mx - ax) * f * .15, ay + p.h * f * .25); g.lineTo(sx, p.b - p.h * .06); }
    g.stroke();
    /* śnieżna czapa */
    var sy = ay + p.h * .42, zl = p.x - p.w * .42, zr = p.x + p.w * .42;
    g.fillStyle = '#f6f9fb';
    g.beginPath(); g.moveTo(ax, ay); g.lineTo(zl, sy); g.lineTo(zl + (ax - zl) * .35, sy - p.h * .08); g.lineTo(ax - p.w * .06, sy + p.h * .05);
    g.lineTo(ax + p.w * .12, sy - p.h * .05); g.lineTo(ax + p.w * .26, sy + p.h * .04); g.lineTo(zr, sy); g.closePath(); g.fill();
    g.fillStyle = nv ? 'rgba(105,145,185,.5)' : 'rgba(120,150,175,.45)';
    if (nv){ g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = .9; g.beginPath(); g.moveTo(lx + p.w * .35, p.b - p.h * .38); g.lineTo(ax, ay); g.stroke(); }
    g.beginPath(); g.moveTo(ax, ay); g.lineTo(zr, sy); g.lineTo(ax + p.w * .26, sy + p.h * .04); g.lineTo(ax + p.w * .12, sy - p.h * .05); g.closePath(); g.fill();
  });
};

window.gfxPeak = function(g, v, se){
  window.gfxPeakBase(g, v, se);
  window.gfxPeakTop(g, v, se);
};

var PK = {pr: 0, base: {}, top: {}};
function peakSprite(kind, q, r, pr){
  var se = (typeof wxSeasonIdx === 'function') ? wxSeasonIdx(S.round) : 1, v = Math.floor(seeded(q, r) * 8) % 8, prk = Math.round(pr * 40);
  if (PK.pr !== prk){ PK.base = {}; PK.top = {}; PK.pr = prk; }
  var bag = PK[kind], key = v + '|' + se + '|' + gStyleKey(), sp = bag[key], SW = W + 4, up = Math.ceil(R * PAD) + 2, SH = 2 * R + 4 + up;
  if (!sp){
    var cw = Math.ceil(SW * pr), ch = Math.ceil(SH * pr);
    sp = document.createElement('canvas'); sp.width = cw; sp.height = ch;
    var g = sp.getContext('2d'); g.setTransform(cw / SW, 0, 0, ch / SH, cw / 2, (up + (2 * R + 4) / 2) * ch / SH);
    if (kind === 'base') window.gfxPeakBase(g, v, se); else window.gfxPeakTop(g, v, se);
    bag[key] = sp;
  }
  return {sp: sp, SW: SW, SH: SH, up: up};
}

window.gfxPeakOverlay = function(q, r, x, y, pr, dim){
  if (!(S && typeof hmAt === 'function' && hmAt(q, r))) return;
  var p = peakSprite('top', q, r, pr);
  if (dim){
    cx.save();
    try { cx.filter = 'brightness(0.45)'; } catch (e) {}
    cx.drawImage(p.sp, x - p.SW / 2, y - (R + 2) - p.up, p.SW, p.SH);
    cx.restore();
  } else {
    cx.drawImage(p.sp, x - p.SW / 2, y - (R + 2) - p.up, p.SW, p.SH);
  }
};

var origTile = window.gfxTile;
if (typeof origTile === 'function'){
  window.gfxTile = function(ty, q, r, x, y, pr){
    if (!(S && typeof hmAt === 'function' && hmAt(q, r))) return origTile.apply(this, arguments);
    var p = peakSprite('base', q, r, pr);
    cx.drawImage(p.sp, x - p.SW / 2, y - (R + 2) - p.up, p.SW, p.SH);
  };
}

/* ---------- ekran pola: nie otwieraj Wysokich Gór ---------- */
var origOpen = window.openDetail;
if (typeof origOpen === 'function'){
  window.openDetail = function(q, r){
    if (S && typeof hmAt === 'function' && hmAt(q, r)){
      try { showToast('⛰️ Wysokie Góry – nieprzekraczalne. Obejdź je dookoła.'); } catch (e) {}
      return;
    }
    return origOpen.apply(this, arguments);
  };
}
})();
;
/* >>>>>>>>>> imperia-seastorm.js <<<<<<<<<< */
/* ==========================================================
   Imperia – pogoda na morzu
   Ta sama pogoda co na lądzie (imperia-weather.js), ale na wodzie robi coś więcej:
   - 🌩️ Sztorm / 🌬️ Zamieć: statki płyną 2× drożej (drakary 1,5×), a na początku tury właściciela fale
     ZNOSZĄ floty stojące na otwartym morzu o 1 pole (flota w porcie albo tuż przy własnym porcie jest bezpieczna).
     Barki nilowe i tratwy balsowe są bardziej podatne na znoszenie, drakary mniej.
   - 🔥 Upał: flauta – brak wiatru, statki płyną 1,5× drożej.
   - 🌫️ Mgła, 🌧️ Deszcz, 🌨️ Śnieg: bez kar do ruchu (mgła i tak zmniejsza wzrok), ale morze wygląda inaczej.
   Znoszenie jest liczone deterministycznie (ziarno gry + runda), więc wszyscy widzą to samo i zapis gry nie
   potrzebuje nowych danych (jedynie znacznik u.dr = runda, w której flotę zniosło).
   Widać to na mapie: ciemnieje woda, pojawiają się grzywacze, błyskawice, mgła, rozbłyski słońca, ślad deszczu,
   a zniesiona flota dostaje znacznik 🌪️. Pływająca plakietka u góry mapy pokazuje stan morza.
   Wczytaj po imperia-ports.js, imperia-weather.js (najlepiej na końcu, po imperia-peaks.js).
   ========================================================== */
(function(){
'use strict';
if (typeof wxKey !== 'function') return;

/* ---------- opis stanów morza ---------- */
var SEA = {
  clear:    {ic: '🌊', n: 'Spokojne morze',   d: 'Statki płyną normalnie.',                                           mul: 1},
  rain:     {ic: '🌧️', n: 'Deszcz na morzu',  d: 'Bez wpływu na żeglugę.',                                           mul: 1},
  fog:      {ic: '🌫️', n: 'Mgła na morzu',    d: 'Gorsza widoczność, rejs bez kar.',                                  mul: 1},
  snow:     {ic: '🌨️', n: 'Śnieg na morzu',   d: 'Bez wpływu na żeglugę.',                                           mul: 1},
  heat:     {ic: '🔥', n: 'Flauta',            d: 'Brak wiatru: statki płyną 1,5× drożej.',                             mul: 1.5},
  storm:    {ic: '⛈️', n: 'Sztorm na morzu',  d: 'Statki płyną 2× drożej, fale znoszą floty poza portem.',             mul: 2, drift: .6},
  blizzard: {ic: '🌬️', n: 'Zamieć morska',    d: 'Statki płyną 2× drożej, wicher znosi floty poza portem.',            mul: 2, drift: .6}
};
function seaNow(s, round){ var k = wxKey(s || S, round); return {k: k, i: SEA[k] || SEA.clear}; }
function me(){ try { return meIdx(); } catch (e) { return -1; } }
function mulFor(ni, key){
  var i = SEA[key] || SEA.clear, m = i.mul;
  if (ni === 1 && m > 1) m = 1.5;                       /* drakary – najlepsi żeglarze */
  return m;
}
function driftChance(ni, key){
  var i = SEA[key] || SEA.clear; if (!i.drift) return 0;
  return ni === 1 ? .3 : (ni === 4 || ni === 5) ? .8 : i.drift;
}
/* mnożnik kosztu ruchu statków (używany w imperia-ports.js) */
window.wxSeaMul = function(ni){ try { return S ? mulFor(ni, wxKey()) : 1; } catch (e) { return 1; } };

/* ---------- znoszenie flot na początku tury właściciela ---------- */
function sheltered(f){
  return S.cities.some(function(c){ return c.o === f.o && c.port && (c.q === f.q && c.r === f.r || NB(c.r).some(function(d){ return c.q + d[0] === f.q && c.r + d[1] === f.r; })) ; })
      || S.cities.some(function(c){ return c.o === f.o && c.port && NB(f.r).some(function(d){ return f.q + d[0] === c.q && f.r + d[1] === c.r; }); });
}
function seaDrift(n, round){
  var key = wxKey(S, round), ni = S.pl[n].ni, ch = driftChance(ni, key), seed = wxSeed(S), hit = 0;
  if (!ch) return 0;
  var groups = {};
  S.units.forEach(function(u){ if (u.o === n && u.k === 'F' && !u.emb && tt(u.q, u.r) < 2) (groups[u.r * S.w + u.q] = groups[u.r * S.w + u.q] || []).push(u); });
  Object.keys(groups).forEach(function(k){
    var gl = groups[k], f = gl[0];
    if (sheltered(f)) return;
    if (wxRoll(seed, round * 7919 + f.q * 131 + f.r * 17 + n * 3) >= ch) return;
    var dir = Math.floor(wxRoll(seed, round * 104729 + f.q * 31 + f.r * 57 + n * 5) * 6) % 6, d = NB(f.r)[dir], tq = f.q + d[0], tr = f.r + d[1];
    if (tq < 0 || tr < 0 || tq >= S.w || tr >= S.h || tt(tq, tr) >= 2) return;
    if (S.units.some(function(x){ return x.o !== n && x.q === tq && x.r === tr; }) || S.cities.some(function(c){ return c.q === tq && c.r === tr; })) return;
    var old = {q: f.q, r: f.r};
    gl.forEach(function(x){
      x.q = tq; x.r = tr; x.dr = round;
      S.units.forEach(function(c){ if (c.emb === x.id){ c.q = tq; c.r = tr; } });
      try { animateMove(x, old, {q: tq, r: tr}); } catch (e) {}
      hit++;
    });
  });
  return hit;
}
var oEnd = window.doEnd;
if (typeof oEnd === 'function'){
  window.doEnd = function(){
    var n = -1, hit = 0;
    try {
      if (S && S.pl && S.units){
        var round = S.round; n = S.turn;
        do { n++; if (n >= S.pl.length){ n = 0; round++; } } while (!S.pl[n].alive);
        hit = seaDrift(n, round);
      }
    } catch (e) { if (window.console) console.warn('Imperia morze (znoszenie):', e); }
    var res = oEnd.apply(this, arguments);
    if (hit){ setTimeout(function(){ try { if (!spec && me() === n) showToast('🌪️ Sztorm znosi Twoje floty na morzu!'); } catch (e) {} }, 60); }
    return res;
  };
}

/* ---------- panel pogody: sekcja o morzu ---------- */
var oPanel = window.wxPanel;
if (typeof oPanel === 'function'){
  window.wxPanel = function(){
    var h = oPanel.apply(this, arguments);
    if (!S) return h;
    try {
      var a = seaNow(), b = seaNow(S, S.round + 1);
      return h + '<div class="wx-box" style="margin-top:6px"><div class="wx-now"><span class="wx-ic">' + a.i.ic + '</span><div><b>Morze: ' + a.i.n + '</b><small>' + a.i.d + '</small></div></div>' +
        '<div class="wx-fc">Następna runda na morzu: ' + b.i.ic + ' ' + b.i.n + '</div></div>';
    } catch (e) { return h; }
  };
}

/* ---------- efekty na wodzie ---------- */
var LASTV = null, DRAWN = 0;
(function(){
  var orig = window.draw; if (typeof orig !== 'function') return;
  var w = function(V){ LASTV = V; DRAWN++; return orig.apply(this, arguments); };
  for (var k in orig) if (Object.prototype.hasOwnProperty.call(orig, k)) w[k] = orig[k];
  window.draw = w;
})();

var oc = null, og = null, sc = null, sg = null, SSIG = '', pill = null, WL = null, NEXTL = 0, BOLT = null;
function reduced(){ try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
function lowFx(){ try { var f = JSON.parse(localStorage.getItem('imp_fx2') || 'null'); return !!(f && (f.q === 'low' || f.anim === false)); } catch (e) { return false; } }
function ensure(){
  if (oc) return;
  var st = document.createElement('style');
  st.textContent = '#seawx,#seastruct{position:fixed;z-index:4;pointer-events:none;display:none}' +
    '#seaPill{position:fixed;z-index:46;display:none;pointer-events:none;padding:5px 10px;font:600 11.5px system-ui,sans-serif;color:#f0d9ad;background:rgba(13,23,38,.78);border:1px solid rgba(214,170,91,.4);border-radius:999px;max-width:min(78vw,420px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '#seaPill.bad{color:#ffd9c4;border-color:rgba(255,140,90,.6);background:rgba(48,20,16,.82)}';
  document.head.appendChild(st);
  oc = document.createElement('canvas'); oc.id = 'seawx'; oc.setAttribute('aria-hidden', 'true'); document.body.appendChild(oc); og = oc.getContext('2d');
  sc = document.createElement('canvas'); sc.id = 'seastruct'; sc.setAttribute('aria-hidden', 'true'); document.body.appendChild(sc); sg = sc.getContext('2d');
  pill = document.createElement('div'); pill.id = 'seaPill'; document.body.appendChild(pill);
}
function waters(){
  if (WL && WL.t === S.t && WL.w === S.w && WL.h === S.h) return WL.a;
  var a = [], q, r, p, h;
  for (r = 0; r < S.h; r++) for (q = 0; q < S.w; q++){
    if (tt(q, r) >= 2) continue;
    p = C(q, r); h = (((q * 73856093) ^ (r * 19349663)) >>> 0) % 1000 / 1000;
    a.push({q: q, r: r, x: p[0], y: p[1], h: h});
  }
  WL = {t: S.t, w: S.w, h: S.h, a: a}; return a;
}
function hexP(g, x, y, rad){ for (var i = 0; i < 6; i++){ var a = Math.PI / 180 * (60 * i - 30), px = x + rad * Math.cos(a), py = y + rad * Math.sin(a); i ? g.lineTo(px, py) : g.moveTo(px, py); } g.closePath(); }
function crest(g, x, y, s){ g.moveTo(x - 6 * s, y + 1); g.quadraticCurveTo(x - 3 * s, y - 3 * s, x, y); g.quadraticCurveTo(x + 3 * s, y + 3 * s, x + 6 * s, y - 1); }


/* ---------- budowle nad wodą ----------
   Shader wody (imperia-fx.js) leży NAD mapą i zamalowuje całe pola wody, więc wysokie zamki, domki i wieże
   stojące na brzegu były „zasłonięte wodą” tam, gdzie wystają na sąsiednie pole morza. Te fragmenty rysujemy
   drugi raz na osobnej warstwie nad wodą (przycięte do pól wody, żeby reszta wyglądała jak dotąd). */
function coastal(q, r){
  return NB(r).some(function(d){ var x = q + d[0], y = r + d[1]; return x >= 0 && y >= 0 && x < S.w && y < S.h && tt(x, y) < 2; });
}
function structs(rc, cr, z){
  var V = LASTV, dpr = Math.min(2, window.devicePixelRatio || 1), cw = Math.round(rc.width * dpr), ch = Math.round(rc.height * dpr);
  var sig = [cw, ch, Math.round(cr.left * 10), Math.round(cr.top * 10), z, DRAWN, S.round, sel ? sel.k + (sel.i != null ? sel.i : sel.id) : ''].join('|');
  if (sc.style.display === 'block' && sig === SSIG) return;
  SSIG = sig;
  var seen = function(q, r){ return !V || V[r * S.w + q]; };
  var cities = S.cities.filter(function(c){ return seen(c.q, c.r) && coastal(c.q, c.r); });
  var hs = (S.hs || []).filter(function(i){ return seen(i % S.w, Math.floor(i / S.w)) && coastal(i % S.w, Math.floor(i / S.w)); });
  var tws = (S.tw || []).filter(function(i){ return seen(i % S.w, Math.floor(i / S.w)) && coastal(i % S.w, Math.floor(i / S.w)); });
  if (!cities.length && !hs.length && !tws.length){ sc.style.display = 'none'; return; }
  if (sc.width !== cw || sc.height !== ch){ sc.width = cw; sc.height = ch; }
  sc.style.display = 'block'; placeBox(sc, rc.left, rc.top, rc.width, rc.height);
  var g = sg; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, sc.width, sc.height);
  g.setTransform(dpr * z, 0, 0, dpr * z, dpr * (cr.left - rc.left), dpr * (cr.top - rc.top));
  var x0 = (rc.left - cr.left) / z - R * 3, x1 = (rc.right - cr.left) / z + R * 3, y0 = (rc.top - cr.top) / z - R * 3, y1 = (rc.bottom - cr.top) / z + R * 3;
  g.save();
  g.beginPath();
  waters().forEach(function(o){ if (o.x < x0 || o.x > x1 || o.y < y0 || o.y > y1 || !seen(o.q, o.r)) return; hexP(g, o.x, o.y, R + .6); });
  g.clip();
  try {
    hs.forEach(function(i){ var p = C(i % S.w, Math.floor(i / S.w)), ow = +S.own[i]; gfxHouse(g, p[0], p[1], ow ? N[S.pl[ow - 1].ni].c : '#9b9b9b', (S.hup || []).includes(i)); });
    tws.forEach(function(i){ var p = C(i % S.w, Math.floor(i / S.w)), ow = +S.own[i]; gfxTower(g, p[0], p[1], ow ? N[S.pl[ow - 1].ni].c : '#888'); });
    cities.forEach(function(c){
      var p = C(c.q, c.r), col = N[S.pl[c.o].ni].c, ci = S.cities.indexOf(c);
      gfxCastle(g, p[0], p[1], col, c.lv || 1, sel && sel.k == 'c' && sel.i == ci);
      if (c.port){ var ax = p[0] + 13, ay = p[1] + 8; g.fillStyle = '#7a5a34'; g.strokeStyle = '#2b1d0e'; g.lineWidth = 1; g.beginPath(); g.rect(ax - 6, ay - 1.5, 12, 3.5); g.fill(); g.stroke();
        g.font = '10px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f6e9c6'; g.fillText('⚓', ax, ay - 6); }
      if (c.nm){ var lv = c.lv || 1, t = c.nm + (lv > 1 ? ' ' + '★'.repeat(lv - 1) : ''); g.save(); g.translate(p[0], p[1]); g.font = 'bold 9px system-ui'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineWidth = 2.6; g.strokeStyle = 'rgba(8,15,24,.92)'; g.fillStyle = '#f6e9c6'; g.strokeText(t, 0, 19); g.fillText(t, 0, 19); g.restore(); }
    });
  } catch (e) { if (window.console) console.warn('Imperia morze (budowle):', e); }
  g.restore();
}

var TINT = {storm: 'rgba(8,16,36,.32)', blizzard: 'rgba(215,232,250,.22)', fog: 'rgba(225,230,236,.2)', heat: 'rgba(255,215,140,.08)', rain: 'rgba(28,48,80,.12)', snow: 'rgba(240,248,255,.08)'};

function frame(ts){
  requestAnimationFrame(frame);
  var wrap = document.getElementById('wrap'), game = document.getElementById('game'), map = document.getElementById('cv');
  var on = S && S.pl && S.units && S.t && wrap && game && map && game.style.display !== 'none' && !document.hidden && !(typeof FZ !== 'undefined' && FZ) && typeof boardW !== 'undefined' && boardW;
  if (!on){ if (oc){ oc.style.display = 'none'; sc.style.display = 'none'; pill.style.display = 'none'; } return; }
  ensure();
  var rc = frameRect(wrap), cr = frameRect(map);
  if (rc.width < 10 || rc.height < 10){ oc.style.display = 'none'; sc.style.display = 'none'; pill.style.display = 'none'; return; }
  var sn = seaNow(), key = sn.k, mi = me();

  /* plakietka ze stanem morza (gdy coś się dzieje albo mamy floty) */
  var hasFleet = S.units.some(function(u){ return u.k === 'F' && (u.o === mi || mi < 0); });
  var bad = !!(sn.i.mul > 1);
  if (bad || (hasFleet && key !== 'clear')){
    var mm = mulFor(S.pl[mi] ? S.pl[mi].ni : 0, key);
    pill.textContent = sn.i.ic + ' ' + sn.i.n + (mm > 1 ? ' · ruch ×' + String(mm).replace('.', ',') : '') + (sn.i.drift ? ' · znosi floty' : '');
    pill.className = bad ? 'bad' : ''; pill.style.display = 'block';
    var pk = (rc.left + 10) + '|' + (rc.top + 8); if (pill.__pk !== pk){ pill.__pk = pk; pill.style.left = (rc.left + 10) + 'px'; pill.style.top = (rc.top + 8) + 'px'; }
  } else pill.style.display = 'none';

  try { structs(rc, cr, (typeof zoom !== 'undefined' ? zoom : 1)); } catch (e) { if (window.console) console.warn('Imperia morze (budowle):', e); }
  var badges = S.units.filter(function(u){ return u.k === 'F' && !u.emb && u.dr === S.round && (!LASTV || LASTV[u.r * S.w + u.q]); });
  var fx = !!TINT[key];
  if (!fx && !badges.length){ oc.style.display = 'none'; return; }

  var dpr = Math.min(2, window.devicePixelRatio || 1), cw = Math.round(rc.width * dpr), ch = Math.round(rc.height * dpr), z = (typeof zoom !== 'undefined' ? zoom : 1);
  if (oc.width !== cw || oc.height !== ch){ oc.width = cw; oc.height = ch; }
  oc.style.display = 'block'; placeBox(oc, rc.left, rc.top, rc.width, rc.height);
  var g = og; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, oc.width, oc.height);
  g.setTransform(dpr * z, 0, 0, dpr * z, dpr * (cr.left - rc.left), dpr * (cr.top - rc.top));
  g.lineCap = 'round'; g.lineJoin = 'round';

  var t = ts / 1000, x0 = (rc.left - cr.left) / z - R * 2, x1 = (rc.right - cr.left) / z + R * 2, y0 = (rc.top - cr.top) / z - R * 2, y1 = (rc.bottom - cr.top) / z + R * 2;
  var vis = [];
  if (fx){
    var all = waters(), V = LASTV, i, o;
    for (i = 0; i < all.length; i++){ o = all[i]; if (o.x < x0 || o.x > x1 || o.y < y0 || o.y > y1) continue; if (V && !V[o.r * S.w + o.q]) continue; vis.push(o); }
    /* przyciemnienie / zabarwienie wody */
    g.fillStyle = TINT[key]; g.beginPath(); vis.forEach(function(o){ hexP(g, o.x, o.y, R + .6); }); g.fill();
    if (!reduced()){
      var low = lowFx(), dens = low ? .5 : 1;
      if (key === 'storm' || key === 'blizzard'){
        var sp = key === 'blizzard' ? 1.7 : 1.25;
        g.strokeStyle = key === 'blizzard' ? 'rgba(245,250,255,.85)' : 'rgba(235,245,255,.8)'; g.lineWidth = 1.3;
        for (i = 0; i < vis.length; i++){
          o = vis[i]; if (o.h > dens) continue;
          var ph = (t * sp * (.6 + o.h) + o.h * 9) % 1, al = Math.sin(ph * Math.PI), ox = (ph - .5) * R * 1.3;
          g.globalAlpha = al * .9; g.beginPath(); crest(g, o.x + ox, o.y - R * .25 + (o.h - .5) * R * .5, 1);
          if (!low) crest(g, o.x - ox * .6 + R * .15, o.y + R * .3, .8);
          g.stroke();
        }
        g.globalAlpha = 1;
        if (key === 'storm' && vis.length){
          if (ts > NEXTL){
            var tg = vis[Math.floor(Math.random() * vis.length)], pts = [[tg.x + 8, tg.y - 80]], yy = tg.y - 80;
            while (yy < tg.y - 4){ yy += 10 + Math.random() * 9; pts.push([tg.x + (Math.random() - .5) * 16, Math.min(yy, tg.y)]); }
            BOLT = {t0: ts, pts: pts, x: tg.x, y: tg.y}; NEXTL = ts + 2600 + Math.random() * 5200;
          }
          if (BOLT && ts - BOLT.t0 < 260){
            var f = 1 - (ts - BOLT.t0) / 260, bl = Math.floor((ts - BOLT.t0) / 55) % 2 ? .55 : 1;
            g.fillStyle = 'rgba(235,242,255,' + (.35 * f * bl).toFixed(3) + ')'; g.beginPath(); hexP(g, BOLT.x, BOLT.y, R + 1); g.fill();
            g.strokeStyle = 'rgba(200,220,255,' + (.5 * f).toFixed(3) + ')'; g.lineWidth = 5; g.beginPath(); BOLT.pts.forEach(function(p, k){ k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }); g.stroke();
            g.strokeStyle = 'rgba(255,255,255,' + (f * bl).toFixed(3) + ')'; g.lineWidth = 1.8; g.beginPath(); BOLT.pts.forEach(function(p, k){ k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }); g.stroke();
          }
        }
      } else if (key === 'rain'){
        g.lineWidth = .9;
        for (i = 0; i < vis.length; i++){
          o = vis[i]; if (o.h > .5 * dens) continue;
          var f2 = (t * .9 + o.h * 7) % 1; g.strokeStyle = 'rgba(210,230,255,' + ((1 - f2) * .55).toFixed(3) + ')';
          g.beginPath(); g.ellipse(o.x + (o.h - .5) * R, o.y + (.5 - o.h) * R * .6, 1 + f2 * 5, .5 + f2 * 2.4, 0, 0, 7); g.stroke();
        }
      } else if (key === 'fog'){
        /* dawne jasne „koła” mgły usunięte – mgłę oddaje shader */
      } else if (key === 'heat'){
        g.fillStyle = '#fff';
        for (i = 0; i < vis.length; i++){
          o = vis[i]; if (o.h > .45 * dens) continue;
          var sv = Math.sin(t * 1.6 + o.h * 40); if (sv < .86) continue;
          var a2 = (sv - .86) / .14, px = o.x + (o.h - .22) * R * 1.3, py = o.y + ((o.h * 7) % 1 - .5) * R;
          g.globalAlpha = a2 * .9; g.fillRect(px - 2.2, py - .4, 4.4, .8); g.fillRect(px - .4, py - 2.2, .8, 4.4);
        }
        g.globalAlpha = 1;
      } else if (key === 'snow'){
        g.fillStyle = 'rgba(255,255,255,.55)';
        for (i = 0; i < vis.length; i++){ o = vis[i]; if (o.h > .3 * dens) continue; g.beginPath(); g.ellipse(o.x + (o.h - .15) * R, o.y + (o.h * 5 % 1 - .5) * R, 2.6, 1.2, 0, 0, 7); g.fill(); }
      }
    }
  }
  /* znacznik zniesionej floty */
  badges.forEach(function(u){
    var p = C(u.q, u.r), bx = p[0] - 15, by = p[1] - 15;
    g.fillStyle = 'rgba(20,32,50,.92)'; g.strokeStyle = '#e8c35a'; g.lineWidth = 1; g.beginPath(); g.arc(bx, by, 7, 0, 7); g.fill(); g.stroke();
    g.font = '9px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText('🌪️', bx, by + .5);
  });
}
requestAnimationFrame(frame);
})();
;
/* >>>>>>>>>> imperia-cavalry.js <<<<<<<<<< */
/* ==========================================================
   Imperia – 🏇 KAWALERIA (jednostka 'K')
   Dane i podpięcia (koszt 25, ruch +1 na mapie, mov 4 w bitwie, brak wsiadania na statki, rekrutacja,
   ikony, straty) są w imperia-lib1.js / imperia-ports.js / imperia-siege.js. Ten plik dodaje:
   - rysunek konnego jeźdźca (mała figurka używana w oddziale na mapie i w bitwie),
   - ⚡ SZARŻĘ (window.cavCharge, wołana z doAttack po ciosie kawalerii w zwarciu).

   SZARŻA – kawaleria wdziera się w szyk wroga:
   1) Cios w cel główny działa jak zawsze (rzut na trafienie i obrażenia).
   2) Rozpęd niesie jeźdźców dalej: jednostka stojąca BEZPOŚREDNIO ZA celem (na przedłużeniu linii ataku)
      dostaje osobny rzut na trafienie (−2) – trafienie zadaje połowę obrażeń (krytyk = pełne).
      Za nią może oberwać jeszcze jedna jednostka (−4 do trafienia). Przerwa w linii (puste pole) kończy szarżę.
      Pudło = jeźdźcy przemknęli obok.
   3) Jeśli cel główny poległ, kawaleria wdziera się na jego pole (ma wtedy wroga po bokach i z tyłu – ryzyko!).
   Szarża działa tylko przy zwykłym ataku w zwarciu (nie w kontrataku i nie na mury).
   Wyłączanie szarży: window.CAV_CHARGE_OFF = true.
   ========================================================== */
(function(){
'use strict';

/* ---------- rysunek ---------- */
window.miniCav = function(g, x, y, col){
  g.save(); g.translate(x, y);
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(0, 4.2, 5, 1.2, 0, 0, 7); g.fill();
  /* nogi konia */
  g.strokeStyle = '#4a3220'; g.lineWidth = .8; g.beginPath();
  g.moveTo(-3, 1.6); g.lineTo(-3.6, 4.2); g.moveTo(-1.6, 1.8); g.lineTo(-1.6, 4.3);
  g.moveTo(2, 1.8); g.lineTo(2.4, 4.3); g.moveTo(3.4, 1.4); g.lineTo(4.2, 3.9); g.stroke();
  /* ogon, tułów, szyja i głowa */
  g.strokeStyle = '#3a2616'; g.lineWidth = 1; g.beginPath(); g.moveTo(-4.6, .2); g.quadraticCurveTo(-6.4, 1, -6, 3.2); g.stroke();
  g.fillStyle = '#7a5230'; g.strokeStyle = 'rgba(8,15,24,.9)'; g.lineWidth = .6;
  g.beginPath(); g.ellipse(-.4, .6, 4.8, 2.1, 0, 0, 7); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(3, -.6); g.lineTo(5.2, -3.2); g.lineTo(7.2, -2.6); g.lineTo(6.6, -1); g.lineTo(4.4, 1.2); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#3a2616'; g.beginPath(); g.arc(5.4, -3.3, .7, 0, 7); g.fill();
  /* czaprak w kolorze gracza */
  g.fillStyle = col; g.beginPath(); g.moveTo(-1.8, -.6); g.lineTo(1.6, -.6); g.lineTo(1.9, 1.8); g.lineTo(-2.1, 1.8); g.closePath(); g.fill();
  /* jeździec */
  g.fillStyle = col; g.strokeStyle = 'rgba(8,15,24,.9)'; g.lineWidth = .55;
  g.beginPath(); g.moveTo(-1.4, -.8); g.lineTo(1.2, -.8); g.lineTo(1.4, -4); g.lineTo(-1.2, -4); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#d8c49a'; g.beginPath(); g.arc(0, -5.5, 1.5, 0, 7); g.fill(); g.stroke();
  g.fillStyle = '#9aa3aa'; g.beginPath(); g.arc(0, -5.7, 1.55, Math.PI, 0); g.fill();
  /* kopia z proporczykiem */
  g.strokeStyle = '#6b4a2a'; g.lineWidth = .7; g.beginPath(); g.moveTo(-2.4, -1.4); g.lineTo(7.4, -6.4); g.stroke();
  g.fillStyle = col; g.beginPath(); g.moveTo(5.6, -5.5); g.lineTo(4.4, -7.4); g.lineTo(3.2, -4.8); g.closePath(); g.fill();
  g.restore();
};

/* ---------- szarża ---------- */
function charge(Bt, att, def, hit, crit){
  return (async function(){
    if (window.CAV_CHARGE_OFF) return;
    var live = function(){ return FZ && FZ.battle === Bt; };
    if (!live() || !Bt.units.includes(att)) return;
    var cells = FZ.cells, ca = cells[att.cell], cd = cells[def.cell];
    if (!ca || !cd || hd(ca, cd) !== 1) return;
    var dx = cd.ux - ca.ux, dy = cd.uy - ca.uy, L = Math.hypot(dx, dy) || 1;
    /* kolejne pola „za celem” na przedłużeniu linii ataku */
    var cur = cd, line = [], k;
    for (k = 0; k < 2; k++){
      var best = null, bd = .85;
      cur.nb.forEach(function(ni){
        var c = cells[ni]; if (!c || !c.play) return;
        var vx = c.ux - cur.ux, vy = c.uy - cur.uy, dot = (vx * dx + vy * dy) / ((Math.hypot(vx, vy) || 1) * L);
        if (dot > bd){ bd = dot; best = c; }
      });
      if (!best) break;
      var tu = Bt.units.find(function(u){ return u.cell === best.i && u.side !== att.side; });
      if (!tu) break;                                  /* przerwa w linii – szarża się kończy */
      line.push(tu); cur = best;
    }
    for (k = 0; k < line.length; k++){
      var rear = line[k];
      if (!live() || !Bt.units.includes(rear) || !Bt.units.includes(att)) return;
      var h = calcHit(Bt, att, rear, att.cell, -2 * (k + 1)), A = ustat(Bt, att);
      var nat = await rollDie(20, 'Szarża'); if (!live()) return;
      var cr = nat >= 20, fb = nat === 1, ok = cr || (!fb && nat + h.mod >= h.need), dmg = 0;
      var line_ = '🐎 Szarża ' + (k ? '(dalej) ' : '') + '→ ' + nmU(Bt, rear) + ': k20=' + nat + (h.mod >= 0 ? '+' : '') + h.mod + ' vs ' + h.need;
      if (ok){
        var d = 1 + Math.floor(Math.random() * A.die);
        dmg = cr ? d + A.db : Math.max(1, Math.ceil((d + A.db) / 2));
        rear.hp -= dmg;
        line_ += ' → ' + (cr ? 'KRYTYK! ' : 'trafienie, ') + dmg + ' obr.';
        Bt.fl.push({ci: rear.cell, text: '−' + dmg, col: cr ? '#ffd34d' : '#ff9d6b', big: cr, t0: performance.now()});
        try { fzImpact(att, rear, {crit: cr, melee: false}); } catch (e) {}
      } else {
        line_ += fb ? ' → pudło (1)' : ' → przemknęli obok';
        Bt.fl.push({ci: rear.cell, text: 'pudło', col: '#cfd8e3', t0: performance.now()});
        try { fzShieldFx(att, rear); } catch (e) {}
      }
      blog(Bt, line_, ok ? (cr ? 'crit' : 'hit') : 'miss');
      if (rear.hp <= 0){
        try {
          var gg = fzGeo(att, rear);
          fzGhost(rear, Bt, Math.atan2(gg.uy, gg.ux)); fzShards(gg.bx, gg.by, 12, [Bt.col[rear.side], '#d9dee2', '#7a5a32']);
          fzDust(gg.bx, gg.by + gg.s * .3, 8, '#bfb08a', .55, 1.3); fzFx({k: 'shock', x: gg.bx, y: gg.by, col: Bt.col[rear.side], big: true, dur: 520});
        } catch (e) {}
        Bt.units = Bt.units.filter(function(u){ return u !== rear; });
        blog(Bt, '✖ ' + nmU(Bt, rear) + ' poległ pod kopytami.', 'lose');
        if (Bt.sel === rear.id) Bt.sel = null;
      }
      Bt.ver++; bsave(Bt); fzHud(); fzRedraw();
      await bsl(280); if (!live()) return;
      if (!Bt.units.some(function(u){ return u.side !== att.side; })) return;       /* koniec bitwy – resztę załatwi checkEnd */
    }
    /* wdarcie na pole poległego celu */
    if (def.hp <= 0 && Bt.units.includes(att) && !Bt.units.some(function(u){ return u.cell === def.cell; })){
      var c = cells[def.cell], wl = Bt.walls && Bt.walls[def.cell] && Bt.walls[def.cell].h > 0;
      if (c && c.play && c.sub.mv < 99 && !c.block && !wl){
        att.anim = {from: att.cell, t0: performance.now(), dur: 240}; att.cell = def.cell;
        blog(Bt, '🏇 ' + nmU(Bt, att) + ' wdziera się w szyk wroga!', 'win');
        Bt.ver++; bsave(Bt); fzHud(); fzRedraw();
        await bsl(260); att.anim = null;
      }
    }
  })();
}
window.cavCharge = charge;

/* ---------- grafiki kawalerii z folderu img/kawaleria/ (PNG, bez zmian w lib1) ----------
   klucz = numer cywilizacji: 0 Polanie, 1 Wikingowie, 2 Rzymianie, 3 Mongołowie, 4 Egipcjanie, 5 Inkowie.
   Gdy pliku brak lub się nie wczytał – gra rysuje stare figurki z kodu (miniCav). */
var CAV_IMG = {
  0: 'img/kawaleria/polanie.webp',
  1: 'img/kawaleria/wikingowie.webp',
  2: 'img/kawaleria/rzymianie.webp',
  3: 'img/kawaleria/mongolowie.webp',
  4: 'img/kawaleria/egipcjanie.webp',
  5: 'img/kawaleria/inkowie.webp'
};
var cavImgs = {};
function cavRedraw(){
  try { if (typeof FZ !== 'undefined' && FZ && typeof fzRedraw === 'function') fzRedraw(); } catch (e) {}
  try { if (S && S.pl && typeof draw === 'function') draw(vision(meIdx())); } catch (e) {}
}
function cavImg(ni){
  var e = cavImgs[ni];
  if (!e){
    var list = [].concat(CAV_IMG[ni] || []);
    e = cavImgs[ni] = {img: null, ok: false};
    if (!list.length) return null;
    (function tryNext(i){
      if (i >= list.length){ if (window.console) console.warn('Imperia media: brak grafiki kawalerii dla cywilizacji ' + ni); return; }
      var im = new Image();
      im.onload = function(){ e.img = im; e.ok = true; cavRedraw(); };
      im.onerror = function(){ tryNext(i + 1); };
      im.src = encodeURI(list[i]);
    })(0);
  }
  return e.ok ? e.img : null;
}
Object.keys(CAV_IMG).forEach(function(k){ cavImg(+k); });   /* wczytaj wcześniej */

var _drawArmy = window.drawArmy;
if (typeof _drawArmy === 'function'){
  window.drawArmy = function(k, x, y, col, selected, frac, nf, ni){
    if (k === 'K'){
      var im = cavImg(ni || 0);
      if (im){
        var g = cx;
        var glow = g.createRadialGradient(x, y, 2, x, y, 22); glow.addColorStop(0, col + '66'); glow.addColorStop(1, col + '00');
        g.fillStyle = glow; g.beginPath(); g.arc(x, y, 22, 0, 7); g.fill();
        if (selected){ g.strokeStyle = '#fff'; g.lineWidth = 1.8; g.beginPath(); g.ellipse(x, y + 4, 13, 8.5, 0, 0, 7); g.stroke(); }
        var maxW = (typeof FZ !== 'undefined' && FZ) ? 28 : 38, maxH = (typeof FZ !== 'undefined' && FZ) ? 18 : 24;
        var fit = Math.min(maxW / im.naturalWidth, maxH / im.naturalHeight), w = im.naturalWidth * fit, h = im.naturalHeight * fit;
        sprFrac(im, x - w / 2, y - h + 5, w, h, (nf || frac == null || frac >= .999) ? 1 : Math.max(1, Math.min(12, Math.ceil(12 * frac))) / 12);
        return;
      }
    }
    return _drawArmy.apply(this, arguments);
  };
}
})();
