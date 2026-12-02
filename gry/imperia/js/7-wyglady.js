/* >>>>>>>>>> imperia-skins.js <<<<<<<<<< */
/* ==========================================================
   Imperia – indywidualne wyglądy domków i wież dla każdej nacji
   Polanie: chata z pruskiego muru ze strzechą / drewniany gród
   Wikingowie: długi dom z darnią i smokami / wieża z tarczami
   Rzymianie: willa z kolumnami / kamienna wieża z orłem
   Mongołowie: jurta / wieża na palach z buńczukiem
   Egipcjanie: dom z cegły z palmą / pylon z obeliskiem
   Inkowie: kamienne tarasy ze strzechą / schodkowa wieża
   Nację rozpoznajemy po kolorze (N[i].c), więc wywołania w reszcie kodu zostają bez zmian.
   Pola bez właściciela (szare) dostają stary wygląd. Wczytaj po imperia-gfx.js.
   ========================================================== */
(function(){
'use strict';
if (typeof window.gfxHouse !== 'function' || typeof window.gfxTower !== 'function') return;
var oH = window.gfxHouse, oT = window.gfxTower;

function P(g, pts, fill, stroke, lw){
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (var i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath();
  if (fill){ g.fillStyle = fill; g.fill(); }
  if (stroke){ g.strokeStyle = stroke; g.lineWidth = lw || 1; g.stroke(); }
}
function L(g, segs, stroke, lw){
  g.strokeStyle = stroke; g.lineWidth = lw || 1; g.beginPath();
  segs.forEach(function(s){ g.moveTo(s[0], s[1]); g.lineTo(s[2], s[3]); });
  g.stroke();
}
function C(g, x, y, r, fill){ g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
function flag(g, x, y, w, col){
  L(g, [[x, y, x, y - 9]], '#3d3226', 1);
  P(g, [[x, y - 9], [x + w, y - 7], [x, y - 5]], col);
  P(g, [[x, y - 7], [x + w, y - 7], [x, y - 5]], gShade(col, -.3));
}

/* ======================= DOMKI ======================= */
var HOUSE = [];
/* 0 Polanie – chata ze strzechą */
HOUSE[0] = function(g, col){
  P(g, [[-9, -3], [9, -3], [9, 8], [-9, 8]], gLin(g, -9, 0, 9, 0, '#f3ead2', '#d9cba6'));
  P(g, [[-9, 5], [9, 5], [9, 8], [-9, 8]], '#8d8676');
  L(g, [[-9, -3, -9, 8], [-3, -3, -3, 8], [3, -3, 3, 8], [9, -3, 9, 8], [-9, 2, 9, 2], [-9, -3, -3, 2], [9, -3, 3, 2]], '#5a3a24', 1.1);
  P(g, [[-2.4, 8], [-2.4, 3], [2.4, 3], [2.4, 8]], '#6b4528');
  P(g, [[4.2, 0], [8, 0], [8, 3.6], [4.2, 3.6]], '#f7dd90', '#5a3a24', .8);
  g.fillStyle = col; g.fillRect(-8, -1, 3.4, 4);
  g.fillStyle = '#8a8070'; g.fillRect(5.5, -17, 3.6, 8);
  P(g, [[-13, -1.5], [0, -18], [13, -1.5]], gLin(g, -13, -18, 13, -1, '#e8c660', '#b88a30'), '#7a5a1c', 1);
  var i; for (i = 0; i < 5; i++){ var yy = -4 - i * 2.6, hw = 3 + (i ? 0 : 0); L(g, [[-9.5 + i * 1.6 + 2, yy + 1.5, 9.5 - i * 1.6 - 2, yy + 1.5]], 'rgba(90,60,20,.45)', .9); }
  L(g, [[0, -18, 0, -2]], 'rgba(90,60,20,.3)', .8);
  g.fillStyle = col; g.beginPath(); g.moveTo(0, -18); g.lineTo(6, -16.5); g.lineTo(0, -15); g.fill();
  L(g, [[0, -18, 0, -23]], '#3d3226', 1);
  g.fillStyle = col; g.beginPath(); g.moveTo(0, -23); g.lineTo(6, -21.5); g.lineTo(0, -20); g.fill();
};
/* 1 Wikingowie – długi dom z darnią */
HOUSE[1] = function(g, col){
  P(g, [[-13, -1], [13, -1], [13, 8], [-13, 8]], gLin(g, 0, -1, 0, 8, '#7a5634', '#53371f'));
  var i; for (i = 0; i < 9; i++) L(g, [[-12 + i * 3, -1, -12 + i * 3, 8]], 'rgba(20,10,0,.35)', .8);
  P(g, [[-16, -.5], [-10, -10], [10, -10], [16, -.5]], gLin(g, 0, -10, 0, 0, '#79a548', '#4d7a2c'), '#34531d', 1);
  L(g, [[-12, -3, 12, -3], [-10, -6.5, 10, -6.5]], 'rgba(30,60,10,.45)', .9);
  /* smocze głowy na kalenicy */
  [-1, 1].forEach(function(s){
    g.strokeStyle = '#3b2515'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(s * 8, -10); g.quadraticCurveTo(s * 11.5, -14, s * 9.6, -17); g.stroke();
    P(g, [[s * 9.6, -17], [s * 12.4, -16.6], [s * 9.6, -15.4]], '#3b2515');
    C(g, s * 10.2, -16.4, .5, '#e8c35a');
  });
  P(g, [[-3, 8], [-3, 1.5], [3, 1.5], [3, 8]], '#2e1e10');
  L(g, [[0, 1.5, 0, 8]], '#5a3a20', .8);
  [-9, 8.6].forEach(function(sx){ C(g, sx, 3, 2.6, col); C(g, sx, 3, 1.1, '#f0e0b0'); });
};
/* 2 Rzymianie – willa z kolumnami */
HOUSE[2] = function(g, col){
  P(g, [[-12, -2], [12, -2], [12, 8], [-12, 8]], gLin(g, -12, 0, 12, 0, '#f1e6c8', '#cdbd92'));
  g.fillStyle = col; g.fillRect(-12, -2, 24, 2);
  P(g, [[-3.6, 8], [-3.6, 2.5], [3.6, 2.5], [3.6, 8]], '#4a3322');
  g.fillStyle = '#fbf7ea';
  [-9, -4.5, 4.5, 9].forEach(function(cx_){ g.fillRect(cx_ - 1.1, -1, 2.2, 9); g.fillRect(cx_ - 1.7, -2, 3.4, 1.2); });
  P(g, [[-14, -2.5], [0, -11.5], [14, -2.5]], gLin(g, 0, -12, 0, -2, '#d9673a', '#a8421f'), '#6f2a12', 1);
  P(g, [[-9, -3.5], [0, -9.2], [9, -3.5]], '#efe2c2');
  C(g, 0, -5.4, 1.2, '#e8c35a');
  L(g, [[-6, -4, 0, -8.6], [6, -4, 0, -8.6]], 'rgba(100,40,15,.3)', .8);
  g.fillStyle = '#9b948a'; g.fillRect(-13, 8, 26, 1.6);
};
/* 3 Mongołowie – jurta */
HOUSE[3] = function(g, col){
  P(g, [[-10, -1], [10, -1], [10, 8], [-10, 8]], gLin(g, -10, 0, 10, 0, '#f6f1e2', '#cfc6ae'));
  L(g, [[-10, 1.5, -4, 8], [-4, 1.5, 2, 8], [2, 1.5, 8, 8], [-8, 8, -2, 1.5], [-2, 8, 4, 1.5], [4, 8, 10, 1.5]], 'rgba(110,90,60,.35)', .8);
  g.fillStyle = col; g.fillRect(-10, -1, 20, 2.6);
  L(g, [[-10, .3, 10, .3]], 'rgba(255,255,255,.4)', .7);
  P(g, [[-11.5, -.5], [-4, -9], [0, -11], [4, -9], [11.5, -.5]], gLin(g, 0, -11, 0, 0, '#fffaf0', '#dad2bb'), '#8a8068', 1);
  L(g, [[0, -11, -6, -.8], [0, -11, 0, -.8], [0, -11, 6, -.8]], 'rgba(110,90,60,.4)', .8);
  P(g, [[-3, 8], [-3, 2.8], [3, 2.8], [3, 8]], '#8b2f1f', '#4a1810', .8);
  L(g, [[-1.6, 5.6, 1.6, 5.6]], '#e8c35a', .9);
  g.strokeStyle = 'rgba(160,160,160,.55)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(0, -11); g.quadraticCurveTo(-3, -15, 1, -18); g.stroke();
  L(g, [[14, 8, 14, -8]], '#3d3226', 1);
  C(g, 14, -9, 1.8, '#1b1b1b');
  L(g, [[12.4, -8, 12, -4], [14, -7.6, 14, -3], [15.6, -8, 16, -4]], '#1b1b1b', .9);
};
/* 4 Egipcjanie – dom z cegły i palma */
HOUSE[4] = function(g, col){
  P(g, [[-12, 8], [-10, -4], [8, -4], [10, 8]], gLin(g, -12, -4, 10, 8, '#ecd49a', '#c9a965'));
  P(g, [[-10, -4], [-9, -6.5], [7.5, -6.5], [8, -4]], '#f4e2b2', '#a98a48', .8);
  L(g, [[-11, 1, 9, 1], [-11.5, 4.5, 9.5, 4.5]], 'rgba(120,90,40,.3)', .8);
  P(g, [[-3, 8], [-3, 1], [3, 1], [3, 8]], '#3a2a18');
  g.fillStyle = col; g.fillRect(-5, -.5, 10, 2);
  L(g, [[-5, 1.5, -4, 3.5], [-2, 1.5, -1, 3.5], [1, 1.5, 2, 3.5], [4, 1.5, 5, 3.5]], gShade(col, -.35), 1);
  P(g, [[-8, -1.5], [-6, -1.5], [-6, 1.4], [-8, 1.4]], '#6b4a28');
  L(g, [[-9.5, -7, 6, -7]], 'rgba(80,60,20,.35)', .8);
  /* palma */
  g.strokeStyle = '#7a5a30'; g.lineWidth = 1.7; g.beginPath(); g.moveTo(13, 8); g.quadraticCurveTo(12, -3, 13.5, -12); g.stroke();
  g.strokeStyle = '#3f8a3c'; g.lineWidth = 1.5; g.beginPath();
  [[-7, -3], [-4, -7], [5, -6], [7, -2], [0, -9]].forEach(function(f){ g.moveTo(13.5, -12); g.quadraticCurveTo(13.5 + f[0] * .7, -12 + f[1] - 3, 13.5 + f[0], -12 + f[1] + 3); });
  g.stroke();
};
/* 5 Inkowie – kamienne tarasy ze strzechą */
HOUSE[5] = function(g, col){
  P(g, [[-12, 8], [-9.5, -3], [9.5, -3], [12, 8]], gLin(g, -12, -3, 12, 8, '#c4baa4', '#938871'), '#6c624e', .8);
  L(g, [[-11.2, 3, 11.2, 3], [-10.4, -.2, 10.4, -.2], [-5, -3, -5.5, 8], [0, -3, 0, 3], [5, -3, 5.5, 8], [-2.5, 3, -2.5, 8], [2.6, 3, 2.6, 8], [-7.5, -.2, -8.2, 3], [7.5, -.2, 8.2, 3]], 'rgba(60,50,35,.4)', .8);
  P(g, [[-3.2, 8], [-2.2, 1.6], [2.2, 1.6], [3.2, 8]], '#2f2418');
  g.fillStyle = col; g.fillRect(-9.5, -3, 19, 2.2);
  L(g, [[-9.5, -1.8, -7.5, -3, -5.5, -1.8, -3.5, -3, -1.5, -1.8, .5, -3, 2.5, -1.8, 4.5, -3, 6.5, -1.8, 8.5, -3]], gShade(col, -.4), .9);
  P(g, [[-12, -2.5], [0, -15], [12, -2.5]], gLin(g, 0, -15, 0, -2, '#d6b862', '#a88434'), '#6b5018', 1);
  var i; for (i = 0; i < 4; i++) L(g, [[-9 + i * 2.2, -4.5 - i * 2.8, 9 - i * 2.2, -4.5 - i * 2.8]], 'rgba(90,60,20,.4)', .9);
  P(g, [[-2.2, -15], [0, -19], [2.2, -15]], '#a88434');
};

/* ======================= WIEŻE ======================= */
var TOWER = [];
/* 0 Polanie – drewniany gród */
TOWER[0] = function(g, col){
  var i;
  P(g, [[-6, 9], [-6, -7], [6, -7], [6, 9]], gLin(g, -6, 0, 6, 0, '#9b6e44', '#6a4528'));
  for (i = 0; i < 6; i++) L(g, [[-6, -5 + i * 2.6, 6, -5 + i * 2.6]], 'rgba(30,15,0,.4)', .8);
  P(g, [[-9, -7], [9, -7], [8, -11], [-8, -11]], '#7a5232');
  L(g, [[-6, -11, -6, -7], [-2, -11, -2, -7], [2, -11, 2, -7], [6, -11, 6, -7]], '#3d2614', 1);
  P(g, [[-9, -11], [0, -24], [9, -11]], gLin(g, 0, -24, 0, -11, '#8a5a35', '#5d3a1f'), '#3d2614', 1);
  L(g, [[-5, -15, 5, -15], [-3, -19, 3, -19]], 'rgba(30,15,0,.4)', .8);
  g.fillStyle = col; g.fillRect(-6, -6.6, 12, 2);
  /* palisada */
  for (i = 0; i < 7; i++){ var px = -10.5 + i * 3.5; P(g, [[px - 1.5, 9.5], [px - 1.5, 4], [px, 1.6], [px + 1.5, 4], [px + 1.5, 9.5]], i % 2 ? '#8c6038' : '#a0704a', '#3d2614', .6); }
  P(g, [[-2.4, 9.5], [-2.4, 5], [2.4, 5], [2.4, 9.5]], '#2b1c10');
  flag(g, 0, -24, 7, col);
};
/* 1 Wikingowie – wieża z tarczami */
TOWER[1] = function(g, col){
  var i;
  P(g, [[-7, 9], [-5, -9], [5, -9], [7, 9]], gLin(g, -7, 0, 7, 0, '#6c4a2c', '#46301c'));
  for (i = 0; i < 4; i++) L(g, [[-6.5 + i * 3.6, 9, -4.5 + i * 3, -9]], 'rgba(10,5,0,.4)', .8);
  P(g, [[-9, -9], [9, -9], [9, -12.5], [-9, -12.5]], '#5a3c22', '#2e1d0f', .8);
  [-6.5, -2.2, 2.2, 6.5].forEach(function(sx, k){
    C(g, sx, -10.8, 2.4, k % 2 ? '#e8e0c8' : col); C(g, sx, -10.8, 1, '#a8a090'); g.strokeStyle = '#2e1d0f'; g.lineWidth = .7; g.beginPath(); g.arc(sx, -10.8, 2.4, 0, 7); g.stroke();
  });
  P(g, [[-4.5, -12.5], [-4.5, -16], [-3.2, -16], [-3.2, -12.5]], '#46301c'); P(g, [[3.2, -12.5], [3.2, -16], [4.5, -16], [4.5, -12.5]], '#46301c');
  P(g, [[-3, 9], [-3, 3.6], [3, 3.6], [3, 9]], '#2a190c'); L(g, [[0, 3.6, 0, 9]], '#5a3a20', .8);
  /* smocza głowa na narożu */
  g.strokeStyle = '#2e1d0f'; g.lineWidth = 2; g.beginPath(); g.moveTo(-8.5, -12.5); g.quadraticCurveTo(-13, -16, -11, -21); g.stroke();
  P(g, [[-11, -21], [-14.4, -20.2], [-11, -18.6]], '#2e1d0f'); C(g, -11.6, -20.2, .6, '#e8c35a');
  /* maszt z żaglem */
  L(g, [[3, -12.5, 3, -26]], '#3d2a18', 1.1);
  P(g, [[3, -26], [11, -25], [10.4, -17.4], [3, -17]], col, '#2e1d0f', .6);
  L(g, [[3, -23.2, 10.8, -22.2], [3, -20.2, 10.6, -19.8]], gShade(col, -.45), 1.3);
};
/* 2 Rzymianie – kamienna wieża z orłem */
TOWER[2] = function(g, col){
  P(g, [[-7.5, 9], [-7.5, -11], [7.5, -11], [7.5, 9]], gLin(g, -7.5, 0, 7.5, 0, '#efe5cb', '#b9ab88'));
  L(g, [[-7.5, -6, 7.5, -6], [-7.5, -1, 7.5, -1], [-7.5, 4, 7.5, 4], [-2, -11, -2, -6], [3, -6, 3, -1], [-3, -1, -3, 4]], 'rgba(90,75,45,.35)', .7);
  g.fillStyle = col; g.fillRect(-7.5, -11, 15, 2.4);
  [[-3.6, -5.5], [3.6, -5.5]].forEach(function(w){ P(g, [[w[0] - 1.6, w[1] + 4], [w[0] - 1.6, w[1]], [w[0] + 1.6, w[1]], [w[0] + 1.6, w[1] + 4]], '#2d2418'); g.fillStyle = '#2d2418'; g.beginPath(); g.arc(w[0], w[1], 1.6, Math.PI, 0); g.fill(); });
  P(g, [[-3, 9], [-3, 3], [3, 3], [3, 9]], '#3a2a1a'); g.fillStyle = '#3a2a1a'; g.beginPath(); g.arc(0, 3, 3, Math.PI, 0); g.fill();
  g.fillStyle = '#9b948a'; g.fillRect(-9, 7, 18, 2.6);
  P(g, [[-10, -11], [0, -20], [10, -11]], gLin(g, 0, -20, 0, -11, '#d9673a', '#a8421f'), '#6f2a12', 1);
  L(g, [[-6, -14.5, 6, -14.5]], 'rgba(100,40,15,.35)', .8);
  L(g, [[0, -20, 0, -27]], '#5a4a30', 1);
  P(g, [[-3.6, -27], [0, -29], [3.6, -27], [2.4, -25], [0, -26], [-2.4, -25]], '#e8c35a');
  P(g, [[-4.6, -24.6], [-4.6, -19.4], [-1.6, -19.4], [-1.6, -24.6]], col);
};
/* 3 Mongołowie – wieża na palach z jurtą i buńczukiem */
TOWER[3] = function(g, col){
  L(g, [[-8, -3, -9, 9], [8, -3, 9, 9], [-3, -3, -3, 9], [3, -3, 3, 9], [-8, 3, 8, 3]], '#5a3a20', 1.6);
  L(g, [[-8, 3, 8, 9], [8, 3, -8, 9]], 'rgba(60,35,15,.55)', 1);
  P(g, [[-10, -3], [10, -3], [10, -6], [-10, -6]], '#7a5232', '#3d2614', .8);
  P(g, [[-5.5, -6], [-5.5, -12.5], [5.5, -12.5], [5.5, -6]], gLin(g, -5.5, 0, 5.5, 0, '#f6f1e2', '#cfc6ae'));
  g.fillStyle = col; g.fillRect(-5.5, -12.5, 11, 2);
  P(g, [[-7, -12], [0, -21], [7, -12]], gLin(g, 0, -21, 0, -12, '#fffaf0', '#d8cfb6'), '#8a8068', .9);
  L(g, [[0, -21, -3.4, -12.4], [0, -21, 3.4, -12.4]], 'rgba(110,90,60,.4)', .7);
  P(g, [[-1.8, -6], [-1.8, -9.6], [1.8, -9.6], [1.8, -6]], '#8b2f1f');
  L(g, [[13, 9, 13, -23]], '#3d3226', 1.2);
  C(g, 13, -24.4, 2.2, '#1b1b1b'); C(g, 13, -24.4, 1, col);
  L(g, [[10.8, -24, 10.2, -17], [12, -22.8, 11.8, -15.5], [14, -22.8, 14.2, -15.5], [15.2, -24, 15.8, -17]], '#1b1b1b', 1);
  L(g, [[10.2, -20, 15.8, -20]], col, 1.1);
};
/* 4 Egipcjanie – pylon z obeliskiem */
TOWER[4] = function(g, col){
  P(g, [[-9, 9], [-6.5, -13], [6.5, -13], [9, 9]], gLin(g, -9, 0, 9, 0, '#f0dba5', '#bf9f5c'), '#8a6c32', .8);
  P(g, [[-7.4, -13], [-7, -16], [7, -16], [7.4, -13]], '#e6cf94', '#8a6c32', .8);
  g.fillStyle = col; g.fillRect(-6.8, -15.2, 13.6, 1.6);
  g.fillStyle = '#d6b050'; g.fillRect(-6.8, -13.6, 13.6, .8);
  L(g, [[-8, -3, 8, -3], [-8.6, 3, 8.6, 3]], 'rgba(100,75,30,.35)', .7);
  P(g, [[-2.6, 9], [-2.6, 2.4], [2.6, 2.4], [2.6, 9]], '#2f2314');
  C(g, 0, -7.5, 2.6, '#e8c35a'); L(g, [[-2.6, -7.5, -7, -9.5], [2.6, -7.5, 7, -9.5], [-2.6, -7.5, -6.4, -5.6], [2.6, -7.5, 6.4, -5.6]], col, 1.3);
  L(g, [[-5, -11.5, -2, -11.5], [2, -11.5, 5, -11.5]], 'rgba(100,75,30,.5)', .8);
  /* obelisk */
  P(g, [[10, 9], [10.8, -17], [13.2, -17], [14, 9]], gLin(g, 10, 0, 14, 0, '#f0dba5', '#b89655'), '#8a6c32', .6);
  P(g, [[10.8, -17], [12, -24], [13.2, -17]], '#f2c94c', '#a8801c', .6);
  L(g, [[12, -14, 12, -12], [12, -9, 12, -6.5], [12, -3, 12, -1]], 'rgba(110,80,30,.55)', .9);
};
/* 5 Inkowie – schodkowa wieża */
TOWER[5] = function(g, col){
  P(g, [[-10, 9], [-8.4, 2], [8.4, 2], [10, 9]], gLin(g, -10, 2, 10, 9, '#c8bea8', '#8f846d'), '#5e5542', .8);
  P(g, [[-7.6, 2], [-6.4, -5], [6.4, -5], [7.6, 2]], gLin(g, -8, -5, 8, 2, '#d0c7b2', '#9a8f78'), '#5e5542', .8);
  P(g, [[-5.2, -5], [-4.2, -12], [4.2, -12], [5.2, -5]], gLin(g, -5, -12, 5, -5, '#d8cfba', '#a39882'), '#5e5542', .8);
  L(g, [[-9, 5.6, 9, 5.6], [-7, -1.4, 7, -1.4], [-4.8, -8.6, 4.8, -8.6], [-4, 2, -4, 9], [4, 2, 4, 9], [0, -5, 0, 2], [-3, -5, -3, 2], [3, -5, 3, 2]], 'rgba(60,50,35,.4)', .7);
  P(g, [[-3.2, 9], [-2.2, 3.6], [2.2, 3.6], [3.2, 9]], '#2f2418');
  g.fillStyle = col; g.fillRect(-7.6, -.6, 15.2, 1.8);
  L(g, [[-7.6, .3, -5.6, -.6, -3.6, .3, -1.6, -.6, .4, .3, 2.4, -.6, 4.4, .3, 6.4, -.6]], gShade(col, -.45), .8);
  P(g, [[-1.6, -8], [-1.2, -10.8], [1.2, -10.8], [1.6, -8]], '#2f2418');
  P(g, [[-6, -12], [0, -19], [6, -12]], gLin(g, 0, -19, 0, -12, '#d6b862', '#a88434'), '#6b5018', .9);
  L(g, [[0, -19, 0, -26]], '#3d3226', 1);
  P(g, [[0, -26], [7.5, -24.6], [0, -21]], col);
  L(g, [[0, -23.4, 7, -23.8]], '#f3e6b6', 1);
};

window.IMP_SK = {HOUSE: HOUSE, TOWER: TOWER};
/* ---------- wywołania ---------- */
function nat(col){
  var c = String(col).toLowerCase();
  for (var i = 0; i < N.length; i++) if (String(N[i].c).toLowerCase() === c) return i;
  return -1;
}
window.gfxHouse = function(g, x, y, col, up){
  var n = nat(col); if (n < 0 || !HOUSE[n]) return oH.apply(this, arguments);
  g.save(); g.translate(x, y + 1); var s = up ? 1.14 : 1; g.scale(s, s);
  gEll(g, 0, 8, 14, 4.2, 'rgba(0,0,0,.32)');
  gEll(g, 0, 7.5, 12.5, 3.6, 'rgba(150,120,70,.4)');
  HOUSE[n](g, col, up);
  if (up){ /* ulepszony: złota obwódka u podstawy i gwiazdka */
    g.strokeStyle = '#e8c35a'; g.lineWidth = 1.3; g.beginPath(); g.ellipse(0, 8, 14.5, 4.4, 0, 0, 7); g.stroke();
    g.beginPath(); for (var k = 0; k < 10; k++){ var a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? 2 : 4.6; g[k ? 'lineTo' : 'moveTo'](-12 + rr * Math.cos(a), -9 + rr * Math.sin(a)); } g.closePath();
    g.fillStyle = '#ffd95a'; g.fill(); g.strokeStyle = 'rgba(70,40,0,.85)'; g.lineWidth = .8; g.stroke();
  }
  g.restore();
};
window.gfxTower = function(g, x, y, col){
  var n = nat(col); if (n < 0 || !TOWER[n]) return oT.apply(this, arguments);
  g.save(); g.translate(x, y + 1);
  gEll(g, 0, 9, 12, 3.6, 'rgba(0,0,0,.35)');
  TOWER[n](g, col);
  g.restore();
};
})();
;
/* >>>>>>>>>> imperia-skins-city.js <<<<<<<<<< */
/* ==========================================================
   Imperia – indywidualne wyglądy miast / zamków dla każdej nacji
   Polanie: ceglany zamek gotycki ze schodkowym szczytem
   Wikingowie: drewniana twierdza z palisadą, długim domem i tarczami
   Rzymianie: miasto z arkadami, wieżami i świątynią z kolumnami
   Mongołowie: obóz jurt z wielką jurtą-pałacem i buńczukami
   Egipcjanie: pylon z obeliskami, piramida i palmy
   Inkowie: kamienne tarasy ze świątynią ze strzechą
   Poziom 2: złota obwódka u podstawy, poziom 3: dodatkowe flagi.
   Nację poznajemy po kolorze (N[i].c). Szare / nieznane = stary zamek. Wczytaj po imperia-skins.js.
   ========================================================== */
(function(){
'use strict';
if (typeof window.gfxCastle !== 'function') return;
var oC = window.gfxCastle;

function P(g, pts, fill, stroke, lw){
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (var i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath();
  if (fill){ g.fillStyle = fill; g.fill(); }
  if (stroke){ g.strokeStyle = stroke; g.lineWidth = lw || 1; g.stroke(); }
}
function L(g, segs, stroke, lw){
  g.strokeStyle = stroke; g.lineWidth = lw || 1; g.beginPath();
  segs.forEach(function(s){ g.moveTo(s[0], s[1]); g.lineTo(s[2], s[3]); });
  g.stroke();
}
function C(g, x, y, r, fill){ g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
function arch(g, x, yb, hw, h, fill){          /* łuk: podstawa na yb, połowa szerokości hw, wysokość h */
  g.fillStyle = fill; g.beginPath(); g.moveTo(x - hw, yb); g.lineTo(x - hw, yb - h + hw); g.arc(x, yb - h + hw, hw, Math.PI, 0); g.lineTo(x + hw, yb); g.closePath(); g.fill();
}
function cone(g, tx, yb, hw, top, lit, dk){
  P(g, [[tx - hw, yb], [tx, top], [tx, yb]], lit); P(g, [[tx + hw, yb], [tx, top], [tx, yb]], dk);
}

var CASTLE = [];

/* 0 Polanie – ceglany zamek gotycki */
CASTLE[0] = function(g, col){
  var i, brick = function(x0, y0, w, h){ g.fillStyle = gLin(g, x0, y0, x0 + w, y0 + h, '#c8654a', '#8f3f2a'); g.fillRect(x0, y0, w, h); g.strokeStyle = 'rgba(255,225,200,.22)'; g.lineWidth = .6; g.beginPath(); for (var j = 1; j * 3 < h; j++){ g.moveTo(x0, y0 + j * 3); g.lineTo(x0 + w, y0 + j * 3); } g.stroke(); };
  brick(-17, -2, 34, 12);
  g.fillStyle = '#a84a32'; for (i = 0; i < 7; i++) g.fillRect(-17 + i * 5.2, -5, 3.2, 3.4);
  g.fillStyle = col; g.fillRect(-17, 7.4, 34, 2.4);
  [-14.5, 14.5].forEach(function(tx){
    brick(tx - 5, -11, 10, 21);
    g.fillStyle = '#e8dcc0'; g.fillRect(tx - 6, -12.6, 12, 2);
    arch(g, tx, -4, 1.1, 5, '#2d2018');
    cone(g, tx, -12.6, 7, -27, '#3f7a66', '#245043');
  });
  brick(-8, -16, 16, 26);
  P(g, [[-8, -16], [-8, -19], [-6, -19], [-6, -22], [-4, -22], [-4, -25], [-2, -25], [-2, -28], [2, -28], [2, -25], [4, -25], [4, -22], [6, -22], [6, -19], [8, -19], [8, -16]], gLin(g, -8, -28, 8, -16, '#c8654a', '#8f3f2a'));
  [-4, 4].forEach(function(wx){ arch(g, wx, -7, 1.7, 8, '#f1e6c8'); arch(g, wx, -7, .9, 6.6, '#2d2018'); });
  L(g, [[0, -28, 0, -36]], '#3d3226', 1); P(g, [[0, -36], [9, -33.5], [0, -31]], col);
  var gt = g.createLinearGradient(0, 2, 0, 10); gt.addColorStop(0, '#4a3220'); gt.addColorStop(1, '#2a1a10');
  arch(g, 0, 10, 3.6, 9.5, gt); L(g, [[-1.8, 2.5, -1.8, 10], [0, 2.5, 0, 10], [1.8, 2.5, 1.8, 10]], 'rgba(220,200,150,.5)', .7);
  return [[-14.5, -27], [14.5, -27]];
};

/* 1 Wikingowie – twierdza z palisadą */
CASTLE[1] = function(g, col){
  var i;
  /* długi dom za palisadą */
  P(g, [[-10, -8], [10, -8], [10, 4], [-10, 4]], gLin(g, 0, -8, 0, 4, '#7a5634', '#53371f'));
  P(g, [[-13.5, -7], [-8, -17], [8, -17], [13.5, -7]], gLin(g, 0, -17, 0, -7, '#79a548', '#4d7a2c'), '#34531d', 1);
  L(g, [[-10, -10.5, 10, -10.5], [-8, -14, 8, -14]], 'rgba(30,60,10,.45)', .8);
  [-1, 1].forEach(function(s){ g.strokeStyle = '#3b2515'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(s * 8, -17); g.quadraticCurveTo(s * 11.6, -21, s * 9.8, -24); g.stroke(); P(g, [[s * 9.8, -24], [s * 12.6, -23.6], [s * 9.8, -22.4]], '#3b2515'); });
  L(g, [[0, -17, 0, -30]], '#3d2a18', 1.1); P(g, [[0, -30], [8, -29], [7.4, -22.4], [0, -22]], col, '#2e1d0f', .6); L(g, [[0, -27.2, 7.8, -26.4], [0, -24.4, 7.6, -24]], gShade(col, -.45), 1.3);
  /* palisada */
  for (i = 0; i < 9; i++){ var px = -17 + i * 4.25; P(g, [[px - 2, 10.5], [px - 2, -1], [px, -4.5], [px + 2, -1], [px + 2, 10.5]], i % 2 ? '#8c6038' : '#a0704a', '#3d2614', .6); }
  [-11.6, -3.6, 4.4, 12.4].forEach(function(sx, k){ if (Math.abs(sx) < 5) return; C(g, sx, 4.4, 2.5, k % 2 ? '#e8e0c8' : col); C(g, sx, 4.4, 1, '#a8a090'); });
  /* wieże */
  [-14.5, 14.5].forEach(function(tx){
    P(g, [[tx - 4.5, 10.5], [tx - 4.5, -9], [tx + 4.5, -9], [tx + 4.5, 10.5]], gLin(g, tx - 5, 0, tx + 5, 0, '#6c4a2c', '#46301c'), '#2e1d0f', .8);
    L(g, [[tx - 1.5, -9, tx - 1.5, 10.5], [tx + 1.5, -9, tx + 1.5, 10.5]], 'rgba(10,5,0,.35)', .7);
    cone(g, tx, -9, 6.4, -23, '#6b4a2a', '#3d2a18');
    C(g, tx, -4, 2.2, col); C(g, tx, -4, .9, '#f0e0b0');
  });
  P(g, [[-3.8, 10.5], [-3.8, 3], [3.8, 3], [3.8, 10.5]], '#2a190c', '#e8c35a', .6); L(g, [[0, 3, 0, 10.5]], '#5a3a20', .8);
  return [[-14.5, -23], [14.5, -23]];
};

/* 2 Rzymianie – miasto z arkadami i świątynią */
CASTLE[2] = function(g, col){
  var i;
  P(g, [[-17, -2], [17, -2], [17, 10], [-17, 10]], gLin(g, -17, 0, 17, 0, '#f1e6c8', '#c9b98d'));
  g.fillStyle = '#e3d6b0'; for (i = 0; i < 7; i++) g.fillRect(-17 + i * 5.2, -5, 3.2, 3.4);
  g.fillStyle = col; g.fillRect(-17, -2, 34, 1.8);
  [-13.4, -10.2, 10.2, 13.4].forEach(function(ax){ arch(g, ax, 10, 1.4, 6, 'rgba(70,55,35,.6)'); });
  [-14.5, 14.5].forEach(function(tx){
    P(g, [[tx - 5, 10], [tx - 5, -12], [tx + 5, -12], [tx + 5, 10]], gLin(g, tx - 5, 0, tx + 5, 0, '#f4ead0', '#b9ab88'));
    L(g, [[tx - 5, -6, tx + 5, -6], [tx - 5, 0, tx + 5, 0]], 'rgba(90,75,45,.3)', .7);
    arch(g, tx, -2, 1.5, 5.5, '#2d2418');
    g.fillStyle = col; g.fillRect(tx - 5, -12, 10, 2);
    cone(g, tx, -12, 6.8, -22, '#d9673a', '#a8421f');
  });
  /* świątynia */
  g.fillStyle = '#9b948a'; g.fillRect(-11, 8.4, 22, 1.8);
  P(g, [[-10, 8.4], [-10, -13], [10, -13], [10, 8.4]], '#efe2c2');
  g.fillStyle = '#fbf7ea'; [-8.4, -5.4, 5.4, 8.4].forEach(function(cx_){ g.fillRect(cx_ - 1, -12, 2, 20.4); g.fillRect(cx_ - 1.6, -13, 3.2, 1.2); g.fillRect(cx_ - 1.6, 7.4, 3.2, 1.2); });
  g.fillStyle = '#fbf7ea'; g.fillRect(-11, -15.6, 22, 2.6);
  P(g, [[-12, -15.6], [0, -25], [12, -15.6]], gLin(g, 0, -25, 0, -15, '#efe2c2', '#d9c9a0'), '#a8421f', 1.1);
  C(g, 0, -19.4, 1.8, '#e8c35a'); L(g, [[-1.4, -19.4, -4.8, -17.6], [1.4, -19.4, 4.8, -17.6]], col, 1.2);
  var gt = g.createLinearGradient(0, 2, 0, 10); gt.addColorStop(0, '#4a3220'); gt.addColorStop(1, '#2a1a10');
  arch(g, 0, 8.4, 3.2, 10, gt);
  L(g, [[0, -25, 0, -33]], '#5a4a30', 1); P(g, [[-3.6, -33], [0, -35.2], [3.6, -33], [2.4, -31], [0, -32], [-2.4, -31]], '#e8c35a'); P(g, [[-4.8, -30.6], [-4.8, -25.6], [-1.8, -25.6], [-1.8, -30.6]], col);
  return [[-14.5, -22], [14.5, -22]];
};

/* 3 Mongołowie – obóz jurt */
CASTLE[3] = function(g, col){
  var yurt = function(x, y, s){
    g.save(); g.translate(x, y); g.scale(s, s);
    P(g, [[-8, -6], [8, -6], [8, 3], [-8, 3]], gLin(g, -8, 0, 8, 0, '#f6f1e2', '#cfc6ae'));
    L(g, [[-8, -3, -3, 3], [-3, -3, 2, 3], [2, -3, 7, 3], [-6, 3, -1, -3], [-1, 3, 4, -3]], 'rgba(110,90,60,.3)', .7);
    g.fillStyle = col; g.fillRect(-8, -6, 16, 2);
    P(g, [[-9.5, -5.6], [0, -15], [9.5, -5.6]], gLin(g, 0, -15, 0, -5, '#fffaf0', '#dad2bb'), '#8a8068', .9);
    P(g, [[-2, 3], [-2, -1.4], [2, -1.4], [2, 3]], '#8b2f1f');
    g.restore();
  };
  g.fillStyle = 'rgba(200,170,100,.35)'; g.beginPath(); g.ellipse(0, 7, 19, 4.6, 0, 0, 7); g.fill();
  yurt(-15, -1, .62); yurt(15, -1, .62);
  yurt(-13, 7, .8); yurt(13, 7, .8);
  /* wielka jurta-pałac */
  P(g, [[-9.5, -5], [9.5, -5], [9.5, 8.5], [-9.5, 8.5]], gLin(g, -9.5, 0, 9.5, 0, '#faf5e6', '#cdc3aa'));
  L(g, [[-9.5, -1, -2.5, 8.5], [-2.5, -1, 4.5, 8.5], [4.5, -1, 9.5, 5], [-7, 8.5, 0, -1], [0, 8.5, 7, -1]], 'rgba(110,90,60,.3)', .8);
  g.fillStyle = col; g.fillRect(-9.5, -5, 19, 3); L(g, [[-9.5, -3.5, 9.5, -3.5]], '#e8c35a', .9);
  P(g, [[-12, -4.6], [-5.5, -15], [0, -18.5], [5.5, -15], [12, -4.6]], gLin(g, 0, -18.5, 0, -4, '#fffaf0', '#d8cfb6'), '#8a8068', 1);
  L(g, [[0, -18.5, -7, -5], [0, -18.5, 0, -5], [0, -18.5, 7, -5]], 'rgba(110,90,60,.4)', .8);
  g.fillStyle = col; g.beginPath(); g.moveTo(-11.4, -6.4); g.lineTo(11.4, -6.4); g.lineTo(12, -4.6); g.lineTo(-12, -4.6); g.fill();
  L(g, [[0, -18.5, 0, -23]], '#e8c35a', 1.2); P(g, [[-1.6, -21], [0, -25], [1.6, -21]], '#f2c94c');
  var gt = g.createLinearGradient(0, 0, 0, 8.5); gt.addColorStop(0, '#9b3a26'); gt.addColorStop(1, '#5a1d12');
  arch(g, 0, 8.5, 3.2, 9, gt); L(g, [[0, -.5, 0, 8.5]], '#e8c35a', .8);
  /* buńczuki */
  [-19, 19].forEach(function(tx){
    L(g, [[tx, 9, tx, -17]], '#3d3226', 1.2); C(g, tx, -18.4, 2.1, '#1b1b1b'); C(g, tx, -18.4, .9, col);
    L(g, [[tx - 2.2, -18, tx - 2.8, -11], [tx - .6, -16.8, tx - .8, -10], [tx + 1, -16.8, tx + 1.2, -10], [tx + 2.4, -18, tx + 3, -11]], '#1b1b1b', .9);
  });
  return [[0, -25]];
};

/* 4 Egipcjanie – pylon, obeliski, piramida */
CASTLE[4] = function(g, col){
  var i;
  P(g, [[-13, -1], [0, -26], [13, -1]], gLin(g, -13, -26, 13, 0, '#f2dea8', '#cdae6c'));
  P(g, [[0, -26], [13, -1], [0, -1]], 'rgba(120,85,30,.35)');
  L(g, [[-9, -9, 9, -9], [-5.6, -16, 5.6, -16], [-11, -4, 11, -4]], 'rgba(100,75,30,.3)', .7);
  P(g, [[-2.4, -21.6], [0, -26], [2.4, -21.6]], '#f2c94c');
  P(g, [[-19, 10], [-17, -1], [17, -1], [19, 10]], gLin(g, -19, 0, 19, 0, '#f0dba5', '#bf9f5c'), '#8a6c32', .8);
  P(g, [[-17.4, -1], [-17.2, -3.4], [17.2, -3.4], [17.4, -1]], '#e6cf94', '#8a6c32', .7); g.fillStyle = col; g.fillRect(-17.2, -2.8, 34.4, 1.6);
  L(g, [[-18, 3.6, 18, 3.6]], 'rgba(100,75,30,.3)', .7);
  /* pylon */
  [[-1, -9, -2.6], [1, 2.6, 9]].forEach(function(p){
    var a = p[1], b = p[2]; P(g, [[a * (a < 0 ? 1.04 : .96), 10], [a, -12], [b, -12], [b * (b < 0 ? .96 : 1.04), 10]], gLin(g, a, 0, b, 0, '#f4e2b0', '#c3a363'), '#8a6c32', .8);
  });
  P(g, [[-9.6, -12], [-9.4, -14.6], [9.4, -14.6], [9.6, -12]], '#e6cf94', '#8a6c32', .8); g.fillStyle = col; g.fillRect(-9.4, -14, 18.8, 1.5);
  P(g, [[-2.6, -12], [2.6, -12], [2.6, 3], [-2.6, 3]], '#ecd49a'); C(g, 0, -8, 2.3, '#f2c94c'); L(g, [[-2.3, -8, -4.6, -9.4], [2.3, -8, 4.6, -9.4]], col, 1.2);
  P(g, [[-2.8, 10], [-2.8, 3], [2.8, 3], [2.8, 10]], '#2f2314');
  /* obeliski */
  [-12.5, 12.5].forEach(function(ox){
    P(g, [[ox - 1.6, -1], [ox - 1.2, -18], [ox + 1.2, -18], [ox + 1.6, -1]], gLin(g, ox - 1.6, 0, ox + 1.6, 0, '#f4e2b0', '#b89655'), '#8a6c32', .5);
    P(g, [[ox - 1.2, -18], [ox, -23.4], [ox + 1.2, -18]], '#f2c94c', '#a8801c', .5);
  });
  /* palmy */
  [-20, 20].forEach(function(px, k){
    var s = k ? 1 : -1;
    g.strokeStyle = '#7a5a30'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(px, 10); g.quadraticCurveTo(px + s * 1, -1, px + s * 1.2, -9); g.stroke();
    g.strokeStyle = '#3f8a3c'; g.lineWidth = 1.4; g.beginPath();
    [[-6, -2], [-3.4, -6], [4.6, -5.6], [6.4, -1.4], [0, -8]].forEach(function(f){ g.moveTo(px + s * 1.2, -9); g.quadraticCurveTo(px + s * 1.2 + f[0] * .7, -9 + f[1] - 3, px + s * 1.2 + f[0], -9 + f[1] + 3); }); g.stroke();
  });
  return [[-12.5, -23.4], [12.5, -23.4]];
};

/* 5 Inkowie – tarasy kamienne i świątynia */
CASTLE[5] = function(g, col){
  var i, stone = function(pts, a, b){ P(g, pts, gLin(g, pts[0][0], pts[1][1], pts[3][0], pts[0][1], a, b), '#5e5542', .8); };
  stone([[-19, 10], [-17, 3], [17, 3], [19, 10]], '#cdc3ad', '#8f846d');
  g.fillStyle = '#7aa650'; g.fillRect(-17, 2.4, 34, 1.4);
  stone([[-15, 3], [-13.4, -3.4], [13.4, -3.4], [15, 3]], '#d3cab5', '#968b74');
  g.fillStyle = '#7aa650'; g.fillRect(-13.4, -4, 26.8, 1.3);
  stone([[-10, -3.4], [-8.6, -10], [8.6, -10], [10, -3.4]], '#d9d0bb', '#a0957e');
  L(g, [[-18, 6.6, 18, 6.6], [-14, 0, 14, 0], [-9.4, -6.8, 9.4, -6.8], [-12, 3.6, -12.4, 10], [-6, 3.6, -6.4, 10], [6, 3.6, 6.4, 10], [12, 3.6, 12.4, 10], [-9, -3.4, -9.4, 3], [-3, -3.4, -3, 3], [3, -3.4, 3, 3], [9, -3.4, 9.4, 3]], 'rgba(60,50,35,.38)', .7);
  g.fillStyle = col; g.fillRect(-13.4, -1.4, 26.8, 1.9);
  L(g, [[-13.4, -.4, -11.4, -1.4, -9.4, -.4, -7.4, -1.4, -5.4, -.4, -3.4, -1.4, -1.4, -.4, .6, -1.4, 2.6, -.4, 4.6, -1.4, 6.6, -.4, 8.6, -1.4, 10.6, -.4, 12.6, -1.4]], gShade(col, -.45), .8);
  P(g, [[-4.4, 10], [-3.2, 3.8], [3.2, 3.8], [4.4, 10]], '#2f2418');
  [-9, 9].forEach(function(nx){ P(g, [[nx - 1.4, 1.4], [nx - .9, -1], [nx + .9, -1], [nx + 1.4, 1.4]], '#2f2418'); });
  P(g, [[-5.4, -10], [-5.4, -17], [5.4, -17], [5.4, -10]], gLin(g, -5, -17, 5, -10, '#dcd3be', '#a89d86'), '#5e5542', .7);
  P(g, [[-1.8, -10], [-1.3, -14.4], [1.3, -14.4], [1.8, -10]], '#2f2418');
  P(g, [[-8, -16.6], [0, -27], [8, -16.6]], gLin(g, 0, -27, 0, -16, '#d6b862', '#a88434'), '#6b5018', 1);
  for (i = 0; i < 4; i++) L(g, [[-6.6 + i * 1.9, -18.8 - i * 2.4, 6.6 - i * 1.9, -18.8 - i * 2.4]], 'rgba(90,60,20,.4)', .8);
  C(g, 0, -29, 2.2, '#f2c94c'); L(g, [[-3.6, -29, -2.4, -29], [2.4, -29, 3.6, -29], [0, -32.4, 0, -31.2]], '#f2c94c', 1);
  return [[-13, -4], [13, -4]];
};

(window.IMP_SK = window.IMP_SK || {}).CASTLE = CASTLE;
function nat(col){
  var c = String(col).toLowerCase();
  for (var i = 0; i < N.length; i++) if (String(N[i].c).toLowerCase() === c) return i;
  return -1;
}
window.gfxCastle = function(g, x, y, col, lv, sel){
  var n = nat(col); if (n < 0 || !CASTLE[n]) return oC.apply(this, arguments);
  lv = lv || 1;
  g.save(); g.translate(x, y + 2); g.scale(.86, .86);
  gEll(g, 0, 10, 21, 5.8, 'rgba(0,0,0,.38)');
  gEll(g, 0, 9.5, 19, 4.4, 'rgba(140,115,75,.5)');
  var tips = CASTLE[n](g, col, lv) || [];
  if (lv >= 3) tips.forEach(function(t){
    L(g, [[t[0], t[1], t[0], t[1] - 7]], '#4a3a2a', .9);
    P(g, [[t[0], t[1] - 7], [t[0] + 5, t[1] - 5.6], [t[0], t[1] - 4.2]], col);
  });
  if (sel){ g.strokeStyle = '#fff'; g.lineWidth = 2.6; gHexPath(g, (R - 1) / .86); g.stroke(); }
  g.restore();
};
})();
;
/* >>>>>>>>>> imperia-skins-village.js <<<<<<<<<< */
/* ==========================================================
   Imperia – widok pola (powiększenie): wsie i miasta każdej nacji, osobno dla każdego poziomu
   Poziom 1 = WIEŚ (domki, zagrody, dwór), poziom 2 = MIASTO z murami, poziom 3 = większe, bogatsze mury i flagi.
   Nadpisuje grafikę struktur: domek, zabudowa, dwór, zagroda, mur, brama, wieża, cytadela, palisada.
   Nację i poziom bierze z pola, które jest otwarte (FZ). Pola bez właściciela mają stary wygląd.
   Wczytaj po imperia-skins.js i imperia-skins-city.js.
   ========================================================== */
(function(){
'use strict';
if (typeof window.subArt !== 'function' || !window.IMP_SK || !IMP_SK.CASTLE) return;
var oSub = window.subArt, HOUSE = IMP_SK.HOUSE, TOWER = IMP_SK.TOWER, CASTLE = IMP_SK.CASTLE;

function P(g, pts, fill, stroke, lw){
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (var i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath();
  if (fill){ g.fillStyle = fill; g.fill(); }
  if (stroke){ g.strokeStyle = stroke; g.lineWidth = lw || 1; g.stroke(); }
}
function L(g, segs, stroke, lw){
  g.strokeStyle = stroke; g.lineWidth = lw || 1; g.beginPath();
  segs.forEach(function(s){ g.moveTo(s[0], s[1]); g.lineTo(s[2], s[3]); });
  g.stroke();
}
function C(g, x, y, r, fill){ g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
function E(g, x, y, rx, ry, fill){ g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); }
function arch(g, x, yb, hw, h, fill){ g.fillStyle = fill; g.beginPath(); g.moveTo(x - hw, yb); g.lineTo(x - hw, yb - h + hw); g.arc(x, yb - h + hw, hw, Math.PI, 0); g.lineTo(x + hw, yb); g.closePath(); g.fill(); }
function shadow(g, rx){ E(g, 0, 9, rx || 13, 3, 'rgba(0,0,0,.28)'); }
function merl(g, x0, x1, y0, fill){ g.fillStyle = fill; for (var mx = x0; mx < x1; mx += 5) g.fillRect(mx, y0, 3, 3); }
function tuft(g, x, yTop, col){
  L(g, [[x, 9, x, yTop]], '#3d3226', 1.2); C(g, x, yTop - 1.4, 2.1, '#1b1b1b'); C(g, x, yTop - 1.4, .9, col);
  L(g, [[x - 2.2, yTop - 1, x - 2.8, yTop + 6], [x - .6, yTop + .2, x - .8, yTop + 7], [x + 1, yTop + .2, x + 1.2, yTop + 7], [x + 2.4, yTop - 1, x + 3, yTop + 6]], '#1b1b1b', .9);
}
function pennant(g, x, y, col){ L(g, [[x, y, x, y - 7]], '#3d3226', .9); P(g, [[x, y - 7], [x + 5, y - 5.6], [x, y - 4.2]], col); }

/* ---------- budynki ---------- */
function house(g, n, col, tier, sc, ox, oy){
  g.save(); g.translate(ox || 0, oy || 0); g.scale(sc, sc);
  E(g, 0, 8, 13, 3.4, 'rgba(0,0,0,.28)');
  HOUSE[n](g, col, tier > 1);
  if (tier >= 2){ g.strokeStyle = 'rgba(210,210,210,.5)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(7, -17); g.quadraticCurveTo(4, -21, 8, -25); g.stroke(); }
  if (tier >= 3) pennant(g, -12, 3, col);
  g.restore();
}

/* ---------- mury ---------- */
var WALL = [];
WALL[0] = function(g, col, t){
  g.fillStyle = gLin(g, -13, -3, 13, 9, '#c8654a', '#8f3f2a'); g.fillRect(-13, -3, 26, 12);
  L(g, [[-13, 1, 13, 1], [-13, 4, 13, 4], [-13, 7, 13, 7]], 'rgba(255,225,200,.22)', .7);
  merl(g, -13, 13, -6, '#a84a32'); if (t >= 3){ g.fillStyle = col; g.fillRect(-13, 6, 26, 2.4); L(g, [[-13, -3, 13, -3]], '#e8c35a', 1.2); }
};
WALL[1] = function(g, col, t){
  var k; if (t >= 3){ g.fillStyle = '#8f969b'; g.fillRect(-13, 4, 26, 5); L(g, [[-13, 6.5, 13, 6.5]], 'rgba(30,35,40,.4)', .7); }
  for (k = -11.5; k <= 11.5; k += 3.4){ P(g, [[k - 1.7, 9], [k - 1.7, -3], [k, -7], [k + 1.7, -3], [k + 1.7, 9]], (Math.round(k / 3.4) % 2) ? '#8c6038' : '#a0704a', '#3d2614', .6); }
  if (t >= 3) [-8, 0, 8].forEach(function(sx){ C(g, sx, 1, 2.3, col); C(g, sx, 1, .9, '#f0e0b0'); });
};
WALL[2] = function(g, col, t){
  g.fillStyle = gLin(g, -13, -3, 13, 9, '#f1e6c8', '#c9b98d'); g.fillRect(-13, -3, 26, 12);
  [-9, -3, 3, 9].forEach(function(ax){ arch(g, ax, 9, 1.8, 7, 'rgba(70,55,35,.55)'); });
  merl(g, -13, 13, -6, '#e3d6b0'); g.fillStyle = col; g.fillRect(-13, -3, 26, t >= 3 ? 2.6 : 1.4); if (t >= 3) L(g, [[-13, -.4, 13, -.4]], '#e8c35a', 1);
};
WALL[3] = function(g, col, t){
  P(g, [[-14, 9], [-11, -1], [11, -1], [14, 9]], gLin(g, 0, -1, 0, 9, '#b4966a', '#86683e'), '#5a4426', .8);
  L(g, [[-12, 3, 12, 3], [-13, 6, 13, 6]], 'rgba(60,40,15,.3)', .8);
  var k; for (k = -9; k <= 9; k += 4.5) P(g, [[k - 1, -1], [k, -7], [k + 1, -1]], '#6b4a2a', '#3d2614', .5);
  if (t >= 3){ g.fillStyle = col; g.fillRect(-13, 5, 26, 2.2); tuft(g, -9.5, -9, col); tuft(g, 9.5, -9, col); }
};
WALL[4] = function(g, col, t){
  P(g, [[-14, 9], [-12, -3], [12, -3], [14, 9]], gLin(g, -14, 0, 14, 0, '#f0dba5', '#bf9f5c'), '#8a6c32', .8);
  P(g, [[-12.2, -3], [-12, -5.4], [12, -5.4], [12.2, -3]], '#e6cf94', '#8a6c32', .7);
  g.fillStyle = col; g.fillRect(-12, -4.8, 24, t >= 3 ? 2 : 1.2); if (t >= 3) L(g, [[-12, -2.4, 12, -2.4]], '#e8c35a', 1);
  L(g, [[-13, 2, 13, 2], [-13.6, 5.6, 13.6, 5.6]], 'rgba(100,75,30,.3)', .7);
};
WALL[5] = function(g, col, t){
  P(g, [[-14, 9], [-12.4, -3], [12.4, -3], [14, 9]], gLin(g, -14, -3, 14, 9, '#cdc3ad', '#8f846d'), '#5e5542', .8);
  L(g, [[-13.4, 1.6, 13.4, 1.6], [-13.8, 5.4, 13.8, 5.4], [-4, -3, -4.4, 9], [4, -3, 4.4, 9]], 'rgba(60,50,35,.38)', .7);
  [-8.4, 0, 8.4].forEach(function(nx){ P(g, [[nx - 1.6, 5.4], [nx - 1, 1.6], [nx + 1, 1.6], [nx + 1.6, 5.4]], '#2f2418'); });
  if (t >= 3){ g.fillStyle = col; g.fillRect(-12.4, -3, 24.8, 1.8); L(g, [[-12.4, -2, -10.4, -3, -8.4, -2, -6.4, -3, -4.4, -2, -2.4, -3, -.4, -2, 1.6, -3, 3.6, -2, 5.6, -3, 7.6, -2, 9.6, -3, 11.6, -2]], gShade(col, -.45), .7); }
};

/* ---------- bramy ---------- */
var GATE = [];
GATE[0] = function(g, col, t){
  [[-12, -5], [5, 12]].forEach(function(p, i){
    g.fillStyle = gLin(g, p[0], -9, p[1], 9, '#c8654a', '#8f3f2a'); g.fillRect(p[0], -9, 7, 18);
    L(g, [[p[0], -5, p[1], -5], [p[0], -1, p[1], -1], [p[0], 3, p[1], 3]], 'rgba(255,225,200,.2)', .6);
    var cx_ = (p[0] + p[1]) / 2; P(g, [[cx_ - 4.5, -9], [cx_, -22], [cx_ + 4.5, -9]], '#3f7a66'); P(g, [[cx_, -22], [cx_ + 4.5, -9], [cx_, -9]], '#245043');
  });
  arch(g, 0, 9, 5, 12, '#2c2118'); L(g, [[-2.4, -1, -2.4, 9], [0, -1, 0, 9], [2.4, -1, 2.4, 9]], 'rgba(220,200,150,.45)', .7);
  if (t >= 3){ pennant(g, 8.5, -20, col); L(g, [[-5, -3.6, 5, -3.6]], '#e8c35a', 1.2); }
};
GATE[1] = function(g, col, t){
  var k; for (k = -11; k <= 11; k += 3.6) if (Math.abs(k) > 6.5) P(g, [[k - 1.6, 9], [k - 1.6, -2], [k, -5], [k + 1.6, -2], [k + 1.6, 9]], '#8c6038', '#3d2614', .5);
  [-7, 7].forEach(function(px){
    P(g, [[px - 2, 9], [px - 2, -12], [px + 2, -12], [px + 2, 9]], gLin(g, px - 2, 0, px + 2, 0, '#6c4a2c', '#46301c'), '#2e1d0f', .7);
    var s = px < 0 ? -1 : 1; g.strokeStyle = '#2e1d0f'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(px, -12); g.quadraticCurveTo(px + s * 4, -16, px + s * 2.4, -20); g.stroke();
    P(g, [[px + s * 2.4, -20], [px + s * 5.4, -19.4], [px + s * 2.4, -18]], '#2e1d0f');
  });
  P(g, [[-9, -8], [9, -8], [9, -5.2], [-9, -5.2]], '#5a3c22', '#2e1d0f', .6);
  P(g, [[-5, 9], [-5, -4], [5, -4], [5, 9]], '#2a190c'); L(g, [[0, -4, 0, 9]], '#5a3a20', .8);
  C(g, -4.6, -6.6, 1.5, col); C(g, 4.6, -6.6, 1.5, col); if (t >= 3){ L(g, [[0, -8, 0, -17]], '#3d2a18', 1); P(g, [[0, -17], [7, -16], [6.6, -11.4], [0, -11.2]], col, '#2e1d0f', .5); }
};
GATE[2] = function(g, col, t){
  [[-11, -6], [6, 11]].forEach(function(p){ g.fillStyle = gLin(g, p[0], 0, p[1], 0, '#f4ead0', '#c3b48f'); g.fillRect(p[0], -4, 5, 13); L(g, [[p[0], 0, p[1], 0], [p[0], 4, p[1], 4]], 'rgba(90,75,45,.3)', .6); });
  var gt = g.createLinearGradient(0, -2, 0, 9); gt.addColorStop(0, '#4a3220'); gt.addColorStop(1, '#2a1a10'); arch(g, 0, 9, 6, 13, gt);
  g.fillStyle = '#f4ead0'; g.fillRect(-12, -9, 24, 5); g.fillStyle = col; g.fillRect(-12, -9, 24, 1.6); merl(g, -12, 12, -12, '#e3d6b0');
  C(g, 0, -6, 1.6, '#e8c35a'); if (t >= 3){ L(g, [[0, -12, 0, -20]], '#5a4a30', 1); P(g, [[-3.4, -20], [0, -22], [3.4, -20], [2.2, -18], [0, -19], [-2.2, -18]], '#e8c35a'); }
};
GATE[3] = function(g, col, t){
  tuft(g, -10, -14, col); tuft(g, 10, -14, col);
  [-6, 6].forEach(function(px){ L(g, [[px, 9, px, -7]], '#6b4a2a', 2.4); });
  L(g, [[-7.4, -7, 7.4, -7]], '#6b4a2a', 2.4);
  P(g, [[-6, 9], [-6, -6], [6, -6], [6, 9]], '#2c2118');
  P(g, [[-6, -6], [-1, -6], [-3.4, 1]], col); P(g, [[6, -6], [1, -6], [3.4, 1]], gShade(col, -.25));
  if (t >= 3){ L(g, [[-10, -7, 10, -7]], '#e8c35a', .8); }
};
GATE[4] = function(g, col, t){
  [[-12, -4], [4, 12]].forEach(function(p, i){
    var a = p[0], b = p[1]; P(g, [[a + (i ? 0 : -.6), 9], [a + (i ? .6 : 0), -9], [b - (i ? 0 : .6), -9], [b + (i ? .6 : 0), 9]], gLin(g, a, 0, b, 0, '#f4e2b0', '#c3a363'), '#8a6c32', .7);
    L(g, [[a, 0, b, 0]], 'rgba(100,75,30,.3)', .6);
    P(g, [[a - .4, -9], [a, -11], [b, -11], [b + .4, -9]], '#e6cf94', '#8a6c32', .6); g.fillStyle = col; g.fillRect(a, -10.6, b - a, 1.2);
  });
  g.fillStyle = '#ecd49a'; g.fillRect(-4, -9, 8, 3); P(g, [[-4, 9], [-4, -6], [4, -6], [4, 9]], '#2f2314');
  C(g, 0, -8, 1.8, '#f2c94c'); L(g, [[-1.8, -8, -4, -9], [1.8, -8, 4, -9]], col, 1);
  if (t >= 3){ L(g, [[-9, -11, -9, -18], [9, -11, 9, -18]], '#f2c94c', 1.4); P(g, [[-9.8, -18], [-9, -21], [-8.2, -18]], '#f2c94c'); P(g, [[8.2, -18], [9, -21], [9.8, -18]], '#f2c94c'); }
};
GATE[5] = function(g, col, t){
  [[-12, -5], [5, 12]].forEach(function(p, i){
    P(g, [[p[0] - (i ? 0 : .6), 9], [p[0] + (i ? .8 : .4), -7], [p[1] - (i ? .4 : .8), -7], [p[1] + (i ? .6 : 0), 9]], gLin(g, p[0], 0, p[1], 0, '#d3cab5', '#968b74'), '#5e5542', .7);
    L(g, [[p[0], -2, p[1], -2], [p[0], 3, p[1], 3]], 'rgba(60,50,35,.38)', .6);
  });
  P(g, [[-10, -7], [10, -7], [9, -10.4], [-9, -10.4]], '#cfc6b0', '#5e5542', .7);
  g.fillStyle = col; g.fillRect(-9.6, -9.6, 19.2, 1.8);
  P(g, [[-5.2, 9], [-3.8, -5], [3.8, -5], [5.2, 9]], '#2f2418');
  if (t >= 3){ L(g, [[0, -10.4, 0, -18]], '#3d3226', 1); P(g, [[0, -18], [7, -16.6], [0, -13.4]], col); }
};

/* ---------- zagrody ---------- */
var YARD = [];
function fenceRails(g, c){ g.strokeStyle = c; g.lineWidth = 1.4; for (var k = -10; k <= 10; k += 4){ g.beginPath(); g.moveTo(k, 6); g.lineTo(k, -1); g.stroke(); } g.beginPath(); g.moveTo(-10, 1); g.lineTo(10, 1); g.moveTo(-10, 4); g.lineTo(10, 4); g.stroke(); }
YARD[0] = function(g){ E(g, 0, 3, 11, 5.5, '#d9bf66'); fenceRails(g, '#7a5a32'); E(g, -4, 2.4, 3.6, 2.8, '#e0b84a'); P(g, [[-7.4, 2.4], [-4, -3.6], [-.6, 2.4]], '#c9a038'); L(g, [[-6, 1, -2, 1], [-5.4, -1, -2.6, -1]], 'rgba(120,80,10,.5)', .6); };
YARD[1] = function(g, col){ E(g, 0, 3, 11, 5.5, '#b6c47a'); fenceRails(g, '#4f351f'); P(g, [[-4, 6], [-3, 1], [3, 1], [4, 6]], '#6b4a2a', '#2e1d0f', .6); C(g, 6, 2, 2.2, col); C(g, 6, 2, .9, '#f0e0b0'); L(g, [[-5, 3.6, 5, 3.6]], 'rgba(30,15,0,.4)', .6); };
YARD[2] = function(g){ E(g, 0, 3, 11, 5.5, '#b9a36a'); var k, j; for (j = 0; j < 3; j++){ L(g, [[-9, 0 + j * 2.8, 9, 0 + j * 2.8]], '#4a7a2e', 1.4); for (k = -8; k <= 8; k += 3) C(g, k, 0 + j * 2.8, .9, '#7a2d6e'); } g.strokeStyle = '#e3d6b0'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(-11, 7.6); g.lineTo(11, 7.6); g.stroke(); };
YARD[3] = function(g, col){ E(g, 0, 3, 11, 5.5, '#c8b27a'); g.strokeStyle = '#6b4a2a'; g.lineWidth = 1.6; g.beginPath(); g.ellipse(0, 3, 10, 5, 0, 0, 7); g.stroke(); [-4, 4].forEach(function(hx){ E(g, hx, 3.4, 3.2, 1.8, '#7a5230'); L(g, [[hx + 2.4, 2.6, hx + 4.4, .4]], '#7a5230', 1.4); L(g, [[hx - 2, 5, hx - 2, 7.4], [hx + 1.6, 5, hx + 1.6, 7.4]], '#5a3a20', .9); }); tuft(g, 12, -6, col); };
YARD[4] = function(g, col){ E(g, 0, 3, 11, 5.5, '#c7b076'); var j; for (j = 0; j < 3; j++) L(g, [[-9, 0 + j * 2.8, 9, 0 + j * 2.8]], j % 2 ? '#4f9a8a' : '#6ea84a', 1.6); L(g, [[-9, 2.4, 9, 2.4]], 'rgba(80,160,200,.5)', .9); g.strokeStyle = '#7a5a30'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(9, 7); g.quadraticCurveTo(8, 0, 9, -5); g.stroke(); g.strokeStyle = '#3f8a3c'; g.lineWidth = 1.3; g.beginPath(); [[-4, -1], [-2, -4], [3, -3.6], [4.4, -.4]].forEach(function(f){ g.moveTo(9, -5); g.quadraticCurveTo(9 + f[0] * .7, -5 + f[1] - 2, 9 + f[0], -5 + f[1] + 2); }); g.stroke(); };
YARD[5] = function(g, col){ P(g, [[-11, 7], [-9, 1], [9, 1], [11, 7]], '#b9ae98', '#5e5542', .7); P(g, [[-9, 1], [-7.6, -3], [7.6, -3], [9, 1]], '#cdc3ad', '#5e5542', .7); g.fillStyle = '#7aa650'; g.fillRect(-9, .2, 18, 1.4); g.fillRect(-7.6, -3.8, 15.2, 1.2); E(g, 2, -.2, 3, 1.8, '#f2ecdc'); L(g, [[4.4, -.8, 5.6, -4]], '#f2ecdc', 1.4); C(g, 5.8, -4.4, 1, '#f2ecdc'); L(g, [[.6, 1, .6, 3.4], [3.6, 1, 3.6, 3.4]], '#cfc6ae', .9); g.fillStyle = col; g.fillRect(-9, 5, 18, 1.4); };

/* ---------- palisady (wieża strażnicza) ---------- */
var PAL = [];
function logs(g, a, b, deco){ for (var k = -11; k <= 11; k += 4.4){ g.fillStyle = a; g.fillRect(k - 1.7, -4, 3.4, 12); g.fillStyle = b; g.beginPath(); g.moveTo(k - 1.7, -4); g.lineTo(k, -8); g.lineTo(k + 1.7, -4); g.closePath(); g.fill(); } }
PAL[0] = function(g){ logs(g, '#8a6a3f', '#b08a55'); };
PAL[1] = function(g, col){ logs(g, '#6c4a2c', '#8c6038'); [-6.6, 0, 6.6].forEach(function(sx, i){ C(g, sx, 2, 2.4, i % 2 ? '#e8e0c8' : col); C(g, sx, 2, .9, '#a8a090'); }); };
PAL[2] = function(g){ var k; L(g, [[-12, 5, 12, 5]], '#6b4a2a', 1.4); for (k = -10; k <= 10; k += 5){ L(g, [[k - 2.4, 8, k + 2.4, -4], [k + 2.4, 8, k - 2.4, -4]], '#8a6a3f', 1.8); } };
PAL[3] = function(g, col){ P(g, [[-13, 9], [-11, 1], [11, 1], [13, 9]], '#b4966a', '#5a4426', .7); var k; for (k = -8; k <= 8; k += 4) P(g, [[k - 1, 1], [k, -6], [k + 1, 1]], '#6b4a2a', '#3d2614', .5); g.fillStyle = col; g.fillRect(-12, 5, 24, 1.8); };
PAL[4] = function(g, col){ P(g, [[-13, 9], [-11.6, -2], [11.6, -2], [13, 9]], gLin(g, -13, 0, 13, 0, '#f0dba5', '#bf9f5c'), '#8a6c32', .7); g.fillStyle = col; g.fillRect(-11.6, -2.6, 23.2, 1.5); L(g, [[-12, 3, 12, 3]], 'rgba(100,75,30,.3)', .7); };
PAL[5] = function(g, col){ P(g, [[-13, 9], [-11.6, -2], [11.6, -2], [13, 9]], gLin(g, -13, -2, 13, 9, '#cdc3ad', '#8f846d'), '#5e5542', .7); L(g, [[-12.4, 3.4, 12.4, 3.4], [-4, -2, -4.4, 9], [4, -2, 4.4, 9]], 'rgba(60,50,35,.38)', .7); g.fillStyle = col; g.fillRect(-11.6, -2, 23.2, 1.5); };

/* ---------- kontekst pola ---------- */
function ctx(){
  try {
    if (!S || !FZ) return null;
    var c = S.cities.find(function(k){ return k.q == FZ.q && k.r == FZ.r; });
    if (c) return {n: S.pl[c.o].ni, lv: c.lv || 1};
    var i = FZ.r * S.w + FZ.q, ow = S.own ? +S.own[i] : 0;
    if (!ow) return null;
    return {n: S.pl[ow - 1].ni, lv: (S.hup || []).includes(i) ? 2 : 1};
  } catch (e) { return null; }
}
var ARTS = {house: 1, roofs: 1, keep: 1, wall: 1, gate: 1, tower: 1, fence: 1, palisade: 1};

window.subArt = function(g, art, x, y, s, n, sv, key){
  if (!ARTS[art]) return oSub.apply(this, arguments);
  var cx_ = ctx(); if (!cx_ || cx_.n < 0 || !HOUSE[cx_.n]) return oSub.apply(this, arguments);
  var ni = cx_.n, col = N[ni].c, tier = Math.min(3, cx_.lv), u = s / 16;
  g.save(); g.translate(x, y); g.scale(u, u); g.lineCap = 'round'; g.lineJoin = 'round';
  var wd = arguments[8];   /* kierunek muru/palisady (wallDir z 1-silnik.js): 1 = „\\”, 2 = „/” – nachylenie o 60° wzdłuż boku pierścienia */
  if (wd && (art === 'wall' || art === 'palisade')) g.transform(.5, wd == 1 ? .866 : -.866, 0, 1, 0, 0);
  try {
    if (art === 'house'){ house(g, ni, col, tier, .95, 0, 0); }
    else if (art === 'roofs'){ house(g, ni, col, tier, .62, -6, -2); house(g, ni, col, tier, .5, 6, 5); }
    else if (art === 'keep'){
      if (key === 'dwor'){ house(g, ni, col, 1, 1.22, 0, -1); pennant(g, 0, -16, col); }
      else { g.save(); g.translate(0, -1.5); g.scale(1.25, 1.25); CASTLE[ni](g, col, tier); g.restore(); if (tier >= 3){ g.strokeStyle = '#e8c35a'; g.lineWidth = 1; g.beginPath(); g.ellipse(0, 11, 16, 4.2, 0, 0, 7); g.stroke(); } }
    }
    else if (art === 'wall'){ shadow(g, 13); WALL[ni](g, col, tier); }
    else if (art === 'gate'){ shadow(g, 13); GATE[ni](g, col, tier); }
    else if (art === 'tower'){ g.save(); g.translate(0, -4); g.scale(1.4, 1.4); E(g, 0, 10, 10, 3, 'rgba(0,0,0,.3)'); TOWER[ni](g, col); g.restore(); if (tier >= 3){ g.strokeStyle = '#e8c35a'; g.lineWidth = 1; g.beginPath(); g.ellipse(0, 9, 10, 3, 0, 0, 7); g.stroke(); } }
    else if (art === 'fence'){ YARD[ni](g, col); }
    else if (art === 'palisade'){ E(g, 0, 8, 12, 2.6, 'rgba(0,0,0,.25)'); PAL[ni](g, col); }
  } catch (e) { g.restore(); return oSub.apply(this, arguments); }
  g.restore();
};
})();
;
/* >>>>>>>>>> imperia-skins-hamlet.js <<<<<<<<<< */
/* ==========================================================
   Imperia – wsie na mapie głównej (nieprzybliżonej)
   Miasto poziomu 1 to jeszcze WIEŚ (bez murów), więc na mapie rysujemy ją jako kilka domków
   bez murów, wież i donżonu – osobno dla każdej nacji:
   Polanie: chaty ze strzechą, stogi siana i płotek
   Wikingowie: długie domy z darnią, suszarnia ryb i odwrócona łódź
   Rzymianie: wille z kolumnami, cyprysy i amfora
   Mongołowie: obóz jurt z buńczukami i ogniskiem
   Egipcjanie: domy z cegły, palmy i studnia
   Inkowie: kamienne chatki ze strzechą na tarasie i lamy
   Poziom 2 i 3 – bez zmian (miasto z murami, grafika z imperia-skins-city.js).
   Wczytaj po imperia-skins.js, imperia-skins-city.js i imperia-skins-village.js.
   ========================================================== */
(function(){
'use strict';
if (typeof window.gfxCastle !== 'function' || !window.IMP_SK || !IMP_SK.HOUSE) return;
var oC = window.gfxCastle, HOUSE = IMP_SK.HOUSE;

function P(g, pts, fill, stroke, lw){
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (var i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath();
  if (fill){ g.fillStyle = fill; g.fill(); }
  if (stroke){ g.strokeStyle = stroke; g.lineWidth = lw || 1; g.stroke(); }
}
function L(g, segs, stroke, lw){
  g.strokeStyle = stroke; g.lineWidth = lw || 1; g.beginPath();
  segs.forEach(function(s){ g.moveTo(s[0], s[1]); g.lineTo(s[2], s[3]); });
  g.stroke();
}
function C(g, x, y, r, fill){ g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
function E(g, x, y, rx, ry, fill){ g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); }

function nat(col){
  var c = String(col).toLowerCase();
  for (var i = 0; i < N.length; i++) if (String(N[i].c).toLowerCase() === c) return i;
  return -1;
}

/* jeden domek nacji n w danym miejscu i skali */
function hut(g, n, col, x, y, s){
  g.save(); g.translate(x, y); g.scale(s, s);
  E(g, 0, 8, 13, 3.4, 'rgba(0,0,0,.3)');
  HOUSE[n](g, col, false);
  g.restore();
}

/* ---------- elementy otoczenia (każda nacja ma swoje) ---------- */
var PROP = [];
/* 0 Polanie – stogi siana + płotek */
PROP[0] = function(g){
  [[-17, 8.4], [17.5, 8.6]].forEach(function(p){
    E(g, p[0], p[1], 4.2, 1.4, 'rgba(0,0,0,.22)');
    P(g, [[p[0] - 4, p[1]], [p[0] - 2.4, p[1] - 5], [p[0], p[1] - 7.4], [p[0] + 2.4, p[1] - 5], [p[0] + 4, p[1]]], '#e0b84a', '#a8801c', .6);
    L(g, [[p[0] - 2.6, p[1] - 2.4, p[0] + 2.6, p[1] - 2.4]], 'rgba(120,80,10,.5)', .6);
  });
  g.strokeStyle = '#7a5a32'; g.lineWidth = 1.2; g.beginPath();
  for (var k = -7; k <= 7; k += 3.5){ g.moveTo(k, 11.4); g.lineTo(k, 8.2); }
  g.moveTo(-7, 9.4); g.lineTo(7, 9.4); g.stroke();
};
/* 1 Wikingowie – suszarnia ryb + odwrócona łódź */
PROP[1] = function(g, col){
  L(g, [[-19, 9.4, -19, 2], [-13, 9.4, -13, 2], [-20, 3.2, -12, 3.2]], '#4f351f', 1.2);
  [-17.6, -15.8, -14.2].forEach(function(fx){ P(g, [[fx - .7, 3.4], [fx + .7, 3.4], [fx + .4, 6.6], [fx - .4, 6.6]], '#b8c4cc'); });
  P(g, [[10, 10.6], [12, 7.6], [20, 7.6], [22, 10.6]], '#5a3a20', '#2e1d0f', .6);
  L(g, [[12.4, 9, 19.6, 9]], col, 1.1);
  L(g, [[10.4, 10, 21.6, 10]], '#2e1d0f', .5);
};
/* 2 Rzymianie – cyprysy + amfora */
PROP[2] = function(g){
  [[-19, 9], [19, 9]].forEach(function(p){
    E(g, p[0], p[1] + .6, 2.6, .9, 'rgba(0,0,0,.22)');
    L(g, [[p[0], p[1], p[0], p[1] - 2]], '#5a3a20', 1.2);
    P(g, [[p[0] - 2.8, p[1] - 1.6], [p[0], p[1] - 14], [p[0] + 2.8, p[1] - 1.6]], '#2f6a3a');
    P(g, [[p[0], p[1] - 14], [p[0] + 2.8, p[1] - 1.6], [p[0], p[1] - 1.6]], '#1f4d29');
  });
  E(g, 0, 11, 1.3, 1.8, '#c9683a'); L(g, [[-.9, 9.4, .9, 9.4]], '#7a2d12', .8);
};
/* 3 Mongołowie – buńczuki + ognisko */
PROP[3] = function(g, col){
  [-19.5, 19.5].forEach(function(tx){
    L(g, [[tx, 9, tx, -6]], '#3d3226', 1.1); C(g, tx, -7.2, 1.9, '#1b1b1b'); C(g, tx, -7.2, .8, col);
    L(g, [[tx - 2, -6.8, tx - 2.5, -1], [tx - .5, -5.6, tx - .7, -.4], [tx + .9, -5.6, tx + 1.1, -.4], [tx + 2.2, -6.8, tx + 2.7, -1]], '#1b1b1b', .8);
  });
  E(g, 0, 11.4, 2.6, 1, '#4a3a2a');
  P(g, [[-1.6, 11.2], [0, 7.8], [1.6, 11.2]], '#f2a53a'); P(g, [[-.8, 11.2], [0, 9.2], [.8, 11.2]], '#ffe27a');
};
/* 4 Egipcjanie – palmy + studnia */
PROP[4] = function(g){
  [[-19, 1], [19, 1]].forEach(function(p, k){
    var s = k ? 1 : -1, px = p[0];
    g.strokeStyle = '#7a5a30'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(px, 10); g.quadraticCurveTo(px + s, 1, px + s * 1.2, -6); g.stroke();
    g.strokeStyle = '#3f8a3c'; g.lineWidth = 1.4; g.beginPath();
    [[-6, -2], [-3.4, -6], [4.6, -5.6], [6.4, -1.4], [0, -8]].forEach(function(f){ g.moveTo(px + s * 1.2, -6); g.quadraticCurveTo(px + s * 1.2 + f[0] * .7, -6 + f[1] - 3, px + s * 1.2 + f[0], -6 + f[1] + 3); });
    g.stroke();
  });
  E(g, 0, 11, 3, 1.3, '#bf9f5c'); E(g, 0, 10.6, 2, .8, '#4f9ac0');
};
/* 5 Inkowie – taras z lamami */
PROP[5] = function(g, col){
  P(g, [[-21, 11], [-19, 7.6], [19, 7.6], [21, 11]], '#b9ae98', '#5e5542', .6);
  g.fillStyle = '#7aa650'; g.fillRect(-19, 7.2, 38, 1.1);
  [[-16, 6.6, 1], [17, 6.8, -1]].forEach(function(l){
    var x = l[0], y = l[1], s = l[2];
    E(g, x, y - 1.2, 2.6, 1.5, '#f2ecdc'); L(g, [[x + s * 1.8, y - 2, x + s * 2.6, y - 5]], '#f2ecdc', 1.2); C(g, x + s * 2.8, y - 5.4, .9, '#f2ecdc');
    L(g, [[x - 1, y - .2, x - 1, y + 1.6], [x + 1, y - .2, x + 1, y + 1.6]], '#cfc6ae', .8);
    g.fillStyle = col; g.fillRect(x - 1.2, y - 2.6, 2.4, 1);
  });
};

/* układ domków: [x, y, skala] – tył, potem przód (rysowane od tyłu) */
var LAY = [
  [[0, -3, .64], [-12, 3, .5], [12, 4, .5]],
  [[0, -3, .62], [-11.5, 3, .5], [12, 4, .48]],
  [[0, -3, .62], [-12, 3.5, .48], [12, 4, .48]],
  [[0, -3, .68], [-12.5, 3, .52], [12.5, 4, .52], [0, 8.4, .4]],
  [[0, -3, .62], [-12, 3, .5], [12, 4, .5]],
  [[0, -3, .62], [-12, 3, .5], [12, 4, .5]]
];

function village(g, n, col){
  /* ziemia bez murów: wydeptany plac, ścieżka i trawa */
  E(g, 0, 9.6, 21, 5, 'rgba(0,0,0,.30)');
  E(g, 0, 9, 19.5, 4.4, 'rgba(150,125,80,.55)');
  E(g, -9, 8.4, 6, 2, 'rgba(110,160,70,.45)'); E(g, 10, 9, 5, 1.7, 'rgba(110,160,70,.4)');
  E(g, 0, 9.4, 3.4, 1.3, 'rgba(205,180,125,.75)');
  var l = LAY[n] || LAY[0];
  PROP[n](g, col);
  for (var i = 0; i < l.length; i++) hut(g, n, col, l[i][0], l[i][1], l[i][2]);
  /* proporczyk wsi nad główną chatą w kolorze gracza */
  L(g, [[0, -14, 0, -22]], '#3d3226', .9); P(g, [[0, -22], [5, -20.6], [0, -19.2]], col);
}

window.gfxCastle = function(g, x, y, col, lv, sel){
  var n = nat(col);
  if ((lv || 1) >= 2 || n < 0 || !HOUSE[n] || !PROP[n]) return oC.apply(this, arguments);
  g.save(); g.translate(x, y + 2); g.scale(.9, .9);
  g.lineCap = 'round'; g.lineJoin = 'round';
  try { village(g, n, col); } catch (e) { g.restore(); return oC.apply(this, arguments); }
  if (sel){ g.strokeStyle = '#fff'; g.lineWidth = 2.6; gHexPath(g, (R - 1) / .9); g.stroke(); }
  g.restore();
};
})();

/* ==========================================================
   Pełny ekran: przycisk ⛶ (prawy dolny róg) oraz skrót klawisza F
   ========================================================== */
(function(){
  var de = document.documentElement;
  function isFs(){ return !!(document.fullscreenElement || document.webkitFullscreenElement); }
  function toggleFs(){
    try {
      if (isFs()){ (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
      var req = de.requestFullscreen || de.webkitRequestFullscreen;
      if (!req){ if (window.parent !== window) window.parent.postMessage({type: 'gmenu-fullscreen'}, '*'); return; }
      var p = req.call(de, {navigationUI: 'hide'});
      if (p && p.catch) p.catch(function(){
        /* gra w ramce bez zgody na pełny ekran – poproś stronę nadrzędną */
        try { if (window.parent !== window) window.parent.postMessage({type: 'gmenu-fullscreen'}, '*'); } catch (e) {}
      });
    } catch (e) {}
  }
  var st = document.createElement('style');
  st.textContent = '#ifsBtn{position:fixed;right:10px;bottom:10px;z-index:45;width:38px;height:38px;padding:0;margin:0;display:flex;align-items:center;justify-content:center;' +
    'font:700 20px/1 system-ui,sans-serif;color:#f0d9ad;background:rgba(13,23,38,.82);border:1px solid rgba(214,170,91,.45);border-radius:10px;cursor:pointer;opacity:.75}' +
    '#ifsBtn:hover{opacity:1;background:rgba(32,48,72,.95)}';
  document.head.appendChild(st);
  var b = document.createElement('button');
  b.id = 'ifsBtn'; b.type = 'button'; b.textContent = '⛶'; b.title = 'Pełny ekran (F)';
  function sync(){ b.title = isFs() ? 'Wyjdź z pełnego ekranu (F)' : 'Pełny ekran (F)'; b.textContent = isFs() ? '🗗' : '⛶'; }
  b.onclick = function(e){ e.stopPropagation(); toggleFs(); b.blur(); };
  document.addEventListener('fullscreenchange', sync);
  document.addEventListener('webkitfullscreenchange', sync);
  document.addEventListener('keydown', function(e){
    if ((e.key !== 'f' && e.key !== 'F') || e.ctrlKey || e.metaKey || e.altKey) return;
    var t = e.target;
    if (t && (/INPUT|SELECT|TEXTAREA/.test(t.tagName) || t.isContentEditable)) return;
    e.preventDefault(); toggleFs();
  });
  (document.body ? Promise.resolve() : new Promise(function(r){ document.addEventListener('DOMContentLoaded', r); })).then(function(){ document.body.appendChild(b); });
})();

/* ==========================================================
   STYL „NOWY” (Imperia Nova) – podstawki pod budynkami
   Okrągły kamienny cokół z pierścieniem w kolorze nacji i miękkim cieniem – budynki lepiej odcinają się od terenu,
   a własność jest czytelna na pierwszy rzut oka. Włączane przełącznikiem „Styl grafiki” w panelu „✨ Efekty”.
   Owija końcowe wersje gfxHouse / gfxTower / gfxCastle (po wszystkich wyglądach nacji).
   ========================================================== */
(function(){
'use strict';
var h0 = window.gfxHouse, t0 = window.gfxTower, c0 = window.gfxCastle;
/* ---- styl PROSTY: geometryczne budynki, dach / flaga w kolorze nacji ---- */
function fl(){ return typeof flatOn === 'function' && flatOn(); }
function fRect(g, x, y, w, h, c){ g.fillStyle = c; g.fillRect(x, y, w, h); }
function fTri(g, a, b, c2, col){ g.fillStyle = col; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(c2[0], c2[1]); g.closePath(); g.fill(); g.lineWidth = .8; g.strokeStyle = 'rgba(0,0,0,.35)'; g.stroke(); }
function fShadow(g, rx){ g.fillStyle = 'rgba(0,0,0,.16)'; g.beginPath(); g.ellipse(1, 9, rx, 3, 0, 0, 7); g.fill(); }
function fHouse(g, col, up){
  fShadow(g, 12);
  fRect(g, -8, -1, 16, 9, '#efe6cf'); g.lineWidth = .8; g.strokeStyle = 'rgba(0,0,0,.3)'; g.strokeRect(-8, -1, 16, 9);
  fTri(g, [-10.5, -1], [0, -11.5], [10.5, -1], col);
  fRect(g, -2, 3, 4, 5, '#6b4a30');
  if (up){ g.fillStyle = '#f0c85a'; g.beginPath(); g.arc(0, -14, 2, 0, 7); g.fill(); }
}
function fTower(g, col){
  fShadow(g, 9);
  fRect(g, -5.5, -8, 11, 16, '#c9c4b6'); g.lineWidth = .8; g.strokeStyle = 'rgba(0,0,0,.3)'; g.strokeRect(-5.5, -8, 11, 16);
  for (var i = 0; i < 3; i++) fRect(g, -5.5 + i * 4.2, -11, 2.6, 3.4, '#c9c4b6');
  fRect(g, -5.5, -3, 11, 3.2, col);
  fRect(g, -1.6, 3, 3.2, 5, '#4a3a2a');
}
function fCastle(g, col, lv){
  fShadow(g, 21);
  fRect(g, -16, -2, 32, 11, '#cfc9b9'); g.lineWidth = .8; g.strokeStyle = 'rgba(0,0,0,.3)'; g.strokeRect(-16, -2, 32, 11);
  [-1, 1].forEach(function(s){ var x0 = s < 0 ? -19 : 11; fRect(g, x0, -10, 8, 19, '#bfb9a8'); g.strokeRect(x0, -10, 8, 19); fTri(g, [x0 - 1.4, -10], [x0 + 4, -19], [x0 + 9.4, -10], col); });
  fRect(g, -6.5, -15, 13, 24, '#dcd6c6'); g.strokeRect(-6.5, -15, 13, 24);
  fTri(g, [-8, -15], [0, -26], [8, -15], col);
  if (lv >= 2) fRect(g, -6.5, -9, 13, 2, '#f0c85a');
  if (lv >= 3){ fRect(g, -.5, -33, 1, 8, '#3d3226'); fRect(g, .5, -33, 6, 3.6, col); }
  g.fillStyle = '#4a3a2a'; g.beginPath(); g.moveTo(-3.4, 9); g.lineTo(-3.4, 4.6); g.arc(0, 4.6, 3.4, Math.PI, 0); g.lineTo(3.4, 9); g.closePath(); g.fill();
}
function plate(g, px, py, rx, ry, col, lv){
  g.save(); g.translate(px, py);
  g.fillStyle = 'rgba(8,14,26,.30)'; g.beginPath(); g.ellipse(2, 2.8, rx + 1.4, ry + 1.2, 0, 0, 7); g.fill();
  g.fillStyle = '#7d7358'; g.beginPath(); g.ellipse(0, 1.9, rx, ry, 0, 0, 7); g.fill();
  var gr = g.createLinearGradient(-rx, -ry, rx, ry); gr.addColorStop(0, '#f3ecd4'); gr.addColorStop(1, '#bcae86');
  g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, 7); g.fill();
  g.lineWidth = lv > 1 ? 2.1 : 1.6; g.strokeStyle = col; g.beginPath(); g.ellipse(0, 0, rx - 2.3, ry - 1.1, 0, 0, 7); g.stroke();
  if (lv > 2){ g.lineWidth = .9; g.strokeStyle = '#f0c85a'; g.beginPath(); g.ellipse(0, 0, rx - .9, ry - .4, 0, 0, 7); g.stroke(); }
  g.lineWidth = .8; g.strokeStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(0, -.2, rx - .6, ry - .3, 0, Math.PI * 1.08, Math.PI * 1.7); g.stroke();
  g.restore();
}
if (typeof h0 === 'function') window.gfxHouse = function(g, x, y, col, up){
  if (fl()){ g.save(); g.translate(x, y + 1); var s0 = up ? 1.14 : 1; g.scale(s0, s0); fHouse(g, col, up); g.restore(); return; }
  if (typeof novaOn === 'function' && novaOn()){ g.save(); g.translate(x, y + 1); var s = up ? 1.14 : 1; g.scale(s, s); plate(g, 0, 8, 16.5, 5.6, col, up ? 2 : 1); g.restore(); }
  return h0.apply(this, arguments);
};
if (typeof t0 === 'function') window.gfxTower = function(g, x, y, col){
  if (fl()){ g.save(); g.translate(x, y + 1); fTower(g, col); g.restore(); return; }
  if (typeof novaOn === 'function' && novaOn()){ g.save(); g.translate(x, y + 1); plate(g, 0, 9.2, 14.5, 4.8, col, 1); g.restore(); }
  return t0.apply(this, arguments);
};
if (typeof c0 === 'function') window.gfxCastle = function(g, x, y, col, lv, sel){
  if (fl()){ g.save(); g.translate(x, y + 2); g.scale(.86, .86); fCastle(g, col, lv || 1); if (sel){ g.strokeStyle = '#fff'; g.lineWidth = 2.6; gHexPath(g, (R - 1) / .86); g.stroke(); } g.restore(); return; }
  if (typeof novaOn === 'function' && novaOn()){ g.save(); g.translate(x, y + 2); g.scale(.86, .86); plate(g, 0, 10, 24.5, 7, col, lv || 1); g.restore(); }
  return c0.apply(this, arguments);
};
var st = document.createElement('style');
st.textContent = 'html.ist-nova #ifsBtn{color:#fff3d4;background:linear-gradient(180deg,rgba(46,64,96,.92),rgba(20,30,50,.94));border:1px solid rgba(240,205,130,.7);border-radius:12px;box-shadow:0 3px 12px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.18)}' +
  'html.ist-nova #ifsBtn:hover{background:linear-gradient(180deg,rgba(62,84,122,.96),rgba(26,38,62,.97))}';
document.head.appendChild(st);
})();
