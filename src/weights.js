// What the helicopter carries and what it may weigh: the parts of the load bar, and how full the crew makes the tank.
// Works on a Game; there is no rendering in here.
import { TUNE as T } from './tuning.js';
import { AIRCRAFT } from './aircraft.js';
import { hoverMass } from './flight.js';
import { RIGS } from './missions.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** What sits in the cabin on jobs that carry no people. */
const IN_CABIN = { medicine: 'Medicine', errand: 'Box', goats: 'Kid', flatbed: 'Spray' };

/**
 * Everything besides the bare helicopter, in kilograms, and how much of that it can hover with at height y:
 * { room, used, free, parts: [{ id, name, kg }] }. Every kilogram here is one the flight model lifts too.
 */
export function loadSheet(g, y = g.heli.y) {
  const h = g.heli, rig = RIGS[g.rig], part = (id, name, kg) => ({ id, name, kg });
  const parts = [
    part('fuel', 'Fuel', h.fuel),
    part('people', IN_CABIN[g.current?.kind] ?? 'People', h.cabin),
    part('floats', 'Floats', h.floats ? T.floatMass : 0),
    part('gear', { hook: 'Hook', bucket: 'Bucket', saw: 'Saw', hoist: 'Basket', rope: 'Basket' }[g.rig] ?? '', rig.mass ?? T.hookMass),
    part(g.rig === 'bucket' ? 'water' : g.aboard && g.rig !== 'hook' ? 'people' : 'cargo', g.rig === 'bucket' ? 'Water' : g.rig === 'hook' ? 'Load' : 'People', g.payload),
  ].filter(p => p.kg >= 0.5);
  const room = Math.max(0, hoverMass(y, g.spec, h.wear, g.place.air, h.salt) - g.spec.emptyMass), used = parts.reduce((n, p) => n + p.kg, 0);
  return { room, used, free: room - used, parts };
}

/* ---- The tank ---- */
export const LEVELS = [0.25, 0.5, 0.75, 1];
/** Asks the crew for a fuller or emptier tank: they pump fuel in or out while the helicopter is parked with them. It stays the level they fill up to until a mission is finished. */
export function setTank(g, share) { g.tank = clamp(share, 0.05, 1); g.pumping = true; }
/** What the crew does to the tank right now: 'in', 'out' or ''. */
export function pumps(g) {
  const h = g.heli, off = h.fuel - g.spec.fuelMax * g.tank;
  if (Math.abs(off) < 0.01) return '';
  return off < 0 ? (g.pumping || g.autoFuel ? 'in' : '') : g.pumping ? 'out' : '';
}
/** One step of pumping beside a fuel crew. Returns what to show, or ''. */
export function stepTank(g, dt) {
  const h = g.heli, full = g.spec.fuelMax, want = full * g.tank, way = pumps(g), most = T.refuelRate * full / 300 * dt;
  if (!way) { g.pumping = false; return ''; }
  h.fuel += clamp(want - h.fuel, -most, most);
  if (Math.abs(h.fuel - want) < 0.01) { h.fuel = want; g.pumping = false; }
  return Math.abs(h.fuel - want) < 1 ? '' : way === 'in' ? 'Refueling' : 'Pumping fuel out';
}
/** What a tank this full would leave for a load, here and with nothing on board or on the hook. */
export const liftWith = (g, share) => Math.max(0, Math.floor((hoverMass(g.heli.y, g.spec, g.heli.wear, g.place.air, g.heli.salt) - g.spec.emptyMass - g.spec.fuelMax * share - (g.heli.floats ? T.floatMass : 0) - T.hookMass) / 10) * 10);
