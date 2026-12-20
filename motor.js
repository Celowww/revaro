(()=>{
 const profiles={
   f90:[8,810,7100,'V8 · 4.4 битурбо','M5 F90'],
   991:[6,850,7700,'Оппозитная шестёрка','911 / 991'],
   992:[6,880,8200,'Оппозитная шестёрка','911 / 992'],
   458:[8,980,9000,'V8 · 4.5','458 Italia'],
   812:[12,910,8900,'V12 · 6.5','812 Superfast']
 };
 window.motorSessions={};
 const pending={};
 function loadSamples(id){
   if(!pending[id])pending[id]=new Promise((resolve,reject)=>{
     const script=document.createElement('script');
     script.src='assets/audio/performance-'+id+'.js?v=6';
     script.onload=()=>resolve(window.motorSessions[id]);
     script.onerror=()=>{delete pending[id];reject()};
     document.head.append(script);
   });
   return pending[id];
 }
 function decode(ctx,data){
   const raw=atob(data),buf=ctx.createBuffer(1,raw.length/2,24000);
   const channel=buf.getChannelData(0);
   for(let i=0;i<raw.length;i+=2){
     const n=raw.charCodeAt(i)+256*raw.charCodeAt(i+1);
     channel[i/2]=(n>=32768?n-65536:n)/32768;
   }
   return buf;
 }
 window.mountMotorLab=(root,models,initial)=>{
   const $=s=>root.querySelector(s);
   let selected,engine,ctx,mix,frame,pressed=false,pointer=null,dead=false;

   root.innerHTML=`
    <div class="motorCars" aria-label="Выбор автомобиля">${models.map(m=>`<button type="button" data-motor="${m.id}" aria-label="${m.label}"><img src="${m.photo.replace('/hd/','/detail/')}" alt=""><span>${profiles[m.id][4]}</span></button>`).join('')}</div>
    <div class="motorImage"><img alt=""><div><h3></h3><span></span></div></div>
    <div class="motorScenes"><button data-scene="tunnel">Тоннель</button><button data-scene="sunset">Закат</button><button data-scene="night">Ночь</button></div>
    <div class="motorDash">
      <div class="motorRead"><span id="motorState" role="status">Готово к запуску</span><div><b id="motorLevel">0</b> об/мин</div></div>
      <div class="motorBar" aria-hidden="true">${'<i></i>'.repeat(44)}</div>
      <div class="motorScale" aria-hidden="true"></div>
    </div>
    <div class="motorKeys"><button id="ignition" type="button"><i aria-hidden="true"></i><span>Холодный запуск</span></button>
    <button id="throttle" type="button" aria-pressed="false"><i aria-hidden="true"></i>Погазовать</button></div>
    <div class="motorLine"><span>Зажми газ или пробел</span><label>Громкость<input aria-label="Громкость двигателя" type="range" min="0" max="100" value="55"></label></div>
    <div class="motorInfo"></div>`;
   const gas=$('#throttle'),ignition=$('#ignition'),volume=$('input'),state=$('#motorState');
   const bars=[...root.querySelectorAll('.motorBar i')];
   let scene='tunnel';
   function display(n,mode){
     if(state.textContent!==mode)state.textContent=mode;
     $('#motorLevel').textContent=Math.round(n);
     const ratio=n/(profiles[selected?.id]?.[2]||1);
     bars.forEach((v,i)=>v.classList.toggle('on',i<ratio*bars.length));
     $('.motorImage').style.setProperty('--level',ratio);
   }
   // Only the quiet idle bed loops. Pedal transitions use intact recordings at native speed.
   function voice(e,buffer,t,loop=false){
     const node=ctx.createBufferSource(),gain=ctx.createGain();
     node.buffer=buffer;node.loop=loop;
     node.connect(gain).connect(e.bus);
     gain.gain.value=0;
     node.start(t);
     return {node,level:gain.gain,start:t,end:t+buffer.duration};
   }
   function fade(v,t){
     if(!v || v.end<=t)return;
     v.level.setTargetAtTime(0,t,.022);
     v.node.stop(t+.12);
   }
   function cue(e,group,t,volume){
     const pool=e.samples[group];
     const buffer=pool[e.count[group]++%pool.length];
     const v=voice(e,buffer,t);
     v.level.setTargetAtTime(volume,t,.012);
     return v;
   }
   function pedal(e,down,t,load){
     fade(e.main,t);fade(e.pop,t);
     e.down=down;
     if(down){
       // M5's first two attacks include the end of one limiter take each.
       if(selected.id==='f90' && load<=.48)e.count[3]=[0,1,2][e.count[2]%3];
       e.main=cue(e,load>.48?3:2,t,.84);
       e.blip=Math.max(e.blip,t+.32);
     }else{
       e.main=cue(e,4,t,.25+.39*load);
       if(load>.61 && e.samples[5].length && t>e.cooldown){
         e.pop=cue(e,5,t+.045,.64*load);
         e.cooldown=t+.7;
         e.main.level.setTargetAtTime(.32,t+.04,.03);
       }
     }
   }
   function tick(){
     const e=engine,t=ctx.currentTime,dt=Math.min(.1,t-e.last);
     e.last=t;
     const [,idle,max]=profiles[selected.id],span=max-idle;
     const down=pressed||t<e.blip;
     const starting=e.starting&&!down&&t<e.main.end;
     if(starting){
       const elapsed=t-e.main.start-e.delay;
       e.rpm=elapsed<0?210:idle+idle*1.25*Math.exp(-elapsed*1.65);
     }else{
       e.starting=false;
       e.rpm=Math.max(idle,e.rpm);
       if(down!==e.down)pedal(e,down,t,(e.rpm-idle)/span);
       if(down){
         const rise=Math.min(.88,e.main.end-e.main.start);
         e.rpm=Math.min(max,e.rpm+dt*span/rise);
         if(t>=e.main.end-.075){
           fade(e.main,t);
           e.main=cue(e,3,t,.8);
         }
       }else{
         e.rpm=Math.max(idle,(e.rpm-idle+span*.12)*Math.exp(-1.64*dt)+idle-span*.12);
       }
     }
     const remaining=e.main?Math.max(0,e.main.end-t):0;
     if(starting && remaining<.85 && !e.settling){
       e.main.level.setTargetAtTime(0,t,.26);
       e.settling=true;
     }
     e.idle.level.setTargetAtTime(down?.025:.32*(1-Math.min(1,remaining/(starting?.9:.55))),t,.07);
     // Meter follows the recorded pulses. It never imposes a rhythm on the sound.
     const limiting=down&&e.rpm>=max;
     let rpm=e.rpm;
     if(limiting){
       e.meter.getFloatTimeDomainData(e.wave);
       let power=0;
       for(const x of e.wave)power+=x*x;
       rpm-=Math.max(0,1-Math.sqrt(power/e.wave.length)*7)*span*.067;
     }
     display(rpm,starting?'Холодный запуск':limiting?'Отсечка':down?'Набор оборотов':rpm>idle?'Сброс газа':'Холостой ход');
     frame=requestAnimationFrame(tick);
   }
   function release(){
     pressed=false;pointer=null;gas.setAttribute('aria-pressed','false');
   }
   function stop(){
     release();cancelAnimationFrame(frame);
     if(engine?.idle){
       const t=ctx.currentTime;
       engine.bus.gain.setTargetAtTime(0,t,.009);
       engine.idle.node.stop(t+.06);
       fade(engine.main,t);fade(engine.pop,t);
     }
     engine=null;
     ignition.setAttribute('aria-pressed','false');
     ignition.querySelector('span').textContent='Холодный запуск';
     display(0,'Готово к запуску');
   }
   async function start(rev=false){
     if(dead)return;
     $('audio')?.pause();
     const current=engine={rpm:profiles[selected.id][1],blip:0};
     ignition.setAttribute('aria-pressed','true');
     ignition.querySelector('span').textContent='Заглушить';
     try{
       if(!ctx){
         ctx=new (window.AudioContext||window.webkitAudioContext)();
         mix=ctx.createGain();mix.connect(ctx.destination);
         mix.gain.value=volume.value/100;
       }
       display(0,'Загрузка…');
       const [session]=await Promise.all([loadSamples(selected.id),ctx.resume()]);
       if(current!==engine)return;
       const [delay,groups]=session;
       const samples=groups.map(group=>group.map(data=>decode(ctx,data)));
       const bus=ctx.createGain(),meter=ctx.createAnalyser();
       meter.fftSize=1024;
       bus.connect(meter).connect(mix);
       const last=ctx.currentTime;
       Object.assign(current,{bus,meter,wave:new Float32Array(1024),samples,delay,last,
         down:false,count:groups.map(()=>0),cooldown:0,starting:!rev});
       current.idle=voice(current,samples[1][0],last,true);
       if(rev||current.blip)current.blip=last+.32;
       else current.main=cue(current,0,last,.79);
       tick();
     }catch{if(current===engine){stop();state.textContent='Не удалось включить звук'}}
   }
   function press(){
     if(pressed)return;
     pressed=true;gas.setAttribute('aria-pressed','true');
     if(engine)engine.blip=ctx.currentTime+.105;
     else start(true);
   }
   function light(){
     $('.motorImage img').src=selected.photo.replace('.webp','-'+scene+'.webp');
     root.querySelectorAll('[data-scene]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.scene===scene)));
   }
   root.querySelectorAll('[data-scene]').forEach(b=>b.onclick=()=>{scene=b.dataset.scene;light()});
   function quiet(){stop();$('audio')?.pause()}
   function choose(id){
     quiet();selected=models.find(m=>m.id===id);
     const {photo,label,by,url}=selected;
     const spec=profiles[id];
     root.querySelectorAll('[data-motor]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.motor===id)));
     light();loadSamples(id).catch(()=>{});$('.motorImage img').alt=label;
     $('.motorImage h3').textContent=label;
     $('.motorImage span').textContent=spec[3]+({458:' · FiExhaust',f90:' · газ с Akrapovič',992:' · запись GT3 RS',812:' · Novitec'}[id]||'');
     $('.motorScale').innerHTML=Array.from({length:6},(_,i)=>'<span>'+Math.round(spec[2]*i/5)+'</span>').join('');
     $('.motorInfo').innerHTML=`<details><summary>Дополнительная запись и источник</summary>
       <audio controls preload="none" aria-label="${label}" src="assets/audio/${id}.ogg"></audio>
       Запись этого поколения, версия может отличаться. Обороты смоделированы. Запуск и перегазовки собраны из записей без изменения скорости. Температура мотора неизвестна. Отсечка смоделирована. ${id==='f90'?'Запуск и газ — M5 с Akrapovič. Хлопки — отдельная запись M5.':''}
       <a href="${url}" rel="noopener" target="_blank">${by} · Wikimedia Commons</a> · <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">CC BY 3.0</a></details>`;
     const player=$('audio');
     if(player){
       player.onplay=stop;player.volume=volume.value/100;
       $('details').ontoggle=()=>{if(!$('details').open)player.pause()};
     }
     display(0,'Готово к запуску');
   }
   root.closest('dialog').querySelector('header small').textContent='REVARO  /  Симулятор';
   root.querySelectorAll('[data-motor]').forEach(b=>b.onclick=()=>choose(b.dataset.motor));
   ignition.onclick=()=>engine?stop():start();
   volume.oninput=()=>{
     if(mix)mix.gain.setTargetAtTime(volume.value/100,ctx.currentTime,.015);
     if($('audio'))$('audio').volume=volume.value/100;
   };
   gas.onpointerdown=e=>{
     if(e.button!==0||!e.isPrimary)return;
     gas.setPointerCapture(e.pointerId);pointer=e.pointerId;press();
   };
   gas.onpointerup=gas.onlostpointercapture=gas.onpointercancel=e=>{if(pointer===e.pointerId)release()};
   gas.oncontextmenu=e=>e.preventDefault();
   gas.onclick=e=>{if(e.detail===0&&!pressed){press();release()}};
   function keyboard(e){
     if(!root.closest('dialog')?.open||e.altKey||e.ctrlKey||e.metaKey)return;
     if(e.code!=='Space'&&!(e.code==='Enter'&&e.target===gas))return;
     if(e.target.closest('audio,input,summary,a,details'))return;
     e.preventDefault();
     if(!e.repeat)press();
   }
   function up(e){if(e.code==='Space'||e.code==='Enter'&&e.target===gas){if(e.target===gas)e.preventDefault();release()}}
   function visibility(){if(document.hidden)quiet()}
   document.addEventListener('keydown',keyboard);
   document.addEventListener('keyup',up);
   document.addEventListener('visibilitychange',visibility);
   window.addEventListener('blur',quiet);
   window.addEventListener('pagehide',quiet);
   choose(initial);
   return ()=>{
     dead=true;quiet();ctx?.close();
     document.removeEventListener('keydown',keyboard);
     document.removeEventListener('keyup',up);
     document.removeEventListener('visibilitychange',visibility);
     window.removeEventListener('blur',quiet);
     window.removeEventListener('pagehide',quiet);
   };
 };
})();
