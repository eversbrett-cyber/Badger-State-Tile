const slides=[...document.querySelectorAll('.slide')];
if(slides.length){
  let i=slides.findIndex(s=>s.classList.contains('active'));
  if(i<0)i=0;
  let paused=matchMedia('(prefers-reduced-motion: reduce)').matches,timer;
  const isVideo=s=>s.tagName==='VIDEO';
  function fallbackMs(v){
    if(isFinite(v.duration)&&v.duration>0){
      const remain=v.duration-v.currentTime+2;
      return Math.min(Math.max(remain,5),180)*1000;
    }
    return 90000;
  }
  function schedule(){
    clearTimeout(timer);
    if(paused)return;
    const cur=slides[i];
    timer=setTimeout(()=>show(i+1),isVideo(cur)?fallbackMs(cur):6500);
  }
  function playCurrent(){
    const cur=slides[i];
    if(isVideo(cur)&&!paused)cur.play().catch(()=>{});
  }
  function show(n){
    const out=slides[i];
    out.classList.remove('active');
    if(isVideo(out))out.pause();
    i=(n+slides.length)%slides.length;
    const cur=slides[i];
    cur.classList.add('active');
    if(isVideo(cur)){try{cur.currentTime=0}catch(e){}}
    playCurrent();
    schedule();
  }
  slides.forEach((s,idx)=>{
    if(!isVideo(s))return;
    s.addEventListener('ended',()=>{if(idx===i&&!paused)show(i+1)});
    s.addEventListener('loadedmetadata',()=>{if(idx===i)schedule()});
  });
  playCurrent();
  schedule();
}

const contactBar=document.createElement('aside');contactBar.className='floating-contact';contactBar.setAttribute('aria-label','Contact Badger State Tile');contactBar.innerHTML='<div class="floating-questions" role="group" aria-label="Questions?"><span class="floating-label">Questions?</span><div class="floating-methods"><a class="floating-call" href="tel:+19206593353">Call</a><a class="floating-text" href="sms:+19206593353">Text</a><a class="floating-email" href="mailto:info@badgerstatetile.com">Email</a></div></div><a class="floating-quote" href="quote.html">Request a Quote</a>';document.body.append(contactBar);if(new URLSearchParams(location.search).get('type')==='question'&&document.querySelector('#inquiry')&&!document.querySelector('.home-quote')){document.querySelector('main h1').textContent='Have a question?';document.querySelector('main h1 + p').textContent='Tell us what you would like to know.';document.querySelector('#inquiry [name=type][value="general-question"]').checked=true;document.querySelector('[name=details]').closest('label').firstChild.textContent='Your question';}

// Quote form: contractor/builder/designer inquiries skip homeowner-only fields.
const inquiryForm=document.querySelector('#inquiry');
if(inquiryForm){
  const toggleHomeownerFields=()=>{
    const selected=inquiryForm.querySelector('[name=type]:checked');
    const hide=selected?.value==='contractor-inquiry';
    inquiryForm.querySelectorAll('.homeowner-only').forEach(el=>{el.hidden=hide;el.disabled=hide;});
  };
  inquiryForm.querySelectorAll('[name=type]').forEach(el=>el.addEventListener('change',toggleHomeownerFields));
  toggleHomeownerFields();
}

// Homepage quote links open the inline form rather than leaving the page.
const homeQuotePanel=document.querySelector('#home-quote-panel');
if(homeQuotePanel){
  const section=document.querySelector('#request-quote');
  const floatingQuote=contactBar.querySelector('.floating-quote');
  floatingQuote.setAttribute('href','#request-quote');
  const openQuote=(scroll=true)=>{
    homeQuotePanel.open=true;
    const header=document.querySelector('header');
    const nav=document.querySelector('header nav');
    const stickyHeight=header&&getComputedStyle(header).position==='sticky'?header.getBoundingClientRect().height:nav&&getComputedStyle(nav).position==='sticky'?nav.getBoundingClientRect().height:0;
    section.style.setProperty('--quote-scroll-offset',`${stickyHeight+12}px`);
    if(scroll)requestAnimationFrame(()=>section.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}));
  };
  document.querySelectorAll('a[href="#request-quote"]').forEach(link=>link.addEventListener('click',event=>{
    if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    event.preventDefault();
    if(location.hash!=='#request-quote')history.pushState(null,'','#request-quote');
    openQuote();
  }));
  window.addEventListener('hashchange',()=>{if(location.hash==='#request-quote')openQuote();});
  if(location.hash==='#request-quote')openQuote();
}

// Open the appropriate project type from a specialist gallery CTA.
if(inquiryForm&&!homeQuotePanel){
  const type=new URLSearchParams(location.search).get('type');
  const choice=[...inquiryForm.querySelectorAll('input[name="type"]')].find(el=>el.value===type);
  if(choice){choice.checked=true;choice.dispatchEvent(new Event('change'));}
}
// Native accessible photo viewer; original image links remain as fallback.
const galleryLinks=[...document.querySelectorAll('.gallery a')];
if(galleryLinks.length&&typeof HTMLDialogElement!=='undefined'){
  const dialog=document.createElement('dialog');dialog.className='gallery-viewer';dialog.setAttribute('aria-label','Project photo viewer');
  dialog.innerHTML='<img alt=""><div class="gallery-viewer-controls"><button type="button" data-prev aria-label="Previous photo">Previous</button><span class="gallery-viewer-count" aria-live="polite"></span><button type="button" data-next aria-label="Next photo">Next</button><button type="button" class="gallery-viewer-close" data-close>Close</button></div>';
  document.body.append(dialog);let selected=0,trigger=null;
  function displayPhoto(i){selected=(i+galleryLinks.length)%galleryLinks.length;const link=galleryLinks[selected];const photo=dialog.querySelector('img');photo.src=link.href;photo.alt=link.querySelector('img')?.alt||'Project photo';dialog.querySelector('.gallery-viewer-count').textContent=(selected+1)+' / '+galleryLinks.length;}
  galleryLinks.forEach((link,i)=>link.addEventListener('click',e=>{if(e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();trigger=link;displayPhoto(i);dialog.showModal();dialog.querySelector('[data-close]').focus();}));
  dialog.querySelector('[data-prev]').addEventListener('click',()=>displayPhoto(selected-1));dialog.querySelector('[data-next]').addEventListener('click',()=>displayPhoto(selected+1));dialog.querySelector('[data-close]').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'){e.preventDefault();displayPhoto(selected-1)}else if(e.key==='ArrowRight'){e.preventDefault();displayPhoto(selected+1)}});
  dialog.addEventListener('close',()=>{trigger?.focus()});
}

// Online inquiry activation is controlled by the deployed server, not the browser.
(async function connectInquiry(){
  const form=document.querySelector('form[name="quote"],form[name="contact"]');
  if(!form||location.hostname.endsWith('.github.io')||location.protocol==='file:')return;
  const submit=form.querySelector('button.btn');
  const notice=form.parentElement.querySelector('.notice')||form.previousElementSibling;
  const feedback=document.createElement('p');feedback.className='inquiry-feedback';feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');form.append(feedback);
  let config;try{const r=await fetch('/api/inquiry',{cache:'no-store'});if(!r.ok)return;config=await r.json();}catch{return;}
  if(!config.ready||!config.siteKey)return;
  const box=document.createElement('div');box.className='inquiry-verification';form.insertBefore(box,submit);
  const script=document.createElement('script');script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';script.async=true;script.defer=true;
  let widget,token='',id=crypto.randomUUID();const kind=form.getAttribute('name');
  script.onerror=()=>{feedback.textContent='Verification could not load. Please call, text or email.';};
  script.onload=()=>{
    window.turnstile.ready(()=>{
      widget=window.turnstile.render(box,{sitekey:config.siteKey,action:'inquiry',callback:t=>{token=t;submit.disabled=false;},'expired-callback':()=>{token='';submit.disabled=true;},'error-callback':()=>{token='';submit.disabled=true;feedback.textContent='Please retry verification or contact us directly.';}});
      if(notice?.classList.contains('notice'))notice.hidden=true;
      submit.type='submit';submit.textContent=kind==='quote'?'Send inquiry':'Send message';
    });
  };
  document.head.append(script);
  form.addEventListener('submit',async e=>{
    e.preventDefault();if(submit.disabled||!token)return;
    if(!form.reportValidity())return;
    const data=new FormData(form);data.set('form-name',kind);data.set('request_id',id);data.set('cf-turnstile-response',token);
    submit.disabled=true;feedback.textContent='Sending…';
    try{
      const res=await fetch('/api/inquiry',{method:'POST',body:data});const result=await res.json();
      if(!res.ok||!result.ok||result.id!==id)throw Error(result.message||'We could not confirm receipt. Please retry.');
      form.reset();id=crypto.randomUUID();feedback.textContent='Thank you! Your inquiry has been received. I’ll get back to you using your preferred method of communication.';
    }catch(err){feedback.textContent=err.message||'We could not confirm receipt. Please retry or contact us directly.';}
    finally{token='';if(widget!==undefined)window.turnstile.reset(widget);}
  });
})();
