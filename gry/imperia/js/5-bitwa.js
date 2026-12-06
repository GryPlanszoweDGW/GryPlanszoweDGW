/* >>>>>>>>>> imperia-battle.js <<<<<<<<<< */
/* ==========================================================
   Imperia – BITWA: epicki dźwięk i żywsza walka
   Nie zmienia imperia-lib1.js – podpina się pod sfx(), curOff(), fzDraw(), openBattleView().
   Wczytaj PO imperia-ports.js.

   DŹWIĘK (syntezowany w przeglądarce, nic się nie pobiera; wyciszany przyciskiem dźwięku):
   - uderzenie miecza/tarczy: metaliczny „brzęk” z kilku nieharmonicznych tonów + trzask, z pogłosem,
   - cios w ciało: głuchy łomot + plaśnięcie, świst strzały/zamachu: szum z przemiataniem,
   - początek bitwy: róg bojowy + werble + ryk tłumu, zwycięstwo: fanfara z cymbałami,
   - w trakcie bitwy: tło – werble, szum pola walki, odległe okrzyki i brzęki (głośniej, gdy więcej walczących).
   WALKA NA POLU: wrogie jednostki stojące obok siebie na bieżąco się biją – wypady i odskoki,
   iskry i skrzyżowane ostrza w miejscu starcia, a nad polem unoszą się iskry ogniska i czerwona poświata.
   Na początku bitwy pokazuje się napis „BITWA!”.
   Wyłączanie: window.IBATTLE_OFF = true (przed wczytaniem pliku) albo localStorage imp_battle=0.
   ========================================================== */
(function(){
'use strict';
try { if (window.IBATTLE_OFF || localStorage.getItem('imp_battle') === '0') return; } catch (e) {}

/* ---------------------------------------------------------- DŹWIĘK */
var bus = null, wet = null, nbuf = null, lastT = {}, amb = {tick: 0, bed: null, bedG: null};
function ac(){
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    if (!bus) initBus();
    return audioCtx;
  } catch (e) { return null; }
}
function initBus(){
  var A = audioCtx, comp = A.createDynamicsCompressor();
  comp.threshold.value = -16; comp.knee.value = 18; comp.ratio.value = 5; comp.attack.value = .004; comp.release.value = .22;
  var master = A.createGain(); master.gain.value = .95;
  bus = A.createGain(); bus.connect(master);
  /* pogłos: wygenerowana odpowiedź impulsowa (szum z zanikiem) */
  var len = Math.floor(A.sampleRate * 2.2), imp = A.createBuffer(2, len, A.sampleRate), c, i, d;
  for (c = 0; c < 2; c++){ d = imp.getChannelData(c); for (i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
  var cv = A.createConvolver(); cv.buffer = imp; wet = A.createGain(); wet.gain.value = .32; cv.connect(wet); wet.connect(master);
  bus._rev = cv;
  master.connect(comp); comp.connect(A.destination);
  nbuf = A.createBuffer(1, A.sampleRate * 3, A.sampleRate); d = nbuf.getChannelData(0);
  for (i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
function rr(a, b){ return a + Math.random() * (b - a); }
function out(node, rev){ node.connect(bus); if (rev){ var s = audioCtx.createGain(); s.gain.value = rev; node.connect(s); s.connect(bus._rev); } }
function noiseSrc(loop){ var n = audioCtx.createBufferSource(); n.buffer = nbuf; n.loop = !!loop; n.playbackRate.value = rr(.85, 1.15); return n; }
function env(g, t, a, peak, dec, tail){
  g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(.0002, peak), t + a);
  g.gain.exponentialRampToValueAtTime(.0001, t + a + dec + (tail || 0));
}
function nburst(t, dur, ftype, f, q, peak, rev, f2){
  var n = noiseSrc(), fl = audioCtx.createBiquadFilter(), g = audioCtx.createGain();
  fl.type = ftype; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur); fl.Q.value = q || 1;
  env(g, t, .004, peak, dur); n.connect(fl); fl.connect(g); out(g, rev); n.start(t, rr(0, 2)); n.stop(t + dur + .08);
}
function tonePart(t, type, f, f2, peak, att, dec, rev, lp){
  var o = audioCtx.createOscillator(), g = audioCtx.createGain(), node = g;
  o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + att + dec);
  env(g, t, att, peak, dec);
  if (lp){ var fl = audioCtx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp; o.connect(fl); fl.connect(g); } else o.connect(g);
  out(node, rev); o.start(t); o.stop(t + att + dec + .1);
}

function clang(v, far){
  /* stal o stal: ostre uderzenie + krótki, szybko gasnący dzwon + zgrzyt ostrzy */
  var t = audioCtx.currentTime, f = rr(1500, 2600), R = [1, 2.32, 3.87, 5.6], P = [.5, .4, .25, .15], D = [.16, .12, .09, .06];
  v = (v == null ? 1 : v) * (far ? .45 : 1);
  for (var i = 0; i < 4; i++) tonePart(t, 'sine', f * R[i] * rr(.99, 1.01), 0, .12 * P[i] * v, .001, D[i] * rr(.8, 1.2), far ? .5 : .2, far ? 3000 : 0);
  nburst(t, .012, 'highpass', 3500, .7, .28 * v, .1);
  nburst(t, .05, 'bandpass', rr(2800, 5200), 2, .07 * v, .15, 1800);
  nburst(t + .002, .03, 'bandpass', 900, 1, .12 * v, .1);
}
function thud(v){
  /* cios w pancerz / ciało: głuche uderzenie + trzask skóry i blachy */
  var t = audioCtx.currentTime; v = v == null ? 1 : v;
  tonePart(t, 'sine', rr(95, 125), 42, .5 * v, .003, .14, .08);
  nburst(t, .07, 'lowpass', 420, .8, .34 * v, .08);
  nburst(t, .025, 'bandpass', rr(1100, 1700), 1.4, .2 * v, .08);
  nburst(t + .01, .05, 'bandpass', rr(200, 320), 1, .18 * v, .05);
}
function swish(v){
  var t = audioCtx.currentTime, up = Math.random() < .5; v = v == null ? 1 : v;
  nburst(t, .17, 'bandpass', up ? 500 : 2800, 1.1, .13 * v, .15, up ? 2800 : 600);
}
function boom(v, f){
  var t = audioCtx.currentTime; v = v == null ? 1 : v; f = f || 82;
  tonePart(t, 'sine', f, f * .42, .6 * v, .006, .42, .5);
  nburst(t, .14, 'lowpass', 260, .7, .3 * v, .35);
}
function horn(t0, v){
  var A = audioCtx; v = v == null ? 1 : v;
  [[98, -6], [98, 7], [147, 3], [196, -4]].forEach(function(p, k){
    var o = A.createOscillator(), g = A.createGain(), fl = A.createBiquadFilter(), t = t0 + k * .015;
    o.type = 'sawtooth'; o.frequency.setValueAtTime(p[0] * .96, t); o.frequency.linearRampToValueAtTime(p[0], t + .5); o.detune.value = p[1];
    fl.type = 'lowpass'; fl.frequency.setValueAtTime(380, t); fl.frequency.linearRampToValueAtTime(1500, t + .7); fl.frequency.linearRampToValueAtTime(700, t + 2.1);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.05 * v * (k > 2 ? .5 : 1), t + .45); g.gain.setValueAtTime(.05 * v * (k > 2 ? .5 : 1), t + 1.3); g.gain.exponentialRampToValueAtTime(.0001, t + 2.4);
    o.connect(fl); fl.connect(g); out(g, .5); o.start(t); o.stop(t + 2.5);
  });
}
function roar(t0, dur, v){
  var A = audioCtx, n = noiseSrc(true), f1 = A.createBiquadFilter(), f2 = A.createBiquadFilter(), g = A.createGain();
  f1.type = 'bandpass'; f1.frequency.value = 520; f1.Q.value = .7; f2.type = 'bandpass'; f2.frequency.value = 1250; f2.Q.value = 1.2;
  g.gain.setValueAtTime(.0001, t0); g.gain.linearRampToValueAtTime(.11 * v, t0 + dur * .35); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
  n.connect(f1); f1.connect(f2); f2.connect(g); out(g, .4); n.start(t0, rr(0, 2)); n.stop(t0 + dur + .1);
}
function shout(far){
  var t = audioCtx.currentTime, A = audioCtx, n = noiseSrc(), a = A.createBiquadFilter(), b = A.createBiquadFilter(), g = A.createGain(), dur = rr(.3, .6), f = rr(500, 800);
  a.type = 'bandpass'; a.frequency.setValueAtTime(f, t); a.frequency.linearRampToValueAtTime(f * .8, t + dur); a.Q.value = 5; b.type = 'bandpass'; b.frequency.value = f * 2.1; b.Q.value = 4;
  env(g, t, .05, far ? .035 : .06, dur); n.connect(a); a.connect(b); b.connect(g); out(g, .7); n.start(t, rr(0, 2)); n.stop(t + dur + .2);
}
function fanfare(){
  var t = audioCtx.currentTime, N = [262, 330, 392, 523], i;
  for (i = 0; i < 4; i++) tonePart(t + i * .17, 'sawtooth', N[i], 0, .09, .02, .5, .55, 2300);
  [262, 330, 392, 523, 659].forEach(function(f){ tonePart(t + .72, 'sawtooth', f, 0, .06, .04, 1.4, .6, 2000); });
  boom(.9, 70); nburst(t + .72, 1.4, 'highpass', 6000, .5, .06, .5);
}

var SND = {
  /* uderzenie: jeden prosty, krótki „tok” (dawny brzęk/łomot/świst wyłączone) */
  clang: function(){ var t = audioCtx.currentTime; tonePart(t, 'triangle', 330, 190, .14, .002, .07, 0, 1800); },
  thud: function(){},
  swish: function(){},
  /* start bitwy: prosty, krótki dwutonowy sygnał (dawny róg/ryk/brzęk wyłączony) */
  fight: function(){
    var t = audioCtx.currentTime;
    tonePart(t, 'triangle', 262, 0, .12, .004, .12, 0, 1600);
    tonePart(t + .13, 'triangle', 392, 0, .12, .004, .16, 0, 1600);
  },
  win: function(){}   /* fanfara po wygranej wyłączona */
};
var MINGAP = {clang: 35, thud: 35, swish: 40, fight: 1800, win: 900};
var _sfx = window.sfx;
window.sfx = function(kind){
  if (quiet) return;
  if (kind === 'win' || kind === 'thud' || kind === 'swish') return;   /* wyciszone na stałe */
  var fn = SND[kind];
  if (!fn || !soundOn) return _sfx.apply(this, arguments);
  var t = performance.now(); if (t - (lastT[kind] || 0) < (MINGAP[kind] || 0)) return; lastT[kind] = t;
  try { if (ac()) fn(); } catch (e) { return _sfx.apply(this, arguments); }
};

/* tło bitwy: werble, szum pola walki, odległe okrzyki i brzęki */
function engaged(){ return (FZ && FZ._eng && FZ._eng.pairs.length) || 0; }
function bedStop(){
  if (!amb.bed) return;
  try { amb.bedG.gain.cancelScheduledValues(audioCtx.currentTime); amb.bedG.gain.setTargetAtTime(.0001, audioCtx.currentTime, .4); var b = amb.bed; setTimeout(function(){ try { b.stop(); } catch (e) {} }, 1800); } catch (e) {}
  amb.bed = amb.bedG = null;
}
setInterval(function(){
  var B = (typeof FZ !== 'undefined' && FZ) ? FZ.battle : null;
  bedStop(); return;   /* tło dźwiękowe bitwy wyłączone */
  if (!ac()) return;
  var inten = Math.min(1, .25 + engaged() / 7), t = audioCtx.currentTime;
  if (!amb.bed){
    var n = noiseSrc(true), f = audioCtx.createBiquadFilter(), g = audioCtx.createGain();
    f.type = 'bandpass'; f.frequency.value = 430; f.Q.value = .6; g.gain.value = .0001; n.connect(f); f.connect(g); out(g, .3); n.start(); amb.bed = n; amb.bedG = g;
  }
  amb.bedG.gain.setTargetAtTime(.012 + .03 * inten, t, .6);
  amb.tick++;
  var m = amb.tick % 6;
  if (m === 0) boom(.2 + .12 * inten, 76);
  else if (m === 1) boom(.12 + .1 * inten, 66);
  if (Math.random() < .28 * inten) clang(.5 + .3 * Math.random(), true);
  if (Math.random() < .13 * inten) shout(true);
}, 480);

/* ---------------------------------------------------------- WALKA NA POLU */
function hash(n){ var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
var lastDraw = 0, inDraw = false;

/* pary wrogich jednostek stojących obok siebie (liczone raz na klatkę) */
var CLASH_FX = false;
function prepare(){
  /* ścieranie się sąsiednich jednostek (wypady, odskoki, iskry) – WYŁĄCZONE.
     Żeby przywrócić, ustaw CLASH_FX = true. */
  if (!CLASH_FX){ if (FZ) FZ._eng = null; return; }
  var B = FZ && FZ.battle;
  if (!B || B.phase !== 'play'){ if (FZ) FZ._eng = null; return; }
  var cells = FZ.cells, now = performance.now(), U = (typeof vUn === 'function') ? vUn(B) : B.units, m = {}, pairs = [], i, j, a, b, ca, cb, dx, dy, L, S0 = [], S1 = [];
  for (i = 0; i < U.length; i++){
    a = U[i]; if (!(a.hp > 0) || (a.anim && now - a.anim.t0 < a.anim.dur)) continue;
    (a.side === U[0].side ? S0 : S1).push(a);
  }
  for (i = 0; i < S0.length && pairs.length < 16; i++){
    a = S0[i]; ca = cells[a.cell]; if (!ca) continue;
    for (j = 0; j < S1.length; j++){
      b = S1[j]; cb = cells[b.cell]; if (!cb || hd(ca, cb) !== 1) continue;
      pairs.push([a, b]);
      dx = cb.ux - ca.ux; dy = cb.uy - ca.uy; L = Math.hypot(dx, dy) || 1;
      if (!m[a.id]) m[a.id] = {x: dx / L, y: dy / L};
      if (!m[b.id]) m[b.id] = {x: -dx / L, y: -dy / L};
    }
  }
  FZ._eng = {m: m, pairs: pairs};
}
/* wypady i odskoki walczących jednostek – tylko gdy nie trwa właśnie animacja ataku */
var _curOff = window.curOff;
window.curOff = function(id, now){
  var o = _curOff.apply(this, arguments), e;
  if (!FZ || !FZ._eng) return o;
  e = FZ._eng.m[id]; if (!e) return o;
  var ao = FZ.off && FZ.off[id], ramp = 1;
  if (ao){ if (now - ao.t0 < ao.dur) return o; ramp = Math.min(1, (now - ao.t0 - ao.dur) / 380); }
  var s = FZ.s, ph = now / (560 + (id * 53) % 420) * 6.2832 + id * 1.7, k = Math.pow(Math.max(0, Math.sin(ph)), 2), side = Math.sin(ph * 2.3) * .045;
  var f = (.26 * k - .04) * s * ramp, w = side * s * ramp + (k > .7 ? Math.sin(now * .09 + id) * .02 * s * ramp : 0);
  return [o[0] + e.x * f - e.y * w, o[1] + e.y * f + e.x * w];
};

function sparks(g, x, y, s, k, seed){
  var i, a, r, px, py, L = s * .6, a0 = -.7 + (hash(seed) - .5) * .5;
  g.save(); g.lineCap = 'round';
  /* błysk w punkcie zetknięcia */
  g.globalAlpha = k * .55; g.fillStyle = '#fff2c0'; g.beginPath(); g.arc(x, y, s * (.2 + (1 - k) * .35), 0, 7); g.fill();
  /* skrzyżowane ostrza */
  g.globalAlpha = Math.min(1, k * 1.3); g.strokeStyle = '#f2f8ff'; g.lineWidth = Math.max(1.2, s * .09);
  g.beginPath();
  for (i = 0; i < 2; i++){ a = a0 + (i ? 1.45 : 0); g.moveTo(x - Math.cos(a) * L, y - Math.sin(a) * L); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); }
  g.stroke();
  /* iskry */
  g.strokeStyle = '#ffd27a'; g.lineWidth = Math.max(1, s * .05); g.globalAlpha = k * .9; g.beginPath();
  for (i = 0; i < 6; i++){
    a = hash(seed * 7 + i) * 6.283; r = s * (.22 + (1 - k) * (.45 + hash(seed + i * 3) * .6));
    px = x + Math.cos(a) * r; py = y + Math.sin(a) * r * .8 + (1 - k) * (1 - k) * s * .25;
    g.moveTo(px, py); g.lineTo(px - Math.cos(a) * s * .15, py - Math.sin(a) * s * .12);
  }
  g.stroke();
  g.restore();
}
function overlay(){
  var B = FZ && FZ.battle; if (!B || !FZ.bg || !FZ.Wd) return;
  var g = fzc.getContext('2d'), now = performance.now(), s = FZ.s, Wd = FZ.Wd, Ht = FZ.Ht, dpr = FZ.dpr, eng = FZ._eng, i;
  g.save(); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  try {
    if (B.phase === 'play' || B.phase === 'deploy'){
      /* czerwona poświata na brzegach – mocniejsza, gdy trwa walka wręcz */
      var n = eng ? eng.pairs.length : 0, ia = .05 + Math.min(.12, n * .025);
      var vg = g.createRadialGradient(Wd / 2, Ht / 2, Math.min(Wd, Ht) * .38, Wd / 2, Ht / 2, Math.hypot(Wd, Ht) * .55);
      vg.addColorStop(0, 'rgba(120,12,0,0)'); vg.addColorStop(1, 'rgba(120,12,0,' + ia.toFixed(3) + ')'); g.fillStyle = vg; g.fillRect(0, 0, Wd, Ht);
      g.globalAlpha = 1;
    }
    if (B.phase === 'play' && eng){
      var ck = FZ._ck = FZ._ck || {};
      eng.pairs.forEach(function(p){
        var a = p[0], b = p[1], key = a.id + '|' + b.id, T = 620 + Math.floor(hash(a.id * 31 + b.id) * 560), off = Math.floor(hash(a.id + b.id * 17) * T);
        var idx = Math.floor((now + off) / T), ph = ((now + off) % T) / T;
        if (ck[key] !== idx){
          ck[key] = idx;
          /* losowe brzęki w tle wyłączone */
        }
        if (ph < .24){
          var pa = upos(a, now), pb = upos(b, now);
          sparks(g, (pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2 - s * .15, s, 1 - ph / .24, idx * 13 + a.id);
        }
      });
    }
    /* napis na początku bitwy */
    if (FZ.banner){
      var t = (now - FZ.banner.t0) / 2200;
      if (t >= 1) FZ.banner = null;
      else {
        var al = t < .15 ? t / .15 : (t > .7 ? (1 - t) / .3 : 1), sc = 1.25 - .25 * Math.min(1, t * 4), fs = Math.round(Math.min(Wd * .11, 86) * sc);
        g.globalAlpha = al * .9; g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, Ht * .38, Wd, fs * 1.5);
        g.globalAlpha = al; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 ' + fs + 'px Fredoka,Trebuchet MS,system-ui,sans-serif';
        g.lineWidth = fs * .12; g.strokeStyle = '#6b1d10'; g.strokeText(FZ.banner.txt, Wd / 2, Ht * .38 + fs * .75);
        g.shadowColor = '#000'; g.shadowBlur = 14; g.fillStyle = '#ffdc7a'; g.fillText(FZ.banner.txt, Wd / 2, Ht * .38 + fs * .75);
      }
    }
  } finally { g.restore(); }
}

var _fzDraw = window.fzDraw;
window.fzDraw = function(){
  if (inDraw) return _fzDraw.apply(this, arguments);
  inDraw = true; lastDraw = performance.now();
  try { try { prepare(); } catch (e) {} var r = _fzDraw.apply(this, arguments); try { overlay(); } catch (e) { if (window.console) console.warn('Imperia bitwa:', e); } return r; }
  finally { inDraw = false; }
};
/* pętla animacji – utrzymuje płynne odświeżanie widoku bitwy (oryginalna odświeża tylko podczas ataków) */
var lastLoop = 0;
(function loop(ts){
  requestAnimationFrame(loop);
  var B = (typeof FZ !== 'undefined' && FZ) ? FZ.battle : null;
  if (!B || !FZ.bg || document.hidden) return;
  var eng = FZ._eng, fight = B.phase === 'play' && eng && eng.pairs.length;
  if (!FZ.banner && !fight) return;
  if (typeof fzAnim !== 'undefined' && fzAnim) return;   /* oryginalna pętla właśnie rysuje */
  var low = false, mob = false;
  try { var f = JSON.parse(localStorage.getItem('imp_fx2') || 'null'); low = !!(f && (f.q === 'low' || f.anim === false)); } catch (e) {}
  try { mob = matchMedia('(pointer:coarse)').matches; } catch (e) {}
  var now = ts || performance.now(), gap = low ? 70 : (mob ? 42 : 28);
  if (now - lastLoop < gap) return; lastLoop = now;
  try { window.fzDraw(); } catch (e) {}
})();

var _open = window.openBattleView;
window.openBattleView = function(B){
  var r = _open.apply(this, arguments);
  try { if (FZ && FZ.battle) FZ.banner = {t0: performance.now(), txt: '⚔ BITWA! ⚔'}; } catch (e) {}
  return r;
};
window.IBATTLE = {clang: function(){ if (ac()) clang(1); }, horn: function(){ if (ac()) horn(audioCtx.currentTime, 1); }};
})();
;
/* >>>>>>>>>> imperia-siege.js <<<<<<<<<< */
/* ==========================================================
   Imperia – oblężenia, czytelność jednostek, menu formacji, limit czasu tury
   Wczytaj PO imperia-battle.js. Wymaga imperia-lib1.js w wersji z wsią na poz. 1 (v27+).

   1) MIASTO poz. 1 = WIEŚ (bez murów) – tu rysujemy ją na mapie (domki, zagrody, flaga).
      Mury pojawiają się dopiero po ulepszeniu do poz. 2 (logika pola bitwy jest w imperia-lib1.js).
   2) MURY NIE SĄ PRZEJEZDNE DLA ATAKUJĄCYCH: mur, brama, wieża narożna i palisada mają punkty
      wytrzymałości i trzeba je zburzyć jak jednostkę (zaznacz jednostkę przy murze i kliknij mur).
      Łucznicy zadają murom połowę obrażeń. Obrońcy mogą stać na murach. AI też burzy mury.
   3) CZYTELNOŚĆ: każda jednostka ma plakietkę z rolą (⚔ Wojownik / 🏹 Łucznik …) i napis TWÓJ / WRÓG,
      a w panelu bitwy jest legenda.
   4) MENU FORMACJI: przycisk „⚜ Formacje” w bitwie – opis, schemat ustawienia i liczba aktywnych formacji.
   5) WYDAJNOŚĆ: cache formacji (mniej obliczeń w każdej klatce bitwy).
   ========================================================== */
(function(){
'use strict';

/* ---------------------------------------------------------- 1) WIEŚ NA MAPIE */
var _gfxCastle = window.gfxCastle;
function village(g, x, y, col, sel){
  g.save(); g.translate(x, y + 2); g.scale(.86, .86);
  gEll(g, 0, 10, 20, 5.5, 'rgba(0,0,0,.34)');
  gEll(g, 0, 9, 18, 4.6, 'rgba(120,150,70,.55)');
  /* płotek zagrody */
  g.strokeStyle = '#7a5a32'; g.lineWidth = 1; g.beginPath();
  g.moveTo(-16, 8); g.lineTo(16, 8);
  for (var i = -16; i <= 16; i += 4){ g.moveTo(i, 5.5); g.lineTo(i, 8.5); }
  g.stroke();
  /* chatki */
  var hs = [[-9, 2, .7], [9, 3, .66], [0, -6, .8]];
  hs.forEach(function(h){ g.save(); g.translate(h[0], h[1]); g.scale(h[2], h[2]); gfxHouse(g, 0, 0, '#b7a27a', false); g.restore(); });
  /* drzewka */
  [[-15, 0], [15, 0]].forEach(function(t){
    g.fillStyle = '#5b4326'; g.fillRect(t[0] - .8, t[1] + 1, 1.6, 4);
    g.fillStyle = '#4f7a3a'; g.beginPath(); g.moveTo(t[0], t[1] - 8); g.lineTo(t[0] - 4, t[1] + 2); g.lineTo(t[0] + 4, t[1] + 2); g.closePath(); g.fill();
  });
  /* flaga właściciela */
  g.strokeStyle = '#3d3226'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -12); g.lineTo(0, -24); g.stroke();
  g.fillStyle = col; g.beginPath(); g.moveTo(0, -24); g.lineTo(8, -21.5); g.lineTo(0, -19); g.closePath(); g.fill();
  if (sel){ g.strokeStyle = '#fff'; g.lineWidth = 2.6; gHexPath(g, (R - 1) / .86); g.stroke(); }
  g.restore();
}
if (typeof _gfxCastle === 'function'){
  window.gfxCastle = function(g, x, y, col, lv, sel){
    if ((lv || 1) >= 2) return _gfxCastle.apply(this, arguments);
    return village(g, x, y, col, sel);
  };
}

/* ---------------------------------------------------------- 2) MURY DO ZBURZENIA */
var WALLK = {mur: 1, brama: 1, wieza: 1, palisada: 1};
var WNAME = {mur: 'Mur', brama: 'Brama', wieza: 'Wieża muru', palisada: 'Palisada'};
function cityOf(Bt){ return S.cities.find(function(c){ return c.q == Bt.q && c.r == Bt.r; }); }
function cityLv(Bt){ var c = S.cities.find(function(c){ return c.q == Bt.q && c.r == Bt.r; }); return c ? (c.lv || 1) : 1; }
var WALL_HP_MUL = 2;   /* mnożnik wytrzymałości murów: 1 = ok. 3–5 uderzeń wojownika na odcinek, 2 = ok. 7–10 */
function wallHp(k, lv){ var b = Math.max(0, lv - 2), v = k === 'mur' ? 16 + 8 * b : k === 'wieza' ? 22 + 8 * b : k === 'brama' ? 10 + 6 * b : 7; return Math.round(v * DMG_SCALE * WALL_HP_MUL); }   /* DMG_SCALE – skala jak obrażenia jednostek */
/* mury burzą tylko jednostki walczące wręcz (wojownicy) – pozostałe jednostki nie mogą ich atakować */
function wallBreaker(u){ return !!u && u.k === 'W'; }
function alive(Bt, ci){ var w = Bt && Bt.walls && Bt.walls[ci]; return !!(w && w.h > 0); }
function wallIds(Bt){ return Bt && Bt.walls ? Object.keys(Bt.walls).map(Number).filter(function(ci){ return Bt.walls[ci].h > 0; }) : []; }

function setupWalls(Bt, cells){
  if (!Bt || Bt.walls) return;
  Bt.walls = {};
  var lv = cityLv(Bt), wb = (cityOf(Bt) || {}).wb || {};   /* wb – mury zburzone w poprzednich bitwach (czekają na odbudowę) */
  cells.forEach(function(c){
    if (c.a == 0 && c.b == 0) return;                         /* środek (cytadela / wieża / dwór) nie jest murem */
    if (c.play && c.sub && c.sub.st && WALLK[c.sub.k]){ var m = wallHp(c.sub.k, lv); Bt.walls[c.i] = {h: wb[c.i] ? 0 : m, m: m, k: c.sub.k}; }
  });
}
/* zburzone mury → gruz w kratce (i przebudowa tła) */
function applyRubble(Bt){
  if (!Bt || !Bt.walls || !FZ || !FZ.cells) return false;
  var ch = false;
  Object.keys(Bt.walls).forEach(function(ci){
    var w = Bt.walls[ci], c = FZ.cells[ci];
    if (w.h <= 0 && c && c.sub !== ST_RUBBLE){ c.sub = ST_RUBBLE; ch = true; }
  });
  return ch;
}
function rebuild(){ try { window.buildBg(); } catch (e) {} try { fzRedraw(); } catch (e) {} }

/* plan bitwy: atakujący nie stoją na murach */
var _initBattle = window.initBattle;
window.initBattle = function(atkP, A0, D0, q, r){
  var Bt = _initBattle.apply(this, arguments);
  try {
    var ty = tt(q, r), i0 = r * S.w + q, cells = makeCells(q, r, ty);
    applyStructs(cells, {city: S.cities.find(function(c){ return c.q == q && c.r == r; }), house: (S.hs || []).includes(i0), tower: (S.tw || []).includes(i0), q: q, r: r});
    setupWalls(Bt, cells);
    /* atakujący ZAWSZE startują na samym krańcu planszy (po swojej stronie) – przy mieście, wsi, domku i wieży;
       przy oblężeniu dodatkowo poza strefą murów, więc muszą dojść */
    var mid = cells.find(function(c){ return c.a == 0 && c.b == 0; }), nmax = 0;
    Object.keys(Bt.walls || {}).forEach(function(ci){ nmax = Math.max(nmax, hd(cells[ci], mid)); });
    var dv = Bt.dv || [-1, 0], ax = -dv[0] * (BR - 1), ay = -dv[1] * (BR - 1);
    var out = cells.filter(function(c){ return c.play && c.sub.mv < 99 && !c.block && (nmax <= 0 || hd(c, mid) > nmax); })
      .sort(function(p, q){ return Math.hypot(p.ux - ax, p.uy - ay) - Math.hypot(q.ux - ax, q.uy - ay); });
    var occ = {}; Bt.units.forEach(function(u){ if (u.side !== 0) occ[u.cell] = 1; });
    Bt.units.filter(function(u){ return u.side === 0; }).forEach(function(u){
      var c = out.find(function(c){ return !occ[c.i]; });
      if (c){ occ[c.i] = 1; u.cell = c.i; u.c0 = c.i; }
    });
  } catch (e) { if (window.console) console.warn('Imperia siege init:', e); }
  return Bt;
};

var _openBV = window.openBattleView;
window.openBattleView = function(B){
  var r = _openBV.apply(this, arguments);
  try {
    var Bt = FZ && FZ.battle;
    if (Bt){ if (!Bt.walls) setupWalls(Bt, FZ.cells); if (applyRubble(Bt)) rebuild(); fzHud(); }
  } catch (e) {}
  return r;
};


/* ---------------------------------------------------------- ODBUDOWA MURÓW
   Mury zburzone w bitwie zostają zburzone: zapisujemy je w mieście (city.wb = {kratka: rodzaj}).
   Kolejna bitwa zaczyna się z gruzami w tych miejscach, dopóki właściciel nie odbuduje murów za złoto. */
var WALL_REBUILD = {mur: 15, brama: 25, wieza: 35, palisada: 8};   /* koszt odcinka (złoto) – mnożony przez poziom miasta */
function wallRepairCost(c){
  var lv = (c && c.lv) || 1, mul = lv >= 3 ? 2 : 1, t = 0;
  Object.keys((c && c.wb) || {}).forEach(function(ci){ t += (WALL_REBUILD[c.wb[ci]] || 3) * mul; });
  return t;
}
function wallBrokenCount(c){ return Object.keys((c && c.wb) || {}).length; }
var _finWallsB = window.finishBattle;
window.finishBattle = function(){
  try {
    var Bt = FZ && FZ.battle;
    if (Bt && Bt.phase === 'over' && !Bt.fin && Bt.walls){
      var c = cityOf(Bt);
      if (c){
        c.wb = c.wb || {};
        Object.keys(Bt.walls).forEach(function(ci){ if (Bt.walls[ci].h <= 0) c.wb[ci] = Bt.walls[ci].k; });
        if (!wallBrokenCount(c)) delete c.wb;
      }
    }
  } catch (e) { if (window.console) console.warn('Imperia walls save:', e); }
  return _finWallsB.apply(this, arguments);
};
function rebuildWalls(c, silent){
  if (!c || !wallBrokenCount(c)) return false;
  var p = S.pl[c.o], cost = wallRepairCost(c);
  if (S.bt && S.bt.q == c.q && S.bt.r == c.r){ if (!silent){ msg = 'Trwa bitwa o to miasto – nie można teraz odbudować murów.'; render(); } return false; }
  if ((p.g || 0) < cost){ if (!silent){ msg = 'Za mało złota na odbudowę murów (' + cost + ').'; render(); } return false; }
  p.g -= cost; delete c.wb;
  if (!silent){ try { sfx('build'); } catch (e) {} msg = 'Mury miasta ' + (c.nm || '') + ' odbudowane za ' + cost + ' złota.'; save(); render(); }
  return true;
}
window.rebuildCityWalls = function(){
  if (!mineTurn() || !sel || sel.k != 'c') return;
  var c = S.cities[sel.i]; if (!c || c.o != S.turn) return;
  rebuildWalls(c, false);
};
/* AI odbudowuje mury, gdy stać je na to (z zapasem złota na wojsko) */
var _runAIWalls = window.runAI;
window.runAI = function(){
  try { S.cities.forEach(function(c){ if (c.o == S.turn && S.pl[c.o].ai && wallBrokenCount(c) && (S.pl[c.o].g || 0) >= wallRepairCost(c) + 40) rebuildWalls(c, true); }); } catch (e) {}
  return _runAIWalls.apply(this, arguments);
};


/* zburzone wcześniej mury są gruzem wszędzie: w widoku pola i na początku kolejnej bitwy */
var _applyStructsWb = window.applyStructs;
window.applyStructs = function(cells, o){
  var r = _applyStructsWb.apply(this, arguments);
  try {
    var wb = o && o.city && o.city.wb;
    if (wb) Object.keys(wb).forEach(function(ci){ var c = cells[ci]; if (c && c.play){ if (!c.sub0) c.sub0 = c.sub; c.sub = ST_RUBBLE; } });
  } catch (e) {}
  return r;
};
/* naprawa jednego odcinka: wejdź w pole miasta i kliknij gruz po zburzonym murze */
function wallSegCost(c, ci){ return (WALL_REBUILD[(c.wb || {})[ci]] || 3) * ((c.lv || 1) >= 3 ? 2 : 1); }
function repairSeg(ci){
  var c = FZ && FZ.city; if (!c || !c.wb || !c.wb[ci]) return;
  var p = S.pl[c.o], cost = wallSegCost(c, ci);
  if (S.bt && S.bt.q == c.q && S.bt.r == c.r){ msg = 'Trwa bitwa o to miasto.'; return; }
  if ((p.g || 0) < cost){ msg = 'Za mało złota na odbudowę (' + cost + ').'; render(); return; }
  var kind = c.wb[ci]; p.g -= cost; delete c.wb[ci]; if (!wallBrokenCount(c)) delete c.wb;
  try { sfx('build'); } catch (e) {}
  msg = 'Odbudowano ' + (WNAME[kind] || 'odcinek muru').toLowerCase() + ' za ' + cost + ' złota.';
  save(); render(); if (FZ) fzFull();
}
(function(){
  var pn = document.createElement('div');
  pn.id = 'fzrep'; pn.style.cssText = 'position:absolute;z-index:30;display:none;background:rgba(30,26,20,.94);border:1px solid #c9a35a;border-radius:8px;padding:8px 10px;color:#f3e6c8;font-size:13px;box-shadow:0 4px 14px rgba(0,0,0,.5)';
  fzw.appendChild(pn);
  var hide = function(){ pn.style.display = 'none'; };
  fzw.querySelector('#fzback').addEventListener('click', hide);
  fzc.addEventListener('mousemove', function(e){
    try {
      if (!FZ || FZ.battle || !FZ.city || !FZ.city.wb) return;
      var ci = fzCellAt(e); if (ci < 0 || !FZ.city.wb[ci]) return;
      fzhint.innerHTML += '<br>🧱 Zburzony odcinek muru – kliknij, by odbudować (' + wallSegCost(FZ.city, ci) + ' zł)'; fzhint.style.display = 'block';
    } catch (er) {}
  });
  function fzCellAt(e){
    var b = fzc.getBoundingClientRect(), px = e.clientX - b.left, py = e.clientY - b.top, bi = -1, bd = 1e9;
    FZ.cells.forEach(function(c, i){ var d = Math.pow(FZ.ccx + c.ux * FZ.s - px, 2) + Math.pow(FZ.ccy + c.uy * FZ.s - py, 2); if (d < bd){ bd = d; bi = i; } });
    return inHex(px - FZ.ccx, py - FZ.ccy, FZ.Rb) ? bi : -1;
  }
  fzc.addEventListener('click', function(e){
    hide();
    try {
      if (!FZ || FZ.battle || fzJust || !FZ.city || !FZ.city.wb) return;
      var c = FZ.city, ci = fzCellAt(e);
      if (ci < 0 || !c.wb[ci]) return;
      var mine = c.o == meIdx() && mineTurn(), cost = wallSegCost(c, ci), g = (S.pl[c.o].g || 0);
      var b = fzw.getBoundingClientRect();
      pn.innerHTML = '<b>🧱 ' + (WNAME[c.wb[ci]] || 'Mur') + ' – zburzony</b><br>' + (mine
        ? '<button class="p" id="fzrepb" ' + (g >= cost ? '' : 'disabled') + ' style="margin-top:6px">Odbuduj – ' + cost + ' <i class="coin"></i></button>' + (g >= cost ? '' : '<br><small>Za mało złota</small>')
        : '<small>Odbudować może tylko właściciel miasta w swojej turze.</small>');
      pn.style.left = Math.max(6, Math.min(b.width - 190, e.clientX - b.left + 10)) + 'px';
      pn.style.top = Math.max(6, Math.min(b.height - 90, e.clientY - b.top + 10)) + 'px';
      pn.style.display = 'block';
      var bt = pn.querySelector('#fzrepb'); if (bt) bt.onclick = function(ev){ ev.stopPropagation(); hide(); repairSeg(ci); };
    } catch (er) { if (window.console) console.warn('Imperia repair:', er); }
  });
})();

/* atakujący nie wchodzą na nieruszone mury (obrońcy – tak) */
var _getReach = window.getReach;
window.getReach = function(Bt, u){
  var ids = u.side === 0 ? wallIds(Bt) : [];
  if (!ids.length) return _getReach.apply(this, arguments);
  var saved = [];
  ids.forEach(function(ci){ var c = FZ.cells[ci]; if (c && !c.block){ c.block = true; saved.push(c); } });
  try { return _getReach.apply(this, arguments); }
  finally { saved.forEach(function(c){ c.block = false; }); }
};

async function wallAttack(Bt, att, ci){
  if (!wallBreaker(att)) return;
  var w = Bt.walls[ci], A = ustat(Bt, att), cells = FZ.cells, live = function(){ return FZ && FZ.battle === Bt; };
  var def = {id: -1000 - ci, cell: ci, side: 1, k: 'W', hp: 1};
  var melee = att.k !== 'A' && A.rng <= 1, nm = WNAME[w.k] || 'Mur';
  if (att.k === 'A'){ (Bt.pr = Bt.pr || []).push({a: att.cell, b: ci, t0: performance.now()}); fzRedraw(); await bsl(520); if (!live()) return; }
  else if (melee){ try { fzWindup(att, def, false); } catch (e) {} }
  /* w mury się nie pudłuje – zawsze trafienie, losuje się tylko obrażenia */
  var crit = false, fumb = false, hit = true;
  try {
    if (melee) await fzStrike(att, def, hit, crit, fumb); else if (hit) fzImpact(att, def, {crit: crit, melee: false}); else fzShieldFx(att, def);
  } catch (e) {}
  if (!live()) return;
  var line = BU[att.k].n + ' → ' + nm.toLowerCase(), dmg = 0, now = performance.now();
  if (hit){
    var d = await rollDie(A.die, 'Obrażenia'); if (!live()) return;
    dmg = (d + A.db) * (crit ? 2 : 1);
    if (att.k !== 'W') dmg = Math.max(1, Math.ceil(dmg / 2));       /* strzały i drobne ostrza słabo biorą mury */
    w.h = Math.max(0, w.h - dmg);
    line += ' → ' + (crit ? 'KRYTYK! ' : '') + dmg + ' obr. (' + w.h + '/' + w.m + ')';
    Bt.fl.push({ci: ci, text: '−' + dmg, col: crit ? '#ffd34d' : '#ffb86b', big: crit, t0: now});
  } else { line += fumb ? ' → pudło (1)' : ' → pudło'; Bt.fl.push({ci: ci, text: 'pudło', col: '#cfd8e3', t0: now}); }
  blog(Bt, line, hit ? (crit ? 'crit' : 'hit') : 'miss');
  if (w.h <= 0){
    try {
      var P = [FZ.ccx + cells[ci].ux * FZ.s, FZ.ccy + cells[ci].uy * FZ.s];
      fzShards(P[0], P[1], 16, ['#a2a8ac', '#7f8589', '#d9dee2']); fzDust(P[0], P[1] + FZ.s * .3, 12, '#bfb08a', .6, 1.4);
      fzFx({k: 'shock', x: P[0], y: P[1], col: '#d9dee2', big: true, dur: 560}); fzShake(10, 420); sfx('thud');
    } catch (e) {}
    blog(Bt, '💥 ' + nm + ' zburzony – droga wolna!', 'win');
    applyRubble(Bt); rebuild();
  }
  att.attacked = true; att.mvLeft = 0; Bt.ver++;
  /* zdarzenie ataku na mur – dzięki temu drugi gracz online zobaczy animację (wc = kratka muru) */
  Bt.ev = {n: ((Bt.ev && Bt.ev.n) || 0) + 1, a: att.id, d: -1000 - ci, wc: ci, m: melee ? 1 : 0, r: att.k === 'A' ? 1 : 0, h: 1, c: 0, f: 0, x: dmg, k: 0, dead: w.h <= 0 ? 1 : 0, nat: 0};
  Bt.evn = Bt.ev.n;
  bsave(Bt); fzHud(); fzRedraw();
}

var _battleClick = window.battleClick;
window.battleClick = async function(px, py){
  var Bt = FZ && FZ.battle;
  try {
    if (Bt && Bt.phase === 'play' && !Bt.busy && canAct(Bt) && Bt.turnSide === 0 && wallIds(Bt).length){
      var cells = FZ.cells, s = FZ.s, ccx = FZ.ccx, ccy = FZ.ccy, bi = -1, bd = 1e9;
      cells.forEach(function(c){ var d = Math.pow(ccx + c.ux * s - px, 2) + Math.pow(ccy + c.uy * s - py, 2); if (d < bd){ bd = d; bi = c.i; } });
      if (bi >= 0 && bd <= s * s * 1.1 && cells[bi].play && alive(Bt, bi) && !Bt.units.some(function(u){ return u.cell === bi; })){
        var su = Bt.units.find(function(u){ return u.id === Bt.sel && u.side === 0; });
        if (su && !wallBreaker(su) && !su.attacked && hd(cells[su.cell], cells[bi]) <= ustat(Bt, su).rng){
          blog(Bt, 'Ta jednostka nie może atakować murów – mury burzą tylko wojownicy.', ''); Bt.ver++; fzHud(); return;
        }
        if (su && wallBreaker(su) && !su.attacked && hd(cells[su.cell], cells[bi]) <= ustat(Bt, su).rng){
          Bt.busy = true; fzHud();
          try { await wallAttack(Bt, su, bi); }
          finally { if (FZ && FZ.battle === Bt && Bt.phase === 'play') Bt.busy = false; fzHud(); fzRedraw(); }
          return;
        }
      }
    }
  } catch (e) { if (window.console) console.warn('Imperia siege click:', e); Bt && (Bt.busy = false); }
  return _battleClick.apply(this, arguments);
};

/* AI atakujące burzy mury, gdy nie może dosięgnąć żadnej jednostki */
var _aiAct = window.aiAct;
window.aiAct = async function(Bt, u){
  try {
    if (u.side === 0 && wallBreaker(u) && wallIds(Bt).length){
      var cells = FZ.cells, st = ustat(Bt, u); u.mvLeft = st.mov; u.attacked = false;
      var foes = Bt.units.filter(function(x){ return x.side !== u.side; });
      if (foes.length){
        var opts = [[u.cell, 0]]; getReach(Bt, u).forEach(function(cost, ci){ opts.push([ci, cost]); });
        var canUnit = opts.some(function(o){ return foes.some(function(e){ var d = hd(cells[o[0]], cells[e.cell]); return d >= 1 && d <= st.rng; }); });
        if (!canUnit){
          var best = null;
          opts.forEach(function(o){
            wallIds(Bt).forEach(function(wc){
              var d = hd(cells[o[0]], cells[wc]); if (d < 1 || d > st.rng) return;
              var near = Math.min.apply(null, foes.map(function(e){ return hd(cells[wc], cells[e.cell]); }));
              var sc = -(Bt.walls[wc].h / (DMG_SCALE * WALL_HP_MUL)) * .3 - near * 1.2 - o[1] * .05 + (st.rng > 1 && d > 1 ? 1 : 0);
              if (!best || sc > best.sc) best = {sc: sc, ci: o[0], cost: o[1], wc: wc};
            });
          });
          if (best){
            if (best.ci !== u.cell){ await moveUnit(Bt, u, best.ci, best.cost); if (!FZ || FZ.battle !== Bt) return; }
            blog(Bt, BU[u.k].n + ' (' + sideLabel(Bt, 0) + ') szturmuje mury.');
            await wallAttack(Bt, u, best.wc); return;
          }
        }
      }
    }
  } catch (e) { if (window.console) console.warn('Imperia siege AI:', e); }
  return _aiAct.apply(this, arguments);
};

/* synchronizacja online: HP murów i gruzy u drugiego gracza */
var _sync = window.syncBattleFrom;
if (typeof _sync === 'function'){
  window.syncBattleFrom = function(B, R){
    var skip = B.busy || B.aiRun, prevN = B.evn || 0, wev = !!(R && R.ev && R.ev.wc != null && R.ev.n > prevN), r = _sync.apply(this, arguments);
    try {
      if (!skip && R.walls){
        var now = performance.now();
        Object.keys(R.walls).forEach(function(ci){ var o = B.walls && B.walls[ci], n = R.walls[ci]; if (o && n.h < o.h) B.fl.push({ci: +ci, text: '−' + (o.h - n.h), col: '#ffb86b', t0: now}); });
        B.walls = R.walls;
        if (!wev && applyRubble(B)) rebuild();      /* przy ataku na mur gruz pojawi się po animacji */
      }
    } catch (e) {}
    return r;
  };
}

/* animacja ataku na mur widziana u drugiego gracza online */
var _replayAtk = window.replayAttack;
if (typeof _replayAtk === 'function'){
  window.replayAttack = async function(B, ev, old){
    if (!ev || ev.wc == null) return _replayAtk.apply(this, arguments);
    var live = function(){ return FZ && FZ.battle === B; };
    if (!live()) return;
    try {
      var cells = FZ.cells, ci = ev.wc, att = B.units.find(function(u){ return u.id === ev.a; }) || (old && old.get(ev.a));
      if (!att || !cells[att.cell] || !cells[ci]) return;
      var def = {id: -1000 - ci, cell: ci, side: 1, k: 'W', hp: 1};
      if (ev.r){ (B.pr = B.pr || []).push({a: att.cell, b: ci, t0: performance.now()}); fzRedraw(); await sleep(520); if (!live()) return; }
      else if (ev.m){ try { fzWindup(att, def, false); } catch (e) {} await sleep(200); if (!live()) return; }
      try { if (ev.m) await fzStrike(att, def, true, false, false); else fzImpact(att, def, {crit: false, melee: false}); } catch (e) {}
      if (!live()) return;
      if (ev.dead){
        try {
          var P = [FZ.ccx + cells[ci].ux * FZ.s, FZ.ccy + cells[ci].uy * FZ.s];
          fzShards(P[0], P[1], 16, ['#a2a8ac', '#7f8589', '#d9dee2']); fzDust(P[0], P[1] + FZ.s * .3, 12, '#bfb08a', .6, 1.4);
          fzFx({k: 'shock', x: P[0], y: P[1], col: '#d9dee2', big: true, dur: 560}); fzShake(10, 420); sfx('thud');
        } catch (e) {}
      }
    } catch (e) { if (window.console) console.warn('Imperia wall replay:', e); }
    finally { if (live()){ try { if (applyRubble(B)) rebuild(); } catch (e) {} B.ver++; fzRedraw(); } }
  };
}

/* ---------------------------------------------------------- 3) CZYTELNOŚĆ JEDNOSTEK + nakładka murów i zegara */
var ROLE = {W: ['⚔', 'Wojownik'], A: ['🏹', 'Łucznik'], K: ['🏇', 'Kawaleria'], C: ['👁', 'Zwiadowca'], S: ['⚒', 'Osadnik']};

function pill(g, x, y, txt, fill, fs){
  g.font = 'bold ' + fs + 'px system-ui,sans-serif';
  var w = g.measureText(txt).width + fs * .9, h = fs * 1.45;
  g.fillStyle = fill; g.strokeStyle = 'rgba(0,0,0,.75)'; g.lineWidth = Math.max(1, fs * .12);
  g.beginPath(); if (g.roundRect) g.roundRect(x - w / 2, y - h / 2, w, h, h / 2); else g.rect(x - w / 2, y - h / 2, w, h);
  g.fill(); g.stroke();
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, x, y + fs * .05);
}
function overlay(){
  var Bt = FZ && FZ.battle; if (!Bt || !FZ.bg || !FZ.Wd) return;
  var g = fzc.getContext('2d'), s = FZ.s, now = performance.now(), cells = FZ.cells, both = bothHuman(Bt), vs = viewSide(Bt);
  g.save(); g.setTransform(FZ.dpr, 0, 0, FZ.dpr, 0, 0);
  try {
    /* ---- mury: cele w zasięgu, pasek HP, pęknięcia ---- */
    var su = Bt.units.find(function(u){ return u.id === Bt.sel; }), tgt = {};
    if (su && su.side === 0 && wallBreaker(su) && Bt.turnSide === 0 && Bt.phase === 'play' && canAct(Bt) && !su.attacked){
      var rg = ustat(Bt, su).rng; wallIds(Bt).forEach(function(ci){ if (hd(cells[su.cell], cells[ci]) <= rg && !Bt.units.some(function(u){ return u.cell === ci; })) tgt[ci] = 1; });
    }
    wallIds(Bt).forEach(function(ci){
      var w = Bt.walls[ci], c = cells[ci], x = FZ.ccx + c.ux * s, y = FZ.ccy + c.uy * s;
      if (tgt[ci]){ hexPath(g, x, y, s - 1); g.save(); g.globalAlpha = .32; g.fillStyle = '#ff5a4d'; g.fill(); g.restore(); g.strokeStyle = '#ff6a5d'; g.lineWidth = 2.6; g.stroke(); }
      var f = w.h / w.m;
      if (f < 1){
        g.save(); g.strokeStyle = 'rgba(20,15,10,.75)'; g.lineWidth = Math.max(1, s * .07); g.lineCap = 'round';
        var n = Math.ceil((1 - f) * 4);
        for (var i = 0; i < n; i++){ var a = i * 2.1 + ci; g.beginPath(); g.moveTo(x + Math.cos(a) * s * .1, y + Math.sin(a) * s * .1 - s * .1); g.lineTo(x + Math.cos(a) * s * .5, y + Math.sin(a) * s * .5 - s * .1); g.lineTo(x + Math.cos(a + .5) * s * .66, y + Math.sin(a + .5) * s * .5); g.stroke(); }
        g.restore();
      }
    });

    /* ---- plakietki jednostek ---- */
    var U = (typeof vUn === 'function') ? vUn(Bt) : Bt.units;
    U.forEach(function(u){
      if (!cells[u.cell]) return;
      var p = upos(u, now), own = both ? false : u.side === vs, col = Bt.col[u.side], r = Math.max(6, s * .22), bx = p[0] - s * .66, by = p[1] + s * .6, rl = ROLE[u.k] || ['?', u.k];
      g.save(); g.textAlign = 'center'; g.textBaseline = 'middle';
      /* okrągła odznaka z ikoną roli, obwódka = kolor właściciela */
      g.beginPath(); g.arc(bx, by, r, 0, 7); g.fillStyle = u.k === 'A' ? '#2f6fb0' : u.k === 'W' ? '#b8472f' : '#6b6b6b'; g.fill();
      g.lineWidth = Math.max(1.5, s * .07); g.strokeStyle = col; g.stroke();
      g.font = Math.round(r * 1.15) + 'px system-ui'; g.fillStyle = '#fff'; g.fillText(rl[0], bx, by + 1);
      g.restore();
    });
  } finally { g.restore(); }
}
var _fzDraw = window.fzDraw;
window.fzDraw = function(){
  var r = _fzDraw.apply(this, arguments);
  try { overlay(); } catch (e) { if (window.console) console.warn('Imperia siege overlay:', e); }
  return r;
};

/* podpowiedź nad murem */
fzc.addEventListener('mousemove', function(e){
  var Bt = FZ && FZ.battle; if (!Bt || !FZ.cells || !FZ.s) return;
  var b = fzc.getBoundingClientRect(), px = e.clientX - b.left, py = e.clientY - b.top, bi = -1, bd = 1e9;
  FZ.cells.forEach(function(c){ var d = Math.pow(FZ.ccx + c.ux * FZ.s - px, 2) + Math.pow(FZ.ccy + c.uy * FZ.s - py, 2); if (d < bd){ bd = d; bi = c.i; } });
  var was = FZ._sgHover; FZ._sgHover = (bd <= FZ.s * FZ.s * 1.1 && alive(Bt, bi)) ? bi : null;
  if (FZ._sgHover != null){
    var w = Bt.walls[bi]; fzhint.innerHTML += '<br>🧱 <b>' + (WNAME[w.k] || 'Mur') + '</b>: ' + w.h + '/' + w.m + ' HP – napastnicy muszą go zburzyć, żeby przejść'; fzhint.style.display = 'block';
  }
  if (was !== FZ._sgHover) try { fzRedraw(); } catch (x) {}
});

/* ---------------------------------------------------------- panel boczny: legenda, mury */
var _fzHud = window.fzHud;
window.fzHud = function(){
  var r = _fzHud.apply(this, arguments);
  try {
    var Bt = FZ && FZ.battle;
    if (Bt){
      var h = '', ids = wallIds(Bt);
      if (Bt.walls && Object.keys(Bt.walls).length){
        var tot = Object.keys(Bt.walls).length;
        h += '<div class="bp-sec">🧱 Mury</div><div class="bp-card" style="margin-top:0"><b>' + ids.length + '/' + tot + '</b> nienaruszone'
          + '<details class="bp-d"><summary>Jak burzyć mury</summary><small>Napastnicy <b>nie przejdą przez mury</b> – zaznacz wojownika obok muru i kliknij mur (czerwone pole). <b>Łucznicy i kawaleria nie mogą atakować murów.</b> Obrońcy mogą stać na murach.</small></details></div>';
      }
      h += '<details class="bp-d"><summary>Legenda jednostek</summary><small>'
        + '<b style="color:#ff9a85">⚔ Wojownik</b> – czerwona odznaka · walka wręcz (zasięg 1), HP ' + BU.W.hp + '<br>'
        + '<b style="color:#7fb4ff">🏹 Łucznik</b> – niebieska odznaka · strzela z 3 pól, HP ' + BU.A.hp + '<br>'
        + 'Obwódka odznaki = kolor właściciela. Napis pod jednostką: <b style="color:#6fd38f">TWÓJ</b> / <b style="color:#ff8a7d">WRÓG</b>.</small></details>'
        + '<button type="button" class="bp-fbtn" onclick="sgFormations()">⚜ Formacje – jak je ustawić</button>';
      (document.getElementById('bpx') || fzhud).insertAdjacentHTML('beforeend', h);
      if (panelOpen()) paintForm();
    }
  } catch (e) {}
  return r;
};

/* ---------------------------------------------------------- 4) MENU FORMACJI */
var FORMS = [
  {k: 'mur', n: 'Mur tarcz', bonus: '+1 obrona', who: 'Wojownik', how: 'Wojownik, obok którego stoją co najmniej <b>2 inni wojownicy</b> (sąsiednie pola).',
   cells: [[0, 0, 'W', 1], [1, 0, 'W'], [-1, 1, 'W']], tip: 'Trzy wojownicy w trójkącie – każdy z nich ma Mur tarcz.'},
  {k: 'wsp', n: 'Wsparcie łuczników', bonus: '+1 atak', who: 'Wojownik', how: 'Wojownik, a <b>w odległości do 2 pól</b> stoi łucznik.',
   cells: [[0, 0, 'W', 1], [2, -1, 'A']], tip: 'Łucznicy tuż za linią wojowników.'},
  {k: 'osl', n: 'Osłona wojowników', bonus: '+1 obrona', who: 'Łucznik', how: 'Łucznik, obok którego (sąsiednie pole) stoi <b>wojownik</b>.',
   cells: [[0, 0, 'A', 1], [1, 0, 'W']], tip: 'Łucznik chowa się za plecami wojownika.'},
  {k: 'sal', n: 'Salwa', bonus: '+1 atak', who: 'Łucznik', how: 'Łucznik z <b>innym łucznikiem w odległości do 2 pól</b>.',
   cells: [[0, 0, 'A', 1], [2, -1, 'A']], tip: 'Łucznicy blisko siebie strzelają celniej.'}
];
function diagram(f){
  var r = 15, s3 = Math.sqrt(3), pts = f.cells.map(function(c){ return {x: r * s3 * (c[0] + c[1] / 2), y: r * 1.5 * c[1], k: c[2], f: c[3]}; });
  var minx = Math.min.apply(null, pts.map(function(p){ return p.x; })) - r - 4, maxx = Math.max.apply(null, pts.map(function(p){ return p.x; })) + r + 4;
  var miny = Math.min.apply(null, pts.map(function(p){ return p.y; })) - r - 4, maxy = Math.max.apply(null, pts.map(function(p){ return p.y; })) + r + 4;
  var col = (FC[f.k] || ['#ffd34d'])[0], out = '<svg viewBox="' + minx + ' ' + miny + ' ' + (maxx - minx) + ' ' + (maxy - miny) + '" width="' + Math.round((maxx - minx) * 1.5) + '" height="' + Math.round((maxy - miny) * 1.5) + '">';
  var fo = pts.filter(function(p){ return p.f; })[0];
  pts.forEach(function(p){ if (p !== fo) out += '<line x1="' + fo.x + '" y1="' + fo.y + '" x2="' + p.x + '" y2="' + p.y + '" stroke="' + col + '" stroke-width="3" stroke-dasharray="5 3"/>'; });
  pts.forEach(function(p){
    var poly = []; for (var k = 0; k < 6; k++){ var a = Math.PI / 180 * (60 * k - 30); poly.push((p.x + (r - 1.5) * Math.cos(a)).toFixed(1) + ',' + (p.y + (r - 1.5) * Math.sin(a)).toFixed(1)); }
    out += '<polygon points="' + poly.join(' ') + '" fill="' + (p.k === 'A' ? '#2f6fb0' : '#b8472f') + '" stroke="' + (p.f ? '#fff' : 'rgba(0,0,0,.5)') + '" stroke-width="' + (p.f ? 2.6 : 1.2) + '"/>'
      + '<text x="' + p.x + '" y="' + (p.y + 5) + '" text-anchor="middle" font-size="14" fill="#fff">' + (p.k === 'A' ? '🏹' : '⚔') + '</text>';
  });
  return out + '</svg>';
}
var panel = null, fbtn = null;
function panelOpen(){ return !!panel && panel.style.display === 'block'; }
function counts(Bt, side){
  var m = {}; Bt.units.filter(function(u){ return u.side === side; }).forEach(function(u){ formBonus(Bt, u).tp.forEach(function(f){ m[f.k] = (m[f.k] || 0) + 1; }); });
  return m;
}
function paintForm(){
  var Bt = FZ && FZ.battle; if (!panel || !Bt) return;
  var vs = viewSide(Bt), mine = counts(Bt, vs), foe = counts(Bt, 1 - vs), both = bothHuman(Bt);
  var h = '<div class="sgf-h"><b>⚜ Formacje</b><button type="button" onclick="sgFormations(false)">✕</button></div>'
    + '<p class="sgf-p">Formacje to bonusy za ustawienie wojsk obok siebie. Liczą się <b>na bieżąco</b> z pozycji jednostek – w bitwie pokazuje je kolorowa ramka i ikona nad jednostką, a linia łączy jej partnerów. Odległość liczona w polach (heksach).</p>';
  FORMS.forEach(function(f){
    h += '<div class="sgf-c" style="border-left-color:' + FC[f.k][0] + '"><div class="sgf-d">' + diagram(f) + '</div><div><b>' + FC[f.k][1] + ' ' + f.n + '</b> <span class="sgf-b" style="background:' + FC[f.k][0] + '">' + f.bonus + '</span>'
      + '<br><small>Dla: <b>' + f.who + '</b>. ' + f.how + '</small><br><small style="color:#9fb0c4">' + f.tip + '</small>'
      + '<br><small>Aktywne: ' + (both ? 'strona ruchoma' : 'Ty') + ' <b>×' + (mine[f.k] || 0) + '</b> · ' + (both ? 'druga' : 'wróg') + ' <b>×' + (foe[f.k] || 0) + '</b></small></div></div>';
  });
  h += '<p class="sgf-p"><b>Dobry szyk:</b> wojownicy w pierwszej linii (min. 3 obok siebie), łucznicy tuż za nimi – wtedy działają wszystkie cztery formacje naraz.</p>'
    + '<p class="sgf-p"><b>Mury:</b> przed atakiem na miasto z murami trzeba je zburzyć – szczegóły w panelu bitwy.</p>';
  panel.innerHTML = h;
}
window.sgFormations = function(on){
  if (!panel) return;
  var open = on === undefined ? !panelOpen() : !!on;
  panel.style.display = open ? 'block' : 'none'; if (open) paintForm();
};

(function ui(){
  var fzw = document.getElementById('fzw'); if (!fzw) return;
  var st = document.createElement('style');
  st.textContent = '#sgFBtn{position:absolute;right:14px;top:14px;z-index:4;display:none;padding:9px 12px;font-size:13px}body.inbattle #sgFBtn{display:block}'
    + '#sgFPanel{position:absolute;z-index:7;left:50%;top:50%;transform:translate(-50%,-50%);width:min(560px,94%);max-height:88%;overflow:auto;display:none;padding:14px 16px;background:rgba(13,23,38,.97);border:1px solid var(--bd);border-radius:16px;color:#c5d0df;font-size:12.5px;box-shadow:0 20px 60px rgba(0,0,0,.6)}'
    + '#sgFPanel .sgf-h{display:flex;justify-content:space-between;align-items:center;font-size:18px;color:#f0d9ad;margin-bottom:6px}'
    + '#sgFPanel .sgf-p{margin:8px 0;line-height:1.45}'
    + '#sgFPanel .sgf-c{display:flex;gap:12px;align-items:center;margin:8px 0;padding:9px 10px;border-left:4px solid #ffd34d;border-radius:10px;background:rgba(5,13,24,.55)}'
    + '#sgFPanel .sgf-d{flex:0 0 auto;display:flex;align-items:center;justify-content:center;min-width:84px}'
    + '#sgFPanel .sgf-b{display:inline-block;padding:1px 8px;border-radius:999px;color:#111;font-weight:700;font-size:11px;margin-left:4px}'
    + '@media(max-width:820px){#fzw.mob #sgFBtn{top:8px;right:8px;padding:9px 12px}}';
  document.head.appendChild(st);
  fbtn = document.createElement('button'); fbtn.type = 'button'; fbtn.id = 'sgFBtn'; fbtn.textContent = '⚜ Formacje'; fbtn.onclick = function(){ window.sgFormations(); };
  panel = document.createElement('div'); panel.id = 'sgFPanel';
  fzw.appendChild(fbtn); fzw.appendChild(panel);
})();

/* panel formacji zamyka się sam po wyjściu z bitwy */
setInterval(function(){ if (panelOpen() && !(FZ && FZ.battle)) window.sgFormations(false); }, 1000);

/* ---------------------------------------------------------- 5) WYDAJNOŚĆ: cache formacji
   formBonus() liczone jest wielokrotnie dla każdej jednostki w każdej klatce (O(n²)); wynik zależy tylko od
   ustawienia jednostek, więc cache jest ważny dopóki nie zmieni się Bt.ver / liczba jednostek. */
var _formBonus = window.formBonus, fbKey = '', fbMap = null;
if (typeof _formBonus === 'function'){
  window.formBonus = function(Bt, u){
    var k = Bt.id + ':' + Bt.ver + ':' + Bt.units.length;
    if (k !== fbKey){ fbKey = k; fbMap = new Map(); }
    var mk = u.id * 4096 + u.cell, r = fbMap.get(mk);
    if (!r){ r = _formBonus.apply(this, arguments); fbMap.set(mk, r); }
    return r;
  };
}

window.ISIEGE = {walls: function(){ return FZ && FZ.battle ? FZ.battle.walls : null; }};
})();
