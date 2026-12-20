// Координаты оптики в системе исходного кадра 1672 × 941.
// Массивы контуров сгруппированы по очередности включения.
window.RevaroLights = (() => {
  const designs = {
    "lada-azimut": {
      art:"azimut", title:"AZIMUT", size:19, tone:196,
      lamps:[[116,428,83],[766,420,122]], floor:903,
      leds:[
        [14,"M79 394L162 402 M662 399L855 381"],
        [17,"M162 402L161 470L75 553 M662 399L662 472L830 556"],
        [16,"M81 424L142 430 M708 425L839 407"]
      ]
    },
    "bmw-m5": {
      art:"m5", title:"M5 G90", size:17.2, tone:147,
      lamps:[[155,456,81],[806,451,114]], floor:849,
      leds:[
        [5,"M416 453Q399 431 383 431Q269 427 247 433Q216 445 216 456L214 491Q215 518 258 558Q262 564 278 564L390 566Q398 566 408 557 M449 452Q475 430 493 430Q630 425 648 432L680 448Q687 451 686 462L684 493Q681 510 618 555Q609 566 585 566L460 566Q450 565 446 557"],
        [10,"M167 437L155 446L157 478 M802 435L817 443L816 477"],
        [10,"M130 427L116 438L118 471 M887 423L905 431L904 468"]
      ]
    },
    "porsche-911": {
      art:"gt3", title:"PORSCHE", size:14.6, tone:247,
      lamps:[[190,408,100],[921,411,110]],floor:813,
      leds:[
        [17,"M209 387h14 M891 389h12 M156 431h14 M940 433h13"],
        [17,"M162 387h12 M943 389h13 M206 431h13 M886 433h14"]
      ]
    },
    "jetour-t2": {
      art:"t2",title:"JETOUR T2",size:13.9,tone:165,
      lamps:[[178,446,86],[776,442,108]],floor:898,
      leds:[
        [12,"M161 476h34 M752 475h49"],
        [12,"M161 446h34 M752 442h49"],
        [12,"M161 415h34 M752 409h49"],
        [6,"M133 429V464 M838 424V460"]
      ]
    },
    "lada-vesta": {
      art:"vesta",title:"VESTA",size:20,tone:220,
      lamps:[[137,472,68],[729,462,123]],floor:872,
      leds:[
        [9,"M174 464L124 437 M605 466L808 420"],
        [13,"M157 487L121 455 M657 482L787 446"],
        [10,"M103 479L113 448 M823 442L805 480L752 500"]
      ]
    }
  };
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const stage = document.querySelector(".hero");
  const layer = document.querySelector("#optics");
  const title = document.querySelector("#modelType");
  const image = document.querySelector("#stageImg");
  const car = image.parentElement;
  const animations = new Set();
  function specFor(car) {
    const layout=RevaroGarage.get(car);
    if(layout)return layout;
    const base=designs[car.groupId];
    if(!base)return {photo:true,src:car.cover,tone:185,art:car.groupId};
    return {...base,src:"assets/night/"+base.art+"-solo.webp"};
  }
  function placement([x,y,width,height]){
    return "left:"+x/16.72+"%;top:"+y/9.41+"%;width:"+width/16.72+"%;height:"+height/9.41+"%;";
  }
  function position(spec){
    const contact=document.getElementById("contactPatches");
    stage.classList.toggle("sunset-car",!!spec.frame);
    if (!spec.frame) {
      image.style.cssText="";
      contact.replaceChildren();
      return;
    }
    image.style.cssText=placement(spec.frame);
    const [far,front,rear]=spec.wheels;
    const patch=(cx,cy,w,h,angle=0)=>'<ellipse cx="'+cx+'" cy="'+cy+'" rx="'+w+'" ry="'+h+'" transform="rotate('+angle+' '+cx+' '+cy+')" fill="url(#contact)"/>';
    const slope=180/Math.PI*Math.atan2(rear[1]-front[1],rear[0]-front[0]);
    const axle=(front[0]+rear[0])/2;
    const base=(front[1]+rear[1])/2;
    contact.innerHTML=patch(axle-245,base-23,860,111,slope*.46)
      +patch(axle,base-8,530,61,slope)
      +patch((front[0]+far[0])/2,front[1]-21,604,71,2)
      +spec.wheels.map(([x,y])=>patch(x,y,204,36)+patch(x,y-2,126,14)).join("");
  }
  let current, request=0, lastWelcome=-Infinity;
  function paint({lamps, leds, floor,matrix:transform}) {
    const matrix=transform?' transform="translate('+transform[1]+' '+transform[2]+') scale('+transform[0]+')"':'';
    const extra=transform?1:5;
    const ellipse=(x,y,w,h,gradient)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+w+'" ry="'+h+'" fill="url(#'+gradient+')"/>';
    const beam=lamps.map(([x,y,r])=>
      ellipse(x-148,floor-7,270,24,"ground")+
      ellipse(x,y,r*1.72,r*.91,"bloom")+
      ellipse(x,y,r*2.7,3.8,"streak")+
      ellipse(x,y,r*1.23,9,"streak")+
      ellipse(x,y,r*.54,r*.29,"bloom")).join("");
    const paths=(color,darken)=>leds.map(([w,d])=>
      '<path'+matrix+' stroke="'+color+'" stroke-width="'+(darken?w+extra:w)+'" d="'+d+'"/>').join("");
    layer.innerHTML='<g class="lamp-shade">'+paths("#09101b",true)+'</g>'+
      '<g class="lamp-led">'+paths("#eaffff",false)+'</g>'+
      '<g class="lamp-beam">'+beam+'</g>';
  }
  function animate(node,frames,duration,delay=0,easing="linear") {
    const a=node.animate(frames,{duration,delay,easing,fill:"backwards"});
    animations.add(a);
    a.oncancel=a.onfinish=()=>animations.delete(a);
  }
  function reset(){
    for(const animation of animations)animation.cancel();
    animations.clear();
  }
  function ignite(delay=0){
    if(still.matches || !current || document.hidden || !stage.offsetWidth)return;
    const lamps=layer.querySelectorAll(".lamp-led path");
    const shades=layer.querySelectorAll(".lamp-shade path");
    const step=current.art==="gt3"||current.art==="sunset-gt3"?110:78;
    lamps.forEach((lamp,i)=>{
      const start=delay+step*i;
      animate(shades[i],[{opacity:.93},{opacity:0}],104,start);
      animate(lamp,[{opacity:0},{opacity:1,offset:.12},{opacity:1,offset:.5},{opacity:.34}],720,start);
    });
    const on=delay+step*(lamps.length-1)+40;
    animate(layer.querySelector(".lamp-beam"),[
      {opacity:0,offset:0},{opacity:.96,offset:.12},{opacity:.75,offset:.2},
      {opacity:.05,offset:.34},{opacity:.05,offset:.42},{opacity:1,offset:.53},
      {opacity:.78,offset:.62},{opacity:.14,offset:1}
    ],1140,on);
    lastWelcome=performance.now()+on;
  }
  function present(spec, first, same, driving) {
    reset();
    current=spec;
    title.textContent=spec.title;
    title.style.setProperty("--type-size",spec.size);
    stage.dataset.model=spec.art;
    stage.dataset.scene="road";
    car.style.setProperty("--ground",(spec.floor/9.41).toFixed(2)+"%");
    position(spec);
    paint(spec);
    if(!driving && !still.matches && !first && !same && stage.offsetWidth) {
      animate(car,[{opacity:.1,translate:"6% 0",scale:.935},{opacity:1,translate:"0 0",scale:1}],640,0,"cubic-bezier(.16,.76,.22,1)");
      animate(title,[{translate:"0 18%",filter:"blur(6px)"},{translate:"0 0",filter:"blur(0px)"}],570,0,"ease-out");
    }
    if(driving && !still.matches) {
      const glint=image.cloneNode(false);
      glint.removeAttribute("id");
      glint.alt="";
      glint.className="sun-glint";
      image.after(glint);
      const flash=glint.animate([{maskPosition:"100% 0",opacity:0},{opacity:.4,offset:.46},{maskPosition:"0% 0",opacity:0}],{delay:450,duration:910,fill:"both"});
      animations.add(flash);
      flash.onfinish=flash.oncancel=()=>{animations.delete(flash);glint.remove()};
    }
    ignite(driving?730:first?530:same?0:245);
  }
  function select(model,driving=false){
    const spec=specFor(model);
    const id=++request;
    const src=spec.src;
    if(spec.photo){
      reset();current=null;layer.replaceChildren();
      stage.dataset.scene="studio";stage.dataset.model=spec.art;
      document.getElementById("contactPatches").replaceChildren();
      stage.classList.remove("sunset-car");
      image.style.cssText="";image.src=src;return;
    }
    if (image.getAttribute("src")===src) {
      present(spec,!current,current?.art===spec.art,driving);
      return;
    }
    const loader=new Image();
    loader.src=src;
    return loader.decode().then(()=>{
      if(id!==request)return;
      image.src=src;
      present(spec,!current,false,driving);
    }).catch(()=>{
      if(id!==request)return;
      reset();current=null;
      layer.replaceChildren();
      stage.dataset.scene="studio";
      document.getElementById("contactPatches").replaceChildren();
      image.style.cssText="";
      stage.classList.remove("sunset-car");
      image.src=model.cover;
    });
  }
  function approach(){
    if(!current || still.matches || performance.now()-lastWelcome<1140)return;
    ignite();
  }
  still.addEventListener("change",reset);
  return {select,approach,specFor,placement};
})();
