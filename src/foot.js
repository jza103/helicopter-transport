// The pilot out of the helicopter: where they can step out, walking, and hooking a load up or letting it go by hand.
// Works on a Game; there is no rendering here. Every step is one a hand could do, so VR can replace the button later.
import { TUNE as T } from './tuning.js';
import { AIRCRAFT } from './aircraft.js';
import { deckUnder, floorAt, walls } from './maps.js';
import { THRONE } from './jungle.js';
import { besideRig, shapeOf as rigShape, strapWork, strapsOn } from './rigging.js';
import { yardWork } from './yard.js';
import { findOf } from './findlist.js';
import { found, isFound } from './finds.js';
import { fieldOf } from './field.js';
import { callTarget, talkWork } from './calls.js';
import { boxWork, burden, noteSide, onErrand } from './errands.js';
import { behind, fetching, guestBrief, guestTarget, guestWork, halt, walking } from './guests.js';
import { groundHeight, groundSlope, treesNear, WATER } from './world.js';
import { MULE_SPOT } from './terrain.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const GRIP = 2, ARM = 1.3; // m from the hook, and from the side of a load
const LEASH = 45, ROAM = 260, STEP = 0.7, HEAD = 1.8; // m from the helicopter to a load worth fetching and as far as a walk goes, up or down in one step, and how tall
const IDLE = { fwd: 0, right: 0, yaw: 0, lever: 0 };
const SIT = 2; // m from a seat
/** Seats on this map that the pilot can sit down on. */
const seatsOn = g => (g.map === 'jungle' ? [THRONE] : []);
const size = g => AIRCRAFT[g.craft].look.scale;
const deckSpeed = (g, p) => (g.movers.length && deckUnder(g, p.x, p.z, p.y)) || { vx: 0, vz: 0 };

/* ---- In and out ---- */
/** Parked with the collective down. A lesson is flown in one go. */
export const canGetOut = g => {
  const h = g.heli, on = deckSpeed(g, h);
  return !g.walk && !g.crashed && !g.inLesson && g.current?.kind !== 'teach' && h.grounded && !h.afloat && h.lever < 0.25 && Math.hypot(h.vx - (on.vx ?? 0), h.vz - (on.vz ?? 0)) < 1;
};
/** Somewhere a person can stand: dry, not too steep, and no wall, trunk or drop in the way. */
export function standable(g, x, z, y) {
  const floor = floorAt(g, x, z, y + 0.5), s = groundSlope(x, z, floor + 0.5);
  if (floor < WATER + 0.3 || Math.abs(floor - y) > STEP || Math.hypot(s.x, s.z) > 0.8) return false;
  for (const _ of walls(g, x, z, floor, 0.35, HEAD)) return false;
  for (const t of treesNear(x, z)) if (Math.hypot(t[0] - x, t[1] - z) < 0.9) return false;
  return !g.place.obstacles.some(o => Math.hypot(o.x - x, o.z - z) < o.r + 0.3);
}
export function getOut(g) {
  const h = g.heli, out = 2.3 * size(g);
  // The right-hand door first, then the left one, then ahead and behind.
  for (const turn of [0, Math.PI, Math.PI / 2, -Math.PI / 2]) {
    const x = h.x + Math.cos(h.yaw + turn) * out, z = h.z - Math.sin(h.yaw + turn) * out;
    const floor = floorAt(g, x, z, h.y + 1.5);
    if (Math.abs(floor - h.y) > 1.5 || !standable(g, x, z, floor)) continue;
    const c = nearLoad(g, 60), look = c ? Math.atan2(x - c.x, z - c.z) : h.yaw;
    g.walk = { x, z, y: floor, face: look, look, pace: 0, hook: false }; g.ir = g.goggles = false; // their switch is in the cockpit
    return g.emit('out', '');
  }
  g.emit('miss', 'There is no room to step out here.');
}
function getIn(g) { g.walk = null; g.emit('in', g.carry?.straps ? 'The line is on. Lift slowly, and see how it hangs.' : g.carry ? `The line is on. ${g.weigh(g.carry)}` : ''); }
const atDoor = g => far(g.heli, g.walk) / (3.4 * size(g));
/** The button that only gets in and out, whatever else is at hand. */
export function door(g) {
  if (g.walk) return atDoor(g) < 1 ? getIn(g) : g.emit('miss', 'Walk back to the helicopter to get in.');
  if (canGetOut(g)) return getOut(g);
  g.emit('miss', g.inLesson ? 'Finish the lesson first.' : 'Land and lower the collective all the way to get out.');
}

/* ---- Loads ---- */
/** How much room a load takes up on the ground: half its width, and how far it reaches ahead and behind. */
const shapeOf = c => (c.straps ? rigShape(c).body : c.long ? { half: { house: 3.5, span: 2.1 }[c.kind] ?? 1.3, head: -c.long / 2, tail: c.long / 2 } : { half: 0.9, head: -0.9, tail: 0.9 });
const seenFrom = (c, p) => { const s = Math.sin(c.yaw ?? 0), k = Math.cos(c.yaw ?? 0), dx = p.x - c.x, dz = p.z - c.z; return { x: dx * k - dz * s, z: dx * s + dz * k }; };
/** m from a point to the side of a load, 0 when inside. */
export function gapTo(c, p) {
  const o = shapeOf(c), q = seenFrom(c, p);
  return Math.hypot(Math.max(0, Math.abs(q.x) - o.half), Math.max(0, o.head - q.z, q.z - o.tail));
}
const waits = c => !c.delivered && !c.lost;
/** The nearest load that still has to go somewhere, seen from the pilot or the helicopter. */
function nearLoad(g, reach) {
  const from = g.walk ?? g.heli;
  return g.cargo.filter(c => waits(c) && gapTo(c, from) < reach).sort((a, b) => gapTo(a, from) - gapTo(b, from))[0] ?? null;
}
const inArm = (g, c) => waits(c) && !c.straps && c.onGround !== false && Math.abs(c.y - g.walk.y) < 2.5 && gapTo(c, g.walk) < ARM;
const what = c => (c.long ? 'Clip both hooks on' : 'Clip the hook on');

/** On the job that needs the Mule, while the pilot is out at the sawmill. */
export const muleWaits = g => g.current?.id === 'lumber' && g.craft === 'small' && g.isHere('medium') && g.pad?.id === 'mill';
const byMule = g => muleWaits(g) && far(g.walk, MULE_SPOT) < 4.5;
/** What the button does for a pilot on foot: whatever is closest at hand. */
function atHand(g) {
  const w = g.walk, strap = strapWork(g);
  if (w.sit) return { label: 'Stand up', act: standUp };
  if (byMule(g) && !w.hook && !g.carry) return { label: 'Get in the Mule', ready: true, act: g => g.takeMule() };
  if (w.hook) {
    if (strap) return strap;
    const c = g.cargo.filter(c => inArm(g, c)).sort((a, b) => gapTo(a, w) - gapTo(b, w))[0];
    return c ? { label: what(c), ready: true, act: g => clipOn(g, c) } : { label: 'Put the hook down', act: g => { w.hook = false; g.emit('release', ''); } };
  }
  const box = boxWork(g); if (box[0]?.only) return box[0]; // both arms are full
  const all = [...(strap ? [strap] : []), ...box, ...guestWork(g)], c = g.carry, rigged = g.cargo.find(c => c.straps);
  if (!c && g.rig === 'hook' && far(g.hook, w) < GRIP && Math.abs(g.hook.y - w.y) < 2.5) all.push({ d: far(g.hook, w) / GRIP, label: 'Take the hook', ready: rigged && besideRig(g) ? strapsOn(rigged) > 2 : !!nearLoad(g, g.line), act: g => { w.hook = true; g.emit('attach', ''); } });
  if (c && inArm(g, c)) all.push({ d: gapTo(c, w) / ARM, label: 'Unhook the line', act: g => { g.letGo(); g.emit('release', 'Released'); } });
  const seat = seatsOn(g).find(s => far(s, w) < SIT && Math.abs(s.y - w.y) < 2);
  if (seat) all.push({ d: far(seat, w) / SIT, label: 'Sit down', ready: true, act: g => sitDown(g, seat) });
  if (atDoor(g) < 1) all.push({ d: atDoor(g), label: 'Get in', ready: !!c, act: getIn });
  const crane = yardWork(g); if (crane) all.push(crane);
  const talk = talkWork(g); if (talk) all.push(talk);
  return all.sort((a, b) => a.d - b.d)[0] ?? null;
}
export const footLabel = g => atHand(g)?.label ?? '';
export const footReady = g => !!atHand(g)?.ready;
export const footButton = g => atHand(g)?.act(g);

function sitDown(g, s) {
  const w = g.walk;
  Object.assign(w, { sit: s, x: s.x, z: s.z, y: s.y, face: 0, look: 0, turned: true, pace: 0 });
  g.emit('sit', g.sat ? '' : 'You sit down on the stone throne. Whoever carved it picked the best seat in the forest: the whole green sea lies at your feet, and for a moment it is all yours.'); g.sat = true;
  const f = s.find && findOf(s.find); if (f && !isFound(g, f.id)) found(g, f);
}
/** Up again, one step in front of the seat. */
function standUp(g) { const w = g.walk; w.z = w.sit.z - w.sit.r - 0.2; w.sit = null; }

function clipOn(g, c) {
  if (c.long && !AIRCRAFT[g.craft].hooks) return g.emit('miss', 'This load is too long for one hook. It takes the Bison, which has two.');
  lineOn(g, c, { x: c.x, y: c.y + (c.tall ?? 1.2), z: c.z });
}
/** Joins the line to a load at a point on it. The line runs as long as it needs to, and takes itself in. */
export function lineOn(g, c, top) {
  const h = g.heli;
  g.walk.hook = false; g.carry = c; c.grace = T.pickupGrace; c.vx = c.vy = c.vz = 0;
  g.slack = Math.max(0, Math.hypot(h.x - top.x, h.y + 0.3 - top.y, h.z - top.z) - g.line);
  g.emit('attach', `The line is on. ${g.weigh(c)}`);
}
/** Keeps the hook in the pilot's hand. */
export function holdHook(g) {
  const w = g.walk; if (w?.hook) Object.assign(g.hook, { x: w.x - Math.sin(w.face) * 0.5, y: w.y + 0.9, z: w.z - Math.cos(w.face) * 0.5, vx: 0, vy: 0, vz: 0 });
}

/* ---- Walking ---- */
/** Moves the pilot about. The helicopter idles on the ground meanwhile, so this returns what its controls read. */
export function stepWalk(g, input, dt) {
  const w = g.walk, h = g.heli, look = input.heading ?? w.face, m = Math.hypot(input.fwd, input.right), k = m > 1 ? 1 / m : 1, s = Math.sin(look), c = Math.cos(look);
  const pace = T.walkPace * burden(g); noteSide(g);
  const vx = (-s * input.fwd + c * input.right) * k * pace, vz = (-c * input.fwd - s * input.right) * k * pace, v = Math.hypot(vx, vz), deck = deckSpeed(g, w);
  w.pace = v / T.walkPace;
  if (w.sit) { w.pace = 0; if (Math.hypot(input.fwd, input.right) > 0.5) standUp(g); return IDLE; }
  if (v > 0.2) { const want = Math.atan2(-vx, -vz); w.face += Math.atan2(Math.sin(want - w.face), Math.cos(want - w.face)) * Math.min(1, 12 * dt); }
  // A moving deck takes the pilot along.
  w.x += (deck.vx ?? 0) * dt; w.z += (deck.vz ?? 0) * dt;
  const from = { x: w.x, z: w.z };
  w.x += vx * dt; w.z += vz * dt;
  // Around trunks, walls, the cabin and the loads, not through them.
  const out = (x, z, r) => { const d = Math.hypot(w.x - x, w.z - z) || 0.01; if (d < r) { w.x = x + (w.x - x) / d * r; w.z = z + (w.z - z) / d * r; } };
  for (const t of treesNear(w.x, w.z)) out(t[0], t[1], 1);
  for (const o of g.place.obstacles) out(o.x, o.z, o.r + 0.4);
  for (const s of seatsOn(g)) if (Math.abs(s.y - w.y) < 2) out(s.x, s.z, s.r);
  const twin = AIRCRAFT[g.craft].rotors;
  if (twin) for (const at of [-5, -2.5, 0, 2.5, 5]) out(h.x + Math.sin(h.yaw) * at, h.z + Math.cos(h.yaw) * at, 2); else out(h.x, h.z, 1.5 * size(g));
  for (const o of g.cargo) if (!o.lost && Math.abs(o.y - w.y) < 2) aroundLoad(o, w);
  for (const o of walls(g, w.x, w.z, w.y, 0.4, HEAD)) { w.x += o.nx * T.walkPace * dt; w.z += o.nz * T.walkPace * dt; }
  // The line only reaches so far, and nobody wanders off into the forest.
  const drop = h.y - w.y, leash = w.hook ? Math.sqrt(Math.max(1, (g.line - 0.5) ** 2 - drop * drop)) : ROAM, d = far(w, h);
  if (d > leash) { w.x = h.x + (w.x - h.x) / d * leash; w.z = h.z + (w.z - h.z) / d * leash; if ((w.told ?? -99) < g.time - 6) { w.told = g.time; g.emit('miss', w.hook ? `The line is only ${Math.round(g.line)} m long. Put the hook down and land closer to the load.` : 'That is a long way from the helicopter. Fly closer, then walk.'); } }
  // Not into water, up a cliff or over the edge of a roof. Along it is fine.
  const open = (x, z) => { const y = floorAt(g, x, z, w.y + 0.5), s = groundSlope(x, z, w.y + 0.5); return y > WATER + 0.3 && Math.abs(y - w.y) < STEP && Math.hypot(s.x, s.z) < 0.8; };
  const to = [[w.x, w.z], [w.x, from.z], [from.x, w.z]].find(p => open(...p)) ?? [from.x, from.z];
  w.x = to[0]; w.z = to[1];
  // With guests in tow, the pilot does not lead the way past the tail rotor either.
  if (walking(g) && behind(g, w) && !behind(g, from)) { w.x = from.x; w.z = from.z; halt(g); }
  w.y = floorAt(g, w.x, w.z, w.y + 0.5);
  return IDLE;
}
function aroundLoad(c, w) {
  const o = shapeOf(c), gap = 0.4, { x, z } = seenFrom(c, w), s = Math.sin(c.yaw ?? 0), k = Math.cos(c.yaw ?? 0);
  const right = o.half + gap - Math.abs(x), a = z - (o.head - gap), b = o.tail + gap - z;
  if (right <= 0 || a <= 0 || b <= 0) return;
  let nx = x, nz = z;
  if (right < Math.min(a, b)) nx = (Math.sign(x) || 1) * (o.half + gap); else nz = a < b ? o.head - gap : o.tail + gap;
  w.x = c.x + nx * k + nz * s; w.z = c.z - nx * s + nz * k;
}

/* ---- What to do next, away from a load with straps ---- */
const back = 'Walk back to the helicopter and get in.';
const placed = (g, c) => { const to = g.zone; return !!to && far(c, to) < (to.r ?? 6); };
/** The load that the line reaches from where the helicopter stands. */
const inLine = g => { const c = !g.carry && g.rig === 'hook' && nearLoad(g, LEASH); return c && !c.straps && far(c, g.heli) < g.line + ARM ? c : null; };
export function footBrief(g) {
  if (g.walk.sit) return 'Look around. Walk, or press the button, to stand up.';
  if (g.current?.kind === 'goats' || onErrand(g)) return g.field && fieldOf(g).brief(g, g.field);
  if (fetching(g)) return guestBrief(g);
  const w = g.walk, c = g.carry, near = nearLoad(g, LEASH);
  if (muleWaits(g) && !w.hook) return byMule(g) ? 'Climb into the Mule.' : 'Walk over to the Mule and get in.';
  if (w.hook) return near && !near.straps ? (inArm(g, near) ? `Clip the hook to the ${near.name}.` : `Bring the hook to the ${near.name}. The line is ${Math.round(g.line)} m long.`) : 'There is no load near here. Put the hook down.';
  if (c) return placed(g, c) && c.onGround ? `The ${c.name} is where it belongs. Unhook the line by hand, or get in and release it.` : `The ${c.name} is on the line. ${back}`;
  if (inLine(g)) return `To hook up the ${inLine(g).name} yourself, take the hook at the end of the line and carry it over.`;
  if (g.rig === 'hook' && near && !near.straps) return `The line does not reach the ${near.name}. Land within ${Math.round(g.line) - 2} m of it to hook it up by hand.`;
  return `You are out of the helicopter. ${back}`;
}
export function footTarget(g) {
  if (onErrand(g)) return fieldOf(g).target(g, g.field);
  if (fetching(g)) return guestTarget(g);
  if (muleWaits(g) && !g.walk.hook) return byMule(g) ? null : { x: MULE_SPOT.x, y: groundHeight(MULE_SPOT.x, MULE_SPOT.z) + 2, z: MULE_SPOT.z, label: 'Get in the Mule' };
  const caller = callTarget(g); if (caller && far(caller, g.walk) < ROAM) return caller;
  const w = g.walk, h = g.heli, c = inLine(g), door = { x: h.x, y: h.y + 1, z: h.z, label: 'Get back in' };
  const goal = w.hook ? c && { x: c.x, y: c.y + (c.tall ?? 1.2), z: c.z, label: `Hook up the ${c.name}` } : c ? { x: g.hook.x, y: g.hook.y, z: g.hook.z, label: 'Take the hook' } : door;
  return goal && far(goal, w) > 3.5 ? goal : null;
}
