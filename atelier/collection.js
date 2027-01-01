/* The showroom reads the existing REVARO catalogue only when requested.
   No duplicate price table, analytics, credentials or background sync. */
class Collection {
  favorites = new Set();
  budget = '';
  perMonth = false;
  prepped = new WeakMap();
  groupById = new Map();
  dataLoadTicket = 0;
  storageKey = 'revaro.atelier.favorites.1';
  mode = '';
  filter = 'all';
  query = '';
  order = 'showroom';
  scroll = 0;
  constructor(context) {
    Object.assign(this, context);
    this.samples = new Map(Object.entries(Fleet.samples).map(([id, c]) => [c.version, id]));
    this.pair = this.levelPair();
    try {
      const read = (key) => {
        try {
          const value = JSON.parse(localStorage.getItem(key));
          return Array.isArray(value) ? value.filter((id) => typeof id === 'string') : [];
        } catch {
          return [];
        }
      };
      this.favorites = new Set(read(this.storageKey));
      const migrated = this.storageKey + '.imported';
      if (!localStorage.getItem(migrated)) {
        for (const id of read('revaro.garage.v1')) this.favorites.add(id);
        localStorage.setItem(this.storageKey, JSON.stringify([...this.favorites]));
        localStorage.setItem(migrated, '1');
      }
    } catch {}
    this.panel.addEventListener('input', (e) => {
      const el = e.target;
      if (this.insights?.input(el)) return;
      if (el.matches('[data-volume]')) this.setVolume(el.value / 100, Number(el.value) === 0);
      if (el.id === 'search') {
        this.query = el.value;
        this.grid();
      }
    });
    this.panel.addEventListener('change', (e) => {
      const el = e.target;
      if (this.insights?.change(el)) return;
      if (el.id === 'order') {
        this.order = el.value;
        this.grid();
      }
      if (el.id === 'version') this.details(el.value);
      if (el.dataset.slot !== undefined) {
        if (this.power.current) this.power.stop();
        this.customPair = true;
        this.pair[+el.dataset.slot] = el.value;
        this.compare();
        this.panel.querySelector('[data-slot="' + el.dataset.slot + '"]').focus({ preventScroll: true });
      }
    });
    this.panel.addEventListener(
      'load',
      (e) => {
        const img = e.target;
        if (img.matches('.photo > img, .cover > img') && img.naturalWidth > 1900) this.smoothThumbnail(img);
      },
      true,
    );
    this.panel.addEventListener(
      'error',
      (e) => {
        const img = e.target;
        if (img.tagName !== 'IMG') return;
        if (img.dataset.fallback) {
          img.removeAttribute('srcset');
          img.removeAttribute('sizes');
          img.src = img.dataset.fallback;
          img.removeAttribute('data-fallback');
        } else {
          img.hidden = true;
          img.parentElement.classList.add('missing');
        }
      },
      true,
    );
    this.panel.addEventListener('click', (e) => {
      if (e.target === this.panel) this.leave();
    });
    this.panel.addEventListener(
      'toggle',
      (e) => {
        if (e.target.matches('details.prices[open]')) this.insights?.history(this.car(this.focusId));
      },
      true,
    );
    this.panel.addEventListener(
      'play',
      (e) => {
        if (e.target.tagName === 'AUDIO') {
          if (this.power.current) this.power.stop(true);
          e.target.volume = this.power.level;
          if (this.power.muted) this.setVolume(this.power.level || 0.78, false);
        }
      },
      true,
    );
    this.panel.addEventListener(
      'error',
      (e) => {
        if (e.target.tagName === 'AUDIO') this.toast('Не удалось воспроизвести запись');
      },
      true,
    );
  }
  // Chrome can sample a full 4K photo with a single bilinear step in
  // a sticky or animated layer. Prepare a high-quality display surface
  // when the decoded source is much larger than the card on screen.
  smoothThumbnail(img) {
    const bounds = img.parentNode.getBoundingClientRect();
    const scale = Math.max(bounds.width / img.naturalWidth, bounds.height / img.naturalHeight);
    const ratio = scale * Math.max(1.45, devicePixelRatio || 1);
    if (!ratio || ratio >= 0.8) return;
    const surface = document.createElement('canvas');
    surface.width = Math.round(img.naturalWidth * ratio);
    surface.height = Math.round(img.naturalHeight * ratio);
    const ctx = surface.getContext('2d', { alpha: false });
    if (!ctx) return;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, surface.width, surface.height);
    surface.setAttribute('aria-hidden', 'true');
    img.after(surface);
    img.style.opacity = 0;
    const observer = new ResizeObserver(() => {
      if (!img.isConnected) {
        observer.disconnect();
        return;
      }
      if (img.clientWidth * devicePixelRatio > surface.width * 1.1) {
        surface.remove();
        img.style.opacity = 1;
        observer.disconnect();
        this.smoothThumbnail(img);
      }
    });
    observer.observe(img);
  }
  esc(value) {
    const span = document.createElement('span');
    span.textContent = String(value ?? '');
    return span.innerHTML.replaceAll('"', '&quot;');
  }
  car(id) {
    return this.byId?.get(id);
  }
  exhibit(id) {
    return this.exhibits?.get(id);
  }
  name(c) {
    return this.garage[this.exhibit(c.id)]?.name || c.groupName;
  }
  levelPair(floor = this.state.floor) {
    return Fleet.levels[floor].bays.map(id => this.garage[id].version);
  }
  powerOf(c) {
    return this.garage[this.exhibit(c.id)]?.hp || c.hp;
  }
  engineOf(c) {
    const hero = this.garage[this.exhibit(c.id)];
    return hero?.year ? c.engine.split(' (')[0] + ' · ' + hero.year : c.engine;
  }
  variantNote(c) {
    const hero = this.garage[this.exhibit(c.id)];
    return hero?.year ? 'В гараже и сравнении показан '+hero.name+' '+hero.year+' года, '+hero.hp+' л.с. Цены указаны для всего поколения, расходы рассчитаны для версии '+c.ownership.taxHp+' л.с.' : '';
  }
  hp(c) {
    return c.engine?.match(/(\d+[–-]\d+) л\.с\./)?.[0] || (c.hp ? c.hp + ' л.с.' : '—');
  }
  years(c) {
    // Some historical records carry the market status in place of a date.
    return /(?:19|20)\d{2}/.test(c.years) ? c.years : '';
  }
  tag(c) {
    return [c.marketLabel, this.years(c)].filter(Boolean).map((s) => this.esc(s)).join(' <em></em> ');
  }
  show(mode, title, html, extra = '') {
    this.insights?.stopClip();
    this.power.sleepMeter();
    this.studio.exhaust?.stop();
    this.insights?.compact?.disconnect();
    this.clearPreview?.();
    const p = this.panel;
    this.mode = mode;
    p.className = mode;
    p.innerHTML = `<article class="sheet"><div class="sheetHead">
      <h2 id="panelTitle">${title}</h2><div class="sheetTools">${extra}${this.tool('dismiss', 'close', 'Закрыть')}</div>
      </div>${html}</article><div id="feedback" role="status"></div>`;
    if (!p.open) p.showModal();
    if (
      this.power.current?.preview &&
      (mode !== 'compare' || !p.querySelector('[data-motor="' + this.power.current.id + '"]'))
    )
      this.power.stop(true);
    p.scrollTop = 0;
    document.title = 'REVARO CARS · ' + title;
    document.body.classList.add('overlay');
    this.power.position(this.power.place);
    this.power.meter();
    p.querySelector('[data-do="dismiss"]').focus({ preventScroll: true });
  }
  toast(text) {
    if (!this.panel.open) {
      this.notice(text);
      return;
    }
    const el = this.panel.querySelector('#feedback');
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(this.timer);
    this.timer = setTimeout(() => el.classList.remove('show'), 2100);
  }
  leave() {
    if (this.mode === 'preview') {
      this.exitPreview();
      return;
    }
    if (['gallery', 'calculator', 'evolution'].includes(this.mode) && this.returnId) {
      const id = this.returnId;
      this.returnId = '';
      this.details(id);
      return;
    }
    if (this.mode === 'details' && this.backTo) {
      const mode = this.backTo;
      this.backTo = '';
      if (mode === 'compare') this.compare();
      else this.catalog(mode, true);
      return;
    }
    this.dismiss();
  }
  dismiss() {
    this.insights?.stopClip();
    this.clearPreview?.();
    this.returnId = '';
    document.title = 'REVARO CARS · ' + (this.garage[this.state.car]?.name || 'Гараж');
    this.backTo = '';
    this.mode = '';
    this.close();
    this.address(this.link());
  }
  menu() {
    const full = document.fullscreenElement;
    const commands = [
      ['home', 'garage', 'Гараж'],
      ['secret', 'locked', 'Секретный этаж −04'],
      ['tuning', 'tune', 'Тюнинг в REVARO AI'],
      ['catalog', 'grid', 'Каталог'],
      ['compare', 'compare', 'Сравнение'],
      ['calculator', 'calculator', 'Стоимость владения'],
      ['evolution', 'layers', 'Эволюция моделей'],
      ['favorites', 'heart', 'Избранное'],
      ['tour', 'play', 'Автотур'],
      ['photo', 'photo', 'Фоторежим'],
      ...(document.fullscreenEnabled
        ? [['fullscreen', full ? 'exit' : 'full', full ? 'Выйти из полноэкранного режима' : 'На весь экран']]
        : []),
      ['share', 'share', 'Скопировать ссылку'],
    ];
    this.show(
      'menu',
      'REVARO',
      `<div class="menuLinks">${commands
        .map(
          ([cmd, ico, label]) =>
            `<button data-do="${cmd}">${icon(ico)}${label}${cmd === 'favorites' ? '<small>' + this.favorites.size + '</small>' : ''}</button>`,
        )
        .join('')}</div>
      <label class="volume">${icon('sound')} Громкость<input type="range" min="0" max="100" value="${this.power.muted ? 0 : this.power.level * 100}" data-volume></label>
      <details class="guide"><summary>Управление и звук</summary>
      <p>Уровень −02 занимает пара BMW и Porsche, на −03 стоят Nissan и Ferrari. На телефоне их можно менять свайпом в гараже. Точки на кузове открывают двери и отсеки. Нажмите на название автомобиля, чтобы посмотреть характеристики.</p>
      <p>Клавиши 1 и 2 переключают уровни, 3 открывает испытание на −04. A и D меняют ракурс, W открывает салон, S возвращает в гараж. E запускает и останавливает двигатель, N меняет освещение, L переключает фары, F скрывает интерфейс.</p>
      <p>В «Тюнинге» можно сравнить пять образов автомобиля, скачать обои или скопировать промпт из студии REVARO AI.</p>
      <p>В режиме 360° поворачивайте камеру мышью или пальцем. Двойное нажатие возвращает вид к рулю.</p>
      <p>Откройте фоторежим, затем нажмите на значок сохранения. Для поворота камеры в панораме ведите по экрану. Быстрый поиск открывается сочетанием Ctrl + K или ⌘ + K.</p>
      <p>Автомобили и салоны в гараже созданы с помощью ИИ. Детали могут отличаться от оригинала. Звук BMW и Porsche реконструирован из записей M5 F90 и 911 серии 991. У GT-R и 458 Italia вы услышите выхлоп Fi Exhaust.</p>
      <a target="_blank" rel="noopener" href="atelier/assets/sounds/CREDITS.txt">Авторы записей и лицензии</a></details>
      <div class="other"><a href="assets/REVARO-2026-12-25.pdf" download>Каталог в PDF</a><a href="https://t.me/revarocars" rel="noopener" target="_blank">Telegram</a></div>
      <details class="guide"><summary>Соцсети и проекты</summary><div class="projectLinks">
      <a href="https://www.youtube.com/@revarocars/shorts" target="_blank" rel="noopener">YouTube</a>
      <a href="https://www.instagram.com/revaro.cars/" target="_blank" rel="noopener">Instagram</a>
      <a href="https://www.tiktok.com/@revaro.cars" target="_blank" rel="noopener">TikTok</a>
      <a href="https://www.threads.com/@revaro.cars" target="_blank" rel="noopener">Threads</a>
      <a href="https://ai.revaromedia.ru/" target="_blank" rel="noopener">REVARO AI</a>
      <a href="https://revaromedia.ru/" target="_blank" rel="noopener">Портфолио</a></div></details>`,
    );
  }
  async load() {
    if (this.cars) return true;
    const request = ++this.dataLoadTicket;
    if (!this.loading) {
      const fetchList = (file) =>
        new Promise((resolve) => {
          const script = document.createElement('script');
          script.src = 'data/' + file + '.js?v=20261225';
          script.onload = () => resolve(window.REVARO_DATA);
          script.onerror = () => resolve(null);
          document.head.append(script);
        });
      this.loading = Promise.all([
        fetchList('fast').then((result) => result || fetchList('cars')),
        import('./insights.js?v=20261228.2' + (this.failedOnce ? '&retry=' + request : '')),
      ]).catch(() => []);
    }
    this.show('pending', 'Каталог', '<div class="empty">Загружаем автомобили…</div>');
    const [data, module] = await this.loading;
    if (request !== this.dataLoadTicket || !this.panel.open || this.mode !== 'pending') return false;
    if (!Array.isArray(data?.cars) || !data.cars.length) {
      this.loading = null;
      this.failedOnce = true;
      this.show(
        'error',
        'Каталог',
        `<div class="empty">${data ? 'В каталоге пока нет автомобилей.' : 'Каталог не загрузился.'}
        <button class="primary" data-do="catalog">Попробовать снова</button><button data-do="home">В гараж</button></div>`,
      );
      return false;
    }
    this.cars = data.cars;
    this.insights = new module.Insights(this, data);
    this.byId = new Map(this.cars.map((c) => [c.id, c]));
    this.exhibits = new Map(Object.keys(this.garage).map((k) => [this.garage[k].version, k]));
    for (const c of this.cars) {
      this.prepped.set(
        c,
        [
          c.model,
          c.groupName,
          c.genLabel,
          c.genShort,
          c.trim,
          c.yearTokens,
          c.bodyType,
          c.engine,
          c.kpp,
          c.drive,
          c.id,
        ]
          .join(' ')
          .toLowerCase(),
      );
      if (!this.groupById.has(c.groupId)) this.groupById.set(c.groupId, []);
      this.groupById.get(c.groupId).push(c);
    }
    this.updated = this.esc(data.updated);
    this.favorites = new Set([...this.favorites].filter((id) => this.car(id)));
    return true;
  }
  async route(mode, a, b, params = new URLSearchParams()) {
    this.returnId = '';
    this.backTo = '';
    if (!(await this.load())) return;
    if (mode === 'calculator') {
      this.insights.calculator(a || this.garage[this.state.car]?.version, params);
      return;
    }
    if (mode === 'gallery') {
      this.insights.gallery(a, Number(b) || 0);
      return;
    }
    if (mode === 'evolution') {
      this.insights.evolution(a);
      return;
    }
    if (mode === 'compare') {
      this.insights.readCompare(params);
      if (this.car(a) && this.car(b) && a !== b) {
        this.pair = [a, b];
        this.customPair = true;
      } else if(!this.customPair) this.pair=this.levelPair();
      this.compare();
    } else if (mode === 'details' && this.car(a)) this.details(a);
    else this.catalog(mode === 'favorites' ? mode : 'catalog');
  }
  syncHearts() {
    for (const el of document.querySelectorAll('[data-heart],[data-do="favorite"]')) {
      const id = el.dataset.heart || this.garage[this.state.car]?.version;
      const liked = this.favorites.has(id);
      el.setAttribute('aria-pressed', String(liked));
      el.classList.toggle('selected', liked);
      el.title = liked ? 'Убрать из избранного' : 'В избранное';
      el.setAttribute('aria-label', el.title);
      el.innerHTML = icon('heart', liked);
    }
  }
  heart(id) {
    if (!id) return;
    const saved = this.favorites.has(id);
    if (saved) this.favorites.delete(id);
    else this.favorites.add(id);
    let note = saved ? 'Убрано из избранного' : 'Добавлено в избранное';
    try {
      localStorage.setItem(this.storageKey, JSON.stringify([...this.favorites]));
    } catch {
      note += ' на время сеанса';
    }
    if (this.panel.open && this.mode === 'favorites') this.grid();
    this.syncHearts();
    this.toast(note);
  }
  favoriteButton(id) {
    return `<button class="tool save" data-heart="${id}" data-do="save:${id}"></button>`;
  }
  catalog(mode = 'catalog', restore = false) {
    if (!restore) {
      this.filter = 'all';
      this.budget = '';
      this.perMonth = false;
      this.order = 'showroom';
      this.query = '';
      this.scroll = 0;
    }
    const saved = mode === 'favorites';
    this.address(mode);
    this.show(
      mode,
      saved ? 'Избранное' : 'Каталог',
      `
      <div class="filterrow">
        <label class="search">${icon('zoom')}<input type="search" aria-label="Поиск по автомобилям" id="search" placeholder="Марка, модель или год" value="${this.esc(this.query)}"></label>
        <div class="filters">${[
          ['all', 'Все'],
          ['new', 'Новые'],
          ['used', 'С пробегом'],
          ['import', 'Импорт'],
        ]
          .map(
            ([key, title]) =>
              `<button data-do="filter:${key}" aria-pressed="${this.filter === key}">${title}</button>`,
          )
          .join('')}</div>
        <select id="order" aria-label="Сортировка"><option value="showroom">Витрина</option><option value="low">Дешевле</option><option value="high">Дороже</option><option value="hp">Мощнее</option></select>
      </div>
      ${saved ? '' : this.insights.budgetTools()}
      <div class="results"><span id="matches" aria-live="polite"></span><span>Цены на ${this.updated}</span></div>
      <div id="grid"></div>
      ${saved ? '' : '<div class="other"><button data-do="evolution">Эволюция моделей</button><a href="assets/REVARO-2026-12-25.pdf" download>Каталог в PDF</a></div>'}`,
      saved ? this.tool('catalog', 'grid', 'Все модели') : this.tool('favorites', 'heart', 'Избранное'),
    );
    this.panel.querySelector('#order').value = this.order;
    this.grid();
    this.panel.scrollTop = this.scroll;
  }
  photo(c, large = false) {
    const src = this.esc(c.retina || c.cover),
      small = this.esc(c.cover);
    const sizes = large
      ? '(max-width:760px) 90vw, 600px'
      : '(max-width:600px) 90vw, (max-width:1020px) 44vw, 420px';
    return `<div class="photo"><img alt="${this.esc(this.name(c))}" loading="lazy" decoding="async" src="${small}" srcset="${small} 800w, ${src} 1600w" sizes="${sizes}" data-fallback="${small}"></div>`;
  }
  quickAction(c) {
    const key = this.exhibit(c.id);
    if (key) return '<button class="openGarage" data-do="showcar:' + key + '">' + icon('garage') + 'Осмотреть</button>';
    return this.samples.has(c.id) && [...this.samples.keys()].every((id) => this.car(id))
      ? '<button class="openSound" data-do="samplePair">' + icon('sound') + 'Сравнить звук</button>'
      : '';
  }
  grid() {
    const saved = this.mode === 'favorites';
    const words = this.query.toLowerCase().trim().split(/\s+/);
    const all = this.cars.filter(
      (c) =>
        (!saved || this.favorites.has(c.id)) &&
        (this.filter === 'all' || c.marketStatus === this.filter) &&
        (!this.budget || this.insights.fits(c)) &&
        words.every((w) => this.prepped.get(c).includes(w)),
    );
    const sorts = {
      showroom: (a, b) => Number(!!this.exhibit(b.id)) - Number(!!this.exhibit(a.id)),
      low: (a, b) => a.priceNum - b.priceNum,
      high: (a, b) => b.priceNum - a.priceNum,
      hp: (a, b) => b.hp - a.hp,
    };
    all.sort(sorts[this.order]);
    const groups = new Map();
    all.forEach((c) => {
      const k = saved ? c.id : c.groupId;
      if (!groups.has(k)) groups.set(k, c);
    });
    this.plurals ??= new Intl.PluralRules('ru');
    const count = (n, one, few, many) => n + ' ' + ({ one, few }[this.plurals.select(n)] || many);
    this.panel.querySelector('#matches').textContent =
      count(new Set(all.map((c) => c.groupId)).size, 'модель', 'модели', 'моделей') + ' · ' +
      count(all.length, 'версия', 'версии', 'версий');
    this.panel.querySelector('#grid').innerHTML = groups.size
      ? [...groups.values()]
          .map(
            (c) =>
              `<div class="card">
        <button class="model" data-do="details:${c.id}">${this.photo(c)}
          <div class="cardText">
            <div class="tag">${this.tag(c)}</div>
            <h3>${this.esc(this.name(c))}</h3>
            <p>${this.esc(c.trim)} · ${this.hp(c)}</p>
            <strong>${this.perMonth && this.budget ? this.insights.monthlyLabel(c) : this.esc(c.priceText)}</strong>
          </div>
        </button>${this.favoriteButton(c.id)}
        ${this.quickAction(c)}
      </div>`,
          )
          .join('')
      : `<div class="empty">${icon(saved ? 'heart' : 'car')}${saved && !this.favorites.size ? 'Здесь появятся сохранённые автомобили.' : 'Нет совпадений. Попробуйте другую модель или год.'}
         <button class="secondary" data-do="${saved && !this.favorites.size ? 'catalog' : 'clear'}">${saved && !this.favorites.size ? 'Открыть каталог' : 'Сбросить фильтры'}</button></div>`;
    this.syncHearts();
  }
  options(c, all = false, except = '') {
    const groups = all ? this.groupById.values() : [this.groupById.get(c.groupId)];
    let html = '';
    for (const group of groups) {
      const rows = group.filter((r) => r.id !== except);
      if (!rows.length) continue;
      if (except) html += '<optgroup label="' + this.esc(rows[0].groupName) + '">';
      for (const r of rows) {
        const name = all && !except ? r.groupName + ' · ' : '';
        const needsPower = !except || group.some((v) => v !== r && v.trim === r.trim);
        const label = name + r.trim + (needsPower ? ' · ' + this.hp(r) : '');
        html += `<option value="${r.id}" ${c.id === r.id ? 'selected' : ''}>${this.esc(label)}</option>`;
      }
      if (except) html += '</optgroup>';
    }
    return html;
  }
  async details(id) {
    const from = this.panel.open ? this.mode : '';
    if (['catalog', 'favorites', 'compare'].includes(from)) {
      this.backTo = from;
      this.scroll = this.panel.scrollTop;
    } else if (!['details', 'gallery', 'calculator', 'evolution', 'preview'].includes(from)) this.backTo = '';
    if (!(await this.load())) return;
    const c = this.car(id);
    if (!c) {
      this.catalog();
      return;
    }
    this.focusId = id;
    this.address('details/' + id);
    const key = this.exhibit(c.id),
      hero = this.garage[key];
    const spec = [
      ['Мощность', hero ? hero.hp+' л.с.' : this.hp(c)],
      ...(hero
        ? [
            ['Крутящий момент', hero.torque + ' Н·м'],
            ['0–100 км/ч' + (hero.gearbox ? ' · ' + hero.gearbox : ''), hero.sprint + ' с'],
          ]
        : []),
      ['Двигатель', this.engineOf(c)],
      ['Привод', c.drive],
      ['Коробка передач', c.kpp],
      ['Кузов', c.bodyType],
    ];
    this.show(
      'details',
      this.esc(this.name(c)),
      `
      <div class="detail">
        <div class="cover">
          ${hero ? '<img alt="' + hero.name + '" src="' + Frames.url(key + '-front', 720) + '" data-fallback="' + this.esc(c.retina) + '">' : this.photo(c, true)}
          ${hero ? '<button class="primary" data-do="showcar:' + key + '">' + icon('garage') + 'Осмотреть в гараже</button>' : '<button class="primary" data-do="album:' + c.id + '">' + icon('photo') + 'Фотографии</button>'}
        </div>
        <div class="spec">
          <div class="tag">${this.tag(c)}</div>
          <select id="version" aria-label="Модификация">${this.options(c)}</select>
          <strong class="price">${this.esc(c.priceText)}</strong>
          <p>Ориентир на ${this.esc(c.date || this.updated)}</p>
          ${hero?.year?'<p>'+this.esc(this.variantNote(c))+'</p>':''}
          <dl>${spec.map(([k, v]) => '<div><dt>' + k + '</dt><dd>' + this.esc(v) + '</dd></div>').join('')}</dl>
          <div class="buttons"><button data-do="match:${c.id}" class="primary">${icon('compare')}Сравнить</button>
            <button class="secondary" data-do="cost:${c.id}">Стоимость владения</button></div>
          <p>${this.esc(c.notes)}</p>
          ${this.insights.more(c)}
        </div>
      </div>`,
      (this.backTo
        ? '<button class="back" data-do="return">' +
          (this.backTo === 'compare' ? 'Сравнение' : this.backTo === 'catalog' ? 'Каталог' : 'Избранное') +
          '</button>'
        : '') +
        this.tool('print:' + c.id, 'photo', 'Сохранить постер') +
        this.favoriteButton(c.id) +
        this.tool('share', 'share', 'Поделиться'),
    );
    this.syncHearts();
  }
  compare() {
    const pair = this.pair.map((id) => this.car(id));
    if (!pair.every(Boolean)) {
      const sample = this.cars.slice(0, 2);
      if (sample.length < 2) {
        this.show('error', 'Сравнение', '<div class="empty">Для сравнения нужны две версии.</div>');
        return;
      }
      this.pair = sample.map((c) => c.id);
      this.compare();
      return;
    }
    this.insights.compareAddress();
    this.returnId = '';
    const both = pair.every((c) => this.exhibit(c.id));
    const showSounds =
      this.pair.every((id) => Fleet.bays.some((key) => this.garage[key].version === id)) &&
      [...this.samples.keys()].every((id) => this.car(id));
    const custom = pair
      .filter((c) => this.samples.has(c.id))
      .map((c) => Fleet.samples[this.samples.get(c.id)].name);
    const signal =
      '<svg aria-hidden="true" viewBox="0 0 24 24" class="listenWave" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path data-wave d="M2 9v6M6 4v16M10 7v10M14 2v20M18 5v14M22 9v6"/></svg>';
    const metrics = [
      ['Мощность', (c) => this.powerOf(c)?this.powerOf(c)+' л.с.':this.hp(c), pair.every((c) => this.powerOf(c)) ? (c) => this.powerOf(c) : null],
      ...(both
        ? [
            [
              'Разгон до 100 км/ч',
              (c) =>
                this.garage[this.exhibit(c.id)].sprint +
                ' с' +
                (this.garage[this.exhibit(c.id)].gearbox
                  ? ' · ' + this.garage[this.exhibit(c.id)].gearbox
                  : ''),
            ],
            [
              'Крутящий момент',
              (c) => this.garage[this.exhibit(c.id)].torque + ' Н·м',
              (c) => this.garage[this.exhibit(c.id)].torque,
            ],
          ]
        : []),
      ['Двигатель', (c) => this.engineOf(c)],
      ['Привод', (c) => c.drive],
      ['Коробка', (c) => c.kpp],
      ...(pair.some((c) => this.years(c)) ? [['Годы', (c) => this.years(c) || '—']] : []),
      ['Рынок', (c) => c.marketLabel],
      ['Цена', (c) => c.priceText],
      ...this.insights.dimensions(pair),
    ];
    this.show(
      'compare',
      'Сравнение',
      `
      <div class="duo">${pair
        .map((c, i) => {
          const id = this.exhibit(c.id) || this.samples.get(c.id),
            running = this.power.current?.id === id;
          return `<div class="choice">
          <button data-do="details:${c.id}" class="carLink">${this.photo(c)}<h3>${this.esc(this.name(c))}</h3></button>
          <select aria-label="Автомобиль ${i + 1}" data-slot="${i}">${this.options(c, true, pair[1 - i].id)}</select>
          ${
            id
              ? `<button class="listen${running ? ' running' : ''}" data-label="Послушать" data-do="motor:${id}" data-motor="${id}" aria-pressed="${running}" title="Запуск и холостой ход">${icon('power')}${signal}<span>${running ? 'Заглушить' : 'Послушать'}</span></button>`
              : '<button class="listen" data-do="details:' +
                c.id +
                '">' +
                icon('info') +
                '<span>Подробнее</span></button>'
          }
        </div>`;
        })
        .join('')}</div>
      ${custom.length ? '<p class="audioNote">' + custom.join(' и ') + ' · выхлоп Fi Exhaust · <a target="_blank" rel="noopener" href="atelier/assets/sounds/CREDITS.txt">Записи</a></p>' : ''}
      ${pair.map(c=>this.variantNote(c)).filter(Boolean).map(note=>'<p class="audioNote">'+this.esc(note)+'</p>').join('')}
      <div class="numbers">${metrics
        .map(([label, read, metric]) => {
          const cells = pair.map(
            (c) =>
              '<div>' +
              this.esc(read(c)) +
              (metric
                ? '<i style="--score:' + (100 * metric(c)) / Math.max(...pair.map(metric)) + '%"></i>'
                : '') +
              '</div>',
          );
          return '<div class="row">' + cells[0] + '<small>' + label + '</small>' + cells[1] + '</div>';
        })
        .join('')}</div>
      ${this.insights.compareCosts(pair)}
      <div class="compareFoot"><span>Цены на ${this.updated}</span><button class="secondary" data-do="${showSounds ? 'samplePair' : 'restore'}">${showSounds ? 'GT-R и Ferrari 458' : 'BMW M5 и 911 GT3'}</button></div>`,
      this.tool('printPair', 'photo', 'Сохранить сравнение') +
        this.tool('share', 'share', 'Скопировать ссылку на сравнение'),
    );
  }
  async poster(kind, id) {
    if (this.creating) return;
    this.creating = true;
    const mode = this.mode;
    try {
      const m = await import('./poster.js?v=20261228.1');
      if (this.mode === mode) m.preview(this, kind, id);
    } catch {
      this.toast('Не удалось открыть сохранение. Попробуйте ещё раз.');
    } finally {
      this.creating = false;
    }
  }
  action(op, key) {
    switch (op) {
      case 'menu':
        this.menu();
        break;
      case 'dismiss':
        if (this.mode === 'preview') this.exitPreview();
        else this.dismiss();
        break;
      case 'catalog':
      case 'favorites':
      case 'evolution':
      case 'calculator':
      case 'compare':
        this.route(op);
        break;
      case 'details':
        this.details(key);
        break;
      case 'save':
        this.heart(key);
        break;
      case 'filter':
        this.filter = key;
        this.panel
          .querySelectorAll('.filters button')
          .forEach((e) => e.setAttribute('aria-pressed', String(e.dataset.do === 'filter:' + key)));
        this.grid();
        break;
      case 'clear':
        this.catalog(this.mode);
        break;
      case 'match':
        if(!this.customPair && this.exhibit(key))this.pair=this.levelPair(Fleet.levelOf(this.exhibit(key)));
        this.pair = [key, this.pair.find((id) => id !== key && this.car(id)) || this.cars.find((c) => c.id !== key)?.id];
        this.customPair = true;
        this.backTo = '';
        this.compare();
        break;
      case 'samplePair':
      case 'restore':
        if (this.power.current) this.power.stop(true);
        this.customPair = true;
        this.pair = op === 'samplePair' ? [...this.samples.keys()] : this.levelPair(0);
        this.compare();
        break;
      case 'showcar':
        this.visit(key);
        break;
      case 'print':
        this.poster('model', key);
        break;
      case 'printPair':
        this.poster('pair');
        break;
      case 'printCalc':
        this.poster('calc');
        break;
      case 'printFormat':
        this.repaint?.(key);
        break;
      case 'exitPreview':
        this.exitPreview();
        break;
      case 'sendCard':
        this.sendCard?.();
        break;
      default:
        this.insights?.action(op, key);
        break;
      case 'fullscreen':
        this.dismiss();
        (document.fullscreenElement
          ? document.exitFullscreen()
          : document.documentElement.requestFullscreen()
        ).catch(() => this.notice('Полный экран недоступен'));
        break;
    }
  }
}
