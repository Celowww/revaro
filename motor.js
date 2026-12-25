(()=>{
  // Реальные стерео-записи 48 кГц Opus, нормализованные к единой громкости -15 LUFS.
  // start / rev / peak — реальные непрерывные таймкоды (секунды) без искусственных склеек.
  const tracks={
    f90: {cyl:'V8 · 4.4 битурбо',short:'M5 F90',dur:37.8,start:[0.0,8.0],rev:[13.0,20.5],peak:[19.0,26.5]},
    e63: {cyl:'V8 · 4.0 битурбо',short:'AMG E63 S',dur:59.8,start:[0.2,8.2],rev:[26.5,34.0],peak:[13.5,21.0]},
    c63: {cyl:'V8 · Black Series',short:'AMG C63 S',dur:60.0,start:[0.2,8.2],rev:[41.0,48.5],peak:[13.2,20.7]},
    rs7: {cyl:'V8 · 4.0 битурбо',short:'Audi RS 7',dur:60.0,start:[1.5,9.5],rev:[46.0,53.5],peak:[52.2,59.7]},
    rs4: {cyl:'V8 · Milltek',short:'Audi RS 4',dur:58.0,start:[0.0,8.0],rev:[19.0,26.5],peak:[33.2,40.8]},
    991: {cyl:'Оппозитная 6',short:'911 / 991',dur:50.2,start:[2.2,10.2],rev:[32.0,39.5],peak:[8.0,15.5]},
    992: {cyl:'Оппозитная 6',short:'911 / 992',dur:47.5,start:[0.8,8.8],rev:[33.8,41.3],peak:[39.8,47.3]},
    458: {cyl:'V8 · Fi Exhaust',short:'458 Italia',dur:79.5,start:[0.0,8.0],rev:[9.5,17.0],peak:[15.5,23.0]},
    812: {cyl:'V12 · 6.5 атмо',short:'812 Superfast',dur:65.0,start:[0.0,8.0],rev:[8.8,16.3],peak:[14.8,22.3]},
    gtr: {cyl:'V6 · Fi Exhaust',short:'GT-R R35',dur:58.0,start:[0.0,8.0],rev:[45.2,52.8],peak:[39.2,46.8]}
  };

  function makeImpulse(ctx,duration,decay,toneHz){
    const len=Math.floor(ctx.sampleRate*duration);
    const buf=ctx.createBuffer(2,len,ctx.sampleRate);
    for(let c=0;c<2;c++){
      const d=buf.getChannelData(c);
      let lp=0;
      const a=Math.exp(-2*Math.PI*toneHz/ctx.sampleRate);
      for(let i=0;i<len;i++){
        const w=(Math.random()*2-1)*Math.pow(1-i/len,decay);
        lp=a*lp+(1-a)*w;
        d[i]=lp;
      }
    }
    return buf;
  }

  function fmt(sec){
    const s=Math.max(0,Math.floor(sec||0));
    return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
  }

  const BARS=32;
  const labels={start:'Холодный запуск',rev:'Перегазовка',peak:'В отсечку',full:'Вся запись'};

  window.mountMotorLab=(root,models,initial)=>{
    const $=s=>root.querySelector(s);
    const $$=s=>[...root.querySelectorAll(s)];

    let selected=null,activeMode='start',segEnd=null,scene='tunnel';
    let ctx=null,srcNode=null,analyser=null,dryGain=null,wetGain=null,masterGain=null,reverb=null;
    let raf=0,dead=false,freq=null;

    root.innerHTML=`
      <div class="motorCars motorCarsGrid" aria-label="Выбор автомобиля">${models.map(m=>{
        const t=tracks[m.id]||{short:m.label};
        return `<button type="button" data-motor="${m.id}" aria-label="${m.label}"><img src="${m.photo.replace('/hd/','/detail/')}" alt="" loading="eager" decoding="async"><span>${t.short}</span></button>`;
      }).join('')}</div>
      <div class="motorImage" data-scene="tunnel">
        <img alt="" decoding="async">
        <div class="motorAtmosphere" aria-hidden="true"></div>
        <div class="motorBadge"><h3></h3><span></span></div>
        <b class="motorSpecPill" aria-hidden="true">48 кГц · Стерео · −15 LUFS</b>
      </div>
      <div class="motorMeterWrap">
        <div class="motorRead"><span id="motorState" role="status">Готово · выбери режим</span><div class="motorTime"><b id="motorCur">0:00</b> / <span id="motorDur">0:00</span></div></div>
        <div class="motorSpectrum" aria-hidden="true">${'<i></i>'.repeat(BARS)}</div>
        <div class="motorSeek" role="slider" tabindex="0" aria-label="Перемотка записи" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
          <div class="motorSeekZones" aria-hidden="true"></div>
          <div class="motorSeekFill"></div>
          <div class="motorSeekThumb"></div>
        </div>
      </div>
      <div class="motorKeys motorKeys4" role="group" aria-label="Фрагменты записи">
        <button type="button" data-mode="start"><span>Холодный запуск</span></button>
        <button type="button" data-mode="rev"><span>Перегазовка</span></button>
        <button type="button" data-mode="peak"><span>В отсечку</span></button>
        <button type="button" data-mode="full"><span>Вся запись</span></button>
      </div>
      <div class="motorBottomBar">
        <button type="button" id="motorPlayToggle" aria-pressed="false"><span>▶ Слушать</span></button>
        <div class="motorScenes" role="group" aria-label="Акустика и свет">
          <button type="button" data-scene="tunnel">Тоннель</button>
          <button type="button" data-scene="sunset">Улица</button>
          <button type="button" data-scene="night">Ночь</button>
        </div>
        <label class="motorVol">Громкость<input id="motorVol" aria-label="Громкость" type="range" min="0" max="100" value="75"></label>
      </div>
      <div class="motorInfo"></div>
      <audio id="motorAudio" preload="metadata" crossorigin="anonymous"></audio>`;

    const audio=$('#motorAudio'),stageBox=$('.motorImage'),stageImg=$('.motorImage img');
    const stateEl=$('#motorState'),curEl=$('#motorCur'),durEl=$('#motorDur');
    const playBtn=$('#motorPlayToggle'),volInput=$('#motorVol');
    const seekBox=$('.motorSeek'),seekFill=$('.motorSeekFill'),seekThumb=$('.motorSeekThumb'),zonesBox=$('.motorSeekZones');
    const bars=$$('.motorSpectrum i');

    function ensureGraph(){
      if(ctx)return;
      ctx=new (window.AudioContext||window.webkitAudioContext)();
      srcNode=ctx.createMediaElementSource(audio);
      analyser=ctx.createAnalyser();
      analyser.fftSize=128;
      analyser.smoothingTimeConstant=.72;
      freq=new Uint8Array(analyser.frequencyBinCount);
      dryGain=ctx.createGain();
      wetGain=ctx.createGain();
      reverb=ctx.createConvolver();
      reverb.buffer=makeImpulse(ctx,1.45,3.2,3000);
      masterGain=ctx.createGain();
      masterGain.gain.value=volInput.value/100;
      srcNode.connect(analyser);
      analyser.connect(dryGain).connect(masterGain);
      analyser.connect(reverb).connect(wetGain).connect(masterGain);
      masterGain.connect(ctx.destination);
      applyScene();
    }

    function applyScene(){
      stageBox.dataset.scene=scene;
      $$('[data-scene]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.scene===scene)));
      if(!dryGain||!wetGain||!ctx)return;
      const now=ctx.currentTime;
      const wet=scene==='tunnel'?.30:scene==='night'?.10:.0;
      const dry=scene==='tunnel'?.92:1;
      dryGain.gain.setTargetAtTime(dry,now,.08);
      wetGain.gain.setTargetAtTime(wet,now,.08);
    }

    function setBarsIdle(){
      bars.forEach(b=>{b.style.transform='scaleY(0.08)';b.classList.remove('hot')});
      stageBox.style.setProperty('--level','0');
    }

    function getDur(){
      return (audio.duration&&Number.isFinite(audio.duration))?audio.duration:(tracks[selected?.id]?.dur||1);
    }

    function updateProgress(){
      const dur=getDur();
      const cur=audio.currentTime||0;
      const pct=Math.max(0,Math.min(100,(cur/dur)*100));
      seekFill.style.width=pct+'%';
      seekThumb.style.left=pct+'%';
      seekBox.setAttribute('aria-valuenow',String(Math.round(pct)));
      curEl.textContent=fmt(cur);
      durEl.textContent=fmt(dur);
    }

    function tick(){
      if(dead)return;
      updateProgress();
      if(segEnd!==null&&!audio.paused&&audio.currentTime>=segEnd){
        if(masterGain&&ctx){
          masterGain.gain.setTargetAtTime(0.0001,ctx.currentTime,.04);
          setTimeout(()=>{
            if(audio.currentTime>=segEnd-0.15){
              audio.pause();
              masterGain.gain.setTargetAtTime(volInput.value/100,ctx.currentTime,.02);
            }
          },90);
        }else{
          audio.pause();
        }
        segEnd=null;
        stateEl.textContent='Готово · выбери режим';
      }
      if(analyser&&freq&&!audio.paused){
        analyser.getByteFrequencyData(freq);
        let energy=0;
        for(let i=0;i<BARS;i++){
          const bin=Math.min(freq.length-1,Math.floor(i*(freq.length*0.68)/BARS));
          const v=freq[bin]/255;
          energy+=v;
          bars[i].style.transform=`scaleY(${Math.max(0.08,v).toFixed(3)})`;
          bars[i].classList.toggle('hot',v>.72);
        }
        stageBox.style.setProperty('--level',Math.min(1,(energy/BARS)*1.9).toFixed(3));
      }
      if(!audio.paused)raf=requestAnimationFrame(tick);
      else setBarsIdle();
    }

    function syncPlayBtn(){
      const playing=!audio.paused;
      playBtn.setAttribute('aria-pressed',String(playing));
      playBtn.querySelector('span').textContent=playing?'⏸ Пауза':'▶ Слушать';
      $$('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===activeMode&&playing)));
    }

    async function playSegment(mode){
      if(dead||!selected)return;
      const t=tracks[selected.id];
      activeMode=mode;
      try{
        ensureGraph();
        if(ctx.state==='suspended')await ctx.resume();
        masterGain.gain.cancelScheduledValues(ctx.currentTime);
        masterGain.gain.setValueAtTime(0.0001,ctx.currentTime);
        const startAt=mode==='full'?0:t[mode][0];
        segEnd=mode==='full'?null:t[mode][1];
        if(audio.readyState>=1){
          audio.currentTime=startAt;
        }else{
          await new Promise(res=>{
            const done=()=>{audio.removeEventListener('loadedmetadata',done);audio.currentTime=startAt;res()};
            audio.addEventListener('loadedmetadata',done);
            audio.load();
          });
        }
        await audio.play();
        masterGain.gain.linearRampToValueAtTime(volInput.value/100,ctx.currentTime+.06);
        stateEl.textContent='Играет: '+labels[mode];
        cancelAnimationFrame(raf);
        syncPlayBtn();
        tick();
      }catch{
        stateEl.textContent='Не удалось запустить аудио';
        syncPlayBtn();
      }
    }

    function stopAudio(){
      cancelAnimationFrame(raf);
      segEnd=null;
      audio.pause();
      setBarsIdle();
      syncPlayBtn();
    }

    function renderZones(t){
      const dur=t.dur||1;
      const mark=(key,cls,title)=>{
        const [a,b]=t[key];
        const l=(a/dur)*100,w=Math.max(4,((b-a)/dur)*100);
        return `<i class="${cls}" style="left:${l.toFixed(1)}%;width:${w.toFixed(1)}%" title="${title}"></i>`;
      };
      zonesBox.innerHTML=mark('start','z-start','Холодный запуск')+mark('rev','z-rev','Перегазовка')+mark('peak','z-peak','В отсечку');
    }

    function choose(id){
      stopAudio();
      selected=models.find(m=>m.id===id)||models[0];
      const t=tracks[selected.id]||tracks.f90;
      $$('[data-motor]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.motor===selected.id)));
      stageImg.src=selected.photo;
      stageImg.alt=selected.label;
      $('.motorBadge h3').textContent=selected.label;
      $('.motorBadge span').textContent=t.cyl;
      audio.src=`assets/audio/${selected.id}.ogg?v=norm1`;
      audio.load();
      activeMode='start';
      renderZones(t);
      durEl.textContent=fmt(t.dur);
      curEl.textContent='0:00';
      seekFill.style.width='0%';
      seekThumb.style.left='0%';
      stateEl.textContent='Готово · жми «Холодный запуск» или «Перегазовка»';
      $('.motorInfo').innerHTML=`Настоящая стерео-запись · громкость выровнена · <a href="${selected.url}" rel="noopener" target="_blank">${selected.by} · Wikimedia Commons</a> · <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">CC BY 3.0</a>`;
      applyScene();
      setBarsIdle();
      syncPlayBtn();
    }

    audio.addEventListener('ended',()=>{segEnd=null;stateEl.textContent='Готово · выбери режим';syncPlayBtn();setBarsIdle()});
    audio.addEventListener('pause',()=>{cancelAnimationFrame(raf);syncPlayBtn()});
    audio.addEventListener('play',()=>{cancelAnimationFrame(raf);syncPlayBtn();tick()});
    audio.addEventListener('loadedmetadata',updateProgress);

    $$('[data-motor]').forEach(b=>b.onclick=()=>choose(b.dataset.motor));
    $$('[data-mode]').forEach(b=>b.onclick=()=>playSegment(b.dataset.mode));
    $$('[data-scene]').forEach(b=>b.onclick=()=>{scene=b.dataset.scene;applyScene()});

    playBtn.onclick=()=>{
      if(!audio.paused)stopAudio();
      else playSegment(activeMode);
    };
    volInput.oninput=()=>{
      const v=volInput.value/100;
      audio.volume=1;
      if(masterGain&&ctx)masterGain.gain.setTargetAtTime(v,ctx.currentTime,.02);
    };

    let seeking=false;
    function seekAt(clientX){
      const rect=seekBox.getBoundingClientRect();
      const dur=getDur();
      if(!dur||!rect.width)return;
      const pct=Math.max(0,Math.min(1,(clientX-rect.left)/rect.width));
      segEnd=null;
      activeMode='full';
      audio.currentTime=pct*dur;
      updateProgress();
    }
    seekBox.onpointerdown=e=>{seeking=true;seekBox.setPointerCapture(e.pointerId);seekAt(e.clientX)};
    seekBox.onpointermove=e=>{if(seeking)seekAt(e.clientX)};
    seekBox.onpointerup=seekBox.onpointercancel=()=>{seeking=false};
    seekBox.onkeydown=e=>{
      const dur=getDur();
      if(e.key==='ArrowRight'){e.preventDefault();segEnd=null;audio.currentTime=Math.min(dur,audio.currentTime+3);updateProgress()}
      if(e.key==='ArrowLeft'){e.preventDefault();segEnd=null;audio.currentTime=Math.max(0,audio.currentTime-3);updateProgress()}
    };

    function onKey(e){
      if(!root.closest('dialog')?.open||e.altKey||e.ctrlKey||e.metaKey)return;
      if(e.code==='Space'&&!e.target.closest('button,input,a')){
        e.preventDefault();
        playBtn.click();
      }
    }
    function onVis(){if(document.hidden)stopAudio()}
    document.addEventListener('keydown',onKey);
    document.addEventListener('visibilitychange',onVis);
    window.addEventListener('pagehide',stopAudio);

    root.closest('dialog').querySelector('header small').textContent='REVARO  /  ЗВУК МОТОРА · 10 АВТО';
    choose(initial);

    return ()=>{
      dead=true;
      stopAudio();
      ctx?.close().catch(()=>{});
      document.removeEventListener('keydown',onKey);
      document.removeEventListener('visibilitychange',onVis);
      window.removeEventListener('pagehide',stopAudio);
    };
  };
})();
