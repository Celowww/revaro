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
  const tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;

  if (tg) {
    try {
      tg.ready();
      tg.expand();
      if (tg.setHeaderColor) tg.setHeaderColor("#050608");
      if (tg.setBackgroundColor) tg.setBackgroundColor("#050608");
    } catch (_) {}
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
      c.groupName,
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
    tags: new Set(),
    sort: "default",
    view: "cards",
    stageIdx: 0,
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
    // По умолчанию SFX ВКЛЮЧЁН — выключить можно кликом по кнопке SFX в шапке
    let enabled = true;
    try {
      const saved = localStorage.getItem("revaro_sfx");
      if (saved === "0") enabled = false;
    } catch (_) {}
    let ctx = null;

    function getCtx() {
      if (!enabled) return null;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!ctx) ctx = new AC();
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      return ctx;
    }

    // Разблокируем Web Audio на первом же взаимодействии пользователя
    const unlockOnce = () => {
      if (enabled) getCtx();
    };
    window.addEventListener("pointerdown", unlockOnce, { once: true, passive: true });
    window.addEventListener("keydown", unlockOnce, { once: true, passive: true });

    function playTone(freqStart, freqEnd, dur, gainPeak, type = "triangle") {
      const c = getCtx();
      if (!c) return;
      try {
        const now = c.currentTime;
        const osc = c.createOscillator();
        const g = c.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freqStart, now);
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + dur);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(gainPeak, now + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        osc.connect(g);
        g.connect(c.destination);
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
        if (enabled) this.switch();
      },
      // Механический микро-клик (переключение поколений, версий, фильтров)
      tick() {
        playTone(920, 290, 0.026, 0.042, "triangle");
      },
      // Двойной тактильный тумблер (Эволюция, Баттл, включение звука)
      switch() {
        playTone(540, 240, 0.038, 0.052, "triangle");
        setTimeout(() => playTone(880, 620, 0.032, 0.032, "sine"), 36);
      },
      // Воздушный клик открытия палитры / паспорта
      open() {
        playTone(320, 740, 0.065, 0.04, "sine");
      },
      // Приятное подтверждение (постер сохранён / ссылка скопирована)
      snap() {
        playTone(520, 780, 0.06, 0.048, "sine");
        setTimeout(() => playTone(780, 1040, 0.085, 0.04, "sine"), 55);
      },
    };
  })();

  const BRAND_THEMES = {
    "bmw-m5": { rgb: "59, 130, 246", hex: "#60A5FA" },
    "porsche-911": { rgb: "245, 183, 36", hex: "#FBBF24" },
    "lada-vesta": { rgb: "245, 158, 11", hex: "#F59E0B" },
    "lada-vesta-sport": { rgb: "239, 68, 68", hex: "#F87171" },
    "lada-niva-bronto": { rgb: "34, 197, 94", hex: "#4ADE80" },
    "lada-azimut": { rgb: "249, 115, 22", hex: "#FB923C" },
    "changan-cs75-plus": { rgb: "6, 182, 212", hex: "#22D3EE" },
    "jetour-t2": { rgb: "234, 179, 8", hex: "#FACC15" },
    "skoda-karoq": { rgb: "16, 185, 129", hex: "#34D399" },
    "volga-k50": { rgb: "96, 165, 250", hex: "#93C5FD" },
  };

  function getBrandTheme(car) {
    if (!car) return { rgb: "245, 158, 11", hex: "#F59E0B" };
    if (car.groupId === "lada-vesta" && /sport/i.test(`${car.id} ${car.trim}`)) {
      return BRAND_THEMES["lada-vesta-sport"];
    }
    return BRAND_THEMES[car.groupId] || { rgb: "245, 158, 11", hex: "#F59E0B" };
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
    cars.find((c) => c.id === "porsche-911-gt3-rs-992-kupe-parallelnyy-import"),
    cars.find((c) => c.id === "volga-k50-komfort"),
    cars.find((c) => c.id === "jetour-t2-prestizh-plyus"),
    cars.find((c) => c.id === "lada-vesta-ng-sedan"),
  ].filter((c) => c && c.cover);

  function formatAltPriceHtml(car) {
    if (!car.altPriceText) return "";
    if (car.altPriceLabel === "Без скидок") {
      return `<div class="car-price-rrc">Без скидок: <s>${formatPriceClean(car.altPriceText)}</s></div>`;
    }
    return `<div class="car-price-rrc">${escapeHtml(car.altPriceLabel)}: ${formatPriceClean(car.altPriceText)}</div>`;
  }

  function swapImageSmooth(imgEl, nextSrc, nextAlt) {
    if (!imgEl || !nextSrc) return;
    if (imgEl.getAttribute("src") === nextSrc) return;
    imgEl.classList.add("is-fading");
    setTimeout(() => {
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
    const maxDisc = Math.max(0, ...cars.map((c) => c.discount || 0));
    if (maxDisc > 0) {
      document.getElementById("statMaxDiscount").textContent = `-${fmtShortPrice(maxDisc)}`;
    }

    // В тикер выводим по 1–2 ярких хита с каждого семейства (новые + культовые дорестайлы)
    const tickerIds = [
      "lada-vesta-ng-sedan",
      "lada-vesta-dorest-sport",
      "bmw-m5-g90-sedan",
      "bmw-m5-f90-lci-comp",
      "porsche-911-gt3-rs-992-kupe-parallelnyy-import",
      "porsche-911-991-2-carrera-s",
      "volga-k50-komfort",
      "jetour-t2-prestizh-plyus",
      "changan-cs75-plus-new-lyuks-tehno",
      "lada-azimut-drayv-1-6-1-8",
      "skoda-karoq-dorest-14-2wd",
      "lada-niva-bronto-tehno-1-8-2026",
    ];
    const tickerCars = tickerIds.map((id) => cars.find((c) => c.id === id)).filter(Boolean);
    const list = tickerCars.length ? tickerCars : cars.slice(0, 12);

    const track = document.getElementById("tickerTrack");
    const itemsHtml = list
      .map(
        (c) => `
        <button type="button" class="ticker-item" data-open-car="${c.id}">
          <strong>${escapeHtml(c.groupName)}</strong>
          <span>${escapeHtml(c.genShort)} · ${escapeHtml(c.tabLabel)}</span>
          <span class="ticker-price">${escapeHtml(c.priceText)}</span>
        </button>`
      )
      .join("");
    track.innerHTML = itemsHtml + itemsHtml;
  }

  // =========================================================================
  // 2. Интерактивный шоурум в Hero
  // =========================================================================
  let stageTimer = null;

  function renderStage(idx) {
    if (!featuredCars.length) return;
    state.stageIdx = (idx + featuredCars.length) % featuredCars.length;
    const car = featuredCars[state.stageIdx];

    const img = document.getElementById("stageImg");
    img.style.opacity = "0.2";
    setTimeout(() => {
      img.src = car.cover;
      img.alt = `${car.groupName} ${car.trim}`;
      img.style.opacity = "1";
    }, 100);

    document.getElementById("stageBadge").textContent = car.badge;
    document.getElementById("stageDate").textContent = car.years;
    document.getElementById("stageTrim").textContent = `${car.genLabel} · ${car.trim}`;
    document.getElementById("stageModel").textContent = car.groupName;
    animatePriceLabel(document.getElementById("stagePrice"), car);
    applyBrandAtmosphere(car);
    const altEl = document.getElementById("stageAltPrice");
    altEl.textContent = car.altPriceText ? `${car.altPriceLabel}: ${car.altPriceText}` : "";

    document.getElementById("stageEngine").textContent = car.engine;
    document.getElementById("stageKpp").textContent = car.kpp;
    document.getElementById("stageDrive").textContent = car.drive;

    const openCar = () => openCarModal(car.id);
    document.getElementById("stageOpenBtn").onclick = openCar;
    document.querySelector(".stage-media").onclick = openCar;

    const thumbs = document.getElementById("stageThumbs");
    thumbs.innerHTML = featuredCars
      .map(
        (fc, i) => `
        <button type="button" class="stage-thumb ${i === state.stageIdx ? "active" : ""}"
          aria-label="Показать ${escapeHtml(fc.groupName)}"
          aria-selected="${i === state.stageIdx}"
          data-stage-idx="${i}">
          <img src="${fc.cover}" alt="" />
        </button>`
      )
      .join("");
  }

  function startStageAutoplay() {
    clearInterval(stageTimer);
    stageTimer = setInterval(() => renderStage(state.stageIdx + 1), 5500);
  }

  // =========================================================================
  // 3. Каталог: Поколения → Модификации (точечное обновление без моргания!)
  // =========================================================================
  function matchesCarFilter(c) {
    if (state.tier !== "all" && c.tier !== state.tier) return false;
    if (state.maxBudget && (c.priceNum || 0) > state.maxBudget) return false;
    for (const t of state.tags) {
      if (!c.tags.includes(t)) return false;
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
      <p class="car-note">${escapeHtml(c.notes)}</p>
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
    swapImageSmooth(imgEl, car.cover, `${car.groupName} ${car.genLabel}`);

    // 2. Бейджи и HUD-подзаголовок на фото
    const badges = cardEl.querySelector(".car-badges");
    if (badges) badges.innerHTML = buildBadgesHtml(car);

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

  function renderCatalog() {
    const grid = document.getElementById("carsGrid");
    const tblWrap = document.getElementById("liveTableWrap");
    const tblBody = document.getElementById("liveTableBody");
    const empty = document.getElementById("emptyState");
    const countEl = document.getElementById("resultsCount");
    const resetBtn = document.getElementById("resetFiltersBtn");

    const hasActiveFilter =
      state.search.trim() !== "" || state.tier !== "all" || state.tags.size > 0 || state.maxBudget !== null;
    resetBtn.hidden = !hasActiveFilter;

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
          const pillCount =
            fg.visibleGens.length > 1
              ? `${fg.visibleGens.length} пок. · ${fg.visibleTrims.length} верс.`
              : `${fg.visibleTrims.length} ${plural(fg.visibleTrims.length, ["версия", "версии", "версий"])}`;

          return `
          <article class="car-card spotlight-card" style="--card-i:${cardIdx}" data-card-group="${fg.groupId}">
            <div class="car-media" data-open-car="${car.id}" data-cursor="СМОТРЕТЬ">
              <img src="${car.cover}" alt="${escapeHtml(fg.name)}" loading="lazy" />
              <div class="car-media-grad"></div>
              <div class="car-badges">${buildBadgesHtml(car)}</div>
              <div class="car-media-hud">
                <div style="min-width:0;">
                  <h3 class="car-media-title">${escapeHtml(fg.name)}</h3>
                  <div class="car-media-sub">${escapeHtml(car.trim)} · ${escapeHtml(car.years)}</div>
                </div>
                <span class="trim-count-pill">${pillCount}</span>
              </div>
            </div>
            <div class="car-body">
              <div class="card-config">
                ${buildGenTabsHtml(fg, gen)}
                <div class="variant-pills-slot">${buildVariantPillsHtml(fg, gen, car)}</div>
              </div>

              <div class="car-dynamic">${buildCardDynamicHtml(car)}</div>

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
            <td class="tbl-price">${escapeHtml(c.priceText)}</td>
            <td style="color:var(--text-muted);">${c.altPriceText ? `${escapeHtml(c.altPriceLabel)}: ${escapeHtml(c.altPriceText)}` : "—"}</td>
            <td style="max-width:260px; color: var(--text-muted); font-size:12.5px;">${escapeHtml(c.notes)}</td>
            <td><button type="button" class="btn btn-ghost btn-sm" data-open-car="${c.id}">Открыть</button></td>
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
        <svg class="picker-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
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
        <img class="picker-trigger-thumb" src="${car.cover}" alt="" />
        <span class="picker-trigger-text">
          <span class="picker-trigger-title">${escapeHtml(car.groupName)} · ${escapeHtml(car.trim)}</span>
          <span class="picker-trigger-sub">${escapeHtml(car.genShort)} (${escapeHtml(car.years)}) · ${escapeHtml(car.priceText)}</span>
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

    if (badge) {
      badge.textContent = String(count);
      badge.hidden = count === 0;
    }

    if (count === 0 || isCompareSectionVisible || state.page === "compare") {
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
          <img src="${car.cover}" alt="${escapeHtml(car.groupName)}" />
          <span class="badge badge-${car.badgeType} compare-slot-badge">${escapeHtml(car.marketLabel)} · ${escapeHtml(car.years)}</span>
          <div class="compare-img-hud">
            <div style="min-width:0;">
              <h3 class="compare-img-title">${escapeHtml(car.groupName)}</h3>
              <div class="compare-img-sub">${escapeHtml(car.genLabel)} · ${escapeHtml(car.trim)}</div>
            </div>
            <div class="compare-img-price">${formatPriceClean(car.priceText)}</div>
          </div>
        </div>
        <div class="compare-slot-controls">${genHtml}${varHtml}</div>
      </div>`;
  }

  function renderCompare() {
    const carA = state.compareSlots[0] ? cars.find((c) => c.id === state.compareSlots[0]) : null;
    const carB = state.compareSlots[1] ? cars.find((c) => c.id === state.compareSlots[1]) : null;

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
    let diffText = "Обе версии в одном бюджете — всё решает поколение, кузов и состояние.";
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

      <div class="compare-rows">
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
        <div class="compare-row">
          <div class="compare-cell ${aCheaper ? "win" : ""}">${formatPriceClean(carA.priceText)}${aCheaper ? `<span class="win-pill">Выгоднее</span>` : ""}</div>
          <div class="compare-row-label">Цена в РФ</div>
          <div class="compare-cell right ${bCheaper ? "win" : ""}">${bCheaper ? `<span class="win-pill">Выгоднее</span>` : ""}${formatPriceClean(carB.priceText)}</div>
        </div>
        <div class="compare-row">
          <div class="compare-cell">${carA.altPriceText ? `${escapeHtml(carA.altPriceLabel)}: ${formatPriceClean(carA.altPriceText)}` : "—"}</div>
          <div class="compare-row-label">Ориентир / без скидок</div>
          <div class="compare-cell right">${carB.altPriceText ? `${escapeHtml(carB.altPriceLabel)}: ${formatPriceClean(carB.altPriceText)}` : "—"}</div>
        </div>
        <div class="compare-row">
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
        <div class="compare-row">
          <div class="compare-cell ${aLessFuel ? "win" : ""}">${consA} л / 100 км · ${escapeHtml(carA.ownership?.fuelType || "")}${aLessFuel ? `<span class="win-pill">Экономичнее</span>` : ""}</div>
          <div class="compare-row-label">Расход и топливо</div>
          <div class="compare-cell right ${bLessFuel ? "win" : ""}">${bLessFuel ? `<span class="win-pill">Экономичнее</span>` : ""}${consB} л / 100 км · ${escapeHtml(carB.ownership?.fuelType || "")}</div>
        </div>
        <div class="compare-row">
          <div class="compare-cell ${aLessTax ? "win" : ""}">${fmtRub(taxA)}/год${aLessTax ? `<span class="win-pill">Ниже налог</span>` : ""}</div>
          <div class="compare-row-label">Налог (Москва 2026)</div>
          <div class="compare-cell right ${bLessTax ? "win" : ""}">${bLessTax ? `<span class="win-pill">Ниже налог</span>` : ""}${fmtRub(taxB)}/год</div>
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
            <strong>Сохрани карточку сравнения или отправь другу</strong>
            <span>Готовый PNG-постер для сторис и Telegram-чатов, либо прямая ссылка на эту пару</span>
          </div>
        </div>
        <div class="battle-share-btns">
          <button type="button" class="btn btn-amber btn-poster" id="battlePosterBtn" data-poster-a="${carA.id}" data-poster-b="${carB.id}">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            <span>Скачать постер</span>
          </button>
          <button type="button" class="btn btn-glass btn-poster" id="battleShareBtn" data-share-a="${carA.id}" data-share-b="${carB.id}">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
            <span>Ссылка на баттл</span>
          </button>
        </div>
      </div>
    `;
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
    document.getElementById("calcKaskoCheck").addEventListener("change", updateCalculator);
  }

  function applyCarToCalculator(car) {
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
      fuelPrice: 77.12,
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

    const fuelYearly = (kmYear / 100) * own.consumption * own.fuelPrice;
    const fuelMonthly = fuelYearly / 12;

    const kaskoYearly = withKasko ? Math.round((price * own.kaskoPct) / 100) : 0;
    const insYearly = own.osago + kaskoYearly;

    const serviceYearly = own.serviceYear;
    const taxYearly = own.taxYear;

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
    document.getElementById("calcTaxLabel").textContent = own.luxury
      ? `Налог (${own.taxHp} л.с. · ×3 роскошь)`
      : `Налог Москва (${own.taxHp} л.с.)`;
    animateOdometer(document.getElementById("calcTaxYearly"), Math.round(taxYearly), fmtRub, 220);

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

    const thumbsHtml =
      car.images && car.images.length > 1
        ? `<div class="modal-thumbs">${car.images
            .map(
              (src, i) => `
              <button type="button" class="modal-thumb ${i === 0 ? "active" : ""}" data-modal-img="${src}">
                <img src="${src}" alt="" />
              </button>`
            )
            .join("")}</div>`
        : "";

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
        <img id="modalMainImg" src="${car.cover}" alt="${escapeHtml(car.groupName)}" />
      </div>
      ${thumbsHtml}
      <div class="modal-content">
        <div style="display:flex; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
          <span class="badge badge-${car.badgeType}">${escapeHtml(car.badge)}</span>
          <span class="badge">${escapeHtml(car.marketLabel)} · ${escapeHtml(car.years)}</span>
        </div>
        <h2 id="modalTitle" style="font-family:var(--font-display); font-size:24px; margin:0 0 4px;">${escapeHtml(car.groupName)}</h2>
        <div style="color:var(--text-muted); font-size:14px; margin-bottom:12px;">${escapeHtml(car.genLabel)} · ${escapeHtml(car.trim)}</div>

        ${modalGenTabs}
        ${modalVarPills}

        ${car.genNote ? `<p class="modal-gen-note"><strong style="color:var(--text);">Поколение:</strong> ${escapeHtml(car.genNote)}</p>` : ""}

        <div class="car-prices" style="margin-bottom:16px;">
          <div>
            <div style="font-size:11px; color:var(--text-dim); text-transform:uppercase;">Реальная цена в РФ</div>
            <div class="car-price-main" style="font-size:20px;">${escapeHtml(car.priceText)}</div>
          </div>
          ${altBlock}
        </div>

        <div class="modal-specs-grid">
          <div class="spec-pill"><span>Двигатель</span><strong>${escapeHtml(car.engine)}</strong></div>
          <div class="spec-pill"><span>Коробка передач</span><strong>${escapeHtml(car.kpp)}</strong></div>
          <div class="spec-pill"><span>Привод</span><strong>${escapeHtml(car.drive)}</strong></div>
          <div class="spec-pill"><span>Налог Москва 2026</span><strong>${fmtRub(car.ownership?.taxYear || 0)} / год</strong></div>
        </div>

        <div class="modal-note-box">
          <strong style="display:block; color:var(--amber-bright); font-size:11.5px; letter-spacing:0.08em; margin-bottom:4px;">ГЛАВНЫЙ НЮАНС REVARO</strong>
          ${escapeHtml(car.notes)}
        </div>

        <div class="modal-cta-row">
          <button type="button" class="btn btn-amber" data-calc-car="${car.id}">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="4" y="2" width="16" height="20" rx="2"/><line x1="8" y1="6" x2="16" y2="6"/></svg>
            <span>Посчитать в месяц</span>
          </button>
          <button type="button" class="btn btn-glass" data-toggle-compare="${car.id}">
            <span>${isCompared ? "✓ В баттле" : "+ В сравнение"}</span>
          </button>
          <a href="https://t.me/revarocars" target="_blank" rel="noopener" class="btn btn-ghost">
            <span>Telegram ↗</span>
          </a>
        </div>
      </div>
    `;

    modal.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeCarModal() {
    document.getElementById("carModal").hidden = true;
    document.body.style.overflow = "";
  }

  // =========================================================================
  // 7. Интерактивный нейтральный фон (точки убегают волной от мышки)
  // =========================================================================
  function initAeroBackground() {
    const canvas = document.getElementById("aeroBg");
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    let width = 0;
    let height = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let points = [];
    const mouse = { x: -9999, y: -9999, active: false };

    const SPACING = 36;
    const RADIUS = 185;
    const PUSH_STRENGTH = 46;

    function buildGrid() {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      points = [];
      const cols = Math.ceil(width / SPACING) + 1;
      const rows = Math.ceil(height / SPACING) + 1;
      const offsetX = (width - (cols - 1) * SPACING) / 2;
      const offsetY = (height - (rows - 1) * SPACING) / 2;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const bx = offsetX + c * SPACING;
          const by = offsetY + r * SPACING;
          points.push({ bx, by, x: bx, y: by, vx: 0, vy: 0 });
        }
      }
    }

    const onMove = (e) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.active = true;
    };

    window.addEventListener("resize", buildGrid);
    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("mouseleave", () => {
      mouse.active = false;
      mouse.x = -9999;
      mouse.y = -9999;
    });

    buildGrid();

    function draw() {
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < points.length; i++) {
        const p = points[i];
        let glow = 0;

        if (mouse.active) {
          const dx = p.x - mouse.x;
          const dy = p.y - mouse.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < RADIUS * RADIUS && distSq > 0.01) {
            const dist = Math.sqrt(distSq);
            const force = 1 - dist / RADIUS;
            const push = force * force * PUSH_STRENGTH;
            p.vx += (dx / dist) * push * 0.22;
            p.vy += (dy / dist) * push * 0.22;
            glow = force;
          }
        }

        p.vx += (p.bx - p.x) * 0.09;
        p.vy += (p.by - p.y) * 0.09;
        p.vx *= 0.76;
        p.vy *= 0.76;
        p.x += p.vx;
        p.y += p.vy;

        const disp = Math.hypot(p.x - p.bx, p.y - p.by);
        const intensity = Math.min(1, Math.max(glow, disp / 16));

        if (intensity > 0.04) {
          const r = 1.5 + intensity * 1.9;
          ctx.fillStyle = `rgba(251, 191, 36, ${(0.24 + intensity * 0.68).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = "rgba(180, 196, 222, 0.24)";
          ctx.beginPath();
          ctx.arc(p.x, p.y, 1.35, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      requestAnimationFrame(draw);
    }

    requestAnimationFrame(draw);
  }

  function initHeroTilt() {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const card = document.getElementById("stageCard");
    if (!card) return;
    card.addEventListener("pointermove", (e) => {
      const rect = card.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      card.style.transform = `perspective(1000px) rotateX(${(-y * 3.5).toFixed(2)}deg) rotateY(${(x * 4.5).toFixed(2)}deg)`;
    });
    card.addEventListener("pointerleave", () => {
      card.style.transform = "";
    });
  }

  function initScrollProgress() {
    const bar = document.getElementById("scrollProgress");
    if (!bar) return;
    const onScroll = () => {
      const h = document.documentElement.scrollHeight - window.innerHeight;
      const pct = h > 0 ? Math.min(100, Math.max(0, (window.scrollY / h) * 100)) : 0;
      bar.style.width = `${pct}%`;
    };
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

  function bindGlobalEvents() {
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

      const thumb = e.target.closest("[data-stage-idx]");
      if (thumb) {
        renderStage(Number(thumb.dataset.stageIdx));
        startStageAutoplay();
        haptic("light");
        sfx.tick();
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
        document.querySelectorAll(".modal-thumb").forEach((t) => t.classList.toggle("active", t === modalThumb));
        return;
      }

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

    const stageCard = document.getElementById("stageCard");
    stageCard.addEventListener("mouseenter", () => clearInterval(stageTimer));
    stageCard.addEventListener("mouseleave", startStageAutoplay);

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

  function switchPage(pageId, { updateHash = true, scrollTop = true, scrollToId = null } = {}) {
    const target = VALID_PAGES.has(pageId) ? pageId : "catalog";
    state.page = target;

    document.querySelectorAll(".app-page").forEach((el) => {
      const active = el.dataset.page === target;
      el.hidden = !active;
      el.classList.toggle("is-active", active);
      if (active) {
        el.querySelectorAll(".reveal").forEach((r) => r.classList.add("in-view"));
      }
    });

    document.querySelectorAll("[data-page-link]").forEach((a) => {
      a.classList.toggle("active", a.dataset.pageLink === target);
    });

    updateCompareDock();

    if (updateHash) {
      const hashTarget = scrollToId || target;
      try {
        const u = new URL(window.location.href);
        u.hash = hashTarget;
        window.history.replaceState(null, "", u.toString());
      } catch (_) {}
    }

    if (scrollToId) {
      setTimeout(() => {
        document.getElementById(scrollToId)?.scrollIntoView({ behavior: "smooth" });
      }, 40);
    } else if (scrollTop) {
      window.scrollTo({ top: 0, behavior: "smooth" });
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
        switchPage(target, { updateHash: true, scrollTop: true });
        return;
      }

      // Якорные кнопки внутри страницы (#catalog, #compare, #table-pdf, #top)
      const anchor = e.target.closest('a[href^="#"]');
      if (!anchor) return;
      const hash = anchor.getAttribute("href").slice(1);
      if (hash === "top") {
        e.preventDefault();
        switchPage("catalog", { updateHash: false, scrollTop: true });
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
      switchPage(initHash, { updateHash: false, scrollTop: false });
    } else {
      switchPage("catalog", { updateHash: false, scrollTop: false });
    }
  }

  // =========================================================================
  // 7. Пункт 1: Шторка «Эволюция кузова» (единый тёмный студийный гараж REVARO)
  // =========================================================================
  const EVOLUTION_PAIRS = [
    {
      slug: "vesta-sport",
      label: "LADA Vesta Sport",
      beforeId: "lada-vesta-dorest-sport",
      afterId: "lada-vesta-ng-sportline",
      summary:
        "Узкая LED-оптика вместо классических галогеновых фар, свежий X-face бампер, вертикальный мультимедиа-планшет и красные акценты Sportline.",
    },
    {
      slug: "bmw-m5",
      label: "BMW M5",
      beforeId: "bmw-m5-f90-lci-comp",
      afterId: "bmw-m5-g90-sedan",
      summary:
        "Переход с чистого битурбо V8 (625 л.с.) на гибрид 727 л.с., светящаяся решётка Iconic Glow, расширенные арки и полностью новый салон.",
    },
    {
      slug: "porsche-911",
      label: "Porsche 911",
      beforeId: "porsche-911-991-2-carrera-s",
      afterId: "porsche-911-992-2-carrera",
      summary:
        "Расширенная передняя колея, матричная оптика с четырьмя ДХО, новый активный бампер, полностью цифровая приборка и кнопка запуска.",
    },
    {
      slug: "changan-cs75",
      label: "Changan CS75 Plus",
      beforeId: "changan-cs75-i-dorest",
      afterId: "changan-cs75-plus-new-lyuks-tehno",
      summary:
        "Смена поколений: безрамочная параметрическая решётка, выдвижные ручки, классический 8-АКПП Aisin и тройной экран во всю панель.",
    },
    {
      slug: "skoda-karoq",
      label: "Skoda Karoq",
      beforeId: "skoda-karoq-dorest-14-4wd",
      afterId: "skoda-karoq-eu-15tsi",
      summary:
        "Зауженная матричная оптика с двойными ресничками, шестиугольная решётка, новый аэродинамичный бампер и двухспицевый руль.",
    },
    {
      slug: "niva-bronto",
      label: "LADA Niva Bronto",
      beforeId: "lada-niva-bronto-dorest",
      afterId: "lada-niva-bronto-prestige",
      summary:
        "Новый пластиковый обвес Bronto Prestige с противотуманками вместо классического металлического бампера, фирменная решётка, расширители арок и обновлённый салон.",
    },
  ];

  function initEvolutionSlider() {
    const tabsEl = document.getElementById("evoTabs");
    const stageEl = document.getElementById("evoStage");
    const imgBefore = document.getElementById("evoImgBefore");
    const imgAfter = document.getElementById("evoImgAfter");
    const toBattleBtn = document.getElementById("evoToBattleBtn");
    if (!tabsEl || !stageEl || !imgBefore || !imgAfter) return;

    const validPairs = EVOLUTION_PAIRS.map((p) => ({
      ...p,
      before: cars.find((c) => c.id === p.beforeId),
      after: cars.find((c) => c.id === p.afterId),
    })).filter((p) => p.before && p.after);

    if (!validPairs.length) return;

    let currentPos = 50;
    function setPos(pct) {
      currentPos = Math.max(4, Math.min(96, pct));
      stageEl.style.setProperty("--evo-pos", `${currentPos}%`);
      stageEl.setAttribute("aria-valuenow", String(Math.round(currentPos)));
    }

    function renderEvo(idx, withEffects = false) {
      state.evoIdx = (idx + validPairs.length) % validPairs.length;
      const pair = validPairs[state.evoIdx];
      const { before, after } = pair;

      tabsEl.innerHTML = validPairs
        .map(
          (p, i) => `
          <button type="button" class="evo-tab ${i === state.evoIdx ? "active" : ""}"
            role="tab" aria-selected="${i === state.evoIdx}" data-evo-idx="${i}">
            ${escapeHtml(p.label)}
          </button>`
        )
        .join("");

      const beforeSrc = `assets/cars/evo-${pair.slug}-before.jpg`;
      const afterSrc = `assets/cars/evo-${pair.slug}-after.jpg`;

      if (withEffects) {
        imgBefore.style.opacity = "0.25";
        imgAfter.style.opacity = "0.25";
        setTimeout(() => {
          imgBefore.src = beforeSrc;
          imgBefore.alt = `${before.groupName} ${before.genLabel}`;
          imgAfter.src = afterSrc;
          imgAfter.alt = `${after.groupName} ${after.genLabel}`;
          imgBefore.style.opacity = "1";
          imgAfter.style.opacity = "1";
        }, 90);
      } else {
        imgBefore.src = beforeSrc;
        imgBefore.alt = `${before.groupName} ${before.genLabel}`;
        imgAfter.src = afterSrc;
        imgAfter.alt = `${after.groupName} ${after.genLabel}`;
        imgBefore.style.opacity = "1";
        imgAfter.style.opacity = "1";
      }

      document.getElementById("evoTitleBefore").textContent = `${before.genShort} · ${before.tabLabel}`;
      document.getElementById("evoPriceBefore").innerHTML = formatPriceClean(before.priceText);
      document.getElementById("evoTitleAfter").textContent = `${after.genShort} · ${after.tabLabel}`;
      document.getElementById("evoPriceAfter").innerHTML = formatPriceClean(after.priceText);
      document.getElementById("evoSummaryText").textContent = pair.summary;

      const deltaPrice = (after.priceNum || 0) - (before.priceNum || 0);
      const deltaPriceEl = document.getElementById("evoDeltaPrice");
      const signP = deltaPrice >= 0 ? "+" : "−";
      animateOdometer(
        deltaPriceEl,
        Math.abs(deltaPrice),
        (v) => `${signP}${fmtRub(Math.round(v / 1000) * 1000)}`,
        280
      );

      const deltaHp = (after.hp || 0) - (before.hp || 0);
      const deltaHpEl = document.getElementById("evoDeltaHp");
      if (deltaHp === 0) {
        deltaHpEl.textContent = `Одинаково (${after.hp} л.с.)`;
      } else {
        deltaHpEl.textContent = `${deltaHp > 0 ? "+" : ""}${deltaHp} л.с. (${before.hp} → ${after.hp})`;
      }

      if (toBattleBtn) {
        toBattleBtn.onclick = () => {
          state.compareSlots = [before.id, after.id];
          renderCompare();
          syncCompareButtonsInPlace();
          sfx.switch();
          haptic("medium");
          switchPage("compare");
        };
      }

      if (withEffects) {
        applyBrandAtmosphere(after);
        sfx.switch();
        haptic("light");
      }
      setPos(50);
    }

    tabsEl.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-evo-idx]");
      if (!btn) return;
      renderEvo(Number(btn.dataset.evoIdx), true);
    });

    let dragging = false;
    function updateFromClientX(clientX) {
      const rect = stageEl.getBoundingClientRect();
      if (!rect.width) return;
      const pct = ((clientX - rect.left) / rect.width) * 100;
      setPos(pct);
    }

    stageEl.addEventListener("pointerdown", (e) => {
      dragging = true;
      stageEl.classList.add("is-dragging", "has-interacted");
      stageEl.setPointerCapture(e.pointerId);
      updateFromClientX(e.clientX);
      sfx.tick();
    });

    stageEl.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      updateFromClientX(e.clientX);
    });

    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      stageEl.classList.remove("is-dragging");
    };
    stageEl.addEventListener("pointerup", endDrag);
    stageEl.addEventListener("pointercancel", endDrag);

    stageEl.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        stageEl.classList.add("has-interacted");
        setPos(currentPos - 5);
        sfx.tick();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        stageEl.classList.add("has-interacted");
        setPos(currentPos + 5);
        sfx.tick();
      }
    });

    renderEvo(0, false);
  }

  // =========================================================================
  // 8. Пункт 2: Генератор editorial-постера Баттла 1080×1350 и Deep Link
  // =========================================================================
  function loadImageForCanvas(src) {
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
    grad.addColorStop(1, "rgba(7, 9, 14, 0.88)");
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
      ctx.fillStyle = "#F59E0B";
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
      const duelTitle =
        carA.groupId === carB.groupId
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
        drawCoverImage(ctx, img, x, cardY, cardW, cardH, 26);

        ctx.strokeStyle = `rgba(${theme.rgb}, 0.45)`;
        ctx.lineWidth = 2;
        drawRoundedRect(ctx, x, cardY, cardW, cardH, 26);
        ctx.stroke();

        // Бейдж поколения сверху (динамическая ширина под текст без обрезки)
        const badgeText = `${car.genShort} · ${car.marketLabel}`;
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
        ctx.fillStyle = "#FFFFFF";
        ctx.font = `800 ${priceFontSize}px Unbounded, Inter, sans-serif`;
        ctx.fillText(fitText(ctx, car.priceText, cardW - 44), x + 22, cardY + cardH - 26);
      });

      // Кружок VS по центру
      ctx.save();
      ctx.fillStyle = "#0B0E16";
      ctx.strokeStyle = "#F59E0B";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(W / 2, cardY + cardH / 2, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#FBBF24";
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
          winA: carA.hp > carB.hp,
          winB: carB.hp > carA.hp,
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
          a: `${carA.ownership?.consumption || "—"} л · ${carA.ownership?.fuelType || ""}`,
          b: `${carB.ownership?.consumption || "—"} л · ${carB.ownership?.fuelType || ""}`,
          winA: (carA.ownership?.consumption || 99) < (carB.ownership?.consumption || 99),
          winB: (carB.ownership?.consumption || 99) < (carA.ownership?.consumption || 99),
        },
        {
          label: "НАЛОГ (МОСКВА)",
          a: `${fmtRub(carA.ownership?.taxYear || 0)}/год`,
          b: `${fmtRub(carB.ownership?.taxYear || 0)}/год`,
          winA: (carA.ownership?.taxYear || 9e9) < (carB.ownership?.taxYear || 9e9),
          winB: (carB.ownership?.taxYear || 9e9) < (carA.ownership?.taxYear || 9e9),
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
      let verdict = "Обе версии в одном бюджете — решает поколение и состояние.";
      if (diff >= 50000) {
        const ch = carA.priceNum < carB.priceNum ? carA : carB;
        verdict = `${ch.groupName} (${ch.genShort}) доступнее на ${fmtRub(diff)}`;
      }
      const hpDiff = Math.abs((carA.hp || 0) - (carB.hp || 0));
      const stronger = carA.hp > carB.hp ? carA : carB;
      const hpNote =
        hpDiff >= 10
          ? `${stronger.groupName} (${stronger.genShort}) мощнее на ${hpDiff} л.с.`
          : "Сопоставимая отдача моторов";

      const vY = curY + 12;
      ctx.fillStyle = "rgba(245, 158, 11, 0.14)";
      ctx.strokeStyle = "rgba(245, 158, 11, 0.42)";
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, 56, vY, W - 112, 106, 20);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.fillStyle = "#FBBF24";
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
      ctx.fillText("Реальные цены РФ, поколения и калькулятор владения", 56, H - 46);

      ctx.textAlign = "right";
      ctx.fillStyle = "#FBBF24";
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

  function copyBattleLink(idA, idB) {
    const url = new URL(window.location.href);
    url.searchParams.delete("car");
    url.searchParams.set("battle", `${idA}|${idB}`);
    url.hash = "compare";
    const full = url.toString();

    try {
      window.history.replaceState(null, "", full);
    } catch (_) {}

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(full)
        .then(() => {
          sfx.snap();
          haptic("light");
          showToast("Ссылка на баттл скопирована!");
        })
        .catch(() => showToast("Ссылка обновлена в адресной строке"));
    } else {
      showToast("Ссылка обновлена в адресной строке");
    }
  }

  function applyUrlDeepLink() {
    const params = new URLSearchParams(window.location.search);
    const battleParam = params.get("battle");
    if (battleParam && battleParam.includes("|")) {
      const [idA, idB] = battleParam.split("|");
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
  // 9. Пункт 5А: Живой ползунок «На мой бюджет»
  // =========================================================================
  const BUDGET_STEPS = [
    800000, 900000, 1000000, 1100000, 1200000, 1300000, 1400000, 1500000,
    1600000, 1700000, 1800000, 1900000, 2000000, 2100000, 2200000, 2300000,
    2400000, 2500000, 2600000, 2700000, 2800000,
    3000000, 3250000, 3500000, 4000000, 4500000, 5000000, 5500000, 6000000,
    7000000, 8000000, 10000000, 12000000, 15000000, 18000000, 22000000,
    26000000, 30000000, 35000000, 40000000, null,
  ];

  function updateBudgetUi(stepIdx) {
    const val = BUDGET_STEPS[stepIdx] ?? null;
    state.maxBudget = val;

    const labelEl = document.getElementById("budgetFinderVal");
    if (labelEl) {
      labelEl.textContent = val ? fmtShortPrice(val) : "Любой";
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
      parts.push(`<strong>${fitUsed.length} с пробегом</strong> (до ${escapeHtml(bestUsed.groupName)} ${escapeHtml(bestUsed.genShort)} · ${bestUsed.hp} л.с.)`);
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

    document.querySelectorAll("[data-budget-step]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const step = Number(btn.dataset.budgetStep);
        range.value = String(step);
        lastStep = step;
        updateBudgetUi(step);
        sfx.tick();
        haptic("light");
        renderCatalog();
      });
    });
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
        title: "Эволюция кузова: Дорест ↔ Рест",
        sub: "Студийный гараж REVARO — 6 пар в одном масштабе",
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
        cars.find((c) => c.id === "volga-k50-komfort"),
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
            <div class="cmdk-icon-box">→</div>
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
    btn.classList.toggle("is-on", sfx.isEnabled());
    btn.setAttribute("aria-pressed", String(sfx.isEnabled()));
    btn.addEventListener("click", () => {
      const next = !sfx.isEnabled();
      sfx.setEnabled(next);
      haptic("light");
      showToast(next ? "Тактильный звук интерфейса включён" : "Звук интерфейса выключен");
    });
  }

  // Старт
  initHeaderAndTicker();
  renderStage(0);
  startStageAutoplay();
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
  initAeroBackground();
  initHeroTilt();
  initScrollProgress();
  applyUrlDeepLink();
})();
