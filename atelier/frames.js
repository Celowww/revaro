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
  // Start the high-priority photo while the remaining scripts are in flight.
  const hash = location.hash.slice(1).split('?')[0];
  if (!hash || ['top', 'hall', 'tour', 'hall-open', 'hall-closer'].includes(hash)) {
    const pose = hash === 'hall-open' ? 'open' : hash === 'hall-closer' ? 'light' : 'front';
    const off = pose !== 'open' && new URLSearchParams(location.search).get('lamps') === 'off' ? '-off' : '';
    const keys = portrait.matches
      ? ['m5-' + pose + off, 'gt3-' + pose + off]
      : [(hash.startsWith('hall-') ? hash : 'hall') + off];
    keys.forEach((key) => warm(key, 'high'));
  }
  return { get, warm, sharpen, url, width, original, portrait, lowData, folder };
})();
