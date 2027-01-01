/* most do hosta (index.html): pokoje online przez Firebase + nick + kolor + statystyki */
(function(){
var P=window.parent;
function G(){try{var B=P!==window&&P.PLATFORM_BRIDGE;if(!B)return null;var A=B.ACC||{};return{
  nick:function(){return A.nick||''},col:function(){return A.col||''},
  db:B.fbDB,auth:B.onlineEnsureAuth,ts:B.firebase.database.ServerValue.TIMESTAMP,
  net:function(){return !!(B.fbDB&&B.fbAuth)},
  stats:function(code,gid,players,r){B.statsRecord('snake_'+code.toLowerCase()+'_'+gid,'snake',r,players)}
}}catch(e){return null}}
window.__tbNick=function(){try{var b=G();return b&&b.nick()||''}catch(e){return''}};
window.__tbCol=function(){try{var b=G();return b&&b.col()||''}catch(e){return''}};
window.__tbStats=function(code,gid,players,r){try{var b=G();if(b)b.stats(code,gid,players,r)}catch(e){}};
window.__tbNet=function(){try{var b=G();return !!(b&&b.net())}catch(e){return false}};
window.__tbJoin=async function(name){
  var B=G();
  if(!B||!B.net())throw new Error('Brak połączenia z Firebase');
  var uid=await B.auth();
  var path='tttRooms/'+String(name).toLowerCase().replace(/[^a-z0-9-]/g,'').slice(0,40);
  var ref=B.db.ref(path),pr=ref.child('peers'),ms=ref.child('msgs');
  var cache={},pc=[],rc=[],h={},gone=false,first=true,firstC=true;
  var startKey=ms.push().key;
  await pr.child(uid).set({t:B.ts});
  try{pr.child(uid).onDisconnect().remove()}catch(e){}
  function fire(c){pc.forEach(function(f){try{f(c)}catch(e){console.error(e)}})}
  var onVal=pr.on('value',function(s){
    var v=s.val()||{},joined=[],left=[],changed=[];
    Object.keys(v).forEach(function(k){var p=v[k]&&v[k].p||{};
      if(!cache[k]&&!first&&k!==uid)joined.push({peer:k});
      else if(cache[k]&&k!==uid&&JSON.stringify(cache[k])!==JSON.stringify(p))changed.push({peer:k});
      cache[k]=p});
    Object.keys(cache).forEach(function(k){if(!v[k]){delete cache[k];if(k!==uid)left.push({peer:k})}});
    first=false;fire({joined:joined,left:left,changed:changed});
  });
  var cref=B.db.ref('.info/connected');
  var onConn=cref.on('value',function(s){
    if(s.val()!==true)return;
    if(firstC){firstC=false;return}
    if(gone)return;
    try{pr.child(uid).set({t:B.ts,p:cache[uid]||{}});pr.child(uid).onDisconnect().remove()}catch(e){}
    rc.forEach(function(f){try{f()}catch(e){console.error(e)}});
  });
  await pr.once('value').then(function(s){var v=s.val()||{};Object.keys(v).forEach(function(k){cache[k]=v[k]&&v[k].p||{}})});
  var q=ms.orderByKey().startAt(startKey);
  var onMsg=q.on('child_added',function(s){var v=s.val();if(!v||!v.t)return;var fs=h[v.t];if(!fs)return;
    var m={peer:v.peer,isMe:v.peer===uid,ts:+v.ts||Date.now(),data:v.data===undefined?null:v.data};
    fs.slice().forEach(function(f){try{f(m)}catch(e){console.error(e)}})});
  var sref=ref.child('state'),scb=null,busyW=false,next=null;
  /* jeden nadpisywany stan; nowy zapis dopiero po poprzednim, żeby nie rosła kolejka na słabym łączu */
  function flush(){if(busyW||next===null||gone)return;var v=next;next=null;busyW=true;sref.set(v).catch(function(){}).then(function(){busyW=false;flush()})}
  return{
    setState:function(v){next=v;flush()},
    onState:function(f){scb=sref.on('value',function(s){var v=s.val();if(v)f(v)})},
    uid:uid,
    peers:function(){return Object.keys(cache).map(function(k){return{peer:k,isMe:k===uid,presence:cache[k]||{}}})},
    presence:function(o){cache[uid]=o;return pr.child(uid).set({t:B.ts,p:o})},
    on:function(t,f){(h[t]=h[t]||[]).push(f);return function(){h[t]=(h[t]||[]).filter(function(x){return x!==f})}},
    onPeers:function(f){pc.push(f);return function(){pc=pc.filter(function(x){return x!==f})}},
    onReconnect:function(f){rc.push(f)},
    emit:function(t,d){if(gone)return Promise.resolve();var r=ms.push();var p=r.set({t:t,peer:uid,data:d===undefined?null:d,ts:B.ts});setTimeout(function(){r.remove().catch(function(){})},20000);return p},
    leave:function(){if(gone)return Promise.resolve();gone=true;try{if(scb)sref.off('value',scb);pr.off('value',onVal);q.off('child_added',onMsg);cref.off('value',onConn)}catch(e){}
      try{pr.child(uid).onDisconnect().cancel()}catch(e){}
      return pr.child(uid).remove().then(function(){return pr.once('value')}).then(function(s){if(!s.val())return ref.remove()}).catch(function(){})}
  };
};
})();


/* ===== menu, pokoje i gra online ===== */
(function(){
const HEX=/^#[0-9a-f]{6}$/i,PAL=["#ff5fa2","#5ee6c8","#7aa2ff","#ffd23f","#ff8a3d","#b58cff","#6be56b","#ff6b6b"];
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const colOf=c=>HEX.test(c||'')?c:'#a59cc4';
const clean=v=>String(v||'').replace(/[<>&]/g,'').trim().slice(0,14);
let botsN=0,resp=true,prefs=null;
let R=null,S=null,HS=null,peers=[],code='',host=false,err='',draft='',tm=0,hb=0,dirs={},busy=false;
const root=document.createElement('div'),end=document.createElement('div'),quit=document.createElement('button');
root.className='tb-home';end.className='overlay hide';quit.className='sec';quit.textContent='Wyjdź z pokoju';quit.dataset.a='leave';quit.hidden=true;
document.body.append(root,quit);document.querySelector('.wrap').append(end);
const tbAvCache={};let tbAvTimer=null;
function tbAvatarData(uid){
 try{
  const P=window.parent,bridge=P!==window?P.PLATFORM_BRIDGE:null,A=bridge&&bridge.ACC||P.ACC;
  if(A&&A.user&&(A.user.uid===uid||uid==='L'))return {a:A.avatar,h:A.hat};
  const db=bridge&&bridge.fbDB||P.fbDB;
  if(uid&&db&&!tbAvCache[uid]){tbAvCache[uid]={};db.ref('publicUsers/'+uid).once('value').then(s=>{const v=s.val();if(!v)return;tbAvCache[uid]={a:v.avatar,h:v.hat};clearTimeout(tbAvTimer);tbAvTimer=setTimeout(()=>{if(R)draw();else join()},60)}).catch(()=>{});}
 }catch(e){}
 return tbAvCache[uid]||{};
}
function tbPav(uid,color,size,name,avatar,hat){
 const c=colOf(color),d=tbAvatarData(uid);let inner='';
 try{const P=window.parent;if(P!==window&&P.accAvatarHTML)inner=P.accAvatarHTML(Object.prototype.hasOwnProperty.call(d,"a")?d.a:avatar,c,size,name,Object.prototype.hasOwnProperty.call(d,"h")?d.h:hat).replace(/(src=")(assets\/)/g,(m,q,path)=>q+new URL(path,P.document.baseURI).href)}catch(e){}
 if(!inner)inner='<i class="accav accavph" style="width:'+size+'px;height:'+size+'px;font-size:'+Math.round(size*.45)+'px;background:'+esc(c)+'">'+esc(String(name||'Gracz').trim().charAt(0).toUpperCase())+'</i>';
 return '<span class="pav" style="--pc:'+esc(c)+';width:'+size+'px;height:'+size+'px">'+inner+'</span>';
}

const fl=["🐍","🍎","🍌","🐍","🍓","🍉","🐍","🍐","🥝","🐍","🍊","🍎"].map((x,i)=>`<span style="left:${(i*8.7+3)%96}%;animation-duration:${14+(i*5)%11}s;animation-delay:-${(i*3.3)%14}s">${x}</span>`).join('');
const head=`<div class="tb-bg" aria-hidden="true">${fl}</div>`;
const logo=`<h1 class="tb-logo" aria-label="SNAKE">${[..."SNAKE"].map((c,i)=>`<b style="--i:${i}">${c}</b>`).join('')}</h1><p class="tb-sub">Zbieraj. Rośnij. Nie daj się zjeść.</p>`;
const btn=(a,cls,ic,t)=>`<button class="tb-btn ${cls}" data-a="${a}"><span class="tb-ic">${ic}</span><span>${t}</span></button>`;
function join(){
 root.hidden=false;
 root.className='tb-home'+(err?' again':'');
 root.innerHTML=head+`<div class="tb-wrap">${logo}<div class="tb-main">${btn('mk','tb-gold','🏠','Utwórz pokój')}${btn('show','tb-white','🚪','Dołącz do znajomego')}${btn('solo','tb-ghost','🎲','Gra solo i z botami')}</div>
 <div class="tb-pane tb-sw" id="snJoin"><label for="snCd"><b>Kod pokoju od znajomego</b></label><div class="tb-join"><input id="snCd" maxlength="5" placeholder="A8K2Q" autocomplete="off" value="${esc(draft)}"><button class="tb-btn tb-green" data-a="jn">Dołącz</button></div></div>
 <div class="tb-err" role="alert">${esc(err)}</div></div>`;
}
const fail=m=>{err=m;const e=root.querySelector('.tb-err');if(e)e.textContent=m};
async function enter(c,h){
 if(!/^[A-Z0-9]{5}$/.test(c)){fail('Wpisz pięcioznakowy kod pokoju.');return}
 if(!window.__tbNet()){fail('Brak połączenia z platformą — otwórz grę przez index.html.');return}
 let r;try{r=await window.__tbJoin('snake-'+c.toLowerCase())}catch(e){fail(e.message||'Nie udało się połączyć.');return}
 const others=r.peers().filter(p=>!p.isMe).length;
 if(h?others>0:others===0){await r.leave();fail(h?'Kod był zajęty, spróbuj jeszcze raz.':'Nie znaleziono pokoju o takim kodzie.');return}
 R=r;host=h;code=c;err='';S=HS=h?{ph:'lobby',bn:botsN,br:resp}:null;
 if(!h)r.onState(v=>{if(R!==r)return;S=JSON.parse(v);draw()});
 r.on('act',m=>{if(R===r&&host)steer(m.peer,m.data&&m.data.d)});
 r.on('req',()=>{if(R===r&&host)push()});
 r.onPeers(()=>{if(R!==r)return;peers=r.peers();if(host)push();else draw()});
 r.onReconnect(()=>host?push():r.emit('req',{}));
 await r.presence({name:clean(window.__tbNick())||'Gracz',col:window.__tbCol()||'',host:h,avatar:tbAvatarData(r.uid).a||null,hat:tbAvatarData(r.uid).h||null});
 peers=r.peers();if(!h)r.emit('req',{});draw();
}
function leave(){clearTimeout(tm);clearInterval(tm);const r=R;R=S=HS=null;peers=[];err='';if(r)r.leave();stopView();join()}
const viewers=()=>peers.filter(p=>p.presence.name).sort((a,b)=>a.peer<b.peer?-1:1);
/* wąż jako tekst: głowa + po jednym znaku na segment */
const pack=s=>idx(s[0]).toString(36)+','+s.slice(1).map((c,i)=>DIRS.findIndex(d=>d.x===c.x-s[i].x&&d.y===c.y-s[i].y)).join('');
function unpack(t){if(!t)return[];const[h,m]=t.split(',');let c=cell(parseInt(h,36));return[c,...[...m].map(k=>c={x:c.x+DIRS[k].x,y:c.y+DIRS[k].y})]}
function push(){if(!HS)return;S=HS;R.emit('st',HS);draw()}
const cell=c=>({x:c%N,y:c/N|0}),idx=p=>p.y*N+p.x;
const taken=()=>new Set(HS.q.filter(p=>!p.dead).flatMap(p=>p.s.map(idx)));
function spawn(p){
 const used=taken();
 for(let t=0;t<500;t++){
  const d=Math.random()*4|0,v=DIRS[d],x=6+(Math.random()*(N-12)|0),y=6+(Math.random()*(M-12)|0);
  if([-2,-1,0,1,2,3,4,5].some(i=>used.has((y+v.y*i)*N+x+v.x*i)))continue;
  Object.assign(p,{s:[0,1,2].map(i=>({x:x-v.x*i,y:y-v.y*i})),d,dead:false});dirs[p.id]=[];return;
 }
 p.dead=true;p.wait=10;
}
function feed(){
 const live=HS.q.filter(p=>!p.dead),used=taken();foods.forEach(f=>used.add(idx(f)));
 for(let t=0;foods.length<Math.max(1,live.length)&&t<800;t++){
  const o=live[Math.random()*live.length|0];if(!o)return;
  const f={x:o.s[0].x+(Math.random()*41-20|0),y:o.s[0].y+(Math.random()*41-20|0)};
  if(f.x>=0&&f.y>=0&&f.x<N&&f.y<M&&!used.has(idx(f))){foods.push(f);used.add(idx(f))}
 }
}
function start(){
 const pl=viewers().slice(0,8);if(pl.length+botsN<2)return;
 dirs={};
 HS={ph:'play',gid:Date.now().toString(36),bn:botsN,br:resp,humans:pl.length,q:[]};
 applyMap(60);
 const add=(id,name,bot)=>{const i=HS.q.length,p={id,name,bot,c:i%COLORS.length,t:i%3,sc:0,dead:true,s:[]};HS.q.push(p);spawn(p)};
 pl.forEach(p=>add(p.peer,clean(p.presence.name),false));
 for(let i=1;i<=botsN;i++)add('bot'+i,'Bot '+i,true);
 foods=[];feed();clearTimeout(tm);clearInterval(tm);push();
 tm=setTimeout(()=>{tm=setInterval(step,170)},1500);
}
function steer(id,d){const q=dirs[id],p=HS&&HS.q&&HS.q.find(x=>x.id===id);if(!q||!p||!DIRS[d]||q.length>2)return;const l=q.length?q[q.length-1]:p.d;if(d!==l&&(d^1)!==l)q.push(d)}
function step(){
 HS.q.forEach(p=>{if(!p.bot&&!p.dead&&!peers.some(x=>x.peer===p.id))p.dead=true});
 const live=HS.q.filter(p=>!p.dead),occ=new Uint8Array(N*M);
 live.forEach(p=>p.s.slice(0,-1).forEach(c=>occ[idx(c)]=1));
 const heads=live.map(p=>p.s[0]);
 live.forEach(p=>{
  if(p.bot){const v=botDir({d:DIRS[p.d],s:p.s},occ,heads);p.d=DIRS.findIndex(a=>a.x===v.x&&a.y===v.y)}
  else if(dirs[p.id].length)p.d=dirs[p.id].shift();
  const n={x:p.s[0].x+DIRS[p.d].x,y:p.s[0].y+DIRS[p.d].y};
  p.eat=foods.findIndex(f=>f.x===n.x&&f.y===n.y);
  p.s.unshift(n);if(p.eat<0)p.s.pop();
  p.bad=n.x<0||n.y<0||n.x>=N||n.y>=M;
 });
 const count=new Map();live.forEach(p=>{if(!p.bad)p.s.forEach(c=>count.set(idx(c),(count.get(idx(c))||0)+1))});
 const eaten=[];
 live.forEach(p=>{if(p.bad||count.get(idx(p.s[0]))>1){p.dead=true;p.wait=20}else if(p.eat>=0){p.sc++;eaten.push(foods[p.eat])}});
 foods=foods.filter(f=>!eaten.includes(f));
 HS.q.forEach(p=>{if(p.bot&&p.dead&&HS.br&&!live.includes(p)&&--p.wait<=0)spawn(p)});
 feed();
 const men=HS.q.filter(p=>!p.bot&&!p.dead).length,all=HS.q.filter(p=>!p.dead).length;
 if(!men||(HS.humans>1&&men<2&&(HS.br||all<2))||(HS.humans===1&&!HS.br&&all<2)){HS.ph='end';clearInterval(tm)}
 push();
}
function push(){
 if(!HS)return;
 S=HS.ph==='lobby'?HS:{ph:HS.ph,gid:HS.gid,f:foods.map(idx),q:HS.q.map(p=>({id:p.id,name:p.name,bot:p.bot,c:p.c,t:p.t,d:p.d,sc:p.sc,dead:p.dead,s:p.dead?'':pack(p.s)}))};
 R.setState(JSON.stringify(S));draw();
}
function draw(){
 if(!R)return;
 const gone=!host&&S&&!peers.some(p=>p.presence.host);
 if(!S||S.ph==='lobby'){
  stopView();
  const pl=viewers();root.hidden=false;root.className='tb-home tb-room again';
  root.innerHTML=head+`<button class="tb-back" data-a="leave">← Wyjdź z pokoju</button><div class="tb-wrap">${logo}<div class="tb-lobby"><div class="tb-codewrap">Kod pokoju<div class="tb-code">${esc(code)}</div></div>
  <div class="tb-status">${gone?'Host opuścił pokój.':`Gracze: ${pl.length}. ${host?'Zagrać mogą 2–8 osób albo Ty z botami.':'Czekaj, aż host rozpocznie grę.'}`}</div>
  <div class="tb-players">${pl.map(p=>`<div class="tb-player">${tbPav(p.peer,p.presence.col,38,p.presence.name,p.presence.avatar,p.presence.hat)}<span>${esc(p.presence.name)}</span><span class="tb-player-tags">${p.presence.host?'<b class="tb-host">(host)</b>':''}${p.peer===R.uid?'<b>(Ty)</b>':''}</span></div>`).join('')}</div>
  <div class="tb-modeinfo">Boty: ${S?S.bn:0}${S&&S.bn?(S.br?' (odradzają się)':' (giną na stałe)'):''}</div>
  ${host?`<div class="tb-join"><button class="tb-btn tb-ghost sn-s" data-a="bm" aria-label="Mniej botów">− bot</button><button class="tb-btn tb-ghost sn-s" data-a="bp" aria-label="Więcej botów">+ bot</button><button class="tb-btn tb-ghost sn-s" data-a="br">${resp?'Boty giną na stałe':'Boty się odradzają'}</button></div>`:''}
  ${host?`<button class="tb-btn tb-gold" data-a="start" ${pl.length+botsN<2?'disabled':''}>Rozpocznij grę</button>`:''}<button class="tb-btn tb-ghost" data-a="copy">📋 Kopiuj kod pokoju</button></div></div>`;
  return;
 }
 view();
}
/* rysuje gra z pliku snake.html — tu tylko podajemy jej stan z sieci */
let seen={},shown='';
function view(){
 const q=S.q||[],mine=q.find(p=>p.id===R.uid);
 if(state!=='online'){if(!prefs)prefs={color,theme,fruit};applyMap(60);walls=[];crash=null;ripples=[];hOff={x:0,y:0};state='online';shown='';seen={}}
 root.hidden=true;quit.hidden=false;$('ov').classList.add('hide');
 const conv=p=>{const s=unpack(p.s),old=seen[p.id]||s;return{id:p.id,name:p.name,c:p.c,t:p.t,s,p:s.map((_,i)=>old[Math.min(i,old.length-1)]),d:DIRS[p.d],pd:DIRS[p.d],dead:p.dead}};
 const live=q.filter(p=>!p.dead).map(conv),cam0=live.find(p=>p.id===R.uid)||live.slice().sort((a,b)=>b.s.length-a.s.length)[0];
 if(cam0){
  const jump=shown!==cam0.id;shown=cam0.id;
  if(!jump&&cam0.id===R.uid&&dir!==cam0.d)turnSound();
  snake=cam0.s;prev=cam0.p;dir=pd=cam0.d;color=cam0.c;theme=cam0.t;
  if(jump)cam=camTarget(snake[0].x+.5,snake[0].y+.5);
 }else{snake=null}
 bots=live.filter(p=>p!==cam0);foods=(S.f||[]).map(cell);
 seen={};live.forEach(p=>seen[p.id]=p.s);
 const now=performance.now();netMs=Math.max(160,Math.min(400,netMs*.8+(now-netAt)*.2));netAt=now;
 const sc=mine?mine.sc:0;if(sc>+$('sc').textContent)bite();$('sc').textContent=sc;
 window.__netHud=q.filter(p=>!p.dead).map(p=>({n:p.id===R.uid?'Ty':p.name,l:unpack(p.s).length,c:COLORS[p.c].b,me:p.id===R.uid}));
 const over=S.ph==='end',gone=!host&&!peers.some(p=>p.presence.host),out=mine&&mine.dead;
 end.classList.toggle('hide',!over&&!gone);
 if(over||gone){
  const alive=q.filter(p=>!p.dead),best=alive.length===1?alive[0]:null;
  end.innerHTML=`<h2>${gone?'Host opuścił pokój':best?'Wygrywa '+esc(best.name)+'!':'Koniec gry'}</h2><p>${q.filter(p=>!p.bot).map(p=>esc(p.name)+': '+p.sc).join(', ')}</p>${host?'<button data-a="lobby">Wróć do lobby</button>':''}<button class="sec" data-a="leave">Wyjdź z pokoju</button>`;
 }else if(out)quit.textContent='Odpadłeś. Oglądasz grę — wyjdź z pokoju';
 if(!out)quit.textContent='Wyjdź z pokoju';
}
function stopView(){
 end.classList.add('hide');quit.hidden=true;
 if(state!=='online')return;
 state='idle';({color,theme,fruit}=prefs);prefs=null;applyMap(selMap);reset();$('ov').classList.remove('hide');
}
/* statystyki: jeden wpis na grę (pilnuje tego platforma) */
function record(){
 const men=S.q.filter(p=>!p.bot);if(men.length<2||!men.some(p=>p.id===R.uid))return;
 const a=S.q.filter(p=>!p.dead),w=a.length===1?a[0]:null;
 window.__tbStats(code,S.gid,men.map(s=>({uid:s.id,name:s.name})),!w?'d':w.id===R.uid?'w':'l');
}
async function create(){const A='ABCDEFGHJKLMNPRSTUWZ';await enter(Array.from({length:5},()=>A[Math.random()*A.length|0]).join(''),true)}
async function click(e){
 const b=e.target.closest('[data-a]');if(!b||busy)return;const a=b.dataset.a;
 audio();
 if(a==='mk'){busy=true;await create();busy=false}
 else if(a==='show'){root.querySelector('#snJoin').style.display='block';root.querySelector('#snCd').focus()}
 else if(a==='solo'){root.hidden=true}
 else if(a==='jn'){busy=true;await enter(draft.toUpperCase().trim(),false);busy=false}
 else if(a==='leave')leave();
 else if(a==='bm'||a==='bp'||a==='br'){if(a==='br')resp=!resp;else botsN=Math.max(0,Math.min(40,botsN+(a==='bp'?1:-1)));HS.bn=botsN;HS.br=resp;push()}
 else if(a==='start')start();
 else if(a==='lobby'){stopView();root.hidden=false;HS={ph:'lobby',bn:botsN,br:resp};push()}
 else if(a==='copy'){try{await navigator.clipboard.writeText(code);b.textContent='✓ Skopiowano'}catch(x){b.textContent='Kod: '+code}}
}
root.onclick=end.onclick=quit.onclick=click;
root.addEventListener('input',e=>{if(e.target.id==='snCd')draft=e.target.value});
root.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter'&&e.target.id==='snCd')root.querySelector('[data-a=jn]').click()});
/* gdy widać menu, klawisze nie trafiają do gry */
addEventListener('keydown',e=>{if(e.target.tagName!=='INPUT'&&!root.hidden)e.stopImmediatePropagation()},true);
window.__netTurn=(x,y)=>{if(!R||!S||S.ph!=='play')return;const d=DIRS.findIndex(a=>a.x===x&&a.y===y);host?steer(R.uid,d):R.emit('act',{d})};
const hubLeave=window.__leave,hubShow=window.__show;
window.__leave=()=>{if(R)leave();if(hubLeave)hubLeave()};
window.__show=()=>{if(hubShow)hubShow();if(!R&&!root.hidden)join()};
window.__joinFromHub=async c=>{if(R)leave();join();await enter(String(c).replace(/^snake-/i,'').toUpperCase(),false)};
window.__snakeInGame=()=>!!(R&&S&&S.ph==='play');
const back=document.createElement('button');back.className='sec';back.textContent='Menu pokoi';back.onclick=()=>{back.blur();join()};
document.getElementById('ov').append(back);
join();
})();
