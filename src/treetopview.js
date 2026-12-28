// Draws the models that are stuck in the treetops, their owner in the clearing and leaning out of the door, the ring that shows
// how far the hand reaches, and the little helicopter that flies over the clearing afterwards.
import * as THREE from '../vendor/three.min.js';
import { AIRCRAFT } from './aircraft.js';
import { C, mat, box, cyl, put, cast, person, settle } from './parts.js';
import { TUNE as T } from './tuning.js';
import { PLACES, inNeed } from './calls.js';
import { ARM, STUCK, handOf, hangs } from './treetop.js';
import { turned } from './slingview.js';
import { groundHeight } from './terrain.js';

const UP = new THREE.Vector3(0, 1, 0), A = new THREE.Vector3(), B = new THREE.Vector3(), COAT = 0x8a5fa8;
function span(m, a, b) { A.set(a.x, a.y, a.z); B.set(b.x, b.y, b.z).sub(A); const d = B.length() || 1e-3; m.scale.y = d; m.position.copy(A).addScaledVector(B.divideScalar(d), d / 2); m.quaternion.setFromUnitVectors(UP, B); }
/** Both are a little larger than life, to be seen from the air. */
function copter() {
  const g = new THREE.Group(), red = mat(0xe0342a, { emissive: 0x3a0805 }), dark = mat(C.dark), body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1), red); body.scale.set(0.8, 0.9, 1.5); put(g, body, 0, 0.12, -0.12);
  put(g, box(0.05, 0.05, 0.75, mat(C.cream)), 0, 0.16, 0.45); put(g, box(0.03, 0.24, 0.12, red), 0, 0.24, 0.8); put(g, cyl(0.02, 0.02, 0.16, dark, 5), 0, 0.36, -0.08); for (const s of [-1, 1]) put(g, box(0.03, 0.03, 0.5, dark), s * 0.12, -0.1, -0.1);
  const rotor = put(g, new THREE.Group(), 0, 0.44, -0.08); put(rotor, box(1.35, 0.015, 0.07, mat(C.cream))); g.userData.rotor = rotor; return g;
}
function glider() {
  const g = new THREE.Group(), white = mat(0xfbf7ee, { emissive: 0x2a2822 }), orange = mat(0xff8a1f, { emissive: 0x3a1c00 });
  put(g, box(0.1, 0.12, 1.4, white), 0, 0.1, 0.1); put(g, box(2.3, 0.04, 0.26, white), 0, 0.18, -0.15); for (const s of [-1, 1]) put(g, box(0.45, 0.045, 0.27, orange), s * 0.95, 0.18, -0.15); put(g, box(0.6, 0.03, 0.14, orange), 0, 0.14, 0.75); put(g, box(0.03, 0.28, 0.16, orange), 0, 0.28, 0.75); g.rotation.set(0.3, 0.8, 0.2); return g;
}
const ready = (g, keep = {}) => { cast(g); settle(g, keep); return g; };

export class TreetopView {
  constructor(land) {
    const g = (this.g = put(land, new THREE.Group())), make = o => { const p = put(g, new THREE.Group()), rotor = o.userData.rotor; p.add(ready(o, { rotor })); p.userData.rotor = rotor; return p; };
    this.toys = STUCK.map(o => make(o.kind === 'copter' ? copter() : glider())); this.pet = make(copter()); this.pet.scale.setScalar(1.3);
    // The owner on the ground, with a remote control, and one arm that waves.
    this.owner = put(g, new THREE.Group()); const body = person(COAT); put(body, box(0.3, 0.08, 0.2, mat(C.dark)), 0, 1.1, -0.32); put(body, cyl(0.01, 0.01, 0.4, mat(0xc9cfd2), 4), 0.1, 1.32, -0.38); this.owner.add(ready(body)); this.wave = put(this.owner, new THREE.Group(), 0.31, 1.36, 0); put(this.wave, box(0.14, 0.62, 0.15, mat(COAT)), 0, -0.3, 0); cast(this.wave);
    // Leaning out of the left door, held by a harness.
    this.rider = put(g, new THREE.Group()); const man = new THREE.Group(), coat = mat(COAT); put(this.rider, man, -0.92, 0.72, -0.5); man.rotation.z = 0.5;
    put(man, box(0.3, 0.6, 0.42, coat), 0, 0.3, 0); put(man, new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), mat(0xd9a27a)), -0.02, 0.78, 0); put(man, new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 5, 0, 7, 0, 1.5), mat(0xf2c230)), 0, 0.82, 0); put(man, box(0.32, 0.07, 0.44, mat(0xe8782a)), 0, 0.22, 0); put(man, box(0.06, 0.6, 0.44, mat(0xe8782a)), 0.01, 0.3, 0).scale.z = 0.3;
    ready(this.rider); const thin = (r, m) => { const o = cyl(r, r, 1, m, 6); g.add(cast(o)); return o; }; this.arms = [thin(0.06, coat), thin(0.06, coat)]; this.strap = thin(0.025, mat(0xe8782a));
    this.ring = put(g, new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 6, 40), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9, depthWrite: false }))); this.dot = put(g, new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial()));
  }
  /** `inside` is true in first person and in VR, where the cabin draws the passenger. */
  update(game, dt, inside) {
    const doing = game.current?.kind === 'treetop', f = doing ? game.field : null, need = doing || (game.did('survey') && !game.did('treetop')), h = game.heli, k = AIRCRAFT[h.craft].look.scale, t = game.time, on = !!f && !!h.cabin && !game.crashed;
    this.toys.forEach((m, i) => {
      const o = f?.toys[i] ?? STUCK[i], p = f ? hangs(game, o) : { x: o.x, y: o.y, z: o.z }; m.visible = need && !o.got;
      if (o.fell) { const d = (o.fall = Math.min(1, (o.fall ?? 0) + dt * 0.8)); m.position.set(o.x + 1.6 * d, o.y + (o.ground + 0.15 - o.y) * d * d, o.z + d); m.rotation.z = 2.4 * d; } else { m.position.set(p.x, p.y, p.z); m.rotation.set(0.15 * Math.sin(t * 1.7) + (o.loose ?? 0) * 0.005, 0.5, 0.12 * Math.sin(t * 1.3)); }
    });
    const p = PLACES.treetop, who = game.walk ?? h, near = Math.hypot(p.x - who.x, p.z - who.z);
    this.owner.visible = need && !on && (doing || inNeed(game).some(j => j.id === 'treetop')) || (game.did('treetop') && !doing); if (this.owner.visible) { this.owner.position.set(p.x, p.y, p.z); this.owner.rotation.y = Math.atan2(p.x - who.x, p.z - who.z); this.wave.rotation.z = need && near > 14 ? 2.5 + 0.45 * Math.sin(t * 6) : 0.12; }
    // Once it is all over, the little helicopter flies again.
    this.pet.visible = game.did('treetop') && !doing; if (this.pet.visible) { const a = t * 0.7, r = 7 + 2 * Math.sin(t * 0.23); this.pet.position.set(p.x + Math.cos(a) * r, groundHeight(p.x, p.z) + 4.5 + 1.5 * Math.sin(t * 0.5), p.z + Math.sin(a) * r); this.pet.rotation.set(-0.15, -a + Math.PI, 0.25, 'YXZ'); this.pet.userData.rotor.rotation.y += dt * 40; }
    const o = on && f.phase === 'reach' ? f.toys[f.at] : null, e = o && f.reach; this.on = on && f.phase === 'reach'; this.show(this.on && !inside); this.ring.visible = this.dot.visible = !!e && e.d < 12;
    if (!on) return;
    const own = (x, y, z) => { const q = turned(h, x * k, y * k, z * k); return { x: h.x + q.x, y: h.y + q.y, z: h.z + q.z }; }, hand = handOf(game), goal = o && f.near ? hangs(game, o) : e && e.d < 6 ? hand : own(-1.3, 0.75, -0.75);
    this.rider.position.set(h.x, h.y, h.z); this.rider.rotation.set(h.pitch, h.yaw, h.roll, 'YXZ'); this.rider.scale.setScalar(k);
    this.arms.forEach((a, i) => { const z = i ? 0.2 : -0.2; span(a, own(-1.14, 1.2, ARM[2] + z), { x: goal.x, y: goal.y, z: goal.z }); }); span(this.strap, own(-0.95, 0.95, ARM[2]), own(-0.35, 1.5, 0.1));
    if (this.ring.visible) { const color = f.near ? 0x8dff7a : 0xffffff, q = hangs(game, o); this.ring.position.set(q.x, q.y, q.z); this.ring.rotation.y = h.yaw + Math.PI / 2; this.ring.scale.setScalar(T.grabReach * (game.crewLight ? 1.35 : 1)); this.ring.material.color.set(color); this.dot.position.set(hand.x, hand.y, hand.z); this.dot.material.color.set(color); }
  }
  /** The passenger as seen from outside. */
  show(yes) { this.rider.visible = this.strap.visible = yes; for (const a of this.arms) a.visible = yes; }
}
