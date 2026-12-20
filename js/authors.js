/* ===== AUTORZY: zakładka w lewym menu, zwykła zakładka obok Gier, Statystyk, Serwerów i Znajomych =====
   Edytuj AUTHORS_TEAM (twórcy; tag = #XXXX gracza, z którego konta brany jest avatar; opcjonalnie uid = pełne ID konta, wtedy bez szukania po tagu), AUTHORS_NOTE (tekst od autorów) i COPYRIGHT_YEAR poniżej. */
(function(){
  'use strict';
  const COPYRIGHT_YEAR=2026;
  const COPYRIGHT_OWNER='Gry planszowe DGW';
  const AUTHORS_TEAM=[
    {name:'Dawid Peruga',role:'Autor strony',tag:'#yE82'},
    {name:'Gabriel Kłaczkiewicz',role:'Autor strony',tag:'#Mca2'},
    {name:'Wojtek Perłowski',role:'Autor strony',tag:'#l533'}
  ];
  const AUTHORS_NOTE=[
    'Gry Planszowe DGW to projekt stworzony z pasji do wspólnej gry. Chcieliśmy, żeby zagrać z przyjaciółmi można było od razu: bez instalowania czegokolwiek, na komputerze i na telefonie.',
    'Dziękujemy każdemu, kto tu zagląda, zakłada konto, zaprasza znajomych i zgłasza pomysły. To dzięki Wam strona wciąż się rozwija.',
    'Zauważyłeś błąd albo masz pomysł na nową grę? Daj nam znać. Każda wiadomość pomaga.'
  ];
  /* Formularz „Napisz do nas”: wysyła maila przez FormSubmit (bez własnego serwera).
     Pierwszy adres to odbiorca, pozostałe dostają kopię (_cc). Przy pierwszym wysłaniu FormSubmit
     prosi pierwszy adres o jednorazową aktywację. */
  const CONTACT_TO=['wojtalperla@gmail.com','dawidperuga@gmail.com','gabriel.klaczkiewicz@gmail.com'];
  const CONTACT_MAX=2000;
  const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const names=()=>AUTHORS_TEAM.map(a=>a.name);
  /* Zawartość zakładki „Autorzy” (renderowana w #hubp przez hubTab(38), tak jak Serwery czy Znajomi) */
  /* Avatary autorów: konto znajdujemy po tagu (4 ostatnie znaki UID), UID zapamiętujemy w przeglądarce.
     Gdy konto nie ma zdjęcia albo baza jest niedostępna, zostają inicjały. */
  const UID_KEY='dgw-author-uids',PROFILES={};
  const readUids=()=>{try{return JSON.parse(localStorage.getItem(UID_KEY)||'{}')||{}}catch(e){return{}}};
  async function loadProfiles(){
    if(typeof fbDB==='undefined'||!fbDB||typeof onlineEnsureAuth!=='function')return;
    const todo=AUTHORS_TEAM.filter(a=>a.tag&&!PROFILES[a.tag]);if(!todo.length)return;
    await onlineEnsureAuth();
    const uids=readUids();
    todo.forEach(a=>{if(a.uid)uids[a.tag]=a.uid});
    const need=todo.filter(a=>!uids[a.tag]);
    if(need.length){
      const snap=await fbDB.ref('publicUsers').once('value');
      snap.forEach(ch=>{const t='#'+String(ch.key).slice(-4);if(need.some(a=>a.tag===t)&&!uids[t]){uids[t]=ch.key;PROFILES[t]=ch.val()}});
      try{localStorage.setItem(UID_KEY,JSON.stringify(uids))}catch(e){}
    }
    await Promise.all(todo.map(async a=>{
      if(PROFILES[a.tag]||!uids[a.tag])return;
      try{PROFILES[a.tag]=(await fbDB.ref('publicUsers/'+uids[a.tag]).once('value')).val()||null}catch(e){}
    }));
  }
  function paintAvatars(){
    document.querySelectorAll('#hubp .authav[data-tag]').forEach(el=>{
      const v=PROFILES[el.dataset.tag];if(!v||typeof accAvatarOk!=='function'||!accAvatarOk(v.avatar))return;
      const a=AUTHORS_TEAM.find(x=>x.tag===el.dataset.tag);
      el.innerHTML=accAvatarHTML(v.avatar,v.color,60,(a&&a.name)||v.nick,typeof hatOk==='function'?hatOk(v.hat):'');
      el.classList.add('has-av');
    });
  }
  function hydrateAvatars(){paintAvatars();loadProfiles().then(paintAvatars).catch(e=>console.warn('Autorzy: avatary niedostępne',e))}
  window.authorsRender=function(){
    setTimeout(hydrateAvatars,0);
    const team=AUTHORS_TEAM.map(a=>{
      const ini=String(a.name).split(/\s+/).map(w=>w[0]||'').slice(0,2).join('').toUpperCase();
      return '<div class="authcard"><span class="authav" data-tag="'+esc(a.tag||'')+'" aria-hidden="true">'+esc(ini)+'</span><b>'+esc(a.name)+'</b><small>'+esc(a.role||'')+'</small></div>';
    }).join('');
    return '<div class="authpage">'
      +'<h2>Autorzy</h2><p class="authlead">Stronę stworzyli:</p>'
      +'<div class="authteam">'+team+'</div>'
      +'<section class="authnote"><h3>Od autorów</h3>'+AUTHORS_NOTE.map(t=>'<p>'+esc(t)+'</p>').join('')
      +'<form id="authform" class="authform" novalidate>'
      +'<label for="authmsg">Twoja wiadomość</label>'
      +'<textarea id="authmsg" name="message" rows="5" maxlength="'+CONTACT_MAX+'" placeholder="Opisz błąd albo podaj pomysł na nową grę…" required></textarea>'
      +'<label for="authcontact">Nick lub e-mail do odpowiedzi <span>(opcjonalnie)</span></label>'
      +'<input id="authcontact" name="contact" type="text" maxlength="120" autocomplete="off" placeholder="np. Twój nick w grze">'
      +'<input type="text" name="_honey" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;opacity:0;height:0;width:0">'
      +'<div class="authformrow"><button type="submit" class="lgbtn go">Wyślij do autorów</button><span class="authformst" id="authformst" role="status" aria-live="polite"></span></div>'
      +'</form>'
      +'<p class="authsign">– '+esc(names().join(', '))+'</p></section>'
      +'<footer class="authfoot"><p>© '+COPYRIGHT_YEAR+' '+esc(COPYRIGHT_OWNER)+'. Wszelkie prawa zastrzeżone.</p>'
      +'<p>Kod, grafiki, teksty i układ strony są chronione prawem autorskim. Kopiowanie, rozpowszechnianie i wykorzystywanie ich bez zgody właścicieli praw jest zabronione.</p>'
      +'<p>Nazwy i znaki towarowe gier klasycznych należą do ich właścicieli i są używane wyłącznie w celach informacyjnych.</p></footer>'
      +'</div>';
  };
  let sending=false;
  document.addEventListener('submit',async e=>{
    const f=e.target;if(!f||f.id!=='authform')return;
    e.preventDefault();
    const st=document.getElementById('authformst'),btn=f.querySelector('button[type=submit]');
    const msg=f.elements.message.value.trim(),contact=f.elements.contact.value.trim();
    const say=(t,ok)=>{if(st){st.textContent=t;st.className='authformst '+(ok?'ok':'err')}};
    if(f.elements._honey.value)return;
    if(msg.length<5){say('Napisz coś więcej (min. 5 znaków).',false);return}
    if(sending)return;
    let last=0;try{last=+localStorage.getItem('dgw-contact-last')||0}catch(x){}
    if(Date.now()-last<30000){say('Poczekaj chwilę przed wysłaniem kolejnej wiadomości.',false);return}
    sending=true;btn.disabled=true;say('Wysyłanie…',true);
    try{
      let who='';try{if(typeof ACC!=='undefined'&&ACC.user)who=ACC.user.displayName||ACC.user.email||ACC.user.uid||''}catch(x){}
      const r=await fetch('https://formsubmit.co/ajax/'+CONTACT_TO[0],{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},
        body:JSON.stringify({_subject:'Gry Planszowe DGW – wiadomość od gracza',_cc:CONTACT_TO.slice(1).join(','),_template:'table',_captcha:'false',
          Wiadomość:msg.slice(0,CONTACT_MAX),Kontakt:contact||'(nie podano)',Konto:who||'(gość)'})});
      const j=await r.json().catch(()=>({}));
      if(!r.ok||j.success==='false'||j.success===false)throw new Error(j.message||'błąd '+r.status);
      try{localStorage.setItem('dgw-contact-last',String(Date.now()))}catch(x){}
      f.reset();say('Dziękujemy! Wiadomość została wysłana.',true);
    }catch(err){
      const m=String(err&&err.message||'');
      if(/activat/i.test(m))say('Formularz czeka na aktywację: kliknij link w mailu od FormSubmit (skrzynka '+CONTACT_TO[0]+', sprawdź też spam), potem wyślij ponownie.',false);
      else say('Nie udało się wysłać ('+(m||'brak połączenia')+'). Spróbuj ponownie później.',false);
      console.error('Formularz kontaktowy:',err);
    }
    finally{sending=false;btn.disabled=false}
  });
  function add(){
    const bar=document.querySelector('#hub .hubsec');if(!bar||document.getElementById('hubauthors'))return;
    const b=document.createElement('button');b.type='button';b.id='hubauthors';b.textContent='Autorzy';b.addEventListener('click',()=>hubSec('a'));
    bar.appendChild(b);
  }
  if(document.readyState!=='loading')add();else document.addEventListener('DOMContentLoaded',add);
})();
