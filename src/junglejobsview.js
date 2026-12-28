// Draws the jungle jobs. The flood: brown water over the fishing village, and the people who wait.
// The laser scan over the jungle: markers along the lines, the fan of light, and the ruins it finds.
import * as THREE from '../vendor/three.min.js';
import { box, cast, mat, person, put } from './parts.js';
import { SCAN, VILLAGES } from './jungle.js';
import { landHeight, hash } from './world.js';
import { TUNE as T } from './tuning.js';
import { drySpot, lineZ } from './junglejobs.js';

const TODO = 0x4fc3f7, DONE = 0x8dff7a, GAP = 0xffa040;
export class JungleJobsView {
  constructor(g) {
    this.home = g; this.group = put(g, new THREE.Group()); const n = SCAN.lines * SCAN.long / 20;
    this.marks = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1.5, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }), n); this.marks.frustumCulled = false; this.group.add(this.marks);
    // Walls, plazas and towers as a glowing drawing that floats over the leaves, piece by piece.
    this.glow = new THREE.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: 0.8, depthWrite: false, fog: false });
    this.ruins = Array.from({ length: n }, (_, i) => {
      const o = put(this.group, new THREE.Group()), kind = Math.floor(hash(i, 3) * 4), edge = (w, d, x, z, y = 0) => put(o, box(w, 0.7, d, this.glow), x, y, z);
      const ring = (w, d, y = 0) => { for (const s of [-1, 1]) { edge(w, 0.7, 0, s * d / 2, y); edge(0.7, d, s * w / 2, 0, y); } };
      if (kind === 0) { ring(14, 14); ring(9, 9, 2.5); ring(4, 4, 5); } else if (kind === 1) { ring(16, 9); edge(0.7, 9, 0, 0); } else if (kind === 2) edge(20, 0.7, 0, 5 * (hash(i, 8) - 0.5)); else { edge(20, 0.7, 0, 0); ring(7, 7); }
      return o;
    });
    const fan = new THREE.BufferGeometry(); fan.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, -1, -1, 0, -1, 1], 3));
    this.fan = put(this.group, new THREE.Mesh(fan, new THREE.MeshBasicMaterial({ color: DONE, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, fog: false })));
    this.color = new THREE.Color(); this.at = new THREE.Matrix4();
  }

  flood(game) {
    const f = game.current?.kind === 'flood' ? game.field : null, v = VILLAGES.fishers, up = VILLAGES.hills;
    if (!f && !this.water) return;
    if (!this.water) {
      // A sheet of water with a hole in it: the dry spot, which closes in.
      const g = this.river = put(this.home, new THREE.Group()), n = 40, m = new THREE.MeshLambertMaterial({ color: 0x5f5a3e, transparent: true, opacity: 0.93, side: THREE.DoubleSide });
      const pos = new Float32Array((n + 1) * 6), idx = []; for (let i = 0; i < n; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      const sheet = new THREE.BufferGeometry(); sheet.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sheet.setIndex(idx);
      this.water = put(g, new THREE.Mesh(sheet, m)); this.water.frustumCulled = false; this.water.receiveShadow = true;
      this.foam = put(this.water, new THREE.LineLoop(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)), new THREE.LineBasicMaterial({ color: 0xe9dfc4 })), 0, 0.05, 0); this.foam.frustumCulled = false;
      const coats = [0xd9412b, 0xe0a526, 0x2f7e94, 0xf4f1ea, 0x6b8f5a], crowd = k => Array.from({ length: 11 }, (_, i) => put(g, cast(person(coats[(i + k) % 5]))));
      this.wait = crowd(0); this.safe = crowd(2);
    }
    this.river.visible = !!f; if (!f) return;
    const spot = drySpot(f).r + 3.5, a = this.water.geometry.attributes.position, wide = 78;
    for (let i = 0; i <= 40; i++) { const t = i / 40 * Math.PI * 2, r = spot * (1 + 0.12 * Math.sin(t * 3 + 1) + 0.08 * Math.sin(t * 7)); a.setXYZ(i * 2, Math.sin(t) * r, 0, Math.cos(t) * r); a.setXYZ(i * 2 + 1, Math.sin(t) * wide, 0, Math.cos(t) * wide); }
    const edge = this.foam.geometry.attributes.position; for (let i = 0; i < 40; i++) edge.setXYZ(i, a.getX(i * 2), 0, a.getZ(i * 2)); edge.needsUpdate = true;
    a.needsUpdate = true; this.water.geometry.computeVertexNormals(); this.water.position.set(v.x, v.y + 0.35 + 0.06 * Math.sin(game.time), v.z);
    // One figure for every three people. They stand at the edge of the dry spot, clear of the rotor.
    const row = (list, n, p, r, from) => list.forEach((o, i) => { o.visible = i < n; const t = from + i * 0.2, x = p.x + Math.sin(t) * (r + i % 2), z = p.z + Math.cos(t) * (r + i % 2); o.position.set(x, landHeight(x, z), z); o.rotation.y = t; });
    row(this.wait, Math.ceil(f.waiting / 3), v, spot - 1.2, 0.4); row(this.safe, Math.ceil(f.safe / 3), up, 13, 2.4);
  }

  update(game) {
    this.flood(game);
    const f = game.current?.kind === 'scan' ? game.field : null, h = game.heli; this.group.visible = !!f; if (!f) return;
    const high = (T.scanLow + T.scanHigh) / 2, near = f.cells.map(c => !c.done && Math.abs(c.z - h.z) < SCAN.gap / 2);
    f.cells.forEach((c, i) => {
      const s = c.done ? 0.35 : near[i] ? 1 : 0.65; this.marks.setMatrixAt(i, this.at.makeScale(s, s, s).setPosition(c.x, c.y + high - 9, c.z)); this.marks.setColorAt(i, this.color.set(c.done ? DONE : c.gap ? GAP : TODO));
      const r = this.ruins[i]; r.visible = c.done; r.position.set(c.x, landHeight(c.x, lineZ(c.line)) + 33, c.z);
    });
    this.marks.instanceMatrix.needsUpdate = this.marks.instanceColor.needsUpdate = true;
    this.fan.visible = f.on; this.fan.position.set(h.x, h.y, h.z); this.fan.scale.set(1, Math.max(1, h.agl - 25), 16);
  }
}
