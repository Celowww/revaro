// The ignition and idle are in one phase-aligned recording per car.
// Only the tail loops. No onended callbacks or timers can restart a stopped car.
class Power {
  loops = Object.fromEntries(
    Object.entries({ ...Fleet.samples, ...Fleet.garage }).map(([id, c]) => [id, c.loops]),
  );
  clips = new Map();
  muted = false;
  level = 0.78;
  current = null;
  constructor(update, notify) {
    this.update = update;
    this.notify = notify;
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)');
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.ctx?.suspend().catch(() => {});
        this.sleepMeter();
      } else if (this.ctx) {
        this.wake();
        this.meter();
      }
    });
    addEventListener('pagehide', () => this.stop(true));
  }
  wake() {
    if (!this.ctx) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      const ctx = (this.ctx = new Context());
      this.out = ctx.createGain();
      this.out.gain.value = this.muted ? 0 : this.level;
      this.out.connect(ctx.destination);
    }
    if (this.ctx.state !== 'running' && !document.hidden) this.ctx.resume().catch(() => {});
  }
  volume(level, muted) {
    this.level = level;
    this.muted = muted;
    if (this.ctx) this.out.gain.setTargetAtTime(muted ? 0 : level, this.ctx.currentTime, 0.018);
  }
  prepare(key) {
    if (!Object.hasOwn(this.loops, key) || this.clips.has(key) || this.prepared?.key === key) return;
    const pending = fetch(Frames.folder + 'sounds/' + key + '.wav', { priority: 'low' })
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .catch(() => null);
    this.prepared = { key, pending };
    pending.then((data) => {
      if (!data && this.prepared?.pending === pending) this.prepared = null;
    });
  }
  load(key) {
    if (!this.ctx || !key) return;
    if (!this.clips.has(key)) {
      const prepared = this.prepared?.key === key ? this.prepared.pending : null;
      if (prepared) this.prepared = null;
      const bytes =
        prepared ||
        fetch(Frames.folder + 'sounds/' + key + (this.loops[key] ? '.wav' : '.mp3'), {
          priority: this.loops[key] ? 'auto' : 'low',
        }).then((r) => {
          if (!r.ok) throw Error(key);
          return r.arrayBuffer();
        });
      const buffer = bytes
        .then((b) => this.ctx.decodeAudioData(b))
        .catch(() => {
          this.clips.delete(key);
          return null;
        });
      this.clips.set(key, buffer);
    }
    return this.clips.get(key);
  }
  async fx(name, rate = 1, level = 0.36) {
    if (this.muted) return;
    this.wake();
    const t = performance.now(),
      clip = await this.load(name);
    if (this.muted || !clip || performance.now() - t > 850) return;
    const source = this.ctx.createBufferSource(),
      gain = this.ctx.createGain();
    source.buffer = clip;
    source.playbackRate.value = rate;
    gain.gain.value = level;
    source.connect(gain).connect(this.out);
    source.start();
  }
  async toggle(id, preview = false) {
    this.wake();
    if (this.current?.id === id) {
      this.stop();
      return;
    }
    if (this.current) this.stop(true);
    const engine = (this.current = { id, time: 0, preview: preview || !Object.hasOwn(Fleet.garage, id) });
    this.update();
    if (!engine.preview) this.fx('start', 1, 0.23);
    const buffer = await this.load(id);
    if (engine !== this.current) return;
    if (!buffer) {
      this.current = null;
      this.update();
      this.notify('Не удалось загрузить звук. Попробуйте ещё раз.');
      return;
    }
    const ctx = this.ctx;
    const player = (engine.player = ctx.createBufferSource());
    const gain = (engine.gain = ctx.createGain());
    const filter = (engine.filter = ctx.createBiquadFilter());
    filter.type = 'lowpass';
    filter.Q.value = -2;
    player.buffer = buffer;
    player.loop = true;
    player.loopStart = this.loops[id][0];
    player.loopEnd = Math.min(buffer.duration, this.loops[id][1]);
    player.connect(filter).connect(gain);
    if (ctx.createStereoPanner) {
      engine.pan = ctx.createStereoPanner();
      gain.connect(engine.pan).connect(this.out);
    } else gain.connect(this.out);
    if (ctx.createAnalyser && !this.reduced.matches) {
      const meter = (engine.analyser = ctx.createAnalyser());
      meter.fftSize = 512;
      engine.samples = new Float32Array(meter.fftSize);
      filter.connect(meter);
    }
    engine.time = performance.now() + 90;
    this.position(this.place);
    player.start(ctx.currentTime + 0.09);
    this.update();
  }
  position(place) {
    this.place = place;
    const engine = this.current;
    if (!engine?.player) return;
    // Compare at the same listening position regardless of the scene underneath.
    if (document.querySelector('#panel.compare[open]')) place = 'rear';
    const inside = place === 'cabin',
      behind = ['rear', 'trunk', 'engine', 'open'].includes(place);
    const now = this.ctx.currentTime;
    const sign = Fleet.levels[Fleet.levelOf(engine.id)].bays.indexOf(engine.id) === 0 ? -1 : 1;
    engine.pan?.pan.setTargetAtTime(place === 'hall' ? sign * 0.52 : 0, now, 0.12);
    engine.filter.frequency.setTargetAtTime(inside ? 850 : behind ? 17000 : 5200, now, 0.095);
    engine.gain.gain.setTargetAtTime(
      inside ? 0.52 : behind ? 0.89 : place === 'hall' ? 0.48 : 0.73,
      now,
      0.1,
    );
  }
  sleepMeter() {
    cancelAnimationFrame(this.tick);
    this.tick = 0;
  }
  meter() {
    this.sleepMeter();
    const motor = this.current;
    const wave = document.querySelector('#panel.compare[open] .listen.running [data-wave]');
    const target =
      wave || document.querySelector('body:not(.clean,.overlay,.touring) .engine.running .signal');
    if (!motor?.analyser || !target || document.hidden || this.reduced.matches) return;
    const bars = wave && new Float32Array(6);
    const heights = wave && [4, 7, 9, 6, 8, 4];
    let level = 0,
      last = 0;
    const sample = (time) => {
      if (!target.isConnected || this.current !== motor) return;
      if (time - last >= 48) {
        last = time;
        motor.analyser.getFloatTimeDomainData(motor.samples);
        if (wave) {
          let path = '';
          const step = Math.floor(motor.samples.length / bars.length);
          for (let k = 0; k < bars.length; k++) {
            let peak = 0;
            for (let i = k * step; i < (k + 1) * step; i++) peak = Math.max(peak, Math.abs(motor.samples[i]));
            bars[k] += (Math.min(1, peak * 2) - bars[k]) * 0.62;
            const size = 1 + Math.round(bars[k] * heights[k]);
            path += 'M' + (2 + k * 4) + ' ' + (12 - size) + 'v' + size * 2;
          }
          wave.setAttribute('d', path);
          this.tick = requestAnimationFrame(sample);
          return;
        }
        let energy = 0;
        for (const v of motor.samples) energy += v * v;
        const rms = Math.sqrt(energy / motor.samples.length);
        const value = Math.min(0.99, Math.pow(rms * 3.2, 0.65));
        level += (value - level) * (value > level ? 0.8 : 0.26);
        target.style.strokeDashoffset = String(100 - level * 100);
      }
      this.tick = requestAnimationFrame(sample);
    };
    this.tick = requestAnimationFrame(sample);
  }
  stop(quick = false) {
    this.sleepMeter();
    const engine = this.current;
    this.current = null;
    this.update();
    if (!engine?.player) return;
    const t = this.ctx.currentTime,
      d = quick ? 0.08 : 0.48;
    engine.player.playbackRate.exponentialRampToValueAtTime(0.32, t + d);
    engine.gain.gain.cancelScheduledValues(t);
    engine.gain.gain.setValueAtTime(engine.gain.gain.value, t);
    engine.gain.gain.exponentialRampToValueAtTime(0.0001, t + d);
    engine.player.stop(t + d + 0.02);
    if (!quick) this.fx('switch', 0.9, 0.26);
  }
}
