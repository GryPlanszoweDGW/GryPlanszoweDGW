/* >>>>>>>>>> imperia-skills.js <<<<<<<<<< */
/* ==========================================================
   Imperia – drzewko umiejętności (zakładka u góry, każda nacja ma własne)
   Koszt umiejętności: 40–80 złota (rośnie z poziomem). Bonusy działają w grze przez skB().
   ========================================================== */
var SK_COST = 40, SK_STEP = 96;

/* --- efekty (te same 4 gałęzie dla każdej nacji; nazwy i klimat są unikalne) --- */
var SK_EFF = {
  /* WOJNA: atak, obrażenia, krytyki, łupy, zasadzki */
  w: [{atk:1},{hp:1},{atk:1},{dmg:1},{crit:1},{amb:1},{atk:1},{bmov:1},{loot:1},{dmg:1},{hp:1},{crit:1},{dmg:1},{loot:1},{amb:1},{bmov:1},{hp:1}],
  /* GOSPODARKA: złoto na turę, dochód z miast, niższe koszty utrzymania i werbunku */
  e: [{inc:1},{cinc:1},{disc:1},{inc:1},{upk:1},{cinc:1},{inc:1},{disc:1},{inc:1},{inc:1},{upk:1},{cinc:1},{inc:2},{inc:1},{disc:1},{upk:1},{inc:1}],
  /* ZWIAD: wzrok, ruch, zasięg łuczników, zasadzki, krytyki i łupy */
  z: [{vis:1},{inc:1},{mov:1},{vis:1},{rng:1},{bmov:1},{vis:1},{amb:1},{inc:1},{crit:1},{loot:1},{inc:1},{inc:2},{mov:1},{bmov:1},{vis:1},{rng:1}],
  /* OBRONA: obrona, mury, twarde jednostki, tańsze utrzymanie wojska */
  d: [{def:1},{fort:1},{def:1},{wall:1},{def:1},{disc:1},{hp:1},{fort:1},{wall:1},{hp:1},{upk:1},{hp:1},{fort:1},{inc:1},{cinc:1},{hp:1},{upk:1}]
};
/* nazwy dodatkowych umiejętności (wspólne dla nacji): indeksy 7-16 */
var SK_XN = {
  w:'Marsz Bojowy|Zwycięski Rabunek|Ciężkie Uderzenie|Weterani Bitew|Cios w Słaby Punkt|Mistrz Pola Bitwy|Trofea Wojenne|Atak z Zaskoczenia|Szybki Manewr|Hartowani Wojownicy'.split('|'),
  e:'Rzemiosło|Kopalnie|Sieć Handlowa|Zaopatrzenie Polowe|Targi Miejskie|Złoty Wiek|Banki|Zbrojownie Cechowe|Racjonalny Żołd|Złote Żyły'.split('|'),
  z:'Zasadzka|Handel Informacją|Cios w Plecy|Rabunek Tyłów|Przemytnicy|Sieć Szpiegów|Szybkie Nogi|Marsz Forsowny|Mapy Wywiadu|Dalekosiężne Łuki'.split('|'),
  d:'Niezłomna Obrona|Wzmocnione Mury|Hartowane Zbroje|Warty Straży|Twarde Chłopy|Kamienne Bastiony|Podatek Warowny|Zapasy Twierdzy|Dziedzictwo Obrońców|Spichlerz Oblężniczy'.split('|')
};
var SK_ICON = {atk:'⚔️',def:'🛡️',fort:'🏰',disc:'🏷️',inc:'💰',vis:'👁️',mov:'🐎',hp:'❤️',rng:'🏹',crit:'🎯',dmg:'🗡️',bmov:'👟',loot:'💎',amb:'🌑',wall:'🧱',cinc:'🏙️',upk:'📉'};
var SK_CAP = {atk:3,def:3,fort:3,disc:4,vis:4,mov:2,inc:99,hp:8,rng:2,crit:3,dmg:3,bmov:3,loot:3,amb:3,wall:2,cinc:4,upk:5};
var SK_LBL = {w:['WOJNA','⚔️'],e:['GOSPODARKA','💰'],z:['ZWIAD','🧭'],d:['OBRONA','🛡️']};
var SK_COL = {w:'#e5604f',e:'#e8b93c',z:'#4cc38a',d:'#5aa0e8'};
/* gałęzie: góra = wojna, prawo = gospodarka, dół = zwiad, lewo = obrona */
var SK_ARMS = [{k:'w',dx:0,dy:-1},{k:'e',dx:1,dy:0},{k:'z',dx:0,dy:1},{k:'d',dx:-1,dy:0}];
/* a = odległość wzdłuż ramienia, l = odchylenie, p = rodzice (indeksy) – wystarczy jeden */
var SK_TPL = [{a:2,l:0,p:[]},{a:3,l:-1,p:[0]},{a:3,l:1,p:[0]},{a:4,l:0,p:[1,2]},{a:5,l:-1,p:[3]},{a:5,l:1,p:[3]},{a:6,l:0,p:[4,5]},
  {a:7,l:-1,p:[6]},{a:7,l:1,p:[6]},{a:8,l:0,p:[7,8]},{a:9,l:-1,p:[9]},{a:9,l:1,p:[9]},{a:10,l:0,p:[10,11]},
  {a:5,l:-2,p:[4]},{a:5,l:2,p:[5]},{a:8,l:-2,p:[7]},{a:8,l:2,p:[8]}];
function skCostOf(idx){ return idx < 7 ? 40 : idx === 12 ? 80 : idx < 12 ? 55 : 50 }

var SK_DATA = [
 {ic:'🦅',br:{w:'Husaria',e:'Szlak Bursztynowy',z:'Puszcza',d:'Grody'},
  nm:{w:'Kopia Husarska|Skrzydła Orle|Hart Piastów|Zbrojmistrz|Kuźnia Gniezna|Szarża Chrobrego|Orzeł Zwycięski',
      e:'Bursztyn|Targ w Gnieźnie|Cech Kupców|Sól z Wieliczki|Hanza Gdańska|Mennica|Skarbiec Królewski',
      z:'Leśni Zwiadowcy|Znaki Puszczy|Konni Posłańcy|Wieża Strażnicza|Ścieżki Bartników|Sokoli Wzrok|Oko Orła',
      d:'Gród Drewniany|Palisada|Wały Biskupina|Strzelnice|Mur Kazimierzowski|Barbakan|Twierdza Piastów'}},
 {ic:'🪓',br:{w:'Berserkerzy',e:'Łupy i Handel',z:'Żeglarze',d:'Długie Domy'},
  nm:{w:'Topór Berserka|Mur Tarcz|Szał Bitewny|Kuźnia Thora|Runy Wojny|Krwawy Orzeł|Ragnarök',
      e:'Łup z Wybrzeża|Targ w Birce|Srebro Danegeld|Kupcy Północy|Bursztynowy Szlak|Skarbiec Smoka|Złoto Odyna',
      z:'Smocza Łódź|Gwiezdny Kompas|Kruki Odyna|Żagiel Północy|Morskie Szlaki|Wizja Skalda|Oko Heimdalla',
      d:'Tarcza Drewniana|Długi Dom|Palisada Fiordu|Runy Ochrony|Bastion Jarla|Wieża Skalda|Dąb Yggdrasil'}},
 {ic:'🏛️',br:{w:'Legiony',e:'Imperium',z:'Wywiad',d:'Fortyfikacje'},
  nm:{w:'Gladius|Pilum|Szarża Legionu|Kuźnia Rzymu|Centurioni|Kohorty Elitarne|Triumf Cezara',
      e:'Podatek Prowincji|Forum Handlowe|Denary|Akwedukt|Via Appia|Mennica Cesarska|Skarbiec Cezara',
      z:'Speculatores|Drogi Rzymu|Cursus Publicus|Tablice Map|Eksploratorzy|Wieże Sygnałowe|Oko Imperium',
      d:'Castrum|Fosa i Wał|Tarcza Legionu|Wieże Obronne|Mur Hadriana|Limes|Forteca Aeterna'}},
 {ic:'🐎',br:{w:'Orda',e:'Jedwabny Szlak',z:'Zwiad Stepu',d:'Jurty i Step'},
  nm:{w:'Łuk Refleksyjny|Konny Łucznik|Szarża Kełeszów|Kuźnia Stepu|Tumeny|Gwardia Chana|Gniew Czyngis-chana',
      e:'Daniny|Karawana|Jedwab|Yam Pocztowy|Targ Karakorum|Skarbiec Chana|Złota Orda',
      z:'Jeździec Stepowy|Poczta Yam|Sokoły Łowne|Dym Sygnałowy|Szybkie Konie|Oko Stepu|Wiatr Wschodni',
      d:'Wóz Wojenny|Obóz Jurt|Spalona Ziemia|Kamienne Obo|Bastion Stepu|Strażnicy Chana|Niezłomna Orda'}},
 {ic:'🏺',br:{w:'Faraon',e:'Nil',z:'Piaski',d:'Piramidy'},
  nm:{w:'Włócznia Nilu|Rydwan|Khopesz|Łucznicy Nubii|Gwardia Faraona|Gniew Seta|Boskie Ostrze',
      e:'Wylew Nilu|Spichlerz|Papirus|Port Aleksandrii|Handel Złotem|Świątynia Amona|Skarbiec Ra',
      z:'Skrybowie Map|Pustynny Zwiadowca|Karawana Oazy|Oko Horusa|Gwiazdy Syriusza|Burza Piaskowa|Wizja Ra',
      d:'Mur z Cegły|Kamienne Bloki|Sfinks Strażnik|Pułapki Grobowca|Tarcza Horusa|Piramida|Wieczna Twierdza'}},
 {ic:'☀️',br:{w:'Słoneczna Armia',e:'Złoto Inków',z:'Chaskis',d:'Andyjskie Mury'},
  nm:{w:'Maczuga Inków|Proca|Wojownicy Słońca|Kuźnia Andów|Strażnicy Inty|Gniew Pachacutiego|Złoty Szturm',
      e:'Pola Tarasowe|Quipu|Spichlerze Qollqa|Złoto Andów|Droga Inków|Mennica Słońca|Skarb Słońca',
      z:'Biegacz Chaski|Mosty Linowe|Drogi Qhapaq|Kondor Zwiadowca|Sygnały Dymne|Oko Kondora|Wizja Inty',
      d:'Taras Obronny|Mur Sacsayhuamán|Przełęcz Górska|Kamień bez Zaprawy|Pueblo Obronne|Machu Picchu|Tarcza Inty'}}
];

/* --- budowa drzewka nacji --- */
var _skCache = {};
function skTree(ni){
  if(_skCache[ni]) return _skCache[ni];
  var D = SK_DATA[ni] || SK_DATA[0], nodes = [], i = 0;
  SK_ARMS.forEach(function(arm){
    var names = D.nm[arm.k].split('|').concat(SK_XN[arm.k]);
    SK_TPL.forEach(function(t, idx){
      var ef = SK_EFF[arm.k][idx], key = Object.keys(ef)[0];
      nodes.push({
        id: ni + '-' + arm.k + idx, br: arm.k, idx: idx, name: names[idx], cost: skCostOf(idx), eff: ef, key: key, ic: SK_ICON[key],
        x: (t.a * arm.dx + t.l * (-arm.dy)) * SK_STEP,
        y: (t.a * arm.dy + t.l * arm.dx) * SK_STEP,
        par: t.p.length ? t.p.map(function(q){return ni + '-' + arm.k + q}) : ['hub']
      });
    });
  });
  return _skCache[ni] = nodes;
}
function skOwnedList(pi){ var p = S && S.pl && S.pl[pi]; return (p && p.sk) || []; }

/* suma bonusów gracza (używane przez silnik gry) */
function skB(pi, key){
  try{
    var p = S && S.pl && S.pl[pi]; if(!p || !p.sk || !p.sk.length) return 0;
    var set = {}, t = 0; p.sk.forEach(function(id){ set[id] = 1 });
    skTree(p.ni).forEach(function(n){ if(set[n.id] && n.eff[key]) t += n.eff[key] });
    return Math.min(t, SK_CAP[key] == null ? 99 : SK_CAP[key]);
  }catch(e){ return 0 }
}
function skDesc(n){
  var e = n.eff;
  if(e.atk) return '+' + e.atk + ' do ataku Twoich jednostek w bitwie';
  if(e.def) return '+' + e.def + ' do obrony Twoich jednostek w bitwie';
  if(e.fort) return '+' + e.fort + ' do obrony, gdy to Ty się bronisz';
  if(e.disc) return 'Wszystkie jednostki tańsze o ' + e.disc + ' złota (min. cena 5)';
  if(e.inc) return '+' + e.inc + ' złota na turę ze skarbca';
  if(e.vis) return '+' + e.vis + ' do zasięgu widzenia';
  if(e.mov) return '+' + e.mov + ' do ruchu jednostek';
  if(e.hp) return '+' + (e.hp * HP_PT) + ' HP każdej jednostki w bitwie';
  if(e.rng) return 'Łucznicy strzelają o ' + e.rng + ' pole dalej';
  if(e.crit) return 'Trafienie krytyczne wypada już od ' + (20 - e.crit) + ' na k20';
  if(e.dmg) return '+' + (e.dmg * DMG_PT) + ' do obrażeń Twoich jednostek';
  if(e.bmov) return '+' + e.bmov + ' do ruchu jednostek w bitwie';
  if(e.loot) return '+' + e.loot + ' złota za każdą zabitą jednostkę wroga';
  if(e.amb) return '+' + e.amb + ' do ataku w pierwszej turze bitwy (gdy atakujesz)';
  if(e.cinc) return '+' + e.cinc + ' złota na turę za każde Twoje miasto';
  if(e.upk) return 'Utrzymanie wojska i robotników tańsze o ' + e.upk + ' złota na turę';
  if(e.wall) return 'Mury Twoich miast dają +' + e.wall + ' osłony więcej';
  return '';
}

/* --- styl --- */
(function(){
  var st = document.createElement('style');
  st.textContent = [
  '#skBtn{position:relative}',
  '#skBtn.dot::after{content:"";position:absolute;right:-3px;top:-3px;width:9px;height:9px;background:#f0a030;border-radius:50%;box-shadow:0 0 8px #f0a030}',
  '#skBtn.on{background:#d9d6cb;color:#15191f}',
  '#sk{display:none;flex:1;min-height:0;position:relative;overflow:hidden;touch-action:none;cursor:grab;user-select:none;-webkit-user-select:none;',
  ' background:radial-gradient(ellipse at 50% 45%,#1b1f27 0,#0d0f14 58%,#06070a 100%)}',
  '#sk::before{content:"";position:absolute;inset:0;pointer-events:none;opacity:.55;',
  ' background-image:radial-gradient(1.2px 1.2px at 20px 30px,rgba(255,255,255,.55),transparent),radial-gradient(1px 1px at 90px 120px,rgba(255,255,255,.4),transparent),radial-gradient(1.5px 1.5px at 160px 60px,rgba(240,204,131,.5),transparent),radial-gradient(1px 1px at 230px 180px,rgba(255,255,255,.35),transparent);',
  ' background-size:260px 220px,310px 270px,370px 330px,430px 390px}',
  '#sk::after{content:"";position:absolute;inset:0;z-index:0;pointer-events:none;background:radial-gradient(ellipse at center,transparent 55%,rgba(0,0,0,.55) 100%)}',
  '#sk.drag{cursor:grabbing}',
  '#game.sk-on #main,#game.sk-on #act,#game.sk-on #toast{display:none!important}',
  '#game.sk-on #sk{display:block}',
  '#skw{position:absolute;left:0;top:0;width:0;height:0;transform-origin:0 0;z-index:1}',
  '#skw.anim{transition:transform .45s cubic-bezier(.2,.8,.2,1)}',
  '#skw svg{position:absolute;left:-1400px;top:-1400px;width:2800px;height:2800px;pointer-events:none;overflow:visible}',
  '#skbg{position:absolute;left:-1300px;top:-1300px;width:2600px;height:2600px;border-radius:50%;pointer-events:none;',
  ' background:conic-gradient(from -45deg,#e5604f1c 0 25%,#e8b93c1c 25% 50%,#4cc38a1c 50% 75%,#5aa0e81c 75% 100%);',
  ' -webkit-mask-image:radial-gradient(circle,#000 0,#000 30%,transparent 68%);mask-image:radial-gradient(circle,#000 0,#000 30%,transparent 68%)}',
  '#skw .ring{fill:none;stroke:rgba(255,255,255,.06);stroke-width:2;stroke-dasharray:4 14}',
  '#skw path{fill:none;stroke-linecap:round}',
  '#skw .lnb{stroke:#0b0c0f;stroke-width:10}',
  '#skw .ln{stroke:#3a3d45;stroke-width:4}',
  '#skw .ln.av{stroke:var(--bc);stroke-width:4;stroke-dasharray:3 11;animation:skflow 1.2s linear infinite}',
  '#skw .ln.ow{stroke:var(--bc);stroke-width:6;filter:drop-shadow(0 0 6px var(--bc))}',
  '#skw .ln.hl{stroke:#f0cc83;stroke-width:6;filter:drop-shadow(0 0 6px #f0cc83)}',
  '@keyframes skflow{to{stroke-dashoffset:-28}}',
  '.skn{position:absolute;width:68px;height:68px;margin:-34px 0 0 -34px;border-radius:50%;display:flex;align-items:center;justify-content:center;cursor:pointer;',
  ' background:radial-gradient(circle at 35% 28%,#3b3f48,#16181d 75%);border:3px solid #3a3d45;box-shadow:inset 0 0 0 3px #0e1013,0 6px 14px rgba(0,0,0,.55);transition:transform .15s,box-shadow .25s}',
  '.skn i{font-style:normal;font-size:30px;line-height:1;filter:grayscale(1) brightness(.6);transition:filter .2s}',
  '.skn:hover{transform:scale(1.12);z-index:30}',
  '.skn.sm{width:58px;height:58px;margin:-29px 0 0 -29px}.skn.sm i{font-size:25px}',
  '.skn.mid{width:78px;height:78px;margin:-39px 0 0 -39px}.skn.mid i{font-size:34px}',
  '.skn.mid::before{content:"";position:absolute;inset:-7px;border-radius:50%;border:1.5px solid rgba(255,255,255,.18)}',
  '.skn.cap{width:96px;height:96px;margin:-48px 0 0 -48px;border-width:4px}.skn.cap i{font-size:44px}',
  '.skn.cap::before{content:"";position:absolute;inset:-10px;border-radius:50%;border:2px dotted color-mix(in srgb,var(--bc) 80%,#fff);opacity:.85}',
  '.skn.cap::after{content:"★";position:absolute;top:-34px;left:50%;transform:translateX(-50%);font-size:26px;line-height:1;color:#6b6f78;text-shadow:0 2px 4px #000}',
  '.skn.cap.av::after,.skn.cap.ow::after{color:#f6d77a;text-shadow:0 0 12px #f6d77a}',
  '.skn.sp::before{content:"";position:absolute;inset:-8px;border-radius:50%;border:2px dotted #7ec8ff}',
  '.skn.lk{opacity:.6}',
  '.skn.av{border-color:var(--bc);animation:skpulse 2.2s infinite}',
  '.skn.av i{filter:grayscale(.15) brightness(1.05)}',
  '.skn.ow{background:radial-gradient(circle at 35% 28%,color-mix(in srgb,var(--bc) 45%,#fff),color-mix(in srgb,var(--bc) 75%,#222) 80%);border-color:#fff3d6;',
  ' box-shadow:inset 0 0 0 3px rgba(0,0,0,.25),0 0 22px 2px color-mix(in srgb,var(--bc) 70%,transparent)}',
  '.skn.ow i{filter:drop-shadow(0 2px 2px rgba(0,0,0,.45))}',
  '.skn.sel{outline:4px solid #f0cc83;outline-offset:6px;transform:scale(1.12);z-index:31}',
  '.skn s{position:absolute;bottom:-13px;left:50%;transform:translateX(-50%);text-decoration:none;font:700 17px Fredoka,Inter,sans-serif;padding:1px 10px;border-radius:99px;background:#0e1013;border:1.5px solid #5c5f68;color:#9aa0ab;white-space:nowrap;pointer-events:none}',
  '.skn.av s{color:#f0cc83;border-color:#f0cc83}',
  '.skn.av.poor s{color:#ff9d8f;border-color:#c0544a}',
  '.skn u{position:absolute;right:-6px;top:-6px;width:26px;height:26px;border-radius:50%;background:#fff3d6;color:#1a1408;font-size:15px;font-weight:900;text-decoration:none;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(0,0,0,.5);pointer-events:none}',
  '.skn em{position:absolute;top:calc(100% + 24px);left:50%;transform:translateX(-50%);white-space:nowrap;font:600 22px Fredoka,Inter,sans-serif;font-style:normal;color:#f0d9ad;background:rgba(10,12,15,.94);border:1px solid rgba(255,255,255,.18);padding:3px 12px;border-radius:10px;opacity:0;pointer-events:none;transition:opacity .15s}',
  '.skn:hover em,.skn.sel em{opacity:1}',
  '@keyframes skpulse{0%{box-shadow:inset 0 0 0 3px #0e1013,0 0 0 0 color-mix(in srgb,var(--bc) 55%,transparent)}70%{box-shadow:inset 0 0 0 3px #0e1013,0 0 0 16px transparent}100%{box-shadow:inset 0 0 0 3px #0e1013,0 0 0 0 transparent}}',
  '.skhub{position:absolute;width:118px;height:118px;margin:-59px 0 0 -59px;border-radius:50%;display:flex;align-items:center;justify-content:center;cursor:pointer;',
  ' background:radial-gradient(circle at 35% 28%,color-mix(in srgb,var(--nc) 35%,#3a3e46),#14161a 78%);border:4px solid #f0e6c8;box-shadow:0 0 40px 6px color-mix(in srgb,var(--nc) 55%,transparent),inset 0 0 26px rgba(0,0,0,.6)}',
  '.skhub::before{content:"";position:absolute;inset:-18px;border-radius:50%;border:2px dashed color-mix(in srgb,var(--nc) 70%,#fff);opacity:.7;animation:skspin 40s linear infinite}',
  '.skhub::after{content:"";position:absolute;inset:-34px;border-radius:50%;border:1px solid rgba(255,255,255,.12)}',
  '.skhub i{font-style:normal;font-size:54px;filter:drop-shadow(0 3px 4px rgba(0,0,0,.6))}',
  '.skhub.sel{outline:4px solid #f0cc83;outline-offset:8px}',
  '@keyframes skspin{to{transform:rotate(360deg)}}',
  '.sklb{position:absolute;transform:translate(-50%,-50%);text-align:center;white-space:nowrap;pointer-events:none;font-family:Fredoka,Inter,sans-serif;font-weight:700;letter-spacing:.1em;color:#fff;font-size:34px;padding:12px 30px 14px;border-radius:18px;',
  ' background:linear-gradient(160deg,color-mix(in srgb,var(--bc) 38%,#14161a),#0f1115);border:2px solid var(--bc);box-shadow:0 0 30px -6px var(--bc),0 8px 20px rgba(0,0,0,.5);text-shadow:0 2px 6px #000}',
  '.sklb small{display:block;font-weight:500;letter-spacing:.04em;color:color-mix(in srgb,var(--bc) 55%,#fff);font-size:22px}',
  '.sklb .pg{display:block;margin:8px auto 0;width:200px;height:9px;border-radius:9px;background:rgba(0,0,0,.55);overflow:hidden;border:1px solid rgba(255,255,255,.15)}',
  '.sklb .pg b{display:block;height:100%;background:var(--bc);box-shadow:0 0 10px var(--bc)}',
  '.sklb .pn{display:block;font-size:20px;letter-spacing:.06em;color:#e8edf5;margin-top:4px;font-weight:600}',
  '.skbox{position:absolute;top:14px;z-index:4;display:flex;align-items:center;gap:12px;padding:10px 18px;background:linear-gradient(90deg,rgba(255,255,255,.07),rgba(255,255,255,.02));border:1px solid rgba(255,255,255,.1);border-radius:14px;',
  ' font-family:Fredoka,Inter,sans-serif;text-transform:uppercase;letter-spacing:.04em;color:#e8edf5;pointer-events:none;cursor:default}',
  '.skbox b{font-size:34px;line-height:1;font-weight:600}',
  '.skbox span{font-size:15px;font-weight:600;color:#cfd3da}',
  '#skg{left:14px}',
  '#skc{right:14px;flex-direction:row-reverse;text-align:right;background:linear-gradient(270deg,color-mix(in srgb,var(--nc) 30%,transparent),rgba(255,255,255,.02));border-color:color-mix(in srgb,var(--nc) 50%,transparent)}',
  '#skc span{color:var(--nc);filter:brightness(1.4)}',
  '#skleg{position:absolute;left:50%;top:22px;transform:translateX(-50%);z-index:4;display:flex;gap:14px;padding:7px 14px;border-radius:99px;background:rgba(0,0,0,.45);border:1px solid rgba(255,255,255,.1);font-size:12px;color:#c5ccd8;pointer-events:none;white-space:nowrap}',
  '#skleg span::before{content:"";display:inline-block;width:11px;height:11px;border-radius:50%;margin-right:6px;vertical-align:-1px;border:2px solid #3a3d45;background:#1b1d22}',
  '#skleg .o::before{background:#e8c36a;border-color:#fff3d6}#skleg .a::before{border-color:#e8c36a}',
  '#skbon{position:absolute;right:14px;top:84px;z-index:4;display:flex;flex-wrap:wrap;justify-content:flex-end;gap:5px;max-width:300px;pointer-events:none}',
  '#skbon em{font-style:normal;font-size:12px;padding:3px 9px;border-radius:99px;background:rgba(0,0,0,.45);border:1px solid rgba(255,255,255,.12);color:#e8d5aa}',
  '#skd{position:absolute;left:50%;bottom:16px;transform:translateX(-50%);z-index:5;width:min(580px,calc(100% - 24px));display:flex;gap:14px;align-items:center;padding:14px 16px;',
  ' background:linear-gradient(150deg,rgba(30,34,41,.97),rgba(14,16,20,.97));border:1px solid rgba(255,255,255,.12);border-left:5px solid var(--bc,#666);border-radius:18px;box-shadow:0 14px 40px rgba(0,0,0,.5);cursor:default}',
  '#skd .ic{flex:none;width:58px;height:58px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:28px;',
  ' background:radial-gradient(circle at 35% 28%,color-mix(in srgb,var(--bc,#888) 45%,#fff),color-mix(in srgb,var(--bc,#888) 75%,#222));border:3px solid #fff3d6;box-shadow:0 0 16px -2px var(--bc,#888)}',
  '#skd .tx{flex:1;min-width:0}',
  '#skd h4{margin:0;font-family:Fredoka,Inter,sans-serif;font-size:18px;color:#f0d9ad;letter-spacing:.02em}',
  '#skd p{margin:2px 0 0;font-size:13px;color:#b7c0cd;line-height:1.4}',
  '#skd .br{font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--bc);filter:brightness(1.4)}',
  '#skd .ef{display:inline-block;margin-top:6px;font-size:12px;padding:3px 10px;border-radius:99px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.14);color:#e8d5aa}',
  '#skd .rq{margin-top:5px;font-size:12px;color:#ffb98f}',
  '#skd button{flex:none;min-width:130px;padding:11px 14px;font-weight:700;border-radius:12px;background:linear-gradient(#e9c982,#c9a054);color:#1a1408;border:0}',
  '#skd button:disabled{background:#2a2e36;color:#8c95a3;opacity:1}',
  '#skd button.done{background:#d9d6cb;color:#15191f}',
  '#skd.empty{justify-content:center;color:#9aa6b6;font-size:14px;border-left-color:rgba(255,255,255,.12)}',
  '#skz{position:absolute;left:14px;top:84px;z-index:4;display:flex;flex-direction:column;gap:6px}',
  '#skz button{width:38px;height:38px;padding:0;font-size:18px;border-radius:10px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.12)}',
  '#skz button[data-f]{border:2px solid;font-size:16px}',
  '#skz hr{width:100%;border:0;border-top:1px solid rgba(255,255,255,.12);margin:2px 0}',
  '#sktoast{position:absolute;left:50%;bottom:112px;transform:translateX(-50%);z-index:6;padding:8px 14px;border-radius:12px;background:rgba(40,16,16,.95);border:1px solid #a24;color:#ffb3b3;font-size:13px;display:none;pointer-events:none}',
  '@media(max-width:1000px){#skleg{display:none}}',
  '@media(max-width:700px){.skbox b{font-size:24px}.skbox span{font-size:11px}.skbox{padding:7px 11px;top:8px}#skbon{top:62px;max-width:170px}#skz{top:62px}#skd{flex-wrap:wrap}#skd button{width:100%}}'
  ].join('\n');
  document.head.appendChild(st);
})();

/* --- elementy --- */
var skTab = 'map', skSel = null, skView = {z:1, x:0, y:0, nation:-1}, skSig = '', skMsgT = 0;
var game = document.getElementById('game'), hdEl = document.getElementById('hd');
var skEl = document.createElement('div'); skEl.id = 'sk';
skEl.innerHTML = '<div id="skg" class="skbox"><b id="skgv">0</b><span>Złota</span></div><div id="skc" class="skbox"><b id="skcv">0</b><span>Umiejętności</span></div>'
  + '<div id="skleg"><span class="o">Odblokowana</span><span class="a">Dostępna</span><span>Zablokowana</span></div><div id="skbon"></div>'
  + '<div id="skz"><button type="button" data-z="1" title="Przybliż">＋</button><button type="button" data-z="-1" title="Oddal">－</button><button type="button" data-z="0" title="Wyśrodkuj">⌖</button><hr>'
  + SK_ARMS.map(function(a){ return '<button type="button" data-f="' + a.k + '" title="' + SK_LBL[a.k][0] + '" style="border-color:' + SK_COL[a.k] + '">' + SK_LBL[a.k][1] + '</button>' }).join('') + '</div>'
  + '<div id="skw"></div><div id="sktoast"></div><div id="skd" class="empty"></div>';
game.insertBefore(skEl, document.getElementById('main').nextSibling);

function skMe(){ try{ return S ? meIdx() : -1 }catch(e){ return -1 } }

function skSetTab(t){
  if(t === skTab) return;
  skTab = t;
  game.classList.toggle('sk-on', t === 'sk');
  skBtnSync();
  if(t === 'sk'){ skView.nation = -1; skRefresh(true) }
  else { try{ render() }catch(e){} try{ window.dispatchEvent(new Event('resize')) }catch(e){} }
}

/* --- rysowanie drzewka --- */
function skFit(){
  var w = skEl.clientWidth || 800, h = skEl.clientHeight || 600;
  var z = Math.min(w, h - 40) / 2450;
  skView.z = Math.max(.2, Math.min(1.05, z));
  skView.x = w / 2; skView.y = h / 2 - 10;
}
function skApply(){ document.getElementById('skw').style.transform = 'translate(' + skView.x + 'px,' + skView.y + 'px) scale(' + skView.z + ')' }

function skStates(pi){
  var ni = S.pl[pi].ni, owned = {}, st = {};
  skOwnedList(pi).forEach(function(id){ owned[id] = 1 });
  var nodes = skTree(ni);
  nodes.forEach(function(n){
    if(owned[n.id]) st[n.id] = 'ow';
    else st[n.id] = n.par.some(function(q){ return q === 'hub' || owned[q] }) ? 'av' : 'lk';
  });
  return {nodes: nodes, st: st, owned: owned};
}

function skRefresh(force){
  if(!S || !S.pl) return;
  var pi = skMe(); if(pi < 0 || !S.pl[pi]) return;
  var p = S.pl[pi], ni = p.ni, D = SK_DATA[ni] || SK_DATA[0], col = (typeof N !== 'undefined' && N[ni]) ? N[ni].c : '#d6aa5b';
  var sig = [pi, ni, p.g || 0, (p.sk || []).join(','), skSel, skTab, mineTurn() ? 1 : 0].join('|');
  if(!force && sig === skSig) return;
  skSig = sig;
  var info = skStates(pi), nodes = info.nodes, st = info.st;
  skEl.style.setProperty('--nc', col);
  if(skView.nation !== ni){ skView.nation = ni; skFit(); skSel = null }
  var pos = {hub: {x: 0, y: 0}}; nodes.forEach(function(n){ pos[n.id] = n });
  var gold = p.g || 0, cntBr = {w: 0, e: 0, z: 0, d: 0}, totBr = {w: 0, e: 0, z: 0, d: 0};
  nodes.forEach(function(n){ totBr[n.br]++; if(st[n.id] === 'ow') cntBr[n.br]++ });
  var rings = '', under = '', over = '', html = '';
  [3, 5, 7, 9, 11].forEach(function(a){ rings += '<circle class="ring" r="' + (a * SK_STEP) + '"/>' });
  nodes.forEach(function(n){
    n.par.forEach(function(q){
      var a = pos[q], dx = n.x - a.x, dy = n.y - a.y, len = Math.hypot(dx, dy) || 1;
      var mx = (a.x + n.x) / 2, my = (a.y + n.y) / 2, px = -dy / len, py = dx / len, dot = px * mx + py * my;
      var bend = (dot > 1 ? 1 : dot < -1 ? -1 : 0) * len * .12;
      var d = 'M' + a.x + ' ' + a.y + ' Q' + (mx + px * bend) + ' ' + (my + py * bend) + ' ' + n.x + ' ' + n.y;
      var on = (q === 'hub' || st[q] === 'ow'), cls = on ? (st[n.id] === 'ow' ? 'ow' : (st[n.id] === 'av' ? 'av' : '')) : '';
      if(skSel === n.id || skSel === q) cls += ' hl';
      under += '<path class="lnb" d="' + d + '"/>';
      over += '<path class="ln ' + cls + '" style="--bc:' + SK_COL[n.br] + '" d="' + d + '"/>';
    });
  });
  html += '<div id="skbg"></div><svg viewBox="-1400 -1400 2800 2800">' + rings + under + over + '</svg>';
  SK_ARMS.forEach(function(arm){
    var d = 11.5 * SK_STEP, lb = SK_LBL[arm.k], pc = Math.round(100 * cntBr[arm.k] / totBr[arm.k]);
    html += '<div class="sklb" style="--bc:' + SK_COL[arm.k] + ';left:' + (arm.dx * d) + 'px;top:' + (arm.dy * d) + 'px">' + lb[1] + ' ' + lb[0] + '<small>' + D.br[arm.k] + '</small><span class="pg"><b style="width:' + pc + '%"></b></span><span class="pn">' + cntBr[arm.k] + '/' + totBr[arm.k] + '</span></div>';
  });
  html += '<div class="skhub' + (skSel === 'hub' ? ' sel' : '') + '" data-id="hub"><i>' + D.ic + '</i></div>';
  nodes.forEach(function(n){
    var s = st[n.id], cls = 'skn ' + s + (skSel === n.id ? ' sel' : '');
    if(n.idx === 12) cls += ' cap'; else if(n.idx === 3 || n.idx === 6 || n.idx === 9) cls += ' mid'; else if(n.idx > 12 && n.idx < 99) cls += ' sm';
    if(n.idx === 99) cls += ' sp';
    if(s === 'av' && gold < n.cost) cls += ' poor';
    html += '<div class="' + cls + '" data-id="' + n.id + '" style="left:' + n.x + 'px;top:' + n.y + 'px;--bc:' + SK_COL[n.br] + '"><i>' + n.ic + '</i>' + (s === 'ow' ? '<u>✔</u>' : '<s>' + n.cost + '</s>') + '<em>' + n.name + '</em></div>';
  });
  document.getElementById('skw').innerHTML = html;
  skApply();

  var cnt = (p.sk || []).length;
  document.getElementById('skgv').textContent = p.g || 0;
  document.getElementById('skcv').textContent = cnt + '/' + nodes.length;
  var chips = '';
  ['atk','def','fort','disc','inc','cinc','upk','vis','mov','hp','rng','crit','dmg','bmov','loot','amb','wall'].forEach(function(k){
    var v = skB(pi, k); if(!v) return;
    var t = {atk:'atak',def:'obrona',fort:'obrona w defensywie',disc:'tańsze jednostki',inc:'złota/turę',vis:'wzrok',mov:'ruch',hp:'HP jednostek',rng:'zasięg łuczników',crit:'szansa na krytyk',dmg:'obrażenia',bmov:'ruch w bitwie',loot:'złota za zabitego',amb:'atak w 1. turze',wall:'osłona murów',cinc:'złota za miasto/turę',upk:'taniej utrzymanie'}[k];
    chips += '<em>' + SK_ICON[k] + ' +' + v + ' ' + t + '</em>';
  });
  document.getElementById('skbon').innerHTML = chips;
  skDetail(pi, info);
  skBtnSync();
}

function skDetail(pi, info){
  var el = document.getElementById('skd'), p = S.pl[pi], ni = p.ni, D = SK_DATA[ni] || SK_DATA[0];
  if(!skSel){ el.className = 'empty'; el.style.removeProperty('--bc'); el.innerHTML = 'Wybierz umiejętność, aby zobaczyć szczegóły · Cztery ścieżki, każda ze specjalizacją · koszt rośnie z poziomem (25–80 ✦)'; return }
  el.className = '';
  if(skSel === 'hub'){
    var nn = N[ni]; el.style.setProperty('--bc', nn.c || '#d6aa5b');
    el.innerHTML = '<div class="ic">' + D.ic + '</div><div class="tx"><div class="br">Twoja nacja</div><h4>' + nn.n + '</h4><p>Bonus: ' + nn.b + ' · Wada: ' + nn.d + '<br>Rozwijaj cztery ścieżki: wojnę, gospodarkę, zwiad i obronę.</p></div>';
    return;
  }
  var n = info.nodes.filter(function(x){ return x.id === skSel })[0]; if(!n){ skSel = null; return skDetail(pi, info) }
  var s = info.st[n.id], gold = p.g || 0, my = mineTurn(), btn, req = '';
  el.style.setProperty('--bc', SK_COL[n.br]);
  if(s === 'lk'){
    var nm = n.par.map(function(q){ var x = info.nodes.filter(function(y){ return y.id === q })[0]; return x ? x.name : '' }).filter(Boolean);
    req = '<div class="rq">🔒 Wymaga: ' + nm.join(' lub ') + '</div>';
  }
  if(s === 'ow') btn = '<button class="done" disabled>✔ Odblokowana</button>';
  else if(s === 'lk') btn = '<button disabled>🔒 Zablokowana</button>';
  else if(!my) btn = '<button disabled>Czekaj na swoją turę</button>';
  else if(gold < n.cost) btn = '<button disabled>Brak złota (' + n.cost + ' ✦)</button>';
  else btn = '<button data-buy="' + n.id + '">Odblokuj · ' + n.cost + ' ✦</button>';
  el.innerHTML = '<div class="ic">' + n.ic + '</div><div class="tx"><div class="br">' + SK_LBL[n.br][1] + ' ' + SK_LBL[n.br][0] + ' · ' + D.br[n.br] + '</div><h4>' + n.name + '</h4><p>' + skDesc(n) + '</p>'
    + '<span class="ef">' + (s === 'ow' ? '✔ Odblokowana' : 'Koszt: ' + n.cost + ' ✦') + '</span>' + req + '</div>' + btn;
}

function skToast(t){
  var e = document.getElementById('sktoast'); e.textContent = t; e.style.display = 'block';
  clearTimeout(skMsgT); skMsgT = setTimeout(function(){ e.style.display = 'none' }, 2200);
}

function skBuy(id){
  if(!S || !mineTurn()) return skToast('To nie Twoja tura.');
  var pi = skMe(), p = S.pl[pi], info = skStates(pi);
  var n = info.nodes.filter(function(x){ return x.id === id })[0];
  if(!n || info.st[id] !== 'av') return skToast('Ta umiejętność jest niedostępna.');
  if((p.g || 0) < n.cost) return skToast('Za mało złota (' + n.cost + ').');
  p.g -= n.cost; (p.sk = p.sk || []).push(id);
  try{ sfx('build') }catch(e){}
  try{ save() }catch(e){}
  try{ render() }catch(e){}
  skRefresh(true);
}

/* --- interakcje: klik, przesuwanie, zoom --- */
var skDrag = null, skMoved = false;
skEl.addEventListener('pointerdown', function(e){
  if(e.target.closest('#skd,#skz')) return;
  skDrag = {x: e.clientX, y: e.clientY, vx: skView.x, vy: skView.y, id: e.pointerId}; skMoved = false;
});
skEl.addEventListener('pointermove', function(e){
  if(!skDrag) return;
  var dx = e.clientX - skDrag.x, dy = e.clientY - skDrag.y;
  if(!skMoved && Math.abs(dx) + Math.abs(dy) > 6){ skMoved = true; skEl.classList.add('drag'); try{ skEl.setPointerCapture(skDrag.id) }catch(x){} }
  if(skMoved){ skView.x = skDrag.vx + dx; skView.y = skDrag.vy + dy; skApply() }
});
function skUp(){ skDrag = null; skEl.classList.remove('drag') }
skEl.addEventListener('pointerup', skUp); skEl.addEventListener('pointercancel', skUp);
skEl.addEventListener('click', function(e){
  if(skMoved){ skMoved = false; return }
  var b = e.target.closest('button[data-buy]'); if(b){ skBuy(b.dataset.buy); return }
  var fb = e.target.closest('button[data-f]'); if(fb){ skFocus(fb.dataset.f); return }
  var z = e.target.closest('button[data-z]');
  if(z){ var v = +z.dataset.z; if(!v) skFit(); else skZoom(v > 0 ? 1.2 : 1 / 1.2, skEl.clientWidth / 2, skEl.clientHeight / 2); skApply(); return }
  var n = e.target.closest('.skn,.skhub');
  skSel = n ? n.dataset.id : null; skRefresh(true);
});
skEl.addEventListener('dblclick', function(e){
  var n = e.target.closest('.skn'); if(n && n.classList.contains('av') && mineTurn()) skBuy(n.dataset.id);
});
function skZoom(f, cx, cy){
  var nz = Math.max(.3, Math.min(1.8, skView.z * f)); f = nz / skView.z;
  skView.x = cx - (cx - skView.x) * f; skView.y = cy - (cy - skView.y) * f; skView.z = nz;
}
function skFocus(k){
  var arm = SK_ARMS.filter(function(a){ return a.k === k })[0]; if(!arm) return;
  var w = skEl.clientWidth || 800, h = skEl.clientHeight || 600;
  var z = Math.max(.35, Math.min(1, Math.min(w, h - 160) / 1500));
  skView.z = z; skView.x = w / 2 - arm.dx * 5.5 * SK_STEP * z; skView.y = (h - 100) / 2 - arm.dy * 5.5 * SK_STEP * z;
  var wd = document.getElementById('skw'); wd.classList.add('anim'); skApply();
  setTimeout(function(){ wd.classList.remove('anim') }, 500);
}
skEl.addEventListener('wheel', function(e){
  e.preventDefault(); var r = skEl.getBoundingClientRect();
  skZoom(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX - r.left, e.clientY - r.top); skApply();
}, {passive: false});
/* pinch (telefon) */
var skPts = {}, skPinch = 0;
skEl.addEventListener('pointerdown', function(e){ skPts[e.pointerId] = e });
skEl.addEventListener('pointermove', function(e){
  if(!skPts[e.pointerId]) return; skPts[e.pointerId] = e;
  var k = Object.keys(skPts); if(k.length !== 2){ skPinch = 0; return }
  var a = skPts[k[0]], b = skPts[k[1]], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  if(skPinch){ var r = skEl.getBoundingClientRect(); skZoom(d / skPinch, (a.clientX + b.clientX) / 2 - r.left, (a.clientY + b.clientY) / 2 - r.top); skApply(); skMoved = true }
  skPinch = d;
});
['pointerup', 'pointercancel'].forEach(function(t){ skEl.addEventListener(t, function(e){ delete skPts[e.pointerId]; skPinch = 0 }) });
window.addEventListener('resize', function(){ if(skTab === 'sk'){ skFit(); skApply() } });

/* --- przycisk „Umiejętności” w nagłówku (obok Statystyk) --- */
function skShow(){
  var inGame = getComputedStyle(game).display !== 'none' && S && S.pl && skMe() >= 0, isSpec = false;
  try{ isSpec = !!spec }catch(e){}
  return !!inGame && !isSpec;
}
function skBtnSync(){
  var hd = document.getElementById('hd'); if(!hd) return;
  var b = document.getElementById('skBtn'), show = skShow();
  if(!show){ if(b) b.remove(); return }
  if(!b || b.parentNode !== hd){
    if(b) b.remove();
    b = document.createElement('button'); b.type = 'button'; b.id = 'skBtn';
    b.onclick = function(){ skSetTab(skTab === 'sk' ? 'map' : 'sk') };
    var st = [].filter.call(hd.querySelectorAll('button'), function(x){ return (x.getAttribute('onclick') || '').indexOf('stats()') >= 0 })[0];
    if(st) hd.insertBefore(b, st); else hd.appendChild(b);
  }
  var txt = skTab === 'sk' ? '🗺️ Mapa' : '🌳 Umiejętności';
  if(b.textContent !== txt) b.textContent = txt;
  b.classList.toggle('on', skTab === 'sk');
  var can = false;
  try{ var pi = skMe(), p = S.pl[pi]; var _i = skStates(pi); can = mineTurn() && _i.nodes.some(function(n){ return _i.st[n.id] === 'av' && (p.g || 0) >= n.cost }) }catch(e){}
  b.classList.toggle('dot', can && skTab !== 'sk');
}
new MutationObserver(function(){ skBtnSync() }).observe(document.getElementById('hd'), {childList: true});

setInterval(function(){
  if(!skShow()){
    if(skTab === 'sk'){ skTab = 'map'; game.classList.remove('sk-on') }
    skBtnSync(); return;
  }
  skBtnSync(); skRefresh(false);
}, 250);
;
/* >>>>>>>>>> imperia-weather.js <<<<<<<<<< */
/* ==========================================================
   Imperia – pory roku i pogoda
   - Pora roku zmienia się co WX_LEN rund (rok = 4 pory).
   - Pogoda jest losowana deterministycznie z ziarna gry (S.wx) i numeru rundy,
     więc wszyscy gracze (online/lokalnie) widzą to samo, a zapis gry nie
     wymaga żadnych dodatkowych danych. Można też zajrzeć o 1 rundę w przód.
   Typy terenu: 2 Pustynia, 3 Las, 4 Góry, 5 Nizina, 6 Wybrzeże, 7 Bagna.
   ========================================================== */
var WX_LEN = 10; /* rund w jednej porze roku */

var WX_SEASONS = [
  {k:'spring', n:'Wiosna', ic:'🌱', desc:'Roztopy: bagna +1 koszt ruchu.', terr:{7:1}},
  {k:'summer', n:'Lato',   ic:'☀️', desc:'Długie dni: wzrok +1. Upał: pustynia +1 koszt ruchu.', vis:1, terr:{2:1}},
  {k:'autumn', n:'Jesień', ic:'🍂', desc:'Żniwa: +1 złota za każde miasto.', cityInc:1},
  {k:'winter', n:'Zima',   ic:'❄️', desc:'Opał i zapasy: −1 złota za każde 4 jednostki wojska. Góry +1 koszt ruchu.', terr:{4:1}, army:1}
];

var WX_TYPES = {
  clear:   {n:'Słonecznie', ic:'☀️', desc:'Bez zmian.'},
  rain:    {n:'Deszcz',     ic:'🌧️', desc:'Błoto: nizina, wybrzeże i bagna +1 koszt ruchu.', terr:{5:1,6:1,7:1}},
  storm:   {n:'Burza',      ic:'⛈️', desc:'Ruch −1, wzrok −1.', mov:1, vis:-1},
  fog:     {n:'Mgła',       ic:'🌫️', desc:'Wzrok −1.', vis:-1},
  heat:    {n:'Upał',       ic:'🔥', desc:'Pustynia +2 koszt ruchu.', terr:{2:2}},
  snow:    {n:'Śnieg',      ic:'🌨️', desc:'Las, góry i nizina +1 koszt ruchu.', terr:{3:1,4:1,5:1}},
  blizzard:{n:'Zamieć',     ic:'🌬️', desc:'Ruch −1, wzrok −1, góry +1 koszt ruchu.', mov:1, vis:-1, terr:{4:1}}
};

/* skumulowane szanse na pogodę w danej porze roku (kolejność = kolejność wpisów) */
var WX_ODDS = [
  [['clear',.40],['rain',.35],['fog',.15],['storm',.10]],
  [['clear',.50],['heat',.20],['rain',.15],['storm',.15]],
  [['clear',.30],['rain',.30],['fog',.30],['storm',.10]],
  [['clear',.30],['snow',.45],['fog',.10],['blizzard',.15]]
];

function wxSeed(s){ s = s || S; return ((s.wx != null ? s.wx : (s.w * 131 + s.h * 7 + 12345)) | 0); }
function wxRoll(seed, n){
  var x = (seed ^ Math.imul(n + 1, 0x9E3779B1)) >>> 0;
  x ^= x >>> 15; x = Math.imul(x, 0x85EBCA6B) >>> 0;
  x ^= x >>> 13; x = Math.imul(x, 0xC2B2AE35) >>> 0;
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}
function wxSeasonIdx(round){ return Math.floor((Math.max(1, round) - 1) / WX_LEN) % 4; }
function wxSeason(s, round){ s = s || S; return WX_SEASONS[wxSeasonIdx(round != null ? round : s.round)]; }
function wxKey(s, round){
  s = s || S; round = round != null ? round : s.round;
  if (round <= 1) return 'clear';           /* pierwsza runda zawsze spokojna */
  var odds = WX_ODDS[wxSeasonIdx(round)], r = wxRoll(wxSeed(s), round), acc = 0;
  for (var i = 0; i < odds.length; i++){ acc += odds[i][1]; if (r < acc) return odds[i][0]; }
  return 'clear';
}
function wxWeather(s, round){ return WX_TYPES[wxKey(s, round)]; }

/* ---------- efekty na rozgrywkę ---------- */
function wxMov(s){ s = s || S; var w = s ? wxWeather(s) : null; return w && w.mov ? w.mov : 0; }
function wxVis(s){
  s = s || S; if (!s) return 0;
  var se = wxSeason(s), w = wxWeather(s);
  return (se.vis || 0) + (w.vis || 0);
}
function wxTerr(t, s){
  s = s || S; if (!s) return 0;
  var se = wxSeason(s), w = wxWeather(s);
  return ((se.terr && se.terr[t]) || 0) + ((w.terr && w.terr[t]) || 0);
}
function wxInc(i, s){
  s = s || S; if (!s || !s.cities) return 0;
  var se = wxSeason(s), v = 0;
  if (se.cityInc) v += se.cityInc * s.cities.filter(function(c){ return c.o == i; }).length;
  if (se.army) v -= Math.ceil(milCount(i) / 4);
  return v;
}

/* ---------- interfejs ---------- */
function wxEffects(s){
  s = s || S;
  var se = wxSeason(s), w = wxWeather(s);
  return se.ic + ' ' + se.n + ': ' + se.desc + ' | ' + w.ic + ' ' + w.n + ': ' + w.desc;
}
function wxPill(){
  if (!S) return '';
  var se = wxSeason(), w = wxWeather();
  return '<span class="wx-pill" title="' + esc(wxEffects()) + '">' + se.ic + ' ' + se.n + ' · ' + w.ic + ' ' + w.n + '</span>';
}
function wxPanel(){
  if (!S) return '';
  var se = wxSeason(), w = wxWeather(), nx = wxWeather(S, S.round + 1);
  var day = ((S.round - 1) % WX_LEN) + 1, left = WX_LEN - day;
  var nextSe = WX_SEASONS[(wxSeasonIdx(S.round) + 1) % 4];
  return '<hr><b>Pogoda</b><div class="wx-box">' +
    '<div class="wx-now"><span class="wx-ic">' + w.ic + '</span><div><b>' + w.n + '</b><small>' + w.desc + '</small></div></div>' +
    '<div class="wx-row"><span class="wx-ic s">' + se.ic + '</span><div><b>' + se.n + '</b> <small>(runda ' + day + '/' + WX_LEN + ')</small><small>' + se.desc + '</small></div></div>' +
    '<div class="wx-fc">Następna runda: ' + nx.ic + ' ' + nx.n + ' · ' + nextSe.ic + ' ' + nextSe.n + ' za ' + (left + 1) + ' ' + (left + 1 === 1 ? 'rundę' : (left + 1) < 5 ? 'rundy' : 'rund') + '</div></div>';
}

/* komunikat przy zmianie rundy */
var _wxLast = null;
function wxAnnounce(){
  if (!S) return;
  var key = S.round;
  if (_wxLast === null){ _wxLast = key; return; }
  if (key === _wxLast) return;
  var prev = _wxLast; _wxLast = key;
  if (key < prev || spec) return;
  var se = wxSeason(), w = wxWeather(), newSeason = wxSeasonIdx(prev) !== wxSeasonIdx(key);
  try {
    showToast((newSeason ? se.ic + ' Nowa pora roku: ' + se.n + '! ' : '') + w.ic + ' ' + w.n + ' – ' + w.desc);
  } catch (e) {}
}

/* ---------- efekty wizualne (nakładka na mapę, nie blokuje klikania) ---------- */
var WXSIG = '', WXC = null, WXG = null, WXP = [], WXMODE = '', WXW = 0, WXH = 0, WXST = {flash: 0, next: 0}, WXT = 0, WXRUN = false;
var WX_TINT_SEASON = ['rgba(120,200,120,.025)', 'rgba(255,210,90,.035)', 'rgba(210,110,30,.06)', 'rgba(200,225,255,.09)'];
var WX_TINT_WEATHER = {clear:'', rain:'rgba(40,70,110,.12)', storm:'rgba(15,25,45,.25)', fog:'rgba(220,225,230,.22)',
  heat:'rgba(255,150,40,.07)', snow:'rgba(255,255,255,.05)', blizzard:'rgba(230,240,255,.18)'};

function wxReduced(){ try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }

function wxMake(k, w, h){
  var P = [], area = w * h, n = 0;
  if (k === 'rain') n = Math.min(260, Math.round(area / 5000));
  else if (k === 'storm') n = Math.min(420, Math.round(area / 3000));
  else if (k === 'snow') n = Math.min(160, Math.round(area / 9000));
  else if (k === 'blizzard') n = Math.min(300, Math.round(area / 5000));
  else if (k === 'fog') n = 7;
  else if (k === 'heat') n = 0;
  for (var i = 0; i < n; i++){
    P.push({x: Math.random() * w, y: Math.random() * h, z: .5 + Math.random() * .8, a: Math.random() * 6.28});
  }
  return P;
}
function wxSpawn(){ WXP = wxMake(WXMODE, WXW, WXH); }

function wxFrame(ts){
  if (!WXRUN) return;
  requestAnimationFrame(wxFrame);
  var wrap = document.getElementById('wrap'), game = document.getElementById('game');
  var inFz = (typeof FZ !== 'undefined' && FZ);
  if (!S || !wrap || !game || game.style.display === 'none' || document.hidden || inFz){
    if (WXC) WXC.style.display = 'none';
    wxBattleFx(ts, !!(S && inFz && !document.hidden && game && game.style.display !== 'none'));
    return;
  }
  wxBattleFx(ts, false);
  var rc = frameRect(wrap);
  if (rc.width < 10 || rc.height < 10){ WXC.style.display = 'none'; return; }
  var w = Math.round(rc.width), h = Math.round(rc.height);
  if (WXC.style.display !== 'block') WXC.style.display = 'block';
  var wk = rc.left + '|' + rc.top; if (WXC.__k !== wk){ WXC.__k = wk; WXC.style.left = rc.left + 'px'; WXC.style.top = rc.top + 'px'; }
  var key = wxKey();
  /* bez cząsteczek (słonecznie / upał / tryb ograniczonych animacji) nakładka jest statyczna – nie przerysowuj co klatkę */
  var still = key === 'clear' || key === 'heat' || wxReduced(), sig = w + 'x' + h + key + wxSeasonIdx(S.round) + '@' + Math.round(rc.left) + ',' + Math.round(rc.top);
  if (still && sig === WXSIG) return;
  WXSIG = still ? sig : '';
  if (w !== WXW || h !== WXH || key !== WXMODE){
    WXW = w; WXH = h; WXC.width = w; WXC.height = h; WXMODE = key; wxSpawn();
  }
  var dt = Math.min(.05, (ts - WXT) / 1000 || .016); WXT = ts;
  var g = WXG; g.clearRect(0, 0, w, h);
  wxDrawFx(g, w, h, key, ts, dt, WXP, WXST, wxSeasonIdx(S.round));
}

function wxDrawFx(g, w, h, key, ts, dt, P, F, sIdx){
  var st = WX_TINT_SEASON[sIdx], wt = WX_TINT_WEATHER[key];
  if (st){ g.fillStyle = st; g.fillRect(0, 0, w, h); }
  if (wt){ g.fillStyle = wt; g.fillRect(0, 0, w, h); }
  if (wxReduced()) return;
  var i, p;
  if (key === 'rain' || key === 'storm'){
    var sp = key === 'storm' ? 1100 : 760, sl = key === 'storm' ? .35 : .18;
    g.strokeStyle = 'rgba(190,215,255,.45)'; g.lineWidth = 1; g.beginPath();
    for (i = 0; i < P.length; i++){
      p = P[i]; p.y += sp * p.z * dt; p.x -= sp * sl * p.z * dt;
      if (p.y > h){ p.y = -20; p.x = Math.random() * (w + 120); }
      if (p.x < -20) p.x += w + 40;
      g.moveTo(p.x, p.y); g.lineTo(p.x + 9 * sl * p.z * 4, p.y - 14 * p.z);
    }
    g.stroke();
    if (key === 'storm'){
      if (ts > F.next){ F.flash = .28; F.next = ts + 3500 + Math.random() * 6000; }
      if (F.flash > .01){ g.fillStyle = 'rgba(235,240,255,' + F.flash.toFixed(3) + ')'; g.fillRect(0, 0, w, h); F.flash *= Math.pow(.02, dt); }
    }
  } else if (key === 'snow' || key === 'blizzard'){
    var bz = key === 'blizzard';
    g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath();
    for (i = 0; i < P.length; i++){
      p = P[i]; p.a += dt * 1.5;
      p.y += (bz ? 260 : 55) * p.z * dt;
      p.x += (bz ? -330 : Math.sin(p.a) * 22) * p.z * dt;
      if (p.y > h){ p.y = -6; p.x = Math.random() * w; }
      if (p.x < -6) p.x += w + 12;
      var r = (bz ? 1.3 : 1.8) * p.z;
      g.moveTo(p.x + r, p.y); g.arc(p.x, p.y, r, 0, 6.283);
    }
    g.fill();
  } else if (key === 'fog'){
    for (i = 0; i < P.length; i++){
      p = P[i]; p.x += 9 * p.z * dt; if (p.x > w + 220) p.x = -220;
      var R = 180 + p.z * 140, gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, R);
      gr.addColorStop(0, 'rgba(235,238,242,.16)'); gr.addColorStop(1, 'rgba(235,238,242,0)');
      g.fillStyle = gr; g.fillRect(p.x - R, p.y - R, R * 2, R * 2);
    }
  }
}

/* ---------- pogoda w bitwie: ta sama pogoda i pora roku co na mapie, nakładka wewnątrz okna bitwy (#fzw) ---------- */
var WXBC = null, WXBG = null, WXBP = [], WXBMODE = '', WXBW = 0, WXBH = 0, WXBSIG = '', WXBT = 0, WXBF = {flash: 0, next: 0};
function wxBattleFx(ts, on){
  var fw = document.getElementById('fzw');
  if (!on || !fw || !fw.classList.contains('on')){ if (WXBC && WXBC.style.display !== 'none') WXBC.style.display = 'none'; return; }
  var w = fw.clientWidth, h = fw.clientHeight;
  if (w < 10 || h < 10){ if (WXBC) WXBC.style.display = 'none'; return; }
  if (!WXBC || WXBC.parentNode !== fw){
    WXBC = document.createElement('canvas'); WXBC.id = 'wxbfx'; WXBC.setAttribute('aria-hidden', 'true');
    WXBC.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;';
    var fc = document.getElementById('fzc');
    if (fc && fc.parentNode === fw) fw.insertBefore(WXBC, fc.nextSibling); else fw.appendChild(WXBC);
    WXBG = WXBC.getContext('2d'); WXBSIG = ''; WXBMODE = '';
  }
  if (WXBC.style.display !== 'block') WXBC.style.display = 'block';
  var key = wxKey(), sIdx = wxSeasonIdx(S.round);
  var still = key === 'clear' || key === 'heat' || wxReduced(), sig = w + 'x' + h + key + sIdx;
  if (still && sig === WXBSIG) return;
  WXBSIG = still ? sig : '';
  if (w !== WXBW || h !== WXBH || key !== WXBMODE){
    WXBW = w; WXBH = h; WXBC.width = w; WXBC.height = h; WXBMODE = key; WXBP = wxMake(key, w, h);
  }
  var dt = Math.min(.05, (ts - WXBT) / 1000 || .016); WXBT = ts;
  WXBG.clearRect(0, 0, w, h);
  wxDrawFx(WXBG, w, h, key, ts, dt, WXBP, WXBF, sIdx);
}

function wxFx(){
  try { wxAnnounce(); } catch (e) {}
  if (WXC) return;
  WXC = document.createElement('canvas');
  WXC.id = 'wxfx';
  WXC.setAttribute('aria-hidden', 'true');
  document.body.appendChild(WXC);
  WXG = WXC.getContext('2d');
  WXRUN = true;
  requestAnimationFrame(wxFrame);
}
