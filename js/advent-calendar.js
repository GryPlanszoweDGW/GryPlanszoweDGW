/* ===== Kalendarz adwentowy DGW 🎄 =====
   Pojawia się tylko w trybie świątecznym (grudzień albo ?christmas=test) – nasłuchuje klasy
   .christmas-active na #hub, którą ustawia winter-event.js.
   Każde okienko 1–24 grudnia daje darmowe pączki 🍩 przez ECON.addDonuts (economy.js).
   Zapis: adventCalendar/{rok}/{uid}/{dzień} = true (transakcja, więc okienko otwiera się raz).
   Gdy reguły bazy blokują zapis, działa lokalnie (localStorage) – tak samo jak portfel w economy.js.
   Podgląd poza grudniem: ?christmas=test (opcjonalnie &advent=8 – „dziś” jest 8 grudnia). W podglądzie
   okienka tylko się otwierają wizualnie, bez nagród i bez zapisu. */
(() => {
  'use strict';
  const hub = document.getElementById('hub');
  if (!hub) return;

  /* ====== USTAWIENIA – tu zmieniasz nagrody ====== */
  const DAYS = 24;
  const BASE_DONUTS = [           /* pączki za okienko 1…24 (w okienku z monetami pączków nie ma – moneta zamiast pączków) */
    20, 25, 30, 20, 25,           /* 1–5   */
    100,                          /* 6 – Mikołajki 🎅 */
    30, 25, 20, 35, 25,           /* 7–11  */
    60,                           /* 12    */
    30, 25, 40, 25, 30, 35, 25, 40, 30, 45, 50, /* 13–23 */
    250                           /* 24 – Wigilia 🎁 */
  ];
  /* monety DGW 🪙: ile monet kryją kolejne „monetowe” okienka. W KTÓRYCH dniach – losuje się osobno dla każdego
     gracza (stałe dla jego konta, więc po odświeżeniu nic się nie zmienia). */
  const COIN_DOORS = [1, 1, 1, 3];
  const COIN_POOL = Array.from({ length: 23 }, (_, i) => i + 1).filter(d => d !== 6 && d !== 12); /* bez Mikołajek, 12 i Wigilii */
  const COIN_IMG = 'assets/dgw-coin.png';
  const LATE_OK = true;           /* true = zaległe okienka z poprzednich dni można otworzyć później */
  const PREVIEW_DAY = 12;         /* „dzisiejszy” dzień w podglądzie poza grudniem */
  const DONUT_IMG = 'assets/donut.png';
  const COLORS = ['#c0283f', '#1f7a55', '#2c5fb3', '#8e2f86', '#d9822b', '#1c8a9c'];
  const ORN = ['❄', '✦', '★', '❅', '✧', '🎄'];

  /* ====== style ====== */
  const css = document.createElement('style');
  css.textContent = `
.advent-btn{position:relative}
.advent-btn[hidden]{display:none!important}
.advent-btn.adv-ready{box-shadow:0 0 0 3px #ffd43b99,0 0 20px #ffd43b88}
.advent-btn .adv-dot{position:absolute;top:-7px;right:-7px;min-width:21px;height:21px;padding:0 5px;box-sizing:border-box;border-radius:999px;background:#ff3c56;color:#fff;border:2px solid #fff;font:700 12px/17px Fredoka,system-ui,sans-serif;text-align:center;animation:advPing 1.1s ease-in-out infinite alternate}
@keyframes advPing{to{transform:scale(1.22)}}

.adv-pop{position:fixed!important;inset:0!important;z-index:2000000!important;display:flex!important;visibility:visible!important;opacity:1;align-items:center;justify-content:center;box-sizing:border-box;padding:max(12px,env(safe-area-inset-top)) 12px max(12px,env(safe-area-inset-bottom));background:rgba(8,4,22,.82);-webkit-backdrop-filter:blur(5px);backdrop-filter:blur(5px);animation:advFade .25s ease-out}
@keyframes advFade{from{opacity:0}}
body:has(#adventPop) .winter-hidden-gift{display:none!important}
#econToast{z-index:2000020!important}
.adv-box{position:relative;box-sizing:border-box;width:min(680px,100%);max-height:100%;overflow-y:auto;overflow-x:hidden;border-radius:22px;padding:30px 18px 18px;color:#fff;font-family:Fredoka,system-ui,sans-serif;background:radial-gradient(120% 55% at 50% 0,#5a32a855,transparent 70%),linear-gradient(180deg,#2d1864,#1a1033);border:3px solid #ffffff33;box-shadow:6px 8px 0 #000a;animation:advPop .35s cubic-bezier(.2,.9,.3,1.2)}
@keyframes advPop{from{transform:translateY(18px) scale(.94);opacity:0}}
.adv-box::before{content:"";display:block;height:16px;margin:-22px -18px 12px;background:radial-gradient(circle at 10px 8px,#ff3c56 5px,transparent 6px),radial-gradient(circle at 35px 8px,#ffd65a 5px,transparent 6px),radial-gradient(circle at 60px 8px,#58e7a1 5px,transparent 6px),radial-gradient(circle at 85px 8px,#64baff 5px,transparent 6px);background-size:100px 16px;background-repeat:repeat-x;animation:advBlink 1.8s ease-in-out infinite alternate}
@keyframes advBlink{from{opacity:.55}}
.adv-x{position:absolute;top:26px;right:12px;width:38px;height:38px;box-sizing:border-box;display:grid;place-items:center;padding:0;margin:0;border-radius:50%;border:2px solid #ffffff44;background:#ffffff14;color:#fff;font-size:1.1rem;font-weight:700;cursor:pointer;line-height:1;box-shadow:none}
.adv-x svg{display:block;width:16px;height:16px;pointer-events:none}
.adv-x:hover,.adv-x:active{transform:none;box-shadow:none}
.adv-x:hover{background:#ffffff2e}
.adv-head{text-align:center;padding:0 40px}
.adv-head h2{margin:0;font-family:'Bowlby One',Fredoka,system-ui,sans-serif;font-weight:400;font-size:clamp(1.25rem,5vw,1.75rem);letter-spacing:.02em;color:#ffe184;text-shadow:0 3px 0 #0008}
.adv-sub{margin:6px 0 0;font-size:1rem;opacity:.9}
.adv-sub img{width:22px;height:22px;vertical-align:-5px}
.adv-stats{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin:14px 0 10px}
.adv-chip{display:inline-flex;align-items:center;gap:6px;padding:6px 14px;border-radius:999px;background:#ffffff14;border:2px solid #ffffff2e;font-weight:700;font-size:.98rem;font-variant-numeric:tabular-nums}
.adv-chip img{width:22px;height:22px}
.adv-chip[hidden]{display:none}
.adv-bar{height:12px;border-radius:999px;background:#ffffff1f;overflow:hidden;border:2px solid #ffffff22}
.adv-bar i{display:block;height:100%;width:0;border-radius:999px;background:linear-gradient(90deg,#ffd43b,#ff7a3c);transition:width .6s ease}
.adv-say{min-height:1.5em;margin:12px 6px;text-align:center;font-size:1rem;font-weight:600;color:#ffe9a8}
.adv-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
@media(min-width:560px){.adv-grid{grid-template-columns:repeat(6,1fr);gap:12px}}

.adv-door{position:relative;aspect-ratio:1/1;padding:0;border:0;background:none;color:inherit;font:inherit;cursor:pointer;perspective:700px;border-radius:14px;-webkit-tap-highlight-color:transparent}
.adv-door:focus-visible{outline:3px solid #fff;outline-offset:3px}
.adv-in{position:absolute;inset:0;box-sizing:border-box;border-radius:14px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;background:radial-gradient(circle at 50% 38%,#ffe9a455,transparent 66%),#2a1a55;border:3px solid #ffffff2a;box-shadow:inset 0 4px 14px #0009}
.adv-r{display:flex;flex-direction:column;align-items:center;gap:2px}
.adv-in img{width:clamp(28px,11vw,48px);height:auto;filter:drop-shadow(0 3px 3px #0008)}
.adv-cl{display:flex;flex-direction:column;align-items:center}
.adv-cl-row{display:flex;justify-content:center;align-items:center}
.adv-cl-row.bot{margin-top:-7px}
.adv-in .adv-cl img,.adv-in .adv-cl-row img{width:clamp(24px,9vw,38px)}
.adv-in .adv-cl-row img+img{margin-left:-5px}
.adv-in .adv-cl-row img:nth-child(odd){transform:rotate(-9deg)}
.adv-in .adv-cl-row img:nth-child(even){transform:rotate(8deg)}
.adv-cl .adv-emo{font-size:clamp(1.15rem,5vw,1.7rem)}
.adv-door.mystery .adv-r{display:none}
.adv-door.mystery .adv-in::after{content:'🎁';font-size:clamp(1.4rem,6vw,2.2rem);line-height:1}
.adv-emo{font-size:clamp(1.4rem,6vw,2.2rem);line-height:1}
.adv-in b{font-size:clamp(.85rem,3.4vw,1.15rem);color:#ffe184;font-weight:700}
.adv-face{position:absolute;inset:0;box-sizing:border-box;border-radius:14px;border:3px solid #00000040;overflow:hidden;display:flex;align-items:center;justify-content:center;transform-origin:left center;backface-visibility:hidden;-webkit-backface-visibility:hidden;transition:transform .85s cubic-bezier(.25,.8,.25,1),filter .3s;background:repeating-linear-gradient(45deg,#ffffff14 0 8px,transparent 8px 16px),linear-gradient(135deg,#ffffff30,transparent 50%),var(--c);box-shadow:3px 4px 0 #000a}
.adv-face::after{content:"";position:absolute;right:7px;top:50%;width:9px;height:9px;margin-top:-4px;border-radius:50%;background:#ffd66b;box-shadow:inset -1px -2px 0 #b4862a,0 1px 2px #0007}
.adv-num{font-family:'Bowlby One',Fredoka,system-ui,sans-serif;font-size:clamp(1.3rem,6vw,2rem);color:#fff;text-shadow:0 3px 0 #0006}
.adv-orn{position:absolute;top:3px;left:6px;font-size:.8rem;opacity:.85}
.adv-tag,.adv-lock,.adv-pip{display:none;position:absolute}
.adv-tag{bottom:4px;left:50%;transform:translateX(-50%);padding:1px 7px;border-radius:999px;background:#ffd43b;color:#3a2200;font-size:.62rem;font-weight:700;letter-spacing:.04em}
.adv-lock{bottom:3px;left:5px;font-size:.85rem}
.adv-pip{top:5px;right:5px;width:10px;height:10px;border-radius:50%;background:#ffd43b;box-shadow:0 0 8px #ffd43b}
.adv-door.today .adv-tag,.adv-door.locked .adv-lock,.adv-door.ready .adv-pip{display:block}
.adv-door.open .adv-tag,.adv-door.open .adv-pip{display:none}
.adv-door.open .adv-face{transform:rotateY(-114deg)}
.adv-door:not(.locked):not(.open):hover .adv-face{transform:rotateY(-14deg)}
.adv-door.locked{cursor:not-allowed}
.adv-door.locked .adv-face{filter:saturate(.3) brightness(.62)}
.adv-door.today:not(.open) .adv-face{animation:advGlow 1.3s ease-in-out infinite alternate}
@keyframes advGlow{from{box-shadow:3px 4px 0 #000a,0 0 0 0 #ffd43b00}to{box-shadow:3px 4px 0 #000a,0 0 18px 4px #ffd43bcc}}
.adv-door.shake{animation:advShake .4s}
@keyframes advShake{25%{transform:translateX(-5px)}50%{transform:translateX(5px)}75%{transform:translateX(-3px)}}
.adv-fx{position:fixed;left:0;top:0;width:0;height:0;z-index:2000010;pointer-events:none}
.adv-p{position:absolute;left:0;top:0;font-size:20px;line-height:1;animation:advP .95s ease-out forwards}
@keyframes advP{from{transform:translate(-50%,-50%) scale(.4);opacity:1}to{transform:translate(calc(-50% + var(--dx)),calc(-50% + var(--dy))) rotate(var(--r)) scale(1.15);opacity:0}}
@media(prefers-reduced-motion:reduce){.adv-face,.adv-bar i{transition:none}.adv-box,.adv-pop,.adv-box::before,.advent-btn .adv-dot,.adv-door.today:not(.open) .adv-face{animation:none}}
`;
  document.head.append(css);

  /* ====== narzędzia ====== */
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null && text !== '') e.textContent = text; return e; };
  const fmt = n => Number(n || 0).toLocaleString('pl-PL');
  const plural = (n, one, few, many) => n === 1 ? one : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)) ? few : many;
  const rwImg = (src, alt, emo) => { const i = new Image(); i.src = src; i.alt = alt; i.draggable = false; i.onerror = () => i.replaceWith(el('span', 'adv-emo', emo)); return i; };
  const donutImg = () => rwImg(DONUT_IMG, 'pączki', '🍩');
  const coinImg = () => rwImg(COIN_IMG, 'DGW', '🪙');
  const coinsOf = d => coinPlan[d] | 0;
  const donutsOf = d => coinsOf(d) ? 0 : BASE_DONUTS[d - 1];
  /* losowanie dni z monetami: to samo konto + rok = zawsze ten sam układ */
  function makePlan(seed) {
    let h = 2166136261;
    for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    const rnd = () => { h = (h + 0x6D2B79F5) | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const a = COIN_POOL.slice(), o = {};
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    COIN_DOORS.forEach((n, i) => { o[a[i]] = n; });
    return o;
  }
  /* grafiki monet w otwartych drzwiczkach: 1 = jedna, 2 = dwie, 3 = trzy w „piramidce” */
  function coinCluster(n) {
    const w = el('span', 'adv-r');
    if (n >= 3) {
      const cl = el('span', 'adv-cl'), top = el('span', 'adv-cl-row'), bot = el('span', 'adv-cl-row bot');
      top.append(coinImg()); bot.append(coinImg(), coinImg()); cl.append(top, bot); w.append(cl);
    } else if (n === 2) { const row = el('span', 'adv-cl adv-cl-row'); row.append(coinImg(), coinImg()); w.append(row); }
    else w.append(coinImg());
    return w;
  }
  function fillInner(inner, d) {
    inner.replaceChildren();
    const dn = donutsOf(d), c = coinsOf(d);
    if (dn > 0) { const r1 = el('span', 'adv-r'); r1.append(donutImg(), el('b', '', '+' + dn)); inner.append(r1); }
    if (c) inner.append(coinCluster(c)); /* bez liczby – ile monet, gracz widzi po grafikach i w komunikacie po otwarciu */
  }
  const coinWord = n => plural(n, 'moneta', 'monety', 'monet') + ' DGW';
  /* „250 pączków i 3 monety DGW” (z plusami: „+250 pączków i +3 monety DGW”) */
  const rewardText = (d, plus) => {
    const pl = plus ? '+' : '', parts = [];
    if (donutsOf(d) > 0) parts.push(pl + donutsOf(d) + ' pączków');
    if (coinsOf(d)) parts.push(pl + coinsOf(d) + ' ' + coinWord(coinsOf(d)));
    return parts.join(' i ');
  };

  /* stała, „pomieszana” kolejność okienek (taka sama dla wszystkich graczy) */
  const ORDER = (() => {
    const a = Array.from({ length: DAYS }, (_, i) => i + 1); let s = 2412;
    const rnd = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  })();

  /* data wg czasu serwera Firebase (trudniej oszukać zegarem w telefonie) i strefy Europe/Warsaw */
  let offset = 0, offsetBound = false;
  const dtf = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Warsaw', year: 'numeric', month: 'numeric', day: 'numeric' });
  function info() {
    const p = {};
    for (const x of dtf.formatToParts(new Date(Date.now() + offset))) p[x.type] = +x.value;
    if (p.month === 12) return { year: p.year, day: Math.min(p.day, DAYS), preview: false };
    const q = parseInt(new URLSearchParams(location.search).get('advent'), 10);
    return { year: p.year, day: isFinite(q) ? Math.max(0, Math.min(DAYS, q)) : PREVIEW_DAY, preview: true };
  }

  /* ====== stan ====== */
  let coinPlan = {}, planId = '';
  let christmas = false, uid = '', ykey = 0, remote = {}, local = {}, prev = {}, loaded = false, busy = false;
  let ref = null, lst = null, pop = null, grid = null, sayText = '', sayUntil = 0, sayTimer = 0, lastBtnKey = '';
  const lkey = () => 'advent_' + ykey + '_' + uid;
  const readLocal = () => { try { return JSON.parse(localStorage.getItem(lkey()) || '{}') || {}; } catch (e) { return {}; } };
  const writeLocal = o => { try { localStorage.setItem(lkey(), JSON.stringify(o)); } catch (e) {} };
  const isOpen = d => remote[d] === true || local[d] === true || prev[d] === true;
  const openedDays = () => Array.from({ length: DAYS }, (_, i) => i + 1).filter(isOpen);
  const canOpen = (d, I) => d <= I.day && (LATE_OK || d === I.day);

  /* ====== przycisk w hubie ====== */
  const btn = el('button', 'lgbtn advent-btn'); btn.type = 'button'; btn.hidden = true;
  (document.querySelector('.winter-counter') || document.getElementById('randomGameBtn') || hub.lastElementChild).after(btn);
  btn.onclick = () => open();

  function refreshBtn() {
    btn.hidden = !christmas;
    if (!christmas) { lastBtnKey = ''; return; }
    const I = info(), n = openedDays().length;
    let ready = 0;
    if (uid && loaded && !I.preview) for (let d = 1; d <= DAYS; d++) if (!isOpen(d) && canOpen(d, I)) ready++;
    const key = [n, ready, uid && loaded ? 1 : 0].join('|');
    if (key === lastBtnKey) return;
    lastBtnKey = key;
    btn.textContent = '🎄 Kalendarz adwentowy' + (uid && loaded ? ' ' + n + '/' + DAYS : '');
    btn.classList.toggle('adv-ready', ready > 0);
    if (ready > 0) btn.append(el('i', 'adv-dot', String(ready)));
  }

  /* ====== konto i dane ====== */
  function syncAccount() {
    if (typeof fbDB !== 'undefined' && fbDB && !offsetBound) {
      offsetBound = true;
      try { fbDB.ref('.info/serverTimeOffset').on('value', s => { offset = Number(s.val()) || 0; refresh(); }); } catch (e) {}
    }
    const next = (typeof ACC !== 'undefined' && ACC.user) ? ACC.user.uid : '';
    const y = info().year;
    if (next === uid && y === ykey) return;
    if (ref && lst) ref.off('value', lst);
    ref = null; lst = null; uid = next; ykey = y; planId = (uid || 'gosc') + '-advent-' + ykey; coinPlan = makePlan(planId); remote = {}; loaded = false; local = uid ? readLocal() : {};
    if (uid && typeof fbDB !== 'undefined' && fbDB) {
      const owner = uid;
      ref = fbDB.ref('adventCalendar/' + ykey + '/' + uid);
      lst = s => { if (uid !== owner) return; remote = s.val() || {}; loaded = true; refresh(); };
      ref.on('value', lst, e => { if (uid !== owner) return; console.warn('Kalendarz adwentowy:', e.message); remote = {}; loaded = true; refresh(); });
    } else loaded = true;
    refresh();
  }

  /* ====== okno kalendarza ====== */
  function say(msg) {
    sayText = msg; sayUntil = Date.now() + 4500;
    clearTimeout(sayTimer); sayTimer = setTimeout(paint, 4600);
    paint();
  }
  function hint(I, n) {
    if (I.preview) return '🧪 Podgląd poza grudniem – okienka nie dają pączków.';
    if (!uid) return 'Zaloguj się, żeby odbierać darmowe pączki – kliknij dowolne okienko.';
    if (!loaded) return 'Wczytywanie kalendarza…';
    if (n >= DAYS) return '🎅 Wszystkie okienka otwarte! Wesołych Świąt!';
    if (!isOpen(I.day)) return '🎁 Dziś czeka na Ciebie okienko ' + I.day + '!';
    let k = 0;
    if (LATE_OK) for (let d = 1; d < I.day; d++) if (!isOpen(d)) k++;
    return k ? 'Dzisiejsze okienko odebrane! Zostało ' + k + ' zaległ' + plural(k, 'e okienko', 'e okienka', 'ych okienek') + '.' : 'Dzisiejsze okienko odebrane – wróć jutro po kolejne pączki!';
  }
  function paint() {
    if (!pop) return;
    const I = info(), n = openedDays().length;
    let sum = 0, csum = 0;
    for (const b of grid.children) {
      const d = +b.dataset.day, open = isOpen(d), avail = canOpen(d, I);
      b.classList.toggle('open', open);
      b.classList.toggle('mystery', open && I.preview && !(typeof ACC !== 'undefined' && ACC.admin));
      b.classList.toggle('today', d === I.day);
      b.classList.toggle('locked', d > I.day);
      b.classList.toggle('ready', !open && avail && uid && loaded && !I.preview);
      b.setAttribute('aria-label', 'Okienko ' + d + ': ' + (open ? 'otwarte, ' + rewardText(d) : d > I.day ? 'zablokowane do ' + d + ' grudnia' : d === I.day ? 'dzisiejsze, do otwarcia' : 'do otwarcia'));
      if (open) { sum += donutsOf(d); csum += coinsOf(d); }
      if (b.dataset.plan !== planId) { fillInner(b.querySelector('.adv-in'), d); b.dataset.plan = planId; }
    }
    pop.querySelector('#advCount').textContent = '🎄 Otwarte: ' + n + ' / ' + DAYS;
    pop.querySelector('#advSum').innerHTML = '<img src="' + DONUT_IMG + '" alt="" onerror="this.replaceWith(document.createTextNode(\'🍩\'))"> ' + fmt(sum) + ' zdobyte';
    const cc = pop.querySelector('#advCoin'); cc.hidden = !csum;
    cc.innerHTML = '<img src="' + COIN_IMG + '" alt="" onerror="this.replaceWith(document.createTextNode(\'🪙\'))"> ' + fmt(csum) + ' DGW';
    pop.querySelector('.adv-bar i').style.width = (n / DAYS * 100) + '%';
    pop.querySelector('.adv-say').textContent = Date.now() < sayUntil ? sayText : hint(I, n);
  }
  function refresh() { refreshBtn(); paint(); }

  function open() {
    try { openUnsafe(); } catch (e) { console.error('Kalendarz adwentowy – nie udało się otworzyć:', e); if (pop) { pop.remove(); pop = null; grid = null; document.removeEventListener('keydown', onKey); } }
  }
  function openUnsafe() {
    if (pop) return;
    pop = el('div', 'adv-pop'); pop.id = 'adventPop';
    pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-modal', 'true'); pop.setAttribute('aria-label', 'Kalendarz adwentowy');
    pop.innerHTML = '<div class="adv-box"><button type="button" class="adv-x" aria-label="Zamknij"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5L19 19M19 5L5 19" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg></button>'
      + '<div class="adv-head"><h2>🎄 Kalendarz adwentowy</h2><p class="adv-sub">Codziennie nowe okienko – darmowe pączki <img src="' + DONUT_IMG + '" alt="" onerror="this.replaceWith(document.createTextNode(\'🍩\'))"> – a w kilku okienkach czekają monety DGW <img src="' + COIN_IMG + '" alt="" onerror="this.replaceWith(document.createTextNode(\'🪙\'))">!</p></div>'
      + '<div class="adv-stats"><span class="adv-chip" id="advCount"></span><span class="adv-chip" id="advSum"></span><span class="adv-chip" id="advCoin" hidden></span></div>'
      + '<div class="adv-bar"><i></i></div><p class="adv-say" aria-live="polite"></p><div class="adv-grid"></div>'
      + '</div>';
    grid = pop.querySelector('.adv-grid');
    for (const d of ORDER) {
      const b = el('button', 'adv-door'); b.type = 'button'; b.dataset.day = d;
      const inner = el('span', 'adv-in'); fillInner(inner, d); b.dataset.plan = planId;
      const face = el('span', 'adv-face'); face.style.setProperty('--c', COLORS[d % COLORS.length]);
      face.append(el('span', 'adv-orn', ORN[d % ORN.length]), el('span', 'adv-num', String(d)), el('span', 'adv-tag', 'DZIŚ'), el('span', 'adv-lock', '🔒'), el('span', 'adv-pip'));
      b.append(inner, face);
      b.onclick = () => onDoor(d, b);
      grid.append(b);
    }
    pop.onclick = e => { if (e.target === pop) close(); };
    pop.querySelector('.adv-x').onclick = close;
    document.addEventListener('keydown', onKey);
    document.body.append(pop);
    paint();
    pop.querySelector('.adv-x').focus({ preventScroll: true });
  }
  function close() {
    if (!pop) return;
    document.removeEventListener('keydown', onKey);
    clearTimeout(sayTimer); sayUntil = 0;
    pop.remove(); pop = null; grid = null;
    if (!btn.hidden) btn.focus({ preventScroll: true });
  }
  const onKey = e => { if (e.key === 'Escape') close(); };

  /* konfetti z pączków przy otwarciu */
  function fx(door, reward, coins) {
    if (!pop) return;
    const r = door.getBoundingClientRect(), box = el('div', 'adv-fx');
    box.style.left = (r.left + r.width / 2) + 'px'; box.style.top = (r.top + r.height / 2) + 'px';
    const sym = coins ? [reward > 0 ? '🍩' : '🪙', '🪙', '✨', '🪙', '⭐'] : ['🍩', '🍩', '✨', '⭐', '❄'];
    for (let i = 0; i < (reward >= 100 || coins >= 3 ? 26 : 14); i++) {
      const p = el('span', 'adv-p', sym[i % sym.length]), a = Math.random() * Math.PI * 2, dist = 55 + Math.random() * 90;
      p.style.cssText = '--dx:' + Math.cos(a) * dist + 'px;--dy:' + (Math.sin(a) * dist - 25) + 'px;--r:' + (Math.random() * 540 - 270) + 'deg;animation-delay:' + Math.random() * .12 + 's';
      box.append(p);
    }
    pop.append(box); setTimeout(() => box.remove(), 1300);
  }
  const shake = b => { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); };

  async function onDoor(d, door) {
    if (busy) return;
    const I = info(), reward = donutsOf(d), coins = coinsOf(d);
    if (!canOpen(d, I)) { shake(door); say(d > I.day ? '🔒 To okienko otworzy się ' + d + ' grudnia.' : 'To okienko było tylko na ' + d + ' grudnia.'); return; }
    if (isOpen(d)) { say('To okienko już otwarte – odebrano ' + rewardText(d) + '.'); return; }
    if (I.preview) { prev[d] = true; paint(); fx(door, reward, coinsOf(d)); say('🧪 Podgląd: w grudniu w tym okienku czeka ' + ((typeof ACC !== 'undefined' && ACC.admin) ? rewardText(d, true) : 'niespodzianka 🎁') + '.'); return; }
    if (!uid) { close(); if (typeof accOpen === 'function') accOpen('login'); return; }
    if (!loaded) { say('Chwileczkę, wczytuję kalendarz…'); return; }
    if (!window.ECON) { say('Portfel pączków jest niedostępny – odśwież stronę.'); return; }
    busy = true;
    try {
      /* 1) atomowo zapisz, że okienko jest otwarte (nie da się go odebrać dwa razy) */
      let how = '';
      if (ref) {
        try {
          const r = await ref.child(String(d)).transaction(v => v === true ? undefined : true);
          if (!r.committed) { say('To okienko jest już otwarte.'); return; }
          how = 'remote';
        } catch (e) { console.warn('Kalendarz adwentowy (zapis):', e.message); }
      }
      if (!how) {
        if (local[d] === true) { say('To okienko jest już otwarte.'); return; }
        local[d] = true; writeLocal(local); how = 'local';
      }
      /* 2) dopiero potem wypłać pączki; jeśli się nie uda, cofnij zapis */
      let ok = reward <= 0;
      if (reward > 0) { try { ok = await window.ECON.addDonuts(reward, 'kalendarz adwentowy'); } catch (e) {} }
      if (ok && coins) {
        let okC = false;
        try { okC = typeof window.ECON.addDgw === 'function' && await window.ECON.addDgw(coins, 'kalendarz adwentowy'); } catch (e) {}
        if (!okC) { if (reward > 0) { try { await window.ECON.spendDonuts(reward); } catch (e) {} } ok = false; } /* cofnij pączki, żeby nagroda była w całości albo wcale */
      }
      if (!ok) {
        if (how === 'remote') { try { await ref.child(String(d)).remove(); } catch (e) {} delete remote[d]; }
        else { delete local[d]; writeLocal(local); }
        paint(); say('Nie udało się dodać nagrody – spróbuj jeszcze raz.');
        return;
      }
      if (how === 'remote') remote[d] = true;
      paint(); refreshBtn(); fx(door, reward, coins);
      say(d === DAYS ? '🎅 Wesołych Świąt! ' + rewardText(d, true) + '!' : '🎉 Okienko ' + d + ': ' + rewardText(d, true) + '!');
    } finally { busy = false; }
  }

  /* ====== podpięcie pod tryb świąteczny ====== */
  function syncMode() {
    const on = hub.classList.contains('christmas-active');
    if (on === christmas) return;
    christmas = on;
    if (!on) close();
    lastBtnKey = ''; refresh();
  }
  new MutationObserver(syncMode).observe(hub, { attributes: true, attributeFilter: ['class'] });
  setInterval(() => { syncAccount(); syncMode(); if (christmas) refresh(); }, 800);
  /* ====== panel admina: podgląd trybu świątecznego ======
     winter-event.js co 350 ms sprawdza ?christmas=test w adresie strony, więc podgląd to po prostu
     dopisanie / usunięcie tego parametru (history.replaceState – bez przeładowania strony).
     Dotyczy tylko tej karty przeglądarki admina; inni gracze nic nie widzą. */
  const urlFlag = k => new URLSearchParams(location.search).get(k);
  const previewOn = () => urlFlag('christmas') === 'test';
  function setParam(k, v) {
    const u = new URL(location.href);
    if (v == null) u.searchParams.delete(k); else u.searchParams.set(k, v);
    try { history.replaceState(history.state, '', u.toString()); } catch (e) { location.href = u.toString(); }
  }
  function adminPreviewOpen() {
    if (typeof ACC === 'undefined' || !ACC.admin) return;
    if (typeof msgClose === 'function') msgClose();
    const d = el('div'); d.id = 'msgpop'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
    d.onclick = e => { if (e.target === d && typeof msgClose === 'function') msgClose(); };
    const box = el('div', 'accbox'); d.append(box); document.body.append(d);
    const act = (label, fn, cls, disabled) => { const b = el('button', 'lgbtn' + (cls ? ' ' + cls : ''), label); b.type = 'button'; b.disabled = !!disabled; b.onclick = fn; return b; };
    function draw() {
      const realDec = !info().preview, on = previewOn();
      box.replaceChildren();
      box.append(el('h2', '', '🎄 Podgląd trybu świątecznego'));
      box.append(el('p', 'lgnote', realDec
        ? 'Jest grudzień – tryb świąteczny i kalendarz adwentowy działają już dla wszystkich, z prawdziwą datą. Podgląd nie jest potrzebny.'
        : 'Tryb świąteczny włącza się sam w grudniu. Tu możesz obejrzeć go wcześniej: choinka, śnieg, Mikołaj i kalendarz adwentowy. Zmiana dotyczy tylko Ciebie (do adresu strony dodawane jest ?christmas=test), inni gracze nic nie zobaczą, a okienka kalendarza nie dają w podglądzie pączków.'));
      const st = el('p', 'lgnote'); st.append('Podgląd: ', el('b', '', on ? 'WŁĄCZONY' : 'wyłączony')); box.append(st);
      const r1 = el('div', 'lgrow');
      r1.append(act(on ? '⏹ Wyłącz podgląd' : '▶ Włącz podgląd trybu świątecznego', () => { setParam('christmas', on ? null : 'test'); draw(); }, on ? '' : 'go'));
      box.append(r1);
      /* który dzień ma być „dzisiejszy” w kalendarzu (tylko poza grudniem) */
      const r2 = el('div', 'lgrow'), lab = el('label', '', 'Dzień w kalendarzu (podgląd) '), sel = el('select');
      sel.style.cssText = 'font:inherit;padding:7px 12px;border-radius:6px;border:2px solid #52715d;background:#07150f;color:#fff;max-width:100%';
      const cur = parseInt(urlFlag('advent'), 10);
      for (let n = 1; n <= DAYS; n++) { const o = el('option', '', n + ' grudnia'); o.value = n; if (n === (isFinite(cur) ? cur : PREVIEW_DAY)) o.selected = true; sel.append(o); }
      sel.disabled = realDec;
      sel.onchange = () => setParam('advent', sel.value);
      lab.append(sel); r2.append(lab); box.append(r2);
      const r3 = el('div', 'lgrow');
      r3.append(
        act('🎄 Otwórz kalendarz', () => { if (typeof msgClose === 'function') msgClose(); setTimeout(open, 0); }, '', !(on || realDec)),
        act('← Panel admina', () => window.adminPanelOpen && window.adminPanelOpen()),
        act('Zamknij', () => typeof msgClose === 'function' && msgClose())
      );
      box.append(r3);
      if (on) box.append(el('p', 'lgnote', 'Dekoracje i przycisk „Kalendarz adwentowy” pojawiają się w ciągu ułamka sekundy.'));
    }
    draw();
  }
  const origAdmin = window.adminPanelOpen;
  if (typeof origAdmin === 'function') {
    window.adminPanelOpen = function (...args) {
      const r = origAdmin.apply(this, args);
      if (typeof ACC !== 'undefined' && ACC.admin) {
        const row = document.querySelector('#msgpop .accbox .lgrow');
        if (row && !row.querySelector('.adv-admin-btn')) { const b = el('button', 'lgbtn adv-admin-btn', '🎄 Podgląd świąt'); b.type = 'button'; b.onclick = adminPreviewOpen; row.append(b); }
      }
      return r;
    };
  }
  window.adminChristmasPreviewOpen = adminPreviewOpen;

  window.adventCalendarOpen = open;
  syncAccount(); syncMode();
})();
