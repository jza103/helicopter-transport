// Draws the Bison, its two hooks and long loads, the rebuilt village and the mountain refuge.
import * as THREE from '../vendor/three.min.js';
import { AIRCRAFT } from './aircraft.js';
import { C, mat, box, cyl, put, cast, person, pile, beam, gables } from './parts.js';
import { REFUGE } from './arctic.js';
import { STANDS } from './city.js';
import { CROSSING, PLOTS, JUNGLE } from './jungle.js';
import { HIKERS } from './heavyjobs.js';
import { landHeight } from './world.js';

/** The Bison, in meters. `sign` puts its name on a surface. */
export function bison(sign) {
  const { look: { body, blades }, rotors: { apart, radius: R } } = AIRCRAFT.tandem;
  const g = new THREE.Group(), paint = mat(body), deep = mat(0x3b4970), cream = mat(C.cream), dark = mat(C.dark), glass = mat(0x24404d, { emissive: 0x182c36 });
  const hull = put(g, box(2.7, 2.3, 10.6, paint), 0, 2, -0.3), roof = put(g, box(2.1, 0.5, 10.4, paint), 0, 3.35, -0.3);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 9), paint); nose.scale.set(1.34, 1.2, 1.7); put(g, nose, 0, 1.98, -5.6);
  const eyes = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 9), glass); eyes.scale.set(1.24, 0.85, 1.5); put(g, eyes, 0, 2.5, -5.95);
  const front = put(g, box(1.5, 1, 2.6, paint), 0, 3.75, -5.4), band = put(g, box(2.74, 0.28, 10.62, cream), 0, 2.15, -0.3);
  // The tall rear pylon with an engine on each side.
  const fin = put(g, box(1.1, 2.6, 3, paint), 0, 4.4, 5.3); fin.rotation.x = -0.12; put(g, box(1.7, 1, 3.6, paint), 0, 3.5, 4.4);
  for (const s of [-1, 1]) {
    const e = cyl(0.5, 0.42, 2.6, dark, 10); e.rotation.x = Math.PI / 2; put(g, e, s * 1.35, 3.75, 4.8);
    put(g, box(0.6, 0.8, 8.4, deep), s * 1.5, 1.15, 0.1); // fuel along both sides
    for (const [z, w] of [[-3.6, 0.42], [5.2, 0.42]]) { const wheel = cyl(0.42, 0.42, w, dark, 12); wheel.rotation.z = Math.PI / 2; put(g, wheel, s * 1.45, 0.42, z); put(g, box(0.18, 0.7, 0.18, dark), s * 1.35, 0.9, z); }
    for (let i = 0; i < 4; i++) { const w = cyl(0.26, 0.26, 0.04, glass, 10); w.rotation.z = Math.PI / 2; put(g, w, s * 1.36, 2.62, -3 + i * 1.9); }
    put(g, sign(3.4, 0.85), s * 0.57, 4.5, 5.2).rotation.y = s * Math.PI / 2;
  }
  // The ramp folds down from the tail; its hinge is at the floor.
  const ramp = new THREE.Group(); put(g, ramp, 0, 0.95, 5); put(ramp, box(2.3, 0.14, 2.6, dark), 0, 0, 1.3); g.userData.ramp = ramp;
  put(g, box(2.3, 2, 0.1, mat(0x1b2026)), 0, 2, 5.02);
  const rotor = (y, z, turn) => {
    const hub = new THREE.Group(); put(g, hub, 0, y, z); put(g, cyl(0.16, 0.2, 0.8, dark, 8), 0, y - 0.35, z);
    for (let i = 0; i < blades; i++) { const arm = new THREE.Group(); arm.rotation.y = turn + i * Math.PI * 2 / blades; put(arm, box(0.42, 0.06, R, dark), 0, 0, R / 2); put(arm, box(0.44, 0.07, 0.7, cream), 0, 0, R - 0.5); hub.add(arm); }
    return hub;
  };
  const ahead = rotor(4.7, -apart, 0), aft = rotor(6.1, apart, Math.PI / blades);
  cast(g);
  for (const hub of [ahead, aft]) { const blur = new THREE.Mesh(new THREE.CircleGeometry(R, 40), new THREE.MeshBasicMaterial({ color: C.dark, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false })); blur.rotation.x = -Math.PI / 2; put(g, blur, 0, hub.position.y + 0.03, hub.position.z); }
  // From the pilot's seat: window frames and a dash instead of the nose.
  const cabin = new THREE.Group(); g.add(cabin);
  for (const s of [-1, 1]) { beam(cabin, [s * 0.8, 1.9, -7.2], [s * 1.05, 3.4, -6.1], 0.07, dark); beam(cabin, [s * 1.2, 1.8, -5], [s * 1.05, 3.4, -5], 0.07, dark); beam(cabin, [s * 1.05, 3.4, -6.1], [s * 1.05, 3.4, -5], 0.07, dark); }
  beam(cabin, [-1.05, 3.4, -6.1], [1.05, 3.4, -6.1], 0.07, dark); beam(cabin, [0, 1.9, -7.3], [0, 3.4, -6.1], 0.05, dark); put(cabin, box(1.8, 0.35, 0.35, dark), 0, 1.75, -7).rotation.x = -0.35;
  cabin.visible = false;
  const tail = new THREE.Group();
  return { g, rotor: ahead, aft, tail, band, cabin, eye: [0.45, 2.75, -5.6], shell: [hull, roof, nose, eyes, front, band] };
}

const COATS = { 'blue house': 0x3f7fa6, 'yellow house': 0xe2b04a };
/** A bridge section or a whole house. It lies along z. */
export function longLoad(c) {
  const g = new THREE.Group(), dark = mat(C.dark), L = c.long;
  if (c.kind === 'span') {
    const steel = mat(0xb5493a), deck = mat(C.wood); put(g, box(4, 0.3, L, deck), 0, 0.3, 0);
    for (const s of [-1, 1]) { put(g, box(0.22, 0.3, L, steel), s * 2, 0.3, 0); put(g, box(0.18, 0.22, L - 2, steel), s * 2, 1.9, 0); const n = 8; for (let i = 0; i < n; i++) { const a = -L / 2 + 1 + i * (L - 2) / n, b = a + (L - 2) / n; beam(g, i % 2 ? [s * 2, 1.9, a] : [s * 2, 0.35, a], i % 2 ? [s * 2, 0.35, b] : [s * 2, 1.9, b], 0.14, steel); } }
    return cast(g);
  }
  if (c.kind === 'plane') return plane();
  if (c.kind === 'wreck') return wreck();
  const wall = mat(COATS[c.name]), white = mat(C.cream), glass = mat(0x24404d);
  put(g, box(7, 0.4, L, dark), 0, 0.2, 0); put(g, box(6.4, 2.9, L - 1, wall), 0, 1.8, 0); g.add(gables([[0, 3.2, 0, 7.4, 2.1, L]], 0x7a4d3a));
  for (const s of [-1, 1]) for (const z of [-2.4, 2.4]) { put(g, box(0.1, 1.3, 1.5, white), s * 3.22, 2, z); put(g, box(0.12, 1, 1.2, glass), s * 3.24, 2, z); }
  put(g, box(1.2, 2.1, 0.12, white), 0.9, 1.45, L / 2 - 0.46); put(g, box(1.6, 1.1, 0.12, glass), -1.4, 2, L / 2 - 0.46);
  for (const z of [-L * 0.36, L * 0.36]) put(g, box(6.5, 0.1, 0.16, mat(0xe8782a)), 0, 3.3, z); // straps
  return cast(g);
}

/** A flying boat for the mail, 13 m long with wings of 19 m. */
function plane() {
  const g = new THREE.Group(), white = mat(0xf1ece2), red = mat(C.red), dark = mat(C.dark), glass = mat(0x24404d);
  put(g, box(1.9, 1.7, 8, white), 0, 1.3, -0.8); const nose = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), white); nose.scale.set(0.95, 0.85, 1.7); put(g, nose, 0, 1.3, -4.8);
  put(g, box(1.7, 0.5, 6.5, red), 0, 0.35, -1.4); put(g, box(1.5, 0.7, 1.4, glass), 0, 2.2, -3.7);
  const tail = put(g, box(1.1, 1.1, 4.4, white), 0, 1.75, 4.8); tail.rotation.x = 0.1; put(g, box(0.2, 2.6, 1.5, red), 0, 3.2, 6.3); put(g, box(6, 0.16, 1.2, white), 0, 2.4, 6.3);
  put(g, box(19, 0.24, 2, white), 0, 2.95, -1.4); put(g, box(19.1, 0.26, 0.4, red), 0, 2.95, -0.5);
  for (const s of [-1, 1]) { const e = cyl(0.5, 0.42, 2, dark, 10); e.rotation.x = Math.PI / 2; put(g, e, s * 2.9, 3, -2.2); put(g, box(0.16, 2.3, 0.12, dark), s * 2.9, 3, -3.3).rotation.z = 0.6 * s; put(g, box(0.5, 0.5, 2, red), s * 7.6, 1.5, -1.4); put(g, box(0.12, 1.4, 0.4, dark), s * 7.6, 2.2, -1.4); beam(g, [s * 0.9, 1.4, -1.4], [s * 4.6, 2.9, -1.4], 0.12, dark); }
  return cast(g);
}
/** A small helicopter that will not fly by itself for a while: bent blades, half a tail. */
function wreck() {
  const g = new THREE.Group(), skin = mat(0xe8782a), glass = mat(0x24404d), dark = mat(C.dark);
  const hull = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), skin); hull.scale.set(1.05, 1, 1.9); put(g, hull, 0, 1.35, -0.8); const eye = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), glass); eye.scale.set(0.95, 0.85, 1.1); put(g, eye, 0, 1.5, -1.8);
  const boom = cyl(0.16, 0.36, 3.6, skin, 8); boom.rotation.x = Math.PI / 2 + 0.22; put(g, boom, 0, 1.4, 2.6); put(g, box(0.8, 0.5, 1.4, dark), 0, 2.3, -0.3); put(g, cyl(0.1, 0.1, 0.5, dark, 6), 0, 2.6, -0.3);
  for (const [a, tip, l] of [[0.5, 0.35, 3], [2.7, 0.6, 1.8], [4.5, 0.2, 3.4]]) { const arm = put(g, new THREE.Group(), 0, 2.75, -0.3); arm.rotation.set(tip, a, 0, 'YXZ'); put(arm, box(0.24, 0.05, l, dark), 0, 0, l / 2); }
  const skid = cyl(0.06, 0.06, 3.4, dark, 6); skid.rotation.x = Math.PI / 2; put(g, skid, 0.95, 0.1, -0.7); const bent = skid.clone(); bent.rotation.z = 0.25; put(g, bent, -0.95, 0.2, -0.7);
  for (const s of [-1, 1]) for (const z of [-1.7, 0.2]) { const leg = cyl(0.05, 0.05, 0.9, dark, 6); leg.rotation.z = s * 0.4; put(g, leg, s * 0.78, 0.5, z); }
  return cast(g);
}

/** The stands on the apron, and the two aircraft once they are home. */
export class LostView {
  constructor(g) {
    const list = [];
    for (const p of STANDS) { list.push([p.x, p.y, p.z, 13, 0.1, 13, 0x8f918e]); const m = put(g, box(1, 0.05, 10, mat(0xf2c230)), p.x, p.y + 0.13, p.z); m.rotation.y = p.yaw; }
    g.add(pile(list)); this.built = put(g, new THREE.Group());
    [plane, wreck].forEach((make, i) => { const p = STANDS[i]; put(this.built, make(), p.x, p.y, p.z).rotation.y = p.yaw; });
  }
  update(game) { this.built.visible = game.did('recover') && game.current?.kind !== 'recover'; }
}

/** The two hooks under the belly and a line to each. Hidden for everyone but the Bison. */
export class TwinHooks {
  constructor(scene, hook, rope) { this.hooks = [hook.clone(), hook.clone()]; this.ropes = [rope(), rope()]; scene.add(...this.hooks); }
  update(game, draw) {
    const h = game.heli, c = game.carry, job = game.current?.spots && game.cargo.some(o => o.long), show = game.rig === 'hook' && !!AIRCRAFT[h.craft].hooks && (!c || !!c.long) && !!job;
    [-1, 1].forEach((s, i) => {
      const hook = this.hooks[i], rope = this.ropes[i]; hook.visible = show; rope.visible = show; if (!show) return;
      const yaw = c ? c.yaw + (Math.cos(c.yaw - h.yaw) < 0 ? Math.PI : 0) : h.yaw, out = s * (c ? c.long * 0.36 : 3.2), low = c ? c.y + c.tall - (c.kind === 'house' ? 1.9 : 0.2) : game.hook.y;
      hook.position.set((c ?? game.hook).x + Math.sin(yaw) * out, low, (c ?? game.hook).z + Math.cos(yaw) * out);
      const top = s * 3.2 * Math.cos(h.pitch); draw(rope, { x: h.x + Math.sin(h.yaw) * top, y: h.y + 0.6 - s * 3.2 * Math.sin(h.pitch), z: h.z + Math.cos(h.yaw) * top }, hook.position, game.line + 0.5);
    });
    return show;
  }
}

/** The broken crossing, the plots for the new houses, and what stands there afterwards. */
export class HomesView {
  constructor(g) {
    const list = [], { y } = CROSSING;
    for (const s of JUNGLE.solids.filter(s => s.kind === 'stub')) {
      const side = Math.sign(s.x - CROSSING.x), edge = s.x - side * s.w / 2; list.push([s.x, y - 0.5, s.z, s.w, 0.5, s.d, C.wood]);
      for (const e of [-1, 1]) list.push([s.x, y, s.z + e * 2.4, s.w, 0.25, 0.2, 0xb5493a]);
      for (const k of [1.2, 11]) list.push([edge + side * k, landHeight(edge + side * k, s.z) - 2, s.z, 2, y - 0.5 - landHeight(edge + side * k, s.z) + 2, 4, 0x8f8a80]);
    }
    for (const p of PLOTS) { list.push([p.x, p.y, p.z, 11, 0.1, 11, 0xb39a6d]); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const c = Math.cos(p.yaw), s = Math.sin(p.yaw), u = a * 3.7, v = b * 4.7; list.push([p.x + u * c + v * s, p.y, p.z - u * s + v * c, 0.18, 1.1, 0.18, C.red]); } }
    g.add(pile(list));
    // Arrows of paint show which way the ends of a load go.
    this.lines = PLOTS.map(p => { const m = put(g, box(1, 0.05, 9, mat(C.cream)), p.x, p.y + 0.12, p.z); m.rotation.y = p.yaw; return m; });
    this.built = put(g, new THREE.Group());
    [[CROSSING, { kind: 'span', long: 19, name: '' }], [PLOTS[0], { kind: 'house', long: 9, name: 'blue house' }], [PLOTS[1], { kind: 'house', long: 9, name: 'yellow house' }]].forEach(([p, c]) => { put(this.built, longLoad(c), p.x, p.y, p.z).rotation.y = p.yaw; });
  }
  update(game) { this.built.visible = game.current?.kind === 'housecall' || (game.did('homes') && game.current?.kind !== 'homes'); }
}

/** The ledge and hut on the crest, twelve hikers in a line, and their snowcat. */
export class RefugeView {
  constructor(g) {
    const { x, y, z, w, d } = REFUGE, foot = Math.min(...[-w / 2, 0, w / 2].map(o => landHeight(x + o, z))) - 5, stone = 0x85878c, list = [[x, foot, z, w, y - foot, d, stone], [x, y - 0.5, z, w + 0.3, 0.45, d + 0.3, 0x9ea1a6]];
    const h = { x: x - 17.5, w: 9, d: 7 }; list.push([h.x, foot, z, h.w, y - foot, h.d, stone], [h.x, y, z, 8, 2.6, 6, 0xb5493a], [h.x + 4.02, y, z, 0.1, 2, 1.1, C.dark]);
    for (const e of [-1, 1]) for (const k of [-2, 2]) list.push([h.x + k, y + 0.9, z + e * 3.02, 1.2, 1, 0.1, 0xffdf9e]);
    // Two red posts mark where the ramp goes.
    for (const s of [-1, 1]) list.push([x + s * 2.6, y, z + d / 2 - 0.2, 0.14, 1.1, 0.14, C.red], [x + s * 2.6, y, z - d / 2 + 0.2, 0.14, 1.1, 0.14, C.red]);
    g.add(pile(list), gables([[h.x, y + 2.6, z, 9, 1.9, 7]], 0xe6eef5));
    this.people = Array.from({ length: HIKERS }, (_, i) => put(g, cast(person([0xe8782a, 0x2f7e94, 0xd9412b, 0xf2c230, 0x7a4f9a][i % 5]))));
    const cat = (this.cat = put(g, new THREE.Group())), red = mat(C.red), dark = mat(C.dark); put(cat, box(1.5, 0.9, 3, red), 0, 1, 0); put(cat, box(1.4, 0.8, 1.3, mat(0x24404d)), 0, 1.8, -0.4); put(cat, box(1.5, 0.1, 1.5, red), 0, 2.25, -0.4);
    for (const s of [-1, 1]) put(cat, box(0.5, 0.65, 3.4, dark), s * 0.85, 0.4, 0); cast(cat);
  }
  update(game) {
    const f = game.current?.kind === 'ramp' ? game.field : null, up = f?.phase === 'up', { x, y, z } = REFUGE, h = game.heli, side = h.z > z ? 1 : -1;
    // The line moves up as each one boards. The next in line stands on the ramp.
    this.people.forEach((p, i) => { const n = i - (f?.aboard ?? 0); p.visible = up && n >= 0; if (!p.visible) return; const step = f.on && n === 0 ? Math.min(1, f.next / 0.9) : 0; p.position.set(x + (n * 0.75 + 2) * (1 - step), y + 0.4 * step, z + side * 2.4 * step + (n % 2 - 0.5) * 0.5); p.rotation.y = Math.PI / 2; });
    this.cat.visible = up; if (up) { const k = f.cat, a = Math.min(1, k * 2), b = Math.max(0, k * 2 - 1); this.cat.position.set(x - 7 * (1 - a), y + 0.6 * b, z + side * 4 * b); this.cat.rotation.y = -Math.PI / 2 + (side > 0 ? -1 : 1) * Math.PI / 2 * Math.min(1, b * 2); }
  }
}
