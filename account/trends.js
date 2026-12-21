'use strict';
let days="today", plotId=0;
const tones={views:'#82b3ff',plays:'#52d9c2',subs:'#b9a2ff',likes:'#ff93b2',comments:'#ffc170',shares:'#59d5f7'};
function seriesOf(rows,key) {
  const valid=rows.filter(p=>Number.isFinite(p[key])&&Number.isFinite(Date.parse(p.t)))
    .map(p=>({x:Date.parse(p.t),y:p[key]})).sort((a,b)=>a.x-b.x);
  if(days==='today'){
    const offset=3*3600000;
    const midnight=Math.floor((Date.now()+offset)/86400000)*86400000-offset;
    return valid.filter(p=>p.x>=midnight);
  }
  return days ? valid.filter(p=>p.x>=valid.at(-1).x-days*86400000) : valid;
}
function delta(parent,points) {
  if(points.length<2) return el(parent,'span',points.length?'Один замер':'Нет данных','change');
  const start=points[0].y, diff=points.at(-1).y-start;
  const percent=start?Math.abs(diff/start*100):0;
  const amount=percent>0&&percent<.1?'<0,1':format(percent);
  el(parent,'b',!diff?'→ Без изменений':(diff>0?'↗ +':'↘ −')+format(Math.abs(diff))+
    (start?' · '+(diff>0?'+':'−')+amount+'%':''),'change '+(diff>0?'up':diff<0?'down':''));
}
function plot(parent,rows,keys) {
  const available=Object.keys(keys).filter(k=>seriesOf(rows,k).length);
  if(!available.length)return;
  const root=el(parent,'div',null,'plot');
  function draw(key) {
    root.replaceChildren();
    const color=tones[key]||'#82b3ff';
    root.style.setProperty('--tone',color);
    const tools=el(root,'div',null,'tools');
    for(const k of available) button(tools,keys[k],()=>draw(k),k===key).style.setProperty('--tone',tones[k]||'#82b3ff');
    const pts=seriesOf(rows,key), first=pts[0],last=pts.at(-1);
    el(root,'strong',format(last.y),'total');
    delta(root,pts);
    if(pts.length<2) return el(root,'p','График появится после второго замера.');
    const low=Math.min(...pts.map(p=>p.y)), high=Math.max(...pts.map(p=>p.y));
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    function shape(tag,attrs) {
      const n=document.createElementNS(svg.namespaceURI,tag);
      for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);
      svg.append(n);
      return n;
    }
    const width=Math.max(260,Math.min(960,root.clientWidth||320));
    svg.setAttribute('viewBox','0 0 '+width+' 145');
    svg.setAttribute('aria-label',keys[key]+' от '+format(first.y)+' до '+format(last.y));
    svg.setAttribute('role','img');
    root.append(svg);
    const id='fill-'+ ++plotId;
    const gradient=shape('linearGradient',{id,x1:'0%',x2:'0%',y1:'0%',y2:'100%'});
    for(const [offset,opacity] of [[0,.32],[1,.015]])
      gradient.append(shape('stop',{offset,'stop-color':color,'stop-opacity':opacity}));
    const x=p=>6+(width-12)*(p.x-first.x)/(last.x-first.x||1);
    const y=p=>high===low?72:120-98*(p.y-low)/(high-low);
    for(const line of [22,71,120]) shape('path',{d:'M0 '+line+' H'+width,stroke:'#383c45','stroke-dasharray':'4 4'});
    const line=pts.map(p=>x(p)+','+y(p)).join(' ');
    shape('polygon',{points:'6,138 '+line+' '+x(last)+',138',fill:'url(#'+id+')'});
    shape('polyline',{points:line,fill:'none',stroke:color,'stroke-width':2.6,'stroke-linejoin':'round'});
    const guide=shape('line',{y1:10,y2:138,stroke:color,opacity:.45,'stroke-dasharray':'3 4'});
    const marker=shape('circle',{r:5,fill:color,stroke:'#101215','stroke-width':2});
    const stamp=el(root,'div',null,'axis');
    el(stamp,'span',date(first.x));el(stamp,'span',date(last.x));
    const info=el(root,'p');
    function point(i){
      const p=pts[i];
      guide.setAttribute('x1',x(p));guide.setAttribute('x2',x(p));
      slider.value=i;
      marker.setAttribute('cx',x(p));marker.setAttribute('cy',y(p));
      info.textContent=date(p.x)+'  ·  '+format(p.y)+'  ·  '+(i+1)+' из '+pts.length;
    }

    svg.onpointermove=svg.onpointerdown=e=>{
      const r=svg.getBoundingClientRect(),at=(e.clientX-r.left)*width/r.width;
      point(pts.reduce((a,p,i)=>Math.abs(x(p)-at)<Math.abs(x(pts[a])-at)?i:a,0));
    };
    const slider=el(root,'input');
    slider.type='range';slider.min=0;slider.max=pts.length-1;slider.value=slider.max;
    slider.setAttribute('aria-label','Выбрать замер');
    point(pts.length-1);
    slider.oninput=()=>point(Number(slider.value));
  }
  draw(available[0]);
}
const periodChoices=[['today','Сегодня'],[1,'24 часа'],[7,'7 дней'],[30,'30 дней'],[0,'Всё время']];
function trends(platform) {
  const period=el(content,'div',null,'tools period');
  for(const [d,title] of periodChoices)
    button(period,title,()=>{days=d;render()},days===d);
  growth(platform);
  const panel=details('Графики и другие показатели');
  const posts=platform.items.filter(p=>p.hist?.some(x=>Number.isFinite(x.views)));
  const sums=new Map();
  for(const post of posts){
    const points=new Map(post.hist.map(p=>[p.t,p]));
    for(const [t,p] of points){
      if(!sums.has(t))sums.set(t,{t});
      const row=sums.get(t);
      for(const key of ['plays','likes','comments']){
        const n=p[key==='plays'?'views':key];
        if(!Number.isFinite(n))continue;
        row[key]=(row[key]||0)+n;
        row[key+'Count']=(row[key+'Count']||0)+1;
      }
    }
  }
  for(const row of sums.values()){
    for(const key of ['plays','likes','comments'])if(row[key+'Count']!==posts.length)delete row[key];
  }
  plot(panel,[...platform.timeline,...sums.values()],{views:'Просмотры канала',plays:'Просмотры постов',subs:'Подписчики',likes:'Лайки',comments:'Комментарии'});
  if(posts.length)el(panel,'p','Для показателей постов сравниваются одни и те же публикации ('+posts.length+').');
  el(panel,'p','Изменение между первым и последним замерами за выбранный период. Проведи по графику, чтобы увидеть значения.');
}
function postChart(box,post){
  plot(box,post.hist||[],{views:'Просмотры',likes:'Лайки',comments:'Комментарии',shares:'Пересылки',avp_pct:'Просмотрено, %'});
}
