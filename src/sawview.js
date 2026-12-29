// Draws the power line, the marked trees beside it, and the saw on its pole.
import * as THREE from '../vendor/three.min.js';
import { C, mat, box, cyl, put, cast, settle, Puffs } from './parts.js';
import { POWER, LAKE_LINE, powerAt, wireY, groundHeight } from './terrain.js';
import { BLADES, newTrees } from './saw.js';

/** Poles and wires of one power line. */
function powerLine(L, at, high) {
  const out = new THREE.Group(), wood = mat(0x6d4a30), face = Math.atan2(-L.uz, L.ux);
  for (const p of L.poles) {
    const g = new THREE.Group(), y = groundHeight(p.x, p.z); g.position.set(p.x, y, p.z); g.rotation.y = face;
    put(g, cyl(0.16, 0.24, L.height + 0.8, wood, 7), 0, (L.height + 0.8) / 2, 0); put(g, box(0.2, 0.22, 4, wood), 0, L.height - 0.3, 0);
    for (const w of L.wires) put(g, cyl(0.09, 0.13, 0.35, mat(0x4f8f8a), 6), 0, L.height - 0.05, w);
    out.add(cast(g));
  }
  const pos = [], idx = [], r = 0.055;
  for (const w of L.wires) for (let s = 0; s <= L.length + 0.01; s += 3) {
    const o = at(s, w), y = high(s), n = pos.length / 3;
    pos.push(o.x + L.uz * r, y, o.z - L.ux * r, o.x - L.uz * r, y, o.z + L.ux * r, o.x, y + r, o.z, o.x, y - r, o.z);
    if (s) idx.push(n - 4, n, n - 3, n - 3, n, n + 1, n - 2, n + 2, n - 1, n - 1, n + 2, n + 3);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
  out.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x1c2024, side: THREE.DoubleSide })));
  return out;
}

export class SawView {
  constructor(scene) {
    this.s = scene;
    const dark = mat(C.dark);
    for (const line of [powerLine(POWER, powerAt, wireY), powerLine(LAKE_LINE, LAKE_LINE.at, LAKE_LINE.y)]) { settle(line); scene.add(line); }

    // The saw: its origin is the tip, the pole runs up from there.
    this.saw = new THREE.Group(); this.disks = [];
    this.pole = cyl(0.07, 0.07, 1, mat(0xe0a526), 7); this.saw.add(this.pole);
    put(this.saw, box(0.22, BLADES + 0.4, 0.16, dark), 0, BLADES / 2, 0); put(this.saw, box(0.5, 0.7, 0.6, mat(C.red)), 0, BLADES + 0.5, 0);
    const pipe = cyl(0.06, 0.06, 0.5, dark, 6); pipe.rotation.z = -1.1; put(this.saw, pipe, -0.42, BLADES + 0.72, 0);
    this.smoke = new Puffs(scene, 90, 0x55565c, 1.7, 0.27, true); this.pipe = new THREE.Vector3();
    const steel = mat(0xd5dbe0);
    for (let i = 0; i < 10; i++) { const d = cyl(0.36, 0.36, 0.05, steel, 10); d.rotation.z = Math.PI / 2; put(this.saw, d, 0.14, 0.32 + i * 0.6, 0); this.disks.push(d); }
    this.plant(newTrees()); scene.add(cast(this.saw)); this.up = new THREE.Vector3(0, 1, 0); this.dir = new THREE.Vector3(); this.turn = new THREE.Quaternion();
  }

  /** The trees belong to the line, so they stand there whatever the job. */
  plant(trees) {
    this.trees?.forEach(t => this.s.remove(t.g));
    const green = [mat(0x3f5b45), mat(0x4c6a48)], bark = mat(0x5a4030), mark = mat(0xf28a2a, { emissive: 0x5a2600 });
    this.trees = trees.map((t, i) => {
      const g = new THREE.Group(); g.position.set(t.x, t.y, t.z);
      put(g, cyl(0.2, 0.32, t.h * 0.5, bark, 6), 0, t.h * 0.25, 0);
      for (const [k, r, l] of [[0.22, 2.1, 0.5], [0.45, 1.6, 0.4], [0.68, 1.05, 0.34]]) { const c = new THREE.Mesh(new THREE.ConeGeometry(r, t.h * l, 7), green[i % 2]); put(g, c, 0, t.h * (k + l / 2), 0); }
      settle(cast(g)); this.s.add(g);
      const b = new THREE.Group(), long = Math.hypot(t.bx - t.x, t.bz - t.z);
      const arm = cyl(0.09, 0.17, long, bark, 5); arm.rotation.x = Math.PI / 2; put(b, arm, 0, 0, long / 2 - 0.2);
      const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(1.05, 0), mark); leaf.scale.set(1, 0.75, 1.25); put(b, leaf, 0, 0, 0);
      b.position.set(t.bx, t.by, t.bz); b.rotation.y = Math.atan2(t.x - t.bx, t.z - t.bz); g.userData.branch = b; this.s.add(cast(b));
      return { g, b };
    });
  }

  update(game, dt, chips) {
    const f = game.current?.kind === 'saw' ? game.field : null, h = game.heli, tip = game.hook;
    if (f && this.of !== f) { this.of = f; this.trees?.forEach(t => this.s.remove(t.b)); this.plant(f.trees); }
    f?.trees.forEach((t, i) => {
      const b = this.trees[i].b, floor = groundHeight(t.bx, t.bz) + 0.5, age = t.cut ? (t.fell === undefined ? 9 : game.time - t.fell) : 0;
      b.position.y = Math.max(floor, t.by - 4.9 * age * age); b.rotation.z = Math.min(1.2, age * 1.6);
      if (t.cut && !b.userData.dull) { b.userData.dull = true; b.children[1].material = mat(0x8a7a45); }
    });
    this.trees?.forEach(t => { t.b.visible = !!f; });
    this.saw.visible = game.rig === 'saw'; this.smoke.update(dt, 0, game.wind);
    if (!this.saw.visible) { this.ran = 0; return; }
    this.dir.set(h.x - tip.x, h.y + 0.4 - tip.y, h.z - tip.z); const long = this.dir.length(); this.dir.normalize();
    this.saw.position.set(tip.x, tip.y, tip.z); this.saw.quaternion.setFromUnitVectors(this.up, this.dir).multiply(this.turn.setFromAxisAngle(this.up, h.yaw));
    { const bar = Math.max(0.5, long - BLADES); this.pole.scale.y = bar; this.pole.position.y = BLADES + bar / 2; }
    this.saw.position.y += 0.4 * Math.hypot(this.dir.x, this.dir.z); // lying down, it rests on the rims of the blades
    this.exhaust(f?.on, h, dt);
    if (f?.spin > 0.02) for (const d of this.disks) d.rotation.x += dt * 40 * f.spin;
    if (f?.chips > 0 && dt && f.near) for (let i = 0; i < 2; i++) chips.add({ life: 0.9, x: f.near.bx, y: f.near.by, z: f.near.bz, vx: (Math.random() - 0.5) * 5, vy: 1 + Math.random() * 2, vz: (Math.random() - 0.5) * 5 });
  }

  /** The saw has an engine of its own: a thick cough as it starts, then a steady trail for as long as the blades run. */
  exhaust(on, h, dt) {
    if (!on) { this.ran = 0; return; }
    this.ran = (this.ran ?? 0) + dt; this.owed = Math.min(8, (this.owed ?? 0) + dt * (this.ran < 0.8 ? 60 : 24));
    const p = this.saw.localToWorld(this.pipe.set(-0.65, BLADES + 0.85, 0)), rnd = n => (Math.random() - 0.5) * n, out = 1.6;
    for (; this.owed >= 1; this.owed--) this.smoke.add({ life: 1.3 + Math.random(), x: p.x + rnd(0.3), y: p.y + rnd(0.3), z: p.z + rnd(0.3), vx: h.vx * 0.4 - Math.cos(h.yaw) * out + rnd(0.9), vy: 0.7 + rnd(0.7), vz: h.vz * 0.4 + Math.sin(h.yaw) * out + rnd(0.9) });
  }
}
