/* The showroom reads the existing REVARO catalogue only when requested.
   No duplicate price table, analytics, credentials or background sync. */
class Collection {
  favorites = new Set();
  storageKey = 'revaro.atelier.favorites.1';
  mode = '';
  filter = 'all';
  query = '';
  order = 'showroom';
  scroll = 0;
  constructor(context) {
    Object.assign(this, context);
    this.pair = Object.values(this.garage).map((c) => c.version);
    try {
      const data = JSON.parse(localStorage.getItem(this.storageKey));
      if (Array.isArray(data)) this.favorites = new Set(data.filter((v) => typeof v === 'string'));
    } catch {}
    this.panel.addEventListener('input', (e) => {
      const el = e.target;
      if (el.matches('[data-volume]')) this.setVolume(el.value / 100, Number(el.value) === 0);
      if (el.id === 'search') {
        this.query = el.value;
        this.grid();
      }
    });
    this.panel.addEventListener('change', (e) => {
      const el = e.target;
      if (el.id === 'order') {
        this.order = el.value;
        this.grid();
      }
      if (el.id === 'version') this.details(el.value);
      if (el.dataset.slot !== undefined) {
        if (this.power.current) this.power.stop();
        this.pair[+el.dataset.slot] = el.value;
        this.compare();
        this.panel.querySelector('[data-slot="' + el.dataset.slot + '"]').focus({ preventScroll: true });
      }
    });
    this.panel.addEventListener(
      'load',
      (e) => {
        const img = e.target;
        if (img.matches('.photo > img, .cover > img')) this.smoothThumbnail(img);
      },
      true,
    );
    this.panel.addEventListener(
      'error',
      (e) => {
        const img = e.target;
        if (img.tagName !== 'IMG') return;
        if (img.dataset.fallback) {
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
    return this.cars?.find((c) => c.id === id);
  }
  exhibit(id) {
    return Object.keys(this.garage).find((k) => this.garage[k].version === id);
  }
  name(c) {
    return this.garage[this.exhibit(c.id)]?.name || c.groupName;
  }
  show(mode, title, html, extra = '') {
    const p = this.panel;
    this.mode = mode;
    p.className = mode;
    p.innerHTML = `<article class="sheet"><div class="sheetHead">
      <h2 id="panelTitle">${title}</h2><div class="sheetTools">${extra}${this.tool('dismiss', 'close', 'Закрыть')}</div>
      </div>${html}</article><div id="feedback" role="status"></div>`;
    if (!p.open) p.showModal();
    p.scrollTop = 0;
    document.body.classList.add('overlay');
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
    this.backTo = '';
    this.mode = '';
    this.close();
    this.address(this.link());
  }
  menu() {
    const full = document.fullscreenElement;
    const commands = [
      ['home', 'garage', 'Гараж'],
      ['catalog', 'grid', 'Каталог'],
      ['compare', 'compare', 'Сравнение'],
      ['favorites', 'heart', 'Избранное'],
      ['tour', 'play', 'Автотур'],
      ['photo', 'photo', 'Скрыть интерфейс'],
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
      <p>Выберите машину в гараже. Точки на кузове открывают двери и отсеки. Нажмите на название автомобиля, чтобы посмотреть характеристики.</p>
      <p>На клавиатуре A и D меняют ракурс, W открывает салон, S возвращает в гараж. E запускает и останавливает двигатель, N меняет освещение, L переключает фары, F скрывает интерфейс.</p>
      <p>В режиме 360° поворачивайте камеру мышью или пальцем. Двойное нажатие возвращает вид к рулю.</p>
      <p>Визуализация и звук художественные. Для запуска использованы фрагменты BMW M5 F90 и Porsche 991 с дополнительными звуковыми эффектами.</p>
      <a target="_blank" rel="noopener" href="assets/sounds/CREDITS.txt">Авторы записей и лицензии</a></details>
      <div class="other"><a href="../index.html">База REVARO</a><a href="https://t.me/revarocars" rel="noopener" target="_blank">Telegram</a></div>`,
    );
  }
  async load() {
    if (this.cars) return true;
    if (!this.loading) {
      this.loading = new Promise((resolve) => {
        const script = document.createElement('script');
        script.src = '../data/cars.js?v=20261225';
        script.onload = () => resolve(window.REVARO_DATA);
        script.onerror = () => resolve(null);
        document.head.append(script);
      });
    }
    this.show('pending', 'Каталог', '<div class="empty">Загружаем автомобили…</div>');
    const data = await this.loading;
    if (!this.panel.open || this.mode !== 'pending') return false;
    if (!Array.isArray(data?.cars) || !data.cars.length) {
      this.loading = null;
      this.show(
        'error',
        'Каталог',
        `<div class="empty">${data ? 'В каталоге пока нет автомобилей.' : 'Каталог не загрузился.'}
        <button class="primary" data-do="catalog">Попробовать снова</button><button data-do="home">В гараж</button></div>`,
      );
      return false;
    }
    this.cars = data.cars;
    this.updated = this.esc(data.updated);
    this.favorites = new Set([...this.favorites].filter((id) => this.car(id)));
    return true;
  }
  async route(mode, a, b) {
    this.backTo = '';
    if (!(await this.load())) return;
    if (mode === 'compare') {
      if (this.car(a) && this.car(b) && a !== b) this.pair = [a, b];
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
        <select id="order" aria-label="Сортировка"><option value="showroom">По умолчанию</option><option value="low">Сначала дешевле</option><option value="high">Сначала дороже</option><option value="hp">По мощности</option></select>
      </div>
      <div class="results"><span id="matches" aria-live="polite"></span><span>Цены на ${this.updated}</span></div>
      <div id="grid"></div>`,
      saved ? this.tool('catalog', 'grid', 'Все модели') : this.tool('favorites', 'heart', 'Избранное'),
    );
    this.panel.querySelector('#order').value = this.order;
    this.grid();
    this.panel.scrollTop = this.scroll;
  }
  photo(c) {
    return `<div class="photo"><img alt="${this.esc(this.name(c))}" loading="lazy" decoding="async" src="../${this.esc(c.retina || c.cover)}" data-fallback="../${this.esc(c.cover)}"></div>`;
  }
  grid() {
    const saved = this.mode === 'favorites';
    const words = this.query.toLowerCase().trim().split(/\s+/);
    const all = this.cars.filter(
      (c) =>
        (!saved || this.favorites.has(c.id)) &&
        (this.filter === 'all' || c.marketStatus === this.filter) &&
        words.every((w) =>
          [c.model, c.groupName, c.genLabel, c.trim, c.yearTokens, c.bodyType, c.engine, c.kpp, c.drive]
            .join(' ')
            .toLowerCase()
            .includes(w),
        ),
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
    this.panel.querySelector('#matches').textContent =
      'Моделей · ' + new Set(all.map((c) => c.groupId)).size + '     Версий · ' + all.length;
    this.panel.querySelector('#grid').innerHTML = groups.size
      ? [...groups.values()]
          .map(
            (c) =>
              `<div class="card">
        <button class="model" data-do="details:${c.id}">${this.photo(c)}
          <div class="cardText">
            <div class="tag">${this.esc(c.marketLabel)} <em></em> ${this.esc(c.years)}</div>
            <h3>${this.esc(this.name(c))}</h3>
            <p>${this.esc(c.trim)} · ${c.hp} л.с.</p>
            <strong>${this.esc(c.priceText)}</strong>
          </div>
        </button>${this.favoriteButton(c.id)}
        ${this.exhibit(c.id) ? '<button class="openGarage" data-do="showcar:' + this.exhibit(c.id) + '">' + icon('garage') + 'Осмотреть</button>' : ''}
      </div>`,
          )
          .join('')
      : `<div class="empty">${icon(saved ? 'heart' : 'car')}${saved && !this.favorites.size ? 'Здесь появятся сохранённые автомобили.' : 'Нет совпадений. Попробуйте другую модель или год.'}
         <button class="secondary" data-do="${saved && !this.favorites.size ? 'catalog' : 'clear'}">${saved && !this.favorites.size ? 'Открыть каталог' : 'Сбросить фильтры'}</button></div>`;
    this.syncHearts();
  }
  options(c, all = false, except = '') {
    const rows = this.cars.filter((r) => (all || r.groupId === c.groupId) && r.id !== except);
    return rows
      .map(
        (r) =>
          `<option value="${r.id}" ${c.id === r.id ? 'selected' : ''}>${this.esc((all ? r.groupName + ' · ' : '') + r.trim + ' · ' + r.hp + ' л.с.')}</option>`,
      )
      .join('');
  }
  async details(id) {
    const from = this.panel.open ? this.mode : '';
    if (['catalog', 'favorites', 'compare'].includes(from)) {
      this.backTo = from;
      this.scroll = this.panel.scrollTop;
    } else if (from !== 'details') this.backTo = '';
    if (!(await this.load())) return;
    const c = this.car(id);
    if (!c) {
      this.catalog();
      return;
    }
    this.address('details/' + id);
    const key = this.exhibit(c.id),
      hero = this.garage[key];
    const spec = [
      ['Мощность', c.hp + ' л.с.'],
      ...(hero
        ? [
            ['Крутящий момент', hero.torque + ' Н·м'],
            ['0–100 км/ч' + (key === 'gt3' ? ' · PDK' : ''), hero.sprint + ' с'],
          ]
        : []),
      ['Двигатель', c.engine],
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
          ${hero ? '<img alt="' + hero.name + '" src="assets/frames/' + key + '-front.jpg">' : this.photo(c)}
          ${hero ? '<button class="primary" data-do="showcar:' + key + '">' + icon('garage') + 'Осмотреть в гараже</button>' : ''}
        </div>
        <div class="spec">
          <div class="tag">${this.esc(c.marketLabel)} <em></em> ${this.esc(c.years)}</div>
          <select id="version" aria-label="Модификация">${this.options(c)}</select>
          <strong class="price">${this.esc(c.priceText)}</strong>
          <p>Ориентир на ${this.esc(c.date || this.updated)}</p>
          <dl>${spec.map(([k, v]) => '<div><dt>' + k + '</dt><dd>' + this.esc(v) + '</dd></div>').join('')}</dl>
          <div class="buttons"><button data-do="match:${c.id}" class="primary">${icon('compare')}Сравнить</button>
            <a class="secondary" href="../index.html?calc=${c.id}" target="_blank" rel="noopener">Стоимость владения</a></div>
          <p>${this.esc(c.notes)}</p>
          <a class="textLink" href="../cars/${c.groupId}.html" target="_blank" rel="noopener">Страница модели</a>
        </div>
      </div>`,
      (this.backTo
        ? '<button class="back" data-do="return">' +
          (this.backTo === 'compare' ? 'Сравнение' : this.backTo === 'catalog' ? 'Каталог' : 'Избранное') +
          '</button>'
        : '') +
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
    this.address('compare/' + this.pair.join('/'));
    const both = pair.every((c) => this.exhibit(c.id));
    const metrics = [
      ['Мощность', (c) => c.hp + ' л.с.', (c) => c.hp],
      ...(both
        ? [
            [
              'Разгон до 100 км/ч',
              (c) =>
                this.garage[this.exhibit(c.id)].sprint +
                ' с' +
                (this.exhibit(c.id) === 'gt3' ? ' · PDK' : ''),
            ],
            [
              'Крутящий момент',
              (c) => this.garage[this.exhibit(c.id)].torque + ' Н·м',
              (c) => this.garage[this.exhibit(c.id)].torque,
            ],
          ]
        : []),
      ['Двигатель', (c) => c.engine],
      ['Привод', (c) => c.drive],
      ['Коробка', (c) => c.kpp],
      ['Годы', (c) => c.years],
      ['Рынок', (c) => c.marketLabel],
      ['Цена', (c) => c.priceText],
    ];
    this.show(
      'compare',
      'Сравнение',
      `
      <div class="duo">${pair
        .map((c, i) => {
          const id = this.exhibit(c.id),
            running = this.power.current?.id === id;
          return `<div class="choice">
          <button data-do="details:${c.id}" class="carLink">${this.photo(c)}<h3>${this.esc(this.name(c))}</h3></button>
          <select aria-label="Автомобиль ${i + 1}" data-slot="${i}">${this.options(c, true, pair[1 - i].id)}</select>
          ${
            id
              ? `<button class="listen${running ? ' running' : ''}" data-label="Послушать" data-do="motor:${id}" data-motor="${id}" aria-pressed="${running}">${icon('power')}<span>${running ? 'Заглушить' : 'Послушать'}</span></button>`
              : '<button class="listen" data-do="details:' +
                c.id +
                '">' +
                icon('info') +
                '<span>Подробнее</span></button>'
          }
        </div>`;
        })
        .join('')}</div>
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
      <div class="compareFoot"><span>Цены на ${this.updated}</span><button class="secondary" data-do="restore">BMW M5 и 911 GT3</button></div>`,
      this.tool('share', 'share', 'Скопировать ссылку на сравнение'),
    );
  }
  action(op, key) {
    switch (op) {
      case 'menu':
        this.menu();
        break;
      case 'dismiss':
        this.dismiss();
        break;
      case 'catalog':
      case 'favorites':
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
        this.pair = [key, this.pair.find((id) => id !== key) || this.cars.find((c) => c.id !== key).id];
        this.backTo = '';
        this.compare();
        break;
      case 'restore':
        this.pair = Object.values(this.garage).map((c) => c.version);
        this.compare();
        break;
      case 'showcar':
        this.visit(key);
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
