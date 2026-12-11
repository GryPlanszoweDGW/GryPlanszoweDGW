/* ===== EKONOMIA: pączki 🍩 (waluta podstawowa) i monety DGW (premium) =====
   Dane: users/{uid}/wallet = {donuts,dgw,last,days}
   Gdy reguły bazy blokują zapis, portfel działa lokalnie (localStorage), tak jak passa logowań.
   API dla gier: ECON.addDonuts(n,'powód'), ECON.addDgw(n,'powód'),
                 ECON.spendDonuts(n), ECON.spendDgw(n), ECON.get() */
(function(){
'use strict';
const IMG={d:'assets/donut.png',c:'assets/dgw-coin.png'};
const fmt=n=>Number(n||0).toLocaleString('pl-PL');
const today=()=>typeof accDayNum==='function'?accDayNum():Math.floor(Date.UTC(new Date().getFullYear(),new Date().getMonth(),new Date().getDate())/864e5);
const int=v=>Math.max(0,Math.floor(Number(v)||0));
const norm=w=>({donuts:int(w&&w.donuts),dgw:int(w&&w.dgw),last:(w&&w.last!=null&&isFinite(w.last))?Number(w.last):null,days:int(w&&w.days)});
const icon=(k,s)=>`<img src="${IMG[k]}" alt="${k==='d'?'pączki':'DGW'}" width="${s||22}" height="${s||22}">`;
/* nagroda za n-ty dzień z rzędu: pączki 10..40 w 7-dniowym cyklu, w 7. dniu dodatkowo 1 moneta DGW */
const rewardFor=n=>({donuts:10+5*((n-1)%7),dgw:n%7===0?1:0});

const RATE=100; /* 100 pączków = 1 moneta DGW */
let W=null,uid=null,busy=false;
const path=()=>'users/'+uid+'/wallet',lkey=()=>'econ_'+uid;

const st=document.createElement('style');
st.textContent=`#walletbar{display:none;flex-direction:column;align-items:stretch;gap:8px;width:100%;min-width:190px;margin-top:6px}
#walletbar.on{display:flex}
#walletbar .wchip{display:flex;align-items:center;gap:12px;padding:6px 18px 6px 8px;border-radius:999px;background:rgba(128,128,128,.14);border:2px solid rgba(128,128,128,.32);font-weight:800;font-size:1.6rem;line-height:1;font-variant-numeric:tabular-nums}
#walletbar .wchip.prem{border-color:#e5ad32;background:rgba(229,173,50,.18);box-shadow:0 0 14px rgba(229,173,50,.35)}
#walletbar .wchip img{display:block;flex:none;filter:drop-shadow(0 2px 3px rgba(0,0,0,.35))}
#walletbar .wchip span{flex:1;text-align:right}
#walletbar .wclaim{font:inherit;font-size:1.05rem;font-weight:800;border:0;border-radius:14px;padding:12px 16px;cursor:pointer;background:#e5497f;color:#fff;animation:wpulse 1.2s infinite alternate}
#walletbar .wclaim:disabled{animation:none;opacity:.6;cursor:default}
#walletbar .wxch{font:inherit;font-size:.95rem;font-weight:800;display:flex;align-items:center;justify-content:center;gap:6px;border:2px solid #e5ad32;border-radius:14px;padding:8px 12px;cursor:pointer;background:rgba(229,173,50,.14);color:inherit}
#walletbar .wxch:disabled{opacity:.45;cursor:default}
#walletbar .wxch img{display:block}
#walletbar .wnext{font-size:.9rem;opacity:.8;text-align:center}
@keyframes wpulse{from{transform:scale(1)}to{transform:scale(1.05)}}
/* tablet i telefon: mały portfel pod głównym napisem, po prawej; wisi nad układem (absolute), więc nic nie przesuwa */
#walletanchor{position:relative;align-self:stretch;height:0;margin:-22px 0;z-index:6}
#walletstack{position:absolute;top:2px;right:-14px;display:flex;flex-direction:column;align-items:center;gap:8px}
#walletstack .acc-actions{display:flex;flex-direction:column;align-items:center;gap:0;margin-top:4px}
#walletstack .ach-launch{width:58px;height:58px}
#walletbar[data-mob]{position:static;margin:0;width:112px;min-width:0;gap:3px}
#walletbar[data-mob].on{display:grid;grid-template-columns:1fr 1fr}
#walletbar[data-mob] .wchip{font-size:.66rem;padding:1px 5px 1px 2px;gap:3px;min-width:0;border-width:1px}
#walletbar[data-mob] .wchip.prem{box-shadow:none}
#walletbar[data-mob] .wchip img{width:14px;height:14px}
#walletbar[data-mob] .wchip span{min-width:0;overflow:hidden;text-overflow:ellipsis}
#walletbar[data-mob] .wxch,#walletbar[data-mob] .wclaim{grid-column:1/-1}
#walletbar[data-mob] .wxch{font-size:.5rem;padding:2px 4px;gap:2px;border-radius:8px;border-width:1px}
#walletbar[data-mob] .wxch img{width:9px;height:9px}
#walletbar[data-mob] .wclaim{font-size:.54rem;padding:3px 4px;border-radius:8px}
#walletbar[data-mob] .wnext{display:none}
@media(min-width:601px){#walletstack .ach-launch{width:68px;height:68px}#walletbar[data-mob]{width:128px}#walletbar[data-mob] .wchip{font-size:.72rem}#walletbar[data-mob] .wchip img{width:16px;height:16px}#walletbar[data-mob] .wxch{font-size:.54rem}#walletbar[data-mob] .wclaim{font-size:.58rem}}
@media(max-width:380px){#walletbar[data-mob]{width:104px}#walletstack{right:-16px}}
#econToast{position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom,0px));transform:translate(-50%,20px);opacity:0;transition:.3s;z-index:9999;background:#222;color:#fff;border-radius:14px;padding:12px 18px;display:flex;align-items:center;gap:8px;font-weight:700;font-size:1.1rem;pointer-events:none}
#econToast.on{opacity:1;transform:translate(-50%,0)}`;
document.head.appendChild(st);

let tt=null;
function toast(html){
  let t=document.getElementById('econToast');
  if(!t){t=document.createElement('div');t.id='econToast';document.body.appendChild(t)}
  t.innerHTML=html;t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),2600);
}
const gainHTML=(d,c,why)=>(d?`+${fmt(d)} ${icon('d',26)}`:'')+(d&&c?' ':'')+(c?`+${fmt(c)} ${icon('c',26)}`:'')+(why?` <span style="font-weight:400;opacity:.8">${why}</span>`:'');

const mq=window.matchMedia?window.matchMedia('(max-width:900px)'):{matches:false};
function bar(){
  const mob=false,h1=null; /* nowy hub: portfel zawsze w rozwijanym menu Konto */
  const acc=document.getElementById('accbar');
  let an=document.getElementById('walletanchor'),stack=document.getElementById('walletstack');
  const inAcc=acc&&acc.querySelector(':scope>.acc-actions');
  const inStack=stack&&stack.querySelector(':scope>.acc-actions');
  let el=document.getElementById('walletbar');
  if(h1){ /* tablet/telefon: pod głównym napisem, po prawej – portfel, pod nim przycisk osiągnięć; wszystko nad układem */
    if(!an){an=document.createElement('div');an.id='walletanchor'}
    if(h1.nextElementSibling!==an)h1.after(an);
    if(!stack){stack=document.createElement('div');stack.id='walletstack'}
    if(stack.parentNode!==an)an.appendChild(stack);
    if(!el){el=document.createElement('div');el.id='walletbar'}
    if(el.parentNode!==stack)stack.insertBefore(el,stack.firstChild);
    el.setAttribute('data-mob','');
    if(inAcc){if(inStack)inStack.remove();stack.appendChild(inAcc)} /* świeży przycisk z accBar() zastępuje stary */
    else if(inStack&&!uid)inStack.remove();
    return el;
  }
  /* komputer: portfel pod przyciskiem osiągnięć w pasku konta */
  if(inStack){if(inAcc)inStack.remove();else if(acc)acc.appendChild(inStack)}
  const host=acc&&acc.querySelector(':scope>.acc-actions');
  if(!host){if(an&&!el)an.remove();return null}
  if(!el){el=document.createElement('div');el.id='walletbar'}
  if(el.parentNode!==host)host.appendChild(el);
  el.removeAttribute('data-mob');
  if(an)an.remove();
  return el;
}
/* „Zalogowany: Nick” (i avatar) na górę, równo z przyciskiem Konto, a nie na środek wysokiej kolumny */
function alignHead(){
  const a=document.getElementById('accbar');if(!a)return;
  const btn=a.querySelector('.acc-actions>.lgbtn');if(!btn)return;
  const h=btn.offsetHeight||36;
  a.style.setProperty('align-items','flex-start','important');
  const sp=a.querySelector(':scope>span');
  if(sp){sp.style.setProperty('display','inline-flex');sp.style.setProperty('align-items','center');sp.style.setProperty('height',h+'px')}
  const av=a.querySelector('.accav');
  if(av){av.style.setProperty('align-self','flex-start');av.style.setProperty('margin-top',Math.max(0,(h-av.offsetHeight)/2)+'px')}
}
/* saldo (pączki i monety) w pasku „Zalogowany: …”, między nickiem a przyciskiem Konto */
function updateBal(){
  const top=document.querySelector('#accbar .acc-top');if(!top)return;
  let b=top.querySelector(':scope>.mh-bal');
  if(!uid||!W){if(b)b.remove();return}
  const html=`<span class="mh-chip" title="Pączki">${icon('d',20)}<b>${fmt(W.donuts)}</b></span><span class="mh-chip" title="Monety DGW">${icon('c',20)}<b>${fmt(W.dgw)}</b></span>`;
  if(!b){b=document.createElement('div');b.className='mh-bal';const btn=top.querySelector(':scope>.lgbtn');top.insertBefore(b,btn||null)}
  if(b.innerHTML!==html)b.innerHTML=html;
}
function render(){
  updateBal();
  const el=bar();if(!el)return;
  requestAnimationFrame(alignHead);
  const accEl=document.getElementById('accbar');
  if(!uid||!W){if(accEl)accEl.classList.remove('has-claim');el.className='';el.innerHTML='';return}
  const t=today(),can=W.last!==t,streakNow=W.last===t-1?W.days:(W.last===t?W.days:0);
  const nxt=rewardFor((can?streakNow:W.days)+1);
  if(accEl)accEl.classList.toggle('has-claim',can); /* czerwona „1” przy przycisku Konto, gdy czeka dzienna nagroda */
  el.className='on';
  el.innerHTML=`<span class="wchip" title="Pączki – waluta podstawowa">${icon('d',44)}<span>${fmt(W.donuts)}</span></span>`
    +`<span class="wchip prem" title="Monety DGW – waluta premium">${icon('c',44)}<span>${fmt(W.dgw)}</span></span>`
    +`<button class="wxch" type="button" onclick="ECON.exchange()"${W.donuts<RATE?' disabled':''} title="Kurs: ${RATE} pączków = 1 moneta DGW">Wymień ${RATE} ${icon('d',20)} → 1 ${icon('c',20)}</button>`
    +(can
      ?`<button class="wclaim" type="button" onclick="ECON.claim()">Odbierz dzienną nagrodę</button>`
      :`<span class="wnext">Jutro: +${nxt.donuts} 🍩${nxt.dgw?' i +1 DGW':''} · seria: ${W.days} ${W.days===1?'dzień':'dni'}</span>`);
}

/* atomowa zmiana portfela; fn(w) zwraca nowy stan albo null (przerwij) */
async function mutate(fn){
  if(!uid)return false;
  let ok=false;
  try{
    const r=await fbDB.ref(path()).transaction(cur=>{
      const base=(cur==null)?(W||readLocal()):cur; /* pierwsze wywołanie bywa null */
      const n=fn(norm(base));
      return n||undefined;
    });
    if(!r.committed)return false;
    W=norm(r.snapshot.val());ok=true;
  }catch(e){
    const n=fn(norm(W||readLocal()));if(!n)return false;W=n;ok=true;
  }
  try{localStorage.setItem(lkey(),JSON.stringify(W))}catch(e){}
  render();return ok;
}
function readLocal(){try{return JSON.parse(localStorage.getItem(lkey())||'null')}catch(e){return null}}
async function load(){
  const me=uid;let v=null;
  try{v=(await fbDB.ref(path()).once('value')).val()}catch(e){v=readLocal()}
  if(me!==uid)return;
  W=norm(v);render();
}

async function claim(){
  if(busy||!uid||!W)return;busy=true;
  const t=today();let got=null;
  const ok=await mutate(w=>{
    if(w.last===t)return null;
    const days=w.last===t-1?w.days+1:1,r=rewardFor(days);got=r;
    return {donuts:w.donuts+r.donuts,dgw:w.dgw+r.dgw,last:t,days};
  });
  busy=false;
  if(ok&&got)toast(gainHTML(got.donuts,got.dgw,'dzienna nagroda'));
}
/* wymiana pączków na monety DGW (jednokierunkowa); times = ile monet naraz */
async function exchange(times){
  times=Math.max(1,int(times)||1);
  if(busy||!uid||!W)return false;
  if(W.donuts<RATE*times){toast('Potrzebujesz '+fmt(RATE*times)+' '+icon('d',22)+' (masz '+fmt(W.donuts)+')');return false}
  busy=true;
  const ok=await mutate(w=>w.donuts>=RATE*times?Object.assign({},w,{donuts:w.donuts-RATE*times,dgw:w.dgw+times}):null);
  busy=false;
  if(ok)toast('−'+fmt(RATE*times)+' '+icon('d',22)+' → +'+fmt(times)+' '+icon('c',26)+' <span style="font-weight:400;opacity:.8">wymiana</span>');
  else toast('Nie udało się wymienić');
  return ok;
}
async function add(k,n,why){
  n=int(n);if(!n)return false;
  const ok=await mutate(w=>{const o=Object.assign({},w);o[k]+=n;return o});
  if(ok)toast(gainHTML(k==='donuts'?n:0,k==='dgw'?n:0,why||''));
  return ok;
}
async function spend(k,n){
  n=int(n);if(!n)return false;
  return mutate(w=>w[k]>=n?Object.assign({},w,{[k]:w[k]-n}):null);
}

window.ECON={
  get:()=>W?Object.assign({},W):null,
  claim,
  exchange,
  RATE,
  addDonuts:(n,why)=>add('donuts',n,why),
  addDgw:(n,why)=>add('dgw',n,why),
  spendDonuts:n=>spend('donuts',n),
  spendDgw:n=>spend('dgw',n)
};


/* ===== 25 pączków za każdą wygraną =====
   Wszystkie gry zgłaszają wynik przez statsRecord(key,gra,'w'|'d'|'l',...). Opakowujemy tę funkcję:
   nagroda tylko za 'w', raz na unikalny klucz partii (także po odświeżeniu strony), bez trybu testowego. */
const WIN_REWARD=25;
function paidKeys(){try{return JSON.parse(localStorage.getItem('econ_paid_'+uid)||'[]')}catch(e){return[]}}
function markPaid(k){try{const a=paidKeys();a.push(k);localStorage.setItem('econ_paid_'+uid,JSON.stringify(a.slice(-300)))}catch(e){}}
if(typeof window.statsRecord==='function'){
  const origStats=window.statsRecord;
  window.statsRecord=function(key,g,r){
    const before=typeof STS!=='undefined'&&STS.done?STS.done.has(key):true;
    const ret=origStats.apply(this,arguments);
    try{
      if(r==='w'&&uid&&!before&&STS.done.has(key)&&!paidKeys().includes(key)){
        markPaid(key);
        add('donuts',WIN_REWARD,'wygrana');
      }
    }catch(e){console.warn('ECON win:',e)}
    return ret;
  };
}

/* podpięcie pod logowanie: accBar() wołane jest przy każdej zmianie konta */
function sync(){
  const u=(typeof ACC!=='undefined'&&ACC.user)?ACC.user:null;
  if(!u){uid=null;W=null;render();return}
  if(uid!==u.uid){uid=u.uid;W=null;render();load()}else render();
}
if(typeof window.accBar==='function'){
  const orig=window.accBar;
  window.accBar=function(){const r=orig.apply(this,arguments);try{sync()}catch(e){console.warn('ECON:',e)}return r};
}
if(mq.addEventListener)mq.addEventListener('change',()=>render());else if(mq.addListener)mq.addListener(()=>render());
if(document.readyState!=='loading')sync();else document.addEventListener('DOMContentLoaded',sync);
})();
