import test from 'node:test';
import assert from 'node:assert/strict';
import { Calibration, STEPS, judge } from '../src/calibrate.js';
import { Cockpit } from '../src/cockpit.js';
import { Input } from '../src/input.js';
import { defaults } from '../src/controls.js';

const RAD = Math.PI / 180, DT = 1 / 72;
const hand = at => ({ p: [...at], q: [0, 0, 0, 1], tip: [0, 0, -0.15], squeeze: 0, trigger: 0, press: false, low: false, high: false, x: 0, y: 0 });
/** A player at the controls, with hands that wander and tremble as much as asked (m and degrees). */
function player(shaky = 0) {
  const input = Object.create(Input.prototype);
  Object.assign(input, { settings: defaults(), lever: 0.3, fwd: 0, right: 0, yaw: 0, trim: { fwd: 0.2, right: 0, yaw: -0.3 }, wait: {}, actions: [], keys: new Set() });
  const pit = (input.cockpit = new Cockpit()), guide = new Calibration(input, pit); pit.mode = 'tune';
  const at = pit.places(input), l = (pit.hands.left = hand(at.lever)), r = (pit.hands.right = hand(at.cyclic)), me = { r: [...r.p], l: [...l.p], twist: 0, t: 0 };
  const frame = move => {
    move?.(me); me.t += DT; const w = k => shaky * (Math.sin(me.t * 1.7 + k) + 0.25 * Math.sin(me.t * 55 + k));
    r.p = me.r.map((v, i) => v + w(i)); l.p = me.l.map((v, i) => v + w(i + 4)); const a = -(me.twist + 900 * w(7)) * RAD / 2; r.q = [0, Math.sin(a), 0, Math.cos(a)];
    pit.dt = DT; guide.sit(pit.mode === 'tune'); input.update(DT); guide.update(DT); input.take();
  };
  const run = (s, move) => { for (let i = 0; i < s / DT; i++) frame(move); };
  const hold = () => { l.squeeze = r.squeeze = 1; run(0.2); }, go = id => { guide.open(STEPS.findIndex(s => s.id === id)); hold(); r.low = true; run(0.05); r.low = false; assert.equal(guide.phase, 'run', id); };
  return { input, pit, guide, me, run, go, frame, l, r };
}
const found = (g, name) => g.findings().find(x => x.name === name);

test('calibration: shaky hands are told to use dead zones on all three controls, steady ones are left alone', () => {
  const calm = player(0.0002); calm.go('still'); calm.run(11); assert.equal(calm.guide.phase, 'result');
  for (const n of ['Cyclic: dead zone', 'Cyclic: smoothing', 'Collective: dead zone']) assert.ok(!found(calm.guide, n).key, found(calm.guide, n).text);
  const p = player(0.006); p.go('still'); p.run(11); const f = p.input.feel;
  for (const [n, key] of [['Cyclic: dead zone', 'vrCyclicDead'], ['Pedals: dead zone', 'vrTwistDead'], ['Collective: dead zone', 'vrLeverDead']]) { const x = found(p.guide, n), was = f[key]; assert.ok(x.to > was, n + x.text); p.guide.use(x); assert.equal(f[key], x.to); assert.ok(p.guide.isUsed(found(p.guide, n)), 'still listed once used'); p.guide.use(x); assert.equal(f[key], was); }
});
test('calibration: the reach of a short arm shortens the travel, and a twisting wrist widens the pedal dead zone', () => {
  const p = player(); p.go('reach'); const home = [...p.me.r]; p.run(9, me => { me.r = [home[0] + 0.08 * Math.sin(me.t * 2), home[1], home[2] + 0.08 * Math.cos(me.t * 2)]; me.twist = 7 * Math.sin(me.t * 2); });
  assert.ok(Math.abs(found(p.guide, 'Cyclic: sensitivity').to - 0.08) < 0.011, JSON.stringify(found(p.guide, 'Cyclic: sensitivity'))); assert.ok(found(p.guide, 'Pedals: dead zone').to >= 7);
  // It waits for a side that was forgotten.
  const q = player(); q.go('twist'); q.run(10, me => { me.twist = 30 * Math.abs(Math.sin(me.t)); }); assert.equal(q.guide.phase, 'run'); assert.equal(q.guide.sign, 'Also twist left');
});
test('calibration: the targets can be hit with all three controls, trying settings without changing any', () => {
  for (const id of ['cyclic', 'pedals', 'lever']) {
    const p = player(0.0003), before = JSON.stringify(p.input.settings), tried = new Set(); p.go(id);
    for (let i = 0; i < 72 * 200 && p.guide.phase === 'run'; i++) p.frame(me => {
      const { guide, pit } = p, [x, y] = guide.dot(), [tx, ty] = guide.target, dx = tx - x, dy = ty - y; tried.add(JSON.stringify(pit.trying));
      if (id === 'lever') me.l[1] += dy * 0.01; else if (id === 'pedals') me.twist += dx * 1.5; else { me.r[0] += dx * 0.008; me.r[2] -= dy * 0.008; }
    });
    assert.equal(p.guide.phase, 'result', id); assert.equal(tried.size, 3, 'yours, finer and coarser'); assert.equal(p.pit.trying, null); assert.equal(JSON.stringify(p.input.settings), before);
  }
});
test('calibration: only a clear difference on the targets is a reason to change the sensitivity', () => {
  const round = (...times) => times.map(time => ({ time, past: time > 2 })), own = round(1.5, 1.4, 1.6, 1.5, 1.7, 1.4);
  assert.equal(judge([own, round(1.4, 1.5, 1.5, 1.4, 1.6, 1.4), round(1.6, 1.5, 1.6, 1.6, 1.6, 1.5), own]).best, 'keep');
  assert.equal(judge([own, round(1, 1, 1.1, 1, 1.2, 1), own, own]).best, 'finer'); assert.equal(judge([own, own, round(1, 1, 1.1, 1, 1.2, 1), own]).best, 'coarser');
  assert.equal(judge([own, round(0.1, 0.1, 1.7, 1.6, 1.8, 1.5), own, own]).best, 'keep', 'two lucky targets do not count');
  assert.ok(judge([own, own, own, round(1, 1, 1, 1, 1, 1)]).learned > 0.3);
});
test('calibration: the controls come to resting hands, and the flight gets its own controls back', () => {
  const p = player(); p.guide.open(0); p.run(0.1); p.me.r[1] -= 0.1; p.me.l[1] += 0.1; p.l.squeeze = p.r.squeeze = 1; p.run(1.2); assert.ok(Math.abs(p.input.feel.vrStickHigh + 0.1) < 0.011); assert.ok(Math.abs(p.input.feel.vrLeverHigh - (0.1 + 0.3 * 0.28 - 0.14)) < 0.011); assert.equal(p.guide.phase, 'result');
  p.go('cyclic'); p.run(1, me => { me.r[2] -= 0.001; me.l[1] += 0.002; }); assert.ok(p.input.lever > 0.4);
  p.pit.mode = 'fly'; p.run(0.5); assert.equal(p.input.lever, 0.3); assert.deepEqual(p.input.trim, { fwd: 0.2, right: 0, yaw: -0.3 }); assert.equal(p.pit.trying, null); assert.equal(p.guide.phase, 'ready'); assert.ok(!p.pit.holder('cyclic') && !p.pit.holder('lever'), 'nothing is held until the hand squeezes again');
});
test('VR: the collective can wait for a hand that wanders', () => {
  const p = player(); p.pit.mode = 'fly'; p.input.feel.vrLeverDead = 0.01; p.run(0.1); p.l.squeeze = 1; p.run(0.1); const y = p.me.l[1], was = p.input.lever;
  p.me.l[1] = y + 0.008; p.run(0.1); assert.ok(Math.abs(p.input.lever - was) < 1e-9); p.me.l[1] = y + 0.05; p.run(0.1); assert.ok(Math.abs(p.input.lever - was - 0.04 / 0.28) < 1e-6); p.me.l[1] = y + 0.035; p.run(0.1); assert.ok(Math.abs(p.input.lever - was - 0.04 / 0.28) < 1e-6, 'and when it turns round');
});
