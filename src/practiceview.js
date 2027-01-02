// Draws what the practice area puts on the ground: the ball and the board to hover by, the signs on the way in to the pad,
// and a trail of dots where you drifted. Nothing of it is there when no drill is flown.
import * as THREE from '../vendor/three.min.js';
import { lineOf } from './license.js';
import { C, box, cast, mat, pile, put } from './parts.js';
import { CABINS } from './cabin.js';
import { groundHeight } from './terrain.js';
import { inUnits, units } from './units.js';
import { BOARD, DOTS, PAD, SPOT, rightSpeed } from './practice.js';

const SIGNS = [350, 300, 250, 200, 150, 100, 60, 30], GATE = 8; // m before the pad, and from the middle to each side
/** A picture on a board, 2 to 1. */
function plate(wide, draw) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; draw(cv.getContext('2d'));
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(wide, wide / 2), new THREE.MeshBasicMaterial({ map }));
}

export class PracticeView {
  constructor(scene) { this.s = scene; this.g = new THREE.Group(); this.g.visible = false; scene.add(this.g); this.seen = 0; }
  build() {
    // The ball stands nearer than the board, both as high as the pilot's eyes should be. They line up only from the right place.
    this.sights = new THREE.Group(); this.sights.position.set(SPOT.x, groundHeight(SPOT.x, SPOT.z), SPOT.z);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffc23c })), rings = new THREE.Group();
    [[2.4, 0xf7ecd8], [1.6, 0x2f6fb0], [0.8, 0xf7ecd8]].forEach(([r, c], i) => put(rings, new THREE.Mesh(new THREE.CircleGeometry(r, 40), new THREE.MeshBasicMaterial({ color: c })), 0, 0, i * 0.03));
    const edge = new THREE.Mesh(new THREE.CircleGeometry(2.55, 40), mat(C.dark)); put(rings, edge, 0, 0, -0.03);
    this.ball = put(this.sights, ball, 0, 6.6, -BOARD.ball); this.rings = put(this.sights, rings, 0, 6.6, -BOARD.far);
    this.poles = [put(this.sights, box(0.1, 1, 0.1, mat(C.dark)), 0, 0, -BOARD.ball), put(this.sights, box(0.3, 1, 0.3, mat(C.dark)), 0, 0, -BOARD.far - 0.25)]; cast(this.sights);
    this.way = new THREE.Group();
    this.dots = new THREE.InstancedMesh(new THREE.CircleGeometry(0.13, 8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -5, depthWrite: false, transparent: true }), DOTS);
    this.dots.frustumCulled = false; this.dots.count = 0; this.m = new THREE.Matrix4(); this.c = new THREE.Color();
    this.g.add(this.sights, this.way, this.dots); this.built = true;
  }
  signs(level) {
    const key = [level.from, level.speed, units.speed, units.length].join(); if (key === this.key) return; this.key = key;
    this.way.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); }); this.way.clear(); const posts = [];
    for (const d of SIGNS.filter(d => d < level.from - 15)) {
      const z = PAD.z - d, text = inUnits(`${Math.round(rightSpeed(level, d) * 3.6)} km/h`), away = inUnits(`${d} m to go`);
      for (const s of [-1, 1]) {
        const x = PAD.x + s * GATE, y = groundHeight(x, z); posts.push([x, y, z + 0.1, 0.16, 3.2, 0.16, C.dark]);
        if (s > 0) { posts.push([x, y + 3, z, 0.7, 0.7, 0.7, 0xe0a526]); continue; }
        const p = plate(4.6, c => { c.fillStyle = '#23313a'; c.fillRect(0, 0, 512, 256); c.textAlign = 'center'; c.fillStyle = '#fff6e6'; c.font = '700 118px "Barlow Condensed", sans-serif'; c.fillText(text, 256, 130, 490); c.fillStyle = '#ffc861'; c.font = '600 66px "Barlow Condensed", sans-serif'; c.fillText(away, 256, 218, 490); });
        p.rotation.y = Math.PI; put(this.way, p, x, y + 4.2, z);
      }
    }
    this.way.add(pile(posts));
  }
  course(id) {
    if (this.path) { this.g.remove(this.path); this.path.dispose(); this.path = null; }
    if (!id) return;
    const points = lineOf(id).flatMap(s => s.P ? s.P.filter((p, i) => i % 3 === 0) : []);
    if (!points.length) return;
    const dots = (this.path = new THREE.InstancedMesh(new THREE.BoxGeometry(1.2, 0.15, 1.2), mat(0xffc861, { emissive: 0x5a3f10 }), points.length));
    points.forEach((p, i) => dots.setMatrixAt(i, this.m.makeTranslation(p.x, groundHeight(p.x, p.z) + 0.2, p.z)));
    dots.frustumCulled = false; this.g.add(dots);
  }
  update(game) {
    const d = game.drill, f = game.field; this.g.visible = !!d; if (!d) return;
    if (!this.built) this.build();
    this.sights.visible = d.id === 'drillHover'; this.way.visible = d.id === 'drillStop'; if (this.way.visible) this.signs(f.level);
    if (this.sights.visible && this.craft !== game.craft) {
      const [x, y] = CABINS[this.craft = game.craft].eye, high = BOARD.high + y;
      for (const o of [this.ball, this.rings]) { o.position.x = x; o.position.y = high; }
      this.poles.forEach(p => { p.position.x = x; p.scale.y = high; p.position.y = high / 2; });
    }
    // The line of a maneuver of the license course, as marks on the ground below it.
    if (this.drawn !== f.stages) { this.drawn = f.stages; this.course(d.course ? d.id : null); }
    // One dot for each note the coach made, white where you were still and red where you were fast.
    const log = this.sights.visible ? f.log : [], n = Math.min(DOTS, log.length);
    if (log !== this.log || n < this.seen) { this.log = log; this.seen = 0; }
    for (let i = this.seen; i < n; i++) { const o = log[i], k = Math.min(1, o.v / 2.5); this.dots.setMatrixAt(i, this.m.makeTranslation(o.x, groundHeight(o.x, o.z) + 0.1, o.z)); this.dots.setColorAt(i, this.c.setRGB(1, 1 - 0.8 * k, 1 - 0.9 * k)); }
    if (this.seen !== n) { this.dots.instanceMatrix.needsUpdate = true; if (this.dots.instanceColor) this.dots.instanceColor.needsUpdate = true; } this.seen = this.dots.count = n;
  }
}
