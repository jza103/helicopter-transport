// The pilot license course: the coach flies every maneuver within the checkride limits, and a bad try says what was wrong.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { Game, STEP } from '../src/game.js';
import { startPractice } from '../src/scenarios.js';
import { AIRCRAFT } from '../src/aircraft.js';
import { COURSE, compass, lineOf, path, standardsOf } from '../src/license.js';
import { coachWants, recordOf, techniqueOf, wrongs, correct } from '../src/practice.js';
import { fly } from '../src/student.js';
import { MAP_IDS } from '../src/maps.js';

const calm = { fuel: true, damage: true, wind: 'light', night: false };
let seed = 1; Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
beforeEach(() => { seed = 20260; });

function once(id, { craft = 'small', wide = false, spoil = (g, w, hands) => hands(w), secs = 420 } = {}) {
  const drills = wide ? { wide } : {}, g = startPractice(id, calm, { craft, drills }), mind = { x: 0, z: 0, cap: 1 };
  g.held = false; g.wait = 0;
  for (let t = 0; t < secs && !drills[id]?.tries && !g.crashes; t += STEP) g.step({ ...spoil(g, coachWants(g), w => fly(g, w, mind, STEP, false), t), assist: false });
  return { g, r: drills[id], last: g.field.last, why: g.field.last?.tips.join(' ') ?? '' };
}

for (const { id } of COURSE) test(`the coach passes the checkride in the trainer: ${id}`, () => {
  const { g, r, why } = once(id);
  assert.equal(g.crashes, 0); assert.ok(r?.tries, `${id} did not finish: ${g.brief}`); assert.ok(r.last[0] >= 80, `${id}: ${r.last} ${why}`); assert.equal(r.passed, 2);
});
test('the coach flies every maneuver in the other helicopters without a crash', () => {
  for (const craft of Object.keys(AIRCRAFT).filter(c => c !== 'small')) for (const { id } of COURSE) { const { g, r } = once(id, { craft, wide: true }); assert.equal(g.crashes, 0, `${craft} ${id}`); assert.ok(r?.tries, `${craft} ${id} did not finish`); }
});
test('a try outside the limits does not pass, and says by how much', () => {
  const high = once('lcVertical', { spoil: (g, w, f) => f({ ...w, climb: w.down || g.heli.y - 10 > 2.9 ? w.climb : g.heli.y - 10 > 1.2 && g.field.stage === 0 ? 0.3 : w.climb }) });
  assert.ok(high.last.score < 80, `${high.r.last}`); assert.match(high.why, /Height was .* high on hover, and the limit is/); assert.equal(high.r.passed, undefined);
});
test('every maneuver has its standards, technique and a line on the ground, and none of it is a mission', () => {
  assert.ok(!MAP_IDS.includes('airfield'));
  for (const d of COURSE) { assert.ok(standardsOf(d.id) && techniqueOf(d.id).steps.length >= 2 && lineOf(d.id).length, d.id); const g = startPractice(d.id, calm); assert.equal(g.map, 'airfield'); assert.ok(g.held && g.inLesson && !g.done.length); assert.match(g.brief, /Judged to checkride limits/); }
});
test('asked in the middle of a maneuver, the coach answers and can take over', () => {
  const g = startPractice('lcPattern', calm), mind = { x: 0, z: 0, cap: 1 }; g.held = false; g.wait = 0;
  for (let t = 0; t < 20; t += STEP) g.step({ ...fly(g, coachWants(g), mind, STEP, false), assist: false });
  assert.ok(wrongs(g).now); assert.ok(correct(g)); for (let t = 0; t < 5; t += STEP) g.step({ fwd: 0, right: 0, yaw: 0, lever: 0, assist: false }); assert.equal(g.crashes, 0);
});
test('headings are read from north, and a path goes where it is drawn', () => {
  assert.equal(compass(0), 0); assert.equal(compass(-Math.PI / 2), 90); assert.equal(compass(Math.PI / 2), 270);
  const P = path({ x: 0, z: 0, yaw: 0, h: 0 }, [{ go: 100 }, { turn: 90, r: 50 }]); assert.ok(P.at(-1).x < -45 && P.at(-1).z < -145);
});
