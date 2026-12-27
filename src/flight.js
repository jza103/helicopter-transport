// Flight model. No rendering and no browser APIs, so tests can fly it.
import { TUNE as T } from './tuning.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const DISC = Math.PI * T.rotorRadius ** 2;

export function newHeli(x, y, z, yaw = 0) {
  return {
    x, y, z, vx: 0, vy: 0, vz: 0,
    yaw, pitch: 0, roll: 0, yawV: 0, pitchV: 0, rollV: 0,
    lever: 0, rpm: 1, vrs: 0, fuel: T.fuelMax, health: 100, grounded: true,
    power: 0, powerLimit: T.enginePower, thrust: 0, airspeed: 0, induced: 0, agl: 0, lift: 0, torque: 0, blade: 0, pull: 0,
  };
}

// Downwash speed through the disc, from momentum theory.
export function inducedVelocity(thrust, horizontal) {
  const k = Math.max(0, thrust) / (2 * T.airDensity * DISC);
  const h2 = horizontal ** 2;
  return Math.sqrt((-h2 + Math.sqrt(h2 * h2 + 4 * k * k)) / 2);
}

export const engineLimit = (y, fuel) => (fuel > 0 ? T.enginePower * clamp(1 - Math.max(0, y) / T.altitudeLoss, 0.3, 1) : 0);

// thrust is what the rotor really delivers, so a steady climb costs weight times climb rate.
export function powerNeeded(thrust, horizontal, climb, agl) {
  const vi = inducedVelocity(thrust, horizontal);
  const cushion = 1 - 0.22 * Math.exp(-(agl + T.rotorHeight) / (0.75 * T.rotorRadius));
  return Math.max(20e3,
    thrust * vi * T.inducedLoss * cushion +
    T.profilePower * (1 + (horizontal / 60) ** 2) +
    0.5 * T.airDensity * T.flatPlateArea * horizontal ** 3 +
    thrust * climb * (climb > 0 ? 1 : 0.6));
}

/** c: { fwd, right, yaw } in -1..1; assist: false leaves torque reaction to the pilot. pull: line force on the hook point. wind: {x,y,z}. */
export function stepHeli(h, c, dt, ground, pull, wind, time) {
  const mass = T.emptyMass + h.fuel;
  h.agl = Math.max(0, h.y - ground);
  const ax = h.vx - wind.x, ay = h.vy - wind.y, az = h.vz - wind.z;
  const flat = Math.hypot(ax, az);
  h.airspeed = flat;

  // The blades follow the lever with a short lag. A fast pull drags the rotor down
  // and kicks the nose round before anyone's feet can react.
  const lag = Math.max(0.02, T.collectiveLag), rate = (h.lever - h.blade) / lag;
  h.blade += (h.lever - h.blade) * Math.min(1, dt / lag);
  h.pull += (Math.max(0, rate) - h.pull) * Math.min(1, 4 * dt);
  const jerk = T.pullDroop * Math.max(0, h.pull - T.pullFree);

  // How much of the weight is off the skids, 0 to 1.
  const light = h.grounded ? smooth(0.6, 1, h.thrust / (T.gravity * mass)) : 1;

  // Attitude: the stick asks for a tilt and the machine leans into it.
  // Translational lift arrives with airspeed. The machine shudders as it passes
  // through, and the nose rides up a little.
  const lift = smooth(T.liftFrom, T.liftFull, flat);
  h.lift = lift;
  const shake = h.vrs * 0.9 + (h.grounded ? 0 : 1.1 * lift * (1 - lift));
  const cruise = smooth(8, 20, flat);
  const wander = h.grounded ? 0 : T.hoverWander * (1 - cruise);
  const reach = T.maxTilt * (0.5 + 0.5 * T.selfLevel) * light, hold = T.selfLevel;
  const wantP = -c.fwd * reach + 0.02 * lift + wander * (Math.sin(time * 0.9) + 0.6 * Math.sin(time * 1.7 + 2));
  // A yank also throws it onto its right skid.
  const wantR = -c.right * reach - T.pullLurch * jerk * light + wander * (Math.sin(time * 0.77 + 1) + 0.6 * Math.sin(time * 2.1));
  const w2 = T.tiltResponse ** 2 * 0.5;
  h.pitchV += ((wantP - hold * h.pitch) * w2 - h.pitchV * T.tiltDamping + shake * Math.sin(time * 19)) * dt;
  h.rollV += ((wantR - hold * h.roll) * w2 - h.rollV * T.tiltDamping + shake * Math.sin(time * 23 + 1)) * dt;
  const turn = cruise * clamp(T.gravity * Math.tan(h.roll) / Math.max(flat, 8), -0.7, 0.7);
  // Assist cancels steady torque, but nobody can cancel a sudden yank.
  const steady = c.assist === false ? clamp(h.torque, 0, 1.2) - T.torqueNeutral : 0;
  const swing = light * T.torqueYaw * (steady + 1.3 * jerk) * (1 - 0.65 * cruise);
  h.yawV += (-(c.yaw * T.yawRate + swing) * (1 - 0.4 * cruise) + turn - h.yawV) * Math.min(1, 3.5 * dt);
  h.pitch += h.pitchV * dt; h.roll += h.rollV * dt;
  h.pitch = clamp(h.pitch, -0.9, 0.9); h.roll = clamp(h.roll, -0.9, 0.9);
  h.yaw += h.yawV * dt;

  const sy = Math.sin(h.yaw), cy = Math.cos(h.yaw);
  const bx = -Math.sin(h.roll), by = Math.cos(h.roll) * Math.cos(h.pitch), bz = Math.cos(h.roll) * Math.sin(h.pitch);
  const ux = bx * cy + bz * sy, uz = -bx * sy + bz * cy;

  // Thrust, and the engine's struggle to keep the rotor turning.
  // Forward speed through a tilted disc counts for less, or it would eat the translational lift.
  const axial = ay * by + 0.3 * (ax * ux + az * uz);
  const groundLift = 1 + T.groundCushion * Math.exp(-(h.agl + T.rotorHeight) / (0.75 * T.rotorRadius)) * (1 - cruise);
  const raw = Math.max(0, h.blade * T.fullThrust * groundLift * (1 + T.translationalLift * lift));
  const vi = inducedVelocity(raw * h.rpm ** 2, flat);
  h.induced = vi;
  const damping = T.heaveDamping * axial * (1 - 0.75 * h.vrs);
  const needed = powerNeeded(Math.max(0, raw - damping), flat, ay, h.agl) + jerk * T.enginePower;
  h.powerLimit = engineLimit(h.y, h.fuel);
  const rpmGoal = needed <= h.powerLimit ? 1 : clamp((h.powerLimit / needed) ** (1 / 3), 0.55, 1);
  h.rpm += (rpmGoal - h.rpm) * Math.min(1, dt * (rpmGoal < h.rpm ? 0.9 + 9 * jerk : 1.6));
  h.power = needed;
  h.torque += (needed / Math.max(1, h.powerLimit) - h.torque) * Math.min(1, 6 * dt);

  // Vortex ring state: sinking into your own downwash with little airspeed.
  const hoverVi = inducedVelocity(Math.max(raw, mass * T.gravity), 0);
  const sink = -ay / hoverVi;
  h.sinkRatio = sink;
  const inside = !h.grounded && h.lever > 0.08 && flat < T.vrsMaxAirspeed && sink > T.vrsEnter && sink < T.vrsLeave;
  h.vrs = clamp(h.vrs + (inside ? T.vrsBuild : -T.vrsClear) * dt, 0, 1);

  const loss = h.vrs * (0.25 + 0.6 * h.lever);
  h.thrust = Math.max(0, raw * h.rpm ** 2 * (1 - loss) - damping * h.rpm);

  // Fuselage drag, plus side force that makes banked turns carve instead of skid.
  const drag = T.linearDrag + 0.5 * T.airDensity * T.flatPlateArea * flat;
  const side = (ax * cy - az * sy) * 0.55 * mass * cruise;
  // The tail rotor that stops the spin also pushes the whole machine to the right.
  const drift = T.translatingDrift * mass * Math.min(1.2, h.torque) * light * (1 - cruise);
  const fx = h.thrust * ux - drag * ax - (side - drift) * cy + pull.x;
  const fz = h.thrust * uz - drag * az + (side - drift) * sy + pull.z;
  const fy = h.thrust * by - T.gravity * mass - 40 * ay + pull.y;
  h.vx += fx / mass * dt; h.vy += fy / mass * dt; h.vz += fz / mass * dt;
  h.x += h.vx * dt; h.y += h.vy * dt; h.z += h.vz * dt;
  h.fuel = Math.max(0, h.fuel - Math.min(needed, h.powerLimit) * T.fuelPerJoule * dt);
  return { fy, mass };
}
