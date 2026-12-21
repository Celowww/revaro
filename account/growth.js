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
    el(card,'span',title);
    el(card,'strong',format(pts.at(-1).y));
    const c=changeOf(pts);
    if(!c){el(card,'p','Один замер · '+stamp(pts[0].x)+' МСК');return}
    const pct=c.start.y&&c.diff?'  ·  '+signed(c.diff/c.start.y*100)+'%':'';
    el(card,'b',c.diff?signed(c.diff)+pct:'Без изменений',direction(c.diff));
    el(card,'p','Было '+format(c.start.y)+' → стало '+format(c.end.y));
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
  el(list,'h3','Какие публикации выросли');
  el(list,'p','По приросту просмотров. Канал и публикации обновляются отдельно.');
  for(const item of top){
    const row=el(list,'div',null,'leader');
    const text=el(row,'div');
    const title=item.post.title||item.post.id;
    const link=el(text,/^https:\/\//.test(item.post.url)?'a':'span',title);
    if(link.tagName==='A'){link.href=item.post.url;link.target='_blank';link.rel='noopener noreferrer'}
    el(text,'p',item.range,'event');
    const count=el(row,'div');
    el(count,'b',signed(item.diff),'up');
    el(count,'p',format(item.start.y)+' → '+format(item.end.y),'event');
  }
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
function notifications(){
  const events=activity();
  const bar=el(content,'div',null,'tools');
  el(bar,'p','Изменения за 48 часов · время московское');
  const mark=button(bar,'Отметить прочитанными',()=>{
    readAt=events[0]?.end.x||readAt;
    try{localStorage.setItem(readKey,String(readAt))}catch{}
    render();
  });
  mark.disabled=!events.some(e=>e.end.x>readAt);
  if(!events.length)el(content,'p','За это время изменений в замерах каналов нет.');
  for(const e of events){
    const card=el(content,'article',null,'activity');
    el(card,'small',(e.end.x>readAt?'● Новое · ':'')+labels[e.id]);
    el(card,'h3',e.name+'  '+signed(e.diff),direction(e.diff));
    el(card,'p',format(e.start.y)+' → '+format(e.end.y)+'  ·  '+e.range);
    button(card,'Открыть канал',()=>{selected=e.id;active='Обзор';days=Date.now()-e.end.x>dayMs?7:1;render()});
  }
}
