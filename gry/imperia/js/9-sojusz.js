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
