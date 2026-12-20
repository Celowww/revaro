'use strict';
const agents={codex:'Codex',gemini:'Gemini',antigravity:'Antigravity'};
const kinds={brief:'Текст или идея',analytics:'Разбор статистики',story:'Черновик сценария',review:'Разбор проверки Режиссёра'};
const stages={queued:'В очереди',started:'Mac принял задание',working:'Агент готовит ответ',done:'Готово',error:'Ошибка'};
let jobTimer;
function jobs(){
  const form=el(content,'article');
  function choose(title,options){
    const select=el(el(form,'label',title),'select');
    for(const [id,name] of Object.entries(options))el(select,'option',name).value=id;
    return select;
  }
  const who=choose('Исполнитель',agents);
  const kind=choose('Тип задания',kinds);
  const report=choose('Проверка',Object.fromEntries(data.reports.map(r=>[r.id,r.title])));
  kind.onchange=()=>{report.parentElement.hidden=kind.value!=='review'};
  kind.onchange();
  const field=el(el(form,'label','Что сделать?'),'textarea');
  field.placeholder='Например, придумай три начала ролика про Tundra';
  field.maxLength=700;
  el(form,'p','Результат — текст. Для анализа агент получит метрики или выбранный отчёт. Монтаж и публикация отсюда не запускаются.');
  const send=button(form,'Отправить на Mac',submit);
  send.className='primary';
  const notice=el(form,'p');
  notice.setAttribute('role','status');
  el(content,'h2','Ход работы');
  const status=el(content,'p');
  const history=el(content,'div');
  let pending,loading=false,previous='',results=data.jobs||{};
  async function submit(){
    const text=field.value.trim();
    if(!text || (kind.value==='review'&&!report.value)){
      notice.textContent='Укажи задание и проверь выбор отчёта.';return;
    }
    const note=JSON.stringify({agent:who.value,kind:kind.value,text,report:kind.value==='review'?report.value:''});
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
  async function poll(){
    if(!history.isConnected||!token||loading||document.hidden)return;
    loading=true;
    try{
      const rows=await request('rest/v1/revaro_feedback?select=item,note,updated&item=like.job:*&note=neq.&order=updated.desc&limit=40');
      if(rows.some(r=>!['done','error'].includes(results[r.item]?.state))){
        results=(await request('storage/v1/object/authenticated/revaro-owner/dashboard.json')).jobs||{};
      }
      if(!history.isConnected)return;
      const snapshot=JSON.stringify([rows,results]);
      status.textContent=rows.length?'Проверено '+new Date().toLocaleTimeString('ru-RU')+' · Mac забирает задания по одному, пока включён и не спит.':'Заданий пока нет.';
      if(previous===snapshot)return;
      previous=snapshot;
      history.replaceChildren();
      for(const row of rows){
        let job;
        try{job=JSON.parse(row.note)}catch{continue}
        if(!job||!Object.hasOwn(agents,job.agent)||!Object.hasOwn(kinds,job.kind))continue;
        const result=results[row.item];
        const state=result?.state||'queued';
        const card=el(history,'article');
        el(card,'small',agents[job.agent]+' · '+kinds[job.kind]);
        el(card,'h3',job.text);
        el(card,'b',stages[state],state==='done'?'up':state==='error'?'down':'');
        const events=[{at:row.updated,state:'queued'},...(result?.events||[])];
        for(const e of events)el(card,'p',date(e.at)+' · '+stages[e.state],'event');
        if(result?.answer){
          el(card,'p',result.answer,'note answer');
          if(state==='done')button(card,'Скачать текст',()=>{
            const a=document.createElement('a');
            a.download='REVARO-'+job.agent+'-'+row.item.slice(4,12)+'.txt';
            a.href=URL.createObjectURL(new Blob([result.answer],{type:'text/plain;charset=utf-8'}));
            a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
          });
          button(card,'Использовать задание',()=>{
            who.value=job.agent;kind.value=job.kind;kind.onchange();report.value=job.report||report.value;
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
