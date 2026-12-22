// REVARO. Движение следует за нативной прокруткой, ввод остаётся у браузера.
(() => {
  const q = (selector, root=document) => root.querySelector(selector);
  const all = (selector, root=document) => [...root.querySelectorAll(selector)];
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const hero = q(".hero"), track = q("#showcase"), intro=q(".hero-copy");
  const board = q("#compareBoard");
  const ease = "cubic-bezier(.16,.76,.22,1)";
  const clamp = x => Math.max(0,Math.min(x,1));
  const smooth = x => clamp(x)**2*(3 - 2*clamp(x));
  const playing = new Set();
  function play(el, frames, duration, delay=0) {
    if (!el || motion.matches || !el.getClientRects().length) return;
    const animation=el.animate(frames,{duration,delay,easing:ease,fill:"backwards"});
    playing.add(animation);
    animation.onfinish=animation.oncancel=()=>playing.delete(animation);
  }
  function rise(el,delay=0) {
    play(el,[{opacity:.08,translate:"0 34px"},{opacity:1,translate:"0 0"}],690,delay);
  }
  function enterCars(){
    all(".compare-hero-card",board).forEach((card,i)=>{
      play(card,[{opacity:.08,translate:(i?1:-1)*10+"% 18px",scale:.94},{opacity:1,translate:"0 0",scale:1}],690,i*65);
      play(q(".compare-hero-img img",card),[{scale:1.26},{scale:1}],1000,i*60);
      rise(q(".compare-img-hud",card),100+i*55);
    });
    rise(q(".compare-diff-banner",board),160);
  }
  const visible = new Set();
  const observer = new IntersectionObserver(entries=>{
    for(const entry of entries){
      const el=entry.target;
      if (!entry.isIntersecting) {visible.delete(el);continue;}
      visible.add(el);
      if (el.dataset.arrived) continue;
      el.dataset.arrived="1";
      if(el.dataset.amounts){
        const values=el.dataset.amounts.split("|").map(Number);
        if(values.every(n=>n>0))all(".compare-cell",el).forEach((cell,i)=>{
          const meter=document.createElement("i");
          meter.className="spec-meter";
          meter.style.width=100*values[i]/Math.max(...values)+"%";
          cell.append(meter);
          play(meter,[{scale:"0 1"},{scale:"1 1"}],900,120);
        });
      }
      if(motion.matches || el.matches(".compare-cards-row"))continue;
      rise(el);
    }
    queue();
  },{rootMargin:"0px 0px -2% 0px"});
  function watchCards(container){
    all(".compare-row,.compare-cards-row",container).forEach(node=>observer.observe(node));
  }
  if (board) {
    const root = board;
    watchCards(root);
    new MutationObserver(records=>{
      for(const row of records)for(const el of row.removedNodes){
        if(el.nodeType!==1)continue;
        [el,...all(".compare-row",el)].forEach(n=>{observer.unobserve(n);visible.delete(n)});
      }
      watchCards(root);
      if(root===board && document.body.dataset.view==="compare")enterCars();
    }).observe(root,{childList:true});
  }
  const nav=q("#topbar");
  const focus=q(".focus-info");
  const camera=all(".landscape,.vehicle,.model-type,#inspectCar",hero);
  const title=q(".model-type",hero);
  let nextFrame=0, approachArmed=true, previousP, previousExit;
  function queue(){if(!nextFrame)nextFrame=requestAnimationFrame(draw)}
  function draw(){
    nextFrame=0;
    const catalog=document.body.dataset.view==="catalog";
    let p=0,exit=0;
    if(catalog){
      const bounds=track.getBoundingClientRect();
      // Do not repaint the showroom when a fast scroll skips past it.
      if(bounds.bottom<=0 && !motion.matches){
        if(!document.body.classList.contains("in-parking"))document.body.classList.add("in-parking");
        return;
      }
      const distance=bounds.height-hero.offsetHeight;
      const delta=nav.offsetHeight-bounds.top;
      if(!motion.matches && distance>0) {
        p=smooth(delta/distance);
        exit=clamp((delta-distance)/hero.offsetHeight);
      }
      document.body.classList.toggle("in-parking",bounds.bottom<innerHeight*.4);
    }
    const items=[];
    if(!motion.matches)for(const node of visible) {
      if(!node.matches(".compare-cards-row"))continue;
      const r=node.getBoundingClientRect();
      items.push([node,clamp((innerHeight-r.top)/(innerHeight+r.height))]);
    }
    if(p!==previousP || exit!==previousExit){
      previousP=p;
      previousExit=exit;
      for(const part of camera)part.style.setProperty("--p",p.toFixed(4));
      intro.style.setProperty("--lift",smooth(p/.54).toFixed(4));
      title.style.setProperty("--enter",smooth((p-.42)/.55).toFixed(4));
      focus.style.setProperty("--enter",smooth((p-.42)/.55).toFixed(4));
      hero.style.setProperty("--exit",exit.toFixed(4));
    }
    if(p<.10)approachArmed=true;
    if(approachArmed && p>.31) {
      approachArmed=false;
      if(!exit)RevaroLights.approach();
    }
    if(intro.inert !== (p>.48))intro.inert=p>.48;
    if(focus.inert !== (p<.58))focus.inert=p<.58;
    items.forEach(([node,value])=>node.style.setProperty("--travel",value.toFixed(4)));
  }
  function enterPage(){
    const view=document.body.dataset.view;
    const page=q('.app-page[data-page="'+view+'"]');
    if(!page)return;
    queue();
    if(view!=="catalog")rise(q(".section-head,.studio-head",page));
    if(view==="compare")enterCars();
    if(view==="calculator")all(".calc-grid > *").forEach((el,i)=>rise(el,i*90));
    if(view==="evolution"){
      rise(q("#evoTabs"),65);rise(q("#studioDetails"),160);
      play(q(".studio-screen"),[{clipPath:"inset(0 42% round 20px)"},{clipPath:"inset(0 0 round 20px)"}],780);
    }
  }
  new MutationObserver(enterPage).observe(document.body,{attributes:true,attributeFilter:["data-view"]});
  new MutationObserver(()=>{if(!q("#carModal").hidden)rise(q("#carModal .modal-sheet"))})
    .observe(q("#carModal"),{attributes:true,attributeFilter:["hidden"]});
  document.addEventListener("revaro:arrive",draw);
  addEventListener("scroll",queue,{passive:true});
  addEventListener("resize",queue);
  new ResizeObserver(queue).observe(track);
  motion.addEventListener("change",()=>{
    if(motion.matches)for(const anim of playing)anim.cancel();
    queue();
  });
  const button=q("#openFilters"),filters=q("#extraFilters");
  function toggle(open){
    button.setAttribute("aria-expanded",String(open));
    filters.hidden=!open;
    if(open)play(filters,[{height:"0px",opacity:0,overflow:"hidden"},{height:filters.offsetHeight+"px",opacity:1,overflow:"hidden"}],360);
  }
  button.addEventListener("click",()=>toggle(filters.hidden));
  filters.addEventListener("keydown",event=>{
    if(event.key==="Escape"){toggle(false);button.focus();}
  });
  enterPage();
})();
