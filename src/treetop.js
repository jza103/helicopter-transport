// The model helicopter in the treetop: its owner sits beside the pilot, leans out of the left door and picks it off the highest twigs.
// Works on a Game through `g.field`; there is no rendering here.
import { TUNE as T } from './tuning.js';
import { AIRCRAFT, downwash } from './aircraft.js';
import { trees, groundHeight, VALLEY } from './terrain.js';
import { useWorld } from './world.js';
import { turned } from './slingview.js';
import { call } from './lineman.js';
import { PLACES } from './calls.js';
import { PEOPLE } from './story.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const size = g => AIRCRAFT[g.craft].look.scale;
useWorld(VALLEY);
const topOf = (x, z) => { const t = trees.reduce((a, b) => (Math.hypot(b[0] - x, b[1] - z) < Math.hypot(a[0] - x, a[1] - z) ? b : a)); return { x: t[0], z: t[1], y: t[2] + t[3] + 0.35 }; };
/** What is stuck, and where. */
export const STUCK = [
  { name: 'model helicopter', kind: 'copter', ...topOf(236.8, 218.3), where: 'It is at the very top of the tallest tree, just east of here.' },
  { name: 'model glider', kind: 'glider', ...topOf(271.5, 458), where: 'My glider has been up on the hill south of here since Easter, east of your base.' },
];
const WEIGHT = 80, NEAR = 30, CLIMB_IN = 3, GET_OUT = 1.5, FALLEN = 25; // kg, m to land from the owner, s, s, % that a model is worth after the fall
/** Where the hand is, seen from the helicopter in its own size: right, up, towards the tail. The arm is out of the left door. */
export const ARM = [-1.75, 0.8, -0.55];
export const handOf = g => { const h = g.heli, k = size(g), o = turned(h, ...ARM.map(v => v * k)); return { x: h.x + o.x, y: h.y + o.y, z: h.z + o.z }; };
const arms = g => (g.crewLight ? 1.35 : 1);
const meet = () => PLACES.treetop;
/** The model as it hangs right now: treetops sway, more under a rotor. */
export const hangs = (g, o) => { const s = 0.07 + 0.15 * (o.wash ?? 0), t = g.time; return { x: o.x + s * Math.sin(t * 1.7), y: o.y, z: o.z + s * Math.cos(t * 1.3) }; };
function reach(g, o) {
  const p = handOf(g), q = hangs(g, o), h = g.heli, dx = q.x - p.x, dz = q.z - p.z, s = Math.sin(h.yaw), c = Math.cos(h.yaw), e = { right: dx * c - dz * s, up: q.y - p.y, ahead: -dx * s - dz * c };
  return { ...e, d: Math.hypot(e.right, e.up, e.ahead * 0.7) };
}
const valueOf = o => (o.fell ? FALLEN : 100 - 0.5 * o.loose);
const care = f => f.toys.reduce((n, o) => n + valueOf(o), 0) / f.toys.length;
const says = line => `${PEOPLE.modeler.name}: “${line}”`;

export const treetop = {
  start: () => ({ phase: 'board', held: 0, at: 0, toys: STUCK.map(o => ({ ...o, loose: 0, held: 0, got: false, fell: false, wash: 0, bumped: 0 })), begun: false, near: false, reach: null }),
  step(g, f, dt) {
    const h = g.heli, there = h.grounded && h.lever < 0.25 && !g.walk && far(h, meet()) < NEAR;
    if (f.phase !== 'board' && !h.cabin) Object.assign(f, { phase: 'board', held: 0, near: false, reach: null }); // after a crash
    if (f.phase === 'board') {
      f.held = there ? f.held + dt : 0; if (f.held < CLIMB_IN) return;
      h.cabin = WEIGHT; Object.assign(f, { phase: f.toys.some(o => !o.got && !o.fell) ? 'reach' : 'home', held: 0 });
      return g.emit('attach', says(`Buckled in, and the door is off. ${f.toys[f.at]?.where ?? 'Take me home.'}`));
    }
    if (f.phase === 'home') { f.held = there ? f.held + dt : 0; return; }
    const o = f.toys[f.at], e = (f.reach = reach(g, o)), over = h.y - o.y, close = Math.hypot(e.right, e.ahead);
    // The rotor wind shakes the twigs. A big helicopter blows harder.
    o.wash = clamp(1.4 - close / 7, 0, 1) * clamp(1.6 - Math.abs(over) / 12, 0, 1) * downwash(g.craft) * (h.grounded ? 0 : 1);
    o.loose += T.treeShake * o.wash * dt; o.bumped = Math.max(0, o.bumped - dt);
    const pace = Math.hypot(h.vx, h.vy, h.vz); f.near = e.d < T.grabReach * arms(g);
    if (e.d < 0.7 && pace > 2.2 && !o.bumped) { o.bumped = 2; o.loose += 14; g.emit('cargo-hit', says('Careful! You nearly knocked it down.')); }
    if (o.loose >= 100) { o.fell = true; o.ground = groundHeight(o.x + 1.6, o.z + 1); g.emit('cargo-lost', says('No! There it goes. I will pick up the pieces later.')); return this.next(g, f); }
    o.held = clamp(o.held + (f.near && pace < 2.2 ? dt : -dt * 0.4), 0, T.grabTime);
    if (f.near) f.begun = true;
    if (o.held >= T.grabTime) { o.got = true; g.emit('delivered', says(f.at ? 'Got it! Both of them. You are the best neighbor a pilot can have.' : 'I have it! Not even a scratch on the canopy.')); this.next(g, f); }
  },
  next(g, f) { f.at++; f.near = false; f.reach = null; f.held = 0; if (f.at < f.toys.length) g.emit('hint', says(f.toys[f.at].where)); else f.phase = 'home'; },
  zone: (g, f) => (f.phase === 'reach' ? null : { ...meet(), r: 9 }),
  done: (g, f) => f.phase === 'home' && f.held >= GET_OUT,
  care: (g, f) => care(f),
  result(g, f) { g.heli.cabin = 0; const n = f.toys.filter(o => o.got).length; return `${n === 2 ? 'Both models are' : n ? 'One model is' : 'No model is'} back in one piece. Condition ${Math.round(care(f))}%.`; },
  target(g, f) {
    if (f.phase !== 'reach') { const p = meet(); return { x: p.x, y: p.y + 2, z: p.z, label: f.phase === 'home' ? `Bring ${PEOPLE.modeler.name} back` : `Pick up ${PEOPLE.modeler.name}` }; }
    const o = f.toys[f.at]; return { x: o.x, y: o.y, z: o.z, label: `The ${o.name}` };
  },
  brief(g, f) {
    const name = PEOPLE.modeler.name, o = f.toys[f.at], e = f.reach;
    if (f.phase === 'board') return f.held > 0 ? `Stay down while ${name} climbs in on your left.` : `Land in the clearing, near ${name}.`;
    if (f.phase === 'home') return far(g.heli, meet()) < NEAR && g.heli.grounded ? 'Stay down while they climb out.' : `Bring ${name} back to the clearing.`;
    if (!e || Math.hypot(e.right, e.ahead) > 26) return `Fly to the ${o.name}. ${name} reaches out of the left door, so keep the treetop on your left.`;
    if (o.loose > 60) return says('It is coming loose! Back off, or take it now.');
    if (f.near) return says('I can touch it! Hold still.');
    if (e.up > 1.2) return says(`Too low, mind the trees! Up ${Math.round(e.up)} m.`);
    return says(`${call(e)}.`);
  },
  gauge(g, f) {
    if (f.phase === 'board') return null;
    const o = f.toys[f.at], e = f.reach;
    return { name: 'Models', text: `${Math.round(care(f))}%`, bad: !!o && o.loose > 50, extra: f.near ? ['Grip', `${Math.floor(100 * o.held / T.grabTime)}%`] : e && e.d < 30 ? ['To the model', `${e.d.toFixed(1)} m`] : undefined };
  },
};
