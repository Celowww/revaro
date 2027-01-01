/* Change the clues every Monday (Moscow time). Every round uses three
   distinct cars. Each of the 24 permutations appears once, and no clue
   has the same answer two weeks in a row, including at the cycle boundary. */
function challenge(at = Date.now()) {
  const offset = 3 * 3600000;
  const week = Math.floor((at + offset - Date.UTC(2026, 11, 28)) / 604800000);
  const cars = ['m5', 'gt3', 'r35', 'f458'];
  const index = ((week % 24) + 24) % 24;
  const shifts = [
    [0, 1, 2],
    [0, 1, 3],
    [0, 2, 1],
    [0, 2, 3],
    [0, 3, 1],
    [0, 3, 2],
  ][Math.floor(index / 4)];
  const questions = ['light', 'int', 'sound'].map((kind, i) => ({
    kind,
    key: cars[(index + shifts[i]) % 4],
  }));
  return { week, questions };
}

export function createVault({ vault, garage, power, setVolume, icon, tuningUrl, leave, unlock }) {
  const dir = 'atelier/assets/vault/';
  const portrait = matchMedia('(max-aspect-ratio: 3/4)');
  const file = (id) => dir + id + (portrait.matches ? '-phone' : '') + '.webp';
  const progressKey = 'revaro.cars.challenge.v1';
  const names = { m5: 'BMW M5', gt3: 'Porsche 911 GT3', r35: 'Nissan GT-R', f458: 'Ferrari 458 Italia' };
  const clues = {
    m5: [
      'Две белые скобы рядом с подсвеченной решёткой.',
      'Одна изогнутая панель объединяет два экрана.',
      'Единственный седан из четырёх. Под капотом V8 и электромотор.',
    ],
    gt3: [
      'В круглой фаре четыре световые точки.',
      'Секундомер на передней панели и метка на руле одного цвета.',
      'Шесть цилиндров лежат горизонтально. Мотор за задней осью.',
    ],
    r35: [
      'Белая дуга делит вытянутую фару на две части.',
      'На экране четыре прибора. Один показывает давление наддува.',
      'Японский V6 с двумя турбинами и полным приводом.',
    ],
    f458: [
      'Цепочка светодиодов тянется к боковому зеркалу.',
      'Слева виден жёлтый тахометр, за рулём длинный серебристый лепесток.',
      'Итальянский атмосферный V8 за спинками кресел.',
    ],
  };
  // x, y, width on a 480 × 270 reference. The viewport masks the maker's badge.
  const crops = {
    light: { m5: [0, 43, 301], gt3: [17, 25, 297], r35: [12, 15, 401], f458: [4, 14, 380] },
    int: { m5: [212, 78, 221], gt3: [207, 78, 140], r35: [239, 88, 228], f458: [228, 65, 161] },
  };
  const views = {
    front: ['Спереди', 'car'],
    rear: ['Сзади', 'rear'],
    doors: ['Двери', 'door'],
    cockpit: ['Салон', 'cabin'],
    engine: ['Мотор', 'hood'],
  };
  const $ = (sel) => vault.querySelector(sel);
  const track = (target) => window.revaroTrack?.('cta_click', 'floor04:' + target);
  let page,
    game,
    step,
    unlocked,
    stored = true,
    sound,
    playing,
    pose,
    selection;
  let attempts = 0;
  const tag = (text) => `<span class="vaultTag">${text}</span>`;
  const cross = `<button class="tool vClose" data-act="exit" aria-label="Вернуться в гараж" title="В гараж">${icon('close')}</button>`;
  const share = `<button class="tool vClose" data-act="share" aria-label="Скопировать ссылку на испытание" title="Скопировать ссылку на испытание">${icon('share')}</button>`;
  function display(next, content) {
    stopAudio();
    page = next;
    vault.dataset.page = next;
    vault.innerHTML = content;
    vault.scrollTop = 0;
    const target = vault.querySelector('h2') || vault.querySelector('button');
    if (target) {
      target.tabIndex = -1;
      target.focus({ preventScroll: true });
    }
  }
  function status(s) {
    const box = $('#vStatus');
    if (box) box.textContent = s;
  }
  function save() {
    try {
      localStorage.setItem(progressKey, JSON.stringify({ week: game.week, step, attempts }));
    } catch {
      stored = false;
    }
  }
  function start(open) {
    unlocked = open;
    const round = challenge();
    if (game?.week !== round.week) {
      game = round;
      attempts = 0;
      step = 0;
      try {
        const saved = JSON.parse(localStorage.getItem(progressKey));
        if (saved?.week === game.week && Number.isInteger(saved.step) && saved.step >= 0 && saved.step <= 3) {
          step = saved.step;
          attempts = Math.max(0, Number(saved.attempts) || 0);
        }
      } catch {
        stored = false;
      }
    }
    track('enter');
    if (open) reward(false);
    else intro();
  }
  function intro() {
    display(
      'intro',
      `
      <div class="vRoom vGate">
        <img class="vBackdrop" src="${file('veil')}" alt="Машина под чёрным чехлом">
        <header>${tag(icon('locked') + ' Этаж −04')}<div class="vActions">${share}${cross}</div></header>
        <div class="vLine"><h2>Секретный этаж</h2><p>Угадай три машины, чтобы узнать, что под чехлом.</p></div>
        <div class="vPass">
          <div class="vParts">${[
            ['light', 'Фара'],
            ['cabin', 'Салон'],
            ['sound', 'Звук'],
          ]
            .map(
              ([i, label], idx) =>
                `<span class="${idx < step ? 'done' : ''}">${icon(idx < step ? 'check' : i)}${label}</span>`,
            )
            .join('')}</div>
          <button data-act="go" class="primary">${step ? 'Продолжить · ' + step + ' из 3' : 'Начать испытание'}</button>
          <small>${stored ? 'Новые задания каждый понедельник' : 'Прогресс сохранится до перезагрузки'}</small>
        </div>
      </div>`,
    );
    $('.vBackdrop').onerror = (e) => {
      if (e.target.src.includes('-phone.')) e.target.src = dir + 'veil.webp';
      else e.target.hidden = true;
    };
  }
  function ask() {
    if (step >= 3) {
      reward(true);
      return;
    }
    const { key, kind } = game.questions[step];
    const isSound = kind === 'sound';
    const title = ['Узнаешь по фаре?', 'Чей это салон?', 'Чей это звук?'][step];
    let medium;
    if (!isSound) {
      const [x, y, w] = crops[kind][key];
      const shot = `atelier/assets/screen/1280/${key}-${kind}.webp`;
      medium = `<div class="vDetail"><img draggable="false" alt="${clues[key][step]}" style="width:${48000 / w}%;left:${(-100 * x) / w}%;top:${(-200 * y) / w}%" src="${shot}"></div>`;
    } else {
      medium = `<div class="vListen"><div class="vWave" aria-hidden="true"></div>
        <button data-act="play" class="vPlayer">${icon('play', true)}<span>${power.muted ? 'Включить и послушать' : 'Послушать мотор'}</span></button>
        <small>Звуки из гаража, включая реконструкции</small></div>`;
    }
    display(
      'quiz',
      `<div class="vTrial">
      <header>${tag(icon('locked') + ' Этаж −04')}
        <div class="vSteps" aria-label="Задание ${step + 1} из 3">${[0, 1, 2].map((n) => `<i class="${n < step ? 'past' : n === step ? 'present' : ''}"></i>`).join('')}</div>${cross}</header>
      <div class="vRound">
        <div class="vMedia">${medium}</div>
        <div class="vChoice">
          ${tag('0' + (step + 1) + ' / 03')}
          <h2>${title}</h2>
          <div class="vOptions">${Object.entries(names)
            .map(
              ([id, name], n) =>
                `<button data-act="pick" data-choice="${id}"><span class="vMark">${n + 1}</span>${name}</button>`,
            )
            .join('')}</div>
          <div class="vAnswer">
            <p id="vStatus" role="status"></p>
            <button data-act="hint" class="vHelp">${icon('info')}${isSound ? 'Пройти без звука' : 'Подсказка'}</button>
            <button class="primary" data-act="next" hidden>${step === 2 ? 'Открыть этаж' : 'Дальше'}</button>
          </div>
        </div>
      </div>
      ${unlocked ? '<button data-act="reward" class="vHelp">К автомобилю</button>' : ''}
    </div>`,
    );
    const photo = $('.vDetail img');
    if (photo) {
      photo.onerror = () => {
        photo.onerror = () => {
          $('.vDetail').innerHTML = '<p>Кадр недоступен. Используй подсказку.</p>';
          hint();
        };
        photo.src = 'atelier/assets/frames/' + key + '-' + kind + '.jpg';
      };
    } else {
      wave();
      power.prepare(key);
    }
  }
  function wave(buffer) {
    const box = $('.vWave');
    if (!box) return;
    const pcm = buffer?.getChannelData(0);
    const count = 72;
    const blockSize = pcm ? Math.floor(pcm.length / count) : 0;
    box.replaceChildren();
    for (let i = 0; i < count; i++) {
      let peak = 0;
      if (pcm) {
        for (let j = i * blockSize; j < (i + 1) * blockSize; j += 5) peak = Math.max(peak, Math.abs(pcm[j]));
      } else {
        peak = 0.035 + Math.abs(Math.sin(i * 0.47) * Math.cos(i * 0.32) * Math.sin(i * 0.07)) * 0.5;
      }
      const line = document.createElement('i');
      line.style.height = Math.max(5, Math.min(100, peak * 108)) + '%';
      if (buffer) line.style.setProperty('--offset', (buffer.duration * i) / count + 's');
      box.append(line);
    }
  }
  function hint() {
    const q = game.questions[step];
    if (!q) return;
    status(clues[q.key][step]);
    $('[data-act="hint"]').hidden = true;
    $('[data-choice]:enabled')?.focus({ preventScroll: true });
  }
  function answer(btn) {
    const next = $('[data-act="next"]');
    if (!next?.hidden || btn.disabled) return;
    const { key } = game.questions[step];
    attempts++;
    btn.disabled = true;
    if (btn.dataset.choice !== key) {
      btn.classList.add('miss');
      btn.querySelector('.vMark').innerHTML = icon('close');
      status('Попробуй ещё раз. ' + clues[key][step]);
      $('[data-act="hint"]').hidden = true;
      $('[data-choice]:enabled')?.focus({ preventScroll: true });
      save();
      return;
    }
    stopAudio();
    power.fx('lock', 1.22, 0.22);
    btn.classList.add('correct');
    btn.querySelector('.vMark').innerHTML = icon('check');
    vault.querySelectorAll('[data-choice]').forEach((item) => {
      item.disabled = true;
    });
    status('Верно! ' + garage[key].name + ' · ' + garage[key].series);
    $('[data-act="hint"]').hidden = true;
    next.hidden = false;
    next.focus({ preventScroll: true });
    step++;
    if (step === 3) {
      stored = unlock();
      unlocked = true;
      track('completed');
    }
    save();
    if ($('.vPlayer')) $('.vPlayer').disabled = true;
  }
  function stopAudio() {
    playing = null;
    if (sound) {
      sound.onended = null;
      sound.stop();
      sound.disconnect();
      sound = null;
    }
    const btn = $('[data-act="play"]');
    if (btn) {
      btn.classList.remove('listening');
      btn.innerHTML =
        icon('play', true) + '<span>' + (page === 'reward' ? 'Запуск V12' : 'Послушать мотор') + '</span>';
    }
  }
  async function play() {
    if (playing) return stopAudio();
    const id = page === 'reward' ? 'v12' : game.questions[step]?.key;
    if (!id) return;
    const button = $('[data-act="play"]');
    const request = (playing = {});
    button.querySelector('span').textContent = 'Загрузка…';
    try {
      power.wake();
      if (power.muted) setVolume(power.level || 0.78, false);
      const b = await power.load(id);
      if (playing !== request) return;
      if (!b) throw Error('audio');
      const ctx = power.ctx;
      sound = ctx.createBufferSource();
      sound.buffer = b;
      const gain = ctx.createGain();
      gain.gain.value = id === 'v12' ? 1.8 : 0.83;
      sound.connect(gain).connect(power.out);
      button.innerHTML = icon('stop', true) + '<span>Остановить</span>';
      button.classList.add('listening');
      wave(b);
      sound.onended = () => {
        if (playing === request) stopAudio();
      };
      sound.start();
    } catch {
      if (playing !== request) return;
      stopAudio();
      if (page === 'quiz') hint();
      else status('Звук не загрузился. Повтори запуск.');
    }
  }
  function reward(reveal, view = 'front') {
    display(
      'reward',
      `<div class="vRoom vExhibit">
      <div class="vShowcase" aria-live="polite"></div>
      <header>${tag(icon('unlocked') + ' Этаж −04')}<div class="vActions">
        <button class="vRetry" data-act="again" aria-label="Пройти испытание недели">${icon('history')}<span>${step === 3 ? 'Ещё раз' : step ? 'Продолжить' : 'Испытание недели'}</span></button>
        ${share}${cross}</div></header>
      <div class="vLine">
        <p>${reveal ? (attempts === 3 ? 'Без ошибок · 3 из 3' : 'Испытание пройдено · 3 из 3') : 'Секретный автомобиль'}</p>
        <h2>Lamborghini Revuelto</h2>
      </div>
      <div class="vConsole">
        <div class="vPoses" role="group" aria-label="Ракурс">${Object.entries(views)
          .map(
            ([id, [label, i]]) =>
              `<button data-act="view" data-pose="${id}" aria-pressed="false">${icon(i)}${label}</button>`,
          )
          .join('')}</div>
        <div class="vExtras">
          <button class="vPlayer" data-act="play">${icon('play', true)}<span>Запуск V12</span></button>
          <a class="vTune" href="${tuningUrl('rv')}">${icon('tune')}Тюнинг</a>
          <button class="primary" data-act="wall">${icon('save')}Обои</button>
        </div>
        <p id="vStatus" role="status">${stored ? 'Звук и изображения созданы с ИИ' : 'Доступ сохранится до перезагрузки'}</p>
      </div>
    </div>`,
    );
    if (reveal) power.fx('open', 0.83, 0.38);
    pose = '';
    angle(view, reveal);
  }
  async function angle(id, reveal = false) {
    if (!Object.hasOwn(views, id)) return;
    const stage = $('.vShowcase');
    const request = (selection = {});
    stage.setAttribute('aria-busy', 'true');
    const frame = new Image();
    frame.alt = 'Lamborghini Revuelto · ' + views[id][0];
    frame.src = file(id);
    try {
      try {
        await frame.decode();
      } catch {
        if (selection !== request || !stage.isConnected) return;
        frame.src = dir + id + '.jpg';
        await frame.decode();
      }
      if (selection !== request || !stage.isConnected) return;
      if (id === 'doors' && pose !== id) power.fx('hinge', 1, 0.3);
      if (pose === 'doors' && id === 'front') power.fx('close', 1, 0.3);
      pose = id;
      stage.replaceChildren(frame);
      stage.setAttribute('aria-busy', 'false');
      stage.dataset.angle = id;
      if (reveal) stage.classList.add('unveiled');
      else stage.classList.remove('unveiled');
      vault
        .querySelectorAll('[data-pose]')
        .forEach((btn) => btn.setAttribute('aria-pressed', String(btn.dataset.pose === id)));
      status(stored ? 'Звук и изображения созданы с ИИ' : 'Доступ сохранится до перезагрузки');
    } catch {
      if (selection !== request || !stage.isConnected) return;
      stage.setAttribute('aria-busy', 'false');
      status('Кадр недоступен. Выбери ракурс ещё раз.');
    }
  }
  function wallpaper() {
    const resume = pose;
    display(
      'wall',
      `<div class="vWall">
      <header><button class="vHelp" data-act="reward">${icon('car')}К автомобилю</button>${cross}</header>
      <div class="vSheet">
        <img src="${dir}wallpaper.jpg" alt="Портретные обои Lamborghini Revuelto">
        <div>
          ${tag('Этаж −04')}
          <h2>Обои</h2>
          <p>Lamborghini Revuelto</p>
          <a download="REVARO-04-Revuelto.jpg" href="${dir}wallpaper.jpg" class="primary" data-act="save">${icon('save')}На телефон</a>
          <a download="REVARO-04-${resume || 'front'}.jpg" href="${dir}${resume || 'front'}.jpg" class="secondary" data-act="save">На компьютер</a>
          <small>Для компьютера сохранится выбранный ракурс.</small>
          <p id="vStatus" role="status"></p>
        </div>
      </div></div>`,
    );
    $('.vSheet img').onerror = () => {
      status('Обои недоступны. Открой раздел ещё раз.');
    };
  }
  async function shareChallenge(button) {
    const url = new URL(location.pathname, location.origin);
    url.hash = 'secret';
    const feedback = document.createElement('div');
    feedback.className = 'vShareStatus';
    feedback.setAttribute('role', 'status');
    vault.querySelector('.vShareStatus')?.remove();
    vault.append(feedback);
    try {
      await navigator.clipboard.writeText(url.href);
      if (!button.isConnected) return;
      feedback.textContent = 'Ссылка на испытание скопирована';
      track('share');
      setTimeout(() => feedback.remove(), 2600);
    } catch {
      if (!button.isConnected) return;
      const field = document.createElement('input');
      field.readOnly = true;
      field.value = url.href;
      field.setAttribute('aria-label', 'Ссылка на испытание');
      feedback.append(field);
      field.addEventListener('blur', () => feedback.remove(), { once: true });
      field.focus();
      field.select();
    }
  }
  vault.addEventListener('click', (e) => {
    const button = e.target.closest('[data-act]');
    if (!button) return;
    switch (button.dataset.act) {
      case 'exit':
        leave();
        break;
      case 'share':
        shareChallenge(button);
        break;
      case 'go':
        track('start');
        ask();
        break;
      case 'pick':
        answer(button);
        break;
      case 'hint':
        hint();
        break;
      case 'next':
        ask();
        break;
      case 'play':
        play();
        break;
      case 'view':
        angle(button.dataset.pose);
        break;
      case 'again':
        if (step >= 3) {
          step = 0;
          attempts = 0;
        }
        ask();
        break;
      case 'reward': {
        const resume = page === 'wall' ? pose : null;
        reward(false, resume || 'front');
        break;
      }
      case 'wall':
        wallpaper();
        break;
      case 'save':
        track('wallpaper');
        break;
    }
  });
  function cycle(dir) {
    const poses = Object.keys(views);
    angle(poses[(poses.indexOf(pose) + poses.length + dir) % poses.length]);
  }
  portrait.addEventListener('change', () => {
    if (!vault.open) return;
    if (page === 'intro' && $('.vBackdrop')) $('.vBackdrop').src = file('veil');
    if (page === 'reward') angle(pose || 'front');
  });
  let swipe;
  vault.addEventListener('pointerdown', (e) => {
    swipe =
      page === 'reward' && e.isPrimary && !e.target.closest('button,a')
        ? [e.clientX, e.clientY, e.pointerId]
        : null;
  });
  vault.addEventListener('pointerup', (e) => {
    if (!swipe || e.pointerId !== swipe[2] || page !== 'reward') return;
    const dx = e.clientX - swipe[0],
      dy = e.clientY - swipe[1];
    swipe = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.6) cycle(dx < 0 ? 1 : -1);
  });
  document.addEventListener('keydown', (e) => {
    if (!vault.open || e.target.matches('input') || e.ctrlKey || e.altKey || e.metaKey || e.repeat) return;
    if (page === 'reward' && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
      cycle(e.key === 'ArrowRight' ? 1 : -1);
    } else if (page === 'quiz' && /^[1-4]$/.test(e.key)) {
      vault.querySelectorAll('[data-choice]')[Number(e.key) - 1]?.click();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopAudio();
  });
  addEventListener('pagehide', stopAudio);
  return {
    start,
    stop() {
      stopAudio();
      selection = null;
    },
  };
}
