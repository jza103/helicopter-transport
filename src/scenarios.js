// Test flights: drop straight into a situation. They never touch saved progress.
import { TUNE as T } from './tuning.js';
import { powerNeeded } from './flight.js';
import { Game, JOBS } from './game.js';
import { BASE, RIDGE, groundHeight } from './terrain.js';

const facingRidge = Math.atan2(BASE.x - RIDGE.x, BASE.z - RIDGE.z);
// Towards the ridge from the valley, the last stretch of the usual route.
const back = d => ({ x: RIDGE.x + Math.sin(facingRidge) * d, z: RIDGE.z + Math.cos(facingRidge) * d });

export const SCENARIOS = [
  { id: 'job1', name: 'Job 1: lumber, from the pad', job: 0 },
  { id: 'job2', name: 'Job 2: fuel drums, from the pad', job: 1 },
  { id: 'free', name: 'Everything built, free flight', job: 2 },
  { id: 'hover', name: 'Hover practice, no load', job: 0, at: { x: BASE.x, z: BASE.z, up: 18 } },
  { id: 'pickup', name: 'Hook up the lumber', job: 0, at: { x: BASE.x + 20, z: BASE.z - 2, up: 22 } },
  { id: 'place1', name: 'Place lumber on the ridge', job: 0, at: { ...back(75), up: 45, over: RIDGE.y }, carry: true, fuel: 0.6 },
  { id: 'place2', name: 'Place fuel drums on the ridge', job: 1, at: { ...back(75), up: 45, over: RIDGE.y }, carry: true, fuel: 0.6 },
  { id: 'pad', name: 'Land on the ridge helipad', job: 1, at: { ...back(90), up: 30, over: RIDGE.y } },
  { id: 'cruise', name: 'Fast flight with lumber', job: 0, at: { x: BASE.x - 40, z: BASE.z - 120, up: 90 }, carry: true, speed: 22 },
  { id: 'vrs', name: 'Escape vortex ring state', job: 0, at: { x: BASE.x, z: BASE.z - 60, up: 260 }, sinking: true },
  { id: 'lowfuel', name: 'Low on fuel, far from the pad', job: 1, at: { ...back(60), up: 40, over: RIDGE.y }, fuel: 0.12 },
];

export function startScenario(id, options) {
  const s = SCENARIOS.find(s => s.id === id), g = new Game(), h = g.heli;
  g.test = id; g.options = options;
  g.job = s.job; g.loadCargo(); g.flown = 30;
  if (s.job > JOBS.length - 1) g.cargo = [];
  if (!s.at) return g;
  h.x = s.at.x; h.z = s.at.z; h.y = (s.at.over ?? groundHeight(h.x, h.z)) + s.at.up; h.yaw = facingRidge;
  h.grounded = false; h.fuel = T.fuelMax * (s.fuel ?? 1);
  const v = s.speed ?? 0;
  h.vx = -Math.sin(h.yaw) * v; h.vz = -Math.cos(h.yaw) * v;
  const below = { x: h.x, z: h.z, vx: h.vx, vy: 0, vz: h.vz };
  if (s.carry) {
    g.carry = g.cargo[0];
    Object.assign(g.carry, below, { y: h.y + 0.3 - T.lineLength - 1.28 });
    Object.assign(g.hook, below, { y: g.carry.y + 1.2 });
  } else Object.assign(g.hook, below, { y: h.y + 0.3 - T.lineLength });
  const mass = T.emptyMass + h.fuel + T.hookMass + (g.carry?.mass ?? 0);
  h.lever = mass * T.gravity / T.fullThrust / (v ? 1 + T.translationalLift : 1);
  h.blade = h.lever;
  if (s.sinking) { h.vy = -9; h.vrs = 0.7; h.blade = h.lever *= 0.7; }
  // Readouts for the frozen moment before the first step.
  h.agl = h.y - groundHeight(h.x, h.z); h.torque = 0.6; h.power = powerNeeded(mass * T.gravity, v, h.vy, h.agl);
  g.held = true; // frozen in the air until the player moves a control
  return g;
}
