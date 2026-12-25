// Свет на главном экране и интерактивная сетка каталога.
(() => {
  const canvas=document.getElementById("facade"), ctx=canvas.getContext("2d");
  const hero=document.querySelector(".hero"), showcase=document.getElementById("showcase");
  const parking=document.getElementById("catalog"), controls=document.getElementById("hour");
  const still=matchMedia("(prefers-reduced-motion: reduce)");
  const key="revaro_showroom_light";
  let night=false;
  try{night=localStorage.getItem(key)==="night"}catch{}

  const wash=hero.querySelector(".lightwash"),sky=hero.querySelector(".landscape"),car=hero.querySelector(".vehicle");
  let w,h,pixel,frame=0,last=0,sceneVisible=false,roadVisible=false;
  let mx=.73,my=.48,x=mx,y=my,active=false,dots=[],dirty=true;
  function queue(){
    if(!frame&&!document.hidden)frame=requestAnimationFrame(draw);
  }
  function resize(){
    w=innerWidth;h=innerHeight;pixel=Math.min(1.5,devicePixelRatio);
    canvas.width=Math.round(w*pixel);canvas.height=Math.round(h*pixel);
    ctx.setTransform(pixel,0,0,pixel,0,0);
    const step=w<760?40:36;
    dots=[];
    for(let i=(w%step)/2;i<w;i+=step)
      for(let j=(h%step)/2;j<h;j+=step)dots.push({i,j,dx:0,dy:0});
    dirty=true;queue();
  }
  function drawDots(ease){
    ctx.clearRect(0,0,w,h);
    let moving=false;
    const resting=[];
    for(const dot of dots){
      const vx=dot.i-mx*w,vy=dot.j-my*h;
      if(!dot.dx&&!dot.dy&&(!active||vx*vx+vy*vy>=175*175)){
        resting.push(dot);
        continue;
      }
      const distance=Math.hypot(vx,vy);
      const force=active&&!still.matches?Math.max(0,1-distance/175):0;
      const shift=force*force*48/Math.max(.1,distance);
      const dx=vx*shift-dot.dx,dy=vy*shift-dot.dy;
      dot.dx+=dx*ease;dot.dy+=dy*ease;
      if(Math.abs(dx)+Math.abs(dy)>.08)moving=true;
      if(!force&&Math.abs(dot.dx)+Math.abs(dot.dy)<.07)dot.dx=dot.dy=0;
      const glow=Math.min(1,Math.hypot(dot.dx,dot.dy)/32);
      ctx.fillStyle=glow>.06?(night?'#98ceff':'#ffc372'):'#abc4df';
      ctx.globalAlpha=.27+.46*glow;
      ctx.beginPath();
      ctx.arc(dot.i+dot.dx,dot.j+dot.dy,1.15+.65*glow,0,2*Math.PI);
      ctx.fill();
    }
    ctx.fillStyle='#abc4df';
    ctx.globalAlpha=.27;
    ctx.beginPath();
    for(const dot of resting){
      ctx.moveTo(dot.i+1.15,dot.j);
      ctx.arc(dot.i,dot.j,1.15,0,2*Math.PI);
    }
    ctx.fill();
    return moving;
  }
  function setHour(next,animate){
    night=next;
    document.body.dataset.hour=night?"night":"sunset";
    controls.querySelectorAll("button").forEach(btn=>btn.setAttribute("aria-pressed",btn.dataset.hour===document.body.dataset.hour));
    if(!animate)return;
    dirty=true;queue();
    try{localStorage.setItem(key,document.body.dataset.hour)}catch{}
    if(!still.matches)RevaroLights.approach();
  }
  controls.addEventListener("click",e=>{
    const button=e.target.closest("button");
    if(button&&button.getAttribute("aria-pressed")!=="true")setHour(button.dataset.hour==="night",true);
  });
  function draw(now){
    frame=0;
    const reduce=still.matches,dt=Math.min(now-last,64);
    if(!reduce&&dt<28&&!sceneVisible&&!dirty){queue();return}
    last=now;
    const catalog=document.body.dataset.view==="catalog";
    const live=roadVisible && catalog;
    const ease=reduce?1:1-Math.exp(-dt/86);
    x+=((reduce ? .5 : mx)-x)*ease;
    y+=((reduce ? .5 : my)-y)*ease;
    if(sceneVisible||reduce){
      wash.style.transform=`translate3d(${(x-.5)*100}%,${(y-.5)*100}%,0)`;
      car.style.setProperty("--pan",((x-.5)*12).toFixed(2)+"px");
      sky.style.setProperty("--sky-x",((.5-x)*36).toFixed(2)+"px");
      sky.style.setProperty("--sky-y",((.5-y)*16).toFixed(2)+"px");
    }
    // Keep the fixed layer mounted when crossing the hero boundary.
    // The hero covers the dots. Reuse the last drawing while it is offscreen.
    const hidden=!catalog;
    if(canvas.hidden!==hidden)canvas.hidden=hidden;
    const moving=catalog&&(live||dirty)&&drawDots(ease);
    dirty=false;
    if(!reduce&&(moving||(sceneVisible&&Math.abs(mx-x)+Math.abs(my-y)>.001)))queue();
  }
  function point(e){
    if(document.querySelector("dialog[open]"))return;
    if(still.matches)return;
    mx=e.clientX/w;my=e.clientY/h;active=e.pointerType!=="touch";queue();
  }
  function end(){active=false;mx=.73;my=.48;queue()}
  window.addEventListener("pointermove",e=>{if(e.pointerType!=="touch"||e.buttons)point(e)},{passive:true});
  window.addEventListener("pointerdown",e=>{
    if(!e.isPrimary||still.matches||e.button!==0)return;
    point(e);
  },{passive:true});
  window.addEventListener("pointerup",e=>{if(e.pointerType!=="mouse")end()},{passive:true});
  window.addEventListener("pointercancel",end,{passive:true});
  document.documentElement.addEventListener("pointerleave",end);
  window.addEventListener("blur",end);
  window.addEventListener("resize",resize);
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden){
      if(frame){cancelAnimationFrame(frame);frame=0;}
    }else{
      dirty=true;queue();
    }
  });
  still.addEventListener("change",()=>{end();dirty=true;queue()});
  const visibility=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(entry.target===parking)roadVisible=entry.isIntersecting;
      else sceneVisible=entry.isIntersecting;
    }
    dirty=true;queue();
  });
  visibility.observe(showcase);visibility.observe(parking);


  setHour(night,false);resize();
})();
