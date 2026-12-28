// The VR cockpit's rules: what each hand holds, and what the stick, the collective, the pedals and the buttons make of it.
// No drawing and no headset code, so the tests can fly it. Everything is in meters from the pilot's eyes in the
// helicopter's own directions: x right, y up, z towards the tail. A hand is
// { p: [x, y, z], q: [x, y, z, w], tip: [x, y, z], squeeze, trigger, low, high, press, x, y }: where it is, how it is turned,
// where its fingertip is, how far each trigger is pulled, the lower and upper button, and the thumbstick.
import { respond } from './feel.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const RAD = Math.PI / 180;

export const STICK = [0, -0.62, -0.38], LEVER = [-0.34, -0.74, -0.2], LAMP = [-0.375, -0.24, -0.6];
const REACH = { cyclic: 0.14, lever: 0.14, lamp: 0.1 }; // how near a hand must be to take hold
const STICK_ARM = 0.48; // from the floor to the grip
const PRESS = 0.026, NEAR = 0.055, HOLD_TO_CLEAR = 0.6;

/** The buttons a fingertip can press. `set` moves something for as long as the finger stays. */
export const BUTTONS = [
  { id: 'hook', name: 'Hook', at: [-0.42, -0.375, -0.655], color: 0xd9412b },
  { id: 'light', name: 'Light', at: [-0.345, -0.375, -0.655], color: 0xf2c230 },
  { id: 'sling', name: 'Screen', at: [-0.42, -0.465, -0.655], color: 0x2f7e94 },
  { id: 'clear', name: 'Trim off', at: [-0.345, -0.465, -0.655], color: 0xf7ecd8 },
  { id: 'out', name: 'Get out', at: [-0.42, -0.555, -0.655], color: 0x6b8f5a },
  { id: 'pause', name: 'Menu', at: [-0.345, -0.555, -0.655], color: 0xf7ecd8, always: true },
  { id: 'leverUp', name: 'Lever up', at: [-0.56, -0.6, -0.26], color: 0xe8782a, set: 'vrLeverHigh', way: 1, always: true, flat: true },
  { id: 'leverDown', name: 'Lever down', at: [-0.56, -0.6, -0.17], color: 0xe8782a, set: 'vrLeverHigh', way: -1, always: true, flat: true },
  { id: 'seatUp', name: 'Seat up', at: [-0.64, -0.6, -0.26], color: 0x2f7e94, set: 'vrSeatUp', way: 1, always: true, flat: true },
  { id: 'seatDown', name: 'Seat down', at: [-0.64, -0.6, -0.17], color: 0x2f7e94, set: 'vrSeatUp', way: -1, always: true, flat: true },
  { id: 'centre', name: 'Center me', at: [-0.6, -0.6, -0.08], color: 0xf7ecd8, always: true, flat: true },
];
const LIMIT = { vrLeverHigh: 0.3, vrSeatUp: 0.3 }, ADJUST = 0.08; // m, and m per second

/** Whether a fingertip pushes a button. Behind its face still counts, so a hard push is one press, not two. */
function pushes(b, tip, room = 1) {
  const d = tip.map((v, i) => v - b.at[i]), [side, front] = b.flat ? [Math.hypot(d[0], d[2]), d[1]] : [Math.hypot(d[0], d[1]), d[2]];
  return side < PRESS * room && front < 0.018 * room && front > -0.12;
}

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

export class Cockpit {
  constructor() {
    this.hands = { left: null, right: null }; this.holds = { left: null, right: null }; this.before = { left: {}, right: {} };
    this.raw = { fwd: 0, right: 0, twist: 0 }; // how far the stick is from its trimmed place, 1 is all the way
    this.lamp = { yaw: 0, pitch: -0.5 }; // where the searchlight or camera points, from the nose
    this.down = {}; this.near = {}; this.marks = {}; this.pulses = []; this.mode = 'fly'; this.dt = 0; this.turn = 0; this.busy = {};
  }
  /** Shakes one hand, or both when no side is given. */
  pulse(side, strength, ms) { for (const s of side ? [side] : ['left', 'right']) this.pulses.push({ side: s, strength, ms }); }
  /** A soft click each time a control has moved another step. */
  tick(name, value, step, side, strength, ms = 12) {
    const was = this.marks[name];
    if (was === undefined) this.marks[name] = value; else if (Math.abs(value - was) >= step) { this.marks[name] = value; this.pulse(side, strength, ms); }
  }
  holder(what) { return this.holds.left?.what === what ? 'left' : this.holds.right?.what === what ? 'right' : null; }

  /** Where each thing to hold is right now. */
  places(input) {
    const f = input.feel;
    return { cyclic: [STICK[0], STICK[1] + f.vrStickHigh, STICK[2]], lever: [LEVER[0], LEVER[1] + f.vrLeverHigh + input.lever * f.vrTravel, LEVER[2]], lamp: LAMP };
  }

  letGo(side) { if (this.holds[side]) { this.holds[side] = null; this.pulse(side, 0.25, 25); } }
  take(side, what, input) {
    const other = side === 'left' ? 'right' : 'left', h = this.hands[side];
    if (this.holds[other]?.what === what) this.holds[other] = null; // passed from hand to hand
    this.holds[side] = { what, p: [...h.p], q: [...h.q], raw: { ...this.raw }, lever: input.lever, lamp: { ...this.lamp } };
    this.pulse(side, 0.55, 40);
  }

  grab(side, input, latch) {
    const h = this.hands[side], b = this.before[side], held = this.holds[side];
    const on = h.squeeze > (b.squeezed ? 0.35 : 0.6), pressed = on && !b.squeezed; b.squeezed = on;
    if (held) { if (latch ? pressed : !on) this.letGo(side); return; }
    if (!pressed) return;
    const all = this.places(input), what = Object.keys(all).filter(k => apart(all[k], h.p) < REACH[k]).sort((x, y) => apart(all[x], h.p) - apart(all[y], h.p))[0];
    if (what) this.take(side, what, input);
  }

  /** One frame of hands on the controls. `input` gets the same numbers that a stick or a keyboard would give it. */
  fly(input, dt) {
    const f = input.feel, flying = this.mode === 'fly' && dt > 0;
    for (const side of ['left', 'right']) {
      const h = this.hands[side], b = this.before[side];
      if (!h) continue; // out of sight for a moment: whatever it holds stays as it is
      if (flying) this.grab(side, input, input.settings.vrLatch); else { this.holds[side] = null; b.squeezed = h.squeeze > 0.6; }
      this.fingers(side, input);
      this.buttons(side, input, flying ? dt : 0);
    }
    if (this.mode === 'foot') return this.walk(input);
    if (!flying) return;
    this.stick(input, dt); this.collective(input);
    const l = this.holder('lamp'), hold = l && this.holds[l], hand = l && this.hands[l];
    if (hand) { const t = turnOf(hold.q, hand.q); this.lamp.yaw = clamp(hold.lamp.yaw - t.twist * RAD * 1.5, -2.6, 2.6); this.lamp.pitch = clamp(hold.lamp.pitch - t.fwd * RAD * 1.5, -1.45, 0.3); this.tick('lamp', this.lamp.yaw + this.lamp.pitch, 0.1, l, 0.12); }
    input.fwd = clamp(this.shape(f, 'fwd') + input.trim.fwd, -1, 1); input.right = clamp(this.shape(f, 'right') + input.trim.right, -1, 1);
    input.yaw = clamp(respond(this.raw.twist, 1, f.vrTwistCurve, Math.min(0.9, f.vrTwistDead / f.vrTwist)) + input.trim.yaw, -1, 1);
    const s = this.holder('cyclic');
    if (s) { this.tick('tilt', Math.hypot(input.fwd, input.right), 0.12, s, 0.14); this.tick('pedal', input.yaw, 0.1, s, 0.3, 14); }
  }
  shape(f, k) { const m = Math.hypot(this.raw.fwd, this.raw.right); return m > 1e-4 ? respond(Math.min(1, m), 1, f.vrCyclicCurve, f.vrCyclicDead) * this.raw[k] / m : 0; }

  stick(input, dt) {
    const f = input.feel, side = this.holder('cyclic'), want = { fwd: 0, right: 0, twist: 0 };
    if (side) {
      const hold = this.holds[side], h = this.hands[side]; if (!h) return;
      // A floor-mounted stick is leaned by turning the wrist, by moving the hand, or by both.
      const t = turnOf(hold.q, h.q), slide = i => Math.atan((h.p[i] - hold.p[i]) / STICK_ARM) / RAD * f.vrSlide;
      want.fwd = hold.raw.fwd + (t.fwd - slide(2)) / f.vrTilt; want.right = hold.raw.right + (t.right + slide(0)) / f.vrTilt; want.twist = hold.raw.twist + t.twist / f.vrTwist;
    }
    // Let go, it springs back to its trimmed place.
    const ease = 1 - Math.exp(-dt / Math.max(0.001, side ? f.vrSmooth : 0.07));
    for (const k in want) this.raw[k] += (want[k] - this.raw[k]) * ease;
  }

  collective(input) {
    const f = input.feel, side = this.holder('lever'), h = side && this.hands[side]; if (!h) return;
    const hold = this.holds[side];
    if (this.wrote !== undefined && Math.abs(this.wrote - input.lever) > 1e-6) { hold.lever = input.lever; hold.p = [...h.p]; } // something else has moved it
    const want = hold.lever + (h.p[1] - hold.p[1]) / f.vrTravel, to = clamp(want, 0, 1);
    // Past an end the hand slides along, so it answers at once on the way back.
    if (want !== to) { hold.lever = to; hold.p = [...h.p]; }
    if (to !== input.lever && (to === 0 || to === 1)) this.pulse(side, 0.7, 45); else this.tick('lever', to, 0.04, side, 0.22);
    input.lever = this.wrote = to;
  }

  /** The buttons under the thumb do what the held control needs. A free hand's upper button opens the menu. */
  buttons(side, input, dt) {
    const h = this.hands[side], b = this.before[side], what = this.holds[side]?.what, hit = k => h[k] && !b[k], f = input.feel, act = a => input.actions.push(a);
    if (hit('high') && !what) act('pause');
    if (what === 'cyclic') {
      if (hit('low')) { this.trimHeld = 0; this.trimStick(input, side); }
      if (h.low && this.trimHeld != null && (this.trimHeld += dt) > HOLD_TO_CLEAR) { this.trimHeld = null; this.clear(input, 'trimCyclic', side); }
      if (hit('high')) act('hook');
      if (hit('press')) this.clear(input, 'trimCyclic', side);
      const nudge = (k, v) => { if (Math.abs(v) > 0.3) { input.trim[k] = clamp(input.trim[k] + v * f.padTrimStep * dt, -0.8, 0.8); this.tick('trim' + k, input.trim[k], 0.03, side, 0.25); } };
      nudge('fwd', -h.y); nudge('right', h.x);
    }
    if (what === 'lever') {
      if (hit('low')) act('light');
      if (hit('high')) act('sling');
      if (hit('press')) this.clear(input, 'trimPedal', side);
      if (Math.abs(h.x) > 0.25) {
        if (input.assist) { if (Math.abs(b.x ?? 0) <= 0.25) act('assisted'); }
        else { input.trim.yaw = clamp(input.trim.yaw + respond(h.x, 1, 1.5, 0.2) * f.vrPedalTrim * dt, -1, 1); this.tick('trimYaw', input.trim.yaw, 0.03, side, 0.35, 15); }
      }
    }
    for (const k of ['low', 'high', 'press']) b[k] = h[k];
    b.x = h.x;
  }
  /** Force trim: the stick's neutral place becomes where the hand has it now, so nothing jumps. */
  trimStick(input, side) {
    const h = this.hands[side], hold = this.holds[side];
    input.trim.fwd = input.fwd; input.trim.right = input.right; input.trimWhich = 'trimCyclic';
    // Only the lean starts from here. The twist keeps its own neutral place.
    hold.raw = { fwd: 0, right: 0, twist: this.raw.twist }; hold.p = [...h.p]; hold.q = [...h.q]; this.raw.fwd = this.raw.right = 0;
    this.pulse(side, 0.6, 35); input.actions.push('trimmed');
  }
  clear(input, which, side) { input.clearTrim(which); input.trimWhich = which; this.pulse(side, 0.6, 60); input.actions.push('cleared'); }

  /** Pressing with a fingertip. A hand that holds something cannot press. */
  fingers(side, input) {
    const h = this.hands[side], was = this.down[side]; this.near[side] = null;
    if (this.holds[side] || this.mode === 'foot' || this.busy[side]) return this.lift(side, input);
    const list = BUTTONS.filter(b => this.mode === 'fly' || b.always).map(b => ({ b, d: apart(b.at, h.tip) })).sort((x, y) => x.d - y.d), best = list[0];
    if (was) {
      if (!pushes(was, h.tip, 1.5)) return this.lift(side, input);
      if (was.set) { const f = input.feel; f[was.set] = clamp(f[was.set] + was.way * ADJUST * this.dt, -LIMIT[was.set], LIMIT[was.set]); this.tick(was.set, f[was.set], 0.01, side, 0.3); }
      return;
    }
    if (best.d < NEAR) this.near[side] = best.b;
    const hit = list.find(o => pushes(o.b, h.tip))?.b; if (!hit) return;
    this.down[side] = hit; this.pulse(side, 0.65, 30);
    if (hit.id === 'clear') { input.clearTrim(); input.trimWhich = 'trim'; input.actions.push('cleared'); }
    else if (!hit.set) input.actions.push(hit.id);
  }
  lift(side, input) { const was = this.down[side]; if (was) { this.down[side] = null; this.pulse(side, 0.2, 15); if (was.set) input.actions.push('keep'); } }
  isDown(id) { return this.down.left?.id === id || this.down.right?.id === id; }
  isNear(id) { return this.near.left?.id === id || this.near.right?.id === id; }

  /** Out of the helicopter: the left stick walks, the right one turns in steps, and a trigger uses what is at hand. */
  walk(input) {
    const l = this.hands.left, r = this.hands.right, push = v => (Math.abs(v ?? 0) > 0.15 ? v : 0);
    input.fwd = -push(l?.y); input.right = push(l?.x); input.yaw = 0; input.lever = 0;
    for (const side of ['left', 'right']) { const h = this.hands[side], b = this.before[side]; if (!h) continue; const on = h.trigger > 0.6; if (on && !b.trigger && !this.busy[side]) { input.actions.push('hook'); this.pulse(side, 0.4, 30); } b.trigger = on; }
    const x = r?.x ?? 0, w = this.before.right;
    if (Math.abs(x) > 0.6 && !w.turned) { this.turn -= Math.sign(x) * Math.PI / 6; w.turned = true; } else if (Math.abs(x) < 0.3) w.turned = false;
  }
}
