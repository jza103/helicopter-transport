// Draws the coast guard rescues: the swell, the capsized sailboat, people in the water, the life raft and its flares,
// the pontoon, spray under a low rotor, and the floats on the skids.
import * as THREE from '../vendor/three.min.js';
import { C, mat, box, cyl, put, cast, person, pile, beam, Puffs, softBlob } from './parts.js';
import { downwash } from './aircraft.js';
import { ROUGH, SAILBOAT } from './coastguard.js';
import { HELIPORT, PONTOON, SHORE } from './city.js';
import { surfaceAt, swellOf } from './floats.js';
import { smooth, WATER } from './world.js';

const CELLS = 64, WIDE = 7, HALF = CELLS * WIDE / 2; // the moving part of the sea around the helicopter, in m
const FAR = 3500, EAST = 7000; // how far the still sea around it reaches
const ORANGE = 0xff7a1f;
const rnd = n => (Math.random() - 0.5) * n;

/** The sea: one still sheet, or while there is swell, a moving patch around the helicopter with still sheets around it. */
export class Sea {
  constructor(parent) {
    const water = mat(0x2f7f95, { transparent: true, opacity: 0.93 }), sheet = () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), water); m.rotation.x = -Math.PI / 2; m.renderOrder = -1; parent.add(m); return m; }; // drawn before rings and puffs that lie on it
    this.sheets = [0, 1, 2, 3].map(sheet);
    this.patch = new THREE.Mesh(new THREE.PlaneGeometry(CELLS * WIDE, CELLS * WIDE, CELLS, CELLS), mat(0xffffff, { transparent: true, opacity: 0.93, vertexColors: true }));
    this.patch.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array((CELLS + 1) ** 2 * 3), 3)); this.patch.frustumCulled = false; this.patch.renderOrder = -1; parent.add(this.patch);
    this.low = new THREE.Color(0x1f667c); this.high = new THREE.Color(0x5fb0be); this.mid = new THREE.Color(0x2f7f95); this.tint = new THREE.Color();
    this.lay(SHORE, SHORE, 0, 0);
  }
  /** Lays the still sheets around the rectangle that the patch covers. */
  lay(x0, x1, z0, z1) {
    [[SHORE, EAST, -FAR, z0], [SHORE, EAST, z1, FAR], [SHORE, x0, z0, z1], [x1, EAST, z0, z1]].forEach(([a, b, c, d], i) => {
      const m = this.sheets[i]; m.visible = b - a > 0.01 && d - c > 0.01; m.position.set((a + b) / 2, WATER, (c + d) / 2); m.scale.set(Math.max(0.01, b - a), Math.max(0.01, d - c), 1);
    });
  }
  update(game) {
    const swell = swellOf(game); this.patch.visible = !!swell;
    if (!swell) return this.lay(SHORE, SHORE, 0, 0);
    const near = v => Math.round(v / WIDE) * WIDE, cx = Math.max(SHORE + HALF, near(game.heli.x)), cz = near(game.heli.z), p = this.patch.geometry.attributes.position, c = this.patch.geometry.attributes.color;
    this.lay(cx - HALF, cx + HALF, cz - HALF, cz + HALF);
    for (let i = 0, j = 0; j <= CELLS; j++) for (let k = 0; k <= CELLS; k++, i++) {
      // Rows run from north to south, so the faces look up. The waves flatten towards the edge, where the still sea begins.
      const x = cx - HALF + k * WIDE, z = cz - HALF + j * WIDE, rim = 1 - smooth(HALF - 60, HALF - WIDE, Math.max(Math.abs(x - cx), Math.abs(z - cz))), up = (surfaceAt(game, x, z).y - WATER) * rim;
      const crest = up / Math.max(0.1, swell.high); // -0.5 to 0.5
      p.setXYZ(i, x, WATER + up, z); this.tint.copy(this.mid).lerp(crest > 0 ? this.high : this.low, Math.min(1, Math.abs(crest) * 1.7)); c.setXYZ(i, this.tint.r, this.tint.g, this.tint.b);
    }
    p.needsUpdate = c.needsUpdate = true;
  }
}

/** Two floats around the skids, their bottoms at height 0 like the skids'. */
export function floatsModel() {
  const g = new THREE.Group(), rubber = mat(0xe0a526), dark = mat(C.dark);
  for (const s of [-1, 1]) {
    const tube = cyl(0.34, 0.34, 3.6, rubber, 12); tube.rotation.x = Math.PI / 2; put(g, tube, s * 1.25, 0.34, 0);
    const bow = cyl(0.12, 0.34, 0.9, rubber, 12); bow.rotation.x = -Math.PI / 2 + 0.16; put(g, bow, s * 1.25, 0.4, -2.22);
    const tail = cyl(0.34, 0.16, 0.7, rubber, 12); tail.rotation.x = -Math.PI / 2; put(g, tail, s * 1.25, 0.36, 2.13);
    for (const z of [-1.3, -0.1, 1.1]) { const strap = cyl(0.355, 0.355, 0.1, dark, 12); strap.rotation.x = Math.PI / 2; put(g, strap, s * 1.25, 0.34, z); }
  }
  g.visible = false;
  return cast(g);
}
/** How deep the floats sit in the water, for drawing the helicopter. */
export const DRAFT = 0.24;

/** Water thrown out in a ring by a rotor low over it, and behind floats that slide. */
export class Spray {
  constructor(scene) { this.puffs = new Puffs(scene, 260, 0xf2fbff, 1.5, 0.42, true); }
  update(game, dt, bed) {
    const h = game.heli, over = bed < WATER && (h.floats || game.map !== 'valley') && !game.crashed, wide = Math.max(1, downwash(h.craft)), reach = 14 * downwash(h.craft), sea = over ? surfaceAt(game, h.x, h.z).y : 0, up = h.y - sea;
    if (over && dt && up < reach) {
      const push = Math.max(0, h.lever - 0.2) * (1 - Math.max(0, up) / reach);
      for (let i = 0; i < 3; i++) if (Math.random() < push * dt * 60) { const a = Math.random() * 6.283, v = (6 + Math.random() * 6) * wide; this.puffs.add({ life: 0.6 + Math.random() * 0.6, x: h.x + Math.cos(a) * 5 * wide, y: sea + 0.3, z: h.z + Math.sin(a) * 5 * wide, vx: Math.cos(a) * v, vy: 1 + Math.random() * 1.6, vz: Math.sin(a) * v }); }
      const go = Math.hypot(h.vx, h.vz);
      if (h.afloat && go > 1.5) for (const s of [-1, 1]) if (Math.random() < Math.min(1, go / 9) * dt * 60) this.puffs.add({ life: 0.5 + Math.random() * 0.5, x: h.x + s * 1.25 * Math.cos(h.yaw) + rnd(0.6), y: sea + 0.2, z: h.z - s * 1.25 * Math.sin(h.yaw) + rnd(0.6), vx: h.vx * 0.3 + rnd(2), vy: 0.6 + go * 0.16, vz: h.vz * 0.3 + rnd(2) });
    }
    this.puffs.update(dt, 4);
  }
}

function sailboat() {
  const g = new THREE.Group(), roll = put(g, new THREE.Group()), hull = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xf4f1ea));
  hull.scale.set(1.7, 1.2, 4.6); put(roll, hull, 0, -0.25, 0);
  const band = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 2, 0, Math.PI * 2, 1.35, 0.22), mat(0x2f4f9a)); band.scale.set(1.74, 1.22, 4.66); put(roll, band, 0, -0.25, 0);
  put(roll, box(0.14, 1.7, 1.4, mat(C.red)), 0, 1.5, 0.3); put(roll, box(0.1, 0.9, 0.5, mat(C.red)), 0, 0.9, 3.7); roll.rotation.z = 0.28;
  // The sail lies on the water beside it.
  const cloth = new THREE.Shape(); cloth.moveTo(0, 0); cloth.lineTo(6.5, 0.6); cloth.lineTo(0.6, 3.6); cloth.closePath();
  const sail = new THREE.Mesh(new THREE.ShapeGeometry(cloth), mat(0xfbf7ee, { side: THREE.DoubleSide })); sail.rotation.x = -Math.PI / 2; put(g, sail, 1.6, 0.12, 0.6);
  return cast(g);
}
/** Someone in the water: a vest, a head, and an arm that waves. */
function swimmer() {
  const g = new THREE.Group(), vest = mat(ORANGE, { emissive: 0x3a1600 }), skin = mat(0xd9a679);
  put(g, box(0.7, 0.5, 0.45, vest), 0, 0.1, 0); put(g, box(0.34, 0.36, 0.34, skin), 0, 0.55, 0); g.userData.arm = put(g, new THREE.Group(), 0.4, 0.25, 0); put(g.userData.arm, box(0.16, 0.85, 0.16, vest), 0, 0.42, 0);
  return cast(g);
}
function raft() {
  const g = new THREE.Group(), rubber = mat(ORANGE, { emissive: 0x2a1000 }), tube = r => { const m = new THREE.Mesh(new THREE.TorusGeometry(2.1, r, 8, 12), rubber); m.rotation.x = Math.PI / 2; return m; };
  put(g, tube(0.34), 0, 0.2, 0); put(g, tube(0.3), 0, 0.62, 0); put(g, cyl(2, 2, 0.08, mat(C.dark), 12), 0, 0.2, 0);
  // Half a tent, open where people climb out.
  const tent = new THREE.Mesh(new THREE.ConeGeometry(2.1, 1.5, 12, 1, true, 0, 4.2), mat(ORANGE, { side: THREE.DoubleSide, emissive: 0x2a1000 })); tent.rotation.y = 1.1; put(g, tent, 0, 1.55, 0);
  const lamp = put(g, new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false })), 0, 2.45, 0);
  const heads = Array.from({ length: 6 }, (_, i) => { const p = put(g, person(i % 2 ? 0xe8782a : 0xf2c230), Math.sin(3.9 + i * 0.5) * 1.35, -0.35, Math.cos(3.9 + i * 0.5) * 1.35); p.rotation.y = 3.9 + i * 0.5 + Math.PI; return p; });
  cast(g); lamp.castShadow = false;
  return Object.assign(g, { userData: { lamp, heads } });
}
/** A light that stays a few pixels wide however far away it is. */
function spark(parent, color, size) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ color, size, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false, map: softBlob() })); p.frustumCulled = false; p.visible = false; parent.add(p); return p;
}

export class CoastView {
  constructor(parent) {
    const g = (this.group = new THREE.Group()); parent.add(g);
    this.boat = put(g, sailboat()); this.swimmers = [0, 1, 2].map(() => put(g, swimmer())); this.raft = put(g, raft());
    // Named here so that the scenery is not joined into one piece: heads go and arms wave.
    this.heads = this.raft.userData.heads; this.lamp = this.raft.userData.lamp; this.arms = this.swimmers.map(o => o.userData.arm);
    this.strobe = spark(g, 0xffffff, 12); this.flare = spark(g, 0xff4a36, 30); this.trail = new Puffs(g, 90, 0xff5a44, 2.6, 0.5, true);
    this.pontoon();
  }
  pontoon() {
    const p = PONTOON, wood = 0xb98c5a, list = [[p.x, WATER - 0.6, p.z, p.w, 0.9, p.d, 0x6d7f86], [p.x, p.top - 0.3, p.z, p.w + 0.3, 0.3, p.d + 0.3, wood]];
    for (let z = p.z - p.d / 2 + 2; z < p.z + p.d / 2; z += 5) list.push([p.x + p.w / 2 + 0.1, p.top - 0.5, z, 0.35, 0.5, 1.4, C.dark], [p.x - p.w / 2 + 0.6, p.top, z, 0.35, 0.4, 0.35, 0xe0a526]);
    this.group.add(cast(pile(list)));
    const walk = new THREE.Group(), steel = mat(0xb9c1c2), a = [SHORE - 2, HELIPORT.y, p.z], b = [p.x - p.w / 2 + 1, p.top + 0.05, p.z], plank = mat(wood);
    for (const s of [-0.9, 0.9]) { beam(walk, [a[0], a[1], a[2] + s], [b[0], b[1], b[2] + s], 0.22, steel); beam(walk, [a[0], a[1] + 1, a[2] + s], [b[0], b[1] + 1, b[2] + s], 0.08, steel); }
    for (let i = 0; i <= 16; i++) put(walk, box(1.1, 0.1, 1.8, plank), a[0] + (b[0] - a[0]) * i / 16, a[1] + (b[1] - a[1]) * i / 16, p.z);
    this.group.add(cast(walk));
    this.hands = [[-1.5, -5, 0xd9412b], [-0.6, 2, 0xf2c230], [-1.8, 6, 0xd9412b]].map(([x, z, c]) => { const m = put(this.group, cast(person(c)), p.x + x, p.top, p.z + z); m.rotation.y = -Math.PI / 2; return m; });
  }
  update(game, dt, dark) {
    const t = game.time, kind = game.current?.kind, f = ['capsized', 'roughsea', 'liferaft', 'saltspray'].includes(kind) ? game.field : null;
    const float = (o, p, dir, up = 0) => { const s = surfaceAt(game, p.x, p.z); o.position.set(p.x, s.y + up, p.z); o.rotation.set(Math.atan(-s.z), dir, Math.atan(s.x)); };
    this.boat.visible = kind === 'capsized' || kind === 'roughsea'; if (this.boat.visible) float(this.boat, kind === 'capsized' ? SAILBOAT : ROUGH, 0.7, -0.05 + 0.05 * Math.sin(t));
    const people = f ? f.groups.filter(o => o.kind === 'swimmer' && o.n) : [], group = f?.groups.find(o => o.kind === 'raft');
    this.swimmers.forEach((o, i) => { const p = people[i]; o.visible = !!p; if (p) { float(o, p, Math.atan2(p.x - game.heli.x, p.z - game.heli.z) + Math.PI, 0.1 + 0.08 * Math.sin(t * 1.7 + i)); o.userData.arm.rotation.z = -0.5 + 0.6 * Math.sin(t * 5 + i * 2); } });
    this.raft.visible = !!group;
    const flash = group && t % 1.4 < 0.16; this.strobe.visible = !!group && dark > 0.2 && flash;
    if (group) {
      float(this.raft, group, 0.4 + 0.1 * Math.sin(t * 0.4)); const { heads, lamp } = this.raft.userData; heads.forEach((m, i) => { m.visible = i < group.n; }); lamp.visible = flash || dark < 0.2;
      this.strobe.position.copy(this.raft.position); this.strobe.position.y += 2.5;
    }
    // Shot up in two seconds, then hanging under a small parachute.
    const r = f?.flare; this.flare.visible = !!r;
    if (r) {
      const up = r.t < 2 ? 55 * (1 - (1 - r.t / 2) ** 2) : 55 - (r.t - 2) * 4; this.flare.position.set(r.x + r.t, WATER + 2 + up, r.z); this.flare.material.size = 28 + 6 * Math.sin(t * 31);
      if (dt && Math.random() < dt * 24) this.trail.add({ life: 1.6, x: this.flare.position.x, y: this.flare.position.y, z: r.z, vx: rnd(1.5), vy: 1, vz: rnd(1.5) });
    }
    this.trail.update(dt, 0, game.wind);
    this.hands.forEach(m => { m.visible = kind === 'saltspray' && f.phase !== 'board'; });
  }
}
