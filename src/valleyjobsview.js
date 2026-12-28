// Draws the later valley jobs: the campers and their bus, the water in the tank, the seed and the sprouts, and
// the beads along the power line that show where the camera has looked.
import * as THREE from '../vendor/three.min.js';
import { C, mat, box, cyl, put, cast, person, beam, Puffs } from './parts.js';
import { BUS, CAMP, SEEDS, TANK_SPOT } from './terrain.js';
import { AIRCRAFT } from './aircraft.js';
import { SUPPLY } from './valleyjobs.js';
import { hash, landHeight } from './world.js';

const rnd = n => (Math.random() - 0.5) * n;
const glow = (color, more) => new THREE.MeshBasicMaterial({ color, ...more });
const COATS = [0xd9412b, 0x2f7e94, 0xf2c230, 0x6b8f5a, 0xe8782a, 0xf7ecd8, 0x7b5b93];
const wheels = (g, xs, zs) => { for (const x of xs) for (const z of zs) { const w = cyl(0.55, 0.55, 0.4, mat(C.dark), 10); w.rotation.z = Math.PI / 2; put(g, w, x, 0.55, z); } };

function bus() {
  const g = new THREE.Group(), glass = mat(0x24404d);
  put(g, box(2.7, 2.5, 10, mat(0xf2c230)), 0, 1.95, 0); put(g, box(2.5, 0.2, 9.6, mat(C.cream)), 0, 3.3, 0); put(g, box(2.76, 0.3, 10.06, mat(C.dark)), 0, 1.1, 0);
  for (let i = 0; i < 5; i++) put(g, box(2.78, 0.95, 1.4, glass), 0, 2.45, -3.4 + i * 1.75); put(g, box(2.3, 1.1, 0.1, glass), 0, 2.4, -5.02);
  wheels(g, [-1.25, 1.25], [-3.3, 3.2]); return cast(g);
}
function seedTruck() {
  const g = new THREE.Group();
  put(g, box(2.6, 0.4, 7, mat(C.wood)), 0, 1.2, 1); put(g, box(2.6, 2.3, 2.2, mat(0x6b8f5a)), 0, 2, -4); put(g, box(2.3, 0.9, 0.1, mat(0x24404d)), 0, 2.5, -5.12); wheels(g, [-1.2, 1.2], [-3.8, 2.6]);
  g.userData.sacks = Array.from({ length: 12 }, (_, i) => put(g, box(1, 0.45, 1.3, mat(i % 2 ? 0xe6d3a8 : 0xd4bd8b)), i % 2 ? 0.6 : -0.6, 1.65 + Math.floor(i / 6) * 0.45, -1.2 + Math.floor(i % 6 / 2) * 1.6)); return cast(g);
}
function pump() { const g = new THREE.Group(); put(g, box(1.6, 0.9, 1.1, mat(C.red)), 0, 0.6, 0); put(g, cyl(0.3, 0.3, 0.7, mat(C.dark), 8), 0.3, 1.3, 0); return cast(g); }

const TUFTS = 9; // on each square of hillside
export class ValleyJobsView {
  constructor(g) {
    const land = (o, p, x, z) => put(this.group, o, p.x + x, landHeight(p.x + x, p.z + z), p.z + z);
    this.group = put(g, new THREE.Group());
    // The camp: people waiting beside the pad, and the bus that takes them away.
    this.bus = land(bus(), BUS, -14, 2); this.bus.rotation.y = 0.12;
    const crowd = (p, x, z) => Array.from({ length: 14 }, (_, i) => land(cast(person(COATS[i % COATS.length])), p, x + (i % 3) * 1.3 + hash(i, 3) * 0.5, z + Math.floor(i / 3) * 1.4 + hash(3, i) * 0.6));
    this.wait = crowd(CAMP, 12, -5); this.safe = crowd(BUS, -11.5, -4); this.boarding = [cast(person(COATS[0])), cast(person(COATS[3]))].map(p => put(this.group, p));
    // The hose that fills the tank.
    this.pump = land(pump(), TANK_SPOT, -8, 3); const y = landHeight(TANK_SPOT.x, TANK_SPOT.z);
    this.hose = put(this.group, new THREE.Group()); beam(this.hose, [TANK_SPOT.x - 8, y + 0.8, TANK_SPOT.z + 3], [TANK_SPOT.x - 3.6, y + 1.9, TANK_SPOT.z + 1.2], 0.16, mat(0xe0a526)); beam(this.hose, [TANK_SPOT.x - 3.6, y + 1.9, TANK_SPOT.z + 1.2], [TANK_SPOT.x - 2.2, y + 1.7, TANK_SPOT.z + 0.7], 0.16, mat(0xe0a526));
    this.pool = new THREE.Mesh(new THREE.CircleGeometry(2.62, 28), new THREE.MeshLambertMaterial({ color: 0x4fb0c4 })); this.pool.rotation.x = -Math.PI / 2; this.group.add(this.pool);
    this.spray = new Puffs(this.group, 60, 0xbfe6ee, 0.7, 0.8);
    // Seed: the truck, sprouts that thicken where it lands, and a ring where it would come down.
    this.truck = land(seedTruck(), SEEDS, -11, 1); this.truck.rotation.y = 0.1;
    this.sprouts = new THREE.InstancedMesh(new THREE.ConeGeometry(0.5, 1.1, 4), new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), 104 * TUFTS); this.sprouts.frustumCulled = false; this.group.add(this.sprouts); this.m = new THREE.Matrix4(); this.green = new THREE.Color();
    const ring = new THREE.RingGeometry(0.93, 1, 48); ring.rotateX(-Math.PI / 2); this.ring = put(this.group, new THREE.Mesh(ring, glow(0x6fd6f0, { transparent: true, opacity: 0.9, depthTest: false, side: THREE.DoubleSide })));
    this.seed = new Puffs(this.group, 260, 0xe9d9a0, 0.45, 0.9);
    // Beads on the wire vanish where the camera has looked. A flag marks each bad joint that was found.
    this.beads = Array.from({ length: 32 }, () => put(this.group, new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6), glow(0x1f4f8f))));
    this.flags = Array.from({ length: 4 }, () => put(this.group, new THREE.Mesh(new THREE.OctahedronGeometry(0.9), glow(0xff7a2c))));
  }
  update(game, dt) {
    const f = game.field, kind = game.current?.kind, is = k => kind === k && !!f, h = game.heli, camp = is('evacuate'), tank = is('firetank') && !!game.cargo[0]?.delivered, seed = is('seeding'), line = is('inspect');
    this.bus.visible = camp; this.wait.forEach((p, i) => { p.visible = camp && i < f.waiting; }); this.safe.forEach((p, i) => { p.visible = camp && i < f.safe; });
    // Two people on their way to the door or away from it.
    const out = camp && !f.loading && f.aboard > 0 && h.grounded && f.next > 0, half = 1.4 * AIRCRAFT[h.craft].look.scale;
    this.boarding.forEach((p, i) => { p.visible = camp && (f.loading || out); if (!p.visible) return; const to = out ? BUS : CAMP, k = ((game.time * 0.4 + i * 0.5) % 1), u = out ? 1 - k : k, sx = to.x + (out ? -9 : 11), x = sx + (h.x + (out ? -half : half) - sx) * u, z = to.z + (h.z - to.z) * u; p.position.set(x, landHeight(x, z), z); p.rotation.y = Math.PI / 2; });

    this.pump.visible = this.hose.visible = this.pool.visible = tank;
    if (tank) { const c = game.cargo[0]; this.pool.position.set(c.x, c.y + 0.15 + 1.2 * f.water / 2400, c.z); if (Math.random() < dt * 25) this.spray.add({ life: 0.5, x: TANK_SPOT.x - 2.2, y: c.y + 1.7, z: TANK_SPOT.z + 0.7, vx: 2 + rnd(1), vy: 0.5, vz: -0.6 + rnd(1) }); }
    this.spray.update(dt, 9.8);

    this.truck.visible = this.sprouts.visible = seed; this.ring.visible = seed && !!game.carry && !game.carry.onGround && f.mix > 0;
    if (seed) {
      this.truck.userData.sacks.forEach((s, i) => { s.visible = f.stock > i * SUPPLY / 12 + 1; });
      let n = 0;
      f.cells.forEach((o, i) => { const thick = Math.min(1, o.got / 0.6); for (let k = 0; k < TUFTS; k++) { if (thick < (k + 0.3) / TUFTS) break; const x = o.x + (hash(i, k) - 0.5) * 12, z = o.z + (hash(k + 5, i) - 0.5) * 12, s = 0.7 + 0.7 * hash(i + k, 2); this.m.makeScale(s, s, s).setPosition(x, landHeight(x, z) + 0.45 * s, z); this.sprouts.setMatrixAt(n, this.m); this.sprouts.setColorAt(n++, this.green.set(o.got > 1.5 ? 0xb9c24a : o.got >= 0.6 ? 0x5fa84a : 0x9fbf6a)); } });
      this.sprouts.count = n; this.sprouts.instanceMatrix.needsUpdate = true; if (this.sprouts.instanceColor) this.sprouts.instanceColor.needsUpdate = true;
      if (this.ring.visible && f.at) { const a = f.at, y = Math.max(...[0, 1, 2, 3].map(i => landHeight(a.x + Math.cos(i * 1.571) * a.r * 0.7, a.z + Math.sin(i * 1.571) * a.r * 0.7)), landHeight(a.x, a.z)); this.ring.position.set(a.x, y + 0.6, a.z); this.ring.scale.setScalar(a.r); this.ring.material.color.set(f.over ? 0x8dff7a : 0x6fd6f0); }
      if (f.open) for (let i = 0; i < 6; i++) { const c = game.cargo[0], a = rnd(6.283) * 2, v = 4 + Math.random() * 5; this.seed.add({ life: 1.6, x: c.x, y: c.y + 0.3, z: c.z, vx: c.vx + Math.cos(a) * v, vy: -4, vz: c.vz + Math.sin(a) * v }); }
      for (const p of this.seed.p) if (p.life > 0 && p.y < landHeight(p.x, p.z)) p.life = 0;
    }
    this.seed.update(dt, 4, game.wind);

    this.beads.forEach((b, i) => { const o = line && f.line[i]; b.visible = !!o && !o.seen; if (o) b.position.set(o.x, o.y + 0.2, o.z); });
    this.flags.forEach((b, i) => { const o = line && f.hot[i]; b.visible = !!o && o.found; if (o) { b.position.set(o.x, o.y + 1.8 + 0.2 * Math.sin(game.time * 3), o.z); b.rotation.y = game.time; } });
  }
}
