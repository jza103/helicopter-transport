// The practice area: every drill flown well and badly, and what the coach makes of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, STEP } from '../src/game.js';
import { startPractice } from '../src/scenarios.js';
import { AIRCRAFT } from '../src/aircraft.js';
import { DRILLS, coachWants, drillButton, easiest, easySpeed, recordOf, swings } from '../src/practice.js';
import { fly } from '../src/student.js';
import { standing } from '../src/jobs.js';

const calm = { fuel: true, damage: true, wind: 'light', night: false }, still = { fwd: 0, right: 0, yaw: 0, assist: false };
const begin = (id, more = {}, options = calm) => { const g = startPractice(id, options, more); g.held = false; g.wait = 0; return g; };
/** Flies one try as the coach would, with `spoil` changing what the hands want or do. */
function once(id, { level = 0, craft = 'small', spoil = (g, w, hands) => hands(w), secs = 125, wind = 'light' } = {}) {
  const drills = { [id]: { level, tries: 0, best: 0, last: [] } }, g = begin(id, { craft, drills }, { ...calm, wind }), mind = { x: 0, z: 0, cap: 1 };
  for (let t = 0; t < secs && !drills[id].tries && !g.crashes; t += STEP) g.step({ ...spoil(g, coachWants(g), w => fly(g, w, mind, STEP, false), t), assist: false });
  return { g, r: drills[id], last: g.field.last, tips: g.field.last?.tips.join(' ') ?? '' };
}

for (const { id } of DRILLS) test(`drill flown with care, in every helicopter and on the hardest level: ${id}`, () => {
  for (const craft of Object.keys(AIRCRAFT)) for (const level of [0, 3]) { const { g, r } = once(id, { craft, level }); assert.equal(g.crashes, 0, craft); assert.ok(r.last[0] >= 80, `${craft}, level ${level}: ${r.last} ${g.field.last?.tips}`); }
});
test('the coach shows each drill without a crash, and then it is the player’s turn', () => {
  for (const { id } of DRILLS) {
    const g = startPractice(id, { ...calm, wind: 'strong' }); assert.equal(g.buttonLabel, 'Show me'); g.toggleHook(); assert.ok(!g.held && g.field.demo && g.buttonLabel === 'My turn');
    for (let t = 0; t < 120 && g.field.demo; t += STEP) { g.step({ ...still, lever: 0 }); if (g.field.demo) assert.ok(g.given, 'the controls move along'); }
    assert.ok(!g.field.demo && g.held && g.crashes === 0 && !recordOf(g, id).tries, id); assert.match(g.brief, /Level 1/);
  }
});
test('a busy hand, a wandering height and a slow answer each get their own advice', () => {
  const busy = once('drillHover', { spoil: (g, w, f, t) => { const c = f(w); return { ...c, fwd: c.fwd + 0.45 * Math.sin(t * 4), right: c.right + 0.4 * Math.sin(t * 3.3) }; } });
  assert.match(busy.tips, /back and forth \d+ times/);
  const high = once('drillHover', { spoil: (g, w, f) => f({ ...w, climb: (4 + 7.5 - g.heli.y) * 0.5 }) }); assert.match(high.tips, /too high/); assert.ok(high.last.score < 80);
  const lift = { a: [0.1, 0.9, 0.1, 0.9, 0.1], b: [0, 0.05, 0, 0.05] }; assert.equal(swings(lift.a, 0.3).n, 3); assert.equal(swings(lift.b, 0.3).n, 0);
});
test('slowing down: sliding past and climbing with the nose up are told apart', () => {
  const late = once('drillStop', { spoil: (g, w, f) => { const d = 430 - g.heli.z; return f({ ...w, vx: 0, vz: d > 60 ? g.field.level.speed : Math.max(-4, d * 0.15) }); } }); assert.match(late.tips, /past the middle/);
  const up = once('drillStop', { spoil: (g, w, f) => { const c = f(w); return { ...c, lever: Math.max(c.lever, 0.55) }; } }); assert.match(up.tips, /climbed/); assert.ok(up.last.score < 80);
  assert.ok(easySpeed(200) > easySpeed(100) && easySpeed(0) === 0);
});
test('the mirror read the wrong way round is noticed', () => {
  assert.match(once('drillMirror', { spoil: (g, w, f, t) => f(t < 6 ? { ...w, vx: -w.vx * 0.5, vz: -w.vz * 0.5 } : w) }).tips, /down is ahead of you/);
});
test('climbing before you are above the load swings it out, and the coach says so', () => {
  const yank = once('drillLift', { spoil: (g, w, f) => f({ ...w, climb: 2 }) }); assert.match(yank.tips, /when it left the ground/); assert.match(yank.tips, /yanks/); assert.ok(yank.last.score < 80);
});
test('levels go up after a good try and down after two poor ones, and the record is saved', () => {
  const { g, r } = once('drillHover'); assert.equal(r.level, 1); assert.equal(r.best, r.last[0]); assert.match(g.brief, /Next level/);
  for (let t = 0; t < 12; t += STEP) g.step({ ...fly(g, coachWants(g), (g.m ??= { x: 0, z: 0, cap: 1 }), STEP, false) }); assert.ok(g.field.level.r < 6 && g.field.rest === undefined, 'goes on by itself');
  const poor = { drillHover: { level: 2, tries: 4, best: 90, last: [90], low: 1 } }, b = begin('drillHover', { drills: poor }); b.field.t = 20; b.field.begun = true; b.field.log = Array.from({ length: 200 }, (_, i) => ({ t: i / 10, fwd: 0, right: 0, yaw: 0, lever: 0.5, x: 0, z: 0, y: 9, high: 5, ahead: 20, side: 0, va: 0, vr: 0, vy: 0, nose: 0, up: 0, d: 20, v: 0, hook: 0 })); b.step({ ...still, lever: b.heli.lever });
  assert.equal(poor.drillHover.level, 1); assert.equal(poor.drillHover.best, 90);
  const home = new Game(); home.drills = r ? { drillHover: r } : {}; const back = new Game(JSON.parse(JSON.stringify(home.save()))); assert.equal(recordOf(back, 'drillHover').level, 1); easiest(back, 'drillHover'); assert.equal(recordOf(back, 'drillHover').level, 0); assert.equal(recordOf(back, 'drillHover').tries, 1);
});
test('a crash starts the drill over, and no drill counts as a mission', () => {
  const g = begin('drillStop'); for (let t = 0; t < 40 && !g.crashes; t += STEP) g.step({ ...still, fwd: 1, lever: 0 }); assert.equal(g.crashes, 1);
  for (let t = 0; t < 4 && !g.held; t += STEP) g.step({ ...still, lever: 0 }); assert.ok(g.held && g.heli.agl > 10 && !g.field.last); assert.equal(standing(g), null); assert.ok(g.inLesson && !g.canSwitch && !g.done.length && !g.marshals.length);
  drillButton(g); assert.ok(g.field.demo);
});
