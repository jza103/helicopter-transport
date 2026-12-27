// Test flights: drop straight into a situation. They never touch saved progress.
import { TUNE as T } from './tuning.js';
import { massOf, powerNeeded } from './flight.js';
import { specOf } from './aircraft.js';
import { board } from './tours.js';
import { Game, jobIndex } from './game.js';
import { fit, rigLine } from './missions.js';
import { BASE, RIDGE, FIRE, HIKER, WATER, riverX, canyonZ, groundHeight } from './terrain.js';

const facingRidge = Math.atan2(BASE.x - RIDGE.x, BASE.z - RIDGE.z);
// Towards the ridge from the valley, the last stretch of the usual route.
const back = d => ({ x: RIDGE.x + Math.sin(facingRidge) * d, z: RIDGE.z + Math.cos(facingRidge) * d });

export const SCENARIOS = [
  { id: 'survey', name: 'Job 1: survey gear in the Wren', job: 'survey', craft: 'small' },
  { id: 'job1', name: 'Job 2: lumber, from the pad', job: 'lumber' },
  { id: 'job2', name: 'Job 3: fuel drums, from the pad', job: 'fuel' },
  { id: 'scenic', name: 'Job 6: scenic tour, from the pad', job: 'scenic', craft: 'small' },
  { id: 'photo', name: 'Photo stop: put the spires on one side', job: 'scenic', craft: 'small', tour: 'river', stop: 2, at: { x: riverX(-330), z: -330, up: 50 }, turn: 0 },
  { id: 'canyon', name: 'Job 7: campers to the canyon, from the pad', job: 'canyon' },
  { id: 'heavy', name: 'Job 8: generator in the Atlas, from the pad', job: 'power', craft: 'heavy' },
  { id: 'free', name: 'All jobs done, free flight', job: 'end' },
  { id: 'fire', name: 'Job 4: forest fire, from the pad', job: 'fire' },
  { id: 'fill', name: 'Fill the bucket at the river', job: 'fire', rig: 'bucket', face: FIRE, at: { x: riverX(FIRE.z), z: FIRE.z, up: 20, over: WATER } },
  { id: 'douse', name: 'Drop water on the fire', job: 'fire', rig: 'bucket', water: 1, face: FIRE, at: { x: FIRE.x - 60, z: FIRE.z + 30, up: 60, over: 21 } },
  { id: 'douseSmall', name: 'Drop water on the fire in the Wren', job: 'fire', craft: 'small', rig: 'bucket', water: 1, face: FIRE, at: { x: FIRE.x - 60, z: FIRE.z + 30, up: 60, over: 21 } },
  { id: 'swing', name: 'Calm a swinging load', job: 'fuel', carry: true, sway: 8, at: { x: BASE.x, z: BASE.z - 160, up: 70 } },
  { id: 'rescue', name: 'Job 5: mountain rescue, from the pad', job: 'rescue' },
  { id: 'lower', name: 'Lower the basket to the hiker', job: 'rescue', rig: 'hoist', face: HIKER, at: { x: HIKER.x - 30, z: HIKER.z + 30, up: 30, over: HIKER.y } },
  { id: 'spin', name: 'Stop a spinning basket', job: 'rescue', rig: 'hoist', aboard: true, face: BASE, at: { x: HIKER.x, z: HIKER.z, up: 40, over: HIKER.y } },
  { id: 'hover', name: 'Hover practice, no load', job: 'lumber', at: { x: BASE.x, z: BASE.z, up: 18 } },
  { id: 'pickup', name: 'Hook up the lumber', job: 'lumber', at: { x: BASE.x + 20, z: BASE.z - 2, up: 22 } },
  { id: 'place1', name: 'Place lumber on the ridge', job: 'lumber', at: { ...back(75), up: 45, over: RIDGE.y }, carry: true, fuel: 0.6 },
  { id: 'place2', name: 'Place fuel drums on the ridge', job: 'fuel', at: { ...back(75), up: 45, over: RIDGE.y }, carry: true, fuel: 0.6 },
  { id: 'pad', name: 'Land on the ridge helipad', job: 'fuel', at: { ...back(90), up: 30, over: RIDGE.y } },
  { id: 'cruise', name: 'Fast flight with lumber', job: 'lumber', at: { x: BASE.x - 40, z: BASE.z - 120, up: 90 }, carry: true, speed: 22 },
  { id: 'vrs', name: 'Escape vortex ring state', job: 'lumber', at: { x: BASE.x, z: BASE.z - 60, up: 260 }, sinking: true, wind: 'off' },
  { id: 'slot', name: 'Fly the canyon with passengers', job: 'canyon', tour: 'canyon', turn: -Math.PI / 2, at: { x: 330, z: canyonZ(330), up: 45 } },
  { id: 'lee', name: 'Sinking air behind the ridge', job: 'fuel', turn: Math.PI / 2, wind: 'strong', at: { x: RIDGE.x + 130, z: RIDGE.z, up: 45, over: RIDGE.y } },
  { id: 'worn', name: 'Worn gearbox, land at the workshop', job: 'fuel', wear: 60, at: { x: BASE.x, z: BASE.z - 60, up: 30 } },
  { id: 'engine', name: 'Challenge: engine failure, glide to a landing', job: 'end', speed: 26, dead: true, at: { x: BASE.x, z: BASE.z - 330, up: 122 }, turn: Math.PI },
  { id: 'lowfuel', name: 'Low on fuel, far from the pad', job: 'fuel', at: { ...back(60), up: 40, over: RIDGE.y }, fuel: 0.12 },
];

export function startScenario(id, options) {
  const s = SCENARIOS.find(s => s.id === id), g = new Game();
  g.test = id; g.options = s.wind ? { ...options, wind: s.wind } : options;
  g.job = jobIndex(s.job); g.craft = s.craft ?? 'medium'; g.loadCargo(); g.flown = 30; g.placeAtPad('base');
  const h = g.heli, T = specOf(g.craft);
  if (!s.at) return g;
  h.x = s.at.x; h.z = s.at.z; h.y = (s.at.over ?? groundHeight(h.x, h.z)) + s.at.up; h.yaw = s.turn ?? (s.face ? Math.atan2(h.x - s.face.x, h.z - s.face.z) : facingRidge);
  h.grounded = false; h.fuel = T.fuelMax * (s.fuel ?? 1);
  const v = s.speed ?? 0;
  h.vx = -Math.sin(h.yaw) * v; h.vz = -Math.cos(h.yaw) * v;
  if (s.rig) { fit(g, s.rig); g.events = []; }
  if (s.water) g.water = T.bucketSize * s.water;
  if (s.aboard) { g.aboard = true; g.winch = 9; g.winchDir = -1; g.spin = 5; }
  const below = { x: h.x, z: h.z, vx: h.vx, vy: 0, vz: h.vz };
  if (s.carry) {
    g.carry = g.cargo[0];
    Object.assign(g.carry, below, { y: h.y + 0.3 - T.lineLength - 1.28 });
    Object.assign(g.hook, below, { y: g.carry.y + 1.2 });
  } else Object.assign(g.hook, below, { y: h.y - 0.6 - (s.rig ? rigLine(g) : T.lineLength) });
  if (s.tour) { board(g, s.tour); g.stop = s.stop ?? 0; g.events = []; }
  h.wear = s.wear ?? 0;
  if (s.dead) h.engineOut = true;
  if (s.sway) g.carry.vx += s.sway;
  const mass = massOf(h) + g.slungMass;
  h.lever = mass * T.gravity / T.fullThrust / (v ? 1 + T.translationalLift : 1);
  h.blade = h.lever;
  if (s.sinking) { h.vy = -9; h.vrs = 0.7; h.blade = h.lever *= 0.7; }
  // Readouts for the frozen moment before the first step.
  h.agl = h.y - groundHeight(h.x, h.z); h.torque = s.dead ? 0 : 0.6; h.power = s.dead ? 0 : powerNeeded(mass * T.gravity, v, h.vy, h.agl, T);
  g.held = true; // frozen in the air until the player moves a control
  return g;
}
