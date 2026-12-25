(()=>{
  const profiles={
    f90:[8,810,7100,'V8 · 4.4 битурбо','M5 F90','Akrapovič'],
    991:[6,850,7700,'Оппозитная шестёрка','911 / 991',''],
    992:[6,880,8200,'Оппозитная шестёрка','911 / 992','GT3 RS'],
    458:[8,980,9000,'V8 · 4.5','458 Italia','FiExhaust'],
    812:[12,910,8900,'V12 · 6.5','812 Superfast','Novitec']
  };
  window.motorSessions={};
  const pending={};
  function loadSamples(id){
    if(!pending[id])pending[id]=new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src='assets/audio/performance-'+id+'.js?v=6';
      script.onload=()=>window.motorSessions[id]?resolve(window.motorSessions[id]):(delete pending[id],reject());
      script.onerror=()=>{delete pending[id];reject()};
      document.head.append(script);
    });
    return pending[id];
  }
  function decode(ctx,data){
    const raw=atob(data),len=raw.length>>1,buf=ctx.createBuffer(1,len,24000);
    const ch=buf.getChannelData(0);
    for(let i=0;i<raw.length;i+=2){
      const n=raw.charCodeAt(i)+(raw.charCodeAt(i+1)<<8);
      ch[i>>1]=(n>=32768?n-65536:n)/32768;
    }
    return buf;
  }

  window.mountMotorLab=(root,models,initial)=>{
    const $=s=>root.querySelector(s);
    const cache=new Map();
    let selected,engine,ctx,mix,frame,pressed=false,pointer=null,dead=false,scene='tunnel';
    const rot={rev:0,high:0,lift:0,pop:0};

    root.innerHTML=`
      <div class="motorCars" aria-label="Выбор автомобиля">${models.map(m=>`<button type="button" data-motor="${m.id}" aria-label="${m.label}"><img src="${m.photo.replace('/hd/','/detail/')}" alt="" loading="eager" decoding="async"><span>${profiles[m.id][4]}</span></button>`).join('')}</div>
      <div class="motorImage" data-scene="tunnel">
        <img alt="" decoding="async">
        <div class="motorAtmosphere" aria-hidden="true"></div>
        <div class="motorBadge"><h3></h3><span></span></div>
      </div>
      <div class="motorScenes" role="group" aria-label="Освещение сцены">
        <button type="button" data-scene="tunnel">Тоннель</button>
        <button type="button" data-scene="sunset">Закат</button>
        <button type="button" data-scene="night">Ночь</button>
      </div>
      <div class="motorDash">
        <div class="motorRead"><span id="motorState" role="status">Готово к запуску</span><div><b id="motorLevel">0</b> об/мин</div></div>
        <div class="motorBar" aria-hidden="true">${'<i></i>'.repeat(44)}</div>
        <div class="motorScale" aria-hidden="true"></div>
      </div>
      <div class="motorKeys">
        <button id="ignition" type="button"><i aria-hidden="true"></i><span>Холодный запуск</span></button>
        <button id="throttle" type="button" aria-pressed="false"><i aria-hidden="true"></i>Погазовать</button>
      </div>
      <div class="motorLine"><span>Зажми «Погазовать» или пробел</span><label>Громкость<input aria-label="Громкость двигателя" type="range" min="0" max="100" value="65"></label></div>
      <div class="motorInfo"></div>`;

    const gas=$('#throttle'),ignition=$('#ignition'),volume=$('input'),state=$('#motorState');
    const stageBox=$('.motorImage'),stageImg=$('.motorImage img');
    const bars=[...root.querySelectorAll('.motorBar i')];

    function display(n,mode){
      if(state.textContent!==mode)state.textContent=mode;
      $('#motorLevel').textContent=Math.round(n);
      const ratio=Math.max(0,Math.min(1,n/(profiles[selected?.id]?.[2]||1)));
      bars.forEach((v,i)=>v.classList.toggle('on',i<ratio*bars.length));
      stageBox.style.setProperty('--level',ratio.toFixed(3));
    }
    function bankFor(id,session){
      if(cache.has(id))return cache.get(id);
      const [delay,groups]=session;
      const dec=i=>(groups[i]||[]).filter(Boolean).map(b=>decode(ctx,b));
      const b={delay,cold:dec(0)[0],idle:dec(1)[0],rev:dec(2),high:dec(3),lift:dec(4),pops:dec(5)};
      cache.set(id,b);
      return b;
    }
    function pick(arr,k){
      if(!arr?.length)return null;
      const v=arr[rot[k]%arr.length];
      rot[k]++;
      return v;
    }
    // Чистое нативное воспроизведение без искажающих фильтров и реверба.
    function voice(e,buffer,t,loop=false){
      const node=ctx.createBufferSource(),gain=ctx.createGain();
      node.buffer=buffer;node.loop=loop;
      node.connect(gain).connect(e.bus);
      gain.gain.value=0;
      node.start(t);
      return {node,level:gain.gain,start:t,end:t+buffer.duration};
    }
    function fade(v,t,dur=.022){
      if(!v||v.end<=t)return;
      v.level.setTargetAtTime(0,t,dur);
      v.node.stop(t+dur*5+.02);
    }
    function cue(e,buffer,t,vol){
      if(!buffer)return null;
      const v=voice(e,buffer,t);
      v.level.setTargetAtTime(vol,t,.012);
      return v;
    }
    function pedal(e,down,t){
      const [,idle,max]=profiles[selected.id],span=max-idle;
      const ratio=(e.rpm-idle)/span;
      fade(e.main,t,.024);
      e.down=down;
      if(down){
        e.main=cue(e,pick(e.bank.rev,'rev')||e.bank.high[0],t,.86);
        e.blip=Math.max(e.blip,t+.34);
      }else{
        e.main=cue(e,pick(e.bank.lift,'lift'),t,.62);
        if(ratio>.55&&e.bank.pops?.length){
          const p=pick(e.bank.pops,'pop');
          if(p)cue(e,p,t+.06,.55);
        }
      }
    }
    function tick(){
      const e=engine;
      if(!e)return;
      const t=ctx.currentTime,dt=Math.min(.1,t-e.last);
      e.last=t;
      const [,idle,max]=profiles[selected.id],span=max-idle;
      const down=pressed||t<e.blip;
      const starting=e.starting&&!down&&e.main&&t<e.main.end;
      if(starting){
        const elapsed=t-e.main.start-e.bank.delay;
        e.rpm=elapsed<0?210:idle+idle*1.25*Math.exp(-elapsed*1.65);
      }else{
        e.starting=false;
        e.rpm=Math.max(idle,e.rpm);
        if(down!==e.down)pedal(e,down,t);
        if(down){
          const rise=Math.min(.88,Math.max(.5,(e.main?.end-e.main?.start)||.85));
          e.rpm=Math.min(max,e.rpm+dt*span/rise);
          if(e.main&&t>=e.main.end-.075){
            fade(e.main,t,.022);
            e.main=cue(e,pick(e.bank.high,'high')||e.bank.rev[0],t,.82);
          }
        }else{
          e.rpm=Math.max(idle,(e.rpm-idle+span*.12)*Math.exp(-1.64*dt)+idle-span*.12);
        }
      }
      const remaining=e.main?Math.max(0,e.main.end-t):0;
      if(starting&&remaining<.85&&!e.settling){
        e.main.level.setTargetAtTime(0,t,.26);
        e.settling=true;
      }
      e.idle.level.setTargetAtTime(down?.025:.32*(1-Math.min(1,remaining/(starting?.9:.55))),t,.07);
      const limiting=down&&e.rpm>=max;
      let rpm=e.rpm;
      if(limiting){
        e.meter.getFloatTimeDomainData(e.wave);
        let power=0;
        for(const x of e.wave)power+=x*x;
        rpm-=Math.max(0,1-Math.sqrt(power/e.wave.length)*7)*span*.067;
      }
      display(rpm,starting?'Холодный запуск':limiting?'Отсечка':down?'Набор оборотов':rpm>idle+80?'Сброс газа':'Холостой ход');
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
        fade(engine.main,t,.015);
      }
      engine=null;
      ignition.setAttribute('aria-pressed','false');
      ignition.querySelector('span').textContent='Холодный запуск';
      display(0,'Готово к запуску');
    }
    async function start(rev=false){
      if(dead)return;
      $('audio')?.pause();
      const id=selected.id;
      const current=engine={rpm:profiles[id][1],blip:0};
      ignition.setAttribute('aria-pressed','true');
      ignition.querySelector('span').textContent='Заглушить';
      try{
        if(!ctx){
          ctx=new (window.AudioContext||window.webkitAudioContext)();
          mix=ctx.createGain();mix.connect(ctx.destination);
          mix.gain.value=volume.value/100;
        }
        display(0,'Загрузка…');
        const [session]=await Promise.all([loadSamples(id),ctx.resume()]);
        if(current!==engine)return;
        const bank=bankFor(id,session);
        const bus=ctx.createGain(),meter=ctx.createAnalyser();
        meter.fftSize=1024;
        bus.connect(meter).connect(mix);
        const last=ctx.currentTime;
        Object.assign(current,{bus,meter,wave:new Float32Array(1024),bank,last,down:false,starting:!rev,settling:false,main:null});
        current.idle=voice(current,bank.idle,last,true);
        if(rev||current.blip||pressed)current.blip=last+.34;
        else current.main=cue(current,bank.cold,last,.82);
        tick();
      }catch{if(current===engine){stop();state.textContent='Не удалось включить звук'}}
    }
    function press(){
      if(pressed)return;
      pressed=true;gas.setAttribute('aria-pressed','true');
      if(!engine)return start(true);
      if(!engine.bank){engine.blip=1;return}
      engine.starting=false;
      pedal(engine,true,ctx.currentTime);
    }
    function light(){
      stageBox.dataset.scene=scene;
      root.querySelectorAll('[data-scene]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.scene===scene)));
    }
    root.querySelectorAll('[data-scene]').forEach(b=>b.onclick=()=>{scene=b.dataset.scene;light()});
    function quiet(){stop();$('audio')?.pause()}
    function choose(id){
      quiet();selected=models.find(m=>m.id===id)||models[0];
      const {photo,label,by,url}=selected;
      const spec=profiles[selected.id];
      root.querySelectorAll('[data-motor]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.motor===selected.id)));
      stageImg.src=photo;
      stageImg.alt=label;
      light();loadSamples(selected.id).catch(()=>{});
      $('.motorBadge h3').textContent=label;
      $('.motorBadge span').textContent=spec[3]+(spec[5]?' · '+spec[5]:'');
      $('.motorScale').innerHTML=Array.from({length:6},(_,i)=>'<span>'+Math.round(spec[2]*i/5)+'</span>').join('');
      $('.motorInfo').innerHTML=`<details><summary>Полная запись и источник</summary>
        <audio controls preload="none" aria-label="${label}" src="assets/audio/${selected.id}.ogg"></audio>
        Оригинальные записи этого поколения без изменения скорости. Обороты и отсечка смоделированы. ${selected.id==='f90'?'Запуск и газ — M5 с Akrapovič. ':''}
        <a href="${url}" rel="noopener" target="_blank">${by} · Wikimedia Commons</a> · <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">CC BY 3.0</a></details>`;
      const player=$('audio');
      if(player){
        player.onplay=stop;player.volume=volume.value/100;
        $('details').ontoggle=()=>{if(!$('details').open)player.pause()};
      }
      display(0,'Готово к запуску');
    }

    root.closest('dialog').querySelector('header small').textContent='REVARO  /  СИМУЛЯТОР';
    root.querySelectorAll('[data-motor]').forEach(b=>b.onclick=()=>choose(b.dataset.motor));
    ignition.onclick=()=>engine?stop():start();
    volume.oninput=()=>{
      if(mix&&ctx)mix.gain.setTargetAtTime(volume.value/100,ctx.currentTime,.015);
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
    function up(e){if(e.code==='Space'||(e.code==='Enter'&&e.target===gas)){if(e.target===gas)e.preventDefault();release()}}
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
