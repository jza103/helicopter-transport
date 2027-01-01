// The VR calibration guide: measures the player's own hands on the cyclic, the pedals and the collective, and says which
// settings suit them. No drawing and no page code. The flight waits meanwhile, and its controls come back as they were.
import { LEVER, STICK } from './cockpit.js';
import { GROUPS, show } from './feel.js';
import { valueIn } from './presets.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const item = key => GROUPS.flatMap(g => g.items).find(i => i.key === key);
const mean = a => a.reduce((n, v) => n + v, 0) / a.length;
/** The value that a share of all samples stays under. */
export const share = (a, k) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * k))];

export const STILL = { settle: 2, time: 8 }, REST = 1; // s
// Following a dot. Its moves are as large and as quick as the coach's in the drills: in a hover the stick stays within 6%
// of the middle half of the time and within 14% nearly always, while slowing down takes up to about 30%.
export const ROUND = { learn: 12, calm: [12, 24, 32, 42], time: 42 }; // s: getting used to the setting, then hover, slowing down, hover
const PATHS = { // the size of the moves in a hover and while slowing down, how close is on the dot, and half of what the board shows
  cyclic: { small: 0.1, large: 0.3, near: 0.03, wide: 0.42 }, pedals: { small: 0.08, large: 0.2, near: 0.03, wide: 0.28 }, lever: { small: 0.05, large: 0.16, near: 0.02, wide: 0.24 }, // the collective counts from -1 to 1
};
const STEP_BY = 1.5, MOST = STEP_BY ** 3; // how much finer or coarser each next setting is, and the finest it tries
const BETTER = 0.9; // the error must shrink this much before another setting is better
const ENOUGH = 0.5; // the share of full travel that must be in easy reach. The coach needs less than a third.
/** Settings the guide may advise, apart from the heights. */
const ADVISED = ['vrReach', 'vrTilt', 'vrTwist', 'vrTravel', 'vrCyclicDead', 'vrSmooth', 'vrTwistDead', 'vrLeverDead'];

export const STEPS = [
  { id: 'rest', name: 'Where the controls are', needs: [], about: 'Let both arms rest the way you could fly for an hour, elbows on your legs or armrests. Hold your right hand where you want the stick, and your left where you want the collective halfway up. Then squeeze both grips and hold them for a second.' },
  { id: 'still', name: 'Holding still', needs: ['cyclic', 'lever'], go: 'Hold both controls still and look far ahead, not at your hands.', about: 'Take hold of the cyclic and the collective, as in a calm hover. Then keep both hands still for ten seconds and look far ahead, not at your hands. This shows how much your hands move when you think they do not.' },
  { id: 'reach', name: 'Reach of the cyclic', needs: ['cyclic'], go: 'As far forward, back, left and right as is comfortable, without twisting.', about: 'Move the cyclic slowly as far forward, back, left and right as is comfortable, with your elbow resting. Try not to twist it. Take all the time you need, and press A or X when you have been to all four sides.' },
  { id: 'twist', name: 'Reach of the pedals', needs: ['cyclic'], go: 'Twist as far left and right as is comfortable.', about: 'Twist the cyclic like a jar lid, slowly, as far left and right as is comfortable. Press A or X when you have been to both ends.' },
  { id: 'span', name: 'Reach of the collective', needs: ['lever'], go: 'As far down and up as is comfortable.', about: 'Move the collective slowly down and up, as far as is comfortable without leaning. Press A or X when you have been to both ends.' },
  { id: 'cyclic', name: 'Cyclic: too sensitive or not?', aim: true, needs: ['cyclic'], go: 'Keep the white dot on the yellow one.', about: 'Follow the yellow dot with the white one. It moves as your stick would: small and slow as in a hover, then larger as when you slow down, then small again. Calm and close is what counts, not speed. Each round has another setting and starts with 12 seconds to get used to it. Three to six rounds of 42 seconds.' },
  { id: 'pedals', name: 'Pedals: too sensitive or not?', aim: true, needs: ['cyclic'], go: 'Twist the stick to keep the white dot on the yellow one.', about: 'The same with the pedals: twist the stick to follow the yellow dot. Three to six rounds of 42 seconds.' },
  { id: 'lever', name: 'Collective: too sensitive or not?', aim: true, needs: ['lever'], go: 'Move the collective to keep the white dot on the yellow one.', about: 'The same with the collective: follow the yellow dot up and down. Three to six rounds of 42 seconds.' },
];

/** Where the dot to follow is after t seconds of a round, -1 to 1 to the right and up. Every round is as hard, but turned another way. */
export function pathOf(what, round, t) {
  const p = PATHS[what], [, a, b] = ROUND.calm, ease = v => { const k = clamp(v / 2, 0, 1); return k * k * (3 - 2 * k); };
  const size = (p.small + (p.large - p.small) * ease(t - a) * (1 - ease(t - b + 2))) * ease(t);
  const x = size * (0.65 * Math.sin(t * 0.75) + 0.35 * Math.sin(t * 1.3)) * (round % 2 ? -1 : 1), y = size * (0.65 * Math.sin(t * 0.6 + 0.4) + 0.35 * Math.sin(t * 1.1)) * (round % 4 > 1 ? -1 : 1);
  return what === 'cyclic' ? [x, y] : what === 'lever' ? [0, x] : [x, 0];
}
/**
 * How far the dot was off in the hover and in the larger moves. Everybody follows a little late, with any setting, and that
 * is no lack of control. So the path is compared as late as fits best, up to half a second. notes: [time, right, up].
 */
export function errorsOf(what, round, notes) {
  let best = null; const [from, a, b] = ROUND.calm;
  for (let late = 0; late <= 0.5; late += 0.05) {
    const out = { calm: [], large: [] }; let sum = 0;
    for (const [t, x, y] of notes) { if (t < from) continue; const [tx, ty] = pathOf(what, round, t - late), e = Math.hypot(x - tx, y - ty); (t < a || t > b ? out.calm : out.large).push(e); sum += e; }
    if (!best || sum < best.sum) best = { ...out, sum };
  }
  return best;
}
/** How large the error of one round was, as a share of the moves themselves. Most of it is the hover, where it matters most. */
export function scoreOf(what, { calm, large }) {
  // The error that is only passed one fifth of the time: one good moment does not help, and steady hands do.
  const p = PATHS[what], hover = share(calm, 0.8), slowing = share(large, 0.8); return { hover, slowing, score: (2 * hover / p.small + slowing / p.large) / 3 };
}
const better = (a, b) => a.score < b.score * BETTER;
/** The best of all rounds so far. Your own setting counts with its better round, so that getting better with practice is not taken for a better setting. */
export function judge(rounds) {
  const own = rounds.filter(r => r.k === 1), base = own.reduce((a, b) => (b.score < a.score ? b : a)), top = rounds.filter(r => r.k !== 1).sort((a, b) => a.score - b.score)[0];
  return { best: top && better(top, base) ? top : base, own: base, learned: own.length > 1 ? 1 - own[1].score / own[0].score : 0 };
}
/** Which setting to try next, as a multiple of the player's own, or null at the end. `can` says whether the setting goes that far. */
export function nextTry(rounds, can = () => true) {
  if (rounds.length < 2) { const k = [1, STEP_BY][rounds.length]; return k === 1 || can(k) ? k : 1 / STEP_BY; }
  const last = rounds.at(-1), before = rounds.filter(r => r.k === (last.k > 1 ? last.k / STEP_BY : last.k * STEP_BY))[0] ?? rounds[0];
  if (last.k === 1) return null;
  if (better(last, before)) { const k = last.k > 1 ? last.k * STEP_BY : last.k / STEP_BY; if (k <= MOST * 1.001 && k >= 1 / MOST && can(k)) return k; }
  else if (last.k === STEP_BY && can(1 / STEP_BY)) return 1 / STEP_BY;
  return judge(rounds).best.k === 1 ? null : 1; // your own once more, before the guide advises another
}

export class Calibration {
  /** input and pit: the controls. save: called after a setting has changed. */
  constructor(input, pit, save = () => {}) { Object.assign(this, { input, pit, save }); this.on = false; this.data = {}; this.used = {}; this.rounds = []; this.home(); }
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
  open(i, all = false) { this.at = i; this.all = all; this.rounds = []; this.phase = 'ready'; this.pit.trying = null; this.pit.next = false; }
  skip() { this.follow(); }
  follow() { this.pit.trying = null; if (this.all && this.at + 1 < STEPS.length) this.open(this.at + 1, true); else { this.at = null; this.phase = 'result'; } }

  missing() { return this.step.needs.filter(n => !this.pit.holder(n)); }
  start() {
    if (this.phase !== 'ready' || this.missing().length) return false;
    this.phase = 'run'; this.time = 0; this.log = { fwd: [], right: [], twist: [], y: [], dt: [] }; this.ends = null; this.pit.next = false;
    if (this.step.aim) this.begin(); else this.recenter();
    return true;
  }
  recenter() { const { pit, input } = this; pit.raw = { fwd: 0, right: 0, twist: 0 }; for (const s of ['left', 'right']) pit.regrip(s, { raw: { ...pit.raw }, lever: input.lever }); }

  /** The setting for how far a hand moves, by control. */
  key(what) { return { cyclic: this.input.settings.vrWrist ? 'vrTilt' : 'vrReach', pedals: 'vrTwist', lever: 'vrTravel' }[what]; }
  round10(key, v) { const i = item(key); return clamp(Math.round(v * i.scale / i.step) * i.step, i.min, i.max) / i.scale; }

  /* ---- Following the dot ---- */
  get round() { return this.rounds.length; }
  value(k) { const key = this.key(this.step.id); return this.round10(key, this.input.feel[key] * k); }
  /** The next round, or the one that was broken off when a hand let go. */
  begin() {
    const key = this.key(this.step.id), can = k => { const v = this.input.feel[key] * k, i = item(key); return v * i.scale <= i.max * 1.01 && v * i.scale >= i.min * 0.99; };
    this.k = nextTry(this.rounds, can);
    if (this.k === null) { this.data[this.step.id] = { ...judge(this.rounds), from: this.input.feel[key] }; delete this.used[key]; return this.follow(); }
    this.pit.trying = { [key]: this.value(this.k) };
    // The same hand goes on from the same place with the new setting.
    for (const s of ['left', 'right']) this.pit.regrip(s, { raw: { ...this.pit.raw }, lever: this.input.lever });
    this.time = this.inside = 0; this.target = [0, 0]; this.notes = []; this.waiting = true;
  }
  /** Where the control is now, as a place on the target board: right and up, -1 to 1. */
  dot() { const i = this.input; return this.step?.id === 'lever' || this.step?.id === 'span' ? [0, i.lever * 2 - 1] : this.step?.id === 'pedals' || this.step?.id === 'twist' ? [i.yaw, 0] : [i.right, i.fwd]; }
  get wide() { return PATHS[this.step?.id]?.wide ?? 1; }
  chase(dt) {
    const id = this.step.id, [x, y] = this.dot(), off = () => Math.hypot(x - this.target[0], y - this.target[1]), { near } = PATHS[id]; this.near = off() < near;
    // The clock waits in the middle until the player is there, and has held it a moment.
    if (this.waiting) { this.inside = off() < near * 1.5 ? this.inside + dt : 0; if (this.inside > 0.6) { this.waiting = false; this.pit.pulse(this.pit.holder(this.step.needs[0]), 0.5, 30); } return; }
    this.time += dt; this.target = pathOf(id, this.round, this.time); this.near = off() < near; this.notes.push([this.time, x, y]);
    if (this.time < ROUND.time) return;
    this.rounds.push({ k: this.k, value: this.value(this.k), ...scoreOf(id, errorsOf(id, this.round, this.notes)) }); this.pit.pulse(null, 0.5, 40); this.begin();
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
    // Only while the hand moves, so that a rest does not count as a quiet wrist.
    if (id === 'reach' && Math.hypot(w.fwd, w.right) <= 1.5 && !(Math.hypot(w.fwd - l.at?.fwd, w.right - l.at?.right) < 0.02)) { l.twist.push(Math.abs(w.twist * this.input.feel.vrTwist)); l.at = { ...w }; }
    // Only the player knows when it is as far as it goes, so only the button ends it.
    if (!next || this.wanting()) return;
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
    if (s.aim) return this.waiting ? `Round ${this.round + 1}: ${this.label()}. Go to the middle and hold it.` : this.time < ROUND.learn ? `${s.go} Getting used to it, this does not count yet.` : s.go;
    return s.id === 'still' ? s.go : `${s.go} ${this.far()}${this.wanting() ? '' : '. Press A or X when done.'}`;
  }
  label() { const k = this.k; return k === 1 ? (this.round ? 'your own setting again' : 'your own setting') : `${k > 1 ? 'finer' : 'coarser'}${k > STEP_BY * 1.01 || k < 0.99 / STEP_BY ? ' still' : ''}`; }
  /** How far the hand has been so far. */
  far() {
    const e = this.ends, id = this.step.id, f = this.input.feel; if (!e) return ''; if (id === 'span') return `${Math.round((e.y[1] - e.y[0]) * 100)} cm`;
    const key = id === 'twist' ? 'vrTwist' : this.key('cyclic'), i = item(key), n = v => `${Math.round(Math.abs(v) * f[key] * i.scale)}`, unit = i.unit === '°' ? '°' : ` ${i.unit}`;
    return id === 'twist' ? `Left ${n(e.twist[0])}${unit}, right ${n(e.twist[1])}${unit}` : `Forward ${n(e.fwd[1])}${unit}, back ${n(e.fwd[0])}${unit}, left ${n(e.right[0])}${unit}, right ${n(e.right[1])}${unit}`;
  }
  /** How far along this step is, 0 to 1. */
  get done() { const s = this.step; if (!s || this.phase !== 'run') return 0; if (s.aim) return this.time / ROUND.time; return s.id === 'rest' ? this.time / REST : s.id === 'still' ? Math.min(1, this.time / (STILL.settle + STILL.time)) : 0; }

  /* ---- What it found ---- */
  /** Everything found so far: { name, text, key, to } with a key only where another value is advised. */
  findings() {
    const d = this.data, f = this.input.feel, out = [], best = {}, was = k => this.used[k] ?? f[k], say = (k, v) => show(item(k), v), cm = m => `${(m * 100).toFixed(1)} cm`;
    const add = (name, text, key, to) => { const from = key && was(key); out.push(key && Math.abs(to - from) > 1e-6 ? { name, text, key, from, to } : { name, text }); };
    for (const [id, name, key, reach, slow, quick] of [['cyclic', 'Cyclic: sensitivity', this.key('cyclic'), d.reach], ['pedals', 'Pedals: sensitivity', 'vrTwist', d.twist], ['lever', 'Collective: sensitivity', 'vrTravel', d.span]]) {
      const j = d[id]; if (!j && !reach) continue;
      const now = was(key), text = []; let to = now;
      if (j) {
        const pc = v => `${(v * (id === 'lever' ? 50 : 100)).toFixed(1)}%`, b = j.best, full = { cyclic: 'full stick', pedals: 'full pedal', lever: 'the full travel' }[id];
        if (b.k === 1) text.push('The setting suits you: neither a finer nor a coarser one kept you clearly closer to the dot. What helps now is practice.');
        else { to = b.value; text.push(`${b.k > 1 ? 'Too sensitive for you' : 'Not sensitive enough for you'}: with ${say(key, to)} of travel your error was ${Math.round((1 - b.score / j.own.score) * 100)}% smaller.`); }
        text.push(`With your own setting you stayed within ${pc(j.own.hover)} of ${full} in the hover part and ${pc(j.own.slowing)} in the larger moves${b.k === 1 ? '' : `, and with the new one within ${pc(b.hover)} and ${pc(b.slowing)}`}.`);
        if (id === 'cyclic') text.push('In a calm hover the coach mostly moves it by about 6%.');
        if (j.learned > 0.1) text.push(`Your last round was ${Math.round(j.learned * 100)}% closer than your first with the same setting, so practice is working.`);
      }
      if (reach) {
        const all = to * ENOUGH <= reach.far; text.push(`You reach ${say(key, reach.far)} comfortably, which is ${Math.min(100, Math.round(reach.far / to * 100))}% of full travel. ${all ? 'That is plenty, because hovering and slowing down need about a third.' : 'That is too little, so the travel has to be shorter.'}`);
        if (!all) to = reach.far / ENOUGH;
      }
      add(name, text.join(' '), key, (best[id] = this.round10(key, to)));
    }
    const s = d.still;
    if (s) {
      // The same wandering is a smaller share of the stick once its travel is longer, or with Steady hand.
      const k = s.full / (best.cyclic ?? was(this.key('cyclic'))) / f.vrSteady, move = s.move * k, shake = s.shake * k, dead = was('vrCyclicDead'), need = Math.min(0.1, Math.ceil(move * 125) / 100), moved = this.input.settings.vrWrist ? `${(s.move * s.full).toFixed(1)}°` : cm(s.move * s.full);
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
  /** A control preset was picked: what was measured about sensitivity belonged to the settings before. */
  preset() { for (const k in this.used) if (ADVISED.includes(k)) delete this.used[k]; for (const k of ['cyclic', 'pedals', 'lever']) delete this.data[k]; }
  /** Whether the controls are as sensitive as the control preset that was picked last, and putting them back to that. */
  get plain() { return ADVISED.every(k => this.input.feel[k] === valueIn(this.input.settings.vrPreset, k)); }
  standard() { for (const k of ADVISED) this.input.feel[k] = valueIn(this.input.settings.vrPreset, k); this.fresh(...ADVISED); this.save(); }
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
