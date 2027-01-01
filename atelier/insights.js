// The catalogue is requested only when the visitor opens it. These calculations
// use the dated records of REVARO, not online quotations.
const ru = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });
const money = (n) => (Number.isFinite(n) ? ru.format(n) + ' ₽' : '—');
const pct = (n) => Number(n).toLocaleString('ru-RU', { maximumFractionDigits: 2 }) + '%';
const choose = (params, key, min, max, base) => {
  const raw = params.get(key);
  const n = Number(raw);
  return raw !== null && raw !== '' && Number.isFinite(n) && n >= min && n <= max ? n : base;
};
const hasCosts = (c) =>
  !c.ownership?.unavailable &&
  ['serviceYear', 'consumption', 'fuelPrice', 'taxYear', 'osago', 'kaskoPct'].every((k) =>
    Number.isFinite(c.ownership?.[k]),
  );
const channels = [
  [/^bmw-m5-f90/, 'f90', 'BMW M5 F90'],
  [/^porsche-911-991/, '991', 'Porsche 911 серии 991'],
  [/^porsche-911-(992|gt3-rs)/, '992', 'Porsche 911 серии 992'],
  [/^ferrari-458$/, '458', 'Ferrari 458 Italia · Fi Exhaust'],
  [/^ferrari-812$/, '812', 'Ferrari 812 Superfast'],
  [/^amg-e63$/, 'e63', 'Mercedes-Benz E63 AMG'],
  [/^amg-c63$/, 'c63', 'Mercedes-Benz C63 AMG Black Series'],
  [/^audi-rs7$/, 'rs7', 'Audi RS 7'],
  [/^audi-rs4$/, 'rs4', 'Audi RS 4 · Milltek'],
  [/^nissan-gtr/, 'gtr', 'Nissan GT-R · Fi Exhaust'],
];
const engineClip = (c) => channels.find(([pattern]) => pattern.test(c.id));
// Measurements and their individual sources carried forward from plus.js
const vesta = 'https://static.lada.ru/files/brochures/models_pdf/2025/Vesta-brochures.pdf#page=35';
const specs = [
  [
    /^lada-vesta-ng-sportline$/,
    4426,
    1774,
    1478,
    'https://storage.yandexcloud.net/cars-main/ftp/746/sportivnye/310020d1-61b4-4574-b836-60c27faa1552.pdf#page=8',
  ],
  [
    /^lada-vesta-ng-sport$/,
    4426,
    1774,
    1478,
    'https://www.drom.ru/catalog/lada/vesta_sport/specs/dimensions/',
  ],
  [
    /^lada-vesta-dorest-sedan$/,
    4410,
    1764,
    1497,
    'https://static.lada.ru/files/manuals/lada_vesta_re_28_02_2019.pdf#page=136',
  ],
  [
    /^lada-vesta-dorest-sw$/,
    4410,
    1764,
    1508,
    'https://static.lada.ru/files/manuals/lada_vesta_re_28_02_2019.pdf#page=136',
  ],
  [
    /^lada-vesta-dorest-cross$/,
    4424,
    1785,
    1526,
    'https://static.lada.ru/files/manuals/lada_vesta_re_28_02_2019.pdf#page=136',
  ],
  [
    /^lada-vesta-dorest-sw-cross$/,
    4424,
    1785,
    1537,
    'https://static.lada.ru/files/manuals/lada_vesta_re_28_02_2019.pdf#page=136',
  ],
  [
    /^lada-vesta-dorest-sport$/,
    4420,
    1774,
    1478,
    'https://www.drom.ru/catalog/lada/vesta_sport/specs/dimensions/',
  ],
  [
    /^bmw-m5-f90-lci-cs$/,
    5001,
    1903,
    1468,
    'https://www.press.bmwgroup.com/poland/article/attachment/T0324978PL/470974#page=1',
  ],
  [
    /^bmw-m5-f90-pre-comp$/,
    4966,
    1903,
    1469,
    'https://www.press.bmwgroup.com/global/article/attachment/T0280678EN/412670#page=1',
  ],
  [
    /^bmw-m5-f10-.*$/,
    4910,
    1891,
    1456,
    'https://www.press.bmwgroup.com/global/article/attachment/T0122682EN/178942#page=1',
  ],
  [
    /^porsche-911-992-2-gts$/,
    4553,
    1852,
    1296,
    'https://newsroom.porsche.com/dam/jcr%3Aedc58e9d-b613-49a7-ab54-000fc797f228/pag-911-carrera-gts-en.pdf.PDF#page=4',
  ],
  [
    /^porsche-911-992-2-gt3$/,
    4570,
    1852,
    1279,
    'https://pnr-prd2-pub2.newsroom.porsche.com/dam/jcr%3Aca1882c7-1588-4a2e-995c-fe19ef1281fc/pag-911-gt3-pdk-en.pdf#page=3',
  ],
  [
    /^porsche-911-992-2-turbo-s$/,
    4551,
    1900,
    1305,
    'https://newsroom.porsche.com/dam/jcr%3Ab04b80fa-7e7a-42ed-b6c3-8f7e06ae167d/Vehicle%20information%20911%20Turbo%20S%20S-GO%204313.pdf#page=11',
  ],
  [
    /^porsche-911-gt3-rs-.*$/,
    4572,
    1900,
    1322,
    'https://www.porsche.com/germany/models/911/911-gt3-rs/911-gt3-rs/',
  ],
  [/^porsche-911-992-1-carrera$/, 4519, 1852, 1298, 'https://www.drom.ru/catalog/porsche/911/456584/'],
  [/^porsche-911-992-1-turbo-s$/, 4535, 1900, 1300, 'https://www.drom.ru/catalog/porsche/911/284153/'],
  [/^porsche-911-992-1-gt3$/, 4573, 1852, 1279, 'https://www.drom.ru/catalog/porsche/911/319834/'],
  [/^porsche-911-991-2-carrera-s$/, 4499, 1808, 1296, 'https://www.drom.ru/catalog/porsche/911/169394/'],
  [/^porsche-911-991-2-turbo-s$/, 4507, 1880, 1297, 'https://www.drom.ru/catalog/porsche/911/169390/'],
  [/^porsche-911-991-2-gt3$/, 4562, 1852, 1271, 'https://www.drom.ru/catalog/porsche/911/181625/'],
  [
    /^changan-cs75-iv-import$/,
    4770,
    1910,
    1705,
    'https://changanauto.ru/storage/model/booklet/changan/2025/%D0%9B%D0%B8%D1%81%D1%82%D0%BE%D0%B2%D0%BA%D0%B0%20CS75Plus%20IV%202025.pdf#page=1',
  ],
  [
    /^changan-cs75-plus-pred.*$/,
    4710,
    1865,
    1710,
    'https://changanauto.ru/storage/model/booklet/changan/2025/%D0%9B%D0%B8%D1%81%D1%82%D0%BE%D0%B2%D0%BA%D0%B0_CS75PLUS%202025-%D1%81%D0%B6%D0%B0%D1%82%D1%8B%D0%B9.pdf#page=1',
  ],
  [
    /^changan-cs75-iii-20t$/,
    4710,
    1865,
    1710,
    'https://changanauto.ru/storage/model/booklet/changan/2025/%D0%9B%D0%B8%D1%81%D1%82%D0%BE%D0%B2%D0%BA%D0%B0%20CS75Plus%20III%202025.pdf#page=1',
  ],
  [/^changan-cs75-i-dorest$/, 4640, 1850, 1705, 'https://www.drom.ru/catalog/changan/cs75/specs/dimensions/'],
  [/^changan-cs75-ii-fl$/, 4640, 1850, 1705, 'https://www.drom.ru/catalog/changan/cs75/specs/dimensions/'],
  [
    /^jetour-shanhai-t2-2wd$/,
    4785,
    2006,
    1875,
    'https://www.eautoexport.com/cars/jetour-shanhai-t2-2025-exuy830a1ced6ac5',
  ],
  [
    /^jetour-shanhai-t2-4wd$/,
    4785,
    2006,
    1880,
    'https://auto.ru/catalog/cars/jetour/shanhai_t2/24020922/24020926/specifications/24020926_24037230_24037228/',
  ],
  [
    /^volga-k50-new-.*$/,
    4770,
    1895,
    1689,
    'https://auto.ru/catalog/cars/volga/k50/25156607/25156611/specifications/25156611_25156616_25156612/',
  ],
  [/^skoda-karoq-kitay-.*$/, 4432, 1841, 1614, 'https://www.drom.ru/catalog/skoda/karoq/specs/dimensions/'],
  [
    /^skoda-karoq-eu-sportline$/,
    4384,
    1841,
    1612,
    'https://cdn.skoda-storyboard.com/2025/06/TD-Karoq-en_3b99ca62.pdf',
  ],
  [/^skoda-karoq-dorest-.*$/, 4382, 1841, 1603, 'https://www.drom.ru/catalog/skoda/karoq/specs/dimensions/'],
  [
    /^lada-niva-bronto-tehno-.*$/,
    3675,
    1770,
    1765,
    'https://auto.ru/catalog/cars/vaz/niva_legend/25081229/25158420/specifications/25158420_25158423_25158421/',
  ],
  [
    /^lada-niva-bronto-(luxe|prestige|dorest)$/,
    3680,
    1740,
    1690,
    'https://www.drom.ru/catalog/lada/niva_bronto/specs/dimensions/',
  ],
  [/^li-l6-ultra$/, 4935, 1960, 1735, 'https://www.drom.ru/catalog/li/l6/568799/'],

  [
    /^bmw-m5-g90/,
    5096,
    1970,
    1510,
    'https://www.bmw.co.uk/en/compare-bmw-models.html/5/G90/M5XS/A/content.q',
  ],
  [
    /^bmw-m5-f90-lci-comp$/,
    4983,
    1903,
    1469,
    'https://www.press.bmwgroup.com/france/article/attachment/T0309495FR/452671',
  ],
  [
    /^bmw-m5-f90-pre-base/,
    4966,
    1903,
    1473,
    'https://www.press.bmwgroup.com/global/article/attachment/T0295532EN/430426',
  ],
  [
    /^bmw-m5-g99/,
    5096,
    1970,
    1516,
    'https://www.bmw.co.uk/en/all-models/m-models/m5-series/m5-series-touring-2024-g99.html',
  ],
  [
    /^porsche-911-992-2-carrera$/,
    4542,
    1852,
    1302,
    'https://www.porsche.com/uk/models/911/carrera-models/911-carrera/',
  ],
  [/^lada-vesta-ng-sedan$/, 4440, 1764, 1496, vesta],
  [/^lada-vesta-ng-sw$/, 4440, 1764, 1500, vesta],
  [/^lada-vesta-ng-(sw-)?cross$/, 4445, 1785, 1522, vesta],
  [/^lada-azimut-/, 4416, 1838, 1607, 'https://cardir.ru/lada/azimut/gabarity/'],
  [/^jetour-t2-/, 4785, 2006, 1880, 'https://jetour-ru.com/models/t2'],
  [/^volga-k50-(?!new)/, 4770, 1895, 1689, 'https://volga.auto/models/volga-k50/'],
  [
    /^skoda-karoq-eu-15tsi/,
    4390,
    1841,
    1603,
    'https://cdn.skoda-storyboard.com/2025/06/TD-Karoq-en_3b99ca62.pdf',
  ],
  [
    /^changan-cs75-plus-new/,
    4770,
    1910,
    1705,
    'https://changanauto.ru/storage/model/booklet/changan/2025/Листовка%20CS75Plus%20IV%202025.pdf',
  ],
];
const dim = (c) => specs.find(([pattern]) => pattern.test(c.id));
export function cost(c, s) {
  const { price, mode, down, years, rate, km, kasko, tax } = s;
  const debt = mode === 'credit' ? price - Math.round((price * down) / 100) : 0;
  const months = years * 12,
    m = rate / 1200;
  const payment = m ? (debt * m) / -Math.expm1(-months * Math.log1p(m)) : debt / months;
  const interest = m ? Math.max(0, payment * months - debt) : 0;
  const known = hasCosts(c),
    own = c.ownership;
  const yearly = known
    ? [
        (km / 100) * own.consumption * own.fuelPrice,
        own.serviceYear,
        own.taxYear * (tax ? 3 : 1),
        own.osago,
        kasko ? Math.round((price * own.kaskoPct) / 100) : 0,
      ]
    : [];
  const operating = known ? yearly.reduce((a, b) => a + b, 0) / 12 : null;
  // Cost of the first three years excludes principal to avoid counting the car
  // twice. Sum the actual interest on the remaining balance month by month.
  let balance = debt,
    interest36 = 0;
  for (let i = 0; i < Math.min(36, months); i++) {
    interest36 += balance * m;
    balance = Math.max(0, balance * (1 + m) - payment);
  }
  const dep = { new: 0.24, import: 0.2, used: 0.14 }[c.marketStatus] || 0;
  const three = known ? price * dep + 36 * operating + interest36 : null;
  return {
    known,
    debt,
    interest,
    payment,
    yearly,
    operating,
    monthly: known ? operating + payment : null,
    three,
    dep,
    interest36,
  };
}
const row = (k, v) => '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>';
const options = ['Топливо', 'Обслуживание', 'Транспортный налог', 'ОСАГО', 'КАСКО'];
const packet = (s, defaults) => {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(s)) {
    if (defaults && defaults[k] === v) continue;
    params.set(k, typeof v === 'boolean' ? Number(v) : v);
  }
  return params.size ? '?' + params : '';
};
export class Insights {
  compareState = { km: 15000, kasko: false, period: 1 };
  constructor(lib, data) {
    this.lib = lib;
    this.panel = lib.panel;
    this.data = data;
    this.baseRate = data.marketDefaults?.avgCreditRate ?? 20;
    this.budgetMap = new Map();
    for (const c of data.cars) {
      if (hasCosts(c))
        this.budgetMap.set(
          c.id,
          cost(c, { price: c.priceNum, km: 15000, mode: 'credit', rate: this.baseRate, years: 5, down: 20 })
            .monthly,
        );
    }
    // Only pairs with two distinct, aligned studio photos belong to the slider.
    this.generations = new Map();
    for (const group of data.groups || []) {
      const seen = new Set(),
        poses = [];
      for (const gen of group.generations) {
        const c = gen.variants.find((v) => /-(before|after)\.webp$/.test(v.retina)) || gen.variants[0];
        if (!c || seen.has(c.retina)) continue;
        seen.add(c.retina);
        poses.push(c);
      }
      if (poses.length > 1) this.generations.set(group.groupId || poses[0].groupId, poses);
    }
  }
  $(sel) {
    return this.panel.querySelector(sel);
  }
  label(id) {
    return this.lib.esc(this.lib.name(this.lib.car(id)));
  }
  get back() {
    return this.lib.returnId ? '<button class="back" data-do="return">К модели</button>' : '';
  }
  fits(c) {
    const l = this.lib;
    const value = l.perMonth ? this.budgetMap.get(c.id) : c.priceNum;
    return Number.isFinite(value) && Math.round(value) <= Number(l.budget);
  }
  monthlyLabel(c) {
    return money(this.budgetMap.get(c.id)) + ' / мес.';
  }
  budgetTools() {
    const l = this.lib;
    return `<details class="budget" ${l.budget ? 'open' : ''}>
      <summary>Подбор по бюджету</summary>
      <div class="budgetInner">
        <div class="filters plans"><button data-do="plan:total" aria-pressed="${!l.perMonth}">Цена авто</button>
        <button data-do="plan:month" aria-pressed="${l.perMonth}">В месяц</button></div>
        <label class="priceInput">До <input inputmode="numeric" id="budget" value="${l.budget}" placeholder="Без лимита" maxlength="9" aria-label="Бюджет в рублях"> ₽</label>
        <button data-do="resetBudget">Сбросить</button>
      </div>
      <p class="note" id="budgetHint" ${l.perMonth ? '' : 'hidden'}>Взнос 20%, срок 5 лет, ставка ${pct(this.baseRate)}, пробег 15 000 км в год. Учтены базовые расходы без КАСКО. Версии с неполной оценкой исключены при заданном лимите.</p>
    </details>`;
  }
  dimensions(pair) {
    const records = pair.map(dim);
    if (!records.every(Boolean)) return [];
    return ['Длина', 'Ширина', 'Высота'].map((name, i) => [name, (c) => ru.format(dim(c)[i + 1]) + ' мм']);
  }
  more(c) {
    const l = this.lib,
      d = dim(c),
      clip = engineClip(c);
    return `<div class="discovery">
    ${this.generations.has(c.groupId) ? '<button data-do="evo:' + c.groupId + '">' + icon('layers') + 'Эволюция модели</button>' : ''}
    ${l.exhibit(c.id) ? '<button data-do="album:' + c.id + '">' + icon('photo') + 'Фотографии</button>' : ''}
    ${
      clip
        ? `<details class="record"><summary>Звук двигателя</summary><p>Архивная запись · ${clip[2]}. Исполнение автомобиля может отличаться.</p>
    ${l.samples.has(c.id) && [...l.samples.keys()].every((id) => l.car(id)) ? '<button data-do="samplePair">' + icon('compare') + 'Сравнить звук GT-R и Ferrari 458</button>' : ''}
    <audio controls preload="none" src="assets/audio/${clip[1]}.ogg"></audio>
    <a class="source" href="assets/audio/CREDITS.txt" target="_blank" rel="noopener">Авторы и лицензии</a></details>`
        : ''
    }
    ${
      d
        ? `<details><summary>Габариты</summary><p>Длина, ширина без зеркал и высота</p>
      <strong>${d.slice(1, 4).join(' × ')} мм</strong><p><a class="source" href="${l.esc(d[4])}" rel="noopener" target="_blank">Источник размеров</a></p></details>`
        : ''
    }
    <details class="prices"><summary>История цен</summary><div id="quotes">Загружаем цены…</div></details>
    </div>`;
  }
  async history(c) {
    const el = this.$('#quotes');
    if (!el || !c) return;
    if (!window.RevaroHistory) {
      await new Promise((resolve) => {
        const tag = document.createElement('script');
        tag.src = 'data/history.js?v=20261225';
        tag.onload = tag.onerror = resolve;
        document.head.append(tag);
      });
    }
    if (!el.isConnected) return;
    if (!window.RevaroHistory) {
      el.textContent = 'Не удалось загрузить историю. Откройте раздел ещё раз.';
      return;
    }
    const prices = {
      ...window.RevaroHistory[c.id],
      [c.date]: [c.priceNum, c.priceText, c.trim, c.marketLabel, c.discount, c.altPriceLabel],
    };
    const rank = (d) => d.split('.').reverse().join('');
    const list = Object.entries(prices).sort(([a], [b]) => rank(b).localeCompare(rank(a)));
    const changed = new Set(list.map(([, v]) => JSON.stringify(v.slice(2)))).size > 1;
    const l = this.lib;
    el.innerHTML =
      list.map(([date, v]) => row(date, l.esc(v[1]))).join('') +
      (changed ? '<p>Условия или комплектация менялись. Цены не всегда сопоставимы.</p>' : '') +
      (c.source?.startsWith('https://')
        ? `<a class="source" href="${l.esc(c.source)}" rel="noopener noreferrer" target="_blank">Источник последней цены</a>`
        : '');
  }
  stopClip() {
    const audio = this.$('.record audio');
    if (audio && !audio.paused) audio.pause();
  }
  readCompare(q) {
    if (q.has('km')) this.compareState.km = choose(q, 'km', 0, 100000, 15000);
    if (q.has('kasko')) this.compareState.kasko = q.get('kasko') === '1';
    if ([1, 12, 36].includes(+q.get('period'))) this.compareState.period = +q.get('period');
  }
  compareAddress() {
    this.lib.address(
      'compare/' +
        this.lib.pair.join('/') +
        packet(this.compareState, { km: 15000, kasko: false, period: 1 }),
    );
  }
  compareCosts(pair) {
    if (!pair.every(hasCosts))
      return '<p class="note footnote">Для одной из выбранных версий не хватает данных, чтобы сопоставить расходы.</p>';
    const s = this.compareState;
    const expanded = s.period !== 1 || s.kasko || s.km !== 15000;
    return `<details class="ownership" ${expanded ? 'open' : ''}><summary>Сравнить расходы на содержание</summary>
      <div class="costControls">
      <select aria-label="Период оценки" id="period">${[
        [1, 'За месяц'],
        [12, 'За год'],
        [36, 'За три года'],
      ]
        .map(
          ([n, t]) =>
            '<option value="' + n + '" ' + (n === s.period ? 'selected' : '') + '>' + t + '</option>',
        )
        .join('')}</select>
      ${this.range('compareKm', 'Пробег в год', s.km, 0, 100000, 1000, ru.format(s.km) + ' км')}
      <label class="check"><input type="checkbox" id="compareKasko" ${s.kasko ? 'checked' : ''}>КАСКО</label>
      </div>
      <div id="operating" class="numbers">${this.costTable(pair)}</div>
      <p class="note">Без покупки, кредита и потери стоимости. Расчёт по базе на ${this.lib.updated}.</p>
      </details>`;
  }
  costTable(pair) {
    const s = this.compareState;
    const values = pair.map((c) =>
      cost(c, { ...s, price: c.priceNum, mode: 'cash', years: 5, rate: this.baseRate }),
    );
    const ids = s.kasko ? [0, 1, 2, 3, 4] : [0, 1, 2, 3];
    return [...ids, 5]
      .map((i) => {
        const amounts = values.map((v) => money(s.period * (i === 5 ? v.operating : v.yearly[i] / 12)));
        return `<div class="row"><div>${amounts[0]}</div><small>${i === 5 ? 'Итого' : options[i]}</small><div>${amounts[1]}</div></div>`;
      })
      .join('');
  }
  range(id, title, value, min, max, step, label) {
    return `<label class="slider"><span>${title}<output id="${id}Text">${label}</output></span><input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}" aria-label="${title}"></label>`;
  }
  calculator(id, params = new URLSearchParams(), restore = false) {
    const l = this.lib;
    const c = l.car(id) || l.car(this.current?.id) || l.car(l.garage[Fleet.bays[0]].version) || l.cars[0];
    const previous = this.settings;
    const same = this.current === c;
    this.current = c;
    if (!restore || !previous) {
      let km = 15000;
      try {
        const item = localStorage.getItem('revaro_annual_km');
        if (item && +item >= 0 && +item <= 100000) km = +item;
      } catch {}
      this.settings = {
        mode: params.get('mode') === 'cash' ? 'cash' : 'credit',
        price: Math.round(choose(params, 'price', 1, 999999999, c.priceNum)),
        down: choose(params, 'down', 0, 100, 30),
        rate: choose(params, 'rate', 0, 100, this.baseRate),
        years: Math.round(choose(params, 'years', 1, 10, 5)),
        km: Math.round(choose(params, 'km', 0, 100000, km)),
        kasko: params.get('kasko') === '1',
        tax: params.get('tax') === '1',
      };
    } else if (!same) {
      this.settings = { ...previous, price: c.priceNum, tax: false };
    }
    const s = this.settings,
      known = hasCosts(c);
    const hero = l.exhibit(c.id);
    const picture = hero ? Frames.url(hero + '-front', 520) : c.retina || c.cover;
    l.show(
      'calculator',
      'Стоимость владения',
      `<div id="estimator">
      <section class="calcCard">
        <div class="calcPic"><img src="${l.esc(picture)}" alt="${l.esc(l.name(c))}" data-fallback="${l.esc(c.cover)}" /></div>
        <div class="calcTotal">
        <span id="sumName"></span><strong id="sumAmount" aria-live="polite"></strong>
        <div id="breakdown"></div></div>
      </section>
      <section class="calcFields">
        <select id="calcVersion" aria-label="Автомобиль и модификация">${l.options(c, true)}</select>
        ${l.garage[hero]?.year?'<p class="audioNote">'+l.esc(l.variantNote(c))+'</p>':''}
        <div class="filters plans"><button data-do="finance:credit">В кредит</button><button data-do="finance:cash">За наличные</button></div>
        <label class="priceInput">Цена покупки <input type="text" inputmode="numeric" id="purchase" maxlength="12" value="${ru.format(s.price)}"> ₽</label>
        <div id="loanFields">
          ${this.range('down', 'Первый взнос', s.down, 0, 100, 1, '')}
          ${this.range('years', 'Срок', s.years, 1, 10, 1, '')}
          ${this.range('rate', 'Ставка в год', s.rate, 0, Math.max(40, Math.ceil(s.rate)), 0.1, '')}
        </div>
        ${
          known
            ? `<div class="operating">
          ${this.range('km', 'Пробег в год', s.km, 0, 100000, 500, '')}
          <div class="checkRow"><label class="check"><input type="checkbox" id="kasko" ${s.kasko ? 'checked' : ''}>КАСКО</label>
          <label class="check"><input type="checkbox" id="tax" ${s.tax ? 'checked' : ''}>Налог ×3</label></div>
        </div>`
            : ''
        }
        <details class="calcInfo"><summary>Из чего складывается сумма</summary>
          <div id="expenseDetail"></div>
          <p>Оценка по базе REVARO на ${l.updated}. Цены, страхование и налог зависят от региона и конкретной машины. Базовый налог указан для Москвы. Множитель ×3 применяется только при вашем выборе.</p>
          <p>Платёж по кредиту рассчитан равными частями по аннуитетной формуле. Комиссии и дополнительные продукты банка не включены.</p>
        </details>
        <div class="buttons"><button class="primary" data-do="printCalc">${icon('photo')}Сохранить</button>
        <button class="secondary" data-do="share">${icon('share')}Ссылка</button></div>
      </section>
    </div>`,
      this.back,
    );
    this.$('.sheetHead').insertAdjacentHTML('beforeend', '<output id="compactSum" hidden></output>');
    this.compact = new IntersectionObserver(
      ([entry]) => {
        if (!entry.target.isConnected) return;
        const el = this.$('#compactSum');
        if (el) el.hidden = entry.isIntersecting || entry.boundingClientRect.top > entry.rootBounds?.top;
      },
      { root: this.panel, rootMargin: '-' + Math.ceil(this.$('.sheetHead').offsetHeight) + 'px 0px 0px' },
    );
    this.compact.observe(this.$('#sumAmount'));
    this.$('#purchase').addEventListener('focus', (e) => {
      e.target.value = String(s.price);
      e.target.select();
    });
    this.$('#purchase').addEventListener('blur', (e) => {
      e.target.value = ru.format(s.price);
    });
    this.recalculate();
  }
  recalculate() {
    const s = this.settings,
      c = this.current,
      l = this.lib;
    const v = (this.quote = cost(c, s));
    const credit = s.mode === 'credit',
      known = v.known;
    const heading = known
      ? credit
        ? 'Кредит и содержание в месяц'
        : 'Содержание в месяц'
      : credit
        ? 'Платёж по кредиту в месяц'
        : 'Цена покупки';
    const total = known ? v.monthly : credit ? v.payment : s.price;
    this.total = { heading, total };
    this.$('#sumName').textContent = heading;
    this.$('#sumAmount').textContent = money(total);
    this.$('#compactSum').textContent = money(total) + (known || credit ? ' / мес.' : '');
    this.$('#loanFields').hidden = !credit;
    for (const el of this.panel.querySelectorAll('[data-do^="finance:"]'))
      el.setAttribute('aria-pressed', el.dataset.do === 'finance:' + s.mode);
    this.$('#downText').textContent = money(s.price - v.debt) + ' · ' + pct(s.down);
    this.$('#rateText').textContent = pct(s.rate);
    this.$('#yearsText').textContent = s.years + ' ' + (s.years === 1 ? 'год' : s.years < 5 ? 'года' : 'лет');
    if (known) this.$('#kmText').textContent = ru.format(s.km) + ' км';
    const share = known && total ? (100 * v.payment) / total : 0;
    this.$('#breakdown').innerHTML = `
      ${credit && known ? `<div class="burden"><i style="width:${share}%"></i></div>` : ''}
      <dl>
        ${credit ? row('Кредит в месяц', money(v.payment)) : ''}
        ${known && credit ? row('Содержание в месяц', money(v.operating)) : ''}
        ${known && !credit ? row('Содержание за год', money(v.operating * 12)) : ''}
        ${credit ? row('Проценты за весь срок', money(v.interest)) : ''}
      </dl>
      ${known ? '' : '<p class="note">Нет полной оценки содержания. Топливо, налоги, страховка и обслуживание в сумму не входят.</p>'}
      <p class="note">Ориентир на ${l.updated}</p>`;
    this.$('#expenseDetail').innerHTML = `
      <dl>${credit ? row('Сумма кредита', money(v.debt)) : ''}
      ${known ? v.yearly.map((x, i) => (i === 4 && !s.kasko ? '' : row(options[i] + ' за год', money(x)))).join('') : ''}</dl>
      ${
        known
          ? `<p>${l.esc(c.ownership.fuelType)} · ${c.ownership.fuelPrice.toLocaleString('ru-RU')} ₽/л · ${c.ownership.consumption.toLocaleString('ru-RU')} л/100 км</p>
        <p>За три года · <strong>${money(v.three)}</strong>${s.km ? ' · ' + money(v.three / (s.km * 3)) + '/км' : ''}. Включены содержание, проценты за первые три года и условная потеря стоимости ${pct(v.dep)}.</p>`
          : ''
      }`;
    l.address('calculator/' + c.id + packet(s));
  }
  gallery(id, n = 0) {
    const l = this.lib,
      c = l.car(id);
    if (!c) {
      l.catalog();
      return;
    }
    const hero = l.exhibit(id);
    const photos = hero
      ? ['front', 'rear', 'int', 'open', 'light', this.lib.garage[hero].rearAction, 'door',...(Fleet.has(hero,'hood')?['hood']:[])].map((x) =>
          Frames.url(hero + '-' + x, Math.min(innerWidth, 1380)),
        )
      : [c.retina || c.cover];
    const slides = (this.photos = [...new Set([...photos, ...(c.images || [])].filter(Boolean))]);
    this.albumCar = c;
    l.show(
      'gallery',
      l.esc(l.name(c)),
      `
      <div class="album" id="album"><div class="albumFrame"></div>
        <div class="albumFoot">
          <span id="position"></span>
          <div class="thumbs">${slides.map((src, i) => '<button data-do="slide:' + i + '" aria-label="Кадр ' + (i + 1) + '"><i></i></button>').join('')}</div>

          <button data-do="print:${c.id}" aria-label="Постер автомобиля">${icon('photo')}Постер</button>
        </div>
      </div>`,
      (this.back || '<button class="back" data-do="details:' + id + '">К модели</button>') +
        l.tool('share', 'share', 'Скопировать ссылку'),
    );
    const album = this.$('#album');
    let swipe;
    album.onpointerdown = (e) => {
      if (e.isPrimary && !e.target.closest('button')) {
        swipe = e.clientX;
        album.setPointerCapture(e.pointerId);
      }
    };
    album.onpointerup = (e) => {
      if (swipe === undefined) return;
      const dx = e.clientX - swipe;
      swipe = undefined;
      if (Math.abs(dx) > 40) this.slide(this.frame + (dx < 0 ? 1 : -1));
    };
    album.onpointercancel = () => {
      swipe = undefined;
    };
    this.slide(Number.isInteger(n) ? n : 0);
  }
  slide(i) {
    const l = this.lib,
      c = this.albumCar;
    if (l.mode !== 'gallery') return;
    const n = this.photos.length;
    this.frame = ((i % n) + n) % n;
    l.address('gallery/' + c.id + '/' + this.frame);
    this.$('.albumFrame').innerHTML =
      `<img decoding="async" draggable="false" alt="${this.label(c.id)} · ${this.frame + 1}" src="${l.esc(this.photos[this.frame])}" data-fallback="${l.esc(c.cover)}">`;
    this.$('#position').textContent = this.frame + 1 + ' / ' + n;
    this.panel
      .querySelectorAll('.thumbs button')
      .forEach((el, j) => el.setAttribute('aria-pressed', j === this.frame));
  }
  evolution(id) {
    const l = this.lib;
    if (!this.generations.size) {
      l.catalog();
      return;
    }
    const key = this.generations.has(id)
      ? id
      : this.generations.has('bmw-m5')
        ? 'bmw-m5'
        : this.generations.keys().next().value;
    const list = this.generations.get(key);
    const pair = key === 'porsche-911' ? [list.at(-1), list[0]] : [list[1], list[0]];
    this.eras = pair;
    l.address('evolution/' + key);
    l.show(
      'evolution',
      'Эволюция',
      `<div id="historyViewer">
      <div class="evoHead"><select aria-label="Выберите модель" id="family">
        ${Array.from(this.generations, ([k, variants]) => '<option value="' + k + '" ' + (key === k ? 'selected' : '') + '>' + l.esc(variants[0].groupName) + '</option>').join('')}
        </select><span>Передвиньте разделитель</span></div>
      <div class="morph" style="--split:50%">
        ${pair.map((c) => '<div class="era"><img alt="' + l.esc(c.genShort) + '" src="' + l.esc(c.retina) + '" data-fallback="' + l.esc(c.cover) + '"></div>').join('')}
        <i class="divider" aria-hidden="true"><i></i></i>
        <input aria-label="Сопоставить кузова" id="split" type="range" min="0" max="100" value="50">
      </div>
      <div class="evoFoot">${pair.map((c) => '<button data-do="details:' + c.id + '"><small>' + l.esc(c.genShort) + '</small><b>' + l.esc(c.trim) + '</b><span>' + l.hp(c) + '</span></button>').join('')}
      <button class="primary" data-do="evoCompare">${icon('compare')}Сравнить</button></div>
    </div>`,
      this.back + l.tool('share', 'share', 'Поделиться'),
    );
  }
  input(el) {
    const l = this.lib;
    if (el.id === 'budget') {
      el.value = el.value.replace(/\D/g, '').slice(0, 9);
      l.budget = el.value;
      l.grid();
      return true;
    }
    if (el.id === 'split') {
      this.$('.morph').style.setProperty('--split', el.value + '%');
      return true;
    }
    if (el.id === 'compareKm' || el.id === 'compareKasko') {
      this.compareState.km = +this.$('#compareKm').value;
      this.compareState.kasko = this.$('#compareKasko').checked;
      this.paintCompare();
      return true;
    }
    if (l.mode !== 'calculator' || !el.id) return false;
    const field = el.id === 'purchase' ? 'price' : el.id;
    if (!Object.hasOwn(this.settings, field)) return false;
    if (field === 'price') {
      el.value = el.value.replace(/\D/g, '').slice(0, 9);
      if (!Number(el.value)) return true;
    }
    this.settings[field] = el.type === 'checkbox' ? el.checked : Number(el.value);
    this.recalculate();
    return true;
  }
  paintCompare() {
    this.$('#compareKmText').textContent = ru.format(this.compareState.km) + ' км';
    this.$('#operating').innerHTML = this.costTable(this.lib.pair.map((id) => this.lib.car(id)));
    this.compareAddress();
  }
  change(el) {
    switch (el.id) {
      case 'period':
        this.compareState.period = +el.value;
        this.paintCompare();
        return true;
      case 'family':
        this.evolution(el.value);
        return true;
      case 'calcVersion':
        this.calculator(el.value, undefined, true);
        return true;
      case 'km':
      case 'compareKm':
        try {
          localStorage.setItem('revaro_annual_km', el.value);
        } catch {}
        return true;
    }
    return false;
  }
  action(op, key) {
    const l = this.lib;
    switch (op) {
      case 'plan':
        if (l.perMonth !== (key === 'month')) {
          l.perMonth = key === 'month';
          l.budget = '';
          this.$('#budget').value = '';
        }
        this.$('#budgetHint').hidden = !l.perMonth;
        for (const el of this.panel.querySelectorAll('.plans button'))
          el.setAttribute('aria-pressed', el.dataset.do === 'plan:' + key);
        l.grid();
        break;
      case 'resetBudget':
        l.budget = '';
        this.$('#budget').value = '';
        l.grid();
        break;
      case 'finance':
        this.settings.mode = key;
        this.recalculate();
        break;
      case 'cost':
        l.returnId = key;
        this.calculator(key);
        break;
      case 'album':
        l.returnId = key;
        this.gallery(key);
        break;
      case 'slide':
        this.slide(+key);
        break;
      case 'evo':
        l.returnId = l.focusId;
        this.evolution(key);
        break;
      case 'evoCompare':
        l.pair = this.eras.map((c) => c.id);
        l.backTo = '';
        l.compare();
        break;
    }
  }
}
