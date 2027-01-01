// Flight model. No rendering and no browser APIs, so tests can fly it.
import { TUNE } from './tuning.js';
import { AIRCRAFT, specOf } from './aircraft.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const discArea = s => Math.PI * s.rotorRadius ** 2;

export function newHeli(x, y, z, yaw = 0, craft = 'medium') {
  const s = specOf(craft);
  return {
    craft, x, y, z, vx: 0, vy: 0, vz: 0,
    yaw, pitch: 0, roll: 0, yawV: 0, pitchV: 0, rollV: 0, stickF: 0, stickR: 0, levelF: 0, levelR: 0, // where the stick has to be to hold it level
    cabin: 0, // kg of passengers
    floats: false, afloat: false, // floats fitted, and resting on water with them
    salt: 0, // share of the engine's power that sea spray has taken
    air: 1, // density next to a mild day
    lever: 0, blade: 0, pull: 0, rpm: 1, vrs: 0, fuel: s.fuelMax, health: 100, wear: 0, grounded: true, engineOut: false,
    power: 0, powerLimit: s.enginePower, torque: 0, thrust: 0, airspeed: 0, lift: 0, agl: 0, sinkRatio: 0, hot: 0, tailSlip: 0,
  };
}
export const massOf = h => specOf(h.craft).emptyMass + h.fuel + h.cabin + (h.floats ? TUNE.floatMass : 0);
/** Kilograms the helicopter rests on whatever it stands on. The rotor holds up the rest. */
export const weightOn = h => (h.grounded ? Math.max(0, massOf(h) - h.thrust / TUNE.gravity) : 0);

// Downwash speed through the disc, from momentum theory.
// air is its density next to a mild day: cold air is thicker.
export function inducedVelocity(thrust, horizontal, s = specOf('medium'), air = 1) {
  const k = Math.max(0, thrust) / (2 * s.airDensity * air * discArea(s));
  const h2 = horizontal ** 2;
  return Math.sqrt(Math.max(0, -h2 + Math.sqrt(h2 * h2 + 4 * k * k)) / 2); // never below zero: tiny speeds round that way
}

// A worn gearbox gives up to a quarter of the power away.
export const engineLimit = (y, fuel, s = specOf('medium'), wear = 0) =>
  (fuel > 0 ? s.enginePower * clamp(1 - Math.max(0, y) / s.altitudeLoss, 0.3, 1) * (1 - 0.0025 * wear) : 0);

// thrust is what the rotor really delivers, so a steady climb costs weight times climb rate.
export function powerNeeded(thrust, horizontal, climb, agl, s = specOf('medium'), air = 1) {
  const vi = inducedVelocity(thrust, horizontal, s, air);
  const cushion = 1 - 0.22 * Math.exp(-(agl + s.rotorHeight) / (0.75 * s.rotorRadius));
  return thrust * vi * s.inducedLoss * cushion +
    s.profilePower * (1 + (horizontal / 60) ** 2) +
    0.5 * s.airDensity * s.flatPlateArea * horizontal ** 3 +
    thrust * climb * (climb > 0 ? 1 : 0.6);
}

/** The heaviest total weight this helicopter can hover with, clear of the ground, at height y. */
export function hoverMass(y, s = specOf('medium'), wear = 0, air = 1, salt = 0) {
  const limit = engineLimit(y, 1, s, wear) * air * (1 - salt);
  let lo = 0, hi = s.fullThrust * air / s.gravity;
  for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (powerNeeded(m * s.gravity, 0, 0, 20, s, air) < limit) lo = m; else hi = m; }
  return lo;
}

/**
 * With `h.real`, the middle of the stick holds nothing, as in a real helicopter. Air from ahead lifts the front of the rotor,
 * so speed and wind need the stick held into them, the more the faster. The tail rotor needs a little left, people in the
 * back a little forward. Returns where the stick has to be to hold the helicopter level, as shares of its travel.
 */
function levelStick(h, T, { ahead, slip, lift, cruise, twin, mass }) {
  if (!h.real) return { fwd: 0, right: 0 };
  const k = T.centerShift, most = v => clamp(v * k, -0.6, 0.6);
  return {
    fwd: most(0.4 * ahead / T.topSpeed + 0.06 * lift * clamp(ahead / 8, -1, 1) + 0.4 * h.cabin / mass),
    right: most(0.4 * slip / T.topSpeed - (twin ? 0 : 0.12 * clamp(h.torque, 0, 1.2) * (1 - 0.5 * cruise))),
  };
}
/** What the stick asks for, seen from the place that holds it level, and the other way round. Both ends of its travel stay as strong as ever. */
const fromLevel = (v, at) => (v - at) / (v > at ? 1 - at : 1 + at);
export const stickFor = (ask, at = 0) => at + ask * (ask > 0 ? 1 - at : 1 + at);

/**
 * c: { fwd, right, yaw } in -1..1; assist: false leaves torque reaction to the pilot.
 * pull: line force on the hook point. wind: { x, y, z }.
 */
export function stepHeli(h, c, dt, ground, pull, wind, time) {
  const T = specOf(h.craft), twin = !!AIRCRAFT[h.craft].rotors, mass = massOf(h), plate = T.flatPlateArea + (h.floats ? T.floatDrag : 0);
  h.agl = Math.max(0, h.y - ground);
  const ax = h.vx - wind.x, ay = h.vy - wind.y, az = h.vz - wind.z;
  const flat = Math.hypot(ax, az);
  h.airspeed = flat;
  const sy0 = Math.sin(h.yaw), cy0 = Math.cos(h.yaw);
  const slip = ax * cy0 - az * sy0; // air met from the right side, m/s
  const cruise = smooth(8, 20, flat);

  // The blades follow the lever with a short lag. A fast pull drags the rotor down
  // and kicks the nose round before anyone's feet can react.
  const lag = Math.max(0.02, T.collectiveLag), rate = (h.lever - h.blade) / lag;
  h.blade += (h.lever - h.blade) * Math.min(1, dt / lag);
  h.pull += (Math.max(0, rate) - h.pull) * Math.min(1, 4 * dt);
  const jerk = T.pullDroop * Math.max(0, h.pull - T.pullFree);

  // How much of the weight is off the skids, 0 to 1.
  // Floats on water let it lean and turn much sooner than skids on the ground.
  const light = h.grounded ? smooth(h.afloat ? 0.1 : 0.6, 1, h.thrust / (T.gravity * mass)) : 1;

  // Translational lift arrives with airspeed. The machine shudders as it passes
  // through, the nose rides up and it rolls to the right.
  const lift = smooth(T.liftFrom, T.liftFull, flat), passing = 4 * lift * (1 - lift);
  h.lift = lift;

  // Shaking is the first sign of trouble: sinking into the downwash, or too fast.
  const early = !h.grounded && flat < T.vrsMaxAirspeed ? smooth(0.7 * T.vrsEnter, T.vrsEnter, h.sinkRatio) : 0;
  const fast = smooth(T.topSpeed * 0.88, T.topSpeed, flat);
  h.shake = Math.max(h.vrs, early * 0.45, fast * 0.6);
  const shake = h.shake * 0.9 + (h.grounded ? 0 : 0.28 * passing);

  // Attitude: the stick asks for a tilt, a little late, and the machine leans into it.
  const reply = Math.min(1, dt / Math.max(0.01, T.cyclicLag)), grip = 1 - 0.4 * h.vrs;
  const at = levelStick(h, T, { ahead: -ax * sy0 - az * cy0, slip, lift, cruise, twin, mass }), ease = Math.min(1, dt / 0.4);
  h.levelF = (h.levelF ?? 0) + (at.fwd - (h.levelF ?? 0)) * ease; h.levelR = (h.levelR ?? 0) + (at.right - (h.levelR ?? 0)) * ease;
  h.stickF += (fromLevel(c.fwd, h.levelF) - h.stickF) * reply; h.stickR += (fromLevel(c.right, h.levelR) - h.stickR) * reply;
  const wander = h.grounded ? 0 : T.hoverWander * (1 - cruise);
  const hold = T.selfLevel, reach = T.maxTilt * (0.2 + 0.8 * hold) * light * grip;
  const wantP = -h.stickF * reach + (0.02 * lift + 0.03 * passing * T.liftRoll) * hold + wander * (Math.sin(time * 0.9) + 0.6 * Math.sin(time * 1.7 + 2));
  // A yank also throws it onto its right skid.
  const wantR = -h.stickR * reach - 0.05 * passing * T.liftRoll * hold - T.pullLurch * jerk * light + wander * (Math.sin(time * 0.77 + 1) + 0.6 * Math.sin(time * 2.1));
  const w2 = T.tiltResponse ** 2 * 0.5, most = T.maxTilt * 1.35;
  h.pitchV += ((wantP - hold * h.pitch) * w2 - h.pitchV * T.tiltDamping + shake * Math.sin(time * 19)) * dt;
  h.rollV += ((wantR - hold * h.roll) * w2 - h.rollV * T.tiltDamping + shake * Math.sin(time * 23 + 1)) * dt;

  // The line pulls below the center of mass, so the belly swings towards the load.
  if (!h.grounded) {
    const px = pull.x * cy0 - pull.z * sy0, pz = pull.x * sy0 + pull.z * cy0, tip = T.loadTilt / mass * dt;
    h.rollV += (px * Math.cos(h.roll) + pull.y * Math.sin(h.roll)) * tip;
    h.pitchV += (-pz * Math.cos(h.pitch) + pull.y * Math.sin(h.pitch)) * tip;
  }

  // Yaw. Assist cancels steady torque, but nobody can cancel a sudden yank.
  const turn = cruise * clamp(T.gravity * Math.tan(h.roll) / Math.max(flat, 8), -0.7, 0.7);
  const hands = c.assist === false ? 1 : 0.3;
  const steady = c.assist === false ? clamp(h.torque, 0, 1.2) - T.torqueNeutral : 0;
  // Wind from the left at low speed and high power robs the tail rotor of bite.
  h.tailSlip = h.grounded ? 0 : smooth(4, 9, -slip) * (1 - smooth(14, 20, flat)) * smooth(0.6, 0.95, h.torque) * T.tailSlip;
  // At low speed the wind on the tail turns the nose into it.
  const vane = T.weathervane * clamp(slip / 10, -1, 1);
  // The tail fin only works with air flowing past it. Its pull towards the flight path
  // grows with the square of airspeed, so it does nothing in a hover. It holds the nose
  // straight without the pilot, so the assist does not soften it.
  const fin = T.tailFin * cruise * clamp(slip * flat / 400, -2.5, 2.5);
  // On the ground the skids grip, so the nose only turns once they carry almost no weight.
  const free = h.grounded ? smooth(h.afloat ? 0 : 0.65, h.afloat ? 0.5 : 0.95, h.thrust / (T.gravity * mass)) : 1;
  h.loose = free;
  const swing = T.torqueYaw * (steady + 1.3 * jerk) * (1 - 0.65 * cruise) + hands * (vane + h.tailSlip) + fin;
  // The tail rotor always pushes against the main rotor's torque. Left pedal asks for
  // more push. Right pedal mostly takes it away and lets the torque do the turning;
  // the blades can only reverse a little. Two rotors turn it equally well both ways.
  const idle = T.torqueYaw * T.torqueNeutral, rightSpan = twin ? T.yawRate : idle + T.tailReverse * (idle + T.yawRate);
  const push = -c.yaw * (c.yaw < 0 ? T.yawRate : rightSpan);
  const fade = c.assist === false ? (idle + push) * (1 - Math.min(1, h.rpm ** 2)) : 0; // a slow rotor turns a slow tail
  h.tail = c.assist === false ? idle + push - fade : T.torqueYaw * h.torque + push;
  const wobble = 0.5 * h.vrs * Math.sin(time * 2.9), bite = 1 - 0.4 * cruise;
  // The pedal that would hold the nose still right now, for the pedal gauge.
  const ask = swing + fade - turn / bite;
  h.pedalNeed = clamp(ask > 0 ? -ask / T.yawRate : -ask / rightSpan, -1.5, 1.5);
  h.pedal = c.yaw;
  h.yawV += (free * ((push - fade - swing) * bite + turn + wobble) - h.yawV) * Math.min(1, T.yawQuick * dt);
  h.pitch = clamp(h.pitch + h.pitchV * dt, -most, most); h.roll = clamp(h.roll + h.rollV * dt, -most, most);
  if (Math.abs(h.pitch) === most) h.pitchV = 0;
  if (Math.abs(h.roll) === most) h.rollV = 0;
  h.yaw += h.yawV * dt;

  const sy = Math.sin(h.yaw), cy = Math.cos(h.yaw);
  const bx = -Math.sin(h.roll), by = Math.cos(h.roll) * Math.cos(h.pitch), bz = Math.cos(h.roll) * Math.sin(h.pitch);
  const ux = bx * cy + bz * sy, uz = -bx * sy + bz * cy;

  // Thrust, and the engine's struggle to keep the rotor turning.
  // Forward speed through a tilted disc counts for less, or it would eat the translational lift.
  const axial = ay * by + 0.3 * (ax * ux + az * uz);
  const groundLift = 1 + T.groundCushion * Math.exp(-(h.agl + T.rotorHeight) / (0.75 * T.rotorRadius)) * (1 - cruise);
  const raw = Math.max(0, h.blade * T.fullThrust * h.air * groundLift * (1 + T.translationalLift * lift));
  const damping = T.heaveDamping * axial * (1 - 0.75 * h.vrs);
  h.powerLimit = engineLimit(h.y, h.fuel, T, h.wear) * h.air * (1 - h.salt);
  let needed;
  if (h.engineOut || h.fuel <= 0) {
    // Autorotation: air coming up through the rotor drives it, pulling collective spends it.
    const real = Math.max(0, raw * h.rpm ** 2 - damping * h.rpm);
    const spend = real * inducedVelocity(real, flat, T, h.air) * T.inducedLoss * 0.8 + T.profilePower * 0.8 * h.rpm ** 3 + real * Math.min(0, ay) * 1.05;
    h.rpm = clamp(h.rpm - spend / (T.rotorEnergy * mass) * dt / Math.max(0.3, h.rpm), 0.3, 1.08);
    needed = 0;
  } else {
    needed = Math.max(0.05 * T.enginePower, powerNeeded(Math.max(0, raw - damping), flat, ay, h.agl, T, h.air)) + jerk * T.enginePower;
    const rpmGoal = needed <= h.powerLimit ? 1 : clamp((h.powerLimit / needed) ** (1 / 3), 0.55, 1);
    h.rpm += (rpmGoal - h.rpm) * Math.min(1, dt * (rpmGoal < h.rpm ? 0.9 + 9 * jerk : 1.6));
  }
  h.power = needed;
  h.torque += (needed / Math.max(1, h.powerLimit) - h.torque) * Math.min(1, 6 * dt);

  // Over-torque: a short burst is free, then the gearbox wears.
  const over = Math.max(0, h.torque - 1.01);
  h.hot = clamp(h.hot + (over > 0 ? dt : -0.5 * dt), 0, T.torqueGrace + 1);
  if (h.hot > T.torqueGrace) h.wear = Math.min(100, h.wear + (0.5 + over * 9) * T.torqueWear * dt);

  // Vortex ring state: sinking into your own downwash with little airspeed.
  const hoverVi = inducedVelocity(Math.max(raw, mass * T.gravity), 0, T, h.air);
  h.sinkRatio = -ay / hoverVi;
  const inside = !h.grounded && !h.engineOut && h.lever > 0.08 && flat < T.vrsMaxAirspeed && h.sinkRatio > T.vrsEnter && h.sinkRatio < T.vrsLeave;
  // The sideways escape: right cyclic and left pedal with the power up. The tail
  // rotor's push helps you out of the ring, so it works quickly and saves height.
  // With two rotors there is no such push, and either side will do.
  h.escaping = h.vrs > 0.05 && h.lever > 0.45 && (twin ? Math.abs(c.right) > 0.35 : c.right > 0.35 && (c.assist !== false || c.yaw < -0.1));
  h.vrs = clamp(h.vrs + (h.escaping ? -0.9 : inside ? T.vrsBuild : -T.vrsClear) * dt, 0, 1);

  const loss = h.vrs * (0.25 + 0.6 * h.lever);
  h.thrust = Math.max(0, raw * h.rpm ** 2 * (1 - loss) - damping * h.rpm);

  // Fuselage drag, plus side force that makes banked turns carve instead of skid.
  const drag = T.linearDrag + 0.5 * T.airDensity * plate * flat;
  const side = (ax * cy - az * sy) * 0.55 * mass * cruise;
  // The tail rotor that stops the spin also pushes the whole machine to the right.
  const drift = (T.translatingDrift * clamp(h.tail / Math.max(0.3, T.torqueYaw), -0.5, 1.5) * light * (1 - cruise) + (h.escaping && !twin ? 2.5 : 0)) * mass;
  const fx = h.thrust * ux - drag * ax - (side - drift) * cy + pull.x;
  const fz = h.thrust * uz - drag * az + (side - drift) * sy + pull.z;
  const fy = h.thrust * by - T.gravity * mass - 40 * ay + pull.y;
  h.vx += fx / mass * dt; h.vy += fy / mass * dt; h.vz += fz / mass * dt;
  h.x += h.vx * dt; h.y += h.vy * dt; h.z += h.vz * dt;
  h.fuel = Math.max(0, h.fuel - Math.min(needed, h.powerLimit) * TUNE.fuelPerJoule * dt);
}
