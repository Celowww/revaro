'use strict';
const agents={codex:'Codex Main',codex_reserve:'Codex Резерв',gemini:'Gemini · Резервная',antigravity:'Antigravity · Работа'};
const kinds={board:'Сделать ролик',brief:'Текст или идея',analytics:'Разбор статистики',story:'Черновик сценария',review:'Разбор проверки Режиссёра'};
const stages={queued:'В очереди',started:'Mac принял задание',working:'Агент готовит ответ',done:'Готово',error:'Ошибка'};
let jobTimer;
const effortNames={low:'Низкое',medium:'Среднее',high:'Высокое',xhigh:'Очень высокое',max:'Максимальное',ultra:'Ультра'};
function modelName(id){
  return id.replace(/^claude-(opus|sonnet)-5-5$/,(_,n)=>'Claude '+n[0].toUpperCase()+n.slice(1)+' 5.5')
    .replace(/^gemini-4-/,'Gemini ').replace(/^gemini-/,'Gemini ').replace(/^gpt-/,'GPT-').replace(/-(?=[a-z])/g,' ').replace(/\b[a-z]/g,c=>c.toUpperCase());
}
function jobs(){
  usage();
  const form=el(content,'article');
  function choose(title,options){
    const select=el(el(form,'label',title),'select');
    for(const [id,name] of Object.entries(options))el(select,'option',name).value=id;
    return select;
  }
  const who=choose('Исполнитель',agents);
  for(const opt of who.options){
    if(opt.value.startsWith('codex')&&!Object.keys(data.models?.[opt.value]||{}).length){
      opt.disabled=true;
      opt.textContent+=' · нужен вход на Mac';
    }
  }
  if(who.selectedOptions[0]?.disabled)who.selectedIndex=[...who.options].findIndex(o=>!o.disabled);
  const model=choose('Модель',{});
  const effort=choose('Усилие',{});
  const summary=el(form,'p',null,'selection');
  const explain=()=>{summary.textContent=model.value?agents[who.value]+' · '+modelName(model.value)+' · '+effortNames[effort.value]:'Нет списка моделей. Обнови кабинет.'};
  model.onchange=()=>{
    effort.replaceChildren();
    for(const id of data.models?.[who.value]?.[model.value]||[])el(effort,'option',effortNames[id]+' · '+id).value=id;
    if([...effort.options].some(o=>o.value==='medium'))effort.value='medium';
    explain();
  };
  who.onchange=()=>{
    model.replaceChildren();
    for(const id of Object.keys(data.models?.[who.value]||{})){
      if(who.value==='gemini'&&!['gemini-4-neon','gemini-4-carbon','gemini-helium','gemini-4-hydrogen'].includes(id))continue;
      el(model,'option',modelName(id)).value=id;
    }
    model.onchange();
  };
  effort.onchange=explain;
  who.onchange();
  el(form,'p','Gemini и Antigravity открывают отдельный чат в выбранном приложении на Mac. Модель и усилие действуют для ответа, плана и правок. Режиссёр проверяет ролики отдельно через API.');
  const kind=choose('Тип задания',kinds);
  kind.value='board';
  const pack=choose('Видеоматериалы',{auto:'Автоподбор · достаточно темы',phone:'Загрузить с телефона',roads:'С Mac · дорога, трасса, рассвет',service:'С Mac · двигатель и замена масла'});
  const hint=el(form,'p');
  const report=choose('Проверка',Object.fromEntries(data.reports.map(r=>[r.id,r.title])));
  kind.onchange=()=>{
    report.parentElement.hidden=kind.value!=='review';
    const video=kind.value==='board';
    pack.parentElement.hidden=!video;
    hint.textContent=video&&pack.value==='auto'?'Напиши тему. После согласования плана Mac найдёт клипы от 1080p и соберёт черновик. Для недостающих сцен появятся промпты Google Flow. Генерацию запускаешь ты. До 24 планов, до 36 секунд. Для голоса попроси Algenib.':video?'План → согласование → черновик → правки → финал. 3–24 плана, до 36 секунд. Для озвучки попроси Algenib. С телефона можно загрузить 1–4 клипа MP4 или MOV от 1080p, по 1,6–180 секунд до 45 МБ. Кнопка выбора появится в истории после ответа Mac. Клипы проверяет Gemini.':'Результат — текст. Чтобы получить MP4, выбери «Сделать ролик».';
  };
  pack.onchange=kind.onchange;
  kind.onchange();
  const field=el(el(form,'label','Что сделать?'),'textarea');
  field.placeholder='Например, почему нельзя переливать масло в двигатель?';
  field.maxLength=700;
  const send=button(form,'Отправить на Mac',submit);
  send.className='primary';
  const notice=el(form,'p');
  notice.setAttribute('role','status');
  el(content,'h2','Ход работы');
  const status=el(content,'p');
  const history=el(content,'div');
  let pending,loading=false,previous='',results=data.jobs||{};
  async function submit(){
    if(!model.value||!effort.value){notice.textContent='Выбери модель и усилие.';return}
    const text=field.value.trim();
    if(!text || (kind.value==='review'&&!report.value)){
      notice.textContent='Укажи задание и проверь выбор отчёта.';return;
    }
    const video=kind.value==='board';
    const note=JSON.stringify({agent:who.value,model:model.value,effort:effort.value,kind:video&&pack.value==='phone'?'slots':kind.value,pack:video?pack.value:'',text,report:kind.value==='review'?report.value:''});
    if(pending?.note!==note) pending={item:'job:'+crypto.randomUUID(),note,updated:new Date().toISOString()};
    send.disabled=true;
    try{
      await request('rest/v1/revaro_feedback','POST',pending);
      if(!form.isConnected)return;
      if(field.value.trim()===text)field.value='';
      pending=null;
      notice.textContent='В очереди. Можно закрыть страницу.';
      await poll();
    }catch{notice.textContent='Отправка не подтверждена. Проверь историю и повтори.'}
    finally{send.disabled=false}
  }
  const stageName=s=>/^source-\d+$/.test(s)?'Подбор и проверка · сцена '+s.slice(7):stages[s]||videoStages[s];
  async function poll(){
    if(!history.isConnected||!token||loading||document.hidden)return;
    loading=true;
    try{
      const rows=await request('rest/v1/revaro_feedback?select=item,note,updated&item=like.job:*&note=neq.&order=updated.desc&limit=40');
      if(rows.some(r=>!['done','error'].includes(results[r.item]?.state))){
        results=(await request('storage/v1/object/authenticated/revaro-owner/dashboard.json?t='+Date.now())).jobs||{};
      }
      if(!history.isConnected)return;
      const snapshot=JSON.stringify([rows,results]);
      status.textContent=rows.length?'Проверено '+new Date().toLocaleTimeString('ru-RU')+' · Mac забирает задания по одному, пока включён и не спит.':'Заданий пока нет.';
      if(previous===snapshot)return;
      previous=snapshot;
      if(history.querySelector('input:focus,textarea:focus')||[...history.querySelectorAll('textarea,input')].some(e=>e.value)){
        previous='';return;
      }
      clearVideos();
      history.replaceChildren();
      const advanced=new Set();
      for(const row of rows){
        try{
          const child=JSON.parse(row.note);
          if(child.parent&&child.kind!=='renew'&&results[row.item]?.state!=='error')advanced.add(child.parent);
        }catch{}
      }
      for(const row of rows){
        let job;
        try{job=JSON.parse(row.note)}catch{continue}
        if(!job||!Object.hasOwn(agents,job.agent)||!Object.hasOwn({...kinds,...videoActions},job.kind))continue;
        const result=results[row.item];
        const state=result?.state||'queued';
        const card=el(history,'article');
        const legacy=job.agent==='gemini'&&/^gemini-3/.test(job.model||'');
        el(card,'small',(legacy?'Gemini API':agents[job.agent])+' · '+(kinds[job.kind]||videoActions[job.kind]));
        el(card,'p',job.model?modelName(job.model)+' · '+effortNames[job.effort]+' ('+job.effort+')':'Параметры модели не записаны','selection');
        el(card,'h3',job.text);
        const position=rows.slice(rows.indexOf(row)).filter(r=>!results[r.item]).length;
        if(state==='queued')el(card,'p','Ожидает Mac. Проверка очереди примерно каждые 30 секунд. Если Mac спит или занят, придётся подождать.');
        el(card,'b',state==='queued'?'В очереди · № '+position:(result?.cut?.step==='missing'?'Ждём клипы':stageName(state)),state==='done'?'up':state==='error'?'down':'');
        const events=[{at:row.updated,state:'queued'},...(result?.events||[])];
        for(const e of events)el(card,'p',clockTime(e.at)+' · '+stageName(e.state),'event');
        if(result?.answer){
          el(card,'p',result.answer,'note answer');
          if(result.cut&&state==='done'){
            cutCard(card,job,row.item,result,poll,advanced.has(row.item));
            continue;
          }
          if(!Object.hasOwn(kinds,job.kind)){
            if(state==='error')el(card,'p','Вернись к предыдущей карточке выпуска, чтобы повторить этап.');
            continue;
          }
          if(state==='done')button(card,'Скачать текст',()=>{
            const a=document.createElement('a');
            a.download='REVARO-'+job.agent+'-'+row.item.slice(4,12)+'.txt';
            a.href=URL.createObjectURL(new Blob([result.answer],{type:'text/plain;charset=utf-8'}));
            a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
          });
          button(card,'Использовать задание',()=>{
            who.value=job.agent;who.onchange();
            if(data.models?.[job.agent]?.[job.model]?.includes(job.effort)){
              model.value=job.model;model.onchange();effort.value=job.effort;explain();
            }
            kind.value=job.kind;kind.onchange();report.value=job.report||report.value;
            field.value=job.text;field.focus();
          });
        }
      }
    }catch{status.textContent='Нет связи. Повторяем запрос автоматически.'}
    finally{loading=false}
  }
  poll();
  jobTimer=setInterval(poll,12000);
}
