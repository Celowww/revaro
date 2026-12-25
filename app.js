/* ==========================================================================
   REVARO · Interactive App v4 (Web + Telegram Mini App)
   Generations & Facelifts Architecture, Instant Zero-Flicker Photo/Gen Switch,
   Year-Aware Search, Grouped Glass Picker, Live Battle Gen-Switcher, RF 2026 Calc
   ========================================================================== */

(() => {
  const data = window.REVARO_DATA;
  if (!data || !Array.isArray(data.cars)) return;

  const cars = data.cars;
  const groups = Array.isArray(data.groups) ? data.groups : [];
  let tg=window.Telegram?.WebApp;
  if(!tg && /tgWebApp(Data|Version|Platform)=/.test(location.hash+location.search)){
    const sdk=document.createElement("script");
    sdk.src="https://telegram.org/js/telegram-web-app.js";
    sdk.onload=()=>{tg=window.Telegram?.WebApp;initTelegram()};
    document.head.append(sdk);
  }
  initTelegram();
  function initTelegram(){

  if (tg) {
    try {
      tg.ready();
      tg.expand();
      if (tg.setHeaderColor) tg.setHeaderColor("#050608");
      if (tg.setBackgroundColor) tg.setBackgroundColor("#050608");
    } catch (_) {}
  }

  }
  function haptic(type = "light") {
    try {
      if (tg && tg.HapticFeedback) tg.HapticFeedback.impactOccurred(type);
    } catch (_) {}
  }

  const fmtNum = (n) => new Intl.NumberFormat("ru-RU").format(Math.round(n));
  const fmtRub = (n) => `${fmtNum(n)} ₽`;
  const fmtShortPrice = (n) => {
    if (!n) return "по акциям";
    if (n >= 1_000_000) {
      const m = n / 1_000_000;
      return `${m.toFixed(m >= 10 ? 1 : 2).replace(/\.00$/, "")} млн ₽`;
    }
    return `${fmtNum(Math.round(n / 1000))} тыс. ₽`;
  };

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // Не даёт числам вроде "1 800 000 ₽" разрываться пополам при переносе строки
  function formatPriceClean(str) {
    return escapeHtml(str)
      .replace(/(\d) (?=\d{3})/g, "$1\u00A0")
      .replace(/(\d) ₽/g, "$1\u00A0₽");
  }

  function plural(n, forms) {
    const abs = Math.abs(n) % 100;
    const n1 = abs % 10;
    if (abs > 10 && abs < 20) return forms[2];
    if (n1 > 1 && n1 < 5) return forms[1];
    if (n1 === 1) return forms[0];
    return forms[2];
  }

  const SEARCH_SYNONYMS = {
    "ауди":"audi","феррари":"ferrari","мерседес":"mercedes","амг":"amg",
    "хавал":"haval","хавейл":"haval","джолион":"jolion","дарго":"dargo",
    "джили":"geely","монжаро":"monjaro","монджаро":"monjaro","префейс":"preface","танк":"tank",
    "веста": "vesta",
    "весту": "vesta",
    "весты": "vesta",
    "лада": "lada",
    "бмв": "bmw",
    "м5": "m5",
    "порше": "porsche",
    "порш": "porsche",
    "шкода": "skoda",
    "карок": "karoq",
    "нива": "niva",
    "бронто": "bronto",
    "волга": "volga",
    "к50": "k50",
    "азимут": "azimut",
    "чанган": "changan",
    "джетур": "jetour",
    "т2": "t2",
    "шанхай": "shanhai",
    "бу": "пробег",
    "б/у": "пробег",
    "вторичка": "пробег",
    "дорест": "дорест",
    "дорестайл": "дорест",
    "дорестайлинг": "дорест",
    "рест": "рест",
    "рестайл": "рест",
    "рестайлинг": "рест",
    "спорт": "sport",
    "спортлайн": "sportline",
    "кросс": "cross",
    "туринг": "touring",
    "гибрид": "hybrid",
  };

  function buildSearchHay(c) {
    return [
      c.groupName, c.groupName.replace(/\s/g,""), c.videoTag,
      c.genLabel,
      c.genShort,
      c.genNote,
      c.years,
      c.yearTokens,
      c.marketLabel,
      c.marketStatus === "used" ? "пробег бу б/у вторичка дорест" : "",
      c.marketStatus === "new" ? "новая новый новые" : "",
      c.marketStatus === "import" ? "импорт заказ параллельный" : "",
      c.trim,
      c.tabLabel,
      c.bodyType,
      c.engine,
      c.kpp,
      c.drive,
      c.notes,
      c.priceText,
      c.altPriceText,
    ]
      .join(" ")
      .toLowerCase();
  }

  // Предкэшируем поисковые строки для мгновенной фильтрации
  const searchCache = new Map();
  cars.forEach((c) => searchCache.set(c.id, buildSearchHay(c)));

  function matchesSearchQuery(car, rawQuery) {
    const q = (rawQuery || "").trim().toLowerCase();
    if (!q) return true;
    const hay = searchCache.get(car.id) || "";
    const tokens = q.split(/\s+/).filter(Boolean);
    return tokens.every((tok) => {
      if (hay.includes(tok)) return true;
      const syn = SEARCH_SYNONYMS[tok];
      if (syn && hay.includes(syn)) return true;
      return false;
    });
  }

  const state = {
    page: "catalog",
    search: "",
    tier: "all",
    maxBudget: null,
    budgetMode: "price",
    maxMonthly: 0,
    tags: new Set(),
    sort: "default",
    view: "cards",
    stageIdx: 0,
    onlySaved: false,
    photos: "studio",
    evoIdx: 0,
    activeGen: {}, // groupId -> genId
    activeVar: {}, // `${groupId}:${genId}` -> car.id
    calcMode: "credit",
    currentCalcCar: null,
    compareSlots: [null, null],
  };

  // =========================================================================
  // 0. Тосты, Web Audio SFX, Динамическая атмосфера марки и Одометр цифр
  // =========================================================================
  const garageKey = "revaro.garage.v1";
  let saved = new Set();
  try {
    const ids = JSON.parse(localStorage.getItem(garageKey) || "[]");
    saved = new Set(cars.filter(c => ids.includes(c.id)).map(c => c.id));
  } catch {}
  const bookmark = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-5-7 5z"/></svg>';
  function saveControl(c) {
    const stored=saved.has(c.id);
    const label=(stored?"Убрать из избранного":"Добавить в избранное")+" · "+c.fullTitle;
    return '<button class="save-car" data-save="'+c.id+'" title="'+escapeHtml(label)+'" aria-label="'+escapeHtml(label)+'" aria-pressed="'+stored+'">'+bookmark+'</button>';
  }
  function garageStatus(){
    const btn=document.getElementById("garageFilter");
    btn.innerHTML=bookmark+" Избранное <b>"+saved.size+"</b>";
    btn.setAttribute("aria-pressed",state.onlySaved);
  }
  function sourceLine(c){
    const info=c.source?'<a target="_blank" rel="noopener" href="'+c.source+'">'+escapeHtml(c.sourceLabel)+'</a>':'<span>Ориентир REVARO</span>';
    return '<div class="price-origin">'+info+'<time>'+c.date+'</time></div>';
  }
  const scenes={studio:"Гараж",sunset:"Закат",night:"Ночь",tunnel:"Тоннель"};
  function scenePath(src,key){
    return key==="studio"?src:src.replace(/\.webp$/,"-"+key+".webp");
  }
  function photo(c){return scenePath(c.cover,state.photos)}
  function galleryFor(car){
    const studio=Object.keys(scenes).map(key=>{
      const src=scenePath(car.retina,key);
      return {src,thumb:src.replace("/hd/","/detail/"),label:scenes[key]+" · ИИ"};
    });
    const archive=car.images.map((src,i)=>({
      src,thumb:"assets/studio/archive/"+src.split("/").pop()+".webp",label:"Материалы REVARO · "+(i+1)
    }));
    return studio.concat(archive);
  }
  function stepGallery(dir){
    const list=[...document.querySelectorAll("#modalBody .modal-thumb")];
    const current=list.findIndex(b=>b.classList.contains("active"));
    if(current>=0)list[(current+dir+list.length)%list.length].click();
  }
  function showToast(text) {
    const stack = document.getElementById("toastStack");
    if (!stack) return;
    const item = document.createElement("div");
    item.className = "toast-item";
    item.innerHTML = `<span class="toast-dot"></span><span>${escapeHtml(text)}</span>`;
    stack.appendChild(item);
    setTimeout(() => {
      item.classList.add("is-out");
      setTimeout(() => item.remove(), 260);
    }, 2600);
  }

  const sfx = (() => {
    let enabled = false;
    try {
      enabled = localStorage.getItem("revaro_sfx") === "1";
    } catch (_) {}
    let ctx = null, master = null;

    function getCtx() {
      if (!enabled) return null;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!ctx) {
        try {
          ctx = new AC();
          master=ctx.createGain();
          master.gain.value=.78;
          master.connect(ctx.destination);
        } catch {ctx=null;return null;}
      }
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      return ctx;
    }

    // Разблокируем Web Audio на первом же взаимодействии пользователя
    const unlockOnce = () => {
      if (enabled) getCtx();
    };
    window.addEventListener("pointerdown", unlockOnce, { once: true, passive: true });
    window.addEventListener("keydown", unlockOnce, { once: true, passive: true });

    function playTone(freqStart, freqEnd, dur, gainPeak, type = "triangle", delay=0, attack=.004) {
      const c = getCtx();
      if (!c) return;
      try {
        const now = c.currentTime + delay;
        const osc = c.createOscillator();
        const g = c.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freqStart, now);
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + dur);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(gainPeak, now + attack);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        osc.connect(g);
        g.connect(master);
        osc.start(now);
        osc.stop(now + dur + 0.01);
      } catch (_) {}
    }

    return {
      isEnabled: () => enabled,
      setEnabled(val) {
        enabled = Boolean(val);
        try {
          localStorage.setItem("revaro_sfx", enabled ? "1" : "0");
        } catch (_) {}
        const btn = document.getElementById("sfxToggleBtn");
        if (btn) {
          btn.classList.toggle("is-on", enabled);
          btn.setAttribute("aria-pressed", String(enabled));
        }
        if(master) master.gain.setTargetAtTime(enabled ? .78 : 0,ctx.currentTime,.009);
        if(btn) btn.title=enabled?"Выключить звук":"Включить звук";
        if (enabled) this.switch();
      },
      // Короткое реле и две гармоники при выборе машины.
      model(pitch) {
        playTone(680,170,.056,.038,"triangle");
        playTone(pitch*.72,pitch,.36,.069,"sine",.025,.052);
        playTone(pitch*1.5,pitch*2,.24,.021,"sine",.088,.045);
        playTone(1130,410,.052,.022,"triangle",.276);
      },
      // Механический микро-клик (переключение поколений, версий, фильтров)
      tick() {
        playTone(640, 196, .044, .034, "triangle");
        playTone(1240, 670, .016, .012, "sine");
      },
      // Двойной тактильный тумблер (Эволюция, Баттл, включение звука)
      switch() {
        playTone(465, 144, .076, .049, "triangle");
        playTone(880, 390, .057, .025, "sine", .052);
      },
      // Воздушный клик открытия палитры / паспорта
      open() {
        playTone(240, 294, .2, .039, "sine",0,.021);
        playTone(440, 441, .16, .017, "sine",.054,.015);
      },
      // Приятное подтверждение (постер сохранён / ссылка скопирована)
      snap() {
        playTone(520, 780, 0.06, 0.048, "sine");
        playTone(780, 1040, .085, .027, "sine", .055);
      },
    };
  })();

  const BRAND_THEMES = {
    "bmw-m5": { rgb: "59, 130, 246", hex: "#60A5FA" },
    "porsche-911": { rgb: "245, 183, 36", hex: "#ffc396" },
    "lada-vesta": { rgb: "255, 195, 150", hex: "#ffc396" },
    "lada-vesta-sport": { rgb: "239, 68, 68", hex: "#F87171" },
    "lada-niva-bronto": { rgb: "34, 197, 94", hex: "#4ADE80" },
    "lada-azimut": { rgb: "249, 115, 22", hex: "#FB923C" },
    "changan-cs75-plus": { rgb: "6, 182, 212", hex: "#22D3EE" },
    "jetour-t2": { rgb: "234, 179, 8", hex: "#FACC15" },
    "skoda-karoq": { rgb: "16, 185, 129", hex: "#34D399" },
    "volga-k50": { rgb: "96, 165, 250", hex: "#93C5FD" },
  };

  function getBrandTheme(car) {
    if (!car) return { rgb: "255, 195, 150", hex: "#ffc396" };
    if (car.groupId === "lada-vesta" && /sport/i.test(`${car.id} ${car.trim}`)) {
      return BRAND_THEMES["lada-vesta-sport"];
    }
    return BRAND_THEMES[car.groupId] || { rgb: "255, 195, 150", hex: "#ffc396" };
  }

  function applyBrandAtmosphere(car) {
    const t = getBrandTheme(car);
    document.documentElement.style.setProperty("--brand-rgb", t.rgb);
    document.documentElement.style.setProperty("--brand-accent", t.hex);
  }

  // Плавный цифровой «одометр» чисел (отменяет прошлую анимацию на том же узле)
  const odometerRafMap = new WeakMap();
  function animateOdometer(el, targetVal, formatter, duration = 290, isHtml = false) {
    if (!el || !Number.isFinite(targetVal)) return;
    const prevRaf = odometerRafMap.get(el);
    if (prevRaf) cancelAnimationFrame(prevRaf);

    const startVal = Number(el.dataset.odoVal);
    if (!Number.isFinite(startVal) || Math.abs(startVal - targetVal) < 1) {
      el.dataset.odoVal = String(targetVal);
      if (isHtml) el.innerHTML = formatter(targetVal);
      else el.textContent = formatter(targetVal);
      return;
    }

    const t0 = performance.now();
    function step(now) {
      const p = Math.min(1, (now - t0) / duration);
      const eased = p === 1 ? 1 : 1 - Math.pow(2, -10 * p);
      const cur = startVal + (targetVal - startVal) * eased;
      if (isHtml) el.innerHTML = formatter(cur);
      else el.textContent = formatter(cur);
      if (p < 1) {
        odometerRafMap.set(el, requestAnimationFrame(step));
      } else {
        el.dataset.odoVal = String(targetVal);
        odometerRafMap.delete(el);
      }
    }
    odometerRafMap.set(el, requestAnimationFrame(step));
  }

  // Перекручивает цену в карточке/Hero, затем мягко ставит точную строку (если диапазон или пометка)
  function animatePriceLabel(el, car) {
    if (!el || !car) return;
    const target = car.priceNum || 0;
    const finalHtml = formatPriceClean(car.priceText);
    if (!target) {
      el.innerHTML = finalHtml;
      return;
    }
    const prevRaf = odometerRafMap.get(el);
    if (prevRaf) cancelAnimationFrame(prevRaf);
    const startVal = Number(el.dataset.odoVal);
    if (!Number.isFinite(startVal) || Math.abs(startVal - target) < 1000) {
      el.dataset.odoVal = String(target);
      el.innerHTML = finalHtml;
      return;
    }
    const prefix = /^от\s/i.test(car.priceText) ? "от\u00A0" : "";
    const t0 = performance.now();
    const dur = 280;
    function step(now) {
      const p = Math.min(1, (now - t0) / dur);
      const eased = p === 1 ? 1 : 1 - Math.pow(2, -10 * p);
      const cur = Math.round((startVal + (target - startVal) * eased) / 1000) * 1000;
      if (p < 1) {
        el.innerHTML = `${prefix}${fmtNum(cur).replace(/\s/g, "\u00A0")}\u00A0₽`;
        odometerRafMap.set(el, requestAnimationFrame(step));
      } else {
        el.dataset.odoVal = String(target);
        el.innerHTML = finalHtml;
        odometerRafMap.delete(el);
      }
    }
    odometerRafMap.set(el, requestAnimationFrame(step));
  }

  const featuredCars = [
    cars.find((c) => c.id === "bmw-m5-g90-sedan"),
    cars.find(c => c.groupId === "lada-azimut"),
    cars.find((c) => c.id === "porsche-911-gt3-rs-992-kupe-parallelnyy-import"),

    cars.find((c) => c.id === "jetour-t2-prestizh-plyus"),
    cars.find((c) => c.id === "lada-vesta-ng-sedan"),
  ].filter((c) => c && c.cover);

  // Одна позиция на модель. Поиск и карточки подставляют точную версию.
  for (const c of cars) {
    if (!featuredCars.some(fc=>fc.groupId===c.groupId)) featuredCars.push(c);
  }
  const stageStorage="revaro_stage_v1";
  let startIndex=0, windowStart=0;
  try {
    const saved=cars.find(c=>c.id===localStorage.getItem(stageStorage));
    if(saved){
      startIndex=featuredCars.findIndex(c=>c.groupId===saved.groupId);
      featuredCars[startIndex]=saved;
    }
  } catch {}
  const chooser=document.getElementById("chooseCar");
  const searchStage=document.getElementById("chooseSearch");
  const choices=document.getElementById("chooseList");
  const pinIcon='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 10 12 3 21 10V21H14V14H10V21H3Z"/></svg>';
  function stageControl(c){
    return '<button type="button" class="put-stage" data-to-stage="'+c.id+'" title="Показать '+escapeHtml(c.fullTitle)+' на главном экране">'+pinIcon+'<span>На главный экран</span></button>';
  }
  const versionsMode=document.getElementById("versionsMode");
  versionsMode.onclick=()=>{
    versionsMode.setAttribute("aria-pressed",String(versionsMode.getAttribute("aria-pressed")!=="true"));
    showChoices();
  };
  function showChoices(){
    const filter=searchStage.value.trim();
    const expanded=versionsMode.getAttribute("aria-pressed")==="true";
    const list=filter?cars.filter(c=>matchesSearchQuery(c,filter)):(expanded?cars:featuredCars);
    versionsMode.hidden=!!filter;
    choices.innerHTML=list.map(c=>{
      const active=featuredCars[state.stageIdx].id===c.id;
      return '<button type="button" class="choose-model" data-choice="'+c.id+'" aria-pressed="'+active+'"><img loading="lazy" src="'+c.cover+'" alt=""><span><b>'+escapeHtml(c.groupName)+'</b><small>'+escapeHtml(c.genShort+" · "+c.tabLabel)+'</small></span></button>';
    }).join("")||'<p class="empty-search">Такой машины пока нет. Попробуй другую модель.</p>';
    choices.scrollTop=0;
  }
  searchStage.addEventListener("input",showChoices);
  searchStage.addEventListener("keydown",event=>{
    if(event.key==="Enter") choices.querySelector("button")?.click();
  });
  document.getElementById("closeChooser").onclick=()=>chooser.close();
  chooser.addEventListener("click",event=>{
    if(event.target!==chooser)return;
    const rect=chooser.getBoundingClientRect();
    if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)chooser.close();
  });
  let passage;
  function pinStage(id,trigger){
    const fromCatalog=!!trigger.dataset.toStage;
    const source=trigger.closest(".car-card")?.querySelector(".car-media img");
    const still=matchMedia("(prefers-reduced-motion: reduce)").matches;
    if(passage)return;
    if(!source || still || source.getBoundingClientRect().bottom<=0 || !document.startViewTransition){
      return placeOnStage(id,fromCatalog);
    }
    const target=document.querySelector(".vehicle");
    const root=document.documentElement;
    root.classList.add("driving");
    source.style.viewTransitionName="revaro-car";
    passage=document.startViewTransition(async()=>{
      source.style.viewTransitionName="";
      target.style.viewTransitionName="revaro-car";
      await placeOnStage(id,true,true);
    });
    passage.finished.finally(()=>{
      source.style.viewTransitionName=target.style.viewTransitionName="";
      root.classList.remove("driving");
      passage=null;
    });
  }
  function placeOnStage(id,fromCatalog,driving=false){
    const c=cars.find(c=>c.id===id);
    if(!c) return;
    if(chooser.open)chooser.close();
    if(fromCatalog){
      closeCarModal();
      switchPage("catalog",{scrollTop:false,updateHash:true});
      history.replaceState(null,"",location.pathname+"#top");
      // Сразу показать сцену, даже если пользователь был в конце длинной таблицы.
      const track=document.getElementById("showcase");
      const hero=track.querySelector(".hero");
      const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
      const end=track.getBoundingClientRect().bottom+scrollY-hero.offsetHeight-document.getElementById("topbar").offsetHeight;
      window.scrollTo({top:reduced?0:Math.floor(end),behavior:"instant"});
    }
    const idx=featuredCars.findIndex(fc=>fc.groupId===c.groupId);
    featuredCars[idx]=c;
    const ready=renderStage(idx,driving);
    if(driving)document.dispatchEvent(new Event("revaro:arrive"));
    document.querySelector(".stage-thumb.active")?.focus({preventScroll:true});
    haptic("light");
    return ready;
  }
  function renderShortlist(){
    const thumbs=document.getElementById("stageThumbs");
    const count=4;
    if(state.stageIdx<windowStart || state.stageIdx>=windowStart+count)
      windowStart=Math.min(Math.floor(state.stageIdx/count)*count,Math.max(0,featuredCars.length-count));
    const visible=featuredCars.slice(windowStart,windowStart+count);
    const signature=visible.map(c=>c.id).join("|");
    if(thumbs.dataset.list!==signature){
      thumbs.dataset.list=signature;
      thumbs.innerHTML=visible.map((fc,i)=>{
        const spec=RevaroLights.specFor(fc);
        const thumb=spec.src.replace(/^assets\/(night\/[^/]+-solo|sunset\/[^/]+)\.webp$/,(_,path)=>'assets/thumbs/'+path.split('/')[1]+'.webp');
        const photo=spec.frame?'<span class="mini-frame"><img style="'+RevaroLights.placement(spec.frame)+'" src="'+thumb+'" alt=""></span>':'<img src="'+thumb+'" alt="">';
        const desc=escapeHtml(fc.groupName+" · "+fc.tabLabel);
        return '<button type="button" class="stage-thumb" aria-label="Показать '+desc+'" title="'+desc+'" data-stage-idx="'+(i+windowStart)+'" >'+photo+'</button>';
      }).join("")+'<button type="button" class="stage-all" aria-label="Все машины. Выбрать модель и версию" aria-haspopup="dialog" aria-controls="chooseCar"><svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect width="6.5" height="6.5" rx="1.5"/><rect x="9" width="6.5" height="6.5" rx="1.5"/><rect y="9" width="6.5" height="6.5" rx="1.5"/><rect x="9" y="9" width="6.5" height="6.5" rx="1.5"/></svg>Все</button>';
    }
    thumbs.querySelectorAll(".stage-thumb").forEach(btn=>{
      const active=Number(btn.dataset.stageIdx)===state.stageIdx;
      btn.classList.toggle("active",active);
      btn.setAttribute("aria-pressed",String(active));
    });
  }

  function formatAltPriceHtml(car) {
    if (!car.altPriceText) return "";
    if (car.altPriceLabel === "Без скидок") {
      return `<div class="car-price-rrc">Без скидок: <s>${formatPriceClean(car.altPriceText)}</s></div>`;
    }
    return `<div class="car-price-rrc">${escapeHtml(car.altPriceLabel)}: ${formatPriceClean(car.altPriceText)}</div>`;
  }

  function swapImageSmooth(imgEl, nextSrc, nextAlt) {
    if (!imgEl || !nextSrc) return;
    clearTimeout(imgEl.swapTimer);
    imgEl.classList.remove("is-fading");
    if (imgEl.getAttribute("src") === nextSrc) return;
    imgEl.classList.add("is-fading");
    imgEl.swapTimer=setTimeout(() => {
      imgEl.src = nextSrc;
      if (nextAlt) imgEl.alt = nextAlt;
      imgEl.classList.remove("is-fading");
    }, 110);
  }

  // =========================================================================
  // 1. Шапка, статистика и тикер
  // =========================================================================
  function initHeaderAndTicker() {
    document.getElementById("heroUpdated").textContent = data.updated;
    document.getElementById("pdfDateLabel").textContent = data.updated;
    const footerUpd = document.getElementById("footerUpdated");
    if (footerUpd) footerUpd.textContent = data.updated;

    document.getElementById("statCount").textContent = `${groups.length} ${plural(groups.length, ["модель", "модели", "моделей"])}`;
    const genCnt = data.generationCount || groups.reduce((s, g) => s + (g.generations?.length || 1), 0);
    document.getElementById("statSubCount").textContent = `${genCnt} ${plural(genCnt, ["поколение", "поколения", "поколений"])} · ${cars.length} версий`;

    const prices = cars.map((c) => c.priceNum).filter((p) => p > 0);
    if (prices.length) {
      document.getElementById("statMinPrice").textContent = `от ${fmtShortPrice(Math.min(...prices))}`;
    }
    const maxDisc = cars.filter(c=>c.source).length;
    if (maxDisc > 0) {
      document.getElementById("statMaxDiscount").textContent = maxDisc+" версий";
    }

    const track = document.getElementById("tickerTrack");
    const control = document.getElementById("tickerControl");
    const reel = track.parentElement;
    const listed = new Set();
    const featured = cars.filter(c => {
      if (!c.source || listed.has(c.groupId)) return false;
      listed.add(c.groupId);
      return true;
    });
    function tape(copy){
      const buttons = featured.map(c=>`<button class="ticker-item" type="button" data-open-car="${c.id}" ${copy?'tabindex="-1"':''}>
        <strong>${escapeHtml(c.groupName)}</strong>
        <span class="ticker-price">${escapeHtml(c.priceText)}</span>
        <span class="ticker-kind">${escapeHtml(c.sourceLabel)}</span></button>`).join("");
      return '<div class="ticker-set"'+(copy?' aria-hidden="true"':'')+'>'+buttons+'</div>';
    }
    track.innerHTML = tape(false)+tape(true);
    const motion=matchMedia("(prefers-reduced-motion: reduce)");
    const loopTime=Math.max(32,track.firstElementChild.offsetWidth/59);
    track.style.setProperty("--tape-time",loopTime+"s");
    const pause = paused=>{
      if(control.parentElement.classList.contains("paused")===paused)return;
      const offset=track.getBoundingClientRect().left-reel.getBoundingClientRect().left;
      const half=track.firstElementChild.offsetWidth;
      control.closest(".ticker-wrap").classList.toggle("paused",paused);
      control.setAttribute("aria-label",paused?"Запустить строку цен":"Остановить строку цен");
      if(paused) reel.scrollLeft=(-offset+half)%half;
      else {
        const pos=reel.scrollLeft%half;
        reel.scrollLeft=0;
        track.style.animationDelay=-(pos/half)*loopTime+"s";
      }
    };
    if(motion.matches) pause(true);
    motion.addEventListener("change",()=>pause(motion.matches));
    control.onclick=()=>pause(!control.parentElement.classList.contains("paused"));
    track.addEventListener("focusin",e=>{
      if(!e.target.matches(":focus-visible"))return;
      pause(true);
      e.target.scrollIntoView({block:"nearest",inline:"center",behavior:"instant"});
    });
  }

  // =========================================================================
  // 2. Интерактивный шоурум в Hero
  // =========================================================================
  function renderStage(idx,driving=false) {
    if (!featuredCars.length) return;
    state.stageIdx = (idx + featuredCars.length) % featuredCars.length;
    const car = featuredCars[state.stageIdx];

    const img = document.getElementById("stageImg");
    const hero = img.closest(".hero");
    const wasOpen=!!img.dataset.car;
    img.dataset.car=car.id;
    const ready=RevaroLights.select(car,driving);
    if(wasOpen)sfx.model(RevaroLights.specFor(car).tone);
    try { localStorage.setItem(stageStorage,car.id) } catch {}
    const unknown=car.ownership?.unavailable;
    hero.querySelector(".focus-name").textContent=unknown?"Мощность двигателя":"Расход по оценке REVARO";
    hero.querySelector(".focus-litres").textContent=unknown?(car.hp?car.hp+" л.с.":car.engine):car.ownership.consumption.toLocaleString("ru-RU")+" л / 100 км";
    const cost=hero.querySelector("#focusCost");
    cost.hidden=!!unknown;
    cost.dataset.calcCar=car.id;
    img.alt=car.groupName+" "+car.trim;
    document.getElementById("inspectCar").setAttribute("aria-label","Открыть паспорт "+car.groupName);
    document.getElementById("stageBadge").textContent = car.tabLabel;
    document.getElementById("stageDate").textContent = car.years;
    document.getElementById("stageTrim").textContent = `${car.genLabel} · ${car.trim}`;
    document.getElementById("stageModel").textContent = car.groupName;
    const range = car.priceText.match(/^([\d\s]+)\s*[–-]\s*([\d\s]+)\s*₽/);
    const millions = n=>(Number(n.replace(/\s/g,""))/1e6).toLocaleString("ru-RU",{maximumFractionDigits:3});
    const priceText = range ? millions(range[1])+"–"+millions(range[2])+" млн ₽" : car.priceText;
    animatePriceLabel(document.getElementById("stagePrice"), {...car,priceText});
    applyBrandAtmosphere(car);
    const altEl = document.getElementById("stageAltPrice");
    altEl.textContent = car.altPriceText ? `${car.altPriceLabel}: ${car.altPriceText.replace(/(\d)\s+(?=\d|₽)/g, "$1\u00a0")}` : "";

    document.getElementById("stageEngine").textContent = shortEngineSpec(car);
    document.getElementById("stageKpp").textContent = shortKppSpec(car.kpp);
    document.getElementById("stageDrive").textContent = shortDriveSpec(car.drive);

    const openCar = () => openCarModal(car.id);
    document.getElementById("stageOpenBtn").onclick = openCar;
    document.querySelector(".stage-media").onclick = openCar;
    document.getElementById("inspectCar").onclick = openCar;

    renderShortlist();
    return ready;
  }

  // =========================================================================
  // 3. Каталог: Поколения / Модификации (точечное обновление без моргания!)
  // =========================================================================
  function matchesCarFilter(c) {
    if (state.onlySaved && !saved.has(c.id)) return false;
    if (state.tier !== "all" && c.tier !== state.tier) return false;
    if (state.budgetMode === "monthly") {
      if (state.maxMonthly > 0 && monthlyOwnershipEstimate(c) > state.maxMonthly) return false;
    } else if (state.maxBudget && (c.priceNum || 0) > state.maxBudget) {
      return false;
    }
    for (const t of state.tags) {
      if (t === "sourced" ? !c.source : !c.tags.includes(t)) return false;
    }
    if (state.search.trim() && !matchesSearchQuery(c, state.search)) return false;
    return true;
  }

  function getFilteredGroups() {
    let list = groups
      .map((g) => {
        const visibleGens = (g.generations || [])
          .map((gen) => {
            const matchedVars = (gen.variants || []).filter(matchesCarFilter);
            if (!matchedVars.length) return null;
            return { ...gen, visibleVariants: matchedVars };
          })
          .filter(Boolean);

        if (!visibleGens.length) return null;
        const allVisible = visibleGens.flatMap((vg) => vg.visibleVariants);
        const minP = Math.min(...allVisible.map((v) => v.priceNum || 9e9));
        const maxP = Math.max(...allVisible.map((v) => v.priceNum || 0));
        const maxD = Math.max(0, ...allVisible.map((v) => v.discount || 0));
        return {
          ...g,
          visibleGens,
          visibleTrims: allVisible,
          filteredMinPrice: minP,
          filteredMaxPrice: maxP,
          filteredMaxDiscount: maxD,
        };
      })
      .filter(Boolean);

    if(state.sort==="default") list.sort((a,b)=>b.latestDate.localeCompare(a.latestDate));
    if (state.sort === "price-asc") {
      list.sort((a, b) => a.filteredMinPrice - b.filteredMinPrice);
    } else if (state.sort === "price-desc") {
      list.sort((a, b) => b.filteredMaxPrice - a.filteredMaxPrice);
    } else if (state.sort === "discount-desc") {
      list.sort((a, b) => b.filteredMaxDiscount - a.filteredMaxDiscount);
    }
    return list;
  }

  function getFilteredCars() {
    let list = cars.filter(matchesCarFilter);
    if(state.sort==="default") list.sort((a,b)=>b.date.localeCompare(a.date));
    if (state.sort === "price-asc") {
      list = [...list].sort((a, b) => (a.priceNum || 9e9) - (b.priceNum || 9e9));
    } else if (state.sort === "price-desc") {
      list = [...list].sort((a, b) => (b.priceNum || 0) - (a.priceNum || 0));
    } else if (state.sort === "discount-desc") {
      list = [...list].sort((a, b) => (b.discount || 0) - (a.discount || 0));
    }
    return list;
  }

  function resolveActiveCarForGroup(fg) {
    const gens = fg.visibleGens;
    let gen = gens.find((x) => x.genId === state.activeGen[fg.groupId]) || gens[0];
    state.activeGen[fg.groupId] = gen.genId;

    const varKey = `${fg.groupId}:${gen.genId}`;
    const vars = gen.visibleVariants;
    let car = vars.find((x) => x.id === state.activeVar[varKey]) || vars[0];
    state.activeVar[varKey] = car.id;
    return { gen, car };
  }

  // Короткие чистые подписи ТТХ на карточке каталога (без обрезки многоточием)
  function shortEngineSpec(c) {
    const m = (c.engine || "").match(/^(\d\.\d\s*T?)/i);
    const vol = m ? m[1].replace(/\s+/g, "").trim() : "";
    if (c.hp && vol) return `${vol} · ${c.hp} л.с.`;
    if (c.hp) return `${c.hp} л.с.`;
    return c.engine;
  }

  function shortKppSpec(kpp) {
    return String(kpp || "")
      .replace(/\s*\(робот\)/gi, "")
      .replace(/\s*\(гибрид\)/gi, "")
      .replace(/M Steptronic/gi, "")
      .replace(/Renault JR5/gi, "")
      .replace(/DQ\d+/gi, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function shortDriveSpec(drive) {
    return String(drive || "")
      .replace(/Полный в базе/i, "Полный 4WD")
      .replace(/Полный M xDrive/i, "M xDrive")
      .replace(/Полный XWD/i, "Полный XWD")
      .replace(/Полный AWD/i, "Полный AWD")
      .trim();
  }

  function buildCardDynamicHtml(c) {
    return `
      <div class="car-prices">
        <div class="car-price-main">${formatPriceClean(c.priceText)}</div>
        ${formatAltPriceHtml(c)}
      </div>
      <div class="car-specs">
        <div class="spec-pill"><span>Мотор</span><strong title="${escapeHtml(c.engine)}">${escapeHtml(shortEngineSpec(c))}</strong></div>
        <div class="spec-pill"><span>КПП</span><strong title="${escapeHtml(c.kpp)}">${escapeHtml(shortKppSpec(c.kpp))}</strong></div>
        <div class="spec-pill"><span>Привод</span><strong title="${escapeHtml(c.drive)}">${escapeHtml(shortDriveSpec(c.drive))}</strong></div>
      </div>
      ${sourceLine(c)}
    `;
  }

  function buildBadgesHtml(c) {
    const discountBadge =
      c.discount >= 100000
        ? `<span class="badge badge-discount">-${fmtNum(Math.round(c.discount / 1000))} тыс. ₽</span>`
        : "";
    return `<span class="badge badge-${c.badgeType}">${escapeHtml(c.badge)}</span>${discountBadge}`;
  }

  function buildGenTabsHtml(fg, activeGen) {
    const gens = fg.visibleGens;
    if (gens.length <= 1) {
      const g0 = gens[0];
      return `
        <div class="gen-single-bar">
          <span class="gen-single-bar-left">
            <span class="status-dot status-dot-${g0.marketStatus}"></span>
            <span>${escapeHtml(g0.genLabel)}</span>
          </span>
          <span class="gen-single-tag">${escapeHtml(g0.years)}</span>
        </div>`;
    }
    return `
      <div class="gen-tabs-wrap">
        <div class="gen-tabs" role="tablist" aria-label="Поколения ${escapeHtml(fg.name)}">
          ${gens
            .map((gen) => {
              const parts = String(gen.genShort || "").split("·").map((s) => s.trim());
              const mainName = parts[0] || gen.genShort;
              const yrText = parts[1] || gen.years;
              return `
              <button type="button" class="gen-tab ${gen.genId === activeGen.genId ? "active" : ""}"
                role="tab" aria-selected="${gen.genId === activeGen.genId}"
                data-card-gen="${gen.genId}" data-group-id="${fg.groupId}" title="${escapeHtml(gen.genLabel)} (${escapeHtml(gen.years)})">
                <span class="gen-tab-top">
                  <span class="status-dot status-dot-${gen.marketStatus}"></span>
                  <span class="gen-tab-name">${escapeHtml(mainName)}</span>
                </span>
                <span class="gen-tab-yr">${escapeHtml(yrText)}</span>
              </button>`;
            })
            .join("")}
        </div>
      </div>`;
  }

  function buildVariantPillsHtml(fg, activeGen, activeCar) {
    const vars = activeGen.visibleVariants;
    if (vars.length <= 1) {
      return `
        <div class="variant-pills">
          <span class="variant-single-pill">${escapeHtml(activeCar.tabLabel)} · ${escapeHtml(activeCar.bodyType || activeCar.years)}</span>
        </div>`;
    }
    return `
      <div class="variant-pills" role="tablist" aria-label="Версии ${escapeHtml(fg.name)}">
        ${vars
          .map(
            (v) => `
            <button type="button" class="variant-pill ${v.id === activeCar.id ? "active" : ""}"
              role="tab" aria-selected="${v.id === activeCar.id}"
              data-card-var="${v.id}" data-group-id="${fg.groupId}" data-gen-id="${activeGen.genId}">
              ${escapeHtml(v.tabLabel)}
            </button>`
          )
          .join("")}
      </div>`;
  }

  function isCarInBattle(carId) {
    return state.compareSlots.includes(carId);
  }

  function activeBattleIds() {
    return state.compareSlots.filter(Boolean);
  }

  function updateCardInPlace(cardEl, groupId) {
    const filtered = getFilteredGroups();
    const fg = filtered.find((item) => item.groupId === groupId);
    if (!fg) return;
    const { gen, car } = resolveActiveCarForGroup(fg);

    // 1. Плавная смена фото поколения/модификации
    const imgEl = cardEl.querySelector(".car-media img");
    cardEl.querySelector(".save-car").outerHTML=saveControl(car);
    swapImageSmooth(imgEl, photo(car), `${car.groupName} ${car.genLabel}`);

    // 2. Бейджи и HUD-подзаголовок на фото
    const badges = cardEl.querySelector(".car-badges");
    if (badges) badges.innerHTML = buildBadgesHtml(car);

    cardEl.querySelector(".put-stage").outerHTML=stageControl(car);
    const hudSub = cardEl.querySelector(".car-media-sub");
    if (hudSub) hudSub.textContent = `${car.trim} · ${car.years}`;

    // 3. Активный таб поколения + перерисовка пилюль версий
    cardEl.querySelectorAll("[data-card-gen]").forEach((btn) => {
      const isAct = btn.dataset.cardGen === gen.genId;
      btn.classList.toggle("active", isAct);
      btn.setAttribute("aria-selected", String(isAct));
    });

    const varWrap = cardEl.querySelector(".variant-pills-slot");
    if (varWrap) {
      varWrap.innerHTML = buildVariantPillsHtml(fg, gen, car);
    }

    // 4. Ссылки «Паспорт» и «+ Сравнить»
    cardEl.querySelectorAll("[data-open-car]").forEach((el) => {
      el.dataset.openCar = car.id;
    });

    const cmpBtn = cardEl.querySelector("[data-toggle-compare]");
    if (cmpBtn) {
      cmpBtn.dataset.toggleCompare = car.id;
      const isCompared = isCarInBattle(car.id);
      cmpBtn.classList.toggle("selected", isCompared);
      cmpBtn.textContent = isCompared ? "✓ В баттле" : "+ Сравнить";
    }

    // 5. Обновляем цену/ТТХ/нюанс (с плавным одометром цены!)
    const dyn = cardEl.querySelector(".car-dynamic");
    if (dyn) {
      const prevPriceVal = dyn.querySelector(".car-price-main")?.dataset.odoVal;
      dyn.innerHTML = buildCardDynamicHtml(car);
      const nextPriceEl = dyn.querySelector(".car-price-main");
      if (nextPriceEl) {
        if (prevPriceVal) nextPriceEl.dataset.odoVal = prevPriceVal;
        animatePriceLabel(nextPriceEl, car);
      }
    }
  }

  function syncCompareButtonsInPlace() {
    document.querySelectorAll("[data-toggle-compare]").forEach((btn) => {
      const isCompared = isCarInBattle(btn.dataset.toggleCompare);
      btn.classList.toggle("selected", isCompared);
      if (btn.classList.contains("btn-compare-toggle")) {
        btn.textContent = isCompared ? "✓ В баттле" : "+ Сравнить";
      }
    });
  }

  const catalogGrid = document.getElementById("carsGrid");
  catalogGrid.addEventListener("error", event => {
    const img = event.target;
    if (!img.matches(".car-media img")) return;
    const failed = img.src;
    if (img.dataset.retried !== failed) {
      img.dataset.retried = failed;
      setTimeout(() => {
        if (img.isConnected && img.src === failed && !img.naturalWidth) img.src = failed;
      }, 650);
      return;
    }
    img.classList.remove("photo-loading");
    img.classList.add("photo-missing");
  }, true);
  catalogGrid.addEventListener("load", event => {
    const img = event.target;
    if (!img.matches(".car-media img")) return;
    delete img.dataset.retried;
    img.classList.remove("photo-missing", "photo-loading");
  }, true);

  function renderCatalog() {
    const grid = document.getElementById("carsGrid");
    const tblWrap = document.getElementById("liveTableWrap");
    const tblBody = document.getElementById("liveTableBody");
    const empty = document.getElementById("emptyState");
    const noBookmarks = state.onlySaved && !saved.size;
    empty.querySelector("h3").textContent = noBookmarks ? "В избранном пока пусто" : "По таким фильтрам машин пока нет";
    empty.querySelector("p").textContent = noBookmarks
      ? "Нажми на закладку в углу фотографии, чтобы сохранить выбранную версию."
      : "Измени параметры или сбрось фильтры, чтобы увидеть всю подборку.";
    const countEl = document.getElementById("resultsCount");
    const resetBtn = document.getElementById("resetFiltersBtn");

    garageStatus();
    const hasActiveFilter = state.onlySaved ||
      state.search.trim() !== "" || state.tier !== "all" || state.tags.size > 0 || state.maxBudget !== null;
    resetBtn.hidden = !hasActiveFilter;
    const tally = document.querySelector("#openFilters b");
    const filters = state.tags.size + Number(state.maxBudget !== null) + Number(state.tier !== "all");
    tally.hidden = !filters;
    tally.textContent = filters;

    if (state.view === "cards") {
      const list = getFilteredGroups();
      const totalGens = list.reduce((acc, g) => acc + g.visibleGens.length, 0);
      const totalVars = list.reduce((acc, g) => acc + g.visibleTrims.length, 0);
      countEl.textContent = `Показано ${list.length} ${plural(list.length, ["модель", "модели", "моделей"])} · ${totalGens} пок. · ${totalVars} версий`;

      if (!list.length) {
        grid.hidden = true;
        tblWrap.hidden = true;
        empty.hidden = false;
        return;
      }

      empty.hidden = true;
      grid.hidden = false;
      tblWrap.hidden = true;

      grid.innerHTML = list
        .map((fg, cardIdx) => {
          const { gen, car } = resolveActiveCarForGroup(fg);
          const isCompared = isCarInBattle(car.id);
          return `
          <article class="car-card spotlight-card" style="--card-i:${cardIdx}" data-card-group="${fg.groupId}">
            ${saveControl(car)}
            <div class="car-media" data-open-car="${car.id}" data-cursor="СМОТРЕТЬ">
              <img class="photo-loading" src="${photo(car)}" alt="${escapeHtml(fg.name)}"
                loading="${cardIdx >= 6 ? 'lazy' : 'eager'}"
                decoding="async" fetchpriority="${cardIdx < 3 ? 'auto' : 'low'}" />
              <div class="car-media-grad"></div>
              <div class="car-badges">${buildBadgesHtml(car)}</div>
              <div class="car-media-hud">
                <div style="min-width:0;">
                  <h3 class="car-media-title">${escapeHtml(fg.name)}</h3>
                  <div class="car-media-sub">${escapeHtml(car.trim)} · ${escapeHtml(car.years)}</div>
                </div>
                ${stageControl(car)}
              </div>
            </div>
            <div class="car-body">
              <div class="card-config">
                ${car.videoTag?`<span class="editionTag">${car.videoTag==="Карусель"?"Из карусели":"Из видео: "+escapeHtml(car.videoTag)}</span>`:""}
                ${buildGenTabsHtml(fg, gen)}
                <div class="variant-pills-slot">${buildVariantPillsHtml(fg, gen, car)}</div>
              </div>

              <div class="car-dynamic">${buildCardDynamicHtml(car)}</div>

              ${EVOLUTION_PAIRS.some(p=>p.before.groupId===fg.groupId) ? `<button class="studio-link" data-studio="${fg.groupId}"><span class="split-symbol"></span>Эволюция модели</button>` : ""}
              <div class="car-actions">
                <button type="button" class="btn-card-open" data-open-car="${car.id}">Паспорт модели</button>
                <button type="button" class="btn-compare-toggle ${isCompared ? "selected" : ""}" data-toggle-compare="${car.id}">
                  ${isCompared ? "✓ В баттле" : "+ Сравнить"}
                </button>
              </div>
            </div>
          </article>`;
        })
        .join("");
    } else {
      const list = getFilteredCars();
      countEl.textContent = `Показано ${list.length} модификаций из ${cars.length}`;

      if (!list.length) {
        grid.hidden = true;
        tblWrap.hidden = true;
        empty.hidden = false;
        return;
      }

      empty.hidden = true;
      grid.hidden = true;
      tblWrap.hidden = false;
      tblBody.innerHTML = list
        .map(
          (c) => `
          <tr data-open-car="${c.id}">
            <td>
              <div class="tbl-model">${escapeHtml(c.groupName)} · ${escapeHtml(c.trim)}</div>
              <div class="tbl-gen-badge">
                <span class="status-dot status-dot-${c.marketStatus}"></span>
                <span>${escapeHtml(c.genLabel)} (${escapeHtml(c.years)}) · ${escapeHtml(c.marketLabel)}</span>
              </div>
            </td>
            <td>
              <div>${escapeHtml(c.engine)}</div>
              <div class="tbl-sub">${escapeHtml(c.drive)}</div>
            </td>
            <td><strong>${escapeHtml(c.kpp)}</strong></td>
            <td class="tbl-price">${escapeHtml(c.priceText)}${sourceLine(c)}</td>
            <td style="color:var(--text-muted);">${c.altPriceText ? `${escapeHtml(c.altPriceLabel)}: ${escapeHtml(c.altPriceText)}` : "—"}</td>
            <td style="max-width:260px; color: var(--text-muted); font-size:12.5px;">${escapeHtml(c.notes)}</td>
            <td><button type="button" class="btn btn-ghost btn-sm" data-open-car="${c.id}">Открыть</button>${stageControl(c)}</td>
          </tr>`
        )
        .join("");
    }

    bindSpotlightCards();
  }

  // =========================================================================
  // 4. Сгруппированный стеклянный пикер + Баттл с переключением поколений
  // =========================================================================
  const pickers = {};

  function closeAllPickers(exceptKey = null) {
    Object.entries(pickers).forEach(([k, p]) => {
      if (k !== exceptKey) p.close();
    });
  }

  function createCarPicker(key, containerId, { allowClear = false, placeholder = "— Не выбран —", onChange }) {
    const root = document.getElementById(containerId);
    if (!root) return null;

    let selectedId = null;
    let isOpen = false;
    let query = "";

    root.innerHTML = `
      <button type="button" class="car-picker-trigger" aria-haspopup="listbox" aria-expanded="false">
        <span class="picker-trigger-main"></span>
        <svg class="picker-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8h14M5 16h14"/></svg>
      </button>
      <div class="car-picker-menu" hidden>
        <div class="car-picker-search-wrap">
          <input type="search" class="car-picker-search" placeholder="Поиск: Vesta 2019, дорест, Sport, M5 F90..." autocomplete="off" />
        </div>
        <div class="car-picker-list" role="listbox"></div>
      </div>
    `;

    const trigger = root.querySelector(".car-picker-trigger");
    const triggerMain = root.querySelector(".picker-trigger-main");
    const menu = root.querySelector(".car-picker-menu");
    const searchInput = root.querySelector(".car-picker-search");
    const listEl = root.querySelector(".car-picker-list");

    function renderTrigger() {
      const car = selectedId ? cars.find((c) => c.id === selectedId) : null;
      if (!car) {
        triggerMain.innerHTML = `<span class="picker-trigger-placeholder">${escapeHtml(placeholder)}</span>`;
        return;
      }
      triggerMain.innerHTML = `
        <img class="picker-trigger-thumb" loading="lazy" src="${car.cover}" alt="" />
        <span class="picker-trigger-text">
          <span class="picker-trigger-title">${escapeHtml(car.groupName)} · ${escapeHtml(car.trim)}</span>
          <span class="picker-trigger-sub">${escapeHtml(car.genShort)} (${escapeHtml(car.years)}) · <span class="picker-amount">${escapeHtml(car.priceText)}</span></span>
        </span>
      `;
    }

    function renderOptions() {
      const filtered = cars.filter((c) => matchesSearchQuery(c, query));

      const clearHtml =
        allowClear && selectedId && !query.trim()
          ? `<button type="button" class="car-picker-option car-picker-option-clear" data-pick-val="">× Убрать автомобиль</button>`
          : "";

      if (!filtered.length) {
        listEl.innerHTML = `${clearHtml}<div style="padding:16px; text-align:center; font-size:12.5px; color:var(--text-dim);">По запросу «${escapeHtml(query)}» ничего не найдено</div>`;
        return;
      }

      // Группируем по (Модель + Поколение)
      const buckets = [];
      const bucketMap = new Map();
      for (const c of filtered) {
        const bKey = `${c.groupId}:${c.genId}`;
        let b = bucketMap.get(bKey);
        if (!b) {
          b = {
            title: `${c.groupName} · ${c.genLabel}`,
            years: c.years,
            marketStatus: c.marketStatus,
            marketLabel: c.marketLabel,
            items: [],
          };
          bucketMap.set(bKey, b);
          buckets.push(b);
        }
        b.items.push(c);
      }

      const html = buckets
        .map(
          (b) => `
          <div class="picker-group-head">
            <span>${escapeHtml(b.title)}</span>
            <span class="picker-group-status is-${b.marketStatus}">${escapeHtml(b.marketLabel)}</span>
          </div>
          ${b.items
            .map(
              (c) => `
              <button type="button" class="car-picker-option ${c.id === selectedId ? "selected" : ""}" role="option" aria-selected="${c.id === selectedId}" data-pick-val="${c.id}">
                <img class="picker-opt-img" src="${c.cover}" alt="" loading="lazy" />
                <span class="picker-opt-info">
                  <span class="picker-opt-name">${escapeHtml(c.trim)}</span>
                  <span class="picker-opt-trim">${escapeHtml(c.years)} · ${escapeHtml(c.kpp)} · ${escapeHtml(c.drive)}</span>
                </span>
                <span class="picker-opt-price">${fmtShortPrice(c.priceNum)}</span>
              </button>`
            )
            .join("")}`
        )
        .join("");

      listEl.innerHTML = clearHtml + html;
    }

    function open() {
      closeAllPickers(key);
      isOpen = true;
      query = "";
      searchInput.value = "";
      renderOptions();
      menu.hidden = false;
      root.classList.add("open");
      trigger.setAttribute("aria-expanded", "true");
      setTimeout(() => searchInput.focus(), 20);
    }

    function close() {
      isOpen = false;
      menu.hidden = true;
      root.classList.remove("open");
      trigger.setAttribute("aria-expanded", "false");
    }

    function setValue(id) {
      selectedId = id || null;
      renderTrigger();
      if (isOpen) renderOptions();
    }

    trigger.addEventListener("click", (e) => {
      e.stopPropagation();
      if (isOpen) close();
      else open();
    });

    searchInput.addEventListener("input", (e) => {
      query = e.target.value;
      renderOptions();
    });

    listEl.addEventListener("click", (e) => {
      const opt = e.target.closest("[data-pick-val]");
      if (!opt) return;
      e.stopPropagation();
      const val = opt.dataset.pickVal || null;
      setValue(val);
      close();
      haptic("light");
      if (onChange) onChange(val);
    });

    menu.addEventListener("click", (e) => e.stopPropagation());

    renderTrigger();

    const api = { open, close, setValue };
    pickers[key] = api;
    return api;
  }

  function initCompareSelectors() {
    createCarPicker("compareA", "pickerCompareA", {
      allowClear: true,
      placeholder: "— Выбрать авто 1 (модель, год, рестайл) —",
      onChange: (val) => {
        state.compareSlots[0] = val;
        renderCompare();
        syncCompareButtonsInPlace();
      },
    });

    createCarPicker("compareB", "pickerCompareB", {
      allowClear: true,
      placeholder: "— Выбрать авто 2 (модель, год, рестайл) —",
      onChange: (val) => {
        state.compareSlots[1] = val;
        renderCompare();
        syncCompareButtonsInPlace();
      },
    });
  }

  let isCompareSectionVisible = false;

  function updateCompareDock() {
    const dock = document.getElementById("compareDock");
    const badge = document.getElementById("navCompareBadge");
    const active = activeBattleIds();
    const count = active.length;
    const mobileBadge = document.getElementById("miniBattle");
    mobileBadge.hidden = !count;
    mobileBadge.textContent = String(count);

    if (badge) {
      badge.textContent = String(count);
      badge.hidden = count === 0;
    }

    if (count === 0 || isCompareSectionVisible || state.page !== "catalog") {
      dock.hidden = true;
      return;
    }

    const names = active
      .map((id) => {
        const c = cars.find((x) => x.id === id);
        return c ? `${c.groupName} (${c.tabLabel})` : "";
      })
      .filter(Boolean);
    document.getElementById("compareDockText").textContent =
      count === 1 ? `${names[0]} · выбери 2-е авто` : names.join(" vs ");
    dock.hidden = false;
  }

  function initCompareDockVisibility() {
    const compareSec = document.getElementById("compare");
    if (!compareSec || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        isCompareSectionVisible = entries[0]?.isIntersecting || false;
        updateCompareDock();
      },
      { threshold: 0.12 }
    );
    io.observe(compareSec);
  }

  function clearCompare() {
    state.compareSlots = [null, null];
    haptic("light");
    renderCompare();
    syncCompareButtonsInPlace();
  }

  function renderEmptyCompareSlot(slotIdx) {
    const pickerKey = slotIdx === 0 ? "compareA" : "compareB";
    const title = slotIdx === 0 ? "Автомобиль 1 не выбран" : "Автомобиль 2 не выбран";
    const sub = slotIdx === 0 ? "Нажми, чтобы выбрать модель, поколение или год" : "Выбери соперника — можно сравнить даже дорест vs рест";
    return `
      <div class="compare-hero-card is-empty" data-open-picker="${pickerKey}">
        <div class="compare-empty-visual">
          <span class="compare-empty-cta">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            <span>Выбрать автомобиль</span>
          </span>
        </div>
        <div class="compare-hero-meta">
          <h3 style="color:var(--text-muted);">${title}</h3>
          <div class="car-trim">${sub}</div>
        </div>
      </div>`;
  }

  function renderFilledCompareSlot(car, slotIdx) {
    const group = groups.find((g) => g.groupId === car.groupId);
    const gens = group?.generations || [];
    const activeGen = gens.find((g) => g.genId === car.genId) || gens[0];
    const vars = activeGen?.variants || [car];

    const genHtml =
      gens.length > 1
        ? `<div class="gen-tabs">
            ${gens
              .map(
                (g) => `
                <button type="button" class="gen-tab ${g.genId === car.genId ? "active" : ""}"
                  data-battle-slot="${slotIdx}" data-battle-gen="${g.genId}" data-battle-group="${car.groupId}">
                  <span class="status-dot status-dot-${g.marketStatus}"></span>
                  <span>${escapeHtml(g.genShort)}</span>
                </button>`
              )
              .join("")}
           </div>`
        : `<div class="gen-single-bar">
            <span class="gen-single-bar-left">
              <span class="status-dot status-dot-${car.marketStatus}"></span>
              <span>${escapeHtml(car.genLabel)} · ${escapeHtml(car.years)}</span>
            </span>
          </div>`;

    const varHtml =
      vars.length > 1
        ? `<div class="variant-pills">
            ${vars
              .map(
                (v) => `
                <button type="button" class="variant-pill ${v.id === car.id ? "active" : ""}"
                  data-battle-slot="${slotIdx}" data-battle-var="${v.id}">
                  ${escapeHtml(v.tabLabel)}
                </button>`
              )
              .join("")}
           </div>`
        : `<div class="variant-pills"><span class="variant-single-pill">${escapeHtml(car.tabLabel)}</span></div>`;

    return `
      <div class="compare-hero-card">
        <button type="button" class="compare-slot-clear" data-clear-slot="${slotIdx}" aria-label="Убрать из сравнения" title="Убрать авто">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
        <div class="compare-hero-img" data-open-car="${car.id}" style="cursor:pointer;">
          <img loading="lazy" src="${car.cover}" alt="${escapeHtml(car.groupName)}" />
          <span class="badge badge-${car.badgeType} compare-slot-badge">${escapeHtml(car.marketLabel)} · ${escapeHtml(car.years)}</span>
          <div class="compare-img-hud">
            <div style="min-width:0;">
              <h3 class="compare-img-title">${escapeHtml(car.groupName)}</h3>
              <div class="compare-img-sub">${escapeHtml([...new Set([car.genLabel,car.trim])].join(" · "))}</div>
            </div>
            <div class="compare-img-price">${formatPriceClean(car.priceText)}</div>
          </div>
        </div>
        <div class="compare-slot-controls">${genHtml}${varHtml}</div>
      </div>`;
  }

  function centerBattleChoices() {
    const active = "#presetDuels [aria-pressed=true], #compareBoard .compare-slot-controls button.active";
    document.querySelectorAll(active).forEach(button => {
      const row = button.parentElement;
      if (row.scrollWidth > row.clientWidth) {
        row.scrollLeft += button.getBoundingClientRect().left - row.getBoundingClientRect().left
          - (row.clientWidth - button.offsetWidth) / 2;
      }
    });
  }

  // Одинаковая дистанция для двух машин и подробного калькулятора.
  const kmControl=document.getElementById("calcKmRange");
  const insurance=document.getElementById("calcKaskoCheck");
  const mileageKey="revaro_annual_km";
  try{
    const km=Number(localStorage.getItem(mileageKey));
    if(km>=+kmControl.min && km<=+kmControl.max)kmControl.value=km;
  }catch{}
  let costMonths=1;
  function yearlyExpenses(own,km,price,withKasko,enhanced=false){
    return [
      km/100*own.consumption*own.fuelPrice,
      own.serviceYear,
      own.taxYear*(enhanced?3:1),
      own.osago,
      withKasko?Math.round(price*own.kaskoPct/100):0
    ];
  }
  function comparisonCosts(a,b){
    const pair=[a,b];
    const missing=pair.filter(c=>c.ownership?.unavailable || !c.ownership);
    if(missing.length)return '<section class="road-cost"><h3>Расходы на содержание</h3><p>Для '+missing.map(c=>escapeHtml(c.groupName)).join(" и ")+' пока нет полной оценки расходов. Сравнение сумм недоступно.</p></section>';
    return `<section class="road-cost" aria-label="Сравнение расходов">
      <div class="cost-head">
        <h3>Расходы на содержание</h3>
        <div class="cost-period" role="group" aria-label="Период расчёта">
          ${[[1,"Месяц"],[12,"Год"],[36,"3 года"]].map(([m,title])=>`<button type="button" data-months="${m}" aria-pressed="${costMonths===m}">${title}</button>`).join("")}
        </div>
      </div>
      <div class="cost-pair">${pair.map(c=>`<div class="cost-side">
        <span>${escapeHtml(c.groupName)} · ${escapeHtml(c.genShort)} · ${escapeHtml(c.tabLabel)}</span>
        <strong></strong><small></small><div class="cost-track"><i></i></div>
      </div>`).join("")}</div>
      <div class="cost-controls">
        <div><label for="pairKm">Пробег в год <output for="pairKm" id="pairDistance"></output></label>
        <input id="pairKm" type="range" min="${kmControl.min}" max="${kmControl.max}" step="${kmControl.step}" value="${kmControl.value}"></div>
        <label><input id="pairInsurance" type="checkbox" ${insurance.checked?"checked":""}> С каско</label>
      </div>
      <div class="cost-foot">
        <b id="pairDelta" aria-live="polite"></b>
        <details><summary>Из чего складывается сумма</summary>
          <table><thead><tr><th>Статья</th>${pair.map(c=>`<th>${escapeHtml(c.groupName)} · ${escapeHtml(c.tabLabel)}</th>`).join("")}</tr></thead>
          <tbody>${["Топливо","ТО","Налог","ОСАГО","Каско"].map(k=>`<tr><th scope="row">${k}</th><td></td><td></td></tr>`).join("")}</tbody></table>
          <p>Оценка REVARO по данным каталога. Налог рассчитан для Москвы без повышающего коэффициента. Каско зависит от цены в каталоге. Стоимость топлива и годовые расходы в расчёте постоянны. Покупка, кредит, потеря стоимости и внеплановый ремонт исключены. Округление до рубля.</p>
        </details>
      </div>
    </section>`;
  }
  function showExpenses(){
    const distance=document.getElementById("pairKm");
    if(!distance)return;
    const km=Number(kmControl.value);
    const pair=state.compareSlots.map(id=>cars.find(c=>c.id===id));
    const box=distance.closest(".road-cost");
    const rows=box.querySelectorAll("tbody tr");
    const amounts=pair.map(c=>yearlyExpenses(c.ownership,km,c.priceNum,insurance.checked));
    const totals=amounts.map(items=>items.reduce((sum,n)=>sum+n,0));
    const display=totals.map(n=>Math.round(n*costMonths/12));
    distance.value=km;
    distance.setAttribute("aria-valuetext",fmtNum(km)+" км в год");
    box.querySelector("#pairInsurance").checked=insurance.checked;
    box.querySelector("#pairDistance").textContent=fmtNum(km)+" км";
    distance.style.setProperty("--distance",100*(km-distance.min)/(distance.max-distance.min)+"%");
    box.querySelectorAll(".cost-side").forEach((side,i)=>{
      side.querySelector("strong").textContent=fmtRub(display[i]);
      side.querySelector("small").textContent=(totals[i]/km).toLocaleString("ru-RU",{minimumFractionDigits:2,maximumFractionDigits:2})+" ₽/км";
      side.querySelector("i").style.transform="scaleX("+totals[i]/Math.max(...totals)+")";
      rows.forEach((row,j)=>row.cells[i+1].textContent=fmtRub(amounts[i][j]*costMonths/12));
    });
    rows[4].hidden=!insurance.checked;
    const diff=Math.abs(display[0]-display[1]);
    const cheaper=pair[display[0]<display[1]?0:1];
    const name=pair[0].groupName!==pair[1].groupName?cheaper.groupName:
      pair[0].genShort===pair[1].genShort?cheaper.tabLabel:cheaper.genShort+" · "+cheaper.tabLabel;
    const period={1:"в месяц",12:"в год",36:"за 3 года"}[costMonths];
    box.querySelector("#pairDelta").textContent=diff?name+" обходится на "+fmtRub(diff)+" дешевле "+period:"Расходы совпадают";
  }
  const board=document.getElementById("compareBoard");
  board.addEventListener("click",event=>{
    const button=event.target.closest("[data-months]");
    if(!button)return;
    costMonths=Number(button.dataset.months);
    board.querySelectorAll("[data-months]").forEach(b=>b.setAttribute("aria-pressed",b===button));
    showExpenses();
  });
  board.addEventListener("input",event=>{
    if(event.target.id==="pairKm")kmControl.value=event.target.value;
    else if(event.target.id==="pairInsurance")insurance.checked=event.target.checked;
    else return;
    showExpenses();
  });
  function saveMileage(){
    try{localStorage.setItem(mileageKey,kmControl.value)}catch{}
  }
  board.addEventListener("change",e=>{if(e.target.id==="pairKm")saveMileage()});
  kmControl.addEventListener("change",saveMileage);
  kmControl.addEventListener("input",showExpenses);
  insurance.addEventListener("change",showExpenses);

  function renderCompare() {
    document.querySelectorAll("#presetDuels [data-pair]").forEach(button => {
      button.setAttribute("aria-pressed", button.dataset.pair === state.compareSlots.join("|"));
    });
    if (state.page === "compare") requestAnimationFrame(centerBattleChoices);
    const carA = state.compareSlots[0] ? cars.find((c) => c.id === state.compareSlots[0]) : null;
    const carB = state.compareSlots[1] ? cars.find((c) => c.id === state.compareSlots[1]) : null;

    if(state.page==="compare"){
      try{
        const address=new URL(location.href);
        if(carA && carB)address.searchParams.set("battle",carA.id+"|"+carB.id);
        else address.searchParams.delete("battle");
        address.searchParams.delete("car");
        history.replaceState(null,"",address.href);
      }catch{}
    }
    if (pickers.compareA) pickers.compareA.setValue(carA ? carA.id : null);
    if (pickers.compareB) pickers.compareB.setValue(carB ? carB.id : null);
    updateCompareDock();

    const cardsRowHtml = `
      <div class="compare-cards-row">
        ${carA ? renderFilledCompareSlot(carA, 0) : renderEmptyCompareSlot(0)}
        ${carB ? renderFilledCompareSlot(carB, 1) : renderEmptyCompareSlot(1)}
      </div>`;

    if (!carA && !carB) {
      document.getElementById("compareBoard").innerHTML = `
        ${cardsRowHtml}
        <div class="compare-empty-hint">
          Выбери две машины из списков выше (можно искать по году, например <strong>Vesta 2019</strong>), нажми <strong>+ Сравнить</strong> на карточках или запусти готовую дуэль поколений сверху.
        </div>`;
      return;
    }

    if (!carA || !carB) {
      const chosen = carA || carB;
      document.getElementById("compareBoard").innerHTML = `
        ${cardsRowHtml}
        <div class="compare-empty-hint">
          Выбрано <strong>${escapeHtml(chosen.groupName)} (${escapeHtml(chosen.genShort)} · ${escapeHtml(chosen.tabLabel)})</strong> — выбери второго соперника, чтобы сравнить цены, поколения, расход и налог лоб в лоб.
        </div>`;
      return;
    }

    const diff = Math.abs((carA.priceNum || 0) - (carB.priceNum || 0));
    let diffText = diff ? "Разница в цене — <strong>"+fmtRub(diff)+"</strong>." : "Цены в каталоге совпадают.";
    if (diff >= 50000) {
      const cheaper = carA.priceNum < carB.priceNum ? carA : carB;
      diffText = `<strong>${escapeHtml(cheaper.groupName)} (${escapeHtml(cheaper.genShort)} · ${escapeHtml(cheaper.tabLabel)})</strong> доступнее на <strong>${fmtRub(diff)}</strong>.`;
    }

    const aCheaper = carA.priceNum > 0 && carB.priceNum > 0 && carA.priceNum < carB.priceNum;
    const bCheaper = carA.priceNum > 0 && carB.priceNum > 0 && carB.priceNum < carA.priceNum;
    const aMoreHp = carA.hp && carB.hp && carA.hp > carB.hp;
    const bMoreHp = carA.hp && carB.hp && carB.hp > carA.hp;
    const consA = carA.ownership?.consumption || 0;
    const consB = carB.ownership?.consumption || 0;
    const aLessFuel = consA > 0 && consB > 0 && consA < consB;
    const bLessFuel = consA > 0 && consB > 0 && consB < consA;
    const taxA = carA.ownership?.taxYear || 0;
    const taxB = carB.ownership?.taxYear || 0;
    const aLessTax = taxA > 0 && taxB > 0 && taxA < taxB;
    const bLessTax = taxA > 0 && taxB > 0 && taxB < taxA;

    document.getElementById("compareBoard").innerHTML = `
      ${cardsRowHtml}

      <div class="compare-diff-banner">
        <span>${diffText}</span>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button type="button" class="btn btn-ghost btn-sm" data-calc-car="${carA.id}">Расчёт: ${escapeHtml(carA.tabLabel)}</button>
          <button type="button" class="btn btn-ghost btn-sm" data-calc-car="${carB.id}">Расчёт: ${escapeHtml(carB.tabLabel)}</button>
        </div>
      </div>

      ${Plus.duel(carA,carB)}
      ${comparisonCosts(carA,carB)}
      <div class="compare-rows">
        <div class="pinned-pair">${[carA,carB].map(item=>'<span>'+escapeHtml(item.groupName)+' · '+escapeHtml(item.tabLabel)+'</span>').join("")}</div>
        <div class="compare-row">
          <div class="compare-cell">${escapeHtml(carA.genLabel)} <span style="color:var(--text-dim);">(${escapeHtml(carA.years)})</span></div>
          <div class="compare-row-label">Поколение / годы</div>
          <div class="compare-cell right">${escapeHtml(carB.genLabel)} <span style="color:var(--text-dim);">(${escapeHtml(carB.years)})</span></div>
        </div>
        <div class="compare-row">
          <div class="compare-cell">${escapeHtml(carA.marketLabel)}</div>
          <div class="compare-row-label">Статус рынка</div>
          <div class="compare-cell right">${escapeHtml(carB.marketLabel)}</div>
        </div>
        <div class="compare-row price-row" data-amounts="${carA.priceNum}|${carB.priceNum}">
          <div class="compare-cell ${aCheaper ? "win" : ""}">${formatPriceClean(carA.priceText)}${aCheaper ? `<span class="win-pill">Выгоднее</span>` : ""}</div>
          <div class="compare-row-label">Цена в РФ</div>
          <div class="compare-cell right ${bCheaper ? "win" : ""}">${bCheaper ? `<span class="win-pill">Выгоднее</span>` : ""}${formatPriceClean(carB.priceText)}</div>
        </div>
        <div class="compare-row">
          <div class="compare-cell">${carA.altPriceText ? `${escapeHtml(carA.altPriceLabel)}: ${formatPriceClean(carA.altPriceText)}` : "—"}</div>
          <div class="compare-row-label">Ориентир / без скидок</div>
          <div class="compare-cell right">${carB.altPriceText ? `${escapeHtml(carB.altPriceLabel)}: ${formatPriceClean(carB.altPriceText)}` : "—"}</div>
        </div>
        <div class="compare-row" data-amounts="${carA.hp}|${carB.hp}">
          <div class="compare-cell ${aMoreHp ? "win" : ""}">${escapeHtml(carA.engine)}${aMoreHp ? `<span class="win-pill">Мощнее</span>` : ""}</div>
          <div class="compare-row-label">Двигатель</div>
          <div class="compare-cell right ${bMoreHp ? "win" : ""}">${bMoreHp ? `<span class="win-pill">Мощнее</span>` : ""}${escapeHtml(carB.engine)}</div>
        </div>
        <div class="compare-row">
          <div class="compare-cell">${escapeHtml(carA.kpp)}</div>
          <div class="compare-row-label">Коробка</div>
          <div class="compare-cell right">${escapeHtml(carB.kpp)}</div>
        </div>
        <div class="compare-row">
          <div class="compare-cell">${escapeHtml(carA.drive)}</div>
          <div class="compare-row-label">Привод</div>
          <div class="compare-cell right">${escapeHtml(carB.drive)}</div>
        </div>
        <div class="compare-row" data-amounts="${consA}|${consB}">
          <div class="compare-cell ${aLessFuel ? "win" : ""}">${consA ? consA+" л / 100 км · "+carA.ownership.fuelType : "Нет оценки"}${aLessFuel ? `<span class="win-pill">Экономичнее</span>` : ""}</div>
          <div class="compare-row-label">Расход и топливо</div>
          <div class="compare-cell right ${bLessFuel ? "win" : ""}">${bLessFuel ? `<span class="win-pill">Экономичнее</span>` : ""}${consB ? consB+" л / 100 км · "+carB.ownership.fuelType : "Нет оценки"}</div>
        </div>
        <div class="compare-row" data-amounts="${taxA}|${taxB}">
          <div class="compare-cell ${aLessTax ? "win" : ""}">${taxA ? fmtRub(taxA)+"/год" : "Нет оценки"}${aLessTax ? `<span class="win-pill">Ниже налог</span>` : ""}</div>
          <div class="compare-row-label">Базовый налог (Москва)</div>
          <div class="compare-cell right ${bLessTax ? "win" : ""}">${bLessTax ? `<span class="win-pill">Ниже налог</span>` : ""}${taxB ? fmtRub(taxB)+"/год" : "Нет оценки"}</div>
        </div>
        <div class="compare-row">
          <div class="compare-cell" style="color:var(--text-muted); font-weight:500;">${escapeHtml(carA.notes)}</div>
          <div class="compare-row-label">Главный нюанс</div>
          <div class="compare-cell right" style="color:var(--text-muted); font-weight:500;">${escapeHtml(carB.notes)}</div>
        </div>
      </div>

      <div class="battle-export-card">
        <div class="battle-export-left">
          <div class="battle-export-icon" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
          </div>
          <div class="battle-export-copy">
            <span class="battle-export-kicker">ЭКСПОРТ БАТТЛА · 1080×1350</span>
            <strong>Сохрани сравнение</strong>
            <span>PNG-постер для сторис и Telegram или ссылка на эту пару</span>
          </div>
        </div>
        <div class="battle-share-btns">
          <button type="button" class="btn btn-amber btn-poster" id="battlePosterBtn" data-poster-a="${carA.id}" data-poster-b="${carB.id}">

            <span>Скачать постер</span>
          </button>
          <button type="button" class="btn btn-glass btn-poster" id="battleShareBtn" data-share-a="${carA.id}" data-share-b="${carB.id}">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
            <span>Поделиться сравнением</span>
          </button>
        </div>
      </div>
    `;
    showExpenses();
  }

  function toggleCompare(carId) {
    haptic("medium");
    const idx = state.compareSlots.indexOf(carId);
    if (idx !== -1) {
      state.compareSlots[idx] = null;
    } else if (!state.compareSlots[0]) {
      state.compareSlots[0] = carId;
    } else if (!state.compareSlots[1]) {
      state.compareSlots[1] = carId;
    } else {
      state.compareSlots = [state.compareSlots[1], carId];
    }

    renderCompare();
    syncCompareButtonsInPlace();
  }

  // =========================================================================
  // 5. Точный калькулятор владения РФ (декабрь 2026: ЦБ, Росстат, ФНС)
  // =========================================================================
  function initCalculator() {
    const calcPicker = createCarPicker("calc", "pickerCalc", {
      allowClear: false,
      placeholder: "Выбери модель, поколение и версию",
      onChange: (val) => {
        const car = cars.find((c) => c.id === val);
        if (car) applyCarToCalculator(car);
      },
    });

    const defaultCar = cars.find((c) => c.id === "volga-k50-komfort") || cars[0];
    if (defaultCar) {
      if (calcPicker) calcPicker.setValue(defaultCar.id);
      applyCarToCalculator(defaultCar);
    }

    document.querySelectorAll("[data-calc-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.calcMode = btn.dataset.calcMode;
        document.querySelectorAll("[data-calc-mode]").forEach((b) => b.classList.toggle("active", b === btn));
        document.getElementById("creditControlsWrap").hidden = state.calcMode === "cash";
        haptic("light");
        updateCalculator();
      });
    });

    ["calcPriceRange", "calcDownRange", "calcYearsRange", "calcRateRange", "calcKmRange"].forEach((id) => {
      document.getElementById(id).addEventListener("input", updateCalculator);
    });
    document.getElementById("calcTaxFactor").addEventListener("change", updateCalculator);
    document.getElementById("calcKaskoCheck").addEventListener("change", updateCalculator);
  }

  function applyCarToCalculator(car) {
    if (state.currentCalcCar?.id !== car.id) document.getElementById("calcTaxFactor").checked = false;
    state.currentCalcCar = car;
    const price = car.priceNum || 3_500_000;
    const priceInput = document.getElementById("calcPriceRange");
    priceInput.value = Math.min(Math.max(price, 500_000), 50_000_000);

    const img = document.getElementById("calcCarImg");
    img.style.opacity = "0.25";
    setTimeout(() => {
      img.src = car.cover;
      img.alt = car.groupName;
      img.style.opacity = "1";
    }, 90);

    const badgeEl = document.getElementById("calcCarBadge");
    badgeEl.textContent = `${car.marketLabel} · ${car.years}`;
    badgeEl.className = `badge badge-${car.badgeType}`;
    document.getElementById("calcCarName").textContent = `${car.groupName} · ${car.trim}`;
    document.getElementById("calcCarTrim").textContent = `${car.genLabel} · ${car.kpp} · ${car.drive}`;

    updateCalculator();
  }

  function updateCalculator() {
    const car = state.currentCalcCar || cars[0];
    const own = car.ownership || {
      fuelType: "АИ-95",
      fuelPrice: 77.86,
      consumption: 9.0,
      taxHp: 150,
      luxury: false,
      osago: 11000,
      kaskoPct: 3.7,
      serviceYear: 35000,
      taxYear: 5250,
    };

    const price = Number(document.getElementById("calcPriceRange").value);
    const downPct = Number(document.getElementById("calcDownRange").value);
    const years = Number(document.getElementById("calcYearsRange").value);
    const rate = Number(document.getElementById("calcRateRange").value);
    const kmYear = Number(document.getElementById("calcKmRange").value);
    const withKasko = document.getElementById("calcKaskoCheck").checked;

    const enhancedTax = document.getElementById("calcTaxFactor").checked;
    const [fuelYearly,serviceYearly,taxYearly,osago,kaskoYearly]=yearlyExpenses(own,kmYear,price,withKasko,enhancedTax);
    const fuelMonthly=fuelYearly/12;
    const insYearly=osago+kaskoYearly;
    const runMonthly = (fuelYearly + insYearly + serviceYearly + taxYearly) / 12;

    const downSum = Math.round((price * downPct) / 100);
    const loan = Math.max(0, price - downSum);
    const months = years * 12;
    const mRate = rate / 100 / 12;

    let creditMonthly = 0;
    let overpay = 0;
    if (state.calcMode === "credit" && loan > 0 && months > 0) {
      if (mRate > 0) {
        const pow = Math.pow(1 + mRate, months);
        creditMonthly = (loan * (mRate * pow)) / (pow - 1);
      } else {
        creditMonthly = loan / months;
      }
      overpay = Math.max(0, creditMonthly * months - loan);
    }

    const totalMonthly = creditMonthly + runMonthly;
    const creditPct = totalMonthly > 0 ? Math.round((creditMonthly / totalMonthly) * 100) : 0;

    document.getElementById("calcPriceVal").textContent = fmtRub(price);
    document.getElementById("calcDownVal").textContent = `${downPct}% · ${fmtRub(downSum)}`;
    document.getElementById("calcYearsVal").textContent = `${years} ${years === 1 ? "год" : years < 5 ? "года" : "лет"}`;
    document.getElementById("calcRateVal").textContent = `${rate}%`;
    document.getElementById("calcKmVal").textContent = `${fmtNum(kmYear)} км`;
    document.getElementById("calcFuelSpec").textContent = `${own.fuelType} · ${own.consumption} л/100 км · ${own.fuelPrice} ₽/л`;

    document.getElementById("calcEyebrow").textContent =
      state.calcMode === "credit" ? "ПОЛНАЯ НАГРУЗКА НА БЮДЖЕТ" : "СОДЕРЖАНИЕ БЕЗ КРЕДИТА";
    animateOdometer(
      document.getElementById("calcTotalMonthly"),
      Math.round(totalMonthly),
      (v) => `${fmtNum(v)} ₽<span>/мес</span>`,
      260,
      true
    );
    document.getElementById("calcTotalSub").textContent =
      state.calcMode === "credit"
        ? `Кредит ${fmtRub(creditMonthly)} + содержание ${fmtRub(runMonthly)}`
        : `Топливо, страховка, ТО и налог — ${fmtRub(runMonthly * 12)} в год`;

    document.getElementById("calcBarCredit").style.width = `${creditPct}%`;
    document.getElementById("calcBarRun").style.width = `${100 - creditPct}%`;
    document.getElementById("calcLegend").hidden = state.calcMode === "cash";

    animateOdometer(document.getElementById("calcFuelMonthly"), Math.round(fuelMonthly), fmtRub, 220);
    animateOdometer(document.getElementById("calcInsYearly"), Math.round(insYearly), fmtRub, 220);
    animateOdometer(document.getElementById("calcServiceYearly"), Math.round(serviceYearly), fmtRub, 220);
    document.getElementById("calcTaxLabel").textContent = enhancedTax
      ? `Налог (${own.taxHp} л.с. · ×3)`
      : `Налог Москва (${own.taxHp} л.с.)`;
    animateOdometer(document.getElementById("calcTaxYearly"), Math.round(taxYearly), fmtRub, 220);

    const noCosts=Boolean(own.unavailable);
    for(const id of ["calcKmRange","calcKaskoCheck","calcTaxFactor"]){
      const control = document.getElementById(id);
      control.disabled = noCosts;
      control.closest(".calc-field,.calc-checkbox").hidden = noCosts;
    }
    for(const id of ["calcFuelMonthly","calcInsYearly","calcServiceYearly","calcTaxYearly"]){
      document.getElementById(id).parentNode.hidden=noCosts;
    }
    const result=document.querySelector(".calc-result-body");
    result.classList.toggle("loan-only",noCosts);
    if(noCosts){
      document.getElementById("calcFuelSpec").textContent="Расходы не подтверждены";
      document.getElementById("calcEyebrow").textContent=state.calcMode==="credit"?"ТОЛЬКО ПЛАТЁЖ ПО КРЕДИТУ":"СТОИМОСТЬ ПОКУПКИ";
      if(state.calcMode==="cash") animateOdometer(document.getElementById("calcTotalMonthly"),price,fmtRub,220);
      document.getElementById("calcTotalSub").textContent="Пока нет полной оценки расходов на содержание.";
    }
    const loanStrip = document.getElementById("calcLoanStrip");
    loanStrip.hidden = state.calcMode === "cash";
    animateOdometer(document.getElementById("calcLoanAmount"), Math.round(loan), fmtRub, 220);
    animateOdometer(document.getElementById("calcOverpay"), Math.round(overpay), fmtRub, 220);
  }

  // =========================================================================
  // 6. Модальный паспорт автомобиля (с переключением поколений и кузовов)
  // =========================================================================
  function openCarModal(carId) {
    const car = cars.find((c) => c.id === carId);
    if (!car) return;
    haptic("light");
    sfx.open();
    applyBrandAtmosphere(car);

    const group = groups.find((g) => g.groupId === car.groupId);
    const gens = group?.generations || [];
    const activeGen = gens.find((g) => g.genId === car.genId) || gens[0];
    const vars = activeGen?.variants || [car];

    const modal = document.getElementById("carModal");
    const body = document.getElementById("modalBody");
    const isCompared = isCarInBattle(car.id);

    const editorial=car.id===car.groupId;
    const shots=galleryFor(car);
    const start=state.page==="catalog"?Object.keys(scenes).indexOf(state.photos):0;
    const first=shots[start];
    const thumbsHtml=`<div class="modal-thumbs" aria-label="Галерея модели">${shots.map(({src,thumb,label},i)=>
      `<button type="button" class="modal-thumb ${i===start?"active":""}" aria-pressed="${i===start}" aria-label="${label}" data-modal-img="${src}" data-label="${label}" data-number="${i+1}">
         <img loading="lazy" src="${thumb}" alt="">
       </button>`).join("")}</div>`;

    const modalGenTabs =
      gens.length > 1
        ? `<div class="gen-tabs" style="margin-bottom:10px;">
            ${gens
              .map(
                (g) => `
                <button type="button" class="gen-tab ${g.genId === car.genId ? "active" : ""}" data-open-car="${g.variants[0].id}">
                  <span class="status-dot status-dot-${g.marketStatus}"></span>
                  <span>${escapeHtml(g.genShort)}</span>
                </button>`
              )
              .join("")}
           </div>`
        : "";

    const modalVarPills =
      vars.length > 1
        ? `<div class="variant-pills" style="margin-bottom:14px;">
            ${vars
              .map(
                (v) => `
                <button type="button" class="variant-pill ${v.id === car.id ? "active" : ""}" data-open-car="${v.id}">
                  ${escapeHtml(v.tabLabel)}
                </button>`
              )
              .join("")}
           </div>`
        : "";

    const altBlock = car.altPriceText
      ? `<div style="text-align:right;">
           <div style="font-size:11px; color:var(--text-dim); text-transform:uppercase;">${escapeHtml(car.altPriceLabel)}</div>
           <div style="font-size:14.5px; font-weight:700;">${escapeHtml(car.altPriceText)}</div>
         </div>`
      : `<div style="text-align:right; font-size:12px; color:var(--text-muted);">${escapeHtml(car.marketLabel)}</div>`;

    body.innerHTML = `
      <div class="modal-gallery" id="modalGallery">
        <img id="modalMainImg" src="${first.src}" alt="${escapeHtml(car.groupName)}" draggable="false" />
        <button type="button" class="shotMove prev" aria-label="Предыдущий кадр" data-step="-1">‹</button>
        <button type="button" class="shotMove next" aria-label="Следующий кадр" data-step="1">›</button>
      </div>
      ${thumbsHtml}
      <div class="gallery-info"><span id="shotLabel" aria-live="polite">${start+1} / ${shots.length} · ${first.label}</span><a id="openPhoto" href="${first.src}" target="_blank" rel="noopener">Полный размер</a></div>
      <div class="modal-content">
        <div style="display:flex; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
          <span class="badge badge-${car.badgeType}">${escapeHtml(car.badge)}</span>
          ${car.marketLabel===car.years?"":`<span class="badge">${escapeHtml(car.years)}</span>`}
        </div>
        <h2 id="modalTitle" style="font-family:var(--font-display); font-size:24px; margin:0 0 4px;">${escapeHtml(car.groupName)}</h2>
        <div style="color:var(--text-muted); font-size:14px; margin-bottom:12px;">${escapeHtml([...new Set([car.genLabel,car.trim])].join(" · "))}</div>

        ${modalGenTabs}
        ${modalVarPills}

        ${car.genNote && !editorial ? `<p class="modal-gen-note"><strong style="color:var(--text);">Поколение:</strong> ${escapeHtml(car.genNote)}</p>` : ""}

        <div class="car-prices" style="margin-bottom:16px;">
          <div>
            <div style="font-size:11px; color:var(--text-dim); text-transform:uppercase;">Цена в России</div>
            <div class="car-price-main" style="font-size:20px;">${escapeHtml(car.priceText)}</div>
          </div>
          ${altBlock}
        </div>

        ${sourceLine(car)}
        ${car.id==="lada-vesta-ng-sport"?'<div class="sport-source">Оригинал у <a target="_blank" rel="noopener" href="https://www.avtogermes.ru/images/marks/lada/vesta_sport/i-restajling/colors/633/lada-vesta-sport-sport-i-restajling-temno-seryj-metallik.02065489ad9226c5ab8ec7ae0d212bcf.png">АвтоГЕРМЕС</a> · <a target="_blank" rel="noopener" href="https://www.lada.ru/press-releases/122361">Материалы LADA</a></div>':""}
        <div class="modal-specs-grid">
          <div class="spec-pill"><span>Двигатель</span><strong>${escapeHtml(car.engine)}</strong></div>
          <div class="spec-pill"><span>Коробка передач</span><strong>${escapeHtml(car.kpp)}</strong></div>
          <div class="spec-pill"><span>Привод</span><strong>${escapeHtml(car.drive)}</strong></div>
          <div class="spec-pill"><span>Базовый налог · Москва</span><strong>${car.ownership?.unavailable?"Нет оценки":fmtRub(car.ownership.taxYear)+" / год"}</strong></div>
        </div>

        <div class="modal-note-box">
          <strong style="display:block; color:var(--amber-bright); font-size:11.5px; letter-spacing:0.08em; margin-bottom:4px;">ГЛАВНЫЙ НЮАНС REVARO</strong>
          ${escapeHtml(car.notes)}
          ${!editorial&&car.guide?.length?`<details class="guidePrices"><summary>Цены из выпусков REVARO</summary>${car.guide.map(m=>`<p>${escapeHtml(m.version)} · ${escapeHtml(m.date)}<br>${escapeHtml(m.price)}${m.rrc!==m.price?"<br>"+escapeHtml(m.rrc):""}</p>`).join("")}</details>`:""}
        </div>

        ${["lada-vesta-ng-sportline","lada-vesta-ng-sport"].includes(car.id)
          ? '<a href="?battle=lada-vesta-ng-sportline%7Clada-vesta-ng-sport#compare" class="studio-link sport-pair"><span class="split-symbol"></span>Сравнить Sportline и Sport 147</a>' : ""}
        ${Plus.tools(car)}
        <div class="modal-cta-row">
          ${stageControl(car)}
          <button type="button" class="btn btn-amber" data-calc-car="${car.id}">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="4" y="2" width="16" height="20" rx="2"/><line x1="8" y1="6" x2="16" y2="6"/></svg>
            <span>Посчитать в месяц</span>
          </button>
          <button type="button" class="btn btn-glass" data-toggle-compare="${car.id}">
            <span>${isCompared ? "✓ В баттле" : "+ В сравнение"}</span>
          </button>
          <button type="button" class="btn btn-glass" data-copy-car="${car.id}">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
            <span>Скопировать ссылку</span>
          </button>
          <a href="https://t.me/revarocars" target="_blank" rel="noopener" class="btn btn-ghost">
            <span>Telegram</span>
          </a>
        </div>
      </div>
    `;

    modal.hidden = false;
    try {
      const address = new URL(location.href);
      address.searchParams.set("car", car.id);
      history.replaceState(null, "", address.href);
    } catch {}
    const gallery=body.querySelector("#modalGallery");
    let startTouch;
    gallery.addEventListener("touchstart",e=>{startTouch=e.touches.length===1?e.touches[0]:null},{passive:true});
    gallery.addEventListener("touchend",e=>{
      if(!startTouch)return;
      const dx=e.changedTouches[0].clientX-startTouch.clientX;
      const dy=e.changedTouches[0].clientY-startTouch.clientY;
      if(Math.abs(dx)>44&&Math.abs(dx)>1.5*Math.abs(dy))stepGallery(dx<0?1:-1);
      startTouch=null;
    },{passive:true});
    body.querySelectorAll("[data-step]").forEach(b=>b.onclick=()=>stepGallery(+b.dataset.step));
    modal.querySelector(".modal-sheet").scrollTop=0;
    const rail=body.querySelector(".modal-thumbs");
    rail.scrollLeft=rail.querySelector(".active").offsetLeft-rail.clientWidth/2+32;
    document.body.style.overflow = "hidden";
  }

  function closeCarModal() {
    document.getElementById("carModal").hidden = true;
    document.body.style.overflow = "";
    try {
      const address = new URL(location.href);
      if (address.searchParams.has("car")) {
        address.searchParams.delete("car");
        history.replaceState(null, "", address.href);
      }
    } catch {}
  }

  // =========================================================================
  function initShowroomGestures() {
    const button=document.getElementById("inspectCar");
    let start=null;
    let swiped=false;
    button.addEventListener("pointerdown",e=>{
      if(!e.isPrimary || e.button!==0) return;
      start={x:e.clientX,y:e.clientY,id:e.pointerId};
      swiped=false;
      button.setPointerCapture(e.pointerId);
    });
    button.addEventListener("pointercancel",()=>{start=null;});
    button.addEventListener("pointerup",e=>{
      if(!start || e.pointerId!==start.id)return;
      const dx=e.clientX-start.x,dy=e.clientY-start.y;
      start=null;
      swiped=Math.abs(dx)>40 && Math.abs(dx)>1.45*Math.abs(dy);
      if(swiped)renderStage(state.stageIdx+(dx<0?1:-1));
    });
    button.addEventListener("click",e=>{
      if(swiped && e.detail){e.preventDefault();e.stopImmediatePropagation();}
      swiped=false;
    },true);
    const thumbs=document.getElementById("stageThumbs");
    thumbs.addEventListener("keydown",e=>{
      if (!["ArrowRight","ArrowLeft"].includes(e.key))return;
      e.preventDefault();
      renderStage(state.stageIdx+(e.key==="ArrowRight"?1:-1));
      thumbs.querySelector(".stage-thumb.active").focus({preventScroll:true});
    });
  }

  function initScrollProgress() {
    const bar = document.getElementById("scrollProgress");
    if (!bar) return;
    let pending = false;
    const update = () => {
      pending = false;
      const h = document.documentElement.scrollHeight - window.innerHeight;
      const pct = h > 0 ? Math.min(100, Math.max(0, (window.scrollY / h) * 100)) : 0;
      bar.style.transform = `scaleX(${pct / 100})`;
    };
    const onScroll = () => {
      if (!pending) requestAnimationFrame(update);
      pending = true;
    };
    new ResizeObserver(onScroll).observe(document.body);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  function bindSpotlightCards() {
    document.querySelectorAll(".spotlight-card").forEach((card) => {
      if (card.dataset.spotBound) return;
      card.dataset.spotBound = "1";
      card.addEventListener("pointermove", (e) => {
        const rect = card.getBoundingClientRect();
        card.style.setProperty("--mx", `${e.clientX - rect.left}px`);
        card.style.setProperty("--my", `${e.clientY - rect.top}px`);
      });
    });
  }

  function initScrollReveal() {
    const els = document.querySelectorAll(".reveal");
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in-view");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.02 }
    );
    els.forEach((el) => io.observe(el));
    window.addEventListener("hashchange", () => els.forEach((el) => el.classList.add("in-view")));
    if (window.location.hash) els.forEach((el) => el.classList.add("in-view"));
  }

  function saveVersion(id){
      if(saved.has(id)) saved.delete(id); else saved.add(id);
      let message=saved.has(id)?"Добавлено в избранное":"Убрано из избранного";
      try{localStorage.setItem(garageKey,JSON.stringify([...saved]))}
      catch{message+=" · только до закрытия страницы"}
      document.querySelectorAll("[data-save]").forEach(b=>{
        if(b.dataset.save===id) b.outerHTML=saveControl(cars.find(c=>c.id===id));
      });
      if(state.onlySaved) renderCatalog();
      garageStatus();showToast(message);
  }
  function bindGlobalEvents() {
    document.getElementById("garageFilter").onclick=()=>{
      state.onlySaved=!state.onlySaved;
      renderCatalog();
    };
    document.querySelectorAll("[data-photos]").forEach(b=>b.onclick=()=>{
      state.photos=b.dataset.photos;
      document.querySelectorAll("[data-photos]").forEach(x=>x.setAttribute("aria-pressed",x===b));
      renderCatalog();
    });
    document.addEventListener("click",e=>{
      const btn=e.target.closest("[data-save]");
      if(!btn) return;
      const id=btn.dataset.save;
      saveVersion(id);
    });
    document.getElementById("searchInput").addEventListener("input", (e) => {
      state.search = e.target.value;
      renderCatalog();
    });

    document.getElementById("sortSelect").addEventListener("change", (e) => {
      state.sort = e.target.value;
      haptic("light");
      renderCatalog();
    });

    document.getElementById("tierChips").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-tier]");
      if (!btn) return;
      state.tier = btn.dataset.tier;
      document.querySelectorAll("#tierChips .chip").forEach((b) => b.classList.toggle("active", b === btn));
      haptic("light");
      sfx.tick();
      renderCatalog();
    });

    document.getElementById("tagChips").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-tag]");
      if (!btn) return;
      const tag = btn.dataset.tag;
      // Взаимоисключение «Новые» и «С пробегом (дорест)» для интуитивности
      if (tag === "new" && !state.tags.has("new")) {
        state.tags.delete("used");
        document.querySelector('#tagChips [data-tag="used"]')?.classList.remove("active");
      } else if (tag === "used" && !state.tags.has("used")) {
        state.tags.delete("new");
        document.querySelector('#tagChips [data-tag="new"]')?.classList.remove("active");
      }
      if (state.tags.has(tag)) state.tags.delete(tag);
      else state.tags.add(tag);
      btn.classList.toggle("active", state.tags.has(tag));
      haptic("light");
      sfx.tick();
      renderCatalog();
    });

    const resetAll = () => {
      state.onlySaved=false;
      state.search = "";
      state.tier = "all";
      state.maxBudget = null;
      state.tags.clear();
      document.getElementById("searchInput").value = "";
      document.querySelectorAll("#tierChips .chip").forEach((b) => b.classList.toggle("active", b.dataset.tier === "all"));
      document.querySelectorAll("#tagChips .chip").forEach((b) => b.classList.remove("active"));
      const br = document.getElementById("budgetRange");
      if (br) {
        br.value = "40";
        updateBudgetUi(40);
      }
      sfx.tick();
      renderCatalog();
    };
    document.getElementById("resetFiltersBtn").addEventListener("click", resetAll);
    document.getElementById("emptyResetBtn").addEventListener("click", resetAll);

    document.querySelectorAll(".view-btn[data-view]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.view = btn.dataset.view;
        document.querySelectorAll(".view-btn[data-view]").forEach((b) => {
          const active = b === btn;
          b.classList.toggle("active", active);
          b.setAttribute("aria-pressed", String(active));
        });
        haptic("light");
        renderCatalog();
      });
    });

    document.addEventListener("click",e=>{
      if(!e.target.closest(".sport-pair") || e.metaKey || e.ctrlKey || e.shiftKey)return;
      e.preventDefault();
      closeCarModal();
      document.querySelector('#presetDuels [data-pair^="lada-vesta-ng-sportline|"]').click();
      switchPage("compare");
    });
    document.getElementById("presetDuels").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-pair]");
      if (!btn) return;
      const [idA, idB] = btn.dataset.pair.split("|");
      if (idA && idB) {
        state.compareSlots = [idA, idB];
        haptic("light");
        sfx.switch();
        renderCompare();
        syncCompareButtonsInPlace();
      }
    });

    const clearBtn = document.getElementById("compareDockClear");
    if (clearBtn) {
      clearBtn.addEventListener("click", clearCompare);
    }

    document.addEventListener("click", (e) => {
      // Переключение поколения прямо внутри слота Баттла
      const battleGenBtn = e.target.closest("[data-battle-slot][data-battle-gen]");
      if (battleGenBtn) {
        e.stopPropagation();
        const slotIdx = Number(battleGenBtn.dataset.battleSlot);
        const groupId = battleGenBtn.dataset.battleGroup;
        const genId = battleGenBtn.dataset.battleGen;
        const grp = groups.find((g) => g.groupId === groupId);
        const gen = grp?.generations.find((x) => x.genId === genId);
        if (gen && gen.variants[0]) {
          state.compareSlots[slotIdx] = gen.variants[0].id;
          haptic("light");
          renderCompare();
          syncCompareButtonsInPlace();
        }
        return;
      }

      // Переключение версии/кузова прямо внутри слота Баттла
      const battleVarBtn = e.target.closest("[data-battle-slot][data-battle-var]");
      if (battleVarBtn) {
        e.stopPropagation();
        const slotIdx = Number(battleVarBtn.dataset.battleSlot);
        state.compareSlots[slotIdx] = battleVarBtn.dataset.battleVar;
        haptic("light");
        renderCompare();
        syncCompareButtonsInPlace();
        return;
      }

      // Убрать конкретный слот в секции сравнения
      const clearSlotBtn = e.target.closest("[data-clear-slot]");
      if (clearSlotBtn) {
        e.stopPropagation();
        const idx = Number(clearSlotBtn.dataset.clearSlot);
        state.compareSlots[idx] = null;
        haptic("light");
        renderCompare();
        syncCompareButtonsInPlace();
        return;
      }

      // Клик по чёрной плашке-заглушке баттла сразу раскрывает выпадающее меню
      const openPicker = e.target.closest("[data-open-picker]");
      if (openPicker) {
        e.stopPropagation();
        const key = openPicker.dataset.openPicker;
        if (pickers[key]) pickers[key].open();
        return;
      }

      if (!e.target.closest(".car-picker")) {
        closeAllPickers();
      }

      // Скачивание editorial-постера Баттла 1080×1350
      const posterBtn = e.target.closest("[data-poster-a][data-poster-b]");
      if (posterBtn) {
        e.stopPropagation();
        const carA = cars.find((c) => c.id === posterBtn.dataset.posterA);
        const carB = cars.find((c) => c.id === posterBtn.dataset.posterB);
        if (carA && carB) {
          posterBtn.disabled = true;
          generateBattlePoster(carA, carB).finally(() => {
            posterBtn.disabled = false;
          });
        }
        return;
      }

      // Копирование прямой ссылки на Баттл
      const shareBtn = e.target.closest("[data-share-a][data-share-b]");
      if (shareBtn) {
        e.stopPropagation();
        copyBattleLink(shareBtn.dataset.shareA, shareBtn.dataset.shareB);
        return;
      }

      // Переключение ПОКОЛЕНИЯ внутри карточки каталога (0 моргания!)
      const cardGenBtn = e.target.closest("[data-card-gen][data-group-id]");
      if (cardGenBtn) {
        e.stopPropagation();
        const cardEl = cardGenBtn.closest(".car-card");
        const groupId = cardGenBtn.dataset.groupId;
        state.activeGen[groupId] = cardGenBtn.dataset.cardGen;
        if (cardEl) {
          haptic("light");
          sfx.tick();
          updateCardInPlace(cardEl, groupId);
        }
        return;
      }

      // Переключение КУЗОВА / ВЕРСИИ внутри карточки каталога (0 моргания!)
      const cardVarBtn = e.target.closest("[data-card-var][data-group-id]");
      if (cardVarBtn) {
        e.stopPropagation();
        const cardEl = cardVarBtn.closest(".car-card");
        const groupId = cardVarBtn.dataset.groupId;
        const genId = cardVarBtn.dataset.genId;
        state.activeGen[groupId] = genId;
        state.activeVar[`${groupId}:${genId}`] = cardVarBtn.dataset.cardVar;
        if (cardEl) {
          haptic("light");
          sfx.tick();
          updateCardInPlace(cardEl, groupId);
        }
        return;
      }

      const put=e.target.closest("[data-to-stage],[data-choice]");
      if(put){
        pinStage(put.dataset.toStage||put.dataset.choice,put);
        return;
      }
      if(e.target.closest(".stage-all")){
        searchStage.value="";
        versionsMode.setAttribute("aria-pressed","false");
        showChoices();
        chooser.showModal();
        if(matchMedia("(pointer:fine)").matches)searchStage.focus();
        sfx.open();
        return;
      }
      const thumb = e.target.closest("[data-stage-idx]");
      if (thumb) {
        renderStage(Number(thumb.dataset.stageIdx));
        haptic("light");
        return;
      }

      const toggleBtn = e.target.closest("[data-toggle-compare]");
      if (toggleBtn) {
        e.stopPropagation();
        toggleCompare(toggleBtn.dataset.toggleCompare);
        if (!document.getElementById("carModal").hidden) {
          openCarModal(toggleBtn.dataset.toggleCompare);
        }
        return;
      }

      const copyCarBtn = e.target.closest("[data-copy-car]");
      if (copyCarBtn) {
        e.stopPropagation();
        copyCarLink(copyCarBtn.dataset.copyCar);
        return;
      }

      const calcBtn = e.target.closest("[data-calc-car]");
      if (calcBtn) {
        const car = cars.find((c) => c.id === calcBtn.dataset.calcCar);
        if (car) {
          closeCarModal();
          if (pickers.calc) pickers.calc.setValue(car.id);
          applyCarToCalculator(car);
          switchPage("calculator");
          haptic("medium");
        }
        return;
      }

      const modalThumb = e.target.closest("[data-modal-img]");
      if (modalThumb) {
        const main = document.getElementById("modalMainImg");
        if (main) main.src = modalThumb.dataset.modalImg;
        document.getElementById("openPhoto").href=modalThumb.dataset.modalImg;
        const rail=modalThumb.parentElement;
        document.getElementById("shotLabel").textContent=modalThumb.dataset.number+" / "+rail.children.length+" · "+modalThumb.dataset.label;
        rail.querySelectorAll(".modal-thumb").forEach(t=>{
          t.classList.toggle("active",t===modalThumb);
          t.setAttribute("aria-pressed",t===modalThumb);
        });
        rail.scrollLeft=modalThumb.offsetLeft-rail.clientWidth/2+modalThumb.offsetWidth/2;
        return;
      }

      if (e.target.closest("a")) return;
      const openTarget = e.target.closest("[data-open-car]");
      if (openTarget) {
        openCarModal(openTarget.dataset.openCar);
      }
    });

    document.getElementById("modalCloseBtn").addEventListener("click", closeCarModal);
    document.getElementById("carModal").addEventListener("click", (e) => {
      if (e.target.id === "carModal") closeCarModal();
    });
    document.addEventListener("keydown", (e) => {
      if(chooser.open||Plus.open)return;
      if(!document.getElementById("carModal").hidden&&["ArrowRight","ArrowLeft"].includes(e.key)){
        e.preventDefault();stepGallery(e.key==="ArrowRight"?1:-1);return;
      }
      if (e.key === "Escape") {
        closeCarModal();
        closeCmdk();
        closeAllPickers();
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        toggleCmdk();
      } else if (
        e.key === "/" &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || "")
      ) {
        e.preventDefault();
        openCmdk();
      }
    });

    document.querySelectorAll(".tab-item").forEach((item) => {
      item.addEventListener("click", () => {
        document.querySelectorAll(".tab-item").forEach((t) => t.classList.toggle("active", t === item));
        haptic("light");
        sfx.tick();
      });
    });
  }

  // =========================================================================
  // 6Б. Навигация по 4 чистым экранам-вкладкам (без перегруза длинной простынёй)
  // =========================================================================
  const VALID_PAGES = new Set(["catalog", "evolution", "compare", "calculator"]);

  let firstBattle = true;
  let ensureStudio;
  function switchPage(pageId, { updateHash = true, scrollTop = true, scrollToId = null } = {}) {
    const target = VALID_PAGES.has(pageId) ? pageId : "catalog";
    const changed = state.page !== target;
    if (target === "compare" && firstBattle) {
      firstBattle=false;
      if (!state.compareSlots.some(Boolean) && !new URLSearchParams(location.search).has("battle")) {
        state.compareSlots=document.querySelector("#presetDuels [data-pair]").dataset.pair.split("|");
        renderCompare();
        syncCompareButtonsInPlace();
      }
    }
    const behavior = changed || matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth";
    state.page = target;
    if(document.body.dataset.view !== target) document.body.dataset.view = target;
    if (target === "compare") requestAnimationFrame(centerBattleChoices);
    if (target === "calculator" && state.currentCalcCar) updateCalculator();
    document.querySelectorAll("[data-page-link]").forEach(link=>{
      if(link.dataset.pageLink===target)link.setAttribute("aria-current","page");
      else link.removeAttribute("aria-current");
    });

    document.querySelectorAll(".app-page").forEach((el) => {
      const active = el.dataset.page === target;
      el.hidden = !active;
      el.classList.toggle("is-active", active);
      if (active) {
        el.querySelectorAll(".reveal").forEach((r) => r.classList.add("in-view"));
      }
    });

    if(target==="evolution")ensureStudio?.();
    document.querySelectorAll("[data-page-link]").forEach((a) => {
      a.classList.toggle("active", a.dataset.pageLink === target);
    });

    updateCompareDock();

    if (updateHash) {
      const hashTarget = scrollToId || target;
      try {
        const u = new URL(window.location.href);
        if(u.searchParams.has("calc")||u.searchParams.has("battle"))
          for(const k of ["calc","mode","period","km","kasko","tax","price","down","years","rate"])u.searchParams.delete(k);
        u.searchParams.delete("car");
        if (target==="compare" && state.compareSlots.every(Boolean)) u.searchParams.set("battle",state.compareSlots.join("|"));
        else u.searchParams.delete("battle");
        u.hash = hashTarget;
        window.history.replaceState(null, "", u.toString());
      } catch (_) {}
    }

    if (scrollToId) {
      setTimeout(() => {
        document.getElementById(scrollToId)?.scrollIntoView({ behavior });
      }, 40);
    } else if (scrollTop) {
      window.scrollTo({ top: 0, behavior });
    }
  }

  function initPageRouter() {
    document.addEventListener("click", (e) => {
      const pageLink = e.target.closest("[data-page-link]");
      if (pageLink) {
        e.preventDefault();
        const target = pageLink.dataset.pageLink;
        sfx.tick();
        haptic("light");
        switchPage(target, { updateHash: true, scrollToId: target==="catalog" ? "catalog" : null });
        return;
      }

      // Якорные кнопки внутри страницы (#catalog, #compare, #table-pdf, #top)
      const anchor = e.target.closest('a[href^="#"]');
      if (!anchor) return;
      const hash = anchor.getAttribute("href").slice(1);
      if (hash === "top") {
        e.preventDefault();
        switchPage("catalog", { updateHash: true, scrollTop: true });
        history.replaceState(null,"",location.pathname+"#top");
      } else if (hash === "catalog") {
        e.preventDefault();
        switchPage("catalog", { updateHash: true, scrollTop: false, scrollToId: "catalog" });
      } else if (hash === "compare") {
        e.preventDefault();
        switchPage("compare", { updateHash: true, scrollTop: true });
      } else if (hash === "evolution") {
        e.preventDefault();
        switchPage("evolution", { updateHash: true, scrollTop: true });
      } else if (hash === "calculator" || hash === "table-pdf") {
        e.preventDefault();
        switchPage("calculator", {
          updateHash: true,
          scrollTop: hash === "calculator",
          scrollToId: hash === "table-pdf" ? "table-pdf" : null,
        });
      }
    });

    window.addEventListener("hashchange", () => {
      const h = (window.location.hash || "").replace("#", "");
      if (h === "table-pdf") switchPage("calculator", { updateHash: false, scrollTop: false, scrollToId: "table-pdf" });
      else if (VALID_PAGES.has(h)) switchPage(h, { updateHash: false, scrollTop: true });
    });

    const initHash = (window.location.hash || "").replace("#", "");
    if (initHash === "table-pdf") {
      switchPage("calculator", { updateHash: false, scrollTop: false, scrollToId: "table-pdf" });
    } else if (VALID_PAGES.has(initHash)) {
      switchPage(initHash, { updateHash: false, scrollTop: initHash!=="catalog" });
    } else {
      switchPage("catalog", { updateHash: false, scrollTop: false });
    }
  }

  // =========================================================================
  // 7. Пункт 1: Шторка «Эволюция кузова» (студийный CGI Pixel-Lock гараж REVARO)
  // =========================================================================
  // Одна пара связывает карточку каталога, студийную сцену и Баттл.
  const EVOLUTION_PAIRS = [
    ["bmw-m5","BMW M5","bmw-m5-f90-lci-comp","bmw-m5-g90-sedan","F90","G90","У M5 появился электромотор. Вместе с бензиновым V8 он выдаёт 727 л.с. Снаружи новое поколение выдают широкие арки и узкие фары."],
    ["porsche-911","Porsche 911","porsche-911-991-2-carrera-s","porsche-911-992-2-carrera","991.2","992.2","Узнаваемая линия крыши сохранилась. Посмотри на передний бампер и оптику. В салоне у 992.2 приборная панель стала полностью цифровой."],
    ["vesta-sport","LADA Vesta","lada-vesta-dorest-sport","lada-vesta-ng-sportline","Sport","Sportline","У Vesta NG изменились фары и рисунок бампера. В этой паре ранняя Sport мощнее новой Sportline. Это две разные спортивные версии."],
    ["vesta-ng","Vesta NG","lada-vesta-ng-sportline","lada-vesta-ng-sport","Sportline","Sport","Две версии одного поколения. У Sport двигатель 1,8 л и шестиступенчатая механика. Sportline оснащена мотором 1,6 л и пятиступенчатой коробкой."],
    ["changan-cs75","CS75 Plus","changan-cs75-ii-fl","changan-cs75-plus-new-lyuks-tehno","II FL","IV","У нового CS75 Plus решётка почти сливается с бампером. В салоне три экрана, один из них предназначен для переднего пассажира."],
    ["skoda-karoq","Škoda Karoq","skoda-karoq-dorest-14-2wd","skoda-karoq-eu-15tsi","1.4 TSI","1.5 TSI","После обновления у Karoq изменились решётка и форма фар. В этой паре объём двигателя вырос, а мощность осталась прежней."],
    ["niva-bronto","Niva Bronto","lada-niva-bronto-dorest","lada-niva-bronto-tehno-1-8-2026","1.7","1.8","Знакомый силуэт скрывает главную перемену. У версии «Техно» под капотом двигатель объёмом 1,8 литра, а раздаткой теперь управляет один рычаг."]
  ].map(([slug,name,beforeId,afterId,left,right,summary])=>({
    slug,name,left,right,summary,before:cars.find(c=>c.id===beforeId),after:cars.find(c=>c.id===afterId)
  })).filter(p=>p.before && p.after);

  function initEvolutionSlider() {
    if (!EVOLUTION_PAIRS.length) return;
    const get = id=>document.getElementById(id);
    const tabs=get("evoTabs"), stage=get("evoStage"), sweep=get("sweep");
    const reduced=matchMedia("(prefers-reduced-motion: reduce)");
    let position=50, frame=0, pointer=null, mode="split";
    const source = (pair,side) => pair.slug==="vesta-ng" ? (side==="before"?"assets/night/sportline-hd.webp":"assets/night/vesta-sport-ng.webp")
      : ["bmw-m5","vesta-sport"].includes(pair.slug)
      ? "assets/cars/evo-cgi-"+pair.slug+"-"+side+".jpg"
      : "assets/cars/studio-"+pair.slug+"-"+side+".webp";
    const current=()=>EVOLUTION_PAIRS[state.evoIdx];
    const parts=get("partChoices"), hint=get("partHint");
    const layers=[get("partBefore"),get("partAfter")];
    let selected=-1, crop=384, zones=[], preview=-1;
    function light(idx){
      const visible=preview<0?idx:preview;
      Array.from(parts.children).forEach((btn,j)=>{
        btn.setAttribute("aria-pressed",j===idx);
        btn.classList.toggle("lit",j===visible);
      });
      layers.forEach(layer=>Array.from(layer.children).forEach((group,j)=>group.classList.toggle("lit",j===visible)));
      hint.textContent=visible<0?"":zones[visible].note;
    }
    function selectDetail(idx){
      if(selected===idx && preview<0)return;
      preview=-1;
      selected=idx;
      light(idx);
    }
    function measure(){
      if(!stage.clientHeight)return;
      crop=Math.min(384,216*stage.clientWidth/stage.clientHeight);
      stage.style.setProperty('--pen',((stage.clientWidth<600?1.1:1.42)*crop/stage.clientWidth).toFixed(3));
      zones.forEach((zone,i)=>{
        const boxes=layers.map(layer=>layer.children[i].firstElementChild.getBBox());
        const left=Math.min(...boxes.map(b=>b.x)),right=Math.max(...boxes.map(b=>b.x+b.width));
        zone.center=(left+right)/2;
        zone.radius=(right-left)/2;
      });
    }
    function makeDetails(pair){
      selected=preview=-1;
      hint.textContent="";
      const list=RevaroDetails[pair.slug];
      zones=list.map(([label,note])=>({label,note}));
      parts.innerHTML=zones.map(({label,note},i)=>`<button type="button" aria-pressed="false" aria-description="${note}" data-detail="${i}">${label}</button>`).join("");
      layers.forEach((layer,side)=>{
        layer.innerHTML=list.map((item,i)=>`<g data-zone="${i}"><path class="halo" d="${item[side+2]}"/><path class="seam" d="${item[side+2]}" pathLength="1"/></g>`).join("");
      });
      measure();
    }
    function trackDetail(){
      if(mode!=="split")return;
      const x=192+(position/100-.5)*crop;
      let nearest=-1, best=Infinity;
      zones.forEach(({center,radius},idx)=>{
        const delta=Math.abs(x-center);
        if(delta<radius+3 && delta<best){nearest=idx;best=delta}
      });
      selectDetail(nearest);
    }
    new ResizeObserver(measure).observe(stage);
    function inspect(i){
      measure();
      const {center:cx,radius:rx}=zones[i];
      const center=50+(cx-192)*100/crop;
      const offset=(rx+5)*100/crop;
      move(Math.min(100,Math.max(0,position>center?center-offset:center+offset)),false,i);
    }
    parts.onclick=event=>{
      const button=event.target.closest("[data-detail]");
      if(button)inspect(+button.dataset.detail);
    };
    function hover(idx){
      if(pointer!==null || frame || idx===preview)return;
      preview=idx;
      light(selected);
    }
    stage.addEventListener("pointermove",e=>{
      if(e.pointerType==="mouse")hover(Number(e.target.closest("[data-zone]")?.dataset.zone??-1));
    });
    stage.addEventListener("pointerleave",()=>hover(-1));
    // Сменяем оба слоя в одном кадре после декодирования.
    let requestId=0;
    async function renderFrames(pair) {
      const id=++requestId;
      const frames=["Before","After"].map(side=>{
        const img=get("evoImg"+side).cloneNode(false);
        img.src=source(pair,side.toLowerCase());
        img.alt=pair.name+" "+(side==="Before"?pair.left:pair.right);
        return img;
      });
      stage.setAttribute("aria-busy","true");
      try {
        await Promise.all(frames.map(img=>img.decode()));
        if(id!==requestId) return;
        for(const img of frames) get(img.id).replaceWith(img);
      } catch {
        if(id===requestId) layout("duo");
      } finally {
        if(id===requestId) stage.removeAttribute("aria-busy");
      }
    }

    function setPosition(value,detail) {
      position=Math.min(100,Math.max(0,value));
      stage.style.setProperty("--evo-pos",position+"%");
      if(detail==null)trackDetail();else selectDetail(detail);
      stage.setAttribute("aria-valuenow",Math.round(position));
      stage.setAttribute("aria-valuetext",current().left+" "+Math.round(position)+"%, "+current().right+" "+Math.round(100-position)+"%");
      for(const b of get("studioTools").querySelectorAll("[data-stop]"))
        b.setAttribute("aria-pressed",Number(b.dataset.stop)===position);
    }
    function stop(){
      cancelAnimationFrame(frame);
      frame=0;
      sweep.textContent="▷ Показать переход";
    }
    function move(target, tour=false,detail) {
      stop();
      if(reduced.matches) return setPosition(target,detail??-1);
      const initial=position, start=performance.now();
      // В автопросмотре шторка замедляется на каждой детали.
      const beats=[];
      let elapsed=0;
      function beat(to,ms,focus){
        beats.push({from:beats.at(-1)?.to??initial,to,ms,focus,start:elapsed});
        elapsed+=ms;
      }
      if(tour){
        sweep.textContent="Ⅱ Остановить";
        beat(100,650,-1);
        measure();
        const regions=[...zones.keys()].sort((a,b)=>zones[a].center-zones[b].center);
        for(let i=regions.length-1;i>=0;i--){
          const {center:cx,radius:rx}=zones[regions[i]];
          const center=50+(cx-192)*100/crop;
          const radius=(rx+5)*100/crop;
          beat(Math.min(100,center+radius),400,regions[i]);
          beat(Math.max(0,center-radius),1350,regions[i]);
        }
        beat(0,420,-1);
        beat(50,720,-1);
      }else beat(target,410,detail??-1);
      function tick(now){
        const time=now-start;
        const b=beats.find(b=>time<b.start+b.ms)??beats.at(-1);
        const t=Math.max(0,Math.min(1,(time-b.start)/b.ms));
        setPosition(b.from+(b.to-b.from)*(1-Math.cos(Math.PI*t))/2,b.focus);
        if(time<elapsed)frame=requestAnimationFrame(tick);
        else stop();
      }
      frame=requestAnimationFrame(tick);
    }
    function layout(next){
      stop();
      mode=next;
      const split=mode==="split";
      get("partPanel").hidden=stage.hidden=get("studioTools").hidden=get("expandStudio").hidden=!split;
      get("duo").hidden=split;
      get("studioNote").textContent=split?"ИИ-иллюстрация · Масштаб выровнен для сравнения дизайна":"Фото из каталога · Нажми на машину, чтобы открыть её паспорт";
      document.querySelectorAll("[data-layout]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.layout===mode));
    }
    function show(i){
      if(!tabs.childElementCount)tabs.innerHTML=EVOLUTION_PAIRS.map((p,i)=>`<button data-index="${i}"><img loading="lazy" decoding="async" src="${source(p,"after")}" alt=""><span>${p.name}</span></button>`).join("");
      state.evoIdx=i;
      const pair=current(), {before,after,left,right}=pair;
      layout(mode);
      [...tabs.children].forEach((b,j)=>b.setAttribute("aria-pressed",j===i));
      tabs.scrollLeft=tabs.children[i].offsetLeft-(tabs.clientWidth-tabs.children[i].offsetWidth)/2;
      makeDetails(pair);
      renderFrames(pair);
      theater.setAttribute("aria-label",pair.name+" · "+left+" и "+right);
      get("duo").innerHTML=[before,after].map((c,j)=>`<button data-open-car="${c.id}"><img src="${c.images[0]}" alt="${escapeHtml(c.groupName)}"><span>${j?right:left} · ${c.years}</span></button>`).join("");
      get("studioTools").firstElementChild.textContent=left;
      get("studioTools").children[2].textContent=right;
      const diff=after.hp-before.hp;
      // В каталоге Carrera и Carrera S объединены в одну запись.
      const powerRange=before.engine.match(/(\d+–\d+) л\.с/);
      const change=powerRange ? "Carrera / S / Carrera" : (diff>0?"+":"")+diff+" л.с.";
      get("studioDetails").innerHTML=`
        <div class="studio-index">0${i+1} / 0${EVOLUTION_PAIRS.length} &nbsp; · &nbsp; ${before.years.slice(0,4)} — ${after.years.slice(-4)}</div>
        <h3>${escapeHtml(after.groupName)}</h3>
        <p>${pair.summary}</p>
        <div class="studio-power">Мощность <b>${change}</b></div>
        ${[before,after].map((c,j)=>`<button class="studio-version" data-open-car="${c.id}">
          <strong>${j?right:left} <small>${c.years}</small></strong><b>${!j && powerRange ? powerRange[1] : c.hp} л.с.</b>
          <i><i style="width:${100*c.hp/Math.max(before.hp,after.hp)}%"></i></i>
          <span>${escapeHtml(c.priceText)}</span></button>`).join("")}`;
      setPosition(50,-1);
      if(!reduced.matches) {
        for(const node of [get("studioDetails"),mode==="split"?stage:get("duo")])
          node.animate([{opacity:.55,transform:"translateY(5px)"},{opacity:1,transform:"none"}],{duration:320,easing:"ease-out"});
      }
    }
    tabs.onclick=e=>{
      const b=e.target.closest("[data-index]");
      if(b) show(Number(b.dataset.index));
    };
    document.addEventListener("click",e=>{
      const b=e.target.closest("[data-studio]");
      if(!b) return;
      const version=b.closest(".car-card")?.querySelector(".btn-card-open")?.dataset.openCar;
      const i=EVOLUTION_PAIRS.findIndex(p=>version==="lada-vesta-ng-sport" || version==="lada-vesta-ng-sportline"
        ? p.slug==="vesta-ng" : p.before.groupId===b.dataset.studio);
      if(i>=0){ensureStudio=null;switchPage("evolution");show(i)}
    });
    document.querySelectorAll("[data-layout]").forEach(b=>b.onclick=()=>{layout(b.dataset.layout)});
    get("studioTools").querySelectorAll("[data-stop]").forEach(b=>b.onclick=()=>move(Number(b.dataset.stop)));
    sweep.onclick=()=>frame?stop():move(50,true);
    reduced.addEventListener("change",()=>{stop();sweep.hidden=reduced.matches});
    sweep.hidden=reduced.matches;
    new MutationObserver(()=>{if(state.page!=="evolution")stop()})
      .observe(document.body,{attributes:true,attributeFilter:["data-view"]});
    get("evoToBattleBtn").onclick=()=>{
      state.compareSlots=[current().before.id,current().after.id];
      renderCompare();
      syncCompareButtonsInPlace();
      switchPage("compare");
    };
    let tap=null;
    function drag(e){
      if(pointer!==e.pointerId) return;
      if(tap && Math.abs(e.clientX-tap.x)<5)return;
      tap=null;
      const rect=stage.getBoundingClientRect();
      setPosition(100*(e.clientX-rect.left)/rect.width);
    }
    stage.onpointerdown=e=>{
      if(!e.isPrimary || e.button!==0) return;
      stop();
      const part=e.target.closest("[data-zone]");
      const rect=stage.getBoundingClientRect();
      tap=part && Math.abs(e.clientX-rect.left-rect.width*position/100)>18 ? {idx:+part.dataset.zone,x:e.clientX} : null;
      pointer=e.pointerId;
      stage.setPointerCapture(pointer);
      stage.classList.add("is-dragging");
      drag(e);
    };
    stage.onpointermove=drag;
    stage.onpointerup=e=>{
      if(pointer===e.pointerId && tap)inspect(tap.idx);
      tap=null;
    };
    const screen=stage.closest(".studio-screen");
    const theater=get("studioTheater");
    const expand=get("expandStudio");
    expand.onclick=()=>{
      if(theater.open) return closeTheater();
      theater.append(screen);
      expand.setAttribute("aria-label","Закрыть крупный план");
      expand.title="Закрыть (Esc)";
      theater.showModal();
      stage.focus({preventScroll:true});
    };
    function closeTheater(){
      theater.close();
      get("evoShell").prepend(screen);
      expand.setAttribute("aria-label","Открыть крупный план");
      expand.title="Крупный план";
      expand.focus({preventScroll:true});
    }
    theater.onclick=e=>{if(e.target===theater) closeTheater()};
    theater.oncancel=e=>{e.preventDefault(); closeTheater()};
    document.addEventListener("keydown",e=>{
      if(theater.open && (e.key==="/" || ((e.metaKey||e.ctrlKey) && e.key.toLowerCase()==="k"))) { e.preventDefault(); e.stopImmediatePropagation(); }
    },true);
    stage.onlostpointercapture=()=>{pointer=null;tap=null;stage.classList.remove("is-dragging")};
    stage.onkeydown=e=>{
      const values={ArrowLeft:position-5,ArrowRight:position+5,Home:0,End:100};
      if(!Object.hasOwn(values,e.key)) return;
      e.preventDefault();stop();setPosition(values[e.key]);
    };
    ensureStudio=()=>{ensureStudio=null;show(0)};
  }

  let localBundle;
  async function loadImageForCanvas(src) {
    if(location.protocol==="file:"){
      if(!localBundle) localBundle=new Promise((resolve,reject)=>{
        const script=document.createElement("script");
        script.src="assets/night/posters.js?v=studio15";
        script.onload=()=>resolve(window.REVARO_POSTERS);
        script.onerror=()=>{localBundle=null;reject(new Error("Нет обложек для экспорта"));};
        document.head.appendChild(script);
      });
      src=(await localBundle)[src];
    }
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function drawCoverImage(ctx, img, x, y, w, h, r) {
    ctx.save();
    drawRoundedRect(ctx, x, y, w, h, r);
    ctx.clip();
    if (img) {
      const imgRatio = img.width / img.height;
      const boxRatio = w / h;
      let sx = 0, sy = 0, sw = img.width, sh = img.height;
      if (imgRatio > boxRatio) {
        sw = img.height * boxRatio;
        sx = (img.width - sw) / 2;
      } else {
        sh = img.width / boxRatio;
        sy = (img.height - sh) / 2;
      }
      ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
    } else {
      ctx.fillStyle = "#111622";
      ctx.fillRect(x, y, w, h);
    }
    const grad = ctx.createLinearGradient(0, y + h * 0.4, 0, y + h);
    grad.addColorStop(0, "rgba(7, 9, 14, 0)");
    grad.addColorStop(1, "rgba(7, 9, 14, 0.12)");
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
  }

  function fitText(ctx, text, maxW) {
    const s = String(text || "");
    if (ctx.measureText(s).width <= maxW) return s;
    let out = s;
    while (out.length > 3 && ctx.measureText(out + "…").width > maxW) {
      out = out.slice(0, -1);
    }
    return out + "…";
  }

  async function generateBattlePoster(carA, carB) {
    try {
      const W = 1080;
      const H = 1350;
      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d");

      const [imgA, imgB] = await Promise.all([
        loadImageForCanvas(carA.cover),
        loadImageForCanvas(carB.cover),
      ]);

      if(!imgA || !imgB)throw new Error("Нет изображения для постера");
      const themeA = getBrandTheme(carA);
      const themeB = getBrandTheme(carB);

      // Фон + мягкие ауры марок
      ctx.fillStyle = "#06080D";
      ctx.fillRect(0, 0, W, H);

      const gA = ctx.createRadialGradient(230, 290, 20, 230, 290, 520);
      gA.addColorStop(0, `rgba(${themeA.rgb}, 0.24)`);
      gA.addColorStop(1, "rgba(6, 8, 13, 0)");
      ctx.fillStyle = gA;
      ctx.fillRect(0, 0, W, H);

      const gB = ctx.createRadialGradient(850, 290, 20, 850, 290, 520);
      gB.addColorStop(0, `rgba(${themeB.rgb}, 0.24)`);
      gB.addColorStop(1, "rgba(6, 8, 13, 0)");
      ctx.fillStyle = gB;
      ctx.fillRect(0, 0, W, H);

      // Тонкая сетка на фоне
      ctx.strokeStyle = "rgba(255, 255, 255, 0.028)";
      ctx.lineWidth = 1;
      for (let x = 60; x < W; x += 90) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = 60; y < H; y += 90) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }

      // Верхняя полоса бренда REVARO
      ctx.fillStyle = "#ffc396";
      drawRoundedRect(ctx, 56, 54, 10, 40, 5);
      ctx.fill();

      ctx.fillStyle = "#F8FAFC";
      ctx.font = "800 32px Unbounded, Inter, sans-serif";
      ctx.fillText("REVARO", 80, 85);

      ctx.fillStyle = "#94A3B8";
      ctx.font = "600 18px Inter, sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(`БАТТЛ ЦЕН РФ · ${data.updated}`, W - 56, 82);
      ctx.textAlign = "left";

      // Заголовок дуэли (если одна марка — показываем поколения!)
      const duelTitle = carA.groupId === carB.groupId && carA.genId===carB.genId
        ? carA.tabLabel+"  /  "+carB.tabLabel : carA.groupId === carB.groupId
          ? `${carA.groupName}: ${carA.genShort.split("·")[0].trim()} VS ${carB.genShort.split("·")[0].trim()}`
          : `${carA.groupName}  VS  ${carB.groupName}`;
      ctx.fillStyle = "#F8FAFC";
      ctx.font = "800 36px Unbounded, Inter, sans-serif";
      ctx.fillText(fitText(ctx, duelTitle, W - 112), 56, 162);

      // Две фотокарточки
      const cardY = 200;
      const cardW = 468;
      const cardH = 380;
      const leftX = 56;
      const rightX = W - 56 - cardW;

      [
        { car: carA, img: imgA, x: leftX, theme: themeA },
        { car: carB, img: imgB, x: rightX, theme: themeB },
      ].forEach(({ car, img, x, theme }) => {
        ctx.fillStyle="#151f2c";
        drawRoundedRect(ctx,x,cardY,cardW,cardH,26);ctx.fill();
        drawCoverImage(ctx, img, x, cardY, cardW, cardH-91, 26);

        ctx.strokeStyle = `rgba(${theme.rgb}, 0.45)`;
        ctx.lineWidth = 2;
        drawRoundedRect(ctx, x, cardY, cardW, cardH, 26);
        ctx.stroke();

        // У каждой цены свой источник и своя дата проверки.
        const badgeText = `${car.source ? car.sourceLabel : "Ориентир REVARO"} · ${car.date}`;
        ctx.font = "700 14.5px Inter, sans-serif";
        const badgeW = Math.min(cardW - 36, Math.max(180, ctx.measureText(badgeText).width + 28));
        ctx.fillStyle = "rgba(8, 11, 18, 0.84)";
        drawRoundedRect(ctx, x + 18, cardY + 18, badgeW, 34, 17);
        ctx.fill();
        ctx.fillStyle = theme.hex;
        ctx.fillText(fitText(ctx, badgeText, badgeW - 24), x + 32, cardY + 40);

        // Название и цена снизу на фото (адаптивный кегль без обрезки)
        ctx.fillStyle = "#CBD5E1";
        ctx.font = "600 17px Inter, sans-serif";
        ctx.fillText(fitText(ctx, `${car.trim} (${car.years})`, cardW - 44), x + 22, cardY + cardH - 64);

        const priceFontSize = car.priceText.length > 20 ? 21 : car.priceText.length > 15 ? 24 : 27;
        ctx.fillStyle = "#FF9D33";
        ctx.font = `800 ${priceFontSize}px Unbounded, Inter, sans-serif`;
        ctx.fillText(fitText(ctx, car.priceText, cardW - 44), x + 22, cardY + cardH - 26);
      });

      // Кружок VS по центру
      ctx.save();
      ctx.fillStyle = "#0B0E16";
      ctx.strokeStyle = "#ffc396";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(W / 2, cardY + cardH / 2, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffc396";
      ctx.font = "800 22px Unbounded, Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("VS", W / 2, cardY + cardH / 2 + 8);
      ctx.restore();

      // Таблица 5 ключевых строк
      const rows = [
        {
          label: "ЦЕНА В РФ",
          a: carA.priceText,
          b: carB.priceText,
          winA: carA.priceNum > 0 && carB.priceNum > 0 && carA.priceNum < carB.priceNum,
          winB: carA.priceNum > 0 && carB.priceNum > 0 && carB.priceNum < carA.priceNum,
        },
        {
          label: "МОТОР",
          a: carA.engine,
          b: carB.engine,
          winA: carB.hp && carA.hp > carB.hp,
          winB: carA.hp && carB.hp > carA.hp,
        },
        {
          label: "КОРОБКА / ПРИВОД",
          a: `${carA.kpp} · ${carA.drive}`,
          b: `${carB.kpp} · ${carB.drive}`,
          winA: false,
          winB: false,
        },
        {
          label: "РАСХОД / ТОПЛИВО",
          a: carA.ownership.unavailable?"Нет оценки":`${carA.ownership?.consumption || "—"} л · ${carA.ownership?.fuelType || ""}`,
          b: carB.ownership.unavailable?"Нет оценки":`${carB.ownership?.consumption || "—"} л · ${carB.ownership?.fuelType || ""}`,
          winA: !carA.ownership.unavailable && !carB.ownership.unavailable && (carA.ownership?.consumption || 99) < (carB.ownership?.consumption || 99),
          winB: !carA.ownership.unavailable && !carB.ownership.unavailable && (carB.ownership?.consumption || 99) < (carA.ownership?.consumption || 99),
        },
        {
          label: "БАЗОВЫЙ НАЛОГ (МОСКВА)",
          a: carA.ownership.unavailable?"Нет оценки":fmtRub(carA.ownership.taxYear)+"/год",
          b: carB.ownership.unavailable?"Нет оценки":fmtRub(carB.ownership.taxYear)+"/год",
          winA: !carA.ownership.unavailable && !carB.ownership.unavailable && (carA.ownership?.taxYear || 9e9) < (carB.ownership?.taxYear || 9e9),
          winB: !carA.ownership.unavailable && !carB.ownership.unavailable && (carB.ownership?.taxYear || 9e9) < (carA.ownership?.taxYear || 9e9),
        },
      ];

      let curY = 620;
      const rowH = 92;
      rows.forEach((r) => {
        ctx.fillStyle = "rgba(18, 23, 34, 0.88)";
        ctx.strokeStyle = "rgba(255, 255, 255, 0.085)";
        ctx.lineWidth = 1.5;
        drawRoundedRect(ctx, 56, curY, W - 112, rowH, 18);
        ctx.fill();
        ctx.stroke();

        // Центральный лейбл
        ctx.fillStyle = "#64748B";
        ctx.font = "700 13px Inter, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(r.label, W / 2, curY + 51);

        // Левое значение
        ctx.textAlign = "left";
        ctx.fillStyle = r.winA ? "#34D399" : "#F8FAFC";
        ctx.font = `${r.winA ? "700" : "600"} 18.5px Inter, sans-serif`;
        ctx.fillText(fitText(ctx, (r.winA ? "✓ " : "") + r.a, 376), 78, curY + 53);

        // Правое значение
        ctx.textAlign = "right";
        ctx.fillStyle = r.winB ? "#34D399" : "#F8FAFC";
        ctx.font = `${r.winB ? "700" : "600"} 18.5px Inter, sans-serif`;
        ctx.fillText(fitText(ctx, r.b + (r.winB ? " ✓" : ""), 376), W - 78, curY + 53);

        curY += rowH + 14;
      });

      // Итоговая плашка вердикта
      const diff = Math.abs((carA.priceNum || 0) - (carB.priceNum || 0));
      let verdict = diff ? "Разница по каталогу — "+fmtRub(diff) : "Цены в каталоге совпадают.";
      if (diff >= 50000) {
        const ch = carA.priceNum < carB.priceNum ? carA : carB;
        verdict = `${ch.groupName} (${ch.genShort}) доступнее на ${fmtRub(diff)}`;
      }
      const hpDiff = Math.abs((carA.hp || 0) - (carB.hp || 0));
      const stronger = carA.hp > carB.hp ? carA : carB;
      const hpNote =
        hpDiff >= 10
          ? `${stronger.groupName} (${stronger.tabLabel}) мощнее на ${hpDiff} л.с.`
          : "Сопоставимая отдача моторов";

      const vY = curY + 12;
      ctx.fillStyle = "rgba(255, 195, 150, 0.14)";
      ctx.strokeStyle = "rgba(255, 195, 150, 0.42)";
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, 56, vY, W - 112, 106, 20);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.fillStyle = "#ffc396";
      ctx.font = "800 14px Inter, sans-serif";
      ctx.fillText("ВЕРДИКТ БАТТЛА REVARO", 84, vY + 34);

      ctx.fillStyle = "#FFFFFF";
      ctx.font = "700 22px Inter, sans-serif";
      ctx.fillText(fitText(ctx, verdict, W - 168), 84, vY + 66);

      ctx.fillStyle = "#CBD5E1";
      ctx.font = "500 16px Inter, sans-serif";
      ctx.fillText(fitText(ctx, hpNote, W - 168), 84, vY + 91);

      // Подвал постера
      ctx.fillStyle = "#94A3B8";
      ctx.font = "600 18px Inter, sans-serif";
      ctx.fillText("Цены по каталогу REVARO · условия могут отличаться", 56, H - 46);

      ctx.textAlign = "right";
      ctx.fillStyle = "#ffc396";
      ctx.font = "800 22px Unbounded, Inter, sans-serif";
      ctx.fillText("@revarocars", W - 56, H - 44);

      const url = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = url;
      a.download = `REVARO-Battle-${carA.id}-vs-${carB.id}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();

      sfx.snap();
      haptic("medium");
      showToast("Постер 1080×1350 сохранён!");
    } catch (_) {
      showToast("Не удалось собрать постер — попробуй ещё раз");
    }
  }

  const ranges={km:"calcKmRange",price:"calcPriceRange",down:"calcDownRange",years:"calcYearsRange",rate:"calcRateRange"};
  function shareUrl(page){
    const url=new URL(location.pathname,location.href);
    url.hash=page;
    url.searchParams.set("km",kmControl.value);
    url.searchParams.set("kasko",Number(insurance.checked));
    return url;
  }
  async function copyUrl(url, successMsg){
    try{
      await navigator.clipboard.writeText(url.href);
      showToast(url.protocol==="file:"?"Локальная ссылка скопирована. Работает на этом устройстве.":(successMsg||"Ссылка скопирована"));
    }catch{
      window.prompt("Скопируй ссылку",url.href);
    }
  }
  function copyCarLink(carId){
    const url=new URL(location.pathname,location.href);
    url.searchParams.set("car",carId);
    url.hash="";
    haptic("light");
    copyUrl(url,"Ссылка на модель скопирована");
  }
  function copyBattleLink(idA,idB){
    const url=shareUrl("compare");
    url.searchParams.set("battle",idA+"|"+idB);
    url.searchParams.set("period",costMonths);
    copyUrl(url);
  }
  document.getElementById("shareCalc").onclick=()=>{
    const url=shareUrl("calculator");
    url.searchParams.set("calc",state.currentCalcCar.id);
    url.searchParams.set("mode",state.calcMode);
    for(const [key,id] of Object.entries(ranges))url.searchParams.set(key,document.getElementById(id).value);
    url.searchParams.set("tax",Number(document.getElementById("calcTaxFactor").checked));
    copyUrl(url);
  };
  function applyUrlDeepLink() {
    const params = new URLSearchParams(window.location.search);
    const startParam = (tg?.initDataUnsafe?.start_param || params.get("tgWebAppStartParam") || "").trim();
    if (startParam.startsWith("battle_")) {
      const pairStr = startParam.slice("battle_".length);
      const sep = pairStr.includes("__") ? "__" : (pairStr.includes("|") ? "|" : ":");
      const [idA, idB] = pairStr.split(sep);
      const a = cars.find((c) => c.id === idA);
      const b = cars.find((c) => c.id === idB);
      if (a && b) {
        state.compareSlots = [a.id, b.id];
        renderCompare();
        syncCompareButtonsInPlace();
        switchPage("compare", { updateHash: false, scrollTop: true });
        return;
      }
    }
    if (startParam.startsWith("car_")) {
      const carId = startParam.slice("car_".length);
      if (cars.some((c) => c.id === carId)) {
        setTimeout(() => openCarModal(carId), 250);
        return;
      }
    }
    const calc=cars.find(c=>c.id===params.get("calc"));
    if(calc){
      pickers.calc.setValue(calc.id);applyCarToCalculator(calc);
      document.querySelector('[data-calc-mode="'+(params.get('mode')==='cash'?'cash':'credit')+'"]').click();
    }
    if(calc||params.has("battle")){
      for(const [key,id] of Object.entries(ranges)){
        const control=document.getElementById(id),n=Number(params.get(key));
        if((calc||key==="km")&&params.has(key)&&n>=+control.min&&n<=+control.max)control.value=n;
      }
      if(["1","0"].includes(params.get("kasko")))insurance.checked=params.get("kasko")==="1";
      if(calc)document.getElementById("calcTaxFactor").checked=params.get("tax")==="1";
      if([1,12,36].includes(+params.get("period")))costMonths=+params.get("period");
      updateCalculator();
      if(calc){switchPage("calculator",{updateHash:false,scrollTop:true});return}
    }
    const battleParam = params.get("battle");
    if (battleParam && (battleParam.includes("|") || battleParam.includes(":"))) {
      const sep = battleParam.includes("|") ? "|" : ":";
      const [idA, idB] = battleParam.split(sep);
      const a = cars.find((c) => c.id === idA);
      const b = cars.find((c) => c.id === idB);
      if (a && b) {
        state.compareSlots = [a.id, b.id];
        renderCompare();
        syncCompareButtonsInPlace();
        switchPage("compare", { updateHash: false, scrollTop: true });
        return;
      }
    }
    const carParam = params.get("car");
    if (carParam && cars.some((c) => c.id === carParam)) {
      setTimeout(() => openCarModal(carParam), 250);
    }
  }

  // =========================================================================
  // 9. Пункт 5А: Живой ползунок «На мой бюджет» и режим «В месяц»
  // =========================================================================
  const BUDGET_STEPS = [
    800000, 900000, 1000000, 1100000, 1200000, 1300000, 1400000, 1500000,
    1600000, 1700000, 1800000, 1900000, 2000000, 2100000, 2200000, 2300000,
    2400000, 2500000, 2600000, 2700000, 2800000,
    3000000, 3250000, 3500000, 4000000, 4500000, 5000000, 5500000, 6000000,
    7000000, 8000000, 10000000, 12000000, 15000000, 18000000, 22000000,
    26000000, 30000000, 35000000, 40000000, null,
  ];
  const MONTHLY_STEPS = [
    30000, 35000, 40000, 45000, 50000, 55000, 60000, 65000, 70000, 75000,
    80000, 85000, 90000, 95000, 100000, 110000, 120000, 130000, 140000, 150000,
    165000, 180000, 200000, 220000, 250000, 275000, 300000, 325000, 350000, 375000,
    400000, 420000, 440000, 460000, 480000, 500000, 550000, 600000, 700000, 800000, null,
  ];
  const PRICE_QUICK = [
    [7, "1.5 млн"], [17, "2.5 млн"], [24, "4.0 млн"], [32, "12 млн"], [40, "Все"],
  ];
  const MONTHLY_QUICK = [
    [3, "45 тыс"], [9, "75 тыс"], [16, "120 тыс"], [24, "250 тыс"], [40, "Все"],
  ];

  function monthlyOwnershipEstimate(car) {
    const price = Number(car?.priceNum || 0);
    if (!price) return 0;
    const rate = Number(data.marketDefaults?.avgCreditRate || 20);
    const loan = price * 0.8;
    const months = 60;
    const mRate = rate / 100 / 12;
    let credit = loan / months;
    if (mRate > 0) {
      const pow = Math.pow(1 + mRate, months);
      credit = (loan * (mRate * pow)) / (pow - 1);
    }
    let upkeep = 0;
    if (car.ownership && !car.ownership.unavailable) {
      const parts = yearlyExpenses(car.ownership, 15000, price, false);
      upkeep = parts.reduce((sum, v) => sum + (Number.isFinite(v) ? v : 0), 0) / 12;
    }
    return Math.round(credit + upkeep);
  }

  function fmtMonthly(val) {
    return `${Math.round(val).toLocaleString("ru-RU")} ₽/мес`;
  }

  function renderBudgetQuickPills() {
    const wrap = document.querySelector(".budget-finder-quick");
    if (!wrap) return;
    const defs = state.budgetMode === "monthly" ? MONTHLY_QUICK : PRICE_QUICK;
    wrap.innerHTML = defs
      .map(([step, label]) => `<button type="button" class="budget-quick-pill" data-budget-step="${step}">${label}</button>`)
      .join("");
    wrap.querySelectorAll("[data-budget-step]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const range = document.getElementById("budgetRange");
        const step = Number(btn.dataset.budgetStep);
        if (range) range.value = String(step);
        updateBudgetUi(step);
        sfx.tick();
        haptic("light");
        renderCatalog();
      });
    });
  }

  function updateBudgetUi(stepIdx) {
    const isMonthly = state.budgetMode === "monthly";
    const val = isMonthly ? (MONTHLY_STEPS[stepIdx] ?? null) : (BUDGET_STEPS[stepIdx] ?? null);
    if (isMonthly) {
      state.maxMonthly = val || 0;
      state.maxBudget = null;
    } else {
      state.maxBudget = val;
      state.maxMonthly = 0;
    }

    const prefixEl = document.getElementById("budgetFinderPrefix");
    if (prefixEl) prefixEl.textContent = isMonthly ? "Платеж до:" : "Мой бюджет до:";

    const labelEl = document.getElementById("budgetFinderVal");
    if (labelEl) {
      labelEl.textContent = val ? (isMonthly ? fmtMonthly(val) : fmtShortPrice(val)) : "Любой";
    }

    const range = document.getElementById("budgetRange");
    if (range) {
      range.setAttribute("aria-label", isMonthly ? "Максимальный ежемесячный платёж" : "Максимальный бюджет покупки");
    }

    document.querySelectorAll("[data-budget-step]").forEach((btn) => {
      btn.classList.toggle("active", Number(btn.dataset.budgetStep) === Number(stepIdx));
    });

    const insightEl = document.getElementById("budgetInsight");
    if (!insightEl) return;
    if (!val) {
      insightEl.hidden = true;
      return;
    }

    if (isMonthly) {
      const fit = cars.filter((c) => (c.priceNum || 0) > 0 && monthlyOwnershipEstimate(c) <= val);
      const fitNew = fit.filter((c) => c.marketStatus === "new" || c.marketStatus === "import");
      const fitUsed = fit.filter((c) => c.marketStatus === "used");
      insightEl.hidden = false;
      if (!fit.length) {
        insightEl.innerHTML = `<span>До <strong>${fmtMonthly(val)}</strong> в базе пока нет версий — сдвинь ползунок правее (кредит 5 лет, взнос 20% + бензин, ТО, налог).</span>`;
        return;
      }
      const parts = [];
      if (fitNew.length) {
        const bestNew = [...fitNew].sort((a, b) => (b.priceNum || 0) - (a.priceNum || 0))[0];
        parts.push(`<strong>${fitNew.length} новых</strong> (топ: ${escapeHtml(bestNew.groupName)} ${escapeHtml(bestNew.tabLabel)})`);
      }
      if (fitUsed.length) {
        const bestUsed = [...fitUsed].sort((a, b) => (b.hp || 0) - (a.hp || 0))[0];
        parts.push(`<strong>${fitUsed.length} с пробегом</strong> (до ${escapeHtml(bestUsed.groupName)} ${escapeHtml(bestUsed.genShort)})`);
      }
      insightEl.innerHTML = `
        <span>До <strong>${fmtMonthly(val)}</strong> (кредит 5 лет, 20% взнос + бензин, ТО, налог): ${parts.join(" и ")}.</span>
        <span class="budget-insight-tag">Найдено: ${fit.length} версий</span>
      `;
      return;
    }

    const fit = cars.filter((c) => (c.priceNum || 0) > 0 && c.priceNum <= val);
    const fitNew = fit.filter((c) => c.marketStatus === "new" || c.marketStatus === "import");
    const fitUsed = fit.filter((c) => c.marketStatus === "used");

    if (!fit.length) {
      insightEl.hidden = false;
      insightEl.innerHTML = `<span>На <strong>${fmtShortPrice(val)}</strong> в базе пока нет версий — сдвинь ползунок чуть правее (от 800 тыс. ₽).</span>`;
      return;
    }

    const bestNew = [...fitNew].sort((a, b) => (b.priceNum || 0) - (a.priceNum || 0))[0];
    const bestUsed = [...fitUsed].sort((a, b) => (b.hp || 0) - (a.hp || 0))[0];

    const parts = [];
    if (fitNew.length && bestNew) {
      parts.push(`<strong>${fitNew.length} новых</strong> (топ: ${escapeHtml(bestNew.groupName)} ${escapeHtml(bestNew.tabLabel)})`);
    }
    if (fitUsed.length && bestUsed) {
      parts.push(`<strong>${fitUsed.length} с пробегом</strong> (до ${escapeHtml(bestUsed.groupName)} ${escapeHtml(bestUsed.genShort)} · ${escapeHtml(shortEngineSpec(bestUsed))})`);
    }

    insightEl.hidden = false;
    insightEl.innerHTML = `
      <span>На <strong>${fmtShortPrice(val)}</strong> в базе REVARO: ${parts.join(" и ")}.</span>
      <span class="budget-insight-tag">Найдено: ${fit.length} версий</span>
    `;
  }

  function initBudgetFinder() {
    const range = document.getElementById("budgetRange");
    if (!range) return;

    let lastStep = 40;
    range.addEventListener("input", () => {
      const step = Number(range.value);
      if (step !== lastStep) {
        lastStep = step;
        sfx.tick();
      }
      updateBudgetUi(step);
      renderCatalog();
    });

    document.querySelectorAll("[data-budget-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mode = btn.dataset.budgetMode === "monthly" ? "monthly" : "price";
        if (state.budgetMode === mode) return;
        state.budgetMode = mode;
        document.querySelectorAll("[data-budget-mode]").forEach((b) => {
          const active = b.dataset.budgetMode === mode;
          b.classList.toggle("active", active);
          b.setAttribute("aria-pressed", String(active));
        });
        range.value = "40";
        lastStep = 40;
        renderBudgetQuickPills();
        updateBudgetUi(40);
        sfx.tick();
        haptic("light");
        renderCatalog();
      });
    });

    renderBudgetQuickPills();
  }

  // =========================================================================
  // 10. Пункт 5Б: Командная палитра ⌘K (Spotlight) и кнопка SFX
  // =========================================================================
  let cmdkActiveIdx = 0;
  let cmdkItems = [];

  function openCmdk() {
    const modal = document.getElementById("cmdkModal");
    const input = document.getElementById("cmdkInput");
    if (!modal || !input) return;
    closeCarModal();
    closeAllPickers();
    modal.hidden = false;
    const gallery=body.querySelector("#modalGallery");
    let startTouch;
    gallery.addEventListener("touchstart",e=>{startTouch=e.touches.length===1?e.touches[0]:null},{passive:true});
    gallery.addEventListener("touchend",e=>{
      if(!startTouch)return;
      const dx=e.changedTouches[0].clientX-startTouch.clientX;
      const dy=e.changedTouches[0].clientY-startTouch.clientY;
      if(Math.abs(dx)>44&&Math.abs(dx)>1.5*Math.abs(dy))stepGallery(dx<0?1:-1);
      startTouch=null;
    },{passive:true});
    body.querySelectorAll("[data-step]").forEach(b=>b.onclick=()=>stepGallery(+b.dataset.step));
    modal.querySelector(".modal-sheet").scrollTop=0;
    const rail=body.querySelector(".modal-thumbs");
    rail.scrollLeft=rail.querySelector(".active").offsetLeft-rail.clientWidth/2+32;
    document.body.style.overflow = "hidden";
    input.value = "";
    cmdkActiveIdx = 0;
    renderCmdkList("");
    sfx.open();
    setTimeout(() => input.focus(), 20);
  }

  function closeCmdk() {
    const modal = document.getElementById("cmdkModal");
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.body.style.overflow = "";
  }

  function toggleCmdk() {
    const modal = document.getElementById("cmdkModal");
    if (!modal) return;
    if (modal.hidden) openCmdk();
    else closeCmdk();
  }

  function renderCmdkList(rawQuery) {
    const listEl = document.getElementById("cmdkList");
    if (!listEl) return;
    const q = (rawQuery || "").trim();

    const quickActions = [
      {
        type: "action",
        title: "Эволюция моделей",
        sub: "Поколения модели — шторка и сравнение рядом",
        run: () => {
          closeCmdk();
          switchPage("evolution");
        },
      },
      {
        type: "action",
        title: "Баттл: BMW M5 F90 LCI vs G90",
        sub: "Сравнить чистый V8 против гибрида 727 л.с.",
        run: () => {
          closeCmdk();
          state.compareSlots = ["bmw-m5-f90-lci-comp", "bmw-m5-g90-sedan"];
          renderCompare();
          syncCompareButtonsInPlace();
          switchPage("compare");
        },
      },
      {
        type: "action",
        title: "Баттл: Vesta Дорест Sport vs NG Sportline",
        sub: "Что выгоднее в бюджете до 2.4 млн ₽",
        run: () => {
          closeCmdk();
          state.compareSlots = ["lada-vesta-dorest-sport", "lada-vesta-ng-sportline"];
          renderCompare();
          syncCompareButtonsInPlace();
          switchPage("compare");
        },
      },
      {
        type: "action",
        title: "Калькулятор владения в РФ (2026)",
        sub: "Кредит, топливо, КАСКО, ТО и налог Москвы",
        run: () => {
          closeCmdk();
          switchPage("calculator");
        },
      },
    ];

    let matchedCars;
    if (!q) {
      matchedCars = [
        cars.find((c) => c.id === "lada-vesta-ng-sedan"),
        cars.find((c) => c.id === "lada-vesta-dorest-sport"),
        cars.find((c) => c.id === "bmw-m5-g90-sedan"),
        cars.find((c) => c.id === "porsche-911-992-2-carrera"),

        cars.find((c) => c.id === "jetour-t2-prestizh-plyus"),
        cars.find((c) => c.id === "skoda-karoq-dorest-14-4wd"),
      ].filter(Boolean);
    } else {
      matchedCars = cars.filter((c) => matchesSearchQuery(c, q)).slice(0, 14);
    }

    const ql = q.toLowerCase();
    const matchedActions = q
      ? quickActions.filter((a) => `${a.title} ${a.sub}`.toLowerCase().includes(ql))
      : quickActions;

    cmdkItems = [];
    let html = "";

    if (matchedCars.length) {
      html += `<div class="cmdk-group-title">${q ? `Найдено модификаций (${matchedCars.length})` : "Популярные авто и поколения"}</div>`;
      matchedCars.forEach((c) => {
        const idx = cmdkItems.length;
        cmdkItems.push({
          run: () => {
            closeCmdk();
            openCarModal(c.id);
          },
        });
        html += `
          <div class="cmdk-item ${idx === cmdkActiveIdx ? "is-active" : ""}" role="option" data-cmdk-idx="${idx}">
            <img class="cmdk-thumb" src="${c.cover}" alt="" />
            <div class="cmdk-item-main">
              <div class="cmdk-item-title">${escapeHtml(c.groupName)} · ${escapeHtml(c.trim)}</div>
              <div class="cmdk-item-sub">${escapeHtml(c.genLabel)} (${escapeHtml(c.years)}) · ${escapeHtml(c.engine)}</div>
            </div>
            <div class="cmdk-item-right">
              <span class="cmdk-price">${fmtShortPrice(c.priceNum)}</span>
              <button type="button" class="cmdk-mini-btn" data-cmdk-battle="${c.id}">В баттл</button>
            </div>
          </div>`;
      });
    }

    if (matchedActions.length) {
      html += `<div class="cmdk-group-title">Быстрые переходы</div>`;
      matchedActions.forEach((act) => {
        const idx = cmdkItems.length;
        cmdkItems.push({ run: act.run });
        html += `
          <div class="cmdk-item ${idx === cmdkActiveIdx ? "is-active" : ""}" role="option" data-cmdk-idx="${idx}">
            <div class="cmdk-icon-box">⌘</div>
            <div class="cmdk-item-main">
              <div class="cmdk-item-title">${escapeHtml(act.title)}</div>
              <div class="cmdk-item-sub">${escapeHtml(act.sub)}</div>
            </div>
          </div>`;
      });
    }

    if (!cmdkItems.length) {
      html = `<div class="cmdk-empty">По запросу «${escapeHtml(q)}» ничего не найдено. Попробуй «Vesta 2019», «M5 F90», «911» или «дорест».</div>`;
    }

    listEl.innerHTML = html;
  }

  function initCommandPalette() {
    const trigger = document.getElementById("cmdkTrigger");
    const modal = document.getElementById("cmdkModal");
    const input = document.getElementById("cmdkInput");
    const closeBtn = document.getElementById("cmdkCloseBtn");
    const listEl = document.getElementById("cmdkList");
    if (!modal || !input || !listEl) return;

    if (trigger) trigger.addEventListener("click", openCmdk);
    if (closeBtn) closeBtn.addEventListener("click", closeCmdk);
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeCmdk();
    });

    input.addEventListener("input", () => {
      cmdkActiveIdx = 0;
      renderCmdkList(input.value);
    });

    input.addEventListener("keydown", (e) => {
      if (!cmdkItems.length) return;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        cmdkActiveIdx = (cmdkActiveIdx + 1) % cmdkItems.length;
        syncCmdkActive();
        sfx.tick();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        cmdkActiveIdx = (cmdkActiveIdx - 1 + cmdkItems.length) % cmdkItems.length;
        syncCmdkActive();
        sfx.tick();
      } else if (e.key === "Enter") {
        e.preventDefault();
        cmdkItems[cmdkActiveIdx]?.run();
      }
    });

    function syncCmdkActive() {
      listEl.querySelectorAll("[data-cmdk-idx]").forEach((el) => {
        const act = Number(el.dataset.cmdkIdx) === cmdkActiveIdx;
        el.classList.toggle("is-active", act);
        if (act) el.scrollIntoView({ block: "nearest" });
      });
    }

    listEl.addEventListener("click", (e) => {
      const bBtn = e.target.closest("[data-cmdk-battle]");
      if (bBtn) {
        e.stopPropagation();
        toggleCompare(bBtn.dataset.cmdkBattle);
        closeCmdk();
        switchPage("compare");
        return;
      }
      const row = e.target.closest("[data-cmdk-idx]");
      if (row) {
        cmdkItems[Number(row.dataset.cmdkIdx)]?.run();
      }
    });
  }

  function initSfxToggle() {
    const btn = document.getElementById("sfxToggleBtn");
    if (!btn) return;
    btn.title=sfx.isEnabled()?"Выключить звук":"Включить звук";
    btn.classList.toggle("is-on", sfx.isEnabled());
    btn.setAttribute("aria-pressed", String(sfx.isEnabled()));
    btn.addEventListener("click", () => {
      const next = !sfx.isEnabled();
      sfx.setEnabled(next);
      haptic("light");
      showToast(next ? "Звук включён" : "Звук выключен");
    });
  }

  // Старт
  initHeaderAndTicker();
  renderStage(startIndex);

  initBudgetFinder();
  renderCatalog();
  initEvolutionSlider();
  initCompareSelectors();
  initCompareDockVisibility();
  renderCompare();
  initCalculator();
  initCommandPalette();
  initSfxToggle();
  bindGlobalEvents();
  initPageRouter();
  bindSpotlightCards();
  initScrollReveal();


  initShowroomGestures();

  Plus.init({saved,save:saveVersion,openCarModal,battle(a,b){closeCarModal();state.compareSlots=[a,b];renderCompare();syncCompareButtonsInPlace();switchPage("compare")}});
  initScrollProgress();
  applyUrlDeepLink();
})();
