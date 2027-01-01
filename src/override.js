// The developer override: puts a story save into any state when something has gone wrong. No page code; the screen is in overridepanel.js.
import { AIRCRAFT } from './aircraft.js';
import { before, empty, setMedal } from './devtools.js';
import { JOBS, isOpen, jobOf } from './jobs.js';
import { fit, needsNoLine } from './missions.js';
import { STEP } from './game.js';
import { SCENARIOS, startScenario } from './scenarios.js';
import { copyOf } from './past.js';
import { groundHeight, useWorld } from './world.js';

/** The steps a mission of each kind goes through, in order, by the name the rules use. */
export const PHASES = {
  ice: ['board', 'fly', 'home'], chase: ['wait', 'drive', 'stop', 'foot'], treetop: ['board', 'reach', 'home'], goats: ['gather', 'kid'], lineman: ['board', 'fly', 'clear'], ship: ['board', 'fly', 'clear'],
  overboard: ['search', 'lift', 'home'], ski: ['board', 'up', 'meet', 'home'], beacon: ['search', 'dig', 'lift', 'home'], medicine: ['load', 'fly'], ramp: ['up', 'home'],
  mopup: ['board', 'search', 'land', 'dig', 'back', 'home'], housecall: ['board', 'fly', 'visit', 'home'], flatbed: ['wait', 'fill', 'spray', 'drive', 'ride'], bends: ['wait', 'home'],
  capsized: ['board', 'home', 'safe'], roughsea: ['board', 'home', 'safe'], saltspray: ['board', 'home', 'safe'], liferaft: ['search', 'lift', 'home', 'safe'], gullies: ['clear', 'lift', 'home'], satellite: ['board', 'fly', 'back', 'lift'],
};
const PLAIN = { board: 'Boarding', fly: 'Flying', home: 'Going home', wait: 'Waiting', drive: 'Driving', stop: 'Stopping', foot: 'On foot', reach: 'Reaching', clear: 'Clearing', search: 'Searching', lift: 'Lifting', dig: 'Digging', load: 'Loading', up: 'Going up', meet: 'Picking up', land: 'Landing', back: 'Coming back', visit: 'Visiting', fill: 'Filling up', spray: 'Spraying', ride: 'Riding along', safe: 'Safe', gather: 'Herding', kid: 'The missing kid' };
export const phaseName = p => PLAIN[p] ?? p;

/** Whether the rules can work with this game: a copy is flown for half a second and asked for everything the screen shows. */
export function works(g) {
  const t = copyOf(g); t.held = false; t.events = [];
  try {
    const look = () => [t.brief, t.target(), t.zone, t.gauge, t.buttonLabel, t.buttonReady];
    look(); for (let i = 0; i < 0.5 / STEP; i++) t.step({ lever: t.heli.lever, fwd: 0, right: 0, yaw: 0 }, STEP);
    look(); return true;
  } catch { return false; } finally { useWorld(g.place.world); }
}
/** Makes a change only if the game still works after it. */
export function change(g, edit) { const t = copyOf(g); edit(t); if (!works(t)) return false; edit(g); return true; }

/** The plain values inside the mission in hand: numbers, switches and its step. */
export function valuesOf(g) {
  const f = g.field, kind = g.current?.kind; if (!g.current || !f) return [];
  return Object.entries(f).filter(([k, v]) => typeof v === 'number' || typeof v === 'boolean' || (k === 'phase' && PHASES[kind])).map(([key, value]) => ({ key, value, choices: key === 'phase' ? PHASES[kind] : null }));
}
export const setValue = (g, key, value) => change(g, t => { t.field[key] = value; });

/** Prepared places inside a mission, the same ones test flights start from. `craft` is set when the helicopter is still missing. */
export const stagesOf = g => (g.current && g.current.kind !== 'lesson' ? SCENARIOS.filter(s => s.job === g.current.id && s.at && !s.again && !s.jam && !s.wings && !s.only && s.id !== 'byhand') : [])
  .map(s => ({ id: s.id, name: s.name, craft: g.owns(s.craft ?? 'medium') ? null : AIRCRAFT[s.craft ?? 'medium'].name }));
/** The game at a prepared place, with the progress of `g`. */
export function stage(g, id) {
  g.stable();
  const t = startScenario(id, g.options);
  for (const k of ['done', 'medals', 'wings', 'best', 'finds', 'kept', 'calls', 'fault', 'stones', 'openAll', 'crashes', 'fleet']) t[k] = copyOf(g[k]);
  t.calls.ring = null; t.flown = Math.max(g.flown, 1); t.options = { ...g.options };
  for (const k of ['test', 'hunt', 'radio']) delete t[k];
  return t;
}

/** Loads can be marked as delivered one by one where nothing else decides when the job is done. */
export const countsLoads = g => !!g.current && !g.current.kind && g.cargo.length > 0;
/** The next load stands at its place, as if it had just been set down. */
export function deliver(g) {
  const c = countsLoads(g) && (g.carry ?? g.cargo.find(c => !c.delivered)); if (!c) return false;
  const p = g.spot ?? g.current.drop ?? c.home; if (g.carry) g.letGo();
  Object.assign(c, { x: p.x, z: p.z, y: groundHeight(p.x, p.z), vx: 0, vy: 0, vz: 0, onGround: true, lost: 0, delivered: true });
  return true;
}
/** The load delivered last goes back to where it started. */
export function takeBack(g) {
  const c = countsLoads(g) && g.cargo.findLast(c => c.delivered); if (!c) return false;
  c.delivered = false; g.sendHome(c); return true;
}

/** Puts the mission in hand away. It stays open, so it can be started again. */
export function leave(g) {
  if (!g.current) return false;
  empty(g); g.held = false; return g.startFree();
}
/** Whether a mission is done, open or locked. */
export const stateOf = (g, j) => (g.did(j.id) ? 'done' : isOpen(g, j) ? 'open' : 'locked');
/** Opens a locked mission by hand, or takes that back. */
export function unlock(g, id, on = true) {
  g.kept.jobs = g.kept.jobs.filter(o => o !== id); if (on) g.kept.jobs.push(id);
  if (jobOf(id).found) { g.calls.seen = g.calls.seen.filter(o => o !== id); if (on) g.calls.seen.push(id); }
}
/** Whether a helicopter was handed over by the override and not earned. */
export const lentCraft = (g, craft) => g.kept.craft.includes(craft);
export function giveCraft(g, craft, on = true) { g.kept.craft = g.kept.craft.filter(c => c !== craft); if (on) g.kept.craft.push(craft); }
/** Sets a mission's medal, 0 for not passed. A mission that is taken back is only open if the others say so. */
export function setState(g, id, medal) { setMedal(g, id, medal); if (!medal) g.kept.jobs = g.kept.jobs.filter(o => o !== id); g.calls.ring = null; }

/** This mission and everything that was opened by it. */
export function after(id) {
  const all = new Set([id]); let n;
  do { n = all.size; for (const j of JOBS) if (j.needs.some(o => all.has(o))) all.add(j.id); } while (all.size > n);
  return [...all];
}
/** Starts a mission in this save. Not flown yet: what it needs counts as passed. Flown before: it and all that came from it is open again. */
export function goTo(g, id) {
  if (g.current || g.walk || g.carry || g.tour) { empty(g); g.held = false; }
  if (g.did(id)) { for (const o of after(id)) if (g.did(o)) setState(g, o, 0); } else for (const o of before(id)) if (!g.did(o)) setMedal(g, o, 1);
  if (!isOpen(g, jobOf(id))) unlock(g, id);
  if (jobOf(id).craft && !g.owns(jobOf(id).craft)) giveCraft(g, jobOf(id).craft);
  if (jobOf(id).kind === 'teach' && jobOf(id).map === g.map) g.placeAtPad('base'); // lessons start at the base
  if (!g.pick(id)) return false;
  if (needsNoLine(g) && g.rig !== 'none') fit(g, 'none');
  if (!g.inLesson) g.placeAtPad();
  return true;
}
