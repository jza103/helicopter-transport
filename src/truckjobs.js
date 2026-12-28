// Two jobs with trucks on the valley road: a flatbed with a landing pad on its back, and loads that have to stand just right on a
// flatbed and between the stakes of a logging truck. Each works on a Game through `g.field`; there is no rendering here.
import { TUNE as T } from './tuning.js';
import { AIRCRAFT } from './aircraft.js';
import { ORCHARD, VALLEY, groundHeight, roadX } from './terrain.js';
import { useWorld } from './world.js';
import { halfTurn } from './heavyjobs.js';
import { PEOPLE } from './story.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const at = (x, z) => ({ x, z, y: groundHeight(x, z) });

useWorld(VALLEY);

/* ---- Trucks ---- */
export const DECK = 1.2; // m, how high both beds are
/** A truck on the road, with its nose north (`way` -1) or south (1). Its place is the middle of its bed. */
export function onRoad(z, way) { const lean = (roadX(z + 2) - roadX(z - 2)) / 4; return { ...at(roadX(z), z), way, yaw: Math.atan2(-lean * way, -way), v: 0 }; }
/** Where something is as seen from the truck: to its right, and ahead. */
export function seenFrom(t, p) { const s = Math.sin(t.yaw), c = Math.cos(t.yaw), dx = p.x - t.x, dz = p.z - t.z; return { u: dx * c - dz * s, v: -dx * s - dz * c }; }
/** The other way round: a place on the truck, in the world. */
export function onTruck(t, u, v, up = 0) { const s = Math.sin(t.yaw), c = Math.cos(t.yaw); return { x: t.x + u * c - v * s, z: t.z - u * s - v * c, y: t.y + DECK + up }; }
/** Moves a truck along the road, and turns it round slowly at the end of its way. */
function roll(t, want, dt, pull = 2) {
  t.v += clamp(want - t.v, -3 * dt, pull * dt);
  const lean = (roadX(t.z + 2) - roadX(t.z - 2)) / 4; Object.assign(t, onRoad(t.z + t.way * t.v * dt / Math.hypot(1, lean), t.way), { v: t.v });
}
/** The bed as boxes that follow the bends, because every solid lies square to the map. */
function bed(g, t, half, long, up = 0, name = 'a truck') {
  const n = Math.ceil(long), s = Math.sin(t.yaw), c = Math.cos(t.yaw), boxes = (t.boxes ??= Array.from({ length: n }, () => ({ w: half * 2, d: long / n + 0.15, name })));
  boxes.forEach((b, i) => { const p = onTruck(t, 0, (i + 0.5) / n * long - long / 2); Object.assign(b, { x: p.x, z: p.z, top: t.y + DECK + up, vx: -s * t.v, vz: -c * t.v }); if (!g.movers.includes(b)) g.movers.push(b); });
}
const lift = (g, t) => { if (t.boxes) g.movers = g.movers.filter(m => !t.boxes.includes(m)); };

/* ---- Landing on a flatbed ---- */
export const PAD = { half: 1.7, long: 7 }; // m, the landing pad on the truck: from the middle to its side, and its length
const STOPS = [283, 150], ROUTE = [75, 392], TURN = 5; // where on the road it parks, between where it drives, s to turn round
const TANK = 55, FILL = 12, NEED = 3.6, ROWS = 5, COLS = 6, BLOCK = 14; // kg, kg/s, kg for one block of the orchard
const LOW = 5, HIGH = 16, WELL = 0.7, ENOUGH = 0.9, RIDE = 6; // m over the grass, the share that a block and the orchard need, s
const skids = g => AIRCRAFT[g.craft].look.scale; // m from the middle of the helicopter to a skid
const light = g => g.craft === 'small' || g.craft === 'medium';
const room = g => PAD.half - skids(g);
/** What a landing on the pad is worth: near the middle line, not too far along it, and soft. */
export const markOf = (g, { u, v }, into) => clamp(Math.round(100 - 40 * Math.abs(u) / room(g) - 12 * Math.max(0, Math.abs(v) - 0.8) - 30 * Math.max(0, into - 0.6)), 10, 100);
const sprayed = f => f.blocks.filter(b => b.got >= WELL).length / f.blocks.length;
const driving = f => f.phase === 'drive' || f.phase === 'ride';
const pct = v => `${Math.round(v)}%`;
const marks = f => (f.marks.length ? clamp(f.marks.reduce((n, m) => n + m, 0) / f.marks.length - 4 * f.slips, 0, 100) : 100);
/** Where the spray comes down right now. */
export const mist = g => { const h = g.heli, high = h.y - groundHeight(h.x, h.z), k = high * 0.05; return { x: h.x + h.vx * 0.3 + (g.wind?.x ?? 0) * k, z: h.z + h.vz * 0.3 + (g.wind?.z ?? 0) * k, r: 8.5, high }; };

export const flatbed = {
  start: () => ({
    phase: 'wait', truck: onRoad(STOPS[0], 1), stop: 0, turn: 0, marks: [], slips: 0, mix: 0, open: false, begun: false, still: 0, ride: 0, tries: 0,
    blocks: Array.from({ length: ROWS * COLS }, (_, i) => ({ ...at(ORCHARD.x + (i % COLS - (COLS - 1) / 2) * BLOCK, ORCHARD.z + (Math.floor(i / COLS) - (ROWS - 1) / 2) * BLOCK), got: 0 })),
  }),
  tool: (g, f) => f.phase === 'spray' && !g.heli.grounded, ready: (g, f) => f.open || (f.over && f.mix > 0),
  label: (g, f) => (f.open ? 'Stop spraying' : 'Spray'),
  button(g) { const f = g.field; f.open = !f.open; if (f.open) g.emit('release', ''); },
  step(g, f, dt) {
    const h = g.heli, t = f.truck, into = g.touchdown ?? 0;
    if (f.mix > 0 && !h.cabin) Object.assign(f, { mix: 0, open: false, phase: f.phase === 'spray' || f.phase === 'fill' ? 'wait' : f.phase }); // lost in a crash
    const p = seenFrom(t, h), on = h.grounded && Math.abs(p.u) <= PAD.half + 0.2 && Math.abs(p.v) <= PAD.long / 2 + 0.2 && h.y > t.y + DECK - 0.4, was = t.yaw;
    this.drive(g, f, on, dt); bed(g, t, PAD.half, PAD.long, 0, 'the truck');
    if (on) { const d = Math.atan2(Math.sin(t.yaw - was), Math.cos(t.yaw - was)); if (Math.abs(d) < 0.1) h.yaw += d; }
    if (!on) { f.still = 0; f.judged = false; f.into = null; } else { f.into ??= into; f.still = h.lever < 0.25 ? f.still + dt : 0; }
    if (on && f.still > 0.8 && !f.judged && ['wait', 'drive'].includes(f.phase)) this.judge(g, f, p);
    if (f.phase === 'fill') {
      if (on && h.lever < 0.25) { f.mix = Math.min(TANK, f.mix + FILL * dt); h.fuel = Math.min(g.spec.fuelMax, h.fuel + T.refuelRate * 0.5 * dt); }
      if (f.mix >= TANK || (!on && f.mix > 5)) { f.phase = 'spray'; g.emit('attach', f.mix >= TANK ? 'The tank is full. The orchard is west of the river.' : 'You left before the tank was full. It has to do.'); }
    }
    if (f.phase === 'spray') this.spray(g, f, dt);
    if (f.phase === 'ride') { if (!on) { f.phase = 'drive'; f.ride = 0; } else if (h.lever < 0.25) f.ride += dt; }
    h.cabin = f.mix;
  },
  /** Parked while it fills the tank, on its way to the next place while the pilot sprays, and at the end up and down the road. */
  drive(g, f, on, dt) {
    const t = f.truck;
    if (f.turn > 0) { // round it goes, with nobody on top
      f.turn -= dt; lift(g, t); const k = clamp(1 - f.turn / TURN, 0, 1); t.v = 0; t.yaw = f.from + Math.PI * k;
      if (f.turn <= 0) Object.assign(t, onRoad(t.z, -t.way), { boxes: t.boxes }); return;
    }
    if (driving(f)) {
      const end = t.way > 0 ? ROUTE[1] - t.z : t.z - ROUTE[0], stops = f.ride > RIDE - 2.5;
      roll(t, stops ? 0 : Math.min(T.truckPace, Math.max(0, end) * 0.6 + 0.2), dt, 1.2);
      if (end < 1 && !on && far(t, g.heli) > 9) { f.turn = TURN; f.from = t.yaw; } return;
    }
    const goal = STOPS[f.stop], left = (goal - t.z) * t.way;
    if (left < -1 && !on) { f.turn = TURN; f.from = t.yaw; return; }
    roll(t, on || f.phase === 'fill' ? 0 : clamp(left * 0.5, 0, 8), dt);
  },
  judge(g, f, p) {
    f.judged = true;
    if (!light(g)) return g.emit('miss', `${PEOPLE.grower.name}: “That is too heavy for my truck! Bring the Wren or the Mule.”`);
    if (Math.abs(p.u) > room(g) || Math.abs(p.v) > PAD.long / 2 - 0.8) { f.slips++; return g.emit('miss', `${Math.abs(p.u) > room(g) ? 'One skid hangs' : 'You hang'} over the edge. Lift off and try again.`); }
    const mark = markOf(g, p, f.into), good = mark >= 85 ? 'Right in the middle!' : mark >= 60 ? 'A good landing.' : 'You are on it.';
    f.marks.push(mark); f.begun = true;
    if (f.phase === 'drive') { f.phase = 'ride'; f.marks.push(mark); return g.emit('delivered', `${good} ${mark}%. Collective all the way down, and enjoy the ride.`); } // counts twice
    f.phase = 'fill'; g.emit('delivered', `${good} ${mark}%. They fill your tank and top up the fuel.`);
  },
  spray(g, f, dt) {
    const h = g.heli, a = (f.at = mist(g)), hit = a.high > LOW && a.high < HIGH ? f.blocks.filter(b => far(b, a) < a.r) : [];
    f.over = f.blocks.some(b => far(b, a) < a.r + 6); f.low = a.high <= LOW; f.high = a.high >= HIGH;
    if (h.grounded) f.open = false;
    if (f.open) { const kg = Math.min(f.mix, T.sprayFlow * dt); f.mix -= kg; for (const b of hit) b.got += kg / hit.length / NEED; }
    if (sprayed(f) >= ENOUGH) { Object.assign(f, { phase: 'drive', mix: 0, open: false }); return g.emit('delivered', `The orchard is done. ${PEOPLE.grower.name} is already on the way to the next field, and will not stop. Land on the truck while it drives.`); }
    if (f.mix <= 0.01) { Object.assign(f, { phase: 'wait', mix: 0, open: false, stop: 1 - f.stop }); g.emit('hint', 'The tank is empty. The truck has moved along the road, so look for it there.'); }
  },
  done: (g, f) => f.phase === 'ride' && f.ride >= RIDE && f.truck.v < 0.3,
  care: (g, f) => marks(f),
  result(g, f) { g.heli.cabin = 0; return `${f.marks.length - 1} landings, ${pct(marks(f))} on average${f.slips ? `, and ${f.slips} beside the mark` : ''}.`; },
  target(g, f) {
    if (f.phase === 'spray') { const b = f.blocks.filter(b => b.got < WELL).sort((a, b) => far(a, g.heli) - far(b, g.heli))[0]; return b && !f.open ? { x: b.x, z: b.z, y: b.y + 8, label: 'Not sprayed yet' } : null; }
    const t = f.truck; return f.phase === 'ride' || f.phase === 'fill' ? null : { x: t.x, z: t.z, y: t.y + DECK + 1.5, label: f.phase === 'drive' ? 'Land on it while it drives' : 'Land on the truck' };
  },
  brief(g, f) {
    const t = f.truck, h = g.heli, d = far(h, t), who = PEOPLE.grower.name;
    if (!light(g)) return `${who}’s truck cannot carry the ${AIRCRAFT[g.craft].name}. Land at a pad and change to the Wren or the Mule.`;
    if (f.phase === 'fill') return `Stay on the truck, collective down. The tank is ${pct(100 * f.mix / TANK)} full.`;
    if (f.phase === 'ride') return 'Collective down, and stay where you are. The truck slows down now.';
    if (f.phase === 'spray') {
      if (far(h, ORCHARD) > 75) return 'Fly to the orchard west of the river.';
      if (f.low) return 'Too low. Your skids are in the branches, and the spray never gets under the leaves.';
      if (f.high) return 'Too high. The spray drifts away. 7 to 14 m above the grass is good.';
      return f.open ? (Math.hypot(h.vx, h.vz) > 21 ? 'Too fast. The spray lands too thin.' : 'Good. Follow the rows, and turn outside the trees.') : 'Line up with a row of trees, then press Spray.';
    }
    if (f.judged) return 'Lift off a little, move over the middle of the bed, and set it down again.';
    if (f.turn > 0) return `${who} is turning the truck round. Wait beside the road.`;
    if (h.grounded) return f.phase === 'drive' ? 'The truck is on the road. Take off and catch up with it.' : 'Your landing pad is the bed of a truck on the valley road, east of the river.';
    const { u, v } = seenFrom(t, h);
    if (d > 45) return f.phase === 'drive' ? 'Come up behind the truck, over the road, and match its speed.' : t.v > 1 ? 'The truck is still moving to its next place.' : 'Land on the bed of the truck. Skids along it, one on each side of the yellow line.';
    if (d < 6 && h.y < t.y + 9) { const say = [Math.abs(u) > 0.3 && `${Math.abs(u).toFixed(1)} m too far ${u > 0 ? 'right' : 'left'}`, Math.abs(v) > 1 && `${Math.abs(v).toFixed(0)} m too far ${v > 0 ? 'forward' : 'back'}`].filter(Boolean); return say.length ? `Seen from the truck: ${say.join(', ')}.` : 'Right above it. Let it down gently.'; }
    if (f.phase !== 'drive') return 'Slowly. The bed is only a little wider than your skids.';
    const ahead = -(h.vx * Math.sin(t.yaw) + h.vz * Math.cos(t.yaw)) - t.v;
    return Math.abs(ahead) < 1.5 ? 'Same speed as the truck. Now move over it, and come down.' : `You are ${Math.round(Math.abs(ahead) * 3.6)} km/h ${ahead > 0 ? 'faster' : 'slower'} than the truck.`;
  },
  gauge: (g, f) => ({ name: 'Landings', text: f.marks.length ? pct(marks(f)) : 'none yet', bad: marks(f) < 60, extra: f.phase === 'spray' || f.phase === 'fill' ? ['In the tank', `${Math.round(f.mix)} kg`] : ['Orchard', pct(100 * sprayed(f) / ENOUGH > 100 ? 100 : 100 * sprayed(f) / ENOUGH)] }),
};

/* ---- Loading a flatbed and a logging truck ---- */
/** The two trucks: which loads they take, how wide and long the bed is, and the places on it: right, ahead, up. */
const TRUCKS = [
  { id: 'flat', name: 'flatbed', half: 1.4, long: 9.6, spots: [[0, 3.1, 0], [0, 0, 0], [0, -3.1, 0]], goes: 60 },
  { id: 'logs', name: 'logging truck', half: 1.2, long: 8.4, spots: [[-0.62, 0, 0], [0.62, 0, 0], [0, 0, 0.95]], goes: 45 },
];
export const PARKED = { flat: onRoad(300, 1), logs: onRoad(256, -1) };
export const STAKES = { side: 1.4, high: 1.9 }; // m from the middle, and above the bed
const TAG = 3.6, NEAR = 3, SQUARE = 0.3, STRAP = 3; // m above the bed where the crew reaches the tag lines, m from the place, rad, s
const kindOf = c => (c.kind === 'bundle' ? 'logs' : 'flat');
const truckOf = (f, c) => f.trucks.find(t => t.id === kindOf(c));
const free = t => t.spots.map((s, i) => i).filter(i => !t.on.includes(i));
/** The free place on its truck that a load is nearest to, and how far off it is. Logs may come in anywhere between the stakes. */
function aim(f, c) {
  const t = truckOf(f, c), p = seenFrom(t, c); if (!free(t).length) return null;
  const i = t.id === 'logs' ? free(t)[0] : free(t).sort((a, b) => Math.abs(p.v - t.spots[a][1]) - Math.abs(p.v - t.spots[b][1]))[0], [u, v] = t.spots[i], du = t.id === 'logs' ? p.u : p.u - u, dv = p.v - v;
  return { t, i, p, du, dv, off: Math.hypot(du, dv), askew: halfTurn(c.yaw, t.yaw), high: c.y - t.y - DECK };
}
/** What a place on the truck is worth: 100 within a hand of it. */
export const worth = (logs, du, dv) => Math.round(clamp(100 - 42 * Math.max(0, (logs ? Math.abs(dv) * 0.8 : Math.hypot(du, dv)) - 0.3), 20, 100));
const holds = a => (a.t.id === 'logs' ? Math.abs(a.du) < STAKES.side - 0.2 && Math.abs(a.dv) < 1.6 : Math.abs(a.du) < 0.95 && Math.abs(a.dv) < 1.55) && Math.abs(a.askew) < SQUARE;
const total = (g, f) => clamp(f.marks.length ? f.marks.reduce((n, m) => n + m.mark * m.c.health / 100, 0) / f.marks.length - 5 * f.falls : 100, 0, 100);
const say = (n, [more, less]) => (Math.abs(n) < 0.3 ? '' : `${Math.abs(n).toFixed(1)} m ${n > 0 ? less : more}`);
/** Which way it has to go, as the pilot sees it. */
function guide(g, a) {
  const h = g.heli, goal = onTruck(a.t, ...(a.t.id === 'logs' ? [0, 0] : a.t.spots[a.i])), c = g.carry, dx = goal.x - c.x, dz = goal.z - c.z, s = Math.sin(h.yaw), k = Math.cos(h.yaw);
  return [say(dx * k - dz * s, ['left', 'right']), say(-dx * s - dz * k, ['back', 'forward'])].filter(Boolean).join(', ');
}

export const loading = {
  start: () => ({ trucks: TRUCKS.map(t => ({ ...t, ...PARKED[t.id], on: [], strap: 0, gone: 0 })), marks: [], falls: 0, had: null }),
  step(g, f, dt) {
    const c = g.carry;
    for (const t of f.trucks) {
      // A save or a test flight only knows that a load has arrived.
      for (const o of g.cargo) if (o.delivered && !f.marks.some(m => m.c === o) && kindOf(o) === t.id) this.place(f, t, o, free(t)[0], 0, 85);
      if (t.on.length === 3 && t.gone < t.goes) { if ((t.strap += dt) > STRAP) { if (!t.told) { t.told = true; g.emit('hint', `The ${t.name} is strapped up and off it goes.`); } const z = t.z; roll(t, clamp((t.goes - t.gone) * 0.5, 0.3, 8), dt); t.gone += Math.abs(t.z - z); } } else t.v = 0;
      bed(g, t, t.half, t.long, t.id === 'logs' && t.on.length > 1 ? 0.95 : 0, `the ${t.name}`);
      for (const m of f.marks) if (m.t === t) Object.assign(m.c, onTruck(t, m.u, m.v, m.up), { yaw: t.yaw });
    }
    f.aim = c ? aim(f, c) : null; f.help = false;
    if (c && f.aim) {
      const a = f.aim, pace = Math.hypot(c.vx, c.vz, c.vy);
      // The crew has hold of the tag lines and turns it until it lies along the bed.
      if (a.off < NEAR && a.high > 0.05 && a.high < TAG && pace < T.tagCalm) { f.help = true; c.yaw += clamp(a.askew, -T.tagTurn * dt, T.tagTurn * dt); }
      this.stakes(g, a, c);
    }
    if (f.had && !c && !f.had.lost) this.settle(g, f, f.had, dt); else f.had = c ?? null;
  },
  /** Steel stakes keep the logs in, and are in the way of whoever comes from the side. */
  stakes(g, { t, p, high }, c) {
    if (t.id !== 'logs' || high > STAKES.high || high < -0.6 || Math.abs(p.v) > 4.4) return;
    const side = Math.sign(p.u) || 1, out = Math.abs(p.u) - STAKES.side; if (Math.abs(out) > 0.55) return;
    const way = out > 0 ? side : -side, cos = Math.cos(t.yaw), sin = Math.sin(t.yaw), into = -(c.vx * cos - c.vz * sin) * way; if (into <= 0) return;
    c.vx += cos * way * into * 1.3; c.vz -= sin * way * into * 1.3; g.knock(c, into, 'the stakes');
  },
  place(f, t, c, i, dv, mark) { const [u, v, up] = t.spots[i]; t.on.push(i); f.marks.push({ c, t, u: t.id === 'logs' ? u : u + (c.off ?? 0), v: v + dv, up, mark }); c.delivered = true; },
  /** Let go: it stays if it lies well, and otherwise rolls off beside the truck. */
  settle(g, f, c, dt) {
    if (!c.onGround || Math.hypot(c.vx, c.vz) > 0.6) { f.wait = (f.wait ?? 0) + dt; if (f.wait > 12) { f.had = null; f.wait = 0; } return; }
    f.had = null; f.wait = 0;
    const t = f.trucks.find(t => { const p = seenFrom(t, c); return Math.abs(p.u) < t.half + 0.15 && Math.abs(p.v) < t.long / 2 + 0.2 && c.y > t.y + 0.6; }); if (!t) return;
    const a = t.id === kindOf(c) ? aim(f, c) : null;
    if (a && holds(a)) {
      const mark = worth(t.id === 'logs', a.du, a.dv); c.off = t.id === 'logs' ? 0 : a.du; this.place(f, t, c, a.i, a.dv, mark);
      const n = g.cargo.filter(o => !o.delivered).length;
      return g.emit('delivered', `${mark >= 90 ? 'That lies just right' : mark >= 65 ? 'That will hold' : 'Not pretty, but it is on'}: ${mark}%.${n ? ` ${n} more to go.` : ''}`);
    }
    const p = seenFrom(t, c), side = Math.sign(p.u) || 1, down = onTruck(t, side * (t.half + 2.6), clamp(p.v, -4, 4)); f.falls++;
    Object.assign(c, at(down.x, down.z), { vx: 0, vy: 0, vz: 0 }); if (g.options.damage) c.health = Math.max(20, c.health - 12 * T.cargoFragile * (c.tough ?? 1)); g.run.worst = Math.min(g.run.worst, c.health);
    g.emit('cargo-hit', `${!a ? 'That belongs on the other truck, so they took it down again' : Math.abs(a.askew) >= SQUARE ? 'It lay askew and slid off' : 'Too far from its place, so it slid off'}. It is beside the truck.`);
  },
  done: (g, f) => f.trucks.every(t => t.on.length === 3) && f.trucks.every(t => t.gone > 20),
  care: (g, f) => total(g, f),
  result: (g, f) => `Six loads in place, ${pct(total(g, f))} on average${f.falls ? `, and ${f.falls} slid off` : ''}.`,
  target(g, f) {
    const c = g.carry;
    if (c) { const a = f.aim; if (!a) return null; const p = onTruck(a.t, ...a.t.spots[a.i]); return { ...p, label: `Set it on the ${a.t.name}` }; }
    const o = g.cargo.filter(o => !o.delivered).sort((a, b) => (kindOf(a) !== kindOf(b) ? (kindOf(a) === 'flat' ? -1 : 1) : far(a, g.heli) - far(b, g.heli)))[0];
    return o ? { x: o.x, z: o.z, y: o.y + (o.tall ?? 1.2), label: `Pick up the ${o.name}, ${o.mass} kg`, heavy: o.mass > g.canLift() } : null;
  },
  brief(g, f) {
    const c = g.carry, a = f.aim, left = g.cargo.filter(o => !o.delivered);
    if (!left.length) return 'All six are on. The trucks are on their way.';
    if (!c) return left.some(o => o.kind !== 'bundle') ? 'The loads lie on the west bank, where the old bridge used to end. Three go on the flatbed, three bundles of logs on the logging truck.' : 'Now the logs. They go in lengthwise, between the stakes of the logging truck.';
    if (!a) return '';
    if (a.off > 12) return `Bring the ${c.name} to the ${a.t.name} on the road, ${a.t.id === 'logs' ? 'and stay above the stakes' : 'low and slow'}.`;
    if (c.onGround && a.high > -0.4) return holds(a) ? `It lies well: ${worth(a.t.id === 'logs', a.du, a.dv)}%. Press Release.` : Math.abs(a.askew) >= SQUARE ? 'Crew: “It lies askew. Lift it a little, and we will turn it.”' : `Crew: “Lift it again. ${guide(g, a)}.”`;
    if (a.off > NEAR) return `Crew: “${guide(g, a)}.”`;
    if (a.high >= TAG) return `Crew: “Right above us. Down ${Math.max(1, Math.round(a.high - 1.5))} m, then hold it, and we take the tag lines.”`;
    if (!f.help) return 'Crew: “It swings too much for us. Hold it still.”';
    if (Math.abs(a.askew) > 0.08) return 'Crew: “We have it. Hold it there while we turn it.”';
    const way = guide(g, a); return way ? `Crew: “It is straight. ${way}, then down.”` : 'Crew: “Perfect. Straight down.”';
  },
  gauge(g, f) {
    const a = f.aim, near = a && a.off < 12;
    return { name: 'On the trucks', text: `${f.marks.length}/6`, bad: near && !holds(a) && a.high < 0.5, extra: near ? ['To its place', `${(a.t.id === 'logs' ? Math.hypot(a.du, a.dv) : a.off).toFixed(1)} m`] : ['Placed', f.marks.length ? pct(total(g, f)) : 'none yet'] };
  },
};
