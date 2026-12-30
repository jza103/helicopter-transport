// Draws the rigging yard beside the sawmill: its ground, the two cranes with their booms and hooks, and the loads.
import * as THREE from '../vendor/three.min.js';
import { C, mat, box, cyl, put, cast, fuse, person } from './parts.js';
import { CRANES, RIG_YARD } from './terrain.js';

const RED = 0xd9412b, BLUE = 0x2f6fb0, UP = new THREE.Vector3(0, 1, 0);
/** The loads, each measured from the point it balances on, with its first end along -z. */
export function yardLoad(kind) {
  const g = new THREE.Group(), dark = mat(C.dark), wood = mat(C.wood), pale = mat(0xe2ae6b), steel = mat(0xb9c1c2), red = mat(RED), blue = mat(BLUE), part = (w, h, d, m, x, y, z) => put(g, box(w, h, d, m), x, y, z);
  const eyes = (x, y, zs) => { for (const z of zs) for (const s of [-1, 1]) part(0.1, 0.16, 0.16, steel, s * x, y, z); };
  if (kind === 'bench') {
    part(1.4, 0.14, 2.4, steel, 0, 1.02, 0); for (const s of [-1, 1]) for (const z of [-1, 1]) part(0.14, 0.95, 0.14, dark, s * 0.55, 0.48, z); part(1.1, 0.1, 2, dark, 0, 0.3, 0);
    part(1.42, 0.22, 0.3, red, 0, 1.02, -1.06); part(1.42, 0.22, 0.3, blue, 0, 1.02, 1.06); part(0.6, 0.45, 0.6, wood, 0, 0.58, 0); eyes(0.7, 1, [-1, 1]);
    const saw = cyl(0.42, 0.42, 0.04, steel, 18); saw.rotation.z = Math.PI / 2; put(g, saw, 0, 1.12, 0);
  } else if (kind === 'engine') {
    part(1.2, 0.18, 3.4, dark, 0, 0.09, 0.75); part(0.95, 1, 1.5, mat(0x3c7a86), 0, 0.72, -0.05); part(0.7, 0.25, 1.3, mat(0x2c5f69), 0, 1.33, -0.05);
    const wheel = cyl(0.55, 0.55, 0.22, red, 18); wheel.rotation.x = Math.PI / 2; put(g, wheel, 0, 0.75, -0.86);
    for (const z of [-0.5, -0.05, 0.4]) put(g, cyl(0.09, 0.09, 0.3, steel, 8), 0.42, 1.3, z);
    const shaft = cyl(0.09, 0.09, 1.2, steel, 8); shaft.rotation.x = Math.PI / 2; put(g, shaft, 0, 0.7, 1.3); part(1, 1.05, 0.2, blue, 0, 0.72, 2.2); for (const x of [-0.3, 0, 0.3]) part(0.05, 0.9, 0.24, dark, x, 0.72, 2.2);
    for (const s of [-1, 1]) part(0.08, 0.08, 3.3, steel, s * 0.57, 0.85, 0.75); for (const z of [-0.6, 0.7, 2.1]) for (const s of [-1, 1]) part(0.08, 0.7, 0.08, steel, s * 0.57, 0.5, z); eyes(0.6, 0.9, [-0.6, 2.1]);
  } else if (kind === 'windows') {
    const glass = mat(0x9fd0dc, { transparent: true, opacity: 0.6 }); part(1, 0.14, 4.2, dark, 0, 0.07, 0);
    for (const x of [-0.34, 0, 0.34]) { part(0.03, 1.3, 3.8, glass, x, 0.85, 0); for (const y of [0.2, 0.85, 1.52]) part(0.09, 0.09, 4, wood, x, y, 0); for (const z of [-1, 0, 1]) part(0.09, 1.35, 0.09, wood, x, 0.85, z); part(0.1, 1.4, 0.14, red, x, 0.85, -1.95); part(0.1, 1.4, 0.14, blue, x, 0.85, 1.95); }
    for (const z of [-1.9, 1.9]) part(1, 0.12, 0.12, pale, 0, 1.3, z); eyes(0.5, 1.3, [-1.9, 1.9]);
  } else if (kind === 'girder') {
    for (const y of [0.1, 0.74]) part(0.6, 0.12, 6, steel, 0, y, 0); part(0.14, 0.55, 6, steel, 0, 0.42, 0);
    part(0.62, 0.78, 0.3, red, 0, 0.42, -2.9); part(0.62, 0.78, 0.3, blue, 0, 0.42, 2.9); eyes(0.34, 0.8, [-2.6, -1.2, 1.2, 2.6]);
  } else if (kind === 'pump') {
    part(1.1, 0.16, 3.1, dark, 0, 0.08, 0.65); part(0.9, 0.85, 0.8, red, 0, 0.6, -0.5); part(0.4, 0.15, 0.4, dark, 0, 1.1, -0.5);
    const tank = cyl(0.45, 0.45, 1.1, mat(0xe0a526), 16); tank.rotation.x = Math.PI / 2; put(g, tank, 0, 0.62, 0.75);
    const reel = cyl(0.4, 0.4, 0.55, dark, 16); reel.rotation.z = Math.PI / 2; put(g, reel, 0, 0.62, 1.85); for (const s of [-1, 1]) part(0.08, 0.85, 0.9, blue, s * 0.34, 0.55, 1.85);
    eyes(0.55, 0.9, [-0.5, 0.9, 1.9]);
  } else if (kind === 'beam') {
    for (const y of [0.13, 0.77]) part(0.7, 0.14, 9.6, red, 0, y, 1.5); part(0.16, 0.6, 9.6, red, 0, 0.45, 1.5); for (const z of [-1.4, 0.8, 3.4, 5.8]) part(0.6, 0.6, 0.1, dark, 0, 0.45, z);
    // The winch sits on one end.
    part(0.9, 0.12, 1.5, dark, 0, 0.9, -2.75); const drum = cyl(0.42, 0.42, 0.62, mat(0xe0a526), 16); drum.rotation.z = Math.PI / 2; put(g, drum, 0, 1.25, -2.6); for (const s of [-1, 1]) part(0.1, 0.75, 1.2, steel, s * 0.4, 1.25, -2.75); part(0.7, 0.55, 0.45, mat(0x3c7a86), 0, 1.2, -3.3);
    eyes(0.45, 1.5, [-3.2]); eyes(0.38, 0.72, [-1.4, 0.8, 3.4, 5.8]);
  }
  fuse(g); return cast(g);
}

export class YardView {
  constructor(land, scene) {
    const g = put(land, new THREE.Group(), RIG_YARD.x, RIG_YARD.y, RIG_YARD.z), dark = mat(C.dark), yellow = mat(0xe8a81f), cream = mat(C.cream), wood = mat(C.wood), tire = mat(0x33373b);
    put(g, box(32, 0.08, 15, mat(0xa8946f)), 0, 0.03, -0.5); for (const s of [-1, 1]) { put(g, box(32, 0.04, 0.16, cream), 0, 0.08, s * 7.4 - 0.5); put(g, box(0.16, 0.04, 15, cream), s * 15.9, 0.08, -0.5); }
    // A board with straps to choose from.
    for (const s of [-1, 1]) put(g, box(0.14, 2, 0.14, wood), 11.5 + s, 1, 6.2); put(g, box(2.4, 0.9, 0.08, wood), 11.5, 1.6, 6.2); for (let i = 0; i < 6; i++) put(g, box(0.09, 0.5 + i * 0.07, 0.1, mat(0xf2a22e)), 10.6 + i * 0.36, 1.6, 6.28);
    for (const { x, z } of CRANES) {
      const t = put(g, new THREE.Group(), x - RIG_YARD.x, 0, z - RIG_YARD.z);
      put(t, box(2.6, 0.7, 7, yellow), 0, 1.15, -0.6); put(t, box(2.5, 1.6, 1.7, yellow), 0, 2.1, -3.3); put(t, box(2.3, 0.7, 0.1, mat(0x24404d)), 0, 2.4, -4.17);
      for (const s of [-1, 1]) { for (const w of [-3.1, -0.9, 0.9, 2.2]) { const c = cyl(0.55, 0.55, 0.42, tire, 12); c.rotation.z = Math.PI / 2; put(t, c, s * 1.15, 0.55, w); } for (const w of [-1.9, 2.8]) { put(t, box(1.4, 0.2, 0.3, dark), s * 1.9, 0.75, w); put(t, box(0.2, 0.7, 0.2, dark), s * 2.5, 0.4, w); put(t, box(0.7, 0.1, 0.7, dark), s * 2.5, 0.1, w); } }
    }
    cast(g);
    // What moves: the turning top with its cab, a boom that reaches as far as it has to, the wire and the hook.
    this.g = new THREE.Group(); scene.add(this.g); const steel = mat(0x565e64);
    this.cranes = CRANES.map((p, k) => {
      const paint = mat(k ? BLUE : RED);
      const top = put(this.g, new THREE.Group(), p.x, p.y, p.z + 0.4);
      put(top, cyl(1, 1.1, 0.4, dark, 14), 0, 1.7, 0); put(top, box(1.7, 1, 2.2, yellow), 0, 2.4, 0.9); put(top, box(0.9, 1.3, 1.2, cream), -1.25, 2.4, -0.2); put(top, box(0.92, 0.6, 1.1, mat(0x24404d)), -1.25, 2.7, -0.28); put(top, box(1.5, 0.8, 0.6, dark), 0, 2.3, 2.1); put(top, box(1.74, 0.3, 2.24, paint), 0, 3.05, 0.9); fuse(cast(top));
      const boom = cast(box(0.55, 0.55, 1, yellow)), inner = cast(box(0.36, 0.36, 1, paint)), wire = cyl(0.035, 0.035, 1, steel, 5), hook = new THREE.Group();
      put(hook, cyl(0.2, 0.2, 0.34, paint, 8), 0, 0.42, 0); put(hook, new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.045, 6, 12, 4.6), dark), 0, 0.14, 0); cast(hook);
      this.g.add(boom, inner, wire, hook); return { p, top, boom, inner, wire, hook, at: new THREE.Vector3(p.x, p.y + 6, p.z + 5) };
    });
    const m = (this.man = person(0xe8782a)); put(m, new THREE.Mesh(new THREE.SphereGeometry(0.23, 8, 5, 0, 7, 0, 1.6), cream), 0, 1.7, 0);
    this.arm = put(m, new THREE.Group(), 0.33, 1.38, 0); put(this.arm, box(0.14, 0.62, 0.16, mat(0xe8782a)), 0, -0.3, 0); m.position.set(RIG_YARD.x + 1, RIG_YARD.y, RIG_YARD.z - 10.5); m.rotation.y = Math.PI; fuse(m, [this.arm]); this.g.add(cast(m));
  }
  update(game, dt) {
    const f = game.current?.kind === 'yard' ? game.field : null, a = new THREE.Vector3(), b = new THREE.Vector3(), foot = new THREE.Vector3();
    const span = (m, from, to, up) => { const d = from.distanceTo(to); m.position.copy(from).lerp(to, 0.5); if (up) { m.quaternion.setFromUnitVectors(UP, to.clone().sub(from).normalize()); m.scale.y = d; } else { m.up.set(0, 1, 0); m.lookAt(to); m.scale.z = d; } };
    this.cranes.forEach((c, k) => {
      const h = f?.hooks[k]; if (h) c.at.set(h.x, h.y, h.z);
      const turn = Math.atan2(c.p.x - c.at.x, c.p.z + 0.4 - c.at.z); c.top.rotation.y = turn;
      foot.set(c.p.x - Math.sin(turn) * 0.2, c.p.y + 2.6, c.p.z + 0.4 - Math.cos(turn) * 0.2); a.set(c.at.x, c.p.y + 9.5, c.at.z); b.copy(foot).lerp(a, 0.62);
      span(c.boom, foot, b); span(c.inner, b, a); span(c.wire, b.copy(c.at).setY(c.at.y + 0.5), a, true); c.hook.position.copy(c.at); c.hook.rotation.y = turn;
    });
    const want = f?.phase === 'up' ? 3 : f?.phase === 'down' ? 1.2 : 0, sway = want ? Math.sin(game.time * 6) * 0.15 : 0; this.arm.rotation.x += (want + sway - this.arm.rotation.x) * Math.min(1, dt * 5);
  }
}
