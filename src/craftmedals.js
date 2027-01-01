// A separate medal for each helicopter that suits a job, next to the job's own medal.
// Kept in `g.wings`: job id, then helicopter id, then 1 bronze, 2 silver, 3 gold. They open nothing.
import { AIRCRAFT } from './aircraft.js';
import { JOBS, MEDALS, jobOf } from './jobs.js';
import { verdict } from './suits.js';

const ALL = Object.keys(AIRCRAFT);
const AWAY = 30; // m a load has to be from where it waited before moving it counts as work
const names = (list, word) => list.map(c => AIRCRAFT[c].name).join(` ${word} `);

/** The helicopters with a medal of their own on this job. None for lessons, where two helicopters share the work (`relay`), or where none does any (`onFoot`). */
export const suited = j => (j.relay || j.onFoot ? [] : ALL).filter(c => verdict(j, c)?.level === 'best');
/** The medal this helicopter has won on this job, 0 for none. */
export const wing = (g, j, craft) => g.wings[j.id]?.[craft] ?? 0;
/** How many jobs suit this helicopter, how many of those it has a medal on, and how many of them are gold. */
export function tally(g, craft) {
  const jobs = JOBS.filter(j => suited(j).includes(craft)), won = jobs.map(j => wing(g, j, craft));
  return { all: jobs.length, won: won.filter(Boolean).length, gold: won.filter(m => m === 3).length };
}

// Until one of these is over, nothing has been done yet, so changing helicopter is free.
const WAITING = ['board', 'load', 'wait', 'up', 'search', 'clear', 'ready', 'ground', 'gather'];
const CLOCKS = ['overboard', 'beacon', 'flood', 'evacuate', 'firetank', 'gullies', 'capsized', 'liferaft', 'roughsea', 'saltspray']; // here `begun` only means that time is running
/** Part of the job is done, or being done right now. */
export function underway(g) {
  const j = g.current, f = g.field;
  if (g.carry || g.aboard || g.tour || g.heli.cabin || g.cargo.some(c => c.delivered || Math.hypot(c.x - c.home.x, c.z - c.home.z) > AWAY)) return true;
  if (j.kind === 'fire' || j.kind === 'wildfire') return g.splash.length > 0;
  if (j.kind === 'evacuate' && g.splash.length) return true;
  if (!f) return false;
  if (f.box?.at === 'cabin') return true;
  return !!(f.found || f.stop || f.total || f.safe || f.mix || f.charges?.length || (f.begun && !CLOCKS.includes(j.kind)) || (f.phase && !WAITING.includes(f.phase))
    || f.spots?.some(o => o.done) || f.trees?.some(t => t.limbs.some(l => l.cut)) || f.slabs?.some(s => s.gone && !s.skip) || f.forms?.some(o => o.fill));
}
/** Remembers which helicopters did the work, so that one cannot win a medal with another's flying. */
export function noteCraft(g) {
  const j = g.current, by = g.run.by;
  if (!j || j.kind === 'lesson') return;
  if (underway(g)) { if (!g.heli.grounded && !by.includes(g.craft)) by.push(g.craft); }
  // Water that has landed leaves no trace, so a fire keeps its list until it starts over.
  else if (by.length && j.kind !== 'fire' && !(j.kind === 'wildfire' && g.field?.begun)) by.length = 0;
}
const shared = g => g.run.by.some(c => c !== g.craft);

/** Books the medal for the helicopter that flew the job, and says what happened. */
export function award(g, j, medal) {
  const best = suited(j), name = AIRCRAFT[g.craft].name, old = wing(g, j, g.craft);
  if (!best.length) return '';
  if (!best.includes(g.craft)) return `No medal for the ${name}, because this job suits the ${names(best, 'and the')} better.`;
  if (shared(g)) return `No medal for the ${name}, because another helicopter did part of the work.`;
  if (medal <= old) return `The ${name} keeps its ${MEDALS[old].toLowerCase()} medal here.`;
  (g.wings[j.id] ??= {})[g.craft] = medal;
  return `${old ? 'Better medal' : 'First medal here'} for the ${name}: ${MEDALS[medal].toLowerCase()}.`;
}
/** What the helicopter in use can win on the job in hand, for the list of targets. */
export function wingText(g) {
  const j = g.current, best = j ? suited(j) : [], name = AIRCRAFT[g.craft].name, old = j && wing(g, j, g.craft);
  if (!best.length) return '';
  if (!best.includes(g.craft)) return `No medal for the ${name}. Take the ${names(best, 'or the')}.`;
  if (shared(g)) return `No medal for the ${name}. Another helicopter did part of the work.`;
  return `${name} medal here: ${old ? MEDALS[old].toLowerCase() : 'none yet'}`;
}

/** Reads the medals from a save. Older saves never said which helicopter won, except where only the Bison's hooks or ramp can do the job. */
export function readWings(saved) {
  if (!saved.wings) return Object.fromEntries(JOBS.filter(j => ['homes', 'recover', 'ramp'].includes(j.kind) && saved.medals?.[j.id]).map(j => [j.id, { tandem: saved.medals[j.id] }]));
  return Object.fromEntries(Object.entries(saved.wings).filter(([id]) => jobOf(id)).map(([id, won]) => [id, { ...won }]));
}
