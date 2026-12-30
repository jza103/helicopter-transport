// Coast guard rescues at sea: a capsized sailboat, a yacht turned over in seas too rough to land on, a life raft at night
// in a swell, and a flight home that is too weak to hover. People come aboard over the floats, or up the winch where `winch` is set. Works on a Game through `g.field`;
// there is no rendering here.
import { TUNE as T } from './tuning.js';
import { downwash } from './aircraft.js';
import { PONTOON, SLIP } from './city.js';
import { offSwell, onFloats, surfaceAt, swellFrom, swellOf, towards } from './floats.js';
import { lamp } from './field.js';
import { discomfort, stowed } from './missions.js';
import { WATER } from './world.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const pace = h => Math.hypot(h.vx, h.vz);
const PERSON = 85, BASKET = 5, STRAPPED = 4, SEEN = 2, HANDOVER = 3; // kg, m to the basket, s to climb into it, s of light, s on land
/** m from the middle of the helicopter where someone can still reach the floats. A raft is wide, so it can lie further off. */
export const REACH = { swimmer: 9, raft: 7 };
const SWIM = { from: 16, to: 5, pace: 0.8 }; // m: swimmers make for a helicopter that waits on its floats, and stop short
const DISC = 1.3; // m of air a swimmer needs under the rotor
export const SAILBOAT = { x: 470, z: 330 };
/** A yacht that turned over further out, in waves that nobody can land in. */
export const ROUGH = { x: 600, z: 40 };
/** Where the raft was when it called for help, and how far it can have drifted. */
export const MAYDAY = { x: 780, z: 340, r: 190 };
export const SUNK = { x: 900, z: 380 };
const FLARES = 5, BURNS = 9; // s

const inSea = f => f.groups.reduce((n, o) => n + o.n, 0);
const nearest = (g, f) => f.groups.filter(o => o.n).sort((a, b) => far(a, g.heli) - far(b, g.heli))[0] ?? null;
/** Lying beside the pontoon, or resting on it. */
const berthed = g => g.heli.grounded && g.heli.y < PONTOON.top + 0.3 && g.heli.x < PONTOON.x + 17 && Math.abs(g.heli.z - PONTOON.z) < PONTOON.d / 2 + 6;

/** Whether the rotor has come down to somebody in the water: leaning towards them dips the disc that way. */
function struck(g, o) {
  const h = g.heli, dx = o.x - h.x, dz = o.z - h.z, s = Math.sin(h.yaw), c = Math.cos(h.yaw), right = dx * c - dz * s, ahead = -dx * s - dz * c, R = g.spec.rotorRadius;
  const d = Math.hypot(right, ahead); if (d > R + 0.3 || d < 1) return false;
  return h.y + g.spec.rotorHeight + right * Math.sin(h.roll) + ahead * Math.sin(h.pitch) - surfaceAt(g, o.x, o.z).y < DISC;
}
/** Everyone in the water moves with it, and away from a helicopter that hovers low over them. */
function drift(g, f, dt) {
  const h = g.heli, s = swellOf(g), low = 13 * downwash(g.craft); f.blown = false;
  for (const o of f.groups) {
    if (!o.n) continue;
    if (s && f.phase !== 'board') { o.x += Math.sin(s.from) * 0.25 * dt; o.z += Math.cos(s.from) * 0.25 * dt; }
    const d = far(o, h) || 0.1, up = h.y - WATER, push = h.afloat || h.grounded || d > 1.3 * low ? 0 : clamp(1 - up / low, 0, 1);
    if (push > 0.1) { f.blown = true; o.x += (o.x - h.x) / d * push * 1.6 * dt; o.z += (o.z - h.z) / d * push * 1.6 * dt; }
    if (o.kind === 'swimmer' && h.afloat && pace(h) < 1.2 && h.lever < 0.45 && d > SWIM.to && d < SWIM.from) { o.x += (h.x - o.x) / d * SWIM.pace * dt; o.z += (h.z - o.z) / d * SWIM.pace * dt; }
    // The floats must not run anyone over.
    if (h.afloat && d < (o.kind === 'raft' ? 4.5 : 2.6)) {
      o.x += (o.x - h.x) / d * 2.5 * dt; o.z += (o.z - h.z) / d * 2.5 * dt;
      if (pace(h) > 1.8 && !(f.struck > g.time)) { f.struck = g.time + 4; f.left -= 12; g.emit('hurt', `You ran into ${o.kind === 'raft' ? 'the raft' : 'someone in the water'}. Taxi slower than walking pace.`); }
    }
  }
}
function boarded(g, f, o, by) {
  o.n--; o.held = 0; f.safe++; g.heli.cabin += PERSON;
  const left = inSea(f);
  if (left) g.emit('delivered', `${f.safe} of ${f.all} aboard${by}.`);
}
/** Over the floats: afloat, close and almost still, with the rotor idling. */
function overFloats(g, f, dt) {
  const h = g.heli, o = nearest(g, f);
  f.at = o && h.afloat && far(o, h) < REACH[o.kind] ? o : null;
  if (!o) return;
  const calm = f.at && pace(h) < 1.2 && h.lever < 0.45;
  o.held = clamp((o.held ?? 0) + (calm ? dt : -dt), 0, T.seaBoard);
  f.boarding = calm ? o.held / T.seaBoard : 0;
  if (o.held >= T.seaBoard) boarded(g, f, o, '');
}
/** Up the winch, one at a time. */
function upWinch(g, f, dt) {
  if (g.rig !== 'hoist') return;
  const b = g.hook, o = nearest({ heli: b }, f);
  if (g.aboard) {
    f.left -= 0.5 * discomfort(g) * dt;
    if (stowed(g)) { g.aboard = false; f.lifting.n++; boarded(g, f, f.lifting, ' by winch'); }
    return;
  }
  const down = o && b.onGround && !stowed(g) && far(b, o) < BASKET && Math.hypot(b.vx, b.vz) < 1.2;
  f.strapped = clamp((f.strapped ?? 0) + (down ? dt : -dt), 0, STRAPPED);
  if (f.strapped >= STRAPPED) { f.strapped = 0; g.aboard = true; f.lifting = o; o.n--; g.emit('attach', 'They are in the basket. Raise it, and ease forward so it does not spin.'); }
}

/** What all three share. `o` says what is different. */
const rescue = o => ({
  restart: true,
  dark: () => (o.night ? 1 : 0),
  start(g) {
    const groups = o.groups(), all = groups.reduce((n, p) => n + p.n, 0);
    return { phase: o.search ? 'search' : 'board', groups, all, safe: 0, left: 100, begun: false, held: 0, struck: 0, boarding: 0, hot: o.search ? groups : [], hold: null, seen: 0, flares: FLARES, flare: null };
  },
  step(g, f, dt) {
    const h = g.heli;
    if (!h.grounded) f.begun = true;
    if (f.phase === 'safe') return;
    const bump = Math.max(0, (g.touchdown ?? 0) - 1.4) * (f.safe ? 8 : 0); g.touchdown = 0;
    if (f.begun) f.left -= T.seaChill * (0.2 + 0.8 * inSea(f) / f.all) * (f.blown ? 1.8 : 1) * dt;
    if (f.safe) f.left -= ((h.afloat || !stowed(g) ? 0 : discomfort(g)) + (g.tuck > 0.3 ? 6 * g.tuck : 0)) * dt + bump;
    if (f.phase !== 'home') drift(g, f, dt);
    if (f.phase !== 'home' && g.options.damage && f.groups.some(p => p.n && struck(g, p))) { g.emit('job-failed', 'The rotor came down to the people in the water. A lifeboat took over. Go again, and do not lean towards them.'); return g.placeAtPad('base'); }
    if (o.search) o.search(g, f, dt);
    if (f.phase === 'board' || f.phase === 'lift') {
      if (o.winch) upWinch(g, f, dt); else overFloats(g, f, dt);
      if (!inSea(f) && !g.aboard) { f.phase = 'home'; f.hold = null; f.at = null; if (o.salted) h.salt = T.saltLoss; g.emit('attach', o.aboard); }
    } else if (f.phase === 'home') {
      const down = (g.pad?.id === 'base' && h.lever < 0.25) || (berthed(g) && pace(h) < 0.8 && h.lever < 0.4);
      f.held = clamp(f.held + (down ? dt : -dt), 0, HANDOVER);
      if (f.held >= HANDOVER) { h.cabin = 0; h.salt = 0; f.phase = 'safe'; }
    }
    if (f.left <= 0) { g.emit('job-failed', o.failed); g.placeAtPad('base'); }
  },
  zone: (g, f) => (f.phase !== 'home' ? null : o.salted ? SLIP : { ...g.home, r: 9 }),
  done: (g, f) => f.phase === 'safe',
  care: (g, f) => clamp(f.left, 0, 100),
  result: (g, f) => `${o.name} at ${Math.round(clamp(f.left, 0, 100))}%.`,
  target(g, f) {
    if (f.phase === 'search') return far(g.heli, MAYDAY) > MAYDAY.r + 40 ? { x: MAYDAY.x, y: 8, z: MAYDAY.z, label: 'Last known position' } : null;
    if (f.phase === 'home') return !o.salted ? { ...g.home, label: 'Land at the heliport' } : g.heli.afloat && g.heli.x < SLIP.x + 80 ? { x: PONTOON.x + 10, y: WATER + 1.5, z: PONTOON.z, label: 'Taxi to the pontoon' } : { x: SLIP.x, y: WATER + 2, z: SLIP.z, label: 'Slide onto the water here' };
    const p = g.aboard ? null : nearest(g, f);
    return p && { x: p.x, y: WATER + 2, z: p.z, label: p.kind === 'raft' ? `Life raft, ${p.n} aboard` : 'Someone in the water' };
  },
  brief(g, f) {
    const h = g.heli;
    if (f.phase === 'search') return o.searchBrief(g, f);
    if (f.phase === 'home') return o.homeBrief(g, f);
    if (g.aboard) return g.spin > 1.5 ? 'The basket is spinning. Ease into forward flight, or lower it.' : 'Raise the basket, and fly forward at about 30 km/h so it does not spin.';
    if (f.strapped > 0) return 'Hold it there. They are climbing into the basket.';
    const p = nearest(g, f), d = p ? far(p, h) : 0, raft = p?.kind === 'raft', them = raft ? 'the raft' : 'them';
    if (h.afloat) {
      if (f.at) return h.lever > 0.45 ? 'Lower the collective, so they can come close.' : pace(h) > 1.2 ? 'Stop here.' : 'Hold still. They are climbing onto the floats.';
      return d < 60 ? `Taxi ${raft ? 'until your floats are right beside the raft' : 'to them'}, ${Math.round(d)} m, slower than 9 km/h. About 40% collective, and a little cyclic.` : `Too far to taxi. Take off and land closer to ${them}.`;
    }
    if (g.rig === 'hoist' && !stowed(g)) return `Down to the water, within ${BASKET} m of ${them}.`;
    if (d > 150) return o.go;
    if (f.blown) return `Your downwash blows ${them} away. ${o.winch ? 'Stay 15 to 20 m up and use a long cable.' : 'Land 15 to 30 m off, then taxi over.'}`;
    if (!o.winch && d < 25 && h.afloat === false && h.agl < 6 && !raft) return 'Careful with the rotor near them. Do not lean towards them.';
    if (o.winch) return d > 12 ? 'Stop in a hover 15 to 20 m above them. Do not go near the water.' : 'Lower the basket beside them.';
    if (!onFloats(g)) return 'You need floats for this. The Mule can wear them.';
    if (h.agl > 25 || pace(h) > 8) return `Land on the water 15 to 30 m from ${them}.`;
    if (swellOf(g)?.high > 0.9 && offSwell(g) > 55) return `The swell comes from the ${swellFrom(g)}. Turn the nose 30 to 45° off that, never broadside.`;
    return pace(h) > 2.5 ? 'Slow down before the floats touch.' : 'Settle straight down, softly.';
  },
  gauge: (g, f) => (f.begun ? { name: o.name, whole: true, text: `${Math.round(clamp(f.left, 0, 100))}%`, bad: f.left < 45, extra: f.phase === 'search' ? ['Flares left', `${f.flares}`] : ['Aboard', `${f.safe} of ${f.all}`] } : null),
});
const padBrief = (g, f) => (f.held > 0 ? 'Collective down. The ambulance crews are coming.' : g.heli.afloat ? 'Everyone is aboard. Raise the collective smoothly and lift straight off the water.' : 'Everyone is aboard. Fly smoothly back to the heliport and land.');

export const capsized = rescue({
  name: 'Warmth',
  groups: () => [[-17, 9], [15, 18], [9, -21]].map(([x, z]) => ({ kind: 'swimmer', n: 1, x: SAILBOAT.x + x, z: SAILBOAT.z + z })),
  go: 'A sailboat has turned over east of the harbor, and three people are in the water.',
  aboard: 'All three are aboard, wet and cold. Take them to the heliport.',
  failed: 'They were too cold to wait any longer, so a lifeboat took them in. Go again.', homeBrief: padBrief,
});

export const roughsea = rescue({
  name: 'Warmth', winch: true,
  groups: () => [[-13, 8], [12, 15], [8, -17]].map(([x, z]) => ({ kind: 'swimmer', n: 1, x: ROUGH.x + x, z: ROUGH.z + z })),
  go: 'A yacht has turned over far out, and the waves are over two meters high. No floats can land in that, so you bring the winch.',
  aboard: 'All three are out of the waves. Take them to the heliport.',
  failed: 'They were too cold to wait any longer, so a lifeboat took them in. Go again.', homeBrief: padBrief,
});

const raftSearch = {
  lamp: true, searching: f => f.phase === 'search',
  label: () => 'Ask for flare', ready: (g, f) => f.flares > 0 && !f.flare,
  button(g) {
    const f = g.field, raft = f.groups[0];
    if (f.flare) return g.emit('miss', 'A flare is still burning.');
    if (!f.flares) return g.emit('miss', 'They have no flares left. Search down the wind from the last known position.');
    f.flares--; f.flare = { x: raft.x, z: raft.z, t: 0 };
    g.emit('hint', `Red flare to the ${towards(g.heli, raft)} of you!`);
  },
};
export const liferaft = {
  ...rescue({
    name: 'Warmth', night: true,
    groups: () => { const a = Math.random() * 6.283, r = 60 + Math.random() * 110; return [{ kind: 'raft', n: 4, x: MAYDAY.x + Math.sin(a) * r, z: MAYDAY.z + Math.cos(a) * r }]; },
    search(g, f, dt) {
      const raft = f.groups[0], h = g.heli;
      if (f.flare && (f.flare.t += dt) > BURNS) f.flare = null;
      if (f.phase !== 'search') return;
      const l = (f.lamp = lamp(g)); f.on = l.power > 0 && !h.grounded && far(raft, l) < l.r + 2.5;
      f.seen = clamp(f.seen + (f.on ? dt : -dt), 0, SEEN);
      if (f.seen >= SEEN || (h.afloat && far(h, raft) < 15)) { f.phase = 'lift'; f.on = false; f.flare = null; f.hold = raft; g.emit('delivered', `There is the raft! The crew keeps the light on it. The waves come from the ${swellFrom(g)}. Land beside it, and bring your floats right up to it.`); }
    },
    searchBrief(g, f) {
      if (far(g.heli, MAYDAY) > MAYDAY.r + 40) return 'A yacht went down in the night, and four people are in a life raft. Fly to where they last called from.';
      if (f.flare) return `A red flare is burning to the ${towards(g.heli, f.flare)}. Fly there, and sweep the light over the water.`;
      if (!(f.lamp?.power > 0)) return 'Too far away for the light. Fly lower.';
      return f.seen > 0.2 ? 'Something orange down there. Hold the light still.' : f.flares ? 'Sweep the sea with the light. The button asks the raft for a flare, and they have only a few.' : 'No flares left. Look for the blinking light on the raft.';
    },
    go: 'The raft is drifting with the swell. Land near it and bring your floats right beside it.',
    aboard: 'All four are aboard. Take them to the heliport.',
    failed: 'They were too cold to wait any longer, so a ship took them in. Go again.', homeBrief: padBrief,
  }), ...raftSearch,
};

export const saltspray = rescue({
  name: 'Crew', salted: true,
  groups: () => [{ kind: 'raft', n: 6, ...SUNK }],
  go: 'A fishing boat has sunk far out, with six people in one raft. Your winch is in the workshop, so land beside them.',
  aboard: 'All six are aboard, but the engine has swallowed salt spray and is weak. You cannot hover, so take off along the water like a seaplane.',
  failed: 'It was too much for them, so a lifeboat took them in. Go again.',
  homeBrief(g, f) {
    const h = g.heli, v = pace(h), d = far(h, SLIP);
    if (f.held > 0) return 'Stay there. Helping hands are on the pontoon.';
    if (berthed(g)) return pace(h) < 0.8 ? 'Collective all the way down, so they can tie her up.' : 'Stop here, beside the pontoon.';
    if (h.afloat && h.x < SLIP.x + 80) return v > T.floatFast ? 'Hold the nose a little up and the power on until you are slower than 9 km/h.' : h.x < PONTOON.x + 45 || v < 3 ? 'Now lower the power, and taxi gently to the pontoon.' : 'Good. Let her settle.';
    if (h.afloat) return v < 4 ? 'Raise the collective until just before the rotor slows, and ease the nose forward a little.' : 'Light on the floats. Hold the power, and let the speed lift you off at about 40 km/h.';
    if (d > 260) return h.airspeed < 14 ? 'Stay low and gain speed first. The faster you go, up to about 80 km/h, the less power it takes to fly.' : 'Keep up the speed. Below about 50 km/h the engine cannot hold you up.';
    return h.agl > 12 ? 'Come down in a long, shallow slope towards the ring. Do not try to hover.' : 'Nose a little up, power on, and let the floats skim the water.';
  },
});
/** For drawing: how high the water is where someone floats. */
export const bobbing = (g, p) => surfaceAt(g, p.x, p.z);
