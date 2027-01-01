// Inside the helicopters: where the pilot's eyes and the seats are, who sits in them, and what tourists do with their cameras.
// No drawing in here. Places are in meters from the pilot's eyes: x right, y up, z towards the tail, as in cockpit.js.
// A seat's `face` is the way its passenger looks: 0 is forward, and it grows to the left.
import { photoStop, seated } from './tours.js';
import { stowed } from './missions.js';
import { groundHeight } from './world.js';

const BACK = Math.PI, HALF = Math.PI / 2;
const row = (z, face, ...xs) => xs.map(x => ({ x, z, face }));
const benches = (left, right, from, n) => Array.from({ length: n * 2 }, (_, i) => ({ x: i % 2 ? right : left, z: from + (i >> 1) * 0.6, face: i % 2 ? HALF : -HALF, bench: true }));
/**
 * `eye` is the pilot's, from the middle of the helicopter at ground height. Seat 0 is beside the pilot and has controls of its
 * own. `right` is the best seat for a view to the right. `litter` is where a patient lies, `medic` who looks after them.
 */
export const CABINS = {
  small: { eye: [0.525, 1.62, -0.92], left: -1.43, right: 0.38, back: 1.42, seats: [...row(0.06, 0, -1.05), ...row(0.98, 0, -1.02, 0.03)], out: 2, litter: { x: -0.5, y: -0.6, z: 0.95, turn: HALF }, medic: 0 },
  medium: { eye: [0.525, 2.02, -1.15], left: -1.43, right: 0.38, back: 2.2, seats: [...row(0.06, 0, -1.05), ...row(0.8, BACK, -1.08, 0.05), ...row(1.78, 0, -1.1, 0.05, -0.525)], out: 2, litter: { x: -0.525, y: -0.6, z: 1.75, turn: HALF }, medic: 1 },
  heavy: { eye: [0.75, 2.87, -1.63], left: -1.88, right: 0.38, back: 3.05, seats: [...row(0.06, 0, -1.5), ...row(0.8, BACK, -1.57, 0.05, -1.03, -0.49), ...row(1.78, 0, -1.57, 0.05, -1.03, -0.49), ...row(2.62, 0, -1.4, -0.1, -0.75)], out: 2, litter: { x: -0.75, y: -0.6, z: 1.75, turn: HALF }, medic: 1 },
  tandem: { eye: [0.525, 2.75, -5.6], left: -1.7, right: 0.65, back: 10.4, nose: 0.6, seats: [...row(0.06, 0, -1.05), ...benches(-1.42, 0.37, 1.5, 12)], out: 2, litter: { x: -0.525, y: -0.95, z: 2.4, turn: 0 }, medic: 1 },
};

const many = (n, kind) => Array(Math.max(0, Math.round(n))).fill(kind), PERSON = 85; // kg with a bag
/** Everybody in the cabin of one job, in the order in which they take their seats. */
const PARTY = {
  ski: g => many(g.field.phase === 'up' ? 5 - g.field.out : 0, 'skier'),
  mopup: () => many(2, 'firefighter'), ice: () => many(2, 'scientist'), satellite: () => ['engineer'],
  housecall: g => (g.field.phase === 'home' ? ['doctor', 'mother'] : ['doctor']),
  evacuate: g => many(g.field.aboard, 'camper'), flood: g => many(g.field.aboard, 'villager'), ramp: g => many(g.field.aboard, 'hiker'),
  flatbed: () => [], treetop: () => ['modeler'],
  lineman: () => [], medicine: () => [], bends: () => [], // on the platform outside, boxes, and a patient
};
/**
 * Who and what is inside: `people` is [{ seat, kind }], `litter` whether a patient lies on the stretcher, `boxes` how many
 * cool boxes there are, and `cat` how far the snowcat has driven in.
 */
export function insideOf(g) {
  const { seats, out, medic } = CABINS[g.craft], h = g.heli, t = seated(g), kind = g.current?.kind, none = { people: [], litter: false, boxes: 0, cat: 0, kid: false };
  const nurse = { ...none, people: [{ seat: medic, kind: 'medic' }], litter: true };
  if (g.crashed) return none;
  if (t?.patient) return nurse;
  // Two tourists take a window on each side: one beside the pilot, one behind.
  if (t?.sights) return { ...none, people: [{ seat: 0, kind: 'tourist' }, { seat: out, kind: 'tourist' }] };
  if (kind === 'ship') return h.cabin ? { ...none, people: [{ seat: out, kind: 'seaman' }] } : none;
  if (g.aboard && stowed(g)) return nurse;
  const sit = list => ({ ...none, people: list.slice(0, seats.length).map((k, seat) => ({ seat, kind: k })) });
  if (t) return sit(many(t.people, g.tour === 'rig' ? 'worker' : 'camper'));
  if (kind === 'teach') return sit(['student']);
  if (kind === 'lesson') return sit(['teacher', ...many(h.cabin ? 5 : 0, 'camper')]);
  if (g.guests?.at === 'in') return { ...none, people: [{ seat: 0, kind: 'tourist' }, { seat: out, kind: 'tourist' }] };
  if (!h.cabin || !g.field) return none;
  if (kind === 'errand') return { ...none, boxes: 1 };
  if (kind === 'goats') return { ...none, kid: true };
  if (kind === 'bends') return nurse;
  if (kind === 'medicine') return { ...none, boxes: Math.ceil(h.cabin / 35) };
  return { ...sit(PARTY[kind]?.(g) ?? many(h.cabin / PERSON, 'survivor')), cat: kind === 'ramp' ? g.field.cat : 0 };
}

const SNAPS = 1.2; // photos a second, as in tours.js
/**
 * What the tourists are after at this moment, or null when there is no photo stop to come. `stage` is 'ride' far from it,
 * 'ready' close by, 'point' when their window faces the wrong way, 'aim' when it is right, and 'shoot' while they take photos.
 * `side` is the window they asked for. `yaw` and `pitch` lead from the helicopter to the landmark, `snap` is true for the
 * moment of each photo.
 */
export function photographers(g) {
  const p = photoStop(g); if (!p) return null;
  const { s, side, at, here, low, still, faces } = p, h = g.heli, o = s.landmark, away = o && Math.max(1, Math.hypot(o.x - h.x, o.z - h.z)), n = g.seen * SNAPS;
  const stage = !here ? (Math.hypot(h.x - s.x, h.z - s.z) < 220 && !h.grounded ? 'ready' : 'ride') : !faces ? 'point' : low && still ? 'shoot' : 'aim';
  return { stage, side, yaw: o ? -at : null, pitch: o ? Math.atan2(groundHeight(o.x, o.z) + o.h * 0.6 - h.y, away) : -0.15, snap: stage === 'shoot' && n >= 1 && n % 1 < 0.14 };
}
