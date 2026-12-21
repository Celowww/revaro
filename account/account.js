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
if (window.top === window.self) login.hidden = false;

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
    el(card,'strong',format(value));
  }
}
async function request(path, method='GET', body) {
  const headers = {apikey, 'Content-Type':'application/json'};
  if (token) headers.Authorization = 'Bearer '+token;
  if (path.startsWith('rest/') && body) headers.Prefer = 'resolution=merge-duplicates,return=minimal';
  const response = await fetch(base+path, {
    method, headers, body:JSON.stringify(body), cache:'no-store', credentials:'omit', redirect:'error',
    signal:AbortSignal.timeout(25000)
  });
  if (!response.ok) {
    if (response.status===401 && token) closeSession();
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
  login.hidden = false;
  document.title = 'REVARO · Вход';
}
$('exit').onclick = () => {
  request('auth/v1/logout?scope=local','POST').catch(()=>{});
  closeSession();
};
window.addEventListener('pagehide', closeSession);

async function refresh() {
  const current = token;
  const [snapshot, feedback] = await Promise.all([
    request('storage/v1/object/authenticated/revaro-owner/dashboard.json'),
    request('rest/v1/revaro_feedback?select=item,note&item=not.like.job:*&order=updated.desc&limit=1000')
  ]);
  if (!current || token!==current) return;
  data = snapshot;
  notes.clear();
  for (const row of feedback) notes.set(row.item,row.note);
  $('sync').textContent = 'Данные с Mac · '+date(data.updated);
  render();
}
login.onsubmit = async event => {
  event.preventDefault();
  const submit = login.querySelector('button');
  submit.disabled = true;
  $('error').textContent = 'Проверяем доступ…';
  try {
    const session = await request('auth/v1/token?grant_type=password','POST',{
      email:$('email').value.trim(), password:$('password').value
    });
    token = session.access_token;
    expiry = setTimeout(closeSession, Math.min(3600,session.expires_in)*1000);
    await refresh();
    if (!data) return;
    login.hidden = true;
    $('workspace').hidden = $('exit').hidden = false;
    document.title = 'REVARO · Кабинет';
    $('error').textContent = '';
  } catch (error) {
    closeSession();
    $('error').textContent = error instanceof TypeError ? 'Сервис недоступен. Проверь подключение.' : error.message;
  } finally {
    $('password').value = '';
    submit.disabled = false;
  }
};
$('reload').onclick = async () => {
  $('reload').disabled = true;
  try { await refresh(); } catch { $('sync').textContent = 'Не удалось обновить данные'; }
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
function overview() {
  const bar = el(content,'div',null,'tools platforms');
  for (const [id,label] of Object.entries(labels)) {
    if (data.own[id]) button(bar,label,()=>{selected=id;render()},selected===id);
  }
  const platform = data.own[selected];
  trends(platform);

  el(content,'p','Последний замер · '+date(platform.at));
  const heading=el(content,'h2');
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
    const posts=sortedPosts(platform.items);
    list.replaceChildren();
    heading.textContent='Публикации · '+posts.length;
    if(postPeriod!=='0'&&platform.items.some(p=>!Number.isFinite(Date.parse(p.published_at))))
      el(list,'p','Публикации без даты видны за всё время.');
    if(!posts.length)el(list,'p','Нет публикаций за выбранный период.');
    for (const post of posts) {
      const box = details(format(post.views)+' просмотров · '+(post.title||post.id),list);
      el(box.querySelector('summary'),'span',date(post.published_at)+' · Лайки '+format(post.likes)+' · Комментарии '+format(post.comments),'post-meta');
      delta(box.querySelector('summary'),seriesOf(post.hist||[],'views'));
      box.ontoggle=()=>{if(box.open&&!box.querySelector('.plot'))postChart(box,post)};
      stats(box,{'Отметки нравится':post.likes,'Комментарии':post.comments,'Пересылки':post.shares,'Сохранения':post.saves,'Средний просмотр, с':post.avd_sec,'Просмотрено, %':post.avp_pct});
      if (/^https:\/\//.test(post.url)) el(box,'a','Открыть публикацию ↗').href=post.url;
    }
  }
  drawPosts();
}
function compare() {
  const posts = data.own.youtube.items.filter(post=>post.hist.length);
  if (posts.length < 2) return el(content,'p','Для сравнения нужны два ролика на YouTube.');
  el(content,'p','Выбери два ролика YouTube. Показатели приведены на дату последнего замера.');
  const columns = el(content,'div',null,'pair');
  const metrics = {views:'Просмотры',likes:'Лайки',shares:'Пересылки',comments:'Комментарии',avd_sec:'Средний просмотр, с',avp_pct:'Просмотрено, %'};
  for (const index of [0,1]) {
    const post = posts.find(item=>item.id===pair[index]) || posts.find(item=>item.id!==pair[1-index]);
    pair[index] = post.id;
    const column = el(columns,'article');
    const control = el(column,'select');
    control.setAttribute('aria-label','Ролик '+(index+1));
    for (const item of posts) {
      const option = el(control,'option',item.title);
      option.value = item.id;
      option.disabled = item.id===pair[1-index];
    }
    control.value = post.id;
    control.onchange = () => {
      if (control.value===pair[1-index]) pair[1-index]=post.id;
      pair[index]=control.value;
      render();
    };
    el(column,'h3',post.title);
    el(column,'p',date(post.published_at));
    for (const [key,label] of Object.entries(metrics)) {
      const metric = el(column,'div',null,'metric');
      el(metric,'span',label);
      el(metric,'strong',format(post[key]));
    }
    postChart(column,post);
    const log = el(column,'details');
    el(log,'summary','Замеры');
    for (const point of post.hist.slice(-12).reverse()) el(log,'p',date(point.t)+' · '+format(point.views));
  }
}
function competitors() {
  for (const channel of data.channels) {
    const box = details(channel.name+' · медиана '+format(channel.median));
    for (const video of channel.items.toSorted((a,b)=>b.views-a.views).slice(0,12)) {
      const row = el(box,'p');
      el(row,'a',format(video.views)+' · '+video.title).href='https://youtu.be/'+encodeURIComponent(video.id);
    }
  }
}
function topics() {
  for (const idea of data.ideas) {
    const box = details((notes.get('idea:'+idea.id)?'● ':'')+idea.title);
    el(box,'p',idea.test);
    el(box,'p','Проверить · '+idea.fact);
    note(box,'idea:'+idea.id);
  }
}
function projectName(title) {
  return title.replace(/^Shot list:\s*/i,'').replace(/\s*\(v\d+ .+$/,'');
}
function director() {
  const plans = data.plans;
  const reports = data.reports;
  const bar = el(content,'div',null,'tools');
  const showReports = selectedPlan === null || !plans.length;
  button(bar,'Сцены ролика',()=>{selectedPlan=plans[0]?.id;render()},!showReports);
  button(bar,'Проверки ИИ',()=>{selectedPlan=null;render()},showReports);
  el(content,'p','Открой сцену и оставь замечание. Сборщик на Mac передаст его агенту при синхронизации.');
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
        el(box,'p',value);
      }
      note(box,'report:'+report.id+':'+i);
    });
  } else {
    const plan = plans.find(p=>p.id===selectedPlan) || plans[0];
    el(content,'h3','Ролик');
    select(plans.map(p=>[p.id,projectName(p.title)]),plan.id,id=>{selectedPlan=id;render()});
    plan.scenes.forEach((scene,i)=>{
      const box = details((i+1)+'. '+scene.text.split(' · ').slice(0,2).join(' · ').replaceAll('`','').replace(/full-bleed|framed/g,'').replace(/\s*\([^)]*\.(mp4|jpg|webp|png)[^)]*\)/gi,''));
      const parts = scene.text.split(' · ');
      if (parts.length >= 5) {
        el(box,'p','На экране · '+parts.at(-2).replaceAll('`',''));
        el(box,'p','Звук · '+parts.at(-1).replaceAll('`',''));
      }
      const raw = el(box,'details');
      el(raw,'summary','Технические детали');
      el(raw,'p',scene.text);
      if (scene.action) el(box,'p','Идея монтажа · '+scene.action,'note');
      note(box,'scene:'+plan.id+':'+scene.key);
    });
  }
}
function battle() {
  const battle = data.battle;
  battle.order.forEach((name,i)=>{
    const row=el(content,'article');
    el(row,'h3',name+(i===battle.selected?' · Выбран':''));
    el(row,'p','Оценки по критериям · '+battle.scores[i].join(' / '));
  });
}
function render() { clearInterval(jobTimer); clearInterval(usageTimer); document.onvisibilitychange=null; clearVideos();
  const sections={'Обзор':overview,'Задания':jobs,'Уведомления':notifications,'Сравнение':compare,'Конкуренты':competitors,'Банк тем':topics,'Режиссёр':director,'Баттл':battle};
  $('tabs').replaceChildren();
  const unread=activity().filter(e=>e.end.x>readAt).length;
  for (const name of Object.keys(sections)) button($('tabs'),name==='Уведомления'&&unread?name+' · '+unread:name,()=>{active=name;render()},active===name);
  content.replaceChildren();
  el(content,'h1',active);
  sections[active]();
}
