// The first guests of the scenic tour: they wait beside the pad, and the pilot brings them to the door on foot.
// They walk straight to wherever the pilot waved them from, so a bad spot leads them past the tail rotor. Works on a Game; no rendering.
import { TUNE as T } from './tuning.js';
import { AIRCRAFT } from './aircraft.js';
import { BASE, groundHeight } from './terrain.js';
import { noteSide } from './errands.js';
import { says } from './story.js';

const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const size = g => AIRCRAFT[g.craft].look.scale;
const HOME = [[-13, 9], [-14.2, 10.6]].map(([x, z]) => ({ x: BASE.x + x, z: BASE.z + z }));
const WAVE = 0.7, SHOUT = 32; // m a raised hand has to travel, and from how far they see it

/** The tour that has to be fetched on foot: the scenic one, the first time. A replay boards by itself. */
export const fetching = g => g.current?.id === 'scenic' && !g.did('scenic') && !g.tour && !g.guests?.ready;
const newGuests = () => ({ all: HOME.map(p => ({ ...p, y: groundHeight(p.x, p.z), face: -Math.PI / 2, pace: 0 })), at: 'wait', calm: 1, ready: false, swing: 0, stopped: -99 });
const atDoor = g => far(g.heli, g.walk) / (3.4 * size(g));
/** Where nobody walks: behind the cabin, where the tail rotor turns. In the helicopter's own measures, half as wide and from where to where behind the mast. */
export const TAIL = { half: 2, from: 1.2, to: 9.5 };
export function behind(g, p) {
  const h = g.heli, k = size(g), dx = p.x - h.x, dz = p.z - h.z, x = dx * Math.cos(h.yaw) - dz * Math.sin(h.yaw), z = dx * Math.sin(h.yaw) + dz * Math.cos(h.yaw);
  return Math.abs(x) < TAIL.half * k && z > TAIL.from * k && z < TAIL.to * k;
}
/** The guests are on their way, or waiting, on foot. */
export const walking = g => fetching(g) && g.guests?.at === 'walk';
/** Somebody was about to walk into the tail rotor: everybody stops, and it is said out loud. */
export function halt(g) {
  const q = g.guests;
  if (g.time - q.stopped > 1.5) { q.calm = Math.max(0, q.calm - 0.15); says(g, 'guide', 'tail'); }
  q.stopped = g.time;
}
/** The warning across the screen while somebody is held back. */
export const tailWarning = g => (walking(g) && g.time - g.guests.stopped < 1.2 ? 'Stop! Tail rotor. Go round by the nose' : '');
const wave = g => { g.guests.at = 'walk'; g.emit('wave', ''); };
const helpIn = g => { g.guests.at = 'in'; g.emit('putdown', 'Both are in and settled. Now get in yourself.'); };
const close = g => atDoor(g) < 1 && g.guests.all.every(p => far(p, g.walk) < 4.2);

export function guestWork(g) {
  const q = g.guests; if (!fetching(g) || !q) return [];
  if (q.at === 'wait') return far(g.walk, q.all[0]) < SHOUT ? [{ d: 0.1, label: 'Wave them over', ready: !behind(g, g.walk), act: wave }] : [];
  return q.at === 'walk' && close(g) ? [{ d: 0.1, label: 'Help them in', ready: true, act: helpIn }] : [];
}

/** Moves them about. Returns true at the moment the tour can begin. */
export function stepGuests(g, dt) {
  if (g.current?.id !== 'scenic') { g.guests = null; return false; }
  if (!fetching(g)) return false;
  const q = (g.guests ??= newGuests()), h = g.heli, w = g.walk, k = size(g); noteSide(g);
  if (!h.grounded || far(h, BASE) > 40) { if (q.at !== 'wait') Object.assign(q, newGuests(), { calm: q.calm }); return false; }
  if (!w) {
    if (q.at !== 'in') { for (const p of q.all) p.pace = 0; return false; }
    q.ready = true; g.nerves = 1.15 - 0.45 * q.calm;
    return true;
  }
  if (w.hands) byHand(g, q);
  if (q.at !== 'walk') { for (const p of q.all) { p.pace = 0; p.face = Math.atan2(p.x - w.x, p.z - w.z); } return false; }
  q.all.forEach((p, i) => {
    const to = i ? q.all[i - 1] : w, d = far(p, to), v = d > (i ? 1.1 : 1.7) ? Math.min(T.walkPace * 0.7, 4) : 0;
    if (d > 0.01) p.face = Math.atan2(p.x - to.x, p.z - to.z);
    const next = d > 0.01 ? { x: p.x + (to.x - p.x) / d * v * dt, z: p.z + (to.z - p.z) / d * v * dt } : { x: p.x, z: p.z };
    const r = far(next, h) || 0.01, room = 2 * k; if (r < room) { next.x = h.x + (next.x - h.x) / r * room; next.z = h.z + (next.z - h.z) / r * room; }
    p.pace = v ? 0.7 : 0;
    // They stop short of the tail rotor and wait there.
    if (v && behind(g, next) && !behind(g, p)) {
      // With the pilot ahead of the middle, the way round is forward along the side, and they take it.
      const ahead = { x: p.x - Math.sin(h.yaw) * v * dt, z: p.z - Math.cos(h.yaw) * v * dt };
      if ((w.x - h.x) * Math.sin(h.yaw) + (w.z - h.z) * Math.cos(h.yaw) < -3 * k && !behind(g, ahead)) Object.assign(next, ahead); else { p.pace = 0; return halt(g); }
    }
    p.x = next.x; p.z = next.z; p.y = groundHeight(p.x, p.z);
  });
  return false;
}
/** A raised hand that waves. */
function byHand(g, q) {
  const H = g.walk.hands;
  if (q.at === 'wait') {
    const h = H.filter(Boolean).find(h => h.y > g.walk.y + 1.4);
    if (h && q.last) q.swing += Math.min(0.2, far(h, q.last)); else q.swing = 0;
    q.last = h ? { x: h.x, z: h.z } : null;
    if (q.swing > WAVE && far(g.walk, q.all[0]) < SHOUT) wave(g);
  }
}

export function guestTarget(g) {
  const q = g.guests, h = g.heli, w = g.walk; if (!q || !w) return null;
  if (q.at === 'wait') { const p = q.all[0]; return { x: p.x, y: p.y + 2, z: p.z, label: 'Your guests' }; }
  return atDoor(g) < 1 ? null : { x: h.x, y: h.y + 1, z: h.z, label: 'Bring them to the door' };
}
export function guestBrief(g) {
  const q = g.guests, w = g.walk; if (!q) return '';
  if (!w) return g.pad?.id === 'base' && g.heli.lever < 0.25 ? 'Your two guests are waiting beside the pad. Get out and bring them to the door.' : 'Two guests are waiting at the base. Land there and fetch them.';
  if (q.at === 'wait') return `They walk straight to where you wave from. ${behind(g, w) ? 'Not here, behind the tail.' : 'Pick a spot ahead of the nose or on their side, so nobody passes the tail rotor.'}${w.hands ? ' Raise a hand and wave.' : ''}`;
  if (q.at === 'walk') return g.time - q.stopped < 4 ? 'They stopped short of the tail rotor. Walk round by the nose, so their way to you is clear.' : close(g) ? 'Help them in.' : atDoor(g) < 1 ? 'Wait here until both are with you.' : 'Lead them to the door, around the nose.';
  return 'Both are in. Get in.';
}
