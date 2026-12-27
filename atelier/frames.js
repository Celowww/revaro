// Pick a native resolution for the photographed plane, including the hidden crop.
// All public URLs are relative to the single, canonical document at /revaro/.
const Frames = (() => {
  const portrait = matchMedia('(max-aspect-ratio: 11/10)');
  const folder = 'atelier/assets/';
  const sizes = [1280, 1600, 1920, 2560, 3200];
  const pending = new Map();
  const lowData = () =>
    navigator.connection?.saveData || /^(slow-)?2g$/.test(navigator.connection?.effectiveType || '');
  const original = (key) => folder + 'frames/' + key + '.jpg';
  function width(key, w = innerWidth, h = innerHeight) {
    const k = key.replace(/-off$/, '');
    const max =
      k === 'hall-closer'
        ? 1.035
        : k.startsWith('hall')
          ? 1.27
          : k.endsWith('-open')
            ? 1.14
            : k.endsWith('-rear') || k.endsWith('trunk')
              ? 1.47
              : k.endsWith('light')
                ? 2
                : 1.36;
    return Math.min(w * max, Math.max(w, (h * 16) / 9));
  }
  function url(key, display = width(key), zoom = 1) {
    const pixels = display * (devicePixelRatio || 1) * zoom;
    const size = sizes.find((w) => w + 1 >= pixels);
    return size ? folder + 'screen/' + size + '/' + key + '.webp' : original(key);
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
    const src = options.src || url(key, options.display, options.zoom);
    const priority = options.priority || 'high';
    if (pending.has(src)) {
      const prepared = pending.get(src);
      pending.delete(src);
      const img = await prepared;
      if (img && !img.isConnected) return img;
    }
    try {
      return await decode(src, priority);
    } catch (e) {
      if (src === original(key)) throw e;
      return decode(original(key), priority);
    }
  }
  function warm(key, priority = 'low', src = url(key)) {
    if ((priority === 'low' && lowData()) || pending.has(src)) return;
    if (pending.size >= 3) pending.delete(pending.keys().next().value);
    const promise = decode(src, priority).catch(() => {
      if (pending.get(src) === promise) pending.delete(src);
      return null;
    });
    pending.set(src, promise);
    setTimeout(() => {
      if (pending.get(src) === promise) pending.delete(src);
    }, 10000);
  }
  function sharpen(plate, display) {
    const current = plate.querySelector('img');
    const key = plate.dataset.file;
    if (!current || current.naturalWidth >= 3840 || !key) return;
    const src = url(key, display);
    if (display * devicePixelRatio <= current.naturalWidth + 1 || plate.dataset.pending === src) return;
    plate.dataset.pending = src;
    get(key, { src })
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
  function keysFor(car, v, lit, bays) {
    const off = lit ? '' : '-off';
    if (!car) {
      if (portrait.matches)
        return bays.map(
          (id) =>
            id + '-' + (v === 'hall-open' ? 'open' : v === 'hall-closer' ? 'light' + off : 'front' + off),
        );
      return v + (v === 'hall-open' ? '' : off);
    }
    const key = ['cabin', 'panorama'].includes(v) ? 'int' : v;
    return car + '-' + key + (['front', 'light'].includes(v) ? off : '');
  }
  // The hero request must not wait for CSS, the catalogue or a script waterfall.
  const [page, fields] = location.hash.slice(1).split('?');
  const [section, view = 'front'] = page.split('/');
  const query = new URLSearchParams(fields || location.search);
  const lit = query.get('lamps') !== 'off';
  const bays = ['m5', 'gt3'];
  const classic = ['calc', 'battle', 'car'].some((key) => query.has(key));
  const hall = ['hall', 'hall-open', 'hall-closer'].includes(section) ? section : 'hall';
  const direct =
    !classic &&
    bays.includes(section) &&
    (['front', 'open', 'light', 'rear', 'cabin', 'panorama'].includes(view) ||
      (section === 'm5' && ['hood', 'trunk'].includes(view)) ||
      (section === 'gt3' && view === 'engine'));
  const keys = direct
    ? keysFor(section, view, lit, bays)
    : classic ||
        !section ||
        [
          'top',
          'tour',
          'hall',
          'hall-open',
          'hall-closer',
          'catalog',
          'table-pdf',
          'details',
          'gallery',
          'favorites',
          'calculator',
          'evolution',
          'compare',
        ].includes(section)
      ? keysFor(null, classic ? 'hall' : hall, lit, bays)
      : [];
  for (const key of [keys].flat()) warm(key, 'high');
  return { get, warm, sharpen, url, width, keysFor, original, portrait, lowData, folder };
})();
