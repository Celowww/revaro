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
function alternatives(agent,model,effort){
  const routes=[];
  for(const other of Object.keys(agents)){
    if(other===agent)continue;
    for(const [id,levels] of Object.entries(data.models?.[other]||{})){
      if(levels.length)routes.push({agent:other,model:id,effort:levels.includes(effort)?effort:levels.includes('medium')?'medium':levels[0],switchFrom:agent});
    }
  }
  return routes.sort((a,b)=>Number(b.model===model)-Number(a.model===model));
}
function exhausted(agent,model){
  const u=data.usage;
  const name=agent==='antigravity'?'Antigravity · '+(model?.startsWith('gemini')?'Gemini':'Claude / GPT'):agents[agent];
  return Date.now()-u?.at<180000&&u.rows.some(([id,,left,reset])=>id===name&&left===0&&(!reset||reset>Date.now()));
}
function chatAnswer(parent,text){
  const body=el(parent,'p',null,'note');
  for(const part of text.split(/(\*\*[^*\n]+\*\*|`[^`\n]+`)/g)){
    if(part.startsWith('**')&&part.endsWith('**')&&part.length>4)el(body,'strong',part.slice(2,-2));
    else if(part.startsWith('`')&&part.endsWith('`')&&part.length>2)el(body,'code',part.slice(1,-1));
    else body.append(document.createTextNode(part));
  }
}
function jobs(){
  const studio=data.cloudStudio;
  const available=/^https:\/\/revaro-studio(?:-[a-z0-9-]+)?\.onrender\.com\/$/.test(studio?.url||'');
  if(available){
    const panel=el(content,'article',null,'studio-launch');
    const link=el(panel,'a','Открыть облачную студию ↗');
    link.href=studio.url;link.target='_blank';link.rel='noopener noreferrer';
    el(panel,'p',(studio.ai?'Gemini, режиссёр и монтаж':'Монтаж без ИИ')+' · Работает без Mac. Отдельный пароль студии. Скачай результат сразу — файлы временные.','caption');
  }
  const form=details(available?'＋ Новое задание на Mac':'＋ Новое задание');
  form.className='new-task';
  usage();
  const kind=choose('Что нужно сделать',kinds);
  kind.value='board';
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
  const settings=details('Модель и усилие',form);
  settings.append(model.parentElement,effort.parentElement);
  const summary=el(settings.querySelector('summary'),'span',null,'caption');
  const explain=()=>{summary.textContent=model.value?modelName(model.value)+' · '+effortNames[effort.value]:'Нет списка моделей. Обнови кабинет.'};
  model.onchange=()=>{
    effort.replaceChildren();
    for(const id of data.models?.[who.value]?.[model.value]||[])el(effort,'option',effortNames[id]).value=id;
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
  const pack=choose('Видеоматериалы',{auto:'Автоподбор · достаточно темы',phone:'Загрузить с телефона',roads:'С Mac · дорога, трасса, рассвет',service:'С Mac · двигатель и замена масла'});
  const guide=details('Как проходит работа',form);
  const hint=el(guide,'p');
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
  form.insertBefore(field.parentElement,who.parentElement);
  const chars=el(field.parentElement,'span','0 из 700','caption');
  field.oninput=()=>{chars.textContent=field.value.length+' из 700'};
  field.placeholder='Например, почему нельзя переливать масло в двигатель?';
  field.maxLength=700;
  const send=button(form,'Отправить на Mac',submit);
  send.className='primary';
  const notice=el(form,'p');
  notice.setAttribute('role','status');
  el(content,'h2','Переписки');
  const query=searchField(content,'Поиск по чатам');
  query.placeholder='Чат или ответ';
  const stateFilter=optionsFor(content,'Статус',[['','Все статусы'],['pending','В работе и в очереди'],['input','Нужны клипы'],['done','Готово'],['error','Ошибка']]);
  const search=el(content,'div',null,'job-search');
  search.append(query.parentElement,stateFilter.parentElement);
  query.oninput=stateFilter.onchange=()=>filter(archived);
  const tabs=el(content,'div',null,'tools');
  const archiveKey='revaro.owner.hiddenThreads.v1';
  let archived=false;
  const selections=new Map(),hidden=new Set(),expanded=new Set(),drafts=new Map(),outbox=new Map();
  try{for(const id of JSON.parse(localStorage.getItem(archiveKey)||'[]'))hidden.add(id)}catch{}
  const visibleTab=button(tabs,'Активные',()=>filter(false),true);
  const hiddenTab=button(tabs,'Скрытые',()=>filter(true),false);
  const help=el(content,'p',null,'event');
  let limit=6;
  const more=button(content,'Показать ещё',()=>{limit+=6;filter(archived)});
  function filter(show){
    archived=show;
    let count=0,total=0,matched=0;
    for(const node of history.children){
      const removed=hidden.has(node.dataset.thread);
      if(removed)count++;
      const matches=removed===show&&(!stateFilter.value||node.dataset.state===stateFilter.value)&&findText(query.value,node.searchText);
      if(matches)matched++;
      node.hidden=!matches||matched>limit;
      node.querySelector('.hide-thread').textContent=removed?'Восстановить':'Скрыть';
      total++;
    }
    more.hidden=matched<=limit;
    more.textContent='Показать ещё · '+Math.min(limit,matched)+' из '+matched;
    help.textContent=total&&!matched?'Нет переписок по этим условиям.':show?'Скрытые чаты доступны в этом браузере.':'';
    hiddenTab.textContent='Скрытые · '+count;
    visibleTab.textContent='Активные · '+(total-count);
    hiddenTab.setAttribute('aria-pressed',String(show));
    visibleTab.setAttribute('aria-pressed',String(!show));
  }
  function conversation(root,entries){
    const box=el(history,'details',null,'conversation');
    box.dataset.thread=root;
    const initial=entries[0].job,last=entries.at(-1);
    box.searchText=entries.map(e=>[e.job.text,e.result?.answer,agents[e.job.agent]].join(' ')).join(' ');
    box.dataset.state=last.result?.cut?.step==='missing'?'input':['done','error'].includes(last.result?.state)?last.result.state:'pending';
    const top=el(box,'div',null,'thread-actions');
    const toggle=button(top,'Скрыть',()=>{
      if(hidden.has(root))hidden.delete(root);else hidden.add(root);
      try{localStorage.setItem(archiveKey,JSON.stringify([...hidden]))}
      catch{help.textContent='Скрытие сохранится только до закрытия страницы.'}
      filter(archived);
    });
    toggle.className='hide-thread';
    const title=document.createElement('summary');
    box.prepend(title);
    const legacy=initial.agent==='gemini'&&/^gemini-3/.test(initial.model||'');
    el(title,'span',legacy?'Gemini API':agents[entries.findLast(e=>e.result?.linked)?.job.agent||initial.agent],'thread-agent');
    el(title,'span',initial.text.slice(0,95)+(initial.text.length>95?'…':''),'thread-name');
    el(title,'span',last.result?.cut?.step==='missing'?'Нужны клипы':stageName(last.result?.state||'queued'),'chat-state '+(box.dataset.state==='error'?'down':box.dataset.state==='done'?'up':''));
    el(title,'span',clockTime(last.row.updated)+' · Сообщений '+entries.length,'thread-time');
    box.open=expanded.has(root);
    box.ontoggle=()=>{
      if(!box.isConnected)return;
      if(box.open)expanded.add(root);else expanded.delete(root);
    };
    return box;
  }
  function composer(box,root,entries){
    const anchor=entries.findLast(e=>e.result?.linked&&e.result.state==='done'&&Object.hasOwn(kinds,e.job.kind)&&!e.result.cut);
    if(!anchor){
      const {job,result}=entries.at(-1);
      if(result?.state==='error'&&!job.replyTo&&['brief','analytics','story','review'].includes(job.kind)&&(result.quota||exhausted(job.agent,job.model))){
        const {agent:other,model:next}=alternatives(job.agent,job.model,job.effort).find(r=>!exhausted(r.agent,r.model))||{};
        const options=data.models?.[other]||{};
        if(next)button(box,'Повторить через '+agents[other],()=>{
          who.value=other;who.onchange();model.value=next;model.onchange();
          if(options[next].includes(job.effort))effort.value=job.effort;
          explain();kind.value=job.kind;kind.onchange();field.value=job.text;field.oninput();
          if(job.report)report.value=job.report;
          notice.textContent='Проверь модель и отправь задание с другого аккаунта.';
          form.open=true;field.focus();
        });
      }
      if(['gemini','antigravity'].includes(job.agent)&&result?.state==='done'&&!result.cut&&Object.hasOwn(kinds,job.kind))
        el(box,'p','У этого старого задания нет связи с чатом приложения. Его можно скопировать в новое задание.','event');
      return;
    }
    const {agent,model,effort}=anchor.job;
    const busy=entries.some(e=>!['done','error'].includes(e.result?.state));
    const compose=el(box,'div',null,'thread-compose');
    const last=entries.at(-1);
    const failed=last.result?.state==='error'&&last.job.replyTo===anchor.row.item;
    const limited=exhausted(agent,model)||(failed&&last.job.agent===agent&&last.result.quota);
    const routes=[{agent,model,effort},...alternatives(agent,model,effort)];
    el(compose,'small','Сейчас отвечает · '+agents[agent]);
    const controls=el(compose,'div',null,'route-controls');
    const account=el(el(controls,'label','Аккаунт'),'select');
    const select=el(el(controls,'label','Модель и усилие'),'select');
    for(const [id,title] of Object.entries(agents)){
      const choices=routes.filter(r=>r.agent===id);
      const option=el(account,'option',title+(!choices.length?' · нет связи':choices.every(r=>exhausted(id,r.model))?' · 0%':''));
      option.value=id;
      option.disabled=!choices.length;
    }
    const saved=routes.find(r=>JSON.stringify(r)===selections.get(anchor.row.item));
    function chooseRoute(route){
      account.value=route.agent;
      select.replaceChildren();
      for(const r of routes.filter(r=>r.agent===route.agent)){
        const name=r.model?modelName(r.model)+' · '+effortNames[r.effort]:'По умолчанию';
        el(select,'option',name+(exhausted(r.agent,r.model)?' · 0%':'')).value=JSON.stringify(r);
      }
      select.value=JSON.stringify(route);
      select.disabled=busy||select.options.length===1;
      select.onchange();
    }
    account.disabled=busy||routes.length===1;
    account.onchange=()=>{
      const choices=routes.filter(r=>r.agent===account.value);
      chooseRoute(choices.find(r=>!exhausted(r.agent,r.model))||choices[0]);
    };
    const alternative=routes.find(r=>r.switchFrom&&!exhausted(r.agent,r.model));
    if(limited&&!busy){
      el(compose,'p',agents[agent]+' · лимит исчерпан.'+(alternative?' Перейти на другой аккаунт?':' Доступной замены сейчас нет.'),'down');
      if(alternative)button(compose,'Выбрать '+agents[alternative.agent],()=>{
        chooseRoute(alternative);input.focus();
      });
    }
    const transfer=el(compose,'p',null,'selection');
    const input=el(el(compose,'label','Продолжить переписку'),'textarea');
    input.maxLength=700;
    input.placeholder='Напиши уточнение или правки…';
    input.value=drafts.get(root)??(failed?last.job.text:'');
    input.oninput=()=>drafts.set(root,input.value);
    const reply=button(compose,busy?'Ждём ответ…':'Отправить в этот чат',async()=>{
      const text=input.value.trim();
      if(!text||!token){input.focus();return}
      const route=JSON.parse(select.value);
      const note=JSON.stringify({...route,kind:'brief',replyTo:anchor.row.item,text});
      if(outbox.get(root)?.note!==note)outbox.set(root,{item:'job:'+crypto.randomUUID(),updated:new Date().toISOString(),note});
      account.disabled=select.disabled=reply.disabled=input.disabled=true;
      try{
        await request('rest/v1/revaro_feedback','POST',outbox.get(root));
        input.value='';selections.delete(anchor.row.item);drafts.delete(root);outbox.delete(root);
        expanded.add(root);
        stateFilter.value='';query.value='';
        info.textContent='Отправлено. Ответ появится здесь.';
        await poll();
      }catch{
        info.textContent='Отправка не подтверждена. Проверь переписку перед повтором.';
        reply.disabled=input.disabled=false;account.disabled=routes.length===1;select.disabled=select.options.length===1;
      }
    });
    reply.className='primary';
    reply.disabled=busy;
    select.onchange=()=>{
      selections.set(anchor.row.item,select.value);
      const r=JSON.parse(select.value);
      transfer.textContent=r.switchFrom?'При отправке '+agents[r.agent]+' получит историю этого чата, включая исходные данные задания.':'';
      if(!busy)reply.textContent=r.switchFrom?'Перейти и отправить · '+agents[r.agent]:'Отправить в этот чат';
    };
    chooseRoute(saved||routes[0]);
    const info=el(compose,'p');
    info.setAttribute('role','status');
  }


  const status=el(content,'p');
  const history=el(content,'div');
  content.append(more);
  more.hidden=true;
  status.className='caption';
  let refreshed=0,pending,loading=false,previous='',results=data.jobs||{};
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
      if(field.value.trim()===text){field.value='';field.oninput()}
      expanded.add(pending.item);
      pending=null;form.open=false;query.value=stateFilter.value='';
      filter(false);
      notice.textContent='В очереди. Можно закрыть страницу.';
      await poll();
      if(form.isConnected)history.scrollIntoView();
    }catch{notice.textContent='Отправка не подтверждена. Проверь историю и повтори.'}
    finally{send.disabled=false}
  }
  const stageName=s=>/^source-\d+$/.test(s)?'Подбор и проверка · сцена '+s.slice(7):stages[s]||videoStages[s];
  async function poll(){
    if(!history.isConnected||!token||loading||document.hidden)return;
    loading=true;
    try{
      const rows=await request('rest/v1/revaro_feedback?select=item,note,updated&item=like.job:*&note=neq.&order=updated.desc&limit=100');
      if(Date.now()-refreshed>55000||rows.some(r=>!['done','error'].includes(results[r.item]?.state))){
        const latest=await request('storage/v1/object/authenticated/revaro-owner/dashboard.json?t='+Date.now());
        if(!history.isConnected)return;
        results=latest.jobs||{};
        data.usage=latest.usage;data.models=latest.models;
        refreshed=Date.now();
      }
      if(!history.isConnected)return;
      data.jobs=results;
      const snapshot=JSON.stringify([rows,results,data.models,data.usage?.rows?.map(([id,,v,t])=>[id,v===0&&(!t||t>Date.now())]),Date.now()-data.usage?.at<180000]);
      status.textContent=rows.length?'Проверено '+new Date().toLocaleTimeString('ru-RU')+' · По одному заданию на Mac.':'Заданий пока нет.';
      if(previous===snapshot)return;
      previous=snapshot;
      if([...history.querySelectorAll('textarea,input')].some(e=>!e.closest('.thread-compose')&&(e.value||e===document.activeElement))){

        previous='';return;
      }
      const editing=document.activeElement||document.body;
      const focus=editing.matches('.thread-compose textarea')?editing.closest('.conversation').dataset.thread:null;
      const selection=focus?[editing.selectionStart,editing.selectionEnd]:null;
      for(const node of history.children)if(node.open)expanded.add(node.dataset.thread);
      clearVideos();
      history.replaceChildren();
      const advanced=new Set();
      for(const row of rows){
        try{
          const child=JSON.parse(row.note);
          if(child.parent&&child.kind!=='renew'&&results[row.item]?.state!=='error')advanced.add(child.parent);
        }catch{}
      }
      const groups=new Map(),roots=new Map();
      for(const row of [...rows].reverse()){
        let job;
        try{job=JSON.parse(row.note)}catch{continue}
        if(!job||typeof job.text!=='string'||!Object.hasOwn(agents,job.agent)||!Object.hasOwn({...kinds,...videoActions},job.kind))continue;
        const result=results[row.item];
        const parent=job.replyTo||job.parent;
        const root=result?.thread||roots.get(parent)||parent||row.item;
        roots.set(row.item,root);
        const entries=groups.get(root)||[];
        entries.push({row,job,result});
        groups.delete(root);groups.set(root,entries);
      }
      for(const [root,entries] of [...groups].reverse()){
        const box=conversation(root,entries);
        for(const {job,row,result} of entries){
          const state=result?.state||'queued';
          const card=el(box,'article');
          const legacy=job.agent==='gemini'&&/^gemini-3/.test(job.model||'');
          el(card,'small',(legacy?'Gemini API':agents[job.agent])+' · '+(kinds[job.kind]||videoActions[job.kind]));
          el(card,'p',job.model?modelName(job.model)+' · '+effortNames[job.effort]:'Параметры модели не записаны','selection');
          el(card,'h3',job.text);
          const position=rows.slice(rows.indexOf(row)).filter(r=>!results[r.item]).length;
          if(state==='queued')el(card,'p','Ожидает Mac. Проверка очереди примерно каждые 30 секунд. Если Mac спит или занят, придётся подождать.');
          el(card,'b',state==='queued'?'В очереди · № '+position:(result?.cut?.step==='missing'?'Ждём клипы':stageName(state)),state==='done'?'up':state==='error'?'down':'');
          const timeline=el(card,'details',null,'thread-events');
          el(timeline,'summary','Ход работы');
          const events=[{at:row.updated,state:'queued'},...(result?.events||[])];
          for(const e of events)el(timeline,'p',clockTime(e.at)+' · '+stageName(e.state),'event');
          if(result?.answer){
            const answer=el(card,'div',null,'note answer');
            if(result.answer.length>650){
              const full=details('Ответ полностью',answer);
              const preview=el(answer,'p',cleanText(result.answer.slice(0,210))+'…');
              answer.prepend(preview);
              full.ontoggle=()=>{preview.hidden=full.open};
              chatAnswer(full,result.answer);
            }else chatAnswer(answer,result.answer);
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
            button(card,'Скопировать в новое задание',()=>{
              who.value=job.agent;who.onchange();
              if(data.models?.[job.agent]?.[job.model]?.includes(job.effort)){
                model.value=job.model;model.onchange();effort.value=job.effort;explain();
              }
              kind.value=job.kind;kind.onchange();report.value=job.report||report.value;
              form.open=true;field.value=job.text;field.oninput();field.focus();
            });
          }
        }
        composer(box,root,entries);
        if(focus===root){
          const field=box.querySelector('.thread-compose textarea');
          if(field){field.focus({preventScroll:true});field.setSelectionRange(...selection)}
        }
      }

      filter(archived);
    }catch{status.textContent='Нет связи. Повторяем запрос автоматически.'}
    finally{loading=false}
  }
  poll();
  jobTimer=setInterval(poll,12000);
}
