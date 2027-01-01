// Draws the light city jobs: pads and nurses on the hospital roofs, the burning warehouse and the speedboat.
import * as THREE from '../vendor/three.min.js';
import { C, mat, box, cyl, put, cast, person, pile, Puffs } from './parts.js';
import { ROOFS, BLAZE } from './city.js';
import { WATER } from './world.js';
import { SIDES, filmed } from './cityjobs.js';

const rnd = n => (Math.random() - 0.5) * n;
const flat = n => ({ polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -n });
/** A white landing circle with a red cross. */
function cross() {
  const g = new THREE.Group(), disc = (r, m, y) => { const d = new THREE.Mesh(new THREE.CircleGeometry(r, 36), m); d.rotation.x = -Math.PI / 2; d.receiveShadow = true; put(g, d, 0, y, 0); };
  disc(8, mat(C.red, flat(2)), 0.06); disc(7.4, mat(0xf7f4ee, flat(3)), 0.08);
  for (const [w, d] of [[8, 2.4], [2.4, 8]]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat(C.red, flat(4))); b.rotation.x = -Math.PI / 2; put(g, b, 0, 0.1, 0); }
  return g;
}
function speedboat() {
  const g = new THREE.Group(), white = mat(0xf7f4ee), red = mat(C.red);
  put(g, box(2.3, 0.9, 5.4, white), 0, 0.3, 0.8); put(g, box(1.7, 0.75, 1.8, white), 0, 0.42, -2.6); put(g, box(0.9, 0.6, 1.2, white), 0, 0.5, -3.9); put(g, box(2.36, 0.22, 5.4, red), 0, 0.42, 0.8);
  put(g, box(1.7, 0.6, 0.12, mat(0x24404d)), 0, 1.05, -0.9); put(g, box(0.6, 0.9, 0.5, mat(C.dark)), 0, 0.7, 3.6); put(g, person(0x2a2f36), 0.4, 0.3, 0.6); put(g, person(0x7a2430), -0.5, 0.3, 1);
  return cast(g);
}

export class CityJobsView {
  constructor(g) {
    this.group = g; const list = [];
    this.nurses = ROOFS.map(r => {
      put(g, cross(), r.x, r.y, r.z);
      // The stair house, with a lit door and a sign.
      list.push([r.x + 17, r.y, r.z - 15, 7, 3.6, 6, C.cream], [r.x + 17, r.y + 3.6, r.z - 15, 7.6, 0.3, 6.6, 0x8b8a86], [r.x + 13.4, r.y, r.z - 15, 0.2, 2.3, 1.6, 0x24404d]);
      for (const [h, d] of [[1.5, 0.5], [0.5, 1.5]]) list.push([r.x + 13.35, r.y + 2.9 - h / 2, r.z - 13, 0.2, h, d, C.red]);
      const n = put(g, new THREE.Group(), r.x, r.y, r.z); put(n, person(0xf4f1ea), 0, 0, 0); put(n, person(0x5fa3ad), 0.3, 0, 1.2); put(n, box(0.7, 0.5, 0.5, mat(C.red)), -0.7, 0.9, 0.6); return cast(n);
    });
    g.add(pile(list));
    this.boat = put(g, speedboat());
    this.wake = new Puffs(g, 150, 0xffffff, 2.4, 0.6, true); this.smoke = new Puffs(g, 160, 0x4b4a50, 13, 0.4, true);
    const cone = new THREE.ConeGeometry(1, 1, 6); cone.translate(0, 0.5, 0);
    this.flames = Array.from({ length: 9 }, (_, i) => { const m = new THREE.Mesh(cone, new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffa53a : 0xf2622a })); put(g, m, BLAZE.x - 7 + (i % 3) * 7, BLAZE.y - 0.6, BLAZE.z - 18 + Math.floor(i / 3) * 14 + (i % 2) * 5); return m; });
    // Fire engines beside the shed, and a barrier of hoses.
    this.crews = new THREE.Group(); const cars = [];
    for (const z of [-92, -70, -48]) cars.push([BLAZE.x + 21, 4.5, z, 2.5, 2.4, 7, C.red], [BLAZE.x + 21, 6.9, z + 1, 0.9, 0.3, 5, 0xd5d9d8], [BLAZE.x + 21, 5.4, z - 3.55, 2.2, 1, 0.1, 0x24404d]);
    this.crews.add(pile(cars)); for (const z of [-96, -82, -58, -44]) put(this.crews, cast(person(0xf2c230)), BLAZE.x + 17.5, 4, z).rotation.y = 1.57; g.add(this.crews);
    this.jets = new Puffs(g, 120, 0xdff1f5, 0.8, 0.8);
  }

  /** A ring around the burning warehouse with a piece for each side, green once that side is on film. */
  ring(game) {
    if (!this.sides) {
      const pos = [], idx = [], n = 5; for (let i = 0; i < SIDES; i++) for (let k = 0; k <= n; k++) { const a = (i + 0.05 + 0.9 * k / n) * 2 * Math.PI / SIDES, at = pos.length / 3; for (const r of [40, 45]) pos.push(Math.sin(a) * r, 0, Math.cos(a) * r); if (k < n) idx.push(at, at + 1, at + 2, at + 1, at + 3, at + 2); }
      const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3)); q.setIndex(idx);
      this.sides = put(this.group, new THREE.Mesh(q, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false })), BLAZE.x, BLAZE.y + 9, BLAZE.z);
    }
    const w = filmed(game); this.sides.visible = !!w; if (!w) return;
    const key = w.sides.map(s => +(s >= 1)).join(''); if (key === this.sideKey) return; this.sideKey = key;
    const c = this.sides.geometry.attributes.color, per = c.count / SIDES, paint = new THREE.Color(); w.sides.forEach((s, i) => { paint.set(s >= 1 ? 0x35c45f : 0xfff6e6); for (let k = 0; k < per; k++) c.setXYZ(i * per + k, paint.r, paint.g, paint.b); }); c.needsUpdate = true;
  }

  /** Whoever is in the dark sea: the sailor in an orange vest, and seals that only look like one from far away. */
  sea(game, f) {
    this.sailor ??= (() => { const g = new THREE.Group(), vest = mat(0xff7a1f, { emissive: 0x3a1600 }), skin = mat(0xd9a679); put(g, box(0.7, 0.5, 0.45, vest), 0, 0.1, 0); put(g, box(0.34, 0.36, 0.34, skin), 0, 0.55, 0); const arm = put(g, new THREE.Group(), 0.4, 0.25, 0); put(arm, box(0.16, 0.85, 0.16, vest), 0, 0.4, 0); g.userData.arm = arm; return put(this.group, g); })();
    this.seals ??= [0, 1, 2].map(() => { const g = new THREE.Group(), fur = mat(0x4a4f55); put(g, box(0.55, 0.35, 1.5, fur), 0, 0, 0.3); put(g, box(0.36, 0.4, 0.42, fur), 0, 0.25, -0.6); return put(this.group, g); });
    const t = game.time, float = (o, p, i = 0) => { o.visible = !!p; if (p) { o.position.set(p.x, WATER + 0.15 + 0.12 * Math.sin(t * 1.7 + i), p.z); o.rotation.set(0.1 * Math.sin(t * 1.3 + i), p.dir + Math.PI, 0); } };
    float(this.sailor, f && f.phase !== 'home' && f.sailor); this.sailor.userData.arm.rotation.z = -0.5 + 0.6 * Math.sin(t * 5);
    const seals = f ? f.hot.filter(o => o.kind === 'seal') : []; this.seals.forEach((o, i) => float(o, seals[i], i + 1));
  }

  update(game, dt) {
    this.ring(game);
    this.sea(game, game.current?.kind === 'overboard' ? game.field : null);
    const t = game.time, kind = game.current?.kind, f = game.field, film = kind === 'news' ? f : null, organs = kind === 'courier' ? f : kind === 'overboard' && f.phase === 'home' ? { stop: 1, held: f.held } : kind === 'bends' && f.phase === 'home' ? { stop: 2, held: f.held } : null;
    this.nurses.forEach((n, i) => {
      n.visible = !!organs && organs.stop === i; if (!n.visible) return;
      // They wait by the door and come over once the rotor is quiet.
      const k = Math.min(1, organs.held / 1.6), r = ROOFS[i]; n.position.set(r.x + 12.2 - 7.4 * k, r.y, r.z - 12 + 11 * k); n.rotation.y = -0.9;
    });
    this.flames.forEach((m, i) => { m.visible = !!film; m.scale.set(2.6 + Math.sin(t * 9 + i) * 0.5, 6 + 2.6 * Math.sin(t * 7 + i * 2), 2.6 + Math.cos(t * 8 + i) * 0.5); });
    this.crews.visible = !!film; this.boat.visible = !!film;
    if (film && dt) {
      if (Math.random() < dt * 24) this.smoke.add({ life: 5 + Math.random() * 3, x: BLAZE.x + rnd(16), y: BLAZE.y + 7, z: BLAZE.z + rnd(40), vx: rnd(2), vy: 7 + Math.random() * 3, vz: rnd(2) });
      for (const z of [-92, -48]) if (Math.random() < dt * 50) this.jets.add({ life: 1.5, x: BLAZE.x + 20, y: 7, z, vx: -9 + rnd(1.5), vy: 14 + rnd(2), vz: rnd(2) });
      const b = film.boat, s = Math.sin(b.yaw), c = Math.cos(b.yaw);
      for (let i = 0; i < 2; i++) if (Math.random() < dt * 60) this.wake.add({ life: 2.2, x: b.x + s * 4 + rnd(1.5), y: WATER + 0.3, z: b.z + c * 4 + rnd(1.5), vx: rnd(2.4), vy: 0.5, vz: rnd(2.4) });
    }
    if (film) { const b = film.boat; this.boat.position.set(b.x, WATER + 0.35 + 0.2 * Math.sin(t * 5), b.z); this.boat.rotation.set(0.07 + 0.03 * Math.sin(t * 6), b.yaw, 0, 'YXZ'); }
    this.smoke.update(dt, 0.4, game.wind); this.jets.update(dt, 9.8); this.wake.update(dt, 0.4);
  }
}
