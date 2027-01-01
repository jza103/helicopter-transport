// Errands: a box that the pilot carries, loads, straps down and hands over on foot. Works on a Game; no rendering here.
// The box is in `g.field.box`: on the ground, in the pilot's arms, or in the cabin, where it slides about until its strap is tight.
// Every step has a button, and in VR the hands do it: `g.walk.hands` holds both hands as { x, y, z, grip } in the world.
import { TUNE as T } from './tuning.js';
import { AIRCRAFT } from './aircraft.js';
import { BASE, LEDGE, MILL, VALLEY, groundHeight } from './terrain.js';
import { useWorld } from './world.js';
import { floorAt } from './maps.js';
import { PLACES } from './calls.js';
import { PEOPLE, says } from './story.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), away = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const at = (x, z) => ({ x, z, y: groundHeight(x, z) });
useWorld(VALLEY);
const LIFT = 1.7, GIVE = 2.4, NEAR = 45, CREW = 32; // m to a box, to a person, to where a walk still gets there, and where a crew comes to you
const HOLD = 0.55, PULL = 0.25; // m from a hand to the middle of the box, and how far the strap is pulled
const size = g => AIRCRAFT[g.craft].look.scale;

/** What each errand carries, from where to whom. `kg` decides how fast the arms tire. */
export const ERRANDS = {
  stranded: { name: 'fuel pump', short: 'Pump', kg: 18, from: at(MILL.x - 12, MILL.z + 9), store: 'the sawmill', helper: 'sawyer', easy: 'Land on the road or the grass, with room for the rotor.' },
  // A young goat is carried like a box, but it needs no strap and does not break (goats.js).
  goats: { name: 'kid', short: 'Kid', kg: 9, live: true, from: at(LEDGE.x + 5, LEDGE.z + 2), store: 'the ledge' },
  watch: { name: 'battery', short: 'Battery', kg: 30, from: at(BASE.x - 14, BASE.z - 1), store: 'the hangar', helper: 'student', easy: 'Close to the tower is tight. Further out is easy, but the battery is heavy and the walk is long.' },
};
const errandOf = g => ERRANDS[g.current?.id] ?? null;
const boxOf = g => (errandOf(g) ? g.field?.box ?? null : null);
/** On an errand, with the box still to hand over. */
export const onErrand = g => !!boxOf(g);
const goal = g => PLACES[g.current.id];

/** Where things are worked on beside the helicopter: the loading step on the pilot's side, and a strap above it. */
export function sill(g, up = 0, along = 0) {
  const h = g.heli, k = size(g), s = Math.sin(h.yaw), c = Math.cos(h.yaw), side = g.side ?? 1, x = side * 1.22 * k, z = 0.25 * k + along;
  return { x: h.x + x * c + z * s, y: h.y + 0.85 * k + up, z: h.z - x * s + z * c };
}
/** Remembers on which side of the helicopter the pilot stands. */
export function noteSide(g) { const h = g.heli, w = g.walk; if (w && far(w, h) < 6 * size(g)) g.side = (w.x - h.x) * Math.cos(h.yaw) - (w.z - h.z) * Math.sin(h.yaw) < 0 ? -1 : 1; }
/** Where the box is, for drawing and for hands. */
export function boxAt(g, b = boxOf(g)) {
  if (!b) return null;
  if (b.at === 'cabin') return { ...sill(g, 0.22, b.slide * 0.3 * (b.way ?? 1)), yaw: g.heli.yaw };
  if (b.at !== 'hand') return { x: b.x, y: b.y + 0.22, z: b.z, yaw: b.yaw ?? 0 };
  const w = g.walk; if (b.held && b.mid) return { ...b.mid, yaw: w.face };
  return { x: w.x - Math.sin(w.face) * 0.55, y: w.y + 1.05, z: w.z - Math.cos(w.face) * 0.55, yaw: w.face };
}
/** The loose end of the strap over a box in the cabin. */
export const strapEnd = g => sill(g, 0.6, -0.3);

const atDoor = g => far(g.heli, g.walk) / (3.4 * size(g));
/** The helicopter has come close enough to whoever waits for the box. */
export const arrived = g => g.heli.grounded && far(g.heli, goal(g)) < NEAR;
const live = g => !!errandOf(g)?.live, word = (g, box, kid) => (live(g) ? kid : box);
const pct = b => `${Math.ceil(b.health)}%`;

/* ---- What hands and buttons do ---- */
function lift(g, b) {
  if (b.at === 'cabin') { b.tight = 0; b.slide = 0; }
  b.at = 'hand'; g.emit('lift', '');
}
function putDown(g, b, p = boxAt(g, b)) { Object.assign(b, { at: 'ground', held: false, x: p.x, z: p.z, y: floorAt(g, p.x, p.z, g.walk?.y ?? p.y), yaw: p.yaw }); g.emit('putdown', ''); }
function loadUp(g, b) {
  if (live(g)) { Object.assign(b, { at: 'cabin', held: false, tight: 1, slide: 0 }); return g.emit('putdown', 'She curls up on the seat beside yours.'); }
  Object.assign(b, { at: 'cabin', held: false, tight: 0, slide: 0 }); g.emit('putdown', b.told ? '' : `The ${b.name} is in. Strap it down, or it will slide about.`); b.told = true; }
function tighten(g, b) { b.tight = Math.min(1, b.tight + 0.5); g.emit('ratchet', b.tight < 1 ? '' : `The strap is tight. The ${b.name} stays where it is.`); }
function handOver(g, b) { b.at = 'gone'; b.held = false; g.heli.cabin = 0; g.field.done = true; says(g, goal(g).who, 'thanks'); }
function harm(g, b, much, text) {
  if (!g.options.damage || much < 0.5) return;
  b.health -= much * T.cargoFragile;
  if (live(g)) { b.health = Math.max(0, b.health); return g.emit('cargo-hit', text); }
  if (b.health > 0) return g.emit('cargo-hit', `${text} ${pct(b)} left.`);
  // A broken one is replaced, and the job is worth less.
  Object.assign(b, { health: 60, at: 'ground', held: false, tight: 0, slide: 0, ...errandOf(g).from });
  g.emit('cargo-lost', `The ${b.name} is broken. There is another one at ${errandOf(g).store}, the last one.`);
}

/** What the button does for a pilot on foot, as a list for foot.js. */
export function boxWork(g) {
  const b = boxOf(g), w = g.walk; if (!b || b.at === 'gone') return [];
  const near = far(w, goal(g));
  if (b.at === 'hand') return near < GIVE ? [{ d: 0, only: true, label: word(g, 'Hand it over', 'Hand her over'), ready: true, act: g => handOver(g, b) }]
    : atDoor(g) < 1 && !arrived(g) ? [{ d: 0, only: true, label: word(g, 'Load the box', 'Put her on the seat'), ready: true, act: g => loadUp(g, b) }] : [{ d: 0, only: true, label: word(g, 'Put it down', 'Put her down'), act: g => putDown(g, b) }];
  if (b.at === 'ground') return far(w, b) < LIFT && Math.abs(w.y - b.y) < 1.5 ? [{ d: 0.05, label: word(g, 'Lift the box', 'Pick up the kid'), ready: true, act: g => lift(g, b) }] : [];
  if (atDoor(g) >= 1) return [];
  if (arrived(g)) return [{ d: 0.05, label: word(g, 'Take the box out', 'Lift her out'), ready: true, act: g => lift(g, b) }];
  return b.tight < 1 ? [{ d: 0.05, label: b.tight ? 'Pull the strap tight' : 'Throw the strap over', ready: true, act: g => tighten(g, b) }] : [];
}
/** How fast the pilot walks: slower with a box, and slower still with tired arms. */
export const burden = g => { const b = boxOf(g); return b?.at === 'hand' ? T.carryPace * (b.arms < 0.3 ? 0.75 : 1) : 1; };

/** Real hands: lift with both, let go over the cabin floor, near the person, or anywhere else, and pull the strap by its end. */
function byHand(g, f, b) {
  const H = g.walk?.hands; if (!H) { b.held = f.wait = false; return; }
  const [l, r] = H, both = !!(l?.grip && r?.grip), p = boxAt(g, b);
  if (b.held) {
    if (both) { b.mid = { x: (l.x + r.x) / 2, y: (l.y + r.y) / 2, z: (l.z + r.z) / 2 }; return; }
    if (far(p, goal(g)) < 1.7) return handOver(g, b);
    if (atDoor(g) < 1.1 && away(p, sill(g, 0.2)) < 0.8) return loadUp(g, b);
    return putDown(g, b, p);
  }
  if (!both) f.wait = false;
  if (both && !f.wait && away(l, p) < HOLD && away(r, p) < HOLD && (b.at !== 'cabin' || atDoor(g) < 1.1)) {
    if (b.at !== 'hand') lift(g, b);
    b.held = true; b.mid = { x: (l.x + r.x) / 2, y: (l.y + r.y) / 2, z: (l.z + r.z) / 2 }; f.pull = null; return;
  }
  if (b.at !== 'cabin' || b.tight >= 1) { f.pull = null; return; }
  const end = strapEnd(g);
  H.forEach((h, i) => {
    if (!h?.grip) { if (f.pull?.i === i) f.pull = null; return; }
    if (!f.pull) { if (away(h, end) < 0.3) f.pull = { i, from: { x: h.x, y: h.y, z: h.z } }; return; }
    if (f.pull.i !== i || f.pull.used || away(h, f.pull.from) < PULL) return;
    f.pull.used = true; f.wait = true; tighten(g, b); // let go and reach again for the second pull
  });
}

/* ---- The job ---- */
/** The pilot is out, and both they and the helicopter are a flight away from the box. */
export const tooFar = (g, b) => !!g.walk && b.at === 'ground' && far(g.walk, b) > NEAR && far(g.heli, b) > NEAR;
/** Five blocks that empty as the arms tire. They read the same on the page and in VR. */
const blocks = k => '■'.repeat(Math.ceil(k * 5)) + '□'.repeat(5 - Math.ceil(k * 5));
export const crewHere = (g, f) => {
  const b = f.box;
  if (!f.crew || g.walk || !g.heli.grounded || g.heli.lever > 0.25) return '';
  return b.at === 'ground' && far(b, errandOf(g).from) < 1 && far(g.heli, b) < CREW ? 'load' : b.at === 'cabin' && far(g.heli, goal(g)) < CREW ? 'give' : '';
};
export const errand = {
  start(g) {
    // Whoever flies it again for a medal can leave the carrying to others.
    return { box: this.fresh(g), crew: g.did(g.current.id), done: false, pull: null };
  },
  /** A box as it waits for the pilot. */
  fresh(g) { const e = errandOf(g); return { name: e.name, kg: e.kg, ...e.from, yaw: 0.4, at: 'ground', health: 100, tight: 0, slide: 0, arms: 1 }; },
  step(g, f, dt) {
    const b = f.box, h = g.heli, bump = Math.max(0, (g.touchdown ?? 0) - 1); g.touchdown = 0; noteSide(g);
    if (f.done) return;
    if (b.at === 'hand' && !g.walk) loadUp(g, b); // taken along into the seat
    if (g.walk) byHand(g, f, b);
    if (f.done) return;
    b.arms = clamp(b.arms + (b.at === 'hand' ? -dt * b.kg / 18 / T.armTime : dt / 4), 0, 1);
    if (b.at === 'hand' && b.arms <= 0) { putDown(g, b); harm(g, b, 8, word(g, `Your arms gave up, and the ${b.name} hit the ground.`, 'Your arms gave up, and she landed on all fours. She is not amused.')); f.wait = true; }
    if (b.at === 'cabin') {
      const lean = Math.max(Math.abs(h.pitch), Math.abs(h.roll)), loose = 1 - b.tight, side = Math.abs(h.roll) > Math.abs(h.pitch) ? Math.sign(h.roll) : -Math.sign(h.pitch);
      if (loose && !h.grounded && lean > 0.1 + 0.15 * b.tight) {
        b.way = side; b.slide += (lean - 0.08) * 3 * loose * T.boxSlide * dt;
        if (b.slide >= 1) { b.slide = 0; harm(g, b, 7 + 25 * Math.max(0, lean - 0.1), `The ${b.name} slid across the cabin. ${b.tight ? 'The strap is not tight yet.' : 'Nothing holds it down.'}`); }
      }
      if (bump) harm(g, b, bump * (loose ? 16 : 6), word(g, `The ${b.name} took the bump of that landing.`, 'A hard landing. She bleats at you.'));
    }
    h.cabin = b.at === 'cabin' ? b.kg : 0; g.run.worst = Math.min(g.run.worst, b.health);
  },
  tool: (g, f) => !!crewHere(g, f), ready: () => true,
  label: (g, f) => (crewHere(g, f) === 'load' ? word(g, 'Have it loaded', 'Whistle for her') : word(g, 'Have it handed over', 'Have her lifted out')),
  button(g) {
    const f = g.field, b = f.box;
    if (crewHere(g, f) === 'give') return handOver(g, b);
    Object.assign(b, { at: 'cabin', tight: 1, slide: 0, told: true }); g.emit(...word(g, ['ratchet', `The ${b.name} is loaded and strapped down.`], ['putdown', 'She knows you by now. One jump, and she is on the seat beside yours.']));
  },
  zone: (g, f) => { const p = f.box.at === 'cabin' || arrived(g) ? goal(g) : f.box; return { x: p.x, z: p.z, r: 26 }; },
  done: (g, f) => f.done,
  care: (g, f) => clamp(f.box.health, 0, 100),
  result: (g, f) => `The ${f.box.name} arrived at ${pct(f.box)}.`,
  target(g, f) {
    const b = f.box, p = goal(g), who = PEOPLE[p.who].name;
    if (tooFar(g, b)) return { x: g.heli.x, y: g.heli.y + 1, z: g.heli.z, label: `Get in and fly to the ${b.name}` };
    if (b.at === 'ground') return { x: b.x, y: b.y + 1, z: b.z, label: g.walk ? `The ${b.name}` : `Land near the ${b.name}` };
    if (b.at === 'cabin' && !(g.walk && arrived(g))) return { x: p.x, y: p.y + 2, z: p.z, label: `Bring it to ${who}` };
    if (b.at === 'cabin') return { x: g.heli.x, y: g.heli.y + 1, z: g.heli.z, label: 'Take the box out' };
    return arrived(g) ? { x: p.x, y: p.y + 2, z: p.z, label: `Hand it to ${who}` } : { x: g.heli.x, y: g.heli.y + 1, z: g.heli.z, label: 'Load it here' };
  },
  brief(g, f) {
    const b = f.box, e = errandOf(g), p = goal(g), who = PEOPLE[p.who].name, crew = crewHere(g, f);
    if (crew) return crew === 'load' ? `Someone here can load the ${b.name} and strap it down for you, or do it yourself.` : `${who} can take it from here, or carry it over yourself.`;
    if (g.walk) {
      if (tooFar(g, b)) return `The ${b.name} is at ${e.store}, too far to walk. Get back in, fly there and land near it.`;
      if (b.at === 'hand') return b.arms < 0.35 ? 'Your arms are getting tired. Set it down for a moment.' : arrived(g) ? `Carry it to ${who}. Set it down when your arms tire.` : far(b, g.heli) > NEAR * 2 ? 'That is a long way to carry it.' : 'Carry it to the side of the helicopter and load it.';
      if (b.at === 'ground') return far(g.walk, b) < LIFT ? `Lift the ${b.name}.${g.walk.hands ? ' Take it with both hands.' : ''}` : `Walk to the ${b.name}.`;
      if (arrived(g)) return `Take the ${b.name} out and carry it to ${who}.`;
      return b.tight < 1 ? `Strap the ${b.name} down${g.walk.hands ? ': take the end of the strap and pull' : ''}. A loose box slides when you lean, and breaks.` : 'Strapped tight. Get in.';
    }
    if (b.at === 'ground') return far(g.heli, b) < CREW && g.heli.grounded ? `Get out and fetch the ${b.name}. It is ${Math.round(far(g.heli, b))} m away.` : `The ${b.name} waits at ${e.store}. Land near it and get out.`;
    if (arrived(g)) return `You are ${Math.round(far(g.heli, p))} m from ${who}. Get out, or land closer.`;
    return far(g.heli, p) < 170 ? e.easy : b.tight < 1 ? `The ${b.name} is loose. Fly level, or land and pull the strap tight.` : `The ${b.name} sits tight. Fly it to ${who}.`;
  },
  gauge: (g, f) => ({ name: errandOf(g).short, whole: true, text: pct(f.box), extra: f.box.at === 'hand' || f.box.arms < 0.99 ? ['Arms', blocks(f.box.arms)] : null, bad: f.box.health < 70 || (f.box.at === 'cabin' && f.box.tight < 1) || (f.box.at === 'hand' && f.box.arms < 0.35) }),
};
