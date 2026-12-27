// The harbor pilot job: a freighter that keeps sailing, a deck that heaves, and a pilot to
// lower onto it. Works on a Game; there is no rendering here.
import { TUNE as T } from './tuning.js';
import { LANE, shipBoxes } from './city.js';
import { WATER } from './world.js';
import { stowed, discomfort } from './missions.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const DECK = 5, SPOT = { ahead: 22, r: 6 }; // m: deck above the map's zero, and the clear spot ahead of the ship's middle
const BOARDING = 4, HANDOVER = 3; // s

const spot = f => ({ x: f.x, z: f.z - SPOT.ahead, y: f.y, r: SPOT.r });
const float = (g, f) => {
  f.y = DECK + T.shipHeave * Math.sin(g.time * 0.75);
  for (const [i, s] of shipBoxes(f.x, f.z, f.y).entries()) Object.assign(g.movers[i] ??= {}, s, { vx: 0, vz: -f.speed });
};

export const ship = {
  restart: true, // the pilot starts over with you
  dark: () => 0,
  start(g) { const f = { x: LANE.x, z: LANE.from, y: DECK, speed: 0, phase: 'board', held: 0 }; g.movers = []; float(g, f); return f; },
  step(g, f, dt) {
    const h = g.heli, b = g.hook;
    // It sets off when the pilot boards, and eases off before it runs out of sea room.
    const want = f.phase === 'board' ? 0 : T.shipSpeed * clamp((f.z - LANE.to) / 60, 0, 1);
    f.speed += clamp(want - f.speed, -0.5 * dt, 0.5 * dt); f.z -= f.speed * dt; float(g, f);
    const at = spot(f), over = Math.hypot(b.x - at.x, b.z - at.z);
    if (f.phase === 'board') {
      const ready = g.pad?.id === 'base' && h.lever < 0.25 && (g.rig === 'hoist' || g.rig === 'rope');
      f.held = ready ? f.held + dt : 0;
      if (f.held >= BOARDING) { f.phase = 'fly'; f.held = 0; g.aboard = true; g.comfort = 100; g.emit('attach', 'The harbor pilot is with you. The ship is on its way in.'); }
      return;
    }
    if (f.phase === 'fly') {
      g.comfort -= discomfort(g) * dt;
      if (!stowed(g) && b.y < WATER) g.comfort -= 15 * dt; // a dunking
      const down = b.onGround && !stowed(g) && over < at.r && Math.hypot(b.vx, b.vz + f.speed) < 1.2;
      f.held = clamp(f.held + (down ? dt : -dt), 0, HANDOVER);
      if (f.held >= HANDOVER) { f.phase = 'clear'; g.aboard = false; g.emit('delivered', g.rig === 'rope' ? 'The pilot is on deck. Climb away from the ship.' : 'The pilot is on deck. Raise the basket and climb away.'); }
      else if (g.comfort <= 0) { g.emit('job-failed', 'The pilot has had enough and is going back by boat. Pick up the next one, gently.'); Object.assign(g, { comfort: 100, aboard: false }); g.field = ship.start(g); }
    }
  },
  zone: (g, f) => (f.phase === 'fly' ? spot(f) : f.phase === 'board' ? { ...g.home, r: 9 } : null),
  done: (g, f) => f.phase === 'clear' && (g.rig === 'hoist' ? stowed(g) : g.hook.y > f.y + 7),
  care: g => clamp(g.comfort, 0, 100),
  result: g => `The pilot’s comfort: ${Math.round(clamp(g.comfort, 0, 100))}%.`,
  target(g, f) {
    if (f.phase === 'board') return { ...g.home, label: 'Pick up the harbor pilot' };
    const at = spot(f); return { x: at.x, z: at.z, y: at.y + 2, label: f.phase === 'fly' ? 'Lower the pilot here' : 'Climb away' };
  },
  brief(g, f) {
    if (f.phase === 'board') return f.held > 0 ? 'Stay down while the pilot climbs in.' : 'The harbor pilot boards at the heliport. Land there and lower the collective.';
    const at = spot(f), away = Math.hypot(g.heli.x - at.x, g.heli.z - at.z), rope = g.rig === 'rope';
    if (f.phase === 'clear') return rope ? 'Climb away from the ship.' : 'Raise the basket and climb away.';
    if (away > 120) return 'Meet the freighter in the sea lane. Come up from behind and match its speed.';
    if (f.held > 0) return 'Hold it on the deck while the pilot steps off. Keep moving with the ship.';
    if (away > 25) return `Close in over the open deck, ahead of the bridge. The ship sails north at ${Math.round(f.speed * 3.6)} km/h.`;
    if (stowed(g)) return 'Stay above the ring at the ship’s speed, then lower the basket.';
    return g.spin > 1.5 ? 'The basket is spinning. Lower it further from the rotor.' : 'Set the basket down inside the ring. The deck rises and falls, so give it some slack.';
  },
  gauge(g, f) {
    if (f.phase === 'board') return null;
    const v = Math.hypot(g.heli.vx, g.heli.vz + f.speed) * 3.6, near = Math.hypot(g.heli.x - f.x, g.heli.z - f.z) < 150;
    return { name: 'Speed past ship', text: near ? `${Math.round(v)} km/h` : 'far off', bad: near && v > 25 };
  },
};
