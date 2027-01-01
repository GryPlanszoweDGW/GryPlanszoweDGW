/* Sloty na GIF-awatary. Ładować po js/economy.js i js/hats.js.
   Dane: users/{uid}/gifs = {slots:liczba, items:{s0:dataURL,...}, names:{s0:"nazwa",...}} */
(function(){
'use strict';
const PRICE=15,MAX=500*1024,MAXIN=10*1024*1024,OUT=128,V=260;
const CDN='https://cdn.jsdelivr.net/npm/';
let uid=null,G=null,busy=false,msg='';
const ref=p=>fbDB.ref('users/'+uid+'/gifs'+(p?'/'+p:''));
const user=()=>(typeof ACC!=='undefined'&&ACC.user)?ACC.user.uid:null;

const ICON='assets/gif.png';
const round='width:84px;height:84px;border-radius:50%;object-fit:cover';
const esc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
function html(){
  const top=`<div class="hs-meav"><img src="${ICON}" alt="" style="${round}"></div><b>GIF jako awatar</b>`;
  if(!uid)return top+'<small>Zaloguj się, aby kupować sloty.</small>';
  if(!G)return top+'<small>'+(msg||'Wczytywanie…')+'</small>';
  const off=busy?' disabled':'';
  let cards='';
  for(let i=0;i<G.slots;i++){
    const src=accAvatarOk(G.items['s'+i]),on=src&&ACC.avatar===src;
    cards+=`<div class="hs-card${on?' on':''}" style="--rc:var(--hs-acc)">
      <b style="max-width:100%;overflow-wrap:anywhere">${esc((src&&G.names['s'+i])||'Slot '+(i+1))}</b>
      ${src?`<img src="${src}" alt="" style="${round}">`:'<small>pusty</small>'}
      ${src?`<button type="button" class="lgbtn go" data-use="${i}"${on?' disabled':off}>${on?'Ustawiony':'Ustaw'}</button>`:''}
      <label class="lgbtn" style="cursor:pointer">${src?'Podmień':'Dodaj GIF'}<input type="file" accept="image/gif" data-file="${i}" hidden${off}></label>
    </div>`;
  }
  return top+`<small>1 slot = 1 GIF. Podmiana jest darmowa.</small>
    <button type="button" class="lgbtn go hs-buy" data-buy${off}>Kup slot · ${PRICE} <img src="assets/dgw-coin.png" alt="DGW" width="22" height="22"></button>
    <small class="hs-low" hidden></small>
    ${msg?`<small role="status">${msg}</small>`:''}<div class="gs-slots">${cards}</div>`;
}
/* wyszarza przycisk, gdy brakuje monet (jak przy paczkach) */
function sync(){
  const b=box.querySelector('[data-buy]'),low=box.querySelector('.hs-low');
  if(!b)return;
  const w=ECON.get(),has=w?w.dgw:0;
  b.disabled=busy||has<PRICE;
  low.textContent=has<PRICE?'Brakuje '+(PRICE-has)+' monet DGW.':'';
  low.hidden=has>=PRICE;
}
function draw(){
  box.innerHTML=html();
  sync();
}
const css=document.createElement('style');
css.textContent=`#hatshop .hs-top{grid-template-columns:minmax(0,1fr) 230px 230px}
#hatshop .hs-top>.hs-me{box-sizing:border-box;min-width:0;justify-content:flex-start}
#gifshop .gs-slots{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;max-height:190px;overflow:auto;padding:5px}
#gifshop .gs-slots:empty{display:none}
#hatshop #gifshop .hs-card{width:90px;padding:10px 6px}
@media(max-width:1000px){#hatshop .hs-top{grid-template-columns:1fr}}`;
document.head.appendChild(css);
/* jeden element, wstawiany ponownie po każdym przerysowaniu sklepu przez hats.js */
const box=document.createElement('section');box.id='gifshop';box.className='hs-me';
box.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-buy'))buy();
  else if(b.dataset.use!==undefined)run(()=>setAvatar(G.items['s'+b.dataset.use]));
});
box.addEventListener('change',e=>{
  const f=e.target.files&&e.target.files[0];
  if(f)upload(+e.target.dataset.file,f);
});
function mount(){
  const me=document.querySelector('#hatshop .hs-top>.hs-me:not(#gifshop)');
  if(!me||me.parentNode.contains(box))return;
  me.before(box);
  if(!busy&&(!G||uid!==user()))load();else draw();
}
async function load(){
  uid=user();G=null;msg='';draw();
  if(!uid)return;
  const me=uid;
  try{
    const v=(await ref().once('value')).val()||{};
    if(me!==uid)return;
    G={slots:v.slots|0,items:v.items||{},names:v.names||{}};
  }catch(e){msg='Nie udało się wczytać biblioteki.'}
  draw();
}
async function run(fn){
  if(busy||!G)return;
  busy=true;msg='';draw();
  try{await fn()}catch(e){console.warn('GIF:',e);msg=(e&&e.message)||'Coś poszło nie tak.'}
  busy=false;draw();
}
function buy(){
  const w=ECON.get();
  if(!w||w.dgw<PRICE){msg='Potrzebujesz '+PRICE+' monet DGW (masz '+(w?w.dgw:0)+').';draw();return}
  if(!confirm('Kupić slot na GIF za '+PRICE+' monet DGW?'))return;
  run(async()=>{
    if(!await ECON.spendDgw(PRICE))throw new Error('Nie udało się pobrać monet.');
    try{
      const r=await ref('slots').transaction(n=>(n|0)+1);
      if(!r.committed)throw new Error();
      G.slots=r.snapshot.val();
    }catch(e){
      await ECON.addDgw(PRICE,'zwrot');
      throw new Error('Nie udało się kupić slotu. Monety wróciły.');
    }
  });
}
async function setAvatar(data){
  if(!accAvatarOk(data))throw new Error('Nieprawidłowy GIF.');
  await fbDB.ref('users/'+uid+'/avatar').set(data);
  await fbDB.ref('publicUsers/'+uid+'/avatar').set(data);
  ACC.avatar=data;accBar();
}
/* Okno kadrowania: przeciąganie + powiększenie, podgląd w rozmiarach używanych na stronie.
   Zwraca {x,y,side} (wycinek w pikselach oryginału) albo null. */
function crop(file,name){
  return new Promise((res,rej)=>{
    const url=URL.createObjectURL(file),img=new Image();
    img.onerror=()=>{URL.revokeObjectURL(url);rej(new Error('Nie udało się odczytać GIF-a.'))};
    img.onload=()=>{
      const w=img.naturalWidth,h=img.naturalHeight,base=V/Math.min(w,h);
      let z=1,ox=0,oy=0,last=null;
      const circle=(p,cls)=>`<div class="${cls}" style="position:relative;overflow:hidden;flex:none;width:${p}px;height:${p}px;${cls==='gv'?'border-radius:14px;touch-action:none;cursor:grab':'border-radius:50%'}"><img src="${url}" alt="" draggable="false" data-p="${p}" style="position:absolute;max-width:none;user-select:none"></div>`;
      const d=document.createElement('div');d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');
      d.style.cssText='position:fixed;inset:0;z-index:100000;display:grid;place-items:center;overflow:auto;padding:12px;background:#000d;color:#fff';
      d.innerHTML=`<div style="width:min(340px,100%);padding:18px;border-radius:20px;background:#171235;text-align:center">
        <h3 style="margin:0 0 10px">Ustaw ramkę</h3>
        <input type="text" data-name maxlength="20" placeholder="Nazwa GIF-a" aria-label="Nazwa GIF-a" autocomplete="off" style="box-sizing:border-box;width:100%;margin:0 0 12px;padding:9px 12px;border-radius:12px;border:1px solid #ffffff55;background:#0004;color:#fff;font:inherit;text-align:center">
        <div style="display:flex;justify-content:center">${circle(V,'gv')}</div>
        <input type="range" min="1" max="5" step="0.01" value="1" aria-label="Powiększenie" style="width:100%;margin:12px 0">
        <p style="margin:0 0 8px">Tak będzie wyglądał:</p>
        <div style="display:flex;justify-content:center;align-items:center;gap:16px">${circle(90,'gp')}${circle(48,'gp')}${circle(24,'gp')}</div>
        <div style="display:flex;justify-content:center;gap:10px;margin-top:16px"><button type="button" class="lgbtn go" data-ok>Zapisz</button><button type="button" class="lgbtn" data-no>Anuluj</button></div></div>`;
      d.querySelector('.gv').insertAdjacentHTML('beforeend','<div style="position:absolute;inset:0;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 999px #0009;pointer-events:none"></div>');
      document.body.appendChild(d);
      d.querySelector('[data-name]').value=name||'';
      const draw=()=>{
        const s=base*z,mx=(w*s-V)/2,my=(h*s-V)/2;
        ox=Math.max(-mx,Math.min(mx,ox));oy=Math.max(-my,Math.min(my,oy));
        d.querySelectorAll('img[data-p]').forEach(e=>{
          const k=e.dataset.p/V;
          e.style.width=w*s*k+'px';e.style.height=h*s*k+'px';
          e.style.left=(V/2+ox-w*s/2)*k+'px';e.style.top=(V/2+oy-h*s/2)*k+'px';
        });
      };
      const view=d.querySelector('.gv');
      view.onpointerdown=e=>{view.setPointerCapture(e.pointerId);last=e};
      view.onpointermove=e=>{if(!last)return;ox+=e.clientX-last.clientX;oy+=e.clientY-last.clientY;last=e;draw()};
      view.onpointerup=view.onpointercancel=()=>{last=null};
      d.querySelector('input[type=range]').oninput=e=>{const n=+e.target.value;ox*=n/z;oy*=n/z;z=n;draw()};
      const done=v=>{d.remove();URL.revokeObjectURL(url);res(v)};
      d.querySelector('[data-no]').onclick=()=>done(null);
      d.querySelector('[data-ok]').onclick=()=>{const s=base*z;done({x:w/2-(V/2+ox)/s,y:h/2-(V/2+oy)/s,side:V/s,name:d.querySelector('[data-name]').value.trim()})};
      draw();
    };
    img.src=url;
  });
}
/* Tworzy nowy GIF 128×128 z wybranego wycinka (każda klatka). */
async function encode(file,c){
  const [dec,enc]=await Promise.all([import(CDN+'gifuct-js@2.1.2/+esm'),import(CDN+'gifenc@1.0.3/+esm')]);
  const gif=dec.parseGIF(await file.arrayBuffer()),frames=dec.decompressFrames(gif,true);
  const canvas=(w,h)=>{const e=document.createElement('canvas');e.width=w;e.height=h;return e};
  const full=canvas(gif.lsd.width,gif.lsd.height),patch=canvas(1,1),out=canvas(OUT,OUT);
  const fx=full.getContext('2d'),px=patch.getContext('2d'),ox=out.getContext('2d',{willReadFrequently:true});
  const shots=[];
  for(const f of frames){
    const {left,top,width,height}=f.dims;
    const prev=f.disposalType===3?fx.getImageData(0,0,full.width,full.height):null;
    patch.width=width;patch.height=height;
    px.putImageData(new ImageData(f.patch,width,height),0,0);
    fx.drawImage(patch,left,top);
    ox.fillStyle='#fff';ox.fillRect(0,0,OUT,OUT);
    ox.drawImage(full,c.x,c.y,c.side,c.side,0,0,OUT,OUT);
    shots.push({data:ox.getImageData(0,0,OUT,OUT).data,delay:f.delay||100});
    if(f.disposalType===2)fx.clearRect(left,top,width,height);
    if(prev)fx.putImageData(prev,0,0);
  }
  /* za duży wynik: mniej kolorów i co któraś klatka (czas trwania zostaje) */
  for(const [step,colors] of [[1,256],[1,128],[2,128],[3,64],[4,64]]){
    const g=enc.GIFEncoder();
    for(let i=0;i<shots.length;i+=step){
      const palette=enc.quantize(shots[i].data,colors);
      const delay=shots.slice(i,i+step).reduce((t,f)=>t+f.delay,0);
      g.writeFrame(enc.applyPalette(shots[i].data,palette),OUT,OUT,{palette,delay});
    }
    g.finish();
    const blob=new Blob([g.bytes()],{type:'image/gif'});
    if(blob.size<=MAX)return blob;
  }
  throw new Error('GIF jest za długi. Wybierz krótszy.');
}
function upload(i,file){
  run(async()=>{
    if(file.type!=='image/gif')throw new Error('Wybierz plik GIF.');
    if(file.size>MAXIN)throw new Error('GIF jest za duży (maksymalnie 10 MB).');
    const c=await crop(file,G.names['s'+i]);
    if(!c)return;
    msg='Przetwarzanie GIF-a…';draw();
    const blob=await encode(file,c);
    const data=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(blob)});
    if(!accAvatarOk(data))throw new Error('Nieprawidłowy GIF.');
    const old=G.items['s'+i],wasOn=old&&ACC.avatar===old;
    await ref('items/s'+i).set(data);
    G.items['s'+i]=data;
    if(wasOn)await setAvatar(data);
    msg='GIF zapisany.';
    try{
      await ref('names/s'+i).set(c.name||null);
      G.names['s'+i]=c.name;
    }catch(e){msg='GIF zapisany, ale nazwy nie udało się zapisać.'}
  });
}
const hub=document.getElementById('hubp');
if(hub)new MutationObserver(mount).observe(hub,{childList:true,subtree:true});
setInterval(()=>{if(document.getElementById('gifshop')&&user()!==uid)load();else sync()},1000);
})();
