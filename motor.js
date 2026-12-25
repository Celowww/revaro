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
      script.onload=()=>{
        if(window.motorSessions[id])resolve(window.motorSessions[id]);
        else{delete pending[id];reject(new Error('empty'))}
      };
      script.onerror=()=>{delete pending[id];reject(new Error('load'))};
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
  // Короткий чистый impulse response для акустики сцены (тоннель / гараж).
  function makeImpulse(ctx,duration,decay,toneHz){
    const len=Math.floor(ctx.sampleRate*duration);
    const buf=ctx.createBuffer(2,len,ctx.sampleRate);
    for(let c=0;c<2;c++){
      const d=buf.getChannelData(c);
      let lp=0;
      const a=Math.exp(-2*Math.PI*toneHz/ctx.sampleRate);
      for(let i=0;i<len;i++){
        const env=Math.pow(1-i/len,decay);
        const w=(Math.random()*2-1)*env;
        lp=a*lp+(1-a)*w;
        d[i]=lp;
      }
    }
    return buf;
  }
  const sceneMix={
    tunnel:{wet:.34,dry:.88,ir:'tunnel'},
    garage:{wet:.16,dry:.95,ir:'garage'},
    sunset:{wet:.05,dry:1,ir:'garage'},
    night:{wet:.08,dry:.98,ir:'garage'}
  };
  window.mountMotorLab=(root,models,initial)=>{
    const $=s=>root.querySelector(s);
    const decodedCache=new Map();
    let selected,engine,ctx,mix,frame,pressed=false,pointer=null,dead=false,scene='tunnel';
    let autoTimers=[];
    let rotors={rev:0,high:0,lift:0,pop:0};

    root.innerHTML=`
      <div class="motorCars" aria-label="Выбор автомобиля">${models.map(m=>`<button type="button" data-motor="${m.id}" aria-label="${m.label}"><img src="${m.photo.replace('/hd/','/detail/')}" alt="" loading="eager" decoding="async"><span>${profiles[m.id][4]}</span></button>`).join('')}</div>
      <div class="motorImage" data-scene="tunnel">
        <img alt="" decoding="async">
        <div class="motorAtmosphere" aria-hidden="true"></div>
        <div class="motorBadge"><h3></h3><span></span></div>
      </div>
      <div class="motorScenes" role="group" aria-label="Акустика и свет">
        <button type="button" data-scene="tunnel">Тоннель</button>
        <button type="button" data-scene="garage">Гараж</button>
        <button type="button" data-scene="sunset">Закат</button>
        <button type="button" data-scene="night">Ночь</button>
      </div>
      <div class="motorDash">
        <div class="motorRead"><span id="motorState" role="status">Готово к запуску</span><div><b id="motorLevel">0</b> об/мин</div></div>
        <div class="motorBar" aria-hidden="true">${'<i></i>'.repeat(44)}</div>
        <div class="motorScale" aria-hidden="true"></div>
      </div>
      <div class="motorKeys">
        <button id="ignition" type="button"><i aria-hidden="true"></i><span>Старт</span></button>
        <button id="throttle" type="button" aria-pressed="false"><i aria-hidden="true"></i><span>Газ</span></button>
        <button id="blip3" type="button">Перегазовка ×3</button>
      </div>
      <div class="motorLine">
        <span>Держи «Газ» или пробел · тап — короткая перегазовка</span>
        <label>Громкость<input aria-label="Громкость двигателя" type="range" min="0" max="100" value="65"></label>
      </div>
      <div class="motorInfo"></div>`;

    const gas=$('#throttle'),ignition=$('#ignition'),blip3=$('#blip3'),volume=$('input'),state=$('#motorState');
    const stageBox=$('.motorImage'),stageImg=$('.motorImage img');
    const bars=[...root.querySelectorAll('.motorBar i')];

    function clearAuto(){
      autoTimers.forEach(clearTimeout);
      autoTimers=[];
    }
    function display(n,mode){
      if(state.textContent!==mode)state.textContent=mode;
      $('#motorLevel').textContent=Math.round(n);
      const max=profiles[selected?.id]?.[2]||1;
      const ratio=Math.max(0,Math.min(1,n/max));
      bars.forEach((v,i)=>v.classList.toggle('on',i<ratio*bars.length));
      stageBox.style.setProperty('--level',ratio.toFixed(3));
    }
    function applySceneAcoustics(e,now){
      if(!e?.dryGain||!e?.wetGain)return;
      const cfg=sceneMix[scene]||sceneMix.tunnel;
      const t=now??ctx.currentTime;
      e.dryGain.gain.setTargetAtTime(cfg.dry,t,.09);
      e.wetGain.gain.setTargetAtTime(cfg.wet,t,.09);
      if(e.reverb&&e.irs&&e.activeIr!==cfg.ir){
        e.activeIr=cfg.ir;
        e.reverb.buffer=e.irs[cfg.ir];
      }
    }
    function ensureAudio(){
      if(!ctx){
        ctx=new (window.AudioContext||window.webkitAudioContext)();
        const comp=ctx.createDynamicsCompressor();
        comp.threshold.value=-11;
        comp.knee.value=18;
        comp.ratio.value=4.5;
        comp.attack.value=.006;
        comp.release.value=.14;
        mix=ctx.createGain();
        mix.gain.value=volume.value/100;
        comp.connect(mix).connect(ctx.destination);
        ensureAudio.out=comp;
        ensureAudio.irs={
          tunnel:makeImpulse(ctx,1.45,3.2,2900),
          garage:makeImpulse(ctx,.58,4.6,3400)
        };
      }
      return ctx;
    }
    function getDecoded(id,session){
      let cached=decodedCache.get(id);
      if(cached)return cached;
      const [delay,groups]=session;
      const dec=idx=>(groups[idx]||[]).filter(Boolean).map(b=>decode(ctx,b));
      cached={
        delay,
        cold:dec(0)[0]||null,
        idle:dec(1)[0]||null,
        rev:dec(2),
        high:dec(3),
        lift:dec(4),
        pops:dec(5)
      };
      decodedCache.set(id,cached);
      return cached;
    }
    function nextTake(arr,key){
      if(!arr?.length)return null;
      const idx=rotors[key]%arr.length;
      rotors[key]=idx+1;
      return arr[idx];
    }
    function playClip(e,buffer,t,gainVal,fadeIn=.016){
      if(!buffer)return null;
      const node=ctx.createBufferSource(),gain=ctx.createGain();
      node.buffer=buffer;
      node.connect(gain).connect(e.bus);
      gain.gain.setValueAtTime(0.0001,t);
      gain.gain.linearRampToValueAtTime(gainVal,t+fadeIn);
      node.start(t);
      return {node,gain,start:t,end:t+buffer.duration,buffer};
    }
    function fadeClip(v,t,dur=.07){
      if(!v||v.stopped)return;
      v.stopped=true;
      try{
        v.gain.gain.cancelScheduledValues(t);
        const cur=Math.max(0.0001,v.gain.gain.value);
        v.gain.gain.setValueAtTime(cur,t);
        v.gain.gain.exponentialRampToValueAtTime(0.0001,t+dur);
        v.node.stop(t+dur+.04);
      }catch{}
    }
    // Бесшовный цикл холостого хода с перекрытием 0.24с (без щелчков).
    function scheduleIdleLoop(e,startTime){
      const buf=e.bank.idle;
      if(!buf)return;
      const overlap=Math.min(.24,buf.duration*.28);
      const step=Math.max(.35,buf.duration-overlap);
      const node=ctx.createBufferSource(),g=ctx.createGain();
      node.buffer=buf;
      node.connect(g).connect(e.idleBus);
      g.gain.setValueAtTime(0.0001,startTime);
      g.gain.linearRampToValueAtTime(1,startTime+overlap);
      const fadeStart=startTime+step;
      g.gain.setValueAtTime(1,fadeStart);
      g.gain.linearRampToValueAtTime(0.0001,fadeStart+overlap);
      node.start(startTime);
      node.stop(fadeStart+overlap+.04);
      e.idleVoices.push(node);
      if(e.idleVoices.length>4)e.idleVoices.shift();
      e.nextIdleAt=fadeStart;
    }
    function triggerPop(e,t){
      if(!e.bank.pops?.length)return;
      const popBuf=nextTake(e.bank.pops,'pop');
      if(!popBuf)return;
      playClip(e,popBuf,t+.06,.48,.008);
    }
    function pedal(e,down,t){
      const [,idle,max]=profiles[selected.id],span=max-idle;
      const prevRatio=Math.max(0,Math.min(1,(e.rpm-idle)/span));
      fadeClip(e.main,t,down?.05:.085);
      e.down=down;
      e.heldSince=down?t:0;
      if(down){
        const clip=nextTake(e.bank.rev,'rev')||nextTake(e.bank.high,'high');
        e.main=playClip(e,clip,t,.92,.018);
        e.blip=Math.max(e.blip,t+.4);
      }else{
        const clip=nextTake(e.bank.lift,'lift');
        e.main=playClip(e,clip,t,.68,.025);
        if(prevRatio>.55)triggerPop(e,t);
      }
    }
    function tick(){
      const e=engine;
      if(!e)return;
      const t=ctx.currentTime,dt=Math.min(.1,t-e.last);
      e.last=t;

      // Держим бесшовный луп холостого хода заведённым.
      if(e.bank.idle&&t+0.35>=e.nextIdleAt){
        scheduleIdleLoop(e,Math.max(t,e.nextIdleAt));
      }

      const [,idle,max]=profiles[selected.id],span=max-idle;
      const down=pressed||t<e.blip;
      const starting=e.starting&&!down&&e.main&&t<e.main.end;

      if(starting){
        const elapsed=t-e.main.start-e.bank.delay;
        e.rpm=elapsed<0?240:idle+idle*1.32*Math.exp(-elapsed*1.55);
      }else{
        e.starting=false;
        e.rpm=Math.max(idle,e.rpm);
        if(down!==e.down)pedal(e,down,t);
        if(down){
          const rise=Math.min(.95,Math.max(.55,(e.main?.buffer?.duration||.85)*.62));
          e.rpm=Math.min(max,e.rpm+dt*span/rise);
          if(e.main&&t>=e.main.end-.14){
            const prev=e.main;
            const highClip=nextTake(e.bank.high,'high')||nextTake(e.bank.rev,'rev');
            e.main=playClip(e,highClip,t,.86,.04);
            fadeClip(prev,t,.12);
          }
        }else{
          e.rpm=Math.max(idle,(e.rpm-idle+span*.12)*Math.exp(-1.7*dt)+idle-span*.12);
        }
      }

      const ratio=Math.max(0,Math.min(1,(e.rpm-idle)/span));
      // Динамический фильтр: глубже на холостых, ярче на отсечке.
      const cutoff=down?3600+ratio*8400:2400+ratio*5800;
      e.filter.frequency.setTargetAtTime(cutoff,t,.04);

      const remaining=e.main?Math.max(0,e.main.end-t):0;
      if(starting&&remaining<.75&&!e.settling){
        fadeClip(e.main,t,.45);
        e.settling=true;
      }
      const idleTarget=down?.05:starting?.42*(1-Math.min(1,remaining/.8)):.42;
      e.idleBus.gain.setTargetAtTime(idleTarget,t,.065);

      // Подхватываем реальную амплитуду для живой отсечки на тахометре.
      const limiting=down&&e.rpm>=max-.5;
      let rpm=e.rpm;
      if(limiting){
        e.meter.getFloatTimeDomainData(e.wave);
        let p=0;
        for(const x of e.wave)p+=x*x;
        const energy=Math.sqrt(p/e.wave.length);
        rpm-=Math.max(0,1-energy*6.5)*span*.062;
      }
      const label=starting?'Запуск':limiting?'Отсечка':down?'Разгон':rpm>idle+120?'Сброс газа':'Холостой ход';
      display(rpm,label);
      frame=requestAnimationFrame(tick);
    }
    function release(){
      pressed=false;pointer=null;gas.setAttribute('aria-pressed','false');
    }
    function stop(){
      clearAuto();
      release();
      cancelAnimationFrame(frame);
      if(engine?.bus){
        const t=ctx.currentTime;
        engine.bus.gain.setTargetAtTime(0.0001,t,.02);
        engine.idleBus.gain.setTargetAtTime(0.0001,t,.02);
        fadeClip(engine.main,t,.08);
        engine.idleVoices.forEach(n=>{try{n.stop(t+.1)}catch{}});
      }
      engine=null;
      ignition.setAttribute('aria-pressed','false');
      ignition.querySelector('span').textContent='Старт';
      display(0,'Готово к запуску');
    }
    async function start(rev=false){
      if(dead)return;
      $('audio')?.pause();
      const id=selected.id;
      const current=engine={rpm:profiles[id][1],blip:0,idleVoices:[],nextIdleAt:0};
      ignition.setAttribute('aria-pressed','true');
      ignition.querySelector('span').textContent='Стоп';
      try{
        ensureAudio();
        display(0,'Загрузка…');
        const [session]=await Promise.all([loadSamples(id),ctx.resume()]);
        if(current!==engine)return;
        const bank=getDecoded(id,session);
        const bus=ctx.createGain(),idleBus=ctx.createGain(),filter=ctx.createBiquadFilter();
        const bass=ctx.createBiquadFilter(),meter=ctx.createAnalyser();
        const dryGain=ctx.createGain(),wetGain=ctx.createGain(),reverb=ctx.createConvolver();
        filter.type='lowpass';filter.frequency.value=3200;filter.Q.value=.65;
        bass.type='lowshelf';bass.frequency.value=125;bass.gain.value=3.2;
        meter.fftSize=1024;
        bus.gain.value=.92;
        idleBus.gain.value=.0001;
        idleBus.connect(bus);
        bus.connect(bass).connect(filter).connect(meter);
        meter.connect(dryGain).connect(ensureAudio.out);
        meter.connect(reverb).connect(wetGain).connect(ensureAudio.out);
        reverb.buffer=ensureAudio.irs.tunnel;

        const now=ctx.currentTime;
        Object.assign(current,{
          bus,idleBus,filter,meter,dryGain,wetGain,reverb,
          irs:ensureAudio.irs,activeIr:'tunnel',
          wave:new Float32Array(1024),bank,last:now,
          down:false,starting:!rev,settling:false,main:null,nextIdleAt:now
        });
        applySceneAcoustics(current,now);
        if(bank.idle)scheduleIdleLoop(current,now);
        if(rev||current.blip||pressed){
          current.starting=false;
          current.blip=now+.44;
        }else if(bank.cold){
          current.main=playClip(current,bank.cold,now,.88,.025);
        }
        tick();
      }catch{
        if(current===engine){stop();state.textContent='Не удалось включить звук'}
      }
    }
    function press(){
      if(pressed)return;
      clearAuto();
      pressed=true;gas.setAttribute('aria-pressed','true');
      if(!engine)return start(true);
      if(!engine.bank){engine.blip=1;return}
      engine.starting=false;
      pedal(engine,true,ctx.currentTime);
    }
    async function runTripleBlip(){
      clearAuto();
      if(!engine)await start(true);
      const wait=()=>{
        if(!engine||dead)return;
        if(!engine.bank){autoTimers.push(setTimeout(wait,60));return}
        const hits=[[0,280],[540,340],[1140,680]];
        hits.forEach(([startMs,holdMs])=>{
          autoTimers.push(setTimeout(()=>{
            if(!engine||dead)return;
            engine.starting=false;
            pressed=true;gas.setAttribute('aria-pressed','true');
            pedal(engine,true,ctx.currentTime);
          },startMs));
          autoTimers.push(setTimeout(()=>{
            if(!engine||dead)return;
            pressed=false;gas.setAttribute('aria-pressed','false');
          },startMs+holdMs));
        });
      };
      wait();
    }
    function light(){
      stageBox.dataset.scene=scene;
      root.querySelectorAll('[data-scene]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.scene===scene)));
      if(engine)applySceneAcoustics(engine);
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
      light();
      loadSamples(selected.id).catch(()=>{});
      $('.motorBadge h3').textContent=label;
      $('.motorBadge span').textContent=spec[3]+(spec[5]?' · '+spec[5]:'');
      $('.motorScale').innerHTML=Array.from({length:6},(_,i)=>'<span>'+Math.round(spec[2]*i/5)+'</span>').join('');
      $('.motorInfo').innerHTML=`<details><summary>Полная запись и источник</summary>
        <audio controls preload="none" aria-label="${label}" src="assets/audio/${selected.id}.ogg"></audio>
        Оригинальная запись · обороты смоделированы. ${selected.id==='f90'?'Запуск и газ — M5 с Akrapovič. ':''}
        <a href="${url}" rel="noopener" target="_blank">${by} · Wikimedia Commons</a> · <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">CC BY 3.0</a></details>`;
      const player=$('audio');
      if(player){
        player.onplay=stop;player.volume=volume.value/100;
        $('details').ontoggle=()=>{if(!$('details').open)player.pause()};
      }
      display(0,'Готово к запуску');
    }

    root.closest('dialog').querySelector('header small').textContent='REVARO  /  ЗВУК МОТОРА';
    root.querySelectorAll('[data-motor]').forEach(b=>b.onclick=()=>choose(b.dataset.motor));
    ignition.onclick=()=>engine?stop():start();
    blip3.onclick=runTripleBlip;
    volume.oninput=()=>{
      if(mix&&ctx)mix.gain.setTargetAtTime(volume.value/100,ctx.currentTime,.02);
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
