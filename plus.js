window.Plus=(()=>{
 const garageEnabled=Boolean(window.RV_MODELS);
 const cars=window.REVARO_DATA.cars, get=id=>cars.find(c=>c.id===id);
 const money=n=>n.toLocaleString('ru-RU')+' ₽', name=c=>c.groupName+' · '+c.genShort.split(' ·')[0]+' · '+c.tabLabel;
 const img=c=>window.RevaroLights.specFor(c).src;
 const btn=(key,text,id='')=>`<button type="button" data-plus="${key}" data-ref="${id}">${text}</button>`;
 const link=(url,title)=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${title}</a>`;
 const sounds=[
 [/^bmw-m5-f90/,'f90','BMW M5 F90','mjrk.39','https://commons.wikimedia.org/wiki/File%3ABMW_M5_F90_-_engine_and_exhaust_sound_%28YouTube_GMtRzIc0tP4%29.opus'],
 [/^amg-e63/,'e63','Mercedes-AMG E 63 S','Wikimedia Commons','https://commons.wikimedia.org/wiki/File:Mercedes-Benz_E63_AMG_-_engine_and_exhaust_sound_(YouTube_xgud4Ao26co).opus'],
 [/^amg-c63/,'c63','Mercedes-AMG C 63 S','Wikimedia Commons','https://commons.wikimedia.org/wiki/File:Mercedes-Benz_Black_Series_-_engine_and_exhaust_sound_(YouTube_xvpyuxUe71A).opus'],
 [/^audi-rs7/,'rs7','Audi RS 7','Wikimedia Commons','https://commons.wikimedia.org/wiki/File:Audi_RS7_-_engine_and_exhaust_sound_(YouTube_yhPxJkpXjcc).opus'],
 [/^audi-rs4/,'rs4','Audi RS 4 · Milltek','Wikimedia Commons','https://commons.wikimedia.org/wiki/File:Audi_RS4_with_Milltek_exhaust_-_engine_and_exhaust_sound_(YouTube_ujv2iRp8MYw).opus'],
 [/^porsche-911-991/,'991','Porsche 911 · 991','ThePetrolHeart','https://commons.wikimedia.org/wiki/File%3APorsche_991_-_engine_and_exhaust_sound_%28YouTube_dIqHpt2gySA%29.opus'],
 [/^porsche-911-(992|gt3-rs)/,'992','Porsche 911 · 992','Mr.Alexandre','https://commons.wikimedia.org/wiki/File%3APorsche_992_-_engine_and_exhaust_sound_%28YouTube_PqvY5ONBjxw%29.opus'],
 [/^ferrari-458$/,'458','Ferrari 458 Italia','FiExhaust','https://commons.wikimedia.org/wiki/File%3AFerrari_458_Italia_with_Fi_Exhaust_-_engine_and_exhaust_sound_%28YouTube_bGvBhSWv1dw%29.opus'],
 [/^ferrari-812$/,'812','Ferrari 812 Superfast','Hungarian Supercar Spotters','https://commons.wikimedia.org/wiki/File%3AFerrari_812_Superfast_-_engine_and_exhaust_sound_%28YouTube_UbQ5e4z5WXc%29.opus'],
 [/^nissan-gtr/,'gtr','Nissan GT-R R35','Wikimedia Commons','https://commons.wikimedia.org/wiki/File:Nissan_GT-R_with_Fi_Exhaust_-_engine_and_exhaust_sound_(YouTube_FC-YlgfD7sc).opus']
 ];
 const sound=c=>sounds.find(([pattern])=>pattern.test(c.id));
 const vesta='https://static.lada.ru/files/brochures/models_pdf/2025/Vesta-brochures.pdf#page=35';
 const specs=[
 [/^lada-vesta-ng-sportline$/,4426,1774,1478,"https://storage.yandexcloud.net/cars-main/ftp/746/sportivnye/310020d1-61b4-4574-b836-60c27faa1552.pdf#page=8"],
 [/^lada-vesta-ng-sport$/,4426,1774,1478,"https://www.drom.ru/catalog/lada/vesta_sport/specs/dimensions/"],
 [/^lada-vesta-dorest-sedan$/,4410,1764,1497,"https://static.lada.ru/files/manuals/lada_vesta_re_28_02_2019.pdf#page=136"],
 [/^lada-vesta-dorest-sw$/,4410,1764,1508,"https://static.lada.ru/files/manuals/lada_vesta_re_28_02_2019.pdf#page=136"],
 [/^lada-vesta-dorest-cross$/,4424,1785,1526,"https://static.lada.ru/files/manuals/lada_vesta_re_28_02_2019.pdf#page=136"],
 [/^lada-vesta-dorest-sw-cross$/,4424,1785,1537,"https://static.lada.ru/files/manuals/lada_vesta_re_28_02_2019.pdf#page=136"],
 [/^lada-vesta-dorest-sport$/,4420,1774,1478,"https://www.drom.ru/catalog/lada/vesta_sport/specs/dimensions/"],
 [/^bmw-m5-f90-lci-cs$/,5001,1903,1468,"https://www.press.bmwgroup.com/poland/article/attachment/T0324978PL/470974#page=1"],
 [/^bmw-m5-f90-pre-comp$/,4966,1903,1469,"https://www.press.bmwgroup.com/global/article/attachment/T0280678EN/412670#page=1"],
 [/^bmw-m5-f10-.*$/,4910,1891,1456,"https://www.press.bmwgroup.com/global/article/attachment/T0122682EN/178942#page=1"],
 [/^porsche-911-992-2-gts$/,4553,1852,1296,"https://newsroom.porsche.com/dam/jcr%3Aedc58e9d-b613-49a7-ab54-000fc797f228/pag-911-carrera-gts-en.pdf.PDF#page=4"],
 [/^porsche-911-992-2-gt3$/,4570,1852,1279,"https://pnr-prd2-pub2.newsroom.porsche.com/dam/jcr%3Aca1882c7-1588-4a2e-995c-fe19ef1281fc/pag-911-gt3-pdk-en.pdf#page=3"],
 [/^porsche-911-992-2-turbo-s$/,4551,1900,1305,"https://newsroom.porsche.com/dam/jcr%3Ab04b80fa-7e7a-42ed-b6c3-8f7e06ae167d/Vehicle%20information%20911%20Turbo%20S%20S-GO%204313.pdf#page=11"],
 [/^porsche-911-gt3-rs-.*$/,4572,1900,1322,"https://www.porsche.com/germany/models/911/911-gt3-rs/911-gt3-rs/"],
 [/^porsche-911-992-1-carrera$/,4519,1852,1298,"https://www.drom.ru/catalog/porsche/911/456584/"],
 [/^porsche-911-992-1-turbo-s$/,4535,1900,1300,"https://www.drom.ru/catalog/porsche/911/284153/"],
 [/^porsche-911-992-1-gt3$/,4573,1852,1279,"https://www.drom.ru/catalog/porsche/911/319834/"],
 [/^porsche-911-991-2-carrera-s$/,4499,1808,1296,"https://www.drom.ru/catalog/porsche/911/169394/"],
 [/^porsche-911-991-2-turbo-s$/,4507,1880,1297,"https://www.drom.ru/catalog/porsche/911/169390/"],
 [/^porsche-911-991-2-gt3$/,4562,1852,1271,"https://www.drom.ru/catalog/porsche/911/181625/"],
 [/^changan-cs75-iv-import$/,4770,1910,1705,"https://changanauto.ru/storage/model/booklet/changan/2025/%D0%9B%D0%B8%D1%81%D1%82%D0%BE%D0%B2%D0%BA%D0%B0%20CS75Plus%20IV%202025.pdf#page=1"],
 [/^changan-cs75-plus-pred.*$/,4710,1865,1710,"https://changanauto.ru/storage/model/booklet/changan/2025/%D0%9B%D0%B8%D1%81%D1%82%D0%BE%D0%B2%D0%BA%D0%B0_CS75PLUS%202025-%D1%81%D0%B6%D0%B0%D1%82%D1%8B%D0%B9.pdf#page=1"],
 [/^changan-cs75-iii-20t$/,4710,1865,1710,"https://changanauto.ru/storage/model/booklet/changan/2025/%D0%9B%D0%B8%D1%81%D1%82%D0%BE%D0%B2%D0%BA%D0%B0%20CS75Plus%20III%202025.pdf#page=1"],
 [/^changan-cs75-i-dorest$/,4640,1850,1705,"https://www.drom.ru/catalog/changan/cs75/specs/dimensions/"],
 [/^changan-cs75-ii-fl$/,4640,1850,1705,"https://www.drom.ru/catalog/changan/cs75/specs/dimensions/"],
 [/^jetour-shanhai-t2-2wd$/,4785,2006,1875,"https://www.eautoexport.com/cars/jetour-shanhai-t2-2025-exuy830a1ced6ac5"],
 [/^jetour-shanhai-t2-4wd$/,4785,2006,1880,"https://auto.ru/catalog/cars/jetour/shanhai_t2/24020922/24020926/specifications/24020926_24037230_24037228/"],
 [/^volga-k50-new-.*$/,4770,1895,1689,"https://auto.ru/catalog/cars/volga/k50/25156607/25156611/specifications/25156611_25156616_25156612/"],
 [/^skoda-karoq-kitay-.*$/,4432,1841,1614,"https://www.drom.ru/catalog/skoda/karoq/specs/dimensions/"],
 [/^skoda-karoq-eu-sportline$/,4384,1841,1612,"https://cdn.skoda-storyboard.com/2025/06/TD-Karoq-en_3b99ca62.pdf"],
 [/^skoda-karoq-dorest-.*$/,4382,1841,1603,"https://www.drom.ru/catalog/skoda/karoq/specs/dimensions/"],
 [/^lada-niva-bronto-tehno-.*$/,3675,1770,1765,"https://auto.ru/catalog/cars/vaz/niva_legend/25081229/25158420/specifications/25158420_25158423_25158421/"],
 [/^lada-niva-bronto-(luxe|prestige|dorest)$/,3680,1740,1690,"https://www.drom.ru/catalog/lada/niva_bronto/specs/dimensions/"],
 [/^li-l6-ultra$/,4935,1960,1735,"https://www.drom.ru/catalog/li/l6/568799/"],

 [/^bmw-m5-g90/,5096,1970,1510,'https://www.bmw.co.uk/en/compare-bmw-models.html/5/G90/M5XS/A/content.q'],
 [/^bmw-m5-f90-lci-comp$/,4983,1903,1469,'https://www.press.bmwgroup.com/france/article/attachment/T0309495FR/452671'],
 [/^bmw-m5-f90-pre-base/,4966,1903,1473,'https://www.press.bmwgroup.com/global/article/attachment/T0295532EN/430426'],
 [/^bmw-m5-g99/,5096,1970,1516,'https://www.bmw.co.uk/en/all-models/m-models/m5-series/m5-series-touring-2024-g99.html'],
 [/^porsche-911-992-2-carrera$/,4542,1852,1302,'https://www.porsche.com/uk/models/911/carrera-models/911-carrera/'],
 [/^lada-vesta-ng-sedan$/,4440,1764,1496,vesta],
 [/^lada-vesta-ng-sw$/,4440,1764,1500,vesta],
 [/^lada-vesta-ng-(sw-)?cross$/,4445,1785,1522,vesta],
 [/^lada-azimut-/,4416,1838,1607,'https://cardir.ru/lada/azimut/gabarity/'],
 [/^jetour-t2-/,4785,2006,1880,'https://jetour-ru.com/models/t2'],
 [/^volga-k50-(?!new)/,4770,1895,1689,'https://volga.auto/models/volga-k50/'],
 [/^skoda-karoq-eu-15tsi/,4390,1841,1603,'https://cdn.skoda-storyboard.com/2025/06/TD-Karoq-en_3b99ca62.pdf'],
 [/^changan-cs75-plus-new/,4770,1910,1705,'https://changanauto.ru/storage/model/booklet/changan/2025/Листовка%20CS75Plus%20IV%202025.pdf']
 ];
 const dim=c=>specs.find(([pattern])=>pattern.test(c.id));
 const dialog=document.createElement('dialog');
 dialog.id='rvLab'; dialog.setAttribute('aria-labelledby','rvTitle');
 document.body.append(dialog);
 let api,cleanup;
 function show(title,html){
 cleanup?.();cleanup=null;dialog.oninput=null; dialog.innerHTML=`<header><div><small>REVARO &nbsp; / &nbsp; ПАРКИНГ</small><h2 id="rvTitle">${title}</h2></div>${btn('exit','Закрыть')}</header><section>${html}</section>`;
 if(!dialog.open)dialog.showModal();
 dialog.scrollTop=0;
 }
 dialog.onclose=()=>{if(!dialog.open){cleanup?.();cleanup=null;dialog.replaceChildren()}};
 dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
 const $=s=>dialog.querySelector(s);
 const options=(list,id)=>list.map(c=>`<option value="${c.id}" ${c.id===id?'selected':''}>${name(c)}</option>`).join('');
 function sizes(a,b){
 const available=cars.filter(dim);
 show('Сравнить габариты',`<div class="rvPair">${[a,b].map((c,i)=>`<label>Авто ${i+1}<select>${options(available,c.id)}</select></label>`).join('')}</div>
 <div id="rvSizes"></div><p>Масштаб общий. Контуры условные, ширина без зеркал. Для объединённых версий указаны габариты одного кузова, для GTS — купе. У Vesta высота зависит от антенны, указано меньшее значение.</p>`);
 const menus=[...dialog.querySelectorAll('select')];
 function paint(){
 const pair=menus.map(s=>get(s.value)),data=pair.map(dim);
 const max=Math.max(...data.map(x=>x[1])),k=620/max;
 const profiles=pair.map((c,i)=>{
 const [,l,w,h]=data[i],color=i?'#80dfff':'#ffb537';
 const roof=c.bodyType==='Седан'?'Q48 0 59 0 Q68 0 79 31 L96 36':c.bodyType==='Купе'?'Q48 0 56 0 Q68 0 92 42 L97 44':'Q42 0 55 0 L88 1 Q94 4 97 38';
 return `<g transform="translate(40 275)" fill="${color}" stroke="${color}" fill-opacity=".12" stroke-width="1.7">
 <g transform="scale(${l*k/100} ${h*k/100}) translate(0 -100)"><path vector-effect="non-scaling-stroke" d="M0 79 L.4 59 L2 55 Q3 42 23 35 L34 11 Q36 6 40 4 ${roof} Q99 38 99 53 L100 61 L99 80 L89 85 C89 48 73 48 73 85 L27 85 C27 48 11 48 11 85 L1 82Z"/><path fill="none" stroke-opacity=".68" vector-effect="non-scaling-stroke" d="M27 35 L37 12 Q41 6 49 6 L49 34 Z M51 6 Q63 5 68 19 L74 33 L51 34 Z M1 55 L9 55 L6 49 M92 47 L99 47 M49 35 L49 80"/></g>
 ${[.19,.81].map(f=>`<circle cx="${l*k*f}" cy="${-315*k}" r="${315*k}"/>`).join('')}
 <path class="rvTrace" d="M0 10v12M0 ${16+i*18}h${l*k}m0 -6v12"/></g>`;
 }).join('');
 $('#rvSizes').innerHTML=`<svg viewBox="0 0 700 330" aria-hidden="true">${profiles}</svg>
 ${['Длина','Ширина','Высота'].map((t,i)=>{const u=data[0][i+1],v=data[1][i+1];return `<div class="rvMetrics"><b>${u}</b><span>${t} · Δ ${Math.abs(u-v)} мм</span><b>${v}</b></div>`}).join('')}
 <div class="rvPair">${data.map((d,i)=>link(d[4],'Источник '+(i+1)+' · '+pair[i].groupName)).join('')}</div>`;
 }
 menus.forEach(s=>s.onchange=paint);paint();
 }
 function duel(a,b){
  const [x,y]=[a,b].sort((u,v)=>u.priceNum-v.priceNum),gap=y.priceNum-x.priceNum;
  const pct=x.priceNum?Math.round(100*gap/x.priceNum):0;
  const delta=x.hp&&y.hp?y.hp-x.hp:null;
  const fuel=(x.ownership?.consumption&&y.ownership?.consumption)?+(y.ownership.consumption-x.ownership.consumption).toFixed(1):0;
  const tags=[];
  if(delta)tags.push((delta>0?'+':'−')+Math.abs(delta)+' л.с.');
  if(x.drive!==y.drive)tags.push(y.drive);
  if(x.kpp!==y.kpp)tags.push(y.kpp);
  if(fuel)tags.push((fuel>0?'+':'−')+Math.abs(fuel)+' л/100 км');
  let verdict='По цифрам версии близки — смотри комплектацию и состояние.';
  if(gap===0)verdict='Цены совпадают — выбирай по приводу, коробке и состоянию.';
  else if(delta!==null&&delta<0)verdict=x.groupName+' '+x.tabLabel+' дешевле и мощнее на '+Math.abs(delta)+' л.с.';
  else if(delta>0&&gap/x.priceNum<=delta/x.hp)verdict='Доплата за '+y.groupName+' '+y.tabLabel+' оправдана прибавкой мощности.';
  else if(!/полн/i.test(x.drive)&&/полн/i.test(y.drive))verdict='Переплату стоит брать ради полного привода.';
  else if(y.bodyType==='Универсал'&&x.bodyType==='Седан')verdict='Универсал дороже, но заметно практичнее по багажнику.';
  else if(delta>0)verdict=x.groupName+' '+x.tabLabel+' выгоднее по цене за 1 л.с.';
  return `<section class="rvWorth">
   <div class="rvWorth-top">
    <div>
     <small>${gap?y.groupName+' '+y.tabLabel+' дороже на '+money(gap)+' (+'+pct+'%)':'Одинаковая цена'}</small>
     <h3>${verdict}</h3>
    </div>
    <div class="rvWorth-actions">
     <button type="button" class="btn-ghost-sm" data-calc-car="${a.id}">Расчёт: ${a.tabLabel}</button>
     <button type="button" class="btn-ghost-sm" data-calc-car="${b.id}">Расчёт: ${b.tabLabel}</button>
     ${dim(a)&&dim(b)?btn('size','Габариты',a.id+'|'+b.id):''}
    </div>
   </div>
   ${tags.length?`<div class="rvWorth-tags">${tags.map(t=>`<span>${t}</span>`).join('')}</div>`:''}
  </section>`;
 }
 function prices(c){
 const entries=Object.entries(window.RevaroHistory[c.id]||{});
 if(!entries.some(([d])=>d===c.date))entries.push([c.date,[c.priceNum,c.priceText,c.trim,c.marketLabel,c.discount,c.altPriceLabel]]);
 const day=d=>Date.parse(d.split('.').reverse().join('-'));
 entries.sort(([a],[b])=>day(a)-day(b));
 const last=entries.length-1,values=entries.map(e=>e[1][0]),lo=Math.min(...values),hi=Math.max(...values);
 const point=i=>[last?36+568*(day(entries[i][0])-day(entries[0][0]))/(day(entries[last][0])-day(entries[0][0])):320,hi===lo?85:148-126*(values[i]-lo)/(hi-lo)];
 const changed=entries.some(([,v])=>JSON.stringify(v.slice(2))!==JSON.stringify(entries[last][1].slice(2)));
 const delta=values[last]-values[0];
 const label=changed?'Разные условия':delta===0?'Без изменений':(delta>0?'+':'')+money(delta)+' · '+(delta*100/values[0]).toLocaleString('ru-RU',{maximumFractionDigits:1})+'%';
 show('История цен',`<select aria-label="Версия">${options(cars,c.id)}</select>
 <div class="rvQuoteBox"><small id="rvDate"></small><h3 id="rvQuote"></h3><div id="rvValue"></div></div>
 ${last?`<div class="rvSpread"><span>За весь период</span><strong>${label}</strong></div>
 ${changed?'<p>Комплектация или скидка изменились. Эти цены нельзя сравнивать напрямую.</p>':
 `<svg id="rvGraph" viewBox="0 0 640 174" role="img" aria-label="Расчётная цена по датам">
 <polyline fill="none" stroke="#ffb135" stroke-width="3" points="${values.map((_,i)=>point(i)).join(' ')}"/>
 ${values.map((v,i)=>`<circle cx="${point(i)[0]}" cy="${point(i)[1]}" r="9" fill="#ffb135"><title>${entries[i][0]} · ${money(v)}</title></circle>`).join('')}</svg>`}
 <p>Выбери дату проверки</p><div class="quoteDays">${entries.map(([date,v],i)=>btn('day','<span>'+date+'</span><b>'+money(v[0])+'</b>',i)).join('')}</div>`:
 '<p>Первая проверка. Изменение цены появится после следующего обновления этой версии.</p>'}
 <p>Архив REVARO · Для диапазонов указана расчётная цена.</p>${c.source?link(c.source,'Источник последней цены'):''}`);
 $('select').onchange=e=>prices(get(e.target.value));
 function highlight(i){
 const [date,[val,price,trim,market,discount]]=entries[i];
 $('#rvDate').textContent=(i===last?'Последняя проверка':'Цена в архиве')+' · '+date;
 $('#rvQuote').textContent=price;
 $('#rvValue').textContent=[trim,market,discount?'Выгода '+money(discount):'',price.includes('–')?'Для сравнения '+money(val):''].filter(Boolean).join(' · ');
 dialog.querySelectorAll('circle').forEach((el,j)=>el.setAttribute('opacity',i===j?1:.4));
 dialog.querySelectorAll('[data-plus=day]').forEach((el,j)=>el.setAttribute('aria-pressed',i===j));
 }
 dialog.querySelectorAll('[data-plus=day]').forEach((el,i)=>el.onclick=()=>highlight(i));
 if($('#rvGraph'))$('#rvGraph').onclick=e=>{const box=e.currentTarget.getBoundingClientRect(),at=(e.clientX-box.left)*640/box.width;
 highlight(values.reduce((best,_,i)=>Math.abs(point(i)[0]-at)<Math.abs(point(best)[0]-at)?i:best,0))};
 highlight(last);
 }
 function audio(c){
   const selected=sound(c)||sounds[0];
   show('Звук двигателя','<div id="motorLab"></div>');
   cleanup=window.mountMotorLab($('#motorLab'),sounds.map(entry=>{
     const [pattern,id,label,by,url]=entry;
     const model=entry===selected&&pattern.test(c.id)?c:cars.find(car=>pattern.test(car.id));
     return {id,label,by,url,photo:model.retina};
   }),selected[1]);
 }
 function picker(){
 show('Какой автомобиль твой?',`<div class="rvSpread"><label for="rvBudget">Бюджет до</label><strong id="rvLimit"></strong></div><input id="rvBudget" type="range" min="950000" max="40000000" step="50000" value="4250000">
 <div class="rvPair"><label>Кто ездит<select><option>Чаще один</option><option>С семьёй</option><option>Нужен большой кузов</option></select></label>
 <label>Что важнее<select><option>Экономичность</option><option>Мощность</option><option>Полный привод</option></select></label></div>
 <label><input id="rvNew" type="checkbox"> Только новые в РФ</label><div id="rvResults"></div>`);
 function rank(){
 const [people,style]=[...dialog.querySelectorAll('select')].map(s=>s.selectedIndex),limit=+$('#rvBudget').value;
 $('#rvLimit').textContent=money(limit);
 const choices=cars.filter(c=>c.priceNum<=limit&&(!$('#rvNew').checked||c.marketLabel==='Новая · РФ')&&(!people||!(/Купе/.test(c.bodyType)||c.id.includes('bronto'))))
 .map(c=>{
 const big=/Универсал|Кроссовер|Внедорожник/.test(c.bodyType),awd=/полн/i.test(c.drive),fuel=+c.ownership.consumption;
 const score=(people&&big?(people===2?10:4):0)+(style===1?c.hp/55:style===2?Number(awd)*10:fuel?18-fuel:0)-c.priceNum/limit;
 return {c,score,reason:[c.bodyType,style===1?(c.hp?c.hp+' л.с.':c.engine):style===2?c.drive:fuel?fuel+' л/100 км':'расход неизвестен'].join(' · ')};
 }).sort((a,b)=>b.score-a.score).filter(({c},i,list)=>list.findIndex(x=>x.c.groupId===c.groupId)===i).slice(0,3);
 $('#rvResults').innerHTML=choices.map(({c,reason})=>`<button data-plus="card" data-ref="${c.id}"><img src="${img(c)}" alt=""><span>${name(c)}<p>${reason} · ${c.marketLabel}</p><strong>${c.priceText}</strong></span></button>`).join('')+(choices.length?`<p>По расчётной цене с учётом скидок. Некоторые предложения в диапазоне могут выйти за бюджет. Учитываем тип кузова и выбранный приоритет, по одной версии на модель.</p>${choices.length>1?btn('battle','Сравнить первые две',choices.slice(0,2).map(x=>x.c.id).join('|')):''}`:'<p>Подходящих версий нет. Попробуй увеличить бюджет или снять ограничение.</p>');
 }
 dialog.oninput=rank;rank();
 }
 function room(initial){
   const models=window.RV_MODELS;
   const saved=[...api.saved].map(get).filter(Boolean);
   const main=initial||saved.find(c=>models[c.id]&&!models[c.id].note)||get('bmw-m5-g90-sedan');
   const pair=[main,saved.find(x=>x!==main)||[get('porsche-911-gt3-rs-992-kupe-parallelnyy-import'),get('bmw-m5-f90-lci-cs')].find(x=>x!==main)];
   const choices=[...saved,...cars.filter(c=>!api.saved.has(c.id))];
   const groups=[['Есть 3D',choices.filter(c=>models[c.id]&&!models[c.id].note)],['Фотогалерея',choices.filter(c=>!models[c.id])]];
   let active=0,dual=false,mode='photos',mounted=[];
   show('Мой гараж',`<div class="rvSpread garageModes"><span>В гараже · ${saved.length}</span>
     <div class="orbitBar">${btn('model','3D')}${btn('photos','Фото')}${btn('both','Два фото')}</div></div>
     <div id="rvRoom"></div><div id="rvAttribution"></div>
     <div class="rvPair">${pair.map((c,i)=>`<div>${btn('focus','Место '+(i+1),i)}
     <select aria-label="Место ${i+1}">${groups.map(([label,arr])=>`<optgroup label="${label}">${options(arr,c.id)}</optgroup>`).join('')}</select>
     <div class="rvAdd"></div></div>`).join('')}</div>
     <div id="rvRace"></div>`);
   const stage=$('#rvRoom'),credits=$('#rvAttribution'),menus=[...dialog.querySelectorAll('select')];
   function dispose(){mounted.forEach(v=>v.destroy());mounted=[]}
   cleanup=dispose;
   if(navigator.onLine&&!navigator.connection?.saveData)REVARO_VIEWER.warm();
   function photos(host,c,warning){
     const pics=[...new Set(c.images.filter(Boolean))];
     if(!pics.length)pics.push(c.cover);
     host.innerHTML='<img class="rvReal" alt=""><div class="rvFrames"></div>';
     const image=host.querySelector('img'),frames=host.querySelector('.rvFrames');
     function choose(n){
       image.src=pics[n];image.alt=name(c)+' · '+(n+1);
       frames.querySelectorAll('button').forEach((el,i)=>el.setAttribute('aria-pressed',i===n));
     }
     if(pics.length>1){
       pics.forEach((pic,i)=>{
         const item=document.createElement('button');item.type='button';item.textContent=String(i+1).padStart(2,'0');
         item.setAttribute('aria-label','Фото '+(i+1));item.onclick=()=>choose(i);frames.append(item);
       });
     }
     if(warning){
       const retry=document.createElement('button');retry.type='button';retry.textContent='Повторить загрузку 3D';
       retry.onclick=park;frames.append(retry)
     }
     choose(0);
   }
   function renderBay(c,index){
     const m=models[c.id],bay=document.createElement('div'),caption=document.createElement('div');
     bay.className='rvBay';caption.className='rvCredit';stage.append(bay);credits.append(caption);
     const title=document.createElement('b'),info=document.createElement('div');
     title.textContent=name(c);caption.append(title,info);
     if(!m||mode==='photos'||(m.note&&mode!=='explicit')){
       photos(bay,c,false);
       info.textContent=!m?'Доступны фотографии. Точной 3D-модели пока нет.':m.note||'Фото из каталога REVARO';
       return;
     }
     title.textContent=m.title;
     const a=document.createElement('a');a.href='https://sketchfab.com/models/'+m.uid;
     a.target='_blank';a.rel='noopener noreferrer';a.textContent=m.author+' · Sketchfab';info.append(a);
     if(m.note)info.append(' · '+m.note);
     const status=document.createElement('span');status.className='rvStatus';status.setAttribute('role','status');
     photos(bay,c,false);
     status.textContent='Загружаем 3D…';bay.append(status);
     function failed(){
       if(!bay.isConnected)return;
       photos(bay,c,true);title.textContent=name(c);
       info.prepend('3D не загрузилось. Проверь подключение. ');
     }
     if(!navigator.onLine){failed();return}
     const viewer=REVARO_VIEWER.mount(bay,m,hasCamera=>{
       if(!bay.isConnected)return;
       status.remove();bay.dataset.ready='true';
       if(!hasCamera)return;
       const tools=document.createElement('div');tools.className='orbitBar cameraTools';
       tools.innerHTML=btn('home','Исходный вид')+btn('detail','Ближе')+btn('spin','Автообзор');
       caption.append(tools);
       const spin=tools.querySelector('[data-plus=spin]');
       function toggle(el){const v=el.getAttribute('aria-pressed')!=='true';el.setAttribute('aria-pressed',v);return v}
       spin.onclick=()=>viewer.auto(toggle(spin));
       tools.querySelector('[data-plus=detail]').onclick=()=>{spin.setAttribute('aria-pressed',false);viewer.move(.79)};
       tools.querySelector('[data-plus=home]').onclick=()=>{spin.setAttribute('aria-pressed',false);viewer.move(0)};

     },failed);
     bay.dataset.car=c.id;mounted.push(viewer);
   }
   function park(){
     const current=stage.querySelector('.rvBay[data-ready]');
     const reuse=!dual&&current?.dataset.car===pair[active].id;
     if(!reuse){dispose();stage.replaceChildren();credits.replaceChildren()}
     const visible=dual?pair:[pair[active]];
     const modelBtn=$('[data-plus=model]');
     modelBtn.disabled=dual||!visible.some(c=>models[c.id]);
     const is3d=mode!=='photos'&&visible.some(c=>models[c.id]&&(!models[c.id].note||mode==='explicit'));
     modelBtn.setAttribute('aria-pressed',is3d);$('[data-plus=photos]').setAttribute('aria-pressed',!dual&&!is3d);
     modelBtn.textContent=is3d?'3D':'Запустить 3D';
     stage.classList.toggle('dual',dual);credits.classList.toggle('dual',dual);
     if(reuse){
       current.classList.toggle('showPhotos',!is3d);
       credits.classList.toggle('showPhotos',!is3d);
       credits.querySelector('[data-plus=spin]')?.setAttribute('aria-pressed','false');
       mounted[0].pause(!is3d);
     }else{
       credits.classList.remove('showPhotos');
       visible.forEach(renderBay);
     }
     dialog.querySelectorAll('.rvAdd').forEach((el,i)=>{
       const c=pair[i];el.innerHTML='<span>'+name(c)+'</span><strong>'+c.priceText+'</strong>'+(api.saved.has(c.id)?'<small>В гараже</small>':btn('add','В гараж',c.id));
     });
     dialog.querySelectorAll('[data-plus=focus]').forEach((b,i)=>{
       b.textContent=(dual?'Место ':'Показать ')+(i+1)+(models[pair[i].id]?' · 3D':' · Фото');
       b.setAttribute('aria-pressed',dual||i===active);
       b.onclick=()=>{if(!dual&&active===i)return;active=i;dual=false;mode='photos';park()}
     });
     $('[data-plus=both]').setAttribute('aria-pressed',dual);
     $('#rvRace').innerHTML=pair[0]===pair[1]?'Выбери две разные версии':btn('battle','Сравнить машины',pair.map(c=>c.id).join('|'));
   }
   function modelBtnActive(){return dual||(mode!=='photos'&&stage.querySelector('iframe'))}
   menus.forEach((s,i)=>s.onchange=()=>{pair[i]=get(s.value);active=i;dual=false;mode='photos';park()});
   $('[data-plus=both]').onclick=()=>{dual=!dual;mode='photos';park()};
   $('[data-plus=model]').onclick=()=>{if(modelBtnActive())return;mode='explicit';park()};
   $('[data-plus=photos]').onclick=()=>{if(!dual&&mode==='photos')return;dual=false;mode='photos';park()};
   park();
 }
 function init(callbacks){
 api=callbacks;
 document.querySelector('#catalog .filter-dock').insertAdjacentHTML('beforebegin',`<nav class="rvBar" aria-label="Инструменты каталога">${[['pick','Подобрать авто','M3 6h18M3 12h12M3 18h6'],['audio','Звук мотора','M3 10v4M7 6v12M12 2v20M17 7v10M21 10v4'],['room','Гараж 3D','M3 21V7l9-4 9 4v14M7 21V10h10v11M7 14h10M7 18h10'],['size','Габариты','M2 7h20v10H2zM7 7v5M12 7v3M17 7v5'],['price','История цен','M3 18l6-8 5 4 7-10M3 21h18']].filter(([key])=>key!=='room'||garageEnabled).map(([key,title,d])=>btn(key,`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>${title}`)).join('')}</nav>`);
 const bar=document.querySelector('#catalog .rvBar');
 const compact=matchMedia('(max-width:760px)');
 const extra=[...bar.children].slice(garageEnabled?3:2);
 const more=document.createElement('button');
 more.type='button';bar.insertBefore(more,extra[0]);
 function expand(open){
   more.setAttribute('aria-expanded',String(open));
   more.hidden=!compact.matches;
   more.textContent=open?'Свернуть ↑':'Инструменты ↓';
   extra.forEach(item=>item.hidden=!open);
 }
 expand(!compact.matches);
 compact.addEventListener("change",()=>expand(!compact.matches));
 more.onclick=()=>expand(more.getAttribute('aria-expanded')!=='true');
 document.addEventListener('click',e=>{
 const target=e.target.closest('[data-plus]');if(!target)return;
 const key=target.dataset.plus,id=target.dataset.ref,[a,b]=id.split('|');
 if(key==='exit')dialog.close();
 if(garageEnabled&&key==='room')room(get(id));
 if(key==='pick')picker();
 if(key==='size')sizes(get(a)||get('bmw-m5-f90-lci-comp'),get(b)||get('bmw-m5-g90-sedan'));
 if(key==='audio')audio(get(id)||get(document.getElementById('stageImg').dataset.car)||get('bmw-m5-f90-lci-comp'));
 if(key==='price')prices(get(id)||get('lada-azimut-status'));
 if(key==='card'){dialog.close();api.openCarModal(id)}
 if(key==='battle'){dialog.close();api.battle(a,b)}
 if(key==='add'&&!api.saved.has(id)){
 api.save(id);dialog.querySelectorAll('[data-plus=add]').forEach(t=>{if(t.dataset.ref===id)t.replaceWith(Object.assign(document.createElement('small'),{textContent:'В гараже'}))});
 $('.rvSpread span').textContent='В гараже · '+api.saved.size;
 }
 });
 }
 return {init,duel,hasSound:c=>Boolean(c&&sound(c)),get open(){return dialog.open},tools:c=>`<div class="rvTools">${dim(c)?btn("size","Габариты · "+dim(c).slice(1,4).join(" × ")+" мм",c.id+"|"+(c.id==="bmw-m5-g90-sedan"?"bmw-m5-f90-lci-comp":"bmw-m5-g90-sedan")):""}${garageEnabled?btn('room',window.RV_MODELS[c.id]?'Гараж · 3D':'Фото в гараже',c.id):''}${btn('price','История цен',c.id)}${sound(c)?btn('audio','Звук двигателя',c.id):''}</div>`};
})();
