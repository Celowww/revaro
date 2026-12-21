'use strict';
function glyph(name){
  const paths={
    'Обзор':'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
    'Задания':'M9 5H4v16h16V5h-5 M9 3h6v4H9z M8 14l3 3 5-6',
    'Уведомления':'M5 10a7 7 0 0 1 14 0v5l2 3H3l2-3z M10 21h4',
    'Сравнение':'M3 20h18 M5 16V9h5v7 M14 16V4h5v12',
    'Конкуренты':'M20 11a9 9 0 1 1-8-8 M16 12a4 4 0 1 1-4-4 M12 12l9-9 M17 3v4h4',
    'Банк тем':'M9 18h6 M10 21h4 M9 15C1 9 7 3 12 3s11 6 3 12',
    'Режиссёр':'M3 9h18v11H3z M3 9l-1-5 18-2 1 5z M7 4l3 4 M14 3l3 4 M9 13h6',
    'Баттл':'M6 3h12v6a6 6 0 0 1-12 0z M6 5H2q0 7 5 7 M18 5h4q0 7-5 7 M12 15v5 M7 21h10',
    external:'M6 18 18 6 M6 6h12v12',
    eye:'M2 12Q12-3 22 12Q12 27 2 12Z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    person:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21v-2a8 5 0 0 1 16 0v2',
    reload:'M20 10a8 8 0 1 0-2 8 M20 4v6h-6'
  };
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  for(const [key,value] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':1.8,'stroke-linejoin':'round','stroke-linecap':'round','aria-hidden':true,class:'icon'}))svg.setAttribute(key,value);
  const path=document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d',paths[name]);svg.append(path);
  return svg;
}
function spark(card,pts){
  if(pts.length<2)return;
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 160 42');svg.setAttribute('class','spark');svg.setAttribute('aria-hidden','true');
  const line=document.createElementNS(svg.namespaceURI,'polyline');
  const lo=Math.min(...pts.map(p=>p.y)),hi=Math.max(...pts.map(p=>p.y));
  line.setAttribute('points',pts.map(p=>[2+156*(p.x-pts[0].x)/(pts.at(-1).x-pts[0].x||1),hi===lo?21:39-36*(p.y-lo)/(hi-lo)].join(',')).join(' '));
  svg.append(line);card.append(svg);
}
function scoreboard(rows){
  const table=el(content,'table',null,'scores');
  const head=table.createTHead().insertRow();
  el(head,'th','Критерий');
  const key=el(content,'div',null,'score-key');
  table.before(key);
  rows.forEach((r,i)=>{
    const th=el(head,'th');
    el(th,'span',r.name);
    el(th,'small','№ '+(i+1));
    const item=el(key,'span');
    el(item,'b','№ '+(i+1)+'  ');
    item.append(r.name);
  });
  const body=table.createTBody();
  function row(label,j,w){
    const tr=body.insertRow();
    const name=el(tr,'th',label);name.scope='row';
    el(name,'small',w?'Вес '+w+'%':'Из 100');
    const values=rows.map(r=>w?r.scores[j]:r.total);
    values.forEach(v=>{
      const ok=w?validScore(v):Number.isFinite(v);
      const td=tr.insertCell();
      if(!ok){td.textContent='—';return}
      if(v===Math.max(...values.filter(w?validScore:Number.isFinite)))td.className='best';
      el(td,'b',format(v));
      const bar=el(td,'progress');bar.max=w?10:100;bar.value=v;
      bar.setAttribute('aria-label',label+' · '+rows[td.cellIndex-1].name);
    });
  }
  row('Итог');
  rubric.forEach(([name,w],j)=>row(name,j,w));
}
