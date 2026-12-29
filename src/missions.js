// Fire and rescue: what hangs under the helicopter, and what it does.
// Each function works on a Game; there is no rendering in here.
import { TUNE as T } from './tuning.js';
import { AIRCRAFT, downwash } from './aircraft.js';
import { massOf } from './flight.js';
import { mind } from './comfort.js';
import { fieldOf } from './field.js';
import { walls } from './maps.js';
import { treesNear } from './world.js';
import { groundHeight, riverX, WATER, FIRE, HIKER, AMBULANCE, LODGE, LAWN } from './terrain.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export const RIGS = {
  saw: { name: 'tree saw', after: 'rooftop', mass: 380, top: 0, area: 1 },
  none: { name: 'nothing', mass: 0, top: 0, area: 0 },
  hook: { name: 'cargo hook' },
  bucket: { name: 'water bucket', after: 'fuel', mass: 60, top: 0.9, area: 1.4 },
  hoist: { name: 'rescue basket', after: 'survey', mass: 45, top: 0.7, area: 0.9 },
  // For helicopters without a winch: the patient flies below, on a fixed rope.
  rope: { name: 'rescue rope', after: 'survey', mass: 45, top: 0.7, area: 0.9 },
};
export const PATIENT = 160; // kg, the hiker and a paramedic
const WINCH = { stowed: 1.4, door: 3, longest: 26, loading: 4 };
const HANDOVER = 4; // s
const BUCKET = 1.3; // m, how deep a full bucket sits in the water

/** The fires of the current job, and whether it is about fire at all. */
export const fires = g => g.field?.fires ?? g.fires;
export const ablaze = g => g.current?.kind === 'fire' || !!g.field?.fires;

export const newFires = () => [[0, 0], [16, -9], [-15, 7], [5, 18], [21, 13], [-6, -19]].map(([x, z]) => ({
  x: FIRE.x + x, z: FIRE.z + z, y: groundHeight(FIRE.x + x, FIRE.z + z), heat: 100,
}));

export const rigsFor = g => Object.keys(RIGS).filter(k => (!RIGS[k].after || g.openAll || g.did(RIGS[k].after)) && (k !== 'hoist' || AIRCRAFT[g.craft].hoist) && (k !== 'saw' || !['small', 'tandem'].includes(g.craft)));
/** What the current job needs on this helicopter. A rope does the work of a winch. */
export const rigFor = g => { const r = fieldOf(g)?.wants?.(g) ?? g.current?.rig ?? (needsNoLine(g) ? 'none' : 'hook'); return r === 'hoist' && !AIRCRAFT[g.craft].hoist ? 'rope' : r; };
/** Passenger flights, night jobs and the orchard are flown with nothing underneath. */
export const needsNoLine = g => g.current?.kind === 'tour' || (!!fieldOf(g) && !g.current.rig);
/** On a rope the patient flies only to the nearest place to land. Then it is the lawn, the pad beside it, and in the cabin the ambulance. */
export const patientGoes = g => (g.rig === 'rope' ? LAWN : AMBULANCE);
export const suits = g => (!!fieldOf(g) && !g.current.rig) || g.rig === rigFor(g) || (g.rig === 'rope' && g.current?.rig === 'hoist') || inCabin(g);
const inCabin = g => g.rig === 'none' && g.aboard && g.current?.kind === 'rescue';
export const stowed = g => g.rig === 'none' || g.rig === 'hoist' && g.winch <= WINCH.stowed + 0.05;

export function resetRig(g) {
  g.water = 0; g.open = false; g.winch = WINCH.stowed; g.winchDir = 0;
  g.spin = 0; g.angle = 0; g.boarding = 0; g.loading = 0; g.handed = 0; g.resting = false; g.stalled = false; g.aboard = false; g.comfort = 100; g.splash = []; g.drop = null;
}
export function fit(g, rig) {
  const h = g.heli;
  g.rig = rig; g.carry = null; resetRig(g);
  const out = rig === 'hoist' || rig === 'none' ? 0 : 3, y = groundHeight(h.x + out, h.z - 1), hang = h.y + 0.3 - rigLine(g);
  // In the air, when a job is taken there, it hangs still below instead of being pulled up off the ground.
  if (!h.grounded && hang > y) Object.assign(g.hook, { x: h.x, z: h.z, y: hang, vx: h.vx, vy: h.vy, vz: h.vz, onGround: false });
  else Object.assign(g.hook, { x: h.x + out, z: h.z - (out ? 1 : 0), y, vx: 0, vy: 0, vz: 0 });
  laySaw(g);
  g.emit('attach', rig === 'saw' ? 'Fitted the tree saw. It lies on the ground in front of you. Climb slowly and ease forward over it.' : rig === 'none' ? 'Line taken off. Jobs that need it bring it back.' : `Fitted the ${RIGS[rig].name}`);
}

/** The crew lays the saw out at full length ahead, a little to the right, so the pilot can watch it lift off from the seat and from behind the helicopter. If something stands there, as near to that as there is room. */
export function laySaw(g) {
  if (g.rig !== 'saw') return;
  const h = g.heli, floor = h.y + 0.3, at = (turn, d) => ({ x: h.x - Math.sin(h.yaw + turn) * d, z: h.z - Math.cos(h.yaw + turn) * d });
  const free = turn => {
    for (let d = 3; d <= T.sawPole; d += 1.5) {
      const { x, z } = at(turn, d), y = groundHeight(x, z, floor);
      if (y < WATER || y > floor + 0.3 || y < floor - 3) return false;
      if (!walls(g, x, z, y, 1, 1).next().done || g.place.obstacles.some(o => Math.hypot(o.x - x, o.z - z) < o.r + 1)) return false;
      for (const [a, b] of treesNear(x, z)) if (Math.hypot(a - x, b - z) < 2.5) return false;
    }
    return true;
  };
  const turn = [-0.35, 0.35, 0, 0.6, -0.6, 0.9, -0.9, 1.2, -1.2, 1.6, -1.6, 2.2, -2.2, Math.PI].find(free) ?? -0.35;
  let p = at(turn, T.sawPole), y = groundHeight(p.x, p.z, floor);
  p = at(turn, Math.sqrt(Math.max(1, T.sawPole ** 2 - (floor - y) ** 2))); y = groundHeight(p.x, p.z, floor);
  Object.assign(g.hook, { ...p, y, vx: 0, vy: 0, vz: 0, onGround: true });
}
/** The pole cannot fold, so as the helicopter comes down the end on the ground slides out from under it, ahead if it can. */
export function slidePole(g, dt) {
  const b = g.hook, h = g.heli;
  if (g.rig !== 'saw') return;
  // The crew steadies the saw as it lifts off, so a straight climb swings it, but not wildly.
  g.steadied = b.onGround ? 5 : Math.max(0, (g.steadied ?? 0) - dt);
  if (!b.onGround) { const f = Math.exp(-T.sawSteady * dt * g.steadied / 5); b.vx = h.vx + (b.vx - h.vx) * f; b.vz = h.vz + (b.vz - h.vz) * f; return; }
  const dx = b.x - h.x, dz = b.z - h.z, far = Math.hypot(dx, dz), up = h.y + 0.3 - b.y, want = Math.sqrt(Math.max(0, T.sawPole ** 2 - up * up));
  if (far > want - 0.05) return;
  const ax = dx - Math.sin(h.yaw) * 1.5, az = dz - Math.cos(h.yaw) * 1.5, l = Math.hypot(ax, az) || 1, v = Math.min(12, (want - far) * 5);
  b.vx = ax / l * v; b.vz = az / l * v;
}

/** The body on the end of the line for these rigs. */
export const rigLoad = g => ({ ...RIGS[g.rig], mass: RIGS[g.rig].mass + (g.rig === 'bucket' ? g.water : g.aboard ? PATIENT : 0) });
export const rigLine = g => (g.rig === 'none' ? 0 : g.rig === 'hoist' ? g.winch : g.rig === 'rope' ? T.rescueRope : g.rig === 'saw' ? T.sawPole : g.current?.logs ? T.logLine : g.current?.line ?? T.lineLength);
// The bucket floats just under the surface, and the basket on it, instead of sinking to the bed.
export const rigFloor = (g, ground) => (ground < WATER && g.rig !== 'saw' ? Math.max(ground, WATER - (g.rig === 'bucket' ? BUCKET : 0.25)) : ground);

export function rigButton(g) {
  if (g.rig === 'bucket') { if (g.water < 5) return g.emit('miss', 'The bucket is empty. Dip it in the river.'); g.open = !g.open; if (g.open) g.emit('release', ''); return; }
  if (!rigLabel(g)) return;
  g.winchDir = stowed(g) ? 1 : g.winchDir === 0 ? -1 : -g.winchDir;
}
/** Someone is safe in the cabin, so the basket stays in. The harbor pilot is the one who starts there and goes down. */
const safeInside = g => g.aboard && stowed(g) && g.current?.kind !== 'ship';
export const rigLabel = g => (g.rig === 'rope' || g.rig === 'none' || g.rig === 'saw' || safeInside(g) ? '' : g.rig === 'bucket' ? (g.open ? 'Close bucket' : 'Drop water') : stowed(g) || g.winchDir < 0 ? 'Lower basket' : 'Raise basket');

export function stepRig(g, dt) {
  if (g.rig === 'bucket') stepBucket(g, dt);
  if (g.rig === 'hoist') stepHoist(g, dt);
  if (g.rig === 'rope' || g.rig === 'hoist') stepPatient(g, dt);
  if (g.current?.kind === 'fire') burn(g, dt);
}

function stepBucket(g, dt) {
  const b = g.hook;
  // Some jobs have a tank to dip into as well.
  const tank = fieldOf(g)?.source?.(g, g.field, b);
  // It fills as far as it is under: half under, and it never gets more than half full.
  const deep = tank ? 1 : groundHeight(b.x, b.z) < WATER ? clamp((WATER - b.y) / BUCKET, 0, 1) : 0;
  g.dipped = deep > 0.1; g.under = deep;
  if (g.dipped) {
    if (!g.open) { const kg = clamp(g.spec.bucketSize * deep - g.water, 0, Math.min(g.spec.fillRate * deep * dt, tank ? tank.water : Infinity)); g.water += kg; if (tank) tank.water -= kg; }
    const f = Math.exp(-T.bucketDrag * deep * dt); b.vx *= f; b.vz *= f;
  }
  // Water that is still falling lands a moment later, where the drop was aimed.
  while (g.splash.length && g.splash[0].at <= g.time) land(g, g.splash.shift());
  if (g.open) {
    const kg = Math.min(g.water, 380 * dt);
    g.water -= kg;
    if (g.water <= 0) g.open = false;
    g.drop ??= { kg: 0, heat: 0, miss: Infinity };
    g.drop.kg += kg;
    const a = aim(g);
    g.splash.push({ ...a, kg, at: g.time + a.fall });
  } else if (g.drop && !g.splash.length) report(g);
}

/** Where water let go right now would land, and how wide it spreads. */
export function aim(g) {
  const b = g.hook, high = Math.max(0, b.y - groundHeight(b.x, b.z)), fall = Math.sqrt(2 * high / T.gravity);
  const x = b.x + b.vx * fall * 0.7, z = b.z + b.vz * fall * 0.7, r = 10 + high * 0.15;
  return { x, z, r, fall, kept: 1 / (1 + high / 90) };
}
const reaches = (f, a) => clamp(1.25 - Math.hypot(f.x - a.x, f.z - a.z) / (a.r + 4), 0, 1);
/** True when the aim is good enough to be worth dropping. */
export const onTarget = (g, a = aim(g)) => fires(g).some(f => f.heat > 0 && reaches(f, a) > 0.45);
export const fireLeft = g => fires(g).reduce((n, f) => n + f.heat, 0) / fires(g).length;

function land(g, s) {
  if (!ablaze(g)) return;
  // Over a wildfire, a smaller load mostly turns to steam on the way down.
  const wild = g.current.kind === 'wildfire', tough = wild ? (g.spec.bucketSize < T.wildLoad ? 0.35 : 1) / T.wildDeep : 1 / (fieldOf(g)?.tough ?? 1);
  for (const f of fires(g)) {
    if (f.heat <= 0) continue;
    g.drop && (g.drop.miss = Math.min(g.drop.miss, Math.hypot(f.x - s.x, f.z - s.z)));
    const out = Math.min(f.heat, s.kg * s.kept * reaches(f, s) * T.waterPower * tough);
    if (!out) continue;
    f.heat -= out; f.steam = 1.2;
    if (g.drop) g.drop.heat += out;
    if (f.heat < 0.5) { f.heat = 0; const left = fires(g).filter(f => f.heat > 0).length; if (left && !wild) g.emit('doused', `Flames out here. ${left} ${left > 1 ? 'spots' : 'spot'} left.`); }
  }
}
function report(g) {
  const { kg, heat, miss } = g.drop;
  g.drop = null;
  if (!ablaze(g) || kg < 30) return;
  if (heat < 3) g.run.missed++;
  if (heat < 3) return g.emit('missed', `Missed. The water landed ${Math.round(miss)} m from the nearest flames.`);
  if (g.current.kind === 'wildfire') return g.emit('doused', `${heat > kg * T.waterPower * 0.45 / T.wildDeep ? 'A good line of water' : 'Some of it hit'}. ${fires(g).filter(f => f.heat > 0).length} fires still burn.`);
  g.emit('doused', `${heat > kg * T.waterPower * 0.45 / (fieldOf(g)?.tough ?? 1) ? 'Direct hit' : 'Partial hit'}. Fire down to ${Math.ceil(fireLeft(g))}%.`);
}

/** Meters above the flames where the rotor wash of this helicopter starts to fan them. */
export const fansBelow = g => 24 * downwash(g.craft);
function burn(g, dt) {
  const h = g.heli;
  if (g.fanning) g.run.fanned += dt;
  g.fanning = false;
  for (const f of g.fires) {
    f.steam = Math.max(0, (f.steam ?? 0) - dt);
    if (f.heat <= 0) continue;
    // Rotor wash fans the flames when you come in low.
    const fanned = h.y - f.y < fansBelow(g) && Math.hypot(h.x - f.x, h.z - f.z) < 14 * downwash(g.craft) ? 2 : 0;
    if (fanned) g.fanning = true;
    f.heat = Math.min(100, f.heat + (T.fireGrowth + fanned) * dt);
  }
}

function stepHoist(g, dt) {
  const h = g.heli, b = g.hook;
  const swing = lean(g);
  g.stalled = false;
  if (g.winchDir) {
    // The crew only winds a patient up while the basket hangs quietly, and it stops
    // at the door until they have hold of it.
    const calm = g.winchDir > 0 || !g.aboard ? 1 : clamp((3.2 - g.spin) / 1.6, 0, 1), top = g.aboard && g.winchDir < 0 ? WINCH.door : WINCH.stowed;
    g.stalled = calm < 0.05;
    g.winch = clamp(g.winch + g.winchDir * T.winchSpeed * (g.aboard ? 1 : 1.5) * calm * dt, top, WINCH.longest);
    const hang = Math.hypot(h.x - b.x, h.y - b.y, h.z - b.z), steady = g.spin < 1.3 && swing < 0.35;
    if (top === WINCH.door && g.winch === top) {
      g.loading = clamp(g.loading + (steady ? dt : -dt) / WINCH.loading, 0, 1);
      if (g.loading >= 1) g.winch = WINCH.stowed;
    } else g.loading = 0;
    if (g.winch === WINCH.longest || g.winch === WINCH.stowed || (g.winchDir > 0 && b.onGround && g.winch > hang + 2)) {
      if (g.winch === WINCH.stowed) g.emit('secured', g.aboard ? 'Patient secured in the cabin' : '');
      g.winchDir = 0; g.loading = 0;
    }
  }
  const inside = stowed(g), hanging = !inside && !b.onGround;
  // Rotor wash turns the basket: strongest close under the rotor, gone in forward flight.
  const close = clamp((17 - g.winch) / 13, 0, 1), moving = smooth(4, 10, h.airspeed);
  if (hanging) {
    g.spin += (T.basketSpin * downwash(g.craft) * close * (1 - moving) - g.spin * (0.1 + 0.9 * moving + 0.35 * (1 - close))) * dt;
    g.spin = clamp(g.spin, 0, 11);
  } else g.spin *= Math.exp(-5 * dt);
  g.angle += g.spin * dt;
}

// How far the line leans, as a share of its length. 0.3 is about 17 degrees.
const lean = g => Math.hypot(g.hook.x - g.heli.x, g.hook.z - g.heli.z) / Math.max(4, rigLine(g));

/** What someone in the basket or the cabin puts up with, in points a second. */
export function discomfort(g) {
  const h = g.heli, swing = !stowed(g) && !g.hook.onGround ? lean(g) : 0;
  const bounce = h.grounded ? 0 : Math.abs(h.thrust / (T.gravity * (massOf(h) + g.slungMass)) - 1.03), tilt = h.grounded ? 0 : Math.max(Math.abs(h.pitch), Math.abs(h.roll));
  return T.discomfort * mind(g, [
    { name: 'Spinning', tip: 'Fly forward at 30 km/h', now: g.spin, limit: 0.8, cost: Math.max(0, g.spin - 0.8) * 2 },
    { name: 'Swinging', tip: 'Slow down and stay above it', now: swing, limit: 0.4, cost: Math.max(0, swing - 0.4) * 25 },
    { name: 'Bouncing', tip: 'Move the collective gently', now: bounce, limit: 0.25, cost: Math.max(0, bounce - 0.25) * 20 },
    { name: 'Lean', tip: 'Lean less', now: tilt, limit: 0.42, cost: Math.max(0, tilt - 0.42) * 20 },
  ]);
}

function stepPatient(g, dt) {
  const b = g.hook, inside = stowed(g);
  if (g.current?.kind !== 'rescue') return;
  if (g.resting) {
    const h = g.heli; g.loading = clamp(g.loading + (h.grounded && h.lever < 0.25 && Math.hypot(h.x - LODGE.x, h.z - LODGE.z) < 9 ? dt : -dt) / WINCH.loading, 0, 1);
    if (g.loading < 1) return;
    const { comfort } = g; fit(g, 'none'); g.events.pop();
    Object.assign(g, { aboard: true, comfort }); h.cabin = PATIENT;
    return g.emit('secured', 'The rope is off, and the patient is in the cabin with the medic. Fly them to the ambulance at base.');
  }
  if (!g.aboard) {
    const ready = b.onGround && !inside && Math.hypot(b.x - HIKER.x, b.z - HIKER.z) < 4 && Math.hypot(b.vx, b.vz) < 1;
    g.boarding = clamp(g.boarding + (ready ? dt : -dt), 0, 4);
    if (g.boarding >= 4) { g.aboard = true; g.comfort = 100; g.emit('attach', g.rig === 'rope' ? 'Patient strapped in, with a medic. Lift them gently.' : 'Patient strapped in, with a medic. Raise the basket gently.'); }
    return;
  }
  // Comfort: spinning is worst, then swinging about, then rough flying.
  // A hanging patient can also be set down, and helpers take over.
  const goal = patientGoes(g);
  g.handed = clamp(g.handed + (b.onGround && !inside && Math.hypot(b.x - goal.x, b.z - goal.z) < goal.r && Math.hypot(b.vx, b.vz) < 1 ? dt : -dt), 0, HANDOVER);
  if (goal === LAWN && g.handed >= HANDOVER) { Object.assign(g, { resting: true, aboard: false, loading: 0, handed: 0 }); return g.emit('delivered', 'They are safely down. Now land on the lodge pad, and the patient flies on in the cabin.'); }
  // At nothing left it is bronze at best, but the patient still needs that hospital.
  g.comfort = Math.max(0, g.comfort - discomfort(g) * dt);
}

/** The jobs for the Bison name the helicopter before the attachment. */
const needsBison = g => g.current.craft === 'tandem' && g.craft !== 'tandem';
export function rigTarget(g) {
  const j = g.current, base = g.home;
  const f = fieldOf(g);
  if (f && (suits(g) || needsBison(g))) return f.target(g, g.field);
  if (!rigsFor(g).includes(rigFor(g))) return { ...base, label: `Not with the ${AIRCRAFT[g.craft].name}. Land and take the Mule` };
  if (!suits(g)) return { ...base, label: `Land to fit the ${RIGS[rigFor(g)].name}` };
  if (j.kind === 'fire') {
    if (g.water < 60) return { x: riverX(FIRE.z), z: FIRE.z, y: WATER, label: 'Fill the bucket' };
    const f = g.fires.reduce((a, b) => (b.heat > a.heat ? b : a));
    return { x: f.x, z: f.z, y: f.y + 6, label: 'Drop water here' };
  }
  if (g.resting) return { ...LODGE, label: 'Land to take the patient aboard' };
  if (g.aboard) { const p = patientGoes(g); return { x: p.x, z: p.z, y: groundHeight(p.x, p.z), label: stowed(g) ? 'Land by the ambulance' : p === LAWN ? 'Set the patient down here' : 'Ambulance' }; }
  return { x: HIKER.x, z: HIKER.z, y: groundHeight(HIKER.x, HIKER.z) + 2, label: 'Hiker' };
}

export function rigBrief(g) {
  const j = g.current, f = fieldOf(g);
  if (f && (suits(g) || needsBison(g))) return f.brief(g, g.field);
  if (!rigsFor(g).includes(rigFor(g))) return 'Land on a pad with a fuel crew, open the Hangar and take the Mule.';
  if (!suits(g)) { const want = RIGS[rigFor(g)].name; return g.canRefit ? `Press the button on the right to fit the ${want}.` : `Land on a pad to swap to the ${want}.`; }
  if (j.kind === 'fire') {
    if (g.dipped) return g.water >= g.spec.bucketSize * 0.98 ? 'Full. Add collective slowly, it is heavy.' : g.under > 0.95 ? 'Filling fast. Lift out early for a lighter load.' : `The bucket is ${Math.round(g.under * 100)}% under, so it fills to ${Math.round(g.under * 100)}%. Lower it for more.`;
    if (g.fanning && !g.open) return 'Too low. Your rotor wash is fanning the flames, so climb.' + ` The ${AIRCRAFT[g.craft].name} has to stay ${Math.round(fansBelow(g))} m above them.`;
    if (g.open) return 'Be ready to lower the collective as the weight goes.';
    return g.water < 60 ? 'Lower the bucket into the river. The deeper it is, the more it takes, and you can keep moving.' : onTarget(g) ? 'On target. Drop now.' : 'Put the blue ring over the flames. It turns green when the water will hit.';
  }
  const rope = g.rig === 'rope';
  if (g.resting) return g.loading > 0 ? 'Collective down while they carry the patient over.' : 'Lay the rope down beside the pad and land. The patient flies on in the cabin.';
  if (!g.aboard) return g.boarding > 0 ? 'Hold it there while the medic straps the patient in.' : rope ? 'Hover high above the hiker and set the stretcher down beside them.' : 'Hover above the hiker and lower the basket beside them.';
  if (g.handed > 0) return `Hold it there while the ${rope ? 'people from the lodge take over' : 'ambulance crew takes over'}.`;
  if (stowed(g)) return 'Fly smoothly to base and land by the ambulance.';
  if (rope) return 'The patient flies below you. Start and stop slowly, and set them down in the ring on the lawn beside the lake lodge.';
  if (g.stalled) return 'Winch stopped because the basket is spinning. Fly forward at 30 km/h, or lower it.';
  if (g.loading > 0) return 'The crew is pulling the basket in at the door. Keep it steady.';
  if (g.winchDir < 0 && g.winch <= WINCH.door + 0.01) return 'The crew cannot reach a spinning basket. Fly forward at 30 km/h.';
  if (g.spin > 1.5) return 'The basket is spinning. Ease into forward flight, or lower it.';
  return 'Fly forward at about 30 km/h while you raise the basket, so it does not spin.';
}

export function rigDone(g) {
  const j = g.current;
  if (j.kind === 'fire') return g.fires.every(f => f.heat <= 0);
  if (!g.aboard) return false;
  const h = g.heli, parked = h.grounded && h.lever < 0.3 && (g.pad?.id === 'base' || g.pad?.id === 'hospital' || Math.hypot(h.x - AMBULANCE.x, h.z - AMBULANCE.z) < AMBULANCE.r + 2);
  return stowed(g) ? parked : g.handed >= HANDOVER;
}
