// Tools for play-testing: set what has been won, open the game at any mission, jump to the next
// target, finish a job now, and keep test results. No page code; the screens are in devpanel.js.
import { AIRCRAFT } from './aircraft.js';
import { suited } from './craftmedals.js';
import { Game } from './game.js';
import { FINDS, findOf } from './findlist.js';
import { findTarget, quarry } from './finds.js';
import { JOBS, flying, jobOf } from './jobs.js';
import { floorAt } from './maps.js';
import { fit, needsNoLine, resetRig, rigFor, rigLine, rigsFor } from './missions.js';
import { byNumber, numberOf } from './numbers.js';
import { DRILLS } from './practice.js';
import { COURSE } from './license.js';
import { SCENARIOS, codeOf, hangStill, startScenario } from './scenarios.js';
import { storyReport } from './storynotes.js';
import { WATER } from './world.js';

/** Sets a mission's medal in the progress: 0 not flown, 1 bronze, 2 silver, 3 gold. */
export function setMedal(g, id, medal) {
  g.done = g.done.filter(d => d !== id);
  if (medal) { g.done.push(id); g.medals[id] = medal; } else for (const o of [g.medals, g.wings, g.best]) delete o[id];
}
/** Sets one helicopter's own medal. A mission's medal is never lower than the best of these. */
export function setWing(g, id, craft, medal) {
  if (medal) (g.wings[id] ??= {})[craft] = medal; else if (g.wings[id]) delete g.wings[id][craft];
  if (medal > (g.medals[id] ?? 0)) setMedal(g, id, medal);
}

/** The fewest missions that have to be finished before this one opens, with the helicopter it takes. */
export function before(id) {
  const g = new Game(), j = jobOf(id), need = new Set(), add = o => o.needs.forEach(n => { if (!need.has(n)) { need.add(n); add(jobOf(n)); } });
  add(j); g.done = [...need];
  // Other missions fill up the count that brings the largest helicopter on the way here, the first ones first.
  const all = Object.keys(AIRCRAFT), craft = all[Math.max(...[j, ...g.done.map(jobOf)].map(o => all.indexOf(o.craft ?? 'small')))];
  for (const o of JOBS.filter(flying).sort(byNumber)) {
    if (g.owns(craft)) break;
    if (o !== j && !o.craft && !g.did(o.id) && o.needs.every(n => g.did(n))) g.done.push(o.id);
  }
  return g.done;
}
/** The real game at the moment this mission opens: what comes before it is done, and it is ready to fly. Medals won on those stay. */
export function gameAt(id, old = new Game()) {
  const g = new Game(); g.finds = [...old.finds];
  for (const d of before(id)) { setMedal(g, d, old.medals[d] ?? 1); if (old.wings[d]) g.wings[d] = { ...old.wings[d] }; if (old.best[d]) g.best[d] = old.best[d]; }
  if (jobOf(id).found) g.calls.seen.push(id);
  g.pick(id);
  const j = jobOf(id), best = j.relay ? 'small' : [...suited(j), j.craft, 'medium'].find(c => c && g.owns(c) && g.isHere(c)) ?? 'small';
  if (!g.inLesson && best !== g.craft) { g.craft = best; g.heli = null; if (!rigsFor(g).includes(g.rig)) g.rig = 'hook'; g.placeAtPad(); }
  return g;
}

/** Puts down whatever is carried, on the hook or in the cabin. */
export function empty(g) {
  if (g.carry) g.letGo();
  g.walk = null; g.tour = null; g.gripe = ''; g.crashed = 0; g.heli.cabin = 0; resetRig(g);
}
/** Ends the job in hand with this medal, as if it had just been flown. */
export function finishNow(g, medal) {
  const j = g.current;
  if (!j || g.drill) return false;
  empty(g); g.held = false;
  g.finishJob('Finished with the developer tools.', j.medal.care ? [0, 1, j.medal.care[0], 100][medal] : 100, medal);
  return true;
}
/** Starts the job in hand over, from the pad. */
export function startOver(g, options) {
  if (g.drill) { g.field.last = null; g.placeAtPad(); return g; }
  if (g.test) return startScenario(g.test, options);
  const j = g.current;
  if (!j) return null;
  empty(g); g.begin(j.id);
  if (needsNoLine(g)) fit(g, 'none'); else if (g.rig === 'none' && rigFor(g) === 'hook') fit(g, 'hook');
  g.placeAtPad();
  return g;
}
/** A full tank and everything whole, the load included. */
export function service(g) {
  g.tank = 1;
  Object.assign(g.heli, { fuel: g.spec.fuelMax, health: 100, wear: 0 });
  for (const c of g.cargo) if (!c.delivered) c.health = 100;
}

const NEAR = 40; // m from the target, far enough to see it and fly the last part
/** Puts the helicopter in a hover near the next target, load and passengers included. It waits there for a control. */
export function jump(g) {
  const t = !g.walk && !g.crashed && !g.inLesson && (g.target() ?? findTarget(g, quarry(g))), h = g.heli;
  if (!t) return false;
  const top = (x, z) => Math.max(WATER, floorAt(g, x, z, 999)), under = 14 + rigLine(g) + (g.carry?.tall ?? 0);
  // From the side it is on now if there is room, else from wherever the ground is lowest.
  const from = Math.atan2(h.x - t.x, h.z - t.z), [ex, ez] = [g.place.edges.x, g.place.edges.z];
  const spots = [0, 1, -1, 2, -2, 3, -3, 4].map(i => {
    const a = from + i * Math.PI / 4, x = t.x + Math.sin(a) * NEAR, z = t.z + Math.cos(a) * NEAR;
    const high = Math.max(...[[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14]].map(([u, v]) => top(x + u, z + v)));
    return { x, z, y: Math.max(high, t.y ?? 0) + under, out: x < ex[0] || x > ex[1] || z < ez[0] || z > ez[1] };
  }).filter(s => !s.out);
  if (!spots.length) return false;
  const low = Math.min(...spots.map(s => s.y)), at = spots.find(s => s.y < low + 12);
  Object.assign(h, { x: at.x, y: at.y, z: at.z, yaw: Math.atan2(at.x - t.x, at.z - t.z), vx: 0, vy: 0, vz: 0, grounded: false });
  hangStill(g);
  // An engine too weak to hover needs a run-up instead.
  if (h.salt) Object.assign(h, { x: t.x + 300, z: t.z, yaw: Math.PI / 2, y: WATER + 25, vx: -22 });
  return true;
}

// Test results, by mission number: { ok: true, false or null, note, code, v, craft }.
export const RESULT = r => (r?.ok === true ? 'Works' : r?.ok === false ? 'Needs work' : r?.note ? 'Has a note' : '');
/** Everything that gets a verdict: the missions, the drills, then the things to find. */
export const TESTED = [...[...JOBS].sort(byNumber), ...DRILLS.map(d => ({ id: d.id, title: d.title, map: d.map, drill: true })), ...COURSE.map(d => ({ id: d.id, title: d.title, map: d.map, drill: true, course: true })), ...FINDS.map(f => ({ id: f.id, title: f.name, map: f.map, find: true }))];
export const testedOf = id => TESTED.find(o => o.id === id);
const FIRST = TESTED.map(o => ({ of: o.id, ...SCENARIOS.find(s => (o.find || o.drill ? s.id === o.id : s.job === o.id && s.id !== 'byhand')) }));
/** The next mission without a verdict, after the one just flown and then from the top, as a test flight. */
export function nextUntested(results, job) {
  const at = FIRST.findIndex(s => s.of === job), left = s => results[numberOf(s.of)]?.ok == null && s.of !== job;
  return FIRST.slice(at + 1).find(left) ?? FIRST.find(left) ?? null;
}
/** The test flight after this one in the same mission. */
export function nextFlight(id, job) {
  if (findOf(job)) return null;
  const all = SCENARIOS.filter(s => s.job === job && codeOf(s).startsWith(numberOf(job)));
  return all[all.findIndex(s => s.id === id) + 1] ?? null;
}
/** Everything noted so far on both paths, as text to send to Claude. */
export function report(results, version, notes = []) {
  const rows = TESTED.filter(j => RESULT(results[numberOf(j.id)]));
  return [`Helicopter Transport test results, v${version}, ${rows.length} of ${TESTED.length} missions and finds`, ...rows.map(j => {
    const n = numberOf(j.id), r = results[n];
    return `${n} ${j.title}: ${RESULT(r)}. (${[r.code, AIRCRAFT[r.craft]?.name, `v${r.v}`].filter(Boolean).join(', ')})${r.note ? ` ${r.note.trim().replace(/\s+/g, ' ')}` : ''}`;
  }), ...(storyReport(notes) ? ['', storyReport(notes)] : [])].join('\n');
}
