// Draws the joined jobs: the hurt skier and the patrol on their rib of rock, the diver on the oil rig, and the
// fallen satellite with its parachute on cracked ice. The slides themselves are drawn by arcticview.js.
import * as THREE from '../vendor/three.min.js';
import { C, mat, box, cyl, put, cast, person } from './parts.js';
import { RIB } from './arctic.js';
import { RIG } from './city.js';
import { hash, landHeight } from './world.js';

const glow = (color, more) => new THREE.MeshBasicMaterial({ color, ...more });

/** The diver on a stretcher, a medic and a colleague, beside the landing deck of the rig. */
export class DiverView {
  constructor(g) {
    this.group = put(g, new THREE.Group(), RIG.x, RIG.y, RIG.z);
    this.bed = put(this.group, new THREE.Group()); put(this.bed, box(0.8, 0.12, 2.2, mat(C.red)), 0, 0.75, 0); put(this.bed, box(0.5, 0.3, 1.7, mat(0x2a2f36)), 0, 0.95, 0.1); put(this.bed, box(0.3, 0.3, 0.3, mat(0xd9a679)), 0, 1, -0.9);
    for (const s of [-1, 1]) for (const z of [-0.9, 0.9]) put(this.bed, box(0.08, 0.75, 0.08, mat(C.dark)), s * 0.32, 0.37, z);
    put(this.bed, person(0xf4f1ea), 0, 0, 1.7); put(this.bed, person(0xe8782a), 0, 0, -1.8).rotation.y = Math.PI; put(this.bed, cyl(0.12, 0.12, 0.6, mat(0xf2c230), 8), 0.5, 1.1, -0.6); cast(this.bed);
  }
  update(game) {
    const f = game.current?.kind === 'bends' ? game.field : null; this.group.visible = !!f && f.phase === 'wait'; if (!this.group.visible) return;
    const k = Math.min(1, f.held / 2), h = game.heli; this.bed.position.set(8.4 + (h.x - RIG.x + 2.2 - 8.4) * k, 0.05, 4 + (h.z - RIG.z - 4) * k); this.bed.rotation.y = 0.3;
  }
}

/** Two patrollers and the skier in a rescue sled, on the rib. */
export class RibView {
  constructor(g) {
    this.group = put(g, new THREE.Group()); const y = landHeight(RIB.x, RIB.z);
    this.sled = put(this.group, new THREE.Group(), RIB.x, y + 0.15, RIB.z); put(this.sled, box(0.8, 0.25, 2.3, mat(0xf2c230)), 0, 0.12, 0); put(this.sled, box(0.6, 0.3, 1.6, mat(0x2f7e94)), 0, 0.35, 0.1); put(this.sled, box(0.3, 0.3, 0.3, mat(0xd9a679)), 0, 0.42, -0.9); cast(this.sled);
    this.patrol = [[2.6, -1.4], [-2.3, 1.5]].map(([x, z]) => put(this.group, cast(person(C.red)), RIB.x + x, landHeight(RIB.x + x, RIB.z + z), RIB.z + z));
    const rocks = put(this.group, new THREE.Group()), stone = mat(0x6d6a72); for (let i = 0; i < 12; i++) { const x = RIB.x + (hash(i, 1) - 0.5) * 16, z = RIB.z - 8 - hash(1, i) * 26, s = 1 + 2 * hash(i, 9); const r = new THREE.Mesh(new THREE.DodecahedronGeometry(s), stone); put(rocks, r, x, landHeight(x, z) + s * 0.2, z); r.rotation.set(i, i * 2, 0); } cast(rocks);
  }
  update(game) {
    const f = game.current?.kind === 'gullies' ? game.field : null; this.group.visible = !!f; if (!f) return;
    this.sled.visible = f.phase !== 'home'; this.patrol.forEach((p, i) => { const h = game.heli; p.rotation.y = Math.atan2(p.position.x - h.x, p.position.z - h.z); p.position.y = landHeight(p.position.x, p.position.z) + (f.phase === 'clear' ? 0 : 0.06 * Math.abs(Math.sin(game.time * 5 + i))); });
  }
}

/** Cracks in the ice, the parachute, and the engineer at work. The satellite itself is a load. */
export class FallenView {
  constructor(g) {
    this.group = put(g, new THREE.Group());
    const chute = new THREE.Mesh(new THREE.SphereGeometry(4.2, 14, 5, 0, 6.283, 0, 1.45), mat(0xe8782a, { side: THREE.DoubleSide })); chute.scale.set(1, 0.22, 0.75); put(this.group, cast(chute), -11, 0, -5);
    for (let i = 0; i < 6; i++) { const l = box(0.05, 0.05, 8, mat(C.cream)); put(this.group, l, -5.6, 0.25, -2.6 + (i - 2.5) * 0.35); l.rotation.y = 1.13 + (i - 2.5) * 0.06; }
    // Cracks run outwards in steps, more of them as the ice gives.
    const dark = glow(0x3d6f8a, { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: THREE.DoubleSide });
    this.cracks = Array.from({ length: 24 }, (_, i) => { const a = i * 2.4, pts = []; let r = 2 + (i % 3), b = a; const list = [[Math.cos(b) * r, Math.sin(b) * r]]; for (let k = 0; k < 4; k++) { r += 2 + 2.4 * hash(i, k); b += (hash(k, i) - 0.5) * 0.5; list.push([Math.cos(b) * r, Math.sin(b) * r]); }
      list.slice(1).forEach((p, k) => { const q = list[k], dx = p[0] - q[0], dz = p[1] - q[1], n = Math.hypot(dx, dz), w = 0.16 - k * 0.03, ox = -dz / n * w, oz = dx / n * w; pts.push(q[0] - ox, 0, q[1] - oz, q[0] + ox, 0, q[1] + oz, p[0] + ox, 0, p[1] + oz, q[0] - ox, 0, q[1] - oz, p[0] + ox, 0, p[1] + oz, p[0] - ox, 0, p[1] - oz); });
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); return put(this.group, new THREE.Mesh(geo, dark), 0, 0.1, 0); });
    this.engineer = put(g, cast(person(0xf2c230)));
    this.slings = put(g, new THREE.Group()); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785, l = cyl(0.04, 0.04, 2.6, mat(0x6b8f5a), 4); put(this.slings, l, Math.cos(a) * 0.55, 1.6, Math.sin(a) * 0.55); l.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-Math.cos(a) * 0.45, 1, -Math.sin(a) * 0.45).normalize()); }
  }
  update(game) {
    const f = game.current?.kind === 'satellite' ? game.field : null, c = game.cargo[0]; this.group.visible = this.slings.visible = !!f && !!c; this.engineer.visible = !!f && !!f.working; if (!f || !c) return;
    this.group.position.set(f.site.x, f.site.y, f.site.z); this.cracks.forEach((m, i) => { m.visible = i < 6 + f.crack * 0.18; });
    this.slings.visible = f.phase === 'back' || f.phase === 'lift'; this.slings.position.set(c.x, c.y, c.z);
    if (this.engineer.visible) { this.engineer.position.set(f.site.x + 1.7, f.site.y + 0.05, f.site.z + 0.6); this.engineer.rotation.set(-0.3 - 0.2 * Math.sin(game.time * 5), Math.PI / 2, 0); }
  }
}
