// Freeze: stops the world with the helicopter in a steady hover, so settings can be changed in the air, and flies on from
// that hover. It works out the hover by trying: the same flight model runs on a copy that is pinned in place until the
// controls hold it there by themselves.
import { stepHeli } from './flight.js';
import { floorAt } from './maps.js';
import { rigLoad } from './missions.js';
import { teaching } from './student.js';
import { TUNE as T } from './tuning.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const DT = 1 / 120, STEPS = 720; // six seconds of settling
const KEPT = ['pitch', 'roll', 'stickF', 'stickR', 'levelF', 'levelR', 'blade', 'pull', 'rpm', 'torque', 'power', 'powerLimit', 'thrust', 'tail', 'lift', 'pedalNeed', 'loose', 'agl'];

/** The controls that hold this helicopter still, here and now, and how it hangs while they do. */
export function hoverOf(g, assist) {
  const h = { ...g.heli, vx: 0, vy: 0, vz: 0, yawV: 0, pitch: 0, roll: 0, pitchV: 0, rollV: 0, vrs: 0, hot: 0, rpm: 1, pull: 0 };
  const c = { fwd: 0, right: 0, yaw: 0, assist }, at = { x: h.x, y: h.y, z: h.z, yaw: h.yaw, fuel: h.fuel, wear: h.wear };
  const b = g.carry ?? g.hook, pull = { x: 0, y: b.onGround || b.afloat ? 0 : -T.gravity * g.slungMass, z: 0 };
  const s = Math.sin(h.yaw), k = Math.cos(h.yaw), ground = floorAt(g, h.x, h.z, h.y);
  h.lever = clamp(h.lever, 0.3, 0.8);
  for (let i = 0; i < STEPS; i++) {
    stepHeli(h, c, DT, ground, pull, g.wind, g.time);
    // What it wanted to do this step says which way each control is wrong.
    const ax = h.vx / DT, ay = h.vy / DT, az = h.vz / DT;
    h.lever = clamp(h.lever - ay * 0.12 * DT, 0, 1);
    c.fwd = clamp(c.fwd + (ax * s + az * k) * 0.25 * DT, -1, 1); c.right = clamp(c.right - (ax * k - az * s) * 0.25 * DT, -1, 1);
    c.yaw = clamp(c.yaw + (h.pedalNeed - c.yaw) * 3 * DT, -1, 1);
    Object.assign(h, at, { vx: 0, vy: 0, vz: 0, yawV: 0, vrs: 0, hot: 0 });
  }
  return { lever: h.lever, fwd: c.fwd, right: c.right, yaw: c.yaw, pose: Object.fromEntries(KEPT.map(n => [n, h[n]])) };
}

/** Puts the helicopter into that hover, with whatever hangs on the line straight below it and still. */
function settle(g, input) {
  const h = g.heli, b = g.carry ?? g.hook;
  Object.assign(h, { vx: 0, vy: 0, vz: 0, yawV: 0, pitchV: 0, rollV: 0, vrs: 0, hot: 0 });
  if (!b.onGround) {
    const top = g.carry ? g.carry.tall ?? 1.2 : g.rig === 'hook' ? 0 : rigLoad(g)?.top ?? 0, y = h.y + 0.3 - top - g.line - (g.carry ? g.slack ?? 0 : 0) - T.gravity / T.lineStiffness;
    if (y > floorAt(g, h.x, h.z, h.y) + 0.3) Object.assign(b, { x: h.x, y, z: h.z });
    Object.assign(b, { vx: 0, vy: 0, vz: 0 });
    if (g.carry) Object.assign(g.hook, { x: b.x, y: b.y + (b.tall ?? 1.2), z: b.z, vx: 0, vy: 0, vz: 0 });
  }
  if (h.engineOut || h.fuel <= 0) return; // nothing can hold it up
  const o = hoverOf(g, input.assist);
  Object.assign(h, o.pose, { lever: o.lever });
  input.neutral(o);
}

/** Freezes in the air, or flies on. Returns what to tell the player. */
export function freeze(g, input) {
  // With a student at the controls, or in a drill, the world just stops, and goes on where it was. A steady hover would fly the drill for you.
  if ((teaching(g) || g.drill) && !g.heli.grounded && !g.crashed) { g.frozen = !g.frozen; g.held = false; return g.frozen ? 'Frozen' : 'Flying again'; }
  if (g.frozen) { g.frozen = false; if (!g.heli.grounded && !g.crashed) settle(g, input); return 'Flying again, from a steady hover'; }
  if (g.crashed || g.walk || g.heli.grounded) return 'Freeze works once you are in the air';
  settle(g, input); g.frozen = true; g.held = false;
  return 'Frozen in a steady hover';
}
