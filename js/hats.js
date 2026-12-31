/* ===== CZAPKI NA AVATAR: paczki kart w Sklepie =====
   Paczka kosztuje 75 pączków i zawiera 1 kartę. Karta to JEDEN fragment jednej czapki (np. 2/5).
   Gdy gracz zbierze wszystkie fragmenty, czapka jest odblokowana i może ją założyć na avatar.
   Dane: users/{uid}/hats = {f:{idCzapki:maska bitowa fragmentów}, eq:'idCzapki', n:liczba otwartych paczek, d:{'idCzapki:nrFragmentu':liczba duplikatów}}
   Założona czapka jest kopiowana do publicUsers/{uid}/hat, żeby widzieli ją znajomi.
   Gdy reguły bazy blokują zapis, kolekcja działa lokalnie (localStorage), tak jak portfel.
   Czapki dodajesz/zmieniasz w tablicy HATS poniżej (plik PNG/WebP wrzuć do assets/czapki/). */
(function(){
'use strict';
const PRICE=75,CARDS=1; /* jedna paczka = jedna karta = jeden fragment jednej czapki */
/* rekompensata w pączkach za duplikat z paczki, zależnie od rzadkości */
const COMP={c:40,r:60,e:90,l:140};
/* rzadkości: w = waga losowania */
const RAR={
  c:{n:'Zwykła',col:'#9fb3c8',w:55},
  r:{n:'Rzadka',col:'#4aa3ff',w:28},
  e:{n:'Epicka',col:'#b46bff',w:13},
  l:{n:'Legendarna',col:'#ffc83d',w:4}
};
/* f = ile fragmentów trzeba zebrać; w/y/x = położenie na avatarze (szerokość czapki jako ułamek avatara,
   y = gdzie leży dolna krawędź czapki liczona od góry avatara, x = przesunięcie w bok); ar = wysokość/szerokość obrazka */
const HATS=[
  {id:'slomka',   n:'Słomkowy kapelusz',            r:'c',f:3,ar:.542,w:1.34,y:0.38,x:0},
  {id:'daszek',   n:'Czapka z koroną',              r:'c',f:3,ar:.61, w:1.06,y:0.36,x:0},
  {id:'rybak',    n:'Kapelusz z uśmiechem',         r:'c',f:3,ar:.606,w:1.28,y:0.36,x:0},
  {id:'jodelka',  n:'Czapka z jodełką',             r:'c',f:3,ar:.621,w:1.06,y:0.36,x:0},
  {id:'beanie',   n:'Czarna czapka zimowa',         r:'c',f:3,ar:.796,w:1.04,y:0.40,x:0},
  {id:'kowboj',   n:'Kowbojski kapelusz',           r:'r',f:4,ar:.581,w:1.34,y:0.38,x:0},
  {id:'kokarda',  n:'Czerwona kokarda',             r:'r',f:4,ar:.726,w:0.62,y:0.3,x:-.26},
  {id:'wiedzma',  n:'Kapelusz czarownicy',          r:'r',f:4,ar:.615,w:1.34,y:0.38,x:0},
  {id:'mikolaj',  n:'Czapka Mikołaja',              r:'r',f:4,ar:.682,w:1.14,y:0.40,x:0},
  {id:'uszanka',  n:'Uszanka',                      r:'e',f:5,ar:.746,w:1.18,y:0.52,x:0},
  {id:'sluchawki',n:'Słuchawki z kocimi uszkami',   r:'e',f:5,ar:.918,w:1.43,y:0.5,x:0,fc:.6,
   /* tylna warstwa (wkładki nauszników) leży ZA głową, przednia (opaska i obudowy nauszników) PRZED nią */
   layers:[{w:1.43,l:-.213,t:-.42,bk:1},{w:1.43,l:-.213,t:-.42,c:'polygon(0 0,100% 0,100% 100%,74% 100%,74% 42%,26% 42%,26% 100%,0 100%)',sh:1}]},
  {id:'blazen',   n:'Czapka błazna',                r:'e',f:5,ar:.633,w:1.1,y:0.34,x:0},
  {id:'korona',   n:'Złota korona',                 r:'l',f:6,ar:.607,w:1.18,y:0.32,x:0},
  {id:'mrok',     n:'Mroczna czapka błazna',        r:'l',f:6,ar:.685,w:1.1,y:0.36,x:0}
];
const BY={};HATS.forEach(h=>BY[h.id]=h);
const IMG=id=>'assets/czapki/'+id+'.webp'+'?v=3';
const DONUT='assets/donut.png';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pop=m=>{let n=0;m=m|0;while(m){n+=m&1;m>>>=1}return n};
const full=(id,mask)=>BY[id]&&pop(mask)>=BY[id].f;

/* ----- nakładka na avatar (używa jej accAvatarHTML w core-platform.js) ----- */
/* ----- dopasowanie do postaci na avatarze -----
   Avatar to zwykłe zdjęcie/obrazek, a postać (głowa) często jest mniejsza i niżej niż góra kółka.
   Wykrywamy więc postać (odróżniamy ją od tła przy brzegu kółka) i przesuwamy/skalujemy czapkę na jej głowę.
   Gdy wykrycie się nie uda (np. twarz wypełnia całe kółko), czapka zostaje na domyślnym miejscu. */
const FIT=new Map(),FITQ=new Set();
const fitKey=a=>{let h=5381;for(let i=0;i<a.length;i+=37)h=((h<<5)+h+a.charCodeAt(i))|0;return 'k'+(h>>>0).toString(36)+a.length};
function fitDetect(img){
  const N=64,c=document.createElement('canvas');c.width=c.height=N;
  const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0,N,N);
  let d;try{d=x.getImageData(0,0,N,N).data}catch(e){return null}
  const R=N/2,ring=[],px=[];
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    const dx=i+.5-R,dy=j+.5-R,r=Math.hypot(dx,dy);if(r>R*.97)continue;
    const o=(j*N+i)*4;if(d[o+3]<128)continue;
    px.push([i,j,d[o],d[o+1],d[o+2]]);
    if(r>R*.8)ring.push([d[o],d[o+1],d[o+2]]);
  }
  if(ring.length<40)return null;
  const med=k=>{const v=ring.map(p=>p[k]).sort((a,b)=>a-b);return v[v.length>>1]};
  const bg=[med(0),med(1),med(2)];
  const dist=(r,g,b)=>Math.hypot(r-bg[0],g-bg[1],b-bg[2]);
  const ds=ring.map(p=>dist(p[0],p[1],p[2])).sort((a,b)=>a-b),sp=ds[ds.length>>1];
  const T=Math.max(46,sp*2.4+26);
  const rows=Array.from({length:N},()=>[]);let cnt=0;
  px.forEach(p=>{if(dist(p[2],p[3],p[4])>T){rows[p[1]].push(p[0]);cnt++}});
  if(cnt/px.length>.5||cnt/px.length<.015)return null;
  const ok=j=>rows[j].length>=3;
  let y0=0;while(y0<N&&!ok(y0))y0++;let y1=N-1;while(y1>y0&&!ok(y1))y1--;
  if(y0<N*.07||y1-y0<N*.12)return null;
  /* szerokość głowy: najszersza linia w górnej części postaci */
  const lim=y0+Math.max(4,Math.round((y1-y0)*.45));let hw=0,cs=0,cn=0;
  for(let j=y0;j<=lim&&j<N;j++){const r=rows[j].slice().sort((a,b)=>a-b);if(r.length<3)continue;
    const lo=r[Math.floor(r.length*.04)],hi=r[Math.ceil(r.length*.96)-1],w=hi-lo+1;
    if(w>hw)hw=w;cs+=(lo+hi+1)/2;cn++}
  if(!cn)return null;
  const W=hw/N,cx=cs/cn/N;
  if(W<.16||W>.9)return null;
  return {y:y0/N,w:W,cx};
}
function fitCss(f){
  if(!f)return '';
  const k=Math.max(.4,Math.min(1.1,f.w/.9)),ry=.62*f.w;
  return `;--hk:${k.toFixed(3)};--hx:${(f.cx-.5).toFixed(3)};--hy:${f.y.toFixed(3)};--hw:${f.w.toFixed(3)};--ecx:${f.cx.toFixed(3)};--ecy:${(f.y+ry).toFixed(3)};--erx:${(f.w/2).toFixed(3)};--ery:${ry.toFixed(3)}`;
}
function fitApply(key){
  const f=FIT.get(key);if(!f)return;
  document.querySelectorAll('.acchatw[data-fk="'+key+'"]').forEach(e=>{
    e.classList.add('fit');
    fitCss(f).slice(1).split(';').forEach(kv=>{const i=kv.indexOf(':');e.style.setProperty(kv.slice(0,i),kv.slice(i+1))});
  });
}
window.hatFitInfo=function(){return null};

window.hatOverlay=function(id,size,av){
  const h=BY[id];if(!h)return '';
  const S=size||40,src=IMG(h.id),px=n=>(+n).toFixed(1)+'px';
  const C=h.fc||.7;
  /* transformacja dopasowania (działa tylko w .acchatw.fit): skala wokół punktu zaczepienia czapki + przesunięcie na głowę postaci */
  const tf=(H,ox,oy)=>`;--H:${H};--C:${C};transform-origin:${ox} ${oy}`;
  /* cień rzucany przez czapkę na głowę: sylwetka czapki (rozmyta, przesunięta w dół, przycięta do kółka avatara) */
  const shadow=(w,l,t,fade,H,ox,oy)=>{
    const c=fade?';-webkit-mask-image:linear-gradient(180deg,#000 0,#000 28%,transparent 43%);mask-image:linear-gradient(180deg,#000 0,#000 28%,transparent 43%)':'';
    const one=(dy,bl,op)=>`<img class="acchatsi" alt="" draggable="false" src="${src}" style="width:${px(w)};left:${px(l)};top:${px(t+S*dy)};filter:brightness(0) blur(${px(S*bl)});opacity:${op}${c}${tf(H,ox,oy)}">`;
    return `<i class="acchatsh">${one(.11,.075,.28)}${one(.045,.028,.5)}</i>`;
  };
  if(h.layers){
    let bk='',fr='',sh='',cl='';
    h.layers.forEach(a=>{
      const w=S*a.w,l=S*a.l,t=S*a.t,ox=px(S*(.5-a.l)),oy=px(S*(.5-a.t));
      const img=`<img class="acchat${a.bk?' bk':''}" alt="" draggable="false" src="${src}" style="width:${px(w)};left:${px(l)};top:${px(t)}${a.c?';clip-path:'+a.c:''}${tf(.5,ox,oy)}">`;
      if(a.bk){bk+=img;if(av)cl=`<img class="acchatclone" alt="" draggable="false" src="${av}">`}else fr+=img;
      if(a.sh)sh+=shadow(w,l,t,true,.5,ox,oy);
    });
    return bk+cl+sh+fr;
  }
  const w=S*h.w,hh=w*h.ar,left=S/2-w/2+S*h.x,top=S*h.y-hh;
  return shadow(w,left,top,false,h.y,'50%','100%')
    +`<img class="acchat" alt="" draggable="false" src="${src}" style="width:${px(w)};left:${px(left)};top:${px(top)}${tf(h.y,'50%','100%')}">`;
};

/* ----- stan ----- */
let uid=null,H=null,busy=false,lastOpen=null;
const lkey=()=>'hats_'+uid,path=()=>'users/'+uid+'/hats';
function norm(v){
  const f={};
  if(v&&v.f&&typeof v.f==='object')Object.keys(v.f).forEach(k=>{if(BY[k]){const m=(+v.f[k])|0;if(m>0)f[k]=m&((1<<BY[k].f)-1)}});
  const eq=v&&BY[v.eq]&&full(v.eq,f[v.eq])?v.eq:'';
  /* d = duplikaty: klucz "idCzapki:numerFragmentu" → liczba sztuk */
  const d={};
  if(v&&v.d&&typeof v.d==='object')Object.keys(v.d).forEach(k=>{const[id,i]=k.split(':'),c=(+v.d[k])|0;if(BY[id]&&+i>=0&&+i<BY[id].f&&c>0)d[k]=c});
  const t=Object.assign({},v&&v.t); /* wykonane wymiany */
  return {f,d,t,eq,n:Math.max(0,(+(v&&v.n))|0)};
}
function readLocal(){try{return JSON.parse(localStorage.getItem(lkey())||'null')}catch(e){return null}}
function saveLocal(){try{localStorage.setItem(lkey(),JSON.stringify(H))}catch(e){}}
async function mutate(fn){
  if(!uid)return false;
  let ok=false;
  try{
    const r=await fbDB.ref(path()).transaction(cur=>{
      const base=(cur==null)?(H||readLocal()):cur;
      const n=fn(norm(base));
      return n||undefined;
    });
    if(!r.committed)return false;
    H=norm(r.snapshot.val());ok=true;
  }catch(e){
    const n=fn(norm(H||readLocal()));if(!n)return false;H=norm(n);ok=true;
  }
  saveLocal();return ok;
}
function setHat(id){
  if(typeof ACC==='undefined')return;
  ACC.hat=id||'';
  if(uid&&typeof fbDB!=='undefined'&&fbDB){try{fbDB.ref('publicUsers/'+uid+'/hat').set(id||null).catch(()=>{})}catch(e){}}
  if(typeof HAT_PUB!=='undefined')HAT_PUB[uid]=id||'';
}
async function load(){
  const me=uid;let v=null;
  try{v=(await fbDB.ref(path()).once('value')).val()}catch(e){v=readLocal()}
  if(me!==uid)return;
  if(v==null)v=readLocal();
  H=norm(v);saveLocal();
  setHat(H.eq);
  if(typeof window.accBar==='function')window.accBar();
  shopRefresh();
}

/* ----- losowanie ----- */
function rnd(){const a=new Uint32Array(1);(window.crypto||window.msCrypto).getRandomValues(a);return a[0]/4294967296}
function rollCard(){
  const tot=Object.keys(RAR).reduce((s,k)=>s+RAR[k].w,0);
  let x=rnd()*tot,rar='c';
  for(const k of Object.keys(RAR)){if(x<RAR[k].w){rar=k;break}x-=RAR[k].w}
  const pool=HATS.filter(h=>h.r===rar),h=pool[Math.floor(rnd()*pool.length)];
  return {id:h.id,i:Math.floor(rnd()*h.f)};
}
/* nakłada wylosowane karty na stan; zwraca nowy stan i opis każdej karty (nowa/duplikat, czy czapka kompletna) */
function applyCards(cards,cur){
  const f=Object.assign({},cur.f),d=Object.assign({},cur.d),out=[];
  cards.forEach(c=>{
    const bit=1<<c.i,had=(f[c.id]|0)&bit;
    if(had){const k=c.id+':'+c.i;d[k]=(d[k]|0)+1;out.push({id:c.id,i:c.i,dupe:true,done:false})}
    else{f[c.id]=(f[c.id]|0)|bit;out.push({id:c.id,i:c.i,dupe:false,done:full(c.id,f[c.id])})}
  });
  return {state:{f,d,t:cur.t,eq:cur.eq,n:cur.n+1},out};
}

async function openPack(){
  if(busy||!uid||!H||typeof ECON==='undefined')return false;
  const w=ECON.get();
  if(!w||w.donuts<PRICE){notice('Potrzebujesz '+PRICE+' pączków (masz '+(w?w.donuts:0)+').');return false}
  busy=true;shopRefresh();
  let result=null;
  try{
    if(!await ECON.spendDonuts(PRICE)){notice('Nie udało się pobrać pączków. Spróbuj ponownie.');return false}
    const cards=[];for(let k=0;k<CARDS;k++)cards.push(rollCard());
    let out=null;
    const ok=await mutate(cur=>{const r=applyCards(cards,cur);out=r.out;return r.state});
    if(!ok||!out){await ECON.addDonuts(PRICE,'zwrot za paczkę');notice('Nie udało się otworzyć paczki. Zwróciliśmy pączki.');return false}
    result={cards:out,mask:Object.assign({},H.f)};
  }catch(e){console.warn('Paczka czapek:',e);notice('Coś poszło nie tak. Spróbuj ponownie.');return false}
  finally{busy=false}
  showPack(result);
  return true;
}

/* ----- widoki ----- */
function fragArt(h,mask,hi){
  const n=h.f;let s=`<div class="hs-circ"><div class="hs-art" style="aspect-ratio:${(1/h.ar).toFixed(3)}"><img class="hs-base" src="${IMG(h.id)}" alt="" draggable="false">`;
  if(full(h.id,mask))return s.replace('class="hs-art"','class="hs-art done"').replace(/<img class="hs-base"/,'<img class="hs-full"')+'</div></div>';
  for(let i=0;i<n;i++){
    if(!((mask|0)&(1<<i)))continue;
    s+=`<img class="hs-part${i===hi?' hi':''}" src="${IMG(h.id)}" alt="" draggable="false" style="clip-path:inset(0 ${(100-(i+1)/n*100).toFixed(2)}% 0 ${(i/n*100).toFixed(2)}%)">`;
  }
  return s+'</div></div>';
}
function notice(t){
  let e=document.getElementById('hatnote');
  if(!e){e=document.createElement('div');e.id='hatnote';document.body.appendChild(e)}
  e.textContent=t;e.className='on';clearTimeout(notice.t);notice.t=setTimeout(()=>e.className='',3200);
}
function shopHTML(){
  if(!uid||!H)return '<div id="hatshop"><h2>Sklep</h2><p class="lgnote">Zaloguj się, aby kupować paczki i zbierać czapki na avatar.</p></div>';
  const w=typeof ECON!=='undefined'&&ECON.get?ECON.get():null,don=w?w.donuts:0,can=don>=PRICE&&!busy;
  const owned=HATS.filter(h=>full(h.id,H.f[h.id])).length;
  const odds=Object.keys(RAR).map(k=>`<span class="hs-odd" style="--rc:${RAR[k].col}"><i></i>${RAR[k].n} ${Math.round(RAR[k].w)}%</span>`).join('');
  const nm=(typeof ACC!=='undefined'&&(ACC.nick||(ACC.user&&(ACC.user.displayName||ACC.user.email))))||'';
  const me=typeof accAvatarHTML==='function'?accAvatarHTML(ACC.avatar,ACC.col,84,nm,H.eq):'';
  const eqH=BY[H.eq];
  const seen=HATS.filter(h=>pop(H.f[h.id]|0)>0);
  const cards=seen.map(h=>{
    const m=H.f[h.id]|0,got=pop(m),ok=got>=h.f,R=RAR[h.r],on=H.eq===h.id;
    return `<div class="hs-card${ok?' ok':''}${on?' on':''}" style="--rc:${R.col}">
      <span class="hs-rar">${R.n}</span>${fragArt(h,m,-1)}
      <b>${esc(h.n)}</b>
      <div class="hs-prog"><i style="width:${Math.round(got/h.f*100)}%"></i></div>
      <small>${ok?'Odblokowana':got+' / '+h.f+' fragmentów'}</small>
      ${ok?`<button type="button" class="lgbtn${on?'':' go'}" onclick="HATS.equip('${on?'':h.id}')">${on?'Zdejmij':'Załóż'}</button>`:''}
    </div>`;
  }).join('');
  const dupes=HATS.map(h=>Array.from({length:h.f},(_,i)=>{
    const c=(H.d||{})[h.id+':'+i]|0,R=RAR[h.r];
    return c?`<div class="hs-card" style="--rc:${R.col}"><span class="hs-rar">${R.n}</span>${fragArt(h,1<<i,-1)}<b>${esc(h.n)}</b><small>Fragment ${i+1} / ${h.f} · ×${c}</small></div>`:'';
  }).join('')).join('');
  return `<div id="hatshop"><h2>Sklep</h2>
    <div class="hs-top">
      <section class="hs-pack">
        <div class="hs-packart" aria-hidden="true"><img src="assets/czapki/paczka.webp?v=3" alt="" draggable="false"></div>
        <div class="hs-packinfo">
          <h3>Paczka czapek</h3>
          <p>W paczce jest 1 karta: jeden fragment jednej czapki na avatar (np. 2/5). Zbierz wszystkie fragmenty, żeby ją odblokować. Za duplikat możesz wziąć pączki albo zachować go na wymianę.</p>
          <div class="hs-odds">${odds}</div>
          <button type="button" class="lgbtn go hs-buy" onclick="HATS.open()"${can?'':' disabled'}>Otwórz paczkę · ${PRICE} <img src="${DONUT}" alt="pączków" width="22" height="22"></button>
          ${don<PRICE?`<small class="hs-low">Brakuje ${PRICE-don} pączków. Pączki dostajesz za wygrane gry i dzienną nagrodę.</small>`:''}
        </div>
      </section>
      <section class="hs-me"><div class="hs-meav">${me}</div><b>${eqH?esc(eqH.n):'Bez czapki'}</b><small>${owned} / ${HATS.length} czapek</small>${eqH?'<button type="button" class="lgbtn" onclick="HATS.equip(\'\')">Zdejmij czapkę</button>':''}</section>
    </div>
    <h3 class="hs-h">Twoja kolekcja</h3>
    ${seen.length?`<div class="hs-grid">${cards}</div>`:'<p class="lgnote hs-empty">Twoja kolekcja jest pusta. Czapka pojawi się tutaj, gdy znajdziesz jej pierwszy fragment.</p>'}
    <h3 class="hs-h">Duplikaty</h3>
    ${dupes?`<div class="hs-grid">${dupes}</div>`:'<p class="lgnote hs-empty">Nie masz jeszcze duplikatów.</p>'}</div>`;
}
let shown='';
function shopRefresh(){
  const e=document.getElementById('hatshop');if(!e)return;
  const h=shopHTML();if(h===shown)return;
  shown=h;e.outerHTML=h;
}
window.hatsShopRender=()=>(shown=shopHTML());

function showPack(res){
  closePack();
  const d=document.createElement('div');d.id='hatpack';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');d.setAttribute('aria-label','Otwieranie paczki');
  lastOpen=res;
  /* maska "po" dla każdej karty: pokazujemy fragmenty zebrane do tej karty włącznie */
  const cards=res.cards.map((c,k)=>{
    const h=BY[c.id],R=RAR[h.r];
    /* odtwórz maskę po tej karcie: końcowa maska bez fragmentów z późniejszych nowych kart */
    let m=res.mask[c.id]|0;
    res.cards.forEach((c2,k2)=>{if(k2>k&&c2.id===c.id&&!c2.dupe)m&=~(1<<c2.i)});
    const tag=c.done?'<em class="hp-done">Czapka odblokowana!</em>':c.dupe?'<em class="hp-dupe">Duplikat</em>':'<em class="hp-new">Nowy fragment!</em>';
    return `<div class="hp-card" style="--rc:${R.col}" data-k="${k}"><div class="hp-in">
      <div class="hp-back"></div>
      <div class="hp-front r-${h.r}"><span class="hp-rar">${R.n}</span>${fragArt(h,m,c.i)}<b>${esc(h.n)}</b><small>Fragment ${c.i+1} / ${h.f}</small>${tag}</div>
    </div></div>`;
  }).join('');
  d.innerHTML=`<div class="hp-box"><h3>Twoja paczka</h3><p class="hp-hint">Odkrywanie kart…</p><div class="hp-cards">${cards}</div><div class="hp-btns">${res.cards.length>1?'<button type="button" class="lgbtn" id="hpall">Odkryj wszystkie</button>':''}</div></div>`;
  document.body.appendChild(d);
  /* animacja: paczka drży, po czym zostaje rozerwana, a dopiero potem pokazują się karty */
  const calm=window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches;
  const INTRO=calm?0:1900;
  if(INTRO){
    const rank={l:4,e:3,r:2,c:1};
    const best=res.cards.map(c=>BY[c.id].r).sort((a,b)=>rank[b]-rank[a])[0],col=RAR[best].col;
    /* postrzępiona linia rozdarcia: ta sama dla górnego paska i dla reszty paczki */
    const zz=[];for(let i=0;i<=10;i++)zz.push([i*10,i%2?19:14]);
    const top='polygon(0 0,100% 0,'+zz.slice().reverse().map(p=>p[0]+'% '+p[1]+'%').join(',')+')';
    const body='polygon('+zz.map(p=>p[0]+'% '+p[1]+'%').join(',')+',100% 100%,0 100%)';
    const src='assets/czapki/paczka.webp?v=3';
    let sp='';for(let i=0;i<22;i++){const a=Math.random()*Math.PI*2,r=110+Math.random()*130;sp+=`<i class="hp-spark" style="--dx:${(Math.cos(a)*r).toFixed(0)}px;--dy:${(Math.sin(a)*r-40).toFixed(0)}px;--sz:${(4+Math.random()*7).toFixed(0)}px;--dl:${(Math.random()*.12).toFixed(2)}s"></i>`}
    const t=document.createElement('div');t.className='hp-tear';t.style.setProperty('--rc',col);
    t.innerHTML=`<div class="hp-pk"><div class="hp-glow"></div><div class="hp-pkin"><img class="hp-pk-body" alt="" draggable="false" src="${src}" style="clip-path:${body}"><img class="hp-pk-top" alt="" draggable="false" src="${src}" style="clip-path:${top}"></div><div class="hp-flash"></div>${sp}</div><p class="hp-tearhint">Kliknij, aby pominąć</p>`;
    d.classList.add('tearing');d.appendChild(t);
    let done=false;
    const end=()=>{if(done)return;done=true;clearTimeout(t1);clearTimeout(t2);t.remove();d.classList.remove('tearing');d.classList.add('revealed');autoFlip()};
    const t1=setTimeout(()=>t.classList.add('rip'),1050),t2=setTimeout(end,INTRO);
    t.onclick=end;
  }
  const flip=el=>{el.classList.add('flip');check()};
  const check=()=>{
    const all=[...d.querySelectorAll('.hp-card')].every(c=>c.classList.contains('flip'));
    if(!all)return;
    const b=d.querySelector('.hp-btns'),w=typeof ECON!=='undefined'&&ECON.get?ECON.get():null;
    const dup=res.cards.find(c=>c.dupe&&!c.choice);
    if(dup){if(!dup.selling)askDupe(dup,b);return}
    b.innerHTML=`<button type="button" class="lgbtn go" id="hpagain"${w&&w.donuts>=PRICE?'':' disabled'}>Otwórz kolejną · ${PRICE} <img src="${DONUT}" width="20" height="20" alt="pączków"></button><button type="button" class="lgbtn" id="hpclose">Gotowe</button>`;
    d.querySelector('#hpclose').onclick=closePack;
    d.querySelector('#hpagain').onclick=()=>{closePack();openPack()};
    const sold=res.cards.filter(c=>c.choice==='sell').reduce((s,c)=>s+COMP[BY[c.id].r],0);
    d.querySelector('.hp-hint').textContent=sold?'Dostajesz '+sold+' pączków':res.cards.some(c=>c.choice==='keep')?'Duplikat czeka w Sklepie pod Twoją kolekcją':'';
  };
  /* duplikat jest już zapisany w kolekcji; sprzedaż go z niej zdejmuje i dodaje pączki */
  function askDupe(c,b){
    const val=COMP[BY[c.id].r];
    d.querySelector('.hp-hint').textContent='Masz już ten fragment. Co z nim zrobić?';
    b.style.flexWrap='wrap';
    b.innerHTML=`<button type="button" class="lgbtn go" id="hpsell">Weź ${val} <img src="${DONUT}" width="20" height="20" alt="pączków"></button><button type="button" class="lgbtn" id="hpkeep">Zachowaj duplikat</button>`;
    b.querySelector('#hpkeep').onclick=()=>{c.choice='keep';check()};
    b.querySelector('#hpsell').onclick=async()=>{
      c.selling=true;
      b.querySelectorAll('button').forEach(x=>x.disabled=true);
      const ok=await sellDupe(c.id,c.i);
      c.selling=false;
      if(ok)c.choice='sell';else notice('Nie udało się wymienić duplikatu na pączki. Spróbuj ponownie albo go zachowaj.');
      if(document.body.contains(d))check();
    };
  }
  /* karty odwracają się same zaraz po rozerwaniu paczki (klik odwraca wcześniej) */
  function autoFlip(){
    d.querySelectorAll('.hp-card').forEach((c,k)=>setTimeout(()=>{if(document.body.contains(d))flip(c)},500+k*350));
  }
  d.querySelectorAll('.hp-card').forEach(c=>{c.onclick=()=>flip(c)});
  if(!INTRO)autoFlip();
  const all=d.querySelector('#hpall');if(all)all.onclick=()=>d.querySelectorAll('.hp-card').forEach((c,k)=>setTimeout(()=>flip(c),k*260));
  d.addEventListener('mousedown',e=>{if(e.target===d&&d.querySelector('#hpclose'))closePack()});
  document.addEventListener('keydown',onKey,true);
  (all||d.querySelector('.hp-card')).focus&&(all||d.querySelector('.hp-card')).focus();
}
function onKey(e){if(e.key==='Escape'&&document.getElementById('hatpack')){const c=document.getElementById('hpclose');if(c){e.stopPropagation();closePack()}}}
function closePack(){
  const d=document.getElementById('hatpack');if(d)d.remove();
  document.removeEventListener('keydown',onKey,true);
  shopRefresh();
}

async function sellDupe(id,i){
  if(busy||!uid||!H||typeof ECON==='undefined')return false;
  busy=true;
  const k=id+':'+i;
  const change=step=>mutate(cur=>{
    const d=Object.assign({},cur.d),n=(d[k]|0)+step;
    if(n<0)return null;
    if(n)d[k]=n;else delete d[k];
    return Object.assign({},cur,{d});
  });
  try{
    if(!await change(-1))return false;
    let paid=false;
    try{paid=(await ECON.addDonuts(COMP[BY[id].r],'rekompensata za duplikat'))!==false}catch(e){console.warn('Duplikat:',e)}
    if(!paid)await change(1); /* brak wypłaty: duplikat wraca do kolekcji */
    return paid;
  }catch(e){console.warn('Duplikat:',e);return false}
  finally{busy=false}
}

async function equip(id){
  if(!uid||!H||busy)return;
  if(id&&!full(id,H.f[id]))return;
  const ok=await mutate(cur=>(!id||full(id,cur.f[id]))?Object.assign({},cur,{eq:id||''}):null);
  if(!ok)return;
  setHat(H.eq);
  if(typeof window.accBar==='function')window.accBar();
  if(typeof accRefresh==='function'&&document.getElementById('acc'))try{accRefresh()}catch(e){}
  shopRefresh();
}

function applyTrade(tid,give,get){
  return mutate(cur=>{
    if(cur.t[tid])return cur;
    const f=Object.assign({},cur.f),d=Object.assign({},cur.d);
    Object.keys(give).forEach(k=>{d[k]=(d[k]|0)-give[k];if(d[k]<=0)delete d[k]});
    Object.keys(get).forEach(k=>{
      const[id,i]=k.split(':');if(!BY[id])return;
      let n=get[k]|0;
      if(n>0&&!((f[id]|0)&(1<<i))){f[id]=(f[id]|0)|(1<<i);n--}
      if(n>0)d[k]=(d[k]|0)+n;
    });
    return Object.assign({},cur,{f,d,t:Object.assign({},cur.t,{[tid]:1})});
  }).then(ok=>{if(ok)shopRefresh();return ok});
}
const art=(id,i)=>BY[id]?fragArt(BY[id],1<<i,-1)+`<b>${esc(BY[id].n)}</b><small>Fragment ${i+1} / ${BY[id].f}</small>`:'';
window.HATS={ready:()=>!!(uid&&H),dupes:()=>(H&&H.d)||{},applyTrade,art,open:openPack,equip,list:HATS,price:PRICE};

/* ----- podpięcie pod logowanie (jak w economy.js) ----- */
function sync(){
  const u=(typeof ACC!=='undefined'&&ACC.user)?ACC.user:null;
  if(!u){if(uid){uid=null;H=null;if(typeof ACC!=='undefined')ACC.hat=''}return}
  if(uid!==u.uid){uid=u.uid;H=null;if(typeof ACC!=='undefined')ACC.hat='';load()}
}
if(typeof window.accBar==='function'){
  const orig=window.accBar;
  window.accBar=function(){const r=orig.apply(this,arguments);try{sync()}catch(e){console.warn('HATS:',e)}return r};
}
/* saldo zmienia się po wygranych: odśwież przycisk zakupu */
document.addEventListener('visibilitychange',()=>{if(!document.hidden)shopRefresh()});
setInterval(()=>{if(document.getElementById('hatshop')&&!document.getElementById('hatpack'))shopRefresh()},4000);
if(document.readyState!=='loading')sync();else document.addEventListener('DOMContentLoaded',sync);
})();
