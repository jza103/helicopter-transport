import test from 'node:test';
import assert from 'node:assert/strict';
import { BUTTONS, Cockpit, turnOf } from '../src/cockpit.js';
import { Input } from '../src/input.js';
import { defaults } from '../src/controls.js';
import { Game, STEP } from '../src/game.js';

const RAD = Math.PI / 180;
const about = (axis, deg) => { const s = Math.sin(deg * RAD / 2), q = [0, 0, 0, Math.cos(deg * RAD / 2)]; q['xyz'.indexOf(axis)] = s; return q; };
const free = at => ({ p: at, q: [0, 0, 0, 1], tip: [at[0], at[1], at[2] - 0.15], squeeze: 0, trigger: 0, press: false, low: false, high: false, x: 0, y: 0 });
/** The parts of Input that the cockpit works, without a page. */
function seat() {
  const input = Object.create(Input.prototype);
  Object.assign(input, { settings: defaults(), lever: 0, fwd: 0, right: 0, yaw: 0, trim: { fwd: 0, right: 0, yaw: 0 }, wait: {}, actions: [], keys: new Set() });
  const pit = (input.cockpit = new Cockpit()), at = pit.places(input);
  pit.hands.left = free([...at.lever]); pit.hands.right = free([...at.cyclic]);
  const run = (s = 0.5) => { for (let i = 0; i < s * 72; i++) { pit.dt = 1 / 72; input.update(1 / 72); } };
  return { input, pit, run, l: pit.hands.left, r: pit.hands.right };
}

test('VR: leaning and twisting a hand come out apart', () => {
  const near = (t, fwd, right, twist) => { for (const [a, b] of [[t.fwd, fwd], [t.right, right], [t.twist, twist]]) assert.ok(Math.abs(a - b) < 0.01, JSON.stringify(t)); };
  const none = [0, 0, 0, 1];
  near(turnOf(none, about('x', -20)), 20, 0, 0); near(turnOf(none, about('z', -15)), 0, 15, 0); near(turnOf(none, about('y', -30)), 0, 0, 30);
  near(turnOf(about('y', 50), about('y', 40)), 0, 0, 10);
});
test('VR: the stick answers only while it is held, and springs back when let go', () => {
  const { input, pit, run, r } = seat();
  r.q = about('x', -20); run(); assert.equal(input.fwd, 0);
  r.q = [0, 0, 0, 1]; r.squeeze = 1; run(0.1); assert.equal(pit.holder('cyclic'), 'right'); assert.ok(Math.abs(input.fwd) < 0.001);
  r.q = about('x', -20); run(); assert.ok(input.fwd > 0.4 && Math.abs(input.right) < 0.01 && input.yaw === 0, `${input.fwd}`);
  r.squeeze = 0; run(1); assert.ok(Math.abs(input.fwd) < 0.01);
});
test('VR: twisting the stick right pushes the right pedal, and small twists are ignored', () => {
  const { input, run, r } = seat(); r.squeeze = 1; run(0.1);
  r.q = about('y', -3); run(); assert.equal(input.yaw, 0);
  r.q = about('y', -25); run(); assert.ok(input.yaw > 0.3); r.q = about('y', 25); run(); assert.ok(input.yaw < -0.3);
});
test('VR: the collective follows the hand up, stays when let go, and turns round at once at its end', () => {
  const { input, run, l } = seat(), low = l.p[1]; l.squeeze = 1; run(0.1);
  l.p[1] = low + input.feel.vrTravel / 2; run(0.1); assert.ok(Math.abs(input.lever - 0.5) < 0.01);
  l.squeeze = 0; run(0.1); l.p[1] = low; run(); assert.ok(Math.abs(input.lever - 0.5) < 0.01);
  l.p[1] = low + input.feel.vrTravel / 2; run(0.1); l.squeeze = 1; run(0.1); l.p[1] = low + 1; run(0.1); assert.equal(input.lever, 1);
  l.p[1] -= input.feel.vrTravel / 4; run(0.1); assert.ok(Math.abs(input.lever - 0.75) < 0.01);
});
test('VR: when the game moves the collective, a hand on it does not pull it back', () => {
  const { input, run, l } = seat(); l.squeeze = 1; run(0.1); input.setLever(0.6); run(0.1); assert.ok(Math.abs(input.lever - 0.6) < 0.001);
});
test('VR: the pedals are trimmed on the thumbstick of the hand on the collective, and only then', () => {
  const { input, run, l } = seat(); l.x = 1; run(); assert.equal(input.trim.yaw, 0);
  l.squeeze = 1; run(); assert.ok(input.trim.yaw > 0.05 && input.yaw === input.trim.yaw);
  l.press = true; l.x = 0; run(0.1); assert.equal(input.trim.yaw, 0);
});
test('VR: trimming the stick keeps the helicopter as it is, held or let go', () => {
  const { input, run, r } = seat(); r.squeeze = 1; run(0.1); r.q = about('x', -18); run(); const was = input.fwd;
  r.low = true; run(0.1); assert.ok(Math.abs(input.fwd - was) < 0.01); r.low = false; r.squeeze = 0; run(1); assert.ok(Math.abs(input.fwd - was) < 0.01);
  r.squeeze = 1; run(0.1); r.low = true; run(1); assert.equal(input.trim.fwd, 0);
});
test('VR: every button can be pressed by itself, once per press', () => {
  const { input, pit, run, l } = seat();
  for (const b of BUTTONS.filter(b => !b.set && b.id !== 'clear')) { l.tip = [...b.at]; run(); assert.deepEqual(input.take(), [b.id]); l.tip = [b.at[0], b.at[1], b.at[2] + 0.2]; run(0.1); assert.equal(pit.down.left, null); }
  const all = BUTTONS.flatMap((a, i) => BUTTONS.slice(i + 1).map(b => Math.hypot(...a.at.map((v, k) => v - b.at[k])))); assert.ok(Math.min(...all) > 0.052, 'two buttons under one finger');
});
test('VR: the height buttons move the collective and are saved', () => {
  const { input, pit, run, l } = seat(), b = BUTTONS.find(b => b.id === 'leverUp'), was = pit.places(input).lever[1];
  l.tip = [...b.at]; run(1); assert.ok(pit.places(input).lever[1] > was + 0.05); l.tip = [0, 0, 0]; run(0.1); assert.ok(input.take().includes('keep'));
});
test('VR: nothing moves while the game is paused, but the menu button works', () => {
  const { input, pit, l, r } = seat(); pit.mode = 'menu'; pit.dt = 1 / 72; l.squeeze = r.squeeze = 1; l.p[1] += 0.2; l.tip = [...BUTTONS.find(b => b.id === 'pause').at];
  input.update(0); assert.equal(input.lever, 0); assert.deepEqual(input.take(), ['pause']);
});
test('VR: controls click in the hand that moves them', () => {
  const { pit, run, l } = seat(); l.squeeze = 1; run(0.1); assert.equal(pit.pulses.splice(0)[0].side, 'left'); l.p[1] += 0.1; run(0.1); assert.ok(pit.pulses.length && pit.pulses.every(p => p.side === 'left'));
});
test('VR: a hand that is out of sight for a moment keeps its hold', () => {
  const { input, pit, run, l } = seat(); l.squeeze = 1; run(0.1); l.p[1] += 0.14; run(0.1); const was = input.lever; pit.hands.left = null; run(); assert.equal(input.lever, was); assert.equal(pit.holder('lever'), 'left');
});
test('VR: two hands lift off, hover and set down again', () => {
  const { input, pit, l, r } = seat(), g = new Game(), h = g.heli; g.options.wind = 'off'; input.settings.assistVR = true; l.squeeze = r.squeeze = 1;
  const base = l.p[1], ground = h.y, clamp = (v, m) => Math.min(m, Math.max(-m, v)); let most = 0;
  for (let i = 0; i < 72 * 50 && !g.crashed; i++) {
    const t = i / 72, want = t < 25 ? ground + 8 : ground - 1, climb = clamp((want - h.y) * 0.4, t < 25 ? 1.5 : 0.8);
    l.p[1] = Math.min(base + 0.28, Math.max(base, l.p[1] + clamp((climb - h.vy) * 0.06, 0.08) / 72));
    const s = Math.sin(h.yaw), c = Math.cos(h.yaw), ahead = -(h.vx * s + h.vz * c), side = h.vx * c - h.vz * s;
    const a = about('x', clamp(ahead * 8, 14)), b = about('z', clamp(side * 8, 14)); r.q = [a[0], 0, b[2], Math.sqrt(1 - a[0] ** 2 - b[2] ** 2)];
    pit.dt = 1 / 72; input.update(1 / 72); for (let k = 0; k < 5; k++) if ((i * 5 + k) % 3 === 0) g.step(input, STEP);
    most = Math.max(most, h.y - ground);
  }
  assert.ok(!g.crashed && most > 4, `rose ${most}`); assert.ok(h.health === 100);
});
