'use strict';
const base = 'https://yzmmgttnmxmwmgezhmwl.supabase.co/';
const apikey = 'sb_publishable_r7W_TTnkfHTghoEUozq3Bw_uHYTqUry';
const $ = id => document.getElementById(id);
const login = $('login');
const content = $('content');
const labels = {youtube:'YouTube', instagram:'Instagram', threads:'Threads', tiktok:'TikTok', telegram:'Telegram'};
const format = value => value == null ? '—' : Number(value).toLocaleString('ru-RU',{maximumFractionDigits:1});
const date = value => value ? new Date(value).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'}) : '—';
const notes = new Map();
const pair = [null,null];
let token, data, expiry, selected = 'youtube', active = 'Обзор', selectedReport, selectedPlan;
let generation=0, expiresAt=0;
const standalone=window.top===window.self;
login.hidden=!standalone;
document.addEventListener('visibilitychange',()=>{
  if(token && Date.now()>=expiresAt)closeSession();
});

function el(parent, tag, text, cls) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (cls) node.className = cls;
  parent.append(node);
  return node;
}
function button(parent, text, action, pressed) {
  const node = el(parent,'button',text);
  node.onclick = action;
  if (pressed != null) node.setAttribute('aria-pressed',String(pressed));
  return node;
}
function select(items, value, change) {
  const control = el(content,'select');
  for (const [id,label] of items) el(control,'option',label).value = id;
  control.value = value;
  control.onchange = () => change(control.value);
}
function details(label,parent=content) {
  const box = el(parent,'details');
  el(box,'summary',label);
  return box;
}
function stats(parent, values) {
  const grid = el(parent,'div',null,'stats');
  for (const [name,value] of Object.entries(values)) {
    const card = el(grid,'div',null,'stat');
    el(card,'span',name);
    el(card,'strong',value==null?'Нет данных':format(value));
  }
}
async function request(path, method='GET', body) {
  const headers = {apikey, 'Content-Type':'application/json'};
  if (token) headers.Authorization = 'Bearer '+token;
  if (path.startsWith('rest/') && body) headers.Prefer = 'resolution=merge-duplicates,return=minimal';
  const epoch=generation;
  const response = await fetch(base+path, {
    method, headers, body:JSON.stringify(body), cache:'no-store', credentials:'omit', redirect:'error',
    signal:AbortSignal.timeout(25000)
  });
  if (!response.ok) {
    if ([401,403].includes(response.status) && token && epoch===generation){
      closeSession();
      $('error').textContent='Доступ закрыт. Войди снова.';
    }
    throw Error(response.status===429 ? 'Слишком много попыток. Попробуй позже.' : 'Проверь данные для входа и подключение.');
  }
  if (response.status===204 || path.startsWith('rest/') && body) return null;
  return response.json();
}
function closeSession() { clearInterval(jobTimer); clearInterval(usageTimer); document.onvisibilitychange=null; clearVideos();
  clearTimeout(expiry);
  token = data = null;
  notes.clear();
  $('tabs').replaceChildren();
  $('sync').textContent = '';
  content.replaceChildren();
  $('workspace').hidden = $('exit').hidden = true;
  login.reset();
  generation++;
  login.hidden=!standalone;
  login.querySelector('button').disabled=false;
  $('reload').disabled=false;
  $('sync').title='';
  $('error').textContent='';
  selected='youtube'; active='Обзор'; pair.fill(null);
  document.title = 'REVARO Cars · Вход';
}
$('exit').onclick = () => {
  request('auth/v1/logout?scope=local','POST').catch(()=>{});
  closeSession();
};
window.addEventListener('pagehide', closeSession);

function rows(list){
  return Array.isArray(list)?list.filter(x=>x&&typeof x==='object'&&!Array.isArray(x)):[];
}
function publicationLink(raw){
  try{
    const url=new URL(raw);
    const hosts=['youtube.com','youtu.be','instagram.com','threads.net','threads.com','t.me','tiktok.com'];
    if(url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&hosts.some(h=>url.hostname===h||url.hostname.endsWith('.'+h)))return url.href;
  }catch{}
  return '';
}
function platforms(source){
  const own={};
  for(const key of Object.keys(labels)){
    const row=source?.[key];
    if(!row||typeof row!=='object'||Array.isArray(row))continue;
    own[key]={...row,timeline:rows(row.timeline),items:rows(row.items).map(p=>({
      ...p,url:publicationLink(p.url),hist:rows(p.hist)
    }))};
  }
  return own;
}
async function refresh() {
  const current = token,revision=generation;
  const [snapshot, feedback] = await Promise.all([
    request('storage/v1/object/authenticated/revaro-owner/dashboard.json'),
    request('rest/v1/revaro_feedback?select=item,note&item=not.like.job:*&order=updated.desc&limit=1000')
  ]);
  if (!current || token!==current||revision!==generation) return;
  if(Date.now()>=expiresAt)return closeSession();
  if(!snapshot||typeof snapshot!=='object'||Array.isArray(snapshot))throw Error('Не удалось прочитать данные.');
  const {aiOwn, ...cars}=snapshot;
  data={...cars,own:platforms(cars.own)};
  notes.clear();
  for (const row of feedback) notes.set(row.item,row.note);
  if(!data.own[selected])selected=Object.keys(labels).find(k=>data.own[k])||'youtube';
  $('sync').textContent=data.updated?'Обновлено '+when(data.updated):'Ждём первый замер';
  $('sync').title=data.hourly?.at?'Последний сбор в облаке '+when(data.hourly.at):'';
  render();
}
login.onsubmit = async event => {
  event.preventDefault();
  const submit = login.querySelector('button');
  if(!standalone||token||submit.disabled)return;
  const epoch=++generation;
  submit.disabled = true;
  $('error').textContent = 'Проверяем доступ…';
  try {
    const session = await request('auth/v1/token?grant_type=password','POST',{
      email:$('email').value.trim(), password:$('password').value
    });
    if(epoch!==generation)return;
    if(!session?.access_token||!(session.expires_in>0))throw Error('Войди снова.');
    $('password').value='';
    expiresAt=Date.now()+Math.min(3600,session.expires_in)*1000;
    token = session.access_token;
    expiry = setTimeout(closeSession, Math.min(3600,session.expires_in)*1000);
    $('error').textContent='Загружаем кабинет…';
    await refresh();
    if (!data||epoch!==generation) return;
    login.hidden = true;
    $('workspace').hidden = $('exit').hidden = false;
    document.title = 'REVARO Cars · Кабинет';
    $('error').textContent = '';
  } catch (error) {
    if(epoch!==generation)return;
    closeSession();
    $('error').textContent = error instanceof TypeError ? 'Сервис недоступен. Проверь подключение.' : error.message;
  } finally {
    if(epoch===generation){$('password').value = '';submit.disabled=false;}
  }
};
$('reload').onclick = async () => {
  if(!token)return;
  const epoch=generation;
  $('reload').disabled = true;
  $('sync').textContent='Обновляем данные…';
  try { await refresh(); } catch { if(epoch===generation)$('sync').textContent = 'Не удалось обновить данные'; }
  finally { $('reload').disabled = false; }
};

function note(box,item) {
  const label = el(box,'label','Замечание для агента');
  const field = el(label,'textarea');
  field.value = notes.get(item) || '';
  field.maxLength = 1000;
  const save = button(box,'Сохранить',async () => {
    save.disabled = true;
    field.disabled = true;
    const value = field.value.trim();
    try {
      await request('rest/v1/revaro_feedback','POST',{item,note:value,updated:new Date().toISOString()});
      notes.set(item,value);
      save.textContent = 'Сохранено';
    } catch { save.textContent = 'Повторить сохранение'; }
    finally { save.disabled = false; field.disabled = false; }
  });
  field.oninput = () => { save.textContent='Сохранить'; };
}
let postOrder='views', postPeriod='0';
function sortedPosts(items,now=Date.now()){
  const time=p=>Date.parse(p.published_at);
  const score=p=>postOrder==='new'||postOrder==='old'?time(p):p[postOrder];
  return items.filter(p=>postPeriod==='0'||(time(p)>=now-Number(postPeriod)*86400000&&time(p)<=now))
    .sort((a,b)=>{
      const x=score(a),y=score(b);
      if(!Number.isFinite(x)||!Number.isFinite(y))return Number.isFinite(y)-Number.isFinite(x);
      return (postOrder==='old'?x-y:y-x)||(time(b)-time(a))||0;
    });
}
function profileBanner(){
  const compact='revarocars', dotted='revaro.cars';
  const profiles={
    youtube:['https://www.youtube.com/@',compact],
    instagram:['https://www.instagram.com/',dotted],
    telegram:['https://t.me/',compact],
    tiktok:['https://www.tiktok.com/@',dotted],
    threads:['https://www.threads.com/@',dotted]
  };
  const [baseUrl,name]=profiles[selected];
  const banner=el(content,'a',null,'profile-banner '+selected);
  banner.href=baseUrl+name;
  banner.target='_blank';
  banner.rel='noopener noreferrer';
  banner.setAttribute('aria-label','Открыть '+labels[selected]+' · @'+name+' в новой вкладке');
  const portrait=el(banner,'span',null,'portrait');
  const avatar=el(portrait,'img');
  avatar.src='auto.jpg';
  avatar.alt='';
  const badge=el(portrait,'img',null,'network-icon');
  badge.src=selected+'.svg';
  badge.alt='';
  const copy=el(banner,'span',null,'profile-copy');
  el(copy,'b','REVARO Cars');
  el(copy,'span','@'+name,'account-handle');
  const open=el(banner,'span',null,'profile-open');
  el(open,'span',labels[selected]);
  open.append(glyph('external'));
}
function overview() {
  const bar = el(content,'div',null,'tools platforms');
  for (const [id,label] of Object.entries(labels)) {
    if (data.own[id]) button(bar,label,()=>{selected=id;render()},selected===id);
  }
  if(!data.own[selected])selected=Object.keys(labels).find(k=>data.own[k])||'youtube';
  const platform = data.own[selected];
  if(!platform)return el(content,'p','Публикаций пока нет. Они появятся после первого сбора.');
  profileBanner();
  if(platform.feedOk===false)el(content,'p','Telegram не вернул свежие публикации.','down');
  const compact=el(content,'div',null,'compact-period');
  const network=optionsFor(compact,'Площадка',Object.entries(labels).filter(([k])=>data.own[k]));
  network.value=selected;
  network.onchange=()=>{selected=network.value;render()};
  const interval=optionsFor(compact,'Период',periodChoices);
  interval.value=String(days);
  interval.onchange=()=>{days=interval.value==='today'?'today':Number(interval.value);render()};
  trends(platform);

  const freshness=el(content,'p','Последний замер · '+when(platform.at),'caption');
  if(data.hourly?.failed?.includes(selected)){
    el(content,'p','Облачный сбор для '+labels[selected]+' не удался. Показан последний доступный замер.','down');
  }else if(data.hourly?.at){
    freshness.textContent+=' · Облако '+when(data.hourly.at);
  }
  if(Date.now()-Date.parse(data.hourly?.at)>3*3600000)
    el(content,'p','Последний облачный сбор · '+when(data.hourly.at)+'. Проверь расписание GitHub Actions.','down');
  const heading=el(content,'h2');
  const query=searchField(content,'Найти публикацию');
  query.oninput=()=>drawPosts();
  const filters=el(content,'div',null,'post-filters');
  function filter(title,options,value,change){
    const select=el(el(filters,'label',title),'select');
    for(const [id,label] of options)el(select,'option',label).value=id;
    select.value=value;
    select.onchange=()=>{change(select.value);drawPosts()};
  }
  filter('Дата выхода',[['0','За всё время'],['1','За 24 часа'],['7','За 7 дней'],['30','За 30 дней'],['90','За 90 дней']],postPeriod,v=>postPeriod=v);
  filter('Сортировка',[['new','Сначала новые'],['old','Сначала старые'],['views','Больше просмотров'],['likes','Больше лайков'],['comments','Больше комментариев']],postOrder,v=>postOrder=v);
  const list=el(content,'div',null,'post-list');
  function drawPosts(){
    const posts=sortedPosts(platform.items).filter(p=>findText(query.value,p.title,p.id));
    list.replaceChildren();
    heading.textContent='Публикации · '+posts.length;
    if(postPeriod!=='0'&&platform.items.some(p=>!Number.isFinite(Date.parse(p.published_at))))
      el(list,'p','Публикации без даты видны за всё время.');
    if(!posts.length)el(list,'p',!platform.items.length?'Для этой площадки нет данных по публикациям.':'По этим условиям ничего не найдено.');
    moreList(list,posts,6,(root,post)=>{
      const box=details('',root),head=box.querySelector('summary');
      cover(head,post,selected);
      const body=el(head,'span',null,'post-copy');
      el(body,'b',readable(post.title),'post-name');
      el(body,'span','Просмотры · '+numberText(post.views),'post-total');
      const change=changeOf(seriesOf(post.hist||[],'views'));
      if(change)el(body,'span',change.diff?signed(change.diff)+' за период':'Без изменений',direction(change.diff));
      else el(body,'span','Мало замеров за период','flat');
      el(head,'span','⌄','chevron');
      el(box,'p','Дата выхода · '+when(post.published_at),'caption');
      el(box,'p','Замер · '+when(post.at),'caption');
      if(change)el(box,'p',change.range+' · '+format(change.start.y)+' → '+format(change.end.y));
      box.ontoggle=()=>{if(box.open&&!box.querySelector('.plot'))postChart(box,post)};
      stats(box,{'Отметки нравится':post.likes,'Комментарии':post.comments,'Пересылки':post.shares,'Сохранения':post.saves,'Средний просмотр, с':post.avd_sec,'Просмотрено, %':post.avp_pct});
      if (/^https:\/\//.test(post.url)) {const link=el(box,'a','Открыть публикацию ↗');link.href=post.url;link.target='_blank';link.rel='noopener noreferrer'}
    });
  }
  drawPosts();
}
function projectName(title) {
  return cleanText(title).replace(/^Shot list:\s*/i,'').replace(/\s*\(v\d+ .+$/,'');
}
function director() {
  const plans = data.plans||[];
  const reports = data.reports||[];
  const bar = el(content,'div',null,'tools');
  const showReports = selectedPlan === null || !plans.length;
  button(bar,'Сцены ролика',()=>{selectedPlan=plans[0]?.id;render()},!showReports);
  button(bar,'Проверки ИИ',()=>{selectedPlan=null;render()},showReports);
  if(!plans.length&&!reports.length)return el(content,'p','Пока нет планов и проверок. Они появятся после синхронизации с Mac.');
  if(!showReports)el(content,'p','Открой сцену, чтобы оставить замечание. Агент получит его при синхронизации с Mac.');
  if (showReports) {
    const report = reports.find(r=>r.id===selectedReport) || reports[0];
    if (!report) return el(content,'p','Проверок пока нет.');
    const modes = {review:'Монтаж',asset:'Исходник',plan:'Сценарий',reference:'Пример'};
    el(content,'h3','Что проверяли');
    select(reports.map(r=>[r.id,modes[r.mode]+' · '+projectName(r.title)+(r.mode==='asset'?' · '+(r.rows[0]?.['В кадре']||'').slice(0,55):'')]),report.id,id=>{selectedReport=id;render()});
    el(content,'p',projectName(report.title));
    report.rows.forEach((row,i)=>{
      const box = details((i+1)+'. '+(row.end ? row.start+'–'+row.end+' с · ':'')+(row['Вердикт']||row['Проблема']||row['Задача']||row['Реплика']||'Разбор'));
      for (const [key,value] of Object.entries(row)) {
        if (typeof value !== 'string'||!value) continue;
        el(box,'h3',key);
        el(box,'p',cleanText(value));
      }
      note(box,'report:'+report.id+':'+i);
    });
  } else {
    const plan = plans.find(p=>p.id===selectedPlan) || plans[0];
    el(content,'h3','Ролик');
    select(plans.map(p=>[p.id,projectName(p.title)]),plan.id,id=>{selectedPlan=id;render()});
    el(content,'h3',projectName(plan.title));
    el(content,'p','Сцен в плане · '+plan.scenes.length+'   /   С замечаниями · '+plan.scenes.filter(s=>notes.get('scene:'+plan.id+':'+s.key)).length,'summary-line');
    if(!plan.scenes.length)return el(content,'p','Сцен в плане пока нет.');
    const timeline=el(content,'div',null,'timeline');
    plan.scenes.forEach((scene,i)=>sceneCard(plan,scene,i,timeline));
  }
}
function render() { clearInterval(jobTimer); clearInterval(usageTimer); document.onvisibilitychange=null; clearVideos();
  const sections={'Обзор':overview,'Задания':jobs,'Уведомления':notifications,'Сравнение':compare,'Конкуренты':competitors,'Банк тем':topics,'Режиссёр':director,'Баттл':battle};
  $('tabs').replaceChildren();
  const unread=activity().filter(e=>e.end.x>readAt).length;
  for (const name of Object.keys(sections)) button($('tabs'),name==='Уведомления'&&unread?name+' · '+unread:name,()=>{active=name;render()},active===name).prepend(glyph(name));
  const currentTab=$('tabs').querySelector('[aria-pressed=true]');
  if(currentTab)$('tabs').scrollLeft=currentTab.offsetLeft-$('tabs').offsetLeft-12;
  content.replaceChildren();
  el(content,'h1',active);
  content.dataset.section=active;
  try{sections[active]()}catch(error){
    el(content,'p','Не удалось показать раздел. Обнови данные или выбери другую вкладку.','down').role='alert';
    console.error(error);
  }
}

$('reload').prepend(glyph('reload'));
