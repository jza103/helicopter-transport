// Things to find on the maps, and the light the player can use whenever it is dark. No rendering here.
// The list is in findlist.js. What has been found is in `g.finds`, by id.
import { TUNE as T } from './tuning.js';
import { loudness } from './aircraft.js';
import { canLight, darkness, fieldOf, lamp, lampLit } from './field.js';
import { findOf, findsOn } from './findlist.js';
import { groundHeight, clearTo, WATER } from './world.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const REACH = 3; // m from which someone on foot sees it
const WALK = 42; // m around a landing where a walk still gets there

/** Where a find is right now, with its height. Only for the map in use. */
export function siteOf(g, f) {
  if (f.drift) { const a = g.time * 0.012; return { x: f.x + Math.cos(a) * f.drift, z: f.z + Math.sin(a) * f.drift * 0.7, y: WATER + 0.4 }; }
  return (f.site ??= f.wall ? onWall(f, 0, f.y) : { x: f.x, z: f.z, y: f.inside ? groundHeight(f.x, f.z, 0) + f.up : groundHeight(f.x, f.z) + (f.how === 'land' ? 0 : f.up) });
}
/** A point on the face behind a wall find: meters to its right as you look at it, at height y. */
export function onWall(f, right, y) {
  const [ox, oz] = f.wall, x0 = f.x + oz * right, z0 = f.z - ox * right;
  let d = 0; while (d < 90 && groundHeight(x0 - ox * d, z0 - oz * d) < y) d += 0.25;
  return { x: x0 - ox * (d - 0.25), z: z0 - oz * (d - 0.25), y };
}

export const isFound = (g, id) => g.finds.includes(id);
/** Hints on where to look are for free flight, so they never mix with what a job says. The secret ones give none at all. */
const hints = (g, f) => g.hunt === f.id || (!g.current && !f.quiet);
const left = g => findsOn(g.map).filter(f => !isFound(g, f.id));
/** From a lookout the other finds on its map can be shown on the way. */
export const canShow = (g, f) => !isFound(g, f.id) && (g.openAll || findsOn(f.map).some(o => o.how === 'land' && isFound(g, o.id)));
/** The find that a test flight is about, until it is found. */
export const quarry = g => { const f = findOf(g.hunt); return f && f.map === g.map && !isFound(g, f.id) ? f : null; };
const shown = g => { const f = findOf(g.seek); return f && f.map === g.map && !isFound(g, f.id) ? f : null; };
export const findTarget = (g, f = shown(g)) => f && { ...siteOf(g, f), label: f.name };

/* ---- The light ---- */
/** The light switch. It says why when there is nothing to switch. */
export function toggleLight(g) {
  if (fieldOf(g)?.lamp) return g.emit('miss', 'On this job the main button works the light.');
  if (!canLight(g)) return g.emit('miss', g.inLesson ? 'Flight school is by day, without a light.' : 'It is daylight. For a night flight, set the time of day under Pause.');
  g.light = !g.light; g.emit('light', g.light ? 'Light on' : 'Light off');
}

/* ---- Finding ---- */
export function stepFinds(g, dt) {
  const h = g.heli, dark = darkness(g) > 0.3;
  g.near = null; g.glint = null;
  if (g.inLesson || g.crashed) return;
  const all = left(g), lit = lampLit(g) && dark && !g.ir && !h.grounded;
  // A crew member at the lamp helps those who have no stick or mouse to aim it with.
  if (lit && g.crewLight && g.sight) { const f = all.filter(f => f.how === 'light' && flat(siteOf(g, f), g.sight) < 45)[0]; g.glint = f ? siteOf(g, f) : null; }
  const l = lit ? lamp(g) : null;
  let on = null;
  for (const f of all) {
    const p = siteOf(g, f), away = flat(p, h);
    if (away > 520) continue;
    if (f.how === 'light') { if (inLight(g, f, p, l)) on = f; if (!dark && f.day && hints(g, f) && !h.grounded && away < 110) tell(g, f, f.day); }
    if (f.how === 'land') { if (h.grounded && h.lever < 0.25 && flat(p, h) < f.r && Math.abs(h.y - p.y) < 1) on = f; }
    if (f.how === 'foot') {
      if (g.walk) { if (flat(p, g.walk) < REACH && Math.abs(p.y - g.walk.y) < 3) on = f; else if (flat(p, g.walk) < WALK && hints(g, f)) g.near = { f, why: 'walk' }; } else if (h.grounded && away < WALK && h.lever < 0.25 && Math.abs(p.y - h.y) < 14 && hints(g, f)) { g.near = { f, why: 'out' }; tell(g, f, 'There is something near here worth a walk. Get out and look around.'); }
    }
  }
  if (!on) { g.look = null; return; }
  if (g.look?.id !== on.id) g.look = { id: on.id, t: 0 };
  g.near = { f: on, why: on.how === 'light' ? 'hold' : 'on' };
  if ((g.look.t += dt) >= (on.how === 'light' ? T.findHold : 0.8)) found(g, on);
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
  g.finds.push(f.id); g.look = null; g.near = null; if (g.seek === f.id) g.seek = null;
  const rest = left(g).length, lines = [f.story];
  if (!rest) lines.push('That was the last one here. You have found everything on this map.');
  else if (f.how === 'land') lines.push(`You can see a long way from here. The world map can now show you the way to the ${rest === 1 ? 'last find' : `other ${rest} finds`} on this map.`);
  g.emit('found', `Found: ${f.name}. ${lines.join(' ')}`, { result: { title: f.name, find: f.id, lines } });
}

/** What the find at hand asks for, for the line under the job title. */
export function findBrief(g) {
  const f = g.near?.f;
  if (f) return { hold: 'Something is there. Hold the light on it.', leaves: 'Something shines down there, but leaves are in the way. Get right above it.', on: 'Keep still for a moment.', out: 'There is something near here. Get out and look around.', walk: flat(siteOf(g, f), g.walk ?? g.heli) < 12 ? 'You are very close. Look around you.' : 'There is something near here. Walk around and look.' }[g.near.why];
  return (quarry(g) ?? shown(g))?.clue ?? '';
}
