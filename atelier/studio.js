/* Framing data in 960 × 540 photographic coordinates. Effects, controls
   and lights travel with the shot, including while zooming and panning. */
const Studio = (() => {
  const limitedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (val, min, max) => Math.max(min, Math.min(val, max));
  const pct = (x, y) => 'left:' + x / 9.6 + '%;top:' + y / 5.4 + '%';
  const baseKey = (k) => k.replace(/-off$/, '');
  // Each pair of pipes has a small jet which entrains air, expands and
  // drifts upward. A puff lives a little longer than a stopped motor.
  // A noise atlas shared by all outlets. Four octaves break up the
  // silhouette without a per-frame pixel filter on high-density screens.
  let atlas;
  function mistAtlas() {
    if (atlas) return atlas;
    const canvas = document.createElement('canvas'),
      N = 128;
    canvas.width = N * 3;
    canvas.height = N;
    const g = canvas.getContext('2d'),
      image = g.createImageData(N * 3, N);
    const noise = Float32Array.from({ length: 128 * 128 }, () => Math.random());
    const cell = (x, y) => noise[(x & 127) + 128 * (y & 127)];
    const sample = (x, y) => {
      const i = Math.floor(x),
        j = Math.floor(y),
        a = x - i,
        b = y - j;
      const u = a * a * (3 - 2 * a),
        v = b * b * (3 - 2 * b);
      return (
        (cell(i, j) * (1 - u) + cell(i + 1, j) * u) * (1 - v) +
        (cell(i, j + 1) * (1 - u) + cell(i + 1, j + 1) * u) * v
      );
    };
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N * 3; x++) {
        const i = (y * 3 * N + x) * 4,
          r = Math.hypot(((x % N) - 64) / 64, (y - 64) / 64);
        const n =
          0.47 * sample(x / 37, y / 37) +
          0.31 * sample(x / 15, y / 15) +
          0.15 * sample(x / 7, y / 7) +
          0.07 * sample(x / 3, y / 3);
        const edge = Math.max(0, 1 - r * r);
        image.data[i] = 222;
        image.data[i + 1] = 230;
        image.data[i + 2] = 240;
        image.data[i + 3] = 255 * Math.max(0, (n - 0.3) * 2.65) * edge * edge;
      }
    }
    g.putImageData(image, 0, 0);
    atlas = canvas;
    return canvas;
  }
  class Exhaust {
    constructor(plate, k) {
      this.key = k;
      const car = Fleet.garage[k.split('-')[0]];
      this.side = k.endsWith('open') ? car.openSide ?? -car.side : car.side;
      this.tips = Fleet.pipes[k];
      const min = Math.min(...this.tips.map((p) => p[0])),
        max = Math.max(...this.tips.map((p) => p[0]));
      this.x = Math.max(0, min - (this.side < 0 ? 245 : 70));
      this.y = Math.min(...this.tips.map((p) => p[1])) - 148;
      this.canvas = document.createElement('canvas');
      this.w = max - this.x + (this.side > 0 ? 245 : 70);
      this.canvas.style.cssText = pct(this.x, this.y) + ';width:' + this.w / 9.6 + '%;height:50%';
      this.canvas.width = this.w * 2;
      this.canvas.height = 540;
      this.canvas.className = 'mist';
      this.ctx = this.canvas.getContext('2d');
      this.ctx.scale(2, 2);
      plate.append(this.canvas);
      this.smoke = [];
      this.vapour = null;
    }
    run(started) {
      this.start = started;
      if (started) this.vapour ??= mistAtlas();
      if (!this.frame && (started || this.smoke.length)) this.draw(performance.now());
    }
    stop() {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
    }
    draw(now) {
      this.frame = 0;
      const step = limitedMotion.matches ? 100 : 32;
      if (now - (this.last || 0) < step) {
        this.frame = requestAnimationFrame((t) => this.draw(t));
        return;
      }
      this.last = now;
      const age = (now - this.start) / 1000;
      const kick = age < 0.2 ? 0 : Math.exp(-(age - 0.2) * 1.47);
      const power = this.start && age > 0.2 ? 1 + kick * 2.7 : 0;
      const c = this.ctx;
      c.clearRect(0, 0, this.w, 270);
      if (power) {
        const dt = Math.min(110, now - (this.spawn || now - 40));
        this.spawn = now;
        const count = Math.ceil(dt / 43);
        for (let j = 0; j < count; j++) {
          for (let index = 0; index < this.tips.length; index++) {
            const [x, y] = this.tips[index],
              phase = age * 7 + index * 0.17;
            const pulse = 1 + 0.09 * Math.sin(age * 20) + 0.1 * Math.cos(phase);
            this.smoke.push({
              x: x - this.x,
              y: y - this.y,
              time: now - (dt * (j + 0.5)) / count,
              velocity: (112 + Math.random() * 40) * pulse * (1 + kick * 0.54),
              life: 1.55 + Math.random() * 0.54,
              theta: Math.random() * 6.28,
              turn: Math.sin(phase),
              weight: ((0.075 + 0.05 * Math.random()) * power * dt) / count / 35,
              lift: Math.random() * 20 + 25,
              size: 39 + Math.random() * 27,
              tile: Math.floor(Math.random() * 3) * 128,
            });
          }
        }
      }
      this.smoke = this.smoke.filter((p) => {
        const elapsed = (now - p.time) / 1000,
          t = elapsed / p.life;
        if (t >= 1) return false;
        const d = (1 - Math.exp(-elapsed * 0.97)) * p.velocity;
        const r = 6 + p.size * Math.pow(t, 0.77);
        c.save();
        c.translate(
          p.x + this.side * d + Math.sin(elapsed * 3 + p.theta) * 11 * t,
          p.y + d * 0.16 - p.lift * t * t + (p.turn * 17 + Math.sin(5 * t + p.theta) * 10) * t,
        );
        c.rotate(p.theta * 0.1 - 0.3 + t * p.turn * 2);
        c.globalAlpha = Math.min(0.46, p.weight * Math.min(1, t * 42) * Math.pow(1 - t, 1.3));
        c.drawImage(this.vapour, p.tile, 0, 128, 128, -r * 1.35, -r * 0.87, r * 2.7, r * 1.74);
        c.restore();
        return true;
      });
      if (this.start || this.smoke.length) this.frame = requestAnimationFrame((t) => this.draw(t));
    }
  }

  class Studio {
    root = document.querySelector('#shots');
    sequence = 0;
    portrait = Frames.portrait;
    engines = {};
    zoom = 1;
    dx = 0;
    dy = 0;
    constructor() {
      this.observer = new ResizeObserver(() => this.resize());
      this.observer.observe(this.root);
      addEventListener('resize', () => {
        this.resize();
        clearTimeout(this.sharpTimer);
        this.sharpTimer = setTimeout(() => this.sharpen(), 220);
      });
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) this.exhaust?.stop();
        else this.power(this.engines);
      });
      document.querySelector('#stage').addEventListener('pointerdown', (e) => this.drag(e));
    }
    welcome() {
      if (limitedMotion.matches) return;
      const take = this.active;
      take.classList.add('welcome');
      setTimeout(() => take.classList.remove('welcome'), 2000);
    }
    drag(e) {
      if (this.zoom === 1 || e.target.closest('button') || !this.active) return;
      const stage = e.currentTarget,
        ox = e.clientX - this.dx,
        oy = e.clientY - this.dy;
      stage.setPointerCapture(e.pointerId);
      stage.onpointermove = (ev) => {
        this.dx = ev.clientX - ox;
        this.dy = ev.clientY - oy;
        this.resize();
      };
      stage.onlostpointercapture = () => {
        stage.onpointermove = null;
      };
    }
    setZoom(value) {
      this.zoom = value;
      if (value === 1) this.dx = this.dy = 0;
      this.resize();
      this.root.classList.toggle('zoomed', this.zoom > 1);
    }
    resize() {
      const take = this.active;
      if (!take) return;
      for (const win of take.children) {
        const plate = win.firstChild,
          k = plate.dataset.key;
        const w = win.clientWidth,
          h = win.clientHeight,
          s = take.classList.contains('pair');
        if (!w || !h) continue;
        // Limit the crop using the actual bounding box of each car.
        const hall = k.startsWith('hall');
        const base = Frames.width(k, w, h);
        this.limit = clamp(3840 / (base * devicePixelRatio), 1, 1.8);
        this.zoom = Math.min(this.zoom, this.limit);
        const width = base * (s ? 1 : this.zoom);
        const height = (width * 9) / 16;
        if (!s && this.zoom !== 1) Frames.sharpen(plate, width);
        const matched = /^(r35|f458)-(rear|open|trunk|engine)$/.test(k);
        const y = hall ? 0.602 : k === 'gt3-rear' ? 0.65 : k === 'm5-rear' ? 0.57 : matched || k.endsWith('-open') ? 0.55 : 0.54;
        let x = k.endsWith('light') ? 0.32 : 0.5;
        let left = clamp(w * 0.5 - x * width, w - width, 0);
        const mid = s ? 0.55 : hall ? 0.56 : !matched && k.endsWith('rear') ? 0.53 : 0.52;
        let top = h * mid - height * y;
        if (height > h) top = clamp(top, h - height, 0);
        if (k === 'hall-closer' && height >= h * 0.94) top = h * 0.54 - height * 0.615;
        if (k === 'hall2-closer') top = h * 0.529 - height * 0.54;
        if (!s && this.zoom !== 1) {
          this.dx = clamp(this.dx, -(width - w) / 2, (width - w) / 2);
          const range = Math.max(0, (height - h) / 2);
          this.dy = clamp(this.dy, -range, range);
          left = (w - width) / 2 + this.dx;
          top = (h - height) / 2 + this.dy;
        }
        // The lower edge of the pin follows the photograph. On a very wide
        // display, keep the full caption clear of the header as well.
        if (hall && !s) {
          const bar = document.getElementById('bar');
          const start = bar.offsetTop + bar.offsetHeight + 8;
          const labels = [...plate.querySelectorAll('.vehicle[data-anchor]')];
          const bounds = labels.map(button=>Math.max(height * Number(button.dataset.anchor)/100, start+button.offsetHeight-top));
          labels.forEach((button,index)=>{button.style.top = bounds[index]+'px';});
        }
        plate.style.width = width + 'px';
        plate.style.height = height + 'px';
        plate.style.left = left + 'px';
        plate.style.top = top + 'px';
        plate.style.transform = 'none';
        plate.classList.toggle('letterbox', height < h - 1 || top < h - height - 1 || top > 1);
      }
    }
    sharpen() {
      for (const plate of this.active?.querySelectorAll('.plate') || [])
        Frames.sharpen(plate, parseFloat(plate.style.width));
    }
    power(engines) {
      this.engines = engines;
      if (document.hidden || document.body.classList.contains('overlay')) {
        this.exhaust?.stop();
        return;
      }
      this.active?.classList.toggle(
        'ignition',
        !!engines[this.active?.querySelector('.plate')?.dataset.key.split('-')[0]],
      );
      if (this.exhaust) this.exhaust.run(engines[this.exhaust.key.split('-')[0]] || 0);
    }
    async show(keys, mode = 'move') {
      const id = ++this.sequence;
      const list = Array.isArray(keys) ? keys : [keys];
      const take = document.createElement('div');
      take.className = 'take' + (list.length === 2 ? ' pair' : '');
      const images = await Promise.all(list.map((key) => Frames.get(key)));
      if (id !== this.sequence) return false;
      this.exhaust?.stop();
      this.exhaust = null;
      images.forEach((img, i) => {
        const k = baseKey(list[i]);
        const win = document.createElement('div'),
          plate = document.createElement('div');
        plate.className = 'plate';
        plate.dataset.key = k;
        plate.dataset.file = list[i];
        win.className = 'window';
        plate.append(img);
        if (k.startsWith('hall')) {
          const shadow = document.createElement('i');
          shadow.className = 'focusShade';
          plate.append(shadow);
        }
        const lit = Fleet.lamps[k] && !list[i].endsWith('-off');
        const points = lit ? Fleet.lamps[k] : Fleet.tails[k] || [];
        for (const [x, y, r] of points) {
          const spot = document.createElement('i');
          spot.className = 'halo ' + (lit ? 'white' : 'red');
          spot.style.cssText = pct(x, y) + ';width:' + (r * (lit ? 5 : 1.65)) / 9.6 + '%';
          if (!lit) spot.style.rotate = k === 'gt3-rear' ? '-2deg' : '0deg';
          plate.append(spot);
          if (!k.endsWith('light')) {
            const pool = document.createElement('i');
            pool.className = 'pool ' + (lit ? 'white' : 'red');
            pool.style.cssText =
              pct(x, Math.min(533, y + 170)) + ';width:' + (r * (lit ? 6 : 1.6)) / 9.6 + '%';
            plate.append(pool);
          }
        }
        if (Fleet.pipes[k] && list.length === 1) this.exhaust = new Exhaust(plate, k);
        win.append(plate);
        take.append(win);
      });
      const old = this.active;
      this.active = take;
      this.root.append(take);
      if (list.length === 1 && list[0].startsWith('hall')) {
        take.addEventListener('pointermove', (ev) => {
          if (ev.pointerType !== 'mouse' || !ev.isPrimary) return;
          const x = ev.clientX / innerWidth,
            y = ev.clientY / innerHeight;
          const focus =
            y > 0.22 && y < 0.8 && x > 0.05 && x < 0.95 && Math.abs(0.5 - x) > 0.05
              ? x < 0.5
                ? 'left'
                : 'right'
              : '';
          if (take.dataset.focus !== focus) take.dataset.focus = focus;
        });
        take.addEventListener('pointerleave', () => {
          take.dataset.focus = '';
        });
      }
      this.setZoom(1);
      this.power(this.engines);
      // A camera change at the door must not mix two different silhouettes.
      // Keep the previous frame until the replacement has been decoded.
      const prev = old?.querySelector('.plate').dataset.key;
      const isDoor = (k) => k?.endsWith('-open') || k?.endsWith('-door') || k === 'hall-doors';
      const cut = !!old && (mode === 'cut' || isDoor(prev) || isDoor(list[0]));
      if (cut) {
        for (const other of [...this.root.children]) if (other !== take) other.remove();
        if (!limitedMotion.matches)
          take.animate([{ opacity: 0.88 }, { opacity: 1 }], { duration: 140, easing:'ease-out' });
        return true;
      }
      const duration = limitedMotion.matches
        ? 0
        : mode === 'light'
          ? 150
          : mode === 'tour'
            ? 850
            : old
              ? 480
              : 640;
      if (old) {
        const fromHall = old.querySelector('.plate').dataset.key.startsWith('hall');
        const push = fromHall && !list[0].startsWith('hall');
        if (push) {
          const key=list[0].split('-')[0];
          old.style.transformOrigin = Fleet.levels[Fleet.levelOf(key)].bays[0]===key ? '25% 60%' : '75% 60%';
        }
        old.inert = true;
        if (mode === 'move')
          old.animate([{ transform: 'scale(1)' }, { transform: push ? 'scale(1.26)' : 'scale(1.05)' }], {
            duration,
            easing: 'ease-out',
          });
        setTimeout(() => old.remove(), duration + 30);
      }
      take.animate(
        [
          { opacity: old ? 0 : 1, transform: old && mode === 'move' ? 'scale(1.036)' : 'none' },
          { opacity: 1, transform: 'none' },
        ],
        { duration, easing: 'cubic-bezier(.27,.58,.23,1)' },
      );
      return true;
    }
  }
  return Studio;
})();
