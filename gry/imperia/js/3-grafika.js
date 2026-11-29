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
  for (i = 0; i < 6; i++){ g.fillStyle = i % 2 ? 'rgba(255,255,255,.10)' : 'rgba(30,70,20,.09)'; g.beginPath(); g.ellipse((rn() - .5) * 30, (rn() - .5) * 30, 5 + rn() * 7, 3 + rn() * 4, rn() * 3, 0, 7); g.fill(); }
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
    for (i = 0; i < 10; i++) gTuft(g, (rn() - .5) * 30, (rn() - .5) * 28 + 2, tc);
    if (win){ for (i = 0; i < 4; i++) gEll(g, (rn() - .5) * 26, (rn() - .5) * 26, 4 + rn() * 4, 1.8 + rn() * 1.4, 'rgba(255,255,255,.85)'); }
    else if (se <= 1){ var fc = ['#ffffff', '#ffd54f', '#f48fb1', '#ce93d8']; for (i = 0; i < 7; i++) gEll(g, (rn() - .5) * 28, (rn() - .5) * 26, 1.2, 1.2, fc[i % 4]); }
    if (v % 4 === 2){ if (se === 3) gPine(g, 6, 4, 10, '#3b8060', '#25604a', true); else gTree(g, 6, 3, 9, se === 2 ? '#e0902f' : '#4fae55', se === 2 ? '#b5572a' : '#2f8a3c'); }
    if (v % 4 === 3){ gEll(g, -8, 5, 4.5, 3, se === 3 ? '#e6eef1' : '#3d8a3c'); gEll(g, -9, 3.6, 3, 2, se === 3 ? '#fff' : '#58a84a'); }
  }
}
function gArtForest(g, rn, v, se){
  var spots = [[-11, -8], [1, -13], [11, -7], [-13, 3], [-3, -2], [9, 4], [-6, 11], [4, 12], [14, -1]], i, list = [];
  for (i = 0; i < spots.length; i++) list.push([spots[i][0] + (rn() - .5) * 4, spots[i][1] + (rn() - .5) * 3, 9 + rn() * 4, rn()]);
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
  var i;
  for (i = 0; i < 6; i++) gEll(g, (rn() - .5) * 28, (rn() - .5) * 28, 1.2 + rn() * 1.3, 1 + rn() * .8, i % 2 ? '#bda878' : '#fff4d0');
  g.strokeStyle = 'rgba(190,160,100,.35)'; g.lineWidth = .8;
  for (i = 0; i < 3; i++){ var y = -8 + i * 8; g.beginPath(); g.moveTo(-15, y); g.quadraticCurveTo(-5, y - 2, 4, y); g.quadraticCurveTo(10, y + 2, 15, y); g.stroke(); }
  var fy = 14; g.fillStyle = 'rgba(70,165,205,.55)'; g.beginPath(); g.moveTo(-24, fy + 3); g.quadraticCurveTo(-8, fy - 3, 0, fy); g.quadraticCurveTo(10, fy + 3, 24, fy - 1); g.lineTo(24, 26); g.lineTo(-24, 26); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-24, fy + 3); g.quadraticCurveTo(-8, fy - 3, 0, fy); g.quadraticCurveTo(10, fy + 3, 24, fy - 1); g.stroke();
  if (v % 3 === 0 && se !== 3){
    g.strokeStyle = '#6b4a2a'; g.lineWidth = 1.7; g.beginPath(); g.moveTo(-6, 7); g.quadraticCurveTo(-4, -3, -7, -9); g.stroke();
    g.strokeStyle = '#2f8a46'; g.lineWidth = 1.5;
    for (i = 0; i < 5; i++){ var a = -2.7 + i * .55; g.beginPath(); g.moveTo(-7, -9); g.quadraticCurveTo(-7 + Math.cos(a) * 5, -9 + Math.sin(a) * 4 - 2, -7 + Math.cos(a) * 9, -9 + Math.sin(a) * 7 + 2); g.stroke(); }
  }
}
function gArtSwamp(g, rn, v, se){
  var i, wc = se === 3 ? '#8aa6ac' : '#3f6b70';
  for (i = 0; i < 3; i++){ var x = (rn() - .5) * 22, y = (rn() - .5) * 22; gEll(g, x, y, 7 + rn() * 3, 3.6 + rn() * 1.5, wc); gEll(g, x - 1, y - 1, 5, 2.2, 'rgba(255,255,255,.14)'); g.strokeStyle = 'rgba(30,50,30,.5)'; g.lineWidth = .8; g.beginPath(); g.ellipse(x, y, 7.5, 4, 0, 0, 7); g.stroke(); }
  for (i = 0; i < 3; i++){ var lx = (rn() - .5) * 22, ly = (rn() - .5) * 20; g.fillStyle = se === 3 ? '#bfcfc6' : '#4f9a46'; g.beginPath(); g.moveTo(lx, ly); g.arc(lx, ly, 2.4, .4, 5.9); g.closePath(); g.fill(); }
  for (i = 0; i < 3; i++) gReed(g, -12 + i * 11 + (rn() - .5) * 4, 11 + (rn() - .5) * 4);
  if (v % 3 === 1){ g.fillStyle = '#5a4630'; g.fillRect(8, -10, 3, 8); g.fillStyle = '#6e5a40'; g.fillRect(7, -11, 5, 2.5); }
}
function gArtWater(g, rn, v, se, lake){
  var i;
  for (i = 0; i < 4; i++) gEll(g, (rn() - .5) * 28, (rn() - .5) * 28, 6 + rn() * 5, 3 + rn() * 3, lake ? 'rgba(20,80,140,.12)' : 'rgba(0,25,70,.16)');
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

function gfxTerrain(g, ty, v, se){
  var rn = gRng(ty * 977 + v * 131 + 7), P = gPal(ty, se);
  g.save(); gHexPath(g, R + .6); g.clip();
  g.fillStyle = gLin(g, -14, -20, 14, 22, P[0], P[1]); g.fillRect(-W, -R - 3, 2 * W, 2 * R + 6);
  if (ty === 0) gArtWater(g, rn, v, se, false);
  else if (ty === 1) gArtWater(g, rn, v, se, true);
  else if (ty === 2) gArtDesert(g, rn, v, se);
  else if (ty === 3) gArtForest(g, rn, v, se);
  else if (ty === 4) gArtMountain(g, rn, v, se);
  else if (ty === 6) gArtCoast(g, rn, v, se);
  else if (ty === 7) gArtSwamp(g, rn, v, se);
  else gArtPlains(g, rn, v, se);
  /* światło z lewej-góry + delikatna winieta + losowa jasność kafelka */
  g.fillStyle = gLin(g, -W / 2, -R, W / 2, R, 'rgba(255,255,255,.16)', 'rgba(0,0,0,.16)'); g.fillRect(-W, -R - 3, 2 * W, 2 * R + 6);
  var vg = g.createRadialGradient(0, 0, 9, 0, 0, R + 2); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.2)');
  g.fillStyle = vg; g.fillRect(-W, -R - 3, 2 * W, 2 * R + 6);
  var br = (v - 3.5) * .014; g.fillStyle = br > 0 ? 'rgba(255,255,255,' + br + ')' : 'rgba(0,0,0,' + (-br) + ')'; g.fillRect(-W, -R - 3, 2 * W, 2 * R + 6);
  g.restore();
  /* fazowana krawędź: jasna z lewej-góry, ciemna z prawej-dołu */
  g.lineWidth = 1.3; g.lineCap = 'round';
  for (var k = 0; k < 6; k++){
    var a1 = Math.PI / 180 * (60 * k - 30), a2 = a1 + Math.PI / 3, rr = R - .9;
    g.strokeStyle = k >= 3 ? 'rgba(255,255,255,.34)' : 'rgba(0,0,0,.34)';
    g.beginPath(); g.moveTo(rr * Math.cos(a1), rr * Math.sin(a1)); g.lineTo(rr * Math.cos(a2), rr * Math.sin(a2)); g.stroke();
  }
  g.lineCap = 'butt';
}

/* rysuje kafelek (z cache) na głównym canvasie */
function gfxTile(ty, q, r, x, y, pr){
  var se = (typeof wxSeasonIdx === 'function' && S) ? wxSeasonIdx(S.round) : 1, v = Math.floor(seeded(q, r) * 8) % 8, prk = Math.round(pr * 40);
  if (GFX.pr !== prk){ GFX.cache = {}; GFX.pr = prk; }
  var key = ty + '|' + v + '|' + se, sp = GFX.cache[key], SW = W + 4, SH = 2 * R + 4;
  if (!sp){
    var w = Math.ceil(SW * pr), h = Math.ceil(SH * pr);
    sp = document.createElement('canvas'); sp.width = w; sp.height = h;
    var g = sp.getContext('2d'); g.setTransform(w / SW, 0, 0, h / SH, w / 2, h / 2);
    gfxTerrain(g, ty, v, se); GFX.cache[key] = sp;
  }
  cx.drawImage(sp, x - SW / 2, y - SH / 2, SW, SH);
  gfxBlend(ty, q, r, x, y, se);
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
  if (!S || !S.t || ty < 2) return;
  if (window.IFX && window.IFX.opt && window.IFX.opt.blend === false) return;
  var all = (typeof spec !== 'undefined' && spec), seen = all ? null : S.pl[meIdx()].seen;
  var dr = (r & 1) ? [[1,0],[1,1],[0,1],[-1,0],[0,-1],[1,-1]] : [[1,0],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1]];
  var ap = W / 2, dep = 14;
  for (var k = 0; k < 6; k++){
    var nq = q + dr[k][0], nr = r + dr[k][1];
    if (nq < 0 || nr < 0 || nq >= S.w || nr >= S.h) continue;
    var i = nr * S.w + nq;
    if (seen && seen[i] != '1') continue;
    var nty = +S.t[i];
    if (nty === ty) continue;
    var a1 = Math.PI / 180 * (60 * k - 30), a2 = a1 + Math.PI / 3, an = Math.PI / 180 * 60 * k;
    var nx = Math.cos(an), ny = Math.sin(an);
    var c1x = R * Math.cos(a1), c1y = R * Math.sin(a1), c2x = R * Math.cos(a2), c2y = R * Math.sin(a2);
    var col = gPal(nty, se)[0], al = nty < 2 ? .6 : .5;
    var gr = cx.createLinearGradient(x + nx * ap, y + ny * ap, x + nx * (ap - dep), y + ny * (ap - dep));
    gr.addColorStop(0, gRgba(col, al)); gr.addColorStop(1, gRgba(col, 0));
    cx.fillStyle = gr;
    cx.beginPath();
    cx.moveTo(x + c1x, y + c1y); cx.lineTo(x + c2x, y + c2y);
    cx.lineTo(x + c2x - nx * dep, y + c2y - ny * dep); cx.lineTo(x + c1x - nx * dep, y + c1y - ny * dep);
    cx.closePath(); cx.fill();
  }
}

/* ---------- budynki ---------- */
function gfxHouse(g, x, y, col, up){
  var s = up ? 1.14 : 1, lit = gShade(col, .25), dk = gShade(col, -.3);
  g.save(); g.translate(x, y + 1); g.scale(s, s);
  gEll(g, 0, 8, 14, 4.2, 'rgba(0,0,0,.32)');
  gEll(g, 0, 7.5, 12.5, 3.6, 'rgba(150,120,70,.55)');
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
FX.opt = {blend: true, zoom: true, anim: true, shadow: true, cloud: true};
try {
  var o2 = JSON.parse(localStorage.getItem('imp_fx2') || 'null');
  if (o2){
    if (o2.q === 'off' || o2.q === 'low' || o2.q === 'high') FX.q = o2.q;
    Object.keys(FX.opt).forEach(function(k){ if (typeof o2[k] === 'boolean') FX.opt[k] = o2[k]; });
  }
} catch (e) {}
FX.save = function(){ try { localStorage.setItem('imp_fx2', JSON.stringify(Object.assign({q: FX.q}, FX.opt))); } catch (e) {} };
window.IFX = FX;

/* ---------- shadery ---------- */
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
'uniform vec2 uGrid;uniform sampler2D uMask;uniform sampler2D uRiv;uniform vec2 uRivSize;',
'uniform float uSeason,uRain,uStorm,uFog,uSnow,uHeat,uTan,uShade,uCloud,uQ;',

'float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
'vec2 h22(vec2 p){return vec2(h21(p),h21(p+vec2(41.7,13.3)));}',
'float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
'  return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);}',
'float fbm(vec2 p){return .5*vn(p)+.3*vn(p*2.1+7.)+.2*vn(p*4.3+3.);}',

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
'vec4 water(vec2 p,vec2 cr,float ty,float vis){',
'  float t=uT,odd=mod(cr.y,2.),shore=99.;',
'  vec2 loc=p-hexCenter(cr);',
'  for(int k=0;k<6;k++){',
'    vec4 nb=tileAt(cr+nbOff(k,odd));',
'    if(nb.g>.5&&tyOf(nb)>1.5){float a=1.0471976*float(k);float d=HW*.5-dot(loc,vec2(cos(a),sin(a)));shore=min(shore,d);}',
'  }',
'  float land=0.;',
'  if(uQ>.5){for(int k=0;k<6;k++){float a=1.0471976*float(k)+.5236;vec2 d=vec2(cos(a),sin(a));',
'    land+=landAt(p+d*HW*.9)+landAt(p+d*HW*1.8)*.6;}}',
'  float shallow=clamp(max(land/4.,1.-smoothstep(0.,HW*.85,shore)),0.,1.);',
'  shallow=shallow*shallow*(3.-2.*shallow);',
'  float winter=uSeason>2.5?1.:0.;',
'  bool ocean=ty<.5;',
'  vec3 deep=ocean?vec3(.06,.25,.44):vec3(.13,.42,.60);',
'  vec3 shal=ocean?vec3(.19,.60,.75):vec3(.30,.74,.78);',
'  vec3 col=mix(deep,shal,shallow);',
'  col=mix(col,col*vec3(.9,1.,1.08)+vec3(.05,.08,.10),winter*.6);',
'  col*=1.-.28*uStorm-.10*uRain;',
'  col=mix(col,vec3(.58,.63,.65),uFog*.35);',
/* fale i oświetlenie */
'  float amp=.75*(1.+1.8*uStorm+.5*uRain);',
'  vec2 q=p+vec2(sin(p.y*.07+t*.7),cos(p.x*.06+t*.6))*4.;',
'  vec2 g=vec2(0.);',
'  addW(g,q,vec2(.8,.6),.21,1.3,1.,t);',
'  addW(g,q,vec2(-.5,.87),.34,1.7,.7,t);',
'  addW(g,q,vec2(.95,-.3),.55,2.3,.5,t);',
'  addW(g,q,vec2(-.2,-.98),.9,3.1,.3,t);',
'  vec3 n=normalize(vec3(-g*amp*.55,1.));',
'  vec3 Ls=normalize(vec3(-.45,-.6,.66));',
'  col*=1.+(dot(n,Ls)-Ls.z)*1.5;',
'  float spec=pow(max(dot(n,normalize(Ls+vec3(0.,0.,1.))),0.),70.)*(1.-.75*uFog-.5*uStorm-.3*uRain-.4*shallow);',
'  vec2 sc=floor(p/3.2);float hs=h21(sc);',
'  float spark=step(.987,hs)*(.5+.5*sin(t*3.+hs*60.))*(1.-.8*uFog-.5*uStorm);',
'  col+=vec3(1.,.97,.88)*(spec*.8+spark*.7);',
/* kaustyki w płyciznach */
'  if(uQ>.5){float c1=sin(p.x*.23+sin(p.y*.19+t*.9)*2.+t*.6),c2=sin(p.y*.27+sin(p.x*.17-t*.8)*2.-t*.5);',
'    col+=vec3(.5,.9,1.)*smoothstep(.55,1.,c1*c2)*shallow*.22;}',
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
'  col=mix(col,mix(vec3(1.),vec3(.85,.94,1.),winter),clamp(foam,0.,1.)*.9);',
/* kręgi deszczu */
'  if(uRain>.01&&uQ>.5){vec2 cc=p/16.;vec2 id=floor(cc),f=fract(cc)-.5;float hh=h21(id);',
'    float ph=fract(t*(.8+hh*.5)+hh*7.);float rd=length(f+(h22(id)-.5)*.4);',
'    float ring=(1.-smoothstep(0.,.07,abs(rd-ph*.5)))*(1.-ph)*step(hh,uRain*.9);col+=vec3(.9,.95,1.)*ring*.35*(1.-ice);}',
'  float ea=smoothstep(-.5,1.,shore);',
'  return vec4(col,ea);}',

'void main(){',
'  vec2 css=vec2(gl_FragCoord.x,uSize.y*uPx-gl_FragCoord.y)/uPx;',
'  vec2 p=(css-uOrg)/uS;',
'  vec3 P=vec3(0.);float A=0.;',
'  vec2 cr=hexOf(p);vec4 t=tileAt(cr);',
'  if(t.g>.5){',
'    float ty=tyOf(t),dim=t.b>.5?1.:.45;',
'    vec3 sc=vec3(.03,.07,.14);',
/* cienie + cienie chmur */
'    float sh=shadowAt(p)*.2*uShade;',
'    float cl=smoothstep(.52,.78,fbm(p*.0042+vec2(uT*.006,uT*.003)))*.17*uCloud;',
'    float sa=(sh+cl)*(t.b>.5?1.:.5);',
'    P+=sc*sa;A+=sa;',
/* woda */
'    if(ty<1.5){',
'      vec4 w=water(p,cr,ty,t.b);',
'      vec3 wc=mix(w.rgb*dim,sc,clamp(sa*.9,0.,.7));',
'      P=P*(1.-w.a)+wc*w.a;A=A*(1.-w.a)+w.a;',
'    }',
/* rzeki */
'    if(p.x>=0.&&p.y>=0.&&p.x<uRivSize.x&&p.y<uRivSize.y){',
'      vec4 rv=texture2D(uRiv,p/uRivSize);',
'      if(rv.a>.02){',
'        vec2 dir=rv.rg*2.-1.;float dl=length(dir);dir=dl>.01?dir/dl:vec2(1.,0.);',
'        vec2 pp=vec2(-dir.y,dir.x);float winter=uSeason>2.5?1.:0.;',
'        float sp=mix(26.,3.,winter);',
'        float fl=vn(vec2(dot(p,dir)*.13-uT*sp*.1,dot(p,pp)*.55));',
'        float fl2=vn(vec2(dot(p,dir)*.31-uT*sp*.17,dot(p,pp)*.9+5.));',
'        float streak=smoothstep(.55,.85,fl*.6+fl2*.4+.1)*rv.a;',
'        float ra=clamp(streak*.5+winter*rv.a*.35,0.,.8)*dim;',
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
  ['uSize','uPx','uOrg','uS','uT','uGrid','uMask','uRiv','uRivSize','uSeason','uRain','uStorm','uFog','uSnow','uHeat','uTan','uShade','uCloud','uQ']
    .forEach(function(n){ FX.U[n] = gl.getUniformLocation(pg, n); });
  FX.mask = gl.createTexture(); FX.rivTex = gl.createTexture();
  [FX.mask, FX.rivTex].forEach(function(t, i){
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, i ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, i ? gl.LINEAR : gl.NEAREST);
  });
  gl.uniform1i(FX.U.uMask, 0); gl.uniform1i(FX.U.uRiv, 1);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.clearColor(0, 0, 0, 0);
  cv.addEventListener('webglcontextlost', function(e){ e.preventDefault(); FX.fail = true; cv.style.display = 'none'; });
  document.body.appendChild(cv);
  FX.cv = cv; FX.gl = gl; FX.pg = pg;
}

/* ---------- dane z gry: maska pól (typ terenu, widoczność, budowle) ---------- */
function buildMask(V){
  if (!FX.gl || typeof S === 'undefined' || !S || !S.t) return;
  var gl = FX.gl, w = S.w, h = S.h, n = w * h, d = new Uint8Array(n * 4), i;
  var all = (typeof spec !== 'undefined' && spec), seen = all ? null : S.pl[meIdx()].seen;
  for (i = 0; i < n; i++){
    d[i*4] = (+S.t[i]) * 32;
    d[i*4+1] = (all || seen[i] == '1') ? 255 : 0;
    d[i*4+2] = (V && V[i]) ? 255 : 0;
  }
  (S.hs || []).forEach(function(k){ if (k >= 0 && k < n) d[k*4+3] = 85; });
  (S.tw || []).forEach(function(k){ if (k >= 0 && k < n) d[k*4+3] = 170; });
  (S.cities || []).forEach(function(c){ var k = c.r * w + c.q; if (k >= 0 && k < n) d[k*4+3] = 255; });
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, FX.mask);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, d);
  FX.maskW = w; FX.maskH = h; FX.maskOK = true;
}

/* tekstura rzek: kolor = kierunek przepływu, alfa = pokrycie */
function buildRivers(){
  if (!FX.gl || !S) return;
  var key = (S.rv || null);
  if (FX.rivKey === key && FX.rivW === S.w && FX.rivH === S.h && key !== null) return;
  if (FX.rivKey === key && key === null && FX.rivW === S.w && FX.rivH === S.h) return;
  var gl = FX.gl, bw = Math.ceil(W * (S.w + .5) + 10), bh = Math.ceil(R * 1.5 * S.h + R * .5 + 10);
  var mx = gl.getParameter(gl.MAX_TEXTURE_SIZE), k = Math.min(1, mx / Math.max(bw, bh), 2048 / Math.max(bw, bh) * 1.6);
  var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bw * k)); c.height = Math.max(1, Math.round(bh * k));
  var g = c.getContext('2d'); g.scale(k, k); g.lineCap = 'round'; g.lineWidth = 7;
  var segs = (typeof rvData === 'function') ? rvData().segs : [];
  segs.forEach(function(s){
    var dx = s.x2 - s.x1, dy = s.y2 - s.y1, L = Math.hypot(dx, dy) || 1;
    g.strokeStyle = 'rgb(' + Math.round(128 + dx / L * 127) + ',' + Math.round(128 + dy / L * 127) + ',255)';
    g.beginPath(); g.moveTo(s.x1, s.y1); g.lineTo(s.x2, s.y2); g.stroke();
  });
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, FX.rivTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  FX.rivKey = key; FX.rivW = S.w; FX.rivH = S.h; FX.rivSize = [bw, bh];
}

/* po każdym rysowaniu mapy odśwież maskę (V = widoczność) */
function hookDraw(){
  if (typeof window.draw !== 'function' || window.draw.__ifx) return;
  var orig = window.draw;
  var wrapped = function(V){
    var r = orig.apply(this, arguments);
    try { if (FX.gl) { buildMask(V); buildRivers(); } else FX.pendingV = V; } catch (e) {}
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
  FX.panel.querySelectorAll('input[data-o]').forEach(function(c){ c.checked = FX.opt[c.getAttribute('data-o')] !== false; });
}
function ensureBtn(){
  if (FX.btn) return;
  var st = document.createElement('style');
  st.textContent = '#ifx{position:fixed;z-index:3;pointer-events:none;display:none}' +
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
    '#ifxPanel small{display:block;margin-top:8px;color:#8d9db0;font-size:11px;line-height:1.35}';
  document.head.appendChild(st);
  var b = document.createElement('button'); b.id = 'ifxBtn'; b.type = 'button'; b.textContent = '✨ Efekty';
  b.title = 'Ustawienia efektów wizualnych (woda, cienie, przejścia, grafika przybliżenia)';
  var p = document.createElement('div'); p.id = 'ifxPanel';
  p.innerHTML = '<b>✨ Efekty wizualne</b>' +
    '<div class="row"><span>Shader mapy<br><small style="margin:0">woda, rzeki, cienie</small></span><span class="seg"><button type="button" data-q="high">Wysoki</button><button type="button" data-q="low">Niski</button><button type="button" data-q="off">Wył.</button></span></div>' +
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
  p.querySelectorAll('input[data-o]').forEach(function(x){
    x.onchange = function(){ FX.opt[x.getAttribute('data-o')] = x.checked; FX.save(); redrawAll(); };
  });
  document.addEventListener('pointerdown', function(e){ if (p.style.display === 'block' && !p.contains(e.target) && e.target !== b) p.style.display = 'none'; }, true);
  document.body.appendChild(b); document.body.appendChild(p); FX.btn = b; FX.panel = p; syncPanel();
}
function placeUI(rc){
  var fz = (typeof FZ !== 'undefined' && FZ) ? document.getElementById('fzw') : null, x, y;
  if (fz){ var fr = fz.getBoundingClientRect(); x = fr.right - 104; y = fr.top + 108; }
  else { x = rc.left + 10; y = rc.top + 10; }
  var pk = x + '|' + y; if (FX.btn.__pk !== pk){ FX.btn.__pk = pk; FX.btn.style.display = 'block'; FX.btn.style.left = x + 'px'; FX.btn.style.top = y + 'px'; }
  var pw = FX.panel, pl = Math.max(8, Math.min(window.innerWidth - 280, x)), pt = y + 32;
  if (pt + 330 > window.innerHeight) pt = Math.max(8, y - 330);
  var wk2 = pl + '|' + pt; if (pw.__wk !== wk2){ pw.__wk = wk2; pw.style.left = pl + 'px'; pw.style.top = pt + 'px'; }
}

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
  if (FX.q === 'off' || FX.fail || battle){ if (FX.cv) FX.cv.style.display = 'none'; return; }
  if (!FX.gl){
    try { initGL(); hookDraw(); if (FX.pendingV) { buildMask(FX.pendingV); buildRivers(); } else { buildMask(null); buildRivers(); } }
    catch (e) { FX.fail = true; if (window.console) console.warn('Imperia FX wyłączone:', e.message || e); return; }
  }
  hookDraw();
  if (!FX.maskOK) return;
  /* niska jakość: 30 kl./s */
  /* limit klatek usunięty – rysowanie z częstotliwością odświeżania monitora */
  FX.lastDraw = ts;
  /* adaptacyjna rozdzielczość */
  var dt = ts - FX.lastTs; FX.lastTs = ts;
  if (dt > 0 && dt < 200){
    FX.ema = FX.ema * .94 + dt * .06;
    var budget = FX.q === 'low' ? 36 : 22;
    if (FX.ema > budget) { if (++FX.slow > 40){ FX.scale = Math.max(.45, FX.scale * .85); FX.slow = 0; } } else FX.slow = 0;
    if (FX.ema < budget * .6) { if (++FX.fast > 240){ FX.scale = Math.min(1, FX.scale * 1.12); FX.fast = 0; } } else FX.fast = 0;
  }
  var cv = FX.cv, gl = FX.gl, wv = Math.round(rc.width), hv = Math.round(rc.height);
  var base = Math.min(2, window.devicePixelRatio || 1);   /* ostrość: nakładka zawsze w natywnej rozdzielczości ekranu (bez .6x i bez automatycznego zmniejszania) */
  var pr = Math.max(.6, base * FX.scale);   /* rozdzielczość spada tylko gdy FPS < ~45 (patrz budżet wyżej) */
  var cw = Math.max(2, Math.round(wv * pr)), ch = Math.max(2, Math.round(hv * pr));
  if (cv.width !== cw || cv.height !== ch){ cv.width = cw; cv.height = ch; }
  if (cv.style.display !== 'block') cv.style.display = 'block';
  placeBox(cv, rc.left, rc.top, wv, hv);
  gl.viewport(0, 0, cw, ch);

  var map = document.getElementById('cv'), cr = frameRect(map);
  var bw = (typeof boardW !== 'undefined' && boardW) ? boardW : (W * (S.w + .5) + 10);
  var sc = cr.width / bw;
  var se = (typeof wxSeasonIdx === 'function') ? wxSeasonIdx(S.round) : 1;
  var wk = (typeof wxKey === 'function') ? wxKey() : 'clear';
  var rain = wk === 'rain' ? .7 : wk === 'storm' ? 1 : 0;
  var storm = wk === 'storm' ? 1 : wk === 'blizzard' ? .6 : 0;
  var fog = wk === 'fog' ? 1 : 0, snow = wk === 'snow' ? .6 : wk === 'blizzard' ? 1 : 0, heat = wk === 'heat' ? 1 : 0;
  var shade = 1 - .75 * fog - .6 * (wk === 'storm' ? 1 : 0) - .45 * (wk === 'rain' ? 1 : 0) - .3 * (wk === 'blizzard' ? 1 : 0);
  var cloud = wk === 'clear' ? 1 : wk === 'heat' ? .7 : wk === 'snow' ? .5 : .2;
  var U = FX.U;
  gl.uniform2f(U.uSize, wv, hv); gl.uniform1f(U.uPx, cw / wv);
  gl.uniform2f(U.uOrg, cr.left - rc.left, cr.top - rc.top); gl.uniform1f(U.uS, sc);
  gl.uniform1f(U.uT, ((performance.now() - FX.t0) / 1000) % 3600);
  gl.uniform2f(U.uGrid, FX.maskW, FX.maskH); gl.uniform2f(U.uRivSize, FX.rivSize[0], FX.rivSize[1]);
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
    for (rr = Math.max(0, r - rad); rr <= Math.min(S.h - 1, r + rad); rr++) for (qq = Math.max(0, q - rad - 1); qq <= Math.min(S.w - 1, q + rad + 1); qq++){
      if (qq == q && rr == r) continue;
      var i = rr * S.w + qq;
      var p = C(qq, rr), px = ccx + (p[0] - x0) * k, py = ccy + (p[1] - y0) * k;
      if (px < -Rb || py < -Rb || px > Wd + Rb || py > Ht + Rb) continue;
      if (seen[i] != '1'){ if (window.IFOG && !spec) window.IFOG.cell(g, px, py, Rb, qq, rr, i); continue; }
      var ty = tt(qq, rr), v = Math.floor(seeded(qq, rr) * 8) % 8, vis = !!V[i];
      g.save(); g.translate(px, py); g.scale(k, k);
      if (typeof hmAt === 'function' && hmAt(qq, rr) && window.gfxPeak) gfxPeak(g, v, se); else { gfxTerrain(g, ty, v, se); gfxBlend(ty, qq, rr, 0, 0, se); }
      g.restore();
      var ow = S.own ? +S.own[i] : 0;
      if (ow){ g.save(); g.globalAlpha = .23; g.fillStyle = N[S.pl[ow - 1].ni].c; hexPath(g, px, py, Rb); g.fill(); g.restore(); }
      if (vis){
        var c = S.cities.find(function(c){ return c.q == qq && c.r == rr; });
        g.save(); g.translate(px, py); g.scale(k, k);
        if (c) gfxCastle(g, 0, 0, N[S.pl[c.o].ni].c, c.lv || 1, false);
        else if ((S.hs || []).includes(i)) gfxHouse(g, 0, 0, ow ? N[S.pl[ow - 1].ni].c : '#9b9b9b', (S.hup || []).includes(i));
        else if ((S.tw || []).includes(i)) gfxTower(g, 0, 0, ow ? N[S.pl[ow - 1].ni].c : '#888');
        g.restore();
        var us = S.units.filter(function(u){ return u.q == qq && u.r == rr; });
        us.forEach(function(u, j){ g.save(); g.translate(px + (j - (us.length - 1) / 2) * Rb * .35, py + (c ? Rb * .45 : 0)); g.scale(k * .8, k * .8); drawAny(u, 0, 0, N[S.pl[u.o].ni].c, false, 1); g.restore(); });
      } else { g.save(); g.globalAlpha = .55; g.fillStyle = '#000'; hexPath(g, px, py, Rb); g.fill(); g.restore(); }
      if (ty < 2) FZ.bgWater.push({x: px, y: py, r: Rb, lake: ty === 1, vis: vis, h: hash(qq * 31 + rr)});
    }
    { var d = rvData(); if (d.segs.length) riverStroke(g, d.segs.filter(function(s){ return (s.ia >= 0 && seen[s.ia] == '1') || (s.ib >= 0 && seen[s.ib] == '1'); }),
        function(x, y){ return [ccx + (x - x0) * k, ccy + (y - y0) * k]; }, k, 1); }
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
      lg.globalAlpha = .07 + c.n * .16; lg.fillStyle = c.n > .5 ? '#fff' : '#000'; hexPath(lg, x, y, s + .5); lg.fill();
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
    g.lineCap = 'round'; g.lineWidth = Math.max(.8, s * .07);
    cells.forEach(function(c){
      var x = ccx + c.ux * s, y = ccy + c.uy * s, t = c.sub, kk, a1, a2, rr2 = s - .9;
      g.beginPath();
      for (kk = 3; kk < 6; kk++){ a1 = Math.PI / 180 * (60 * kk - 30); a2 = a1 + Math.PI / 3; g.moveTo(x + rr2 * Math.cos(a1), y + rr2 * Math.sin(a1)); g.lineTo(x + rr2 * Math.cos(a2), y + rr2 * Math.sin(a2)); }
      g.strokeStyle = 'rgba(255,255,255,.16)'; g.stroke();
      g.beginPath();
      for (kk = 0; kk < 3; kk++){ a1 = Math.PI / 180 * (60 * kk - 30); a2 = a1 + Math.PI / 3; g.moveTo(x + rr2 * Math.cos(a1), y + rr2 * Math.sin(a1)); g.lineTo(x + rr2 * Math.cos(a2), y + rr2 * Math.sin(a2)); }
      g.strokeStyle = 'rgba(0,0,0,.20)'; g.stroke();
      if (c.n > .12 || t.mv >= 99 || t.art == 'stream' || t.st) subArt(g, t.art, x, y, s, c.n, sv + c.a * 1.3 + c.b * 2.1, t.k);
    });
    g.lineCap = 'butt';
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
    for (i = 0; i < wc.length; i++){
      var c = cells[wc[i]]; if (!c || occ[c.i]) continue;
      var x = ccx + c.ux * s, y = ccy + c.uy * s;
      if (x < -s || y < -s || x > w + s || y > h + s) continue;
      waves(g, x, y, s * .8, hash(c.i * 3.7), t, .3);
    }
    var bw = FZ.bgWater || [];
    for (i = 0; i < bw.length; i++){
      var b = bw[i], al = b.vis ? .24 : .1;
      waves(g, b.x, b.y - b.r * .35, b.r * .62, b.h, t, al);
      waves(g, b.x, b.y + b.r * .4, b.r * .62, b.h + .37, t * 1.1, al);
    }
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
  var SW = W + 4, SH = 2 * R + 4, w = Math.ceil(SW * SC), h = Math.ceil(SH * SC);
  var c = document.createElement('canvas'); c.width = w; c.height = h;
  var g = c.getContext('2d'); g.setTransform(SC, 0, 0, SC, w / 2, h / 2);
  var fr = kind === 1, seed = v * 17 + kind * 101;
  hexP(g, R - .3);
  var gr = g.createLinearGradient(-R * .6, -R, R * .6, R);
  if (fr){ gr.addColorStop(0, '#1b2635'); gr.addColorStop(1, '#0f1721'); }
  else   { gr.addColorStop(0, '#05080c'); gr.addColorStop(1, '#020305'); }
  g.fillStyle = gr; g.fill();
  g.save(); hexP(g, R - .3); g.clip();
  for (var i = 0; i < 6; i++){
    var x = (rnd(seed + i * 3.1) - .5) * R * 1.5, y = (rnd(seed + i * 5.7) - .5) * R * 1.5, rad = R * (.45 + rnd(seed + i * 9.3) * .5);
    var rg = g.createRadialGradient(x, y, 0, x, y, rad);
    rg.addColorStop(0, 'rgba(205,220,238,' + (fr ? .10 : .035) + ')'); rg.addColorStop(1, 'rgba(205,220,238,0)');
    g.fillStyle = rg; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  var dk = g.createRadialGradient(0, 0, R * .5, 0, 0, R);
  dk.addColorStop(0, 'rgba(0,0,0,0)'); dk.addColorStop(1, 'rgba(0,0,0,.35)');
  g.fillStyle = dk; g.fillRect(-R, -R, 2 * R, 2 * R);
  g.restore();
  hexP(g, R - .8); g.strokeStyle = 'rgba(200,215,235,' + (fr ? .16 : .035) + ')'; g.lineWidth = .9; g.stroke();
  if (fr){
    g.font = 'bold ' + (R * .85) + 'px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(215,228,245,.45)'; g.fillText('?', 0, R * .05);
  }
  return c;
}
function getSprites(){
  if (sprites) return sprites;
  sprites = [[], []];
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
  g.save(); g.setTransform(pr, 0, 0, pr, 0, 0);
  try {
    if (seen){
      for (r = 0; r < S.h; r++) for (q = 0; q < S.w; q++){
        if (seen[r * S.w + q] == '1') continue;
        p = C(q, r); cell(g, p[0], p[1], R, q, r, r * S.w + q);
      }
    }
    border(g, seen);
  } finally { g.restore(); }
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
