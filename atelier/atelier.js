(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const { garage, bays, views, shortcuts, has: valid } = Fleet;
  const state = { car: null, view: 'hall', lights: true, night: false, clean: false };
  const studio = new Studio();
  const hud = $('#hud'),
    panel = $('#panel'),
    targets = $('#targets'),
    body = document.body;
  let ticket = 0,
    toastTimer,
    loadTimer,
    retry,
    library,
    trip = null;
  function notice(msg) {
    const box = $('#notice');
    box.textContent = msg;
    box.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => box.classList.remove('visible'), 2600);
  }
  const power = new Power(updatePower, (message) => (library ? library.toast(message) : notice(message)));
  const panorama = new Panorama(() => {
    notice('Панорама недоступна. Показываем вид с места водителя.');
  });
  const tool = (cmd, ico, label, on = false) =>
    `<button data-do="${cmd}" class="tool${on ? ' selected' : ''}" aria-label="${label}" title="${label}">${icon(ico)}</button>`;
  const item = (cmd, ico, label, on = false) =>
    `<button data-do="${cmd}" class="control${on ? ' selected' : ''}" aria-pressed="${on}">${icon(ico)}<span>${label}</span></button>`;
  const dot = (cmd, label, x, y) =>
    `<button class="point" data-do="${cmd}" aria-label="${label}" style="left:${x / 9.6}%;top:${y / 5.4}%"><i></i><span>${label}</span></button>`;
  const close = () => {
    library?.insights?.stopClip();
    library?.clearPreview?.();
    if (library) library.mode = '';
    if (panel.open) panel.close();
    if (power.current?.preview) power.stop(true);
    power.position(power.place);
    body.classList.remove('overlay');
    library?.insights?.compact?.disconnect();
    studio.power(studio.engines);
    power.meter();
  };
  function keysFor(car, v, lit) {
    return Frames.keysFor(car, v, lit, bays);
  }
  function setNight(on) {
    state.night = on;
    body.classList.toggle('night', on);
    const btn = $('[data-do="night"]');
    btn.innerHTML = icon(on ? 'sun' : 'moon');
    btn.title = on ? 'Дневной свет' : 'Ночной свет';
    btn.setAttribute('aria-label', btn.title);
    btn.setAttribute('aria-pressed', String(on));
  }
  function setVolume(level, muted) {
    power.volume(level, muted);
    const btn = $('.sound');
    btn.classList.toggle('off', muted);
    btn.title = muted ? 'Включить звук' : 'Выключить звук';
    btn.setAttribute('aria-label', btn.title);
    document
      .querySelectorAll('[data-volume]')
      .forEach((e) => (e.value = muted ? 0 : Math.round(level * 100)));
  }
  function updatePower() {
    const running = power.current;
    studio.power(running?.time ? { [running.id]: running.time } : {});
    body.classList.toggle('running', !!running);
    document.querySelectorAll('[data-motor]').forEach((el) => {
      const active = running?.id === el.dataset.motor;
      el.classList.toggle('running', active);
      el.setAttribute('aria-pressed', String(active));
      const text = el.querySelector('span');
      text.textContent = active ? 'Заглушить' : el.dataset.label || 'Запуск';
      el.title = active
        ? 'Заглушить двигатель'
        : el.dataset.label
          ? 'Запуск и холостой ход'
          : 'Холодный старт';
    });
    const mini = $('#nowPlaying');
    if (mini) {
      mini.hidden = !running || running.id === state.car;
      if (running)
        mini.innerHTML =
          icon('power') + 'Заглушить ' + (garage[running.id] || Fleet.samples[running.id]).short;
    }
    const label = $('#motorState');
    power.meter();
    if (label) {
      clearTimeout(updatePower.timer);
      const age = performance.now() - (running?.time || performance.now());
      const active = running?.id === state.car;
      label.innerText = !active
        ? 'Двигатель'
        : !running.time
          ? 'Загрузка'
          : age < 3000
            ? 'Холодный старт'
            : 'Холостой ход';
      if (active && running.time && age < 3000) updatePower.timer = setTimeout(updatePower, 3050 - age);
    }
  }
  function garageHud() {
    const { view: v, lights } = state;
    const open = v === 'hall-open',
      near = v === 'hall-closer',
      pair = studio.active.classList.contains('pair');
    const position = open
      ? [
          [27, 46],
          [73, 46],
        ]
      : near
        ? [
            [22, 41],
            [78, 41],
          ]
        : [
            [29, 45],
            [71, 45],
          ];
    const plates = studio.active.querySelectorAll('.plate');
    bays.forEach((id, i) => {
      const c = garage[id];
      const [x, y] = position[i];
      const btn = document.createElement('button');
      btn.className = 'vehicle ' + id;
      btn.dataset.do = 'visit:' + id;
      btn.setAttribute('aria-label', 'Осмотреть ' + c.name);
      btn.innerHTML = `<span class="caption"><strong>${c.name}</strong><span class="figures">${c.series}<em></em>${c.hp} л.с.</span></span><i class="stem"></i><i class="pin"></i>`;
      if (pair) {
        btn.classList.add('compact');
        plates[i].parentNode.append(btn);
      } else {
        btn.style.left = x + '%';
        btn.style.top = y + '%';
        plates[0].append(btn);
      }
    });
    hud.innerHTML = `<div class="foot hallfoot">
        <div class="intro"><div class="overline">${icon('floor')}Паркинг <b>−02</b></div>
          <h1>Выберите автомобиль</h1>
        </div>
        <div class="dock" aria-label="Управление гаражом">
          ${item('lights', 'light', 'Фары', lights)}
          ${item('doors', 'door', 'Двери', open)}
          ${item('near', near ? 'out' : 'zoom', near ? 'Общий план' : pair ? 'Оптика' : 'Ближе', near)}
        </div>
        <button class="tourBtn" data-do="tour"><i>${icon('play', true)}</i><span>Автотур<small>00:42</small></span></button>
      </div>`;
  }
  function carHud() {
    const { car: id, view: v, lights } = state,
      c = garage[id],
      isCabin = v === 'panorama' || v === 'cabin';
    const plate = studio.active.querySelector('.plate');
    const points = shortcuts[id][v] || [];
    for (const [x, y, action, label] of points)
      plate.insertAdjacentHTML('beforeend', dot('view:' + action, label, x, y));
    const extra = {
      front: item('view:open', 'door', 'Дверь'),
      open: item('view:front', 'door', 'Закрыть', true),
      light: item('lights', 'toggle', lights ? 'Выключить' : 'Включить', lights),
      hood: item('view:front', 'hood', 'Закрыть', true),
      engine: item('view:rear', 'hood', 'Закрыть', true),
      trunk: item('view:rear', 'trunk', 'Закрыть', true),
      rear:
        c.rearAction === 'trunk'
          ? item('view:trunk', 'trunk', 'Багажник')
          : item('view:engine', 'hood', 'Мотор'),
      cabin: item('view:panorama', 'rotate', '360°'),
      panorama: item('center', 'reset', 'По центру'),
    };
    hud.innerHTML = `
      <div class="side topLeft"><button class="return" data-do="home">${icon('garage')}В гараж</button>
        <button class="swap" data-do="swap">${garage[alternative(id)].switchLabel}</button>
      </div>
      <div class="side topRight">${tool('favorite', 'heart', 'В избранное')}${tool('photo', 'photo', 'Скрыть интерфейс')}${v === 'panorama' ? '' : tool('zoom', 'zoom', 'Увеличить')}</div>
      <button class="heroName" data-do="spec" aria-label="Характеристики и цены">
        <small>${c.series}  <em></em>  ${c.type}</small><strong>${c.name}</strong>
      </button>
      <button class="techStrip" data-do="spec" aria-label="Показатели автомобиля">
        <span>${c.hp}<small>л.с.</small></span><i></i>
        <span>${c.torque}<small>Н·м</small></span><i></i>
        <span>${c.sprint} с<small>0–100 км/ч</small></span>
      </button>
      <div class="foot carfoot">
        <button class="identity" data-do="spec" title="Характеристики и цены">
          <div class="overline">${c.series} <em></em> ${c.hp} л.с.</div>
          <h1>${c.name} ${icon('info')}</h1><span class="more">${icon('info')}Характеристики</span>
        </button>
        <div class="dock">
          ${item('view:front', 'car', 'Спереди', v === 'front')}
          ${item('view:rear', 'rear', 'Сзади', v === 'rear')}
          ${isCabin ? item('view:open', 'door', 'Выйти') : item('view:light', 'light', 'Оптика', v === 'light')}
          ${extra[v]}
          ${item('view:cabin', 'cabin', v === 'panorama' ? 'К рулю' : 'Салон', isCabin)}
        </div>
        <button class="engine" data-motor="${id}" data-do="motor:${id}"><div><small id="motorState"></small><span>Запуск</span></div><i>${icon('power')}<svg class="pulse" viewBox="0 0 100 100" aria-hidden="true"><circle class="signal" pathLength="100" cx="50" cy="50" r="46"/></svg></i></button>
      </div>`;
    if (v === 'panorama')
      targets.innerHTML = '<span class="hint">' + icon('rotate') + 'Ведите по экрану для обзора</span>';
    library?.syncHearts();
  }
  function renderHud() {
    targets.innerHTML = '';
    if (!state.car) garageHud();
    else carHud();
    body.dataset.view = state.view;
    hud.insertAdjacentHTML('beforeend', '<button id="nowPlaying" data-do="stop" hidden></button>');
    updatePower();
    body.classList.toggle('inCar', !!state.car);
    body.classList.toggle('split', studio.portrait.matches && !state.car);
    studio.resize();
    document.title = (state.car ? garage[state.car].name : 'Гараж') + ' · REVARO Cars';
  }
  function address(path) {
    const url = new URL(location.href);
    if (path === link() && !state.lights && ['front', 'light', 'hall', 'hall-closer'].includes(state.view))
      url.searchParams.set('lamps', 'off');
    else url.searchParams.delete('lamps');
    if (!path.endsWith('/panorama')) url.searchParams.delete('view');
    if (url.searchParams.has('car') || url.searchParams.has('battle') || url.searchParams.has('calc')) {
      for (const field of [
        'car',
        'calc',
        'battle',
        'period',
        'mode',
        'km',
        'kasko',
        'tax',
        'down',
        'rate',
        'price',
        'years',
      ])
        url.searchParams.delete(field);
    }
    url.hash = path;
    clearTimeout(address.pending);
    address.flush = null;
    if (url.href === location.href) return;
    const update = () => {
      clearTimeout(address.pending);
      address.flush = null;
      history.replaceState(null, '', url);
    };
    if (
      /^(calculator|compare)\//.test(path) &&
      location.hash.split('?')[0] === '#' + path.split('?')[0] &&
      panel.querySelector('input[type=range]:focus')
    ) {
      address.flush = update;
      address.pending = setTimeout(update, 95);
    } else update();
  }
  panel.addEventListener('change', () => address.flush?.());
  const link = () => (state.car ? state.car + '/' + state.view : state.view);
  async function show(car = null, v = 'hall', mode = 'move', lit = state.lights) {
    const id = ++ticket;
    if (v !== 'panorama' && !panorama.active) panorama.hide();
    retry = () => show(car, v, mode, lit);
    clearTimeout(loadTimer);
    loadTimer = setTimeout(() => $('#loading').classList.add('wait'), 170);
    $('#failure').hidden = true;
    const hadPano = panorama.active;
    if (v === 'hall-open' || v === 'hood') lit = true;
    try {
      const k = keysFor(car, v, lit);
      if (v !== 'panorama' || state.view !== 'cabin' || state.car !== car) {
        if (!(await studio.show(k, mode)) || id !== ticket) return;
      } else studio.setZoom(1);
      if (v === 'panorama') {
        const ok = await panorama.show(car);
        if (id !== ticket) return;
        if (!ok) v = 'cabin';
      } else if (hadPano || panorama.gl) panorama.hide();
      if (id !== ticket) return;
      state.car = car;
      state.view = v;
      state.lights = lit;
      power.position(!car ? 'hall' : v === 'panorama' ? 'cabin' : v);
      if (!trip) {
        renderHud();
        clearTimeout(power.warmTimer);
        if (car && ['rear', 'trunk'].includes(v) && !Frames.lowData() && !power.muted) {
          power.warmTimer = setTimeout(() => {
            if (!panel.open && !trip && id === ticket) power.prepare(car);
          }, 420);
        }
        if (!body.classList.contains('ready') && !car && v === 'hall') studio.welcome();
        if (!panel.open) address(link());
      }
      body.classList.add('ready');
      return true;
    } catch (err) {
      if (id !== ticket) return;
      console.warn('REVARO: кадр недоступен', v, err.name);
      if (!studio.active) $('#failure').hidden = false;
      else notice('Кадр не загрузился. Повторите выбор.');
      return false;
    } finally {
      if (id === ticket) {
        clearTimeout(loadTimer);
        $('#loading').classList.remove('wait');
      }
    }
  }
  function change(v) {
    const prev = state.view,
      id = state.car;
    if (!valid(id, v)) return;
    if (prev === v) {
      if (studio.zoom !== 1) toggleZoom();
      return;
    }
    const sound =
      {
        open: 'open',
        trunk: 'hinge',
        engine: 'lock',
        hood: 'lock',
        cabin: prev === 'panorama' ? null : 'close',
      }[v] || (['open', 'trunk', 'hood', 'engine'].includes(prev) ? 'close' : null);
    if (sound) power.fx(sound, garage[id].clickRate || 1);
    show(id, v, prev === 'trunk' || v === 'trunk' ? 'light' : 'move');
  }
  function alternative(id) {
    const ids = Object.keys(garage);
    return ids[(ids.indexOf(id) + 1) % ids.length];
  }
  async function visit(id, v = 'front') {
    if (!valid(id, v)) return;
    close();
    if (await show(id, v)) window.revaroTrack?.('car_open', garage[id].version);
  }
  function lens(value) {
    const btn = $('#hud [data-do="zoom"]');
    if (!btn) return;
    const wasZoomed = studio.zoom > 1;
    studio.setZoom(Math.max(1, Math.min(studio.limit, value)));
    const active = studio.zoom > 1;
    if (!active || !wasZoomed) {
      btn.innerHTML = icon(active ? 'out' : 'zoom');
      btn.title = active ? 'Общий план' : 'Увеличить';
      btn.setAttribute('aria-label', btn.title);
      btn.setAttribute('aria-pressed', String(active));
    }
    let control = $('#lens');
    if (active && !control) {
      control = document.createElement('label');
      control.id = 'lens';
      control.innerHTML =
        icon('zoom') + '<input type="range" min="1" step=".01" aria-label="Увеличение"><output></output>';
      hud.append(control);
      const input = control.querySelector('input');
      input.oninput = () => lens(Number(input.value));
    }
    if (control) {
      const input = control.querySelector('input');
      input.max = studio.limit;
      input.value = studio.zoom;
      control.querySelector('output').value = studio.zoom.toFixed(2) + '×';
      if (!active) control.remove();
    }
  }
  function toggleZoom() {
    if (studio.limit < 1.035) {
      notice('Кадр уже в полном разрешении');
      return;
    }
    const plate = studio.active.querySelector('.plate');
    const before = plate.getBoundingClientRect();
    lens(studio.zoom === 1 ? 1.32 : 1);
    const after = plate.getBoundingClientRect();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
      plate.animate(
        [
          {
            transformOrigin: '0 0',
            transform:
              'translate(' +
              (before.x - after.x) +
              'px,' +
              (before.y - after.y) +
              'px) scale(' +
              before.width / after.width +
              ')',
          },
          { transformOrigin: '0 0', transform: 'none' },
        ],
        { duration: 380, easing: 'cubic-bezier(.2,.72,.26,1)' },
      );
  }
  // Only warm views a visitor actually points at. Touch screens keep
  // their bandwidth for the current image. No full-car download on landing.
  let intent;
  function anticipate(target) {
    if (!target || trip || Frames.lowData()) return;
    const [op, key] = target.dataset.do.split(':');
    if (op === 'motor') {
      power.prepare(key);
      return;
    }
    const car = op === 'visit' ? key : state.car;
    let v = op === 'visit' ? (state.view === 'hall-open' ? 'open' : 'front') : op === 'view' ? key : null;
    if (op === 'swap' && car) {
      const next = alternative(car);
      v = views.includes(state.view) ? state.view : 'front';
      Frames.warm(keysFor(next, v, state.lights));
      return;
    }
    if (car && v && valid(car, v) && v !== 'panorama' && !(car === state.car && v === state.view)) {
      Frames.warm(keysFor(car, v, state.lights));
    }
  }
  document.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse' || panel.open) return;
    const button = e.target.closest('[data-do]');
    if (button?.contains(e.relatedTarget)) return;
    clearTimeout(intent);
    if (button) intent = setTimeout(() => anticipate(button), 95);
  });
  document.addEventListener('pointerdown', () => clearTimeout(intent), { passive: true });
  const stage = $('#stage');
  let swipe;
  stage.addEventListener('pointerdown', (e) => {
    if (
      !state.car ||
      !e.isPrimary ||
      e.pointerType !== 'touch' ||
      trip ||
      state.clean ||
      panorama.active ||
      studio.zoom > 1 ||
      e.target.closest('button')
    ) {
      swipe = null;
      return;
    }
    swipe = { x: e.clientX, y: e.clientY, start: performance.now() };
  });
  stage.addEventListener('pointercancel', () => {
    swipe = null;
  });
  stage.addEventListener('pointerup', (e) => {
    if (!swipe) return;
    const dx = e.clientX - swipe.x,
      dy = e.clientY - swipe.y,
      dt = performance.now() - swipe.start;
    swipe = null;
    if (dt > 800 || Math.abs(dx) < 55 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
    const order = ['front', 'light', 'rear', 'open', 'cabin'];
    const index = Math.max(0, order.indexOf(state.view));
    change(order[(index + (dx < 0 ? 1 : -1) + order.length) % order.length]);
  });
  stage.addEventListener(
    'wheel',
    (e) => {
      if (!state.car || trip || panorama.active || state.clean || e.ctrlKey || Math.abs(e.deltaY) < 2) return;
      e.preventDefault();
      lens(studio.zoom - e.deltaY * 0.0012);
    },
    { passive: false },
  );
  function clean(on) {
    state.clean = on;
    body.classList.toggle('clean', on);
    $('#leavePhoto').hidden = !on;
    $('#savePhoto').hidden = !on;
    if (on) power.sleepMeter();
    else power.meter();
    if (!on && studio.zoom > 1) lens(1);
  }
  function share() {
    address.flush?.();
    const snapshot = new URL(location.href);
    if (
      snapshot.hash === '#' + link() &&
      !state.lights &&
      ['front', 'light', 'hall', 'hall-closer'].includes(state.view)
    )
      snapshot.searchParams.set('lamps', 'off');
    if (state.view === 'panorama' && panorama.active && snapshot.hash.endsWith('/panorama')) {
      snapshot.searchParams.set(
        'view',
        [panorama.yaw % 360, panorama.pitch, panorama.fov].map((v) => Math.round(v)).join(','),
      );
    }
    const url = snapshot.href;
    if (navigator.clipboard)
      navigator.clipboard
        .writeText(url)
        .then(() => library.toast('Ссылка скопирована'))
        .catch(() => prompt('Ссылка', url));
    else prompt('Ссылка', url);
  }
  function toggleMotor(car) {
    const listen = panel.open && library.mode === 'compare';
    if (!Object.hasOwn(garage, car) && !(listen && Object.hasOwn(Fleet.samples, car))) return;
    if (power.muted && power.current?.id !== car) {
      if (listen) setVolume(power.level || 0.78, false);
      else library.toast('Звук выключен. Нажмите на индикатор звука.');
    }
    power.toggle(car);
  }
  // The exhaust shots linger long enough to hear the idle after ignition.
  const steps = [
    [null, 'hall', 'Паркинг −02', 'Две машины. Два характера.'],
    ['m5', 'front', 'BMW M5', '727 л.с.', 'Мощность гибридной системы'],
    ['m5', 'light', 'Оптика BMW', 'G90', 'Двойные световые элементы'],
    ['m5', 'hood', 'Под капотом', '4,4 л', 'V8 с двумя турбинами'],
    ['m5', 'cabin', 'Место водителя', '3,5 с', 'Разгон до 100 км/ч'],
    ['m5', 'rear', 'Холодный старт M5', '1 000 Н·м', 'Крутящий момент системы'],
    ['gt3', 'front', 'Porsche 911 GT3', '510 л.с.', 'Атмосферный оппозитный мотор'],
    ['gt3', 'light', 'Оптика Porsche', '992.1', 'Четыре световые точки'],
    ['gt3', 'open', 'Дверь GT3', '4,0 л', 'Шесть цилиндров за задней осью'],
    ['gt3', 'cabin', 'За рулём', '3,4 с', 'До 100 км/ч с коробкой PDK'],
    ['gt3', 'rear', 'Холодный старт GT3', '9 000', 'Предельные обороты в минуту'],
    [null, 'hall-open', 'REVARO Cars', 'Выбор за вами'],
  ];
  const shotTime = (step) => (step[1] === 'rear' ? 6000 : 3000);
  const totalTime = steps.reduce((s, step) => s + shotTime(step), 0);
  async function tourStep(t) {
    if (t !== trip) return;
    const [car, v, caption, detail, sub] = steps[t.index];
    const duration = shotTime(steps[t.index]);
    const position = steps.slice(0, t.index).reduce((sum, step) => sum + shotTime(step), 0);
    if (v === 'cabin') power.load(car);
    const upcoming = steps[t.index + 1];
    if (upcoming && !Frames.lowData()) {
      const files = keysFor(upcoming[0], upcoming[1], true);
      for (const key of [files].flat()) Frames.warm(key);
    }
    const ok = await show(car, v, 'tour', true);
    if (t !== trip) return;
    if (!ok) {
      endTour();
      return;
    }
    if (v === 'rear' && !t.paused) power.toggle(car);
    else if (power.current) power.stop();
    if (!t.paused && ['hood', 'open', 'light', 'hall-open', 'cabin'].includes(v)) {
      power.fx(
        { hood: 'lock', open: 'open', light: 'switch', 'hall-open': 'hinge', cabin: 'close' }[v],
        1,
        0.28,
      );
    }
    $('#tourName').textContent = caption;
    $('#fact').hidden = !car;
    $('#fact').innerHTML = car ? '<strong>' + detail + '</strong><span>' + sub + '</span>' : '';
    $('#tour').dataset.step = v;
    $('#tourCount').textContent = String(t.index + 1).padStart(2, '0') + ' / ' + steps.length;
    const node = studio.active;
    const motion = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 1.074;
    const zoom = t.index % 2 ? [1, motion] : [motion, 1];
    t.anim = node.animate(
      zoom.map((z) => ({ transform: 'scale(' + z + ')' })),
      { duration: duration + 800, fill: 'forwards', composite: 'add' },
    );
    t.progress = $('#timeline').animate(
      [
        { transform: 'scaleX(' + position / totalTime + ')' },
        { transform: 'scaleX(' + (position + duration) / totalTime + ')' },
      ],
      { duration, fill: 'forwards' },
    );
    t.progress.onfinish = () => {
      if (trip !== t) return;
      if (++t.index === steps.length) endTour();
      else tourStep(t);
    };
    if (t.paused) {
      t.progress.pause();
      t.anim.pause();
    }
  }
  function beginTour() {
    close();
    power.wake();
    address('tour');
    if (power.current) power.stop(true);
    trip = { index: 0, restore: { ...state } };
    body.classList.add('touring');
    $('#tour').hidden = false;
    $('#tour').innerHTML = `<div class="reelTop"><div class="brand">${$('.brand').innerHTML}</div>
        <button data-do="reelAudio" class="tool" aria-label="Переключить звук">${icon(power.muted ? 'mute' : 'sound')}</button></div>
        <div id="fact" hidden></div><div class="film"><small id="tourCount"></small><strong id="tourName">REVARO</strong></div>
       ${tool('pause', 'pause', 'Пауза')}${tool('end', 'close', 'Завершить автотур')}<div id="timeline"></div>`;
    tourStep(trip);
  }
  function pauseTour() {
    if (!trip) return;
    trip.paused = !trip.paused;
    if (trip.paused && power.current) power.stop(true);
    else if (!trip.paused && state.view === 'rear') power.toggle(state.car);
    for (const a of [trip.anim, trip.progress]) a?.[trip.paused ? 'pause' : 'play']();
    const btn = $('[data-do="pause"]');
    btn.innerHTML = icon(trip.paused ? 'play' : 'pause');
    btn.title = trip.paused ? 'Продолжить' : 'Пауза';
    btn.setAttribute('aria-label', btn.title);
  }
  function endTour() {
    if (!trip) return;
    const r = trip.restore;
    trip.progress?.cancel();
    trip.anim?.cancel();
    trip = null;
    power.stop(true);
    body.classList.remove('touring');
    $('#tour').hidden = true;
    show(r.car, r.view, 'move', r.lights);
  }
  function escape() {
    if (trip) {
      endTour();
      return;
    }
    if (panel.open) {
      library.leave();
      return;
    }
    if (state.clean) {
      clean(false);
      return;
    }
    if (studio.zoom > 1) {
      toggleZoom();
      return;
    }
    if (state.view === 'panorama') {
      change('cabin');
      return;
    }
    if (state.car && state.view !== 'front') {
      change('front');
      return;
    }
    show();
  }
  function action(cmd) {
    const [op, key] = cmd.split(':');
    switch (op) {
      case 'home':
        close();
        if (state.clean) clean(false);
        show();
        break;
      case 'visit':
        visit(
          key,
          state.view === 'hall-open'
            ? 'open'
            : studio.portrait.matches && state.view === 'hall-closer'
              ? 'light'
              : 'front',
        );
        break;
      case 'swap':
        visit(alternative(state.car), views.includes(state.view) ? state.view : 'front');
        break;
      case 'view':
        change(key);
        break;
      case 'near':
        show(null, state.view === 'hall-closer' ? 'hall' : 'hall-closer');
        break;
      case 'doors': {
        const open = state.view === 'hall-open';
        power.fx(open ? 'close' : 'open');
        show(null, open ? 'hall' : 'hall-open');
        break;
      }
      case 'lights': {
        power.fx('switch');
        const v =
          state.view === 'hall-open'
            ? 'hall'
            : state.car && !['front', 'light'].includes(state.view)
              ? 'front'
              : state.view;
        show(state.car, v, 'light', !state.lights);
        break;
      }
      case 'night': {
        power.fx('switch');
        setNight(!state.night);
        const url = new URL(location.href);
        if (state.night) url.searchParams.set('light', 'night');
        else url.searchParams.delete('light');
        history.replaceState(null, '', url);
        break;
      }
      case 'audio':
        power.wake();
        setVolume(power.level || 0.78, !power.muted);
        if (!power.muted) power.fx('switch');
        break;
      case 'motor':
        toggleMotor(key);
        break;
      case 'stop':
        power.stop();
        break;
      case 'spec':
        library.details(garage[state.car].version);
        break;
      case 'favorite':
        library.heart(garage[state.car].version);
        break;
      case 'share':
        share();
        break;
      case 'zoom':
        toggleZoom();
        break;
      case 'center':
        panorama.reset();
        break;
      case 'savePhoto':
        library.poster('scene');
        break;
      case 'photo':
        close();
        clean(!state.clean);
        break;
      case 'tour':
        beginTour();
        break;
      case 'audible':
        setVolume(power.level || 0.78, false);
        beginTour();
        break;
      case 'silent':
        setVolume(power.level, true);
        beginTour();
        break;
      case 'reelAudio':
        setVolume(power.level || 0.78, !power.muted);
        $('[data-do="reelAudio"]').innerHTML = icon(power.muted ? 'mute' : 'sound');
        break;
      case 'pause':
        pauseTour();
        break;
      case 'end':
        endTour();
        break;
      case 'retry':
        retry();
        break;
      case 'return':
        escape();
        break;
      default:
        library.action(op, key);
    }
  }
  document.addEventListener('click', (e) => {
    const button = e.target.closest('[data-do]');
    if (button) {
      action(button.dataset.do);
      return;
    }
    if (panel.open || trip) return;
    const win = e.target.closest('.window');
    if (!state.car && win && !state.clean) {
      const car = studio.portrait.matches
        ? win.firstChild.dataset.key.split('-')[0]
        : e.clientX < innerWidth * 0.5
          ? bays[0]
          : bays[1];
      action('visit:' + car);
    }
  });
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.code === 'KeyK' && !trip) {
      e.preventDefault();
      library.route('catalog').then(() => panel.querySelector('#search')?.focus());
      return;
    }
    if (
      e.ctrlKey ||
      e.altKey ||
      e.metaKey ||
      (e.key !== 'Escape' && e.target.matches('input,select,textarea'))
    )
      return;
    if (e.key === 'Escape') {
      e.preventDefault();
      escape();
      return;
    }
    if (panel.open) {
      if (library.mode === 'gallery' && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        library.insights.slide(library.insights.frame + (e.key === 'ArrowRight' ? 1 : -1));
      }
      return;
    }
    if (trip) {
      if (e.code === 'Space') {
        e.preventDefault();
        pauseTour();
      }
      return;
    }
    if (e.code === 'KeyF' && !e.repeat) {
      clean(!state.clean);
      return;
    }
    const k = {
      ArrowUp: 'w',
      KeyW: 'w',
      ArrowDown: 's',
      KeyS: 's',
      ArrowLeft: 'a',
      KeyA: 'a',
      ArrowRight: 'd',
      KeyD: 'd',
    }[e.code];
    if (k && panorama.active) {
      e.preventDefault();
      panorama.yaw += k === 'a' ? -5 : k === 'd' ? 5 : 0;
      panorama.pitch += k === 'w' ? 4 : k === 's' ? -4 : 0;
      panorama.draw();
      return;
    }
    if (e.repeat || state.clean) return;
    if (e.code === 'KeyE') {
      action(state.car ? 'motor:' + state.car : 'doors');
      return;
    }
    if (e.code === 'KeyL') {
      action('lights');
      return;
    }
    if (e.code === 'KeyN') {
      action('night');
      return;
    }
    if (!k) return;
    e.preventDefault();
    if (!state.car) {
      if (k === 'a' || k === 'd') action('visit:' + bays[k === 'a' ? 0 : 1]);
      else show(null, k === 'w' ? 'hall-closer' : 'hall');
    } else {
      const order = ['front', 'light', 'rear', 'open', 'cabin'],
        i = Math.max(0, order.indexOf(state.view));
      if (k === 's') show();
      else if (k === 'w') change('cabin');
      else change(order[(i + (k === 'a' ? -1 : 1) + order.length) % order.length]);
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && trip && !trip.paused) pauseTour();
  });
  studio.portrait.addEventListener('change', () => {
    if (!state.car && !trip && !valid(...location.hash.slice(1).split('/'))) show(null, state.view, 'light');
  });
  panel.addEventListener('cancel', (e) => {
    e.preventDefault();
    library.leave();
  });
  $('#leavePhoto').innerHTML = icon('exit');
  $('#savePhoto').innerHTML = icon('save');
  $('[data-do="menu"]').innerHTML = icon('menu');
  setNight(new URLSearchParams(location.search).get('light') === 'night');
  setVolume(0.78, false);
  library = new Collection({
    panel,
    garage,
    state,
    power,
    visit,
    notice,
    close,
    address,
    link,
    setVolume,
    tool,
    studio,
    panorama,
    clean,
  });
  function route() {
    const [page, fields] = location.hash.slice(1).split('?');
    let [a, b, c] = page.split('/');
    const q = fields ? new URLSearchParams(fields) : new URLSearchParams(location.search);
    if (q.has('calc')) [a, b] = ['calculator', q.get('calc')];
    else if (q.has('battle')) [a, b, c] = ['compare', ...q.get('battle').split(/[|:]/)];
    else if (q.has('car')) [a, b] = ['details', q.get('car')];
    if (a === 'table-pdf') a = 'catalog';
    if (valid(a, b || 'front')) {
      const pose = q.get('view')?.split(',').map(Number);
      show(a, b || 'front', 'move', q.get('lamps') !== 'off').then((ok) => {
        if (ok && b === 'panorama' && pose?.length === 3 && pose.every(Number.isFinite) && panorama.active) {
          panorama.yaw = pose[0] % 360;
          panorama.pitch = pose[1];
          panorama.fov = pose[2];
          panorama.draw();
        }
      });
      return;
    }
    show(null, ['hall-open', 'hall-closer'].includes(a) ? a : 'hall', 'move', q.get('lamps') !== 'off');
    if (a === 'tour') {
      library.show(
        'invitation',
        'Автотур',
        `<div class="ticket">
        <img src="${Frames.url('hall', 540)}" alt="BMW M5 и Porsche 911 GT3">
        <h3>BMW M5 и Porsche 911 GT3</h3>
        <p>42 секунды в гараже REVARO. Два холодных старта, вид из салона и детали кузова.</p>
        <div class="buttons"><button class="primary" data-do="audible">${icon('play', true)}Со звуком</button><button class="secondary" data-do="silent">Без звука</button></div>
      </div>`,
      );
    }
    if (['catalog', 'compare', 'favorites', 'details', 'calculator', 'evolution', 'gallery'].includes(a))
      library.route(a, b, c, q);
  }
  window.addEventListener('hashchange', () => {
    clearTimeout(address.pending);
    address.flush = null;
    if (trip) endTour();
    close();
    route();
  });
  route();
})();
