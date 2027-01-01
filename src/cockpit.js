// The VR cockpit's rules: what each hand holds, and what the stick, the collective, the pedals and the buttons make of it.
// No drawing and no headset code, so the tests can fly it. Everything is in meters from the pilot's eyes in the
// helicopter's own directions: x right, y up, z towards the tail. A hand is
// { p: [x, y, z], q: [x, y, z, w], tip: [x, y, z], squeeze, trigger, low, high, press, x, y }: where it is, how it is turned,
// where its fingertip is, how far each trigger is pulled, the lower and upper button, and the thumbstick. `slip` is how far
// it seems to have moved only because the headset found it again (see `caughtUp`).
import { trimmed } from './controls.js';
import { PANEL_Z } from './panel.js';
import { AIRCRAFT } from './aircraft.js';
import { FEEL_DEFAULTS, GROUPS, respond, applies } from './feel.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const RAD = Math.PI / 180;
const around = a => Math.atan2(Math.sin(a), Math.cos(a));

export const STICK = [0, -0.62, -0.38], LEVER = [-0.34, -0.74, -0.2], LAMP = [-0.375, -0.24, -0.6], KNOB = [0.225, -0.24, -0.6]; // the lamp and the mirror's knob stand on the two ends of the panel
const REACH = { cyclic: 0.14, lever: 0.14, lamp: 0.1, knob: 0.1 }; // how near a hand must be to take hold
export const STICK_ARM = 0.48, STICK_LEAN = 0.28; // m from the floor to the grip, and radians at full stick
/** What the cyclic does when it is let go. Real ones differ, so the player picks: see `force` in the Cockpit. */
export const CYCLICS = { stay: 'Stays there', force: 'Springs back to its trim', craft: 'Differs by helicopter' };
export const nextCyclic = now => { const all = Object.keys(CYCLICS); return all[(all.indexOf(now) + 1) % all.length]; };
const PULL = 0.07; // m a hand pulls a strap for one notch
// Steady hand: the stick may trail the hand by CATCH of its full travel at most. The hand's speed is taken over STEADY seconds,
// and by wrist 2° a second count as 1 cm/s.
const CATCH = 0.25, STEADY = 0.05, WRIST = 0.005;
const ZONE = 0.05, HOLD = 0.6, HOLD_TO_ADJUST = 0.3; // m, and seconds

/** What the thumbstick can change in flight while the upper button is held, by the control that the hand holds. */
const item = key => GROUPS.flatMap(g => g.items).find(i => i.key === key);
export const ADJUSTS = {
  cyclic: ['vrReach', 'vrTilt', 'vrCyclicCurve', 'vrSteady', 'vrSteadyFrom', 'vrCyclicDead', 'vrSmooth', 'vrSlide', 'vrTwist', 'vrTwistCurve', 'vrTwistDead', 'vrStickHigh', 'vrStickFeel', 'vrHaptic'].map(item),
  lever: ['vrHaptic', 'vrTravel', 'vrLeverDead', 'vrLeverHigh', 'vrPedalTrim', 'vrAimSpeed', 'vrSeatUp', 'vrSeatBack', 'vrScreen'].map(item),
  foot: ['vrTurn', 'vrTurnCurve', 'vrHaptic'].map(item),
};

/** The buttons in the cockpit: a fingertip on one, then the trigger. `set` moves something for as long as the trigger stays pulled. */
export const BUTTONS = [
  { id: 'hook', name: 'Hook', at: [-0.42, -0.362, -0.655], color: 0xd9412b },
  { id: 'light', name: 'Light', at: [-0.345, -0.362, -0.655], color: 0xf2c230 },
  { id: 'sling', name: 'Screen', at: [-0.42, -0.434, -0.655], color: 0x2f7e94 },
  { id: 'heat', name: 'Infrared', at: [-0.345, -0.434, -0.655], color: 0xe9f0f2 },
  { id: 'tablet', name: 'Tablet', at: [-0.42, -0.506, -0.655], color: 0x2f7e94 },
  { id: 'mirror', name: 'Mirror', at: [-0.345, -0.506, -0.655], color: 0x2f7e94 },
  { id: 'freeze', name: 'Freeze', at: [-0.42, -0.578, -0.655], color: 0x7fd0e8 },
  { id: 'clear', name: 'Trim off', at: [-0.345, -0.578, -0.655], color: 0xf7ecd8 },
  { id: 'out', name: 'Get out', at: [-0.42, -0.650, -0.655], color: 0x6b8f5a },
  { id: 'pause', name: 'Menu', at: [-0.345, -0.650, -0.655], color: 0xf7ecd8, always: true },
  { id: 'leverUp', name: 'Lever up', at: [-0.56, -0.6, -0.26], color: 0xe8782a, set: 'vrLeverHigh', way: 1, always: true, flat: true },
  { id: 'leverDown', name: 'Lever down', at: [-0.56, -0.6, -0.17], color: 0xe8782a, set: 'vrLeverHigh', way: -1, always: true, flat: true },
  { id: 'seatUp', name: 'Seat up', at: [-0.64, -0.6, -0.26], color: 0x2f7e94, set: 'vrSeatUp', way: 1, always: true, flat: true },
  { id: 'seatDown', name: 'Seat down', at: [-0.64, -0.6, -0.17], color: 0x2f7e94, set: 'vrSeatUp', way: -1, always: true, flat: true },
  { id: 'live', name: 'Settings', at: [-0.56, -0.6, -0.08], color: 0x7fd0e8, flat: true },
  { id: 'centre', name: 'Center me', at: [-0.64, -0.6, -0.08], color: 0xf7ecd8, always: true, flat: true },
];
const LIMIT = { vrLeverHigh: 0.3, vrSeatUp: 0.3 }, ADJUST = 0.08; // m, and m per second

/* ---- Turning a hand ---- */
const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const back = q => [-q[0], -q[1], -q[2], q[3]];
/** How far a hand has turned since it took hold, in degrees: leaned forward, leaned right, and twisted right like a jar lid. */
export function turnOf(from, to) {
  let q = mul(to, back(from)); if (q[3] < 0) q = q.map(v => -v);
  const n = Math.hypot(q[1], q[3]) || 1, twist = [0, q[1] / n, 0, q[3] / n], lean = mul(q, back(twist));
  const s = Math.hypot(lean[0], lean[2]), k = s > 1e-6 ? 2 * Math.atan2(s, lean[3]) / s / RAD : 0;
  return { fwd: -lean[0] * k, right: -lean[2] * k, twist: -2 * Math.atan2(twist[1], twist[3]) / RAD };
}

/** Turns a direction by a rotation. */
const spin = (q, v) => { const r = mul(mul(q, [...v, 0]), back(q)); return [r[0], r[1], r[2]]; };
/**
 * Where something held in the hand points, from where it pointed when the hand took hold. It turns with the hand as if it
 * were stuck to it, so it always goes where the hand does. yaw is to the left, pitch is up, both in radians.
 */
export function aimOf(from, to, { yaw, pitch }) {
  const flat = Math.cos(pitch), d = spin(mul(to, back(from)), [-Math.sin(yaw) * flat, Math.sin(pitch), -Math.cos(yaw) * flat]);
  // Close to straight down there is no left or right, so the last direction stays.
  return { yaw: Math.hypot(d[0], d[2]) > 0.05 ? Math.atan2(-d[0], -d[2]) : yaw, pitch: Math.asin(clamp(d[1], -1, 1)) };
}

/**
 * A controller that the headset's cameras lose, low beside the seat for one, stands still or drifts, and leaps to its real
 * place once they see it again. This says how far, so that what the hand holds does not leap along. `seen` is kept by the
 * caller for each hand, `lost` is what the headset says about it.
 */
export function caughtUp(seen, p, lost, dt) {
  const was = seen.p, d = was ? apart(p, was) : 0; seen.p = [...p];
  seen.blind = lost ? (seen.blind ?? 0) + dt : 0; seen.back = lost ? BACK : Math.max(0, (seen.back ?? 0) - dt);
  return was && (d > 0.02 + FASTEST * dt || (!lost && seen.back > 0 && d > dt)) ? p.map((v, i) => v - was[i]) : null;
}
const FASTEST = 4, BACK = 0.25; // m/s of a real hand on a control, and s after it was found again in which even a quick pull is not trusted

/** What a controller is told to do for a pulse. The weakest clicks are lifted, because a headset's controller hardly moves for them. */
export const buzz = (p, k) => (k > 0 ? { strength: Math.min(1, (0.25 + 0.75 * p.strength) * k), ms: Math.min(200, p.ms * (1 + k)) } : null);

export class Cockpit {
  constructor() {
    this.hands = { left: null, right: null }; this.holds = { left: null, right: null }; this.before = { left: {}, right: {} };
    this.raw = { fwd: 0, right: 0, twist: 0 }; // how far the stick is from its trimmed place, 1 is all the way
    this.lamp = { yaw: 0, pitch: -0.5 }; // where the searchlight or camera points, from the nose
    this.shift = false; this.aimed = false; this.ahead = false; // the trigger on the collective gives its thumbstick to the light or camera, and whether a hand turned it this frame, or put it straight ahead
    this.down = {}; this.near = {}; this.marks = {}; this.pulses = []; this.mode = 'fly'; this.dt = 0; this.turn = 0; this.busy = {};
    this.arranging = false; this.editor = null; this.dot = null; // moving the gauges: a GaugeEditor, and where a hand points at the panel
    this.trying = null; this.want = null; this.next = false; // the calibration guide: settings on trial, where the hand takes the stick before any smoothing, and its button
    this.off = new Set(); // buttons that do nothing right now
    this.fitted = { left: false, right: false }; this.worked = 'right'; // whether a strap is on where the hand is, and the hand that last worked one
    this.touching = { left: -1, right: -1 }; this.felt = {}; this.gripped = {}; this.strap = -1; this.pulling = null; // on foot: straps under the hands, and the one held
    this.craft = 'small'; this.freed = null; // the helicopter flown, and the hand that holds the force trim button down
    this.rub = { at: null, still: 0, beat: 0, off: false, end: false }; // what the stick last let the hand feel
    this.adjust = null; this.at = { cyclic: 0, lever: 0, foot: 0 }; // the setting in hand, and where each list was left
  }
  /** Shakes one hand, or both when no side is given. */
  pulse(side, strength, ms) { for (const s of side ? [side] : ['left', 'right']) this.pulses.push({ side: s, strength, ms }); }
  /** A soft click each time a control has moved another step. */
  tick(name, value, step, side, strength, ms = 12) {
    const was = this.marks[name];
    if (was === undefined) this.marks[name] = value; else if (Math.abs(value - was) >= step) { this.marks[name] = value; this.pulse(side, strength, ms); }
  }
  holder(what) { return this.holds.left?.what === what ? 'left' : this.holds.right?.what === what ? 'right' : null; }

  /**
   * Whether the cyclic has force trim: a spring that pulls it back to where it was last trimmed, until the button lets the
   * spring go. Otherwise it has friction only and stays where the hand leaves it, as in most light helicopters.
   */
  force(input) { const how = input.settings.vrCyclic; return how === 'force' || (how === 'craft' && !!AIRCRAFT[this.craft].forceTrim); }
  /** The settings in use. The calibration guide tries others without writing them anywhere. */
  feel(input) { return this.trying ? { ...input.feel, ...this.trying } : input.feel; }
  /** Puts the cyclic back in the middle of its travel, or on its trim. A hand that holds it goes on from there. */
  center() {
    this.raw.fwd = this.raw.right = 0; const side = this.holder('cyclic'); if (side) this.regrip(side, { raw: { ...this.raw } });
  }

  /** Where each thing to hold is right now. */
  places(input) {
    const f = this.feel(input);
    const side = input.right * STICK_LEAN, ahead = input.fwd * STICK_LEAN; // the grip goes round the stick's foot
    return { cyclic: [STICK[0] + STICK_ARM * Math.sin(side), STICK[1] + f.vrStickHigh - STICK_ARM * (1 - Math.cos(side) * Math.cos(ahead)), STICK[2] - STICK_ARM * Math.sin(ahead) * Math.cos(side)], lever: [LEVER[0], LEVER[1] + f.vrLeverHigh + input.lever * f.vrTravel, LEVER[2]], lamp: LAMP, knob: KNOB };
  }

  /** The control a hand holds or could take, so its buttons can be named beside it. */
  around(input) {
    const all = this.places(input), out = new Set();
    for (const side of ['left', 'right']) { const h = this.hands[side], held = this.holds[side]?.what; if (held) out.add(held); else if (h) for (const k in all) if (apart(all[k], h.p) < REACH[k] + 0.06) out.add(k); }
    return out;
  }

  /** The controls have been put somewhere else: whatever the hands hold goes on from there. */
  rest(input) {
    this.raw = { fwd: 0, right: 0, twist: 0 }; this.wrote = undefined;
    for (const side of ['left', 'right']) this.regrip(side, { raw: { ...this.raw }, lever: input.lever });
  }
  regrip(side, more) { const h = this.hands[side], hold = this.holds[side]; if (h && hold) Object.assign(hold, { p: [...h.p], q: [...h.q], slow: null }, more); }
  /** When one of these settings has changed under the hand, it goes on from where the control is, so that nothing jumps. */
  settled(side, more, ...values) { const hold = this.holds[side], now = values.join(); if (hold.feel !== undefined && hold.feel !== now) this.regrip(side, more); hold.feel = now; }

  letGo(side, input) { if (this.holds[side]) { if (this.freed === side) this.trimStick(input, side); if (this.holds[side].what === 'knob') input.actions.push('keep'); this.holds[side] = null; this.pulse(side, 0.25, 25); } }
  take(side, what, input) {
    const other = side === 'left' ? 'right' : 'left', h = this.hands[side];
    if (this.holds[other]?.what === what) this.holds[other] = null; // passed from hand to hand
    const far = Math.hypot(this.raw.fwd, this.raw.right); if (far > 1) { this.raw.fwd /= far; this.raw.right /= far; } // left past its end, it answers at once on the way back
    this.holds[side] = { what, p: [...h.p], q: [...h.q], raw: { ...this.raw }, lever: input.lever, lamp: { ...this.lamp }, up: input.feel.vrMirrorUp, across: input.feel.vrMirrorSide };
    this.pulse(side, 0.55, 40);
  }

  grab(side, input, latch) {
    const h = this.hands[side], b = this.before[side], held = this.holds[side];
    const on = h.squeeze > (b.squeezed ? 0.35 : 0.6), pressed = on && !b.squeezed; b.squeezed = on;
    if (held) { if (latch ? pressed : !on) this.letGo(side, input); return; }
    if (!pressed) return;
    const all = this.places(input), what = Object.keys(all).filter(k => apart(all[k], h.p) < REACH[k]).sort((x, y) => apart(all[x], h.p) - apart(all[y], h.p))[0];
    if (what) this.take(side, what, input);
  }

  /** One frame of hands on the controls. `input` gets the same numbers that a stick or a keyboard would give it. */
  fly(input, dt) {
    const f = this.feel(input), flying = (this.mode === 'fly' || this.mode === 'tune') && dt > 0; this.shift = this.aimed = this.ahead = false;
    for (const side of ['left', 'right']) {
      const h = this.hands[side], b = this.before[side];
      if (!h) continue; // out of sight for a moment: whatever it holds stays as it is
      if (h.slip && this.holds[side]) { const at = this.holds[side]; at.p = at.p.map((v, i) => v + h.slip[i]); if (at.last) at.last = at.last.map((v, i) => v + h.slip[i]); }
      if (flying) this.grab(side, input, input.settings.vrLatch); else { this.holds[side] = this.freed = null; b.squeezed = h.squeeze > 0.6; }
      this.fingers(side, input);
      this.buttons(side, input, this.mode === 'menu' ? 0 : dt);
    }
    this.arrange(input);
    if (this.mode === 'foot') return this.walk(input, dt);
    if (!flying) return;
    this.stick(input, dt); this.collective(input);
    this.knob(input);
    const l = this.holder('lamp'), hold = l && this.holds[l], hand = l && this.hands[l];
    if (hand) { const a = aimOf(hold.q, hand.q, hold.lamp); this.lamp.yaw = clamp(a.yaw, -2.8, 2.8); this.lamp.pitch = clamp(a.pitch, -1.5, 0.35); this.aimed = true; this.tick('lamp', this.lamp.yaw + this.lamp.pitch, 0.1, l, 0.12); }
    input.fwd = trimmed(input.trim.fwd, this.shape(f, 'fwd')); input.right = trimmed(input.trim.right, this.shape(f, 'right'));
    input.yaw = trimmed(input.trim.yaw, respond(this.raw.twist, 1, f.vrTwistCurve, Math.min(0.9, f.vrTwistDead / f.vrTwist)));
    const s = this.holder('cyclic');
    this.feelStick(input, s, dt); if (s) { this.tick('pedal', input.yaw, 0.1, s, 0.3, 14); }
  }
  /** Where a hand points at the panel: right under a fingertip that is close to it, otherwise along the ray. */
  pointed(h, near) {
    const d = h.aim, deep = h.tip[2] - PANEL_Z;
    if (near ?? (deep > -0.1 && deep < 0.1)) return [h.tip[0], h.tip[1]];
    return d && d[2] < -0.05 && deep > 0 ? [h.tip[0] - d[0] * deep / d[2], h.tip[1] - d[1] * deep / d[2]] : null;
  }
  /** Moving the gauges: reach for one or point at it, squeeze the grip or the trigger, and let go where it should stand. */
  arrange(input) {
    const e = this.editor; this.dot = null; if (!e) return;
    if (!this.arranging || this.mode !== 'menu') { e.carry = e.over = this.carrying = null; for (const side of ['left', 'right']) this.before[side].took = true; return; }
    if (this.carrying && !e.carry) this.carrying = null; // put back by a button
    if (!this.carrying) e.over = null;
    for (const side of ['right', 'left']) {
      const h = this.hands[side], b = this.before[side], mine = this.carrying?.side === side; if (!h) continue; // out of sight for a moment
      const on = Math.max(h.squeeze, h.trigger) > (b.took ? 0.35 : 0.6), pressed = on && !b.took; b.took = on;
      if (mine) {
        const p = this.pointed(h, this.carrying.near), was = e.carry.next; if (p) { e.move(...p); this.dot = p; if (was !== e.carry.next) this.tick('gauge', e.carry.next[e.carry.id][0] + e.carry.next[e.carry.id][1] * 3, 0.005, side, 0.15); }
        if (!on) { this.carrying = null; if (e.drop()) { input.actions.push('keep'); this.pulse(side, 0.6, 35); } else this.pulse(side, 0.25, 25); }
        continue;
      }
      if (this.carrying || this.busy[side] || this.near[side]) continue;
      const p = this.pointed(h), id = p && e.find(...p); if (!id) continue;
      if (this.felt[side] !== id) this.pulse(side, 0.15, 12);
      e.over = id; this.dot = p; if (pressed) { const deep = h.tip[2] - PANEL_Z; e.take(...p); this.carrying = { side, near: deep > -0.1 && deep < 0.1 }; this.pulse(side, 0.55, 40); }
      this.felt[side] = id;
    }
    if (!e.over) this.felt.left = this.felt.right = null;
  }
  /** The mirror outside is aimed with a knob. It turns half as far as the hand, for a fine touch. */
  knob(input) {
    const side = this.holder('knob'), hold = side && this.holds[side], h = side && this.hands[side], f = input.feel; if (!h) return;
    const a = aimOf(hold.q, h.q, { yaw: 0, pitch: 0 }); f.vrMirrorUp = clamp(hold.up + a.pitch / RAD / 2, -40, 40); f.vrMirrorSide = clamp(hold.across - a.yaw / RAD / 2, -40, 40); this.tick('knob', f.vrMirrorUp + f.vrMirrorSide, 3, side, 0.12);
  }
  shape(f, k) { const m = Math.hypot(this.raw.fwd, this.raw.right); return m > 1e-4 ? respond(Math.min(1, m), 1, f.vrCyclicCurve, f.vrCyclicDead) * this.raw[k] / m : 0; }

  stick(input, dt) {
    const f = this.feel(input), side = this.holder('cyclic'), want = { fwd: 0, right: 0, twist: 0 }; this.want = side ? want : null;
    if (side) {
      const hold = this.holds[side], h = this.hands[side]; if (!h) return;
      this.settled(side, { raw: { ...this.raw } }, input.settings.vrWrist, f.vrReach, f.vrTilt, f.vrSlide, f.vrTwist, f.vrSteady);
      // The grip goes where the hand takes it. As an option it answers to leaning the wrist, and only partly to moving.
      const t = turnOf(hold.q, h.q), moved = i => h.p[i] - hold.p[i], slide = i => Math.atan(moved(i) / STICK_ARM) / RAD * f.vrSlide;
      if (input.settings.vrWrist) { want.fwd = hold.raw.fwd + (t.fwd - slide(2)) / f.vrTilt; want.right = hold.raw.right + (t.right + slide(0)) / f.vrTilt; }
      else { want.fwd = hold.raw.fwd - moved(2) / f.vrReach; want.right = hold.raw.right + moved(0) / f.vrReach; }
      want.twist = hold.raw.twist + t.twist / f.vrTwist;
      if (f.vrSteady > 1) { this.want = { ...want }; this.steady(hold, want, input.settings.vrWrist ? f.vrTilt * WRIST : f.vrReach, f, dt); }
    }
    // Let go, friction keeps it where it is, or force trim springs it back. The twist for the pedals always springs back.
    else if (!this.force(input)) { want.fwd = this.raw.fwd; want.right = this.raw.right; }
    const ease = 1 - Math.exp(-dt / Math.max(0.001, side ? f.vrSmooth : 0.07));
    for (const k in want) this.raw[k] += (want[k] - this.raw[k]) * ease;
  }

  /**
   * Steady hand: while the hand moves slowly the stick goes only a part of the way, wherever it is held, so small corrections
   * are fine. What is left of the way grows into a gap between hand and stick. The nearer that is to its limit, the more
   * the stick follows, and quick moves close it again. A hand at rest never moves the stick. `size`: m for full stick.
   */
  steady(hold, want, size, f, dt) {
    const s = (hold.slow ??= { fwd: want.fwd, right: want.right, v: [0, 0], gap: { fwd: 0, right: 0 } }), d = { fwd: want.fwd - s.fwd, right: want.right - s.right }, ease = 1 - Math.exp(-dt / STEADY);
    s.fwd = want.fwd; s.right = want.right; s.v = [s.v[0] + (d.fwd / dt - s.v[0]) * ease, s.v[1] + (d.right / dt - s.v[1]) * ease];
    const from = f.vrSteadyFrom / 4, k = clamp((Math.hypot(...s.v) * size - from) / (f.vrSteadyFrom - from), 0, 1), fast = k * k * (3 - 2 * k), part = 1 / f.vrSteady + (1 - 1 / f.vrSteady) * fast;
    for (const a of ['fwd', 'right']) {
      const gap = s.gap[a], out = gap * d[a] > 0 ? Math.min(1, Math.abs(gap) / CATCH) ** 2 : 0, close = Math.sign(gap) * Math.min(Math.abs(gap), Math.abs(d[a]) * fast / 2);
      s.gap[a] = clamp(gap + d[a] * (1 - part) * (1 - out) - close, -CATCH, CATCH); want[a] -= s.gap[a];
    }
  }

  /**
   * A controller cannot push back, so it tells by clicks what a real stick would do. Friction: an even rub, the same
   * everywhere, and a firmer click as the stick breaks loose. Force trim: taps that get faster and stronger the further the
   * spring is stretched, a notch where it is at rest, and nothing at all while the button lets the spring go.
   */
  feelStick(input, side, dt) {
    const r = this.rub, now = [input.fwd, input.right], k = input.feel.vrStickFeel, far = Math.hypot(this.raw.fwd, this.raw.right), hit = (strength, ms) => { if (k > 0) this.pulse(side, Math.min(1, strength * k), ms); };
    if (!side) { r.at = null; r.off = r.end = false; return; }
    r.at ??= now; r.still += dt;
    const end = far >= 1 || (r.end && far > 0.95); if (end && !r.end) hit(0.7, 45); r.end = end;
    if (this.freed === side) { r.at = now; r.beat = 0; r.off = false; return; }
    if (!this.force(input)) { if (Math.hypot(now[0] - r.at[0], now[1] - r.at[1]) >= 0.06) { if (r.still > 0.5) hit(0.35, 20); else hit(0.14, 12); r.at = now; r.still = 0; } return; }
    if (far > 0.12) r.off = true; else if (r.off && far < 0.05) { r.off = false; hit(0.5, 30); }
    if (far < 0.08) { r.beat = 0; return; }
    r.beat += dt * (2 + 8 * Math.min(1, far)); if (r.beat >= 1) { r.beat = 0; hit(0.12 + 0.5 * Math.min(1, far), 18); }
  }

  collective(input) {
    const f = this.feel(input), side = this.holder('lever'), h = side && this.hands[side]; if (!h) return;
    const hold = this.holds[side]; this.settled(side, { lever: input.lever, last: null }, f.vrTravel);
    if (this.wrote !== undefined && Math.abs(this.wrote - input.lever) > 1e-6) { hold.lever = input.lever; hold.p = [...(hold.last ?? h.p)]; } // something else has moved it, and what the hand did since counts from there
    hold.last = [...h.p];
    // The dead zone is play: the lever waits until the hand has gone that far from where it is, in either direction.
    const pull = hold.lever + (h.p[1] - hold.p[1]) / f.vrTravel - input.lever, play = f.vrLeverDead / f.vrTravel, want = input.lever + Math.sign(pull) * Math.max(0, Math.abs(pull) - play), to = clamp(want, 0, 1);
    // Past an end the hand slides along, so it answers at once on the way back.
    if (want !== to) { hold.lever = to; hold.p = [...h.p]; }
    if (to !== input.lever && (to === 0 || to === 1)) this.pulse(side, 0.7, 45); else this.tick('lever', to, 0.04, side, 0.22);
    input.lever = this.wrote = to;
  }

  /**
   * The buttons under the thumb do what the held control needs. A tap counts when the button comes up, so that a hold can
   * mean something else: the lower one takes the trim off, the upper one lets the thumbstick change settings.
   * A trigger works what the hand holds. A free hand's upper button opens the menu, and held it changes settings too.
   */
  buttons(side, input, dt) {
    const h = this.hands[side], b = this.before[side], what = this.holds[side]?.what, hit = k => h[k] && !b[k], f = input.feel, act = a => input.actions.push(a);
    if (this.mode === 'tune') { if (hit('low')) this.next = true; if (hit('high')) act('pause'); this.endAdjust(side, input); for (const k of ['low', 'high', 'press']) b[k] = h[k]; b.since = {}; b.pull = h.trigger > 0.6; return; }
    const trim = { cyclic: 'trimCyclic', lever: 'trimPedal' }[what], free = !what && this.mode !== 'menu', pull = h.trigger > (b.pull ? 0.35 : 0.6), shift = what === 'lever' && pull && this.mode === 'fly';
    if (shift) { this.shift = true; if (!b.pull) this.pulse(side, 0.35, 25); }
    if (!what && this.mode === 'foot' && this.fitted[side] && !this.adjust) return this.lengthen(side, input);
    if (b.what !== what || !b.since || this.mode === 'menu') { b.since = {}; this.endAdjust(side, input); }
    if (this.mode === 'menu' && hit('high')) act('pause');
    // Force trim: held down, the button lets the spring go, and where it comes up is the new trim.
    if (this.freed === side && (!h.low || what !== 'cyclic')) { if (what === 'cyclic') this.trimStick(input, side); this.freed = null; }
    if (what === 'cyclic' && hit('low') && !this.adjust && this.mode === 'fly' && this.force(input)) { this.freed = side; b.low = true; this.pulse(side, 0.4, 25); }
    if (trim || free) {
      for (const k of ['low', 'high']) {
        if (hit(k)) b.since[k] = 0; else if (h[k] && b.since[k] != null) b.since[k] += dt;
        if (!h[k] && b.since[k] != null) { b.since[k] = null; if (!(k === 'high' && this.adjust?.side === side)) this.tap(what, k, side, input); }
      }
      if (b.since.high > HOLD_TO_ADJUST || (b.since.high != null && Math.hypot(h.x, h.y) > 0.5)) this.startAdjust(side, trim ? what : this.mode === 'foot' ? 'foot' : side === 'left' ? 'lever' : 'cyclic', input);
      if (!h.high) this.endAdjust(side, input);
      const adjusting = this.adjust?.side === side;
      if (adjusting) this.change(side, input, dt);
      if (b.since.low > HOLD) { b.since.low = null; if (adjusting) this.setBack(side, input); else if (trim) this.clear(input, trim, side); }
      if (trim && hit('press') && !adjusting) { if (shift) this.straight(side); else this.clear(input, trim, side); }
      if (trim && !adjusting) { if (shift) this.aim(side, input, dt); else this.thumb(side, what, input, dt); }
    }
    if (pull && !b.pull && (what === 'lamp' || what === 'knob')) { act(what === 'lamp' ? 'light' : 'mirror'); this.pulse(side, 0.6, 30); }
    for (const k of ['low', 'high', 'press']) b[k] = h[k];
    b.x = h.x; b.what = what; b.pull = pull;
  }
  /** On foot with a hand at a strap that is on: the lower button makes it shorter, the upper one longer. */
  lengthen(side, input) {
    const h = this.hands[side], b = this.before[side]; b.since = {};
    for (const [k, way] of [['low', 'shorter'], ['high', 'longer']]) { if (h[k] && !b[k]) { this.worked = side; input.actions.push(way); this.pulse(side, 0.6, 25); } b[k] = h[k]; }
    b.press = h.press; b.what = undefined; b.pull = h.trigger > 0.6;
  }
  tap(what, k, side, input) {
    if (this.adjust?.side === side) return this.setBack(side, input);
    if (!what) { input.actions.push(k === 'high' ? 'pause' : 'slower'); return; }
    if (what === 'cyclic' && k === 'low') return this.trimStick(input, side);
    this.pulse(side, 0.4, 25); input.actions.push(what === 'cyclic' ? 'hook' : k === 'low' ? 'freeze' : 'sling');
  }
  /** The thumbstick trims: the lean on the stick, the pedals on the collective. */
  thumb(side, what, input, dt) {
    const h = this.hands[side], b = this.before[side], f = input.feel;
    if (what === 'cyclic') {
      const nudge = (k, v) => { if (Math.abs(v) > 0.3) { input.trim[k] = clamp(input.trim[k] + v * f.padTrimStep * dt, -0.8, 0.8); this.tick('trim' + k, input.trim[k], 0.03, side, 0.25); } };
      nudge('fwd', -h.y); nudge('right', h.x);
    } else if (b.turned) { if (Math.hypot(h.x, h.y) < 0.25) b.turned = false; } // still pushed from aiming, which is no trim
    else if (Math.abs(h.x) > 0.25) {
      if (input.assist) { if (Math.abs(b.x ?? 0) <= 0.25) input.actions.push('assisted'); }
      else { input.trim.yaw = clamp(input.trim.yaw + respond(h.x, 1, 1.5, 0.2) * f.vrPedalTrim * dt, -1, 1); this.tick('trimYaw', input.trim.yaw, 0.03, side, 0.35, 15); }
    }
  }

  /**
   * With the trigger pulled, the thumbstick of the hand on the collective turns the searchlight or the camera, as on the
   * grip of a real police or news helicopter. A light push is slow, for the last few degrees.
   */
  aim(side, input, dt) {
    const h = this.hands[side], m = Math.min(1, Math.hypot(h.x, h.y)), v = respond(m, 1, 1.8, 0.15); if (!v) return;
    const k = v / m * input.feel.vrAimSpeed * RAD * dt, l = this.lamp; this.before[side].turned = this.aimed = true;
    l.yaw = around(l.yaw - h.x * k); l.pitch = clamp(l.pitch - h.y * k, -1.5, 0.35); this.tick('lamp', l.yaw + l.pitch, 0.1, side, 0.12);
  }
  /** Pressing the thumbstick then points it ahead again. */
  straight(side) { this.lamp = { yaw: 0, pitch: -0.3 }; this.aimed = this.ahead = true; this.pulse(side, 0.6, 35); }

  /* ---- Changing settings in flight ---- */
  startAdjust(side, what, input) { if (this.adjust) return; this.adjust = { side, what, list: ADJUSTS[what].filter(i => applies(i.key, input.settings, { vr: true })), wait: 0, away: true }; this.pulse(side, 0.5, 40); }
  endAdjust(side, input) { if (this.adjust?.side === side) { this.adjust = null; input.actions.push('keep'); this.pulse(side, 0.3, 25); } }
  get adjusting() { const a = this.adjust; return a && a.list[this.at[a.what] % a.list.length]; }
  /** Up and down pick a setting, left and right change it. Held sideways it keeps going, faster after a moment. */
  change(side, input, dt) {
    const a = this.adjust, h = this.hands[side], list = a.list, m = Math.max(Math.abs(h.x), Math.abs(h.y));
    if (m < 0.35) { a.away = false; a.wait = a.held = 0; return; }
    if (m < 0.6) return;
    const across = Math.abs(h.x) > Math.abs(h.y); a.held = (a.held ?? 0) + dt;
    if ((a.wait -= dt) > 0) return;
    a.wait = a.held < 0.1 ? 0.4 : across ? (a.held > 1.5 ? 0.05 : 0.12) : 0.3;
    if (!across) { this.at[a.what] = (this.at[a.what] + (h.y > 0 ? 1 : list.length - 1)) % list.length; return this.pulse(side, 0.4, 20); }
    const i = this.adjusting; this.put(side, input, Math.round((input.feel[i.key] * i.scale + Math.sign(h.x) * i.step) / i.step) * i.step / i.scale);
  }
  setBack(side, input) { this.put(side, input, FEEL_DEFAULTS[this.adjusting.key]); }
  put(side, input, v) {
    const i = this.adjusting, to = clamp(v, i.min / i.scale, i.max / i.scale), f = input.feel; this.pulse(side, i.key === 'vrHaptic' ? 0.5 : to === f[i.key] ? 0.1 : 0.3, i.key === 'vrHaptic' ? 35 : 15); f[i.key] = to;
    // The collective must not move because its travel has changed under the hand.
    const l = this.holder('lever'); if (l) this.regrip(l, { lever: input.lever });
  }
  /** Force trim: the stick's neutral place becomes where the hand has it now, so nothing jumps. */
  trimStick(input, side) {
    this.freed = null;
    input.trim.fwd = input.fwd; input.trim.right = input.right; input.trimWhich = 'trimCyclic';
    // Only the lean starts from here. The twist keeps its own neutral place.
    this.center();
    this.pulse(side, 0.6, 35); input.actions.push('trimmed');
  }
  clear(input, which, side) { input.clearTrim(which); input.trimWhich = which; if (which !== 'trimPedal' && !this.force(input)) { this.center(); input.trimWhich = 'center'; } this.pulse(side, 0.6, 60); input.actions.push('cleared'); }

  /** A fingertip on a button lights it up, and the trigger presses it. A hand that holds something cannot press. */
  fingers(side, input) {
    const h = this.hands[side], b = this.before[side], was = this.down[side], touched = this.near[side], pull = h.trigger > (b.pull ? 0.35 : 0.6); this.near[side] = null;
    if (this.holds[side] || this.mode === 'foot' || this.busy[side]) return this.lift(side, input);
    if (was) {
      if (!pull || apart(was.at, h.tip) > ZONE * 2) return this.lift(side, input);
      this.near[side] = was;
      if (was.set) { const f = input.feel; f[was.set] = clamp(f[was.set] + was.way * ADJUST * this.dt, -LIMIT[was.set], LIMIT[was.set]); this.tick(was.set, f[was.set], 0.01, side, 0.3); }
      return;
    }
    const best = BUTTONS.filter(b => (this.mode === 'fly' || b.always) && apart(b.at, h.tip) < ZONE).sort((x, y) => apart(x.at, h.tip) - apart(y.at, h.tip))[0];
    if (!best) return;
    this.near[side] = best; if (touched !== best) this.pulse(side, 0.15, 12);
    if (!pull || b.pull) return;
    if (this.off.has(best.id)) return this.pulse(side, 0.1, 10);
    this.down[side] = best; this.pulse(side, 0.65, 30);
    if (best.id === 'clear') { input.clearTrim(); input.trimWhich = 'trim'; if (!this.force(input)) this.center(); input.actions.push('cleared'); }
    else if (!best.set) input.actions.push(best.id);
  }
  lift(side, input) { const was = this.down[side]; if (was) { this.down[side] = null; this.pulse(side, 0.2, 15); if (was.set) input.actions.push('keep'); } }
  isDown(id) { return this.down.left?.id === id || this.down.right?.id === id; }
  isNear(id) { return this.near.left?.id === id || this.near.right?.id === id; }

  /**
   * Out of the helicopter: the left stick walks, the right one turns, smoothly or in steps, and a trigger uses what is at hand.
   * `touching` says which strap place each hand is on, or -1. There a squeeze takes hold of the strap: pulled down it gets
   * shorter, let up it gets longer, one click for every notch.
   */
  walk(input, dt) {
    this.raw.fwd = this.raw.right = 0; // whoever gets in again finds the stick in the middle
    const l = this.hands.left, r = this.hands.right, push = v => (Math.abs(v ?? 0) > 0.15 && this.adjust?.side !== 'left' ? v : 0);
    input.fwd = -push(l?.y); input.right = push(l?.x); input.yaw = 0; input.lever = 0;
    if (!this.pulling) this.strap = (this.worked === 'left' ? [this.touching.left, this.touching.right] : [this.touching.right, this.touching.left]).find(i => i >= 0) ?? -1;
    for (const side of ['left', 'right']) { const h = this.hands[side], b = this.before[side]; if (!h) continue; const on = h.trigger > 0.6; if (on && !b.trigger && !this.busy[side]) { if (this.touching[side] >= 0) { this.strap = this.touching[side]; this.worked = side; } input.actions.push('hook'); this.pulse(side, 0.4, 30); } b.trigger = on; }
    for (const side of ['left', 'right']) this.strapIn(side, input);
    const x = this.adjust?.side === 'right' ? 0 : r?.x ?? 0, w = this.before.right, f = input.feel;
    if (!input.settings.vrSnap) this.turn -= respond(x, 1, f.vrTurnCurve, 0.12) * f.vrTurn * RAD * dt;
    else if (Math.abs(x) > 0.6 && !w.turned) { this.turn -= Math.sign(x) * Math.PI / 6; w.turned = true; } else if (Math.abs(x) < 0.3) w.turned = false;
  }
  strapIn(side, input) {
    const h = this.hands[side], at = this.touching[side], held = this.pulling?.side === side ? this.pulling : null, was = this.felt[side]; this.felt[side] = at;
    if (h && at >= 0 && was !== at && !held) this.pulse(side, 0.2, 15);
    const on = !!h && h.squeeze > (held ? 0.35 : 0.6), pressed = on && !this.gripped[side]; this.gripped[side] = on;
    if (held && !on) { this.pulling = null; return this.pulse(side, 0.25, 25); }
    if (!held && pressed && at >= 0 && !this.pulling) { this.worked = side; this.pulling = { side, i: at, y: h.p[1] }; return this.pulse(side, 0.55, 40); }
    if (!held) return;
    this.strap = held.i; const d = h.p[1] - held.y;
    if (Math.abs(d) >= PULL) { held.y += Math.sign(d) * PULL; input.actions.push(d < 0 ? 'shorter' : 'longer'); this.pulse(side, 0.6, 25); }
  }
}
