'use strict';
const videoActions={supply:'Клипы для плана',reslot:'Обновление загрузки',search:'Повторный поиск',slots:'Загрузка клипов',revise:'Правки',draft:'Черновик',finish:'Финал',accept:'Решение по проверке',renew:'Обновление доступа'};
const videoStages={files:'Изучаем клипы',planning:'Агент и Режиссёр готовят план',checking:'Режиссёр проверяет исходники',rendering:'Mac собирает видео',inspection:'Режиссёр смотрит монтаж',sending:'Загружаем MP4'};
const clockTime=t=>new Date(t).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'medium'});
const blobs=new Set();
function clearVideos(){

  for(const url of blobs)URL.revokeObjectURL(url);
  blobs.clear();
}
let usageTimer;
function remaining(ms){
  if(ms<=0)return 'Ждём новый замер';
  const m=Math.ceil(ms/60000),d=Math.floor(m/1440),h=Math.floor(m%1440/60);
  return 'Через '+[d&&d+' д',h&&h+' ч',!d&&m%60&&m%60+' мин'].filter(Boolean).join(' ');
}
function usage(){
  const box=details('Лимиты и работа Mac');
  const panel=el(box,'div');
  const draw=()=>{
    panel.replaceChildren();
    const u=data.usage;
    el(panel,'p',u?'Остаток на '+clockTime(u.at)+' · опрос раз в минуту':'Нет замера с Mac');
    if(u&&Date.now()-u.at>180000)el(panel,'p','Данные устарели. Проверь, что Mac в сети и не спит.','down');
    const cards=el(panel,'div',null,'quota-grid');
    for(const [title,service,theme] of [
      ['Codex Main','OpenAI','mint'],
      ['Codex Резерв','OpenAI','violet'],
      ['Gemini · Работа','Gemini для Mac','work'],
      ['Gemini','Antigravity','blue'],
      ['Claude / GPT','Antigravity','amber']
    ]){
      const name=service==='Antigravity'?'Antigravity · '+title:title;
      const card=el(cards,'section',null,'quota-card '+theme);
      el(card,'small',service==='Antigravity'?'Antigravity · Резерв':service);
      el(card,'h3',title);
      const problem=u?.status?.[name]||u?.status?.[service];
      if(problem){
        el(card,'p',problem,'down');
        const prev=theme==='work'&&u.previousWork;
        if(prev&&Date.now()-prev.at<86400000){
          el(card,'p','Последний замер · '+date(prev.at));
          el(card,'p','5 часов · '+format(prev.values[300])+'%');
          el(card,'p','Неделя · '+format(prev.values[10080])+'%');
          el(card,'p','Сейчас данные не обновляются.');
        }
        continue;
      }
      for(const win of [300,10080]){
        const row=el(card,'div',null,'quota');
        el(row,'b',win===300?'5 часов':'Неделя');
        const record=u?.rows.find(r=>r[0]===name&&r[1]===win);
        if(!record){el(row,'span','Нет данных');continue}
        const [,,raw,reset]=record;
        const left=service==='OpenAI'?raw:Math.round(raw);
        if(reset==null||reset>Date.now()){
          el(row,'strong',format(left)+'%',left<=15?'down':'');
          const meter=el(row,'progress');meter.max=100;meter.value=left;
        }else el(row,'span','—');
        if(reset==null){el(row,'p','Время сброса не указано');continue}
        el(row,'p',remaining(reset-Date.now()),'countdown');
        el(row,'p',date(reset));
      }
    }
  };
  draw();
  const api=el(box,'div',null,'quota-card api');
  el(api,'small','Google AI Studio');
  el(api,'h3','Gemini API');
  el(api,'p','Отдельная квота для агента Gemini и Режиссёра. Остаток доступен в проекте Google.');
  const link=el(api,'a','Открыть лимиты ↗');
  link.href='https://aistudio.google.com/usage?tab=rate-limit';link.target='_blank';link.rel='noreferrer';
  el(box,'p','Задания выполняются по одному, до 30 запусков в час. Проверка очереди каждые 30 секунд. Mac должен быть в сети и не спать.');
  el(box,'p','Codex и Antigravity запускаются через командную строку. История заданий остаётся здесь.');
  let loading=false, failed=false;
  const tick=async()=>{
    if(!box.open||!box.isConnected||document.hidden||loading)return;
    loading=true;
    try{
      const latest=await request('storage/v1/object/authenticated/revaro-owner/dashboard.json?t='+Date.now());
      if(!box.isConnected||!data)return;
      if(!latest.usage)throw Error();
      if(latest.usage.at>=(data.usage?.at||0))data.usage=latest.usage;
      failed=false;
    }catch{failed=true}
    finally{loading=false}
    if(!box.isConnected||!data)return;
    draw();
    if(failed)el(panel,'p','Не удалось обновить лимиты. Повтор через 30 секунд.','down');
  };
  box.ontoggle=tick;
  usageTimer=setInterval(tick,30000);
  document.onvisibilitychange=tick;
}
function mediaURL(path){
  if(!/^\/object\/(upload\/)?sign\/revaro-cuts\/[a-f0-9-]{36}\/\d+\.mp4\?token=[A-Za-z0-9_.-]+$/.test(path))throw Error();
  return base+'storage/v1'+path;
}
function cutCard(card,job,id,result,poll,advanced){
  const cut=result.cut, media=result.media;
  const message=el(card,'p');
  let busy=false;
  async function enqueue(kind,text,extra={}){
    if(busy||!text.trim()||!token)return;
    busy=true;
    const note=JSON.stringify({kind,text,agent:job.agent,model:job.model,effort:job.effort,parent:id,...extra});
    try{
      await request('rest/v1/revaro_feedback','POST',{item:'job:'+crypto.randomUUID(),note,updated:new Date().toISOString()});
      for(const field of card.querySelectorAll('input,textarea'))field.value='';
      for(const control of card.querySelectorAll('button'))control.disabled=true;
      message.textContent='Отправлено. Новый этап появится вверху истории.';
      await poll();
    }catch{message.textContent='Не удалось подтвердить отправку. Проверь историю.';busy=false}
  }
  const valid=media?.until*1000>Date.now();
  if(cut.step==='missing'&&!advanced){
    const link=el(card,'a','Открыть Google Flow ↗','flow-link');
    link.href='https://flow.google.com/';link.target='_blank';link.rel='noreferrer';
    el(card,'p','Можно создать первый кадр в Nano Banana и оживить его в Veo или сразу использовать видеопромпт. Скачай MP4 в 1080p. Для каждой сцены нужен один клип до 45 МБ.');
    const fields=[];
    for(const scene of cut.missing){
      const section=el(card,'section',null,'scene-supply');
      el(section,'small','Сцена '+(scene.index+1));
      el(section,'h3',scene.action);
      for(const [name,value] of [['Nano Banana',scene.image],['Veo',scene.video]]){
        const prompt=el(section,'details');el(prompt,'summary',name);
        const text=el(prompt,'p',value);
        const copy=button(prompt,'Скопировать',async()=>{
          try{await navigator.clipboard.writeText(text.textContent);copy.textContent='Скопировано'}
          catch{copy.textContent='Выдели текст вручную'}
        });
      }
      if(valid){
        const field=el(el(section,'label','Клип для сцены '+(scene.index+1)),'input');
        field.type='file';field.accept='video/mp4,video/quicktime';
        fields.push(field);
      }
    }
    const again=button(card,'Обновить ссылки для загрузки',()=>enqueue('reslot','Обновить загрузку клипов'));
    button(card,'Повторить поиск',()=>enqueue('search','Повторить поиск недостающих кадров'));
    if(valid){
      const send=button(card,'Загрузить и продолжить монтаж',async()=>{
        const files=fields.map(f=>f.files[0]);
        if(files.some(f=>!f||f.size>45000000)){message.textContent='Выбери файл до 45 МБ для каждой сцены.';return}
        send.disabled=true;
        try{
          for(const [i,file] of files.entries()){
            message.textContent='Загружаем '+(i+1)+' из '+files.length+'. Не закрывай страницу.';
            const r=await fetch(mediaURL(media.paths[i]),{method:'PUT',body:file,headers:{'Content-Type':file.type||'video/mp4',apikey},credentials:'omit',redirect:'error'});
            if(!r.ok)throw Error();
          }
          await enqueue('supply','Клипы загружены. Продолжить монтаж.');
        }catch{message.textContent='Не удалось загрузить. Обнови ссылки и выбери файлы заново.';again.focus()}
        finally{send.disabled=false}
      });
      send.className='primary';
    }else el(card,'p','Срок загрузки истёк. Обнови ссылки, чтобы выбрать клипы.');
  }
  if(cut.step==='slots'){
    if(advanced)return;
    if(!valid){button(card,'Запросить новую загрузку',()=>enqueue('slots',job.text));return}
    const input=el(card,'input');input.type='file';input.multiple=true;input.accept='video/mp4,video/quicktime';
    const send=button(card,'Загрузить и составить план',async()=>{
      const list=[...input.files];
      if(!list.length||list.length>4||list.some(f=>f.size>45000000)){
        message.textContent='Выбери 1–4 файла, до 45 МБ каждый.';return;
      }
      send.disabled=true;
      try{
        for(let i=0;i<list.length;i++){
          message.textContent='Загрузка '+(i+1)+' из '+list.length+' · оставь страницу открытой';
          const r=await fetch(mediaURL(media.paths[i]),{method:'PUT',body:list[i],headers:{'Content-Type':list[i].type||'video/mp4',apikey},credentials:'omit',redirect:'error'});
          if(!r.ok)throw Error();
        }
        await enqueue('board',job.text,{pack:'phone',count:list.length});
      }catch{message.textContent='Загрузка прервалась. Создай новую загрузку и проверь формат клипов.'}
      finally{send.disabled=false}
    });
    return;
  }
  if(cut.parts){
    if(!valid)button(card,'Обновить доступ к MP4',()=>enqueue('renew','Запросить доступ к видео'));
    else{
      const open=button(card,'Смотреть '+(cut.file==='master'?'финал':'черновик'),async()=>{
        open.disabled=true;
        try{
          const chunks=[];
          for(const path of media.paths){
            const r=await fetch(mediaURL(path),{cache:'no-store',credentials:'omit',redirect:'error'});
            if(!r.ok||!card.isConnected)throw Error();
            chunks.push(await r.blob());
          }
          if(!card.isConnected)return;
          const url=URL.createObjectURL(new Blob(chunks,{type:'video/mp4'}));blobs.add(url);
          const player=document.createElement('video');player.controls=true;player.playsInline=true;player.src=url;
          open.replaceWith(player);
          const save=document.createElement('a');save.download='REVARO-'+cut.root.slice(0,8)+'-'+cut.file+'.mp4';
          save.textContent='Скачать MP4 ↓';save.href=url;save.className='download';player.after(save);
        }catch{message.textContent='Не удалось открыть файл. Обнови доступ.';open.disabled=false;
          button(card,'Обновить доступ',()=>enqueue('renew','Запросить доступ к видео'))}
      });
    }
  }
  if(advanced||!['board','draft','issues','missing'].includes(cut.step))return;
  const box=el(card,'div',null,'decision');
  if(cut.step==='board')button(box,'Согласовать и собрать черновик',()=>enqueue('draft','Раскадровка согласована'));
  if(cut.step==='draft')button(box,'Утвердить и собрать финал',()=>enqueue('finish','Черновик утверждён'));
  const field=el(el(box,'label','Правки к этой версии'),'textarea');
  field.maxLength=550;field.placeholder='Что изменить и на какой секунде?';
  button(box,'Вернуть на доработку',()=>field.value.trim()?enqueue('revise',field.value.trim()):field.focus());
  if(cut.step==='issues'){
    const reason=el(el(box,'label','Если все замечания ошибочны, объясни почему'),'textarea');
    reason.maxLength=500;
    button(box,'Подтвердить ложные срабатывания',()=>reason.value.trim().length>=8?enqueue('accept',reason.value.trim()):reason.focus());
  }
}
