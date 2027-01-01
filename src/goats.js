// The goats of the ranch in the meadow: driving the one with the bell with the wind of the rotor, and the kid that is missing at the end.
// Works on a Game through `g.field`; there is no rendering here. The kid is carried like the box of an errand (errands.js).
import { TUNE as T } from './tuning.js';
import { downwash } from './aircraft.js';
import { LEDGE, RANCH, SHED, VALLEY, groundHeight, inRanch, ranchAt, riverX } from './terrain.js';
import { hash, useWorld } from './world.js';
import { arrived, boxAt, crewHere, errand, tooFar } from './errands.js';
import { PLACES } from './calls.js';
import { BELL, PEOPLE, says } from './story.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
useWorld(VALLEY);
export const LIE = 7; // s a goat that fell over stays down
const HANK = PEOPLE.rancher.name, FAINT = 4, SPARE = 4, SNEAKS = 3; // % of patience for a goat that falls over, s in which it cannot fall again, and how many slip away
const JOIN = 24, LOST = 52, CROWD = 1.9; // m from the bell at which a goat joins, or loses her, and the room each one wants
/** Where the groups graze: the first one with the bell. */
export const BANDS = [{ x: 8, z: 42, n: 11, r: 10 }, { x: 28, z: -18, n: 6, r: 7, where: 'by the river' }, { x: -66, z: -20, n: 5, r: 6, where: 'on the slope in the west' }];
export const COUNT = BANDS.reduce((n, b) => n + b.n, 0);
/** The place of each goat inside the pen, in rows that leave the shed and the gate free. */
const SPOTS = Array.from({ length: COUNT }, (_, i) => ({ s: 8 + (i % 5) * 3.6 + hash(i, 6), w: -9 + Math.floor(i / 5) * 4.4 + hash(i, 7) * 2 }));
const fresh = (x, z, i, more) => ({ x, z, vx: 0, vz: 0, pace: 0, yaw: hash(i, 8) * 6.28, run: 0, down: 0, safe: 0, alert: 0, with: false, sneak: null, ...more });
/** The herd as it grazes before anybody has come: number 0 has the bell. */
export const scattered = () => BANDS.flatMap((b, n) => Array.from({ length: b.n }, (_, k) => { const a = k * 2.4, r = b.r * Math.sqrt(k / b.n), i = n * 11 + k; return fresh(b.x + Math.cos(a) * r, b.z + Math.sin(a) * r, i, { with: !n }); }));
/** The whole herd behind the bell, this far before the gate. */
export const mustered = s => scattered().map((o, i) => { const row = Math.ceil(i / 4); return Object.assign(o, ranchAt(s - row * 2.6, i ? (i % 4 - 1.5) * 3 : 0), { with: true }); });
/** All of them in the pen. */
export const penned = () => scattered().map((o, i) => Object.assign(o, ranchAt(SPOTS[i].s, SPOTS[i].w), { with: true }));

/* ---- Fences ---- */
const { deep, wide, gate, wing } = RANCH;
const RAILS = [[0, gate, 0, wide], [0, -gate, 0, -wide], [0, wide, deep, wide], [0, -wide, deep, -wide], [deep, -wide, deep, wide], [0, gate, ...wing], [0, -gate, wing[0], -wing[1]]], BAR = [0, -gate, 0, gate];
const inPen = p => p.s > 0.8 && p.s < deep && Math.abs(p.w) < wide;
export const isIn = o => inPen(inRanch(o.x, o.z));
/** Pushes a goat off every rail it touches, and around the shed. */
function fenced(f, o) {
  const p = inRanch(o.x, o.z); let moved = false;
  if (p.s > -18 && p.s < deep + 3 && Math.abs(p.w) < wide + 3) for (const [a, b, c, d] of f.shut ? [...RAILS, BAR] : RAILS) {
    const ls = c - a, lw = d - b, u = clamp(((p.s - a) * ls + (p.w - b) * lw) / (ls * ls + lw * lw), 0, 1), x = p.s - a - ls * u, y = p.w - b - lw * u, r = Math.hypot(x, y) || 0.01;
    if (r < 0.55) { p.s += x / r * (0.55 - r); p.w += y / r * (0.55 - r); moved = true; }
  }
  if (moved) Object.assign(o, ranchAt(p.s, p.w));
  const r = far(o, SHED); if (r < SHED.r + 0.3) { const k = (SHED.r + 0.3) / (r || 1); o.x = SHED.x + (o.x - SHED.x) * k; o.z = SHED.z + (o.z - SHED.z) * k; }
}
/** The way to the gate from anywhere outside, around the pen and its wings. */
function wayIn(p) {
  const side = Math.sign(p.w) || 1, off = Math.abs(p.w), [tip, out] = wing;
  if (p.s > deep - 1 && off < wide + 3) return ranchAt(deep + 2, side * (wide + 4));
  if (p.s > tip - 2 && (p.s > 0 || off > gate + p.s / tip * (out - gate))) return off < wide + 1 ? ranchAt(Math.min(p.s, -6), side * (wide + 3)) : ranchAt(tip - 4, side * (wide + 2));
  if (p.s <= tip - 2 && off > 4) return ranchAt(tip + 2, 0);
  return ranchAt(2.5, 0);
}

/** How far the rotor wind carries: a helicopter that blows harder does both from further away. */
export const reachOf = g => { const k = Math.sqrt(downwash(g.craft) / downwash('small')); return { shy: T.goatShy * k, faint: T.goatFaint * k }; };
const bleat = (g, o, high) => g.emit('baa', '', { x: o.x, y: groundHeight(o.x, o.z), z: o.z, high });
const loose = f => f.herd.filter(o => !isIn(o));

function drive(g, f, dt) {
  const h = g.heli, [lead] = f.herd, near = reachOf(g), heli = inRanch(h.x, h.z), calm = h.grounded && h.lever < 0.3, leadIn = isIn(lead), k = Math.min(1, 3 * dt);
  f.close = 99;
  f.herd.forEach((o, i) => {
    const p = inRanch(o.x, o.z), here = inPen(p), dx = o.x - h.x, dz = o.z - h.z, flat = Math.hypot(dx, dz) || 1, d = calm ? 999 : Math.hypot(flat, h.y - groundHeight(o.x, o.z)), push = clamp((near.shy - d) / (near.shy * 0.55), 0, 1) * (f.shut ? 0 : here ? 0.7 : 1);
    o.alert = clamp(o.alert + (d < near.shy * 1.7 ? 3 : -0.4) * dt, 0, 1); o.safe = Math.max(0, o.safe - dt); f.close = Math.min(f.close, d);
    let x = 0, z = 0; const to = (q, v) => { const l = far(o, q) || 1; x += (q.x - o.x) / l * v; z += (q.z - o.z) / l * v; };
    if (o.down > 0) { if ((o.down -= dt) <= 0) { o.down = 0; o.safe = SPARE; bleat(g, o, 1); } o.vx = o.vz = o.pace = 0; return; }
    if (d < near.faint && !o.safe && !f.shut) {
      o.down = LIE; o.vx = o.vz = o.pace = 0; f.patience = Math.max(0, f.patience - (g.time - (f.fright ?? -99) > 3 ? FAINT : 1)); f.fright = g.time; f.fell++; // one fright for many costs little more than for one
      bleat(g, o, 1.25);
      if ((f.told ?? -99) < g.time - 8) { f.told = g.time; g.emit('missed', f.fell === 1 ? `Too close! ${i ? 'A goat' : BELL} went stiff and fell over. It gets up again in a moment, but ${HANK} saw that.` : 'Too close. Another goat on its side.'); }
      return;
    }
    if (push > 0.05) f.begun = true;
    x += dx / flat * push * T.goatPace; z += dz / flat * push * T.goatPace;
    const gap = far(o, lead);
    if (o.sneak) {
      // It knows where the good grass is, until the wind turns it back or the herd comes by.
      if (push > 0.25 || (o.sneak.t -= dt) < 0) o.sneak = null; else to(o.sneak, far(o, o.sneak) > 2 ? 4.5 : 0);
    } else if (i && !here) {
      if (!o.with && gap < JOIN * (leadIn ? 1.9 : 1)) { o.with = true; if (f.begun) bleat(g, o, 1); }
      // Nobody is left behind once she is home.
      if (o.with && gap > LOST && !leadIn) { o.with = false; }
      if (o.with) { if (leadIn) to(wayIn(p), 5); else if (gap > 6) to(lead, clamp((gap - 6) / 8, 0, 1) * 0.95 * T.goatPace); }
    }
    // Hay smells good. Whoever moves in front of the gate finds the way in.
    if (!here && p.s > -26 && p.s <= 0.8 && Math.abs(p.w) < 3 - p.s * 0.75 && (push > 0 || (i && leadIn))) to(ranchAt(2.5, clamp(p.w, -1.2, 1.2)), 4);
    if (here && push > 0.3 && heli.s > p.s) to(ranchAt(-4, 0), 4); // wind from behind: out through the only hole there is
    if (here && push < 0.3) { const q = ranchAt(SPOTS[i].s, SPOTS[i].w), l = far(o, q); if (l > 1.5) to(q, Math.min(3, l)); }
    for (const q of f.herd) if (q !== o) { const l = far(o, q); if (l < CROWD) { x += (o.x - q.x) / (l || 1) * (CROWD - l) * 3; z += (o.z - q.z) / (l || 1) * (CROWD - l) * 3; } }
    // Not into the river, up the mountain, or out of the meadow.
    const shore = riverX(o.z) - 37; if (o.x > shore) x = Math.min(x, -1.5 * (o.x - shore)); if (o.x < -84) x = Math.max(x, 1.5 * (-84 - o.x)); if (o.z < -116) z = Math.max(z, 2); if (o.z > 84) z = Math.min(z, -2);
    const v = Math.hypot(x, z), top = v > 0.4 ? Math.min(1, T.goatPace * (i ? 1.12 : 0.92) / v) : 0;
    o.vx += (x * top - o.vx) * k; o.vz += (z * top - o.vz) * k; o.x += o.vx * dt; o.z += o.vz * dt; fenced(f, o);
    o.pace = Math.hypot(o.vx, o.vz); o.run += o.pace * dt;
    if (o.pace > 0.5) { const want = Math.atan2(o.vx, o.vz) - o.yaw; o.yaw += Math.atan2(Math.sin(want), Math.cos(want)) * Math.min(1, 7 * dt); }
  });
  f.in = f.herd.filter(isIn).length; f.join = f.herd.filter(o => o.with).length;
  if ((f.voice -= dt) < 0) { f.voice = 1.5 + Math.random() * 4; bleat(g, f.herd[Math.floor(Math.random() * COUNT)], 1); }
}
/** Now and then a goat at the edge decides that it has gone far enough. */
function slip(g, f, dt) {
  const [lead] = f.herd; if (f.sneaks >= SNEAKS || lead.pace < 1.5 || (f.next -= dt) > 0) return;
  f.next = T.goatSneak;
  const all = f.herd.filter((o, i) => i && o.with && !o.down && inRanch(o.x, o.z).s < -28 && far(o, lead) > 4); if (!all.length) return;
  const o = all[Math.floor(Math.random() * all.length)], side = Math.sign((o.x - lead.x) * lead.vz - (o.z - lead.z) * lead.vx) || 1, v = lead.pace;
  Object.assign(o, { with: false, sneak: { x: clamp(o.x + side * lead.vz / v * 34, -78, riverX(o.z) - 42), z: clamp(o.z - side * lead.vx / v * 34, -50, 78), t: 9 } });
  f.sneaks++; bleat(g, o, 1.1); g.emit('hint', `One of them slips away, ${o.sneak.x > lead.x ? 'east' : 'west'} of the herd. Turn it back, or fetch it later.`);
}

const kidOf = (g, f) => (f.box ??= errand.fresh(g));
const care = f => clamp(f.patience - (f.box ? (100 - f.box.health) * 0.5 : 0), 0, 100);
/** The group that is furthest from being with her, as one place. */
function stray(f) {
  const [lead] = f.herd, all = loose(f).filter(o => !o.with && o !== lead); if (!all.length) return null;
  const o = all.reduce((a, b) => (far(b, lead) < far(a, lead) ? b : a)), band = all.filter(q => far(q, o) < 20);
  return { x: band.reduce((n, q) => n + q.x, 0) / band.length, z: band.reduce((n, q) => n + q.z, 0) / band.length, n: band.length };
}
const ahead = (o, p) => { const a = Math.round(Math.atan2(p.x - o.x, o.z - p.z) / (Math.PI / 4)) + 8; return ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][a % 8]; };
const back = a => ahead({ x: 0, z: 0 }, a);

export const goats = {
  start: g => ({ phase: 'gather', herd: scattered(), patience: 100, fell: 0, begun: false, in: 0, join: BANDS[0].n, shut: false, wait: 0, sneaks: 0, next: T.goatSneak, voice: 2, close: 99, box: null, crew: g.did('goats'), done: false, pull: null }),
  step(g, f, dt) {
    drive(g, f, dt);
    if (f.phase === 'gather') {
      f.box = null; g.touchdown = 0; slip(g, f, dt);
      if (!f.shut) { if (f.in === COUNT) { f.shut = true; f.wait = 3; g.emit('good', 'The gate is shut behind the last one.'); } return; }
      if ((f.wait -= dt) > 0) return;
      Object.assign(f, { phase: 'kid' }); kidOf(g, f); g.emit('delivered', ''); return says(g, 'rancher', `Twenty, twenty-one, twenty-two. No, that is one short! The little one is missing. She climbs like the devil. Somebody heard her bleat across the river, up on the ledge above the burnt hillside.`);
    }
    if (!f.shut) Object.assign(f, { shut: true, herd: penned(), in: COUNT, join: COUNT }); // the developer tools can skip the herding
    const b = kidOf(g, f); errand.step(g, f, dt);
    if (!f.done && (f.cry = (f.cry ?? 3) - dt) < 0) { f.cry = 4 + Math.random() * 4; const p = b.at === 'ground' ? b : g.walk ? boxAt(g, b) : g.heli; g.emit('baa', '', { x: p.x, y: p.y, z: p.z, high: 1.7 }); }
  },
  tool: (g, f) => f.phase === 'kid' && !!crewHere(g, f), ready: () => true, label: (g, f) => errand.label(g, f), button: g => errand.button(g),
  zone: (g, f) => (f.phase === 'gather' ? (f.shut ? null : { ...ranchAt(wing[0] / 2, 0), r: 6 }) : f.box?.at === 'cabin' ? { x: PLACES.goats.x, z: PLACES.goats.z, r: 26 } : { x: LEDGE.x, z: LEDGE.z, r: 5 }),
  done: (g, f) => f.done,
  care: (g, f) => care(f),
  result: (g, f) => `${COUNT} goats and one kid are home. ${f.fell ? `${f.fell} fell over on the way.` : 'Not one of them fell over.'} ${HANK}’s patience ${Math.round(care(f))}%.`,
  target(g, f) {
    const p = PLACES.goats, [lead] = f.herd, on = (q, label) => ({ x: q.x, y: groundHeight(q.x, q.z) + 2.5, z: q.z, label });
    if (f.phase === 'kid') {
      const b = kidOf(g, f), heli = label => ({ x: g.heli.x, y: g.heli.y + 1, z: g.heli.z, label });
      if (tooFar(g, b)) return heli('Get in and fly to the kid');
      if (b.at === 'ground') return { x: b.x, y: b.y + 1.3, z: b.z, label: g.walk ? 'The kid' : 'Land beside the kid' };
      if (b.at === 'cabin') return g.walk && arrived(g) ? heli('Lift her out') : { x: p.x, y: p.y + 2, z: p.z, label: `Bring her to ${HANK}` };
      return arrived(g) ? { x: p.x, y: p.y + 2, z: p.z, label: `Hand her to ${HANK}` } : heli('Put her on the seat');
    }
    if (f.shut) return null;
    const q = stray(f);
    if (isIn(lead)) return q ? on(q, q.n > 1 ? `${q.n} goats are still out` : 'One goat is still out') : null;
    if (far(g.heli, lead) > 110 || !q) return on(far(g.heli, lead) > 110 ? lead : ranchAt(0, 0), far(g.heli, lead) > 110 ? `${BELL}, with the bell` : `Drive ${BELL} through the gate`);
    return on(q, `${q.n > 1 ? `${q.n} goats` : 'One goat'}: lead ${BELL} past`);
  },
  brief(g, f) {
    const h = g.heli, [lead] = f.herd;
    if (f.phase === 'kid') {
      const b = kidOf(g, f);
      if (crewHere(g, f)) return b.at === 'ground' ? 'She knows you by now. Whistle for her, or go and get her.' : `${HANK} can lift her out, or carry her over yourself.`;
      if (g.walk) {
        if (tooFar(g, b)) return 'The kid is on a ledge across the river, too far to walk. Get back in and fly there.';
        if (b.at === 'hand') return b.arms < 0.35 ? 'Your arms are getting tired. Put her down for a moment.' : arrived(g) ? `Carry her to ${HANK}.` : 'Carry her to the side of the helicopter and put her on the seat.';
        if (b.at === 'ground') return far(g.walk, b) < 1.7 ? `Pick her up.${g.walk.hands ? ' Take her with both hands.' : ''}` : 'Walk over to the kid.';
        return arrived(g) ? `Lift her out and carry her to ${HANK}.` : 'She is on the seat. Get in.';
      }
      if (b.at === 'ground') return h.grounded && far(h, b) < 30 ? 'Get out and fetch her.' : far(h, LEDGE) < 130 ? 'The ledge is only 10 m wide, and the mountain rises behind it. Come in slowly, and land softly.' : 'The kid is stuck on a ledge across the river, above the burnt hillside. Listen for her.';
      return arrived(g) ? `You are ${Math.round(far(h, PLACES.goats))} m from ${HANK}. Get out, or land closer.` : `She watches everything you do. Fly her home to ${HANK}, and land softly.`;
    }
    if (g.walk) return 'Goats run from a rotor, not from you. Get back in.';
    if (f.shut) return `All in! ${HANK} is counting.`;
    if (far(h, lead) > 130 && !isIn(lead)) return `Fly to the meadow west of the river and look for ${BELL}, the goat with the bell. A gold mark floats above her.`;
    if (f.close < reachOf(g).faint * 1.25) return 'Too close! Climb or back off, or they fall over.';
    const q = stray(f), to = isIn(lead) || !q ? ranchAt(0, 0) : q, who = isIn(lead) ? q ?? f.herd.find(o => !isIn(o)) : lead; if (!who) return '';
    const { s } = inRanch(h.x, h.z); if (f.in && s > 4) return 'You are behind the gate, and your wind blows them out again. Go around to the meadow side.';
    if (isIn(lead)) return q ? `${BELL} is in, but ${q.n > 1 ? `${q.n} goats` : 'one goat'} stayed out. Push ${q.n > 1 ? 'them' : 'it'} to the gate.` : 'The rest are on their way. Stay back and let them go in.';
    const l = far(h, who) || 1, m = far(who, to) || 1, behind = -((h.x - who.x) * (to.x - who.x) + (h.z - who.z) * (to.z - who.z)) / (l * m), goal = q ? `the ${q.n > 1 ? `${q.n} goats` : 'goat'} to the ${ahead(lead, q)}` : 'the gate';
    if (behind < 0.6) return `${BELL} runs away from you. To send her to ${goal}, get on her ${back({ x: who.x - to.x, z: who.z - to.z })} side.`;
    if (lead.pace < 0.8) return `Good place. Now come closer and lower, until ${BELL} starts to run towards ${goal}.`;
    return q ? `Good. Drive her past ${goal}, and they join her.` : f.join < COUNT ? 'Gently. Let the slow ones keep up.' : m < 45 ? 'Nearly there. Ease off and let them go in.' : 'All of them follow her. Now to the gate, straight and steady.';
  },
  gauge: (g, f) => (f.begun || f.phase === 'kid' ? { name: 'Patience', text: `${Math.round(care(f))}%`, bad: f.phase === 'gather' && f.herd.some(o => o.down), extra: f.phase === 'kid' ? null : ['In the pen', `${f.in} of ${COUNT}`] } : null),
};
