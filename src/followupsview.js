// Draws the follow-up jobs: the burnt hillside with its embers and firefighters, the rope on the lift towers,
// and the yard between the new houses.
import * as THREE from '../vendor/three.min.js';
import { C, mat, box, cyl, put, cast, person, pile, beam, Puffs } from './parts.js';
import { overlay } from './landview.js';
import { BURNT, FRONT } from './terrain.js';
import { LIFT, FOOTINGS, WHEELS, ROPE_FROM } from './arctic.js';
import { GARDEN, TANK, WASHING, anchors, fansWithin, hanging } from './followups.js';
import { hash, landHeight } from './world.js';

const rnd = n => (Math.random() - 0.5) * n;
const glow = (color, more) => new THREE.MeshBasicMaterial({ color, ...more });
const lerp = (a, b, k) => a + (b - a) * k;

/** A flat patch that follows the ground, darker in the middle of the burnt area. */
function scorch(list) {
  const pos = [], idx = [], ink = [];
  for (const [x, z, r] of list) {
    const first = pos.length / 3, n = 14; pos.push(x, landHeight(x, z) + 0.25, z);
    for (const k of [0.5, 1]) for (let i = 0; i < n; i++) { const a = i / n * 6.283, w = r * k * (0.8 + 0.35 * hash(i + x, k * 9 + z)), px = x + Math.cos(a) * w, pz = z + Math.sin(a) * w; pos.push(px, landHeight(px, pz) + 0.25, pz); }
    for (let i = 0; i <= n * 2; i++) ink.push(0.23, 0.19, 0.16, i > n ? 0 : 0.8);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = first + 1 + i, b = first + 1 + j; idx.push(first, b, a, a, b, a + n, b, b + n, a + n); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(ink, 4)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, Object.assign(overlay(0xffffff, 2), { vertexColors: true, transparent: true, depthWrite: false })); m.receiveShadow = true; return m;
}

export class EmbersView {
  constructor(g) {
    this.group = put(g, new THREE.Group());
    this.group.add(scorch([...FRONT.map(p => [p.x, p.z, 17]), ...BURNT.map(p => [p.x, p.z, 24]), [262, -185, 20], [232, -216, 20]]));
    // Charred stumps and fallen trunks, clear of the places to land.
    const list = [], logs = put(this.group, new THREE.Group()), char = mat(0x2b2623);
    for (let i = 0; i < 90; i++) { const p = [...BURNT, ...FRONT][i % 19], x = p.x + (hash(i, 4) - 0.5) * 46, z = p.z + (hash(4, i) - 0.5) * 46; if (BURNT.some(b => Math.hypot(b.x - x, b.z - z) < 10)) continue; const y = landHeight(x, z), high = 0.7 + 2.6 * hash(i, 11) ** 2; if (i % 5) list.push([x, y - 0.2, z, 0.45, high, 0.45, 0x2b2623]); else { const l = cyl(0.2, 0.3, 5, char, 6); l.rotation.set(Math.PI / 2, 0, i); put(logs, l, x, y + 0.35, z); } }
    this.group.add(pile(list));
    this.crew = put(this.group, new THREE.Group()); // hidden while seed goes on the same ash
    this.embers = Array.from({ length: 4 }, () => { const e = put(this.crew, new THREE.Group()); put(e, cyl(1, 1.5, 0.5, mat(0x3a322d), 9), 0, 0.2, 0); e.userData.core = put(e, cyl(0.6, 0.75, 0.2, glow(0xff5a1c), 8), 0, 0.42, 0); return e; });
    const ring = new THREE.RingGeometry(0.96, 1, 48); ring.rotateX(-Math.PI / 2); this.close = put(this.crew, new THREE.Mesh(ring, glow(0xff5a3c, { transparent: true, opacity: 0.85, depthTest: false, side: THREE.DoubleSide })));
    this.people = [0xd9412b, 0xe0a526].map(c => { const p = put(this.crew, cast(person(c))); put(p, new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 5, 0, 7, 0, 1.6), mat(0xf2c230)), 0, 1.72, 0); return p; });
    this.smoke = new Puffs(this.crew, 160, 0xb9b2aa, 5, 0.4, true); this.sparks = new Puffs(this.crew, 90, 0xff9a3c, 0.5, 0.95);
  }
  update(game, dt, waiting) {
    const f = game.current?.kind === 'mopup' ? game.field : null, h = game.heli; this.group.visible = !!f || game.current?.kind === 'seeding'; this.crew.visible = !!f; if (!f) return;
    this.embers.forEach((e, i) => {
      const s = f.spots[i]; e.position.set(s.x, s.y, s.z); e.userData.core.visible = !s.done; e.userData.core.material.color.set(0x5a1c08).lerp(this.hot ??= new THREE.Color(0xff8a2c), s.heat / 100);
      // A thread of smoke gives a careful eye a hint. Fanned embers throw sparks.
      if (!s.done && Math.random() < dt * (0.8 + (s.found ? 3 : 0) + (f.fan === s ? 14 : 0))) this.smoke.add({ life: 3 + rnd(1), x: s.x + rnd(1), y: s.y + 0.6, z: s.z + rnd(1), vx: rnd(0.8), vy: 2.4, vz: rnd(0.8) });
      if (f.fan === s && Math.random() < dt * 40) this.sparks.add({ life: 0.9, x: s.x + rnd(1.4), y: s.y + 0.5, z: s.z + rnd(1.4), vx: (s.x - h.x) * 0.4 + rnd(5), vy: 3 + rnd(3), vz: (s.z - h.z) * 0.4 + rnd(5) });
    });
    this.smoke.update(dt, 0.2, game.wind); this.sparks.update(dt, 3, game.wind);
    // The red ring is where the downwash of this helicopter would reach the embers.
    const s = f.at; this.close.visible = !!s && f.phase === 'land'; if (s) { this.close.position.set(s.x, Math.max(s.y, ...[0, 1, 2, 3].map(i => landHeight(s.x + Math.cos(i * 1.571) * 8, s.z + Math.sin(i * 1.571) * 8))) + 0.6, s.z); this.close.scale.setScalar(fansWithin(game)); }
    const out = f.phase === 'dig' || f.phase === 'back', walk = out ? (f.phase === 'dig' ? Math.min(1, s.dig * 4) : 1 - Math.min(1, f.held / 3)) : 0, base = f.phase === 'board' ? game.home : null;
    this.people.forEach((p, i) => {
      p.visible = out || !!base; if (!p.visible) return;
      const x = base ? base.x + 11 + i * 1.1 : lerp(h.x + 2, s.x + (i ? 1.5 : -1.3), walk), z = base ? base.z + 3 : lerp(h.z + i, s.z + 0.9, walk);
      p.position.set(x, landHeight(x, z), z); p.rotation.y = base ? 1.4 : Math.atan2(x - s.x, z - s.z); p.rotation.x = out && walk === 1 ? -0.25 - 0.25 * Math.abs(Math.sin(game.time * 5 + i)) : 0;
    });
  }
}

const PARTS = 14; // pieces of rope between two towers
export class RopeView {
  constructor(g) {
    this.group = put(g, new THREE.Group()); const list = [];
    this.people = FOOTINGS.map(p => put(this.group, cast(person(0xe8782a))));
    FOOTINGS.forEach((p, i) => { const y = landHeight(p.x, p.z) + 9.1, w = WHEELS[i]; list.push([(p.x + w.x) / 2, y - 0.5, (p.z + w.z) / 2, 1.7, 0.12, 1.7, C.wood], [w.x, y + 0.2, w.z, 0.5, 0.35, 0.5, 0xf2c230]); this.people[i].position.set((p.x + w.x) / 2, y - 0.4, (p.z + w.z) / 2); });
    // The drum that pays the rope out, with a man at the brake.
    const y = landHeight(ROPE_FROM.x, ROPE_FROM.z), drum = cyl(1.1, 1.1, 1.6, mat(0xe0a526), 12); drum.rotation.z = Math.PI / 2; put(this.group, cast(drum), LIFT.from.x + 7, y + 1.3, LIFT.from.z + 1); list.push([LIFT.from.x + 7, y, LIFT.from.z + 1, 2.6, 0.4, 2.6, C.dark]);
    put(this.group, cast(person(0xf2c230)), LIFT.from.x + 9.4, y, LIFT.from.z + 1).rotation.y = 1.2; this.group.add(pile(list));
    this.rope = new THREE.InstancedMesh(new THREE.BoxGeometry(0.13, 0.13, 1), mat(0xe8602a), (WHEELS.length + 1) * PARTS); this.rope.frustumCulled = false; this.group.add(this.rope);
    this.m = new THREE.Matrix4(); this.a = new THREE.Vector3(); this.b = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.ahead = new THREE.Vector3(0, 0, 1); this.size = new THREE.Vector3(1, 1, 1);
    this.powder = new Puffs(this.group, 80, 0xf4f8fb, 2.4, 0.7, true);
  }
  update(game, dt) {
    const f = game.current?.kind === 'haul' ? game.field : null, c = game.cargo[0]; this.group.visible = !!f && !!c; if (!f || !c) return;
    const all = anchors(f), end = { x: c.x, y: c.y + 0.4, z: c.z }; let n = 0;
    const lay = pts => { for (let i = 1; i < pts.length; i++) { this.a.copy(pts[i - 1]); this.b.copy(pts[i]).sub(this.a); this.size.z = this.b.length() || 0.01; this.a.addScaledVector(this.b, 0.5); this.m.compose(this.a, this.q.setFromUnitVectors(this.ahead, this.b.normalize()), this.size); this.rope.setMatrixAt(n++, this.m); } };
    for (let i = 1; i < all.length; i++) lay(hanging({ from: all[i - 1], wheels: [], at: 0 }, all[i], PARTS));
    const loose = hanging(f, end, PARTS).map(p => ({ ...p, y: Math.max(p.y, landHeight(p.x, p.z) + 0.1) })); lay(loose); this.rope.count = n; this.rope.instanceMatrix.needsUpdate = true;
    if (f.drags) for (const p of loose) if (p.y < landHeight(p.x, p.z) + 0.3 && Math.random() < dt * 8) this.powder.add({ life: 1, x: p.x, y: p.y, z: p.z, vx: rnd(3), vy: 2, vz: rnd(3) });
    this.powder.update(dt, 3);
    this.people.forEach((p, i) => { p.rotation.y = Math.atan2(p.position.x - c.x, p.position.z - c.z); p.rotation.x = i === f.at && f.held > 0 ? -0.35 : 0; });
  }
}

/** The water tank and the washing line that make the yard narrow, and the family. */
export class YardView {
  constructor(g) {
    this.group = put(g, new THREE.Group()); const y = landHeight(GARDEN.x, GARDEN.z), list = [], legs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (const [a, b] of legs) list.push([TANK.x + a * 0.95, y, TANK.z + b * 0.95, 0.2, 3.6, 0.2, C.wood]);
    for (const s of [-1, 1]) list.push([WASHING.x + s * 2.9, y, WASHING.z, 0.14, 2.3, 0.14, C.wood]);
    this.group.add(pile(list)); put(this.group, cast(cyl(1.25, 1.25, 2.7, mat(0x2f7e94), 12)), TANK.x, y + 5, TANK.z);
    beam(this.group, [WASHING.x - 2.9, y + 2.2, WASHING.z], [WASHING.x + 2.9, y + 2.2, WASHING.z], 0.05, mat(C.dark));
    this.sheets = [0xf7ecd8, 0xd9412b, 0x6fa3bd, 0xf2c230, 0xf7ecd8].map((c, i) => { const s = new THREE.Group(), cloth = box(0.85, 1.1, 0.05, mat(c)); put(s, cloth, 0, -0.55, 0); return put(this.group, cast(s), WASHING.x - 2.1 + i * 1.05, y + 2.2, WASHING.z); });
    const ring = new THREE.CircleGeometry(4.4, 30); ring.rotateX(-Math.PI / 2); put(this.group, new THREE.Mesh(ring, overlay(0xb39a6d, 3)), GARDEN.x, y + 0.08, GARDEN.z);
    this.mother = put(this.group, person(0xd98c58)); put(this.mother, box(0.42, 0.26, 0.3, mat(0xf7f4ee)), 0, 1.15, -0.28); cast(this.mother);
    this.doctor = put(this.group, person(0xf7f4ee)); put(this.doctor, box(0.4, 0.28, 0.2, mat(C.red)), 0.4, 0.7, 0); cast(this.doctor); this.y = y;
  }
  update(game) {
    const f = game.current?.kind === 'housecall' ? game.field : null, t = game.time; this.group.visible = !!f || game.did('doctor'); if (!this.group.visible) return;
    const blow = f?.wash ?? 0; this.sheets.forEach((s, i) => { s.rotation.x = -(0.1 + 1.2 * blow) * (0.75 + 0.25 * Math.sin(t * (3 + 9 * blow) + i * 1.3)); });
    const h = game.heli, base = f?.phase === 'board', in_ = f?.phase === 'visit', walk = in_ ? Math.min(1, f.held / 3) : 0;
    const door = { x: GARDEN.x - 6.2, z: GARDEN.z - 1.6 };
    this.mother.visible = !!f && f.phase !== 'home'; this.mother.position.set(door.x, this.y, door.z); this.mother.rotation.y = Math.PI * 1.4;
    this.doctor.visible = base || in_; if (base) { const p = game.home; this.doctor.position.set(p.x + 10.5, landHeight(p.x + 10.5, p.z + 2), p.z + 2); this.doctor.rotation.y = 1.4; } else if (in_) { this.doctor.position.set(lerp(h.x - 1.6, door.x + 0.9, walk), this.y, lerp(h.z, door.z + 0.7, walk)); this.doctor.rotation.y = 1.2; }
  }
}
