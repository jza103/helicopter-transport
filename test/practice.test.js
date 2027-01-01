// The practice area: every drill flown well and badly, and what the coach makes of it.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { Game, STEP } from '../src/game.js';
import { startPractice } from '../src/scenarios.js';
import { AIRCRAFT } from '../src/aircraft.js';
import { DRILLS, canCorrect, coachWants, correct, drillButton, easiest, easySpeed, flyOn, lineText, recordOf, swings, techniqueOf, wrongs } from '../src/practice.js';
import { fly } from '../src/student.js';
import { hoverOf } from '../src/steady.js';
import { standing } from '../src/jobs.js';

const calm = { fuel: true, damage: true, wind: 'light', night: false }, still = { fwd: 0, right: 0, yaw: 0, assist: false };
// Crates and loads lie somewhere else every time. The same places on every run, so that a failure means something has changed.
let seed = 1; Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
beforeEach(() => { seed = 20260; });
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
test('the coach and freeze also fly with the realistic middle of the stick', () => {
  for (const { id } of DRILLS) for (const craft of ['small', 'heavy']) { const { g, r } = once(id, { craft, spoil: (g, w, hands) => { g.realCenter = true; return hands(w); } }); assert.ok(g.heli.real); assert.equal(g.crashes, 0, `${id} ${craft}`); assert.ok(r.last[0] >= 80, `${id} ${craft}: ${r.last} ${g.field.last?.tips}`); }
  const g = new Game(); g.options.wind = 'off'; g.realCenter = true; Object.assign(g.heli, { y: 300, grounded: false, lever: 0.6, blade: 0.6 }); for (let t = 0; t < 1; t += STEP) g.step({ ...still, fwd: 0.1, lever: g.heli.lever }); g.heli.vx = g.heli.vz = 0;
  const o = hoverOf(g, true); Object.assign(g.heli, o.pose, { vx: 0, vy: 0, vz: 0, lever: o.lever }); for (let t = 0; t < 2; t += STEP) g.step({ ...o, assist: true }); assert.ok(Math.hypot(g.heli.vx, g.heli.vz) < 0.8, `${g.heli.vx} ${g.heli.vz}`);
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
  for (let t = 0; t < 4 && !g.held; t += STEP) g.step({ ...still, lever: 0 }); assert.ok(g.held && g.heli.agl > 10); assert.match(g.brief, /Crashed\. You came down at/); assert.equal(standing(g), null); assert.ok(g.inLesson && !g.canSwitch && !g.done.length && !g.marshals.length);
  drillButton(g); assert.ok(g.field.demo);
});

/** Flies for a while with hands that `spoil` the coach's, and stops in the middle of the try. */
function half(id, secs, spoil, more = {}) { const g = begin(id, more), mind = { x: 0, z: 0, cap: 1 }; for (let t = 0; t < secs; t += STEP) g.step({ ...spoil(g, coachWants(g), w => fly(g, w, mind, STEP, false), t), assist: false }); assert.equal(g.crashes, 0); return g; }
const MESS = {
  drillHover: [7, (g, w, f, t) => { const c = f({ ...w, climb: 0.9 }); return { ...c, fwd: c.fwd + 0.45 * Math.sin(t * 4), right: c.right + 0.4 * Math.sin(t * 3.3) }; }, /back and forth|too high/],
  drillStop: [14, (g, w, f) => f({ ...w, vx: 3, vz: 14 }), /still doing .* where .* leaves room/],
  drillMirror: [7, (g, w, f) => f({ ...w, vx: -w.vx, vz: -w.vz }), /down is ahead of you/],
  drillLift: [6, (g, w, f) => f({ ...w, vx: 0, vz: 0, climb: 1 }), /line went tight while|dragged the load|when it left the ground/],
};
test('asked in the middle of a try, the coach says what is wrong, takes over from there and finishes it', () => {
  for (const craft of ['small', 'heavy']) for (const { id } of DRILLS) {
    const [secs, spoil, says] = MESS[id], g = half(id, secs, spoil, { craft }); assert.equal(g.buttonLabel, 'Ask the coach'); g.events.length = 0; g.toggleHook(); assert.ok(g.events.some(e => e.type === 'ask') && !g.field.demo);
    const w = wrongs(g), at = { ...g.heli }; assert.match(w.tips.join(' '), says, `${craft} ${id}`); assert.ok(w.now && canCorrect(g));
    assert.ok(correct(g)); assert.ok(g.coaching && g.heli.x === at.x && g.heli.vz === at.vz && g.buttonLabel === 'My turn', 'from right where it is');
    for (let t = 0; t < 90 && g.coaching; t += STEP) { g.step({ ...still, lever: 0 }); if (t > 0.1 && g.coaching) assert.match(g.brief, /^Coach: (stick|collective|hands)/); }
    assert.ok(!g.coaching && g.held && g.crashes === 0 && !recordOf(g, id).tries, `${craft} ${id}: ${g.brief}`);
  }
});
test('the controls can be taken back from the coach in the air, and that try has no points', () => {
  const g = half('drillStop', 8, MESS.drillStop[1]); correct(g); for (let t = 0; t < 4; t += STEP) g.step(still);
  const at = { ...g.heli }; g.events.length = 0; g.toggleHook(); assert.ok(!g.coaching && g.held && g.heli.x === at.x && g.events.some(e => e.type === 'hands')); assert.equal(g.buttonLabel, 'Ask the coach');
  g.held = false; const mind = { x: 0, z: 0, cap: 1 }; for (let t = 0; t < 90 && !g.held; t += STEP) g.step({ ...fly(g, coachWants(g), mind, STEP, false), assist: false }); assert.ok(g.held && !recordOf(g, 'drillStop').tries); assert.equal(g.buttonLabel, 'Show me');
});
test('flying on after a question waits for a control and keeps the try', () => {
  const g = half('drillHover', 5, (g, w, f) => f(w)), t = g.field.t; flyOn(g); assert.ok(g.held && g.field.t === t && g.buttonLabel === 'Ask the coach' && canCorrect(g)); assert.doesNotMatch(g.brief, /Level 1/);
});
test('every drill has its technique to read, with steps and signs', () => { for (const { id } of DRILLS) { const t = techniqueOf(id); assert.ok(t.steps.length >= 6 && t.signs.length >= 3, id); } });
test('the loose line is counted down until it takes the weight', () => {
  const g = begin('drillLift'), mind = { x: 0, z: 0, cap: 1 }; let low = 99, seen = [];
  for (let t = 0; t < 60 && g.carry.onGround; t += STEP) { g.step({ ...fly(g, coachWants(g), mind, STEP, false), assist: false }); const left = g.lineLeft; if (left === null) break; seen.push(left); if (left === 0) assert.ok(g.lineTaut || low < 0.1); low = left; }
  assert.ok(seen[5] > 1 && seen.includes(0)); assert.equal(g.lineLeft, null, 'nothing to count once it hangs'); g.carry.onGround = true; assert.match(lineText(g), /tight|loose/);
});
