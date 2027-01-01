// All sound is synthesised: blade slap, wind, rain, warning tones. No steady tones: they grate after a minute.
import { AIRCRAFT } from './aircraft.js';

const SOFT = 70; // Hz, how fast the level of the blade beat may change

export class Sound {
  constructor() { this.muted = false; }

  start() {
    if (this.ctx) return this.ctx.resume();
    const C = window.AudioContext ?? window.webkitAudioContext;
    if (!C) return;
    const c = (this.ctx = new C());
    this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : 0.5; this.out.connect(c.destination);
    const buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
    const noise = (type, freq) => {
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = buf; s.loop = true; f.type = type; f.frequency.value = freq; g.gain.value = 0;
      s.connect(f).connect(g).connect(this.out); s.start();
      return { f, g };
    };
    this.wind = noise('bandpass', 500);
    this.slap = noise('lowpass', 240);
    this.rain = noise('highpass', 1800);
    this.lfo = c.createOscillator(); this.lfo.type = 'sawtooth'; this.lfo.frequency.value = 11;
    this.depth = c.createGain(); this.depth.gain.value = 0; 
    // The sawtooth drops in an instant, and a level that jumps clicks: eleven times a second, that is a crackle.
    const round = c.createBiquadFilter(); round.type = 'lowpass'; round.frequency.value = SOFT;
    this.lfo.connect(round).connect(this.depth).connect(this.slap.g.gain); this.lfo.start();
    this.beepAt = 0;
  }

  mute(m) { this.muted = m; if (this.ctx) this.out.gain.setTargetAtTime(m ? 0 : 0.5, this.ctx.currentTime, 0.05); }

  tone(freq, len = 0.12, vol = 0.12, type = 'square', to = freq) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(g).connect(this.out); o.start(t); o.stop(t + len);
  }

  shutter() { this.tone(2100, 0.025, 0.1); setTimeout(() => this.tone(1500, 0.03, 0.08), 70); }

  /** A goat, seen from `vol` near: a wobbling buzz through a mouth that opens and closes. Small ones sound higher. */
  baa(vol, high = 1) {
    if (!this.ctx || vol < 0.02) return;
    const c = this.ctx, t = c.currentTime, long = 0.55 + 0.25 * Math.random(), o = c.createOscillator(), wobble = c.createOscillator(), deep = c.createGain(), f = c.createBiquadFilter(), g = c.createGain(), hz = (230 + 50 * Math.random()) * high;
    o.type = 'sawtooth'; o.frequency.setValueAtTime(hz * 0.92, t); o.frequency.linearRampToValueAtTime(hz * 1.06, t + 0.12); o.frequency.linearRampToValueAtTime(hz * 0.85, t + long);
    wobble.frequency.value = 8.5; deep.gain.value = hz * 0.06; wobble.connect(deep).connect(o.frequency);
    f.type = 'bandpass'; f.Q.value = 2.2; f.frequency.setValueAtTime(600, t); f.frequency.linearRampToValueAtTime(1350 * high ** 0.5, t + 0.12); f.frequency.linearRampToValueAtTime(900, t + long);
    g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(vol, t + 0.06); g.gain.setValueAtTime(vol * 0.8, t + long - 0.18); g.gain.linearRampToValueAtTime(0.001, t + long);
    o.connect(f).connect(g).connect(this.out); for (const s of [o, wobble]) { s.start(t); s.stop(t + long + 0.02); }
  }

  // Water boiling off a fire.
  hiss() {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; f.type = 'highpass'; f.frequency.value = 2600;
    g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + 1.1);
    s.connect(f).connect(g).connect(this.out); s.start(t); s.stop(t + 1.2);
  }

  /** Skids on something firm: a short knock that small speakers can play too. */
  knock() {
    this.tone(210, 0.1, 0.3, 'triangle', 95); if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; f.type = 'bandpass'; f.frequency.value = 750; g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    s.connect(f).connect(g).connect(this.out); s.start(t, Math.random()); s.stop(t + 0.18);
  }

  /** An avalanche running out, after the bang. */
  rumble(vol) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; s.loop = true; f.type = 'lowpass'; f.frequency.value = 170;
    g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(0.9 * vol, t + 1.5); g.gain.exponentialRampToValueAtTime(0.001, t + 9);
    s.connect(f).connect(g).connect(this.out); s.start(t); s.stop(t + 9.2);
  }

  update(h, alive, warn, rain = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, set = (p, v) => p.setTargetAtTime(v, t, 0.08), on = alive ? 1 : 0;
    const load = 0.25 + h.lever * 0.75;
    set(this.lfo.frequency, 11 * h.rpm / Math.sqrt(AIRCRAFT[h.craft].look.scale) ** 3);
    set(this.slap.g.gain, on * load * 0.55); set(this.depth.gain, on * load * 0.5);
    set(this.slap.f.frequency, 180 + h.lever * 260 + h.vrs * 300);
    set(this.wind.g.gain, on * Math.min(0.3, h.airspeed * 0.007));
    set(this.rain.g.gain, rain * 0.09);
    if (warn && t > this.beepAt) { this.beepAt = t + 0.34; this.tone(warn === 'vrs' ? 520 : 880, 0.14, 0.07); }
  }
}
