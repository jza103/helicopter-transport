// Jobs that only the Bison can do: long loads on two hooks, and loading over the rear ramp with
// the back wheels on a ledge. Each works on a Game through `g.field`; there is no rendering here.
import { TUNE as T } from './tuning.js';
import { AIRCRAFT } from './aircraft.js';
import { massOf } from './flight.js';
import { REFUGE } from './arctic.js';
import { discomfort } from './missions.js';
import { callOut } from './snow.js';
import { floorAt } from './maps.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const DEG = 180 / Math.PI;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
/** From one heading to another for something that fits either way round, at most a quarter turn. */
export const halfTurn = (from, to) => { const a = wrap(to - from); return Math.abs(a) > Math.PI / 2 ? a - Math.sign(a) * Math.PI : a; };

/* ---- Two hooks ---- */
const LINED_UP = 0.35; // rad between the helicopter and a long load where both hooks still reach
/** Why this helicopter cannot take a load right now, apart from its weight and the pace. */
export function hooksMiss(g, c) {
  if (!c?.long) return '';
  if (!AIRCRAFT[g.craft].hooks) return 'This load is too long for one hook. It takes the Bison, which has two';
  return Math.abs(halfTurn(g.heli.yaw, c.yaw)) > LINED_UP ? 'Turn the helicopter in line with the load, so both hooks reach' : '';
}
/** The middle and both ends of a long load. */
export const partsOf = c => (c.long ? [0, 0.5, -0.5].map(k => ({ x: c.x + Math.sin(c.yaw) * c.long * k, z: c.z + Math.cos(c.yaw) * c.long * k })) : [c]);
/** Two lines pull a long load round after the helicopter. It comes late and swings a little past, but never spins. */
export function turnLoad(g, c, dt) {
  const held = clamp(g.tension / (c.mass * T.gravity), 0, 1.3);
  c.yawV += (halfTurn(c.yaw, g.heli.yaw) * T.loadTurn - c.yawV * T.loadTurn * 0.55) * held * dt;
  if (c.onGround) c.yawV *= Math.exp(-6 * dt);
  c.yaw += c.yawV * dt;
}

const STRAIGHT = 0.17, LOW = 3; // rad off that still fits, and m above the place where the crew takes hold
const placeOf = (g, c) => g.current.spots[g.cargo.indexOf(c)];
const waiting = g => g.cargo.filter(c => !c.delivered);
const around = v => Math.round(Math.abs(v) * DEG);
export const homes = {
  dark: () => 0,
  start: () => ({}),
  step(g, f, dt) {
    for (const c of g.cargo) {
      if (c.delivered || c.lost) continue;
      const to = placeOf(g, c), off = far(c, to), turn = halfTurn(c.yaw, to.yaw), low = c.y - to.y, slow = Math.hypot(c.vx, c.vz);
      // People on tag lines help with the last bit, both sideways and round.
      if (c === g.carry && !c.onGround && off < 5 && low < LOW && slow < 1.8) {
        c.vx += ((to.x - c.x) * 0.5 - c.vx * 0.4) * dt; c.vz += ((to.z - c.z) * 0.5 - c.vz * 0.4) * dt;
        if (Math.abs(turn) < 0.6) c.yawV += (turn * 0.9 - c.yawV * 0.6) * dt;
      }
      c.held = c.onGround && off < to.r && Math.abs(turn) < STRAIGHT && slow < 0.5 ? (c.held ?? 0) + dt : 0;
      if (c.held < T.boltTime) continue;
      c.delivered = true; if (off > to.r / 2) g.run.inside = false;
      if (c === g.carry) g.letGo();
      const left = waiting(g).length;
      g.emit('delivered', `The ${c.name} is fixed in place and unhooked.${left ? ` ${left} more to go.` : ''}`);
    }
  },
  zone: g => { const c = g.carry, to = c && placeOf(g, c); return to && { x: to.x, z: to.z, r: to.r, y: to.y }; },
  done: g => g.cargo.length > 0 && !waiting(g).length,
  care: () => null,
  result: g => `Everything arrived at ${Math.floor(g.run.worst)}% or better.`,
  target(g) {
    const c = g.carry; if (c) { const to = placeOf(g, c); return { x: to.x, z: to.z, y: to.y + 1, label: `Set the ${c.name} down here` }; }
    if (!AIRCRAFT[g.craft].hooks) return { ...g.home, label: 'Land and take the Bison' };
    const o = waiting(g).filter(o => !o.lost).sort((a, b) => far(a, g.heli) - far(b, g.heli))[0];
    return o ? { x: o.x, z: o.z, y: o.y + o.tall, label: `Pick up the ${o.name}, ${o.mass} kg`, heavy: o.mass > g.canLift() } : null;
  },
  brief(g) {
    const c = g.carry, h = g.heli;
    if (!AIRCRAFT[g.craft].hooks) return 'These loads need two hooks. Land on a pad with a fuel crew, open the Hangar and take the Bison.';
    if (!c) {
      const o = waiting(g).filter(o => !o.lost && far(o, h) < 25)[0];
      if (!o) return 'The flood took the bridge and the houses. New ones are ready at the bridge site: one bridge section and two houses, in any order.';
      return hooksMiss(g, o) ? `Turn ${around(halfTurn(h.yaw, o.yaw))}° to the ${halfTurn(h.yaw, o.yaw) > 0 ? 'left' : 'right'}, in line with the ${o.name}.` : `In line with the ${o.name}. Lower both hooks onto it.`;
    }
    const to = placeOf(g, c), off = far(c, to), turn = halfTurn(c.yaw, to.yaw), low = c.y - to.y;
    if (c.held > 0) return 'Hold it there while the crew fixes it in place. They will unhook it.';
    if (off > 60) return 'Two hooks keep it in line with your nose, so it cannot spin. It turns late, so turn slowly.';
    if (Math.abs(turn) > STRAIGHT * 0.7 && (off < 30)) return `Turn ${around(turn)}° to the ${turn > 0 ? 'left' : 'right'}, and give the load time to follow.`;
    if (off > to.r * 0.6) return `Crew: “${Math.max(1, Math.round(off))} m ${callOut({ x: c.x, z: c.z, yaw: h.yaw }, to)}${low > 6 ? '' : ', slowly'}.”`;
    return c.onGround ? 'Crew: “Hold it still.”' : `Crew: “Right above it. Down ${Math.max(1, Math.round(low))} m.”`;
  },
  gauge(g) { const c = g.carry, to = c && placeOf(g, c); if (!to) return null; const turn = around(halfTurn(c.yaw, to.yaw)); return { name: 'Load turned', text: `${turn}° off`, bad: turn > STRAIGHT * DEG, extra: ['Left', `${waiting(g).length}`] }; },
};

/* ---- Rear ramp ---- */
export const RAMP = 5.5; // m from the middle of the helicopter back to its rear wheels
export const HIKERS = 12, CAT = 1400; // people, and the kg of their snowcat
const WEIGHT = 90, STEP_ON = 0.9, DRIVE = 5, UNLOAD = 3; // kg each, s each, s for the snowcat, s
const DIPS = -0.2; // rad the nose may hang before the ramp gets too steep to walk on
const FULL = HIKERS * WEIGHT + CAT;
/** Where the rear wheels are. */
export const rampAt = h => ({ x: h.x + Math.sin(h.yaw) * RAMP * Math.cos(h.pitch), z: h.z + Math.cos(h.yaw) * RAMP * Math.cos(h.pitch), y: h.y - RAMP * Math.sin(h.pitch) });
/** 0 when the tail points straight at the ledge, from either side. */
const outward = h => halfTurn(h.yaw, 0);
/** Rear wheels on a ledge while the rest hangs over the drop. The weight they carry pulls the nose down. */
function perch(g, f, dt) {
  const h = g.heli, p = rampAt(h), floor = floorAt(g, p.x, p.z, p.y + 0.6);
  f.off = Math.hypot(Math.max(0, Math.abs(p.x - REFUGE.x) - REFUGE.w / 2), Math.max(0, Math.abs(p.z - REFUGE.z) - REFUGE.d / 2));
  f.high = p.y - REFUGE.y;
  f.weight = 0;
  if (h.grounded || g.crashed || p.y > floor + 0.03 || f.off > 0) return;
  const into = -(h.vy - RAMP * h.pitchV);
  if (!f.touch) {
    if (into > T.crashSpeed) return g.crash('The tail hit the ledge too fast.');
    if (into > T.softTouch) { g.hurt((into - T.softTouch) * 11, 'Hard contact with the ledge'); if (g.crashed) return; } else g.emit('touch', '');
  }
  f.touch = 0.25;
  h.y += Math.max(0, floor - p.y); h.vy = Math.max(0, h.vy);
  const share = clamp(1 - h.thrust / (T.gravity * massOf(h)), 0, 1), grip = Math.exp(-(1 + 45 * share) * dt);
  f.weight = share * massOf(h);
  h.vx *= grip; h.vz *= grip; h.yawV *= grip;
  h.pitchV -= T.rampTip * share * dt;
}
export const ramp = {
  restart: true, dark: () => 0,
  start: () => ({ phase: 'up', aboard: 0, cat: 0, next: 0, calm: 100, touch: 0, off: 99, high: 99, weight: 0, held: 0, slips: 0 }),
  step(g, f, dt) {
    const h = g.heli;
    f.touch = Math.max(0, f.touch - dt);
    if (f.phase === 'home') {
      f.calm -= (discomfort(g) * 0.5) * dt + Math.max(0, (g.touchdown ?? 0) - 1.2) * 6; g.touchdown = 0;
      f.held = g.pad?.id === 'base' && h.lever < 0.25 ? f.held + dt : 0;
    } else {
      perch(g, f, dt); if (g.crashed) return;
      const steady = f.touch > 0 && AIRCRAFT[g.craft].ramp && Math.abs(outward(h)) < 0.4 && Math.hypot(h.vx, h.vz) < 0.7 && h.pitch > DIPS, was = f.on;
      f.on = steady;
      if (was && !steady && f.aboard && f.calm > 0) {
        f.calm -= 7; f.slips++;
        // Nobody drives onto a ramp that moves.
        if (f.cat) { f.cat = 0; h.cabin = f.aboard * WEIGHT; }
        g.emit('missed', 'The ramp moved, so everyone stepped back. Hold it still.');
      }
      if (steady) {
        if (f.aboard < HIKERS) {
          if ((f.next += dt) >= STEP_ON) { f.next = 0; f.aboard++; h.cabin = f.aboard * WEIGHT; g.emit(f.aboard === HIKERS ? 'attach' : 'click-off', f.aboard === HIKERS ? 'All twelve are in. Now the snowcat drives on, so add power as it gets heavier.' : ''); }
        } else {
          f.cat = Math.min(1, f.cat + dt / DRIVE); h.cabin = HIKERS * WEIGHT + CAT * f.cat;
          if (f.cat === 1) { f.phase = 'home'; f.on = false; g.touchdown = 0; g.emit('delivered', 'Snowcat on board and chained down. Lift straight up and forward, then take them home.'); }
        }
      } else f.next = 0;
    }
    if (f.calm <= 0) { h.cabin = 0; g.emit('job-failed', 'The ramp moved too often, and nobody dares to board. Try again from the village.'); g.placeAtPad('base'); }
  },
  zone: (g, f) => (f.phase === 'home' ? { ...g.home, r: 9 } : null),
  done: (g, f) => f.phase === 'home' && f.held >= UNLOAD,
  care: (g, f) => clamp(f.calm, 0, 100),
  result(g, f) { g.heli.cabin = 0; return `Calm at ${Math.round(clamp(f.calm, 0, 100))}%, ${f.slips ? `and the ramp slipped ${f.slips === 1 ? 'once' : `${f.slips} times`}` : 'and the ramp never moved'}.`; },
  target(g, f) {
    if (f.phase === 'home') return { ...g.home, label: 'Land gently' };
    return AIRCRAFT[g.craft].ramp ? { x: REFUGE.x, z: REFUGE.z, y: REFUGE.y + 1, label: 'Back wheels here' } : { ...g.home, label: 'Land and take the Bison' };
  },
  brief(g, f) {
    const h = g.heli, p = rampAt(h), deg = around(outward(h));
    if (!AIRCRAFT[g.craft].ramp) return 'Only the Bison has a rear ramp. Land on a pad with a fuel crew, open the Hangar and take it.';
    if (f.phase === 'home') return f.held > 0 ? 'Stay down while they drive and walk off.' : 'You are over two tons heavier now. Bring them down gently on the village pad.';
    if (far(h, REFUGE) > 80) return 'Twelve hikers and their snowcat are stuck at a mountain refuge. The ledge is too narrow to land on, so only your back wheels will fit.';
    if (h.grounded) return 'You cannot load like this. Only the back wheels go on the ledge, with the nose out over the drop.';
    if (f.touch > 0) {
      if (h.pitch < DIPS * 0.6) return 'The nose is dropping! Add a little collective.';
      if (!f.on) return 'Wheels are on. Now hold it still.';
      return f.aboard < HIKERS ? `Hold it there. ${f.aboard} of ${HIKERS} aboard. Each one adds weight, so keep adding a little collective.` : 'The snowcat is driving on. Add collective to keep the nose up.';
    }
    if (deg > 20) return `Point the tail at the ledge and the nose straight out over the drop. ${deg}° more to the ${outward(h) > 0 ? 'left' : 'right'}.`;
    if (f.off > 0) return `Crew at the ramp: “${Math.max(1, Math.round(far(p, REFUGE)))} m ${callOut({ x: p.x, z: p.z, yaw: h.yaw }, REFUGE)}.”`;
    return `Crew at the ramp: “Over the ledge. Down ${Math.max(0.5, Math.round(f.high * 2) / 2)} m.”`;
  },
  gauge: (g, f) => (f.phase === 'home' || far(g.heli, REFUGE) < 80 ? { name: 'Calm', text: `${Math.round(clamp(f.calm, 0, 100))}%`, bad: f.phase === 'up' && f.aboard > 0 && !f.on, extra: f.phase === 'home' ? ['On board', `${FULL} kg`] : ['On the wheels', `${Math.round(f.weight / 10) * 10} kg`] } : null),
};
