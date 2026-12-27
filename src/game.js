// Game rules: contact, sling line, jobs, saving. No rendering in here.
import { TUNE as T } from './tuning.js';
import { newHeli, stepHeli } from './flight.js';
import { RIGS, newFires, resetRig, fit, rigsFor, rigLoad, rigLine, rigFloor, rigButton, rigLabel, stepRig, rigTarget, rigBrief, rigDone, stowed } from './missions.js';
import { groundHeight, groundSlope, treesNear, WATER, BASE, RIDGE, HIKER } from './terrain.js';

export const STEP = 1 / 120;
const EDGE = 790;

export const JOBS = [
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
    done: 'The ridge is now a refuel stop.',
    cargo: [{ kind: 'drums', name: 'fuel drums', mass: 760, x: BASE.x + 26, z: BASE.z - 12 }],
    drop: { x: RIDGE.x + 15, z: RIDGE.z + 6, r: 6 },
  },
  {
    id: 'fire', kind: 'fire', rig: 'bucket', title: 'Put out the forest fire',
    done: 'The fire is out. With the smoke gone, a lost hiker has been spotted.',
  },
  {
    id: 'rescue', kind: 'rescue', rig: 'hoist', title: 'Rescue the injured hiker',
    done: 'The hiker is safe.', drop: { x: HIKER.x, z: HIKER.z, r: 4 },
  },
];

export const PADS = [
  { id: 'base', name: 'Base', x: BASE.x, z: BASE.z, r: 9, fuel: () => true, repair: true, open: () => true },
  { id: 'ridge', name: 'Ridge', x: RIDGE.x, z: RIDGE.z, r: 9, fuel: g => g.job >= 2, repair: false, open: g => g.job >= 1 },
];

const OBSTACLES = [{ x: BASE.x - 27, z: BASE.z + 4, r: 10, h: 9 }];

export class Game {
  constructor(saved) {
    this.options = { fuel: true, damage: true, wind: true };
    this.time = 0; this.job = 0; this.crashes = 0; this.flown = 0; this.lastPad = 'base'; this.rig = 'hook'; this.hook = {}; this.fires = newFires();
    this.events = []; this.crashed = 0; this.carry = null; this.wind = { x: 0, y: 0, z: 0 };
    if (saved?.v === 1) {
      this.job = saved.job; this.crashes = saved.crashes; this.flown = saved.flown; this.lastPad = saved.lastPad;
      if (saved.rig in RIGS && this.job >= RIGS[saved.rig].from) this.rig = saved.rig;
      this.fires.forEach((f, i) => { f.heat = saved.fires?.[i] ?? f.heat; });
    }
    this.loadCargo();
    if (saved?.v === 1) this.cargo.forEach((c, i) => { if (saved.cargo?.[i]) Object.assign(c, saved.cargo[i]); });
    this.placeAtPad();
  }

  save() {
    return {
      v: 1, job: this.job, crashes: this.crashes, flown: this.flown, lastPad: this.lastPad, rig: this.rig, fires: this.fires.map(f => f.heat),
      cargo: this.cargo.map(({ x, y, z, delivered }) => ({ x, y, z, delivered })),
    };
  }

  emit(type, text) { this.events.push({ type, text }); }
  get current() { return JOBS[this.job] ?? null; }

  loadCargo() {
    this.cargo = (this.current?.cargo ?? []).map(c => ({
      ...c, home: { x: c.x, z: c.z }, y: groundHeight(c.x, c.z), vx: 0, vy: 0, vz: 0, delivered: false,
    }));
  }

  returnCargo() {
    this.carry = null;
    for (const c of this.cargo) if (!c.delivered) Object.assign(c, { x: c.home.x, z: c.home.z, y: groundHeight(c.home.x, c.home.z), vx: 0, vy: 0, vz: 0 });
  }

  placeAtPad() {
    const p = PADS.find(p => p.id === this.lastPad && p.open(this)) ?? PADS[0];
    const y = groundHeight(p.x, p.z);
    this.carry = null;
    this.heli = newHeli(p.x, y, p.z, 0);
    this.hook = { x: p.x + 3, y, z: p.z - 1, vx: 0, vy: 0, vz: 0 };
    resetRig(this);
    this.crashed = 0;
  }

  crash(why) {
    if (this.crashed) return;
    this.crashed = 2.6; this.crashes++; this.carry = null;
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
    return this.cargo.find(c => !c.delivered && Math.hypot(c.x - this.hook.x, c.y + 1.2 - this.hook.y, c.z - this.hook.z) < T.hookReach) ?? null;
  }

  // Parked on a pad with equipment, the hook button swaps what hangs underneath.
  get canRefit() {
    return !!this.pad?.fuel(this) && this.heli.grounded && this.heli.lever < 0.25 && !this.carry && !this.aboard && rigsFor(this).length > 1;
  }
  get nextRig() {
    const all = rigsFor(this), want = this.current?.rig ?? 'hook';
    return this.rig !== want ? want : all[(all.indexOf(this.rig) + 1) % all.length];
  }
  get buttonLabel() {
    if (this.canRefit) return 'Fit ' + RIGS[this.nextRig].name.split(' ')[1];
    return this.rig !== 'hook' ? rigLabel(this) : this.carry ? 'Release' : 'Hook up';
  }
  get buttonReady() {
    if (this.canRefit) return this.rig !== (this.current?.rig ?? 'hook');
    return this.rig === 'bucket' ? this.water > 60 : this.rig === 'hoist' ? true : !!(this.carry || this.hookable());
  }
  get slungMass() { return this.rig === 'hook' ? T.hookMass + (this.carry?.mass ?? 0) : rigLoad(this).mass; }

  toggleHook() {
    if (this.crashed) return;
    if (this.canRefit) return fit(this, this.nextRig);
    if (this.rig !== 'hook') return rigButton(this);
    if (this.carry) {
      const c = this.carry;
      this.carry = null;
      Object.assign(this.hook, { x: c.x, y: c.y + 1.6, z: c.z, vx: c.vx, vy: c.vy, vz: c.vz });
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
    if (b.y < g) {
      if (b.vy < -3 && b.kind) this.emit('thud', '');
      b.y = g; b.vy = Math.max(0, b.vy);
      const f = Math.exp(-7 * dt); b.vx *= f; b.vz *= f;
    }
  }

  step(input, dt = STEP) {
    this.time += dt;
    const t = this.time, w = T.wind, h = this.heli;
    if (this.crashed) {
      this.crashed -= dt;
      for (const c of this.cargo) if (!c.delivered) { c.vy -= T.gravity * dt; this.moveBody(c, dt); }
      if (this.crashed <= 0) { this.placeAtPad(); this.emit('respawn', 'Back at the pad. Your cargo is where it fell.'); }
      return;
    }
    const lift = 0.5 + Math.min(1, Math.max(0, h.y) / 130);
    const blow = this.options.wind ? lift * T.windScale : 0;
    const gust = w.gust * (Math.sin(t * 0.7) * Math.sin(t * 0.23 + 2) + 0.4 * Math.sin(t * 1.9));
    this.wind = { x: (w.x + gust) * blow, y: 0, z: (w.z + gust * 0.5) * blow };

    if (!h.grounded) this.flown += dt;
    h.lever = Math.min(1, Math.max(0, input.lever));
    const fuelBefore = h.fuel, pull = this.stepLine(dt);
    const ground = groundHeight(h.x, h.z);
    const wasV = { x: h.vx, y: h.vy, z: h.vz };
    stepHeli(h, input, dt, Math.max(ground, WATER), pull, this.wind, t);
    if (!this.options.fuel) h.fuel = Math.max(h.fuel, fuelBefore);
    this.contact(wasV, dt);
    if (this.crashed) return;

    // The mountains around the valley push you back in.
    for (const a of ['x', 'z']) {
      const over = Math.abs(h[a]) - EDGE;
      if (over > 0) { h['v' + a] -= Math.sign(h[a]) * Math.min(12, over * 0.6) * dt; this.outside = true; } else if (over > -40) this.outside = false;
    }

    for (const c of this.cargo) if (c !== this.carry && !c.delivered) { c.vy -= T.gravity * dt; this.moveBody(c, dt); }
    this.service(dt);
    stepRig(this, dt);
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
      const weight = Math.max(0, 1 - h.thrust / (T.gravity * (T.emptyMass + h.fuel)));
      const f = Math.exp(-(0.4 + 6 * weight) * dt);
      h.vx *= f; h.vz *= f;
      if (was && weight < 0.6 && Math.abs(h.roll - Math.atan(s.x * Math.cos(h.yaw) - s.z * Math.sin(h.yaw))) > T.rollover) return this.crash('One skid stuck and the helicopter rolled over. Lift off level.');
      const settle = Math.min(1, 7 * weight * dt), cy = Math.cos(h.yaw), sy = Math.sin(h.yaw);
      h.pitch += (-Math.atan(s.x * sy + s.z * cy) - h.pitch) * settle;
      h.roll += (Math.atan(s.x * cy - s.z * sy) - h.roll) * settle;
      if (weight > 0.3) { h.yawV *= Math.exp(-8 * dt); if (slope > 0.42) return this.crash('The helicopter rolled down the slope.'); }
    }
    this.cooldown = Math.max(0, (this.cooldown ?? 0) - dt);
    if (this.cooldown) return;
    const R = T.rotorRadius;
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
    if (this.lastPad !== p.id) { this.lastPad = p.id; this.emit('pad', p.name + ' is now your restart point'); }
    if (h.lever > 0.25) return;
    if (p.fuel(this) && h.fuel < T.fuelMax) { h.fuel = Math.min(T.fuelMax, h.fuel + T.refuelRate * dt); if (h.fuel < T.fuelMax - 1) this.servicing = 'Refueling'; }
    if (p.repair && h.health < 100) { h.health = Math.min(100, h.health + T.repairRate * dt); this.servicing = 'Repairing'; }
  }

  checkJob() {
    const j = this.current;
    if (!j) return;
    if (j.kind) { if (rigDone(this)) this.finishJob(j.kind === 'rescue' ? `${j.done} Patient comfort: ${Math.round(this.comfort)}%.` : j.done); return; }
    for (const c of this.cargo) {
      if (c.delivered || c === this.carry || !c.onGround) continue;
      if (Math.hypot(c.vx, c.vz) < 0.4 && Math.hypot(c.x - j.drop.x, c.z - j.drop.z) < j.drop.r) {
        c.delivered = true;
        const left = this.cargo.filter(c => !c.delivered).length;
        if (left) this.emit('delivered', `Delivered. ${left} more to go.`);
      }
    }
    if (this.cargo.every(c => c.delivered)) this.finishJob(j.done);
  }

  finishJob(text) {
    if (this.current.kind === 'rescue') resetRig(this);
    this.job++;
    this.emit('job', text);
    this.loadCargo();
  }

  get brief() { return this.current?.kind ? rigBrief(this) : this.current?.brief; }

  // Where the player should go next.
  target() {
    const j = this.current;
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
