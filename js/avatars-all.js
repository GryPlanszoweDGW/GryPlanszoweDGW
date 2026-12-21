/* ===== AVATARY I CZAPKI WE WSZYSTKICH GRACH =====
   Szuka kolorowej kropki obok nicku gracza (na stronie i w grach w iframe)
   i pokazuje zamiast niej avatar z czapką. Plików gier nie trzeba zmieniać.
   Ładować po core-platform.js i hats.js. */
(function(){
'use strict';
const CSS_TXT='.avall{display:inline-flex;flex:none;line-height:0;vertical-align:middle;margin:12px 8px 0 4px}'
 +'.avall .accav{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;border-radius:50%;object-fit:cover;border:2px solid var(--pc);margin:0!important;font-style:normal;color:#fff}'
 +'.avall .acchatw{isolation:isolate;position:relative;display:inline-block;line-height:0}.avall .acchatw>.accav{position:relative;z-index:1}'
 +'.avall .acchatsh{position:absolute;inset:0;z-index:1;border-radius:50%;overflow:hidden;pointer-events:none}'
 +'.avall .acchat,.avall .acchatsi{position:absolute;max-width:none;height:auto;pointer-events:none}'
 +'.avall .acchat{z-index:2}.avall .acchat.bk{z-index:0}.avall .acchatclone{display:none}';
const cache=new Map(),docs=new WeakSet();

function profile(nick){
  if(!cache.has(nick)){
    const p=fbDB.ref('publicUsers').orderByChild('nick').equalTo(nick).once('value').then(s=>{
      const found=[];s.forEach(c=>{found.push(c.val())});
      return found.length===1?found[0]:null; /* dwa takie same nicki: nie zgadujemy */
    }).catch(e=>{console.warn('Avatary:',e);cache.delete(nick);return null});
    cache.set(nick,p);
  }
  return cache.get(nick);
}
function isDot(el,win){
  if(el.childElementCount||el.textContent.trim()||el.dataset.av)return false;
  const w=el.offsetWidth,h=el.offsetHeight;
  if(w<6||w>30||Math.abs(w-h)>2)return false;
  const s=win.getComputedStyle(el);
  return parseFloat(s.borderRadius)>=(s.borderRadius.includes('%')?40:w*.4)&&s.backgroundColor!=='rgba(0, 0, 0, 0)';
}
function nickNear(dot){
  const row=dot.parentElement;
  if(!row||row.querySelector('.accav')||row.textContent.length>90)return '';
  let n=dot.nextSibling;
  while(n&&!n.textContent.trim())n=n.nextSibling;
  return n?n.textContent.replace(/^\s*\d+\.\s*/,'').split(/[·:(🤖]/u)[0].trim().slice(0,14):'';
}
function scan(doc){
  const win=doc.defaultView;if(!win||!doc.body||typeof fbDB==='undefined'||!fbDB)return;
  doc.querySelectorAll('i,span,b,div').forEach(dot=>{
    if(!isDot(dot,win))return;
    const nick=nickNear(dot);if(!nick)return;
    dot.dataset.av='1';
    const color=win.getComputedStyle(dot).backgroundColor;
    profile(nick).then(v=>{
      if(!v||!dot.isConnected)return;
      const box=doc.createElement('span');box.className='avall';box.style.setProperty('--pc',color);
      box.innerHTML=accAvatarHTML(v.avatar,v.color,32,nick,hatOk(v.hat))
        .replace(/(src=")(assets\/)/g,(m,q,u)=>q+new URL(u,document.baseURI).href);
      dot.style.display='none';dot.after(box);
    });
  });
  doc.querySelectorAll('iframe').forEach(f=>{
    if(!f.dataset.avWatch){f.dataset.avWatch='1';f.addEventListener('load',()=>watchFrame(f))}
    watchFrame(f);
  });
}
function watchFrame(f){try{if(f.contentDocument&&f.contentDocument.body)watch(f.contentDocument)}catch(e){/* obca domena */}}
function watch(doc){
  if(docs.has(doc))return;docs.add(doc);
  const st=doc.createElement('style');st.textContent=CSS_TXT;doc.head.appendChild(st);
  let t=0;const run=()=>{if(!t)t=setTimeout(()=>{t=0;scan(doc)},200)};
  new MutationObserver(run).observe(doc.body,{childList:true,subtree:true,attributes:true,attributeFilter:['style','class','hidden']});
  run();
}
watch(document);
})();
