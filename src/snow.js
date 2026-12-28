// The frozen north: whiteouts, lift towers that get bolted down, skiers on a ridge,
// avalanche charges, and the search for someone under the snow. Works on a Game; no rendering here.
import { TUNE as T } from './tuning.js';
import { AIRCRAFT, downwash } from './aircraft.js';
import { SKI_TOP, SKI_END, CORNICES, DEBRIS, CLINIC } from './arctic.js';
import { landHeight, groundHeight, groundSlope, smooth, WATER } from './world.js';
import { stowed, discomfort } from './missions.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const at = p => ({ x: p.x, z: p.z, y: groundHeight(p.x, p.z) });

/* ---- Whiteout ---- */
const PATCH = 8; // m, the size of a spot that is blown clean
export const newSnow = () => ({ cloud: 0, swept: new Map() });
const patch = (x, z) => `${Math.floor(x / PATCH)},${Math.floor(z / PATCH)}`;
/**
 * Low and slow over loose snow, the downwash wraps the helicopter in a cloud: `cloud` runs
 * from 0 to 1. Staying puts blows that spot clean, wind and speed carry the cloud away.
 */
export function stepSnow(g, dt) {
  const s = g.snow, h = g.heli, loose = g.place.loose;
  if (!loose) return;
  const ground = landHeight(h.x, h.z), onSnow = ground > WATER && groundHeight(h.x, h.z, h.y) < ground + 0.1;
  const high = h.agl * T.rotorRadius / g.spec.rotorRadius, pace = Math.hypot(h.vx, h.vz);
  const wash = onSnow ? (h.grounded ? smooth(0.2, 0.55, h.lever) : 1) * (1 - smooth(5 * downwash(g.craft), 18 * downwash(g.craft), high)) / (1 + (pace / 9) ** 2) : 0;
  let left = 0;
  if (wash > 0.02) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const k = patch(h.x + i * PATCH, h.z + j * PATCH), was = s.swept.get(k) ?? 1;
    left += was / 9; s.swept.set(k, Math.max(0, was - wash * dt / T.snowClear));
  }
  const want = clamp(T.whiteout * wash * loose(h.x, h.z) * Math.min(1, left * 1.4) * (1 - 0.5 * smooth(5, 15, Math.hypot(g.wind.x, g.wind.z))), 0, 1);
  s.cloud += (want - s.cloud) * Math.min(1, (want > s.cloud ? 0.9 : 0.6) * dt);
  if (s.cloud > 0.45 && (s.told ?? -99) < g.time - 60) { s.told = g.time; g.emit('hint', 'Whiteout. Hold still until your rotor has blown the snow away, or climb out of it.'); }
}

/* ---- Lift towers ---- */
/** Which way to go from the pilot's seat, the way a ground crew calls it over the radio. */
export function callOut(h, to) {
  const dx = to.x - h.x, dz = to.z - h.z, s = Math.sin(h.yaw), c = Math.cos(h.yaw);
  const ahead = -dx * s - dz * c, right = dx * c - dz * s;
  return Math.abs(ahead) > Math.abs(right) ? (ahead > 0 ? 'forward' : 'back') : right > 0 ? 'right' : 'left';
}
/** The way from the load to its footing, as seen from the pilot's seat. */
const nudge = (g, c, to) => callOut({ x: c.x, z: c.z, yaw: g.heli.yaw }, to);
const STEADY = 0.5; // m/s
export function stepBolts(g, dt) {
  const c = g.carry, to = g.spot;
  // A tower that stands on nothing but snow falls over. In the yard it leans in its rack.
  for (const o of g.cargo) if (o !== c && !o.delivered && !o.lost && o.onGround && far(o, o.home) > 8) { o.health = g.run.worst = 0; o.lost = 3; g.emit('cargo-lost', 'The tower was let go before it was bolted down, and fell over. A new one is waiting in the village.'); }
  if (!c || !to) return;
  const off = far(c, to), low = c.y - landHeight(c.x, c.z);
  // Two people on tag lines help it over the last bit.
  if (off < 4.5 && low < 3 && !c.onGround && Math.hypot(c.vx, c.vz) < 1.8) { c.vx += ((to.x - c.x) * 0.5 - c.vx * 0.4) * dt; c.vz += ((to.z - c.z) * 0.5 - c.vz * 0.4) * dt; }
  c.held = c.onGround && off < to.r && Math.hypot(c.vx, c.vz) < STEADY ? (c.held ?? 0) + dt : 0;
  if (c.held < T.boltTime) return;
  c.delivered = true;
  if (off > to.r / 2) g.run.inside = false;
  const left = g.cargo.filter(o => !o.delivered).length;
  g.letGo();
  g.emit('delivered', `Bolted down and unhooked.${left ? ` ${left} more to go.` : ''}`);
}
export function boltBrief(g) {
  const c = g.carry, to = g.spot;
  if (!c || !to) return g.current.brief;
  const off = far(c, to), low = c.y - landHeight(c.x, c.z);
  if (c.held > 0) return 'Hold it there while the crew puts the bolts in. They will unhook it.';
  if (off > 35) return 'Climb first: the tower hangs a long way below you. Then follow the lift line up the mountain.';
  if (off > to.r * 0.6) return `Crew: “${Math.max(1, Math.round(off))} m ${nudge(g, c, to)}${low > 5 ? '' : ', slowly'}.”`;
  return c.onGround ? 'Crew: “Hold it still.”' : `Crew: “Right above it. Down ${Math.max(1, Math.round(low))} m.”`;
}

/* ---- What the snow jobs share ---- */
const landed = (g, p, r) => g.heli.grounded && g.heli.lever < 0.25 && far(g.heli, p) < r;
/** A bump on landing is felt too. */
function ride(g) { const bump = Math.max(0, (g.touchdown ?? 0) - 1.2) * 8; g.touchdown = 0; return bump; }

/* ---- Skiers ---- */
export const SKIERS = 5;
const SKIER = 95, STEP_OFF = 1.4, BOARD = 4; // people, kg each with skis, s each, s for all
const upSlope = p => { const s = groundSlope(p.x, p.z); return Math.atan2(-s.x, -s.z); };
const turned = (h, to) => Math.abs(Math.atan2(Math.sin(to - h.yaw), Math.cos(to - h.yaw)));
export const ski = {
  restart: true, dark: () => 0,
  start: () => ({ phase: 'board', held: 0, out: 0, run: 0 }),
  step(g, f, dt) {
    const h = g.heli;
    if (h.cabin) g.comfort -= discomfort(g) * dt + ride(g);
    if (f.phase === 'board' || f.phase === 'meet') {
      if (f.phase === 'meet') f.run = Math.min(1, f.run + dt / 16);
      const here = f.phase === 'board' ? g.pad?.id === 'base' && h.lever < 0.25 && AIRCRAFT[g.craft].seats >= SKIERS : f.run >= 1 && landed(g, SKI_END, SKI_END.r);
      f.held = here ? f.held + dt : 0;
      if (f.held < BOARD) return;
      f.held = 0; h.cabin = SKIERS * SKIER; g.touchdown = 0;
      if (f.phase === 'board') { f.phase = 'up'; g.emit('attach', 'Four skiers and their guide are in. Take them up to the ridge.'); } else { f.phase = 'home'; g.emit('attach', 'Everyone is in, and they loved it. Take them home.'); }
    } else if (f.phase === 'up') {
      f.ok = far(h, SKI_TOP) < SKI_TOP.r && h.agl < 0.9 && Math.hypot(h.vx, h.vy, h.vz) < 1.3 && turned(h, upSlope(SKI_TOP)) < 0.9;
      if (f.ok) f.held += dt;
      if (f.held < STEP_OFF) return;
      // Each one who steps off makes the helicopter lighter.
      f.held = 0; f.out++; h.cabin = (SKIERS - f.out) * SKIER; g.emit('click-off', '');
      if (f.out === SKIERS) { f.phase = 'meet'; h.cabin = 0; g.emit('delivered', 'All out. Lift off gently, and meet them at the bottom of the run.'); }
    }
    if (g.comfort <= 0) { g.emit('job-failed', 'The skiers had enough and asked to go back. Take the next group more gently.'); h.cabin = 0; g.placeAtPad('base'); }
  },
  zone: (g, f) => (f.phase === 'up' ? SKI_TOP : f.phase === 'meet' ? SKI_END : { ...g.home, r: 9 }),
  done: (g, f) => f.phase === 'home' && landed(g, g.home, 9),
  care: g => clamp(g.comfort, 0, 100),
  result(g) { g.heli.cabin = 0; return `Comfort at ${Math.round(clamp(g.comfort, 0, 100))}%.`; },
  target: (g, f) => (f.phase === 'up' ? { ...at(SKI_TOP), label: 'Touch the slope here' } : f.phase === 'meet' ? { ...at(SKI_END), label: 'Land and pick them up' } : { ...g.home, label: f.phase === 'board' ? 'Pick up the skiers' : 'Land gently' }),
  brief(g, f) {
    const h = g.heli;
    if (f.phase === 'board') return AIRCRAFT[g.craft].seats < SKIERS ? 'Five people are waiting, so you need the Mule or larger. Switch helicopter on the pad.' : f.held > 0 ? 'Stay down while they climb in.' : 'Four skiers and a guide board on the village pad. Land there and lower the collective.';
    if (f.phase === 'home') return 'Bring them down softly on the village pad.';
    if (f.phase === 'meet') return f.held > 0 ? 'Stay down while they load the skis.' : far(h, SKI_END) < 70 ? 'Nobody has packed this snow. Come down slowly in one go, and use the red flags to see how you drift.' : 'Meet them on the snowfield at the bottom of the run.';
    if (far(h, SKI_TOP) > 70) return 'The ridge is too steep to land on. Fly up slowly along the slope, with the nose towards it.';
    if (turned(h, upSlope(SKI_TOP)) > 0.9) return 'Turn the nose towards the slope, so the skid tips touch first.';
    if (f.ok) return `Hold it there, and keep the power on. ${SKIERS - f.out} still to step out, and you get lighter each time.`;
    return h.agl > 0.9 ? 'Come down until the skids just touch the snow. Keep the power on, or you will slide.' : 'Keep it still over the ring.';
  },
  gauge: (g, f) => (f.phase === 'board' ? null : { name: 'Comfort', text: `${Math.round(clamp(g.comfort, 0, 100))}%`, bad: g.comfort < 60, ...(f.phase === 'up' && { extra: ['Still in', `${SKIERS - f.out}`] }) }),
};

/* ---- Avalanche control ---- */
const HIT = 14, RUN = 330, SPEED = 34; // m from the middle of the loaded snow, m it slides, m/s
/** Where something let go right now comes down. The slope is part of the sum. */
export function dropPoint(g) {
  const h = g.heli; let x = h.x, z = h.z, t = 0;
  for (let n = 0; n < 5; n++) { const fall = Math.max(0, h.y - groundHeight(x, z)); t = (h.vy + Math.sqrt(h.vy ** 2 + 2 * T.gravity * fall)) / T.gravity; x = h.x + h.vx * t; z = h.z + h.vz * t; }
  return { x, z, y: groundHeight(x, z), t };
}
const loaded = f => f.slabs.filter(s => !s.gone);
export const blast = {
  dark: () => 0,
  start: () => ({ slabs: CORNICES.map(c => ({ ...at(c), gone: false, t: 0 })), charges: [], wait: 0 }),
  tool: g => !g.heli.grounded,
  label: () => 'Drop charge',
  ready(g, f) { const p = dropPoint(g); return f.wait <= 0 && loaded(f).some(s => far(s, p) < HIT * 0.8 && !f.charges.some(c => far(c, s) < HIT)); },
  button(g) {
    const f = g.field, h = g.heli; if (f.wait > 0) return;
    f.wait = 1; f.charges.push({ x: h.x, y: h.y - 0.6, z: h.z, vx: h.vx, vy: h.vy, vz: h.vz, fuse: T.fuse });
    g.emit('release', `Charge away. ${Math.round(T.fuse)} seconds.`);
  },
  step(g, f, dt) {
    const h = g.heli; f.wait -= dt;
    for (const c of f.charges) {
      if (!c.down) { c.vy -= T.gravity * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; const y = groundHeight(c.x, c.z); if (c.y <= y) Object.assign(c, { y, down: true }); }
      if ((c.fuse -= dt) <= 0) this.bang(g, f, c);
      if (g.crashed) break;
    }
    f.charges = f.charges.filter(c => c.fuse > 0);
    for (const s of f.slabs) {
      if (!s.gone) continue;
      s.t += dt;
      const front = s.z + Math.min(RUN, SPEED * s.t);
      if (s.t < RUN / SPEED && !g.crashed && Math.abs(h.x - s.x) < 26 && h.z < front + 8 && h.z > front - 60 && h.agl < 18) return g.crash('The avalanche swept you away.');
    }
  },
  bang(g, f, c) {
    const h = g.heli, d = Math.hypot(h.x - c.x, h.y - c.y, h.z - c.z), s = loaded(f).find(s => far(s, c) < HIT);
    g.emit('boom', '', { x: c.x, y: c.y, z: c.z });
    if (s) { s.gone = true; const n = loaded(f).length; g.emit('delivered', n ? `There it goes. ${n} loaded ${n > 1 ? 'slopes' : 'slope'} left.` : 'There it goes. That was the last one.'); }
    else { g.run.missed++; g.emit('missed', 'The snow held. The charge has to land inside the ring.'); }
    if (d < T.blastSafe) { g.run.close++; if (d < T.blastSafe / 2) g.hurt(25, `The blast went off ${Math.round(d)} m away`); else g.emit('missed', `Too close: the blast was ${Math.round(d)} m away. Leave sooner.`); }
  },
  zone(g, f) { const s = this.next(g, f); return s && { x: s.x, z: s.z, r: HIT }; },
  next: (g, f) => loaded(f).filter(s => !f.charges.some(c => c.down && far(c, s) < HIT)).sort((a, b) => far(a, g.heli) - far(b, g.heli))[0] ?? null,
  done: (g, f) => !loaded(f).length && f.slabs.every(s => s.t > 5),
  care: () => null,
  result: g => (g.run.missed || g.run.close ? '' : 'One charge each, and always well clear.'),
  target(g, f) { const s = this.next(g, f); return s && { x: s.x, y: s.y + 5, z: s.z, label: 'Loaded snow' }; },
  brief(g, f) {
    const live = f.charges[0], h = g.heli;
    if (live && far(live, h) < T.blastSafe + 25) return `Get at least ${T.blastSafe} m away. ${Math.ceil(live.fuse)} seconds.`;
    if (live) return 'Clear. Wait for the blast.';
    if (!loaded(f).length) return 'Stay clear while the snow settles.';
    if (far(h, this.next(g, f)) > 130) return 'Wind has piled up snow along the ridge, above the road. Bring it down while nobody is below.';
    return this.ready(g, f) ? 'On target. Drop it, then leave straight away.' : 'Put the blue ring over the loaded snow. It turns green when the charge will land right.';
  },
  gauge: (g, f) => { const c = f.charges[0]; return c ? { name: 'Blast in', text: `${Math.ceil(c.fuse)} s`, bad: Math.hypot(g.heli.x - c.x, g.heli.y - c.y, g.heli.z - c.z) < T.blastSafe } : { name: 'Slopes left', text: `${loaded(f).length}`, bad: false }; },
};

/* ---- Someone under the snow ---- */
const RANGE = 75, TOO_FAST = 14; // m the receiver hears the beacon, m/s it can still follow
/** What the receiver on the belly shows: meters to the beacon along a straight line, height included. */
export function signal(g, f) {
  const h = g.heli, d = Math.hypot(h.x - f.skier.x, h.y - f.skier.y, h.z - f.skier.z), pace = Math.hypot(h.vx, h.vz);
  return { d, heard: d < RANGE && pace < TOO_FAST, pace };
}
export const beacon = {
  restart: true, dark: () => 0,
  start() {
    const a = Math.random() * 6.283, r = 15 + Math.random() * (DEBRIS.r - 20);
    return { skier: at({ x: DEBRIS.x + Math.cos(a) * r, z: DEBRIS.z + Math.sin(a) * r }), phase: 'search', left: 100, held: 0, flag: null, dig: 0 };
  },
  tool: (g, f) => f.phase === 'search' && !g.heli.grounded,
  label: () => 'Drop flag',
  ready: (g, f) => signal(g, f).heard && far(dropPoint(g), f.skier) < 8,
  button(g) {
    const f = g.field, p = dropPoint(g), miss = far(p, f.skier);
    f.flag = at(p);
    if (miss > 14) { f.left -= 8; f.flag = null; return g.emit('missed', 'The team probed around the flag and found nobody. That cost time. Follow the signal closer.'); }
    f.phase = 'dig'; f.dig = f.digs = 5 + miss * 1.1;
    g.emit('delivered', miss < 5 ? 'Spot on! They hit something with the first probe. Keep your downwash off them while they dig.' : `Found, ${Math.round(miss)} m from the flag. Keep your downwash off them while they dig.`);
  },
  step(g, f, dt) {
    const h = g.heli, b = g.hook;
    // Knocks to the basket arrive as lost comfort. Everything counts against the skier's condition.
    f.left += Math.min(0, g.comfort - 100); g.comfort = 100;
    f.blown = f.phase === 'dig' && h.agl < 13 * downwash(g.craft) && far(h, f.skier) < 18 * downwash(g.craft) && !h.grounded;
    if (f.phase === 'search' || f.phase === 'dig') { if (!h.grounded || f.begun) { f.begun = true; f.left -= T.airDrain * dt; } }
    if (f.phase === 'dig' && !f.blown && (f.dig -= dt) <= 0) { f.phase = 'lift'; g.emit('delivered', 'They are out and breathing. Lower the basket beside the team.'); }
    if (f.phase === 'lift') {
      const down = b.onGround && !stowed(g) && far(b, f.skier) < 5 && Math.hypot(b.vx, b.vz) < 1;
      f.held = clamp(f.held + (down ? dt : -dt), 0, 4);
      if (f.held >= 4) { f.phase = 'home'; f.held = 0; g.aboard = true; g.emit('attach', g.rig === 'rope' ? 'Strapped in, with a medic. Lift them gently.' : 'Strapped in, with a medic. Raise the basket and fly to the clinic.'); }
    }
    if (f.phase === 'home') {
      f.left -= (discomfort(g) + T.airDrain * 0.2) * dt + (stowed(g) ? ride(g) : 0);
      const down = b.onGround && !stowed(g) && far(b, CLINIC) < CLINIC.r && Math.hypot(b.vx, b.vz) < 1;
      f.held = clamp(f.held + (down ? dt : -dt), 0, 4);
    }
    if (f.left <= 0) { g.emit('job-failed', 'Time ran out for this attempt, so the ground team took over and got the skier out. Go again.'); g.placeAtPad('base'); }
  },
  zone: (g, f) => (f.phase === 'search' ? null : f.phase === 'home' ? (stowed(g) ? { ...g.home, r: 9 } : CLINIC) : { x: f.skier.x, z: f.skier.z, r: 5 }),
  done: (g, f) => f.phase === 'home' && (stowed(g) ? landed(g, g.home, 9) || landed(g, CLINIC, 9) : f.held >= 4),
  care: (g, f) => clamp(f.left, 0, 100),
  result: (g, f) => `The skier’s condition: ${Math.round(clamp(f.left, 0, 100))}%.`,
  target(g, f) {
    if (f.phase === 'search') return far(g.heli, DEBRIS) > DEBRIS.r + 25 ? { ...at(DEBRIS), label: 'Avalanche' } : null;
    if (f.phase === 'home') return stowed(g) ? { ...g.home, label: 'Land by the clinic' } : { ...CLINIC, label: g.rig === 'rope' ? 'Set the patient down here' : 'Clinic' };
    return { ...f.skier, label: f.phase === 'dig' ? 'Team digging' : 'Lower the basket here' };
  },
  brief(g, f) {
    const h = g.heli;
    if (f.phase === 'dig') return f.blown ? 'Your downwash is blowing snow back into the hole. Climb or move away.' : 'They are digging. Stay close, but not above them.';
    if (f.phase === 'lift') return f.held > 0 ? 'Hold it there while the medic straps the skier in.' : g.rig === 'rope' ? 'Hover high above the team and set the stretcher down beside them.' : 'Hover above the team and lower the basket. Higher up, less snow gets blown at them.';
    if (f.phase === 'home') {
      if (f.held > 0) return 'Hold it there while the clinic takes over.';
      if (stowed(g)) return 'Fly smoothly to the village and land on the pad by the clinic.';
      if (g.rig === 'rope') return 'The skier flies below you. Start and stop slowly, and set them down in the ring by the clinic.';
      return g.spin > 1.5 ? 'The basket is spinning. Ease into forward flight, or lower it.' : 'Fly forward at about 30 km/h while you raise the basket, so it does not spin.';
    }
    if (far(h, DEBRIS) > DEBRIS.r + 25) return 'A skier is under the snow, and their beacon is sending. Every minute counts, so get there fast.';
    const s = signal(g, f);
    if (s.pace >= TOO_FAST) return 'Too fast for the receiver. Slow down to under 50 km/h.';
    if (!s.heard) return 'No signal. Fly slow lines across the slide, about 30 m up.';
    if (this.ready(g, f)) return 'Right below you. Drop the flag.';
    return `The signal is stronger to the ${{ forward: 'front', back: 'rear', left: 'left', right: 'right' }[callOut(h, f.skier)]}. The number falls as you get closer.`;
  },
  gauge(g, f) { const s = signal(g, f), search = f.phase === 'search'; return { name: 'Skier', whole: true, text: `${Math.round(clamp(f.left, 0, 100))}%`, bad: f.left < 45, ...(search && { extra: ['Beacon', s.heard ? `${Math.round(s.d)} m` : 'none'] }), ...(f.phase === 'dig' && { extra: ['Digging', `${Math.max(1, Math.ceil(f.dig))} s`] }) }; },
};
