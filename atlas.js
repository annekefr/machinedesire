const motion = matchMedia('(prefers-reduced-motion: reduce)');
const opening = document.querySelector('.opening');
let openingVisible=true;
new IntersectionObserver(([entry])=>{ openingVisible=entry.isIntersecting; schedule(); }).observe(opening);
const clamp = x => Math.max(0,Math.min(1,x));
const chapters = [...document.querySelectorAll('main > article, main > section')];
const footerBar = document.querySelector('nav');
let currentChapter;
function focusChapter(){
  const middle = footerBar.getBoundingClientRect().top / 2;
  const next = chapters.find(chapter=>{
    const bounds = chapter.getBoundingClientRect();
    return bounds.top <= middle && bounds.bottom > middle;
  });
  if(next === currentChapter) return;
  currentChapter = next;
  chapters.forEach(chapter=>chapter.classList.toggle('in-background', !!next && chapter !== next));
}
let pending=false;
function draw(){
  pending=false;
  focusChapter();
  const h=innerHeight;
  if(!openingVisible) return;
  const progress=motion.matches?0:clamp(scrollY/(h*1.03));
  opening.style.setProperty('--title',-progress*105+'vh');
  opening.style.setProperty('--zoom',1+progress*.28);
  opening.style.setProperty('--y',-progress*10+'%');
  opening.style.setProperty('--alpha',clamp(1.7-progress*1.8));

}
function schedule(){if(!pending)requestAnimationFrame(draw);pending=true}
addEventListener('scroll',schedule,{passive:true});
addEventListener('resize',schedule);
motion.addEventListener('change',schedule);
new ResizeObserver(schedule).observe(document.querySelector('main'));
draw();

// The accessible link name supplies the label for both mouse and keyboard.
const label = document.createElement('div');
label.className = 'organ-title';
label.hidden = true;
label.setAttribute('aria-hidden','true');
document.body.append(label);
let activeOrgan;
function placeLabel(){
  if (!activeOrgan) return;
  const r = activeOrgan.querySelector('path').getBoundingClientRect();
  const right = document.documentElement.clientWidth - label.offsetWidth - 12;
  const bottom = document.querySelector('nav').getBoundingClientRect().top - 12;
  const x = r.right + 14 <= right ? r.right + 14 : r.left - label.offsetWidth - 14;
  label.style.left = Math.max(12, Math.min(x,right)) + 'px';
  label.style.top = Math.max(12, Math.min((r.top+r.bottom-label.offsetHeight)/2,bottom-label.offsetHeight)) + 'px';
}
function hideLabel(){
  label.hidden = true;
  activeOrgan = null;
}
document.querySelectorAll('.organ').forEach(link=>{
  link.querySelector('title')?.remove();
  function showLabel(){
    activeOrgan = link;
    label.textContent = link.getAttribute('aria-label');
    label.hidden = false;
    placeLabel();
  }
  link.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch') showLabel()});
  link.addEventListener('focus',()=>{if(link.matches(':focus-visible')) showLabel()});
  for(const event of ['pointerleave','blur','click','pointercancel']){
    link.addEventListener(event,()=>{if(activeOrgan===link) hideLabel()});
  }
});
addEventListener('keydown',e=>{if(e.key==='Escape') hideLabel()});
addEventListener('resize',placeLabel);
addEventListener('scroll',()=>{
  if(activeOrgan) requestAnimationFrame(()=>{
    if(activeOrgan?.matches(':hover, :focus-visible') && opening.getBoundingClientRect().bottom>0) placeLabel();
    else hideLabel();
  });
},{passive:true});

// Cycle through the collage archive without repeating a photo within a round.
const popupFiles = [
  ...Array.from({length:17},(_,i)=>'bow'+(i||'')+'.jpg'),
  'bow17.webp',
  ...['4.51.35','7.25.28','7.29.55'].map(time=>'Screenshot 2026-12-13 at '+time+'\u202fPM.png')
];
const field=document.createElement('div');
field.className='popup-field';
field.setAttribute('aria-hidden','true');
document.body.append(field);

// Each pair of side images owns a fixed row in document space.
const order = [...popupFiles];
for(let i=order.length-1;i>0;i--){
  const n=Math.floor(Math.random()*(i+1));
  [order[i],order[n]]=[order[n],order[i]];
}

// Keep only nearby images mounted. Preserve each row's position and fade phase.
const live = new Map();
const phases = new WeakMap();
function release(slot){
  const item=live.get(slot);
  if(!item) return;
  clearTimeout(item.timer);
  if(item.started) phases.set(slot, Math.min(item.duration-1, performance.now()-item.started));
  item.img.onload=item.img.onerror=null;
  item.img.remove();
  live.delete(slot);
}
function mount(slot){
  if(live.has(slot) || document.hidden || motion.matches || !slot.isConnected) return;
  const i=Number(slot.dataset.index);
  const img=new Image();
  img.alt='';
  img.decoding='async';
  img.fetchPriority='low';
  const duration=Number(slot.dataset.duration);
  const item={img,duration};
  live.set(slot,item);
  img.style.cssText=slot.dataset.placement;
  img.onload=()=>{
    if(live.get(slot)!==item) return;
    const elapsed=phases.get(slot)??0;
    img.style.animationDuration=duration+'ms';
    img.style.animationDelay=-elapsed+'ms';
    img.style.animationIterationCount='infinite';
    item.started=performance.now()-elapsed;
    slot.append(img);
  };
  img.onerror=()=>release(slot);
  const delay=phases.has(slot)?0:(i%18)*90;
  item.timer=setTimeout(()=>{
    img.src='images/pop-ups/'+encodeURIComponent(order[i%order.length]);
  },delay);
}
const nearby=new Set();
const observer=new IntersectionObserver(entries=>{
  for(const {target:slot,isIntersecting} of entries){
    if(isIntersecting && slot.isConnected){
      nearby.add(slot);
      mount(slot);
    }else{
      nearby.delete(slot);
      release(slot);
    }
  }
},{rootMargin:'160px 0px'});
function layoutPhotos(){
  const unit=document.querySelector('header').getBoundingClientRect().height/16;
  const count=motion.matches || !unit ? 0 : 2*Math.ceil(field.clientHeight/unit);
  while(field.childElementCount>count){
    const slot=field.lastElementChild;
    observer.unobserve(slot);
    nearby.delete(slot);
    release(slot);
    slot.remove();
  }
  const fragment=document.createDocumentFragment();
  for(let i=field.childElementCount;i<count;i++){
    const slot=document.createElement('div');
    const row=Math.floor(i/2);
    const width=48+Math.random()*30;
    const margin=(row%2 ? .72+Math.random()*.28 : Math.random()*.28)*(100-width);
    slot.className='popup-slot '+(i%2?'right':'left');
    slot.style.setProperty('--row',row);
    slot.dataset.index=i;
    slot.dataset.duration=68000+Math.random()*6000;
    slot.dataset.placement='width:'+width+'%;margin-left:'+margin+'%;object-position:center '+Math.random()*100+'%';
    fragment.append(slot);
    observer.observe(slot);
  }
  field.append(fragment);
}
document.addEventListener('visibilitychange',()=>{
  for(const slot of nearby) document.hidden ? release(slot) : mount(slot);
});
motion.addEventListener('change',layoutPhotos);
new ResizeObserver(layoutPhotos).observe(field);
layoutPhotos();

// Ease the central collage separately from scroll and opacity.
const pointerDrift = (() => {
  let x=0, y=0, targetX=0, targetY=0, frame=0;
  function tick(){
    x += (targetX-x)*.105;
    y += (targetY-y)*.105;
    const done=Math.abs(targetX-x)+Math.abs(targetY-y)<.001;
    if(done){ x=targetX; y=targetY; }
    opening.style.setProperty('--mx', x.toFixed(4));
    opening.style.setProperty('--my', y.toFixed(4));
    if(activeOrgan) placeLabel();
    frame=done ? 0 : requestAnimationFrame(tick);
  }
  function move(a,b){
    targetX=a; targetY=b;
    if(!frame) frame=requestAnimationFrame(tick);
  }
  function reset(){ move(0,0); }
  addEventListener('pointermove',e=>{
    if(openingVisible && e.pointerType==='mouse' && !motion.matches)
      move(2*e.clientX/innerWidth-1,2*e.clientY/innerHeight-1);
  },{passive:true});
  document.documentElement.addEventListener('pointerleave',reset);
  addEventListener('blur',reset);
  motion.addEventListener('change',reset);
})();

// A short trail of four-point stars behind the mouse.
(() => {
  const enabled = matchMedia('(any-pointer: fine) and (prefers-reduced-motion: no-preference)');
  const colors = ['#ff68ba', '#af80ff', '#60cfff', '#ffaadf'];
  let x, y, last = 0, index = 0;

  window.addEventListener('pointermove', event => {
    if (!enabled.matches || event.pointerType !== 'mouse') return;
    const now = performance.now();
    if (now - last < 24) return;
    const dx = event.clientX - x;
    const dy = event.clientY - y;
    const distance = Math.hypot(dx, dy);
    if (distance < 8) return;

    if (distance < 140 && now - last < 150) {
      const spark = document.createElement('span');
      spark.className = 'cursor-spark';
      spark.setAttribute('aria-hidden', 'true');
      const size = 8 + Math.random() * 10;
      Object.assign(spark.style, {
        left: x - size / 2 + 'px',
        top: y - size / 2 + 'px',
        width: size + 'px',
        height: size + 'px',
        color: colors[index++ % colors.length]
      });
      document.body.append(spark);
      const drift = Math.random() * 24 - 12;
      const twinkle = spark.animate([
        { transform: 'scale(.4)', opacity: .75 },
        { transform: 'scale(1) rotate(15deg)', opacity: 1, offset: .2 },
        { transform: 'translate(' + drift + 'px, 18px) scale(0) rotate(80deg)', opacity: 0 }
      ], 480);
      twinkle.onfinish = twinkle.oncancel = () => spark.remove();
    }
    x = event.clientX;
    y = event.clientY;
    last = now;
  }, { passive: true });
})();
