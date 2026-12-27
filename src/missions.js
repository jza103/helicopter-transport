// Fire and rescue: what hangs under the helicopter, and what it does.
// Each function works on a Game; there is no rendering in here.
import { TUNE as T } from './tuning.js';
import { AIRCRAFT } from './aircraft.js';
import { massOf } from './flight.js';
import { groundHeight, riverX, WATER, BASE, FIRE, HIKER } from './terrain.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export const RIGS = {
  hook: { name: 'cargo hook' },
  bucket: { name: 'water bucket', after: 'fuel', mass: 60, top: 0.9, area: 1.4 },
  hoist: { name: 'rescue basket', after: 'fire', mass: 45, top: 0.7, area: 0.9 },
};
export const PATIENT = 160; // kg, the hiker and a paramedic
const WINCH = { stowed: 1.4, longest: 26, speed: 2.4 };

export const newFires = () => [[0, 0], [16, -9], [-15, 7], [5, 18], [21, 13], [-6, -19]].map(([x, z]) => ({
  x: FIRE.x + x, z: FIRE.z + z, y: groundHeight(FIRE.x + x, FIRE.z + z), heat: 100,
}));

export const rigsFor = g => Object.keys(RIGS).filter(k => (!RIGS[k].after || g.did(RIGS[k].after)) && (k !== 'hoist' || AIRCRAFT[g.craft].hoist));
export const stowed = g => g.rig === 'hoist' && g.winch <= WINCH.stowed + 0.05;

export function resetRig(g) {
  g.water = 0; g.open = false; g.winch = WINCH.stowed; g.winchDir = 0;
  g.spin = 0; g.angle = 0; g.boarding = 0; g.aboard = false; g.comfort = 100; g.splash = [];
}
export function fit(g, rig) {
  const h = g.heli;
  g.rig = rig; g.carry = null; resetRig(g);
  const out = rig === 'hoist' ? 0 : 3;
  Object.assign(g.hook, { x: h.x + out, z: h.z - (out ? 1 : 0), y: groundHeight(h.x + out, h.z - 1), vx: 0, vy: 0, vz: 0 });
  g.emit('attach', `Fitted the ${RIGS[rig].name}`);
}

/** The body on the end of the line for these rigs. */
export const rigLoad = g => ({ ...RIGS[g.rig], mass: RIGS[g.rig].mass + (g.rig === 'bucket' ? g.water : g.aboard ? PATIENT : 0) });
export const rigLine = g => (g.rig === 'hoist' ? g.winch : T.lineLength);
// The bucket floats just under the surface instead of sinking to the river bed.
export const rigFloor = (g, ground) => (ground < WATER ? Math.max(ground, WATER - 1.3) : ground);

export function rigButton(g) {
  if (g.rig === 'bucket') { if (g.water < 5) return g.emit('miss', 'The bucket is empty. Dip it in the river.'); g.open = !g.open; if (g.open) g.emit('release', ''); return; }
  g.winchDir = stowed(g) ? 1 : g.winchDir === 0 ? -1 : -g.winchDir;
}
export const rigLabel = g => (g.rig === 'bucket' ? (g.open ? 'Close bucket' : 'Drop water') : stowed(g) || g.winchDir < 0 ? 'Lower basket' : 'Raise basket');

export function stepRig(g, dt) {
  if (g.rig === 'bucket') stepBucket(g, dt);
  if (g.rig === 'hoist') stepHoist(g, dt);
  if (g.current?.kind === 'fire') burn(g, dt);
}

function stepBucket(g, dt) {
  const b = g.hook;
  g.dipped = b.y < WATER - 0.15 && groundHeight(b.x, b.z) < WATER;
  if (g.dipped) {
    if (!g.open) g.water = Math.min(g.spec.bucketSize, g.water + g.spec.fillRate * dt);
    const f = Math.exp(-1.2 * dt); b.vx *= f; b.vz *= f;
  }
  if (!g.open) return;
  const kg = Math.min(g.water, 380 * dt);
  g.water -= kg;
  if (g.water <= 0) g.open = false;
  const high = Math.max(0, b.y - groundHeight(b.x, b.z)), fall = Math.sqrt(2 * high / T.gravity) * 0.7;
  const x = b.x + b.vx * fall, z = b.z + b.vz * fall, spread = 8 + high * 0.15, kept = 1 / (1 + high / 70);
  for (const f of g.fires) {
    if (f.heat <= 0) continue;
    const near = 1 - Math.hypot(f.x - x, f.z - z) / (spread + 5);
    if (near <= 0) continue;
    f.heat = Math.max(0, f.heat - kg * kept * near * T.waterPower);
    if (f.heat === 0) { const left = g.fires.filter(f => f.heat > 0).length; if (left) g.emit('delivered', `Spot fire out. ${left} left.`); }
  }
}

function burn(g, dt) {
  const h = g.heli;
  for (const f of g.fires) {
    if (f.heat <= 0) continue;
    // Rotor wash fans the flames when you come in low.
    const fanned = h.y - f.y < 26 && Math.hypot(h.x - f.x, h.z - f.z) < 14 ? 5 : 0;
    f.heat = Math.min(100, f.heat + (T.fireGrowth + fanned) * dt);
  }
}

function stepHoist(g, dt) {
  const h = g.heli, b = g.hook;
  if (g.winchDir) {
    g.winch = clamp(g.winch + g.winchDir * WINCH.speed * dt, WINCH.stowed, WINCH.longest);
    const hang = Math.hypot(h.x - b.x, h.y - b.y, h.z - b.z);
    if (g.winch === WINCH.longest || g.winch === WINCH.stowed || (g.winchDir > 0 && b.onGround && g.winch > hang + 2)) {
      if (g.winch === WINCH.stowed) g.emit('secured', g.aboard ? 'Patient secured in the cabin' : '');
      g.winchDir = 0;
    }
  }
  const inside = stowed(g), hanging = !inside && !b.onGround;
  // Rotor wash turns the basket: strongest close under the rotor, gone in forward flight.
  const close = clamp((17 - g.winch) / 13, 0, 1), moving = smooth(4, 10, h.airspeed);
  if (hanging) {
    g.spin += (T.basketSpin * close * (1 - moving) - g.spin * (0.1 + 0.9 * moving + 0.35 * (1 - close))) * dt;
    g.spin = clamp(g.spin, 0, 11);
  } else g.spin *= Math.exp(-5 * dt);
  g.angle += g.spin * dt;

  const job = g.current;
  if (job?.kind !== 'rescue') return;
  if (!g.aboard) {
    const ready = b.onGround && !inside && Math.hypot(b.x - HIKER.x, b.z - HIKER.z) < 4 && Math.hypot(b.vx, b.vz) < 1;
    g.boarding = clamp(g.boarding + (ready ? dt : -dt), 0, 4);
    if (g.boarding >= 4) { g.aboard = true; g.comfort = 100; g.emit('attach', 'Patient on board. Raise the basket gently.'); }
    return;
  }
  // Comfort: spinning is worst, then swinging about, then rough flying.
  const swing = hanging ? Math.hypot(b.x - h.x, b.z - h.z) / Math.max(4, g.winch) : 0; // 0.3 is about 17 degrees
  const rough = Math.max(0, Math.abs(h.thrust / (T.gravity * (massOf(h) + g.slungMass)) - 1.03) - 0.25) * 20 + Math.max(0, Math.max(Math.abs(h.pitch), Math.abs(h.roll)) - 0.42) * 20;
  g.comfort -= T.discomfort * (Math.max(0, g.spin - 0.8) * 6 + Math.max(0, swing - 0.4) * 25 + (h.grounded ? 0 : rough)) * dt;
  if (g.comfort <= 0) {
    resetRig(g);
    g.emit('job-failed', 'The patient could not take any more, so the ground team has them back at the pickup spot. Go again, gently.');
  }
}

export function rigTarget(g) {
  const j = g.current, base = { x: BASE.x, z: BASE.z, y: BASE.y };
  if (g.rig !== j.rig) return { ...base, label: `Land to fit the ${RIGS[j.rig].name}` };
  if (j.kind === 'fire') {
    if (g.water < 60) return { x: riverX(FIRE.z), z: FIRE.z, y: WATER, label: 'Fill the bucket' };
    const f = g.fires.reduce((a, b) => (b.heat > a.heat ? b : a));
    return { x: f.x, z: f.z, y: f.y + 6, label: 'Drop water' };
  }
  if (g.aboard) return { ...base, label: 'Land with the patient' };
  return { x: HIKER.x, z: HIKER.z, y: groundHeight(HIKER.x, HIKER.z) + 2, label: 'Hiker' };
}

export function rigBrief(g) {
  const j = g.current;
  if (j.rig === 'hoist' && !AIRCRAFT[g.craft].hoist) return 'This helicopter has no winch. Switch to the Mule at a pad.';
  if (g.rig !== j.rig) return g.canRefit ? `Press the button on the right to fit the ${RIGS[j.rig].name}.` : `Land on a pad to swap to the ${RIGS[j.rig].name}.`;
  if (j.kind === 'fire') {
    if (g.dipped) return g.water < g.spec.bucketSize ? 'Filling. Lift out early for a lighter load.' : 'Full. Add collective slowly, it is heavy.';
    if (g.open) return 'Be ready to lower the collective as the weight goes.';
    return g.water < 60 ? 'Lower the bucket into the river to fill it.' : 'Drop the water over the flames. Stay high, rotor wash fans them.';
  }
  if (!g.aboard) return g.boarding > 0 ? 'Hold it there while the patient is loaded.' : 'Hover above the hiker and lower the basket beside them.';
  if (stowed(g)) return 'Fly smoothly to base and land gently.';
  if (g.spin > 1.5) return 'The basket is spinning. Ease into forward flight, or lower it.';
  return 'Raise the basket. Moving forward keeps it from spinning.';
}

export function rigDone(g) {
  const j = g.current;
  if (j.kind === 'fire') return g.fires.every(f => f.heat <= 0);
  return g.aboard && stowed(g) && g.pad?.id === 'base' && g.heli.lever < 0.3;
}
