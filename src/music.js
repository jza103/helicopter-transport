// Plays the songs of songs.js: which one comes next, and their instruments, all synthesised.
// By itself it goes through the songs of the map in use, one running straight into the next. A song the player picks
// plays at once and goes round and round until something else is chosen.
import { SONGS, loopOf, notesOf, songById, songsOf } from './songs.js';

const AHEAD = 1.5; // seconds of notes handed to the audio clock ahead of time; a hidden page wakes only once a second
export const LOUDNESS = [0.2, 0.4, 0.7, 1, 1.4];

/** Which song sounds when. It knows no audio: `out` starts a song and gives back { note(n, when), stop() }. */
export class Jukebox {
  constructor(out, random = Math.random) { this.out = out; this.random = random; this.map = 'valley'; this.on = true; this.repeat = false; this.song = null; this.picked = false; this.due = null; this.last = {}; }

  /** The next of this map's songs, starting anywhere and then in turn. */
  upNext(map) {
    const own = songsOf(map), list = own.length ? own : songsOf('valley'), at = list.findIndex(s => s.id === this.last[map]);
    return list[at < 0 ? Math.floor(this.random() * list.length) : (at + 1) % list.length];
  }

  begin(song, now) {
    this.end();
    this.voice = this.out(); this.due = null; this.queue(song, now + 0.15);
  }

  /** The notes of a song from the moment `from`, on the instruments already playing. */
  queue(song, from) { this.song = song; this.last[song.map] = song.id; this.notes = notesOf(song); this.length = loopOf(song); this.i = 0; this.from = from; }

  end() { this.voice?.stop(); this.voice = null; this.song = null; }

  /** The player picks a song: music comes on if it was off. */
  play(id, now) { const song = songById(id); if (!song) return; this.on = true; this.picked = true; this.repeat = true; this.begin(song, now); }
  /** The one after the song that sounds, or the map's next. */
  skip(now) {
    const from = this.song ?? songById(this.last[this.map]), at = SONGS.indexOf(from);
    if (this.picked && at >= 0) return this.play(SONGS[(at + 1) % SONGS.length].id, now);
    this.on = true; this.begin(this.upNext(this.map), now);
  }
  stop() { this.on = false; this.picked = false; this.due = null; this.end(); }
  /** Music on again, with the map's own songs. */
  resume(now) { this.on = true; this.picked = false; this.repeat = false; this.begin(this.upNext(this.map), now); }

  tick(now, map) {
    if (map !== this.map) {
      this.map = map;
      // A map's own song does not go along to the next map. One the player picked plays on.
      if (!this.picked) { this.end(); this.due = null; }
    }
    if (!this.on) return;
    if (!this.song) {
      this.due ??= now + 1;
      if (now < this.due) return;
      this.picked = false; this.begin(this.upNext(map), now);
    }
    // After a long sleep, such as a hidden page, what was missed is dropped, not played all at once.
    for (;;) {
      while (this.i < this.notes.length && this.from + this.notes[this.i].at < now + AHEAD) { const n = this.notes[this.i++]; if (this.from + n.at > now - 0.1) this.voice.note(n, this.from + n.at); }
      // The next time through, or the next song, starts on the very beat where this one ends.
      if (this.i < this.notes.length || this.from + this.length >= now + AHEAD) return;
      this.queue(this.repeat ? this.song : this.upNext(this.map), this.from + this.length);
    }
  }
}

// Each instrument: waves as [shape, times the pitch, share], how fast it speaks, how long it rings after its note, how
// loud, and where the top is cut off. `decay` is for struck and plucked things, which die away however long the note is.
const VOICES = {
  pluck: { waves: [['sawtooth', 1, 0.5], ['triangle', 2, 0.3]], attack: 0.004, decay: 0.9, gain: 0.2, cut: 2200 },
  strings: { waves: [['triangle', 1, 1], ['sine', 3, 0.08]], attack: 0.006, decay: 0.8, gain: 0.11, cut: 1800 },
  flute: { waves: [['sine', 1, 1], ['triangle', 2, 0.07]], attack: 0.07, ring: 0.18, gain: 0.17, cut: 3000, vibrato: 5 },
  reed: { waves: [['square', 1, 0.35], ['triangle', 1.003, 0.6]], attack: 0.05, ring: 0.12, gain: 0.11, cut: 1500, vibrato: 5.5 },
  keys: { waves: [['sine', 1, 1], ['sine', 2, 0.25], ['triangle', 1.004, 0.3]], attack: 0.008, decay: 1.8, gain: 0.16, cut: 2600 },
  vibes: { waves: [['sine', 1, 1], ['sine', 4, 0.12]], attack: 0.004, decay: 1.6, gain: 0.17, cut: 5000, vibrato: 4 },
  bell: { waves: [['sine', 1, 1], ['sine', 2.76, 0.18], ['sine', 5.4, 0.05]], attack: 0.003, decay: 2.4, gain: 0.12, cut: 7000 },
  marimba: { waves: [['sine', 1, 1], ['sine', 4, 0.22]], attack: 0.003, decay: 0.45, gain: 0.24, cut: 4000 },
  kalimba: { waves: [['sine', 1, 1], ['sine', 5.9, 0.12], ['triangle', 2, 0.1]], attack: 0.003, decay: 0.8, gain: 0.18, cut: 4500 },
  pad: { waves: [['triangle', 0.998, 0.5], ['triangle', 1.003, 0.5]], attack: 0.5, ring: 0.8, gain: 0.09, cut: 1100 },
  bass: { waves: [['sine', 1, 1], ['triangle', 2, 0.18]], attack: 0.02, ring: 0.1, gain: 0.22, cut: 500 },
};

/** The instruments on a WebAudio context. Returns the `out` of a Jukebox, playing into `into`. */
export function instruments(c, into, noise) {
  // A short echo shared by everything, for some room around the notes.
  const echo = c.createDelay(1), back = c.createGain(), soft = c.createBiquadFilter(), wet = c.createGain();
  echo.delayTime.value = 0.31; back.gain.value = 0.28; soft.type = 'lowpass'; soft.frequency.value = 2000; wet.gain.value = 0.22;
  echo.connect(soft).connect(back).connect(echo); soft.connect(wet).connect(into);
  return () => {
    const bus = c.createGain(), send = c.createGain();
    bus.connect(into); bus.connect(send).connect(echo);
    const shape = (g, t, attack, peak, hold, fall) => {
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + attack);
      if (hold > attack) g.gain.setValueAtTime(peak, t + hold);
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(hold, attack) + fall);
      return t + Math.max(hold, attack) + fall;
    };
    const hit = (t, type, freq, vol, fall, q = 1) => {
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = noise; f.type = type; f.frequency.value = freq; f.Q.value = q;
      const end = shape(g, t, 0.003, vol, 0, fall);
      s.connect(f).connect(g).connect(bus); s.start(t, Math.random()); s.stop(end + 0.01);
    };
    const thump = (t, from, to, vol, fall) => {
      const o = c.createOscillator(), g = c.createGain();
      o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + fall);
      const end = shape(g, t, 0.004, vol, 0, fall);
      o.connect(g).connect(bus); o.start(t); o.stop(end + 0.01);
    };
    return {
      note(n, t) {
        const v = n.vel;
        if (n.voice === 'k') return thump(t, 120, 45, 0.28 * v, 0.18);
        if (n.voice === 'l') return thump(t, 150, 70, 0.3 * v, 0.35);
        if (n.voice === 'w') return hit(t, 'bandpass', 900, 0.2 * v, 0.07, 9);
        if (n.voice === 's') return hit(t, 'bandpass', 1900, 0.07 * v, 0.12);
        if (n.voice === 'h') return hit(t, 'highpass', 6000, 0.035 * v, 0.06);
        const i = VOICES[n.voice], f = c.createBiquadFilter(), g = c.createGain(), hz = 440 * 2 ** ((n.midi - 69) / 12);
        f.type = 'lowpass'; f.frequency.value = i.cut;
        const end = i.decay ? shape(g, t, i.attack, i.gain * v, 0, i.decay) : shape(g, t, i.attack, i.gain * v, n.len * 0.95, i.ring);
        f.connect(g).connect(bus);
        let wobble = null;
        if (i.vibrato && n.len > 0.4) {
          wobble = c.createOscillator(); wobble.frequency.value = i.vibrato; wobble.start(t); wobble.stop(end);
        }
        for (const [type, times, share] of i.waves) {
          const o = c.createOscillator(), part = c.createGain();
          o.type = type; o.frequency.value = hz * times; part.gain.value = share;
          if (wobble) { const deep = c.createGain(); deep.gain.value = hz * times * 0.004; wobble.connect(deep).connect(o.frequency); }
          o.connect(part).connect(f); o.start(t); o.stop(end + 0.01);
        }
      },
      stop() { bus.gain.setTargetAtTime(0, c.currentTime, 0.12); send.gain.setTargetAtTime(0, c.currentTime, 0.12); setTimeout(() => { bus.disconnect(); send.disconnect(); }, 900); },
    };
  };
}
