// Draws the pilot on foot, the stone jaguar, its straps and ring, and the clearing it lies in.
import * as THREE from '../vendor/three.min.js';
import { C, mat, box, cyl, put, cast, person, pile } from './parts.js';
import { BALANCE, BODY, POINTS, atPoint, onLoad } from './rigging.js';
import { CLEARING, PLINTH } from './jungle.js';
import { landHeight, hash } from './world.js';

const UP = new THREE.Vector3(0, 1, 0), a = new THREE.Vector3(), b = new THREE.Vector3(), turn = new THREE.Quaternion();
/** A crouching jaguar of old stone. Its head points along -z, and it is measured from where it balances. */
export function jaguar() {
  const g = new THREE.Group(), stone = mat(0x8f9484), dark = mat(0x6f7568), pale = mat(0xa9ad9b), moss = mat(0x5f8a45), eye = mat(0xe0a526);
  const part = (w, h, d, m, x, y, z) => put(g, box(w, h, d, m), x, y, z);
  // The head and chest are one heavy block.
  part(1, 0.95, 0.85, stone, 0, 0.95, -0.72); part(0.7, 0.45, 0.25, pale, 0, 0.75, -1.1); part(0.5, 0.12, 0.1, dark, 0, 0.62, -1.2);
  for (const s of [-1, 1]) {
    part(0.24, 0.26, 0.2, dark, s * 0.34, 1.5, -0.55); part(0.2, 0.16, 0.08, eye, s * 0.27, 1.12, -1.16); part(0.1, 0.22, 0.08, pale, s * 0.16, 0.52, -1.18);
    part(0.3, 0.55, 1, stone, s * 0.34, 0.28, -0.45); part(0.34, 0.6, 0.85, stone, s * 0.34, 0.3, 1.5); part(0.3, 0.2, 0.3, pale, s * 0.34, 0.1, -1.0);
  }
  part(0.86, 0.6, 1.5, stone, 0, 0.85, 0.35); part(0.7, 0.5, 0.8, dark, 0, 0.82, 1.05); part(0.9, 0.75, 0.75, stone, 0, 0.78, 1.55); part(0.22, 0.22, 0.6, dark, 0.2, 0.35, 1.95);
  for (const [z, w] of [[0.1, 0.88], [0.55, 0.88], [1.6, 0.92]]) part(w, 0.1, 0.12, dark, 0, 1.13, z);
  part(0.7, 0.05, 0.5, moss, 0.05, 1.17, 1.6); part(0.5, 0.05, 0.4, moss, -0.15, 1.44, -0.75);
  return cast(g);
}

export class RiggingView {
  constructor(scene) {
    this.g = new THREE.Group(); scene.add(this.g);
    const p = (this.pilot = person(0x2f7e94)), white = mat(C.cream), dark = mat(C.dark);
    put(p, new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 7), white), 0, 1.72, 0.02); put(p, box(0.34, 0.12, 0.1, dark), 0, 1.68, -0.2); put(p, box(0.36, 0.5, 0.18, mat(0xe8782a)), 0, 1.12, 0.24);
    this.arms = [-1, 1].map(s => { const arm = put(p, new THREE.Group(), s * 0.33, 1.38, 0); put(arm, box(0.14, 0.62, 0.16, mat(0x2f7e94)), 0, -0.3, 0); return arm; });
    this.legs = [-1, 1].map(s => { const leg = put(p, new THREE.Group(), s * 0.12, 0.7, 0); put(leg, box(0.17, 0.7, 0.2, dark), 0, -0.35, 0); return leg; });
    p.children[1].visible = false; // the plain legs, now that these can walk
    this.g.add(cast(p));
    const cloth = mat(0xf2a22e), steel = mat(0xd5dbe0);
    this.straps = POINTS.map(() => { const s = cast(cyl(0.045, 0.045, 1, cloth, 5)); this.g.add(s); return s; });
    this.ring = cast(new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.045, 6, 14), steel)); this.g.add(this.ring);
    const seen = { transparent: true, depthTest: false, depthWrite: false, fog: false };
    this.marks = POINTS.map(() => { const m = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.035, 6, 16), new THREE.MeshBasicMaterial({ color: 0xfff6e6, ...seen })); m.renderOrder = 5; this.g.add(m); return m; });
    // Chalk on its back shows where it balanced, once it has been in the air.
    this.chalk = new THREE.Group(); for (const s of [-1, 1]) put(this.chalk, box(0.7, 0.03, 0.09, new THREE.MeshBasicMaterial({ color: 0xff4a2e }))).rotation.y = s * Math.PI / 4; this.g.add(this.chalk);
  }
  /** Puts the model of the load where the rules have it. */
  pose(m, c) {
    const at = onLoad(c, { x: 0, y: 0, z: 0 }); m.position.set(at.x, at.y, at.z);
    m.quaternion.setFromAxisAngle(UP, c.yaw).multiply(turn.setFromUnitVectors(a.set(c.lean.x, c.lean.y, c.lean.z), UP));
  }
  /** Where the line ends on a load with straps, or null. */
  ringAt(c) { return c?.sling ? onLoad(c, c.sling.ring) : null; }
  update(game, dt, cam, inside) {
    const w = game.walk, c = game.cargo.find(o => o.straps && !o.lost);
    this.pilot.visible = !!w && !inside;
    if (w) {
      this.step = (this.step ?? 0) + dt * 9 * w.pace; const swing = Math.sin(this.step) * 0.6 * Math.min(1, w.pace);
      this.pilot.position.set(w.x, w.y, w.z); this.pilot.rotation.y = w.face; if (w.sit) this.pilot.position.y -= 0.05;
      this.legs.forEach((l, i) => { l.rotation.x = w.sit ? Math.PI / 2 : i ? swing : -swing; }); this.arms.forEach((l, i) => { l.rotation.x = w.hook ? 1.2 : i ? -swing : swing; });
    }
    const ring = this.ringAt(c), now = atPoint(game); this.ring.visible = !!ring; this.chalk.visible = !!c?.chalk;
    if (ring) { this.ring.position.set(ring.x, ring.y, ring.z); this.ring.rotation.y = c.yaw; }
    if (c?.chalk) { const p = onLoad(c, { ...BALANCE, y: 1.18 }); this.chalk.position.set(p.x, p.y, p.z); this.chalk.quaternion.setFromAxisAngle(UP, c.yaw).multiply(turn.setFromUnitVectors(a.set(c.lean.x, c.lean.y, c.lean.z), UP)); }
    POINTS.forEach((p, i) => {
      const s = this.straps[i], m = this.marks[i], on = !!c?.straps[i]; s.visible = on; m.visible = !!w && !!c && !w.hook; if (!on && !m.visible) return;
      const q = onLoad(c, p);
      if (on) { a.set(q.x, q.y, q.z); b.set(ring.x, ring.y, ring.z); const d = a.distanceTo(b); s.position.copy(a).lerp(b, 0.5); s.quaternion.setFromUnitVectors(UP, b.sub(a).divideScalar(d)); s.scale.y = d; }
      if (m.visible) { m.position.set(q.x, q.y, q.z); m.quaternion.copy(cam.quaternion); m.material.color.set(i === now ? 0x8dff7a : on ? 0xffc861 : 0xfff6e6); m.material.opacity = i === now ? 1 : 0.65; m.scale.setScalar((i === now ? 1.5 : 1) * Math.min(1, m.position.distanceTo(cam.position) / 5)); }
    });
  }
}

/** Fallen stones around the clearing, and the jaguar on its plinth once it has been brought home. */
export class ClearingView {
  constructor(g) {
    const list = [], tones = [0x8f9080, 0x84876f, 0xa3a28d], { x, z } = CLEARING;
    for (let i = 0; i < 16; i++) { const at = i * 0.393 + 0.2 * hash(i, 3), r = 19 + 5 * hash(i, 8), px = x + Math.cos(at) * r, pz = z + Math.sin(at) * r, y = landHeight(px, pz) - 0.3, h = 0.7 + 1.9 * hash(i, 12) ** 2; list.push([px, y, pz, 1 + hash(i, 1), h, 1 + hash(2, i), tones[i % 3]], [px, y + h, pz, 1.2, 0.12, 1.1, 0x5f8a45]); }
    list.push([PLINTH.x, PLINTH.y, PLINTH.z, 9, 0.08, 9, 0xb58d5c]);
    g.add(pile(list));
    this.home = put(g, new THREE.Group(), PLINTH.x, PLINTH.y, PLINTH.z); put(this.home, box(2.2, 0.7, 4.4, mat(0xa3a28d)), 0, 0.35, BODY.tail / 2 - 0.5); put(this.home, jaguar(), 0, 0.7, 0); cast(this.home);
  }
  update(game) { this.home.visible = game.did('jaguar') && game.current?.kind !== 'rigging'; }
}
