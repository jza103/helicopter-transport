import test from 'node:test';
import assert from 'node:assert/strict';
import { Calibration, STEPS, judge, nextTry, pathOf } from '../src/calibrate.js';
import { Cockpit } from '../src/cockpit.js';
import { Input } from '../src/input.js';
import { defaults } from '../src/controls.js';
import { pickPreset } from '../src/presets.js';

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
const done = p => { p.r.low = true; p.run(0.05); p.r.low = false; p.run(0.05); };
test('calibration: a reach test ends only with the button, and only after every side', () => {
  const p = player(); p.go('reach'); const home = [...p.me.r], x = d => me => { me.r[0] = home[0] + d; }; p.run(10); done(p); assert.equal(p.guide.phase, 'run', 'nothing moved yet');
  for (const d of [0.04, -0.04]) p.run(0.5, x(d)); for (const d of [0.04, -0.04]) p.run(0.5, me => { me.r[0] = home[0]; me.r[2] = home[2] + d; }); p.run(20); assert.equal(p.guide.phase, 'run', 'it waits for the player to go further');
  p.run(3, me => { me.r = [home[0] + 0.15 * Math.sin(me.t * 3), home[1], home[2] + 0.15 * Math.cos(me.t * 3)]; me.twist = 7 * Math.sin(me.t * 2); }); assert.match(p.guide.sign, /left 15 cm, right 15 cm.*when done/); done(p); assert.equal(p.guide.phase, 'result');
  assert.ok(!found(p.guide, 'Cyclic: sensitivity').key, found(p.guide, 'Cyclic: sensitivity').text); assert.ok(found(p.guide, 'Pedals: dead zone').to >= 6);
  const q = player(); q.go('twist'); q.run(5, me => { me.twist = 30 * Math.abs(Math.sin(me.t)); }); done(q); assert.equal(q.guide.phase, 'run', 'left is missing');
});
test('calibration: reach never makes a control more sensitive while half the travel is in reach', () => {
  const p = player(), s = () => found(p.guide, 'Cyclic: sensitivity'); p.guide.data.reach = { far: 0.07, twist: 0 }; assert.ok(!s().key); p.guide.data.reach.far = 0.04; assert.ok(Math.abs(s().to - 0.08) < 1e-9);
});
/** Follows the dot like a person: late, and only as well as the hand can. */
const chase = p => { const old = []; return me => {
  const { guide: g } = p, id = g.step?.id; if (!g.step?.aim) return; const [x, y] = g.dot(), [tx, ty] = g.target; old.push([tx - x, ty - y]); const [dx, dy] = old.length > 12 ? old.shift() : [0, 0], f = { ...p.input.feel, ...p.pit.trying };
  if (id === 'lever') me.l[1] += dy / 2 * f.vrTravel * 0.06; else if (id === 'pedals') me.twist += dx * f.vrTwist * 0.06; else { me.r[0] += dx * f.vrReach * 0.06; me.r[2] -= dy * f.vrReach * 0.06; }
}; };
test('calibration: a stick made far too sensitive is found out by following the dot, and nothing is changed meanwhile', () => {
  const p = player(0.002); p.input.feel.vrReach = 0.05; const before = JSON.stringify(p.input.settings), tried = []; p.go('cyclic');
  for (let i = 0, c = chase(p); i < 72 * 400 && p.guide.phase === 'run'; i++) { p.frame(c); const r = p.pit.trying?.vrReach; if (r && tried.at(-1) !== r) tried.push(r); }
  assert.equal(p.guide.phase, 'result'); assert.ok(tried.length >= 4 && tried[0] === 0.05 && tried.at(-1) === 0.05, tried.join()); assert.equal(JSON.stringify(p.input.settings), before);
  const x = found(p.guide, 'Cyclic: sensitivity'); assert.ok(x.to >= 0.1, x.text); assert.match(x.text, /Too sensitive/); assert.ok(!p.guide.plain); p.guide.standard(); assert.equal(p.input.feel.vrReach, 0.12); assert.ok(p.guide.plain);
});
test('calibration: the dot can be followed with the pedals and the collective too, and a round goes on after letting go', () => {
  for (const id of ['pedals', 'lever']) {
    const p = player(0.0005); p.go(id); const c = chase(p); p.run(60, c); assert.equal(p.guide.round, 1, id); p.l.squeeze = p.r.squeeze = 0; p.run(0.5); assert.equal(p.guide.phase, 'ready'); assert.equal(p.pit.trying, null);
    const at = p.pit.places(p.input); p.me.r = [...at.cyclic]; p.me.l = [...at.lever]; p.me.twist = 0; p.run(0.1); p.l.squeeze = p.r.squeeze = 1; p.run(0.2); p.r.low = true; p.run(0.05); p.r.low = false; assert.equal(p.guide.phase, 'run'); assert.equal(p.guide.round, 1, 'the finished round counts');
    for (let i = 0; i < 72 * 400 && p.guide.phase === 'run'; i++) p.frame(c); assert.equal(p.guide.phase, 'result', id);
  }
});
test('calibration: it goes on to finer or coarser settings only while that clearly helps, and then checks your own again', () => {
  const play = (score, can) => { const r = []; for (let k; (k = nextTry(r, can)) !== null;) r.push({ k, score: score(k, r.length) }); return { ks: r.map(x => +x.k.toFixed(2)), best: judge(r).best.k, learned: judge(r).learned }; };
  assert.deepEqual(play(() => 1), { ks: [1, 1.5, 0.67], best: 1, learned: 0 });
  assert.deepEqual(play(k => 1 / k), { ks: [1, 1.5, 2.25, 3.38, 1], best: 3.375, learned: 0 }); assert.deepEqual(play(k => 1 / k, k => k < 2).ks, [1, 1.5, 1]); assert.equal(play(k => Math.abs(Math.log(k * 1.5)) + 0.5).best, 1 / 1.5);
  const practice = play((k, n) => 0.8 ** n); assert.ok(practice.learned > 0.5); assert.equal(play((k, n) => (n ? 0.7 : 1)).best, 1, 'better with practice is not a better setting');
  const at = [13, 20, 28, 40].map(t => pathOf('cyclic', 0, t)); for (const i of [0, 1, 3]) assert.ok(Math.hypot(...at[i]) < 0.16); let most = 0; for (let t = 24; t < 32; t += 0.1) most = Math.max(most, Math.hypot(...pathOf('cyclic', 0, t))); assert.ok(most > 0.2 && most < 0.45, `${most}`);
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

test('calibration: it goes on from a control preset, and puts that preset back', () => {
  const p = player(0.0002), f = p.input.feel; pickPreset(p.input.settings, 'steady'); p.go('still'); p.run(11); assert.ok(!found(p.guide, 'Cyclic: dead zone').key, found(p.guide, 'Cyclic: dead zone').text);
  // Following the dot by what the sign shows, with Steady hand on.
  p.go('cyclic'); const gain = 0.05; for (let i = 0; i < 280 / DT && p.guide.phase === 'run'; i++) p.frame(me => { const [x, y] = p.guide.dot(), [tx, ty] = p.guide.target; me.r[0] += (tx - x) * gain * 0.2; me.r[2] -= (ty - y) * gain * 0.2; });
  const x = found(p.guide, 'Cyclic: sensitivity'); assert.ok(x, `it came to an end, ${p.guide.phase}`); assert.equal(f.vrReach, 0.14, 'nothing changed yet'); assert.equal(f.vrSteady, 3);
  p.guide.use({ key: 'vrReach', to: 0.21 }); assert.ok(!p.guide.plain); p.guide.standard(); assert.equal(f.vrReach, 0.14); assert.ok(p.guide.plain);
  p.guide.use({ key: 'vrReach', to: 0.21 }); pickPreset(p.input.settings, 'long'); p.guide.preset(); assert.ok(!found(p.guide, 'Cyclic: sensitivity') && !('vrReach' in p.guide.used), 'another preset has to be measured again');
});
