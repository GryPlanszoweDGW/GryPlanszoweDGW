/* >>>>>>>>>> imperia-gfx.js <<<<<<<<<< */
/* ==========================================================
   Imperia – grafika: kafelki terenu (cieniowanie, pory roku), domki, wieże, zamki.
   Kafelki są rysowane raz do małych canvasów (cache) i potem tylko kopiowane,
   więc nawet duża mapa działa płynnie. Cache zależy od zoomu i pory roku.
   ========================================================== */
var GFX = {cache: {}, pr: 0};

function gRng(seed){ var s = (seed >>> 0) || 1; return function(){ s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
function gHexPath(g, r){ g.beginPath(); for (var k = 0; k < 6; k++){ var a = Math.PI / 180 * (60 * k - 30); g[k ? 'lineTo' : 'moveTo'](r * Math.cos(a), r * Math.sin(a)); } g.closePath(); }
function gLin(g, x0, y0, x1, y1, a, b){ var gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, a); gr.addColorStop(1, b); return gr; }
function gShade(hex, amt){
  var n = parseInt(String(hex).replace('#', '').slice(0, 6), 16); if (isNaN(n)) n = 0x888888;
  var r = n >> 16, g = (n >> 8) & 255, b = n & 255, f = amt < 0 ? 0 : 255, p = Math.abs(amt);
  return 'rgb(' + Math.round((f - r) * p + r) + ',' + Math.round((f - g) * p + g) + ',' + Math.round((f - b) * p + b) + ')';
}
function gEll(g, x, y, rx, ry, fill){ g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); }

/* ---------- palety: [góra, dół] wg terenu i pory roku (0 wiosna, 1 lato, 2 jesień, 3 zima) ---------- */
function gPal(ty, se){
  if (flatOn()) return gPalFlat(ty, se);
  if (atlasOn()) return gPalAtlas(ty, se);
  if (paintOn()) return PNT.pal(ty, se);
  if (novaOn()) return gPalNova(ty, se);
  switch (ty){
    case 0: return se === 3 ? ['#3f80ad', '#2a5f88'] : ['#2f78b0', '#1c5384'];
    case 1: return se === 3 ? ['#7cc0dc', '#5aa5c6'] : ['#62b9e0', '#3d93c0'];
    case 2: return se === 3 ? ['#f0dcA0', '#d9bb70'] : ['#efd58c', '#d4a94f'];
    case 3: return [['#52a455', '#357f3f'], ['#459049', '#2c6c36'], ['#98863f', '#756230'], ['#e6eef1', '#c3d3da']][se];
    case 4: return se === 3 ? ['#d3dde2', '#a9b8bf'] : ['#8e9aa0', '#6b777d'];
    case 6: return ['#f3e6b6', '#dcc78a'];
    case 7: return se === 3 ? ['#a3b1a8', '#808f87'] : se === 2 ? ['#6f8456', '#566a42'] : ['#6e9060', '#52744a'];
    default: return [['#aedb74', '#8bc25a'], ['#a2d068', '#80b84e'], ['#cbb865', '#a8943f'], ['#f1f6f8', '#d5e3ea']][se];
  }
}


/* miękka plama koloru (naturalne cieniowanie podłoża zamiast twardych elips) */
function gBlot(g, x, y, r, rgb, a){ var gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); gr.addColorStop(1, 'rgba(' + rgb + ',0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }

/* ---------- linia brzegowa: płycizna, mokry piasek i piana wchodzą w pole lądu od strony wody ----------
   Kształt brzegu to krzywa równoległa do krawędzi heksa o głębokości SHORE_D, z lekką falą. Na rogach głębokość jest stała,
   więc brzeg sąsiednich pól schodzi się w jedną ciągłą linię. Woda leży pod elementami terenu (drzewa itd. omijają ją gWet). */
var SHORE_D = 8, GS = null, GFOAM = 1, GST = 2;   /* GFOAM: skala piany; GST: krok krzywej brzegu (w przybliżeniu pola zmieniane, żeby brzeg był gładki i cienki) */
function gShoreD(p, s){ var u = Math.min(1, Math.max(0, (s + R / 2) / R)), env = Math.sin(Math.PI * u); return SHORE_D + env * (Math.sin(s * .42 + p.p1) * p.a1 + Math.sin(s * .93 + p.p2) * p.a2 + 1.4 * env); }
function gShoreP(k, s, d){ var a = Math.PI / 180 * 60 * k, c = Math.cos(a), sn = Math.sin(a), ap = W / 2 - d; return [c * ap - sn * s, sn * ap + c * s]; }
function gWet(x, y, m){
  if (!GS) return false; m = m || 0;
  for (var k = 0; k < 6; k++){ var p = GS[k]; if (!p) continue; var a = Math.PI / 180 * 60 * k, c = Math.cos(a), sn = Math.sin(a); if (W / 2 - (c * x + sn * y) < gShoreD(p, -sn * x + c * y) + m) return true; }
  return false;
}
function gShore(g, mask, lake, se, v){
  var rn = gRng(mask * 131 + lake * 17 + se * 7 + (v % 3) * 53 + 11), win = se === 3, ext = R / 2 + 10, k, j, i, s;
  GS = [null, null, null, null, null, null];
  for (k = 0; k < 6; k++) if (mask >> k & 1) GS[k] = {p1: rn() * 6.28, p2: rn() * 6.28, a1: 1.4 + rn() * 1.5, a2: .7 + rn()};
  function zone(k, off){ var P = GS[k], q = gShoreP(k, -ext, -5); g.moveTo(q[0], q[1]); for (var s = -ext; s <= ext + .01; s += GST){ q = gShoreP(k, s, gShoreD(P, s) + off); g.lineTo(q[0], q[1]); } q = gShoreP(k, ext, -5); g.lineTo(q[0], q[1]); g.closePath(); }
  function line(k, off){ var P = GS[k], q = gShoreP(k, -ext, gShoreD(P, -ext) + off); g.moveTo(q[0], q[1]); for (var s = -ext + GST; s <= ext + .01; s += GST){ q = gShoreP(k, s, gShoreD(P, s) + off); g.lineTo(q[0], q[1]); } }
  /* mokry piasek za linią wody */
  for (k = 0; k < 6; k++) if (GS[k]){ g.beginPath(); zone(k, 4.8); g.fillStyle = win ? 'rgba(125,138,150,.22)' : 'rgba(118,92,52,.24)'; g.fill(); }
  /* płycizna: od koloru morza (spójnego z shaderem) do jasnej turkusowej wody przy brzegu */
  for (k = 0; k < 6; k++) if (GS[k]){
    var lk = lake >> k & 1, a = gShoreP(k, 0, 0), b = gShoreP(k, 0, SHORE_D + 3), gr = g.createLinearGradient(a[0], a[1], b[0], b[1]);
    if (win){ gr.addColorStop(0, 'rgba(150,196,214,.97)'); gr.addColorStop(.6, 'rgba(190,222,234,.92)'); gr.addColorStop(1, 'rgba(228,243,249,.88)'); }
    else if (lk){ gr.addColorStop(0, 'rgba(77,189,199,.97)'); gr.addColorStop(.6, 'rgba(110,206,208,.92)'); gr.addColorStop(1, 'rgba(170,232,214,.84)'); }
    else { gr.addColorStop(0, 'rgba(54,163,191,.97)'); gr.addColorStop(.6, 'rgba(92,192,206,.92)'); gr.addColorStop(1, 'rgba(158,226,214,.84)'); }
    g.beginPath(); zone(k, 0); g.fillStyle = gr; g.fill();
  }
  /* piana (nie rysowana w strefie wody sąsiedniej krawędzi, żeby linie się nie krzyżowały) */
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (k = 0; k < 6; k++) if (GS[k] && GFOAM > 0){   /* GFOAM = 0: bez piany (przybliżone pole) */
    g.save();
    for (j = 0; j < 6; j++) if (j !== k && GS[j]){ g.beginPath(); g.rect(-70, -70, 140, 140); zone(j, .4); g.clip('evenodd'); }
    g.beginPath(); line(k, 1.4); g.strokeStyle = 'rgba(255,255,255,' + (GFOAM < 1 ? .16 : .26) + ')'; g.lineWidth = 4.2 * GFOAM; g.stroke();
    g.beginPath(); line(k, 0); g.strokeStyle = 'rgba(255,255,255,' + (GFOAM < 1 ? .78 : .93) + ')'; g.lineWidth = 1.6 * GFOAM; g.stroke();
    if (!win && GFOAM >= 1){ g.setLineDash([7, 5]); g.lineDashOffset = k * 3; g.beginPath(); line(k, -3.6); g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 1.1; g.stroke(); g.setLineDash([]); }
    for (i = 0; i < (GFOAM < 1 ? 5 : 14); i++){ s = (rn() - .5) * 2 * (R / 2 + 3); var q = gShoreP(k, s, gShoreD(GS[k], s) + (rn() - .35) * 3); g.fillStyle = 'rgba(255,255,255,' + (.5 + rn() * .35) + ')'; g.beginPath(); g.arc(q[0], q[1], (.5 + rn() * .6) * (GFOAM < 1 ? .6 : 1), 0, 7); g.fill(); }
    g.restore();
  }
  g.lineCap = 'butt'; g.lineJoin = 'miter';
}
/* które krawędzie pola graniczą z (widoczną) wodą: [maska krawędzi, maska jezior/rzek] */
function gfxShoreMask(q, r, ty, force){
  if (!S || !S.t || ty < 2) return [0, 0];
  var all = force || (typeof spec !== 'undefined' && spec), seen = all ? null : S.pl[meIdx()].seen;
  var dr = (r & 1) ? [[1,0],[1,1],[0,1],[-1,0],[0,-1],[1,-1]] : [[1,0],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1]], m = 0, lk = 0;
  for (var k = 0; k < 6; k++){
    var nq = q + dr[k][0], nr = r + dr[k][1]; if (nq < 0 || nr < 0 || nq >= S.w || nr >= S.h) continue;
    var i = nr * S.w + nq; if (seen && seen[i] != '1') continue;
    var nt = +S.t[i]; if (nt < 2){ m |= 1 << k; if (nt === 1) lk |= 1 << k; }
  }
  return [m, lk];
}

/* ---------- elementy krajobrazu ---------- */
function gPine(g, x, y, s, c1, c2, snow){
  gEll(g, x + s * .25, y + s * .15, s * .55, s * .2, 'rgba(0,0,0,.25)');
  g.fillStyle = '#5a4026'; g.fillRect(x - s * .09, y - s * .1, s * .18, s * .32);
  for (var i = 0; i < 3; i++){
    var by = y - s * .05 - i * s * .42, w = s * (.62 - i * .13), top = by - s * .62;
    g.fillStyle = c1; g.beginPath(); g.moveTo(x, top); g.lineTo(x - w, by); g.lineTo(x, by); g.closePath(); g.fill();
    g.fillStyle = c2; g.beginPath(); g.moveTo(x, top); g.lineTo(x + w, by); g.lineTo(x, by); g.closePath(); g.fill();
    if (snow){ g.fillStyle = 'rgba(255,255,255,.92)'; g.beginPath(); g.moveTo(x, top); g.lineTo(x - w * .62, top + (by - top) * .62); g.quadraticCurveTo(x - w * .1, top + (by - top) * .5, x, top + (by - top) * .66); g.quadraticCurveTo(x + w * .2, top + (by - top) * .5, x + w * .62, top + (by - top) * .62); g.closePath(); g.fill(); }
  }
}
function gTree(g, x, y, s, c1, c2){
  gEll(g, x + s * .2, y + s * .12, s * .6, s * .2, 'rgba(0,0,0,.25)');
  g.fillStyle = '#5b4228'; g.fillRect(x - s * .08, y - s * .45, s * .16, s * .6);
  gEll(g, x, y - s * .75, s * .62, s * .5, c2);
  gEll(g, x - s * .22, y - s * .6, s * .42, s * .36, c2);
  gEll(g, x - s * .1, y - s * .92, s * .5, s * .4, c1);
  gEll(g, x - s * .25, y - s * 1.0, s * .22, s * .16, 'rgba(255,255,255,.18)');
}
function gPeak(g, x, y, w, h, snowFrac, c1, c2){
  g.fillStyle = c1; g.beginPath(); g.moveTo(x - w, y); g.lineTo(x, y - h); g.lineTo(x + w * .12, y); g.closePath(); g.fill();
  g.fillStyle = c2; g.beginPath(); g.moveTo(x, y - h); g.lineTo(x + w, y); g.lineTo(x + w * .12, y); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(30,38,46,.35)'; g.lineWidth = .8; g.beginPath(); g.moveTo(x, y - h); g.lineTo(x + w * .12, y); g.stroke();
  if (snowFrac > 0){
    var sy = y - h + h * snowFrac, sw = w * snowFrac;
    g.fillStyle = '#f5fafc'; g.beginPath(); g.moveTo(x, y - h); g.lineTo(x - sw, sy);
    g.lineTo(x - sw * .55, sy - h * .08); g.lineTo(x - sw * .2, sy + h * .05); g.lineTo(x + sw * .12, sy - h * .06); g.closePath(); g.fill();
    g.fillStyle = '#b9ccd6'; g.beginPath(); g.moveTo(x, y - h); g.lineTo(x + sw * 1.0, sy);
    g.lineTo(x + sw * .6, sy - h * .06); g.lineTo(x + sw * .3, sy + h * .05); g.lineTo(x + sw * .12, sy - h * .06); g.closePath(); g.fill();
  }
}
function gTuft(g, x, y, col){ g.strokeStyle = col; g.lineWidth = .9; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 1.8, y - 4); g.moveTo(x, y); g.lineTo(x + .2, y - 5); g.moveTo(x, y); g.lineTo(x + 1.9, y - 3.6); g.stroke(); }
function gReed(g, x, y){ g.strokeStyle = '#3f5c34'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 1, y - 10); g.moveTo(x + 2, y); g.lineTo(x + 2.5, y - 8); g.stroke(); g.fillStyle = '#6b4a2a'; g.fillRect(x - 2, y - 13, 2.2, 4.5); g.fillRect(x + 1.6, y - 10.5, 2, 3.8); }

/* ---------- teren ---------- */
function gArtPlains(g, rn, v, se){
  var i, win = se === 3;
  var lt = win ? '255,255,255' : se === 2 ? '255,224,140' : '232,255,170', dkc = win ? '125,150,175' : se === 2 ? '125,85,25' : '35,95,35';
  for (i = 0; i < 10; i++) gBlot(g, (rn() - .5) * 38, (rn() - .5) * 38, 7 + rn() * 9, i % 2 ? lt : dkc, i % 2 ? .22 : .17);
  if (v % 4 === 0){
    var cols = win ? ['#f7fafb', '#e4edf1', '#f1f6f8'] : se === 2 ? ['#dcb84e', '#c99b36', '#bb8a2e'] : ['#86bb4c', '#c9c34c', '#6ba444'];
    for (var j = 0; j < 3; j++){
      g.save(); g.translate(-10 + j * 7.6, 0); g.rotate(-.38); g.fillStyle = cols[j]; g.fillRect(-3.6, -13, 7.2, 26);
      g.strokeStyle = 'rgba(60,40,10,.3)'; g.lineWidth = .7;
      for (var k = -2; k <= 2; k++){ g.beginPath(); g.moveTo(k * 1.4, -13); g.lineTo(k * 1.4, 13); g.stroke(); }
      g.restore();
    }
  } else {
    var tc = win ? 'rgba(120,140,120,.8)' : se === 2 ? '#8a7a2c' : '#4e8b34';
    for (i = 0; i < 13; i++){ var tx = (rn() - .5) * 32, ty2 = (rn() - .5) * 28 + 2; if (!gWet(tx, ty2, 2)) gTuft(g, tx, ty2, i % 3 ? tc : (win ? 'rgba(150,170,150,.8)' : se === 2 ? '#a68b33' : '#6aa646')); }
    if (win){ for (i = 0; i < 4; i++){ var sx0 = (rn() - .5) * 26, sy0 = (rn() - .5) * 26; if (!gWet(sx0, sy0, 3)) gEll(g, sx0, sy0, 4 + rn() * 4, 1.8 + rn() * 1.4, 'rgba(255,255,255,.85)'); } }
    else if (se <= 1){ var fc = ['#ffffff', '#ffd54f', '#f48fb1', '#ce93d8']; for (i = 0; i < 8; i++){ var fx = (rn() - .5) * 28, fy = (rn() - .5) * 26; if (!gWet(fx, fy, 2)) gEll(g, fx, fy, 1.2, 1.2, fc[i % 4]); } }
    if (v % 4 === 2 && !gWet(6, 3, 5)){ if (se === 3) gPine(g, 6, 4, 10, '#3b8060', '#25604a', true); else gTree(g, 6, 3, 9, se === 2 ? '#e0902f' : '#4fae55', se === 2 ? '#b5572a' : '#2f8a3c'); }
    if (v % 4 === 3 && !gWet(-8, 5, 4)){ gEll(g, -8, 5, 4.5, 3, se === 3 ? '#e6eef1' : '#3d8a3c'); gEll(g, -9, 3.6, 3, 2, se === 3 ? '#fff' : '#58a84a'); }
  }
}
function gArtForest(g, rn, v, se){
  var spots = [[-11, -8], [1, -13], [11, -7], [-13, 3], [-3, -2], [9, 4], [-6, 11], [4, 12], [14, -1]], i, list = [];
  for (i = 0; i < 6; i++) gBlot(g, (rn() - .5) * 36, (rn() - .5) * 36, 8 + rn() * 8, i % 3 ? '12,44,20' : (se === 2 ? '150,110,40' : '110,160,70'), i % 3 ? .24 : .16);
  for (i = 0; i < spots.length; i++){ var tr = [spots[i][0] + (rn() - .5) * 4, spots[i][1] + (rn() - .5) * 3, 9 + rn() * 4, rn()]; if (!gWet(tr[0], tr[1], 3)) list.push(tr); }
  list.sort(function(a, b){ return a[1] - b[1]; });
  for (i = 0; i < list.length; i++){
    var t = list[i], decid = (t[3] < .38 && se !== 3) || (se === 2 && t[3] < .6);
    if (decid){ var A = se === 2 ? [['#e5a23a', '#c4682a'], ['#d9822b', '#b5472a'], ['#c9a227', '#9a7d1c']][i % 3] : [['#5cb85f', '#2f8a3c'], ['#4fae55', '#2a7a38']][i % 2]; gTree(g, t[0], t[1], t[2] * .85, A[0], A[1]); }
    else gPine(g, t[0], t[1], t[2], se === 3 ? '#3b8060' : '#2f8a47', se === 3 ? '#25604a' : '#1f6434', se === 3);
  }
}
function gArtMountain(g, rn, v, se){
  var sn = se === 3 ? .72 : se === 1 ? .3 : .42, c1 = se === 3 ? '#9fb0b9' : '#8d9aa2', c2 = se === 3 ? '#6d8190' : '#5b6770';
  gEll(g, 0, 10, 18, 5, 'rgba(0,0,0,.18)');
  gPeak(g, -12, 11, 9, 14 + rn() * 3, sn, c1, c2);
  gPeak(g, 12, 10, 10, 17 + rn() * 3, sn, c1, c2);
  gPeak(g, -1, 12, 15, 25 + rn() * 3, sn, c1, c2);
  for (var i = 0; i < 4; i++) gEll(g, (rn() - .5) * 30, 13 + rn() * 3, 2 + rn() * 1.5, 1.2, 'rgba(60,66,70,.55)');
  if (se !== 3) for (i = 0; i < 3; i++) gTuft(g, -14 + i * 14 + rn() * 3, 15, '#4f7a3c');
}
function gArtDesert(g, rn, v, se){
  var i;
  for (i = 0; i < 3; i++){
    var y = -9 + i * 9 + (rn() - .5) * 3, x = (rn() - .5) * 8;
    g.fillStyle = 'rgba(160,105,40,.28)'; g.beginPath(); g.moveTo(x - 20, y + 8); g.quadraticCurveTo(x - 6, y - 8, x + 20, y + 8); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,240,190,.55)'; g.beginPath(); g.moveTo(x - 20, y + 8); g.quadraticCurveTo(x - 6, y - 8, x + 2, y - 3); g.quadraticCurveTo(x - 7, y - 3, x - 20, y + 8); g.closePath(); g.fill();
  }
  g.strokeStyle = 'rgba(150,100,45,.3)'; g.lineWidth = .8;
  for (i = 0; i < 4; i++){ var yy = -12 + i * 8 + rn() * 3; g.beginPath(); g.moveTo(-14, yy); g.quadraticCurveTo(-6, yy - 2.5, 0, yy); g.quadraticCurveTo(6, yy + 2.5, 14, yy); g.stroke(); }
  if (v % 3 === 0){
    var cx0 = 7 + rn() * 3, cy0 = 6;
    gEll(g, cx0 + 2, cy0 + 1, 5, 1.8, 'rgba(0,0,0,.2)');
    g.fillStyle = '#4f8f46'; g.fillRect(cx0 - 1.6, cy0 - 12, 3.2, 13);
    g.fillRect(cx0 - 5.4, cy0 - 8, 2.4, 1.6); g.fillRect(cx0 - 5.4, cy0 - 10.5, 1.8, 3);
    g.fillRect(cx0 + 3, cy0 - 6, 2.4, 1.6); g.fillRect(cx0 + 3.6, cy0 - 9, 1.8, 3.6);
    g.fillStyle = '#6fae5f'; g.fillRect(cx0 - 1.6, cy0 - 12, 1.2, 13);
  } else { for (i = 0; i < 3; i++) gEll(g, (rn() - .5) * 28, (rn() - .5) * 26 + 4, 2.6, 1.7, '#a98558'); }
}
function gArtCoast(g, rn, v, se){
  var i, x, y, win = se === 3;
  /* piaszczyste wydmy: jasne i ciemne plamy, delikatne zmarszczki wiatru, ziarna, kamyki */
  for (i = 0; i < 9; i++) gBlot(g, (rn() - .5) * 38, (rn() - .5) * 38, 6 + rn() * 9, i % 2 ? (win ? '255,255,255' : '255,252,228') : (win ? '150,170,185' : '176,145,88'), i % 2 ? .34 : .17);
  g.strokeStyle = win ? 'rgba(150,170,185,.3)' : 'rgba(190,160,100,.32)'; g.lineWidth = .8;
  for (i = 0; i < 4; i++){ y = -12 + i * 8 + (rn() - .5) * 2; g.beginPath(); g.moveTo(-17, y); g.quadraticCurveTo(-7, y - 2.2, 2, y); g.quadraticCurveTo(10, y + 2.2, 17, y); g.stroke(); }
  for (i = 0; i < 34; i++){ x = (rn() - .5) * 36; y = (rn() - .5) * 36; if (gWet(x, y, 1)) continue; g.fillStyle = i % 3 ? 'rgba(130,105,62,.38)' : 'rgba(255,250,230,.75)'; g.fillRect(x, y, 1, 1); }
  for (i = 0; i < 3; i++){ x = (rn() - .5) * 28; y = (rn() - .5) * 26 + 3; if (gWet(x, y, 3)) continue; gEll(g, x + .6, y + .9, 2.5, 1.3, 'rgba(0,0,0,.2)'); gEll(g, x, y, 2.5, 1.6, i % 2 ? '#a89f92' : '#c9c0b0'); gEll(g, x - .6, y - .5, 1.1, .6, 'rgba(255,255,255,.5)'); }
  if (!win) for (i = 0; i < 3; i++){ x = (rn() - .5) * 26; y = (rn() - .5) * 22 + 6; if (!gWet(x, y, 3)) gTuft(g, x, y, '#6b8f3c'); }
  if (v % 2 === 1 && !gWet(9, -5, 3)){ gEll(g, 9, -5, 2.2, 1.7, '#f4d9d0'); g.strokeStyle = 'rgba(180,120,110,.6)'; g.lineWidth = .6; g.beginPath(); g.moveTo(9, -6.6); g.lineTo(9, -3.4); g.moveTo(7.6, -6); g.lineTo(7.8, -4); g.moveTo(10.4, -6); g.lineTo(10.2, -4); g.stroke(); }
  if (v % 3 === 0 && se !== 3 && !gWet(-7, 2, 4)){
    gEll(g, -4, 8, 6, 1.8, 'rgba(0,0,0,.2)');
    g.strokeStyle = '#6b4a2a'; g.lineWidth = 1.7; g.beginPath(); g.moveTo(-6, 7); g.quadraticCurveTo(-4, -3, -7, -9); g.stroke();
    g.strokeStyle = '#2f8a46'; g.lineWidth = 1.5;
    for (i = 0; i < 5; i++){ var a = -2.7 + i * .55; g.beginPath(); g.moveTo(-7, -9); g.quadraticCurveTo(-7 + Math.cos(a) * 5, -9 + Math.sin(a) * 4 - 2, -7 + Math.cos(a) * 9, -9 + Math.sin(a) * 7 + 2); g.stroke(); }
  }
}
function gArtSwamp(g, rn, v, se){
  var i, win = se === 3, wc = win ? '#8aa6ac' : '#3f6b70';
  /* błoto, mech i trzcinowiska jako miękkie plamy */
  for (i = 0; i < 7; i++) gBlot(g, (rn() - .5) * 38, (rn() - .5) * 38, 7 + rn() * 9, i % 2 ? (win ? '210,225,225' : '120,165,80') : (win ? '120,140,145' : '62,46,26'), i % 2 ? .22 : .26);
  for (i = 0; i < 3; i++){
    var x = (rn() - .5) * 22, y = (rn() - .5) * 22, rx = 7 + rn() * 3, ry = 3.6 + rn() * 1.5;
    gEll(g, x, y + .8, rx + 1.8, ry + 1.4, 'rgba(40,35,20,.34)');
    var pg = g.createRadialGradient(x - 1, y - 1, 1, x, y, rx);
    pg.addColorStop(0, win ? '#b5c9cd' : '#5f938c'); pg.addColorStop(.65, wc); pg.addColorStop(1, win ? '#7a949a' : '#2e5558');
    g.fillStyle = pg; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill();
    gEll(g, x - 2, y - 1.2, rx * .5, ry * .3, 'rgba(255,255,255,.2)');
    g.strokeStyle = 'rgba(215,238,228,.32)'; g.lineWidth = .7; g.beginPath(); g.ellipse(x + 1, y + .6, rx * .58, ry * .55, 0, 0, 7); g.stroke();
  }
  for (i = 0; i < 3; i++){ var lx = (rn() - .5) * 22, ly = (rn() - .5) * 20; g.fillStyle = win ? '#bfcfc6' : '#4f9a46'; g.beginPath(); g.moveTo(lx, ly); g.arc(lx, ly, 2.4, .4, 5.9); g.closePath(); g.fill(); if (!win) gEll(g, lx - .6, ly - .5, 1.1, .7, 'rgba(255,255,255,.25)'); }
  for (i = 0; i < 3; i++) gReed(g, -12 + i * 11 + (rn() - .5) * 4, 11 + (rn() - .5) * 4);
  if (v % 3 === 1){ g.fillStyle = '#5a4630'; g.fillRect(8, -10, 3, 8); g.fillStyle = '#6e5a40'; g.fillRect(7, -11, 5, 2.5); }
}
function gArtWater(g, rn, v, se, lake){
  var i;
  for (i = 0; i < 4; i++){ rn(); rn(); rn(); rn(); }   /* dawne ciemne plamy (koła) usunięte – zachowana sekwencja losowań */
  g.lineCap = 'round'; g.lineWidth = 1.2;
  for (i = 0; i < 6; i++){
    var x = (rn() - .5) * 28, y = (rn() - .5) * 30, w = 4 + rn() * 5;
    g.strokeStyle = i % 3 === 0 ? 'rgba(0,30,80,.25)' : (lake ? 'rgba(255,255,255,.42)' : 'rgba(200,235,255,.34)');
    g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x - w / 2, y - 2.4, x, y); g.quadraticCurveTo(x + w / 2, y + 2.4, x + w, y); g.stroke();
  }
  g.fillStyle = 'rgba(255,255,255,.75)';
  for (i = 0; i < 3; i++){ var sx = (rn() - .5) * 26, sy = (rn() - .5) * 26; g.fillRect(sx - 1.4, sy - .4, 2.8, .8); g.fillRect(sx - .4, sy - 1.4, .8, 2.8); }
  g.lineCap = 'butt';
}

function gfxTerrain(g, ty, v, se, mask, lake){
  if (flatOn()) return gFlatTerrain(g, ty, v, se, mask, lake);
  if (atlasOn()) return gAtlasTerrain(g, ty, v, se, mask, lake);
  if (paintOn()) return PNT.terrain(g, ty, v, se, mask, lake);
  if (novaOn()) return gNovaTerrain(g, ty, v, se, mask, lake);
  var rn = gRng(ty * 977 + v * 131 + 7), P = gPal(ty, se);
  g.save(); gHexPath(g, R + .6); g.clip();
  g.fillStyle = gLin(g, -45, -60, 45, 60, P[0], P[1]); g.fillRect(-W, -R - 3, 2 * W, 2 * R + 6);   /* bardzo łagodny gradient: sąsiednie pola zlewają się bez szwu */
  GS = null; if (mask) gShore(g, mask, lake | 0, se, v);
  if (ty === 0) gArtWater(g, rn, v, se, false);
  else if (ty === 1) gArtWater(g, rn, v, se, true);
  else if (ty === 2) gArtDesert(g, rn, v, se);
  else if (ty === 3) gArtForest(g, rn, v, se);
  else if (ty === 4) gArtMountain(g, rn, v, se);
  else if (ty === 6) gArtCoast(g, rn, v, se);
  else if (ty === 7) gArtSwamp(g, rn, v, se);
  else gArtPlains(g, rn, v, se);
  g.restore(); GS = null;
}

/* ======================================================================
   STYL „NOWY” (Imperia Nova) – teren
   Światło z lewej-góry, miękkie bryły zamiast płaskich kształtów, ziarno podłoża,
   delikatnie fazowane krawędzie pól (wyglądają jak plansza z kafli).
   Przełącznik: panel „✨ Efekty” → Styl grafiki (opcja IFX.opt.nova). Klasyczny wygląd zostaje nietknięty.
   ====================================================================== */
function gPalNova(ty, se){
  switch (ty){
    case 0: return se === 3 ? ['#4a86b4', '#2f6590'] : ['#2f78b0', '#1c5384'];
    case 1: return se === 3 ? ['#86c6de', '#62abc8'] : ['#5fbbe0', '#3c95c2'];
    case 2: return se === 3 ? ['#f2e2b0', '#dcc283'] : ['#f7dd94', '#dfb765'];
    case 3: return [['#5cae5f', '#3a8a4a'], ['#4d9f52', '#30793f'], ['#a89443', '#82702f'], ['#e9f1f4', '#c8d9e0']][se];
    case 4: return se === 3 ? ['#d9e3e8', '#aebdc5'] : ['#9ba5a9', '#727d83'];
    case 6: return ['#f6e8b8', '#e2cc8c'];
    case 7: return se === 3 ? ['#a9b9b0', '#879890'] : se === 2 ? ['#76895a', '#5a6e45'] : ['#719a66', '#55794f'];
    default: return [['#b9e585', '#93cb63'], ['#aedc72', '#84c154'], ['#d3bf6c', '#b09a46'], ['#f5f9fb', '#dae8ef']][se];
  }
}
/* czy punkt (w lokalnym układzie rysunku, który może być przeskalowany/przesunięty) leży w wodzie brzegu */
function nW(T, x, y, m){ return gWet(T.ox + x * T.sc, T.oy + y * T.sc, (m || 0) * T.sc); }
function nSh(g, x, y, rx, ry, a){ gEll(g, x + rx * .28, y + ry * .1, rx, ry, 'rgba(18,28,40,' + (a || .24) + ')'); }
function nBall(g, x, y, rx, ry, c1, c2){
  var gr = g.createRadialGradient(x - rx * .35, y - ry * .4, Math.min(rx, ry) * .1, x, y, Math.max(rx, ry));
  gr.addColorStop(0, c1); gr.addColorStop(1, c2);
  g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill();
}
function nRound(g, x, y, s, c1, c2){            /* drzewo liściaste: korona z trzech miękkich brył */
  nSh(g, x, y + s * .1, s * .62, s * .2);
  g.fillStyle = '#5d4329'; g.fillRect(x - s * .08, y - s * .5, s * .16, s * .62);
  nBall(g, x + s * .2, y - s * .74, s * .4, s * .34, c2, c2);
  nBall(g, x - s * .2, y - s * .7, s * .42, s * .36, c1, c2);
  nBall(g, x, y - s * .98, s * .46, s * .4, c1, c2);
  gEll(g, x - s * .2, y - s * 1.14, s * .2, s * .09, 'rgba(255,255,230,.3)');
}
function nPine(g, x, y, s, cL, cD, snow){       /* świerk: jasna lewa i ciemna prawa ściana, zaokrąglone dolne krawędzie */
  nSh(g, x, y + s * .1, s * .5, s * .17);
  g.fillStyle = '#5a4026'; g.fillRect(x - s * .08, y - s * .12, s * .16, s * .3);
  for (var i = 0; i < 3; i++){
    var by = y - s * .02 - i * s * .38, w = s * (.6 - i * .12), top = by - s * .58, hh = by - top;
    g.fillStyle = cL; g.beginPath(); g.moveTo(x, top); g.lineTo(x - w, by); g.quadraticCurveTo(x - w * .5, by + s * .08, x, by + s * .03); g.closePath(); g.fill();
    g.fillStyle = cD; g.beginPath(); g.moveTo(x, top); g.lineTo(x + w, by); g.quadraticCurveTo(x + w * .5, by + s * .08, x, by + s * .03); g.closePath(); g.fill();
    if (snow){ g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.moveTo(x, top); g.lineTo(x - w * .56, top + hh * .6); g.quadraticCurveTo(x - w * .15, top + hh * .48, x, top + hh * .62); g.quadraticCurveTo(x + w * .2, top + hh * .5, x + w * .56, top + hh * .6); g.closePath(); g.fill(); }
  }
}
function nRock(g, x, y, s, c){
  nSh(g, x, y + s * .2, s * .8, s * .25);
  g.fillStyle = gShade(c, -.2); g.beginPath(); g.moveTo(x - s * .7, y + s * .2); g.lineTo(x - s * .45, y - s * .35); g.lineTo(x + s * .1, y - s * .55); g.lineTo(x + s * .7, y - s * .1); g.lineTo(x + s * .6, y + s * .25); g.closePath(); g.fill();
  g.fillStyle = gShade(c, .24); g.beginPath(); g.moveTo(x - s * .7, y + s * .2); g.lineTo(x - s * .45, y - s * .35); g.lineTo(x + s * .1, y - s * .55); g.lineTo(x - s * .05, y); g.closePath(); g.fill();
}
function nHill(g, x, y, w, h, cL, cD){
  var gr = g.createLinearGradient(x - w, y - h, x + w, y); gr.addColorStop(0, cL); gr.addColorStop(1, cD);
  g.fillStyle = gr; g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x - w * .55, y - h * 1.5, x, y - h); g.quadraticCurveTo(x + w * .6, y - h * .7, x + w, y); g.closePath(); g.fill();
}
function nPeak(g, x, y, w, h, snowF, cL, cD){   /* ścianki: lewa jasna, prawa ciemna, śnieżna czapa z postrzępioną linią */
  var ax = x + w * .06, ay = y - h, mx = x + w * .1;
  g.fillStyle = cL; g.beginPath(); g.moveTo(x - w, y); g.lineTo(x - w * .3, y - h * .42); g.lineTo(ax, ay); g.lineTo(mx, y); g.closePath(); g.fill();
  g.fillStyle = cD; g.beginPath(); g.moveTo(mx, y); g.lineTo(ax, ay); g.lineTo(x + w * .42, y - h * .4); g.lineTo(x + w, y); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(20,30,40,.24)'; g.lineWidth = .8; g.beginPath(); g.moveTo(ax, ay); g.lineTo(mx, y); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.moveTo(x - w * .3, y - h * .42); g.lineTo(ax, ay); g.stroke();
  if (snowF > 0){
    var sy = ay + h * snowF, sw = w * snowF * 1.05;
    g.fillStyle = '#f9fcfd'; g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax - sw, sy); g.lineTo(ax - sw * .55, sy - h * .09); g.lineTo(ax - sw * .22, sy + h * .05); g.lineTo(mx, sy - h * .05); g.closePath(); g.fill();
    g.fillStyle = '#bcd0dc'; g.beginPath(); g.moveTo(ax, ay); g.lineTo(mx, sy - h * .05); g.lineTo(ax + sw * .3, sy + h * .05); g.lineTo(ax + sw * .62, sy - h * .06); g.lineTo(ax + sw * 1.0, sy); g.closePath(); g.fill();
  }
}
function nGround(g, rn, ty, se){                 /* miękkie plamy koloru + ziarno: „malowane” podłoże */
  var win = se === 3, i, lt, dk;
  if (ty === 0 || ty === 1){ lt = '170,225,255'; dk = '0,40,100'; }
  else if (ty === 2){ lt = '255,244,200'; dk = '170,110,40'; }
  else if (ty === 3){ lt = win ? '255,255,255' : '150,200,110'; dk = win ? '110,140,165' : '10,50,25'; }
  else if (ty === 4){ lt = '220,230,235'; dk = '60,70,80'; }
  else if (ty === 6){ lt = '255,252,230'; dk = '176,145,88'; }
  else if (ty === 7){ lt = win ? '210,225,225' : '150,190,110'; dk = '50,40,25'; }
  else { lt = win ? '255,255,255' : se === 2 ? '255,226,140' : '236,255,176'; dk = win ? '120,150,180' : se === 2 ? '130,90,30' : '40,110,45'; }
  var wat = ty < 2;
  for (i = 0; i < 7; i++) gBlot(g, (rn() - .5) * 40, (rn() - .5) * 40, 8 + rn() * 10, i % 2 ? lt : dk, wat ? (i % 2 ? .08 : .07) : (i % 2 ? .24 : .14));
  if (!wat) for (i = 0; i < 26; i++){ g.fillStyle = i % 2 ? 'rgba(255,255,240,.16)' : 'rgba(10,30,10,.11)'; g.fillRect((rn() - .5) * 40, (rn() - .5) * 40, 1.1, 1.1); }
}
/* --- poszczególne tereny (rysowane w lokalnym układzie ±19; T = przesunięcie/skala kopii „drobnego krajobrazu”) --- */
function nArtPlains(g, rn, v, se, T){
  var win = se === 3, i, j, x, y;
  var hl = win ? ['#fbfdfe', '#cfdde6'] : se === 2 ? ['#e9d47e', '#b79a46'] : ['#c9ee92', '#7fbf55'];
  for (i = 0; i < 2; i++){ x = -9 + i * 17 + (rn() - .5) * 4; y = 10 + rn() * 4; if (!nW(T, x, y, 7)) nHill(g, x, y, 9 + rn() * 3, 4 + rn() * 2, hl[0], hl[1]); }
  if (v % 4 === 0){
    var cols = win ? ['#f4f8fa', '#e0eaf0', '#eef4f7'] : se === 2 ? ['#e6c55c', '#d1a13c', '#c28c32'] : ['#9fd464', '#dad466', '#7fbc53'];
    for (j = 0; j < 3; j++){
      g.save(); g.translate(-10 + j * 8, -1); g.rotate(-.38);
      g.fillStyle = cols[j]; g.fillRect(-3.8, -13, 7.6, 26);
      g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(-3.8, -13, 1.3, 26);
      g.strokeStyle = 'rgba(60,40,10,.26)'; g.lineWidth = .7;
      for (var k = -2; k <= 2; k++){ g.beginPath(); g.moveTo(k * 1.5, -13); g.lineTo(k * 1.5, 13); g.stroke(); }
      g.restore();
    }
  } else {
    var tc = win ? 'rgba(120,140,120,.8)' : se === 2 ? '#8a7a2c' : '#4e8b34', tc2 = win ? 'rgba(150,170,150,.8)' : se === 2 ? '#b09337' : '#76b34c';
    for (i = 0; i < 12; i++){ x = (rn() - .5) * 33; y = (rn() - .5) * 28 + 2; if (!nW(T, x, y, 2)) gTuft(g, x, y, i % 3 ? tc : tc2); }
    if (win){ for (i = 0; i < 4; i++){ x = (rn() - .5) * 26; y = (rn() - .5) * 26; if (!nW(T, x, y, 3)) { gEll(g, x + .8, y + .8, 4.6 + rn() * 4, 2 + rn() * 1.4, 'rgba(120,150,185,.28)'); gEll(g, x, y, 4.4 + rn() * 4, 1.8 + rn() * 1.4, 'rgba(255,255,255,.92)'); } } }
    else if (se <= 1){ var fc = ['#ffffff', '#ffd54f', '#f48fb1', '#ce93d8']; for (i = 0; i < 8; i++){ x = (rn() - .5) * 28; y = (rn() - .5) * 26; if (!nW(T, x, y, 2)){ gEll(g, x, y, 1.5, 1.5, fc[i % 4]); gEll(g, x, y, .5, .5, '#c9902a'); } } }
    if (v % 4 === 2 && !nW(T, 6, 4, 6)){ if (win) nPine(g, 6, 4, 10, '#3f8a68', '#2a6650', true); else nRound(g, 6, 3, 9, se === 2 ? '#eaa43c' : '#6cc46b', se === 2 ? '#b5572a' : '#2f8a3c'); }
    if (v % 4 === 3 && !nW(T, -8, 5, 5)){ nSh(g, -8, 6, 6, 2); nBall(g, -8, 4.5, 5, 3.4, win ? '#ffffff' : '#78c86a', win ? '#c9d9e0' : '#3d8a3c'); nBall(g, -2, 5.5, 3.4, 2.4, win ? '#ffffff' : '#6ab85c', win ? '#c9d9e0' : '#3d8a3c'); }
    if (v % 4 === 1 && !nW(T, 7, 5, 6)){ nSh(g, 7, 7, 6, 2); g.fillStyle = se === 2 ? '#d6b14a' : '#e2c25a'; g.beginPath(); g.moveTo(2.5, 7); g.quadraticCurveTo(3, -2, 7, -3); g.quadraticCurveTo(11, -2, 11.5, 7); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.moveTo(2.5, 7); g.quadraticCurveTo(3, -2, 7, -3); g.quadraticCurveTo(6, 2, 6, 7); g.closePath(); g.fill(); }
  }
}
function nArtForest(g, rn, v, se, T){
  var spots = [[-11, -8], [1, -13], [11, -7], [-13, 3], [-3, -2], [9, 4], [-6, 11], [4, 12], [14, -1]], i, list = [], win = se === 3;
  for (i = 0; i < spots.length; i++){ var tr = [spots[i][0] + (rn() - .5) * 4, spots[i][1] + (rn() - .5) * 3, 9 + rn() * 4, rn()]; if (!nW(T, tr[0], tr[1], 3)) list.push(tr); }
  list.sort(function(a, b){ return a[1] - b[1]; });
  for (i = 0; i < list.length; i++){
    var t = list[i], decid = (t[3] < .4 && !win) || (se === 2 && t[3] < .6);
    if (decid){ var A = se === 2 ? [['#f0b04a', '#c4682a'], ['#e48f33', '#b5472a'], ['#d8b230', '#9a7d1c']][i % 3] : [['#6cc46b', '#2f8a3c'], ['#5cb85f', '#2a7a38']][i % 2]; nRound(g, t[0], t[1], t[2] * .85, A[0], A[1]); }
    else nPine(g, t[0], t[1], t[2], win ? '#4a9170' : '#379653', win ? '#2d6a53' : '#216a38', win);
  }
  if (v % 3 === 0 && !win && !nW(T, 0, 14, 4)){ gEll(g, -1, 15, 4, 1.8, 'rgba(0,0,0,.2)'); gEll(g, -1, 14, 3.4, 2, '#d9c7a8'); gEll(g, -1, 13.2, 3.4, 1.5, '#d94f3a'); gEll(g, -2, 13, .7, .6, '#fff'); gEll(g, 0, 13.4, .6, .5, '#fff'); }
}
function nArtMountain(g, rn, v, se, T){
  var sn = se === 3 ? .74 : se === 1 ? .3 : .42, cL = se === 3 ? '#b7c6ce' : '#a4b0b7', cD = se === 3 ? '#6d8190' : '#58656e', i;
  gEll(g, 0, 11, 19, 5, 'rgba(10,20,30,.2)');
  nPeak(g, -12, 11, 9, 14 + rn() * 3, sn, cL, cD);
  nPeak(g, 12, 10, 10, 17 + rn() * 3, sn, cL, cD);
  nPeak(g, -1, 12, 15, 25 + rn() * 3, sn, cL, cD);
  for (i = 0; i < 3; i++) nRock(g, (rn() - .5) * 30, 14 + rn() * 2, 2 + rn() * 1.4, '#8a9298');
  if (se !== 3) for (i = 0; i < 3; i++){ var px = -15 + i * 15 + rn() * 3; nPine(g, px, 16, 6, '#3a8a50', '#25683a', false); }
}
function nArtDesert(g, rn, v, se, T){
  var i, x, y;
  for (i = 0; i < 3; i++){
    y = -9 + i * 9 + (rn() - .5) * 3; x = (rn() - .5) * 8;
    var gr = g.createLinearGradient(x - 20, y - 6, x + 20, y + 8); gr.addColorStop(0, 'rgba(255,243,196,.75)'); gr.addColorStop(.55, 'rgba(236,196,120,.35)'); gr.addColorStop(1, 'rgba(160,105,40,.38)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(x - 20, y + 8); g.quadraticCurveTo(x - 6, y - 9, x + 20, y + 8); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,250,220,.7)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x - 17, y + 5); g.quadraticCurveTo(x - 7, y - 6.5, x + 2, y - 3.4); g.stroke();
  }
  g.strokeStyle = 'rgba(150,100,45,.26)'; g.lineWidth = .8;
  for (i = 0; i < 4; i++){ y = -12 + i * 8 + rn() * 3; g.beginPath(); g.moveTo(-14, y); g.quadraticCurveTo(-6, y - 2.5, 0, y); g.quadraticCurveTo(6, y + 2.5, 14, y); g.stroke(); }
  if (v % 3 === 0){
    var cx0 = 7 + rn() * 3, cy0 = 6;
    nSh(g, cx0, cy0 + 1, 5, 1.8);
    g.lineCap = 'round'; g.strokeStyle = '#4f9a4c'; g.lineWidth = 3.2; g.beginPath(); g.moveTo(cx0, cy0); g.lineTo(cx0, cy0 - 12); g.stroke();
    g.lineWidth = 2.2; g.beginPath(); g.moveTo(cx0, cy0 - 4); g.lineTo(cx0 - 4.4, cy0 - 4); g.lineTo(cx0 - 4.4, cy0 - 8.5); g.moveTo(cx0, cy0 - 6); g.lineTo(cx0 + 4.2, cy0 - 6); g.lineTo(cx0 + 4.2, cy0 - 10); g.stroke();
    g.strokeStyle = 'rgba(190,255,170,.4)'; g.lineWidth = .9; g.beginPath(); g.moveTo(cx0 - .8, cy0); g.lineTo(cx0 - .8, cy0 - 11); g.stroke(); g.lineCap = 'butt';
    gEll(g, cx0, cy0 - 12.4, 1.2, 1, '#f28fb0');
  } else { for (i = 0; i < 3; i++) nRock(g, (rn() - .5) * 28, (rn() - .5) * 24 + 5, 2.4 + rn(), '#b49468'); }
}
function nArtCoast(g, rn, v, se, T){
  var i, x, y, win = se === 3;
  g.strokeStyle = win ? 'rgba(150,170,185,.3)' : 'rgba(190,160,100,.34)'; g.lineWidth = .8;
  for (i = 0; i < 4; i++){ y = -12 + i * 8 + (rn() - .5) * 2; g.beginPath(); g.moveTo(-17, y); g.quadraticCurveTo(-7, y - 2.2, 2, y); g.quadraticCurveTo(10, y + 2.2, 17, y); g.stroke(); }
  for (i = 0; i < 30; i++){ x = (rn() - .5) * 36; y = (rn() - .5) * 36; if (nW(T, x, y, 1)) continue; g.fillStyle = i % 3 ? 'rgba(130,105,62,.34)' : 'rgba(255,250,230,.8)'; g.fillRect(x, y, 1, 1); }
  for (i = 0; i < 3; i++){ x = (rn() - .5) * 28; y = (rn() - .5) * 26 + 3; if (nW(T, x, y, 3)) continue; nRock(g, x, y, 2.6, i % 2 ? '#a89f92' : '#c9c0b0'); }
  if (v % 2 === 1 && !nW(T, 9, -5, 3)){ g.fillStyle = '#f4b9a8'; g.beginPath(); for (i = 0; i < 10; i++){ var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 1.1 : 2.8; g[i ? 'lineTo' : 'moveTo'](9 + rr * Math.cos(a), -5 + rr * Math.sin(a)); } g.closePath(); g.fill(); }
  if (v % 3 === 0 && !win && !nW(T, -7, 2, 4)){
    nSh(g, -4, 8, 6, 1.8);
    g.strokeStyle = '#6b4a2a'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(-6, 7); g.quadraticCurveTo(-4, -3, -7, -9); g.stroke();
    for (i = 0; i < 6; i++){ var an = -2.8 + i * .55; g.strokeStyle = i % 2 ? '#2f8a46' : '#46a85c'; g.lineWidth = 1.7; g.beginPath(); g.moveTo(-7, -9); g.quadraticCurveTo(-7 + Math.cos(an) * 5, -9 + Math.sin(an) * 4 - 2, -7 + Math.cos(an) * 9, -9 + Math.sin(an) * 7 + 2); g.stroke(); }
    gEll(g, -7, -8.5, 1.2, 1.2, '#7b5a34');
  }
}
function nArtSwamp(g, rn, v, se, T){
  var i, win = se === 3, wc = win ? '#8aa6ac' : '#3f6b70';
  for (i = 0; i < 3; i++){
    var x = (rn() - .5) * 22, y = (rn() - .5) * 22, rx = 7 + rn() * 3, ry = 3.6 + rn() * 1.5;
    gEll(g, x, y + .8, rx + 1.8, ry + 1.4, 'rgba(40,35,20,.34)');
    var pg = g.createRadialGradient(x - 1, y - 1, 1, x, y, rx); pg.addColorStop(0, win ? '#b9ced2' : '#66a096'); pg.addColorStop(.65, wc); pg.addColorStop(1, win ? '#7a949a' : '#2e5558');
    g.fillStyle = pg; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill();
    gEll(g, x - 2, y - 1.2, rx * .5, ry * .3, 'rgba(255,255,255,.22)');
    g.strokeStyle = 'rgba(215,238,228,.34)'; g.lineWidth = .7; g.beginPath(); g.ellipse(x + 1, y + .6, rx * .58, ry * .55, 0, 0, 7); g.stroke();
  }
  for (i = 0; i < 3; i++){ var lx = (rn() - .5) * 22, ly = (rn() - .5) * 20; g.fillStyle = win ? '#c6d6cc' : '#58a84e'; g.beginPath(); g.moveTo(lx, ly); g.arc(lx, ly, 2.5, .4, 5.9); g.closePath(); g.fill(); if (!win) gEll(g, lx - .6, ly - .5, 1.1, .7, 'rgba(255,255,255,.28)'); }
  for (i = 0; i < 3; i++) gReed(g, -12 + i * 11 + (rn() - .5) * 4, 11 + (rn() - .5) * 4);
  if (!win) gBlot(g, 4, 2, 14, '225,240,225', .13);
  if (v % 3 === 1){ nSh(g, 9.5, -1, 4, 1.5); g.fillStyle = '#5a4630'; g.fillRect(8, -10, 3, 8); g.fillStyle = '#7a6444'; g.fillRect(7, -11, 5, 2.5); }
}
function nArtWater(g, rn, v, se, lake, T){
  var i, x, y, w;
  g.lineCap = 'round';
  for (i = 0; i < 5; i++){
    x = (rn() - .5) * 28; y = (rn() - .5) * 30; w = 4 + rn() * 5;
    g.lineWidth = 1.5; g.strokeStyle = 'rgba(0,40,95,.16)'; g.beginPath(); g.moveTo(x - w, y + 1.4); g.quadraticCurveTo(x - w / 2, y - 1.2, x, y + 1.4); g.quadraticCurveTo(x + w / 2, y + 4, x + w, y + 1.4); g.stroke();
    g.lineWidth = 1.2; g.strokeStyle = lake ? 'rgba(255,255,255,.5)' : 'rgba(210,240,255,.46)'; g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x - w / 2, y - 2.6, x, y); g.quadraticCurveTo(x + w / 2, y + 2.6, x + w, y); g.stroke();
  }
  g.fillStyle = 'rgba(255,255,255,.8)';
  for (i = 0; i < 3; i++){ x = (rn() - .5) * 26; y = (rn() - .5) * 26; g.fillRect(x - 1.5, y - .4, 3, .8); g.fillRect(x - .4, y - 1.5, .8, 3); }
  g.lineCap = 'butt';
}
function nLight(g, ty, mask){
  var wat = ty < 2, k;
  var gr = g.createLinearGradient(-W * .45, -R, W * .45, R);
  gr.addColorStop(0, 'rgba(255,248,220,' + (wat ? .05 : .13) + ')'); gr.addColorStop(.55, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(14,26,50,' + (wat ? .06 : .15) + ')');
  g.fillStyle = gr; g.fillRect(-W, -R - 3, 2 * W, 2 * R + 6);
  if (wat) return;
  var vg = g.createRadialGradient(0, 0, R * .55, 0, 0, R * 1.05); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,20,10,.08)');
  g.fillStyle = vg; g.fillRect(-W, -R - 3, 2 * W, 2 * R + 6);
  g.lineCap = 'round'; g.lineWidth = 1.1;
  for (k = 0; k < 6; k++){
    if (mask >> k & 1) continue;   /* przy wodzie rysuje brzeg, nie faza */
    var a1 = Math.PI / 180 * (60 * k - 30), a2 = a1 + Math.PI / 3, rr = R - 1.1;
    g.strokeStyle = k >= 3 ? 'rgba(255,255,240,.2)' : 'rgba(10,20,40,.18)';
    g.beginPath(); g.moveTo(rr * Math.cos(a1), rr * Math.sin(a1)); g.lineTo(rr * Math.cos(a2), rr * Math.sin(a2)); g.stroke();
  }
  g.lineCap = 'butt';
}
function gNovaTerrain(g, ty, v, se, mask, lake){
  var rn = gRng(ty * 977 + v * 131 + 7), P = gPal(ty, se), i;
  g.save(); gHexPath(g, R + .6); g.clip();
  g.fillStyle = gLin(g, -45, -60, 45, 60, P[0], P[1]); g.fillRect(-W, -R - 3, 2 * W, 2 * R + 6);
  nGround(g, rn, ty, se);
  GS = null; if (mask) gShore(g, mask, lake | 0, se, v);
  /* „wrażenie ogromnej mapy”: ten sam krajobraz w 5 mniejszych kopiach (jak w imperia-awans.js); wybrzeże – jedna duża kopia */
  var spots = ty === 6 ? [[0, 0, 1]] : [[-.42, -.3, .5], [.42, -.3, .5], [-.42, .32, .5], [.42, .32, .5], [0, 0, .5]];
  for (i = 0; i < spots.length; i++){
    var sp = spots[i], T = {ox: sp[0] * R, oy: sp[1] * R, sc: sp[2]};
    g.save(); g.translate(T.ox, T.oy); g.scale(T.sc, T.sc);
    if (ty === 0) nArtWater(g, rn, v, se, false, T);
    else if (ty === 1) nArtWater(g, rn, v, se, true, T);
    else if (ty === 2) nArtDesert(g, rn, v, se, T);
    else if (ty === 3) nArtForest(g, rn, v, se, T);
    else if (ty === 4) nArtMountain(g, rn, v, se, T);
    else if (ty === 6) nArtCoast(g, rn, v, se, T);
    else if (ty === 7) nArtSwamp(g, rn, v, se, T);
    else nArtPlains(g, rn, v, se, T);
    g.restore();
  }
  nLight(g, ty, mask | 0);
  g.restore(); GS = null;
}

/* ======================================================================
   STYL „PROSTY” – płaskie kolory pól, kilka prostych kształtów zamiast szczegółowej grafiki, cienka siatka
   ====================================================================== */
function gPalFlat(ty, se){
  var c;
  switch (ty){
    case 0: c = se === 3 ? '#6f9fc9' : '#3f7fbf'; break;
    case 1: c = se === 3 ? '#9cc9e0' : '#6fb4e0'; break;
    case 2: c = se === 3 ? '#efe1b4' : '#ecd391'; break;
    case 3: c = ['#6aa86a', '#5ea05f', '#b09a52', '#dfe8ea'][se]; break;
    case 4: c = se === 3 ? '#dde3e6' : '#a9aeb2'; break;
    case 6: c = '#f3e6b8'; break;
    case 7: c = se === 3 ? '#b5c2bb' : '#7fa584'; break;
    default: c = ['#aad680', '#9ccf70', '#d4c079', '#eef3f6'][se];
  }
  return [c, c];
}
function gFlatTerrain(g, ty, v, se, mask, lake){
  var P = gPalFlat(ty, se)[0], rn = gRng(ty * 977 + v * 131 + 7), win = se === 3, i, k, x, y;
  g.save(); gHexPath(g, R + .6); g.clip();
  g.fillStyle = P; g.fillRect(-W, -R - 3, 2 * W, 2 * R + 6);
  GS = null; var gf0 = GFOAM; GFOAM = 0;
  try { if (mask) gShore(g, mask, lake | 0, se, v); } finally { GFOAM = gf0; }
  var dk = gShade(P, -.2), lt = gShade(P, .28);
  function wet(px, py, m){ return gWet(px, py, m || 0); }
  if (ty === 3){
    for (i = 0; i < 4; i++){ x = [-9, 7, -1, 10][i] + (rn() - .5) * 3; y = [2, -3, 9, 8][i] + (rn() - .5) * 3; if (wet(x, y, 6)) continue;
      g.fillStyle = win ? '#8aa79b' : dk; g.beginPath(); g.moveTo(x, y - 13); g.lineTo(x + 6, y + 3); g.lineTo(x - 6, y + 3); g.closePath(); g.fill();
      if (win){ g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x, y - 13); g.lineTo(x + 2.6, y - 6); g.lineTo(x - 2.6, y - 6); g.closePath(); g.fill(); } }
  } else if (ty === 4){
    g.fillStyle = dk; g.beginPath(); g.moveTo(-15, 9); g.lineTo(-5, -9); g.lineTo(5, 9); g.closePath(); g.fill();
    g.fillStyle = gShade(P, -.35); g.beginPath(); g.moveTo(-2, 9); g.lineTo(8, -13); g.lineTo(18, 9); g.closePath(); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(8, -13); g.lineTo(12.2, -4); g.lineTo(3.8, -4); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(-5, -9); g.lineTo(-2, -3); g.lineTo(-8, -3); g.closePath(); g.fill();
  } else if (ty === 2 || ty === 6){
    g.strokeStyle = dk; g.lineWidth = 1.3; g.lineCap = 'round';
    for (i = 0; i < 2; i++){ y = -4 + i * 10 + (rn() - .5) * 3; if (wet(0, y, 6)) continue; g.beginPath(); g.moveTo(-11, y); g.quadraticCurveTo(-5, y - 4, 0, y); g.quadraticCurveTo(5, y + 4, 11, y); g.stroke(); }
    g.lineCap = 'butt';
  } else if (ty === 7){
    g.fillStyle = gShade(P, -.3);
    for (i = 0; i < 2; i++){ x = -6 + i * 12; y = 3 - i * 7; if (wet(x, y, 6)) continue; g.beginPath(); g.ellipse(x, y, 6, 2.6, 0, 0, 7); g.fill(); }
    g.strokeStyle = dk; g.lineWidth = 1.2; g.beginPath(); for (i = 0; i < 3; i++){ x = -10 + i * 9; y = 11 - (i % 2) * 3; if (wet(x, y, 4)) continue; g.moveTo(x, y); g.lineTo(x, y - 7); } g.stroke();
  } else if (ty < 2){
    g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 1.3; g.lineCap = 'round';
    for (i = 0; i < 2; i++){ x = -3 + i * 6 + (rn() - .5) * 4; y = -6 + i * 12; g.beginPath(); g.moveTo(x - 6, y); g.quadraticCurveTo(x - 3, y - 2.4, x, y); g.quadraticCurveTo(x + 3, y + 2.4, x + 6, y); g.stroke(); }
    g.lineCap = 'butt';
  } else {
    g.strokeStyle = win ? '#b9c9d2' : dk; g.lineWidth = 1.2; g.lineCap = 'round'; g.beginPath();
    for (i = 0; i < 3; i++){ x = (rn() - .5) * 26; y = (rn() - .5) * 22 + 2; if (wet(x, y, 4)) continue; g.moveTo(x, y); g.lineTo(x - 1.6, y - 4); g.moveTo(x, y); g.lineTo(x + 1.6, y - 4); }
    g.stroke(); g.lineCap = 'butt';
  }
  /* cienka siatka pól (bez krawędzi przy wodzie) */
  g.lineWidth = 1; g.strokeStyle = ty < 2 ? 'rgba(255,255,255,.14)' : 'rgba(0,0,0,.13)';
  for (k = 0; k < 6; k++){
    if (mask >> k & 1) continue;
    var a1 = Math.PI / 180 * (60 * k - 30), a2 = a1 + Math.PI / 3, rr = R - .5;
    g.beginPath(); g.moveTo(rr * Math.cos(a1), rr * Math.sin(a1)); g.lineTo(rr * Math.cos(a2), rr * Math.sin(a2)); g.stroke();
  }
  g.restore(); GS = null;
}

/* ======================================================================
   STYL „ATLAS” – ręcznie malowana mapa: pergamin, akwarelowe plamy pigmentu, atramentowe kontury
   i odręczne znaki terenu (drzewa, góry z kreskowaniem, wydmy, trzciny, poletka).
   Przełącznik: panel „✨ Efekty” → Styl grafiki → Atlas (opcja IFX.opt.atlas).
   Jednostki, budynki i granice rysuje w tym stylu gałąź „Nowy”; pozostałe style zostają nietknięte.
   ====================================================================== */
function gPalAtlas(ty, se){
  switch (ty){
    case 0: return se === 3 ? ['#a4c6d0', '#86adba'] : ['#5b9ab2', '#3c7b98'];
    case 1: return se === 3 ? ['#c0dbe0', '#a2c4cc'] : ['#86bfc7', '#62a2b2'];
    case 2: return se === 3 ? ['#f0e1c2', '#dcc79c'] : ['#edd49f', '#d8b472'];
    case 3: return [['#9dc07b', '#79a05d'], ['#86ae68', '#648d4e'], ['#cba65a', '#a8803e'], ['#e3e9e4', '#bfcdca']][se];
    case 4: return se === 3 ? ['#ddd9d0', '#bcb7ad'] : ['#b9ab90', '#988b74'];
    case 6: return ['#f1e1b2', '#ddc78e'];
    case 7: return se === 3 ? ['#bcc5b8', '#9da99d'] : se === 2 ? ['#9b9a63', '#777a4b'] : ['#8fa06c', '#6f8458'];
    default: return [['#c4da90', '#a6c474'], ['#b6d280', '#98b968'], ['#ddc587', '#bfa461'], ['#f1f0e8', '#d9dbd3']][se];
  }
}
function aInk(se){ return se === 3 ? '#42505c' : '#3a2c1e'; }
/* czy punkt (z marginesem m) leży wewnątrz heksa */
function aIn(x, y, m){ return Math.abs(x) <= W / 2 - m && Math.abs(y) + Math.abs(x) * R / W <= R - m; }
/* losowe punkty w heksie (rozstaw >= gap, poza wodą brzegu; h = wysokość znaku ponad punktem), posortowane od góry do dołu */
function aPts(rn, n, gap, m, wetM, h){
  var out = [], tries = 0, i, x, y, ok, dx, dy;
  while (out.length < n && tries++ < n * 50){
    x = (rn() - .5) * W; y = (rn() - .5) * 2 * R;
    if (!aIn(x, y, m) || (h && !aIn(x, y - h, 1))) continue;
    if (wetM >= 0 && gWet(x, y, wetM)) continue;
    ok = true;
    for (i = 0; i < out.length; i++){ dx = out[i][0] - x; dy = out[i][1] - y; if (dx * dx + dy * dy < gap * gap){ ok = false; break; } }
    if (ok) out.push([x, y]);
  }
  out.sort(function(a, b){ return a[1] - b[1]; });
  return out;
}
/* kropkowanie (ziarno piasku / pigmentu) */
function aDots(g, rn, n, m, wetM, col, r0, r1){
  var i, x, y; g.fillStyle = col;
  for (i = 0; i < n; i++){
    x = (rn() - .5) * W; y = (rn() - .5) * 2 * R;
    if (!aIn(x, y, m) || (wetM >= 0 && gWet(x, y, wetM))) continue;
    g.beginPath(); g.arc(x, y, r0 + rn() * (r1 - r0), 0, 7); g.fill();
  }
}
function aRipple(g, x, y, w, col){
  g.strokeStyle = col; g.lineWidth = .85; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x - w * .5, y - w * .62, x, y); g.quadraticCurveTo(x + w * .5, y - w * .62, x + w, y); g.stroke();
  g.lineCap = 'butt';
}
function aTuft(g, x, y, s, col){
  g.strokeStyle = col; g.lineWidth = .75; g.lineCap = 'round'; g.beginPath();
  g.moveTo(x, y); g.quadraticCurveTo(x - s * .2, y - s * .6, x - s * .6, y - s);
  g.moveTo(x, y); g.lineTo(x, y - s * 1.15);
  g.moveTo(x, y); g.quadraticCurveTo(x + s * .2, y - s * .6, x + s * .6, y - s * .95);
  g.stroke(); g.lineCap = 'butt';
}
function aReed(g, x, y, s, ink, leaf){
  var j; g.lineCap = 'round'; g.lineWidth = .85; g.strokeStyle = leaf;
  for (j = -1; j <= 1; j++){ g.beginPath(); g.moveTo(x + j * s * .35, y); g.quadraticCurveTo(x + j * s * .5, y - s * .6, x + j * s * .75, y - s * 1.15); g.stroke(); }
  g.fillStyle = '#7a5530'; g.strokeStyle = gRgba(ink, .7); g.lineWidth = .45;
  g.beginPath(); g.ellipse(x, y - s * .95, s * .1, s * .26, 0, 0, 7); g.fill(); g.stroke();
  g.lineCap = 'butt';
}
function aPond(g, x, y, rx, ry, wc, ink){
  g.fillStyle = wc; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill();
  g.strokeStyle = gRgba(ink, .6); g.lineWidth = .7; g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = .6; g.beginPath(); g.ellipse(x - rx * .15, y - ry * .15, rx * .55, ry * .4, 0, Math.PI * 1.1, Math.PI * 1.85); g.stroke();
}
function aField(g, x, y, w, h, col){
  g.beginPath(); g.moveTo(x - w, y); g.lineTo(x - w * .6, y - h); g.lineTo(x + w, y - h * .85); g.lineTo(x + w * .7, y + h * .1); g.closePath();
  g.fillStyle = 'rgba(255,255,240,.16)'; g.fill(); g.strokeStyle = gRgba(col, .55); g.lineWidth = .6; g.stroke();
  g.strokeStyle = gRgba(col, .38); g.lineWidth = .5; g.beginPath();
  for (var i = 1; i < 5; i++){ var t = i / 5; g.moveTo(x - w + (w * .4) * t, y - h * t); g.lineTo(x + w * .7 + (w * .3) * t, y + h * .1 - h * .95 * t); }
  g.stroke();
}
function aCactus(g, x, y, s, ink, leaf){
  var pass, w;
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (pass = 0; pass < 2; pass++){
    g.strokeStyle = pass ? leaf : ink; w = pass ? 1.7 : 3.1; g.lineWidth = w;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - s);
    g.moveTo(x, y - s * .42); g.lineTo(x - s * .4, y - s * .42); g.lineTo(x - s * .4, y - s * .78);
    g.moveTo(x, y - s * .58); g.lineTo(x + s * .4, y - s * .58); g.lineTo(x + s * .4, y - s * .92);
    g.stroke();
  }
  g.lineCap = 'butt'; g.lineJoin = 'miter';
}
function aDune(g, x, y, w, h, c1, c2, ink){
  var px = x + w * .15, py = y - h;
  g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x - w * .5, y - h * 1.05, px, py); g.quadraticCurveTo(x + w * .45, y - h * .5, x + w, y); g.closePath();
  g.fillStyle = c1; g.fill();
  g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(x + w * .45, y - h * .5, x + w, y); g.lineTo(px - w * .05, y); g.closePath();
  g.fillStyle = c2; g.fill();
  g.strokeStyle = gRgba(ink, .72); g.lineWidth = .85; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x - w * .5, y - h * 1.05, px, py); g.quadraticCurveTo(x + w * .45, y - h * .5, x + w, y); g.stroke();
  g.lineCap = 'butt';
}
function aTree(g, x, y, s, c1, c2, ink){        /* drzewo liściaste: sylweta w atramencie + akwarelowa korona */
  var cs = [[-s * .26, -s * .7, s * .34], [s * .26, -s * .68, s * .33], [0, -s * 1.0, s * .4]], i, c, gr;
  g.fillStyle = ink; g.fillRect(x - s * .06, y - s * .5, s * .12, s * .5);
  for (i = 0; i < 3; i++){ c = cs[i]; g.beginPath(); g.arc(x + c[0], y + c[1], c[2] + .7, 0, 7); g.fill(); }
  for (i = 0; i < 3; i++){
    c = cs[i]; gr = g.createRadialGradient(x + c[0] - c[2] * .4, y + c[1] - c[2] * .4, c[2] * .1, x + c[0], y + c[1], c[2]);
    gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.beginPath(); g.arc(x + c[0], y + c[1], c[2], 0, 7); g.fill();
  }
  g.strokeStyle = gRgba(ink, .45); g.lineWidth = .55; g.lineCap = 'round'; g.beginPath();
  g.moveTo(x + s * .2, y - s * .62); g.lineTo(x + s * .36, y - s * .46);
  g.moveTo(x + s * .08, y - s * .8); g.lineTo(x + s * .22, y - s * .66);
  g.moveTo(x - s * .1, y - s * .48); g.lineTo(x + s * .02, y - s * .38);
  g.stroke(); g.lineCap = 'butt';
}
function aPine(g, x, y, s, c1, c2, ink, snow){  /* świerk: trzy piętra, kreskowana prawa strona */
  var i, by, w, top;
  g.fillStyle = ink; g.fillRect(x - s * .06, y - s * .2, s * .12, s * .25);
  g.lineJoin = 'round';
  for (i = 0; i < 3; i++){
    by = y - s * .12 - i * s * .36; w = s * (.5 - i * .1); top = by - s * .62;
    g.beginPath(); g.moveTo(x, top); g.lineTo(x + w, by); g.lineTo(x + w * .35, by - s * .06); g.lineTo(x, by + s * .04); g.lineTo(x - w * .35, by - s * .06); g.lineTo(x - w, by); g.closePath();
    g.fillStyle = gLin(g, x - w, top, x + w, by, c1, c2); g.fill();
    g.strokeStyle = ink; g.lineWidth = .8; g.stroke();
    g.strokeStyle = gRgba(ink, .42); g.lineWidth = .5; g.beginPath();
    g.moveTo(x + w * .22, by - s * .34); g.lineTo(x + w * .52, by - s * .08);
    g.moveTo(x + w * .06, by - s * .2); g.lineTo(x + w * .26, by - s * .02);
    g.stroke();
    if (snow){
      g.fillStyle = 'rgba(255,255,252,.93)'; g.beginPath(); g.moveTo(x, top); g.lineTo(x - w * .5, top + (by - top) * .55);
      g.lineTo(x - w * .12, top + (by - top) * .44); g.lineTo(x + w * .18, top + (by - top) * .58); g.lineTo(x + w * .5, top + (by - top) * .55); g.closePath(); g.fill();
    }
  }
  g.lineJoin = 'miter';
}
function aMount(g, x, y, w, h, sf, c1, c2, ink, rn){   /* góra: jasna lewa ściana, ciemna prawa z kreskowaniem, śnieżna czapa, atramentowy obrys */
  var ax = x + (rn() - .5) * w * .22, ay = y - h, mx = x + w * .1, i, t;
  var lx = x - w, l1x = x - w * .52, l1y = y - h * .56, l2x = ax - w * .1, l2y = ay + h * .14;
  var r1x = ax + w * .3, r1y = y - h * .5, r2x = ax + w * .52, r2y = y - h * .36, rx = x + w;
  g.beginPath(); g.moveTo(lx, y); g.lineTo(l1x, l1y); g.lineTo(l2x, l2y); g.lineTo(ax, ay); g.lineTo(mx, y); g.closePath();
  g.fillStyle = gLin(g, lx, ay, mx, y, c1, gShade(c1, -.1)); g.fill();
  g.beginPath(); g.moveTo(mx, y); g.lineTo(ax, ay); g.lineTo(r1x, r1y); g.lineTo(r2x, r2y); g.lineTo(rx, y); g.closePath();
  g.fillStyle = gLin(g, ax, ay, rx, y, c2, gShade(c2, -.12)); g.fill();
  if (sf > 0){
    var s1 = Math.min(1, sf * 1.5), f = Math.min(1, sf * 1.2);
    var A = [l2x + (l1x - l2x) * s1, l2y + (l1y - l2y) * s1], B = [ax + (mx - ax) * f, ay + (y - ay) * f], C = [ax + (r1x - ax) * s1, ay + (r1y - ay) * s1];
    g.beginPath(); g.moveTo(ax, ay); g.lineTo(l2x, l2y); g.lineTo(A[0], A[1]);
    g.lineTo(A[0] + (B[0] - A[0]) * .3, A[1] + (B[1] - A[1]) * .3 + h * .07);
    g.lineTo(A[0] + (B[0] - A[0]) * .62, A[1] + (B[1] - A[1]) * .62 - h * .03);
    g.lineTo(B[0], B[1] + h * .05);
    g.lineTo(B[0] + (C[0] - B[0]) * .5, B[1] + (C[1] - B[1]) * .5 + h * .06);
    g.lineTo(C[0], C[1]); g.closePath();
    g.fillStyle = 'rgba(253,253,248,.97)'; g.fill();
    g.beginPath(); g.moveTo(ax, ay); g.lineTo(B[0], B[1] + h * .05); g.lineTo(B[0] + (C[0] - B[0]) * .5, B[1] + (C[1] - B[1]) * .5 + h * .06); g.lineTo(C[0], C[1]); g.closePath();
    g.fillStyle = 'rgba(140,168,200,.34)'; g.fill();
  }
  g.strokeStyle = gRgba(ink, .5); g.lineWidth = .55; g.lineCap = 'round'; g.beginPath();
  for (i = 0; i < 6; i++){ t = (i + 1) / 7; var bx = mx + (rx - mx) * t; g.moveTo(bx, y - .6); g.lineTo(bx + (ax - bx) * .42, y - h * (.5 - t * .3)); }
  g.stroke();
  g.strokeStyle = ink; g.lineWidth = 1; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(lx, y); g.lineTo(l1x, l1y); g.lineTo(l2x, l2y); g.lineTo(ax, ay); g.lineTo(r1x, r1y); g.lineTo(r2x, r2y); g.lineTo(rx, y); g.stroke();
  g.strokeStyle = gRgba(ink, .65); g.lineWidth = .8; g.beginPath(); g.moveTo(ax, ay); g.lineTo(mx, y); g.stroke();
  g.strokeStyle = gRgba(ink, .3); g.lineWidth = .6; g.beginPath(); g.moveTo(lx - w * .12, y + .4); g.lineTo(rx + w * .12, y + .4); g.stroke();
  g.lineCap = 'butt'; g.lineJoin = 'miter';
}
/* Wysokie Góry: trzy duże, kreskowane szczyty (nakładka wystająca ponad pole) */
function gAtlasPeaks(g, v, se){
  var rn = gRng(8888 + v * 61 + se * 7), win = se === 3, ink = aInk(se), P = gPalAtlas(4, se);
  var ml = win ? '#eeece6' : gShade(P[0], .22), md = win ? '#b9b5ad' : gShade(P[1], -.24);
  [[-W * .22, R * .48, W * .21, R * 1.05], [W * .22, R * .52, W * .22, R * 1.18], [0, R * .58, W * .34, R * 2.05]].forEach(function(p){
    aMount(g, p[0], p[1], p[2], p[3], win ? .62 : .5, ml, md, ink, rn);
  });
}
/* linia brzegowa Atlasu: płycizna w akwareli, piaszczysty rąbek, atramentowy brzeg i równoległe „linie wody” */
function aShore(g, mask, lake, se, v){
  var rn = gRng(mask * 131 + lake * 17 + se * 7 + (v % 3) * 53 + 11), win = se === 3, ext = R / 2 + 10, k, j;
  GS = [null, null, null, null, null, null];
  for (k = 0; k < 6; k++) if (mask >> k & 1) GS[k] = {p1: rn() * 6.28, p2: rn() * 6.28, a1: 1.4 + rn() * 1.5, a2: .7 + rn()};
  function zone(k, off){ var P = GS[k], q = gShoreP(k, -ext, -5); g.moveTo(q[0], q[1]); for (var s = -ext; s <= ext + .01; s += GST){ q = gShoreP(k, s, gShoreD(P, s) + off); g.lineTo(q[0], q[1]); } q = gShoreP(k, ext, -5); g.lineTo(q[0], q[1]); g.closePath(); }
  function line(k, off){ var P = GS[k], q = gShoreP(k, -ext, gShoreD(P, -ext) + off); g.moveTo(q[0], q[1]); for (var s = -ext + GST; s <= ext + .01; s += GST){ q = gShoreP(k, s, gShoreD(P, s) + off); g.lineTo(q[0], q[1]); } }
  for (k = 0; k < 6; k++) if (GS[k]){
    g.beginPath(); zone(k, 4.4); g.fillStyle = win ? 'rgba(140,150,160,.2)' : 'rgba(176,138,80,.27)'; g.fill();
    var lk = lake >> k & 1, a = gShoreP(k, 0, 0), b = gShoreP(k, 0, SHORE_D + 3), gr = g.createLinearGradient(a[0], a[1], b[0], b[1]);
    if (win){ gr.addColorStop(0, 'rgba(150,188,200,.97)'); gr.addColorStop(.6, 'rgba(196,222,228,.94)'); gr.addColorStop(1, 'rgba(232,242,244,.9)'); }
    else { gr.addColorStop(0, lk ? 'rgba(98,168,178,.97)' : 'rgba(70,138,164,.97)'); gr.addColorStop(.55, 'rgba(128,190,196,.93)'); gr.addColorStop(1, 'rgba(210,232,212,.88)'); }
    g.beginPath(); zone(k, 0); g.fillStyle = gr; g.fill();
  }
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (k = 0; k < 6; k++) if (GS[k]){
    g.save();
    for (j = 0; j < 6; j++) if (j !== k && GS[j]){ g.beginPath(); g.rect(-70, -70, 140, 140); zone(j, .4); g.clip('evenodd'); }
    g.strokeStyle = win ? 'rgba(80,112,132,.3)' : 'rgba(30,84,116,.34)'; g.lineWidth = .7;
    g.beginPath(); line(k, -2.8); g.stroke();
    g.strokeStyle = win ? 'rgba(80,112,132,.16)' : 'rgba(30,84,116,.18)';
    g.beginPath(); line(k, -5.6); g.stroke();
    g.strokeStyle = gRgba(aInk(se), .86); g.lineWidth = 1.15;
    g.beginPath(); line(k, 0); g.stroke();
    g.restore();
  }
  g.lineCap = 'butt'; g.lineJoin = 'miter';
}
function gAtlasTerrain(g, ty, v, se, mask, lake){
  var P = gPalAtlas(ty, se), rn = gRng(ty * 977 + v * 131 + 7), win = se === 3, ink = aInk(se), wat = ty < 2, i, k, p, pts, x, y, s;
  g.save(); gHexPath(g, R + .6); g.clip();
  g.fillStyle = gLin(g, -45, -60, 45, 60, P[0], P[1]); g.fillRect(-W, -R - 3, 2 * W, 2 * R + 6);
  /* akwarelowe plamy pigmentu i prześwitujący papier */
  var dkc = wat ? '20,70,110' : ty === 2 ? '170,110,40' : ty === 3 ? '20,70,30' : ty === 4 ? '80,64,44' : ty === 6 ? '176,145,88' : ty === 7 ? '40,60,30' : '70,110,40';
  if (win && !wat) dkc = '110,135,160';
  var ltc = wat ? '215,240,244' : '255,249,228';
  for (i = 0; i < 8; i++) gBlot(g, (rn() - .5) * 42, (rn() - .5) * 42, 7 + rn() * 11, i % 2 ? ltc : dkc, i % 2 ? .26 : .13);
  g.lineWidth = .5; g.lineCap = 'round';
  for (i = 0; i < 24; i++){ x = (rn() - .5) * 42; y = (rn() - .5) * 42; g.strokeStyle = i % 3 ? 'rgba(110,84,50,.07)' : 'rgba(255,255,245,.14)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 1.5 + rn() * 3, y + (rn() - .5) * 2.4); g.stroke(); }
  g.lineCap = 'butt';
  GS = null; if (mask) aShore(g, mask, lake | 0, se, v);

  if (wat){                                         /* morze i jeziora: fale rysowane „łuczkami” */
    pts = aPts(rn, ty === 0 ? 7 : 5, 8, 4, -1, 0);
    for (i = 0; i < pts.length; i++){
      p = pts[i];
      aRipple(g, p[0], p[1], (ty === 0 ? 2.8 : 2.2) + rn() * 2.2, i % 2 ? (win ? 'rgba(255,255,255,.7)' : 'rgba(236,250,255,.62)') : (win ? 'rgba(70,100,125,.4)' : 'rgba(18,62,100,.38)'));
    }
    if (ty === 1){
      x = (rn() - .5) * 12; y = (rn() - .5) * 10; g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = .7;
      g.beginPath(); g.ellipse(x, y, 5.5, 2.2, 0, 0, 7); g.stroke(); g.beginPath(); g.ellipse(x, y, 9, 3.6, 0, 0, 7); g.stroke();
    }
  } else if (ty === 2){                             /* pustynia: wydmy, ziarno piasku, czasem kaktus */
    var dl = gShade(P[0], .24), dd = gShade(P[1], -.16);
    pts = aPts(rn, 3, 12, 6, 3, 0);
    for (i = 0; i < pts.length; i++) aDune(g, pts[i][0], pts[i][1] + 2, 6.5 + rn() * 3, 3.6 + rn() * 1.8, dl, dd, ink);
    aDots(g, rn, 22, 4, 3, 'rgba(120,80,30,.4)', .4, .85);
    if (v % 4 === 0){ p = aPts(rn, 1, 1, 8, 4, 9)[0]; if (p) aCactus(g, p[0], p[1], 7, ink, win ? '#7f9a8a' : '#5b8a45'); }
  } else if (ty === 3){                             /* las: mieszanka świerków i drzew liściastych */
    var c1 = win ? '#8aa59c' : se === 2 ? '#e2ad4a' : se === 0 ? '#b0d283' : '#8dbb6c', c2 = win ? '#5a736f' : se === 2 ? '#b4672d' : se === 0 ? '#6f9c55' : '#4f7e40';
    var pc1 = win ? '#9ab3ab' : '#6fa06a', pc2 = win ? '#5e7773' : '#386b45';
    pts = aPts(rn, 7, 9, 5, 4, 16);
    for (i = 0; i < pts.length; i++){
      p = pts[i]; s = 11 + rn() * 3;
      if (rn() < .5) aPine(g, p[0], p[1], s, pc1, pc2, ink, win);
      else if (se === 2 && rn() < .35) aTree(g, p[0], p[1], s, '#e58a52', '#b9472b', ink);
      else aTree(g, p[0], p[1], s, c1, c2, ink);
    }
  } else if (ty === 4){                             /* góry: trzy odręczne szczyty + osypiska */
    var ml = win ? '#eceae3' : gShade(P[0], .2), md = win ? '#bdb9b0' : gShade(P[1], -.22), sf = win ? .75 : .34, mir = v & 1 ? -1 : 1;
    var spec = [[-9.5 * mir, 4, 8.5, 11.5], [10 * mir, 5, 8, 10.5], [0, 9, 11, 17.5]];
    for (i = 0; i < 3; i++){
      p = spec[i]; x = p[0] + (rn() - .5) * 2; y = p[1] + (rn() - .5) * 1.5;
      if (i < 2 && gWet(x, y - 2, 5)) continue;
      aMount(g, x, y, p[2], p[3], sf, ml, md, ink, rn);
    }
    aDots(g, rn, 14, 4, 3, 'rgba(70,52,34,.35)', .4, .8);
  } else if (ty === 6){                             /* wybrzeże: piasek, zmarszczki, kępki trawy */
    aDots(g, rn, 26, 3, 2, 'rgba(130,95,45,.38)', .4, .8);
    pts = aPts(rn, 2, 14, 6, 4, 0);
    for (i = 0; i < pts.length; i++) aRipple(g, pts[i][0], pts[i][1], 5 + rn() * 2, 'rgba(150,115,60,.45)');
    pts = aPts(rn, 3, 8, 5, 4, 0);
    for (i = 0; i < pts.length; i++) aTuft(g, pts[i][0], pts[i][1], 3.2, win ? '#7c8f88' : '#6b8a45');
  } else if (ty === 7){                             /* bagna: oczka wody, trzciny, kępy */
    var wcol = win ? 'rgba(190,214,222,.92)' : 'rgba(104,160,166,.9)';
    pts = aPts(rn, 3, 12, 7, 3, 0);
    for (i = 0; i < pts.length; i++) aPond(g, pts[i][0], pts[i][1], 4.2 + rn() * 2.4, 1.8 + rn(), wcol, ink);
    pts = aPts(rn, 3, 10, 5, 4, 8);
    for (i = 0; i < pts.length; i++) aReed(g, pts[i][0], pts[i][1], 6 + rn() * 2.5, ink, win ? '#7b8d86' : '#4a6a3a');
    pts = aPts(rn, 4, 7, 4, 3, 0);
    for (i = 0; i < pts.length; i++) aTuft(g, pts[i][0], pts[i][1], 3, win ? '#7b8d86' : '#55703a');
  } else {                                          /* nizina: poletka, kępki trawy, kwiaty, samotne drzewo */
    var gc = win ? '#8d9a98' : se === 2 ? '#8a7438' : '#4e7134';
    if (v % 3 !== 2){ pts = aPts(rn, 2, 16, 9, 5, 0); for (i = 0; i < pts.length; i++) aField(g, pts[i][0], pts[i][1], 5.5 + rn() * 2, 3.6, gc); }
    pts = aPts(rn, 9, 6, 4, 3, 0);
    for (i = 0; i < pts.length; i++) aTuft(g, pts[i][0], pts[i][1], 3 + rn(), gc);
    if (se < 2){
      pts = aPts(rn, 6, 6, 4, 3, 0);
      for (i = 0; i < pts.length; i++){ g.fillStyle = se === 0 ? (i % 2 ? '#f0a8c0' : '#fff8f0') : '#f4d65e'; g.beginPath(); g.arc(pts[i][0], pts[i][1], .9, 0, 7); g.fill(); }
    }
    if (v % 2 === 0){
      p = aPts(rn, 1, 1, 7, 5, 10)[0];
      if (p){ if (win) aPine(g, p[0], p[1], 9, '#9ab3ab', '#5e7773', ink, true); else aTree(g, p[0], p[1], 9, se === 2 ? '#e2ad4a' : '#8dbb6c', se === 2 ? '#b4672d' : '#4f7e40', ink); }
    }
  }
  /* delikatna winieta i cienka kreska krawędzi pola (bez krawędzi przy wodzie – tam jest brzeg) */
  var vg = g.createRadialGradient(0, 0, R * .45, 0, 0, R * 1.05);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, win ? 'rgba(40,60,80,.10)' : 'rgba(80,52,22,.12)');
  g.fillStyle = vg; g.fillRect(-W, -R - 3, 2 * W, 2 * R + 6);
  g.lineWidth = .8; g.lineCap = 'round';
  for (k = 0; k < 6; k++){
    if (mask >> k & 1) continue;
    var a1 = Math.PI / 180 * (60 * k - 30), a2 = a1 + Math.PI / 3, rr = R - .6;
    g.strokeStyle = wat ? 'rgba(255,255,255,.16)' : 'rgba(70,48,22,.2)';
    g.beginPath(); g.moveTo(rr * Math.cos(a1), rr * Math.sin(a1)); g.lineTo(rr * Math.cos(a2), rr * Math.sin(a2)); g.stroke();
  }
  g.lineCap = 'butt';
  g.restore(); GS = null;
}

/* ======================================================================
   STYL „MALOWANY” – teren
   Malarskie kafelki: światłocień kierunkowy, mikro-rzeźba, bogate biomy, 4 pory roku,
   organiczne linie brzegowe. Zamknięte w osobnym zakresie, żeby nie ruszać pozostałych stylów.
   Przełącznik: panel „✨ Efekty” → Styl grafiki → Malowany (opcja IFX.opt.paint).
   ====================================================================== */
var PNT = (function(){
/* ---------- palety: [góra-światło, dół-cień] wg terenu i pory roku (0 wiosna, 1 lato, 2 jesień, 3 zima) ---------- */
function gPal(ty, se){
  switch (ty){
    case 0: return se === 3 ? ['#3b759e', '#24527a'] : ['#256da3', '#154976'];
    case 1: return se === 3 ? ['#79bcd7', '#559ab8'] : ['#4cb2d6', '#2e86b2'];
    case 2: return se === 3 ? ['#ebd69e', '#cfa966'] : ['#eed38a', '#cfa04e'];
    case 3: return [['#4e9450', '#316e38'], ['#3f8244', '#275c31'], ['#927a39', '#6c5627'], ['#dbe7ed', '#b7cbd6']][se];
    case 4: return se === 3 ? ['#cad6de', '#9cb0bc'] : ['#88949b', '#637079'];
    case 6: return se === 3 ? ['#dde5e9', '#becbd2'] : ['#f3e4b4', '#d6be82'];
    case 7: return se === 3 ? ['#92a59d', '#70837b'] : se === 2 ? ['#6a7a4c', '#4f5e38'] : ['#5e7f54', '#435f3e'];
    default: return [['#9ac767', '#78a94c'], ['#8ebb5c', '#6d9d44'], ['#c4ae59', '#9f893a'], ['#ebf3f7', '#cce0e9']][se];
  }
}

/* miękka plama koloru (malarskie cieniowanie podłoża) */
function gBlot(g, x, y, r, rgb, a){
  var gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, 'rgba(' + rgb + ',' + a + ')');
  gr.addColorStop(.58, 'rgba(' + rgb + ',' + (a * .42).toFixed(3) + ')');
  gr.addColorStop(1, 'rgba(' + rgb + ',0)');
  g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
}

/* subtelna mikro-rzeźba podłoża: delikatne fale światła i cienia bez szwów na krawędziach */
function gGround(g, rn, lt, dk, cnt){
  for (var i = 0; i < cnt; i++){
    var x = (rn() - .5) * 34, y = (rn() - .5) * 34, r = 6.5 + rn() * 8.5;
    gBlot(g, x, y, r, i % 2 ? lt : dk, i % 2 ? .21 : .16);
  }
  gBlot(g, -7, -9, 17, lt, .11);
  gBlot(g, 8, 10, 16, dk, .09);
}

/* ---------- linia brzegowa: płycizna, mokry piasek i koronkowa piana wchodzą w ląd ---------- */
function gShoreD(p, s){ var u = Math.min(1, Math.max(0, (s + R / 2) / R)), env = Math.sin(Math.PI * u); return SHORE_D + env * (Math.sin(s * .42 + p.p1) * p.a1 + Math.sin(s * .93 + p.p2) * p.a2 + 1.5 * env); }
function gShoreP(k, s, d){ var a = Math.PI / 180 * 60 * k, c = Math.cos(a), sn = Math.sin(a), ap = W / 2 - d; return [c * ap - sn * s, sn * ap + c * s]; }
function gWet(x, y, m){
  if (!GS) return false; m = m || 0;
  for (var k = 0; k < 6; k++){ var p = GS[k]; if (!p) continue; var a = Math.PI / 180 * 60 * k, c = Math.cos(a), sn = Math.sin(a); if (W / 2 - (c * x + sn * y) < gShoreD(p, -sn * x + c * y) + m) return true; }
  return false;
}
function gShore(g, mask, lake, se, v){
  var rn = gRng(mask * 131 + lake * 17 + se * 7 + (v % 3) * 53 + 11), win = se === 3, ext = R / 2 + 10, k, j, i, s;
  GS = [null, null, null, null, null, null];
  for (k = 0; k < 6; k++) if (mask >> k & 1) GS[k] = {p1: rn() * 6.28, p2: rn() * 6.28, a1: 1.5 + rn() * 1.4, a2: .75 + rn() * .95};
  function zone(k, off){ var P = GS[k], q = gShoreP(k, -ext, -5); g.moveTo(q[0], q[1]); for (var s = -ext; s <= ext + .01; s += GST){ q = gShoreP(k, s, gShoreD(P, s) + off); g.lineTo(q[0], q[1]); } q = gShoreP(k, ext, -5); g.lineTo(q[0], q[1]); g.closePath(); }
  function line(k, off){ var P = GS[k], q = gShoreP(k, -ext, gShoreD(P, -ext) + off); g.moveTo(q[0], q[1]); for (var s = -ext + GST; s <= ext + .01; s += GST){ q = gShoreP(k, s, gShoreD(P, s) + off); g.lineTo(q[0], q[1]); } }
  /* miękki pas mokrego piasku / szronu przy brzegu */
  for (k = 0; k < 6; k++) if (GS[k]){
    g.beginPath(); zone(k, 5.4); g.fillStyle = win ? 'rgba(130,152,172,.16)' : 'rgba(116,86,44,.16)'; g.fill();
    g.beginPath(); zone(k, 2.8); g.fillStyle = win ? 'rgba(112,138,162,.20)' : 'rgba(104,76,38,.20)'; g.fill();
  }
  /* wielostopniowa płycizna: morska toń -> turkus -> jasny seledyn przy samej pianie */
  for (k = 0; k < 6; k++) if (GS[k]){
    var lk = lake >> k & 1, a = gShoreP(k, 0, -1), b = gShoreP(k, 0, SHORE_D + 3.4), gr = g.createLinearGradient(a[0], a[1], b[0], b[1]);
    if (win){
      gr.addColorStop(0, 'rgba(136,184,208,.98)'); gr.addColorStop(.45, 'rgba(174,214,230,.95)');
      gr.addColorStop(.82, 'rgba(218,238,247,.90)'); gr.addColorStop(1, 'rgba(238,248,252,.86)');
    } else if (lk){
      gr.addColorStop(0, 'rgba(66,178,198,.98)'); gr.addColorStop(.52, 'rgba(106,204,208,.94)');
      gr.addColorStop(.85, 'rgba(164,232,216,.88)'); gr.addColorStop(1, 'rgba(202,242,226,.78)');
    } else {
      gr.addColorStop(0, 'rgba(42,148,184,.98)'); gr.addColorStop(.5, 'rgba(84,188,204,.94)');
      gr.addColorStop(.84, 'rgba(154,226,214,.88)'); gr.addColorStop(1, 'rgba(198,240,224,.78)');
    }
    g.beginPath(); zone(k, 0); g.fillStyle = gr; g.fill();
  }
  /* delikatna koronkowa piana i kryształki fali */
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (k = 0; k < 6; k++) if (GS[k] && GFOAM > 0){
    g.save();
    for (j = 0; j < 6; j++) if (j !== k && GS[j]){ g.beginPath(); g.rect(-70, -70, 140, 140); zone(j, .4); g.clip('evenodd'); }
    g.beginPath(); line(k, 1.3); g.strokeStyle = win ? 'rgba(230,246,255,.26)' : ('rgba(255,255,255,' + (GFOAM < 1 ? .16 : .26) + ')'); g.lineWidth = 3.8 * GFOAM; g.stroke();
    g.beginPath(); line(k, 0); g.strokeStyle = win ? 'rgba(244,251,255,.92)' : ('rgba(255,255,255,' + (GFOAM < 1 ? .76 : .92) + ')'); g.lineWidth = 1.45 * GFOAM; g.stroke();
    if (!win && GFOAM >= 1){
      g.setLineDash([5.5, 4.5]); g.lineDashOffset = k * 3.1;
      g.beginPath(); line(k, -3.2); g.strokeStyle = 'rgba(255,255,255,.36)'; g.lineWidth = .95; g.stroke();
      g.setLineDash([]);
    }
    for (i = 0; i < (GFOAM < 1 ? 5 : 14); i++){
      s = (rn() - .5) * 2 * (R / 2 + 2.5);
      var q = gShoreP(k, s, gShoreD(GS[k], s) + (rn() - .4) * 2.8);
      g.fillStyle = 'rgba(255,255,255,' + (.42 + rn() * .42) + ')';
      g.beginPath(); g.arc(q[0], q[1], (.38 + rn() * .58) * (GFOAM < 1 ? .6 : 1), 0, 7); g.fill();
    }
    g.restore();
  }
  g.lineCap = 'butt'; g.lineJoin = 'miter';
}

function gfxShoreMask(q, r, ty, force){
  if (!S || !S.t || ty < 2) return [0, 0];
  var all = force || (typeof spec !== 'undefined' && spec), seen = all ? null : S.pl[meIdx()].seen;
  var dr = (r & 1) ? [[1,0],[1,1],[0,1],[-1,0],[0,-1],[1,-1]] : [[1,0],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1]], m = 0, lk = 0;
  for (var k = 0; k < 6; k++){
    var nq = q + dr[k][0], nr = r + dr[k][1]; if (nq < 0 || nr < 0 || nq >= S.w || nr >= S.h) continue;
    var i = nr * S.w + nq; if (seen && seen[i] != '1') continue;
    var nt = +S.t[i]; if (nt < 2){ m |= 1 << k; if (nt === 1) lk |= 1 << k; }
  }
  return [m, lk];
}

/* ---------- malarskie elementy krajobrazu ---------- */
function gPine(g, x, y, s, c1, c2, snow){
  var dk = gShade(c2, -.24), hi = gShade(c1, .16);
  /* miękki cień rzucany w prawo-dół */
  gEll(g, x + s * .28, y + s * .14, s * .56, s * .21, 'rgba(10,24,18,.28)');
  /* smukły pień */
  g.fillStyle = '#4e3722'; g.fillRect(x - s * .08, y - s * .12, s * .16, s * .30);
  /* 4 rzeźbione piętra gałęzi z łagodnie wygiętymi końcami */
  for (var i = 0; i < 4; i++){
    var by = y - s * .02 - i * s * .33, w = s * (.58 - i * .105), top = by - s * .50;
    /* ciemny spód piętra */
    g.fillStyle = dk;
    g.beginPath(); g.moveTo(x - w * .92, by - s * .04); g.quadraticCurveTo(x, by + s * .14, x + w * .92, by - s * .04); g.lineTo(x, by - s * .12); g.closePath(); g.fill();
    /* oświetlona lewa strona */
    g.fillStyle = c1;
    g.beginPath(); g.moveTo(x, top); g.quadraticCurveTo(x - w * .45, top + (by - top) * .62, x - w, by); g.quadraticCurveTo(x - w * .4, by + s * .07, x, by + s * .03); g.closePath(); g.fill();
    /* zacieniona prawa strona */
    g.fillStyle = c2;
    g.beginPath(); g.moveTo(x, top); g.quadraticCurveTo(x + w * .45, top + (by - top) * .62, x + w, by); g.quadraticCurveTo(x + w * .4, by + s * .07, x, by + s * .03); g.closePath(); g.fill();
    /* błysk słońca na lewej krawędzi */
    if (!snow){
      g.strokeStyle = hi; g.lineWidth = Math.max(.45, s * .055);
      g.beginPath(); g.moveTo(x - s * .03, top + s * .06); g.quadraticCurveTo(x - w * .45, top + (by - top) * .6, x - w * .85, by - s * .02); g.stroke();
    }
    /* śnieg zimowy – miękkie czapy na gałęziach */
    if (snow){
      var sy = top + (by - top) * .62;
      g.fillStyle = '#f6fbfe';
      g.beginPath(); g.moveTo(x, top);
      g.quadraticCurveTo(x - w * .38, sy - s * .04, x - w * .68, sy);
      g.quadraticCurveTo(x - w * .22, sy + s * .08, x, sy + s * .02);
      g.quadraticCurveTo(x + w * .24, sy + s * .06, x + w * .64, sy - s * .01);
      g.quadraticCurveTo(x + w * .35, sy - s * .06, x, top); g.closePath(); g.fill();
      g.fillStyle = 'rgba(145,182,208,.45)';
      g.beginPath(); g.moveTo(x, top); g.quadraticCurveTo(x + w * .35, sy - s * .06, x + w * .64, sy - s * .01); g.quadraticCurveTo(x + w * .24, sy + s * .06, x, sy + s * .02); g.closePath(); g.fill();
    }
  }
}

function gTree(g, x, y, s, c1, c2){
  var dk = gShade(c2, -.24), hi = gShade(c1, .2);
  gEll(g, x + s * .25, y + s * .14, s * .62, s * .23, 'rgba(12,26,14,.26)');
  /* pień z drobnym rozszerzeniem przy ziemi */
  g.fillStyle = '#553c24';
  g.beginPath(); g.moveTo(x - s * .11, y + s * .16); g.lineTo(x - s * .07, y - s * .42); g.lineTo(x + s * .08, y - s * .42); g.lineTo(x + s * .12, y + s * .16); g.closePath(); g.fill();
  /* kłębiasta korona: ciemny spód -> bryła główna -> oświetlone kępy -> ciepły refleks */
  gEll(g, x + s * .08, y - s * .56, s * .56, s * .38, dk);
  gEll(g, x + s * .22, y - s * .72, s * .44, s * .36, c2);
  gEll(g, x - s * .22, y - s * .64, s * .44, s * .36, c2);
  gEll(g, x, y - s * .84, s * .54, s * .42, c1);
  gEll(g, x - s * .22, y - s * .88, s * .35, s * .28, hi);
  gEll(g, x + s * .06, y - s * .98, s * .26, s * .2, hi);
  gEll(g, x - s * .24, y - s * .96, s * .18, s * .13, 'rgba(255,250,210,.26)');
}

function gPeak(g, x, y, w, h, snowFrac, c1, c2, se){
  var litTop = gShade(c1, .16), litBot = gShade(c1, -.14);
  var shTop = gShade(c2, -.04), shBot = gShade(c2, -.32);
  var ridgeX = x + w * .08, shL = x - w * .56, shLy = y - h * .46, shR = x + w * .58, shRy = y - h * .42;
  /* miękki cień u podstawy góry */
  gEll(g, x + w * .22, y + h * .04, w * .95, Math.max(2.2, h * .16), 'rgba(18,28,38,.22)');
  /* lewa (nasłoneczniona) ściana skalna z naturalnym załamaniem grzbietu */
  g.fillStyle = gLin(g, x - w, y - h, ridgeX, y, litTop, litBot);
  g.beginPath(); g.moveTo(x - w, y); g.lineTo(shL, shLy); g.lineTo(x, y - h); g.lineTo(x + w * .04, y - h * .52); g.lineTo(ridgeX, y); g.closePath(); g.fill();
  /* prawa (zacieniona, chłodna) ściana skalna */
  g.fillStyle = gLin(g, x, y - h, x + w, y, shTop, shBot);
  g.beginPath(); g.moveTo(ridgeX, y); g.lineTo(x + w * .04, y - h * .52); g.lineTo(x, y - h); g.lineTo(shR, shRy); g.lineTo(x + w, y); g.closePath(); g.fill();
  /* skalne żebra i załamania (rzeźba zboczy) */
  g.strokeStyle = 'rgba(24,34,44,.28)'; g.lineWidth = .65; g.beginPath();
  g.moveTo(x, y - h); g.lineTo(x + w * .04, y - h * .52); g.lineTo(ridgeX, y);
  g.moveTo(shL, shLy); g.lineTo(x - w * .22, y - h * .08);
  g.moveTo(shR, shRy); g.lineTo(x + w * .34, y - h * .1);
  g.stroke();
  /* ciepły poblask krawędzi na lewej grani */
  g.strokeStyle = 'rgba(255,250,238,.24)'; g.lineWidth = .7; g.beginPath();
  g.moveTo(x - w * .85, y - h * .14); g.lineTo(shL, shLy); g.lineTo(x, y - h); g.stroke();
  /* naturalna pokrywa śnieżna z językami w żlebach */
  if (snowFrac > 0){
    var sy = y - h + h * snowFrac, sw = w * snowFrac * .96;
    g.fillStyle = se === 3 ? '#f7fbfe' : '#f4f8fb';
    g.beginPath(); g.moveTo(x, y - h);
    g.lineTo(x - sw * .95, sy);
    g.lineTo(x - sw * .58, sy - h * .09);
    g.lineTo(x - sw * .25, sy + h * .06);
    g.lineTo(x + sw * .06, sy - h * .05);
    g.lineTo(x + w * .03, y - h * .52);
    g.closePath(); g.fill();
    g.fillStyle = '#b4c9d8';
    g.beginPath(); g.moveTo(x, y - h);
    g.lineTo(x + sw * .96, sy - h * .02);
    g.lineTo(x + sw * .58, sy - h * .09);
    g.lineTo(x + sw * .30, sy + h * .05);
    g.lineTo(x + sw * .06, sy - h * .05);
    g.closePath(); g.fill();
  }
}

function gRock(g, x, y, rx, ry, c1, c2){
  gEll(g, x + rx * .25, y + ry * .45, rx * 1.05, ry * .55, 'rgba(18,24,28,.24)');
  g.fillStyle = c2;
  g.beginPath(); g.moveTo(x - rx, y + ry * .3); g.lineTo(x - rx * .65, y - ry * .75); g.lineTo(x + rx * .28, y - ry); g.lineTo(x + rx, y + ry * .1); g.lineTo(x + rx * .6, y + ry * .65); g.lineTo(x - rx * .55, y + ry * .68); g.closePath(); g.fill();
  g.fillStyle = c1;
  g.beginPath(); g.moveTo(x - rx, y + ry * .3); g.lineTo(x - rx * .65, y - ry * .75); g.lineTo(x + rx * .28, y - ry); g.lineTo(x + rx * .05, y + ry * .05); g.lineTo(x - rx * .55, y + ry * .35); g.closePath(); g.fill();
}

function gTuft(g, x, y, col, col2, sc){
  sc = sc || 1;
  g.lineCap = 'round'; g.lineWidth = .78 * sc; g.strokeStyle = col;
  g.beginPath();
  g.moveTo(x - .6 * sc, y); g.quadraticCurveTo(x - 1.6 * sc, y - 2.2 * sc, x - 2.3 * sc, y - 3.6 * sc);
  g.moveTo(x, y); g.quadraticCurveTo(x + .1 * sc, y - 2.6 * sc, x + .5 * sc, y - 4.4 * sc);
  g.moveTo(x + .6 * sc, y); g.quadraticCurveTo(x + 1.5 * sc, y - 2.0 * sc, x + 2.2 * sc, y - 3.2 * sc);
  g.stroke();
  if (col2){
    g.strokeStyle = col2; g.lineWidth = .62 * sc;
    g.beginPath(); g.moveTo(x - .1 * sc, y - .4 * sc); g.quadraticCurveTo(x - .7 * sc, y - 2.4 * sc, x - .9 * sc, y - 3.9 * sc); g.stroke();
  }
  g.lineCap = 'butt';
}

function gReed(g, x, y, sc, win){
  sc = sc || 1;
  g.lineCap = 'round'; g.strokeStyle = win ? '#6b7e76' : '#3a5d32'; g.lineWidth = .85 * sc;
  g.beginPath();
  g.moveTo(x - .8 * sc, y); g.quadraticCurveTo(x - 1.8 * sc, y - 4 * sc, x - 2.2 * sc, y - 8.2 * sc);
  g.moveTo(x + .4 * sc, y); g.quadraticCurveTo(x + .8 * sc, y - 4.5 * sc, x + .2 * sc, y - 9.4 * sc);
  g.moveTo(x + 1.6 * sc, y); g.quadraticCurveTo(x + 2.8 * sc, y - 3.6 * sc, x + 3.1 * sc, y - 7.4 * sc);
  g.stroke();
  /* pałki wodne */
  g.fillStyle = win ? '#7a6c5a' : '#5f3f22';
  gEll(g, x - 2.1 * sc, y - 7.8 * sc, .85 * sc, 2.0 * sc, g.fillStyle);
  gEll(g, x + .25 * sc, y - 8.8 * sc, .9 * sc, 2.1 * sc, g.fillStyle);
  g.lineCap = 'butt';
}

function gPalm(g, x, y, sc, dir){
  sc = sc || 1; dir = dir || 1;
  /* miękki cień */
  gEll(g, x + 3 * sc * dir, y + 1.2 * sc, 5.2 * sc, 1.8 * sc, 'rgba(30,22,10,.22)');
  /* wygięty, lekko zwężający się pień */
  var tx = x - 1.6 * sc * dir, ty = y - 12.2 * sc;
  g.strokeStyle = '#6c4b2b'; g.lineWidth = 2.1 * sc; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 1.5 * sc * dir, y - 6 * sc, tx, ty); g.stroke();
  g.strokeStyle = '#997044'; g.lineWidth = .85 * sc;
  g.beginPath(); g.moveTo(x - .4 * sc, y - .5 * sc); g.quadraticCurveTo(x + 1.1 * sc * dir, y - 6 * sc, tx - .3 * sc, ty); g.stroke();
  /* 6 pierzastych, łukowato wygiętych liści */
  var fronds = [[-7.2, -1.6, -5.2, -4.4], [-5.2, -5.2, -2.5, -6.2], [0, -6.4, 2.2, -6.0], [6.2, -4.0, 4.6, -5.8], [7.4, -.2, 5.6, -3.2], [-3.2, 2.8, -4.2, -.4]];
  for (var i = 0; i < fronds.length; i++){
    var f = fronds[i], ex = tx + f[0] * sc, ey = ty + f[1] * sc, cx1 = tx + f[2] * sc, cy1 = ty + f[3] * sc;
    g.fillStyle = i % 2 ? '#2c7a3e' : '#3e9649';
    g.beginPath(); g.moveTo(tx, ty);
    g.quadraticCurveTo(cx1, cy1 - 1.2 * sc, ex, ey);
    g.quadraticCurveTo(cx1, cy1 + 1.1 * sc, tx, ty);
    g.closePath(); g.fill();
  }
  gEll(g, tx, ty + .8 * sc, 1.0 * sc, .85 * sc, '#5a3a1e');
  g.lineCap = 'butt';
}

function gCactus(g, x, y, sc){
  sc = sc || 1;
  gEll(g, x + 2 * sc, y + 1 * sc, 4.2 * sc, 1.5 * sc, 'rgba(55,38,14,.24)');
  g.lineCap = 'round'; g.lineJoin = 'round';
  /* cień/bryła kaktusa */
  g.strokeStyle = '#366f3a'; g.lineWidth = 3.0 * sc;
  g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 9.8 * sc); g.stroke();
  g.lineWidth = 2.0 * sc;
  g.beginPath();
  g.moveTo(x - .6 * sc, y - 5.2 * sc); g.quadraticCurveTo(x - 3.6 * sc, y - 5.2 * sc, x - 3.6 * sc, y - 7.8 * sc);
  g.moveTo(x + .6 * sc, y - 3.8 * sc); g.quadraticCurveTo(x + 3.4 * sc, y - 3.8 * sc, x + 3.4 * sc, y - 6.6 * sc);
  g.stroke();
  /* nasłoneczniona strona */
  g.strokeStyle = '#62a458'; g.lineWidth = 1.0 * sc;
  g.beginPath(); g.moveTo(x - .55 * sc, y - .5 * sc); g.lineTo(x - .55 * sc, y - 9.6 * sc); g.stroke();
  g.lineCap = 'butt'; g.lineJoin = 'miter';
}

/* ---------- malarskie biomy (wewnętrzne funkcje, odporne na 5x powielanie z 8-awans.js) ---------- */
function gPaintPlains(g, rn, v, se){
  var i, win = se === 3, aut = se === 2;
  var lt = win ? '255,255,255' : aut ? '252,226,145' : '226,248,162';
  var dk = win ? '132,162,190' : aut ? '130,90,28' : '42,96,34';
  gGround(g, rn, lt, dk, 9);
  /* łagodne wzgórki i fałdy łąki */
  for (i = 0; i < 2; i++){
    var hx = (rn() - .5) * 18, hy = -5 + i * 11 + (rn() - .5) * 4, hw = 10 + rn() * 6, hh = 3.2 + rn() * 2;
    if (gWet(hx, hy, 4)) continue;
    g.fillStyle = win ? 'rgba(255,255,255,.32)' : aut ? 'rgba(255,236,165,.22)' : 'rgba(218,245,152,.22)';
    g.beginPath(); g.moveTo(hx - hw, hy + hh); g.quadraticCurveTo(hx, hy - hh, hx + hw, hy + hh); g.closePath(); g.fill();
    g.fillStyle = win ? 'rgba(128,160,192,.18)' : aut ? 'rgba(124,88,28,.14)' : 'rgba(42,92,34,.13)';
    g.beginPath(); g.moveTo(hx + hw * .05, hy - hh * .05); g.quadraticCurveTo(hx + hw * .58, hy + hh * .2, hx + hw, hy + hh); g.lineTo(hx + hw * .1, hy + hh); g.closePath(); g.fill();
  }
  if (v % 4 === 0 && !gWet(0, 0, 5)){
    /* malownicze, zaokrąglone poletka uprawne z żywopłotami zamiast sztywnych prostokątów */
    var fCols = win ? ['#f2f7fa', '#e1ecf2', '#eaf2f6'] : aut ? ['#d8b24c', '#c39537', '#b4822e'] : ['#9ac554', '#d8c456', '#79ae49'];
    var fLine = win ? 'rgba(130,160,185,.24)' : 'rgba(85,58,18,.22)';
    g.save(); g.rotate(-.32 + (rn() - .5) * .25);
    for (var j = 0; j < 3; j++){
      var fx = -10.5 + j * 7.2, fw = 6.2, fh = 18 - Math.abs(j - 1) * 3;
      g.fillStyle = fCols[j];
      g.beginPath(); g.roundRect ? g.roundRect(fx, -fh / 2, fw, fh, 2.2) : g.rect(fx, -fh / 2, fw, fh); g.fill();
      g.strokeStyle = fLine; g.lineWidth = .55;
      for (var k = 1; k < 4; k++){
        g.beginPath(); g.moveTo(fx + k * (fw / 4), -fh / 2 + 1.2); g.lineTo(fx + k * (fw / 4), fh / 2 - 1.2); g.stroke();
      }
      /* delikatny żywopłot na miedzy */
      if (j < 2){
        var hx2 = fx + fw + .5;
        for (var b = -fh / 2 + 2; b < fh / 2 - 1; b += 3.6){
          gEll(g, hx2, b, 1.1, 1.3, win ? '#b9cad4' : aut ? '#7b6c2c' : '#3d7c34');
        }
      }
    }
    g.restore();
  } else {
    /* kępki delikatnych traw */
    var tc1 = win ? 'rgba(130,152,164,.65)' : aut ? '#8c782d' : '#4a8532';
    var tc2 = win ? 'rgba(170,192,204,.6)' : aut ? '#b59a3e' : '#77b24c';
    for (i = 0; i < 12; i++){
      var tx = (rn() - .5) * 30, ty2 = (rn() - .5) * 26 + 2;
      if (!gWet(tx, ty2, 2.5)) gTuft(g, tx, ty2, tc1, i % 2 ? tc2 : null, .8 + rn() * .35);
    }
    if (win){
      /* zaspy śnieżne z delikatnym błękitnym cieniem */
      for (i = 0; i < 4; i++){
        var sx = (rn() - .5) * 24, sy = (rn() - .5) * 22;
        if (gWet(sx, sy, 3)) continue;
        gEll(g, sx + .8, sy + .9, 4.4 + rn() * 3.5, 1.6 + rn() * 1.1, 'rgba(138,170,198,.28)');
        gEll(g, sx, sy, 4.2 + rn() * 3.2, 1.5 + rn() * 1.0, 'rgba(255,255,255,.86)');
      }
    } else if (se <= 1){
      /* subtelne kępki polnych kwiatów */
      var fc = ['#fffdf2', '#ffe066', '#f4a2b8', '#b8d4ff'];
      for (i = 0; i < 6; i++){
        var fx2 = (rn() - .5) * 26, fy2 = (rn() - .5) * 24;
        if (gWet(fx2, fy2, 2.5)) continue;
        var col = fc[i % 4];
        gEll(g, fx2, fy2, 1.05, .95, col);
        gEll(g, fx2 + 1.6, fy2 + .8, .85, .8, col);
        gEll(g, fx2 - 1.2, fy2 + 1.1, .75, .75, '#fffdf2');
      }
    }
    /* zagajnik na wybranych nizinach */
    if (v % 4 === 2){
      var cops = [[5.5, 2.5, 6.2], [9.5, 4.2, 4.8], [2.4, 4.8, 4.6]];
      for (i = 0; i < cops.length; i++){
        var cp = cops[i];
        if (gWet(cp[0], cp[1], 4)) continue;
        if (win) gPine(g, cp[0], cp[1], cp[2], '#3f7c62', '#265846', true);
        else gTree(g, cp[0], cp[1], cp[2], aut ? '#df9432' : '#5ab455', aut ? '#b05626' : '#317f3a');
      }
    }
    /* omszałe kamienie i krzewy */
    if (v % 4 === 3 && !gWet(-7, 5, 4)){
      gRock(g, -8.5, 5.5, 2.8, 1.7, win ? '#d8e3e8' : '#a7b0a6', win ? '#9ab0bc' : '#737f76');
      gEll(g, -4.8, 4.8, 3.2, 2.1, win ? '#d9e5eb' : aut ? '#8c7b34' : '#397b36');
      gEll(g, -5.5, 3.8, 2.1, 1.4, win ? '#f4f9fc' : aut ? '#b59d40' : '#5aa349');
    }
  }
}

function gPaintForest(g, rn, v, se){
  var win = se === 3, aut = se === 2, i;
  /* leśna ściółka z miękkimi plamami cienia i przebłyskami słońca */
  gGround(g, rn, win ? '240,248,252' : aut ? '176,126,46' : '116,172,72', win ? '118,148,168' : '14,44,20', 8);
  /* 16 drobnych, zróżnicowanych drzew tworzących bogaty bór (skala rozległej krainy) */
  var anchors = [
    [-12, -12], [-3, -14], [6, -13], [13, -8],
    [-15, -3], [-7, -6], [1, -6], [9, -4], [15, 1],
    [-13, 5], [-5, 2], [4, 3], [12, 7],
    [-9, 12], [0, 11], [8, 13]
  ];
  var list = [];
  for (i = 0; i < anchors.length; i++){
    var tx = anchors[i][0] + (rn() - .5) * 4.4;
    var ty = anchors[i][1] + (rn() - .5) * 3.8;
    var sc = 5.4 + rn() * 2.8;
    var kind = rn();
    if (!gWet(tx, ty, 3.2)) list.push([tx, ty, sc, kind]);
  }
  list.sort(function(a, b){ return a[1] - b[1]; });
  var autPals = [['#e6a63c', '#bc6426'], ['#da7b2d', '#a63e22'], ['#cfa830', '#96761d'], ['#c9552d', '#8c311b']];
  var grnPals = [['#5bb45a', '#2e7d3b'], ['#4ca64f', '#266d35'], ['#6abf5e', '#388a40']];
  for (i = 0; i < list.length; i++){
    var t = list[i];
    var decid = (t[3] < .42 && !win) || (aut && t[3] < .66);
    if (decid){
      var P = aut ? autPals[i % autPals.length] : grnPals[i % grnPals.length];
      gTree(g, t[0], t[1], t[2] * .92, P[0], P[1]);
    } else {
      gPine(g, t[0], t[1], t[2] * 1.04, win ? '#3c7b62' : '#2f8247', win ? '#245846' : '#1c5a31', win);
    }
  }
  /* drobne paprocie / podszycie u podnóża lasu */
  if (!win){
    for (i = 0; i < 4; i++){
      var bx = (rn() - .5) * 26, by = 8 + rn() * 8;
      if (!gWet(bx, by, 3)) gEll(g, bx, by, 2.2, 1.3, aut ? 'rgba(130,96,34,.55)' : 'rgba(42,96,40,.55)');
    }
  }
}

function gPaintMountain(g, rn, v, se){
  var win = se === 3, i;
  var sn = win ? .70 : se === 1 ? .30 : se === 2 ? .42 : .48;
  var c1 = win ? '#a5b5bf' : '#96a0a6', c2 = win ? '#6b7f90' : '#586671';
  /* podnóże gór: piargi, skalista ziemia i pasmo alpejskiej trawy */
  gGround(g, rn, win ? '235,244,250' : '185,192,188', win ? '100,122,142' : '46,56,66', 7);
  if (!win){
    gBlot(g, -9, 11, 12, se === 2 ? '145,126,56' : '92,132,66', .32);
    gBlot(g, 10, 12, 11, se === 2 ? '138,118,52' : '86,124,62', .28);
  }
  /* warstwowe pasmo górskie: tylne szczyty -> boczne granie -> główny masyw */
  var peaks = [
    [-9 + (rn() - .5) * 3, 4 + (rn() - .5) * 2, 9.5, 13 + rn() * 3, sn * .92],
    [10 + (rn() - .5) * 3, 5 + (rn() - .5) * 2, 10, 14 + rn() * 3, sn * .95],
    [-12 + (rn() - .5) * 2, 11, 8.8, 13 + rn() * 2.5, sn * .85],
    [11 + (rn() - .5) * 2, 11.5, 9.2, 15 + rn() * 2.5, sn * .92],
    [-.5 + (rn() - .5) * 2.5, 13, 13.5, 22 + rn() * 3, sn]
  ];
  peaks.sort(function(a, b){ return a[1] - b[1]; });
  for (i = 0; i < peaks.length; i++){
    var p = peaks[i];
    gPeak(g, p[0], p[1], p[2], p[3], p[4], c1, c2, se);
  }
  /* głazy i drobne alpejskie świerki u podnóża */
  for (i = 0; i < 4; i++){
    var rx = (rn() - .5) * 26, ry = 12.5 + rn() * 4.5;
    if (!gWet(rx, ry, 2.5)) gRock(g, rx, ry, 1.8 + rn() * 1.1, 1.1 + rn() * .5, win ? '#cfdbe2' : '#9aa3a8', win ? '#7d92a2' : '#5c666e');
  }
  var pines = [[-13, 14], [12, 14.5], [-4, 15.5]];
  for (i = 0; i < pines.length; i++){
    var px = pines[i][0] + (rn() - .5) * 2.5, py = pines[i][1] + (rn() - .5) * 1.5;
    if (!gWet(px, py, 3)) gPine(g, px, py, 3.8 + rn() * 1.2, win ? '#3c7a62' : '#2c7642', win ? '#245846' : '#1c532e', win);
  }
}

function gPaintDesert(g, rn, v, se){
  var i, win = se === 3;
  gGround(g, rn, win ? '252,240,206' : '255,238,186', win ? '164,132,78' : '170,116,44', 7);
  /* płynne, rzeźbione fale wydm barchanowych z wyraźnym grzbietem światłocienia */
  for (i = 0; i < 3; i++){
    var y = -9.5 + i * 9.2 + (rn() - .5) * 2.2, x = (rn() - .5) * 7;
    /* zacienione zbocze zawietrzne */
    g.fillStyle = win ? 'rgba(154,120,68,.26)' : 'rgba(164,104,36,.30)';
    g.beginPath(); g.moveTo(x - 21, y + 6.5); g.bezierCurveTo(x - 10, y - 5.5, x + 2, y - 5.5, x + 21, y + 6.5); g.closePath(); g.fill();
    /* jasne zbocze nawietrzne w pełnym słońcu */
    g.fillStyle = win ? 'rgba(255,246,216,.52)' : 'rgba(255,244,198,.58)';
    g.beginPath(); g.moveTo(x - 21, y + 6.5); g.bezierCurveTo(x - 10, y - 5.5, x - 1, y - 5.2, x + 3, y - 2.4);
    g.quadraticCurveTo(x - 6, y - .8, x - 21, y + 6.5); g.closePath(); g.fill();
    /* cienki świetlisty grzbiet wydmy */
    g.strokeStyle = 'rgba(255,250,224,.55)'; g.lineWidth = .75;
    g.beginPath(); g.moveTo(x - 15, y + 2.6); g.quadraticCurveTo(x - 5, y - 3.6, x + 3, y - 2.3); g.stroke();
  }
  /* drobne zmarszczki wiatru na piasku */
  g.strokeStyle = 'rgba(156,104,42,.22)'; g.lineWidth = .6;
  for (i = 0; i < 5; i++){
    var yy = -12 + i * 6.5 + rn() * 2;
    g.beginPath(); g.moveTo(-14, yy); g.quadraticCurveTo(-6, yy - 1.6, 1, yy); g.quadraticCurveTo(8, yy + 1.6, 14, yy); g.stroke();
  }
  /* warianty pustyni: ostańce skalne, ukryta oaza, kaktusy saguaro lub czyste wydmy */
  if (v % 4 === 0 && !gWet(-4, 3, 5)){
    /* piaskowcowy ostaniec z warstwową skałą */
    gEll(g, -1.5, 6.2, 8.2, 2.4, 'rgba(92,58,20,.26)');
    g.fillStyle = '#c48a4a';
    g.beginPath(); g.moveTo(-10, 6); g.lineTo(-7.8, -1.2); g.lineTo(1.2, -1.2); g.lineTo(4.2, 6); g.closePath(); g.fill();
    g.fillStyle = '#e0ac68';
    g.beginPath(); g.moveTo(-10, 6); g.lineTo(-7.8, -1.2); g.lineTo(-2.6, -1.2); g.lineTo(-3.4, 6); g.closePath(); g.fill();
    g.fillStyle = '#ebd098'; g.beginPath(); g.moveTo(-7.8, -1.2); g.lineTo(1.2, -1.2); g.lineTo(.4, -2.4); g.lineTo(-6.8, -2.4); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(110,64,22,.3)'; g.lineWidth = .6;
    g.beginPath(); g.moveTo(-8.8, 1.6); g.lineTo(2.4, 1.6); g.moveTo(-9.4, 3.8); g.lineTo(3.3, 3.8); g.stroke();
  } else if (v % 4 === 1 && !gWet(0, 2, 6)){
    /* malutka zielona oaza */
    gEll(g, 0, 3.5, 8.6, 4.4, 'rgba(90,136,56,.48)');
    gEll(g, 0, 3.6, 6.2, 3.0, '#2f8fa8');
    gEll(g, -.8, 3.0, 4.0, 1.7, '#64c6d6');
    gEll(g, -1.8, 2.6, 1.6, .65, 'rgba(255,255,255,.45)');
    gPalm(g, -5.2, 3.2, .62, -1);
    gPalm(g, 4.6, 2.4, .56, 1);
  } else if (v % 4 === 2 && !gWet(6, 6, 4)){
    gCactus(g, 6.2, 7.2, .85);
    if (!gWet(-7, 3, 4)) gCactus(g, -7.2, 4.4, .58);
  } else {
    for (i = 0; i < 3; i++){
      var px = (rn() - .5) * 24, py = (rn() - .5) * 22 + 3;
      if (!gWet(px, py, 3)) gRock(g, px, py, 1.9, 1.1, '#c9a368', '#987240');
    }
  }
}

function gPaintCoast(g, rn, v, se){
  var i, x, y, win = se === 3;
  gGround(g, rn, win ? '252,255,255' : '255,251,226', win ? '146,168,184' : '176,144,86', 8);
  /* miękkie zmarszczki wydm plażowych */
  g.strokeStyle = win ? 'rgba(148,170,188,.26)' : 'rgba(186,154,94,.28)'; g.lineWidth = .7;
  for (i = 0; i < 4; i++){
    y = -11 + i * 7.6 + (rn() - .5) * 2;
    g.beginPath(); g.moveTo(-16, y); g.quadraticCurveTo(-6, y - 2.0, 2, y); g.quadraticCurveTo(10, y + 2.0, 16, y); g.stroke();
  }
  /* subtelne ziarna piasku */
  for (i = 0; i < 24; i++){
    x = (rn() - .5) * 34; y = (rn() - .5) * 34;
    if (gWet(x, y, 1.5)) continue;
    gEll(g, x, y, .55, .45, i % 3 ? 'rgba(136,108,62,.30)' : 'rgba(255,252,235,.68)');
  }
  /* gładkie otoczaki plażowe */
  for (i = 0; i < 3; i++){
    x = (rn() - .5) * 26; y = (rn() - .5) * 24 + 3;
    if (gWet(x, y, 3)) continue;
    gEll(g, x + .5, y + .7, 2.1, 1.1, 'rgba(30,24,14,.18)');
    gEll(g, x, y, 2.0, 1.3, i % 2 ? '#b0a798' : '#cec5b4');
    gEll(g, x - .5, y - .4, .85, .45, 'rgba(255,255,255,.5)');
  }
  /* trawa wydmowa (piaskownica) */
  if (!win){
    for (i = 0; i < 4; i++){
      x = (rn() - .5) * 24; y = (rn() - .5) * 20 + 5;
      if (!gWet(x, y, 3.2)) gTuft(g, x, y, '#6a8e3e', '#94b55b', .85);
    }
  }
  /* delikatna muszelka */
  if (v % 2 === 1 && !gWet(8, -4, 3.5)){
    gEll(g, 8, -4, 1.9, 1.4, '#f5ddd3');
    g.strokeStyle = 'rgba(182,122,108,.55)'; g.lineWidth = .5;
    g.beginPath(); g.moveTo(8, -5.3); g.lineTo(8, -2.7); g.moveTo(6.8, -4.8); g.lineTo(7.1, -3.1); g.moveTo(9.2, -4.8); g.lineTo(8.9, -3.1); g.stroke();
  }
  /* smukła pierzasta palma kokosowa */
  if (v % 3 === 0 && !win && !gWet(-6, 4, 5)){
    gPalm(g, -5.5, 6.2, .82, 1);
  }
}

function gPaintSwamp(g, rn, v, se){
  var i, win = se === 3;
  gGround(g, rn, win ? '208,224,226' : '116,158,76', win ? '106,126,134' : '44,34,20', 8);
  /* nieregularne, organiczne rozlewiska z ciemnym brzegiem torfowym i odbiciem nieba */
  for (i = 0; i < 3; i++){
    var x = (rn() - .5) * 19, y = (rn() - .5) * 19, rx = 6.2 + rn() * 3.4, ry = 3.2 + rn() * 1.5, rot = (rn() - .5) * .6;
    if (gWet(x, y, 2)) continue;
    g.save(); g.translate(x, y); g.rotate(rot);
    /* ciemny, wilgotny brzeg */
    g.fillStyle = 'rgba(34,28,16,.38)';
    g.beginPath(); g.ellipse(0, .6, rx + 1.4, ry + 1.1, 0, 0, 7); g.fill();
    /* tafla rozlewiska */
    var pg = g.createRadialGradient(-rx * .2, -ry * .2, .8, 0, 0, rx);
    pg.addColorStop(0, win ? '#c0d4da' : '#659c90');
    pg.addColorStop(.55, win ? '#8ca6ae' : '#3a6a68');
    pg.addColorStop(1, win ? '#6d8790' : '#244748');
    g.fillStyle = pg;
    g.beginPath();
    g.moveTo(-rx, 0);
    g.bezierCurveTo(-rx, -ry * 1.1, rx * .2, -ry * 1.15, rx, -.2);
    g.bezierCurveTo(rx * .95, ry * 1.05, -rx * .35, ry * 1.12, -rx, 0);
    g.closePath(); g.fill();
    /* odbicie światła na wodzie */
    gEll(g, -rx * .22, -ry * .22, rx * .42, ry * .22, 'rgba(232,248,242,.24)');
    g.strokeStyle = 'rgba(210,238,230,.28)'; g.lineWidth = .55;
    g.beginPath(); g.ellipse(rx * .12, ry * .1, rx * .48, ry * .42, 0, .2, 3.1); g.stroke();
    g.restore();
  }
  /* lilie wodne z kwiatkami */
  for (i = 0; i < 4; i++){
    var lx = (rn() - .5) * 20, ly = (rn() - .5) * 18;
    if (gWet(lx, ly, 2)) continue;
    g.fillStyle = win ? '#b5c8c2' : '#4a9444';
    g.beginPath(); g.moveTo(lx, ly); g.arc(lx, ly, 2.0, .45, 5.85); g.closePath(); g.fill();
    if (!win && i === 0) gEll(g, lx + .3, ly - .3, .95, .75, '#fae6ee');
  }
  /* kępy trzcin i pałek wodnych */
  var rds = [[-11, 9], [1, 12], [11, 7], [-5, -6]];
  for (i = 0; i < rds.length; i++){
    var rpx = rds[i][0] + (rn() - .5) * 3.5, rpy = rds[i][1] + (rn() - .5) * 3;
    if (!gWet(rpx, rpy, 2.5)) gReed(g, rpx, rpy, .8 + rn() * .25, win);
  }
  /* pokręcona bagienna wierzba / uschnięty pień */
  if (v % 3 === 1 && !gWet(7, -4, 4)){
    gEll(g, 8.2, -2.5, 4.2, 1.5, 'rgba(18,22,14,.28)');
    g.strokeStyle = '#574632'; g.lineWidth = 1.8; g.lineCap = 'round';
    g.beginPath(); g.moveTo(7.2, -2.5); g.quadraticCurveTo(6.4, -7.2, 8.4, -10.5); g.stroke();
    g.lineWidth = 1.0;
    g.beginPath(); g.moveTo(7.5, -7.8); g.quadraticCurveTo(4.2, -9.8, 3.2, -7.5); g.moveTo(8.0, -9.5); g.quadraticCurveTo(11.4, -11.2, 12.0, -8.2); g.stroke();
    if (!win){
      gEll(g, 7.6, -10.4, 4.4, 2.4, 'rgba(84,126,64,.62)');
      gEll(g, 6.8, -11.2, 2.8, 1.5, 'rgba(120,164,86,.45)');
    }
    g.lineCap = 'butt';
  }
  /* delikatna smuga mgły nad bagnem */
  gBlot(g, (rn() - .5) * 14, (rn() - .5) * 12, 11, win ? '220,235,240' : '195,218,195', .16);
}

function gPaintWater(g, rn, v, se, lake){
  var i, win = se === 3;
  /* zachowanie miękkich prądów i głębi bez okrągłych plam */
  gBlot(g, (rn() - .5) * 20, (rn() - .5) * 20, 15, lake ? '140,224,244' : '70,168,218', .16);
  gBlot(g, (rn() - .5) * 20, (rn() - .5) * 20, 14, '10,42,84', .14);
  /* delikatne fale z cieniem i jasnym grzbietem */
  g.lineCap = 'round';
  for (i = 0; i < 6; i++){
    var x = (rn() - .5) * 26, y = (rn() - .5) * 28, w = 3.8 + rn() * 4.4;
    g.lineWidth = 1.0; g.strokeStyle = 'rgba(8,34,74,.20)';
    g.beginPath(); g.moveTo(x - w, y + .8); g.quadraticCurveTo(x - w / 2, y - 1.2, x, y + .8); g.quadraticCurveTo(x + w / 2, y + 2.8, x + w, y + .8); g.stroke();
    g.lineWidth = .95; g.strokeStyle = lake ? 'rgba(235,252,255,.46)' : 'rgba(195,235,255,.36)';
    g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x - w / 2, y - 2.0, x, y); g.quadraticCurveTo(x + w / 2, y + 2.0, x + w, y); g.stroke();
  }
  /* zimą dryfujące kry lodowe */
  if (win && v % 2 === 0){
    for (i = 0; i < 2; i++){
      var ix = (rn() - .5) * 20, iy = (rn() - .5) * 20, ir = 3.2 + rn() * 2.4;
      g.fillStyle = 'rgba(218,238,248,.68)';
      g.beginPath(); g.moveTo(ix - ir, iy); g.lineTo(ix - ir * .3, iy - ir * .58); g.lineTo(ix + ir * .8, iy - ir * .35); g.lineTo(ix + ir, iy + ir * .35); g.lineTo(ix - ir * .2, iy + ir * .55); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = .6; g.stroke();
    }
  } else {
    /* subtelne słoneczne iskierki */
    g.fillStyle = 'rgba(255,252,238,.78)';
    for (i = 0; i < 3; i++){
      var sx = (rn() - .5) * 24, sy = (rn() - .5) * 24;
      gEll(g, sx, sy, 1.4, .35, 'rgba(255,252,238,.72)');
      gEll(g, sx, sy, .35, 1.4, 'rgba(255,252,238,.72)');
    }
  }
  g.lineCap = 'butt';
}

/* zgodność wsteczna z kodem zewnętrznym */
function gArtPlains(g, rn, v, se){ gPaintPlains(g, rn, v, se); }
function gArtForest(g, rn, v, se){ gPaintForest(g, rn, v, se); }
function gArtMountain(g, rn, v, se){ gPaintMountain(g, rn, v, se); }
function gArtDesert(g, rn, v, se){ gPaintDesert(g, rn, v, se); }
function gArtCoast(g, rn, v, se){ gPaintCoast(g, rn, v, se); }
function gArtSwamp(g, rn, v, se){ gPaintSwamp(g, rn, v, se); }
function gArtWater(g, rn, v, se, lake){ gPaintWater(g, rn, v, se, lake); }

function gfxTerrain(g, ty, v, se, mask, lake){
  var rn = gRng(ty * 977 + v * 131 + 7), P = gPal(ty, se);
  g.save(); gHexPath(g, R + .6); g.clip();
  g.fillStyle = gLin(g, -42, -56, 42, 56, P[0], P[1]);
  g.fillRect(-W, -R - 3, 2 * W, 2 * R + 6);
  GS = null; if (mask) gShore(g, mask, lake | 0, se, v);
  if (ty === 0) gPaintWater(g, rn, v, se, false);
  else if (ty === 1) gPaintWater(g, rn, v, se, true);
  else if (ty === 2) gPaintDesert(g, rn, v, se);
  else if (ty === 3) gPaintForest(g, rn, v, se);
  else if (ty === 4) gPaintMountain(g, rn, v, se);
  else if (ty === 6) gPaintCoast(g, rn, v, se);
  else if (ty === 7) gPaintSwamp(g, rn, v, se);
  else gPaintPlains(g, rn, v, se);
  g.restore(); GS = null;
}

return {pal: gPal, terrain: gfxTerrain};
})();

/* rysuje kafelek (z cache) na głównym canvasie */
function gfxTile(ty, q, r, x, y, pr){
  GFX.cur = pr;
  var se = (typeof wxSeasonIdx === 'function' && S) ? wxSeasonIdx(S.round) : 1, v = Math.floor(seeded(q, r) * 8) % 8;
  /* kwantyzacja rozdzielczości sprite'ów (co ~25%) + pamięć kilku poziomów: zoom nie kasuje już całego cache i nie przerysowuje wszystkich kafelków od zera */
  var lvl = Math.ceil(Math.log(Math.max(.05, pr)) / Math.log(1.5) - 1e-6), prq = Math.pow(1.5, lvl);   /* sprite zawsze >= potrzebnej rozdzielczości (nigdy powiększany = ostro) */
  if (GFX.lv !== lvl){
    GFX.lv = lvl; GFX.pr = lvl;
    var L = GFX.lvls || (GFX.lvls = {}), ord = GFX.ord || (GFX.ord = []);
    if (!L[lvl]){ L[lvl] = {}; ord.push(lvl); while (ord.length > 4){ delete L[ord.shift()]; } }
    GFX.cache = L[lvl];
  }
  var sm = gfxShoreMask(q, r, ty), key = ty + '|' + v + '|' + se + '|' + sm[0] + '|' + sm[1] + '|' + gStyleKey(), sp = GFX.cache[key], SW = W + 4, SH = 2 * R + 4;
  if (!sp){
    var w = Math.ceil(SW * prq), h = Math.ceil(SH * prq);
    sp = document.createElement('canvas'); sp.width = w; sp.height = h;
    var g = sp.getContext('2d'); g.setTransform(w / SW, 0, 0, h / SH, w / 2, h / 2);
    gfxTerrain(g, ty, v, se, sm[0], sm[1]); GFX.cache[key] = sp;
  }
  cx.drawImage(sp, x - SW / 2, y - SH / 2, SW, SH);
  gfxBlend(ty, q, r, x, y, se);
  if (ty === 1) gfxRiverTile(q, r, x, y);
}


/* ---------- duże rzeki: brzegi, głębszy nurt i znaczniki prądu na polu rzeki ---------- */
function gfxRiverTile(q, r, x, y){
  if (typeof rbData !== 'function' || !S) return;
  var d = rbData(), dir = d.m.get(r * S.w + q); if (dir === undefined) return;
  /* brzegi rysuje linia brzegowa pól lądu; tu tylko głębszy nurt i delikatne smugi prądu */
  var gr = cx.createRadialGradient(x, y, 2, x, y, R * .95);
  gr.addColorStop(0, 'rgba(14,70,140,.30)'); gr.addColorStop(.7, 'rgba(14,70,140,.10)'); gr.addColorStop(1, 'rgba(14,70,140,0)');
  cx.save(); hex(x, y, R - .5); cx.clip(); cx.fillStyle = gr; cx.fillRect(x - R, y - R, 2 * R, 2 * R);
  var ang = Math.PI / 180 * 60 * dir, ux = Math.cos(ang), uy = Math.sin(ang), px = -uy, py = ux, lanes = [-8.5, -2.8, 2.8, 8.5], li, t;
  cx.lineCap = 'round'; cx.lineJoin = 'round'; cx.lineWidth = 1.1;
  for (li = 0; li < lanes.length; li++){
    cx.strokeStyle = 'rgba(235,248,255,' + (li % 2 ? .30 : .20) + ')'; cx.setLineDash([8, 6]); cx.lineDashOffset = li * 5; cx.beginPath();
    for (t = -17; t <= 17.1; t += 2){ var off = lanes[li] + Math.sin(t * .33 + li * 1.7) * 1.7; cx[t < -16 ? 'moveTo' : 'lineTo'](x + ux * t + px * off, y + uy * t + py * off); }
    cx.stroke();
  }
  cx.setLineDash([]);
  cx.strokeStyle = 'rgba(235,248,255,.34)'; cx.lineWidth = 1.2; cx.beginPath();
  cx.moveTo(x + ux * 9 - ux * 3.6 + px * 2.8, y + uy * 9 - uy * 3.6 + py * 2.8); cx.lineTo(x + ux * 9, y + uy * 9); cx.lineTo(x + ux * 9 - ux * 3.6 - px * 2.8, y + uy * 9 - uy * 3.6 - py * 2.8); cx.stroke();
  cx.lineCap = 'butt'; cx.restore();
}

/* ---------- płynne przejścia między polami ----------
   Każdy kafelek lekko „wciąga" kolor sąsiada przy wspólnej krawędzi (tylko w obrębie własnego heksa,
   więc kolejność rysowania nie ma znaczenia). Połowa przejścia z jednej strony + połowa z drugiej
   daje ciągły gradient. Sąsiedzi poza zasięgiem wzroku są pomijani (brak wycieku informacji).
   Woda <-> ląd: też mieszany kolor (bez dodatkowych fal na brzegu). */
function gRgba(hex, a){
  var n = parseInt(String(hex).replace('#', '').slice(0, 6), 16); if (isNaN(n)) n = 0x888888;
  return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
}
function gfxBlend(ty, q, r, x, y, se){
  if (!S || !S.t || ty < 2 || flatOn()) return;
  if (window.IFX && window.IFX.opt && window.IFX.opt.blend === false) return;
  var all = (typeof spec !== 'undefined' && spec), seen = all ? null : S.pl[meIdx()].seen;
  var dr = (r & 1) ? [[1,0],[1,1],[0,1],[-1,0],[0,-1],[1,-1]] : [[1,0],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1]];
  var ap = W / 2, rad = R * 1.3, saved = false;
  for (var k = 0; k < 6; k++){
    var nq = q + dr[k][0], nr = r + dr[k][1];
    if (nq < 0 || nr < 0 || nq >= S.w || nr >= S.h) continue;
    var i = nr * S.w + nq;
    if (seen && seen[i] != '1') continue;
    var nty = +S.t[i];
    if (nty === ty || nty < 2) continue;   /* sąsiednią wodę rysuje linia brzegowa (gShore) */
    if (!saved){ cx.save(); hex(x, y, R + .8); cx.clip(); saved = true; }   /* własne pole z minimalnym zakładem na szew (bez jasnej linii na styku); sąsiad robi swoją połowę przejścia */
    var an = Math.PI / 180 * 60 * k, nx = Math.cos(an), ny = Math.sin(an);
    var col = gPal(nty, se)[0], al = nty < 2 ? .42 : .6;
    /* miękka plama koloru sąsiada wycentrowana na środku wspólnej krawędzi: okrągły spadek w głąb pola i wzdłuż krawędzi,
       więc nie ma ostrych końców pasków ani „kwadratów”; przy rogach plamy sąsiednich krawędzi płynnie się sumują */
    var ex = x + nx * ap, ey = y + ny * ap, rg = cx.createRadialGradient(ex, ey, 0, ex, ey, rad);
    rg.addColorStop(0, gRgba(col, al)); rg.addColorStop(.18, gRgba(col, al * .84)); rg.addColorStop(.4, gRgba(col, al * .5));
    rg.addColorStop(.62, gRgba(col, al * .22)); rg.addColorStop(.82, gRgba(col, al * .06)); rg.addColorStop(1, gRgba(col, 0));
    cx.fillStyle = rg; cx.fillRect(x - R - 2, y - R - 2, 2 * R + 4, 2 * R + 4);
  }
  if (saved) cx.restore();
}
function gHash(a, b){ var v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); }

/* ---------- budynki ---------- */
function gfxHouse(g, x, y, col, up){
  var s = up ? 1.14 : 1, lit = gShade(col, .25), dk = gShade(col, -.3);
  g.save(); g.translate(x, y + 1); g.scale(s, s);
  gEll(g, 0, 8, 14, 4.2, 'rgba(0,0,0,.32)');
  g.fillStyle = '#8a8070'; g.fillRect(6, -16, 4, 9); g.fillStyle = '#a69d8b'; g.fillRect(6, -16, 1.6, 9); g.fillStyle = '#6f6759'; g.fillRect(5.2, -17.6, 5.6, 2);
  g.fillStyle = gLin(g, -9, 0, 9, 0, '#f0ddb0', '#cdb27c'); g.fillRect(-9, -4, 18, 12);
  g.fillStyle = '#8d8676'; g.fillRect(-9, 5, 18, 3.2);
  g.strokeStyle = '#6b4a30'; g.lineWidth = 1; g.beginPath();
  g.moveTo(-9, -4); g.lineTo(-9, 8); g.moveTo(9, -4); g.lineTo(9, 8); g.moveTo(-9, 1); g.lineTo(9, 1); g.moveTo(0, -4); g.lineTo(0, 1);
  g.moveTo(-9, -4); g.lineTo(-4.5, 1); g.moveTo(9, -4); g.lineTo(4.5, 1); g.stroke();
  g.fillStyle = '#5a3a24'; g.beginPath(); g.moveTo(-3.2, 8); g.lineTo(-3.2, 3.2); g.arc(-.7, 3.2, 2.5, Math.PI, 0); g.lineTo(1.8, 8); g.closePath(); g.fill();
  g.fillStyle = '#e7c46a'; g.fillRect(.7, 5.4, .9, .9);
  g.fillStyle = col; g.fillRect(3.2, 1.6, 1.4, 4.2); g.fillRect(8.2, 1.6, 1.2, 4.2);
  g.fillStyle = '#f7dd90'; g.fillRect(4.6, 1.8, 3.6, 3.8); g.strokeStyle = '#5a3a24'; g.lineWidth = .8; g.strokeRect(4.6, 1.8, 3.6, 3.8);
  g.beginPath(); g.moveTo(6.4, 1.8); g.lineTo(6.4, 5.6); g.moveTo(4.6, 3.7); g.lineTo(8.2, 3.7); g.stroke();
  g.fillStyle = col; g.fillRect(-8, 2, 1.4, 4);
  g.fillStyle = '#cf5f3d'; g.beginPath(); g.moveTo(-12.5, -2.5); g.lineTo(0, -15.5); g.lineTo(0, -2.5); g.closePath(); g.fill();
  g.fillStyle = '#9b3d27'; g.beginPath(); g.moveTo(12.5, -2.5); g.lineTo(0, -15.5); g.lineTo(0, -2.5); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(60,20,10,.45)'; g.lineWidth = .8; g.beginPath(); g.moveTo(-8, -6.4); g.lineTo(8, -6.4); g.moveTo(-4.5, -10); g.lineTo(4.5, -10); g.stroke();
  g.strokeStyle = up ? '#e8c35a' : '#4a2418'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-12.5, -2.5); g.lineTo(0, -15.5); g.lineTo(12.5, -2.5); g.stroke();
  g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(-9, -2.5, 18, 1.6);
  g.strokeStyle = '#4a3a2a'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -15.5); g.lineTo(0, -22); g.stroke();
  g.fillStyle = col; g.beginPath(); g.moveTo(0, -22); g.lineTo(6.5, -20); g.lineTo(0, -18); g.closePath(); g.fill();
  g.fillStyle = dk; g.beginPath(); g.moveTo(0, -20); g.lineTo(6.5, -20); g.lineTo(0, -18); g.closePath(); g.fill();
  g.restore();
}
function gfxTower(g, x, y, col){
  g.save(); g.translate(x, y + 1);
  gEll(g, 0, 9, 11, 3.4, 'rgba(0,0,0,.35)');
  g.fillStyle = gLin(g, -7, 0, 7, 0, '#d6d0c0', '#8a8476'); g.fillRect(-6.5, -10, 13, 19);
  g.fillStyle = '#7d776a'; g.fillRect(-8, 6, 16, 3.4);
  g.strokeStyle = 'rgba(50,45,38,.35)'; g.lineWidth = .7; g.beginPath();
  for (var j = 0; j < 4; j++){ var yy = -6 + j * 4.4; g.moveTo(-6.5, yy); g.lineTo(6.5, yy); for (var i = 0; i < 2; i++){ var xx = -3 + i * 6 + (j % 2 ? 2 : 0); g.moveTo(xx, yy); g.lineTo(xx, yy + 4.4); } }
  g.stroke();
  g.fillStyle = col; g.fillRect(-6.5, -9.4, 13, 2.4);
  g.fillStyle = '#aaa393'; g.fillRect(-9, -14, 18, 5); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(-9, -10, 18, 1.2);
  g.fillStyle = '#c9c2b0'; for (i = 0; i < 4; i++) g.fillRect(-9 + i * 5.4, -17.4, 3.2, 3.6);
  g.fillStyle = '#2b2620'; g.fillRect(-.8, -5, 1.6, 5);
  g.beginPath(); g.moveTo(-2.6, 8); g.lineTo(-2.6, 4); g.arc(0, 4, 2.6, Math.PI, 0); g.lineTo(2.6, 8); g.closePath(); g.fill();
  g.strokeStyle = '#3d3226'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -17.4); g.lineTo(0, -26); g.stroke();
  g.fillStyle = col; g.beginPath(); g.moveTo(0, -26); g.lineTo(7.5, -23.6); g.lineTo(0, -21.2); g.closePath(); g.fill();
  g.fillStyle = gShade(col, -.3); g.beginPath(); g.moveTo(0, -23.6); g.lineTo(7.5, -23.6); g.lineTo(0, -21.2); g.closePath(); g.fill();
  g.restore();
}
function gfxCastle(g, x, y, col, lv, sel){
  var lit = gShade(col, .22), dk = gShade(col, -.35), i;
  g.save(); g.translate(x, y + 2); g.scale(.86, .86);
  gEll(g, 0, 10, 20, 5.5, 'rgba(0,0,0,.38)');
  gEll(g, 0, 9.5, 18, 4.2, 'rgba(140,115,75,.6)');
  /* mur kurtynowy */
  g.fillStyle = gLin(g, 0, -2, 0, 10, '#dad4c3', '#a29b8a'); g.fillRect(-17, -2, 34, 12);
  g.strokeStyle = 'rgba(70,64,54,.35)'; g.lineWidth = .7; g.beginPath();
  for (i = 0; i < 3; i++){ var yy = 1.4 + i * 3.1; g.moveTo(-17, yy); g.lineTo(17, yy); for (var k = 0; k < 9; k++){ var xx = -15 + k * 4 + (i % 2 ? 2 : 0); g.moveTo(xx, yy); g.lineTo(xx, yy + 3.1); } }
  g.stroke();
  g.fillStyle = '#cfc9b6'; for (i = 0; i < 7; i++) g.fillRect(-17 + i * 5.2, -5, 3.2, 3.4);
  g.fillStyle = col; g.fillRect(-17, 7.4, 34, 2.4);
  /* baszty narożne */
  [-14.5, 14.5].forEach(function(tx){
    g.fillStyle = gLin(g, tx - 5, 0, tx + 5, 0, '#dcd6c6', '#8c8678'); g.fillRect(tx - 5, -11, 10, 21);
    g.fillStyle = '#b3ad9b'; g.fillRect(tx - 6, -13, 12, 3); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(tx - 6, -10, 12, 1);
    g.fillStyle = '#2d2822'; g.fillRect(tx - .8, -7, 1.6, 4.5);
    g.fillStyle = lit; g.beginPath(); g.moveTo(tx - 7, -13); g.lineTo(tx, -25); g.lineTo(tx, -13); g.closePath(); g.fill();
    g.fillStyle = dk; g.beginPath(); g.moveTo(tx + 7, -13); g.lineTo(tx, -25); g.lineTo(tx, -13); g.closePath(); g.fill();
    if (lv >= 3){ g.strokeStyle = '#4a3a2a'; g.lineWidth = .9; g.beginPath(); g.moveTo(tx, -25); g.lineTo(tx, -30); g.stroke(); g.fillStyle = col; g.fillRect(tx, -30, 4.5, 2.6); }
  });
  /* donżon */
  g.fillStyle = gLin(g, -7, 0, 7, 0, '#e4decd', '#968f7f'); g.fillRect(-7, -16, 14, 24);
  g.strokeStyle = 'rgba(70,64,54,.3)'; g.lineWidth = .7; g.beginPath(); for (i = 0; i < 5; i++){ g.moveTo(-7, -12 + i * 4.6); g.lineTo(7, -12 + i * 4.6); } g.stroke();
  g.fillStyle = '#b9b3a1'; g.fillRect(-8.5, -18.5, 17, 3.2); g.fillStyle = '#d3cdbb'; for (i = 0; i < 4; i++) g.fillRect(-8.5 + i * 4.6, -21.4, 2.8, 3);
  g.fillStyle = lit; g.beginPath(); g.moveTo(-6, -21.4); g.lineTo(0, -32); g.lineTo(0, -21.4); g.closePath(); g.fill();
  g.fillStyle = dk; g.beginPath(); g.moveTo(6, -21.4); g.lineTo(0, -32); g.lineTo(0, -21.4); g.closePath(); g.fill();
  if (lv >= 2){ g.strokeStyle = '#e8c35a'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(-8.5, -18.6); g.lineTo(8.5, -18.6); g.stroke(); }
  g.strokeStyle = '#3d3226'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -32); g.lineTo(0, -39); g.stroke();
  g.fillStyle = col; g.beginPath(); g.moveTo(0, -39); g.lineTo(9, -36.4); g.lineTo(0, -33.8); g.closePath(); g.fill();
  g.fillStyle = dk; g.beginPath(); g.moveTo(0, -36.4); g.lineTo(9, -36.4); g.lineTo(0, -33.8); g.closePath(); g.fill();
  g.fillStyle = '#f4d27a'; for (i = -1; i <= 1; i += 2){ g.beginPath(); g.moveTo(i * 3.2 - 1.2, -8); g.lineTo(i * 3.2 - 1.2, -11.6); g.arc(i * 3.2, -11.6, 1.2, Math.PI, 0); g.lineTo(i * 3.2 + 1.2, -8); g.closePath(); g.fill(); }
  g.fillStyle = col; g.fillRect(-2.2, -6, 4.4, 8); g.beginPath(); g.moveTo(-2.2, 2); g.lineTo(0, 4.4); g.lineTo(2.2, 2); g.closePath(); g.fill();
  /* brama */
  var gt = g.createLinearGradient(0, 2, 0, 10); gt.addColorStop(0, '#4a3220'); gt.addColorStop(1, '#2a1a10');
  g.fillStyle = gt; g.beginPath(); g.moveTo(-4, 10); g.lineTo(-4, 6); g.arc(0, 6, 4, Math.PI, 0); g.lineTo(4, 10); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(220,200,150,.55)'; g.lineWidth = .7; g.beginPath(); for (i = -2; i <= 2; i++){ g.moveTo(i * 1.4, 3); g.lineTo(i * 1.4, 10); } g.moveTo(-4, 6.5); g.lineTo(4, 6.5); g.stroke();
  if (sel){ g.strokeStyle = '#fff'; g.lineWidth = 2.6; gHexPath(g, (R - 1) / .86); g.stroke(); }
  g.restore();
}
;
/* >>>>>>>>>> imperia-fx.js <<<<<<<<<< */
/* ==========================================================
   Imperia – efekty wizualne (shader WebGL)
   Nakładka na mapę, która nie blokuje klikania i nie zmienia logiki gry:
   - animowana woda (fale, odbłyski słońca, kaustyki, piana przy brzegu,
     głębia: płycizny jaśniejsze, głębiny ciemniejsze) – morze i jeziora bez szwów między heksami,
   - zimą: lód przy brzegach i kry, zamarznięte rzeki; deszcz: kręgi na wodzie; burza: wyższe fale,
   - płynące rzeki (kierunek przepływu wg danych rzek z gry),
   - miękkie cienie rzucane przez góry, lasy, domki, wieże i zamki (słońce z lewej-góry,
     długość cieni zależy od pory roku, pogoda je rozjaśnia/zanika),
   - przesuwające się cienie chmur, mgiełka nad bagnami, delikatna winieta.
   Szanuje mgłę wojny (pola niewidoczne są przyciemnione jak na mapie).
   Przycisk „✨ Efekty” (lewy górny róg mapy): Wysokie / Niskie / Wył. (zapamiętywane).
   Jakość dopasowuje się automatycznie do wydajności (skalowanie rozdzielczości).
   Wymaga: imperia-lib1.js (S, draw, rvData, C, R, W), imperia-weather.js (wxKey, wxSeasonIdx).
   ========================================================== */
(function(){
'use strict';

var FX = {q:'high', cv:null, gl:null, pg:null, U:{}, mask:null, maskW:0, maskH:0, maskOK:false,
          rivTex:null, rivKey:null, rivW:1, rivH:1, scale:1, ema:16, slow:0, fast:0, lastTs:0, lastDraw:0, fail:false, btn:null, t0:performance.now()};
try { var sv = localStorage.getItem('imp_fx'); if (sv === 'off' || sv === 'low' || sv === 'high') FX.q = sv; } catch (e) {}
FX.opt = {blend: true, zoom: true, anim: true, shadow: true, cloud: true, natb: true, nova: true, flat: false, atlas: false, paint: true};   /* flat: styl „Prosty” (ma pierwszeństwo przed nova) */   /* nova: styl grafiki „Nowy” (false = Klasyczny) */
try {
  var o2 = JSON.parse(localStorage.getItem('imp_fx2') || 'null');
  if (o2){
    if (o2.q === 'off' || o2.q === 'low' || o2.q === 'high') FX.q = o2.q;
    Object.keys(FX.opt).forEach(function(k){ if (typeof o2[k] === 'boolean') FX.opt[k] = o2[k]; });
    /* zapis sprzed dodania „Malowanego”: kto świadomie wybrał inny styl, zostaje przy nim; reszta dostaje Malowany */
    if (typeof o2.paint !== 'boolean' && (o2.nova === false || o2.atlas === true || o2.flat === true)) FX.opt.paint = false;
  }
} catch (e) {}
FX.save = function(){ try { localStorage.setItem('imp_fx2', JSON.stringify(Object.assign({q: FX.q}, FX.opt))); } catch (e) {} };
window.IFX = FX;

/* ---------- shadery ---------- */
var SHORE_MAXD = 56, SHORE_STEP = 6, SHORE_IN = 9;   /* SHORE_IN: ląd „skurczony” o tyle px – piana i płycizna zaczynają się tam, gdzie kończy się woda narysowana w polu lądu */   /* tekstura odległości od brzegu: zasięg (px mapy) i rozdzielczość */
var VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';

function fsSource(){
  return [
'#ifdef GL_FRAGMENT_PRECISION_HIGH',
'precision highp float;',
'#else',
'precision mediump float;',
'#endif',
'const float HR=' + R.toFixed(2) + ';',
'const float HW=' + W.toFixed(5) + ';',
'uniform vec2 uSize;uniform float uPx;uniform vec2 uOrg;uniform float uS;uniform float uT;',
'uniform vec2 uGrid;uniform sampler2D uMask;uniform sampler2D uRiv;uniform vec2 uRivSize;uniform sampler2D uShore;uniform vec2 uShoreSize;',
'uniform float uSeason,uRain,uStorm,uFog,uSnow,uHeat,uTan,uShade,uCloud,uQ;',

'float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
'vec2 h22(vec2 p){return vec2(h21(p),h21(p+vec2(41.7,13.3)));}',
'float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
'  return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);}',
/* szum gradientowy (Perlin) + obrót każdej oktawy: brak prostokątnych „kwadratów” na wodzie i chmurach, które dawał szum wartościowy na siatce */
'float gn(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);',
'  float a=dot(h22(i)-.5,f),b=dot(h22(i+vec2(1.,0.))-.5,f-vec2(1.,0.)),c=dot(h22(i+vec2(0.,1.))-.5,f-vec2(0.,1.)),d=dot(h22(i+vec2(1.,1.))-.5,f-vec2(1.,1.));',
'  return mix(mix(a,b,u.x),mix(c,d,u.x),u.y)*1.8+.5;}',
'float fbm(vec2 p){float s=.5*gn(p);p=mat2(.8,.6,-.6,.8)*p*2.1+7.;s+=.3*gn(p);p=mat2(.8,.6,-.6,.8)*p*2.03+3.;s+=.2*gn(p);return s;}',

/* siatka heksów (odd-r, jak C(q,r) w grze) */
'vec2 hexOf(vec2 p){',
'  vec2 d=p-vec2(HW*.5+5.,HR+5.);',
'  float x=(.57735027*d.x-.33333333*d.y)/HR,z=(.66666667*d.y)/HR,y=-x-z;',
'  float rx=floor(x+.5),ry=floor(y+.5),rz=floor(z+.5);',
'  float dx=abs(rx-x),dy=abs(ry-y),dz=abs(rz-z);',
'  if(dx>dy&&dx>dz)rx=-ry-rz;else if(dy>dz)ry=-rx-rz;else rz=-rx-ry;',
'  return vec2(rx+(rz-mod(rz,2.))/2.,rz);}',
'vec2 hexCenter(vec2 c){return vec2(HW*(c.x+mod(c.y,2.)*.5)+HW*.5+5.,1.5*HR*c.y+HR+5.);}',
'vec4 tileAt(vec2 c){',
'  if(c.x<0.||c.y<0.||c.x>=uGrid.x||c.y>=uGrid.y)return vec4(0.);',
'  return texture2D(uMask,(c+.5)/uGrid);}',
'float tyOf(vec4 t){return floor(t.r*255./32.+.5);}',
'vec2 nbOff(int k,float odd){',
'  if(k==0)return vec2(1.,0.);',
'  if(k==1)return vec2(odd>.5?1.:0.,1.);',
'  if(k==2)return vec2(odd>.5?0.:-1.,1.);',
'  if(k==3)return vec2(-1.,0.);',
'  if(k==4)return vec2(odd>.5?0.:-1.,-1.);',
'  return vec2(odd>.5?1.:0.,-1.);}',
'float landAt(vec2 p){vec4 t=tileAt(hexOf(p));return(t.g>.5&&tyOf(t)>1.5)?1.:0.;}',

/* wysokość terenu/budynków (px mapy) – do cieni */
'float hAt(vec2 p){',
'  vec2 c=hexOf(p);vec4 t=tileAt(c);if(t.g<.5)return 0.;',
'  float ty=tyOf(t),st=floor(t.a*3.+.5),d=length(p-hexCenter(c))/HR,h=0.;',
/* teren (góry, lasy) NIE rzuca już cieni – dawały brzydkie eliptyczne plamy na każdym polu; zostają tylko cienie budowli */
'  if(ty<-1.)h=0.;',
'  if(st>.5){float sh=st<1.5?4.:(st<2.5?7.:10.);h+=sh*(1.-smoothstep(.1,.6,d));}',
'  return h;}',
'float shadowAt(vec2 p){',
'  float hp=hAt(p),occ=0.;vec2 L=normalize(vec2(-.62,-.78));',
'  for(int i=1;i<=7;i++){float t=float(i)*3.;float hh=hAt(p+L*t)-hp-t*uTan;occ=max(occ,smoothstep(0.,1.,clamp(hh/9.,0.,1.))*(1.-t/26.));}',
'  return occ;}',

/* fale: gradient sumy sinusoid */
'void addW(inout vec2 g,vec2 p,vec2 d,float k,float sp,float a,float t){',
'  g+=d*k*a*cos(dot(d,p)*k-t*sp);}',

/* woda: zwraca (rgb, alfa krawędzi) */
'vec4 water(vec2 p,vec2 cr,float ty,float vis,float nf){',
'  float t=uT;',
/* odległość od brzegu (px) z gotowej tekstury: 1 odczyt zamiast ~30, a do tego gładkie, organiczne linie brzegowe zamiast krawędzi heksów */
'  float sd=texture2D(uShore,p/uShoreSize).r*' + SHORE_MAXD.toFixed(1) + ';float shore=sd;',
'  float depthN=fbm(p*.007+vec2(t*.006,-t*.004));',
/* głębia: organiczna, z szumem – płycizna turkusowa, środek morski, głębina granatowa */
'  float dep=smoothstep(0.,58.,sd+(depthN-.5)*26.);',
'  float shallow=1.-smoothstep(0.,.45,dep);shallow=shallow*shallow*(3.-2.*shallow);',
'  float winter=uSeason>2.5?1.:0.;',
'  bool ocean=ty<.5;',
'  vec3 cDeep=ocean?vec3(.035,.17,.34):vec3(.09,.33,.50);',
'  vec3 cMid=ocean?vec3(.07,.35,.55):vec3(.16,.50,.64);',
'  vec3 cShal=ocean?vec3(.24,.70,.78):vec3(.34,.78,.80);',
'  vec3 col=mix(cMid,cDeep,smoothstep(.35,1.,dep));',
'  col=mix(col,cShal,shallow);',
'  col=mix(col,vec3(.66,.86,.74),smoothstep(.6,1.,shallow)*.25*(1.-winter));',
'  col=mix(col,col*vec3(.9,1.,1.08)+vec3(.05,.08,.10),winter*.6);',
'  col*=1.-.30*uStorm-.10*uRain;',
/* fale: proste, delikatne – woda spokojna i czytelna */
'  float amp=.45*(1.+1.8*uStorm+.5*uRain)*(1.-.5*shallow);',
'  vec2 g=vec2(0.);',
'  addW(g,p,vec2(.8,.6),.19,1.1,1.,t);',
'  addW(g,p,vec2(-.5,.87),.31,1.5,.6,t);',
'  vec3 n=normalize(vec3(-g*amp*.55,1.));',
'  vec3 Ls=normalize(vec3(-.45,-.6,.66));',
'  col*=1.+(dot(n,Ls)-Ls.z)*1.;',
'  col=mix(col,vec3(.58,.63,.65),uFog*.35);',
'  float spec=pow(max(dot(n,normalize(Ls+vec3(0.,0.,1.))),0.),90.)*(1.-.75*uFog-.5*uStorm-.3*uRain-.6*shallow);',
'  col+=vec3(1.,.97,.88)*spec*.5;',
/* sztorm: ciemna, szarozielona woda, smugi wiatru i białe grzywy – w tym samym prostym stylu */
'  if(uStorm>.01){',
'    col=mix(col,vec3(.10,.20,.24)+vec3(.05,.07,.06)*shallow,uStorm*.55);',
'    vec2 sw=vec2(p.x*.9+p.y*.45,p.y*.9-p.x*.45);',
'    float streak=smoothstep(.62,.9,vn(vec2(sw.x*.018-t*.9,sw.y*.12)))*(1.-shallow*.5);',
'    col=mix(col,col*.78,uStorm*.5*vn(p*.006+vec2(t*.05,0.)));',
'    float cap=smoothstep(.70,.86,vn(p*.06+vec2(t*.7,t*.35)))*smoothstep(.5,.9,vn(p*.13-vec2(t*1.1,t*.4)));',
'    col=mix(col,vec3(.88,.93,.95),clamp(cap*.75+streak*.18,0.,1.)*uStorm*(1.-winter*.5));',
'  }',
/* lód zimą */
'  float ice=0.;',
'  if(winter>.5){float nz=fbm(p*.045+3.);ice=smoothstep(.52,.68,nz+shallow*.28-(ocean?.12:0.));',
'    float cr1=(1.-smoothstep(0.,.05,abs(sin(p.x*.17+sin(p.y*.21)*2.)*sin(p.y*.13+p.x*.05))));',
'    col=mix(col,vec3(.86,.94,.98)-cr1*.10,ice*.85);}',
/* piana / lód przy brzegu */
'  float foamW=4.2+2.2*sin(t*1.7+p.x*.04+p.y*.05)+winter*2.;',
'  float fd=shore+(sin(p.y*.3+t*2.)+sin(p.x*.23-t*1.7))*.9;',
'  float lace=.55+.45*smoothstep(.1,.6,.5+.5*sin(p.x*.7+p.y*.4+t*1.3)*sin(p.y*.8-p.x*.3));',
'  float foam=(1.-smoothstep(foamW-2.5,foamW,fd))*lace;',
'  foam+=(1.-smoothstep(0.,1.2,abs(fd-(foamW+4.5+3.*sin(t*1.7-1.)))))*.4*(1.-winter);',
'  col=mix(col,mix(vec3(1.),vec3(.85,.94,1.),winter),clamp(foam*nf,0.,1.)*.9);',
/* kręgi deszczu */
'  if(uRain>.01&&uQ>.5&&uS>.6){vec2 cc=p/16.;vec2 id=floor(cc),f=fract(cc)-.5;float hh=h21(id);',
'    float ph=fract(t*(.8+hh*.5)+hh*7.);float rd=length(f+(h22(id)-.5)*.4);',
'    float ring=(1.-smoothstep(0.,.07,abs(rd-ph*.5)))*(1.-ph)*step(hh,uRain*.9);col+=vec3(.9,.95,1.)*ring*.35*(1.-ice);}',
'  float wv=fract(sd*.035-t*.16+depthN*.6);float roll=smoothstep(0.,.07,wv)*(1.-smoothstep(.07,.17,wv))*smoothstep(46.,4.,sd)*(1.-winter)*(1.-.6*uStorm);',
'  col=mix(col,vec3(.93,.99,1.),roll*nf*.42*(.35+.65*shallow));',
'  float ea=smoothstep(-.5,1.,shore);',
'  return vec4(col,ea);}',

/* widoczność wygładzona między polami: woda poza zasięgiem wzroku ściemnia się płynnie, bez ostrej krawędzi heksów */
'float visS(vec2 p,vec2 cr,float own){',
'  float odd=mod(cr.y,2.);',
'  float w0=1.-smoothstep(0.,1.,length(p-hexCenter(cr))/HW);float s=w0*own,ws=w0;',
'  for(int k=0;k<6;k++){vec2 nc=cr+nbOff(k,odd);vec4 nt=tileAt(nc);float nb=nt.g>.5?nt.b:own;float wk=1.-smoothstep(0.,1.,length(p-hexCenter(nc))/HW);s+=wk*nb;ws+=wk;}',
'  return s/ws;}',
'void main(){',
'  vec2 css=vec2(gl_FragCoord.x,uSize.y*uPx-gl_FragCoord.y)/uPx;',
'  vec2 p=(css-uOrg)/uS;',
'  vec3 P=vec3(0.);float A=0.;',
'  vec2 cr=hexOf(p);vec4 t=tileAt(cr);',
'  if(t.g>.5){',
'    float ty=tyOf(t),dim=mix(.45,1.,visS(p,cr,t.b));',
'    vec3 sc=vec3(.03,.07,.14);',
/* cienie + cienie chmur */
'    float sh=uS>.7?shadowAt(p)*.2*uShade:0.;',
'    float cl=smoothstep(.52,.78,fbm(p*.0042+vec2(uT*.006,uT*.003)))*.17*uCloud;',
'    float sa=(sh+cl)*(t.b>.5?1.:.5);',
'    P+=sc*sa;A+=sa;',
/* woda */
'    if(ty<1.5){',
'      vec4 w=water(p,cr,ty,t.b,1.);',
'      vec3 wc=mix(w.rgb*dim,sc,clamp(sa*.9,0.,.7));',
'      P=P*(1.-w.a)+wc*w.a;A=A*(1.-w.a)+w.a;',
'    }',
/* pole lądu przy wodzie: woda z shadera wchodzi kilka px w pole i miękko zanika – bez widocznej krawędzi heksa */
"    else if(mod(floor(t.r*255.+.5),32.)<.5){vec2 hc=hexCenter(cr);vec2 dd=p-hc;float odd=mod(cr.y,2.),fa=0.,wt=0.;",
"      for(int k=0;k<6;k++){float an=1.0471976*float(k);float ed=HW*.5-dot(dd,vec2(cos(an),sin(an)));",
"        if(ed<10.){vec4 nt=tileAt(cr+nbOff(k,odd));if(nt.g>.5&&tyOf(nt)<1.5){float f=1.-smoothstep(0.,9.,ed);if(f>fa){fa=f;wt=tyOf(nt);}}}}",
/* na samej krawędzi pola woda jest identyczna jak w polu morza (pełne krycie, ta sama piana), a w głąb lądu płynnie zanika – bez linii na styku */
"      if(fa>.001){vec4 w=water(p,cr,wt,t.b,fa*fa);float wa=fa*fa*(3.-2.*fa);",
"        vec3 wc=mix(w.rgb*dim,sc,clamp(sa*.9,0.,.7));P=P*(1.-wa)+wc*wa;A=A*(1.-wa)+wa;}}",
/* rzeki */
'    if(p.x>=0.&&p.y>=0.&&p.x<uRivSize.x&&p.y<uRivSize.y){',
'      vec4 rv=texture2D(uRiv,p/uRivSize);',
'      float cv=rv.a*rv.b;if(cv>.02){',
'        vec2 dir=rv.rg*2.-1.;float dl=length(dir);dir=dl>.01?dir/dl:vec2(1.,0.);',
'        vec2 pp=vec2(-dir.y,dir.x);float winter=uSeason>2.5?1.:0.;',
'        float sp=mix(26.,3.,winter);',
'        float lat=dot(p,pp)+sin(dot(p,dir)*.07-uT*.45)*2.6+sin(dot(p,dir)*.17-uT*.8)*1.1;float fl=vn(vec2(dot(p,dir)*.10-uT*sp*.1,lat*.38));',
'        float fl2=vn(vec2(dot(p,dir)*.24-uT*sp*.17,lat*.62+5.));',
'        float streak=smoothstep(.42,.95,fl*.6+fl2*.4+.1)*cv;',
'        float ra=clamp(streak*.34+winter*cv*.35,0.,.8)*dim;',
'        vec3 rc=mix(vec3(.75,.93,1.),vec3(.9,.96,1.),winter);',
'        P=P*(1.-ra)+rc*ra;A=ra+A*(1.-ra);',
'      }',
'    }',
/* mgiełka nad bagnami */
'    if(ty>6.5&&ty<7.5&&uQ>.5){',
'      float m=smoothstep(.4,.8,fbm(p*.03+vec2(uT*.02,-uT*.012)))*.20*dim;',
'      vec3 mc=vec3(.78,.86,.72);P=P*(1.-m)+mc*m;A=m+A*(1.-m);',
'    }',
'  }',
/* winieta */
'  vec2 uv=css/uSize-.5;',
'  float vg=smoothstep(.42,.95,length(uv*vec2(1.05,1.2)))*.24;',
'  P*=(1.-vg);A=A*(1.-vg)+vg;',
'  gl_FragColor=vec4(P,A);',
'}'
  ].join('\n');
}

/* ---------- inicjalizacja GL ---------- */
function compile(gl, type, src){
  var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)){ var e = gl.getShaderInfoLog(s); gl.deleteShader(s); throw new Error(e); }
  return s;
}
function initGL(){
  var cv = document.createElement('canvas');
  cv.id = 'ifx'; cv.setAttribute('aria-hidden', 'true');
  var gl = cv.getContext('webgl', {alpha:true, premultipliedAlpha:true, antialias:false, depth:false, stencil:false}) ||
           cv.getContext('experimental-webgl', {alpha:true, premultipliedAlpha:true, antialias:false});
  if (!gl) throw new Error('Brak WebGL');
  var pg = gl.createProgram();
  gl.attachShader(pg, compile(gl, gl.VERTEX_SHADER, VS));
  gl.attachShader(pg, compile(gl, gl.FRAGMENT_SHADER, fsSource()));
  gl.linkProgram(pg);
  if (!gl.getProgramParameter(pg, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pg));
  gl.useProgram(pg);
  var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(pg, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  ['uSize','uPx','uOrg','uS','uT','uGrid','uMask','uRiv','uRivSize','uShore','uShoreSize','uSeason','uRain','uStorm','uFog','uSnow','uHeat','uTan','uShade','uCloud','uQ']
    .forEach(function(n){ FX.U[n] = gl.getUniformLocation(pg, n); });
  FX.mask = gl.createTexture(); FX.rivTex = gl.createTexture(); FX.shoreTex = gl.createTexture();
  [FX.mask, FX.rivTex, FX.shoreTex].forEach(function(t, i){
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, i ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, i ? gl.LINEAR : gl.NEAREST);
  });
  gl.uniform1i(FX.U.uMask, 0); gl.uniform1i(FX.U.uRiv, 1); gl.uniform1i(FX.U.uShore, 2);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.clearColor(0, 0, 0, 0);
  cv.addEventListener('webglcontextlost', function(e){ e.preventDefault(); FX.fail = true; cv.style.display = 'none'; });
  document.body.appendChild(cv);
  FX.cv = cv; FX.gl = gl; FX.pg = pg;
}

/* ---------- dane z gry: maska pól (typ terenu, widoczność, budowle) ---------- */
function buildMask(V){
  if (!FX.gl || typeof S === 'undefined' || !S || !S.t) return;
  var gl = FX.gl, w = S.w, h = S.h, n = w * h, d = FX.maskScratch;
  if (!d || d.length !== n * 4) d = FX.maskScratch = new Uint8Array(n * 4);
  d.fill(0); var i;
  var all = (typeof spec !== 'undefined' && spec), seen = all ? null : S.pl[meIdx()].seen;
  var hexB = FX.opt.natb === false;   /* granice proste leżą na krawędzi pola; naturalne biegną po brzegu, więc woda może miękko wejść w pole */
  for (i = 0; i < n; i++){
    d[i*4] = (+S.t[i]) * 32 + ((hexB && S.own && S.own[i] && S.own[i] !== '0') ? 1 : 0);   /* bit 0: pole ma właściciela przy granicach prostych (woda nie wchodzi wtedy na granicę państwa) */
    d[i*4+1] = (all || seen[i] == '1') ? 255 : 0;
    d[i*4+2] = (V && V[i]) ? 255 : 0;
  }
  (S.hs || []).forEach(function(k){ if (k >= 0 && k < n) d[k*4+3] = 85; });
  (S.tw || []).forEach(function(k){ if (k >= 0 && k < n) d[k*4+3] = 170; });
  (S.cities || []).forEach(function(c){ var k = c.r * w + c.q; if (k >= 0 && k < n) d[k*4+3] = 255; });
  var same = FX.maskW === w && FX.maskH === h && FX.maskBytes && FX.maskBytes.length === d.length;
  if (same){ for (i = 0; i < d.length; i++){ if (FX.maskBytes[i] !== d[i]){ same = false; break; } } }
  if (same) return; // Nie wysyłaj identycznej tekstury do GPU przy każdym marszu/zoomie.
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, FX.mask);
  if (FX.maskOK && FX.maskW === w && FX.maskH === h) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, d);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, d);
  if (!FX.maskBytes || FX.maskBytes.length !== d.length) FX.maskBytes = new Uint8Array(d.length);
  FX.maskBytes.set(d); FX.maskW = w; FX.maskH = h; FX.maskOK = true;

}

/* tekstura rzek: kolor = kierunek przepływu, alfa = pokrycie */
function buildRivers(){
  if (!FX.gl || !S) return;
  var key = (S.rv || null);
  var kb = (S.rb || null);
  var khm = (S.hm || null);
  if (FX.rivKey === key && FX.rivKB === kb && FX.rivHM === khm && FX.rivW === S.w && FX.rivH === S.h) return;
  var gl = FX.gl, bw = Math.ceil(W * (S.w + .5) + 10), bh = Math.ceil(R * 1.5 * S.h + R * .5 + 10);
  var mx = gl.getParameter(gl.MAX_TEXTURE_SIZE), k = Math.min(1, mx / Math.max(bw, bh), 2048 / Math.max(bw, bh) * 1.6);
  var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bw * k)); c.height = Math.max(1, Math.round(bh * k));
  var g = c.getContext('2d'); g.scale(k, k); g.lineCap = 'round'; g.lineWidth = 7;
  var segs = (typeof rvData === 'function') ? rvData().segs : [];
  var chs = (typeof rvChains === 'function') ? rvChains(segs) : [];
  chs.forEach(function(ch){
    var q = rvSmooth(ch.pts);
    for (var j = 0; j + 1 < q.length; j++){
      var dx = q[j+1][0] - q[j][0], dy = q[j+1][1] - q[j][1], L = Math.hypot(dx, dy) || 1;
      g.strokeStyle = 'rgb(' + Math.round(128 + dx / L * 127) + ',' + Math.round(128 + dy / L * 127) + ',255)';
      g.beginPath(); g.moveTo(q[j][0], q[j][1]); g.lineTo(q[j+1][0], q[j+1][1]); g.stroke();
    }
  });
  /* duże rzeki: nurt wzdłuż gładkiej linii środkowej łączącej kolejne pola wody (kierunek zmienia się płynnie, brzegi miękkie) */
  if (typeof rbData === 'function'){
    var rl = rbData().list, byI = {}, hasPrev = {}, rdr = function(r){ return (r & 1) ? [[1,0],[1,1],[0,1],[-1,0],[0,-1],[1,-1]] : [[1,0],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1]]; };
    rl.forEach(function(t){ byI[t.i] = t; });
    function nextOf(t){ var o = rdr(t.r)[t.d], nq = t.q + o[0], nr = t.r + o[1]; return (nq >= 0 && nr >= 0 && nq < S.w && nr < S.h) ? byI[nr * S.w + nq] : null; }
    rl.forEach(function(t){ var n = nextOf(t); if (n) hasPrev[n.i] = 1; });
    var done = {};
    rl.forEach(function(h){
      if (hasPrev[h.i] || done[h.i]) return;
      var P = [], t = h, a0 = Math.PI / 180 * 60 * h.d, c0 = C(h.q, h.r), guard = 0;
      P.push([c0[0] - Math.cos(a0) * W * .5, c0[1] - Math.sin(a0) * W * .5]);
      while (t && !done[t.i] && guard++ < 400){
        done[t.i] = 1; var c = C(t.q, t.r); P.push([c[0], c[1]]);
        var n = nextOf(t);
        if (!n){ var al = Math.PI / 180 * 60 * t.d; P.push([c[0] + Math.cos(al) * W * .5, c[1] + Math.sin(al) * W * .5]); }
        t = n;
      }
      if (P.length < 2) return;
      /* próbkowanie gładkiej krzywej (kwadratowe przez środki odcinków) */
      var Q = [P[0]], i, j, m0, m1;
      function mid(a, b){ return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }
      m0 = mid(P[0], P[1] || P[0]); Q.push(m0);
      for (i = 1; i < P.length - 1; i++){
        m0 = mid(P[i-1], P[i]); m1 = mid(P[i], P[i+1]);
        if (i === 1) m0 = Q[Q.length - 1];
        for (j = 1; j <= 6; j++){ var u = j / 6, v2 = 1 - u; Q.push([v2 * v2 * m0[0] + 2 * u * v2 * P[i][0] + u * u * m1[0], v2 * v2 * m0[1] + 2 * u * v2 * P[i][1] + u * u * m1[1]]); }
      }
      Q.push(P[P.length - 1]);
      g.lineCap = 'butt'; g.lineJoin = 'round';
      [[27, .35], [21, .6], [15, .82], [9, 1]].forEach(function(L){
        g.lineWidth = L[0];
        for (var k2 = 0; k2 + 1 < Q.length; k2++){
          var dx = Q[k2+1][0] - Q[k2][0], dy = Q[k2+1][1] - Q[k2][1], ln = Math.hypot(dx, dy); if (ln < .01) continue;
          g.strokeStyle = 'rgb(' + Math.round(128 + dx / ln * 127) + ',' + Math.round(128 + dy / ln * 127) + ',' + Math.round(255 * L[1]) + ')';
          g.beginPath(); g.moveTo(Q[k2][0], Q[k2][1]); g.lineTo(Q[k2+1][0], Q[k2+1][1]); g.stroke();
        }
      });
    });
  }
  /* zamaskuj szczyty Wysokich Gór, żeby shader rzeki nie rysował blasku na wystających szczytach */
  if (typeof hmAt === 'function' && typeof window.gfxPeakTop === 'function'){
    g.save(); g.globalCompositeOperation = 'destination-out';
    for (var rr = 0; rr < S.h; rr++) for (var qq = 0; qq < S.w; qq++){
      if (!hmAt(qq, rr)) continue;
      var pc = C(qq, rr), pv = Math.floor(seeded(qq, rr) * 8) % 8;
      g.save(); g.translate(pc[0], pc[1]); window.gfxPeakTop(g, pv, 1); g.restore();
    }
    g.restore();
  }
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, FX.rivTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  FX.rivKey = key; FX.rivKB = kb; FX.rivHM = khm; FX.rivW = S.w; FX.rivH = S.h; FX.rivSize = [bw, bh];
}

/* tekstura odległości od brzegu: dla każdego punktu wody – odległość (px mapy) do najbliższego odkrytego lądu.
   Liczona na CPU tylko gdy zmieni się teren/odkryte pola; sampler LINEAR daje gładkie, organiczne linie brzegowe. */
function buildShore(){
  if (!FX.gl || typeof S === 'undefined' || !S || !S.t) return;
  var all = (typeof spec !== 'undefined' && spec), seen = all ? null : S.pl[meIdx()].seen;
  var sk = (all ? '*' : seen);
  if (FX.shT === S.t && FX.shS === sk && FX.shW === S.w && FX.shH === S.h) return;
  var gl = FX.gl, step = SHORE_STEP, bw = Math.ceil(W * (S.w + .5) + 10), bh = Math.ceil(R * 1.5 * S.h + R * .5 + 10);
  var fw = Math.max(2, Math.ceil(bw / step)), fh = Math.max(2, Math.ceil(bh / step)), fld = new Float32Array(fw * fh), M = SHORE_MAXD, q, r, i, x, y;
  fld.fill(M);
  var ap = W / 2 - SHORE_IN, cs = [1, .5, -.5], sn = [0, .8660254, .8660254];   /* normalne krawędzi heksa: 0°, 60°, 120° */
  for (r = 0; r < S.h; r++) for (q = 0; q < S.w; q++){
    i = r * S.w + q;
    if (+S.t[i] < 2 || (seen && seen[i] != '1')) continue;
    var c = C(q, r), ext = R + M, x0 = Math.max(0, Math.floor((c[0] - ext) / step)), x1 = Math.min(fw - 1, Math.ceil((c[0] + ext) / step));
    var y0 = Math.max(0, Math.floor((c[1] - ext) / step)), y1 = Math.min(fh - 1, Math.ceil((c[1] + ext) / step));
    for (y = y0; y <= y1; y++) for (x = x0; x <= x1; x++){
      var dx = (x + .5) * step - c[0], dy = (y + .5) * step - c[1], m = -1e9, k, v;
      for (k = 0; k < 3; k++){ v = Math.abs(dx * cs[k] + dy * sn[k]); if (v > m) m = v; }
      m -= ap; if (m < 0) m = 0;
      var o = y * fw + x; if (m < fld[o]) fld[o] = m;
    }
  }
  /* lekkie wygładzenie (box 3x3, 2 przebiegi) – gładsze krzywe brzegu */
  var tmp = new Float32Array(fw * fh), pass;
  for (pass = 0; pass < 2; pass++){
    for (y = 0; y < fh; y++) for (x = 0; x < fw; x++){
      var sum = 0, cnt = 0, yy, xx;
      for (yy = Math.max(0, y - 1); yy <= Math.min(fh - 1, y + 1); yy++) for (xx = Math.max(0, x - 1); xx <= Math.min(fw - 1, x + 1); xx++){ sum += fld[yy * fw + xx]; cnt++; }
      tmp[y * fw + x] = fld[y * fw + x] === 0 ? 0 : sum / cnt;   /* ląd zostaje 0 */
    }
    var sw = fld; fld = tmp; tmp = sw;
  }
  var d = new Uint8Array(fw * fh * 4);
  for (i = 0; i < fw * fh; i++){ var vv = Math.round(Math.min(1, fld[i] / M) * 255); d[i*4] = vv; d[i*4+1] = vv; d[i*4+2] = vv; d[i*4+3] = 255; }
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, FX.shoreTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, fw, fh, 0, gl.RGBA, gl.UNSIGNED_BYTE, d);
  gl.activeTexture(gl.TEXTURE0);
  FX.shoreSize = [fw * step, fh * step]; FX.shT = S.t; FX.shS = sk; FX.shW = S.w; FX.shH = S.h;
}

/* po każdym rysowaniu mapy odśwież maskę (V = widoczność) */
function hookDraw(){
  if (typeof window.draw !== 'function' || window.draw.__ifx) return;
  var orig = window.draw;
  var wrapped = function(V){
    var r = orig.apply(this, arguments);
    try { if (FX.gl) { buildMask(V); buildRivers(); buildShore(); } else FX.pendingV = V; } catch (e) {}
    return r;
  };
  wrapped.__ifx = true;
  window.draw = wrapped;
}

/* ---------- panel ustawień efektów ---------- */
function redrawAll(){
  try { if (typeof S !== 'undefined' && S && typeof draw === 'function') draw(vision(meIdx())); } catch (e) {}
  try { if (typeof FZ !== 'undefined' && FZ && typeof fzSched === 'function') fzSched(); } catch (e) {}
}
function syncPanel(){
  if (!FX.panel) return;
  FX.panel.querySelectorAll('[data-q]').forEach(function(b){ b.classList.toggle('on', b.getAttribute('data-q') === FX.q); });
  FX.panel.querySelectorAll('[data-b]').forEach(function(b){ b.classList.toggle('on', (b.getAttribute('data-b') === '1') === (FX.opt.natb !== false)); });
  var stNow = FX.opt.flat === true ? 'flat' : FX.opt.atlas === true ? 'atlas' : FX.opt.paint === true ? 'paint' : FX.opt.nova === false ? 'classic' : 'nova';
  FX.panel.querySelectorAll('[data-n]').forEach(function(b){ b.classList.toggle('on', b.getAttribute('data-n') === stNow); });
  FX.panel.querySelectorAll('input[data-o]').forEach(function(c){ c.checked = FX.opt[c.getAttribute('data-o')] !== false; });
}
/* przełączenie stylu grafiki: czyści pamięci podręczne kafli/mgły i przerysowuje mapę */
function applyNova(){
  var fl = FX.opt.flat === true, on = !fl && FX.opt.nova !== false;
  try { document.documentElement.classList.toggle('ist-nova', on); document.documentElement.classList.toggle('ist-flat', fl); document.documentElement.classList.toggle('ist-atlas', !fl && FX.opt.atlas === true); } catch (e) {}
  try { GFX.lvls = {}; GFX.ord = []; GFX.cache = {}; GFX.lv = null; } catch (e) {}
  try { if (window.__baseLayer) window.__baseLayer.sg = null; if (window.__fogLayer) window.__fogLayer.key = null; } catch (e) {}
  try { FX.frameKey = null; } catch (e) {}
  redrawAll();
}
function ensureBtn(){
  if (FX.btn) return;
  var st = document.createElement('style');
  st.textContent = '#ifx{position:fixed;z-index:3;pointer-events:none;display:none}#pan>#ifx{position:absolute}' +
    '#ifxBtn{position:fixed;z-index:45;display:none;padding:5px 10px;font:600 11.5px system-ui,sans-serif;color:#f0d9ad;' +
    'background:rgba(13,23,38,.72);border:1px solid rgba(214,170,91,.4);border-radius:999px;cursor:pointer}' +
    '#ifxBtn:hover{background:rgba(30,45,68,.88)}' +
    '#ifxPanel{position:fixed;z-index:46;display:none;width:268px;padding:12px 14px;font:12.5px system-ui,sans-serif;color:#d6dfeb;' +
    'background:rgba(13,23,38,.96);border:1px solid rgba(214,170,91,.45);border-radius:14px;box-shadow:0 14px 40px rgba(0,0,0,.5)}' +
    '#ifxPanel b{display:block;color:#f0d9ad;font-size:13.5px;margin-bottom:8px}' +
    '#ifxPanel .row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:5px 0;border-top:1px solid rgba(164,184,211,.1)}' +
    '#ifxPanel .seg{display:flex;gap:3px}' +
    '#ifxPanel .seg button{padding:3px 8px;font:600 11px system-ui,sans-serif;color:#c5d0df;background:rgba(255,255,255,.06);border:1px solid rgba(164,184,211,.25);border-radius:7px;cursor:pointer}' +
    '#ifxPanel .seg button.on{background:#d6aa5b;color:#1a1408;border-color:#d6aa5b}' +
    '#ifxPanel label.row{cursor:pointer}#ifxPanel input{accent-color:#d6aa5b;width:15px;height:15px}' +
    '#ifxPanel small{display:block;margin-top:8px;color:#8d9db0;font-size:11px;line-height:1.35}' +
    /* wygląd panelu i przycisku w stylu Nova */
    'html.ist-nova #ifxBtn{padding:6px 13px;color:#fff3d4;background:linear-gradient(180deg,rgba(46,64,96,.9),rgba(20,30,50,.92));border:1px solid rgba(240,205,130,.7);box-shadow:0 3px 12px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.18);backdrop-filter:blur(6px);transition:transform .12s,box-shadow .12s}' +
    'html.ist-nova #ifxBtn:hover{transform:translateY(-1px);background:linear-gradient(180deg,rgba(62,84,122,.94),rgba(26,38,62,.95));box-shadow:0 6px 16px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.22)}' +
    'html.ist-nova #ifxPanel{background:linear-gradient(180deg,rgba(26,38,62,.97),rgba(12,20,36,.98));border:1px solid rgba(240,205,130,.55);border-radius:18px;box-shadow:0 18px 50px rgba(0,0,0,.6),inset 0 1px 0 rgba(255,255,255,.1);backdrop-filter:blur(10px)}' +
    'html.ist-nova #ifxPanel b{color:#ffe9b8;letter-spacing:.3px;padding-bottom:6px;margin-bottom:6px;border-bottom:1px solid rgba(240,205,130,.28)}' +
    'html.ist-nova #ifxPanel .seg{background:rgba(0,0,0,.28);padding:2px;border-radius:999px;gap:2px}' +
    'html.ist-nova #ifxPanel .seg button{border:0;border-radius:999px;background:transparent;padding:4px 10px}' +
    'html.ist-nova #ifxPanel .seg button.on{background:linear-gradient(180deg,#f0cd82,#cf9a3e);color:#2a1d06;box-shadow:0 1px 4px rgba(0,0,0,.4)}' +
    'html.ist-nova #ifxPanel .row.nv{border-top:0;padding-bottom:7px;margin-bottom:2px;border-bottom:1px solid rgba(240,205,130,.2)}' +
    'html.ist-nova #ifxPanel .row.nv,html.ist-flat #ifxPanel .row.nv{flex-wrap:wrap}' +
    /* rząd „Styl grafiki” ma 5 przycisków – schodzą do drugiej linii i mieszczą się w panelu */
    '#ifxPanel .row.nv{flex-wrap:wrap}' +
    '#ifxPanel .row.nv .seg{flex:1 1 100%;flex-wrap:wrap;justify-content:center;border-radius:14px;box-sizing:border-box;max-width:100%}' +
    '#ifxPanel .row.nv .seg button{flex:1 1 auto;white-space:nowrap}' +
    /* styl Prosty: płaski, bez gradientów i cieni */
    'html.ist-flat #ifxBtn{padding:5px 11px;color:#e8edf3;background:#2b3442;border:1px solid #4b586b;border-radius:6px;box-shadow:none}' +
    'html.ist-flat #ifxBtn:hover{background:#38455a}' +
    'html.ist-flat #ifxPanel{background:#222b37;border:1px solid #4b586b;border-radius:8px;box-shadow:none;color:#dde4ec}' +
    'html.ist-flat #ifxPanel b{color:#fff}' +
    'html.ist-flat #ifxPanel .row{border-top:1px solid #343f4e}' +
    'html.ist-flat #ifxPanel .seg button{border-radius:5px;background:#2f3a49;border:1px solid #4b586b;color:#dde4ec}' +
    'html.ist-flat #ifxPanel .seg button.on{background:#e8edf3;color:#1b222c;border-color:#e8edf3}' +
    'html.ist-flat #ifsBtn{color:#e8edf3;background:#2b3442;border:1px solid #4b586b;border-radius:6px}' +
    /* styl Atlas: pergaminowy panel */
    'html.ist-atlas #ifxBtn{color:#4a3520;background:linear-gradient(180deg,#f3e6c4,#dcc596);border:1px solid #8a6a3a;box-shadow:0 3px 10px rgba(60,40,15,.4),inset 0 1px 0 rgba(255,255,255,.5)}' +
    'html.ist-atlas #ifxBtn:hover{background:linear-gradient(180deg,#f8edd0,#e6d0a0)}' +
    'html.ist-atlas #ifxPanel{color:#43301b;background:linear-gradient(180deg,#f1e3c0,#dcc696);border:1px solid #8a6a3a;box-shadow:0 18px 50px rgba(50,32,10,.55),inset 0 1px 0 rgba(255,255,255,.55)}' +
    'html.ist-atlas #ifxPanel b{color:#4a2f12;border-bottom:1px solid rgba(110,80,40,.4)}' +
    'html.ist-atlas #ifxPanel .row{border-top-color:rgba(110,80,40,.22)}' +
    'html.ist-atlas #ifxPanel small{color:#6b5236}' +
    'html.ist-atlas #ifxPanel .seg{background:rgba(90,60,25,.14)}' +
    'html.ist-atlas #ifxPanel .seg button{color:#4a3520}' +
    'html.ist-atlas #ifxPanel .seg button.on{background:linear-gradient(180deg,#8f5f2a,#6d4519);color:#fbeed0}' +
    'html.ist-atlas #ifxPanel input{accent-color:#7a4f20}';
  document.head.appendChild(st);
  var b = document.createElement('button'); b.id = 'ifxBtn'; b.type = 'button'; b.textContent = '✨ Efekty';
  b.title = 'Ustawienia efektów wizualnych (woda, cienie, przejścia, grafika przybliżenia)';
  var p = document.createElement('div'); p.id = 'ifxPanel';
  p.innerHTML = '<b>✨ Efekty wizualne</b>' +
    '<div class="row nv"><span>Styl grafiki<br><small style="margin:0">pola, budynki, jednostki, granice</small></span><span class="seg"><button type="button" data-n="nova">Nowy</button><button type="button" data-n="flat">Prosty</button><button type="button" data-n="classic">Klasyczny</button><button type="button" data-n="atlas">Atlas</button><button type="button" data-n="paint">Malowany</button></span></div>' +
    '<div class="row"><span>Shader mapy<br><small style="margin:0">woda, rzeki, cienie</small></span><span class="seg"><button type="button" data-q="high">Wysoki</button><button type="button" data-q="low">Niski</button><button type="button" data-q="off">Wył.</button></span></div>' +
    '<div class="row"><span>Granice państw</span><span class="seg"><button type="button" data-b="1">Naturalne</button><button type="button" data-b="0">Proste</button></span></div>' +
    '<label class="row"><span>Cienie</span><input type="checkbox" data-o="shadow"></label>' +
    '<label class="row"><span>Cienie chmur</span><input type="checkbox" data-o="cloud"></label>' +
    '<label class="row"><span>Płynne przejścia kolorów między polami</span><input type="checkbox" data-o="blend"></label>' +
    '<label class="row"><span>Ulepszona grafika przybliżenia i bitwy</span><input type="checkbox" data-o="zoom"></label>' +
    '<label class="row"><span>Animacja wody w przybliżeniu</span><input type="checkbox" data-o="anim"></label>' +
    '<small>Przy słabszym sprzęcie wybierz „Niski” albo „Wył.”. Ustawienia są zapamiętywane.</small>';
  b.onclick = function(e){ e.stopPropagation(); p.style.display = p.style.display === 'block' ? 'none' : 'block'; syncPanel(); };
  p.addEventListener('click', function(e){ e.stopPropagation(); });
  p.addEventListener('wheel', function(e){ e.stopPropagation(); }, {passive: true});
  p.querySelectorAll('[data-q]').forEach(function(x){
    x.onclick = function(){ FX.q = x.getAttribute('data-q'); FX.scale = 1; FX.slow = FX.fast = 0; FX.save(); syncPanel(); redrawAll(); };
  });
  p.querySelectorAll('[data-n]').forEach(function(x){
    x.onclick = function(){ var m = x.getAttribute('data-n'); FX.opt.flat = m === 'flat'; FX.opt.atlas = m === 'atlas'; FX.opt.paint = m === 'paint'; FX.opt.nova = m === 'nova' || m === 'atlas' || m === 'paint'; FX.save(); syncPanel(); applyNova(); };
  });
  p.querySelectorAll('[data-b]').forEach(function(x){
    x.onclick = function(){ FX.opt.natb = x.getAttribute('data-b') === '1'; FX.save(); syncPanel(); redrawAll(); };
  });
  p.querySelectorAll('input[data-o]').forEach(function(x){
    x.onchange = function(){ FX.opt[x.getAttribute('data-o')] = x.checked; FX.save(); redrawAll(); };
  });
  document.addEventListener('pointerdown', function(e){ if (p.style.display === 'block' && !p.contains(e.target) && e.target !== b) p.style.display = 'none'; }, true);
  document.body.appendChild(b); document.body.appendChild(p); FX.btn = b; FX.panel = p; syncPanel();
  try { document.documentElement.classList.toggle('ist-flat', FX.opt.flat === true); document.documentElement.classList.toggle('ist-nova', FX.opt.flat !== true && FX.opt.nova !== false); document.documentElement.classList.toggle('ist-atlas', FX.opt.flat !== true && FX.opt.atlas === true); } catch (e) {}
}
function placeUI(rc){
  var fz = (typeof FZ !== 'undefined' && FZ) ? document.getElementById('fzw') : null, x, y;
  if (fz){ var fr = fz.getBoundingClientRect(); x = fr.right - 104; y = fr.top + 108; }
  else { x = rc.left + 10; y = rc.top + 10; }
  var pk = x + '|' + y; if (FX.btn.__pk !== pk){ FX.btn.__pk = pk; FX.btn.style.display = 'block'; FX.btn.style.left = x + 'px'; FX.btn.style.top = y + 'px'; }
  var pw = FX.panel, pl = Math.max(8, Math.min(window.innerWidth - 280, x)), pt = y + 32;
  if (pt + 440 > window.innerHeight) pt = Math.max(8, y - 440);
  var wk2 = pl + '|' + pt; if (pw.__wk !== wk2){ pw.__wk = wk2; pw.style.left = pl + 'px'; pw.style.top = pt + 'px'; }
}

/* trwa zoom kółkiem (ustawiane w 1-silnik.js) – nakładka chwilowo w niższej rozdzielczości */
function mvNow(){ return (window.__fxMoveUntil || 0) > performance.now(); }

/* ---------- pętla ---------- */
function frame(ts){
  requestAnimationFrame(frame);
  ensureBtn();
  var game = document.getElementById('game'), wrap = document.getElementById('wrap');
  var active = typeof S !== 'undefined' && S && game && game.style.display !== 'none' && wrap && !document.hidden;
  var rc = active ? frameRect(wrap) : null;
  if (!active || rc.width < 10 || rc.height < 10){ if (FX.cv) FX.cv.style.display = 'none'; FX.btn.style.display = 'none'; FX.btn.__pk = ''; FX.panel.style.display = 'none'; return; }
  placeUI(rc);
  var battle = (typeof FZ !== 'undefined' && FZ);
  if (FX.q === 'off' || FX.fail || battle || FX.opt.flat === true || FX.opt.atlas === true){ if (FX.cv) FX.cv.style.display = 'none'; return; }
  if (!FX.gl){
    try { initGL(); hookDraw(); if (FX.pendingV) { buildMask(FX.pendingV); buildRivers(); buildShore(); } else { buildMask(null); buildRivers(); buildShore(); } }
    catch (e) { FX.fail = true; if (window.console) console.warn('Imperia FX wyłączone:', e.message || e); return; }
  }
  hookDraw();
  if (!FX.maskOK) return;
  /* niska jakość: 30 kl./s */
  // Efekty maks. 60 FPS; niska jakość 30 FPS. Ruch kamery zawsze aktualizuje położenie.
  var map = document.getElementById('cv'), cr = frameRect(map);
  var viewKey = [cr.left, cr.top, cr.width, rc.width, rc.height, FX.box ? FX.box.x + ':' + FX.box.y + ':' + FX.box.w : 0, FX.q, FX.scale, mvNow()].join('|');
  if (FX.frameKey === viewKey && FX.lastDraw && ts-FX.lastDraw < (FX.q === 'low' ? 32 : 16)) return;
  FX.frameKey = viewKey; FX.lastDraw = ts;
  /* adaptacyjna rozdzielczość */
  var dt = ts - FX.lastTs; FX.lastTs = ts;
  if (dt > 0 && dt < 200){
    FX.ema = FX.ema * .94 + dt * .06;
    var budget = FX.q === 'low' ? 36 : 22;
    if (FX.ema > budget) { if (++FX.slow > 12){ FX.scale = Math.max(.35, FX.scale * .8); FX.slow = 0; } } else FX.slow = 0;
    if (FX.ema < budget * .6) { if (++FX.fast > 240){ FX.scale = Math.min(1, FX.scale * 1.12); FX.fast = 0; } } else FX.fast = 0;
  }
  var bw = (typeof boardW !== 'undefined' && boardW) ? boardW : (W * (S.w + .5) + 10);
  var sc = cr.width / bw;
  var cv = FX.cv, gl = FX.gl;
  /* nakładka leży W planszy (#pan) i przewija się razem z mapą natywnie – woda nie spóźnia się za palcem.
     Jest większa od widoku (zapas z każdej strony) i przesuwana dopiero, gdy widok zbliży się do jej krawędzi. */
  /* tylko ekran dotykowy: nakładka w #pan (natywne przewijanie). Komputer: stała nakładka na całym widoku, pełna rozdzielczość. */
  var panEl = document.getElementById('pan'), touch = false   /* nakładka w #pan wyłączona: ruch palcem jest teraz synchroniczny (JS), więc stała nakładka się nie spóźnia */, wantPar = (touch && panEl) ? panEl : document.body;
  if (cv.parentNode !== wantPar){ wantPar.appendChild(cv); cv.__bx = ''; FX.box = null; }
  var inPan = wantPar === panEl, wv, hv, bxL = rc.left, bxT = rc.top;
  if (inPan){
    var pr0 = frameRect(panEl), pW = pr0.width, pH = pr0.height, vx = rc.left - pr0.left, vy = rc.top - pr0.top, vw = rc.width, vh = rc.height;
    var BX = FX.box, m2x = vw * .12, m2y = vh * .12, okb = BX && BX.pw === pW && BX.ph === pH && BX.vw === vw && BX.vh === vh &&
      BX.x <= Math.max(0, vx - m2x) && BX.y <= Math.max(0, vy - m2y) && BX.x + BX.w >= Math.min(pW, vx + vw + m2x) && BX.y + BX.h >= Math.min(pH, vy + vh + m2y);
    if (!okb){
      var mgx = vw * .22, mgy = vh * .22, x0 = Math.max(0, vx - mgx), y0 = Math.max(0, vy - mgy), x1 = Math.min(pW, vx + vw + mgx), y1 = Math.min(pH, vy + vh + mgy);
      BX = FX.box = {x: Math.round(x0), y: Math.round(y0), w: Math.max(2, Math.round(x1 - x0)), h: Math.max(2, Math.round(y1 - y0)), pw: pW, ph: pH, vw: vw, vh: vh};
    }
    wv = BX.w; hv = BX.h; bxL = pr0.left + BX.x; bxT = pr0.top + BX.y;
  } else { wv = Math.round(rc.width); hv = Math.round(rc.height); }
  var base = Math.min(2, window.devicePixelRatio || 1);   /* ostrość: nakładka zawsze w natywnej rozdzielczości ekranu (bez .6x i bez automatycznego zmniejszania) */
  var pr = Math.max(.3, base * FX.scale);   /* rozdzielczość spada tylko gdy FPS < ~45 (patrz budżet wyżej) */
  /* limit kosztu shadera (liczony dla każdego piksela w każdej klatce): budżet pikseli nakładki; oddalona mapa = mniej pikseli, bo detale i tak niewidoczne */
  var pxBudget = (FX.q === 'low' ? 1.3e6 : 2.6e6) * (sc < 1 ? .8 : 1) * (mvNow() ? .6 : 1);
  pr = Math.min(pr, Math.sqrt(pxBudget / Math.max(1, wv * hv)));
  var cw = Math.max(2, Math.round(wv * pr)), ch = Math.max(2, Math.round(hv * pr));
  if (cv.width !== cw || cv.height !== ch){ cv.width = cw; cv.height = ch; }
  if (cv.style.display !== 'block') cv.style.display = 'block';
  if (inPan) placeBox(cv, FX.box.x, FX.box.y, wv, hv); else placeBox(cv, rc.left, rc.top, wv, hv);
  gl.viewport(0, 0, cw, ch);

  /* oddalona mapa, brak przesuwania/zoomu: odświeżaj nakładkę 30 razy/s zamiast 60+ (animacja wody/chmur nadal płynna) */
  var gk = Math.round(cr.left) + '|' + Math.round(cr.top) + '|' + sc.toFixed(4) + '|' + wv + 'x' + hv + '|' + cw;
  if (sc < 1 && FX.gk === gk && FX.lastGl && ts - FX.lastGl < 30) return;
  FX.gk = gk; FX.lastGl = ts;
  var se = (typeof wxSeasonIdx === 'function') ? wxSeasonIdx(S.round) : 1;
  var wk = (typeof wxKey === 'function') ? wxKey() : 'clear';
  var rain = wk === 'rain' ? .7 : wk === 'storm' ? 1 : 0;
  var storm = wk === 'storm' ? 1 : wk === 'blizzard' ? .6 : 0;
  var fog = wk === 'fog' ? 1 : 0, snow = wk === 'snow' ? .6 : wk === 'blizzard' ? 1 : 0, heat = wk === 'heat' ? 1 : 0;
  var shade = 1 - .75 * fog - .6 * (wk === 'storm' ? 1 : 0) - .45 * (wk === 'rain' ? 1 : 0) - .3 * (wk === 'blizzard' ? 1 : 0);
  var cloud = wk === 'clear' ? 1 : wk === 'heat' ? .7 : wk === 'snow' ? .5 : .2;
  var U = FX.U;
  gl.uniform2f(U.uSize, wv, hv); gl.uniform1f(U.uPx, cw / wv);
  gl.uniform2f(U.uOrg, cr.left - bxL, cr.top - bxT); gl.uniform1f(U.uS, sc);
  gl.uniform1f(U.uT, ((performance.now() - FX.t0) / 1000) % 3600);
  gl.uniform2f(U.uGrid, FX.maskW, FX.maskH); gl.uniform2f(U.uRivSize, FX.rivSize[0], FX.rivSize[1]);
  var ss = FX.shoreSize || [1, 1]; gl.uniform2f(U.uShoreSize, ss[0], ss[1]);
  gl.uniform1f(U.uSeason, se); gl.uniform1f(U.uRain, rain); gl.uniform1f(U.uStorm, storm);
  gl.uniform1f(U.uFog, fog); gl.uniform1f(U.uSnow, snow); gl.uniform1f(U.uHeat, heat);
  gl.uniform1f(U.uTan, [.85, .75, .65, .55][se] || .75);
  gl.uniform1f(U.uShade, FX.opt.shadow ? Math.max(.15, shade) : 0); gl.uniform1f(U.uCloud, FX.opt.cloud ? cloud : 0);
  gl.uniform1f(U.uQ, FX.q === 'high' ? 1 : 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}

hookDraw();
requestAnimationFrame(frame);
})();
;
/* ===== styl „Malowany”: grafika podpól naturalnych w widoku przybliżonym (zachowuje budynki z 7-wyglady.js) ===== */
(function(){
'use strict';
if (typeof window.subArt !== 'function') return;
var origSub = window.subArt;
var BLDG = {keep:1, wall:1, gate:1, roofs:1, house:1, fence:1, tower:1, palisade:1};

function sr(sv, n, i){
  var v = Math.sin((sv + i * 1.7) * 127.1 + (n * 91 + i * 3.3) * 311.7) * 43758.5453;
  return v - Math.floor(v);
}
function sEll(g, x, y, rx, ry, fill){ g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); }
function sPine(g, tx, ty, sc, c1, c2){
  sEll(g, tx + 2.2 * sc, ty + 4.4 * sc, 5.2 * sc, 2.0 * sc, 'rgba(10,24,14,.28)');
  g.fillStyle = '#4f3822'; g.fillRect(tx - 1.0 * sc, ty + 1.5 * sc, 2.0 * sc, 3.6 * sc);
  for (var k = 0; k < 3; k++){
    var by = ty + 2.6 * sc - k * 3.6 * sc, w = (6.2 - k * 1.3) * sc, top = by - 5.2 * sc;
    g.fillStyle = c1; g.beginPath(); g.moveTo(tx, top); g.quadraticCurveTo(tx - w * .5, top + (by - top) * .65, tx - w, by); g.lineTo(tx, by + .5 * sc); g.closePath(); g.fill();
    g.fillStyle = c2; g.beginPath(); g.moveTo(tx, top); g.quadraticCurveTo(tx + w * .5, top + (by - top) * .65, tx + w, by); g.lineTo(tx, by + .5 * sc); g.closePath(); g.fill();
  }
}
function sRock(g, rx, ry, sc, c1, c2){
  sEll(g, rx + 1.2 * sc, ry + 3.2 * sc, 5.2 * sc, 2.1 * sc, 'rgba(16,22,26,.28)');
  g.fillStyle = c2;
  g.beginPath(); g.moveTo(rx - 5 * sc, ry + 2.5 * sc); g.lineTo(rx - 3.4 * sc, ry - 3 * sc); g.lineTo(rx + 1.8 * sc, ry - 4.2 * sc); g.lineTo(rx + 5.2 * sc, ry + .8 * sc); g.lineTo(rx + 3.2 * sc, ry + 3.8 * sc); g.closePath(); g.fill();
  g.fillStyle = c1;
  g.beginPath(); g.moveTo(rx - 5 * sc, ry + 2.5 * sc); g.lineTo(rx - 3.4 * sc, ry - 3 * sc); g.lineTo(rx + 1.8 * sc, ry - 4.2 * sc); g.lineTo(rx + .4 * sc, ry + .4 * sc); g.closePath(); g.fill();
}
function sWave(g, w, yy, col, lw){
  g.strokeStyle = col; g.lineWidth = lw || 1.2;
  g.beginPath(); g.moveTo(-w, yy); g.quadraticCurveTo(-w / 2, yy - 2.6, 0, yy); g.quadraticCurveTo(w / 2, yy + 2.6, w, yy); g.stroke();
}

window.subArt = function(g, art, x, y, s, n, sv, tk, wd){
  if (BLDG[art] || typeof paintOn !== 'function' || !paintOn()) return origSub.apply(this, arguments);   /* tylko styl „Malowany” */
  var u = s / 16, i;
  g.save(); g.translate(x, y); g.scale(u, u); g.lineCap = 'round'; g.lineJoin = 'round';
  switch (art){
    case 'grass': case 'tall': {
      var L = art === 'tall' ? 7 : 4, H = art === 'tall' ? 6.8 : 4.2;
      g.strokeStyle = art === 'tall' ? 'rgba(26,78,20,.62)' : 'rgba(42,96,28,.44)'; g.lineWidth = 1.2;
      for (i = 0; i < L; i++){
        var px = -9 + sr(sv, n, i) * 18, py = -4 + sr(sv, n, i + 9) * 12;
        g.beginPath();
        g.moveTo(px - 1.5, py + H * .4); g.quadraticCurveTo(px - 2.5, py - H * .4, px - 3.2, py - H);
        g.moveTo(px, py + H * .4); g.quadraticCurveTo(px + .2, py - H * .5, px + .6, py - H - 1);
        g.moveTo(px + 1.5, py + H * .4); g.quadraticCurveTo(px + 2.4, py - H * .3, px + 3.0, py - H * .85);
        g.stroke();
      }
      break;
    }
    case 'flowers': {
      var C = ['#fffdf2', '#ffe066', '#f4a2b8', '#c6d8ff'];
      for (i = 0; i < 6; i++){
        var fx = -9 + sr(sv, n, i) * 18, fy = -7 + sr(sv, n, i + 5) * 14;
        sEll(g, fx, fy + 1.4, 2.2, 1.0, 'rgba(44,96,30,.28)');
        sEll(g, fx, fy, 1.7, 1.5, C[i % 4]);
        sEll(g, fx + 1.8, fy + .7, 1.2, 1.1, C[(i + 1) % 4]);
      }
      break;
    }
    case 'bush': {
      sEll(g, 1.5, 6.8, 10.5, 3.2, 'rgba(14,28,12,.26)');
      [[-4.5, 2.2, 5.8, '#3b712d'], [4.2, 3.0, 5.4, '#366829'], [0, -2.6, 5.8, '#538e3d'], [-1.8, -3.4, 3.2, '#73ad4f']].forEach(function(b){
        g.fillStyle = b[3]; g.beginPath(); g.arc(b[0], b[1], b[2], 0, 7); g.fill();
      });
      break;
    }
    case 'hill': {
      sEll(g, 1, 8.2, 13, 3.2, 'rgba(20,38,14,.20)');
      g.fillStyle = 'rgba(235,252,188,.34)';
      g.beginPath(); g.moveTo(-13, 8); g.quadraticCurveTo(0, -14, 13, 8); g.closePath(); g.fill();
      g.fillStyle = 'rgba(44,82,26,.28)';
      g.beginPath(); g.moveTo(1, -5); g.quadraticCurveTo(8, -2, 13, 8); g.lineTo(1.5, 8); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,252,220,.38)'; g.lineWidth = 1.1;
      g.beginPath(); g.moveTo(-12, 7.2); g.quadraticCurveTo(-2, -10.5, 2, -4.5); g.stroke();
      break;
    }
    case 'rocks':
      sRock(g, -4.2, 2.2, 1.12, '#a7b0ac', '#6d7774');
      sRock(g, 5.0, -2.0, .84, '#b3bcb8', '#79837f');
      sRock(g, 4.0, 5.8, .72, '#9ca5a1', '#66706d');
      break;
    case 'stream':
      sWave(g, 13, -5, 'rgba(235,250,255,.72)', 1.3);
      sWave(g, 12, 2.5, 'rgba(235,250,255,.55)', 1.15);
      sWave(g, 10, 8.5, 'rgba(235,250,255,.40)', .95);
      break;
    case 'forest':
      sPine(g, -6.8, -1.2, 1.05, '#2e7e46', '#1c5630');
      sPine(g, 6.5, -.2, 1.0, '#2a7542', '#194e2c');
      sPine(g, -.5, 4.0, 1.12, '#34884c', '#1f5e34');
      break;
    case 'sparse':
      sPine(g, -5.2, 2.4, .96, '#398a4c', '#236235');
      sPine(g, 6.4, -2.8, .82, '#348147', '#205b32');
      break;
    case 'clearing': {
      g.strokeStyle = 'rgba(42,96,28,.40)'; g.lineWidth = 1.1;
      for (i = 0; i < 4; i++){ var cx0 = -8 + sr(sv, n, i) * 16, cy0 = -4 + sr(sv, n, i + 7) * 10; g.beginPath(); g.moveTo(cx0, cy0 + 3); g.quadraticCurveTo(cx0 - 1, cy0, cx0 - 1.4, cy0 - 3); g.stroke(); }
      for (i = 0; i < 3; i++) sEll(g, -6 + sr(sv, n, i + 3) * 12, -5 + sr(sv, n, i + 11) * 10, 1.4, 1.3, i % 2 ? '#ffe066' : '#fffdf2');
      break;
    }
    case 'undergrowth':
      sPine(g, -5.8, 2.4, .72, '#358248', '#1f5b32');
      [[4, 3.2, 4.4, '#3a7836'], [7.8, .4, 3.4, '#4c8c42'], [-.5, 6.8, 3.4, '#366f32']].forEach(function(b){ g.fillStyle = b[3]; g.beginPath(); g.arc(b[0], b[1], b[2], 0, 7); g.fill(); });
      break;
    case 'log':
      g.save(); g.rotate(-.32 + sr(sv, n, 1) * .55);
      sEll(g, 1, 3.2, 11, 2.5, 'rgba(18,14,8,.28)');
      g.fillStyle = '#6c4b2b'; g.strokeStyle = '#3b2614'; g.lineWidth = 1.0;
      g.beginPath(); g.roundRect ? g.roundRect(-10, -2.8, 20, 5.6, 2) : g.rect(-10, -2.8, 20, 5.6); g.fill(); g.stroke();
      g.fillStyle = '#caa56c'; g.beginPath(); g.ellipse(9.6, 0, 2.2, 2.7, 0, 0, 7); g.fill(); g.stroke();
      g.restore();
      break;
    case 'sand':
      for (i = 0; i < 6; i++) sEll(g, -9 + sr(sv, n, i) * 18, -7 + sr(sv, n, i + 4) * 14, 1.0, .8, 'rgba(136,94,38,.32)');
      g.strokeStyle = 'rgba(155,108,45,.28)'; g.lineWidth = .95;
      g.beginPath(); g.moveTo(-10, 3); g.quadraticCurveTo(0, -.8, 10, 3); g.stroke();
      break;
    case 'dune':
      g.fillStyle = 'rgba(255,244,198,.48)'; g.beginPath(); g.moveTo(-13, 8); g.quadraticCurveTo(-3, -11, 13, 4); g.lineTo(13, 8); g.closePath(); g.fill();
      g.fillStyle = 'rgba(154,100,36,.34)'; g.beginPath(); g.moveTo(-3, -5.5); g.quadraticCurveTo(6, -4.5, 13, 4); g.lineTo(13, 8); g.lineTo(0, 8); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,250,224,.55)'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(-12, 7.2); g.quadraticCurveTo(-3, -10.5, 4, -3.5); g.stroke();
      break;
    case 'gravel':
      for (i = 0; i < 7; i++) sEll(g, -9 + sr(sv, n, i) * 18, -7 + sr(sv, n, i + 6) * 14, 1.5 + sr(sv, n, i + 2), 1.0 + sr(sv, n, i + 3) * .7, i % 2 ? 'rgba(92,86,74,.44)' : 'rgba(255,252,240,.34)');
      break;
    case 'drybush':
      sEll(g, 1, 6.2, 7, 2.2, 'rgba(70,50,18,.22)');
      g.strokeStyle = '#7c682e'; g.lineWidth = 1.25;
      for (i = 0; i < 7; i++){ var a = -Math.PI / 2 + (i - 3) * .42; g.beginPath(); g.moveTo(0, 6); g.quadraticCurveTo(Math.cos(a) * 5, 6 + Math.sin(a) * 6, Math.cos(a) * 9, 6 + Math.sin(a) * 10.5); g.stroke(); }
      break;
    case 'wadi':
      sWave(g, 13, -3, 'rgba(112,74,28,.52)', 1.7);
      sWave(g, 12, 5, 'rgba(112,74,28,.34)', 1.1);
      break;
    case 'crag':
      sEll(g, 1.5, 8.2, 12, 2.8, 'rgba(16,22,28,.30)');
      g.fillStyle = '#5c6872'; g.beginPath(); g.moveTo(-12, 8); g.lineTo(-6, -8); g.lineTo(0, -1); g.lineTo(6, -11); g.lineTo(12, 8); g.closePath(); g.fill();
      g.fillStyle = '#a6b2b8'; g.beginPath(); g.moveTo(-12, 8); g.lineTo(-6, -8); g.lineTo(-2.5, 8); g.closePath(); g.fill();
      g.fillStyle = '#b4c0c6'; g.beginPath(); g.moveTo(0, -1); g.lineTo(6, -11); g.lineTo(5.5, 8); g.lineTo(-2, 8); g.closePath(); g.fill();
      break;
    case 'peak':
      sEll(g, 1.5, 8.2, 13, 3.0, 'rgba(16,24,32,.32)');
      g.fillStyle = '#9aa6ae'; g.beginPath(); g.moveTo(-13, 8); g.lineTo(0, -14); g.lineTo(1.5, 8); g.closePath(); g.fill();
      g.fillStyle = '#5d6b75'; g.beginPath(); g.moveTo(0, -14); g.lineTo(13, 8); g.lineTo(1.5, 8); g.closePath(); g.fill();
      g.fillStyle = '#f6fafd'; g.beginPath(); g.moveTo(0, -14); g.lineTo(-5.2, -5.5); g.lineTo(-2.2, -4.2); g.lineTo(.8, -6.8); g.closePath(); g.fill();
      g.fillStyle = '#bcd0de'; g.beginPath(); g.moveTo(0, -14); g.lineTo(5.2, -5.2); g.lineTo(2.4, -4.4); g.lineTo(.8, -6.8); g.closePath(); g.fill();
      break;
    case 'snow':
      for (i = 0; i < 6; i++) sEll(g, -9 + sr(sv, n, i) * 18, -7 + sr(sv, n, i + 4) * 14, 1.8, 1.1, 'rgba(130,170,200,.26)');
      g.strokeStyle = 'rgba(255,255,255,.72)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-9, 3.5); g.quadraticCurveTo(-2, -2, 9, 3); g.stroke();
      break;
    case 'scree':
      for (i = 0; i < 8; i++){
        var sx = -9 + sr(sv, n, i) * 18, sy = -7 + sr(sv, n, i + 5) * 14;
        g.fillStyle = i % 2 ? '#646f76' : '#9ea8ae';
        g.beginPath(); g.moveTo(sx - 2.2, sy + 1.8); g.lineTo(sx, sy - 2); g.lineTo(sx + 2.4, sy + 1.4); g.closePath(); g.fill();
      }
      break;
    case 'chasm':
      g.strokeStyle = 'rgba(180,194,206,.45)'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(-12, -4); g.lineTo(-5, 0); g.lineTo(-1, -6); g.lineTo(5, 2); g.lineTo(12, -3); g.stroke();
      g.strokeStyle = 'rgba(0,0,0,.55)'; g.beginPath(); g.moveTo(-10, 5); g.lineTo(-2, 8); g.lineTo(4, 4); g.lineTo(11, 8); g.stroke();
      break;
    case 'deep':
      sWave(g, 13, -4, 'rgba(190,228,255,.36)', 1.2);
      sWave(g, 12, 5, 'rgba(190,228,255,.26)', 1.0);
      break;
    case 'shallow':
      sWave(g, 13, -5, 'rgba(235,252,255,.58)', 1.2);
      sWave(g, 12, 4, 'rgba(235,252,255,.42)', 1.0);
      sEll(g, -6, 8, 1.5, 1.0, 'rgba(218,205,164,.52)');
      sEll(g, 7, 7, 1.2, .9, 'rgba(218,205,164,.48)');
      break;
    case 'reeds':
      g.strokeStyle = '#326d3a'; g.lineWidth = 1.35;
      for (i = 0; i < 6; i++){
        var rx2 = -8 + i * 3.2, h = 7.5 + sr(sv, n, i) * 5, lean = sr(sv, n, i + 3) * 2.4 - 1.2;
        g.beginPath(); g.moveTo(rx2, 7); g.quadraticCurveTo(rx2 + lean * .5, 7 - h * .5, rx2 + lean, 7 - h); g.stroke();
        sEll(g, rx2 + lean, 7 - h - 1.4, .95, 2.0, '#6a4826');
      }
      break;
    default:
      g.restore();
      return origSub.apply(this, arguments);
  }
  g.restore();
};
})();

/* >>>>>>>>>> imperia-view.js <<<<<<<<<< */
/* ===== imperia-fz.js ===== */
/* ==========================================================
   Imperia – ulepszona grafika widoku przybliżonego (dwuklik na pole) i bitwy.
   Nie zmienia imperia-lib1.js: podmienia tylko funkcję buildBg() (tło widoku),
   a jednostki, zasięgi, animacje walki itd. rysuje dalej oryginalny kod.
   Co robi:
   - sąsiednie pola rysuje tą samą grafiką co główna mapa (gfxTerrain, budynki gfxCastle/House/Tower),
     z płynnym mieszaniem kolorów na styku pól,
   - środkowe pole: kolory podterenów są zmiękczone (rozmycie), siatka taktyczna zostaje delikatnie
     widoczna jako fazowane krawędzie (światło z lewej-góry), pod górami/murami/lasem są miękkie cienie,
     do tego światłocień i winieta całego pola oraz cień pola rzucany na otoczenie,
   - animacja wody (fale, błyski) na polach wodnych, cienie chmur i winieta – osobna lekka nakładka.
   Wszystko da się wyłączyć w panelu „✨ Efekty” (opcje: ulepszona grafika przybliżenia / animacja wody).
   ========================================================== */
(function(){
'use strict';

var origBuild = (typeof buildBg === 'function') ? buildBg : null;
function opt(){ return (window.IFX && window.IFX.opt) || {}; }
function enh(){ return opt().zoom !== false; }
function hash(n){ var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
var WATER_ART = {deep:1, shallow:1, stream:1};

function build(){
  var mi = meIdx(), V = vision(mi), seen = spec ? '1'.repeat(S.w * S.h) : S.pl[mi].seen;
  var q = FZ.q, r = FZ.r, Wd = FZ.Wd, Ht = FZ.Ht, dpr = FZ.dpr, Rb = FZ.Rb, k = FZ.k, ccx = FZ.ccx, ccy = FZ.ccy, s = FZ.s, cells = FZ.cells;
  var xy = C(q, r), x0 = xy[0], y0 = xy[1];
  var se = (typeof wxSeasonIdx === 'function') ? wxSeasonIdx(S.round) : 1;
  var bg = document.createElement('canvas'); bg.width = Wd * dpr; bg.height = Ht * dpr;
  var g = bg.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  var prev = cx; cx = g;
  FZ.bgWater = []; FZ.wcells = [];
  try {
    g.textAlign = 'center'; g.textBaseline = 'middle';
    var rad = Math.ceil(Math.max(Wd, Ht) / (W * k)) + 2, rr, qq;

    /* ---- sąsiednie pola: ta sama grafika co na głównej mapie ---- */
    var bgTiles = [];
    for (rr = Math.max(0, r - rad); rr <= Math.min(S.h - 1, r + rad); rr++) for (qq = Math.max(0, q - rad - 1); qq <= Math.min(S.w - 1, q + rad + 1); qq++){
      if (qq == q && rr == r) continue;
      var i = rr * S.w + qq;
      var p = C(qq, rr), px = ccx + (p[0] - x0) * k, py = ccy + (p[1] - y0) * k;
      if (px < -Rb || py < -Rb || px > Wd + Rb || py > Ht + Rb) continue;
      if (seen[i] != '1'){ if (window.IFOG && !spec) window.IFOG.cell(g, px, py, Rb, qq, rr, i); continue; }
      var ty = tt(qq, rr), v = Math.floor(seeded(qq, rr) * 8) % 8, vis = !!V[i], isHm = typeof hmAt === 'function' && hmAt(qq, rr);
      g.save(); g.translate(px, py); g.scale(k, k);
      if (isHm && window.gfxPeakBase) window.gfxPeakBase(g, v, se);
      else if (isHm && window.gfxPeak) gfxPeak(g, v, se);
      else { var sm = gfxShoreMask(qq, rr, ty); gfxTerrain(g, ty, v, se, sm[0], sm[1]); gfxBlend(ty, qq, rr, 0, 0, se); }
      g.restore();
      var ow = S.own ? +S.own[i] : 0;
      if (ow){ g.save(); g.globalAlpha = .23; g.fillStyle = N[S.pl[ow - 1].ni].c; hexPath(g, px, py, Rb); g.fill(); g.restore(); }
      if (!vis){ g.save(); g.globalAlpha = .55; g.fillStyle = '#000'; hexPath(g, px, py, Rb); g.fill(); g.restore(); }
      if (ty < 2) FZ.bgWater.push({x: px, y: py, r: Rb, lake: ty === 1, vis: vis, h: hash(qq * 31 + rr)});
      bgTiles.push({qq: qq, rr: rr, i: i, px: px, py: py, v: v, vis: vis, ow: ow, isHm: isHm});
    }
    /* rzeki pod wystającymi szczytami wysokich gór, budynkami i jednostkami */
    { var d = rvData(); if (d.segs.length) riverStroke(g, d.segs.filter(function(s){ return (s.ia >= 0 && seen[s.ia] == '1') || (s.ib >= 0 && seen[s.ib] == '1'); }),
        function(x, y){ return [ccx + (x - x0) * k, ccy + (y - y0) * k]; }, k, 1); }
    bgTiles.forEach(function(t){
      if (t.isHm && window.gfxPeakTop){
        g.save(); g.translate(t.px, t.py); g.scale(k, k);
        if (!t.vis){ try { g.filter = 'brightness(0.45)'; } catch (e) {} }
        window.gfxPeakTop(g, t.v, se);
        g.restore();
      }
      if (!t.vis) return;
      var c = S.cities.find(function(c){ return c.q == t.qq && c.r == t.rr; });
      g.save(); g.translate(t.px, t.py); g.scale(k, k);
      if (c) gfxCastle(g, 0, 0, N[S.pl[c.o].ni].c, c.lv || 1, false);
      else if ((S.hs || []).includes(t.i)) gfxHouse(g, 0, 0, t.ow ? N[S.pl[t.ow - 1].ni].c : '#9b9b9b', (S.hup || []).includes(t.i));
      else if ((S.tw || []).includes(t.i)) gfxTower(g, 0, 0, t.ow ? N[S.pl[t.ow - 1].ni].c : '#888');
      g.restore();
      var us = S.units.filter(function(u){ return u.q == t.qq && u.r == t.rr; });
      us.forEach(function(u, j){ g.save(); g.translate(t.px + (j - (us.length - 1) / 2) * Rb * .35, t.py + (c ? Rb * .45 : 0)); g.scale(k * .8, k * .8); drawAny(u, 0, 0, N[S.pl[u.o].ni].c, false, 1); g.restore(); });
    });
    g.fillStyle = 'rgba(8,14,24,.34)'; g.fillRect(0, 0, Wd, Ht);

    /* ---- wybrane pole ---- */
    var owc = FZ.ow, tyc = FZ.ty, sv = q * 7 + r * 3;
    /* cień pola rzucany na otoczenie */
    g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = Rb * .22 * dpr; g.shadowOffsetX = Rb * .03 * dpr; g.shadowOffsetY = Rb * .07 * dpr;
    hexPath(g, ccx, ccy, Rb - 1); g.fillStyle = '#000'; g.fill(); g.restore();

    /* warstwa kolorów (do rozmycia): kolor podterenu + szum + właściciel + wysokość */
    var pad = Math.ceil(s * 1.2) + 4, bx = ccx - Rb - pad, by = ccy - Rb - pad, bw = 2 * Rb + 2 * pad;
    var lc = document.createElement('canvas'); lc.width = lc.height = Math.ceil(bw * dpr);
    var lg = lc.getContext('2d'); lg.setTransform(dpr, 0, 0, dpr, -bx * dpr, -by * dpr);
    lg.fillStyle = SUBT[tyc].list[0].col; lg.fillRect(bx, by, bw, bw);
    cells.forEach(function(c){
      var x = ccx + c.ux * s, y = ccy + c.uy * s, t = c.sub;
      hexPath(lg, x, y, s + .5); lg.fillStyle = t.col; lg.fill();
      if (t.art !== 'deep'){ lg.globalAlpha = .07 + c.n * .16; } else lg.globalAlpha = 0;   /* głęboka woda: jednolita, bez szumu */
      lg.fillStyle = c.n > .5 ? '#fff' : '#000'; hexPath(lg, x, y, s + .5); lg.fill();
      if (owc){ lg.globalAlpha = .10; lg.fillStyle = N[S.pl[owc - 1].ni].c; hexPath(lg, x, y, s + .5); lg.fill(); }
      if (t.hgt > 0){ lg.globalAlpha = .10 * t.hgt; lg.fillStyle = '#fff'; hexPath(lg, x, y, s + .5); lg.fill(); }
      if (!c.play){ lg.globalAlpha = .22; lg.fillStyle = '#000'; hexPath(lg, x, y, s + .5); lg.fill(); }
      lg.globalAlpha = 1;
      if (WATER_ART[t.art]) FZ.wcells.push(c.i);
    });
    g.save(); hexPath(g, ccx, ccy, Rb - 1); g.clip();
    try { g.filter = 'blur(' + (s * .06 * dpr).toFixed(2) + 'px)'; } catch (e) {}
    g.drawImage(lc, bx, by, bw, bw);
    try { g.filter = 'none'; } catch (e) {}
    /* (eliptyczne „miękkie cienie” pod wzgórzami i drzewami usunięte – wyglądały jak plamy) */
    /* fazowane krawędzie podpól (zamiast ostrej siatki) + grafika podterenów */
    /* krawędzie podpól: delikatna faza (światło z lewej-góry) – podpola wyglądają jak osobne kafelki */
    g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = Math.max(.8, s * .06);
    cells.forEach(function(c){
      var x = ccx + c.ux * s, y = ccy + c.uy * s, kk, a1, a2, rr2 = s - .9;
      var water = WATER_ART[c.sub.art] ? .6 : 1;
      if (c.sub.art === 'deep') return;   /* głęboka woda: bez krawędzi podpól */
      [[3, 6, 'rgba(255,255,255,' + (.16 * water).toFixed(3) + ')'], [0, 3, 'rgba(0,0,0,' + (.20 * water).toFixed(3) + ')']].forEach(function(e){
        g.beginPath();
        for (kk = e[0]; kk < e[1]; kk++){ a1 = Math.PI / 180 * (60 * kk - 30); a2 = a1 + Math.PI / 3; g.moveTo(x + rr2 * Math.cos(a1), y + rr2 * Math.sin(a1)); g.lineTo(x + rr2 * Math.cos(a2), y + rr2 * Math.sin(a2)); }
        g.strokeStyle = e[2]; g.stroke();
      });
    });
    cells.forEach(function(c){
      var x = ccx + c.ux * s, y = ccy + c.uy * s, t = c.sub;
      if (c.n > .12 || t.mv >= 99 || t.art == 'stream' || t.st) subArt(g, t.art, x, y, s, c.n, sv + c.a * 1.3 + c.b * 2.1, t.k, wallDir(c));
    });
    g.lineCap = 'butt';
    /* brzeg: tam, gdzie pole graniczy z wodą, widać płyciznę, mokry piasek i pianę (jak na głównej mapie) */
    { var smc = gfxShoreMask(q, r, tyc, true), sd0 = SHORE_D, gf0 = GFOAM, gt0 = GST, zs = Rb / R;
      /* przybliżone pole: bez białej linii piany (GFOAM = 0), brzeg gładki dzięki drobnemu krokowi krzywej */
      if (false && smc[0]){ /* przybliżone pole: bez gładkiej nakładki wody/piany – samo wybrzeże z heksów */ SHORE_D = 6; GFOAM = 0; GST = Math.max(.12, 2 / zs * 1.6); try { g.save(); g.translate(ccx, ccy); g.scale(zs, zs); gShore(g, smc[0], smc[1], se, sv & 7); } finally { GS = null; SHORE_D = sd0; GFOAM = gf0; GST = gt0; g.restore(); } } }
    /* światłocień całego pola + winieta */
    g.fillStyle = (function(){ var gr = g.createLinearGradient(ccx - Rb * .6, ccy - Rb, ccx + Rb * .6, ccy + Rb); gr.addColorStop(0, 'rgba(255,255,255,.12)'); gr.addColorStop(1, 'rgba(0,0,0,.16)'); return gr; })();
    g.fillRect(ccx - Rb, ccy - Rb, 2 * Rb, 2 * Rb);
    g.fillStyle = (function(){ var gr = g.createRadialGradient(ccx, ccy, Rb * .55, ccx, ccy, Rb); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.24)'); return gr; })();
    g.fillRect(ccx - Rb, ccy - Rb, 2 * Rb, 2 * Rb);
    g.restore();
    g.strokeStyle = '#f0d9ad'; g.lineWidth = 4; hexPath(g, ccx, ccy, Rb - 1); g.stroke();
    { var fi = r * S.w + q, d2 = rvData(); if (d2.segs.length) riverStroke(g, d2.segs.filter(function(s){ return s.ia == fi || s.ib == fi; }),
        function(x, y){ return [ccx + (x - x0) * k, ccy + (y - y0) * k]; }, k, .96); }
  } finally { cx = prev; }
  FZ.bg = bg;
}

window.buildBg = function(){
  var ok = false;
  if (!enh() || typeof gfxTerrain !== 'function' || !FZ) ok = (origBuild && origBuild(), true);
  else {
    try { build(); ok = true; }
    catch (e) { if (window.console) console.warn('Imperia FZ: wróciłem do starej grafiki:', e); origBuild && origBuild(); ok = true; }
  }
  if (ok && FZ) FZ.bgRef = {ccx: FZ.ccx, ccy: FZ.ccy, Rb: FZ.Rb, Wd: FZ.Wd, Ht: FZ.Ht};
};

/* ---------- animacja wody, cienie chmur, winieta (lekka nakładka 2D) ---------- */
var oc = null, og = null;
function ensureOv(){
  if (oc) return;
  var fzc = document.getElementById('fzc'); if (!fzc) return;
  var st = document.createElement('style');
  st.textContent = '#ifxz{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;display:none}';
  document.head.appendChild(st);
  oc = document.createElement('canvas'); oc.id = 'ifxz'; oc.setAttribute('aria-hidden', 'true');
  fzc.insertAdjacentElement('afterend', oc); og = oc.getContext('2d');
}
function waves(g, x, y, rad, seed, t, al){
  var j, w = rad * .55;
  g.lineCap = 'round'; g.lineWidth = Math.max(.8, rad * .07);
  for (j = 0; j < 3; j++){
    var yy = y + (j - 1) * rad * .5, ph = t * (.55 + j * .12) + seed * 6.28 + j * 2.1, off = Math.sin(ph) * rad * .25;
    g.strokeStyle = 'rgba(235,250,255,' + (al * (.5 + .5 * Math.sin(ph * 1.3 + j))).toFixed(3) + ')';
    g.beginPath(); g.moveTo(x - w + off, yy); g.quadraticCurveTo(x - w / 2 + off, yy - rad * .18, x + off, yy);
    g.quadraticCurveTo(x + w / 2 + off, yy + rad * .18, x + w + off, yy); g.stroke();
  }
  for (j = 0; j < 2; j++){
    var tw = Math.sin(t * 3 + seed * 20 + j * 5);
    if (tw > .8){
      var sx = x + (hash(seed * 7 + j) - .5) * rad * 1.1, sy = y + (hash(seed * 11 + j) - .5) * rad * 1.1, a = (tw - .8) * 5 * al * 2.2, l = rad * .1;
      g.strokeStyle = 'rgba(255,255,255,' + Math.min(.9, a).toFixed(3) + ')'; g.lineWidth = Math.max(.7, rad * .03);
      g.beginPath(); g.moveTo(sx - l, sy); g.lineTo(sx + l, sy); g.moveTo(sx, sy - l); g.lineTo(sx, sy + l); g.stroke();
    }
  }
}
var lastOv = 0;
function frame(ts){
  requestAnimationFrame(frame);
  var o = opt();
  var on = typeof FZ !== 'undefined' && FZ && FZ.bg && FZ.Wd && o.zoom !== false && !document.hidden;
  if (!on){ if (oc && oc.style.display !== 'none') oc.style.display = 'none'; return; }
  ensureOv(); if (!oc) return;
  var mob = !!(window.matchMedia && matchMedia('(pointer:coarse)').matches);
  lastOv = ts;   /* bez limitu klatek */
  var hi = (!window.IFX || window.IFX.q === 'high') && !mob, dpr = FZ.dpr || 1, w = FZ.Wd, h = FZ.Ht;
  var cw = Math.round(w * dpr), ch = Math.round(h * dpr);
  if (oc.width !== cw || oc.height !== ch){ oc.width = cw; oc.height = ch; }
  oc.style.display = 'block';
  var inB = !!FZ.battle;
  if (inB){ var sg = cw + 'x' + ch + '|' + Math.round(FZ.Rb); if (oc.__sg === sg) return; oc.__sg = sg; } else oc.__sg = null;
  var g = og, t = ts / 1000, s = FZ.s, ccx = FZ.ccx, ccy = FZ.ccy, i;
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  if (o.anim !== false && !inB){
    var occ = {}, Bt = FZ.battle;
    if (Bt && Bt.units) Bt.units.forEach(function(u){ occ[u.cell] = 1; });
    else Object.keys(FZ.prev || {}).forEach(function(k){ occ[k] = 1; });
    var wc = FZ.wcells || [], cells = FZ.cells;
    /* fale (i błyski) tylko wewnątrz wybranego pola – przycięte do jego sześciokąta, żeby nie wychodziły za złotą ramkę */
    g.save(); g.beginPath();
    for (var hk = 0; hk < 6; hk++){ var ha = Math.PI / 180 * (60 * hk - 30), hr = FZ.Rb - 3; g[hk ? 'lineTo' : 'moveTo'](ccx + hr * Math.cos(ha), ccy + hr * Math.sin(ha)); }
    g.closePath(); g.clip();
    for (i = 0; i < wc.length; i++){
      var c = cells[wc[i]]; if (!c || occ[c.i]) continue;
      var x = ccx + c.ux * s, y = ccy + c.uy * s;
      if (x < -s || y < -s || x > w + s || y > h + s) continue;
      waves(g, x, y, s * .8, hash(c.i * 3.7), t, .3);
    }
    g.restore();
    /* fale na sąsiednich polach wody (dookoła wybranego pola) usunięte – zostają tylko fale wewnątrz wybranego pola */
  }
  if (hi && !inB){
    for (i = 0; i < 3; i++){
      var cxp = ((t * 14 * (1 + i * .3) + i * w * .5) % (w + 700)) - 350, cyp = h * (.25 + .3 * i) + Math.sin(t * .1 + i) * 40;
      var gr = g.createRadialGradient(cxp, cyp, 0, cxp, cyp, 280);
      gr.addColorStop(0, 'rgba(5,10,20,.10)'); gr.addColorStop(1, 'rgba(5,10,20,0)');
      g.fillStyle = gr; g.fillRect(cxp - 280, cyp - 280, 560, 560);
    }
  }
  var vg = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .45, w / 2, h / 2, Math.hypot(w, h) * .6);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.28)');
  g.fillStyle = vg; g.fillRect(0, 0, w, h);
}
requestAnimationFrame(frame);
})();


/* ===== imperia-fog.js ===== */
/* ==========================================================
   Imperia – lepsza mgła wojny
   Dotąd pola niezbadane w ogóle nie były rysowane, więc wyglądały tak samo jak
   pustka za krawędzią mapy. Teraz:
   - pola niezbadane (ale leżące na mapie) są rysowane jako gęsta, jasnoszara mgła z chmurkami,
   - pola niezbadane przy granicy odkrytego terenu mają jaśniejszą mgłę ze znakiem „?”
     (tam może być ciąg dalszy mapy),
   - cała mapa ma wyraźną złotą ramkę na krawędzi – za ramką świata już nic nie ma.
   Działa na głównej mapie i w widoku przybliżonego pola (sąsiednie, niezbadane pola).
   Nie zmienia logiki gry ani imperia-lib1.js.
   ========================================================== */
(function(){
'use strict';

var SC = 3;                 /* rozdzielczość sprite'ów mgły (px na jednostkę) */
var sprites = null;

function rnd(n){ var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

function hexP(g, r){
  g.beginPath();
  for (var k = 0; k < 6; k++){ var a = Math.PI / 180 * (60 * k - 30); g[k ? 'lineTo' : 'moveTo'](r * Math.cos(a), r * Math.sin(a)); }
  g.closePath();
}

function makeSprite(kind, v){
  var nv = novaOn(), fl = flatOn();
  var SW = W + 4, SH = 2 * R + 4, w = Math.ceil(SW * SC), h = Math.ceil(SH * SC);
  var c = document.createElement('canvas'); c.width = w; c.height = h;
  var g = c.getContext('2d'); g.setTransform(SC, 0, 0, SC, w / 2, h / 2);
  var fr = kind === 1, seed = v * 17 + kind * 101;
  if (fl){
    hexP(g, R - .3); g.fillStyle = fr ? '#3a4556' : '#161b23'; g.fill();
    if (fr){ g.font = 'bold ' + (R * .85) + 'px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(230,236,244,.55)'; g.fillText('?', 0, R * .05); }
    return c;
  }
  if (atlasOn()){   /* styl Atlas: nieodkryte ziemie = ściemniały pergamin z kreskowaniem */
    hexP(g, R - .3);
    var ag = g.createLinearGradient(-R * .6, -R, R * .6, R);
    if (fr){ ag.addColorStop(0, '#8c7650'); ag.addColorStop(1, '#65532f'); } else { ag.addColorStop(0, '#5f4d32'); ag.addColorStop(1, '#3f3322'); }
    g.fillStyle = ag; g.fill();
    g.save(); hexP(g, R - .3); g.clip(); g.strokeStyle = fr ? 'rgba(30,20,8,.16)' : 'rgba(20,12,4,.2)'; g.lineWidth = .7; g.beginPath();
    for (var hi = -R * 2; hi < R * 2; hi += 4.2){ g.moveTo(hi, R); g.lineTo(hi + R * 1.2, -R); }
    g.stroke(); g.restore();
    hexP(g, R - .8); g.strokeStyle = 'rgba(236,214,166,' + (fr ? .3 : .08) + ')'; g.lineWidth = .9; g.stroke();
    if (fr){ g.font = 'bold ' + (R * .85) + 'px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(244,226,180,.72)'; g.fillText('?', 0, R * .05); }
    return c;
  }
  hexP(g, R - .3);
  var gr = g.createLinearGradient(-R * .6, -R, R * .6, R);
  if (fr){ if (nv){ gr.addColorStop(0, '#2c3d57'); gr.addColorStop(1, '#16212f'); } else { gr.addColorStop(0, '#1b2635'); gr.addColorStop(1, '#0f1721'); } }
  else   { if (nv){ gr.addColorStop(0, '#080d16'); gr.addColorStop(1, '#030509'); } else { gr.addColorStop(0, '#05080c'); gr.addColorStop(1, '#020305'); } }
  g.fillStyle = gr; g.fill();
  g.save(); hexP(g, R - .3); g.clip();
  for (var i = 0; i < 6; i++){
    var x = (rnd(seed + i * 3.1) - .5) * R * 1.5, y = (rnd(seed + i * 5.7) - .5) * R * 1.5, rad = R * (.45 + rnd(seed + i * 9.3) * .5);
    var rg = g.createRadialGradient(x, y, 0, x, y, rad);
    rg.addColorStop(0, nv ? 'rgba(225,215,190,' + (fr ? .15 : .04) + ')' : 'rgba(205,220,238,' + (fr ? .10 : .035) + ')'); rg.addColorStop(1, nv ? 'rgba(225,215,190,0)' : 'rgba(205,220,238,0)');
    g.fillStyle = rg; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  var dk = g.createRadialGradient(0, 0, R * .5, 0, 0, R);
  dk.addColorStop(0, 'rgba(0,0,0,0)'); dk.addColorStop(1, 'rgba(0,0,0,.35)');
  g.fillStyle = dk; g.fillRect(-R, -R, 2 * R, 2 * R);
  g.restore();
  hexP(g, R - .8); g.strokeStyle = 'rgba(200,215,235,' + (fr ? .16 : .035) + ')'; g.lineWidth = .9; g.stroke();
  if (fr){
    g.font = 'bold ' + (R * .85) + 'px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = nv ? 'rgba(244,214,150,.62)' : 'rgba(215,228,245,.45)'; g.fillText('?', 0, R * .05);
  }
  return c;
}
function getSprites(){
  var nvNow = gStyleKey();
  if (sprites && sprites.nv === nvNow) return sprites;
  sprites = [[], []]; sprites.nv = nvNow;
  for (var k = 0; k < 2; k++) for (var v = 0; v < 4; v++) sprites[k].push(makeSprite(k, v));
  return sprites;
}

function mySeen(){
  if (typeof S === 'undefined' || !S || !S.pl) return null;
  if (typeof spec !== 'undefined' && spec) return null;
  try { return S.pl[meIdx()].seen; } catch (e) { return null; }
}
function nbrs(r){
  return (r & 1) ? [[1,0],[1,1],[0,1],[-1,0],[0,-1],[1,-1]] : [[1,0],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1]];
}
function isFrontier(seen, q, r){
  var nb = nbrs(r), k, nq, nr;
  for (k = 0; k < 6; k++){
    nq = q + nb[k][0]; nr = r + nb[k][1];
    if (nq < 0 || nr < 0 || nq >= S.w || nr >= S.h) continue;
    if (seen[nr * S.w + nq] == '1') return true;
  }
  return false;
}

/* rysuje jedno pole mgły; (px,py) = środek, rad = promień heksa (na głównej mapie = R) */
function cell(g, px, py, rad, q, r, i){
  var seen = mySeen(); if (!seen) return;
  if (!isFrontier(seen, q, r)) return;   /* tylko pola z „?” – reszta niezbadanych pól zostaje pusta */
  var sp = getSprites(), kind = 1, v = Math.floor(rnd(q * 31 + r * 17) * 4) % 4;
  var f = rad / R, SW = (W + 4) * f, SH = (2 * R + 4) * f;
  g.drawImage(sp[kind][v], px - SW / 2, py - SH / 2, SW, SH);
}

/* złota ramka na krawędzi mapy – pojawia się dopiero przy odkrytych polach brzegowych */
function border(g, seen){
  var path = [], q, r, k, nb, nq, nr, a1, a2, x, y, p;
  for (r = 0; r < S.h; r++) for (q = 0; q < S.w; q++){
    if (seen && seen[r * S.w + q] != '1') continue;   /* ramka tylko przy polach już odkrytych */
    nb = nbrs(r);
    for (k = 0; k < 6; k++){
      nq = q + nb[k][0]; nr = r + nb[k][1];
      if (nq >= 0 && nr >= 0 && nq < S.w && nr < S.h) continue;
      p = C(q, r); x = p[0]; y = p[1];
      a1 = Math.PI / 180 * (60 * k - 30); a2 = a1 + Math.PI / 3;
      path.push([x + R * Math.cos(a1), y + R * Math.sin(a1), x + R * Math.cos(a2), y + R * Math.sin(a2)]);
    }
  }
  if (!path.length) return;
  function stroke(col, lw){
    g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath();
    path.forEach(function(s){ g.moveTo(s[0], s[1]); g.lineTo(s[2], s[3]); });
    g.stroke();
  }
  stroke('rgba(0,0,0,.55)', 7);
  stroke('rgba(240,205,130,.95)', 2.6);
  g.lineCap = 'butt';
}

function paintMap(){
  if (typeof S === 'undefined' || !S || !S.pl || typeof cv === 'undefined' || typeof boardW === 'undefined' || !boardW) return;
  var g = cv.getContext('2d'), pr = cv.width / boardW, seen = mySeen(), q, r, p;
  /* nakładka mgły/ramki zależy tylko od „seen” i rozmiaru – rysujemy ją do osobnej warstwy tylko przy zmianie, a w kolejnych klatkach tylko ją doklejamy */
  var FL = window.__fogLayer || (window.__fogLayer = {}), key = (seen || '*') + '|' + cv.width + 'x' + cv.height + '|' + S.w + 'x' + S.h + '|' + gStyleKey();
  if (FL.c && FL.key === key){ g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(FL.c, 0, 0); g.restore(); return; }
  if (!FL.c) FL.c = document.createElement('canvas');
  if (FL.c.width !== cv.width || FL.c.height !== cv.height){ FL.c.width = cv.width; FL.c.height = cv.height; }
  var lg = FL.c.getContext('2d'); lg.setTransform(1, 0, 0, 1, 0, 0); lg.clearRect(0, 0, FL.c.width, FL.c.height);
  lg.setTransform(pr, 0, 0, pr, 0, 0);
  try {
    if (seen){
      for (r = 0; r < S.h; r++) for (q = 0; q < S.w; q++){
        if (seen[r * S.w + q] == '1') continue;
        p = C(q, r); cell(lg, p[0], p[1], R, q, r, r * S.w + q);
      }
    }
    border(lg, seen);
    FL.key = key;
  } catch (e) { FL.key = null; throw e; }
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(FL.c, 0, 0); g.restore();
}

function hook(){
  if (typeof window.draw !== 'function' || window.draw.__fog) return;
  var orig = window.draw;
  var wrapped = function(){
    var res = orig.apply(this, arguments);
    try { paintMap(); } catch (e) { if (window.console) console.warn('Imperia fog:', e); }
    return res;
  };
  wrapped.__fog = true; wrapped.__ifx = true;   /* __ifx: żeby imperia-fx.js nie owijał drugi raz */
  window.draw = wrapped;
}
hook();

window.IFOG = {cell: cell};

/* przerysuj od razu, jeśli gra już trwa */
try { if (typeof S !== 'undefined' && S && S.pl && typeof draw === 'function') draw(vision(meIdx())); } catch (e) {}
})();


/* ===== motywy w powiększonym polu (dwuklik + bitwa): kolory i grafika podpól wg stylu Nowy/Prosty/Atlas/Malowany; wyłączenie: IFX.opt.zoomTheme = false ===== */
(function(){
'use strict';
var _bb = window.buildBg, _sa = window.subArt;
if (typeof _bb !== 'function') return;

/* ---------- pomocnicze ---------- */
function styleName(){
  try {
    if (flatOn()) return 'flat';
    if (atlasOn()) return 'atlas';
    if (paintOn()) return 'paint';
    if (novaOn()) return 'nova';
  } catch (e) {}
  return 'classic';
}
function enabled(){ return !(window.IFX && window.IFX.opt && window.IFX.opt.zoomTheme === false) && styleName() !== 'classic'; }
function season(){ try { return typeof wxSeasonIdx === 'function' ? wxSeasonIdx(S.round) : 1; } catch (e) { return 1; } }
function rgb(c){
  var m = /^#([0-9a-f]{6})$/i.exec(c);
  if (m){ var n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  m = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(c);
  return m ? [+m[1], +m[2], +m[3]] : [128, 128, 128];
}
function mix(a, b, t){
  var x = rgb(a), y = rgb(b);
  return 'rgb(' + Math.round(x[0] + (y[0] - x[0]) * t) + ',' + Math.round(x[1] + (y[1] - x[1]) * t) + ',' + Math.round(x[2] + (y[2] - x[2]) * t) + ')';
}
function pick(ty, i, amt, se){ var c = gPal(ty, se)[i]; return amt ? gShade(c, amt) : c; }

/* ---------- kolory podpól wg motywu: art -> [teren palety, 0/1 (góra/dół), jasność, (opcjonalnie) sezon] ---------- */
var MAP = {
  grass: [5, 0, 0], tall: [5, 1, -.06], flowers: [5, 0, .1], bush: [3, 0, -.04], hill: [5, 0, .16], rocks: [4, 0, .02],
  stream: [1, 0, 0], forest: [3, 1, -.1], sparse: [3, 0, 0], clearing: [5, 0, .06], undergrowth: [3, 1, 0], log: [3, 1, .02],
  sand: [2, 0, .04], dune: [2, 1, 0], gravel: [2, 0, -.06], drybush: [2, 1, -.1], wadi: [2, 1, -.14],
  crag: [4, 0, -.04], peak: [4, 0, .14], scree: [4, 1, -.08], chasm: [4, 1, -.55], snow: [5, 0, 0, 3],
  deep: [0, 1, 0], shallow: [1, 0, 0]
};
function themed(t, ty, se){
  if (t.st) return null;                                   /* budynki i mury zostają jak były */
  var art = t.art, k = t.k, m;
  if (t === SUB_SHORE_W) return pick(1, 0, .04, se);
  if (t === SUB_SHORE_WET) return mix(gPal(2, se)[0], gPal(1, se)[0], .22);
  if (t === SUB_BEACH) return pick(6, 0, .03, se);
  if (ty === 7){                                           /* bagno */
    if (k === 'blotnisko') return pick(7, 1, -.04, se);
    if (k === 'rozlewisko') return mix(gPal(7, se)[1], gPal(1, se)[1], .55);
    if (art === 'reeds') return pick(7, 0, -.02, se);
    if (art === 'grass') return pick(7, 0, .1, se);
    if (art === 'log') return pick(7, 1, -.12, se);
  }
  if (ty === 6){                                           /* wybrzeże */
    if (art === 'gravel') return pick(6, 0, 0, se);
    if (art === 'drybush') return pick(6, 1, -.06, se);
    if (art === 'rocks') return pick(4, 0, .04, se);
    if (art === 'shallow') return pick(1, 0, .02, se);
  }
  if (art === 'deep') return pick(ty === 1 ? 1 : 0, 1, 0, se);
  if (art === 'reeds') return mix(gPal(7, se)[0], gPal(1, se)[0], .4);
  m = MAP[art]; if (!m) return null;
  var c = gPal(m[0], m[3] != null ? m[3] : se)[m[1]];
  return m[2] ? gShade(c, m[2]) : c;
}

/* na czas budowy tła podmieniamy kolory podpól tego jednego pola (potem wracają do oryginału) */
function withTheme(fn){
  var subs = [], saved = [], se = season(), ty = FZ.ty;
  (FZ.cells || []).forEach(function(c){ if (c.sub && subs.indexOf(c.sub) < 0) subs.push(c.sub); });
  subs.forEach(function(t){
    saved.push(t.col);
    try { var nc = themed(t, ty, se); if (nc) t.col = nc; } catch (e) {}
  });
  try { fn(); } finally { subs.forEach(function(t, i){ t.col = saved[i]; }); }
}

/* ---------- dekoracje środkowego pola (po zbudowaniu tła) ---------- */
function decorate(st, se){
  var g = FZ.bg.getContext('2d'), dpr = FZ.dpr || 1, ccx = FZ.ccx, ccy = FZ.ccy, Rb = FZ.Rb, s = FZ.s, k = FZ.k;
  var rn = gRng(FZ.q * 131 + FZ.r * 17 + se * 7 + 5), i, x, y, xy = C(FZ.q, FZ.r), x0 = xy[0], y0 = xy[1];
  g.save(); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  hexPath(g, ccx, ccy, Rb - 1); g.clip();
  if (st === 'atlas'){
    var ink = aInk(se), win = se === 3;
    g.fillStyle = win ? 'rgba(130,150,170,.10)' : 'rgba(150,110,55,.11)'; g.fillRect(ccx - Rb, ccy - Rb, 2 * Rb, 2 * Rb);   /* pergamin */
    for (i = 0; i < 16; i++){                                                                                                 /* plamy pigmentu */
      x = ccx + (rn() - .5) * 2 * Rb; y = ccy + (rn() - .5) * 2 * Rb;
      gBlot(g, x, y, Rb * (.18 + rn() * .22), win ? '110,130,150' : '120,88,44', .07 + rn() * .08);
    }
    g.fillStyle = gRgba(ink, .13);                                                                                             /* ziarno */
    for (i = 0; i < 320; i++){ x = ccx + (rn() - .5) * 2 * Rb; y = ccy + (rn() - .5) * 2 * Rb; g.beginPath(); g.arc(x, y, Math.max(.5, s * (.05 + rn() * .07)), 0, 7); g.fill(); }
    g.strokeStyle = gRgba(ink, .16); g.lineWidth = Math.max(.5, s * .035);                                                     /* atramentowe obrysy podpól */
    (FZ.cells || []).forEach(function(c){ hexPath(g, ccx + c.ux * s, ccy + c.uy * s, s - .6); g.stroke(); });
  } else if (st === 'paint'){
    var P = gPal(FZ.ty, se), c1 = rgb(P[0]), c2 = rgb(P[1]);
    for (i = 0; i < 14; i++){                                                                                                 /* akwarelowe plamy */
      x = ccx + (rn() - .5) * 2 * Rb; y = ccy + (rn() - .5) * 2 * Rb;
      var cc = rn() < .5 ? c1 : c2;
      gBlot(g, x, y, Rb * (.16 + rn() * .24), (cc[0] | 0) + ',' + (cc[1] | 0) + ',' + (cc[2] | 0), .12 + rn() * .1);
    }
  }
  g.restore();
  if (st === 'atlas'){                                                                                                        /* atramentowa ramka pola */
    g.save(); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.strokeStyle = aInk(se); g.lineWidth = 3.4; g.lineJoin = 'round'; hexPath(g, ccx, ccy, Rb - 1); g.stroke();
    g.strokeStyle = gRgba(aInk(se), .5); g.lineWidth = 1; hexPath(g, ccx, ccy, Rb - 7); g.stroke();
    try {
      var d2 = rvData(), fi = FZ.r * S.w + FZ.q;
      if (d2.segs.length) riverStroke(g, d2.segs.filter(function(sg){ return sg.ia == fi || sg.ib == fi; }), function(px, py){ return [ccx + (px - x0) * k, ccy + (py - y0) * k]; }, k, .96);
    } catch (e) {}
    g.restore();
  }
}

window.buildBg = function(){
  var st = enabled() && FZ && FZ.cells ? styleName() : 'classic';
  if (st === 'classic'){ return _bb.apply(this, arguments); }
  var self = this, args = arguments, se = season();
  try { withTheme(function(){ _bb.apply(self, args); }); }
  catch (e) { if (window.console) console.warn('Imperia motyw pola:', e); if (!FZ.bg) _bb.apply(self, args); }
  try { if (FZ && FZ.bg) decorate(st, se); } catch (e) { if (window.console) console.warn('Imperia motyw pola (dekoracje):', e); }
};

/* ---------- Atlas: ręcznie rysowane znaki podpól ---------- */
var BLD = {keep: 1, wall: 1, gate: 1, roofs: 1, house: 1, fence: 1, tower: 1, palisade: 1};
function rock(g, x, y, sc, c1, c2, ink){
  g.beginPath(); g.moveTo(x - 5 * sc, y + 2.5 * sc); g.lineTo(x - 3.4 * sc, y - 3 * sc); g.lineTo(x + 1.8 * sc, y - 4.2 * sc); g.lineTo(x + 5.2 * sc, y + .8 * sc); g.lineTo(x + 3.2 * sc, y + 3.8 * sc); g.closePath();
  g.fillStyle = c2; g.fill();
  g.beginPath(); g.moveTo(x - 5 * sc, y + 2.5 * sc); g.lineTo(x - 3.4 * sc, y - 3 * sc); g.lineTo(x + 1.8 * sc, y - 4.2 * sc); g.lineTo(x + .4 * sc, y + .4 * sc); g.closePath();
  g.fillStyle = c1; g.fill();
  g.strokeStyle = ink; g.lineWidth = .8; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(x - 5 * sc, y + 2.5 * sc); g.lineTo(x - 3.4 * sc, y - 3 * sc); g.lineTo(x + 1.8 * sc, y - 4.2 * sc); g.lineTo(x + 5.2 * sc, y + .8 * sc); g.lineTo(x + 3.2 * sc, y + 3.8 * sc); g.closePath(); g.stroke();
}
function dots(g, rn, n, col, r0, r1){
  g.fillStyle = col;
  for (var i = 0; i < n; i++){ g.beginPath(); g.arc(-10 + rn() * 20, -8 + rn() * 16, r0 + rn() * (r1 - r0), 0, 7); g.fill(); }
}
var ATL = {
  grass: function(g, rn, ink, se){ var c = gShade(pick(5, 1, 0, se), -.4), i; for (i = 0; i < 4; i++) aTuft(g, -8 + rn() * 16, -2 + rn() * 11, 5, c); },
  tall: function(g, rn, ink, se){ var c = gShade(pick(5, 1, 0, se), -.5), i; for (i = 0; i < 6; i++) aTuft(g, -9 + rn() * 18, -1 + rn() * 11, 7, c); },
  flowers: function(g, rn, ink, se){
    var C = ['#fffdf2', '#f4d35e', '#e89ab0', '#a9c4f0'], i, x, y;
    for (i = 0; i < 4; i++) aTuft(g, -8 + rn() * 16, -1 + rn() * 10, 4, gShade(pick(5, 1, 0, se), -.4));
    for (i = 0; i < 6; i++){ x = -9 + rn() * 18; y = -7 + rn() * 14; g.fillStyle = C[i % 4]; g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill(); g.strokeStyle = gRgba(ink, .55); g.lineWidth = .5; g.stroke(); }
  },
  bush: function(g, rn, ink, se){
    var P = gPal(3, se), i, b = [[-4, 3, 5.5], [4, 4, 5], [0, -2, 5.5]];
    for (i = 0; i < 3; i++){ g.beginPath(); g.arc(b[i][0], b[i][1], b[i][2], 0, 7); g.fillStyle = i === 2 ? gShade(P[0], .1) : P[1]; g.fill(); g.strokeStyle = gRgba(ink, .75); g.lineWidth = .8; g.stroke(); }
  },
  hill: function(g, rn, ink, se){ var P = gPal(5, se); aDune(g, 0, 7, 12, 10, gShade(P[0], .1), gShade(P[1], -.12), ink); },
  rocks: function(g, rn, ink, se){ var P = gPal(4, se), a = gShade(P[0], .1), b = gShade(P[1], -.12); rock(g, -5, 3, 1.1, a, b, ink); rock(g, 5, -2, .8, a, b, ink); rock(g, 4, 7, .7, a, b, ink); },
  forest: function(g, rn, ink, se){
    var P = gPal(3, se), c1 = gShade(P[0], .12), c2 = gShade(P[1], -.1);
    if (se === 3){ aPine(g, -7, 7, 12, c1, c2, ink, true); aPine(g, 7, 8, 11, c1, c2, ink, true); aPine(g, 0, 0, 12, c1, c2, ink, true); }
    else { aTree(g, -7, 7, 12, c1, c2, ink); aTree(g, 7, 8, 11, c1, c2, ink); aTree(g, 0, 0, 12, c1, c2, ink); }
  },
  sparse: function(g, rn, ink, se){
    var P = gPal(3, se), c1 = gShade(P[0], .12), c2 = gShade(P[1], -.1);
    if (se === 3){ aPine(g, -5, 7, 11, c1, c2, ink, true); aPine(g, 6, 2, 10, c1, c2, ink, true); }
    else { aTree(g, -5, 7, 11, c1, c2, ink); aTree(g, 6, 2, 10, c1, c2, ink); }
  },
  clearing: function(g, rn, ink, se){
    var i, c = gShade(pick(5, 1, 0, se), -.4); for (i = 0; i < 4; i++) aTuft(g, -8 + rn() * 16, -2 + rn() * 10, 4.5, c);
    g.fillStyle = '#fffdf2'; for (i = 0; i < 3; i++){ g.beginPath(); g.arc(-8 + rn() * 16, -6 + rn() * 12, 1.2, 0, 7); g.fill(); }
  },
  undergrowth: function(g, rn, ink, se){
    var P = gPal(3, se), c1 = gShade(P[0], .12), c2 = gShade(P[1], -.1), i;
    if (se === 3) aPine(g, -6, 6, 9, c1, c2, ink, true); else aTree(g, -6, 6, 9, c1, c2, ink);
    for (i = 0; i < 3; i++){ g.beginPath(); g.arc(4 + i * 3, 3 + (i % 2) * 3, 3.6, 0, 7); g.fillStyle = P[1]; g.fill(); g.strokeStyle = gRgba(ink, .7); g.lineWidth = .7; g.stroke(); }
  },
  log: function(g, rn, ink, se){
    g.save(); g.rotate(-.3 + rn() * .5);
    g.fillStyle = '#8a6a3f'; g.strokeStyle = ink; g.lineWidth = .9; g.lineJoin = 'round';
    g.beginPath(); g.rect(-10, -3, 20, 6); g.fill(); g.stroke();
    g.fillStyle = '#d8b878'; g.beginPath(); g.ellipse(10, 0, 2.2, 3, 0, 0, 7); g.fill(); g.stroke();
    g.strokeStyle = gRgba(ink, .4); g.lineWidth = .5; g.beginPath(); g.moveTo(-8, -1); g.lineTo(6, -1); g.moveTo(-8, 1.5); g.lineTo(4, 1.5); g.stroke();
    g.restore();
  },
  sand: function(g, rn, ink){ dots(g, rn, 8, gRgba(ink, .28), .5, 1); aRipple(g, 0, 4, 9, gRgba(ink, .3)); },
  dune: function(g, rn, ink, se){ var P = gPal(2, se); aDune(g, 0, 7, 12, 9, gShade(P[0], .08), gShade(P[1], -.08), ink); },
  gravel: function(g, rn, ink){ dots(g, rn, 9, gRgba(ink, .38), .6, 1.4); },
  drybush: function(g, rn, ink){ var i; g.strokeStyle = gRgba(ink, .8); g.lineWidth = .9; g.lineCap = 'round'; for (i = 0; i < 6; i++){ var a = -Math.PI / 2 + (i - 2.5) * .45; g.beginPath(); g.moveTo(0, 6); g.lineTo(Math.cos(a) * 9, 6 + Math.sin(a) * 11); g.stroke(); } g.lineCap = 'butt'; },
  wadi: function(g, rn, ink){ aRipple(g, 0, -3, 12, gRgba(ink, .5)); aRipple(g, 0, 5, 11, gRgba(ink, .35)); },
  crag: function(g, rn, ink, se){ var P = gPal(4, se); aMount(g, 0, 8, 11, 14, se === 3 ? .5 : .12, gShade(P[0], .12), gShade(P[1], -.18), ink, rn); },
  peak: function(g, rn, ink, se){ var P = gPal(4, se); aMount(g, 0, 9, 12, 19, se === 3 ? .62 : .5, gShade(P[0], .2), gShade(P[1], -.2), ink, rn); },
  scree: function(g, rn, ink, se){ var P = gPal(4, se), i; for (i = 0; i < 6; i++) rock(g, -9 + rn() * 18, -6 + rn() * 13, .45, gShade(P[0], .1), gShade(P[1], -.12), ink); },
  snow: function(g, rn, ink){ dots(g, rn, 6, 'rgba(120,150,180,.45)', .6, 1.2); aRipple(g, 0, 3, 9, 'rgba(120,150,180,.5)'); },
  chasm: function(g, rn, ink){ g.strokeStyle = ink; g.lineWidth = 1.3; g.lineJoin = 'round'; g.beginPath(); g.moveTo(-12, -3); g.lineTo(-5, 1); g.lineTo(-1, -5); g.lineTo(5, 3); g.lineTo(12, -2); g.stroke(); g.strokeStyle = gRgba(ink, .5); g.lineWidth = .8; g.beginPath(); g.moveTo(-10, 6); g.lineTo(-2, 9); g.lineTo(4, 5); g.lineTo(10, 8); g.stroke(); },
  stream: function(g, rn, ink, se){ var c = se === 3 ? 'rgba(255,255,255,.75)' : 'rgba(240,252,255,.8)'; aRipple(g, 0, -5, 12, c); aRipple(g, 0, 3, 12, c); aRipple(g, 0, 9, 10, c); },
  deep: function(g, rn, ink, se){ var c = se === 3 ? 'rgba(255,255,255,.4)' : 'rgba(225,245,255,.4)'; aRipple(g, -2, -4, 10, c); aRipple(g, 3, 5, 9, c); },
  shallow: function(g, rn, ink, se){ var c = se === 3 ? 'rgba(255,255,255,.7)' : 'rgba(240,252,255,.75)'; aRipple(g, 0, -5, 11, c); aRipple(g, 0, 4, 10, c); dots(g, rn, 3, 'rgba(210,190,140,.55)', .8, 1.3); },
  reeds: function(g, rn, ink, se){ var P = gPal(7, se), i; for (i = 0; i < 3; i++) aReed(g, -6 + i * 6, 7 - (i % 2) * 2, 8 + rn() * 3, ink, gShade(P[0], -.2)); }
};
if (typeof _sa === 'function'){
  window.subArt = function(g, art, x, y, s, n, sv, tk, wd){
    var f = ATL[art];
    if (!f || BLD[art] || !FZ || styleName() !== 'atlas' || (window.IFX && window.IFX.opt && window.IFX.opt.zoomTheme === false)) return _sa.apply(this, arguments);
    var se = season(), u = s / 16, rn = gRng(((sv * 1000) | 0) ^ ((n * 9973) | 0) ^ 7919);
    g.save(); g.translate(x, y); g.scale(u, u);
    try { f(g, rn, aInk(se), se); }
    catch (e) { g.restore(); return _sa.apply(this, arguments); }
    g.restore();
  };
}

/* przełączenie stylu w panelu „✨ Efekty” przy otwartym polu/bitwie – od razu przebuduj tło */
try {
  document.addEventListener('click', function(e){
    var b = e.target && e.target.closest && e.target.closest('#ifxPanel .seg button[data-n]');
    if (b) setTimeout(function(){ try { if (typeof FZ !== 'undefined' && FZ && typeof fzSched === 'function') fzSched(); } catch (e2) {} }, 80);
  }, true);
} catch (e) {}
})();
