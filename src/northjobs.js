// Two light jobs in the frozen north: driving reindeer with the noise of the rotor, and resting
// on ice too thin to land on. Each works on a Game through `g.field`; there is no rendering here.
import { TUNE as T } from './tuning.js';
import { loudness } from './aircraft.js';
import { massOf, weightOn } from './flight.js';
import { HERD, PEN, THIN } from './arctic.js';
import { groundHeight } from './world.js';
import { callOut } from './snow.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/* ---- Reindeer ---- */
const COUNT = 14, TROT = 6.5, SMELL = 48; // animals, m/s, m from the pen where they follow the tame lead reindeer in
const middle = all => ({ x: all.reduce((n, o) => n + o.x, 0) / all.length, z: all.reduce((n, o) => n + o.z, 0) / all.length });
/** How far off the animals start to walk, and to panic. A louder helicopter frightens them from further away. */
export const shyness = g => { const more = T.herdPanic * (loudness(g.craft) - 1); return { shy: T.herdShy + more, panic: T.herdPanic + more }; };
export const herd = {
  dark: () => 0,
  start: () => ({
    calm: 100, begun: false, scared: 0,
    deer: Array.from({ length: COUNT }, (_, i) => { const a = i * 2.4, r = HERD.r * Math.sqrt((i + 0.5) / COUNT); return { x: HERD.x + Math.cos(a) * r, z: HERD.z + Math.sin(a) * r, vx: 0, vz: 0, yaw: a, home: false }; }),
  }),
  step(g, f, dt) {
    const h = g.heli, loose = f.deer.filter(o => !o.home), heart = middle(loose.length ? loose : f.deer), near = shyness(g);
    f.scared = 0;
    for (const o of f.deer) {
      const dx = o.x - h.x, dz = o.z - h.z, flat = Math.hypot(dx, dz) || 1, d = Math.hypot(flat, h.y - groundHeight(o.x, o.z)), loud = h.grounded && h.lever < 0.3 ? 0 : 1;
      let x = 0, z = 0;
      const to = (p, v) => { const l = far(o, p) || 1; x += (p.x - o.x) / l * v; z += (p.z - o.z) / l * v; };
      if (o.home) { if (far(o, PEN) > PEN.r * 0.6) to(PEN, 1.5); }
      else {
        const push = loud * clamp((near.shy - d) / (T.herdShy * 0.6), 0, 1), panic = loud * clamp((near.panic - d) / near.panic * 2, 0, 1);
        x += dx / flat * push * TROT; z += dz / flat * push * TROT;
        if (push) f.begun = true;
        // Frightened animals break out sideways. The others like to stay together.
        if (panic) { f.scared = Math.max(f.scared, panic); const side = Math.sin(o.yaw * 7 + f.deer.indexOf(o)) > 0 ? 1 : -1; x += -dz / flat * side * panic * 6; z += dx / flat * side * panic * 6; }
        else if (far(o, heart) > 12) to(heart, 0.6 + 1.6 * push);
        if (far(o, PEN) < SMELL) to(PEN, 3);
        if (far(o, PEN) < PEN.r * 0.75) { o.home = true; const n = f.deer.filter(p => !p.home).length; if (n && n % 5 === 0) g.emit('click-off', ''); }
      }
      for (const p of f.deer) if (p !== o) { const l = far(o, p); if (l < 3.2) { x += (o.x - p.x) / (l || 1) * (3.2 - l); z += (o.z - p.z) / (l || 1) * (3.2 - l); } }
      if (o.x > 325) x = Math.min(x, -2); // not out onto the ice
      const v = Math.hypot(x, z), top = Math.min(1, TROT * 1.25 / (v || 1)), k = Math.min(1, 2.5 * dt);
      o.vx += (x * top - o.vx) * k; o.vz += (z * top - o.vz) * k; o.x += o.vx * dt; o.z += o.vz * dt;
      o.pace = Math.hypot(o.vx, o.vz);
      if (o.pace > 0.4) o.yaw += Math.atan2(Math.sin(Math.atan2(o.vx, o.vz) - o.yaw), Math.cos(Math.atan2(o.vx, o.vz) - o.yaw)) * Math.min(1, 5 * dt);
    }
    f.calm = clamp(f.calm - f.scared * 6 * dt, 0, 100);
    if (f.scared > 0.2 && (f.told ?? -99) < g.time - 12) { f.told = g.time; g.emit('missed', 'Too close. The herd is panicking.'); }
  },
  zone: () => PEN,
  done: (g, f) => f.deer.every(o => o.home),
  care: (g, f) => f.calm,
  result: (g, f) => `The herd stayed ${Math.round(f.calm)}% calm.`,
  target(g, f) { const o = middle(f.deer.filter(o => !o.home)), y = groundHeight(o.x, o.z) + 4; return f.deer.every(o => o.home) ? null : { ...o, y, label: far(g.heli, o) > 160 ? 'Reindeer' : `Drive them ${Math.round(far(o, PEN))} m to the pen` }; },
  brief(g, f) {
    const h = g.heli, loose = f.deer.filter(o => !o.home), o = middle(loose.length ? loose : f.deer), d = Math.hypot(far(h, o), h.agl), to = far(o, PEN) || 1, l = far(h, o) || 1;
    if (far(h, o) > 160) return 'The herd has to come home before the storm. Fly out to it, and stay up for now.';
    if (f.scared > 0) return 'Too close! Climb or back off, or they scatter.';
    const behind = -((h.x - o.x) * (PEN.x - o.x) + (h.z - o.z) * (PEN.z - o.z)) / (l * to);
    if (behind < 0.55) return 'They walk away from you. Get on the far side of the herd, so it stands between you and the pen.';
    if (d > shyness(g).shy) return 'Now come slowly closer, until they start to walk.';
    return behind < 0.85 ? `Good. To turn them, slide ${callOut(h, { x: o.x - (PEN.x - o.x) / to * l, z: o.z - (PEN.z - o.z) / to * l })}.` : 'Good. Follow at their pace, about 20 km/h.';
  },
  gauge: (g, f) => (f.begun ? { name: 'Herd calm', text: `${Math.round(f.calm)}%`, bad: f.scared > 0, extra: ['In the pen', `${f.deer.filter(o => o.home).length} of ${COUNT}`] } : null),
};

/* ---- Thin ice ---- */
const BOARD = 3, TEAM = 180, TOUCH = 45; // s, kg, the fewest kg on the skids that keep them still enough to work
const WREN = 970; // kg with fuel and the team. Cracks grow with the load, measured against this
const ices = f => f.spots.find(s => !s.done) ?? null;
const unbroken = f => 100 - f.spots.reduce((n, s) => n + s.cracked, 0) * 100 / f.spots.length;
export const ice = {
  dark: () => 0,
  // Until the flight is on its way, another helicopter can be brought out at the village and the two climb over.
  swap: (g) => g.pad?.id === 'base',
  start: () => ({ phase: 'board', held: 0, load: 0, spots: THIN.map(p => ({ ...p, crack: 0, cracked: 0, work: 0, done: false })) }),
  step(g, f, dt) {
    const h = g.heli, s = ices(f);
    // After a crash the team climbs on again. What is drilled stays drilled.
    if (f.phase !== 'board' && !h.cabin) Object.assign(f, { phase: 'board', held: 0 });
    f.load += (weightOn(h) - f.load) * Math.min(1, dt / 0.25);
    if (f.phase === 'board') {
      f.held = g.pad?.id === 'base' && h.lever < 0.25 ? f.held + dt : 0;
      if (f.held < BOARD) return;
      Object.assign(f, { phase: 'fly', held: 0 }); h.cabin = TEAM; g.touchdown = 0;
      return g.emit('attach', 'Two scientists and a drill are on board. Fly out to the first flag.');
    }
    if (!s) { f.phase = 'home'; return; }
    const bump = Math.max(0, (g.touchdown ?? 0) - 0.9) * 0.16 * massOf(h) / WREN, here = far(h, s) < s.r;
    g.touchdown = 0; f.here = here && h.grounded; f.over = f.here && f.load > s.bears;
    if (!f.here) return;
    const more = bump + Math.max(0, f.load - s.bears) / WREN * 0.4 * dt, was = Math.floor(s.crack * 5);
    s.crack += more; s.cracked = Math.min(1, s.cracked + more);
    if (Math.floor(s.crack * 5) > was) g.emit('crack', '');
    if (s.crack >= 1) { s.crack = 0.3; return g.crash('The ice broke under the skids.'); }
    if (f.over || f.load < TOUCH) return;
    s.work += dt;
    if (s.work < T.iceWork) return;
    s.done = true; const n = f.spots.filter(o => !o.done).length;
    g.emit('delivered', n ? `Measured: ${Math.round(s.bears / 11)} cm. ${n} more, and the next ice is thinner.` : 'That was the last one. Take the team home.');
  },
  zone(g, f) { return f.phase === 'fly' ? ices(f) : { ...g.home, r: 9 }; },
  done: (g, f) => f.phase === 'home' && g.pad?.id === 'base' && g.heli.lever < 0.25,
  care: (g, f) => unbroken(f),
  result(g, f) { g.heli.cabin = 0; return `The ice stayed ${Math.round(unbroken(f))}% unbroken.`; },
  target(g, f) { const s = ices(f); return f.phase === 'fly' && s ? { x: s.x, y: groundHeight(s.x, s.z), z: s.z, label: 'Rest lightly on the ice' } : { ...g.home, label: f.phase === 'board' ? 'Pick up the scientists' : 'Land at the village' }; },
  brief(g, f) {
    const s = ices(f), h = g.heli;
    if (f.phase === 'board') return f.held > 0 ? 'Stay down while they load the drill.' : 'Two scientists wait at the village. Land there and lower the collective.';
    if (!s || f.phase === 'home') return 'Bring the team back to the village.';
    if (far(h, s) > 40) return 'Fly to the flag out on the ice. The ice there is too thin to carry a helicopter.';
    if (!f.here) return `Touch down softly in the ring, and keep the power on. This ice carries ${s.bears} of your ${Math.round(massOf(h) / 10) * 10} kg.`;
    if (f.over) return 'Too heavy, the ice is cracking! Raise the collective a little.';
    if (f.load < TOUCH) return 'Almost flying. Lower the collective a touch, so the skids hold still.';
    return 'Hold it just like that while they drill.';
  },
  gauge(g, f) {
    const s = ices(f);
    if (f.phase === 'board') return null;
    return f.here && s ? { name: 'Weight on ice', text: `${Math.round(f.load / 10) * 10}/${s.bears} kg`, bad: f.over, extra: ['Drilled', `${Math.round(100 * s.work / T.iceWork)}%`] } : { name: 'Ice unbroken', text: `${Math.round(unbroken(f))}%`, bad: unbroken(f) < 60, extra: ['Places left', `${f.spots.filter(o => !o.done).length}`] };
  },
};
