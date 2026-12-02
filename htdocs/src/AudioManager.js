/**
 * Synthesised, original soundscape (no audio files needed): single-cylinder
 * engine, wind, river, birdsong, temple bell and UI ticks. Nothing plays until
 * the visitor explicitly enables sound.
 */
export class AudioManager {
  constructor() { this.enabled = false; this.volume = 0.7; this.ctx = null; }

  async enable() {
    if (!this.ctx) this.init();
    if (this.ctx.state !== "running") await this.ctx.resume();
    this.enabled = true; this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.3);
  }
  disable() { if (!this.ctx) return; this.enabled = false; this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2); }
  setVolume(v) { this.volume = v; if (this.enabled) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.1); }

  init() {
    const ctx = (this.ctx = new (window.AudioContext || window.webkitAudioContext)());
    this.master = ctx.createGain(); this.master.gain.value = 0; this.master.connect(ctx.destination);
    const comp = ctx.createDynamicsCompressor(); comp.connect(this.master); this.bus = comp;

    // noise buffer
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    let b = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b = (b + 0.02 * w) / 1.02; d[i] = b * 3.5; } // brown-ish
    const noise = () => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(); return s; };
    this.noiseBuf = buf;

    // engine: pulse train (single cylinder thump) + harmonics through a low-pass
    this.eng = { osc: ctx.createOscillator(), osc2: ctx.createOscillator(), lp: ctx.createBiquadFilter(), gain: ctx.createGain(), shaper: ctx.createWaveShaper() };
    const E = this.eng;
    E.osc.type = "sawtooth"; E.osc2.type = "square"; E.lp.type = "lowpass"; E.lp.Q.value = 4;
    const curve = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 128 - 1; curve[i] = Math.tanh(x * 3); } E.shaper.curve = curve;
    const g2 = ctx.createGain(); g2.gain.value = 0.4;
    E.osc.connect(E.shaper); E.osc2.connect(g2); g2.connect(E.shaper); E.shaper.connect(E.lp); E.lp.connect(E.gain); E.gain.connect(comp);
    E.gain.gain.value = 0; E.osc.start(); E.osc2.start();
    // wind
    this.wind = { src: noise(), bp: ctx.createBiquadFilter(), gain: ctx.createGain() };
    this.wind.bp.type = "bandpass"; this.wind.bp.frequency.value = 500; this.wind.bp.Q.value = 0.6;
    this.wind.src.connect(this.wind.bp); this.wind.bp.connect(this.wind.gain); this.wind.gain.connect(comp); this.wind.gain.gain.value = 0;
    // river
    this.river = { src: noise(), hp: ctx.createBiquadFilter(), gain: ctx.createGain() };
    this.river.hp.type = "highpass"; this.river.hp.frequency.value = 900;
    this.river.src.connect(this.river.hp); this.river.hp.connect(this.river.gain); this.river.gain.connect(comp); this.river.gain.gain.value = 0;
    this.nextBird = 0; this.nextBell = 0;
  }

  chirp(t) {
    const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain(), f = 2200 + Math.random() * 2200;
    o.type = "sine"; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * (0.6 + Math.random() * 0.9), t + 0.09);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05 * this.birdLevel, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(g); g.connect(this.bus); o.start(t); o.stop(t + 0.15);
  }
  bell(t, level) {
    const ctx = this.ctx;
    for (const [m, a] of [[1, 0.6], [2.76, 0.25], [5.4, 0.12], [8.9, 0.06]]) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 520 * m;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a * 0.12 * level, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 4 / m + 0.5);
      o.connect(g); g.connect(this.bus); o.start(t); o.stop(t + 5);
    }
  }
  tick() {
    if (!this.enabled) return;
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.frequency.value = 1400; g.gain.setValueAtTime(0.04, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    o.connect(g); g.connect(this.bus); o.start(t); o.stop(t + 0.08);
  }

  /** Air rushing past during the jump between stops. */
  whoosh() {
    if (!this.enabled || !this.noiseBuf) return;
    const ctx = this.ctx, t = ctx.currentTime, s = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = this.noiseBuf; bp.type = "bandpass"; bp.Q.value = 1.1;
    bp.frequency.setValueAtTime(260, t); bp.frequency.exponentialRampToValueAtTime(2400, t + 0.55); bp.frequency.exponentialRampToValueAtTime(420, t + 1.25);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.55, t + 0.32); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.3);
    s.connect(bp); bp.connect(g); g.connect(this.bus); s.start(t, Math.random()); s.stop(t + 1.35);
  }

  /** ctx: { speed, throttle, altitude, river (0..1), forest (0..1), village (0..1), night } */
  update(c) {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime, E = this.eng;
    const rpm = 900 + Math.abs(c.speed) * 110 + c.throttle * 600;
    const f = rpm / 60 * 0.5; // single cylinder 4-stroke firing frequency
    E.osc.frequency.setTargetAtTime(f, t, 0.08); E.osc2.frequency.setTargetAtTime(f * 2.01, t, 0.08);
    E.lp.frequency.setTargetAtTime(300 + rpm * 0.35, t, 0.1);
    E.gain.gain.setTargetAtTime(0.08 + c.throttle * 0.08 + Math.min(Math.abs(c.speed) / 30, 1) * 0.06, t, 0.1);
    this.wind.gain.gain.setTargetAtTime(Math.min(Math.abs(c.speed) / 25, 1) * 0.14 + c.altitude * 0.1, t, 0.3);
    this.wind.bp.frequency.setTargetAtTime(400 + Math.abs(c.speed) * 25, t, 0.3);
    this.river.gain.gain.setTargetAtTime(c.river * 0.2, t, 0.4);
    this.birdLevel = c.forest * (1 - c.night);
    if (t > this.nextBird && this.birdLevel > 0.05) { const n = 2 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) this.chirp(t + i * 0.13); this.nextBird = t + 1.5 + Math.random() * 4; }
    if (t > this.nextBell && c.village > 0.2) { this.bell(t, c.village); this.nextBell = t + 7 + Math.random() * 8; }
  }
}
