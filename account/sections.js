'use strict';
const cleanText=value=>String(value??'').replace(/[*`]/g,'').trim();
const readable=value=>cleanText(value)||'Нет данных';
const numberText=(n,unit='')=>Number.isFinite(n)?format(n)+unit:'Нет данных';
const when=t=>Number.isFinite(Date.parse(t))?date(t):'Дата неизвестна';
function findText(query,...values){
  const norm=x=>String(x).toLowerCase().replaceAll('ё','е');
  const text=norm(values.join(' '));
  return norm(query).trim().split(/\s+/).every(word=>text.includes(word));
}
function searchField(parent,label){
  const input=el(el(parent,'label',label),'input');
  input.type='search';
  input.placeholder='Введите слово или часть названия';
  return input;
}
function optionsFor(parent,label,values){
  const select=el(el(parent,'label',label),'select');
  for(const [id,text] of values)el(select,'option',text).value=id;
  return select;
}
function moreList(parent,items,size,draw){
  const root=el(parent,'div');
  const more=button(parent,'',append);
  let count=0;
  function append(){
    for(const item of items.slice(count,count+size)){draw(root,item);count++}
    more.hidden=count===items.length;
    more.textContent='Показать ещё · '+count+' из '+items.length;
  }
  append();
}
function cover(parent,post,platform='youtube'){
  const frame=el(parent,'span',null,'cover');
  frame.setAttribute('aria-label','Загрузка обложки');
  const placeholder=()=>{frame.removeAttribute('aria-label');frame.textContent='Без обложки';frame.classList.add('unpictured')};
  let src;
  if(platform==='youtube'&&/^[a-zA-Z0-9_-]{11}$/.test(post.id)){
    src='https://i.ytimg.com/vi/'+post.id+'/hqdefault.jpg';
    frame.classList.add('yt');
  }else if(/^https:\/\/[a-z0-9.-]+\.(cdninstagram\.com|fbcdn\.net)\//i.test(post.cover||'')){
    src=post.cover;
  }
  if(platform==='tiktok'&&/^https:\/\/[a-z0-9.-]+\.tiktokcdn(?:-us|-eu)?\.com\//i.test(post.cover||''))src=post.cover;
  const inline=post.localPreview;
  if(!src&&!inline){placeholder();return}
  const img=el(frame,'img');
  img.alt='Обложка · '+readable(post.title);img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';
  let tried=false;
  function fallback(){
    if(tried||!frame.isConnected)return;
    tried=true;
    clearTimeout(timer);
    img.onload=img.onerror=null;
    img.removeAttribute('src');
    try{
      const jpeg=inline;
      if(typeof jpeg!=='string'||jpeg.length>43700||!jpeg.startsWith('/9j/'))return placeholder();
      frame.classList.remove('yt');
      frame.classList.add('local-cover');
      const illustration=platform==='threads'&&!post.previewAt;
      frame.title=illustration?'Иллюстрация к текстовой записи из архива REVARO':'Обложка выпуска из архива REVARO';
      el(frame,'span',illustration?'Иллюстрация':'Из выпуска','cover-source');
      const bytes=Uint8Array.from(atob(jpeg),c=>c.charCodeAt(0));
      const url=URL.createObjectURL(new Blob([bytes],{type:'image/jpeg'}));
      img.onload=()=>{frame.removeAttribute('aria-label');URL.revokeObjectURL(url)};
      img.onerror=()=>{URL.revokeObjectURL(url);placeholder()};
      img.src=url;
    }catch{placeholder()}
  }
  let timer;
  function show(){
    if(!src)return fallback();
    img.onerror=fallback;
    img.onload=()=>{
      clearTimeout(timer);
      frame.removeAttribute("aria-label");
      if(img.naturalWidth<100||img.naturalHeight<80||(platform==='youtube'&&img.naturalWidth<=120))fallback();
    };
    if(inline)timer=setTimeout(fallback,9000);
    img.src=src;
  }
  if(!window.IntersectionObserver){show();return}
  const observer=new IntersectionObserver(entries=>{
    if(entries.some(e=>e.isIntersecting)||!img.isConnected){
      observer.disconnect();
      if(img.isConnected)show();
    }
  },{rootMargin:'180px'});
  observer.observe(frame);
}
function videoLink(parent,id,title){
  if(!id)return el(parent,'span',title);
  const a=el(parent,'a',title+' ↗');
  a.href='https://youtu.be/'+encodeURIComponent(id);
  a.target='_blank';a.rel='noopener noreferrer';
}
function competitors(){
  const channels=data.channels||[];
  el(content,'p',channels.length+' каналов · '+channels.reduce((a,c)=>a+c.items.length,0)+' роликов YouTube','summary-line');
  const info=details('Как отбирались ролики YouTube');
  el(info,'p','Медиана — середина списка по просмотрам. Упорядочиваем ролики и берём центральное значение. Если роликов чётное число, берём среднее двух центральных.');
  el(info,'p','Из последних 50 загрузок каждого канала на дату сбора брали ролики длиной 1–90 секунд и возрастом 7–180 дней включительно. Нужны минимум 6 роликов со счётчиком просмотров и ненулевая медиана.');
  el(info,'p','Указаны накопленные просмотры на дату сбора. Даты публикаций в выборке приведены по UTC. Выборка не охватывает весь канал.');
  const query=searchField(content,'Найти канал или ролик');
  const list=el(content,'div');
  query.oninput=()=>{
    list.replaceChildren();
    const found=[];
    for(const ch of channels){
      const all=ch.items||[];
      const videos=all.filter(v=>findText(query.value,ch.name,ch.handle,v.title));
      if(videos.length||findText(query.value,ch.name,ch.handle))found.push({ch,all,videos});
    }
    el(list,'p','Каналов найдено · '+found.length+' из '+channels.length);
    moreList(list,found,6,(root,{ch,all,videos})=>{
      const box=details(readable(ch.name),root),head=box.querySelector('summary');
      el(head,'span','Медиана просмотров на ролик · '+numberText(ch.median),'key-number');
      const dates=all.map(v=>v.date).filter(d=>Number.isFinite(Date.parse(d))).sort();
      const day=d=>d.split('-').reverse().join('.');
      el(head,'span','Роликов в выборке · '+(ch.items?all.length:'нет данных')+' · возраст 7–180 дней','caption');
      el(head,'span','Сбор · '+when(ch.fetched),'caption');
      el(box,'p',dates.length?'Даты публикаций в выборке · '+day(dates[0])+' — '+day(dates.at(-1)):'Даты публикаций неизвестны');
      el(box,'p','Показано по поиску · '+videos.length+'. Медиана считается по всей выборке канала.');
      moreList(box,videos.toSorted((a,b)=>(b.views??-1)-(a.views??-1)),5,(row,v)=>{
        const item=el(row,'div',null,'result-row');
        cover(item,v);videoLink(item,v.id,readable(v.title));
        el(item,'p','Просмотры · '+numberText(v.views)+'  ·  '+numberText(v.seconds,' с')+'  ·  '+(Number.isFinite(Date.parse(v.date))?day(v.date):'Дата неизвестна'));
        el(item,'p','Лайки · '+numberText(v.likes)+'  ·  Комментарии · '+numberText(v.comments),'caption');
      });
    });
  };
  query.oninput();
}
function topics(){
  const ideas=data.ideas||[];
  el(content,'p',ideas.length+' тем · с замечаниями '+ideas.filter(i=>notes.get('idea:'+i.id)).length,'summary-line');
  const filters=el(content,'div',null,'pickers');
  const query=searchField(filters,'Поиск по теме, идее и фактам');
  const cats=[...new Set(ideas.map(i=>i.cat).filter(Boolean))].sort();
  const cat=optionsFor(filters,'Раздел',[['','Все разделы'],...cats.map(c=>[c,c])]);
  const status=optionsFor(filters,'Замечания',[['','Все темы'],['yes','С замечаниями'],['no','Без замечаний']]);
  const count=el(content,'p');
  const list=el(content,'div');
  // Reuse nodes so filtering does not discard unsaved edits.
  const nodes=new Map();
  function draw(){
    const matches=ideas.filter(i=>(!cat.value||cat.value===i.cat)&&findText(query.value,i.title,i.cat,i.test,i.fact)&&
      (!status.value||Boolean(notes.get('idea:'+i.id))===(status.value==='yes')));
    count.textContent='Найдено тем · '+matches.length+' из '+ideas.length;
    list.replaceChildren();
    moreList(list,matches,8,(root,i)=>{
      if(nodes.has(i.id)){root.append(nodes.get(i.id));return}
      const box=details(readable(i.title),root);
      nodes.set(i.id,box);
      el(box.querySelector('summary'),'span',readable(i.cat)+(notes.get('idea:'+i.id)?' · Есть замечание':''),'caption');
      el(box,'h3','Что показать');el(box,'p',readable(i.test));
      el(box,'h3','Что проверить');el(box,'p',readable(i.fact));
      if(i.ref){const ref=el(box,'div',null,'result-row');cover(ref,{id:i.ref});videoLink(ref,i.ref,'Посмотреть пример')}
      note(box,'idea:'+i.id);
    });
  }
  query.oninput=cat.onchange=status.onchange=draw;
  button(content,'Сбросить фильтры',()=>{query.value=cat.value=status.value='';draw()});
  draw();
}
// studio/tundra-battle/app.js and Результаты.md
const validScore=v=>Number.isInteger(v)&&v>=1&&v<=10;
const rubric=[['Первые 2 секунды',20],['Желание досмотреть',20],['Визуал и монтаж',20],['Сценарий',15],['Музыка и звук',10],['Оригинальность',10],['Хочется переслать',5]];
function battle(){
  const b=data.battle;
  if(!b?.order?.length)return el(content,'p','Пока нет результатов.');
  el(content,'h2','Toyota Tundra · три версии монтажа');
  el(content,'p','Оценки Никиты за один выпуск. Каждый критерий получает от 1 до 10 баллов. Чем больше вес, тем сильнее он влияет на итог.');
  const rows=b.order.map((name,i)=>{
    const scores=b.scores?.[i]||[];
    const total=scores.length===rubric.length&&rubric.every((_,j)=>validScore(scores[j]))?rubric.reduce((sum,[,w],j)=>sum+scores[j]*w,0)/10:null;
    return {name:b.revealed?name:'Вариант '+(i+1),scores,total,i};
  }).sort((a,b)=>(b.total??-1)-(a.total??-1));
  const complete=rows.every(r=>r.total!==null);
  if(!complete)el(content,'p','Часть оценок отсутствует. Победителя пока определить нельзя.');
  else if(rows[0].total===rows[1]?.total)el(content,'p','Лучший результат разделили несколько версий.');
  else{
    const best=rows[0],next=rows[1];
    const hero=el(content,'div',null,'figure blue');
    el(hero,'span','Лучший результат · '+best.name);
    el(hero,'strong',format(best.total)+' из 100');
    if(next){
      const factors=rubric.map(([label,w],j)=>({label,gap:(best.scores[j]-next.scores[j])*w/10})).sort((x,y)=>y.gap-x.gap);
      const top=factors.filter(f=>f.gap===factors[0].gap).map(f=>'«'+f.label+'» (+'+format(f.gap)+')');
      el(hero,'p','Разница с версией '+next.name+' · '+format(best.total-next.total)+' из 100');
      el(hero,'p','Наибольший вклад в отрыв дали оценки за '+top.join(' и ')+'.');
    }
  }
  scoreboard(rows);
  const scoring=details('Как рассчитаны баллы и что отметили в версиях');
  el(scoring,'p','Для каждого критерия оценку делим на 10 и умножаем на его вес. Вклад всех критериев складываем.');
  for(const r of rows){
    const box=details(r.name+' · '+numberText(r.total,' из 100'),scoring);
    box.open=r===rows[0];
    for(const [j,[label,w]] of rubric.entries()){
      const v=r.scores[j],line=el(box,'div',null,'score-row');
      const left=el(line,'div');el(left,'b',label);el(left,'span','Вес '+w+'%','caption');
      const right=el(line,'div');
      const ok=validScore(v);
      el(right,'b',ok?v+' из 10':'Нет данных');
      if(ok)el(right,'span','Вклад '+format(v*w/10)+' из '+w,'caption');
    }
    for(const n of b.notes?.[r.i]||[])el(box,'p',numberText(n.sec,' с')+' · '+readable(n.text));
    if(b.selected===r.i)el(box,'p','Последний открытый вариант в проигрывателе. На итог это не влияет.','caption');
  }
}

const measures={
  views:['Просмотры','','Сколько раз посмотрели ролик.'],
  likes:['Лайки','','Число отметок «Нравится».'],
  comments:['Комментарии','','Число комментариев к ролику.'],
  shares:['Пересылки','','Сколько раз роликом поделились.'],
  avd_sec:['Среднее время просмотра',' с','Сколько секунд в среднем смотрели ролик.'],
  avp_pct:['Средняя доля просмотра','%','Среднее время просмотра в процентах от длительности ролика.']
};
let comparisonKey='views';
function compare(){
  const posts=data.own?.youtube?.items||[];
  if(posts.length<2)return el(content,'p','Для сравнения нужны два ролика YouTube.');
  const chosen=pair.map(id=>posts.find(p=>p.id===id));
  for(const i of [0,1]){
    if(!chosen[i]||chosen[i]===chosen[1-i])chosen[i]=posts.find(p=>p!==chosen[1-i]);
    pair[i]=chosen[i].id;
  }
  el(content,'p','Сравниваются последние доступные значения. У роликов могут отличаться даты публикации и замеров.');
  const cards=el(content,'div',null,'video-pair');
  chosen.forEach((post,i)=>{
    const card=el(cards,'article');
    cover(card,post);el(card,'small','Ролик '+(i+1));
    el(card,'h3',readable(post.title));
    el(card,'p','Вышел · '+when(post.published_at),'caption');
    el(card,'p','Замер · '+when(post.at),'caption');
    const picker=details('Заменить ролик '+(i+1),card);
    const query=searchField(picker,'Поиск по названию');
    const results=el(picker,'div');
    query.oninput=()=>{
      results.replaceChildren();
      const matches=posts.filter(p=>!pair.includes(p.id)&&findText(query.value,p.title,p.id));
      el(results,'p','Доступно для замены · '+matches.length);
      moreList(results,matches,4,(root,p)=>{
        const pick=button(root,'',()=>{pair[i]=p.id;render()});
        cover(pick,p);el(pick,'span',readable(p.title));
        pick.className='video-choice';
        el(pick,'span',when(p.published_at)+' · Просмотры '+numberText(p.views),'caption');
      });
    };
    query.oninput();
    picker.ontoggle=()=>{if(picker.open)query.focus()};
  });
  const metric=optionsFor(content,'Общий показатель для обоих роликов',Object.entries(measures).map(([id,[title,unit]])=>[id,title+(unit?' ('+unit.trim()+')':'')]));
  metric.value=comparisonKey;
  const panel=el(content,'div');
  metric.onchange=()=>{
    comparisonKey=metric.value;
    const [name,unit,help]=measures[comparisonKey];
    panel.replaceChildren();
    el(panel,'p',help);
    const figures=el(panel,'div',null,'figures');
    const values=chosen.map(p=>p[comparisonKey]);
    values.forEach((v,i)=>{
      const card=el(figures,'div',null,'figure '+(i?'purple':'blue'));
      el(card,'span','Ролик '+(i+1)+' · '+name);
      el(card,'strong',numberText(v,unit));
    });
    if(values.every(Number.isFinite)){
      const gap=values[0]-values[1];
      el(panel,'p',gap?'У ролика '+(gap>0?1:2)+' больше на '+format(Math.abs(gap))+(unit==='%'?' п. п.':unit):'Значения одинаковые.','note');
    }else el(panel,'p','Для расчёта разницы не хватает данных.');
    const records=new Map();
    chosen.forEach((p,i)=>{
      for(const h of p.hist||[]){
        const t=Date.parse(h.t);
        if(!Number.isFinite(t))continue;
        if(!records.has(t))records.set(t,[null,null]);
        records.get(t)[i]=h[comparisonKey];
      }
    });
    const history=[...records].sort(([a],[b])=>b-a);
    const chart=el(panel,'article');
    el(chart,'h3',name+' · динамика');
    el(chart,'p','Одна шкала для обоих роликов. Пропуски в замерах остаются пустыми.');
    const points=history.flatMap(([,v])=>v.filter(Number.isFinite));
    if(points.length){
      const high=Math.max(...points,1);
      const first=history.at(-1)[0],last=history[0][0];
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
      svg.setAttribute('viewBox','0 0 340 130');svg.setAttribute('role','img');
      svg.setAttribute('aria-label',name+' от 0 до '+format(high)+unit+'. Все значения в таблице замеров.');
      function shape(tag,attrs){
        const node=document.createElementNS(svg.namespaceURI,tag);
        for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
        svg.append(node);
      }
      const legend=el(chart,'div',null,'tools');
      for(const y of [6,65,124])shape('line',{x1:5,x2:335,y1:y,y2:y,stroke:'#393d47'});
      ['#92c3ff','#c7afff'].forEach((color,i)=>{
        el(legend,'b','● Ролик '+(i+1),'series'+i);
        let prev;
        for(const [t,vals] of history){
          if(!Number.isFinite(vals[i])){prev=null;continue}
          const x=5+330*(t-first)/(last-first||1),y=124-118*vals[i]/high;
          if(prev)shape('line',{x1:prev.x,y1:prev.y,x2:x,y2:y,stroke:color,'stroke-width':2,'stroke-dasharray':i?'4 2':'none'});
          shape('circle',{cx:x,cy:y,r:2.2,fill:color});
          prev={x,y};
        }
      });
      el(chart,'p','Шкала от 0 до '+format(high)+unit,'caption');
      chart.append(svg);
      const axis=el(chart,'div',null,'axis');
      el(axis,'span',date(first));el(axis,'span',date(last));
    }else el(chart,'p','Замеров этого показателя нет.');
    const log=details('Все замеры · '+name+' ('+history.length+')',panel);
    const header=el(log,'div',null,'compare-log');
    for(const label of ['Дата','Ролик 1','Ролик 2'])el(header,'b',label);
    moreList(log,history,12,(root,[t,vals])=>{
      const line=el(root,'div',null,'compare-log');
      el(line,'span',date(t));
      vals.forEach(v=>el(line,'span',numberText(v,unit)));
    });
  };
  metric.onchange();
}
function sceneCard(plan,scene,i,planList){
  const f=scene.fields;
  const clean=v=>cleanText(v).replace(/\s*\([RT]-\d{3}(?:, [RT]-\d{3})*\)/g,'').replace(/\s*\([^()]*\.(?:mp4|jpg|png|webp|mov)[^()]*\)/gi,'');
  const timing=f?.time||scene.text?.match(/^\d+:\d+[.,\d]*[–-]\d+:\d+[.,\d]*/)?.[0];
  const caption=clean(f?.caption);
  const soundNames={sub_hit:'басовый удар',servo_tick:'щелчок сервопривода',air_riser:'нарастающий шум воздуха',sfx_mud_engine:'звук мотора в грязи',mech_click:'механический щелчок',sfx_door_slam:'хлопок двери',turbo_spool:'раскрутка турбины',limit_break:'звуковой акцент','J-cut':'звук до смены кадра','L-cut':'звук после смены кадра'};
  const headline=caption.match(/«([^»]+)»/)?.[1]||clean(f?.visual).split(' (')[0]||'';
  const box=details('',planList);
  box.className='scene';
  const head=box.querySelector('summary');
  el(head,'span',String(i+1).padStart(2,'0'),'step');
  el(head,'span',timing||'Без таймкода','clock');
  const title=(headline||caption||clean(scene.text)||'Сцена '+(i+1)).replace(/^ХУК.*?Живой момент — /i,'');
  el(head,'span',title.length>72?title.slice(0,70).replace(/\s+\S*$/,'')+'…':title,'scene-title');
  el(head,'span','⌄','chevron');
  function field(label,value){
    if(!value)return;
    el(box,'h3',label);el(box,'p',value);
  }
  if(f){
    field('Что в кадре',clean(f.visual).replace(/^ХУК:\s*Живой момент — /i,'').replace(/\s*\((?:Google Flow|I2V)[^)]*\)/gi,''));
    const parts=caption.split(/(?:^|\s*·\s*)Голос:\s*/i);
    field('Текст на экране',parts[0]);
    field('Озвучка',parts.slice(1).join(' '));
    field('Звук и музыка',clean(f.sound).replace(/\b(?:[a-z]+_\w+|[JL]-cut)\b/g,key=>soundNames[key]||key));
  }else field('Описание сцены',readable(scene.text));
  field('Предложение по монтажу',cleanText(scene.action));
  const raw=details('Технические детали',box);
  if(f){
    for(const [label,key] of [['Длительность','duration'],['Режим','mode'],['Движение и переходы','motion'],['Кадр и источник','visual'],['Титры и голос','caption'],['Звук','sound']]){
      el(raw,'h3',label);el(raw,'p',readable(f[key]));
    }
  }else el(raw,'p',readable(scene.text));
  button(raw,'Скачать исходную запись',()=>{
    const link=document.createElement('a');
    link.download='scene-'+(i+1)+'.json';
    link.href=URL.createObjectURL(new Blob([JSON.stringify(scene,null,2)],{type:'application/json'}));
    link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  });
  if(scene.key)el(raw,'p','Ключ сцены · '+scene.key,'caption');
  note(box,'scene:'+plan.id+':'+scene.key);
}
