'use strict';
let days=7;
function seriesOf(rows,key) {
  const valid=rows.filter(p=>Number.isFinite(p[key])&&Number.isFinite(Date.parse(p.t)))
    .map(p=>({x:Date.parse(p.t),y:p[key]})).sort((a,b)=>a.x-b.x);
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
    const tools=el(root,'div',null,'tools');
    for(const k of available) button(tools,keys[k],()=>draw(k),k===key);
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
    const color=last.y===first.y?'#ffb937':last.y>first.y?'#53e1ac':'#ff817e';
    const x=p=>6+(width-12)*(p.x-first.x)/(last.x-first.x||1);
    const y=p=>high===low?72:120-98*(p.y-low)/(high-low);
    for(const line of [22,71,120]) shape('path',{d:'M0 '+line+' H'+width,stroke:'#383c45','stroke-dasharray':'4 4'});
    const line=pts.map(p=>x(p)+','+y(p)).join(' ');
    shape('polygon',{points:'6,138 '+line+' '+x(last)+',138',fill:color,opacity:.09});
    shape('polyline',{points:line,fill:'none',stroke:color,'stroke-width':2.6,'stroke-linejoin':'round'});
    const marker=shape('circle',{r:5,fill:color,stroke:'#101215','stroke-width':2});
    const stamp=el(root,'div',null,'axis');
    el(stamp,'span',date(first.x));el(stamp,'span',date(last.x));
    const info=el(root,'p');
    function point(i){
      const p=pts[i];
      marker.setAttribute('cx',x(p));marker.setAttribute('cy',y(p));
      info.textContent=date(p.x)+'  ·  '+format(p.y)+'  ·  '+(i+1)+' из '+pts.length;
    }
    point(pts.length-1);
    svg.onpointermove=svg.onpointerdown=e=>{
      const r=svg.getBoundingClientRect(),at=(e.clientX-r.left)*width/r.width;
      point(pts.reduce((a,p,i)=>Math.abs(x(p)-at)<Math.abs(x(pts[a])-at)?i:a,0));
    };
    const slider=el(root,'input');
    slider.type='range';slider.min=0;slider.max=pts.length-1;slider.value=slider.max;
    slider.setAttribute('aria-label','Выбрать замер');
    slider.oninput=()=>point(Number(slider.value));
  }
  draw(available[0]);
}
function trends(platform) {
  const period=el(content,'div',null,'tools period');
  for(const [d,title] of [[1,'24 часа'],[7,'7 дней'],[30,'30 дней'],[0,'Всё время']])
    button(period,title,()=>{days=d;render()},days===d);
  const panel=el(content,'article');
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
  el(content,'h2','Публикации · '+format(platform.posts));
}
function postChart(box,post){
  plot(box,post.hist||[],{views:'Просмотры',likes:'Лайки',comments:'Комментарии',shares:'Пересылки',avp_pct:'Просмотрено, %'});
}
