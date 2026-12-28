// Draws the trucks on the valley road: the flatbed with the landing pad, the one that takes the loads, the logging truck with its
// stakes, the marks on their beds, the ropes in the hands of the crew, the spray over the orchard, and what stays behind afterwards.
import * as THREE from '../vendor/three.min.js';
import { C, mat, box, cyl, put, cast, person, settle, Puffs } from './parts.js';
import { ORCHARD, groundHeight, roadX } from './terrain.js';
import { DECK, PAD, STAKES, onTruck } from './truckjobs.js';

const UP = new THREE.Vector3(0, 1, 0), A = new THREE.Vector3(), B = new THREE.Vector3(), rnd = n => (Math.random() - 0.5) * n;
const glow = (color, more) => new THREE.MeshBasicMaterial({ color, ...more });
function rope(m, a, b) { A.set(a.x, a.y, a.z); B.set(b.x, b.y, b.z).sub(A); const d = B.length() || 1e-3; m.scale.y = d; m.position.copy(A).addScaledVector(B.divideScalar(d), d / 2); m.quaternion.setFromUnitVectors(UP, B); }
const wheel = (g, x, z) => { put(g, cyl(0.5, 0.5, 0.36, mat(C.dark), 12), x, 0.5, z).rotation.z = Math.PI / 2; put(g, cyl(0.2, 0.2, 0.38, mat(0xc9cfd2), 8), x, 0.5, z).rotation.z = Math.PI / 2; };
/** A truck with its nose ahead (-z). Its middle is the middle of the bed. */
function truck(paint, half, long, floor) {
  const g = new THREE.Group(), nose = -long / 2 - 1.5, glass = mat(0x24404d), dark = mat(C.dark);
  put(g, box(1.1, 0.3, long + 3.2, dark), 0, 0.72, -1.3); put(g, box(half * 2, 0.2, long, mat(floor)), 0, DECK - 0.1, 0); put(g, box(half * 2 + 0.06, 0.16, long + 0.06, dark), 0, DECK - 0.26, 0);
  put(g, box(2.2, 1.3, 1.5, mat(paint)), 0, 1.45, nose + 0.45); put(g, box(2.05, 0.75, 1.3, mat(paint)), 0, 2.3, nose + 0.55); put(g, box(2.1, 0.75, 0.9, mat(paint)), 0, 1.15, nose - 0.6);
  put(g, box(1.85, 0.58, 0.08, glass), 0, 2.3, nose - 0.12); for (const s of [-1, 1]) { put(g, box(0.06, 0.5, 0.8, glass), s * 1.03, 2.3, nose + 0.5); put(g, box(0.3, 0.2, 0.08, mat(0xfff2c0)), s * 0.75, 1.15, nose - 1.06); put(g, box(0.25, 0.14, 0.06, mat(C.red)), s * (half - 0.2), DECK - 0.26, long / 2 + 0.06); wheel(g, s * 1.05, nose - 0.2); for (const z of [long / 2 - 1.1, long / 2 - 2.3]) wheel(g, s * 1.05, z); }
  return g;
}
function padTruck() {
  const g = truck(0x2f7e94, PAD.half, PAD.long, 0x6d7478), yellow = mat(0xf2c230), white = mat(C.cream);
  put(g, box(0.12, 0.02, PAD.long - 0.5, yellow), 0, DECK + 0.012, 0); for (const s of [-1, 1]) { put(g, box(0.1, 0.02, PAD.long - 0.2, white), s * (PAD.half - 0.1), DECK + 0.012, 0); put(g, box(PAD.half * 2 - 0.1, 0.02, 0.1, white), 0, DECK + 0.012, s * (PAD.long / 2 - 0.1)); }
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.9, 24), white); ring.rotation.x = -Math.PI / 2; put(g, ring, 0, DECK + 0.02, 0);
  for (const s of [-1, 1]) { const t = put(g, cyl(0.42, 0.42, 2.2, mat(0xf4f1ea), 10), s * 1.05, 0.62, -0.4); t.rotation.x = Math.PI / 2; } // the tanks under the pad
  return g;
}
function logTruck() {
  const g = truck(C.red, 1.2, 8.4, 0x3b454d), steel = mat(0xb9c1c2);
  for (const z of [-2.9, 0, 2.9]) { put(g, box(STAKES.side * 2 + 0.2, 0.14, 0.24, steel), 0, DECK + 0.02, z); for (const s of [-1, 1]) put(g, box(0.13, STAKES.high, 0.16, steel), s * STAKES.side, DECK + STAKES.high / 2, z); }
  put(g, box(2.5, 1.5, 0.12, steel), 0, DECK + 0.75, -4.1); return g;
}
const done = g => { cast(g); settle(g, {}); return g; };

/** Loads made for these trucks. */
export function truckLoad(kind) {
  const g = new THREE.Group();
  if (kind === 'roofing') {
    for (let i = 0; i < 5; i++) put(g, box(2.1, 0.13, 2.5, mat(i % 2 ? 0xa8402e : 0xc4553a)), rnd(0.06), 0.24 + i * 0.17, 0); for (const z of [-0.9, 0, 0.9]) put(g, box(2.1, 0.16, 0.14, mat(C.wood)), 0, 0.08, z);
    for (const z of [-0.8, 0.8]) put(g, box(2.16, 0.98, 0.07, mat(0xf2c230)), 0, 0.6, z);
  } else {
    const bark = [mat(0x7a4d2c), mat(0x8a5a34), mat(0x6b4326)], cut = mat(0xe2ae6b);
    [[-0.34, 0.2], [0, 0.2], [0.34, 0.2], [-0.18, 0.5], [0.18, 0.5], [0, 0.8]].forEach(([x, y], i) => { const l = 6.6 + (i % 3) * 0.3, o = cyl(0.17, 0.19, l, bark[i % 3], 8), e = cyl(0.145, 0.165, l + 0.02, cut, 8); o.rotation.x = e.rotation.x = Math.PI / 2; put(g, o, x, y, 0); put(g, e, x, y, 0); });
    for (const z of [-1.8, 1.8]) put(g, box(1.02, 0.98, 0.07, mat(0xf2c230)), 0, 0.49, z);
  }
  for (const x of [-0.45, 0.45]) for (const z of [-0.8, 0.8]) { const a = new THREE.Vector3(x, 1, z), b = new THREE.Vector3(0, 2.2, 0), l = cyl(0.02, 0.02, 1, mat(C.dark), 4); rope(l, a, b); g.add(l); (g.userData.legs ??= []).push(l); }
  cast(g); settle(g, { legs: g.userData.legs }); return g;
}

export class TrucksView {
  constructor(land) {
    const g = (this.g = put(land, new THREE.Group())), group = () => put(g, new THREE.Group());
    this.pad = group(); this.pad.add(done(padTruck())); this.flat = group(); this.flat.add(done(truck(0x4f9d6a, 1.4, 9.6, C.wood))); this.logs = group(); this.logs.add(done(logTruck()));
    this.grower = group(); this.grower.add(done(person(0x4f9d6a))); this.helper = group(); this.helper.add(done(person(0xe8782a)));
    // The marks where the next load belongs. They turn green when it would lie well.
    const frame = (w, d) => { const o = group(), m = glow(0xf2c230, { transparent: true, opacity: 0.95, depthWrite: false }); for (const s of [-1, 1]) { put(o, box(0.1, 0.03, d, m), s * w / 2, 0, 0); put(o, box(w, 0.03, 0.1, m), 0, 0, s * d / 2); } o.userData.paint = m; return o; };
    this.mark = frame(2.3, 2.6); this.markLogs = frame(1.15, 7);
    this.ropes = [0, 1].map(() => put(g, cyl(0.025, 0.025, 1, glow(0xffe08a), 4)));
    // Squares of the orchard that still wait for spray.
    this.dry = new THREE.InstancedMesh(new THREE.PlaneGeometry(12.6, 12.6).rotateX(-Math.PI / 2), glow(0xffc02a, { transparent: true, opacity: 0.6, depthWrite: false }), 30); this.dry.frustumCulled = false; g.add(this.dry); this.m = new THREE.Matrix4();
    this.spray = new Puffs(g, 240, 0xdff3f2, 0.9, 0.55, true);
    // What stays after the jobs: the truck by the orchard road, and the loaded ones on their way out of the valley.
    const parked = (z, side, make) => { const o = group(), x = roadX(z) + side; o.position.set(x, groundHeight(x, z), z); make(o); return o; };
    this.after = parked(236, 9, o => o.add(done(padTruck())));
    this.loaded = parked(352, 8, o => { o.add(done(truck(0x4f9d6a, 1.4, 9.6, C.wood))); for (const z of [-3.1, 0, 3.1]) { const l = put(o, truckLoad('roofing'), 0, DECK, z); l.userData.legs.forEach(m => { m.visible = false; }); } });
  }
  update(game, dt) {
    const f = game.field, kind = f && game.current?.kind, pad = kind === 'flatbed', load = kind === 'loading', h = game.heli;
    const pose = (o, t) => { o.position.set(t.x, t.y, t.z); o.rotation.y = t.yaw; };
    this.pad.visible = pad; this.flat.visible = this.logs.visible = load; this.after.visible = game.did('flatbed') && !pad && !load; this.loaded.visible = game.did('loading') && !pad && !load;
    this.dry.visible = pad && ['spray', 'fill', 'wait'].includes(f.phase); this.grower.visible = this.helper.visible = pad && f.truck.v < 0.3 && f.turn <= 0 && ['wait', 'fill'].includes(f.phase);
    if (pad) {
      pose(this.pad, f.truck);
      if (this.grower.visible) [[this.grower, 3.6, 3.4], [this.helper, 4.2, -1.6]].forEach(([o, u, v]) => { const p = onTruck(f.truck, u, v); o.position.set(p.x, groundHeight(p.x, p.z), p.z); o.rotation.y = Math.atan2(p.x - h.x, p.z - h.z); });
      if (this.dry.visible) { let n = 0; for (const b of f.blocks) if (b.got < 0.7) this.dry.setMatrixAt(n++, this.m.makeTranslation(b.x, ORCHARD.y + 0.3, b.z)); this.dry.count = n; this.dry.instanceMatrix.needsUpdate = true; }
      if (f.open && dt) for (let i = 0; i < 5; i++) { const u = rnd(7), c = Math.cos(h.yaw), s = Math.sin(h.yaw); this.spray.add({ life: 1.3, x: h.x + u * c, y: h.y + 0.1, z: h.z - u * s, vx: h.vx * 0.4, vy: -3.5, vz: h.vz * 0.4 }); }
    }
    this.spray.update(dt, 3, game.wind);
    const a = load ? f.aim : null, c = game.carry; this.mark.visible = this.markLogs.visible = false; for (const r of this.ropes) r.visible = false;
    if (!load) return;
    pose(this.flat, f.trucks[0]); pose(this.logs, f.trucks[1]);
    if (!a) return;
    const logs = a.t.id === 'logs', m = logs ? this.markLogs : this.mark, [u, v, up] = a.t.spots[a.i], p = onTruck(a.t, u, v, up + 0.06), good = Math.abs(a.askew) < 0.3 && Math.abs(a.dv) < 0.6 && Math.abs(a.du) < (logs ? 1 : 0.5);
    m.visible = true; m.position.set(p.x, p.y, p.z); m.rotation.y = a.t.yaw; m.userData.paint.color.set(good ? 0x8dff7a : 0xf2c230);
    // Whoever stands nearest holds the ropes.
    if (f.help) [...game.crew].filter(o => !o.down).sort((x, y) => Math.hypot(x.x - c.x, x.z - c.z) - Math.hypot(y.x - c.x, y.z - c.z)).slice(0, 2).forEach((o, i) => { const s = i ? -1 : 1, k = logs ? 3 : 1.1, r = this.ropes[i]; r.visible = true; rope(r, { x: o.x, y: o.y + 1.1, z: o.z }, { x: c.x + Math.sin(c.yaw) * k * s, y: c.y + 0.5, z: c.z + Math.cos(c.yaw) * k * s }); });
  }
}
