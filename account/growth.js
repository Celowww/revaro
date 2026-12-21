'use strict';
const msk=new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
const stamp=t=>msk.format(new Date(t));
const signed=n=>(n>0?'+':n<0?'−':'')+format(Math.abs(n));
const direction=n=>n>0?'up':n<0?'down':'flat';
const dayMs=86400000;
function changeOf(points){
  if(points.length<2)return null;
  const start=points[0],end=points.at(-1),diff=end.y-start.y;
  return {start,end,diff,range:stamp(start.x)+' → '+stamp(end.x)+' МСК'};
}
function leaders(platform){
  return platform.items.map(post=>({post,...changeOf(seriesOf(post.hist||[],'views'))}))
    .filter(x=>x.diff>0).sort((a,b)=>b.diff-a.diff);
}
function growth(platform){
  const panel=el(content,'section',null,'growth');
  const metrics=el(panel,'div',null,'figures');
  function figure(title,pts,theme){
    if(!pts.length)return;
    const card=el(metrics,'div',null,'figure '+theme);
    card.append(glyph(theme==='blue'?'eye':'person'));
    el(card,'span',title);
    spark(card,pts);
    el(card,'strong',format(pts.at(-1).y));
    const c=changeOf(pts);
    if(!c){el(card,'p','Один замер · '+stamp(pts[0].x)+' МСК');return}
    const pct=c.start.y&&c.diff?'  ·  '+signed(c.diff/c.start.y*100)+'%':'';
    el(card,'b',c.diff?signed(c.diff)+pct:'Без изменений',direction(c.diff));
    el(card,'p','Было '+format(c.start.y));
    el(card,'p',c.range,'event');
  }
  const views=seriesOf(platform.timeline,'views');
  if(views.length)figure('Просмотры канала',views,'blue');
  else{
    const rows=new Map(),posts=platform.items.filter(p=>p.hist?.some(h=>Number.isFinite(h.views)));
    for(const post of posts)for(const h of post.hist){
      if(!Number.isFinite(h.views))continue;
      if(!rows.has(h.t))rows.set(h.t,new Map());
      rows.get(h.t).set(post.id,h.views);
    }
    const totals=[...rows].filter(([,r])=>r.size===posts.length).map(([t,r])=>({t,views:[...r.values()].reduce((a,b)=>a+b,0)}));
    figure('Просмотры публикаций · '+posts.length,seriesOf(totals,'views'),'blue');
  }
  figure('Подписчики',seriesOf(platform.timeline,'subs'),'purple');
  if(!metrics.childElementCount)el(panel,'p','За выбранный период нет замеров. Выбери другой период.');
  if(!platform.ok||Date.now()-Date.parse(platform.at)>dayMs)el(panel,'p','Свежих данных нет. Последний замер · '+date(platform.at),'down');
  const top=leaders(platform).slice(0,3);
  if(!top.length)return;
  const list=el(panel,'article',null,'leaders');
  el(list,'h3','Лидеры по приросту просмотров');
  for(const item of top)growthRow(list,item,selected);
  el(list,'p','У канала и роликов разные часы замеров. Прирост роликов может отличаться от общего.','caption');
}
function growthRow(list,item,platform){
  const row=el(list,'div',null,'ranked');
  cover(row,item.post,platform);
  const text=el(row,'div');
  const link=el(text,/^https:\/\//.test(item.post.url)?'a':'span',readable(item.post.title),'post-name');
  if(link.tagName==='A'){link.href=item.post.url;link.target='_blank';link.rel='noopener noreferrer'}
  el(text,'b',signed(item.diff),direction(item.diff));
  el(text,'span',' · '+format(item.start.y)+' → '+format(item.end.y),'before-after');
  el(text,'p',item.range,'event');
}
const readKey='revaro.owner.activity.v1';
let readAt=0;
try{readAt=Number(localStorage.getItem(readKey))||0}catch{}
function activity(){
  const events=[];
  for(const [id,p] of Object.entries(data.own)){
    for(const [key,name] of [['views','Просмотры канала'],['subs','Подписчики']]){
      const points=p.timeline.filter(x=>Number.isFinite(x[key])&&Number.isFinite(Date.parse(x.t)))
        .map(x=>({x:Date.parse(x.t),y:x[key]})).sort((a,b)=>a.x-b.x);
      for(let i=1;i<points.length;i++){
        const c=changeOf([points[i-1],points[i]]);
        if(c.diff&&c.end.x>=Date.now()-2*dayMs)events.push({...c,id,name});
      }
    }
  }
  return events.sort((a,b)=>b.end.x-a.end.x||Math.abs(b.diff)-Math.abs(a.diff));
}
const dayTitle=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',timeZone:'Europe/Moscow'});
function notifications(){
  const events=activity();
  const count=events.filter(e=>e.end.x>readAt).length;
  const bar=el(content,'div',null,'tools inbox');
  el(bar,'p','За 48 часов · МСК');
  const mark=button(bar,'Отметить все прочитанными',()=>{
    readAt=Math.max(readAt,events[0]?.end.x||0);
    try{localStorage.setItem(readKey,String(readAt))}catch{}
    render();
  });
  mark.disabled=!count;
  const tabs=el(content,'div',null,'tools');
  const pane=el(content,'div');
  const modes=[['all','Все'],['new','Новые · '+count],['posts','По роликам']];
  const filters=modes.map(([id,name])=>button(tabs,name,()=>draw(id)));
  function draw(mode){
    pane.replaceChildren();
    filters.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(modes[i][0]===mode)));
    if(mode==='posts'){
      const changes=[];
      for(const [platform,p] of Object.entries(data.own))for(const post of p.items){
        const points=(post.hist||[]).filter(h=>Number.isFinite(h.views)&&Date.parse(h.t)>=Date.now()-2*dayMs)
          .map(h=>({x:Date.parse(h.t),y:h.views})).sort((a,b)=>a.x-b.x);
        const c=changeOf(points);
        if(c?.diff)changes.push({platform,post,...c});
      }
      el(pane,'p',changes.length?'Изменение просмотров между первым и последним замерами за 48 часов. Сначала самые большие изменения.':'Нет роликов с изменением просмотров и двумя замерами за 48 часов.');
      moreList(pane,changes.sort((a,b)=>Math.abs(b.diff)-Math.abs(a.diff)),6,(root,c)=>{
        const row=el(root,'article',null,'video-alert');
        el(row,'small',labels[c.platform]);growthRow(row,c,c.platform);
      });
      return;
    }
    const groups=new Map();
    for(const e of events){
      if(mode==='new'&&e.end.x<=readAt)continue;
      const day=dayTitle.format(e.end.x);
      const key=day+e.id+e.name;
      if(!groups.has(key))groups.set(key,{day,rows:[]});
      groups.get(key).rows.push(e);
    }
    if(!groups.size)el(pane,'p',mode==='new'?'Новых уведомлений нет.':'Нет изменений в замерах каналов за 48 часов.');
    let heading;
    for(const {day,rows} of groups.values()){
      if(heading!==day){el(pane,'h2',day);heading=day}
      const latest=rows[0],first=rows.at(-1);
      const diff=latest.end.y-first.start.y;
      const card=el(pane,'article',null,'activity');
      const fresh=rows.filter(e=>e.end.x>readAt).length;
      el(card,'small',labels[latest.id]+(fresh?' · Новых '+fresh:''));
      const line=el(card,'div',null,'inbox-metric');
      el(line,'b',latest.name);
      el(line,'strong',diff?signed(diff):'Без изменений',direction(diff));
      el(card,'p',format(first.start.y)+' → '+format(latest.end.y));
      el(card,'p',stamp(first.start.x)+' → '+stamp(latest.end.x)+' МСК','caption');
      if(rows.length>1){
        const log=details('История изменений · '+rows.length,card);
        for(const e of rows){
          el(log,'p',e.range,'caption');
          el(log,'b',format(e.start.y)+' → '+format(e.end.y)+'  ('+signed(e.diff)+')',direction(e.diff));
        }
      }
      button(card,'Открыть '+labels[latest.id]+' ↗',()=>{
        selected=latest.id;active='Обзор';days=Date.now()-first.start.x>dayMs?7:1;render();content.scrollIntoView();
      });
    }
  }
  draw('all');
  el(content,'p','Счётчик учитывает отдельные изменения каналов. Отметки о прочтении сохраняются в этом браузере.','caption');
}
