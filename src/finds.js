// Things to find on the maps, and the light the player can use whenever it is dark. No rendering here.
// The list is in findlist.js. What has been found is in `g.finds`, by id.
import { TUNE as T } from './tuning.js';
import { loudness } from './aircraft.js';
import { canLight, canLock, darkness, fieldOf, lamp, lampLit, lockLamp } from './field.js';
import { TRAILS, findOf, findsOn, stepsOf } from './findlist.js';
import { ringBrief, stepRing } from './trail.js';
import { groundHeight, clearTo, WATER } from './world.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const REACH = 3; // m from which someone on foot sees it
const SEE = [45, 190]; // m above a picture on the ground from which it can be read
const WALK = 42; // m around a landing where a walk still gets there

/** Where a find is right now, with its height. Only for the map in use. */
export function siteOf(g, f) {
  if (f.drift) { const a = g.time * 0.012; return { x: f.x + Math.cos(a) * f.drift, z: f.z + Math.sin(a) * f.drift * 0.7, y: WATER + 0.4 }; }
  return (f.site ??= f.wall ? onWall(f, 0, f.y) : { x: f.x, z: f.z, y: f.y ?? (f.inside ? groundHeight(f.x, f.z, 0) + f.up : groundHeight(f.x, f.z) + (f.how === 'land' ? 0 : f.up)) });
}
/** A point on the face behind a wall find: meters to its right as you look at it, at height y. */
export function onWall(f, right, y) {
  const [ox, oz] = f.wall, x0 = f.x + oz * right, z0 = f.z - ox * right;
  let d = 0; while (d < 90 && groundHeight(x0 - ox * d, z0 - oz * d) < y) d += 0.25;
  return { x: x0 - ox * (d - 0.25), z: z0 - oz * (d - 0.25), y };
}

export const isFound = (g, id) => g.finds.includes(id);
/** Hints on where to look are for free flight, so they never mix with what a job says. The secret ones give none at all. */
const hints = (g, f) => g.hunt === f.id || (g.free && !f.quiet);
const left = g => findsOn(g.map).filter(f => !isFound(g, f.id));
/** From a lookout the other finds on its map can be shown on the way. */
export const canShow = (g, f) => !isFound(g, f.id) && !f.trail && !f.secret && (g.openAll || findsOn(f.map).some(o => lookout(o) && isFound(g, o.id)));
const lookout = f => f.how === 'land' && !f.nook;
/** The step of a trail that comes next, or null at its end. */
export const nextStep = (g, trail) => stepsOf(trail).find(f => !isFound(g, f.id)) ?? null;
/** The trail on this map that has been picked up and not finished, as its next step. */
const following = g => TRAILS.filter(t => t.map === g.map && stepsOf(t.id).some(f => isFound(g, f.id))).map(t => nextStep(g, t.id)).find(Boolean) ?? null;
/** The find that a test flight is about, until it is found. */
export const quarry = g => { const f = findOf(g.hunt); return f && f.map === g.map && !isFound(g, f.id) ? f : null; };
const shown = g => { const f = findOf(g.seek); return f && f.map === g.map && !isFound(g, f.id) ? f : null; };
export const findTarget = (g, f = shown(g)) => f && { ...siteOf(g, f), label: f.name };

/* ---- The light ---- */
/** On and off, also on the jobs that need the light: for a lamp that the player aims by hand, which needs no lock. */
export function switchLamp(g) {
  if (!canLock(g)) return toggleLight(g);
  g.lampOff = !g.lampOff; g.emit('light', g.lampOff ? 'Light off' : 'Light on');
}
/** The light switch. It says why when there is nothing to switch. */
export function toggleLight(g) {
  if (canLock(g)) return lockLamp(g);
  if (fieldOf(g)?.lamp) return g.emit('miss', 'On this job the main button works the light.');
  if (!canLight(g)) return g.emit('miss', g.inLesson ? 'Flight school is by day, without a light.' : 'It is daylight. For a night flight, set the time of day under Pause.');
  g.light = !g.light; g.emit('light', g.light ? 'Light on' : 'Light off');
}

/* ---- Finding ---- */
export function stepFinds(g, dt) {
  const h = g.heli, dark = darkness(g) > 0.3;
  g.near = null; g.glint = null;
  if (g.inLesson || g.crashed) return;
  const all = left(g), lit = lampLit(g) && dark && !h.grounded;
  // A crew member at the lamp helps those who have no stick or mouse to aim it with.
  if (lit && g.crewLight && g.sight) { const f = all.filter(f => f.how === 'light' && flat(siteOf(g, f), g.sight) < 45)[0]; g.glint = f ? siteOf(g, f) : null; }
  const l = lit ? lamp(g) : null;
  let on = null;
  for (const f of all) {
    const p = siteOf(g, f), away = flat(p, h);
    if (away > 520) continue;
    if (f.how === 'light') { if (inLight(g, f, p, l)) on = f; if (!dark && f.day && hints(g, f) && !h.grounded && away < 110) tell(g, f, f.day); }
    if (f.how === 'air') {
      const up = h.y - p.y;
      if (!dark && !h.grounded && away < f.size && up > SEE[0] && up < SEE[1]) on = f; else if (!dark && !h.grounded && away < 120 && up < SEE[1] && hints(g, f)) { tell(g, f, f.day); if (away < 60) g.near = { f, why: up > SEE[0] ? 'over' : 'higher' }; }
    }
    if (f.how === 'ring') { if (hints(g, f) && away < 160) tell(g, f, f.day); if (stepRing(g)) on = f; else if (away < 70 && !g.walk) g.near = { f, why: 'ring' }; }
    if (f.how === 'land') { if (f.day && hints(g, f) && !h.grounded && away < 170) tell(g, f, f.day); if (h.grounded && h.lever < 0.25 && flat(p, h) < f.r && Math.abs(h.y - p.y) < 1) on = f; }
    if (f.how === 'foot') {
      if (g.walk) { if (flat(p, g.walk) < REACH && Math.abs(p.y - g.walk.y) < 3) on = f; else if (flat(p, g.walk) < WALK && hints(g, f)) g.near = { f, why: 'walk' }; } else if (h.grounded && away < WALK && h.lever < 0.25 && Math.abs(p.y - h.y) < 14 && hints(g, f)) { g.near = { f, why: 'out' }; tell(g, f, 'There is something near here worth a walk. Get out and look around.'); }
    }
  }
  if (!on) { g.look = null; return; }
  if (g.look?.id !== on.id) g.look = { id: on.id, t: 0 };
  g.near = { f: on, why: { light: 'hold', air: 'above' }[on.how] ?? 'on' };
  if ((g.look.t += dt) >= (['light', 'air'].includes(on.how) ? T.findHold : 0.8)) found(g, on);
}
/** Said once per visit. */
function tell(g, f, text) { if ((g.told ??= {})[f.id]) return; g.told[f.id] = true; g.emit('hint', text); }

function inLight(g, f, p, l) {
  const h = g.heli, d = Math.hypot(p.x - h.x, p.y - h.y, p.z - h.z);
  // A shy animal is gone long before a loud helicopter gets there, and comes back when it is quiet again.
  if (f.shy) {
    if (d < f.shy * loudness(g.craft) && darkness(g) > 0.3 && !h.grounded) { if (!(g.fled > g.time)) g.emit('miss', 'It flew off. Move away for a while, then light it from further away.'); g.fled = g.time + 12; }
    if (g.fled > g.time) return false;
  }
  if (!l || l.power <= 0 || Math.hypot(l.x - p.x, l.y - p.y, l.z - p.z) > l.r + f.size) return false;
  if (f.under && flat(h, p) > 0.4 * (h.y - p.y)) { g.near = { f, why: 'leaves' }; return false; }
  return f.inside || clearTo(h, { ...p, y: p.y + 0.5 }) >= 0.98;
}

export function found(g, f) {
  g.finds.push(f.id); if (f.how === 'ring') g.cargo = []; g.look = null; g.near = null; if (g.seek === f.id) g.seek = null;
  const rest = left(g).length, open = left(g).filter(o => canShow(g, o)).length, step = f.trail && nextStep(g, f.trail), lines = [f.story];
  if (step) lines.push(`Next page: ${step.clue}`); else if (f.trail) lines.push(TRAILS.find(t => t.id === f.trail).done);
  if (!rest) lines.push('That was the last one here. You have found everything on this map.');
  else if (lookout(f) && open) lines.push(`You can see a long way from here. The notebook can now show you the way to ${open === 1 ? 'one more thing' : `${open} more things`} on this map.`);
  g.emit('found', `Found: ${f.name}. ${lines.join(' ')}`, { result: { title: f.name, find: f.id, lines, ring: f.ring } });
}

/** What the find at hand asks for, for the line under the job title. */
export function findBrief(g) {
  const f = g.near?.f;
  if (f) return { hold: 'Something is there. Hold the light on it.', leaves: 'Something shines down there, but leaves are in the way. Get right above it.', on: 'Keep still for a moment.', above: 'Now it makes sense. Stay right above it and look down.', higher: 'White stones in lines. Climb until you can see all of it.', over: 'Get right above the stones and look down.', ring: f.how === 'ring' ? ringBrief(g) : '', out: 'There is something near here. Get out and look around.', walk: flat(siteOf(g, f), g.walk ?? g.heli) < 12 ? 'You are very close. Look around you.' : 'There is something near here. Walk around and look.' }[g.near.why];
  return (quarry(g) ?? shown(g))?.clue ?? '';
}

/** The line under the title in free flight: the clue being followed, or how much is left to find. */
export function freeBrief(g) {
  const step = following(g), all = findsOn(g.map);
  if (step) return step.clue;
  const n = all.filter(f => isFound(g, f.id)).length;
  return n === all.length ? 'You have found everything on this map. Fly where you like.' : `Fly where you like. ${n} of ${all.length} hidden things found here. The notebook has the clues.`;
}
/** Said when a free flight starts. */
export function welcome(g) {
  const t = TRAILS.find(t => t.map === g.map), first = t && !stepsOf(t.id).some(f => isFound(g, f.id));
  return first ? `Free flight. ${nextStep(g, t.id).clue}` : 'Free flight. No job, no clock. Keep your eyes open: you will get a message when something looks odd.';
}
