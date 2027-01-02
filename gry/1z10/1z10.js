const QA=`Stolica Australii?|Canberra|Sydney|Melbourne
Najdłuższa rzeka w Polsce?|Wisła|Odra|Warta
Rok bitwy pod Grunwaldem?|1410|1385|1525
Autor „Pana Tadeusza”?|Adam Mickiewicz|Juliusz Słowacki|Henryk Sienkiewicz
Symbol chemiczny złota?|Au|Ag|Zn
Ile nóg ma pająk?|8|6|10
Największa planeta Układu Słonecznego?|Jowisz|Saturn|Neptun
Stolica Kanady?|Ottawa|Toronto|Montreal
Kto namalował „Mona Lisę”?|Leonardo da Vinci|Michał Anioł|Rafael
Najwyższy szczyt Polski?|Rysy|Śnieżka|Babia Góra
Ile to 7 razy 8?|56|54|64
Największy ocean?|Spokojny|Atlantycki|Indyjski
Rok wejścia Polski do UE?|2004|1999|2007
Autor „Lalki”?|Bolesław Prus|Eliza Orzeszkowa|Władysław Reymont
Gaz potrzebny ludziom do oddychania?|Tlen|Azot|Hel
Stolica Japonii?|Tokio|Kioto|Osaka
Ile boków ma sześciokąt?|6|5|8
Pierwszy król Polski?|Bolesław Chrobry|Mieszko I|Kazimierz Wielki
Największy ssak świata?|Płetwal błękitny|Słoń afrykański|Kaszalot
Kto odkrył polon i rad wraz z mężem?|Maria Skłodowska-Curie|Rosalind Franklin|Lise Meitner
Nad jaką rzeką leży Paryż?|Sekwaną|Loarą|Renem
Ile minut ma doba?|1440|1240|1640
Stolica Hiszpanii?|Madryt|Barcelona|Sewilla
W którym roku zaczęła się II wojna światowa?|1939|1914|1941
Autor „Quo vadis”?|Henryk Sienkiewicz|Bolesław Prus|Stefan Żeromski
Wzór chemiczny wody?|H2O|CO2|O3
Z czego głównie robi się tofu?|Z soi|Z ryżu|Z mleka
Ile zawodników jednej drużyny gra w siatkówkę na boisku?|6|5|7
Która planeta jest najbliżej Słońca?|Merkury|Wenus|Mars
Stolica Norwegii?|Oslo|Bergen|Sztokholm
Kompozytor „Czterech pór roku”?|Vivaldi|Mozart|Bach
Ile wynosi pierwiastek z 144?|12|14|11
W jakim mieście stoi Wawel?|W Krakowie|W Gnieźnie|W Poznaniu
Na jakim kontynencie leży Egipt (w większości)?|W Afryce|W Azji|W Europie
Ile kości ma dorosły człowiek (około)?|206|306|106
Kto napisał „Romea i Julię”?|Szekspir|Molier|Goethe`.split('\n').map(x=>x.split('|'));
const BG=(()=>{let s='<svg viewBox="0 0 1000 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#050b2e"/><stop offset=".55" stop-color="#1b2a7a"/><stop offset="1" stop-color="#05061a"/></linearGradient><linearGradient id="beam" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#bfe4ff" stop-opacity=".45"/><stop offset="1" stop-color="#bfe4ff" stop-opacity="0"/></linearGradient><radialGradient id="glow"><stop stop-color="#5fd8ff" stop-opacity=".65"/><stop offset="1" stop-color="#5fd8ff" stop-opacity="0"/></radialGradient><filter id="blur" x="-30%" y="-100%" width="160%" height="300%"><feGaussianBlur stdDeviation="22"/></filter></defs><rect width="1000" height="600" fill="url(#bg)"/>';
 [['#25e6c0',150],['#8a5cff',200],['#ff5fb0',255]].forEach(([c,y])=>s+=`<path d="M-50 ${y} C220 ${y-150} 420 ${y+90} 650 ${y-40} S950 ${y-90} 1060 ${y-20}" fill="none" stroke="${c}" stroke-width="34" opacity=".45" filter="url(#blur)"/>`);
 for(let i=0;i<70;i++)s+=`<circle cx="${i*137%1000}" cy="${i*71%300}" r="${i%9?1.2:3}" fill="#fff" opacity="${i%3?.4:.85}"/>`;
 [80,290,500,710,920].forEach(x=>s+=`<path d="M${x-10} 0 L${x+10} 0 L${x+90} 430 L${x-90} 430Z" fill="url(#beam)" opacity=".55"/><circle cx="${x}" cy="6" r="12" fill="#eaf7ff"/>`);
 s+='<ellipse cx="500" cy="590" rx="720" ry="270" fill="#070a24" stroke="#5fd8ff" stroke-width="4"/><ellipse cx="500" cy="500" rx="330" ry="120" fill="url(#glow)"/>';
 [[200,75],[150,55],[100,36]].forEach(([x,y],i)=>s+=`<ellipse cx="500" cy="505" rx="${x}" ry="${y}" fill="none" stroke="${i%2?'#ffd23f':'#5fd8ff'}" stroke-width="4" opacity=".8"/>`);
 return s+'<text x="500" y="520" text-anchor="middle" font-size="44" font-weight="900" fill="#ffd23f" font-family="Fredoka,system-ui,sans-serif">1 z 10</text></svg>'})();
/* pozycja stanowiska: półkole jak w studiu, na telefonie dwa łuki po 5 */
function spot(i,n){if(innerWidth<=600){const r=i/5|0,m=Math.min(5,n-r*5),k=i%5-(m-1)/2;return`--x:${50+k*19.5}%;--y:${8+r*43+k*k*1.6}%`}const k=i-(n-1)/2;return`--x:${50+k*9.8}%;--y:${22+k*k*1.25}%`}
const $=s=>document.querySelector(s),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),ROOMS='j10Rooms',T=20;
const pb=()=>{try{return window.parent!==window?window.parent.PLATFORM_BRIDGE||null:null}catch(e){return null}};
let D=null,ref=null,code='',me='',loc=[],err='',seq=-1,t0=0,rec='';
const mix=a=>{for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
function ask(g,turn){let used=g.used||[];if(used.length>=QA.length)used=[];let q;do q=Math.random()*QA.length|0;while(used.includes(q));Object.assign(g,{turn,q,used:[...used,q],perm:mix([0,1,2]),ph:'q',seq:(g.seq||0)+1})}
const next=(g,i)=>{do i=(i+1)%g.ord.length;while(!g.lives[i]);return i};
function begin(d){const ord=mix(Object.keys(d.players));if(ord.length<2)return;const g={ord,lives:ord.map(()=>3),asked:0,seq:d.g?d.g.seq:0,game:Date.now()};ask(g,0);d.g=g;d.status='playing'}
function answer(d,n,k){const g=d.g;if(!g||g.ph!=='q'||g.seq!==n)return;const i=g.turn,ok=k===0;if(!ok)g.lives[i]--;g.asked++;g.last=`Numer ${i+1}: ${ok?'DOBRZE ✅':'ŹLE ❌ Poprawnie: '+QA[g.q][1]}`;
 const alive=g.lives.filter(x=>x>0).length,N=g.ord.length;
 if(alive<2){g.ph='end';g.seq++}else if(g.asked<2*N)ask(g,g.asked%N);else if(g.asked===2*N)ask(g,g.lives[0]?0:next(g,0));else if(ok){g.ph='pick';g.seq++}else ask(g,next(g,i))}
function choose(d,n,i){const g=d.g;if(g&&g.ph==='pick'&&g.seq===n&&g.lives[i])ask(g,i)}
function act(fn){if(ref)ref.transaction(d=>{if(d)fn(d);return d}).catch(e=>{err=e.message;render()});else{fn(D);render()}}
function render(){const a=$('#app'),B=(t,on,c='')=>`<button class="${c}" onclick="${on}">${t}</button>`;
 if(!D||!D.g){if(setup){$('#onlineGate')?.remove();a.innerHTML=setupScreen()}else{a.innerHTML='';gate()}return}
 $('#onlineGate')?.remove();
 const g=D.g,P=D.players||{},ids=g?g.ord:Object.keys(P),host=!ref||D.host===me,mine=g&&(!ref||g.ord[g.turn]===me),name=i=>esc((P[ids[i]]||{}).name||'—');
 if(g&&g.seq!==seq){seq=g.seq;t0=Date.now()}
 const pick=g&&g.ph==='pick'&&mine;
 let h=(ref?`<p>Kod pokoju: <b>${code}</b></p>`:'')+'<div class="wrap"><div class="stage">'+BG+ids.map((u,i)=>{const l=g?g.lives[i]:3,c=g&&l>0&&pick;return `<button class="p${g&&g.ph!=='end'&&g.turn===i?' act':''}${l?'':' out'}${c?' choose':''}" style="${spot(i,ids.length)}" ${c?`onclick="act(d=>choose(d,${g.seq},${i}))"`:'disabled'}><div class="man"></div><div class="ava" data-i="${i}"></div><div class="desk" style="${['a','b','c'].map((v,x)=>`--${v}:${x<l?'#ffd27a':'#4a4e63'}`).join(';')}"></div><div class="scr"><span class="name">${name(i)}</span><span class="nr">${g?i+1:'?'}</span><span class="l">${[0,1,2].map(x=>`<i class="${x<l?'on':''}"></i>`).join('')}</span></div></button>`}).join('')+'</div></div>';
 h+=g.last?`<p>${esc(g.last)}</p>`:'';
  if(g.ph==='q')h+=`<div class="q"><p>Pytanie dla numeru <b>${g.turn+1}</b> (${name(g.turn)}) · ⏱️ <span id="t"></span></p><h2>${QA[g.q][0]}</h2>${g.perm.map(k=>`<button ${mine?'':'disabled'} onclick="act(d=>answer(d,${g.seq},${k}))">${QA[g.q][k+1]}</button>`).join('')}</div>`;
  else if(g.ph==='pick')h+=`<h2>${pick?'Dobrze! Kliknij stanowisko następnego pytanego.':`Numer ${g.turn+1} wyznacza następnego…`}</h2>`;
  else{const w=g.lives.findIndex(x=>x>0);h+=`<h2>🏆 Wygrywa numer ${w+1}: ${name(w)}</h2>`+(host?B('Zagraj jeszcze raz','rematch()','gold'):'');record(g,w)}
 a.innerHTML=h+'<br>'+B('← Wyjdź','leave()');avatars(ids,P)}
/* awatary nad pulpitami; rozmiar zależy od szerokości studia */
function avatars(ids,P){const C=['#e63946','#2a9df4','#f2c230','#3a9b62','#b04fe0','#ff8c42','#00b8a9','#f25fa0','#8d6e63','#90a4ae'],w=$('.stage').clientWidth||700,size=Math.round(w*(innerWidth<=600?.12:.062));
 document.querySelectorAll('.ava').forEach(e=>{const i=+e.dataset.i,p=P[ids[i]]||{};e.innerHTML=pav(ref?ids[i]:null,p.color||C[i],size,p.name||'—')})}
['ACC','fbDB'].forEach(n=>Object.defineProperty(window,n,{get:()=>{const p=pb();return p?p[n]:n==='ACC'?{user:null,nick:'',col:'',admin:false}:null},configurable:true}));
  const AVC={};let avT=null;
  function avData(uid){
    if(!uid)return {};
    const A=typeof ACC!=='undefined'?ACC:null;
    if(A&&A.user&&A.user.uid===uid)return {a:A.avatar,h:A.hat};
    if(!AVC[uid]&&typeof fbDB!=='undefined'&&fbDB){
      AVC[uid]={};
      fbDB.ref('publicUsers/'+uid).once('value').then(s=>{const v=s.val();if(!v)return;AVC[uid]={a:v.avatar,h:v.hat};clearTimeout(avT);avT=setTimeout(()=>{render()},60)}).catch(e=>console.warn('Avatar:',e));
    }
    return AVC[uid]||{};
  }
  function pav(uid,color,size,name){
    const c=/^#[0-9a-f]{6}$/i.test(color)?color:'#888888',d=avData(uid);
    let inner='';
    try{
      const P_=window.parent;
      if(P_!==window&&P_.accAvatarHTML)inner=P_.accAvatarHTML(d.a,c,size,name,d.h).replace(/(src=")(assets\/)/g,(m,q,p)=>q+new URL(p,P_.document.baseURI).href);
    }catch(e){}
    if(!inner)inner='<i class="accav accavph" style="width:'+size+'px;height:'+size+'px;font-size:'+Math.round(size*.45)+'px;background:'+c+'">'+esc(String(name||'').trim().charAt(0).toUpperCase())+'</i>';
    return '<span class="pav" style="--pc:'+c+';width:'+size+'px;height:'+size+'px">'+inner+'</span>';
  }
let nick='',col='',joinCode='',setup=0,names=[],busy=false;
const floats=a=>a.map((e,i)=>`<span style="left:${(i*8.7+3)%96}%;animation-duration:${14+(i*5)%11}s;animation-delay:-${(i*3.3)%14}s">${e}</span>`).join('');
const FL=['❓','✏️','💬','🧠','📖','💡','🏆','📝','🎯','⏱️','🎓','🌍'];
const fail=t=>{err=t;render()};
function gate(){
 let el=$('#onlineGate');const inRoom=!!ref;
 if(el&&!inRoom&&el.classList.contains('inlobby')){el.remove();el=null}
 if(!el){el=document.createElement('div');el.id='onlineGate';
  el.innerHTML=`<div class="og-bg" aria-hidden="true">${floats(FL)}</div><div class="og-wrap">
  <div class="og-logo" role="img" aria-label="1 z 10">${['1','&nbsp;','Z','&nbsp;','1','0'].map((c,i)=>`<b style="--i:${i}">${c}</b>`).join('')}</div>
  <p class="og-sub">Odpowiadaj. Przetrwaj. Wygraj.</p>
  <div class="og-main">
   <button id="createOnline" class="og-btn og-gold"><span class="og-ic">🏠</span><span>Utwórz pokój</span></button>
   <button id="showJoin" class="og-btn og-red"><span class="og-ic">🚪</span><span>Dołącz do znajomego</span></button>
   <button id="localMode" class="og-btn og-ghost"><span class="og-ic">🎲</span><span>Gra lokalnie na jednym urządzeniu</span></button></div>
  <div id="joinArea" class="og-pane"><label for="roomCode"><b>Kod pokoju od znajomego</b></label>
   <div class="og-join"><input id="roomCode" maxlength="5" placeholder="A8K2Q" autocomplete="off"><button id="joinOnline" class="og-btn og-green">Dołącz</button></div></div>
  <div class="og-lobby"><div class="og-codewrap">Kod pokoju<div class="og-code" id="roomCodeLabel"></div></div>
   <div id="onlineStatus">Oczekiwanie na graczy…</div><div id="onlinePlayers"></div><div id="onlineMoney"></div>
   <button id="startOnline" class="og-btn og-gold" style="display:none">Rozpocznij grę</button>
   <button id="copyRoom" class="og-btn og-ghost" style="margin-top:10px">📋 Kopiuj kod pokoju</button></div>
  <div id="onlineError" role="alert"></div></div>`;
  document.body.appendChild(el);
  const q=x=>el.querySelector(x);
  q('#createOnline').onclick=()=>enter(true);
  q('#localMode').onclick=()=>{setup=2+1;names=[];err='';render()};
  q('#showJoin').onclick=()=>{const o=q('#joinArea').style.display==='block';q('#joinArea').style.display=o?'none':'block';fail('');if(!o)setTimeout(()=>q('#roomCode').focus(),60)};
  q('#roomCode').value=joinCode;q('#roomCode').oninput=e=>joinCode=e.target.value;q('#roomCode').onkeydown=e=>{if(e.key==='Enter')enter(false)};
  q('#joinOnline').onclick=()=>enter(false);
  q('#startOnline').onclick=()=>{if(players().length<2)return fail('Nie udało się rozpocząć gry: Do gry potrzebne są co najmniej 2 osoby.');err='';act(begin)};
  q('#copyRoom').onclick=()=>navigator.clipboard?.writeText(code).then(()=>fail('Kod pokoju skopiowany.')).catch(()=>fail('Kod pokoju: '+code))}
 const q=x=>el.querySelector(x);
 q('#onlineError').textContent=err;el.classList.toggle('inlobby',inRoom);if(!inRoom)return;
 const P=players(),host=D&&D.host===me;q('#joinArea').style.display='none';q('#roomCodeLabel').textContent=code;
 q('#onlineStatus').textContent=`Gracze: ${P.length}. ${host?'Możesz rozpocząć grę, gdy dołączy co najmniej 2 osoby.':'Czekaj, aż host rozpocznie grę.'}`;
 q('#onlinePlayers').innerHTML=P.map((p,i)=>`<div style="padding:6px 0">${pav(p.id,p.color,38,p.name)} ${i+1}. ${esc(p.name)}${p.id===D.host?' <b style="color:#f2c230">(host)</b>':''}${p.id===me?' <b>(Ty)</b>':''}</div>`).join('');
 q('#onlineMoney').textContent='Od 2 do 10 graczy · 3 życia';q('#startOnline').style.display=host?'block':'none'}
const players=()=>Object.values(D&&D.players||{}).sort((a,b)=>(a.order||0)-(b.order||0));
function setupScreen(){
 const C=['#e63946','#2a9df4','#f2c230','#3a9b62','#b04fe0','#ff8c42','#00b8a9','#f25fa0','#8d6e63','#90a4ae'];
 return `<div id="obBg" aria-hidden="true">${floats(FL)}</div><div class="ob ob-compact" data-t="lg"><button class="ob-back" onclick="setup=0;render()">← Wstecz</button><div class="ob-wrap">
 <p class="ob-sub">Gra lokalna</p><div class="ob-pane"><label>Liczba graczy</label>
 <div class="ob-chips" style="display:flex;gap:10px;justify-content:center;align-items:center"><button class="ob-chip" ${setup<=2?'disabled':''} onclick="setup--;render()">−</button><b style="min-width:2.5em;text-align:center;font-size:24px">${setup}</b><button class="ob-chip" ${setup>=10?'disabled':''} onclick="setup++;render()">+</button></div>
 ${[...Array(setup)].map((_,i)=>`<div class="ob-prow"><i style="background:${C[i]}"></i><input maxlength="14" value="${esc(names[i]??'Gracz '+(i+1))}" oninput="names[${i}]=this.value" aria-label="Nick gracza ${i+1}"></div>`).join('')}
 <button class="ob-btn ob-gold" onclick="local()"><span class="ob-ic">🚀</span><span>Rozpocznij grę</span></button></div></div></div>`}
function rematch(){const p=pb();if(ref&&p&&p.serverReopenRoom)p.serverReopenRoom(ref);act(begin)}
function record(g,w){const p=pb();if(!ref||!p||rec===code+g.game)return;rec=code+g.game;if(p.serverMarkRoomFinished)p.serverMarkRoomFinished(ref);if(p.statsRecord)p.statsRecord('j10_'+code+'_'+g.game,'j10',g.ord[w]===me?'w':'l',g.ord.map(u=>({uid:u,name:(D.players[u]||{}).name||'Gracz'})))}
function local(){D={players:{}};for(let i=0;i<setup;i++)D.players['p'+i]={name:String(names[i]??'').replace(/[<>&]/g,'').trim().slice(0,14)||'Gracz '+(i+1)};setup=0;begin(D);render()}
async function enter(create){if(busy)return;busy=true;
 try{const p=pb();if(!p)throw new Error('Brak połączenia z platformą — otwórz grę przez index.html.');
  const c=create?Math.random().toString(36).slice(2,7).toUpperCase().padEnd(5,'X'):String(joinCode).toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,5);
  if(c.length!==5)throw new Error('Wpisz pięcioznakowy kod pokoju.');
  const uid=await p.onlineEnsureAuth(),r=p.fbDB.ref(ROOMS+'/'+c),A=p.ACC||{};
  const pl={id:uid,name:String(nick||A.nick||'Gracz').replace(/[<>&]/g,'').trim().slice(0,14)||'Gracz',color:col||A.col||'#2a9df4',order:0};
  if(create)await r.set({status:'lobby',host:uid,createdAt:p.firebase.database.ServerValue.TIMESTAMP,players:{[uid]:pl}});
  else{const d=(await r.once('value')).val();if(!d)throw new Error('Nie znaleziono pokoju o takim kodzie.');
   if(!(d.players&&d.players[uid])){const P=Object.values(d.players||{});if(d.status!=='lobby')throw new Error('Ta rozgrywka już się rozpoczęła.');if(P.length>=10)throw new Error('Pokój jest pełny.');
    pl.order=Math.max(-1,...P.map(x=>Number(x.order)||0))+1;await r.child('players/'+uid).set(pl)}}
  leave();me=uid;ref=r;code=c;render();
  r.on('value',s=>{if(ref!==r)return;D=s.val();err=D?'':'Pokój został usunięty.';render()},e=>fail('Błąd połączenia: '+e.message))
 }catch(e){fail('Nie udało się '+(create?'utworzyć pokoju: ':'dołączyć: ')+e.message)}finally{busy=false}}
function leave(){if(ref){ref.off('value');if(!D||D.status==='lobby')ref.child('players/'+me).remove()}ref=null;D=null;err='';seq=-1;setup=0;render()}
setInterval(()=>{const g=D&&D.g;if(window.parent!==window)window.parent.postMessage({type:'gmenu-lobby',lobby:!!$('#onlineGate')},'*');if(!g||g.ph==='end')return;const s=(Date.now()-t0)/1000,late=!ref||g.ord[g.turn]===me?T:T+5;if($('#t'))$('#t').textContent=Math.max(0,Math.ceil(T-s));
 if(s>late){t0=Date.now();const n=g.seq;act(d=>g.ph==='q'?answer(d,n,-1):choose(d,n,next(d.g,d.g.turn)))}},500);
addEventListener('resize',()=>{if(D)render()});
window.__show=()=>{leave()};window.__leave=leave;window.__inRoom=()=>!!ref;window.__joinFromHub=async c=>{leave();joinCode=c;await enter(false)};
window.__setNick=n=>{nick=n};window.__setCol=c=>{col=c};
render();
