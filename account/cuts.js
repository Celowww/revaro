'use strict';
const videoActions={slots:'Загрузка клипов',revise:'Правки',draft:'Черновик',finish:'Финал',accept:'Решение по проверке',renew:'Обновление доступа'};
const videoStages={files:'Изучаем клипы',planning:'Агент и Режиссёр готовят план',checking:'Режиссёр проверяет исходники',rendering:'Mac собирает видео',inspection:'Режиссёр смотрит монтаж',sending:'Загружаем MP4'};
const clockTime=t=>new Date(t).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'medium'});
const blobs=new Set();
function clearVideos(){
  for(const url of blobs)URL.revokeObjectURL(url);
  blobs.clear();
}
function usage(){
  const box=details('Лимиты и работа Mac');
  el(box,'p','Запуск каждые 30 секунд, по одному заданию. До 30 запусков в час. Mac должен быть в сети и не спать. Длинные проверки могут занять несколько минут.');
  el(box,'p','Codex и Antigravity запускаются через командную строку. История этих заданий находится здесь. Gemini работает через API.');
  if(data.usage){
    el(box,'small','Осталось · '+date(data.usage.at));
    for(const [name,mins,left,reset] of data.usage.rows){
      const row=el(box,'div',null,'quota');
      el(row,'b',name+' · '+(mins===10080?'неделя':mins===300?'5 часов':mins+' мин'));
      el(row,'strong',left+'%',left<=15?'down':'up');
      const meter=el(row,'progress');meter.max=100;meter.value=left;
      el(row,'p','Обновление лимита · '+date(reset));
    }
  }
  el(box,'p','Квота Gemini API учитывается отдельно. Открой проект ключа в Google AI Studio.');
  const link=el(box,'a','Посмотреть лимиты Gemini API ↗');
  link.href='https://aistudio.google.com/usage?tab=rate-limit';link.target='_blank';link.rel='noreferrer';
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
    const note=JSON.stringify({kind,text,agent:job.agent,parent:id,...extra});
    try{
      await request('rest/v1/revaro_feedback','POST',{item:'job:'+crypto.randomUUID(),note,updated:new Date().toISOString()});
      for(const field of card.querySelectorAll('input,textarea'))field.value='';
      for(const control of card.querySelectorAll('button'))control.disabled=true;
      message.textContent='Отправлено. Новый этап появится вверху истории.';
      await poll();
    }catch{message.textContent='Не удалось подтвердить отправку. Проверь историю.';busy=false}
  }
  const valid=media?.until*1000>Date.now();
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
  if(advanced||!['board','draft','issues'].includes(cut.step))return;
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
