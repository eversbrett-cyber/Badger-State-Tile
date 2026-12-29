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
