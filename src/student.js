// Flying as an instructor: a student sits beside the player, flies, and makes the mistakes that students make.
// Whoever touches a control has it, and the student gets it back a moment after it is let go. Works on a Game; no rendering here.
// Two lessons share the rules. In the first, one control at a time goes from the player to the student, so that a new player
// learns to fly by showing it. In the second the student flies whole circuits.
import { TUNE as T } from './tuning.js';
import { massOf, stickFor } from './flight.js';
import { BASE, groundHeight } from './terrain.js';
import { STUDENT, says } from './story.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const off = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)); // the short way round, in radians
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const pace = h => Math.hypot(h.vx, h.vz);
const bearing = (h, p) => Math.atan2(h.x - p.x, h.z - p.z);
const high = h => h.y - groundHeight(h.x, h.z);
const from = (x, z) => ({ x: BASE.x + x, z: BASE.z + z });
const pick = list => list[Math.floor(Math.random() * list.length)];
const ALL = ['lever', 'cyclic', 'yaw'];
const NAMES = { lever: 'Collective', cyclic: 'Cyclic', yaw: 'Pedals' };

/* ---- What goes wrong ----
 * `control` is where the mistake is, and where it is put right. `bend` turns what the student wants into the mistake, with k
 * growing from 0 to 1 in `grow` seconds. `wrong` says how bad it is: at 1 it is dangerous. `ok` is true once it is put right.
 * `hint` tells the player what to do, `tell` is what they say to the student. Words are not enough for the `quick` ones.
 */
const SIDES = { left: [-1, 0], right: [1, 0], back: [0, 1] }, AGAINST = { left: 'right', right: 'left', back: 'forward' };
export const FAULTS = {
  climb: {
    control: 'lever', grow: 3, name: 'Shooting up', hint: () => 'Too much collective. Lower it until the climb stops.', tell: 'A little less collective.',
    begin: (g, q) => { q.y = g.heli.y; }, bend: (g, q, w) => { w.climb = 4 * q.k; }, wrong: (g, q) => (g.heli.y - q.y) / 22, ok: g => g.heli.vy < 0.6,
  },
  sink: {
    control: 'lever', grow: 2, name: 'Sinking', hint: () => 'Too little collective. Raise it until the sinking stops.', tell: 'A little more collective.',
    begin: (g, q) => { q.y = high(g.heli); }, bend: (g, q, w) => { w.climb = -2 * q.k; }, wrong: (g, q) => (q.y - high(g.heli)) / Math.max(2, q.y - 2.5), ok: g => g.heli.vy > -0.4,
  },
  drift: {
    control: 'cyclic', grow: 4, name: 'Drifting', hint: (g, q) => `Drifting ${q.way === 'back' ? 'backwards' : q.way}. Lean ${AGAINST[q.way]} until it stops, then let go.`, tell: 'Watch the drift. A small lean against it.',
    begin: (g, q) => { q.way ??= pick(['right', 'back']); q.x = g.heli.x; q.z = g.heli.z; },
    bend: (g, q, w) => { const [r, b] = SIDES[q.way], s = Math.sin(g.heli.yaw), c = Math.cos(g.heli.yaw), v = 6.5 * q.k; w.vx = (r * c + b * s) * v; w.vz = (-r * s + b * c) * v; },
    wrong: (g, q) => Math.max(pace(g.heli) / 6.2, far(g.heli, q) / 30), ok: (g, q) => { const [r, b] = SIDES[q.way], s = Math.sin(g.heli.yaw), c = Math.cos(g.heli.yaw); return g.heli.vx * (r * c + b * s) + g.heli.vz * (-r * s + b * c) < 1 && pace(g.heli) < 4; },
  },
  spin: {
    control: 'yaw', grow: 3, name: 'Nose swinging', hint: (g, q) => `The nose swings ${q.way}. Push the ${AGAINST[q.way]} pedal until it stops.`, tell: 'Your feet. Keep the nose still.',
    begin: (g, q) => { q.way ??= pick(['left', 'right']); q.yaw = g.heli.yaw; }, bend: (g, q, w) => { w.turn = (q.way === 'left' ? 0.8 : -0.8) * q.k; },
    wrong: (g, q) => Math.abs(off(g.heli.yaw, q.yaw)) / 1.75, ok: (g, q) => g.heli.yawV * (q.way === 'left' ? 1 : -1) < 0.12,
  },
  nose: {
    control: 'cyclic', grow: 5, name: 'Nose too low', hint: () => 'The nose is far too low. Pull the cyclic back.', tell: 'Bring the nose up a little.',
    begin() {}, bend: (g, q, w) => { w.lean = { fwd: 0.35 + 0.9 * q.k, right: 0 }; }, wrong: g => (-g.heli.pitch - 0.17) / 0.3, ok: g => g.heli.pitch > -0.16,
  },
  bank: {
    control: 'cyclic', grow: 5, name: 'Turning too steeply', hint: (g, q) => `The turn is too steep. Lean ${q.way > 0 ? 'left' : 'right'} to level out.`, tell: 'Less bank. Easy turns.',
    begin: (g, q) => { q.way = g.heli.roll > 0 ? -1 : 1; }, bend: (g, q, w) => { w.lean = { fwd: 0, right: q.way * (0.25 + 0.9 * q.k) }; }, wrong: g => (Math.abs(g.heli.roll) - 0.2) / 0.3, ok: (g, q) => -g.heli.roll * q.way < 0.17,
  },
  fast: {
    control: 'cyclic', grow: 2, name: 'Too fast for the pad', hint: () => 'Too fast for the pad. Lean back and slow down.', tell: 'Slow down. Nose up a little.',
    begin() {}, bend: (g, q, w) => { const a = bearing(BASE, g.heli); w.vx = Math.sin(a) * 21; w.vz = Math.cos(a) * 21; }, wrong: g => (pace(g.heli) - 5 - far(g.heli, BASE) * 0.13) / 11, ok: g => pace(g.heli) < 5 + far(g.heli, BASE) * 0.12,
  },
  slow: {
    control: 'cyclic', also: 'lever', grow: 2.5, quick: true, name: 'Too slow, sinking fast', hint: () => 'Slow and sinking fast ends in a vortex ring. Lean forward to fly out of it.', tell: 'Speed! Nose forward!',
    begin() {}, bend: (g, q, w) => { w.vx *= 1 - q.k; w.vz *= 1 - q.k; w.climb = -7.5 * q.k; }, wrong: g => Math.max(g.heli.vrs, (-g.heli.vy - 2.8) / 6, (32 - high(g.heli)) / 14), ok: g => g.heli.vrs < 0.15 && (g.heli.airspeed > 8 || g.heli.vy > -2.5),
  },
  hard: {
    control: 'lever', grow: 2.2, quick: true, name: 'Coming down hard', hint: () => 'Coming down hard. Raise the collective now.', tell: 'Gently! More collective!',
    begin() {}, bend: (g, q, w) => { w.climb = -1 - 2 * q.k; }, wrong: g => (-g.heli.vy - 1.2) / 1.7, ok: g => g.heli.vy > -1,
  },
};
/** 100 as long as it was caught before the middle, then falling to 0 where it gets dangerous. */
const caught = peak => 100 * clamp(2 - 2 * peak, 0, 1);

/** The student says something: a line of theirs in story.js, or a sentence. */
const say = (g, f, line, n) => { f.spoke = g.time; says(g, 'student', line, n); };
const THANKS = { lever: 'thanksLever', cyclic: 'thanksCyclic', yaw: 'thanksYaw' };

/* ---- A steady pair of hands ---- */
/**
 * The controls that bring the helicopter to what `w` wants: { vx, vz, climb, yaw } in m/s, or `lean` as shares of the
 * largest tilt, or `turn` in rad/s. `load` is what hangs below, in kg. `m` remembers the lean that holds against the wind.
 */
export function fly(g, w, m, dt, assist) {
  const h = g.heli, S = g.spec, s = Math.sin(h.yaw), c = Math.cos(h.yaw), most = w.most ?? 0.45;
  const ex = w.vx - h.vx, ez = w.vz - h.vz, blow = Math.hypot(g.wind.x, g.wind.z), heavy = massOf(h) * T.gravity * S.maxTilt,
    // Flying fast, most of the lean goes into holding the speed against the air, and in a turn into the turn.
    own = w.fast ? (S.linearDrag + 0.6 * S.flatPlateArea * Math.hypot(w.vx, w.vz)) / heavy : 0, drag = (S.linearDrag + 0.6 * S.flatPlateArea * blow) / (massOf(h) * T.gravity * S.maxTilt);
  if (!h.grounded && Math.hypot(ex, ez) < 3) { m.x = clamp(m.x + ex * 0.02 * dt, -0.2, 0.2); m.z = clamp(m.z + ez * 0.02 * dt, -0.2, 0.2); }
  const push = v => clamp(v, -most, most), ax = push(ex * 0.09 + m.x - g.wind.x * drag + w.vx * own), az = push(ez * 0.09 + m.z - g.wind.z * drag + w.vz * own), lean = w.lean ?? { fwd: -ax * s - az * c, right: ax * c - az * s };
  // The stick only starts a lean, so watch the attitude and take each correction back out.
  const stick = (want, now, rate) => clamp((T.selfLevel * want + 1.2 * (want - now / S.maxTilt) - 0.15 * rate) / (0.2 + 0.8 * T.selfLevel), -1, 1);
  const turn = w.turn ?? clamp(off(w.yaw, h.yaw) * 1.2, -0.5, 0.5), mass = (massOf(h) + (w.load ?? 0)) * T.gravity;
  m.cap = clamp(m.cap + (h.torque > 0.96 ? -0.3 : 0.1) * dt, 0.3, 1);
  const lever = w.down ? 0 : w.lever ?? clamp(mass / S.fullThrust / (h.air ?? 1) / (1 + T.translationalLift * h.lift) + S.heaveDamping * (w.climb - g.wind.y) / S.fullThrust + (w.climb - h.vy) * 0.08, 0, m.cap);
  // On the ground the skids keep it level until they carry almost nothing.
  const level = h.grounded ? clamp(h.thrust / mass * 3 - 2, 0, 1) : 1;
  // Smoothly, because pulled fast it kicks. Only down on the ground may it drop.
  const fast = (h.grounded && w.climb > 0 ? 0.16 : 0.5) * dt;
  return {
    fwd: stickFor(stick(level * lean.fwd, -h.pitch, -h.pitchV) * level, h.levelF), right: stickFor(stick(level * lean.right, -h.roll, -h.rollV) * level, h.levelR),
    yaw: h.grounded ? 0 : clamp((assist === false ? h.pedalNeed ?? 0 : 0) - turn / T.yawRate + (h.yawV - turn) * 0.4, -1, 1), lever: h.lever + clamp(lever - h.lever, -fast, fast),
  };
}
/** Towards a place, slowing down in time to stop above it. */
export function towards(h, p, most) { const dx = p.x - h.x, dz = p.z - h.z, d = Math.hypot(dx, dz) || 1, v = Math.min(most, d * 0.16); return { vx: dx / d * v, vz: dz / d * v }; }
const climbTo = (h, y, down = 1.5, up = 2) => clamp((y - h.y) * 0.5, -down, up);

/* ---- The first lesson ---- */
const PAD = { ...from(0, 0), r: 9 }, UP = 10; // m, where the student practices
const AHEAD = { ...from(0, -45), r: 6 }, ASTERN = { ...from(0, -25), r: 6 }, ASIDE = { ...from(20, -45), r: 6 }; // clear of the trees further east
const EAST = from(140, -45), WEST = from(-100, -45);
const ROUND = [{ ...from(-12, -32), r: 7 }, { ...from(18, -12), r: 7 }];
const within = (g, p) => far(g.heli, p) < p.r && pace(g.heli) < 2;
/**
 * `mine` are the controls the player has. The trainer keeps the others steady, or the student has them when there are
 * `faults`. `goals` are done one after another: `ok` has to stay true for `hold` seconds.
 * `job` is what the student tries to do with the control, the same as the player showed just before, and `mark` the place
 * that is marked while they do it.
 */
const facing = (g, p) => Math.abs(off(bearing(g.heli, p), g.heli.yaw)) < 0.17;
export const STEPS = [
  { id: 'showLever', mine: ['lever'], at: PAD, open: 'I have never even sat in one of these! What does this lever do?', goals: [
    { hold: 2, ok: g => Math.abs(g.heli.agl - UP) < 2.2, brief: g => (g.heli.agl > UP + 2 ? 'A little high. Lower it a touch.' : g.heli.agl > UP - 2.2 ? 'Good. Keep it there.' : `Raise the collective slowly, up to ${UP} m. The helicopter answers a moment later.`) },
    { hold: 2, ok: g => Math.abs(g.heli.agl - 5) < 1.6, brief: g => (g.heli.agl < 3.4 ? 'A little low. Raise it a touch.' : g.heli.agl < 6.6 ? 'Good. Keep it there.' : 'Now show the other way. Lower it a little, and stop at 5 m.') },
  ] },
  { id: 'lever', has: 'lever', at: PAD, job: `hold ${UP} m above the pad`, mark: { ...PAD, label: `holds ${UP} m here` }, open: `My turn! I have the collective. I will hold ${UP} meters, like you did.`, faults: [['climb'], ['sink']] },
  { id: 'showCyclic', mine: ['cyclic'], at: PAD, open: 'And the stick makes it go sideways?', goals: [
    { hold: 1.5, spot: AHEAD, ok: g => within(g, AHEAD), brief: g => (far(g.heli, AHEAD) > 22 ? 'You have the cyclic. Lean forward a little, and it starts to move.' : 'It keeps going by itself, so lean back to stop above the ring.') },
    { hold: 1.5, spot: ASTERN, ok: g => within(g, ASTERN), brief: () => 'Now backwards, to the ring behind you. Small leans are enough.' },
    { hold: 1.5, spot: ASIDE, ok: g => within(g, ASIDE), brief: g => (far(g.heli, ASIDE) > 11 ? 'Now forwards and to the right together, to the next ring.' : 'Lean the other way before you are there, and stop above the ring.') },
  ] },
  { id: 'cyclic', has: 'cyclic', at: ASIDE, job: 'stay above the ring', mark: { ...ASIDE, label: 'stays above this ring' }, ring: ASIDE, open: 'That looked easy. I have the cyclic. I will stay right over this ring.', faults: [['drift', 'right'], ['drift', 'back']] },
  { id: 'showYaw', mine: ['yaw'], at: ASIDE, open: 'What do the pedals do?', goals: [
    { hold: 1.5, look: EAST, ok: g => facing(g, EAST), brief: () => 'You have the pedals, and they only turn the nose. Turn it right, to the marker, and hold it there.' },
    { hold: 1.5, look: WEST, ok: g => facing(g, WEST), brief: () => 'Now all the way round to the other marker, behind your left shoulder. Ease off before you get there.' },
    { hold: 1.5, look: PAD, ok: g => facing(g, PAD), brief: () => 'Now point the nose at the pad.' },
  ] },
  { id: 'yaw', has: 'yaw', at: ASIDE, face: PAD, job: 'keep the nose on the pad', mark: { ...PAD, label: 'keeps the nose on this' }, open: 'I have the pedals. Left foot, right foot. Nose on the pad.', faults: [['spin', 'left'], ['spin', 'right']] },
  { id: 'round', mine: ALL, open: 'Can I watch you do all of it together? Take me round a couple of rings.', goals: ROUND.map((spot, i) => ({ hold: 1.5, spot, ok: g => within(g, spot),
    brief: () => (i ? 'And to the last ring. Look where you want to go, and stop above it.' : 'All controls are yours. Turn towards the next ring, lean gently, and stop above it.') })) },
  { id: 'land', mine: ALL, open: 'Now set us down on the pad. I want to see how that looks.', land: true },
];

/* ---- The circuits ---- */
/** `mistakes` holds one choice for each circuit. The student flies `to` a place, or stays over the pad, at height y above it. */
const LEGS = [
  { id: 'hover', y: 8, mark: 'hovers here', say: `${STUDENT}’s plan: hover 8 m above the pad and look around.`, mistakes: ['drift', 'spin'] },
  { id: 'leave', to: from(10, -150), y: 60, v: 18, mark: 'flies here', say: `${STUDENT} flies out to the marker and climbs to 60 m.`, mistakes: ['nose', 'nose'], turns: true },
  { id: 'across', to: from(180, -190), y: 62, v: 20, mark: 'turns to here', say: 'A gentle right turn to the next marker, staying at 60 m.', mistakes: ['bank', null] },
  { id: 'back', to: from(215, 90), y: 62, v: 20, mark: 'flies here', say: 'Back past the pad to the next marker, on the far side of the river.', mistakes: [null, 'bank'] },
  { id: 'final', to: PAD, v: 16, mark: 'approaches the pad', say: `${STUDENT} turns in and comes down towards the pad, slowing all the way.`, mistakes: ['fast', 'slow'], turns: true },
  { id: 'land', y: 9, mark: 'lands here', say: `${STUDENT} stops over the pad and lets it down gently.`, mistakes: ['hard', 'hard'] },
];
const LAPS = 2;

function planLap(f) { f.swap ??= Math.random() < 0.5; f.leg = 0; f.left = LEGS.map(l => l.mistakes[f.swap ? 1 - f.lap : f.lap]); }
/** Where the student wants to go on this leg. */
function circuit(g, f) {
  const h = g.heli, l = LEGS[f.leg], floor = groundHeight(PAD.x, PAD.z);
  if (f.phase !== 'fly') return { vx: 0, vz: 0, climb: 0, yaw: h.yaw, down: true };
  if (l.id === 'land') return h.grounded ? { vx: 0, vz: 0, climb: 0, yaw: h.yaw, down: true } : { ...towards(h, PAD, 2), climb: far(h, PAD) < 3 && pace(h) < 1.2 ? -1 : climbTo(h, floor + 9), yaw: f.yaw };
  if (!l.to) return { ...towards(h, PAD, 3), climb: climbTo(h, floor + l.y), yaw: 0 };
  const d = far(h, l.to), final = l.id === 'final', w = final ? towards(h, l.to, l.v) : { vx: (l.to.x - h.x) / d * l.v, vz: (l.to.z - h.z) / d * l.v };
  // The nose goes where the helicopter goes.
  if (pace(h) > 5) f.yaw = Math.atan2(-h.vx, -h.vz); else f.yaw ??= h.yaw;
  return { ...w, climb: climbTo(h, floor + (final ? clamp(d * 0.32, h.x < PAD.x - 4 && d > 6 ? 17 : 8, 60) : l.y), pace(h) > 9 ? 3 : 1.2, 3), yaw: f.yaw };
}

/* ---- Who has what ---- */
const step = (g, f) => (f.phase ? null : STEPS[f.n]);
const mine = (g, f) => (f.pause > 0 ? [] : step(g, f)?.mine ?? []);
/** The controls the student has right now, so that a touch takes them over. */
const theirs = (g, f) => (f.pause > 0 ? [] : f.phase ? (f.phase === 'fly' ? ALL : []) : [step(g, f).has].filter(Boolean));
const held = (g, f, c) => f.touch[c] > 0;
export const teaching = g => g.current?.kind === 'teach' && !!g.field;
/** The player has this control, for good or for a moment. */
export const has = (g, c) => mine(g, g.field).includes(c) || held(g, g.field, c);

/**
 * Between frames the page gives the player's collective the place where it is now, so that a touch starts from there,
 * and takes off trims that would count as a touch.
 */
export function sync(g, input) {
  if (!teaching(g) || g.walk || g.crashed) return;
  const f = g.field, own = mine(g, f);
  if (own.length === ALL.length) return;
  if (!own.includes('lever')) { input.setLever(g.heli.lever); f.base = input.lever; }
  if (!own.includes('cyclic')) input.clearTrim?.('trimCyclic');
  if (!own.includes('yaw')) input.clearTrim?.('trimPedal');
}

const TOUCH = 0.15, PULL = 0.025, LINGER = { lever: 1.2, cyclic: 0.4, yaw: 0.4 }; // stick, share of the collective, and s until the student has it back
/** The controls that reach the rotor, out of the player's, the student's and the trainer's steady hold. */
function hands(g, f, input, dt) {
  const h = g.heli, own = mine(g, f), open = theirs(g, f);
  if (f.heli !== h) again(g, f);
  const delta = input.lever - (f.base ?? input.lever); f.base = input.lever;
  // A hand that only holds the collective trembles, so it has to pull a little way within a moment.
  f.pull = ((f.pull ?? 0) + delta) * Math.exp(-dt / 0.3);
  const push = { lever: Math.abs(f.pull) > (held(g, f, 'lever') ? 0.008 : PULL), cyclic: Math.hypot(input.fwd, input.right) > TOUCH, yaw: Math.abs(input.yaw) > TOUCH };
  for (const c of ALL) { if (open.includes(c) && push[c]) { if (!held(g, f, c)) f.since = g.time; f.touch[c] = LINGER[c]; } else f.touch[c] = open.includes(c) ? Math.max(0, f.touch[c] - dt) : 0; }
  const w = want(g, f), q = f.fault; if (q && !q.told) FAULTS[q.id].bend(g, q, w);
  // Out of a ring first, before anything else.
  if (h.vrs > 0.05 && !q && !h.grounded) { w.vx = -Math.sin(h.yaw) * 14; w.vz = -Math.cos(h.yaw) * 14; w.climb = 0; }
  // The steady hold catches what nobody else caught, better than any real one: a mistake of the student never ends in a crash.
  if (f.catch > 0) { f.catch -= dt; h.vrs = 0; w.climb = Math.max(w.climb, 1); if (h.vy < -1) h.vy += 8 * dt; }
  const a = fly(g, w, f.mind, dt, input.assist), you = c => own.includes(c) || held(g, f, c), stick = you('cyclic') ? input : a;
  f.hands = {
    fwd: stick.fwd, right: stick.right, yaw: you('yaw') ? input.yaw : a.yaw, assist: input.assist,
    lever: own.includes('lever') ? input.lever : held(g, f, 'lever') ? clamp(h.lever + delta, 0, 1) : a.lever,
  };
  return f.hands;
}
/** What the student, or the trainer's steady hold, tries to do. */
function want(g, f) {
  const h = g.heli; if (f.phase) return circuit(g, f);
  const s = step(g, f), at = f.spot ?? s.at ?? PAD, wob = s.has && !(f.pause > 0) ? 0.35 : 0, t = g.time;
  const w = { ...towards(h, at, 2.5), climb: climbTo(h, groundHeight(at.x, at.z) + UP, 1.5), yaw: f.yaw ?? h.yaw, most: 0.3 };
  w.vx += wob * Math.sin(t * 0.7); w.vz += wob * Math.sin(t * 0.9 + 1); w.yaw += wob * 0.15 * Math.sin(t * 0.6);
  // Up first, and only then across, after starting again from the pad.
  if (h.agl < 5 && far(h, at) > 8) w.vx = w.vz = 0;
  if (f.n === 0 && h.grounded) w.vx = w.vz = 0;
  return w;
}

/** After a crash the helicopter stands on the pad again. The step in hand goes on from there, the circuit starts over. */
function again(g, f) { const first = !f.heli; if (first && !f.phase && !f.n) say(g, f, STEPS[0].open); f.heli = g.heli; f.fault = null; f.rest = 3; f.catch = 0; f.mind = { x: 0, z: 0, cap: 1 }; f.touch = { lever: 0, cyclic: 0, yaw: 0 }; f.flew = !g.heli.grounded; f.yaw = first && !g.heli.grounded ? g.heli.yaw : 0; f.spot = null; f.held = 0; if (f.phase && !first) { f.phase = 'ready'; planLap(f); } if (!first) f.pause = 0; }

function begin(g, f, id, way) { const q = (f.fault = { id, way, k: 0, peak: 0, right: 0, from: g.time }); FAULTS[id].begin(g, q); }
/** A mistake is over: put right, told, or caught by the trainer. */
function end(g, f, mark) {
  const { control } = FAULTS[f.fault.id]; f.marks.push(mark); f.fault = null; f.rest = f.phase ? 0 : T.studentRest; f.calm = g.time; f.spot = null;
  if (!f.phase && f.n !== undefined && step(g, f).has === 'yaw') f.yaw = step(g, f).face ? bearing(g.heli, step(g, f).face) : g.heli.yaw;
  return control;
}
function watch(g, f, dt) {
  const q = f.fault, F = FAULTS[q.id], h = g.heli, on = [F.control, F.also].some(c => c && held(g, f, c)); if (on) { q.helped = true; q.hand = g.time; }
  if (q.told === undefined || q.told === 0) q.k = on ? Math.max(0.1, q.k - 0.6 * dt) : g.time - (q.hand ?? -9) < 1.5 ? q.k : Math.min(1, q.k + dt / F.grow * T.studentPace); // small, separate corrections add up
  // Nobody lets a mistake go on for ever, however mild it is.
  q.wrong = clamp(Math.max(F.wrong(g, q), (g.time - q.from - 10) / 4), 0, 1); q.peak = Math.max(q.peak, q.wrong);
  // Words take a moment to arrive. A frightened student does nothing with them.
  if (q.said !== undefined && !q.told && !F.quick && g.time - q.said > T.studentListens) q.told = 1;
  if (h.grounded && f.phase) { const hit = g.touchdown ?? 0; end(g, f, Math.min(caught(q.peak), 100 * clamp((3 - hit) / 1.8, 0, 1))); if (hit > 2) say(g, f, 'ouch'); return; }
  q.right = (q.helped || q.told) && F.ok(g, q) ? q.right + dt : 0;
  if (q.right > 0.35) return say(g, f, THANKS[end(g, f, caught(q.peak))], f.thanked = f.thanked ? 0 : 1);
  if (q.peak >= 1) { end(g, f, 0); f.catch = 3; f.rest = 4; say(g, f, 'scared'); }
}
/** Moves on in the first lesson. */
function next(g, f) {
  if (f.n === STEPS.length - 1) { f.over = 0; say(g, f, 'slowly'); says(g, 'you', 'patience'); return; }
  f.n++; enter(g, f); g.emit('step', '');
}
function enter(g, f) { const s = STEPS[f.n], h = g.heli; Object.assign(f, { goal: 0, held: 0, done: 0, fault: null, rest: T.studentRest, spot: s.mine ? null : f.spot, pause: f.n ? 2.5 : 0, flew: false }); if (s.face) f.yaw = bearing(s.at, s.face); else if (s.has !== 'yaw' && s.id !== 'land') f.yaw = f.n < 4 ? 0 : h.yaw; f.at = f.n; say(g, f, s.open); }

function lesson(g, f, dt) {
  if (f.at !== f.n) { if (f.n) enter(g, f); else { f.at = 0; Object.assign(f, { goal: 0, held: 0, done: 0 }); } }
  if (f.pause > 0) { f.pause -= dt; return; }
  const s = STEPS[f.n], h = g.heli;
  if (s.land) {
    if (!h.grounded && h.agl > 1) { f.flew = true; f.sink = Math.max(0, -h.vy); }
    f.held = f.flew && h.grounded && far(h, PAD) < PAD.r && h.lever < 0.3 && pace(h) < 0.5 ? f.held + dt : 0;
    if (f.held > 1) { f.marks.push(100 * clamp((3 - (g.touchdown ?? 0)) / 1.8, 0, 1)); next(g, f); }
    return;
  }
  if (s.goals) {
    const o = s.goals[f.goal]; f.held = o.ok(g) ? f.held + dt : 0;
    // While the nose turns, the trainer keeps the place it has.
    if (f.held > o.hold) { f.held = 0; g.emit('good', ''); if (++f.goal === s.goals.length) next(g, f); }
    return;
  }
  if (f.fault) return watch(g, f, dt);
  // The next mistake waits until it is calm, so that it shows.
  if (Math.abs(h.y - groundHeight(h.x, h.z) - UP) < 3.5 && pace(h) < 2.6 && far(h, s.at) < 12) f.rest -= dt;
  if (f.rest > 0) return;
  if (f.done === s.faults.length) return next(g, f);
  begin(g, f, ...s.faults[f.done++]);
}
function circuits(g, f, dt) {
  const h = g.heli, l = LEGS[f.leg]; if (f.phase !== 'fly') return;
  f.here = (f.here ?? 0) + dt;
  if (f.fault) watch(g, f, dt); else if (f.calm === undefined || g.time - f.calm > 1.5) {
    // A hand on the controls when nothing is wrong teaches nothing.
    if (!h.grounded && f.since > (f.calm ?? -1) && g.time - f.since > 0.8 && ALL.some(c => held(g, f, c)) && f.since !== f.nagged) { f.nagged = f.since; f.wrongly++; say(g, f, 'fine'); }
  }
  if (f.fault) return;
  if (f.rest > 0) f.rest -= dt;
  const id = f.left[f.leg], d = far(h, l.to ?? PAD), next = () => { f.leg++; f.here = 0; };
  const ready = { hover: () => h.agl > 6.5 && f.here > 5 + f.early, leave: () => f.here > 1.5 + f.early, across: () => f.here > 1 && Math.abs(h.roll) > 0.1, back: () => f.here > 1 && Math.abs(h.roll) > 0.1, final: () => d < (id === 'fast' ? 130 : 190), land: () => h.agl < 8.2 && h.vy < -0.5 }[l.id]();
  if (id && ready && !(f.rest > 0)) { f.left[f.leg] = null; f.early = Math.random() * 3; begin(g, f, id); return; }
  if (l.id === 'land') { if (h.grounded && f.here > 1 && h.lever < 0.1) { if (++f.lap === LAPS) { f.over = 0; say(g, f, 'proud'); } else { planLap(f); f.phase = 'ready'; } f.here = 0; } return; }
  // A mistake that found no moment to happen is dropped.
  if (l.id === 'hover' ? !id && f.here > 9 && pace(h) < 1.5 : l.id === 'final' ? d < 3 && pace(h) < 1.5 : d < 45) next();
}

const care = (g, f) => clamp((f.marks.length ? f.marks.reduce((a, b) => a + b, 0) / f.marks.length : 100) - 5 * (f.wrongly ?? 0), 0, 100);
/** How far a mistake has to go before the screen says what to do. In the first lesson at once, later the player has to see it. */
const shown = (g, f) => { const q = f.fault; return !!q && (q.wrong ?? 0) > (f.phase ? (f.lap ? 0.6 : 0.35) : 0.1); };

/** Has the shape that field.js expects. */
export const teach = {
  hands,
  start: g => ({ ...(g.current.id === 'circuit' ? { phase: 'ready', lap: 0, leg: 0, left: LEGS.map(l => l.mistakes[0]), early: 1 } : { n: 0, at: 0 }), goal: 0, held: 0, done: 0, marks: [], wrongly: 0, touch: { lever: 0, cyclic: 0, yaw: 0 }, mind: { x: 0, z: 0, cap: 1 }, pause: 0, rest: 3, fault: null }),
  step(g, f, dt) {
    if (!g.heli.grounded) f.begun = true;
    if (f.over !== undefined) { f.over += dt; return; }
    if (f.phase) circuits(g, f, dt); else lesson(g, f, dt);
    const q = f.fault;
    if (shown(g, f)) g.strain = { name: FAULTS[q.id].name, tip: q.told ? `${STUDENT} heard you` : `${NAMES[FAULTS[q.id].control]}!`, share: q.wrong * 1.4, cost: 0, at: g.time, calm: FAULTS[q.id].name };
  },
  done: (g, f) => f.over > 1.2,
  care,
  result: (g, f) => `${STUDENT}’s confidence is ${Math.round(care(g, f))}%. ${f.marks.filter(m => m > 50).length} of ${f.marks.length} caught in time.`,
  // The button starts a circuit, and later says what is wrong.
  tool: (g, f) => !!f.phase && f.over === undefined && (f.phase === 'fly' || g.heli.grounded),
  label: (g, f) => (f.phase === 'fly' ? `Tell ${STUDENT}` : `${STUDENT} flies`),
  ready: (g, f) => f.phase === 'ready',
  button(g) {
    const f = g.field, q = f.fault;
    if (f.phase === 'ready') { planLap(f); Object.assign(f, { phase: 'fly', here: 0, rest: 0, yaw: 0, early: Math.random() * 3 }); return say(g, f, f.lap ? 'again' : 'control'); }
    if (g.heli.grounded || (q && q.said !== undefined) || g.time - (f.asked ?? -9) < 1.5) return;
    f.asked = g.time;
    if (!q || (q.wrong ?? 0) < 0.04) { f.wrongly++; return say(g, f, 'fine'); }
    q.said = g.time; says(g, 'you', FAULTS[q.id].tell);
    if (FAULTS[q.id].quick) say(g, f, 'frozen');
  },
  target(g, f) {
    const s = step(g, f), o = s?.goals?.[f.goal]; if (f.pause > 0 || f.over !== undefined) return null;
    const marked = (p, y, label) => ({ x: p.x, z: p.z, y: groundHeight(p.x, p.z) + y, label: `${STUDENT} ${label}` });
    if (s?.mark) return marked(s.mark, 3, s.mark.label);
    if (f.phase === 'fly') { const l = LEGS[f.leg]; return marked(l.to ?? PAD, l.to && l.to !== PAD ? l.y : 3, l.mark); }
    if (s?.land) return { ...PAD, y: groundHeight(PAD.x, PAD.z) + 2, label: 'Land here' };
    if (o?.spot) return { x: o.spot.x, z: o.spot.z, y: groundHeight(o.spot.x, o.spot.z) + 4, label: 'Stop above the ring' };
    if (o?.look) return { x: o.look.x, z: o.look.z, y: groundHeight(o.look.x, o.look.z) + 4, label: 'Point the nose here' };
    return null;
  },
  zone(g, f) { const s = step(g, f), o = s?.goals?.[f.goal]; return f.phase === 'fly' ? PAD : f.pause > 0 ? null : s?.land || s?.id === 'lever' ? PAD : s?.ring ?? o?.spot ?? null; },
  /** The control that the player should use now, so that the page can say how it works on the device in hand. */
  asks(g, f) { const s = step(g, f); return f.over !== undefined || f.pause > 0 ? null : f.phase ? (shown(g, f) && !f.lap ? FAULTS[f.fault.id].control : null) : s.land ? 'all' : s.goals ? (s.mine.length > 1 ? 'all' : s.mine[0]) : f.fault ? FAULTS[f.fault.id].control : null; },
  brief(g, f) {
    const q = f.fault, F = q && FAULTS[q.id];
    if (f.over !== undefined) return 'Lesson complete.';
    if (q && shown(g, f)) return q.said !== undefined && !F.quick ? `${STUDENT} heard you. Watch, and be ready to help.` : F.quick && q.said !== undefined ? `${STUDENT} froze. ${F.hint(g, q)}` : f.phase ? F.hint(g, q) : `${STUDENT} is trying to ${STEPS[f.n].job}. ${F.hint(g, q)}`;
    if (f.phase === 'ready') return f.lap ? `One more circuit. Press the button when you are ready.` : `${STUDENT} flies two circuits: up off the pad, out, a right turn, back past the pad and in to land. A marker shows where ${STUDENT} is heading. Say a mistake with the button, or take the control yourself. Press the button to begin.`;
    if (f.phase) return LEGS[f.leg].say;
    const s = STEPS[f.n];
    if (f.pause > 0) return s.mine ? (s.mine.length > 1 ? (s.land ? 'Last, the landing.' : 'Next, you have everything.') : `Next, you show ${STUDENT} the ${NAMES[s.mine[0]].toLowerCase()}.`) : `Next, ${STUDENT} tries the same: ${s.job}. Let go, and watch.`;
    if (s.land) return g.heli.grounded ? (far(g.heli, PAD) < PAD.r ? (f.flew ? 'Lower the collective all the way.' : 'All controls are yours. Lift off, and land on the pad again.') : 'Lift off again and land on the pad.') : far(g.heli, PAD) > 12 ? 'All controls are yours. Lean gently towards the pad.' : pace(g.heli) > 2 ? 'Stop above the pad first.' : 'Lower the collective slowly, and set it down gently.';
    if (s.goals) return s.goals[f.goal].brief(g);
    return `${STUDENT} has the ${NAMES[s.has].toLowerCase()}. The job: ${s.job}. When it goes wrong, move that control yourself, then let go.`;
  },
  gauge(g, f) {
    const own = ALL.filter(c => has(g, c)), who = own.length === 3 ? 'You' : own.length ? `You: ${own.map(c => NAMES[c].toLowerCase()).join(', ')}` : theirs(g, f).length ? STUDENT : f.phase ? STUDENT : 'Steady hold';
    return { name: 'Flying', text: who, bad: shown(g, f), extra: ['Confidence', `${Math.round(care(g, f))}%`] };
  },
};
