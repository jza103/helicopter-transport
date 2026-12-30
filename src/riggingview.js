// Draws the pilot on foot, the stone jaguar, its straps and ring, and the clearing it lies in.
import * as THREE from '../vendor/three.min.js';
import { C, mat, box, cyl, put, cast, person, pile } from './parts.js';
import { SHAPES, atPoint, craneOf, load, onLoad, shapeOf } from './rigging.js';
import { TUNE as T } from './tuning.js';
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
    // A strap is orange, gray while it hangs slack, and red when it pulls too flat.
    this.cloth = { fine: mat(0xf2a22e), slack: mat(0x9aa0a0), flat: mat(0xe0301e) }; this.steel = mat(0xd5dbe0); this.painted = [mat(0xd9412b), mat(0x2f6fb0)]; this.red = new THREE.MeshBasicMaterial({ color: 0xff4a2e }); this.sets = [];
  }
  /** What one load with straps needs: the straps, their rings, a mark at each place, the chalk cross and the string that hangs from the ring. */
  set(i, n) {
    if (this.sets[i]) return this.sets[i];
    const g = new THREE.Group(), seen = { transparent: true, depthTest: false, depthWrite: false, fog: false }; this.g.add(g);
    const straps = Array.from({ length: n }, () => { const s = cast(cyl(0.045, 0.045, 1, this.cloth.fine, 5)); g.add(s); return s; });
    const rings = [0, 1].map(() => { const r = cast(new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.045, 6, 14), this.steel)); g.add(r); return r; });
    const marks = Array.from({ length: n }, () => { const m = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.035, 6, 16), new THREE.MeshBasicMaterial({ color: 0xfff6e6, ...seen })); m.renderOrder = 5; g.add(m); return m; });
    // Chalk on both sides shows where it balances, and a cross on its back.
    const chalk = new THREE.Group(); for (const s of [-1, 1]) put(chalk, box(0.7, 0.03, 0.09, this.red)).rotation.y = s * Math.PI / 4; g.add(chalk);
    const string = cyl(0.018, 0.018, 1, new THREE.MeshBasicMaterial({ color: 0xff4a2e, ...seen }), 5); string.renderOrder = 4; g.add(string);
    const spot = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 7), new THREE.MeshBasicMaterial({ color: 0xff4a2e, ...seen })); spot.renderOrder = 4; g.add(spot);
    return (this.sets[i] = { g, straps, rings, marks, chalk, string, spot });
  }
  /** Puts the model of the load where the rules have it. */
  pose(m, c) {
    const at = onLoad(c, { x: 0, y: 0, z: 0 }); m.position.set(at.x, at.y, at.z);
    m.quaternion.setFromAxisAngle(UP, c.yaw).multiply(turn.setFromUnitVectors(a.set(c.lean.x, c.lean.y, c.lean.z), UP));
  }
  /** Where the line ends on a load with straps, or null. */
  ringAt(c) { return c?.sling ? onLoad(c, c.sling.ring) : null; }
  update(game, dt, cam, inside) {
    const w = game.walk;
    this.pilot.visible = !!w && !inside;
    if (w) {
      this.step = (this.step ?? 0) + dt * 9 * w.pace; const swing = Math.sin(this.step) * 0.6 * Math.min(1, w.pace);
      this.pilot.position.set(w.x, w.y, w.z); this.pilot.rotation.y = w.face; if (w.sit) this.pilot.position.y -= 0.05;
      this.legs.forEach((l, i) => { l.rotation.x = w.sit ? Math.PI / 2 : i ? swing : -swing; }); this.arms.forEach((l, i) => { l.rotation.x = w.hook || game.field?.box?.at === 'hand' ? 1.2 : i ? -swing : swing; });
    }
    if (this.of !== game.cargo) { this.of = game.cargo; for (const o of this.sets) if (o) this.g.remove(o.g); this.sets = []; }
    game.cargo.forEach((c, i) => { if (c.straps) this.rig(this.set(i, c.straps.length), c, game, cam); });
  }
  rig(o, c, game, cam) {
    const w = game.walk, mine = load(game) === c, now = mine ? atPoint(game) : -1, sling = c.lost ? null : c.sling, shape = shapeOf(c), rings = sling?.rings.map(r => onLoad(c, r)) ?? [];
    o.g.visible = !c.lost; if (c.lost) return;
    const first = c.straps.findIndex(Boolean) >> 1;
    o.rings.forEach((m, k) => { const r = rings[k]; m.visible = !!r; if (r) { m.material = shape.hooks > 1 ? this.painted[rings.length > 1 ? k : craneOf(c, first)] : this.steel; m.position.set(r.x, r.y, r.z); m.rotation.y = c.yaw; } });
    const chalk = (c.chalk || c.tries > 0) && !c.blind; o.chalk.visible = chalk;
    if (chalk) { const p = onLoad(c, { ...shape.balance, y: shape.chalk ?? 1.18 }); o.chalk.position.set(p.x, p.y, p.z); o.chalk.quaternion.setFromAxisAngle(UP, c.yaw).multiply(turn.setFromUnitVectors(a.set(c.lean.x, c.lean.y, c.lean.z), UP)); }
    // In the yard, a string hangs from the ring, or from halfway between two of them where the balance point is, down through the load.
    const hung = !!c.held && game.field?.up > 0.05 && rings.length > 0; o.string.visible = hung; o.spot.visible = hung && !c.blind;
    if (hung) {
      const t = sling.shares[1] ?? 0, top = rings[1] ? { x: rings[0].x + (rings[1].x - rings[0].x) * t, y: rings[0].y + (rings[1].y - rings[0].y) * t, z: rings[0].z + (rings[1].z - rings[0].z) * t } : rings[0], low = c.y - 0.1, m = onLoad(c, shape.balance);
      o.string.position.set(top.x, (top.y + low) / 2, top.z); o.string.scale.y = top.y - low; o.spot.position.set(m.x, m.y, m.z);
    }
    const flat = sling && sling.steep < T.flatStrap && (c.kind === 'idol' || c.kind === 'windows') && (c.held ? game.field.up > 0 : c === game.carry && !c.onGround);
    shape.points.forEach((p, i) => {
      const s = o.straps[i], m = o.marks[i], on = !!c.straps[i]; s.visible = on; m.visible = !!w && mine && !w.hook && !c.held; if (!on && !m.visible) return;
      const q = onLoad(c, p);
      if (on) { const ring = rings.length > 1 && i >> 1 !== first ? rings[1] : rings[0]; a.set(q.x, q.y, q.z); b.set(ring.x, ring.y, ring.z); const d = a.distanceTo(b); s.position.copy(a).lerp(b, 0.5); s.quaternion.setFromUnitVectors(UP, b.sub(a).divideScalar(d)); s.scale.y = d; s.material = !sling.taut[i] ? this.cloth.slack : flat ? this.cloth.flat : this.cloth.fine; }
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
    this.home = put(g, new THREE.Group(), PLINTH.x, PLINTH.y, PLINTH.z); put(this.home, box(2.2, 0.7, 4.4, mat(0xa3a28d)), 0, 0.35, SHAPES.idol.body.tail / 2 - 0.5); put(this.home, jaguar(), 0, 0.7, 0); cast(this.home);
  }
  update(game) { this.home.visible = game.did('jaguar') && game.current?.kind !== 'rigging'; }
}
