// The first guests of the scenic tour: they wait beside the pad, and the pilot brings them to the door on foot.
// They walk straight to wherever the pilot waved them from, so a bad spot leads them past the tail rotor. Works on a Game; no rendering.
import { TUNE as T } from './tuning.js';
import { AIRCRAFT } from './aircraft.js';
import { BASE, groundHeight } from './terrain.js';
import { noteSide, sill } from './errands.js';
import { says } from './story.js';

const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), away = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const size = g => AIRCRAFT[g.craft].look.scale;
const HOME = [[-13, 9], [-14.2, 10.6]].map(([x, z]) => ({ x: BASE.x + x, z: BASE.z + z }));
const WAVE = 0.7, SHOUT = 32; // m a raised hand has to travel, and from how far they see it

/** The tour that has to be fetched on foot: the scenic one, the first time. A replay boards by itself. */
export const fetching = g => g.current?.id === 'scenic' && !g.did('scenic') && !g.tour && !g.guests?.ready;
const newGuests = () => ({ all: HOME.map(p => ({ ...p, y: groundHeight(p.x, p.z), face: -Math.PI / 2, pace: 0 })), at: 'wait', calm: 1, belts: 0, ready: false, swing: 0 });
const atDoor = g => far(g.heli, g.walk) / (3.4 * size(g));
/** Behind the cabin, where the tail rotor turns. */
function behind(g, p) {
  const h = g.heli, k = size(g), dx = p.x - h.x, dz = p.z - h.z, x = dx * Math.cos(h.yaw) - dz * Math.sin(h.yaw), z = dx * Math.sin(h.yaw) + dz * Math.cos(h.yaw);
  return Math.abs(x) < 1.7 * k && z > 1.2 * k && z < 9 * k;
}
const wave = g => { g.guests.at = 'walk'; g.emit('wave', ''); };
const helpIn = g => { g.guests.at = 'in'; g.emit('putdown', 'Both are in. Now their belts.'); };
const close = g => atDoor(g) < 1 && g.guests.all.every(p => far(p, g.walk) < 4.2);
/** The two halves of the belt at hand, for a hand to join. */
export const beltAt = g => ({ tongue: sill(g, 0.5, -0.35), buckle: sill(g, 0.32, 0.2) });

export function guestWork(g) {
  const q = g.guests; if (!fetching(g) || !q) return [];
  if (q.at === 'wait') return far(g.walk, q.all[0]) < SHOUT ? [{ d: 0.1, label: 'Wave them over', ready: !behind(g, g.walk), act: wave }] : [];
  if (q.at === 'walk') return close(g) ? [{ d: 0.1, label: 'Help them in', ready: true, act: helpIn }] : [];
  return q.belts < 2 && atDoor(g) < 1 ? [{ d: 0.1, label: 'Buckle the belts', ready: true, act: g => buckle(g, 2) }] : [];
}
function buckle(g, n) { const q = g.guests; q.belts = Math.min(2, q.belts + n); g.emit('ratchet', q.belts > 1 ? 'Click. Both belts are on. Get in.' : 'Click. One more belt.'); }

/** Moves them about. Returns true at the moment the tour can begin. */
export function stepGuests(g, dt) {
  if (g.current?.id !== 'scenic') { g.guests = null; return false; }
  if (!fetching(g)) return false;
  const q = (g.guests ??= newGuests()), h = g.heli, w = g.walk, k = size(g); noteSide(g);
  if (!h.grounded || far(h, BASE) > 40) { if (q.at !== 'wait') Object.assign(q, newGuests(), { calm: q.calm }); return false; }
  if (!w) {
    if (q.at !== 'in') { for (const p of q.all) p.pace = 0; return false; }
    q.ready = true; g.nerves = 1.3 - 0.45 * q.calm - 0.15 * (q.belts / 2);
    return true;
  }
  if (w.hands) byHand(g, q);
  if (q.at !== 'walk') { for (const p of q.all) { p.pace = 0; p.face = Math.atan2(p.x - w.x, p.z - w.z); } return false; }
  let scared = false;
  q.all.forEach((p, i) => {
    const to = i ? q.all[i - 1] : w, d = far(p, to), v = d > (i ? 1.1 : 1.7) ? T.walkPace * 0.7 : 0;
    if (d > 0.01) { p.face = Math.atan2(p.x - to.x, p.z - to.z); p.x += (to.x - p.x) / d * v * dt; p.z += (to.z - p.z) / d * v * dt; }
    const r = far(p, h) || 0.01, room = 2 * k; if (r < room) { p.x = h.x + (p.x - h.x) / r * room; p.z = h.z + (p.z - h.z) / r * room; }
    p.y = groundHeight(p.x, p.z); p.pace = v ? 0.7 : 0; if (behind(g, p)) { scared = true; q.calm = Math.max(0, q.calm - 0.3 * dt); }
  });
  if (scared && !q.told) { q.told = true; says(g, 'guide', 'tail'); }
  return false;
}
/** A raised hand that waves, and the belt: take the tongue and bring it to the buckle. */
function byHand(g, q) {
  const H = g.walk.hands;
  if (q.at === 'wait') {
    const h = H.filter(Boolean).find(h => h.y > g.walk.y + 1.4);
    if (h && q.last) q.swing += Math.min(0.2, far(h, q.last)); else q.swing = 0;
    q.last = h ? { x: h.x, z: h.z } : null;
    if (q.swing > WAVE && far(g.walk, q.all[0]) < SHOUT) wave(g);
  }
  if (q.at !== 'in' || q.belts > 1 || atDoor(g) > 1.1) return;
  const { tongue, buckle: lock } = beltAt(g), h = H[q.hand ?? 0];
  if (q.hand === undefined || q.hand === null) { const i = H.findIndex(h => h?.grip && away(h, tongue) < 0.28); if (i >= 0) q.hand = i; } else if (!h?.grip) q.hand = null; else if (away(h, lock) < 0.2) { q.hand = null; buckle(g, 1); }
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
  if (q.at === 'walk') return q.all.some(p => behind(g, p)) ? 'They are behind the tail! Lead them away from it.' : close(g) ? 'Help them in.' : atDoor(g) < 1 ? 'Wait here until both are with you.' : 'Lead them to the door, around the nose.';
  return q.belts < 2 ? `Buckle their belts${w.hands ? ': take the tongue and bring it to the buckle' : ''}. Strapped in, they feel safer.` : 'Belts on. Get in.';
}
