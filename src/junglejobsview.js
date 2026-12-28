// Draws the laser scan over the jungle: markers along the lines, the fan of light, and the ruins it finds.
import * as THREE from '../vendor/three.min.js';
import { box, put } from './parts.js';
import { SCAN } from './jungle.js';
import { landHeight, hash } from './world.js';
import { TUNE as T } from './tuning.js';
import { lineZ } from './junglejobs.js';

const TODO = 0x4fc3f7, DONE = 0x8dff7a, GAP = 0xffa040;
export class JungleJobsView {
  constructor(g) {
    this.group = put(g, new THREE.Group()); const n = SCAN.lines * SCAN.long / 20;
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

  update(game) {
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
