// Draws the power line, the marked trees beside it, and the saw on its pole.
import * as THREE from '../vendor/three.min.js';
import { C, mat, box, cyl, put, cast, settle, Puffs } from './parts.js';
import { POWER, LAKE_LINE, powerAt, wireY, groundHeight } from './terrain.js';
import { BLADES, CUTS, TRUNK, newTrees } from './saw.js';

const DISCS = 14, R = 0.42; // blades on the bar, and how big they are, in m
const TUFTS = [[0.5, 0.95, 0], [2.1, 1.15, 0.1], [3.8, 1.05, 0.05], [5.3, 0.85, 0.1]]; // leaves along a branch: m from its end, size, m up
const COLOR = new THREE.Color(), EULER = new THREE.Euler(), QUAT = new THREE.Quaternion(), FROM = new THREE.Vector3(), STEP = new THREE.Vector3(), SCALE = new THREE.Vector3(), MATRIX = new THREE.Matrix4();

/** A round saw blade with raked teeth, standing across the x axis. */
function toothed(r, teeth) {
  const s = new THREE.Shape(), at = (n, d) => [Math.cos(n / teeth * 2 * Math.PI) * d, Math.sin(n / teeth * 2 * Math.PI) * d];
  s.moveTo(...at(0, r));
  for (let i = 0; i < teeth; i++) { s.lineTo(...at(i + 0.12, r * 0.84)); s.lineTo(...at(i + 0.45, r * 0.86)); s.lineTo(...at(i + 1, r)); }
  return new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false }).translate(0, 0, -0.015).rotateY(Math.PI / 2);
}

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
    this.saw = new THREE.Group(); const red = mat(C.red);
    this.pole = cyl(0.07, 0.07, 1, mat(0xe0a526), 7); this.saw.add(this.pole);
    put(this.saw, box(0.12, BLADES + 0.4, 0.2, dark), 0, BLADES / 2, 0); put(this.saw, box(0.5, 0.7, 0.6, red), 0, BLADES + 0.5, 0);
    const pipe = cyl(0.06, 0.06, 0.5, dark, 6); pipe.rotation.z = -1.1; put(this.saw, pipe, -0.42, BLADES + 0.72, 0);
    this.smoke = new Puffs(scene, 90, 0x55565c, 1.7, 0.27, true); this.pipe = new THREE.Vector3();
    // Standing still you see every tooth. Running, the blades blur into smooth, shining discs.
    const steel = mat(0xd5dbe0, { side: THREE.DoubleSide });
    this.teeth = new THREE.InstancedMesh(toothed(R, 28), steel, DISCS); this.blur = new THREE.InstancedMesh(new THREE.CylinderGeometry(R, R, 0.03, 28).rotateZ(Math.PI / 2), mat(0xeef3f6, { transparent: true, opacity: 0.65 }), DISCS);
    this.hub = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.09, 0.09, 8).rotateZ(Math.PI / 2), dark, DISCS);
    for (const m of [this.teeth, this.blur, this.hub]) { m.frustumCulled = false; this.saw.add(m); }
    this.at = new THREE.Matrix4(); this.angle = 0; this.spinTo(0);
    this.plant(newTrees()); scene.add(cast(this.saw)); this.up = new THREE.Vector3(0, 1, 0); this.dir = new THREE.Vector3(); this.turn = new THREE.Quaternion();
  }
  /** Turns all the blades. Neighbors sit on either side of the bar and overlap, so nothing slips through between them. */
  spinTo(a) {
    this.angle = a;
    for (let i = 0; i < DISCS; i++) {
      this.at.makeRotationX(i % 2 ? a : a + 0.4).setPosition(i % 2 ? 0.1 : -0.1, 0.4 + i * (BLADES - 0.7) / (DISCS - 1), 0);
      for (const m of [this.teeth, this.blur, this.hub]) m.setMatrixAt(i, this.at);
    }
    for (const m of [this.teeth, this.blur, this.hub]) m.instanceMatrix.needsUpdate = true;
  }

  /** The trees belong to the line, so they stand there whatever the job. Their marked branches are one mesh for the wood and one for the leaves. */
  plant(trees) {
    this.trees?.forEach(g => this.s.remove(g)); if (this.arms) this.s.remove(this.arms, this.leaves);
    const green = [mat(0x3f5b45), mat(0x4c6a48)], bark = mat(0x5a4030);
    this.trees = trees.map((t, i) => {
      const g = new THREE.Group(); g.position.set(t.x, t.y, t.z);
      put(g, cyl(0.12, 0.42, t.h * 0.94, bark, 7), 0, t.h * 0.47, 0);
      for (const [k, r, l] of [[0.16, 2.5, 0.27], [0.32, 2.2, 0.26], [0.48, 1.8, 0.25], [0.63, 1.4, 0.22], [0.78, 0.95, 0.22]]) { const c = new THREE.Mesh(new THREE.ConeGeometry(r, t.h * l, 7), green[i % 2]); c.rotation.y = i + k * 9; put(g, c, 0, t.h * (k + l / 2), 0); }
      settle(cast(g)); this.s.add(g);
      return g;
    });
    this.limbs = trees.flatMap(t => t.limbs.map((l, k) => { const out = t.side * (1 + (k % 3 - 1) * 0.04), a = powerAt(t.s, out * (CUTS[0] + 0.6)), b = powerAt(t.s, t.side * (TRUNK - 0.3)); return { l, a, b, long: Math.hypot(a.x - b.x, a.z - b.z), turn: Math.atan2(b.x - a.x, b.z - a.z) }; }));
    const n = this.limbs.length;
    this.arms = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.2, 1, 5).translate(0, 0.5, 0).rotateX(Math.PI / 2), bark, n);
    this.leaves = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), mat(0xffffff), n * TUFTS.length);
    for (const m of [this.arms, this.leaves]) { m.frustumCulled = false; m.castShadow = true; this.s.add(m); }
    this.limbs.forEach((o, i) => this.hang(o, i, 0));
  }
  /** Puts one branch where it is `age` seconds after the cut: it falls, tips over and stays on the ground. */
  hang(o, i, age) {
    const cut = o.l.cut, floor = groundHeight(o.a.x, o.a.z) + 0.5, y = cut ? Math.max(floor, o.l.y - 4.9 * age * age) : o.l.y, tilt = cut ? Math.min(0.5, age * 0.6) * (y > floor ? 1 : 0.2) : 0, mark = COLOR.set(cut ? 0x8a7a45 : 0xf28a2a);
    // It grows out of the trunk and hangs down a little towards the wires.
    EULER.set(-0.06 + tilt, o.turn, 0, 'YXZ'); const q = QUAT.setFromEuler(EULER), from = FROM.set(o.a.x, y, o.a.z);
    this.arms.setMatrixAt(i, MATRIX.compose(from, q, SCALE.set(1, 1, cut ? o.long * 0.8 : o.long)));
    TUFTS.forEach(([along, size, up], k) => { const at = STEP.set(0, up, along).applyQuaternion(q).add(from), n = i * TUFTS.length + k; this.leaves.setMatrixAt(n, MATRIX.compose(at, q, SCALE.set(size, size * 0.6, size * 1.15))); this.leaves.setColorAt(n, mark); });
    this.arms.instanceMatrix.needsUpdate = this.leaves.instanceMatrix.needsUpdate = this.leaves.instanceColor.needsUpdate = true;
  }

  update(game, dt, chips) {
    const f = game.current?.kind === 'saw' ? game.field : null, h = game.heli, tip = game.hook;
    if (f && this.of !== f) { this.of = f; this.plant(f.trees); }
    this.arms.visible = this.leaves.visible = !!f;
    if (f) this.limbs.forEach((o, i) => { if (!o.l.cut || o.lies) return; const age = o.l.fell === undefined ? 9 : game.time - o.l.fell; this.hang(o, i, age); if (age > 4) o.lies = true; });
    this.saw.visible = game.rig === 'saw'; this.smoke.update(dt, 0, game.wind);
    if (!this.saw.visible) { this.ran = 0; return; }
    this.dir.set(h.x - tip.x, h.y + 0.4 - tip.y, h.z - tip.z); const long = this.dir.length(); this.dir.normalize();
    this.saw.position.set(tip.x, tip.y, tip.z); this.saw.quaternion.setFromUnitVectors(this.up, this.dir).multiply(this.turn.setFromAxisAngle(this.up, h.yaw));
    { const bar = Math.max(0.5, long - BLADES); this.pole.scale.y = bar; this.pole.position.y = BLADES + bar / 2; }
    this.saw.position.y += (R + 0.04) * Math.hypot(this.dir.x, this.dir.z); // lying down, it rests on the rims of the blades
    this.exhaust(f?.on, h, dt);
    const spin = f?.spin ?? 0; this.blur.visible = spin > 0.3; this.teeth.visible = !this.blur.visible;
    if (spin > 0.02 && dt) this.spinTo(this.angle + dt * 40 * spin);
    if (f?.chips > 0 && dt) for (const p of f.bites) for (let i = 0; i < 2; i++) chips.add({ life: 0.9, x: p.x, y: p.y, z: p.z, vx: (Math.random() - 0.5) * 5, vy: 1 + Math.random() * 2, vz: (Math.random() - 0.5) * 5 });
  }

  /** The saw has an engine of its own: a thick cough as it starts, then a steady trail for as long as the blades run. */
  exhaust(on, h, dt) {
    if (!on) { this.ran = 0; return; }
    this.ran = (this.ran ?? 0) + dt; this.owed = Math.min(8, (this.owed ?? 0) + dt * (this.ran < 0.8 ? 60 : 24));
    const p = this.saw.localToWorld(this.pipe.set(-0.65, BLADES + 0.85, 0)), rnd = n => (Math.random() - 0.5) * n, out = 1.6;
    for (; this.owed >= 1; this.owed--) this.smoke.add({ life: 1.3 + Math.random(), x: p.x + rnd(0.3), y: p.y + rnd(0.3), z: p.z + rnd(0.3), vx: h.vx * 0.4 - Math.cos(h.yaw) * out + rnd(0.9), vy: 0.7 + rnd(0.7), vz: h.vz * 0.4 + Math.sin(h.yaw) * out + rnd(0.9) });
  }
}
