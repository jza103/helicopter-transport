// Game rules: contact, sling line, jobs, saving. No rendering in here.
import { TUNE as T } from './tuning.js';
import { AIRCRAFT, specOf } from './aircraft.js';
import { newHeli, stepHeli, massOf } from './flight.js';
import { windAt } from './wind.js';
import { TOURS, board, endTour, stepTour, tourWaiting, tourTarget, tourBrief } from './tours.js';
import { RIGS, suits, rigFor, newFires, resetRig, fit, rigsFor, rigLoad, rigLine, rigFloor, rigButton, rigLabel, stepRig, rigTarget, rigBrief, rigDone, stowed } from './missions.js';
import { groundHeight, groundSlope, treesNear, WATER, BASE, RIDGE, HIKER, AMBULANCE, CAMP, WORKSHOP, LANDMARKS } from './terrain.js';

export const STEP = 1 / 120;
const EDGES = { x: [-790, 1240], z: [-790, 790] };

export const JOBS = [
  {
    id: 'survey', title: 'Survey the ridge', brief: 'Sling the survey gear up to the ridge. It is light enough for the Wren.',
    done: 'The ridge can be built on. The Mule is now in the hangar: land on the base pad to switch to it.',
    cargo: [{ kind: 'crate', name: 'survey gear', mass: 170, x: BASE.x + 26, z: BASE.z - 12 }],
    drop: { x: RIDGE.x, z: RIDGE.z, r: 11 },
  },
  {
    id: 'lumber', title: 'Build the ridge helipad', brief: 'Sling two lumber bundles up to the ridge.',
    done: 'The ridge helipad is built. You can land and restart there.',
    cargo: [
      { kind: 'lumber', name: 'lumber', mass: 480, x: BASE.x + 26, z: BASE.z - 12 },
      { kind: 'lumber', name: 'lumber', mass: 480, x: BASE.x + 26, z: BASE.z + 10 },
    ],
    drop: { x: RIDGE.x, z: RIDGE.z, r: 9 },
  },
  {
    id: 'fuel', title: 'Stock the ridge with fuel', brief: 'Sling the fuel drums to the marked spot by the ridge helipad. They are heavy, so keep some speed in the climb.',
    done: 'The ridge is now a refuel stop. You can switch helicopters there too.',
    cargo: [{ kind: 'drums', name: 'fuel drums', mass: 760, x: BASE.x + 26, z: BASE.z - 12 }],
    drop: { x: RIDGE.x + 15, z: RIDGE.z + 6, r: 6 },
  },
  {
    id: 'fire', kind: 'fire', rig: 'bucket', title: 'Put out the forest fire',
    done: 'The fire is out. With the smoke gone, a lost hiker has been spotted.',
  },
  {
    id: 'rescue', kind: 'rescue', rig: 'hoist', title: 'Rescue the injured hiker',
    done: 'The hiker is safe, and the story made the news. Tourists are asking for rides.', drop: { x: HIKER.x, z: HIKER.z, r: 4 },
  },
  { id: 'scenic', kind: 'tour', tour: 'river', title: 'Fly a scenic tour', done: 'Scenic tours are open. Pick more of them in the hangar. Next, campers want to see the canyon.' },
  { id: 'canyon', kind: 'tour', tour: 'canyon', title: 'Take campers up the canyon', done: 'You can land at the canyon camp now, and the Atlas heavy lifter has arrived in the hangar.' },
  {
    id: 'power', title: 'Power the canyon camp', brief: 'Sling the generator up the canyon. Only the Atlas can lift it.',
    done: 'The camp has power, so it is now a refuel stop.',
    cargo: [{ kind: 'generator', name: 'generator', mass: 1700, x: BASE.x + 26, z: BASE.z - 12 }],
    drop: { x: CAMP.x - 17, z: CAMP.z + 4, r: 7 },
  },
];
export const jobIndex = id => { const i = JOBS.findIndex(j => j.id === id); return i < 0 ? JOBS.length : i; };

export const PADS = [
  { id: 'base', name: 'Base', x: BASE.x, z: BASE.z, r: 9, fuel: () => true, open: () => true },
  { id: 'shop', name: 'The workshop', x: WORKSHOP.x, z: WORKSHOP.z, r: 8, fuel: () => false, repair: true, open: () => true },
  { id: 'ridge', name: 'Ridge', x: RIDGE.x, z: RIDGE.z, r: 9, fuel: g => g.did('fuel'), open: g => g.did('lumber') },
  { id: 'camp', name: 'Canyon camp', x: CAMP.x, z: CAMP.z, r: 9, fuel: g => g.did('power'), open: g => g.did('canyon') },
];

const OBSTACLES = [{ x: BASE.x - 27, z: BASE.z + 4, r: 10, h: 9 }, ...Object.values(LANDMARKS)];

// Saves from before there was a choice of helicopter. Their first job was the lumber.
function upgrade(s) {
  if (s.v === 2) return s;
  if (s.v !== 1) return null;
  const fresh = s.job === 0 && !s.cargo?.some(c => c.delivered);
  return fresh ? { ...s, v: 2, job: 0, cargo: [], rig: 'hook' } : { ...s, v: 2, job: s.job + 1, craft: 'medium' };
}

export class Game {
  constructor(saved) {
    this.options = { fuel: true, damage: true, wind: 'light' };
    this.time = 0; this.job = 0; this.crashes = 0; this.flown = 0; this.lastPad = 'base'; this.rig = 'hook'; this.hook = {}; this.fires = newFires();
    this.craft = 'small'; this.fleet = {}; this.tour = null; this.stars = {}; this.arrived = {};
    this.events = []; this.crashed = 0; this.carry = null; this.wind = { x: 0, y: 0, z: 0 };
    if (saved) saved = upgrade(saved);
    if (saved) {
      this.job = saved.job; this.crashes = saved.crashes; this.flown = saved.flown; this.lastPad = saved.lastPad;
      if (saved.craft in AIRCRAFT && this.owns(saved.craft)) this.craft = saved.craft;
      if (rigsFor(this).includes(saved.rig)) this.rig = saved.rig;
      for (const k in AIRCRAFT) if (saved.fleet?.[k]) this.fleet[k] = saved.fleet[k];
      this.stars = { ...saved.stars }; this.arrived = { ...saved.arrived };
      this.fires.forEach((f, i) => { f.heat = saved.fires?.[i] ?? f.heat; });
    }
    this.loadCargo();
    if (saved) this.cargo.forEach((c, i) => { if (saved.cargo?.[i]) Object.assign(c, saved.cargo[i]); });
    this.placeAtPad();
  }

  /** True once a job is finished. */
  did(id) { return this.job > jobIndex(id); }
  owns(craft) { const a = AIRCRAFT[craft].after; return !a || this.did(a); }
  get spec() { return specOf(this.craft); }
  // Each helicopter keeps its own fuel, damage and wear while it is parked.
  stable() { const { fuel, health, wear } = this.heli; this.fleet[this.craft] = { fuel, health, wear }; }

  save() {
    this.stable();
    return {
      v: 2, craft: this.craft, fleet: this.fleet, stars: this.stars, arrived: this.arrived, job: this.job, crashes: this.crashes, flown: this.flown, lastPad: this.lastPad, rig: this.rig, fires: this.fires.map(f => f.heat),
      cargo: this.cargo.map(({ x, y, z, delivered, health }) => ({ x, y, z, delivered, health })),
    };
  }

  emit(type, text) { this.events.push({ type, text }); }
  get current() { return JOBS[this.job] ?? null; }

  loadCargo() {
    this.cargo = (this.current?.cargo ?? []).map(c => ({
      ...c, home: { x: c.x, z: c.z }, y: groundHeight(c.x, c.z), vx: 0, vy: 0, vz: 0, delivered: false, health: 100, lost: 0,
    }));
  }

  returnCargo() {
    this.carry = null;
    for (const c of this.cargo) if (!c.delivered) this.sendHome(c);
  }
  sendHome(c) { Object.assign(c, { x: c.home.x, z: c.home.z, y: groundHeight(c.home.x, c.home.z), vx: 0, vy: 0, vz: 0, health: 100, lost: 0 }); }
  letGo() {
    const c = this.carry;
    this.carry = null;
    Object.assign(this.hook, { x: c.x, y: c.y + 1.6, z: c.z, vx: c.vx, vy: c.vy, vz: c.vz });
  }

  placeAtPad(where = this.lastPad) {
    const p = PADS.find(p => p.id === where && p.open(this)) ?? PADS[0];
    const { health = 100, wear = 0 } = this.heli ?? this.fleet[this.craft] ?? {};
    const y = groundHeight(p.x, p.z), c = this.carry;
    if (c) Object.assign(c, { y: groundHeight(c.x, c.z), vx: 0, vy: 0, vz: 0 }); // set down where it was, not dropped
    this.carry = null;
    // Crews fill the tank and patch a wreck up enough to fly. Wear stays until the workshop sees it.
    this.heli = Object.assign(newHeli(p.x, y, p.z, 0, this.craft), { health: Math.max(60, health), wear });
    if (this.tour) endTour(this);
    this.hook = { x: p.x + 3, y, z: p.z - 1, vx: 0, vy: 0, vz: 0 };
    resetRig(this);
    this.crashed = 0;
  }

  crash(why) {
    if (this.crashed) return;
    this.crashed = 2.6; this.crashes++; this.carry = null;
    // A load that goes down with you is battered but can still be collected.
    for (const c of this.cargo) if (c.lost) Object.assign(c, { lost: 0, health: 10 });
    this.emit('crash', why);
  }

  hurt(amount, what) {
    if (!this.options.damage) return this.emit('hit', what);
    this.heli.health -= amount;
    if (this.heli.health <= 0) return this.crash(what + ' finished off a damaged helicopter.');
    this.emit('hit', what);
  }

  hookable() {
    if (this.carry || this.rig !== 'hook') return null;
    return this.cargo.find(c => !c.delivered && !c.lost && Math.hypot(c.x - this.hook.x, c.y + 1.2 - this.hook.y, c.z - this.hook.z) < T.hookReach) ?? null;
  }

  // Parked on a pad with equipment, the hook button swaps what hangs underneath.
  get canRefit() {
    return !!this.pad?.fuel(this) && this.heli.grounded && this.heli.lever < 0.25 && !this.carry && !this.aboard && !this.tour && rigsFor(this).length > 1;
  }
  get nextRig() {
    const all = rigsFor(this), job = rigFor(this), want = all.includes(job) ? job : 'hook';
    return this.rig !== want ? want : all[(all.indexOf(this.rig) + 1) % all.length];
  }
  // Any pad with a fuel crew can also bring out another helicopter.
  get canSwitch() {
    return !!this.pad?.fuel(this) && this.heli.grounded && this.heli.lever < 0.25 && !this.carry && !this.aboard && !this.tour && !this.crashed;
  }
  switchTo(craft) {
    if (!this.canSwitch || !this.owns(craft) || craft === this.craft) return false;
    this.stable();
    const { x, z, yaw } = this.heli;
    this.craft = craft;
    this.heli = Object.assign(newHeli(x, groundHeight(x, z), z, yaw, craft), this.fleet[craft]);
    if (!rigsFor(this).includes(this.rig)) this.rig = 'hook';
    Object.assign(this.hook, { x: x + 3, y: groundHeight(x + 3, z - 1), z: z - 1, vx: 0, vy: 0, vz: 0 });
    resetRig(this);
    this.emit('switch', `You are flying the ${AIRCRAFT[craft].name}`);
    return true;
  }
  get toursOpen() { return Object.keys(TOURS).filter(k => (k === 'canyon' ? this.did('canyon') : this.did('scenic'))); }
  startTour(id) { if (this.canSwitch && this.pad.id === 'base') board(this, id); }

  get buttonLabel() {
    if (tourWaiting(this)) return 'Board';
    if (this.canRefit) return 'Fit ' + RIGS[this.nextRig].name.split(' ')[1];
    return this.rig !== 'hook' ? rigLabel(this) : this.carry ? 'Release' : 'Hook up';
  }
  get buttonReady() {
    if (tourWaiting(this)) return true;
    if (this.canRefit) return !suits(this);
    return this.rig === 'bucket' ? this.water > 60 : this.rig === 'hoist' ? true : !!(this.carry || this.hookable());
  }
  get slungMass() { return this.rig === 'hook' ? T.hookMass + (this.carry?.mass ?? 0) : rigLoad(this).mass; }

  toggleHook() {
    if (this.crashed) return;
    const waiting = tourWaiting(this);
    if (waiting) return board(this, waiting);
    if (this.canRefit) return fit(this, this.nextRig);
    if (this.rig !== 'hook') return rigButton(this);
    if (this.carry) {
      this.letGo();
      this.emit('release', 'Released');
      return;
    }
    const c = this.hookable();
    if (!c) return this.emit('miss', 'Bring the hook closer to a load');
    this.carry = c;
    c.vx = this.hook.vx; c.vy = Math.max(0, this.hook.vy); c.vz = this.hook.vz;
    this.emit('attach', 'Hooked ' + c.name);
  }

  // One end of the line is the helicopter, the other the hook or the hooked load.
  stepLine(dt) {
    const h = this.heli, b = this.carry ?? this.hook;
    const load = this.rig === 'hook' ? null : rigLoad(this), mass = this.slungMass, line = rigLine(this);
    const top = load ? load.top : this.carry ? 1.2 : 0;
    if (stowed(this)) {
      Object.assign(b, { x: h.x, y: h.y, z: h.z, vx: h.vx, vy: h.vy, vz: h.vz, onGround: false });
      this.lineTaut = true;
      return { x: 0, y: h.grounded ? 0 : -T.gravity * mass, z: 0 };
    }
    const dx = h.x - b.x, dy = h.y + 0.3 - (b.y + top), dz = h.z - b.z;
    const len = Math.hypot(dx, dy, dz) || 1e-6;
    const pull = { x: 0, y: 0, z: 0 };
    let fx = 0, fy = -T.gravity * mass, fz = 0;
    if (len > line) {
      const nx = dx / len, ny = dy / len, nz = dz / len;
      const rate = (h.vx - b.vx) * nx + (h.vy - b.vy) * ny + (h.vz - b.vz) * nz;
      const t = Math.max(0, mass * (T.lineStiffness * (len - line) + T.lineDamping * rate));
      fx += t * nx; fy += t * ny; fz += t * nz;
      pull.x = -t * nx; pull.y = -t * ny; pull.z = -t * nz;
    }
    this.lineTaut = len > line;
    const area = load ? load.area : this.carry ? 2.2 : 0.3;
    const rx = b.vx - this.wind.x, rz = b.vz - this.wind.z;
    const d = 0.6 * area * Math.hypot(rx, b.vy, rz) + mass * T.swingDrag;
    fx -= d * rx; fy -= d * b.vy; fz -= d * rz;
    b.vx += fx / mass * dt; b.vy += fy / mass * dt; b.vz += fz / mass * dt;
    this.moveBody(b, dt, this.rig === 'bucket');
    if (this.carry) Object.assign(this.hook, { x: b.x, y: b.y + 1.2, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz });
    return pull;
  }

  moveBody(b, dt, floats = false) {
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    const bed = groundHeight(b.x, b.z), g = floats ? rigFloor(this, bed) : bed;
    b.onGround = b.y <= g + 0.02;
    // Only loads and patients can be hurt. An empty hook or bucket shrugs it off.
    const frail = b.kind || (b === this.hook && this.aboard);
    b.shaken = Math.max(0, (b.shaken ?? 0) - dt);
    if (frail && !b.onGround && !b.lost) this.bump(b);
    if (b.y < g) {
      if (frail) { const s = groundSlope(b.x, b.z); this.knock(b, (b.vx * s.x + b.vz * s.z - b.vy) / Math.hypot(1, s.x, s.z), 'the ground'); }
      if (b.vy < -3 && b.kind) this.emit('thud', '');
      b.y = g; b.vy = Math.max(0, b.vy);
      const f = Math.exp(-7 * dt); b.vx *= f; b.vz *= f;
    }
  }

  // A load swinging into a tree, a building or a rock.
  bump(b) {
    const y = b.y + 0.6, against = (x, z, r, what) => {
      const dx = b.x - x, dz = b.z - z, d = Math.hypot(dx, dz) || 0.01;
      if (d > r) return false;
      const nx = dx / d, nz = dz / d, into = -(b.vx * nx + b.vz * nz);
      if (into <= 0) return false;
      b.vx += nx * into * 1.3; b.vz += nz * into * 1.3;
      this.knock(b, into, what);
      return true;
    };
    for (const [x, z, height, ground] of treesNear(b.x, b.z)) if (y < ground + height && against(x, z, 1.3 + 1.6 * (1 - Math.max(0, y - ground) / height), 'a tree')) return;
    for (const o of OBSTACLES) if (y < groundHeight(o.x, o.z) + o.h && against(o.x, o.z, o.r + 1, o.name ?? 'the hangar')) return;
  }
  knock(b, speed, what) {
    if (speed <= T.cargoSoft || b.shaken || b.lost || b.delivered || !this.options.damage) return;
    const harm = (speed - T.cargoSoft) * 9;
    b.shaken = 0.5;
    if (!b.kind) { this.comfort -= harm * 2 * T.discomfort; return this.emit('cargo-hit', `The patient hit ${what}`); }
    if (harm * T.cargoFragile < 0.5) return;
    b.health = Math.max(this.crashed ? 10 : 0, b.health - harm * T.cargoFragile);
    if (b.health > 0) return this.emit('cargo-hit', `The ${b.name} hit ${what}: ${Math.ceil(b.health)}% left`);
    b.lost = 3;
    if (b === this.carry) this.letGo();
    this.emit('cargo-lost', `The ${b.name} hit ${what} and ${/s$/.test(b.name) ? 'are' : 'is'} wrecked. A replacement will be waiting at base.`);
  }

  step(input, dt = STEP) {
    this.time += dt;
    const t = this.time, h = this.heli;
    if (this.crashed) {
      this.crashed -= dt;
      for (const c of this.cargo) if (!c.delivered) { c.vy -= T.gravity * dt; this.moveBody(c, dt); }
      if (this.crashed <= 0) { this.placeAtPad(); this.emit('respawn', 'Back at the pad. Your cargo is where it fell.'); }
      return;
    }
    this.wind = windAt(h.x, h.y, h.z, t, this.options.wind);

    if (!h.grounded) this.flown += dt;
    h.lever = Math.min(1, Math.max(0, input.lever));
    const fuelBefore = h.fuel, wearBefore = h.wear, pull = this.stepLine(dt);
    const ground = groundHeight(h.x, h.z);
    const wasV = { x: h.vx, y: h.vy, z: h.vz };
    stepHeli(h, input, dt, Math.max(ground, WATER), pull, this.wind, t);
    if (!this.options.fuel) h.fuel = Math.max(h.fuel, fuelBefore);
    if (!this.options.damage) h.wear = wearBefore;
    if (h.wear > wearBefore && (this.wearTold ?? -99) < t - 8) { this.wearTold = t; this.emit('wear', 'Over-torque is wearing the gearbox. Ease off the collective.'); }
    if (h.escaping) this.slid = true;
    if (!h.vrs) { if (this.slid) this.emit('escape', 'Clean sideways escape. You kept most of your height.'); this.slid = false; }
    this.contact(wasV, dt);
    if (this.crashed) return;

    // The mountains around the valley push you back in.
    for (const a of ['x', 'z']) {
      const [lo, hi] = EDGES[a], over = Math.max(lo - h[a], h[a] - hi);
      if (over > 0) { h['v' + a] += (h[a] < lo ? 1 : -1) * Math.min(12, over * 0.6) * dt; this.outside = true; } else if (over > -40) this.outside = false;
    }

    for (const c of this.cargo) {
      if (c === this.carry || c.delivered) continue;
      c.vy -= T.gravity * dt; this.moveBody(c, dt);
      if (c.lost && (c.lost -= dt) <= 0) this.sendHome(c);
    }
    this.service(dt);
    stepRig(this, dt);
    stepTour(this, dt);
    this.checkJob();
  }

  contact(v, dt) {
    const h = this.heli, g = groundHeight(h.x, h.z);
    if (g < WATER && h.y < WATER + 0.3) return this.crash('You went into the river.');
    const was = h.grounded;
    h.grounded = h.y <= g + 0.02;
    if (h.y < g) {
      const s = groundSlope(h.x, h.z);
      const flat = Math.hypot(v.x, v.z);
      const into = -(v.y - v.x * s.x - v.z * s.z);
      const tilt = Math.max(Math.abs(h.pitch), Math.abs(h.roll)), slope = Math.atan(Math.hypot(s.x, s.z));
      if (!was) {
        if (into > T.crashSpeed) return this.crash('You hit the ground too fast.');
        if (slope > 0.42 && h.lever < 0.35) return this.crash('The slope was too steep to land on.');
        if (tilt > 0.42 && into > 2) return this.crash('The rotor struck the ground.');
        const hard = Math.max(0, into - T.softTouch) * 11 + Math.max(0, flat - 5) * 4;
        if (hard > 1) this.hurt(hard, flat - 5 > into - T.softTouch ? 'A sliding landing' : 'A hard landing');
        else this.emit('touch', '');
        if (this.crashed) return;
      }
      h.y = g; h.vy = Math.max(0, h.vx * s.x + h.vz * s.z);
      // Weight on the skids holds the machine still; a light machine slides.
      const weight = Math.max(0, 1 - h.thrust / (T.gravity * massOf(h)));
      const f = Math.exp(-(0.4 + 6 * weight) * dt);
      h.vx *= f; h.vz *= f;
      if (was && weight < 0.6) {
        // A skid that drags or digs in scrapes first. Only a big lean goes all the way over.
        const lean = Math.abs(h.roll - Math.atan(s.x * Math.cos(h.yaw) - s.z * Math.sin(h.yaw))), slide = Math.hypot(h.vx, h.vz);
        if (lean > T.rollover * 1.5) return this.crash('One skid stuck and the helicopter rolled over. Lift off level.');
        this.scrape = (this.scrape ?? 0) + (Math.max(0, slide - 1.2) * 5 + Math.max(0, lean - T.rollover * 0.6) * 60) * T.scrape * dt;
        if (this.scrape > 4) { const n = this.scrape; this.scrape = 0; this.hurt(n, 'A skid dragged as you lifted off'); if (this.crashed) return; }
      }
      const settle = Math.min(1, 7 * weight * dt), cy = Math.cos(h.yaw), sy = Math.sin(h.yaw);
      h.pitch += (-Math.atan(s.x * sy + s.z * cy) - h.pitch) * settle;
      h.roll += (Math.atan(s.x * cy - s.z * sy) - h.roll) * settle;
      if (weight > 0.3) { h.yawV *= Math.exp(-8 * dt); if (slope > 0.42) return this.crash('The helicopter rolled down the slope.'); }
    }
    this.cooldown = Math.max(0, (this.cooldown ?? 0) - dt);
    if (this.cooldown) return;
    const R = this.spec.rotorRadius;
    const strike = (x, z, r, top) => {
      const dx = h.x - x, dz = h.z - z, d = Math.hypot(dx, dz) || 0.01;
      if (d > r + R * 0.85 || h.y > top) return;
      const speed = Math.hypot(h.vx, h.vy, h.vz);
      if (speed > T.crashSpeed) return this.crash('You flew into an obstacle.');
      h.vx = dx / d * 4; h.vz = dz / d * 4;
      this.cooldown = 0.7;
      this.hurt(18, 'A rotor strike');
    };
    for (const [x, z, height, y] of treesNear(h.x, h.z)) { strike(x, z, 0.8, y + height - 1.5); if (this.crashed) return; }
    for (const o of OBSTACLES) { strike(o.x, o.z, o.r, groundHeight(o.x, o.z) + o.h); if (this.crashed) return; }
  }

  padUnder() {
    const h = this.heli;
    return h.grounded ? PADS.find(p => p.open(this) && Math.hypot(h.x - p.x, h.z - p.z) < p.r) ?? null : null;
  }

  service(dt) {
    const h = this.heli, p = this.padUnder();
    this.pad = p;
    this.servicing = '';
    if (!p) {
      if (h.fuel <= 0 && h.grounded) { this.emptyFor = (this.emptyFor ?? 0) + dt; if (this.emptyFor > 3) { this.emptyFor = 0; this.placeAtPad(); this.emit('respawn', 'Out of fuel, so you were towed back to the pad.'); } }
      return;
    }
    if (this.lastPad !== p.id && p.id !== 'shop') { this.lastPad = p.id; this.emit('pad', p.name + ' is now your restart point'); }
    if (h.lever > 0.25) return;
    const full = this.spec.fuelMax;
    if (p.fuel(this) && h.fuel < full) { h.fuel = Math.min(full, h.fuel + T.refuelRate * full / 300 * dt); if (h.fuel < full - 1) this.servicing = 'Refueling'; }
    if (p.repair && (h.health < 100 || h.wear > 0)) {
      this.servicing = h.health < 100 ? 'Repairing the damage' : 'Rebuilding the gearbox';
      if (h.health < 100) h.health = Math.min(100, h.health + T.repairRate * dt); else h.wear = Math.max(0, h.wear - T.repairRate * 0.6 * dt);
      if (h.health >= 100 && !h.wear) this.emit('pad', 'Good as new');
    }
  }

  checkJob() {
    const j = this.current;
    if (!j || j.kind === 'tour') return;
    if (j.kind) { if (rigDone(this)) this.finishJob(j.kind === 'rescue' ? `${j.done} Patient comfort: ${Math.round(this.comfort)}%.` : j.done); return; }
    for (const c of this.cargo) {
      if (c.delivered || c === this.carry || !c.onGround || c.lost) continue;
      if (Math.hypot(c.vx, c.vz) < 0.4 && Math.hypot(c.x - j.drop.x, c.z - j.drop.z) < j.drop.r) {
        c.delivered = true;
        const left = this.cargo.filter(c => !c.delivered).length;
        if (left) this.emit('delivered', `Delivered at ${Math.ceil(c.health)}%. ${left} more to go.`);
      }
    }
    if (this.cargo.every(c => c.delivered)) {
      const whole = this.arrived[j.id] = Math.ceil(this.cargo.reduce((n, c) => n + c.health, 0) / this.cargo.length);
      this.finishJob(`${whole > 99 ? 'Not a scratch on it.' : `Cargo arrived at ${whole}%.`} ${j.done}`);
    }
  }

  finishJob(text) {
    if (this.current.kind === 'rescue') resetRig(this);
    this.job++;
    this.emit('job', text);
    this.loadCargo();
  }

  get brief() { return this.tour || this.current?.kind === 'tour' ? tourBrief(this) : this.current?.kind ? rigBrief(this) : this.current?.brief; }

  // The ring on the ground, if the job has one right now.
  get zone() {
    if (this.tour) { const t = tourTarget(this), at = t.zone ?? t; return { x: at.x, z: at.z, r: at.r ?? 9 }; }
    return this.aboard ? AMBULANCE : this.current?.drop ?? null;
  }

  // Where the player should go next.
  target() {
    const j = this.current;
    if (this.tour || j?.kind === 'tour') return tourTarget(this);
    if (!j) return null;
    if (j.kind) return rigTarget(this);
    if (this.rig !== 'hook') return { x: BASE.x, z: BASE.z, y: BASE.y, label: 'Land to fit the cargo hook' };
    if (this.carry) return { x: j.drop.x, z: j.drop.z, y: groundHeight(j.drop.x, j.drop.z), label: 'Drop here' };
    let best = null, bd = Infinity;
    for (const c of this.cargo) {
      const d = Math.hypot(c.x - this.heli.x, c.z - this.heli.z);
      if (!c.delivered && d < bd) { bd = d; best = c; }
    }
    return best && { x: best.x, y: best.y + 1.5, z: best.z, label: 'Pick up ' + best.name };
  }
}
