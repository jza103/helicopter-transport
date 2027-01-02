// Every map: its ground, its pads and what else the rules need to know about it.
// A map opens with the first of its jobs that does (`mapOpen` in jobs.js).
import { AIRFIELD, MAST, SCHOOL_PAD } from './airfield.js';
import { VALLEY, LODGE, BASE, RIDGE, HOSPITAL, CAMP, WORKSHOP, MILL, FARM, CUT, LOG_TRUCKS, CRANES, POLES, LANDMARKS, HEADSTONE, SHED } from './terrain.js';
import { CITY, HELIPORT, CITY_SHOP, DOCK, RIG } from './city.js';
import { ARCTIC, VILLAGE, SNOW_SHOP, STATION, looseSnow } from './arctic.js';
import { JUNGLE, POST, JUNGLE_SHOP, YARD } from './jungle.js';
import { bodies } from './findlist.js';
import { groundHeight, over, solidsNear, onTop } from './world.js';

const always = () => true, never = () => false;
// The first pad on each map is where you start and has the id 'base'.
export const MAPS = {
  valley: {
    id: 'valley', name: 'Autumn valley', about: 'Mountains, a river, a canyon and a lake behind the Narrows. Sling work, fires, rescues, tours and flight school.', world: VALLEY,
    edges: { x: [-790, 1240], z: [-1890, 790] }, leaving: 'Leaving the valley: turn back', water: 'the river',
    pads: [
      { id: 'base', name: 'Base', x: BASE.x, z: BASE.z, r: 9, fuel: always, open: always },
      { id: 'shop', name: 'The workshop', x: WORKSHOP.x, z: WORKSHOP.z, r: 8, fuel: never, repair: true, open: always },
      { id: 'mill', name: 'The sawmill', x: MILL.x, z: MILL.z, r: 9, fuel: always, open: always },
      { id: 'ridge', name: 'Ridge', x: RIDGE.x, z: RIDGE.z, r: 9, fuel: g => g.did('fuel'), open: g => g.did('lumber') },
      { id: 'camp', name: 'Canyon camp', x: CAMP.x, z: CAMP.z, r: 9, fuel: g => g.did('power'), open: g => g.openAll || g.did('canyon') || g.did('power') },
      { id: 'lodge', name: 'The lake lodge', x: LODGE.x, z: LODGE.z, r: 9, fuel: g => g.did('fuel'), open: always },
      { id: 'hospital', name: 'The hospital', x: HOSPITAL.x, z: HOSPITAL.z, r: 9, fuel: never, open: always },
    ],
    // Round things to run into, on top of the solids of the ground itself.
    obstacles: [{ x: BASE.x - 27, z: BASE.z + 4, r: 10, h: 9 }, { x: HOSPITAL.x + 21, z: HOSPITAL.z, r: 9, h: 10, name: 'the hospital' }, { x: MILL.x - 31, z: MILL.z + 4, r: 9, h: 8, name: 'the sawmill' }, { x: LODGE.x + 4, z: LODGE.z - 30, r: 9, h: 10, name: 'the lodge' }, ...Object.values(LANDMARKS), ...LOG_TRUCKS.map(t => ({ x: t.x, z: t.z, r: 4, h: 3.4, name: 'a log truck' })), ...CRANES.map(c => ({ x: c.x, z: c.z, r: 3, h: 4, name: 'a crane' })), ...POLES.map(p => ({ ...p, r: 0.4, h: 14, name: 'a power pole' })), HEADSTONE, SHED, ...bodies('valley')],
    stores: [[FARM, 'the farm'], [MILL, 'the sawmill'], [CUT, 'the cut']],
  },
  airfield: {
    id: 'airfield', course: true, name: 'Training airfield', about: 'Where the pilot license course is flown.', world: AIRFIELD,
    edges: { x: [-1000, 800], z: [-1200, 1300] }, leaving: 'Leaving the airfield: turn back', water: 'the pond',
    pads: [{ id: 'base', name: 'The school pad', x: SCHOOL_PAD.x, z: SCHOOL_PAD.z, r: 9, fuel: always, open: always }],
    obstacles: [{ x: MAST.x, z: MAST.z, r: 2, h: 24, name: 'the mast' }], stores: [],
  },
  city: {
    id: 'city', name: 'Harbor city', about: 'Streets and towers, a loading dock, and an oil rig out at sea. Hospital roofs, breaking news, a police chase, ships and rig flights.', world: CITY,
    edges: { x: [-790, 1240], z: [-790, 790] }, leaving: 'Leaving the harbor: turn back', water: 'the sea', deep: true,
    pads: [
      { id: 'base', name: 'The heliport', x: HELIPORT.x, z: HELIPORT.z, r: 9, fuel: always, open: always },
      { id: 'shop', name: 'The workshop', x: CITY_SHOP.x, z: CITY_SHOP.z, r: 8, fuel: never, repair: true, open: always },
      { id: 'rig', name: 'The oil rig', x: RIG.x, z: RIG.z, r: 11, fuel: always, open: always },
    ],
    obstacles: [], stores: [[DOCK, 'the loading dock']],
  },
  arctic: {
    id: 'arctic', name: 'Frozen north', about: 'A ski village, steep snow slopes and an ice station on the sea ice. Reindeer to herd and ice to test. Your rotor blows up blinding snow near the ground, but cold air lifts more.', world: ARCTIC,
    edges: { x: [-790, 1240], z: [-790, 790] }, leaving: 'Leaving the coast: turn back', water: 'the icy sea', deep: true,
    air: 1.1, loose: looseSnow, // thicker air than on a mild day, and snow for the rotor to blow up
    pads: [
      { id: 'base', name: 'The village', x: VILLAGE.x, z: VILLAGE.z, r: 9, fuel: always, open: always },
      { id: 'shop', name: 'The workshop', x: SNOW_SHOP.x, z: SNOW_SHOP.z, r: 8, fuel: never, repair: true, open: always },
      { id: 'station', name: 'The ice station', x: STATION.x, z: STATION.z, r: 9, fuel: always, open: always },
    ],
    obstacles: bodies('arctic'), stores: [[VILLAGE, 'the village']],
  },
  jungle: {
    id: 'jungle', name: 'Deep jungle', about: 'Tall trees with few places to land, a temple, river villages and a bridge site. Somewhere under the leaves is a lost city. Hot air lifts less, and downpours drift across the map.', world: JUNGLE,
    edges: { x: [-790, 1240], z: [-790, 790] }, leaving: 'Leaving the river: turn back', water: 'the river',
    air: 0.95, rain: true, // thin, hot air, and rain that comes and goes
    pads: [
      { id: 'base', name: 'The trading post', x: POST.x, z: POST.z, r: 9, fuel: always, open: always },
      { id: 'shop', name: 'The workshop', x: JUNGLE_SHOP.x, z: JUNGLE_SHOP.z, r: 8, fuel: never, repair: true, open: always },
      { id: 'site', name: 'The bridge site', x: YARD.x, z: YARD.z, r: 9, fuel: always, open: always },
    ],
    obstacles: bodies('jungle'), stores: [[POST, 'the trading post'], [YARD, 'the bridge site']],
  },
};
/** The maps of the game. The training airfield of the pilot license course is none: nothing there is a job. */
export const MAP_IDS = Object.keys(MAPS).filter(id => !MAPS[id].course);

/** The box whose top is right under this point, a moving one included, or null. */
export function deckUnder(g, x, z, y) {
  let best = null;
  for (const s of [...solidsNear(x, z), ...g.movers]) if (over(s, x, z) && onTop(s, y) && s.top > (best?.top ?? -Infinity)) best = s;
  return best;
}
/** The surface below a point: ground, roof, or the deck of a moving ship. */
export function floorAt(g, x, z, y) {
  let h = groundHeight(x, z, y);
  for (const s of g.movers) if (s.top > h && over(s, x, z) && onTop(s, y)) h = s.top;
  return h;
}
/** The boxes something with this reach and height is pressing into, with the way out of each. */
export function* walls(g, x, z, y, reach, tall) {
  for (const s of g.movers.length ? [...solidsNear(x, z), ...g.movers] : solidsNear(x, z)) {
    if (onTop(s, y) || (s.bottom !== undefined && y + tall < s.bottom)) continue;
    const dx = x - Math.min(s.x + s.w / 2, Math.max(s.x - s.w / 2, x)), dz = z - Math.min(s.z + s.d / 2, Math.max(s.z - s.d / 2, z)), d = Math.hypot(dx, dz);
    if (d >= reach) continue;
    if (d > 0) { yield { s, nx: dx / d, nz: dz / d, deep: false }; continue; }
    // Already inside: out through the nearest side.
    const ex = s.w / 2 - Math.abs(x - s.x), ez = s.d / 2 - Math.abs(z - s.z);
    yield ex < ez ? { s, nx: Math.sign(x - s.x) || 1, nz: 0, deep: true } : { s, nx: 0, nz: Math.sign(z - s.z) || 1, deep: true };
  }
}
