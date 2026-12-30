import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, STEP } from '../src/game.js';
import { FAULTS, STEPS, has, sync } from '../src/student.js';
import { PEOPLE, STUDENT, lineOf } from '../src/story.js';
import { BASE } from '../src/terrain.js';
import { fieldOf } from '../src/field.js';
import { freeze } from '../src/steady.js';
import { isOpen, jobOf, openJobs } from '../src/jobs.js';
import { startScenario } from '../src/scenarios.js';
import { insideOf } from '../src/cabin.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), off = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
/** The parts of Input that the lessons use, and a player who works them. `mode`: 'none' never helps, 'good' does, 'talk' only speaks. */
function desk() { return { lever: 0, fwd: 0, right: 0, yaw: 0, assist: true, setLever(v) { this.lever = v; }, clearTrim() {} }; }
function teacher(g, input, mode) {
  const h = g.heli, f = g.field, s = Math.sin(h.yaw), c = Math.cos(h.yaw), dt = STEP;
  let q0 = null, seen = 0;
  const speedTo = (vx, vz) => { const ax = vx - g.heli.vx, az = vz - g.heli.vz, s = Math.sin(g.heli.yaw), c = Math.cos(g.heli.yaw); input.fwd = clamp((-ax * s - az * c) * 0.12 + g.heli.pitch * 1.6 + g.heli.pitchV * 0.3, -0.7, 0.7); input.right = clamp((ax * c - az * s) * 0.12 + g.heli.roll * 1.6 + g.heli.rollV * 0.3, -0.7, 0.7); };
  const goTo = p => { const dx = p.x - g.heli.x, dz = p.z - g.heli.z, d = Math.hypot(dx, dz) || 1, v = Math.min(6, d * 0.2); speedTo(dx / d * v, dz / d * v); };
  const climb = y => { const want = clamp((y - g.heli.y) * 0.4, -1.3, 1.5); input.lever = clamp(input.lever + clamp((want - g.heli.vy) * 0.15, -0.25, 0.25) * dt, 0, 1); };
  return () => {
    const h = g.heli, f = g.field, q = f?.fault; input.fwd = input.right = input.yaw = 0; if (!f) return;
    if (f.phase === 'ready' && h.grounded && h.lever < 0.05) g.toggleHook();
    const st = f.phase ? null : STEPS[f.n], o = st?.goals?.[f.goal];
    if (st?.mine && !(f.pause > 0) && f.over === undefined) {
      if (st.id === 'showLever') climb(h.y - h.agl + (f.goal ? 5 : 10));
      else if (st.id === 'showCyclic') goTo(o.spot);
      else if (st.id === 'round') { goTo(o.spot); climb(BASE.y + 10); }
      else if (st.id === 'showYaw') input.yaw = clamp(-off(Math.atan2(h.x - o.look.x, h.z - o.look.z), h.yaw) * 0.8 + h.yawV * 0.5, -0.6, 0.6);
      else if (h.grounded && f.flew) input.lever = Math.max(0, input.lever - 0.3 * dt);
      else { goTo(BASE); climb(h.grounded || Math.hypot(h.x - BASE.x, h.z - BASE.z) > 3.5 || Math.hypot(h.vx, h.vz) > 1 ? BASE.y + 9 : h.y - 1.6); }
    }
    if (q !== q0) { q0 = q; seen = 0; } if (!q || mode === 'none') return;
    if (q.wrong > 0.12) seen += dt; if (seen < 0.7) return;
    if (mode === 'talk') return g.toggleHook();
    if (q.id === 'bank') input.right = q.way > 0 ? -0.7 : 0.7; else if (q.id === 'nose') input.fwd = -0.6; else if (q.id === 'slow') input.fwd = 0.8;
    else if (q.id === 'fast') { const a = Math.atan2(BASE.x - h.x, BASE.z - h.z); speedTo(Math.sin(a) * 4, Math.cos(a) * 4); } else if (q.id === 'drift') speedTo(0, 0);
    else if (q.id === 'spin') input.yaw = q.way === 'left' ? 0.6 : -0.6; else input.lever += (q.id === 'climb' ? -0.3 : 0.35) * dt;
  };
}
function flown(id, craft, mode, wind = 'light') {
  const g = new Game(), input = desk(), log = []; g.openAll = true; g.options.wind = wind; g.craft = craft; g.placeAtPad(); assert.ok(g.pick(id));
  const play = teacher(g, input, mode); let t = 0;
  for (; t < 330 && !g.did(id); t += STEP) { sync(g, input); play(); g.step(input, STEP); log.push(...g.events.splice(0)); }
  return { g, t, log, said: log.filter(e => e.type === 'said') };
}

for (const [craft, wind] of [['small', 'light'], ['medium', 'strong']]) test(`first lesson: a player who shows and corrects in time finishes it in the ${craft} helicopter, in ${wind} wind`, () => {
  const { g, t, said } = flown('student', craft, 'good', wind);
  assert.ok(g.did('student'), 'finished'); assert.equal(g.crashes, 0); assert.ok(g.medals.student >= 2, `${g.best.student}`); assert.ok(t > 90 && t < 300, `${t}`);
  assert.ok(said.some(e => e.text === lineOf('you', 'patience')));
});
test('nobody helps: the steady hold catches every mistake, nothing crashes, and it earns bronze', () => {
  for (const [id, craft, wind] of [['student', 'small', 'breezy'], ['circuit', 'small', 'strong'], ['circuit', 'heavy', 'strong']]) {
    const { g } = flown(id, craft, 'none', wind); assert.ok(g.did(id), `${id} ${craft}`); assert.equal(g.crashes, 0, `${id} ${craft}`); assert.equal(g.medals[id], 1);
  }
});
test('circuits: taking the controls wins gold; words alone are too late for some mistakes', () => {
  const good = flown('circuit', 'small', 'good'); assert.equal(good.g.medals.circuit, 3, `${good.g.best.circuit}`); assert.equal(good.g.crashes, 0);
  const talk = flown('circuit', 'small', 'talk'); assert.ok(talk.g.medals.circuit < 3); assert.ok(talk.said.some(e => e.text === lineOf('student', 'frozen')));
});
test('a touch takes a control over from where it is, and the student gets it back soon after', () => {
  const g = startScenario('studentDrift', { fuel: true, damage: true, wind: 'light' }), input = desk(); g.held = false;
  const run = (secs, each = () => {}) => { for (let t = 0; t < secs; t += STEP) { sync(g, input); each(); g.step(input, STEP); } };
  run(3); assert.ok(!has(g, 'cyclic')); assert.equal(fieldOf(g).gauge(g, g.field).text, STUDENT);
  input.fwd = 0.1; run(0.2); assert.ok(!has(g, 'cyclic'), 'a thumb that only rests there takes nothing');
  input.fwd = 0.5; run(0.2); assert.ok(has(g, 'cyclic')); assert.equal(g.given.fwd, 0.5);
  input.fwd = 0; run(0.6); assert.ok(!has(g, 'cyclic'));
  // The collective of the player goes along with the student's, so that taking it starts without a jump.
  const c = startScenario('circuitFast', { fuel: true, damage: true, wind: 'light' }), was = desk(); c.held = false;
  for (let t = 0; t < 1.5; t += STEP) { sync(c, was); c.step(was, STEP); }
  sync(c, was); const before = c.heli.lever; assert.ok(before > 0.1); was.lever += 0.003; c.step(was, STEP); assert.ok(!has(c, 'lever'), 'a hand that trembles'); sync(c, was); was.lever += 0.04; c.step(was, STEP); assert.ok(has(c, 'lever')); assert.ok(Math.abs(c.given.lever - before - 0.04) < 0.01, `${c.given.lever} ${before}`);
});
test('speaking up when nothing is wrong costs confidence', () => {
  const g = startScenario('circuit', { fuel: true, damage: true, wind: 'off' }), input = desk(); g.held = false; const step = s => { for (let t = 0; t < s; t += STEP) { sync(g, input); g.step(input, STEP); } };
  step(0.5); assert.equal(fieldOf(g).label(g, g.field), `${STUDENT} flies`); g.toggleHook(); step(4); assert.ok(!g.heli.grounded, 'the student lifts off'); assert.equal(g.field.fault, null);
  g.toggleHook(); assert.equal(g.field.wrongly, 1); assert.equal(fieldOf(g).care(g, g.field), 95);
});
test('while teaching nobody gets out, freeze stops the world, and the student sits beside the player', () => {
  const g = startScenario('studentDrift', { fuel: true, damage: true, wind: 'light' }), input = desk(); g.held = false; g.step(input, STEP);
  assert.ok(!g.canStepOut); assert.ok(insideOf(g).people.some(p => p.seat === 0 && p.kind === 'student'));
  g.heli.vx = 2; freeze(g, input); assert.ok(g.frozen); freeze(g, input); assert.ok(!g.frozen && g.heli.vx === 2, 'goes on as it was, so freezing cannot put a mistake right');
});
test('the first lesson is open from the start and holds nothing back, the circuits come after it', () => {
  const g = new Game(); assert.deepEqual(openJobs(g).map(j => j.id).sort(), ['student', 'survey']); assert.ok(!isOpen(g, jobOf('circuit')));
  g.done = ['survey', 'scenic']; assert.ok(!isOpen(g, jobOf('circuit'))); g.done.push('student'); assert.ok(isOpen(g, jobOf('circuit')));
  g.pick('student'); assert.equal(g.rig, 'none'); assert.ok(g.pick('survey')); assert.equal(g.rig, 'hook');
});
test('everyone in the story has a name, a sound and lines, and every mistake has its words', () => {
  for (const p of Object.values(PEOPLE)) { assert.ok(p.name && p.tone.length === 2); for (const l of Object.values(p.lines)) assert.ok([l].flat().every(x => x.length > 5)); }
  assert.equal(lineOf('student', 'Hello.'), `${STUDENT}: “Hello.”`); for (const f of Object.values(FAULTS)) assert.ok(f.name && f.tell && f.hint({ heli: {} }, { way: 'left' }));
});
test('after the first lesson the player flies about, with nothing underneath, until Robin calls about the sawmill', () => {
  const g = new Game(); g.pick('student'); assert.equal(g.rig, 'none'); g.heli.grounded = true; g.finishJob('', 90); for (let i = 0; i < 1800 && !g.calls.ring; i++) g.step(desk(), STEP);
  assert.ok(g.free && !g.current); assert.equal(g.calls.ring?.id, 'survey'); assert.equal(g.rig, 'none'); assert.ok(g.pick('survey')); assert.equal(g.rig, 'hook');
});
