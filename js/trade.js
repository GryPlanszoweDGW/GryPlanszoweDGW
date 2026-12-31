/* ===== WYMIANA DUPLIKATÓW ZE ZNAJOMYMI =====
   trades/{uidA_uidB} = {tid, from, st:'invite'|'open'|'done'|'cancel', v, offers:{uid:{'czapka:nr':ile}}, ok:{uid:true}, applied:{uid:true}}
   Każdy gracz sam zmienia tylko swoją kolekcję, dopiero gdy st='done' (oboje zaakceptowali). */
(function(){
'use strict';
let me=null,openId=null,refs={},data={},busy={},msg='';
const pid=id=>[me,id].sort().join('_');
const box=()=>document.getElementById('trbox');
const pending=t=>t&&t.st==='done'&&!(t.applied&&Object.keys(t.applied).length===2);

function watch(){
  const u=typeof frUid==='function'?frUid():null;
  if(u!==me){Object.values(refs).forEach(r=>r.off());refs={};data={};me=u||null}
  if(!me||!fbDB)return;
  Object.keys(FR.map).filter(k=>FR.map[k]==='friend').forEach(id=>{
    if(!refs[id]){
      refs[id]=fbDB.ref('trades/'+pid(id));
      refs[id].on('value',s=>{data[id]=s.val();apply(id);render();frRender()},()=>{msg='Brak dostępu. Dodaj ścieżkę trades w regułach Firebase.';render()});
    }else apply(id);
  });
}
/* po obu akceptacjach przenosi fragmenty w mojej kolekcji (tylko raz) */
async function apply(id){
  const t=data[id];
  if(!t||t.st!=='done'||(t.applied||{})[me]||busy[id]||!HATS.ready())return;
  busy[id]=true;
  try{
    const o=t.offers||{};
    if(await HATS.applyTrade(t.tid,o[me]||{},o[id]||{}))await refs[id].child('applied/'+me).set(true);
  }catch(e){console.warn('Wymiana:',e)}
  busy[id]=false;
}
function change(id,fn){
  msg='';
  return refs[id].transaction(t=>{if(!t)return t;return fn(t)===false?undefined:t}).catch(()=>{msg='Nie udało się zapisać.';render()});
}
function invite(id){
  msg='';
  refs[id].transaction(t=>{
    if(pending(t)||(t&&(t.st==='invite'||t.st==='open')))return;
    return {tid:Date.now().toString(36)+Math.random().toString(36).slice(2,6),from:me,st:'invite',v:0};
  }).then(r=>{if(!r.committed&&pending(data[id])){msg='Poprzednia wymiana czeka, aż obie strony ją odbiorą.';render()}}).catch(()=>{msg='Nie udało się wysłać zaproszenia.';render()});
}
/* ile sztuk mogę dać: duplikaty minus to, co już zaakceptowałem w innych wymianach */
function free(k,id){
  let n=(HATS.dupes()[k])|0;
  Object.keys(data).forEach(o=>{const t=data[o];if(o===id||!t||!(t.ok||{})[me]||(t.applied||{})[me]||t.st==='cancel')return;n-=(((t.offers||{})[me]||{})[k])|0});
  return Math.max(0,n);
}
function offer(id,k,step){
  change(id,t=>{
    if(t.st!=='open')return false;
    const o=((t.offers=t.offers||{})[me]=t.offers[me]||{});
    const n=Math.max(0,Math.min(free(k,id),(o[k]|0)+step));
    if(n)o[k]=n;else delete o[k];
    t.v=(t.v|0)+1;t.ok=null; /* zmiana oferty kasuje obie zgody */
  });
}
function accept(id,v){
  change(id,t=>{
    const o=t.offers||{};
    if(t.st!=='open'||(t.v|0)!==v||!o[me]||!o[id])return false;
    if(Object.keys(o[me]).some(k=>o[me][k]>free(k,id)))return false;
    (t.ok=t.ok||{})[me]=true;
    if(t.ok[id])t.st='done';
  });
}
const reject=id=>change(id,t=>{if(t.st!=='invite'&&t.st!=='open')return false;t.st='cancel'});
const join=id=>change(id,t=>{if(t.st!=='invite'||t.from===me)return false;t.st='open'});

const btn=(label,call,go,off)=>`<button type="button" class="lgbtn${go?' go':''}" onclick="TRADE.${call}"${off?' disabled':''}>${label}</button>`;
function card(k,n,extra){
  const[h,i]=k.split(':');
  return `<div class="hs-card">${HATS.art(h,+i)}<small>×${n}</small>${extra||''}</div>`;
}
const grid=(cards,empty)=>cards.length?`<div class="hs-grid">${cards.join('')}</div>`:`<p class="lgnote">${empty}</p>`;
function body(id){
  const t=data[id],nm=lgEsc(frName(id)),q=`'${id}'`;
  if(!HATS.ready())return '<p class="lgnote">Ładowanie kolekcji…</p>';
  if(!t||t.st==='cancel'||t.st==='done')return (t?`<p class="lgnote">${t.st==='done'?'Wymiana zakończona. Fragmenty są w kolekcji.':'Wymiana odrzucona.'}</p>`:'')+btn('Zaproś do wymiany',`invite(${q})`,true);
  if(t.st==='invite')return t.from===me?`<p class="lgnote">Czekam, aż ${nm} przyjmie zaproszenie…</p>`+btn('Anuluj',`reject(${q})`):`<p class="lgnote">${nm} zaprasza Cię do wymiany.</p>`+btn('Przyjmij',`join(${q})`,true)+btn('Odrzuć',`reject(${q})`);
  const o=t.offers||{},mine=o[me]||{},his=o[id]||{},ok=t.ok||{},d=HATS.dupes();
  const stock=Object.keys(d).map(k=>card(k,free(k,id)-(mine[k]|0),btn('Dodaj',`offer(${q},'${k}',1)`,false,(mine[k]|0)>=free(k,id))));
  return `<h3>Twoja oferta</h3>${grid(Object.keys(mine).map(k=>card(k,mine[k],btn('Zabierz',`offer(${q},'${k}',-1)`))),'Dodaj coś ze swoich duplikatów.')}
  <h3>Oferta: ${nm}</h3>${grid(Object.keys(his).map(k=>card(k,his[k])),'Jeszcze nic nie zaproponowano.')}
  <p class="lgnote">${ok[me]?'Czekam na akceptację drugiej strony.':ok[id]?nm+' akceptuje tę wymianę.':''}</p>
  <div class="lgrow">${btn('Akceptuj',`accept(${q},${t.v|0})`,true,ok[me]||!o[me]||!o[id])}${btn('Odrzuć',`reject(${q})`)}</div>
  <h3>Twoje duplikaty</h3>${grid(stock,'Nie masz duplikatów.')}`;
}
function render(){
  const b=box();if(!b||!openId)return;
  b.querySelector('#trbody').innerHTML=(msg?`<div class="lgmsg">${lgEsc(msg)}</div>`:'')+body(openId);
}
function open(id){
  watch();if(!refs[id])return;
  msgClose();chatStop();openId=id;msg='';
  const d=document.createElement('div');d.id='msgpop';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');
  d.onclick=e=>{if(e.target===d)msgClose()};document.body.appendChild(d);
  d.innerHTML=`<div class="accbox" id="trbox" style="max-height:90vh;overflow:auto"><div class="lghead"><h2>Wymiana: ${lgEsc(frName(id))}</h2><button type="button" class="lgbtn" onclick="msgClose()">Zamknij</button></div><div id="trbody"></div></div>`;
  render();
}
/* kropka przy przycisku: zaproszenie lub otwarta wymiana */
const has=id=>{const t=data[id];return !!t&&(t.st==='open'||(t.st==='invite'&&t.from!==me))};
window.TRADE={open,invite,join,offer,accept,reject,has};
setInterval(watch,2000);
})();
