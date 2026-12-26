// The ignition and idle are in one phase-aligned recording per car.
// Only the tail loops. No onended callbacks or timers can restart a stopped car.
class Power {
  loops = { m5: [3.8, 7.88604167], gt3: [4.35, 5.32939583] };
  clips = new Map();
  muted = false;
  level = 0.78;
  current = null;
  constructor(update, notify) {
    this.update = update;
    this.notify = notify;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.ctx?.suspend().catch(() => {});
      else this.wake();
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
  load(key) {
    if (!this.ctx || !key) return;
    if (!this.clips.has(key)) {
      const buffer = fetch('assets/sounds/' + key + (this.loops[key] ? '.wav' : '.mp3'))
        .then((r) => {
          if (!r.ok) throw Error(key);
          return r.arrayBuffer();
        })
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
    if (!clip || performance.now() - t > 850) return;
    const source = this.ctx.createBufferSource(),
      gain = this.ctx.createGain();
    source.buffer = clip;
    source.playbackRate.value = rate;
    gain.gain.value = level;
    source.connect(gain).connect(this.out);
    source.start();
  }
  async toggle(id) {
    this.wake();
    if (this.current?.id === id) {
      this.stop();
      return;
    }
    if (this.current) this.stop(true);
    const engine = (this.current = { id, time: 0 });
    this.update();
    this.fx('start', 1, 0.23);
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
    player.connect(filter).connect(gain).connect(this.out);
    engine.time = performance.now() + 90;
    this.position(this.place);
    player.start(ctx.currentTime + 0.09);
    this.update();
  }
  position(place) {
    this.place = place;
    const engine = this.current;
    if (!engine?.player) return;
    const inside = place === 'cabin',
      behind = ['rear', 'trunk', 'open'].includes(place);
    const now = this.ctx.currentTime;
    engine.filter.frequency.setTargetAtTime(inside ? 850 : behind ? 17000 : 5200, now, 0.095);
    engine.gain.gain.setTargetAtTime(
      inside ? 0.52 : behind ? 0.89 : place === 'hall' ? 0.48 : 0.73,
      now,
      0.1,
    );
  }
  stop(quick = false) {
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
