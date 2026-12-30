// Draws the live power line job: the damaged spots, the lineman on the platform, the ring that shows
// how far they can reach, and the arc when wand or clamp meets the wire.
import * as THREE from '../vendor/three.min.js';
import { AIRCRAFT } from './aircraft.js';
import { C, mat, box, cyl, put, cast, Puffs } from './parts.js';
import { TUNE as T } from './tuning.js';
import { HANDS, hands, newFaults } from './lineman.js';
import { POWER } from './terrain.js';
import { turned } from './slingview.js';

const UP = new THREE.Vector3(0, 1, 0), A = new THREE.Vector3(), B = new THREE.Vector3();
/** Stretches a unit-long rod between two points. */
function span(m, a, b) { A.set(a.x, a.y, a.z); B.set(b.x, b.y, b.z).sub(A); const d = B.length() || 1e-3; m.scale.y = d; m.position.copy(A).addScaledVector(B.divideScalar(d), d / 2); m.quaternion.setFromUnitVectors(UP, B); }
const glow = color => new THREE.MeshBasicMaterial({ color });

/** Sits facing the wire, in the helicopter's own frame. The suit is woven with metal, hood and all. */
function platform() {
  const g = new THREE.Group(), suit = mat(0xc3cbd2), steel = mat(0x8d98a1), dark = mat(C.dark);
  put(g, box(3.5, 0.08, 0.75, mat(0xe0a526)), 0.35, 0.24, -0.3); for (const z of [-0.62, 0.02]) put(g, box(3.5, 0.1, 0.07, steel), 0.35, 0.17, z);
  put(g, box(0.5, 0.45, 0.45, mat(C.red)), 1.2, 0.5, -0.95);
  const man = new THREE.Group(); put(g, man, 1.62, 0.28, -0.3);
  put(man, box(0.34, 0.62, 0.48, suit), 0, 0.42, 0); put(man, new THREE.Mesh(new THREE.SphereGeometry(0.19, 8, 6), suit), 0.02, 0.92, 0); put(man, box(0.08, 0.16, 0.2, mat(0xd9a27a)), 0.17, 0.92, 0);
  put(man, new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 5, 0, 7, 0, 1.5), mat(0xf28a2a)), 0, 0.97, 0);
  for (const z of [-0.13, 0.13]) { put(man, box(0.55, 0.16, 0.18, suit), 0.28, 0.12, z); put(man, box(0.16, 0.55, 0.18, suit), 0.5, -0.16, z); put(man, box(0.24, 0.1, 0.18, dark), 0.54, -0.45, z); }
  return cast(g);
}
/** Strands that have sprung out of the wire, with a flag so the spot shows from a distance. */
function fault(o, i) {
  const g = new THREE.Group(), copper = mat(0xe2935a, { emissive: 0x4a1c00 }), along = Math.atan2(POWER.ux, POWER.uz);
  g.position.set(o.x, o.y, o.z); g.rotation.y = along;
  const bad = new THREE.Group(), good = new THREE.Group(); g.add(bad, good);
  for (let n = 0; n < 7; n++) { const s = cyl(0.018, 0.018, 0.55 + (n % 3) * 0.12, copper, 4), a = n * 2.4 + i; s.rotation.set(0.9 * (n % 2 ? 1 : -1), a, 0); put(bad, s, Math.sin(a) * 0.12, Math.cos(a) * 0.12, (n - 3) * 0.09); }
  put(bad, box(0.05, 0.42, 0.6, mat(0xff7a1f, { emissive: 0x6a2a00 })), 0, 0.36, 0.75); put(bad, box(0.03, 0.5, 0.03, mat(C.dark)), 0, 0.2, 0.45);
  const sleeve = cyl(0.1, 0.1, 1.1, mat(0xdfe6ea, { emissive: 0x2a3034 }), 8); sleeve.rotation.x = Math.PI / 2; good.add(sleeve);
  return { g: cast(g), bad, good };
}

export class LinemanView {
  constructor(scene) {
    this.s = scene; this.faults = [];
    this.rider = platform(); scene.add(this.rider);
    const thin = r => { const m = cyl(r, r, 1, mat(0xc3cbd2), 6); scene.add(cast(m)); return m; };
    this.arms = [thin(0.075), thin(0.075)]; this.wand = thin(0.03); this.wand.material = mat(0xffd23f); this.bond = thin(0.028); this.bond.material = mat(0xe2935a, { emissive: 0x5a2600 });
    // The ring is the reach, the dot is where the hands are: keep the dot inside the ring.
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 6, 40), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9, depthWrite: false })); this.ring.rotation.y = Math.atan2(POWER.ux, POWER.uz);
    this.dot = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), glow(0xffffff));
    this.flash = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 0), glow(0xcfe6ff));
    scene.add(this.ring, this.dot, this.flash); this.sparks = new Puffs(scene, 60, 0xbfe0ff, 0.1, 0.95);
  }

  update(game, dt) {
    const f = game.current?.kind === 'lineman' ? game.field : null, h = game.heli, k = AIRCRAFT[h.craft].look.scale;
    // Between repairs, only what the player's own saw has cut shows.
    const from = f?.spots ?? game.fault ?? null, spots = f?.spots ?? (this.of === from ? this.cuts : from ? newFaults(from).filter(o => o.saw) : []);
    if (this.of !== from) { this.of = from; this.cuts = spots; this.faults.forEach(o => this.s.remove(o.g)); this.faults = spots.map(fault); this.faults.forEach(o => this.s.add(o.g)); }
    spots.forEach((o, i) => { this.faults[i].bad.visible = !o.done; this.faults[i].good.visible = o.done; });
    const on = !!f && !!h.cabin && !game.crashed, o = on && f.phase === 'fly' ? f.at : null, e = o && f.reach, near = !!e && e.d < 12;
    this.rider.visible = on; for (const a of this.arms) a.visible = on;
    this.ring.visible = this.dot.visible = near; this.bond.visible = !!f?.clipped && on; this.wand.visible = near && !f.clipped && f.held > 0;
    this.flash.visible = false; this.sparks.update(dt, 6);
    if (dt && game.zapAt && game.zap > 1.1) for (let i = 0; i < 6; i++) this.sparks.add({ life: 0.3 + Math.random() * 0.6, ...game.zapAt, vx: (Math.random() - 0.5) * 9, vy: Math.random() * 5, vz: (Math.random() - 0.5) * 9 });
    if (!on) { this.was = false; return; }
    this.rider.position.set(h.x, h.y, h.z); this.rider.rotation.set(h.pitch, h.yaw, h.roll, 'YXZ'); this.rider.scale.setScalar(k);
    const own = (x, y, z) => { const p = turned(h, x * k, y * k, z * k); return { x: h.x + p.x, y: h.y + p.y, z: h.z + p.z }; }, hand = hands(game);
    // Working hands follow the wire as far as the arms go, so it shows when it slips away.
    const grip = f.clipped && f.near ? { x: o.x, y: o.y, z: o.z } : own(HANDS[0] - 0.25, HANDS[1] - 0.1, HANDS[2]), work = f.clipped && f.near ? Math.sin(game.time * 9) * 0.12 : 0;
    this.arms.forEach((a, i) => { const z = i ? 0.2 : -0.2; span(a, own(1.66, 0.92, HANDS[2] + z), { x: grip.x + POWER.ux * (z + work), y: grip.y, z: grip.z + POWER.uz * (z + work) }); });
    if (near) {
      const color = f.near ? 0x8dff7a : f.clipped ? 0xff5a36 : 0xffffff;
      this.ring.position.set(o.x, o.y, o.z); this.ring.scale.setScalar(T.lineReach * (game.crewLight ? 1.35 : 1)); this.ring.material.color.set(color);
      this.dot.position.set(hand.x, hand.y, hand.z); this.dot.material.color.set(color);
    }
    if (this.wand.visible) span(this.wand, own(1.9, 0.9, HANDS[2]), o);
    if (this.bond.visible) span(this.bond, own(1.75, 0.35, -0.6), { x: o.x + POWER.ux * 0.6, y: o.y, z: o.z + POWER.uz * 0.6 });
    // An arc jumps while the voltage evens out, and once more when the clamp lets go.
    const torn = this.was && !f.clipped && f.held < 0, arc = this.wand.visible && f.near;
    if (arc && dt && Math.random() < 0.55) { this.flash.visible = true; this.flash.position.set(o.x, o.y, o.z); this.flash.scale.setScalar(0.5 + Math.random()); this.flash.rotation.set(Math.random() * 6, Math.random() * 6, 0); }
    if (dt) for (let i = 0; i < (torn ? 30 : arc ? 1 : 0); i++) this.sparks.add({ life: 0.3 + Math.random() * 0.5, x: o.x, y: o.y, z: o.z, vx: (Math.random() - 0.5) * 7, vy: Math.random() * 4, vz: (Math.random() - 0.5) * 7 });
    this.was = f.clipped;
  }
}
