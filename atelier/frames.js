// The packer supplies only routes and available sizes here. The first request
// can start before styles, the main bundle or the catalogue arrive.
const Frames = (() => {
  const { levels, views, webSizes, avifSizes, compact } = GaragePlan;
  const portrait = matchMedia('(max-aspect-ratio: 11/10)');
  const folder = 'atelier/assets/';
  const pending = new Map();
  const lowData = () =>
    navigator.connection?.saveData || /^(slow-)?2g$/.test(navigator.connection?.effectiveType || '');
  const original = (key) => folder + 'frames/' + key + '.jpg';
  // A logical hall may have multiple physical levels. The original hashes
  // #hall, #hall-open and #hall-closer still address the first one.
  function hallKey(v, floor) {
    return levels[floor][0] + v.slice(4);
  }
  function hallFile(v, floor, lit) {
    return v === 'hall-open' ? levels[floor][2] : hallKey(v,floor) + (lit ? '' : '-off');
  }
  function parseHall(section) {
    const [name, ...tail] = section.replace(/^tour(\d*)$/, 'hall$1').split('-');
    const floor = levels.findIndex(([id]) => id === name);
    const v = ['closer', 'open'].includes(tail.join('-')) ? 'hall-' + tail[0] : 'hall';
    return { floor: Math.max(floor, 0), view: floor < 0 ? 'hall' : v };
  }
  function width(key, w = innerWidth, h = innerHeight) {
    const k = key.replace(/-off$/, '');
    const max = k.endsWith('-closer') ? 1.035
      : k.startsWith('hall') ? 1.27
      : k.endsWith('-open') || /^(r35|f458)-(rear|trunk|engine)$/.test(k) ? 1.14
      : k.endsWith('-rear') || k.endsWith('trunk') ? 1.47
      : k.endsWith('light') ? 2 : 1.36;
    return Math.min(w * max, Math.max(w, (h * 16) / 9));
  }
  // Prefer one efficient display file. WebP and the original JPEG are
  // independent fallbacks, including on old devices without AVIF.
  const ceiling = key => compact.includes(key) ? 1600 : 3840;
  function sizeFor(key, display, zoom = 1) {
    const density = lowData() ? 1 : devicePixelRatio || 1;
    return Math.min(ceiling(key), display * density * zoom);
  }
  function screen(key, size, ext) {
    return folder + 'screen/' + size + '/' + key + '.' + ext;
  }
  function url(key, display = width(key), zoom = 1) {
    const px = sizeFor(key, display, zoom);
    const size = webSizes.find(w => w + 1 >= px);
    return size ? screen(key, size, 'webp') : original(key);
  }
  function source(key, display = width(key), zoom = 1) {
    const px = sizeFor(key, display, zoom);
    return screen(key, avifSizes.find(w => w + 1 >= px), 'avif');
  }
  async function decode(src, priority) {
    const img = new Image();
    img.decoding = 'async';
    img.alt = '';
    img.draggable = false;
    img.fetchPriority = priority;
    img.src = src;
    await img.decode();
    return img;
  }
  async function get(key, options = {}) {
    const src = options.src || source(key, options.display, options.zoom);
    const priority = options.priority || 'high';
    let job = pending.get(src);
    if (!job) {
      job = decode(src, priority);
      pending.set(src,job);
    }
    try {
      const img = await job;
      if (img && !img.isConnected) return img;
      if (img) return await decode(src, priority);
    } catch {
      // A damaged or unsupported display format must not hide a car.
    } finally {
      if (pending.get(src) === job) pending.delete(src);
    }
    const fallback = url(key,options.display,options.zoom);
    if(fallback!==original(key)){
      try { return await decode(fallback, priority); } catch {}
    }
    return decode(original(key),priority);
  }
  function warm(key, priority = 'low') {
    const src = source(key);
    if ((priority === 'low' && lowData()) || pending.has(src)) return;
    if (pending.size >= 3) pending.delete(pending.keys().next().value);
    const promise = decode(src, priority).catch(() => null);
    pending.set(src, promise);
    setTimeout(() => {
      if (pending.get(src) === promise) pending.delete(src);
    }, 10000);
  }
  function sharpen(plate, display) {
    const current = plate.querySelector('img');
    const key = plate.dataset.file;
    if (!current || !key || current.naturalWidth >= ceiling(key)) return;
    const src = source(key, display);
    if (sizeFor(key,display) <= current.naturalWidth + 1 || plate.dataset.pending === src) return;
    plate.dataset.pending = src;
    get(key, { src, display })
      .then((img) => {
        if (!plate.isConnected || plate.dataset.pending !== src || img.naturalWidth <= current.naturalWidth)
          return;
        current.replaceWith(img);
      })
      .catch(() => {})
      .finally(() => {
        if (plate.dataset.pending === src) delete plate.dataset.pending;
      });
  }
  function keysFor(car, v, lit, floor = 0) {
    const off = lit ? '' : '-off';
    if (!car) {
      if (portrait.matches)
        return levels[floor][1].map(
          (id) =>
            id + '-' + (v === 'hall-open' ? 'door' : v === 'hall-closer' ? 'light' + off : 'front' + off),
        );
      return hallFile(v, floor, lit);
    }
    const key = ['cabin', 'panorama'].includes(v) ? 'int' : v;
    return car + '-' + key + (['front', 'light'].includes(v) ? off : '');
  }
  const [page, fields] = location.hash.slice(1).split('?');
  const [section, view] = page.split('/');
  const query = new URLSearchParams(fields || location.search);
  const lit = query.get('lamps') !== 'off';
  const classic = ['calc', 'battle', 'car'].some((key) => query.has(key));
  const hall = parseHall(classic ? 'hall' : section);
  const direct = !classic && Object.hasOwn(views,section) && views[section].includes(view || 'front');
  const keys = direct
    ? keysFor(section, view || 'front', lit)
    : keysFor(null, hall.view, lit, hall.floor);
  for (const key of [keys].flat()) warm(key, 'high');
  return { get, warm, sharpen, url, source, width, keysFor, original, portrait, lowData, folder, hallKey, hallFile, parseHall };
})();
