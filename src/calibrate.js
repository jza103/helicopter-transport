// The VR calibration guide: measures the player's own hands on the cyclic, the pedals and the collective, and says which
// settings suit them. No drawing and no page code. The flight waits meanwhile, and its controls come back as they were.
import { LEVER, STICK } from './cockpit.js';
import { GROUPS, show } from './feel.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const item = key => GROUPS.flatMap(g => g.items).find(i => i.key === key);
const mean = a => a.reduce((n, v) => n + v, 0) / a.length;
/** The value that a share of all samples stays under. */
export const share = (a, k) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * k))];

export const STILL = { settle: 2, time: 8 }, SPAN = 8, REST = 1; // s
const FINER = 1.35; // how much finer and coarser the second and third round are
const BETTER = 0.87; // a setting must be this much quicker, and on most targets, before the guide advises it
const STAY = 0.5, GIVE_UP = 5; // s on a target before it counts, and s after which it counts as missed
const AIMS = {
  cyclic: { near: 0.05, home: [0, 0], at: [[0.35, 0], [-0.2, 0.25], [0.1, -0.4], [0, 0.15], [-0.5, -0.1], [0.2, 0.2]] },
  pedals: { near: 0.07, home: [0, 0], at: [[0.3, 0], [-0.2, 0], [0.5, 0], [0.15, 0], [-0.4, 0], [-0.15, 0]] },
  lever: { near: 0.05, home: [0, 0], at: [[0, 0.4], [0, -0.1], [0, 0.2], [0, -0.4], [0, 0.1], [0, -0.2]] }, // -1 is the bottom and 1 the top
};

export const STEPS = [
  { id: 'rest', name: 'Where the controls are', needs: [], about: 'Let both arms rest the way you could fly for an hour, elbows on your legs or armrests. Hold your right hand where you want the stick, and your left where you want the collective halfway up. Then squeeze both grips and hold them for a second.' },
  { id: 'still', name: 'Holding still', needs: ['cyclic', 'lever'], go: 'Hold both controls still and look far ahead, not at your hands.', about: 'Take hold of the cyclic and the collective, as in a calm hover. Then keep both hands still for ten seconds and look far ahead, not at your hands. This shows how much your hands move when you think they do not.' },
  { id: 'reach', name: 'Reach of the cyclic', needs: ['cyclic'], go: 'Move the stick as far forward, back, left and right as is comfortable. Do not twist.', about: 'Move the cyclic slowly as far forward, back, left and right as is comfortable, with your elbow resting. Try not to twist it. This shows how far you can reach, and how much your wrist twists without you wanting it.' },
  { id: 'twist', name: 'Reach of the pedals', needs: ['cyclic'], go: 'Twist the stick left and right as far as is comfortable.', about: 'Twist the cyclic like a jar lid, slowly, as far left and right as is comfortable.' },
  { id: 'span', name: 'Reach of the collective', needs: ['lever'], go: 'Move the collective down and up as far as is comfortable.', about: 'Move the collective slowly down and up, as far as is comfortable without leaning.' },
  { id: 'cyclic', name: 'Cyclic: too sensitive or not?', aim: true, needs: ['cyclic'], go: 'Put the white dot in the ring and hold it there.', about: 'Move the white dot into the yellow ring and hold it there, again and again. There are four rounds: your setting, a finer one, a coarser one and yours again. Try equally hard in each.' },
  { id: 'pedals', name: 'Pedals: too sensitive or not?', aim: true, needs: ['cyclic'], go: 'Twist the stick to put the dot in the ring.', about: 'The same with the pedals: twist the stick to bring the dot into the ring and hold it there. Four rounds.' },
  { id: 'lever', name: 'Collective: too sensitive or not?', aim: true, needs: ['lever'], go: 'Move the collective to put the dot in the ring.', about: 'The same with the collective: up and down. Four rounds.' },
];
const ROUNDS = ['your setting', 'finer', 'coarser', 'your setting again'];

/** What four rounds on targets say. Each round is a list of { time, past } for the same targets in the same order. */
export function judge(rounds) {
  const t = rounds.map(r => mean(r.map(a => a.time))), own = rounds[0].map((a, i) => (a.time + rounds[3][i].time) / 2), base = mean(own);
  const wins = n => t[n] < base * BETTER && rounds[n].filter((a, i) => a.time < own[i]).length >= Math.ceil(own.length * 0.6);
  const best = wins(1) && (t[1] <= t[2] || !wins(2)) ? 'finer' : wins(2) ? 'coarser' : 'keep';
  return { best, base, quicker: 1 - t[best === 'coarser' ? 2 : 1] / base, learned: 1 - t[3] / t[0], past: [...rounds[0], ...rounds[3]].filter(a => a.past).length, of: own.length * 2 };
}

export class Calibration {
  /** input and pit: the controls. save: called after a setting has changed. */
  constructor(input, pit, save = () => {}) { Object.assign(this, { input, pit, save }); this.on = false; this.data = {}; this.used = {}; this.home(); }
  home() { this.at = null; this.phase = 'home'; this.pit.trying = null; }
  get step() { return STEPS[this.at] ?? null; }

  /** Starts and ends with the guide's screen. Whatever was held in flight is given back. */
  sit(on) {
    if (on === this.on) return; this.on = on; const { input, pit } = this;
    if (on) { this.kept = { lever: input.lever, trim: { ...input.trim }, raw: { ...pit.raw } }; Object.assign(input.trim, { fwd: 0, right: 0, yaw: 0 }); pit.raw = { fwd: 0, right: 0, twist: 0 }; pit.wrote = undefined; }
    else {
      pit.holds.left = pit.holds.right = pit.freed = null; input.lever = this.kept.lever; Object.assign(input.trim, this.kept.trim); pit.raw = this.kept.raw; pit.wrote = undefined;
      if (this.phase === 'run') this.phase = 'ready'; pit.trying = null;
    }
  }

  /** One step by itself, or all of them from the first. */
  open(i, all = false) { this.at = i; this.all = all; this.phase = 'ready'; this.pit.trying = null; this.pit.next = false; }
  skip() { this.follow(); }
  follow() { this.pit.trying = null; if (this.all && this.at + 1 < STEPS.length) this.open(this.at + 1, true); else { this.at = null; this.phase = 'result'; } }

  missing() { return this.step.needs.filter(n => !this.pit.holder(n)); }
  start() {
    if (this.phase !== 'ready' || this.missing().length) return false;
    this.phase = 'run'; this.time = 0; this.log = { fwd: [], right: [], twist: [], y: [], dt: [] }; this.ends = null;
    if (this.step.aim) { this.round = 0; this.rounds = []; this.begin(); } else this.recenter();
    return true;
  }
  recenter() { const { pit, input } = this; pit.raw = { fwd: 0, right: 0, twist: 0 }; for (const s of ['left', 'right']) pit.regrip(s, { raw: { ...pit.raw }, lever: input.lever }); }

  /** The setting for how far a hand moves, by control. */
  key(what) { return { cyclic: this.input.settings.vrWrist ? 'vrTilt' : 'vrReach', pedals: 'vrTwist', lever: 'vrTravel' }[what]; }
  round10(key, v) { const i = item(key); return clamp(Math.round(v * i.scale / i.step) * i.step, i.min, i.max) / i.scale; }

  /* ---- Targets ---- */
  begin() {
    const key = this.key(this.step.id), v = this.input.feel[key], k = [1, FINER, 1 / FINER, 1][this.round];
    this.pit.trying = { [key]: this.round10(key, v * k) };
    // The same hand goes on from the same place with the new setting.
    for (const s of ['left', 'right']) this.pit.regrip(s, { raw: { ...this.pit.raw }, lever: this.input.lever });
    this.hits = []; this.count = -1; this.aim(AIMS[this.step.id].home);
  }
  aim(to) { this.target = to; this.from = this.dot(); this.waited = this.inside = 0; this.past = false; }
  /** Where the control is now, as a place on the target board: right and up, -1 to 1. */
  dot() { const i = this.input; return this.step?.id === 'lever' || this.step?.id === 'span' ? [0, i.lever * 2 - 1] : this.step?.id === 'pedals' || this.step?.id === 'twist' ? [i.yaw, 0] : [i.right, i.fwd]; }
  chase(dt) {
    const a = AIMS[this.step.id], [x, y] = this.dot(), [tx, ty] = this.target, off = Math.hypot(x - tx, y - ty), dx = tx - this.from[0], dy = ty - this.from[1], far = Math.hypot(dx, dy);
    this.waited += dt; this.near = off < a.near; this.inside = this.near ? this.inside + dt : 0;
    if (far > 0.01 && ((x - this.from[0]) * dx + (y - this.from[1]) * dy) / far > far + a.near) this.past = true;
    const hit = this.inside >= STAY, out = this.count >= 0 && this.waited >= GIVE_UP; if (!hit && !out) return; // the way back to the middle does not count, and has all the time it needs
    this.pit.pulse(this.pit.holder(this.step.needs[0]), hit ? 0.5 : 0.2, 30);
    if (this.count >= 0) this.hits.push({ time: hit ? this.waited - STAY : GIVE_UP, past: this.past });
    if (++this.count < a.at.length) { const [px, py] = a.at[this.count], r = this.round; return this.aim([px * (r % 2 ? -1 : 1), py * (r > 1 ? -1 : 1) * (this.step.id === 'lever' && r % 2 ? -1 : 1)]); }
    this.rounds.push(this.hits); if (++this.round < 4) return this.begin();
    this.data[this.step.id] = { ...judge(this.rounds), from: this.input.feel[this.key(this.step.id)] }; delete this.used[this.key(this.step.id)]; this.follow();
  }

  /* ---- Each frame, after the controls ---- */
  update(dt) {
    const { pit } = this, next = pit.next; pit.next = false; if (!this.on || !this.step) return;
    const id = this.step.id, { left, right } = pit.hands;
    if (id === 'rest') return this.resting(dt);
    if (this.phase === 'ready') { if (next) this.start(); return; }
    if (this.missing().length) { // let go, so it starts over when the hand is back
      this.phase = 'ready'; pit.trying = null; return;
    }
    if (this.step.aim) return this.chase(dt);
    this.time += dt; const w = pit.want, l = this.log; if ((id !== 'span' && !w) || !left || !right) return;
    if (id === 'still') {
      if (this.time > STILL.settle) { l.fwd.push(w.fwd); l.right.push(w.right); l.twist.push(w.twist * this.input.feel.vrTwist); l.y.push(left.p[1]); l.dt.push(dt); }
      if (this.time > STILL.settle + STILL.time) { this.data.still = { ...stillness(l), full: this.input.feel[this.key('cyclic')] }; this.fresh('vrCyclicDead', 'vrSmooth', 'vrTwistDead', 'vrLeverDead'); this.follow(); }
      return;
    }
    const e = (this.ends ??= { fwd: [0, 0], right: [0, 0], twist: [0, 0], y: [left.p[1], left.p[1]] }), grow = (k, v) => { e[k][0] = Math.min(e[k][0], v); e[k][1] = Math.max(e[k][1], v); };
    if (w) { grow('fwd', w.fwd); grow('right', w.right); grow('twist', w.twist); } grow('y', left.p[1]);
    if (id === 'reach' && w && Math.hypot(w.fwd, w.right) <= 1) l.twist.push(Math.abs(w.twist * this.input.feel.vrTwist));
    if (this.time < SPAN || this.wanting()) return;
    const f = this.input.feel, side = [e.fwd, e.right].flat().map(Math.abs);
    if (id === 'reach') { this.data.reach = { far: Math.min(...side) * f[this.key('cyclic')], twist: share(l.twist.length ? l.twist : [0], 0.9) }; this.fresh(this.key('cyclic'), 'vrTwistDead'); }
    if (id === 'twist') { this.data.twist = { far: Math.min(-e.twist[0], e.twist[1]) * f.vrTwist }; this.fresh('vrTwist'); }
    if (id === 'span') { this.data.span = { far: e.y[1] - e.y[0] }; this.fresh('vrTravel'); }
    this.follow();
  }
  fresh(...keys) { for (const k of keys) delete this.used[k]; }
  /** What is still to be done before a reach can be measured, or nothing. */
  wanting() {
    const e = this.ends, id = this.step.id; if (!e) return 'Move it';
    if (id === 'span') return e.y[1] - e.y[0] < 0.08 ? 'Move it further' : null;
    if (id === 'twist') return e.twist[0] > -0.25 ? 'Also twist left' : e.twist[1] < 0.25 ? 'Also twist right' : null;
    return e.fwd[1] < 0.25 ? 'Also go forward' : e.fwd[0] > -0.25 ? 'Also go back' : e.right[0] > -0.25 ? 'Also go left' : e.right[1] < 0.25 ? 'Also go right' : null;
  }
  /** Both grips held: the controls come to where the hands are. */
  resting(dt) {
    const { left, right } = this.pit.hands, on = left?.squeeze > 0.6 && right?.squeeze > 0.6; if (!on) { this.phase = 'ready'; this.log = { l: [], r: [] }; this.time = 0; return; }
    this.phase = 'run'; this.time += dt; this.log.l.push(left.p[1]); this.log.r.push(right.p[1]); if (this.time < REST) return;
    const f = this.input.feel, to = { vrStickHigh: this.round10('vrStickHigh', share(this.log.r, 0.5) - STICK[1]), vrLeverHigh: this.round10('vrLeverHigh', share(this.log.l, 0.5) - LEVER[1] - f.vrTravel / 2) };
    this.data.rest = { from: { vrStickHigh: f.vrStickHigh, vrLeverHigh: f.vrLeverHigh }, to }; this.pit.pulse(null, 0.6, 60);
    // At once, because how steady a hand is depends on how it rests. The results can put it back.
    for (const k in to) { this.used[k] = f[k]; f[k] = to[k]; } this.save(); this.follow();
  }

  /* ---- Words ---- */
  /** Which controls still have to be taken. */
  takes() { const m = this.missing(); return m.length ? `Take hold of the ${m.map(n => (n === 'lever' ? 'collective with your left hand' : 'cyclic with your right hand')).join(' and the ')}.` : ''; }
  /** What the sign in front of the player says. */
  get sign() {
    const s = this.step; if (!s) return ''; if (s.id === 'rest') return this.phase === 'run' ? 'Hold it there' : 'Let your arms rest. Then squeeze both grips for a second.';
    if (this.phase === 'ready') return this.takes() || `${s.name}${s.name.endsWith('?') ? '' : '.'} Press A or X to start.`;
    if (s.aim) return this.count < 0 ? `Round ${this.round + 1} of 4, ${ROUNDS[this.round]}. Back to the middle first.` : s.go;
    return this.time > 2 && s.id !== 'still' && this.time > SPAN ? this.wanting() ?? s.go : s.go;
  }
  /** How far along this step is, 0 to 1. */
  get done() { const s = this.step; if (!s || this.phase !== 'run') return 0; if (s.aim) return (this.round + (Math.max(0, this.count) + 1) / 7) / 4; return Math.min(1, this.time / (s.id === 'rest' ? REST : s.id === 'still' ? STILL.settle + STILL.time : SPAN)); }

  /* ---- What it found ---- */
  /** Everything found so far: { name, text, key, to } with a key only where another value is advised. */
  findings() {
    const d = this.data, f = this.input.feel, out = [], best = {}, was = k => this.used[k] ?? f[k], say = (k, v) => show(item(k), v), cm = m => `${(m * 100).toFixed(1)} cm`;
    const add = (name, text, key, to) => { const from = key && was(key); out.push(key && Math.abs(to - from) > 1e-6 ? { name, text, key, from, to } : { name, text }); };
    for (const [id, name, key, reach, slow, quick] of [['cyclic', 'Cyclic: sensitivity', this.key('cyclic'), d.reach], ['pedals', 'Pedals: sensitivity', 'vrTwist', d.twist], ['lever', 'Collective: sensitivity', 'vrTravel', d.span]]) {
      const j = d[id]; if (!j && !reach) continue;
      const now = was(key), text = []; let to = now;
      if (j) {
        const than = Math.round(j.quicker * 100);
        if (j.best === 'finer') { to = j.from * FINER; text.push(`Too sensitive for you: with a finer setting you were ${than}% quicker on the targets.`); }
        else if (j.best === 'coarser') { to = j.from / FINER; text.push(`Not sensitive enough for you: with a coarser setting you were ${than}% quicker on the targets.`); }
        else text.push('The setting suits you: neither a finer nor a coarser one was clearly better. What helps now is practice.');
        text.push(j.past ? `With your own setting you went past ${j.past} of ${j.of} targets.` : 'With your own setting you never went past a target.');
        if (j.learned > 0.1) text.push(`Your last round was ${Math.round(j.learned * 100)}% quicker than your first with the same setting, so practice is working.`);
      }
      if (reach) {
        const far = say(key, reach.far); text.push(`You reach ${far} comfortably, and full travel needs ${say(key, now)}.`);
        if (to > reach.far) { to = Math.min(to, reach.far); text.push(to < now ? 'A shorter travel lets you reach all of it.' : 'Finer than your reach would not help.'); }
      }
      add(name, text.join(' '), key, (best[id] = this.round10(key, to)));
    }
    const s = d.still;
    if (s) {
      // The same wandering is a smaller share of the stick once its travel is longer.
      const k = s.full / (best.cyclic ?? was(this.key('cyclic'))), move = s.move * k, shake = s.shake * k, dead = was('vrCyclicDead'), need = Math.min(0.1, Math.ceil(move * 125) / 100), moved = this.input.settings.vrWrist ? `${(s.move * s.full).toFixed(1)}°` : cm(s.move * s.full);
      const low = move <= dead;
      add('Cyclic: dead zone', `Held still, your hand wandered ${moved}, which is ${(move * 100).toFixed(1)}% of full stick. ${low && dead - need <= 0.03 ? 'The dead zone covers that.' : low ? 'The dead zone is larger than you need, and a smaller one answers sooner.' : 'A dead zone that size keeps the stick quiet around its trim.'}`, 'vrCyclicDead', low && dead - need <= 0.03 ? dead : need);
      const smooth = was('vrSmooth'), calm = clamp(Math.ceil(shake / 0.2 * 100) / 100, 0, 0.12), more = calm > smooth + 0.015, less = smooth > 0.08 && calm < smooth - 0.04;
      add('Cyclic: smoothing', more ? 'Your hand trembles a little. More smoothing takes that out, and answers slightly later.' : less ? 'Your hand is steadier than the smoothing allows for. Less of it answers sooner.' : 'Your hand hardly trembles, so more smoothing would only add delay.', 'vrSmooth', more ? calm : less ? Math.max(0.04, calm) : smooth);
      const l = s.lift, slack = was('vrLeverDead'), ask = l > 0.003 ? Math.min(0.015, Math.ceil(l * 1250) / 1000) : 0;
      add('Collective: dead zone', `Held still, your hand wandered ${cm(l)}. ${ask > slack ? 'A small dead zone keeps the collective where you put it.' : slack - ask > 0.004 ? 'You need less of a dead zone than you have.' : ask ? 'The dead zone covers that.' : 'That is steady enough without a dead zone.'}`, 'vrLeverDead', ask > slack || slack - ask > 0.004 ? ask : slack);
    }
    if (s || d.reach) {
      const dead = was('vrTwistDead'), a = s?.twist ?? 0, b = d.reach?.twist ?? 0, need = clamp(Math.ceil(Math.max(a * 1.25, b * 1.1) * 2) / 2, 1, 10), more = need > dead, less = s && d.reach && need < dead - 1.5;
      add('Pedals: dead zone', `${s ? `Held still, your wrist turned ${a.toFixed(1)}°. ` : ''}${d.reach ? `While you moved the stick it turned ${b.toFixed(1)}° without you wanting it. ` : ''}${more ? 'A larger dead zone stops the nose from wandering then.' : less ? 'You can do with a smaller dead zone, so the pedals answer sooner.' : 'The dead zone covers that.'}`, 'vrTwistDead', more || less ? need : dead);
    }
    if (d.rest) for (const [k, name] of [['vrStickHigh', 'Cyclic: height'], ['vrLeverHigh', 'Collective: height']]) add(name, 'Moved to where your hand rests.', k, d.rest.to[k]);
    return out;
  }
  isUsed(x) { return x.key in this.used; }
  /** Takes a suggestion, or puts back what was there before. */
  use(x, on = !this.isUsed(x)) {
    if (!x.key || on === this.isUsed(x)) return; const f = this.input.feel;
    if (on) { this.used[x.key] = f[x.key]; f[x.key] = x.to; } else { f[x.key] = this.used[x.key]; delete this.used[x.key]; }
    this.save();
  }
}

/** How much the hands moved while they were meant to be still: shares of full stick, degrees, and meters. */
export function stillness({ fwd, right, twist, y, dt }) {
  const mid = a => share(a, 0.5), around = a => { const m = mid(a); return a.map(v => Math.abs(v - m)); }, mf = mid(fwd), mr = mid(right);
  // What is quicker than about three times a second is trembling, and smoothing can take it out. Wandering it cannot.
  const wide = Math.max(1, Math.round(0.15 / (mean(dt) || 1 / 72))), rough = a => { let n = 0, sum = 0; for (let i = wide; i < a.length - wide; i++) { sum += (a[i] - mean(a.slice(i - wide, i + wide + 1))) ** 2; n++; } return n ? sum / n : 0; };
  return { move: share(fwd.map((v, i) => Math.hypot(v - mf, right[i] - mr)), 0.95), shake: Math.sqrt(rough(fwd) + rough(right)), twist: share(around(twist), 0.95), lift: share(around(y), 0.95) };
}
