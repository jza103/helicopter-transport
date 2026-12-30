// Draws the places and people of the field jobs: tree farm, orchard, valley road,
// searchlight, cars, and whoever is out there at night.
import * as THREE from '../vendor/three.min.js';
import { C, mat, box, cyl, put, cast, person } from './parts.js';
import { AMBULANCE, BASE, LODGE, MILL, RIDGE, CAMP, HOSPITAL, FARM, LOADING, ORCHARD, ROAD, roadX, groundHeight, WATER } from './terrain.js';
import { RADIO, truckAt } from './calls.js';
import { lamp, lampLit, trailing } from './field.js';

const glow = color => new THREE.MeshBasicMaterial({ color, fog: false });
const lerp = (a, b, k) => a + (b - a) * k;

function road() {
  const pos = [], idx = [], across = [-0.5, -0.17, 0.17, 0.5];
  let n = 0;
  for (let z = -ROAD.to; z <= ROAD.to; z += 3, n++) {
    const bend = (roadX(z + 1) - roadX(z - 1)) / 2, k = Math.hypot(1, bend);
    for (const a of across) { const x = roadX(z) + a * ROAD.width / k, zz = z - a * ROAD.width * bend / k; pos.push(x, groundHeight(x, zz) + 0.22, zz); }
    if (n) for (let i = 0; i < 3; i++) { const p = (n - 1) * 4 + i, q = n * 4 + i; idx.push(p, q, p + 1, p + 1, q, q + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0x5c5a5c, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide }));
  m.receiveShadow = true;
  return m;
}

function car(color, police) {
  const g = new THREE.Group(), dark = mat(C.dark);
  put(g, box(2, 0.75, 4.6, mat(color)), 0, 0.75, 0); put(g, box(1.7, 0.65, 2.3, mat(police ? 0xf4f1ea : 0x24404d)), 0, 1.4, 0.2);
  for (const x of [-0.95, 0.95]) for (const z of [-1.5, 1.5]) { const w = cyl(0.4, 0.4, 0.3, dark, 10); w.rotation.z = Math.PI / 2; put(g, w, x, 0.4, z); }
  for (const x of [-0.65, 0.65]) { put(g, box(0.4, 0.25, 0.1, glow(0xfff2c4)), x, 0.8, -2.32); put(g, box(0.4, 0.2, 0.1, glow(0xff3020)), x, 0.85, 2.32); }
  // Headlights on the road ahead.
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshBasicMaterial({ color: 0xffe9b0, transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }));
  pool.rotation.x = -Math.PI / 2; pool.scale.set(2.6, 6.5, 1); put(g, pool, 0, 0.35, -8.5); g.userData.pool = pool;
  if (police) { g.userData.bar = [0xff2a20, 0x2f6bff].map((c, i) => put(g, box(0.7, 0.24, 0.4, glow(c)), i ? 0.4 : -0.4, 1.85, 0.2)); }
  return g;
}

function deer() {
  const g = new THREE.Group(), fur = mat(0x9a6b42);
  put(g, box(0.5, 0.55, 1.3, fur), 0, 1, 0); put(g, box(0.25, 0.7, 0.25, fur), 0, 1.45, 0.6); put(g, box(0.24, 0.26, 0.5, fur), 0, 1.85, 0.78);
  for (const x of [-0.16, 0.16]) for (const z of [-0.5, 0.5]) put(g, box(0.12, 0.8, 0.12, fur), x, 0.4, z);
  return g;
}

const FAINT = 0.16; // how bright the light still looks past its reach, of 1

export class FieldView {
  /** land holds what stands in the valley; scene holds whoever comes along with a job. */
  constructor(scene, land) {
    this.s = land;
    land.add(road()); this.farm(); this.orchard(); this.padLights();
    const add = o => { o.visible = false; scene.add(o); return o; };
    this.hiker = add(cast(person(0xf2c230))); this.deer = [0, 1, 2].map(() => add(cast(deer())));
    this.embers = add(new THREE.Group()); put(this.embers, cyl(0.7, 0.9, 0.3, mat(C.dark), 8), 0, 0.15, 0); put(this.embers, cyl(0.4, 0.4, 0.12, glow(0xb03a12), 8), 0, 0.34, 0);
    this.team = [0, 1].map(() => { const p = add(cast(person(0xd9412b))); put(p, new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), glow(0xfff2c4)), 0.35, 1.2, -0.3); return p; });
    this.car = add(cast(car(0x7a2430))); this.police = [0, 1].map(() => add(cast(car(0x23313a, true))));
    this.runner = add(cast(person(0x2a2f36))); this.officers = [0, 1].map(() => add(cast(person(0x2f4a8a))));
    // What infrared sees: a white shape over anything warm.
    const blob = new THREE.SphereGeometry(1, 10, 8);
    this.heat = Array.from({ length: 12 }, () => add(new THREE.Mesh(blob, glow(0xffffff))));
    // Everything else that is warm shows too: people bright, chimneys and engines duller.
    this.people = Array.from({ length: 16 }, () => add(new THREE.Mesh(blob, glow(0xf4f4f4))));
    this.houses = [[BASE.x - 27, BASE.z + 4, 9.8], [HOSPITAL.x + 23, HOSPITAL.z, 10.2], [MILL.x - 31, MILL.z + 4, 8.4], [LODGE.x + 4, LODGE.z - 30, 10], [AMBULANCE.x + 10, AMBULANCE.z, 2.8], [CAMP.x + 15, CAMP.z - 2, 1]].map(([x, z, up]) => { const m = add(new THREE.Mesh(blob, glow(0x9aa0a0))); m.userData.at = { x, z, up }; return m; });
    this.engine = add(new THREE.Mesh(blob, glow(0xc8cccc)));
    this.spot = new THREE.SpotLight(0xfff4d6, 0, 0, 0.1, 0.35, 0); scene.add(this.spot, this.spot.target);
    const cone = new THREE.CylinderGeometry(0.02, 1, 1, 24, 1, true); cone.translate(0, -0.5, 0);
    this.beam = add(new THREE.Mesh(cone, new THREE.MeshBasicMaterial({ color: 0xfff4d6, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false })));
  }

  farm() {
    const spots = [];
    for (let x = -44; x <= 44; x += 3.4) for (let z = -45; z <= 45; z += 3.4) if ((z < -24 || z > 24) && Math.hypot(x, z) < 50) spots.push([x, z]);
    const cone = new THREE.ConeGeometry(0.85, 2.3, 6); cone.translate(0, 1.15, 0);
    const m = new THREE.InstancedMesh(cone, mat(0x3f6b4a), spots.length), t = new THREE.Matrix4();
    spots.forEach(([x, z], i) => { const k = 0.8 + 0.35 * Math.abs(Math.sin(i * 7.3)); t.makeScale(k, k, k).setPosition(FARM.x + x, groundHeight(FARM.x + x, FARM.z + z), FARM.z + z); m.setMatrixAt(i, t); });
    m.castShadow = true; m.frustumCulled = false; this.s.add(m);
    const truck = new THREE.Group(), red = mat(C.red), dark = mat(C.dark);
    put(truck, box(2.6, 0.4, 9, mat(C.wood)), 0, 1.2, 1); put(truck, box(2.6, 2.4, 2.2, red), 0, 2, -5); put(truck, box(2.3, 0.9, 0.1, mat(0x24404d)), 0, 2.5, -6.12);
    for (const x of [-1.2, 1.2]) for (const z of [-4.6, 2.6, 4]) { const w = cyl(0.55, 0.55, 0.4, dark, 10); w.rotation.z = Math.PI / 2; put(truck, w, x, 0.55, z); }
    put(this.s, cast(truck), LOADING.x + 13, groundHeight(LOADING.x + 13, LOADING.z), LOADING.z);
  }

  orchard() {
    this.trees = [];
    for (let b = 0; b < 30; b++) for (let i = 0; i < 4; i++) this.trees.push([b, ORCHARD.x + (b % 6 - 2.5) * 14 + (i % 2 - 0.5) * 7, ORCHARD.z + (Math.floor(b / 6) - 2) * 14 + (Math.floor(i / 2) - 0.5) * 7]);
    const crown = new THREE.IcosahedronGeometry(1.9, 0), trunk = new THREE.CylinderGeometry(0.16, 0.22, 1.6, 5), t = new THREE.Matrix4(), n = this.trees.length;
    this.crowns = new THREE.InstancedMesh(crown, mat(0xffffff), n); this.byDay = this.crowns.material; this.byCold = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const wood = new THREE.InstancedMesh(trunk, mat(0x7a4d2c), n);
    this.trees.forEach(([, x, z], i) => { const y = groundHeight(x, z); t.makeRotationY(i).setPosition(x, y + 2.7, z); this.crowns.setMatrixAt(i, t); t.makeTranslation(x, y + 0.8, z); wood.setMatrixAt(i, t); });
    this.crowns.castShadow = true; this.crowns.frustumCulled = wood.frustumCulled = false; this.s.add(this.crowns, wood);
    this.color = new THREE.Color(); this.paint(null);
  }
  /** Blossom by day; by temperature on a frosty morning: blue is cold, pink is safe, brown is lost. */
  paint(blocks) {
    const c = this.color;
    this.crowns.material = blocks ? this.byCold : this.byDay;
    this.trees.forEach(([b, x], i) => {
      const o = blocks?.[b];
      if (!o) c.set(i % 3 ? 0xf3c6cf : 0xf9e3e2);
      else { const k = Math.min(1, Math.max(0, (o.temp + 1.5) / 2.7)); c.set(0x2e63d8).lerp(this.warm ??= new THREE.Color(0xf7a9b8), k); c.lerp(this.dead ??= new THREE.Color(0x3a2a22), o.hurt * 0.85); }
      this.crowns.setColorAt(i, c);
    });
    this.crowns.instanceColor.needsUpdate = true;
  }

  padLights() {
    const at = p => Array.from({ length: 10 }, (_, i) => { const x = p.x + Math.cos(i * 0.6283) * 10, z = p.z + Math.sin(i * 0.6283) * 10; return [x, groundHeight(x, z) + 0.4, z]; }).flat();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([BASE, HOSPITAL, RIDGE, CAMP, LODGE].flatMap(at), 3));
    this.pads = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffc861, size: 5, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false })); this.pads.frustumCulled = false; this.s.add(this.pads);
  }

  update(game, dt, dark, ir, gaze) {
    const f = game.field, kind = f ? game.current.kind : null, t = game.time, h = game.heli;
    this.pads.visible = dark > 0.05; this.pads.material.opacity = dark;
    const stand = (o, p, face) => { o.visible = !!p; if (p) { o.position.set(p.x, groundHeight(p.x, p.z), p.z); if (face !== undefined) o.rotation.y = face; } };

    // Orchard colors change slowly, so a few times a second is plenty.
    const cold = kind === 'frost' && f.begun ? f.blocks : null;
    if (cold ? (this.paintIn = (this.paintIn ?? 0) - dt) < 0 : this.cold) { this.paintIn = 0.15; this.paint(cold); }
    this.cold = !!cold;

    const night = kind === 'search', run = kind === 'chase';
    stand(this.hiker, night && f.hiker, night ? f.hiker.dir ?? 0 : 0);
    const herd = night ? f.hot.filter(o => o.kind === 'deer') : [];
    this.deer.forEach((d, i) => stand(d, herd[i], herd[i]?.dir ?? 0));
    stand(this.embers, night && f.hot.find(o => o.kind === 'embers'));
    this.team.forEach((p, i) => { const from = night && f.found && f.teamFrom; stand(p, from && { x: lerp(from.x, f.hiker.x + 1.4, f.team) + i * 1.1, z: lerp(from.z, f.hiker.z + 1, f.team) + i * 0.6 }, from ? Math.atan2(from.x - f.hiker.x, from.z - f.hiker.z) : 0); });

    // The car, and patrol cars that come up along the same streets as the light holds.
    const place = (g, at) => { stand(g, at, at.yaw); g.userData.pool.visible = dark > 0.3; };
    this.car.visible = run; if (run) place(this.car, f.car);
    this.police.forEach((p, i) => {
      p.visible = run && f.phase !== 'wait'; if (!p.visible) return;
      place(p, trailing(f, 11 + i * 9 + 130 * (1 - Math.min(1, f.near / 0.7))));
      p.userData.bar.forEach((b, n) => { b.visible = Math.floor(t * 6) % 2 === n; });
    });
    const r = run && f.runner; stand(this.runner, r, r ? r.yaw : 0);
// Officers run after the driver around the street corner, not through the houses.
    const foot = r && (r.way % 2 ? { x: f.car.x, z: r.z } : { x: r.x, z: f.car.z }), leg = r ? Math.hypot(r.x - foot.x, r.z - foot.z) : 0, rest = r ? Math.hypot(foot.x - f.car.x, foot.z - f.car.z) : 0;
    this.officers.forEach((o, i) => {
      if (!r) return stand(o, null);
      const back = 6 + i * 5 + 60 * (1 - Math.min(1, Math.max(0, (f.near - 0.7) / 0.3))), a = back < leg, [p, q, k] = a ? [r, foot, back / leg] : [foot, f.car, rest ? Math.min(1, (back - leg) / rest) : 0];
      stand(o, { x: lerp(p.x, q.x, k) + i, z: lerp(p.z, q.z, k) });
    });

    // Infrared
    const size = { deer: [0.55, 0.75, 1, 1], hiker: [0.5, 1.05, 0.5, 1], runner: [0.5, 1.05, 0.5, 1], rock: [1.1, 0.6, 0.8, 0.4], embers: [0.6, 0.35, 0.6, 0.3], car: [1, 0.55, 1.5, 0.8], sailor: [0.5, 0.45, 0.5, 0.3], seal: [0.5, 0.35, 1, 0.1], joint: [0.5, 0.5, 0.5, 0] };
    const hot = ir && f?.hot ? f.hot : [];
    this.heat.forEach((m, i) => { const o = hot[i]?.done ? null : hot[i], s = o && (size[o.kind] ?? [0.9, 0.5, 0.9, 0.4]); m.visible = !!o; if (o) { m.scale.set(s[0] * 1.5, s[1] * 1.4, s[2] * 1.5); m.position.set(o.x, o.kind === 'joint' ? o.y : Math.max(WATER, groundHeight(o.x, o.z)) + s[3], o.z); } });

    const warm = ir && game.map === 'valley';
    for (const m of this.houses) { const { x, z, up } = m.userData.at; m.visible = warm; if (warm) { m.scale.set(1.1, 0.8, 1.1); m.position.set(x, groundHeight(x, z) + up, z); } }
    const truck = warm ? truckAt(game) : null; this.engine.visible = !!truck; if (truck) { this.engine.scale.set(1.2, 0.9, 1.2); this.engine.position.set(truck.x, truck.y + 1.6, truck.z); }
    const folk = warm ? [RADIO, ...game.crew, ...this.team.filter(p => p.visible).map(p => p.position), ...(game.walk ? [game.walk] : [])] : [];
    this.people.forEach((m, i) => { const p = folk[i]; m.visible = !!p; if (p) { m.scale.set(0.38, 0.95, 0.38); m.position.set(p.x, groundHeight(p.x, p.z) + 1.1, p.z); } });

    // Searchlight
    const lit = lampLit(game) && dark > 0.3 && !h.grounded && !game.crashed, l = lit ? lamp(game) : null, shine = lit ? Math.max(FAINT, l.power) : 0;
    // Too far away to be of use, it is still a faint pool on the ground, so nobody thinks it went out.
    this.beam.visible = lit; this.spot.intensity = lit ? (game.map === 'arctic' ? 3.2 : 9) * shine : 0; // snow throws most of it back
    // On foot in the dark, the pilot carries a torch that points where they look.
    const w = dark > 0.3 && !game.crashed && game.walk;
    if (w) {
      const p = gaze.pitch - 0.05; this.spot.intensity = 5; this.spot.angle = 0.42; this.spot.position.set(w.x, w.y + 1.5, w.z);
      this.spot.target.position.set(w.x - Math.sin(gaze.yaw) * Math.cos(p) * 10, w.y + 1.5 + Math.sin(p) * 10, w.z - Math.cos(gaze.yaw) * Math.cos(p) * 10); this.spot.target.updateMatrixWorld();
    }
    if (!lit) return;
    const y = h.y + 0.3;
    this.spot.position.set(h.x, y, h.z); this.spot.target.position.set(l.x, l.y, l.z); this.spot.target.updateMatrixWorld(); this.spot.angle = Math.min(1.2, Math.atan(l.r / Math.max(1, l.d)) * 1.15);
    this.beam.position.copy(this.spot.position); this.beam.scale.set(l.r, l.d, l.r); this.beam.material.opacity = 0.03 + 0.06 * shine;
    this.beam.quaternion.setFromUnitVectors(this.down ??= new THREE.Vector3(0, -1, 0), new THREE.Vector3(l.x - h.x, l.y - y, l.z - h.z).normalize());
  }
}
