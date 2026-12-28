// Heli-logging: logs that lie on the ground and hang upright under the hook, a crew that can
// pump fuel out so the helicopter lifts more, and what the crew says. Works on a Game; no rendering here.
import { TUNE as T } from './tuning.js';
import { CUT, LOG_YARD, LOG_TRUCKS } from './terrain.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const LOG = { long: 8, flat: 1.2 }; // m, and how high the end that gets hooked lies
const SPARE = 0.75; // air sinks along the slope, so lifting nearer the limit gets nowhere
const TIP = 3, FALL = 5, LOADER = 5; // m/s an end comes up and falls over, s until the loader picks them up

const logging = g => !!g.current?.logs;
const waiting = g => g.cargo.filter(c => !c.delivered && !c.lost && c !== g.carry);
/** What the helicopter could lift while hovering over the cut, with the fuel it has now. */
export const liftAtCut = g => Math.floor(g.canLift(CUT.y + T.logLine + LOG.long) / 10) * 10;

const GUIDE = 1.5, ARM = 7; // m/s the crew walks the hook, m from the logs where they can reach it
/** The logs whose crew has hold of a low, quiet hook, or null. */
const guiding = g => (g.carry || g.rig !== 'hook' || g.heli.grounded || Math.hypot(g.hook.vx, g.hook.vz) > 2.5 || g.hook.y - g.floorBelow(g.hook) > 3 ? null : waiting(g).find(c => far(c, g.hook) < ARM && Math.abs(g.hook.y - c.y) < 8)) ?? null;

export function stepLogs(g, dt) {
  if (!logging(g)) return;
  for (const c of g.cargo) {
    // One end comes up first, and the ground carries the other half of the weight. The logs
    // only leave the ground once they hang upright, and tip over the same way when set down.
    if (!c.parked) {
      const held = c === g.carry ? g.tension / (c.mass * T.gravity) : 0;
      c.tall = clamp(c.tall + (c.onGround ? clamp((held - 0.5) * 20, -FALL, TIP) : c === g.carry ? TIP : 0) * dt, LOG.flat, LOG.long);
    }
    if (!c.delivered) continue;
    // The loader clears the ring and stacks the logs on the trucks.
    if (c.parked || (c.wait = (c.wait ?? 0) + dt) < LOADER) continue;
    const n = g.cargo.filter(o => o.parked).length, at = LOG_TRUCKS[Math.floor(n / 3)], spot = n % 3;
    Object.assign(c, { parked: true, tall: LOG.flat, x: at.x + (spot - 1) * 0.8, y: at.y + 1.5, z: at.z - 3 });
  }
  if (!canPump(g)) g.pumping = false;
  // On a slope the hook slides away downhill or lands beside the logs, so the crew walks it over.
  const near = guiding(g), b = g.hook;
  if (near) { const d = far(near, b), v = Math.min(GUIDE, d), k = Math.min(1, 10 * dt); if (d > 0.3) { b.vx += ((near.x - b.x) / d * v - b.vx) * k; b.vz += ((near.z - b.z) / d * v - b.vz) * k; } }
}

/** On this job, a crew with a fuel truck also takes fuel out. */
export const canPump = g => logging(g) && g.rig === 'hook' && g.canRefit;
export const pumpLabel = g => (g.pumping ? 'Refuel' : 'Pump fuel out');
export function pump(g) { g.pumping = !g.pumping; }
/** Takes fuel out while parked. True while the crew keeps the tank low. */
export function drain(g, dt) {
  if (!g.pumping || !logging(g)) return false;
  const h = g.heli, full = g.spec.fuelMax, least = full * T.logFuel;
  if (h.fuel > least) h.fuel = Math.max(least, h.fuel - T.refuelRate * full / 300 * dt);
  return true;
}
const tank = g => `${Math.round(g.heli.fuel / g.spec.fuelMax * 100)}% fuel`;
/** What the fuel aboard means for the next lift, shown while it goes in or out. */
export const fuelNote = (g, what) => (logging(g) ? `${what}: ${tank(g)}, enough lift for ${liftAtCut(g)} kg at the cut. Take off when you like` : what);

/** The nearest logs that can be lifted with a little power to spare, or the lightest when none can. */
export function nextLogs(g) {
  const all = waiting(g), can = liftAtCut(g), ok = all.filter(c => c.mass <= can * SPARE);
  return ok.length ? ok.sort((a, b) => far(a, g.heli) - far(b, g.heli))[0] : all.sort((a, b) => a.mass - b.mass)[0] ?? null;
}

export function logBrief(g) {
  const h = g.heli, c = g.carry, can = liftAtCut(g), left = waiting(g), most = Math.max(0, ...left.map(o => o.mass));
  if (c) {
    if (g.tooHeavy) return 'Too heavy with this much fuel. Let go and take lighter logs, or have fuel pumped out at the sawmill.';
    const off = far(c, LOG_YARD), high = c.y - g.floorBelow(c), pace = Math.hypot(c.vx, c.vz);
    if (off < LOG_YARD.r && c.onGround) return 'Crew: “Logs are down. Let go.”';
    if (off < LOG_YARD.r + 6) return pace > 2.5 ? 'Crew: “They are swinging. Let them settle.”' : 'Crew: “Bring them down in the ring.”';
    if (off > 60 && high < 14 && far(c, c.home) < 15) return 'Straight up first, until the logs hang clear of the trees.';
    return off < 110 ? 'Slow down early. On a long line the logs keep going when you stop.' : 'Take them down to the trucks at the sawmill. Going downhill, keep some speed so you do not sink into your own downwash.';
  }
  if (h.grounded && g.pad?.fuel(g)) return most > can * SPARE ? `Fuel is weight. With ${tank(g)} you can lift ${can} kg at the cut, and the heaviest logs are ${most} kg. The crew can pump some out.` : `With ${tank(g)} you can lift any of the logs that are left. Less fuel also means less time.`;
  if (g.hookable()) return 'The hook is in reach. Hook up now.';
  if (guiding(g)) return 'Crew: “Got your hook. Hold it there.”';
  if (g.loadInReach()) return 'Too fast to hook up. Let the hook hang still over the logs.';
  if (left.length && most > can && left.every(o => o.mass > can)) return `The logs that are left are too heavy with ${tank(g)}. Land at the sawmill and have some pumped out.`;
  const near = nextLogs(g);
  if (near && far(near, h) < 30) return 'Stay above the treetops and lower the hook to the end of the logs with the orange flag.';
  return `${left.length} ${left.length === 1 ? 'load' : 'loads'} left on the slope above the sawmill. Take light ones while the tank is full and heavy ones when it is low.`;
}
export const logTarget = g => { const c = nextLogs(g); return c && { x: c.x, y: c.y + 1.5, z: c.z, label: `Pick up ${c.name}, ${c.mass} kg`, heavy: c.mass > g.canLift() }; };
export const logsLeft = g => { const n = g.cargo.filter(c => !c.delivered).map(c => c.mass); return ['Heaviest left', n.length ? `${Math.max(...n)} kg` : '']; };
