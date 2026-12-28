// Floats on the skids: the swell of the sea, resting on it, sliding over it, and floats that dig in.
// Works on a Game; there is no rendering here.
import { TUNE as T } from './tuning.js';
import { AIRCRAFT } from './aircraft.js';
import { SHORE } from './city.js';
import { massOf } from './flight.js';
import { floorAt } from './maps.js';
import { smooth, WATER } from './world.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const LONG = 45, SHORT = 27, ACROSS = 0.9; // m from crest to crest of the two wave trains, and rad between them
const NEAR = 0.25; // m above the water that still counts as resting on it, so a wave does not end a landing

/* ---- The sea ---- */
/** The swell of the job in hand: m from trough to crest, and where it comes from, in rad like a heading. */
export const swellOf = g => { const s = g.sea ?? g.current?.swell; return s ? { high: s.high * T.swellHeight, from: s.from } : null; };
/** The surface of the water at a point: its height, how fast that rises, and its slope. */
export function surfaceAt(g, x, z) {
  const s = swellOf(g), out = { y: WATER, vy: 0, x: 0, z: 0 };
  if (!s) return out;
  // The harbor is sheltered. The swell grows out at sea.
  const a = s.high / 2 * smooth(SHORE + 110, SHORE + 230, x);
  for (const [long, turn, share] of [[LONG, 0, 0.8], [SHORT, ACROSS, 0.2]]) {
    const k = 2 * Math.PI / long, w = Math.sqrt(T.gravity * k), dx = Math.sin(s.from + turn), dz = Math.cos(s.from + turn), p = k * (x * dx + z * dz) - w * g.time;
    const c = a * share * Math.cos(p);
    out.y += a * share * Math.sin(p); out.vy -= w * c; out.x += k * dx * c; out.z += k * dz * c;
  }
  return out;
}
/** How far the nose points off the swell, 0 into or away from it, 90 broadside. In degrees. */
export const offSwell = g => { const s = swellOf(g); return s ? Math.asin(Math.min(1, Math.abs(Math.sin(g.heli.yaw - s.from)))) * 180 / Math.PI : 0; };
const COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
/** The name of the direction from one point to another. */
export const towards = (a, b) => COMPASS[(Math.round(Math.atan2(b.x - a.x, a.z - b.z) / (Math.PI / 4)) + 8) % 8];
export const swellFrom = g => { const s = swellOf(g); return s ? towards({ x: 0, z: 0 }, { x: -Math.sin(s.from), z: -Math.cos(s.from) }) : ''; };

/* ---- Fitting them ---- */
export const canFloat = craft => !!AIRCRAFT[craft].floats;
export const onFloats = g => g.floats && canFloat(g.craft);
/** Puts them on or takes them off, on a pad with a fuel crew. */
export function fitFloats(g, on = !g.floats) {
  if (!g.canSwitch || !canFloat(g.craft)) return false;
  g.floats = on; g.lent = false; g.heli.floats = on;
  g.emit('attach', on ? 'Floats fitted. You can land on water now, but they are heavy and they slow you down.' : 'Floats taken off.');
  return true;
}
/** A job at sea comes with floats, and they come off again for the next job. */
export function lendFloats(g) {
  if (g.current?.floats) { if (!g.floats) { g.floats = true; g.lent = true; } } else if (g.lent) { g.floats = false; g.lent = false; }
}

/* ---- On the water ---- */
/** Speed through the water, ahead and to the right. */
const through = h => { const s = Math.sin(h.yaw), c = Math.cos(h.yaw); return { ahead: -h.vx * s - h.vz * c, right: h.vx * c - h.vz * s }; };
/** Share of the weight that the floats carry. The rotor holds up the rest. */
export const weightAfloat = h => clamp(1 - h.thrust / (T.gravity * massOf(h)), 0, 1);

/** The closest open water to a helicopter that has nosed in under a quay or a pontoon. */
function waterNear(g, h) {
  for (let r = 0.5; r <= 8; r += 0.5) for (let a = 0; a < 6.28; a += Math.PI / 8) { const x = h.x + Math.sin(a) * r, z = h.z + Math.cos(a) * r; if (floorAt(g, x, z, h.y) < WATER) return { x, z }; }
  return null;
}
/** Contact with the water on floats. `v` is the speed before this step. True while the helicopter is over water. */
export function stepFloats(g, v, dt) {
  const h = g.heli;
  const floor = floorAt(g, h.x, h.z, h.y);
  // Afloat against a quay or a pontoon: it bumps and stays outside.
  if (h.floats && h.afloat && floor > h.y + 0.3 && floor < h.y + 3) {
    const out = waterNear(g, h);
    if (out) { const d = Math.hypot(out.x - h.x, out.z - h.z), k = Math.min(1, 2 * dt / d); h.x += (out.x - h.x) * k; h.z += (out.z - h.z) * k; h.vx = -0.2 * v.x; h.vz = -0.2 * v.z; h.vy = 0; h.y = WATER; return true; }
  }
  if (!h.floats || floor >= WATER) { h.afloat = false; g.tuck = 0; return false; }
  const sea = surfaceAt(g, h.x, h.z), was = h.afloat;
  h.afloat = h.grounded = h.y <= sea.y + (was ? NEAR : 0.02);
  if (!h.afloat) { g.tuck = Math.max(0, (g.tuck ?? 0) - T.floatRights * dt); return true; }
  const go = through(h), s = Math.sin(h.yaw), c = Math.cos(h.yaw);
  const steep = sea.x * -s + sea.z * -c, lean = sea.x * c - sea.z * s; // the wave ahead, and to the right
  const nose = h.pitch - Math.atan(steep); // how far the bows of the floats are up, next to the water
  if (!was) {
    const into = Math.max(0, sea.vy - v.y);
    g.touchdown = into; g.tuck = 0;
    if (into > T.crashSpeed) { g.crash('You hit the water too fast.'); return true; }
    // Bows first at speed: the water grabs them at once.
    g.tuck = clamp(Math.max(0, go.ahead - 6) / 8 * Math.max(0, 0.02 - nose) * 8, 0, 1);
    const hard = Math.max(0, into - T.softTouch) * 11 + Math.max(0, Math.abs(go.right) - 4) * 6;
    if (hard > 1) g.hurt(hard, into > T.softTouch ? 'A hard landing on the water' : 'A sideways landing on the water'); else g.emit('touch', '');
    if (g.crashed) return true;
  }
  const weight = weightAfloat(h), wet = h.y <= sea.y + 0.02;
  if (h.y < sea.y) { h.y = sea.y; h.vy = Math.max(sea.vy, h.vy); }
  if (wet) {
    // Light on the water the floats skim, heavy they plow. Sideways they always drag.
    const f = Math.exp(-(0.02 + T.floatPlow * weight) * dt), side = Math.exp(-(0.25 + 1.4 * weight) * dt), a = go.ahead * f, r = go.right * side;
    h.vx = -a * s + r * c; h.vz = -a * c - r * s;
  }
  // Never so quick that a warning comes too late. What pushes the floats under: speed with weight on them, more with the nose down; sliding sideways; a wave from the side.
  const bows = clamp(0.35 + (0.05 - nose) * 8, 0.05, 2);
  const dig = Math.max(0, Math.abs(go.ahead) - T.floatFast) / 5 * (0.02 + weight) * bows * 2
    + Math.max(0, Math.abs(go.right) - 1.5) / 3 * (0.05 + weight) * 1.5
    + Math.max(0, Math.abs(lean) - 0.055) * weight * 45;
  g.dug = Math.max(0, Math.abs(lean) - 0.055) * weight * 45 > dig / 2 ? 'wave' : Math.abs(go.right) > Math.abs(go.ahead) ? 'side' : 'bows';
  g.tuck = clamp((g.tuck ?? 0) + (Math.min(1.3, dig) * T.floatDig - T.floatRights) * dt, 0, 1);
  if (g.tuck >= 1) { g.crash({ wave: 'A wave from the side rolled the helicopter over. Point the nose into the swell.', side: 'You slid sideways, a float dug in, and the helicopter rolled over.', bows: 'The floats dug in at speed and the helicopter tipped over. Keep the nose up and the power on until you are slow.' }[g.dug]); return true; }
  // It sits on the slope of the wave, and the bows go down as the floats dig in.
  const settle = Math.min(1, 3 * weight * weight * dt);
  h.pitch += (Math.atan(steep) - (g.dug === 'bows' ? 0.3 * g.tuck : 0) - h.pitch) * settle; h.roll += (Math.atan(lean) - h.roll) * settle;
  h.yawV *= Math.exp(-0.8 * weight * dt);
  return true;
}
/** What the crew calls out about the water, or nothing. */
export function floatWarning(g) {
  const h = g.heli;
  if (!h.afloat || !(g.tuck > 0.3)) return '';
  return { wave: 'Waves from the side: turn the nose into the swell', side: 'Sliding sideways: a float is digging in', bows: 'Floats digging in: nose up, keep the power on' }[g.dug];
}
