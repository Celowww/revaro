// Exports are composed in the browser, never uploaded. The full image is
// fetched only after a visitor chooses to save that angle.
const gold = '#ffda92',
  paper = '#fbfaf8',
  dim = '#bdc0c5',
  black = '#0c0d0f';
const rub = (n) => Math.round(n).toLocaleString('ru-RU') + ' ₽';
const join = (...items) => items.filter(Boolean).join('   ·   ');
async function load(src) {
  const image = new Image();
  image.decoding = 'async';
  image.src = src;
  await image.decode();
  return image;
}
function make(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d', { alpha: false });
  if (!g) throw Error('Canvas');
  g.fillStyle = black;
  g.fillRect(0, 0, w, h);
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  return g;
}
function text(g, str, x, y, max, size, color = paper, weight = 500, face = 'Inter', align = 'left') {
  g.save();
  g.textAlign = align;
  g.fillStyle = color;
  g.font = weight + ' ' + size + 'px ' + face + ',sans-serif';
  let width = g.measureText(str).width;
  if (width > max) g.font = weight + ' ' + Math.floor((size * max) / width) + 'px ' + face + ',sans-serif';
  g.fillText(str, x, y, max);
  g.restore();
}
function brand(g, x, y) {
  g.save();
  g.translate(x, y);
  g.fillStyle = gold;
  const path = document.querySelector('#bar .brand path').getAttribute('d');
  g.fill(new Path2D(path));
  text(g, 'REVARO', 101, 36, 255, 37, paper, 790, 'Unbounded');
  g.restore();
}
function rule(g, x, y, w) {
  g.fillStyle = '#ffffff3d';
  g.fillRect(x, y, w, 1.5);
}
function glow(g, x, y, rx, ry, col, alpha) {
  g.save();
  g.translate(x, y);
  g.scale(rx, ry);
  const grad = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  grad.addColorStop(0, col + 'ed');
  grad.addColorStop(0.24, col + '50');
  grad.addColorStop(1, col + '00');
  g.globalAlpha = alpha;
  g.fillStyle = grad;
  g.fillRect(-1, -1, 2, 2);
  g.restore();
}
function light(g, key, x, y, w, h, night, mist) {
  g.save();
  g.translate(x, y);
  g.scale(w / 960, h / 540);
  g.beginPath();
  g.rect(0, 0, 960, 540);
  g.clip();
  if (night) {
    g.fillStyle = '#03132880';
    g.fillRect(0, 0, 960, 540);
    g.globalCompositeOperation = 'color';
    const steel = g.createLinearGradient(0, 0, 0, 540);
    steel.addColorStop(0, '#2c568988');
    steel.addColorStop(0.55, '#2634444a');
    steel.addColorStop(1, '#36577974');
    g.fillStyle = steel;
    g.fillRect(0, 0, 960, 540);
  }
  g.globalCompositeOperation = 'screen';
  if (mist) g.drawImage(mist.canvas, mist.x, mist.y, mist.w, 270);
  for (const [cx, cy, r] of Fleet.lamps[key] || []) {
    glow(g, cx, cy, r * 2.7, r * 2.7, '#c5eaff', night ? 0.88 : 0.2);
    if (night) {
      glow(g, cx, cy, r * 4, r * 0.086, '#bbdfff', 0.72);
      glow(g, cx, Math.min(cy + 175, 535), r * 3, r * 1.6, '#a4d5ff', 0.26);
    }
  }
  for (const [cx, cy, r] of Fleet.tails[key] || []) {
    glow(g, cx, cy, r * 0.9, r * 0.21, '#ff280c', night ? 0.94 : 0.25);
    if (night) glow(g, cx, cy + 180, r * 0.92, r * 0.35, '#f72107', 0.25);
  }
  g.restore();
}
function vignette(g, x, y, w, h) {
  const fade = g.createLinearGradient(0, y, 0, y + h);
  for (const [offset, color] of [
    [0, black],
    [0.09, black + 'b0'],
    [0.27, black + '00'],
    [0.75, black + '00'],
    [0.91, black + 'a0'],
    [1, black],
  ])
    fade.addColorStop(offset, color);
  g.fillStyle = fade;
  g.fillRect(x, y, w, h);
}
function fit(g, img, x, y, w, h, fill = true) {
  const scale = (fill ? Math.max : Math.min)(w / img.width, h / img.height);
  const iw = img.width * scale,
    ih = img.height * scale;
  const box = [x + (w - iw) / 2, y + (h - ih) / 2, iw, ih];
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.drawImage(img, ...box);
  g.restore();
  return box;
}
function frame(g, im, x, y, w, h, key, night, mist) {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  const bounds = fit(g, im, x, y, w, h);
  if (key) light(g, key, ...bounds, night, mist);
  g.restore();
}
async function photograph(lib) {
  if (lib.panorama.active) {
    lib.panorama.draw();
    const src = lib.panorama.canvas;
    const g = make(src.width, src.height);
    g.drawImage(src, 0, 0);
    if (lib.state.night) {
      g.fillStyle = '#03152c5e';
      g.fillRect(0, 0, src.width, src.height);
    }
    return g.canvas;
  }
  const key = lib.state.car
    ? lib.studio.active.querySelector('.plate').dataset.file
    : Frames.hallFile(lib.state.view,lib.state.floor,lib.state.lights);
  const img = await load(Frames.original(key));
  const g = make(img.naturalWidth, img.naturalHeight);
  frame(g, img, 0, 0, g.canvas.width, g.canvas.height, key, lib.state.night, lib.studio.exhaust);
  return g.canvas;
}
async function carPicture(lib, c) {
  const key = lib.exhibit(c.id);
  if (key) {
    try {
      return await load(Frames.url(key + '-front', 1440 / Math.max(1, devicePixelRatio)));
    } catch {}
  }
  return load(c.retina || c.cover).catch(() => load(c.cover));
}
function metrics(g, items, y) {
  const w = 952 / items.length;
  rule(g, 64, y - 98, 952);
  items.forEach(([label, value], i) => {
    const x = 64 + w * (i + 0.5);
    text(g, value, x, y, w - 18, 49, paper, 480, 'Unbounded', 'center');
    text(g, label, x, y + 58, w - 15, 28, dim, 480, 'Inter', 'center');
    if (i > 0) {
      g.fillStyle = '#ffffff35';
      g.fillRect(64 + w * i, y - 48, 1.5, 102);
    }
  });
}
function footer(g, title) {
  rule(g, 64, 1745, 952);
  text(g, title, 64, 1820, 625, 27, dim, 450);
  text(g, '@revarocars', 1016, 1820, 305, 32, gold, 610, 'Inter', 'right');
}
async function portrait(lib, kind, id) {
  const g = make(1080, 1920);
  const fromStage = kind === 'scene';
  const car = fromStage ? lib.garage[lib.state.car] : null;
  const c = kind === 'calc' ? lib.insights.current : lib.car(id);
  const name = fromStage ? car?.name || 'REVARO Cars' : lib.name(c);
  const hero = car || lib.garage[lib.exhibit(id)];
  brand(g, 64, 93);
  text(
    g,
    fromStage ? 'ГАРАЖ' : kind === 'calc' ? 'ВЛАДЕНИЕ' : 'КАТАЛОГ',
    1016,
    126,
    460,
    26,
    dim,
    620,
    'Inter',
    'right',
  );
  if (fromStage && !car) {
    const pose =
      lib.state.view === 'hall-open' ? 'door' : lib.state.view === 'hall-closer' ? 'light' : 'front';
    for (const [i, key] of Fleet.levels[lib.state.floor].bays.entries()) {
      const spec = lib.garage[key];
      const f = key + '-' + pose + (lib.state.lights || pose === 'door' ? '' : '-off');
      const im = await load(Frames.url(f, 1780 / devicePixelRatio));
      const y = 250 + i * 735;
      frame(g, im, 0, y, 1080, 720, f, lib.state.night);
      vignette(g, 0, y, 1080, 720);
      text(g, spec.name, 64, y + 30, 936, 55, paper, 540, 'Unbounded');
      text(g, join(spec.series, spec.hp + ' л.с.'), 64, y + 82, 936, 28, gold);
    }
    footer(g, 'Паркинг  '+ Fleet.levels[lib.state.floor].label);
    return g.canvas;
  }
  const img = fromStage ? await photograph(lib) : await carPicture(lib, c);
  const caption = fromStage ? join(car.series, car.type) : join(c.genShort, c.bodyType);
  text(g, caption, 64, 304, 955, 33, gold, 520);
  text(g, name, 60, 424, 956, 91, paper, 500, 'Unbounded');
  const rect = fromStage && lib.panorama.active ? [0, 482, 1080, 820] : [0, 492, 1080, 770];
  const wide = img.width / img.height > 1.3;
  const fitNative = wide && !fromStage;
  if (fitNative) {
    const h = (1080 * img.height) / img.width;
    const y = 875 - h / 2;
    g.drawImage(img, 0, y, 1080, h);
    vignette(g, 0, y, 1080, h);
  } else {
    const whole = ['open','door'].includes(lib.state.view) && !lib.panorama.active;
    if (whole) {
      g.drawImage(img, 0, 570, 1080, 607.5);
      vignette(g, 0, 570, 1080, 608);
    } else {
      fit(g, img, ...rect);
      vignette(g, ...rect);
    }
  }
  if (kind === 'calc') {
    const { total, settings: s } = lib.insights;
    text(g, total.heading, 64, 1302, 946, 34, dim);
    text(g, rub(total.total), 61, 1415, 946, 82, gold, 510, 'Unbounded');
    const line =
      s.mode === 'credit'
        ? join(
            'Взнос ' + s.down + '%',
            s.years * 12 + ' мес.',
            String(s.rate).replace('.', ',') + '% годовых',
          )
        : 'Покупка за наличные';
    text(g, line, 64, 1540, 946, 37, paper);
    text(
      g,
      lib.insights.quote.known
        ? join(
            s.km.toLocaleString('ru-RU') + ' км в год',
            s.kasko ? 'С КАСКО' : 'Без КАСКО',
            s.tax ? 'Налог ×3' : '',
          )
        : 'Без учёта расходов на содержание',
      64,
      1606,
      946,
      33,
      dim,
    );
    text(g, 'Цена покупки   ' + rub(s.price), 64, 1672, 946, 33, dim);
  } else if (hero) {
    metrics(
      g,
      [
        ['л.с.', hero.hp],
        ['Н·м', hero.torque],
        ['0–100 км/ч', hero.sprint + ' с'],
      ],
      1470,
    );
    const shot = {
      front: 'Вид спереди',
      door: 'Открытая дверь',
      open: 'У входа в салон',
      rear: 'Вид сзади',
      light: 'Оптика',
      engine: 'Моторный отсек',
      trunk: 'Багажник',
      hood: 'Под капотом',
      cabin: 'Место водителя',
      panorama: 'Салон 360°',
    };
    text(g, fromStage ? shot[lib.state.view] : c.priceText, 540, 1666, 935, 37, gold, 520, 'Inter', 'center');
  } else {
    text(g, c.trim, 64, 1300, 952, 45, paper, 490, 'Unbounded');
    text(g, c.engine, 64, 1384, 952, 36, dim);
    text(g, join(c.drive, c.kpp), 64, 1455, 952, 36, dim);
    text(g, c.priceText, 64, 1630, 952, 56, gold, 520, 'Unbounded');
  }
  footer(g, fromStage ? (lib.state.night ? 'Ночной свет' : 'Паркинг  '+ Fleet.levels[lib.state.floor].label) : 'Ориентир на ' + lib.updated);
  return g.canvas;
}
async function comparison(lib) {
  const g = make(1080, 1920);
  brand(g, 64, 93);
  text(g, 'СРАВНЕНИЕ', 1016, 126, 420, 26, dim, 620, 'Inter', 'right');
  for (const [i, id] of lib.pair.entries()) {
    const c = lib.car(id),
      im = await carPicture(lib, c),
      y = 270 + i * 764;
    const h = (1080 * im.height) / im.width;
    g.drawImage(im, 0, y + 280 - h / 2, 1080, h);
    vignette(g, 0, y + 280 - h / 2, 1080, h);
    text(g, lib.name(c), 64, y + 37, 936, 57, paper, 510, 'Unbounded');
    text(g, join(lib.garage[lib.exhibit(c.id)]?.year ? lib.garage[lib.exhibit(c.id)].series : c.trim, lib.powerOf(c)?lib.powerOf(c)+' л.с.':lib.hp(c)), 64, y + 98, 936, 30, gold, 550);
    text(g, c.priceText, 64, y + 590, 952, 38, paper, 500, 'Unbounded');
    text(g, join(c.drive, c.kpp), 64, y + 650, 952, 28, dim);
  }
  footer(g, 'Цены на ' + lib.updated);
  return g.canvas;
}
async function landscape(lib) {
  const g = make(1920, 1080),
    c = lib.insights.current,
    { total, settings: s } = lib.insights;
  const img = await carPicture(lib, c);
  fit(g, img, 0, 0, 1920, 1080);
  const fade = g.createLinearGradient(0, 0, 0, 1080);
  for (const [t, col] of [
    [0, black + 'fa'],
    [0.35, black + '10'],
    [0.6, black + '00'],
    [0.85, black + 'e5'],
    [1, black],
  ])
    fade.addColorStop(t, col);
  g.fillStyle = fade;
  g.fillRect(0, 0, 1920, 1080);
  brand(g, 80, 74);
  text(g, lib.name(c), 1840, 115, 1280, 52, paper, 480, 'Unbounded', 'right');
  text(g, c.trim, 1840, 175, 1450, 33, paper, 550, 'Inter', 'right');
  text(g, total.heading, 80, 864, 870, 32, paper);
  text(g, rub(total.total), 76, 982, 870, 85, gold, 530, 'Unbounded');
  const line =
    s.mode === 'credit'
      ? join('Взнос ' + s.down + '%', s.years * 12 + ' мес.', String(s.rate).replace('.', ',') + '% годовых')
      : 'Покупка за наличные';
  text(g, line, 1840, 887, 760, 36, paper, 500, 'Inter', 'right');
  text(
    g,
    join('Цена ' + rub(s.price), 'Оценка на ' + lib.updated),
    1840,
    976,
    810,
    31,
    dim,
    460,
    'Inter',
    'right',
  );
  return g.canvas;
}
export function preview(lib, kind, id) {
  const last = lib.mode;
  const calc = kind === 'calc';
  const variants =
    kind === 'scene'
      ? [
          ['frame', 'Кадр'],
          ['poster', 'Постер'],
        ]
      : calc
        ? [
            ['poster', '9:16'],
            ['wide', '16:9'],
          ]
        : [];
  const card = kind === 'model' ? lib.car(id) : null;
  if (kind === 'model' && !card) return;
  lib.show(
    'preview',
    kind === 'scene' ? 'Фоторежим' : 'Постер',
    `
    <div class="artBoard">
      <figure><img id="proof" hidden alt="Предпросмотр изображения"><div id="waitForArt" role="status">Готовим кадр…</div></figure>
      <aside>
        <div class="artMeta"><strong>${lib.esc(card ? lib.name(card) : kind === 'pair' ? 'Сравнение' : calc ? lib.name(lib.insights.current) : lib.garage[lib.state.car]?.name || 'REVARO Cars')}</strong><span id="specs"></span></div>
        ${variants.length ? `<div class="filters plans">${variants.map(([f, v]) => '<button data-do="printFormat:' + f + '">' + v + '</button>').join('')}</div>` : ''}
        <a class="primary" id="download" aria-disabled="true">Сохранить</a>
        <button id="nativeShare" class="secondary" data-do="sendCard" hidden>Поделиться</button>
      </aside>
    </div>`,
  );
  const el = (sel) => lib.panel.querySelector(sel);
  let blobUrl,
    file,
    generation = 0;
  const release = () => {
    if (blobUrl) URL.revokeObjectURL(blobUrl);
    blobUrl = null;
    file = null;
  };
  lib.clearPreview = () => {
    generation++;
    release();
    lib.repaint = null;
    lib.sendCard = null;
    lib.clearPreview = null;
  };
  lib.exitPreview = () => {
    lib.clearPreview?.();
    if (last === 'calculator') lib.insights.calculator(lib.insights.current.id, undefined, true);
    else if (last === 'details') lib.details(id);
    else if (last === 'gallery') lib.insights.gallery(id, lib.insights.frame);
    else if (last === 'compare') lib.compare();
    else lib.dismiss();
  };
  lib.sendCard = async () => {
    if (!file || !navigator.share) return;
    try {
      await navigator.share({ files: [file], title: 'REVARO Cars' });
    } catch (e) {
      if (e.name !== 'AbortError') lib.toast('Сохраните файл, чтобы отправить его.');
    }
  };
  lib.repaint = async (format) => {
    const ref = ++generation;
    release();
    const image = el('#proof'),
      wait = el('#waitForArt'),
      save = el('#download'),
      send = el('#nativeShare');
    image.hidden = true;
    send.hidden = true;
    wait.hidden = false;
    save.setAttribute('aria-disabled', 'true');
    save.removeAttribute('href');
    wait.textContent = 'Готовим кадр…';
    el('#specs').textContent = '';
    for (const btn of lib.panel.querySelectorAll('.plans button'))
      btn.setAttribute('aria-pressed', btn.dataset.do === 'printFormat:' + format);
    try {
      await document.fonts.ready;
      const canvas =
        format === 'frame'
          ? await photograph(lib)
          : format === 'wide'
            ? await landscape(lib)
            : kind === 'pair'
              ? await comparison(lib)
              : await portrait(lib, kind, id);
      if (ref !== generation) return;
      const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.97));
      if (ref !== generation) return;
      if (!blob) throw Error('JPEG');
      const name = 'REVARO-' + (id || lib.state.car || kind) + '-' + format + '.jpg';
      file = new File([blob], name, { type: 'image/jpeg' });
      blobUrl = URL.createObjectURL(blob);
      image.src = blobUrl;
      await image.decode();
      if (ref !== generation) return;
      image.hidden = false;
      wait.hidden = true;
      el('#specs').textContent = 'JPG · ' + canvas.width + ' × ' + canvas.height;
      save.href = blobUrl;
      save.download = name;
      save.setAttribute('aria-disabled', 'false');
      if (navigator.canShare?.({ files: [file] })) send.hidden = false;
      canvas.width = 1;
    } catch {
      if (ref !== generation) return;
      wait.innerHTML =
        '<span>Кадр не загрузился</span><button class="secondary" data-do="printFormat:' +
        format +
        '">Повторить</button>';
    }
  };
  lib.repaint(variants[0]?.[0] || 'poster');
}
