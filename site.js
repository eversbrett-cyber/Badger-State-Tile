const slides=[...document.querySelectorAll('.slide')];
if(slides.length){
  let i=slides.findIndex(s=>s.classList.contains('active'));
  if(i<0)i=0;
  let paused=matchMedia('(prefers-reduced-motion: reduce)').matches,timer;
  const pauseBtn=document.querySelector('#pause');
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
  document.querySelector('#next').onclick=()=>show(i+1);
  document.querySelector('#prev').onclick=()=>show(i-1);
  pauseBtn.onclick=()=>{
    paused=!paused;
    pauseBtn.textContent=paused?'Play':'Pause';
    const cur=slides[i];
    if(isVideo(cur)){if(paused)cur.pause();else cur.play().catch(()=>{})}
    schedule();
  };
  pauseBtn.textContent=paused?'Play':'Pause';
  playCurrent();
  schedule();
}

const contactBar=document.createElement('aside');contactBar.className='floating-contact';contactBar.setAttribute('aria-label','Contact Badger State Tile');contactBar.innerHTML='<a class="floating-call" href="tel:+19206593353">Call</a><a class="floating-text" href="sms:+19206593353">Text</a><a class="floating-question" href="contact.html">Questions?</a><a class="floating-quote" href="quote.html">Request a Quote</a>';document.body.append(contactBar);if(new URLSearchParams(location.search).get('type')==='question'&&document.querySelector('#inquiry')){document.querySelector('main h1').textContent='Have a question?';document.querySelector('main h1 + p').textContent='Tell us what you would like to know.';document.querySelector('[name=type]').value='general-question';document.querySelector('[name=details]').closest('label').firstChild.textContent='Your question';}

// Quote form: contractor/builder/designer inquiries skip homeowner-only fields.
const typeSelect=document.querySelector('#inquiry [name=type]');
if(typeSelect){
  const toggleHomeownerFields=()=>{
    const hide=typeSelect.value==='contractor-inquiry';
    document.querySelectorAll('#inquiry .homeowner-only').forEach(el=>{el.style.display=hide?'none':''});
  };
  typeSelect.addEventListener('change',toggleHomeownerFields);
  toggleHomeownerFields();
}
