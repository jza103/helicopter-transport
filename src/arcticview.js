// Draws the frozen north: village, lift, ridge, ice station, avalanches and the blowing snow.
import * as THREE from '../vendor/three.min.js';
import { C, mat, box, cyl, put, cast, person, pile, beam, Puffs } from './parts.js';
import { landMesh, forest, padDecal, shopDecal, windsock } from './landview.js';
import { freighter } from './cityview.js';
import { ARCTIC, VILLAGE, SNOW_SHOP, CLINIC, STATION, STATION_DROP, LIFT, FOOTINGS, SKI_TOP, SKI_END, CORNICES, HAMLET, DEBRIS, CHURCH, BREAKER, crestZ, leadX } from './arctic.js';
import { landHeight, groundHeight, hash, noise, WATER } from './world.js';

const TONES = [0xb5493a, 0x3f6f86, 0xd9a441, 0x6d7f5c], SNOW = 0xe6eef5;
const rnd = n => (Math.random() - 0.5) * n;
const paint = c => new THREE.Color(c);

/** Snowy gable roofs as one mesh. Each is [x, y, z, width, height, depth], the ridge along its depth. */
function gables(list) {
  const pos = [];
  for (const [x, y, z, w, h, d] of list) {
    const a = x - w / 2, b = x + w / 2, f = z + d / 2, k = z - d / 2, t = y + h;
    const tri = (...p) => pos.push(...p);
    tri(a, y, f, b, y, f, x, t, f); tri(b, y, k, a, y, k, x, t, k);
    tri(b, y, f, b, y, k, x, t, k, b, y, f, x, t, k, x, t, f); tri(a, y, k, a, y, f, x, t, f, a, y, k, x, t, f, x, t, k);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  return cast(new THREE.Mesh(g, mat(SNOW)));
}
/** A strip laid over the ground through these points, for the road and for slide paths. */
function ribbon(points, width, material, lift = 0.3) {
  const pos = [], idx = [], across = [-0.5, -0.25, 0, 0.25, 0.5];
  points.forEach((p, n) => {
    const q = points[Math.min(points.length - 1, n + 1)], o = points[Math.max(0, n - 1)], l = Math.hypot(q.x - o.x, q.z - o.z) || 1, nx = -(q.z - o.z) / l, nz = (q.x - o.x) / l, w = typeof width === 'function' ? width(n / (points.length - 1)) : width;
    for (const a of across) { const x = p.x + nx * a * w, z = p.z + nz * a * w; pos.push(x, landHeight(x, z) + (typeof lift === 'function' ? lift(n / (points.length - 1), a) : lift), z); }
    if (n) for (let i = 0; i < 4; i++) { const a = (n - 1) * 5 + i, b = n * 5 + i; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, material); m.receiveShadow = true; return m;
}
const overlay = (color, n = 2) => new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -n });
/** Lumps of broken snow lying about. */
function lumps(at, count, wide, deep, seed) {
  const m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), mat(0xdfe8f0), count), t = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < count; i++) {
    const x = at.x + (hash(i, seed) - 0.5) * wide, z = at.z + (hash(seed, i) - 0.5) * deep, s = 0.5 + 1.6 * hash(i + 9, seed) ** 2;
    m.setMatrixAt(i, t.compose(new THREE.Vector3(x, landHeight(x, z) + s * 0.2, z), q.setFromEuler(e.set(i, i * 2, i * 3)), new THREE.Vector3(s, s * 0.7, s)));
  }
  m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m;
}

export class ArcticView {
  constructor() {
    this.group = new THREE.Group(); this.socks = [];
    this.tones = { haze: 0xdce8f1, zenith: 0x4a86bf, sun: 0xfff0dc, above: 0xcfe2f2, below: 0x93a9bd, near: 320, far: 1700, dust: 0xffffff };
    const g = this.group, snow = paint(0xdbe5ee), shade = paint(0xc3d3e1), rock = paint(0x6d6f78), pale = paint(0x8d8f97), ice = paint(0xb9d2de), blue = paint(0x7fb0c4), deep = paint(0x1f4150);
    g.add(landMesh(ARCTIC, (c, x, y, z, steep) => {
      const n = hash(Math.round(x), Math.round(z));
      if (y < WATER - 3) return c.copy(deep);
      if (y < -0.4) return c.copy(blue);
      // The pack ice is bluer than the snow on land.
      if (y < 4.5 && x > 270) { c.copy(ice).lerp(snow, Math.min(1, 0.25 + 0.6 * noise(x / 60, z / 60) + Math.max(0, y - 0.6) * 0.3)); return c.offsetHSL(0, 0, (n - 0.5) * 0.02); }
      c.copy(snow).lerp(shade, 0.6 * noise(x / 50 + 3, z / 50));
      // Rock shows through where the wind has blown the snow off.
      if (steep > 4.4 && noise(x / 24 + 4, z / 15) > 0.7) c.copy(rock).lerp(pale, n);
      c.offsetHSL(0, 0, (n - 0.5) * 0.025);
    }));
    g.add(forest(ARCTIC.trees, [0x5d7d78, 0x4d6b68, 0x6d8d88, 0xc8d6de, 0xdde7ee]));
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(7000, 7000), mat(0x1f4a5c, { transparent: true, opacity: 0.94 })); sea.rotation.x = -Math.PI / 2; sea.position.set(3750, WATER, 0); g.add(sea);
    this.village(); this.lift(); this.station(); this.slides(); this.people();
    this.cloud = new Puffs(g, 340, 0xf6f9fc, 11, 0.5, true); this.powder = new Puffs(g, 420, 0xf4f8fb, 24, 0.75, true); this.flakes = new Puffs(g, 200, 0xffffff, 0.45, 0.75);
  }

  village() {
    const g = this.group, list = [], roofs = [], y = VILLAGE.y, dark = 0x3a3330;
    for (const s of ARCTIC.solids.filter(s => ['cabin', 'clinic', 'church'].includes(s.kind))) {
      const foot = landHeight(s.x, s.z), high = s.top - foot - 2.6, wall = s.kind === 'cabin' ? TONES[s.tone] : 0xf1ece2;
      list.push([s.x, foot, s.z, s.w, high, s.d, wall], [s.x, foot, s.z, s.w + 0.3, 0.6, s.d + 0.3, 0x6b6660]);
      for (let k = -1; k <= 1; k++) for (const e of [-1, 1]) if (s.kind !== 'church' || k) list.push([s.x + e * (s.w / 2 + 0.02), foot + 1.6, s.z + k * s.d * 0.3, 0.1, 1.2, 1.3, 0xffdf9e]);
      list.push([s.x + s.w * 0.12, foot, s.z + s.d / 2 + 0.02, 1.3, 2.2, 0.12, dark]);
      if (s.kind === 'cabin') list.push([s.x - s.w * 0.25, s.top - 2, s.z, 0.9, 2.2, 0.9, 0x7a6a62]);
      roofs.push([s.x, foot + high, s.z, s.w + 1.4, 2.6, s.d + 1.2]);
      if (s.kind === 'clinic') for (const [h, d] of [[2.4, 0.8], [0.8, 2.4]]) list.push([s.x - s.w / 2 - 0.1, foot + 2.2 - h / 2, s.z - 5, 0.2, h, d, C.red]);
    }
    const t = ARCTIC.solids.find(s => s.kind === 'steeple'); list.push([t.x, y, t.z, 4.4, 14, 4.4, 0xf1ece2], [t.x, y + 10, t.z, 4.5, 1.8, 1.4, dark], [t.x, y + 20.6, t.z, 0.2, 1.8, 0.2, dark], [t.x, y + 21.5, t.z, 1, 0.2, 0.2, dark]);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(3.4, 7, 4), mat(0x3f6f86)); spire.rotation.y = Math.PI / 4; put(g, cast(spire), t.x, y + 17.4, t.z);
    // The yard where loads wait, and the rack that holds the lift towers up.
    list.push([VILLAGE.x + 28, y + 0.02, VILLAGE.z - 8, 28, 0.08, 20, 0xb4bfc8], [CLINIC.x, y + 0.02, CLINIC.z, 13, 0.08, 13, 0xb4bfc8]);
    this.rack = pile([22, 26, 29, 33, 36, 40].flatMap(x => [[VILLAGE.x + x, y, VILLAGE.z - 10, 0.25, 4.2, 0.25, C.wood], [VILLAGE.x + x, y, VILLAGE.z - 6, 0.25, 4.2, 0.25, C.wood]]).concat([[VILLAGE.x + 31, y + 4, VILLAGE.z - 10, 19, 0.25, 0.25, C.wood], [VILLAGE.x + 31, y + 4, VILLAGE.z - 6, 19, 0.25, 0.25, C.wood]])); g.add(this.rack);
    list.push([SNOW_SHOP.x - 15, y + 4.3, SNOW_SHOP.z, 7, 0.5, 8, SNOW]); for (const a of [-18, -12]) for (const b of [-3.5, 3.5]) list.push([SNOW_SHOP.x + a, y, SNOW_SHOP.z + b, 0.25, 4.4, 0.25, C.dark]);
    list.push([SNOW_SHOP.x - 16.5, y, SNOW_SHOP.z, 1, 1.3, 3, 0xe0a526], [VILLAGE.x - 17, y, VILLAGE.z - 14, 5, 2.4, 2.4, C.cream]);
    g.add(pile(list), gables(roofs));
    put(g, padDecal(), VILLAGE.x, y + 0.1, VILLAGE.z); put(g, shopDecal(), SNOW_SHOP.x, y + 0.11, SNOW_SHOP.z); this.sock(VILLAGE.x + 13, VILLAGE.z - 15, y);
    // The road runs up to the hamlet, right under the ridge.
    const road = []; for (let k = 0; k <= 1.0001; k += 0.012) road.push({ x: VILLAGE.x + 74 + (HAMLET.x + 6 - VILLAGE.x - 74) * k + 26 * Math.sin(k * 5), z: VILLAGE.z + 60 + (HAMLET.z - 150 - VILLAGE.z - 60) * k });
    g.add(ribbon(road, 7, overlay(0x8f9aa5)));
  }

  lift() {
    const g = this.group, list = [], a = LIFT.from, b = LIFT.to, steel = 0xb9c1c2;
    for (const s of ARCTIC.solids.filter(s => s.kind === 'lift')) { const y = landHeight(s.x, s.z); list.push([s.x, y, s.z, 1.6, 5, 1.6, steel], [s.x, y + 5, s.z, 9, 2.4, 9, C.red], [s.x, y + 7.4, s.z, 9.4, 0.6, 9.4, SNOW], [s.x, y, s.z, 9, 0.3, 9, 0x9aa5ad]); }
    for (const f of FOOTINGS) { const y = landHeight(f.x, f.z); list.push([f.x, y - 0.4, f.z, 3.4, 0.5, 3.4, 0x8a8f93], [f.x, y + 0.08, f.z, 2, 0.05, 2, 0xe0a526]); }
    g.add(pile(list));
    // What the finished job leaves behind: towers, the cable and moving chairs.
    this.built = new THREE.Group(); this.chairs = []; g.add(this.built);
    const spots = [a, ...FOOTINGS, b].map((p, i) => ({ x: p.x, z: p.z, y: landHeight(p.x, p.z) + (i % 4 ? 9.5 : 5.6) })), l = Math.hypot(b.x - a.x, b.z - a.z), nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l, turn = Math.atan2(b.x - a.x, b.z - a.z), steelM = mat(steel), red = mat(C.red), dark = mat(C.dark);
    for (const f of spots.slice(1, 4)) { const t = put(this.built, new THREE.Group(), f.x, f.y - 9.5, f.z); t.rotation.y = turn; put(t, cyl(0.28, 0.45, 9, steelM, 8), 0, 4.6, 0); put(t, box(5.6, 0.35, 0.5, red), 0, 9.1, 0); }
    this.track = [];
    for (const s of [1, -1]) { const side = spots.map(p => ({ x: p.x + nx * 2.6 * s, y: p.y, z: p.z + nz * 2.6 * s })); for (let i = 1; i < side.length; i++) beam(this.built, [side[i - 1].x, side[i - 1].y, side[i - 1].z], [side[i].x, side[i].y, side[i].z], 0.09, dark); this.track.push(...(s > 0 ? side : side.reverse())); }
    this.track.push(this.track[0]);
    for (let i = 0; i < 26; i++) { const c = put(this.built, new THREE.Group()); put(c, box(0.08, 2, 0.08, dark), 0, -1, 0); put(c, box(1.7, 0.1, 0.6, red), 0, -2, 0); put(c, box(1.7, 0.7, 0.08, red), 0, -1.7, -0.3); c.rotation.y = turn; this.chairs.push(c); }
    cast(this.built);
  }
  /** Chairs ride up one side and down the other. */
  ride(t) {
    this.lengths ??= this.track.slice(1).map((p, i) => Math.hypot(p.x - this.track[i].x, p.y - this.track[i].y, p.z - this.track[i].z));
    const all = this.lengths.reduce((a, b) => a + b, 0);
    this.chairs.forEach((c, n) => { let s = (t * 2.4 + n * all / this.chairs.length) % all, i = 0; while (s > this.lengths[i]) s -= this.lengths[i++]; const a = this.track[i], b = this.track[i + 1], k = s / this.lengths[i]; c.position.set(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k); });
  }

  station() {
    const g = this.group, list = [], y = STATION.y, s0 = ARCTIC.solids.filter(s => s.name === 'the station');
    for (const s of s0.filter(s => s.kind === 'lab')) {
      list.push([s.x, y + 1.6, s.z, s.w, 5.6, s.d, 0xc8432f], [s.x, y + 7.2, s.z, s.w - 0.6, 0.3, s.d - 0.6, SNOW]);
      for (let z = -s.d / 2 + 1; z < s.d / 2; z += s.d / 3) for (const x of [-4, 4]) list.push([s.x + x, y, s.z + z, 0.6, 1.7, 0.6, C.dark]);
      for (let z = -s.d / 2 + 2.4; z < s.d / 2 - 1; z += 4) list.push([s.x + s.w / 2 + 0.02, y + 3.6, s.z + z, 0.1, 1.5, 2, 0x24404d]);
    }
    list.push([STATION_DROP.x, y + 0.02, STATION_DROP.z, 17, 0.08, 17, 0xa9bcc9], [STATION.x - 22, y, STATION.z + 6, 4, 1.7, 2.2, 0xe0a526], [STATION.x + 14, y, STATION.z - 14, 6, 2.6, 2.4, 0x2f7e94], [STATION.x + 14, y, STATION.z - 18, 6, 2.6, 2.4, 0xd98c58]);
    g.add(pile(list)); put(g, padDecal(), STATION.x, y + 0.1, STATION.z); this.sock(STATION.x - 13, STATION.z + 13, y);
    const d = s0.find(s => s.kind === 'dome'), m = s0.find(s => s.kind === 'mast'), dome = new THREE.Mesh(new THREE.IcosahedronGeometry(6, 1), mat(0xf4f1ea)); put(g, cast(dome), d.x, y + 3.4, d.z); put(g, cast(cyl(5, 5, 1.4, mat(C.dark), 10)), d.x, y + 0.7, d.z);
    const l = new THREE.Group(), red = mat(C.red), white = mat(0xf4f1ea); for (let k = 0; k < 6; k++) put(l, cyl(0.28, 0.32, 5.6, k % 2 ? white : red, 6), m.x, y + 2.8 + k * 5.6, m.z);
    for (const [x, z] of [[-12, -8], [12, -8], [0, 14]]) beam(l, [m.x, y + 30, m.z], [m.x + x, y, m.z + z], 0.07, mat(C.dark)); g.add(cast(l));
    const ship = freighter(0xc8432f); ship.scale.set(0.9, 1, 0.65); put(g, ship, BREAKER.x, BREAKER.y, BREAKER.z - 2);
    const flags = []; for (let i = 0; i < 9; i++) { const k = i / 8, x = BREAKER.x + 26 + (STATION.x - 40 - BREAKER.x - 26) * k, z = BREAKER.z + (STATION.z + 40 - BREAKER.z) * k; if (landHeight(x, z) > 0) flags.push([x, landHeight(x, z), z, 0.12, 2.6, 0.12, C.dark], [x + 0.4, landHeight(x, z) + 2, z, 0.8, 0.5, 0.06, C.red]); } g.add(pile(flags));
  }

  slides() {
    const g = this.group; this.slabs = []; this.scars = []; this.rubble = [];
    CORNICES.forEach((c, i) => {
      // A pillow of wind-packed snow, thickest in the middle, that follows the slope.
      const pillow = Array.from({ length: 13 }, (_, n) => ({ x: c.x - 18 + n * 3, z: c.z })), slab = ribbon(pillow, k => 24 * Math.sqrt(Math.max(0.02, 1 - (2 * k - 1) ** 2)), overlay(0xffffff), (k, a) => 0.4 + 2.6 * (1 - (2 * k - 1) ** 2) * (1 - (2 * a) ** 2));
      this.slabs.push(slab); g.add(slab);
      const path = []; for (let z = c.z - 8; z < c.z + 330; z += 5) path.push({ x: c.x + 3 * Math.sin(z / 40), z });
      const scar = ribbon(path, k => 34 + 14 * k, overlay(0xb3c6d6), 0.35); scar.userData.count = scar.geometry.index.count; this.scars.push(scar); this.rubble.push(lumps({ x: c.x, z: c.z + 290 }, 90, 52, 90, i + 3)); g.add(scar, this.rubble[i]);
    });
    const path = []; for (let z = crestZ(DEBRIS.x) + 24; z < DEBRIS.z + 55; z += 5) path.push({ x: DEBRIS.x + 3 * Math.sin(z / 40), z });
    this.old = new THREE.Group(); this.old.add(ribbon(path, k => 34 + 80 * k ** 3, overlay(0xb3c6d6), 0.35), lumps(DEBRIS, 260, 112, 112, 2)); g.add(this.old);
    this.charges = Array.from({ length: 6 }, () => put(g, cast(cyl(0.3, 0.3, 0.9, mat(C.red), 8)))); this.bang = put(g, new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffc861, transparent: true })));
  }

  people() {
    const g = this.group, coats = [0xe8782a, 0x2f7e94, 0xd9412b, 0x7a4f9a, 0xf2c230];
    this.skiers = coats.map(c => { const p = person(c); for (const s of [-1, 1]) put(p, box(0.12, 0.05, 1.8, mat(0xd9412b)), s * 0.17, 0.04, 0); return put(g, cast(p)); });
    this.team = [[2.6, -1.4], [-2.4, 1.8], [3, 2]].map(([x, z]) => { const p = put(g, cast(person(0xe8782a))); p.userData = { x, z }; return p; });
    this.hurt = put(g, cast(person(0x2f7e94))); this.hurt.rotation.x = -Math.PI / 2;
    this.pin = put(g, new THREE.Group()); put(this.pin, box(0.1, 3, 0.1, mat(C.dark)), 0, 1.5, 0); put(this.pin, box(1.4, 0.8, 0.06, mat(C.red)), 0.7, 2.6, 0);
    // Red wands around places to land in deep snow, so drift shows even in a whiteout.
    const wands = (p, r, n) => Array.from({ length: n }, (_, i) => { const x = p.x + Math.cos(i * 6.283 / n) * r, z = p.z + Math.sin(i * 6.283 / n) * r, y = landHeight(x, z); return [[x, y, z, 0.14, 1.5, 0.14, C.dark], [x, y + 1.1, z, 0.3, 0.6, 0.3, C.red]]; }).flat();
    g.add(pile([...wands(SKI_END, 9, 10), ...wands(SKI_TOP, 6, 6)]));
  }

  sock(x, z, y) {
    put(this.group, cast(cyl(0.12, 0.16, 7, mat(C.dark), 6)), x, y + 3.5, z);
    const s = cast(windsock()); put(this.group, s, x, y + 6.8, z); this.socks.push(s);
  }

  update(game, dt) {
    const t = game.time, kind = game.current?.kind, f = game.field, h = game.heli, stand = (o, x, z, face = 0) => { o.position.set(x, groundHeight(x, z), z); o.rotation.y = face; };
    const lift = game.current?.id === 'towers'; this.built.visible = game.did('towers') && !lift; if (this.built.visible) this.ride(t); this.rack.visible = lift;

    // Skiers: by the pad, on the ridge, on their way down, and waiting at the bottom.
    const ski = kind === 'ski' ? f : null;
    this.skiers.forEach((p, i) => {
      const at = ski && { board: true, up: i < ski.out, meet: true }[ski.phase]; p.visible = !!at; if (!at) return;
      if (ski.phase === 'board') return stand(p, VILLAGE.x + 10.5 + i * 0.9, VILLAGE.z + 5 + (i % 2) * 0.8, i);
      const run = ski.phase === 'meet' ? Math.min(1, Math.max(0, ski.run * 1.35 - i * 0.07)) : 0, x0 = SKI_TOP.x + 6.5 + i * 1.3, x1 = SKI_END.x + 12 + (i % 2), z1 = SKI_END.z - 3 + i * 1.4;
      const x = x0 + (x1 - x0) * run + Math.sin(run * 26 + i) * 12 * run * (1 - run) * 2, z = SKI_TOP.z + 1 + (z1 - SKI_TOP.z - 1) * run; stand(p, x, z, run > 0 && run < 1 ? Math.PI + Math.cos(run * 26 + i) * 0.7 : 1.2);
      if (run > 0 && run < 1 && dt && Math.random() < dt * 14) this.flakes.add({ life: 0.8, x, y: p.position.y + 0.3, z, vx: rnd(4), vy: 2, vz: rnd(3) });
    });

    // Loaded slopes, charges, and the slides they set off.
    const b = kind === 'blast' ? f : null;
    this.slabs.forEach((m, i) => {
      const s = b?.slabs[i], gone = !!s?.gone; m.visible = !!b && !gone; this.scars[i].visible = gone; this.rubble[i].visible = gone && s.t > 8.5; if (!gone) return;
      const k = Math.min(1, s.t * 34 / 330); this.scars[i].geometry.setDrawRange(0, Math.floor(this.scars[i].userData.count * k / 24) * 24);
      if (dt && k < 1) for (let n = 0; n < 4; n++) { const x = s.x + rnd(40), z = s.z + 330 * k - Math.random() * 25; this.powder.add({ life: 2.2 + Math.random() * 2, x, y: landHeight(x, z) + 2 + Math.random() * 5, z, vx: rnd(8), vy: 3 + Math.random() * 5, vz: 14 * Math.random() }); }
    });
    this.charges.forEach((m, i) => { const c = b?.charges[i]; m.visible = !!c; if (c) { m.position.set(c.x, c.y + 0.4, c.z); m.rotation.x = c.down ? 0.5 : t * 5; } });
    if (b?.charges.length) this.last = b.charges.map(c => ({ x: c.x, y: c.y, z: c.z, fuse: c.fuse }));
    const went = this.last?.find(c => c.fuse < 0.1); if (went && !b?.charges.some(c => c.fuse < 0.1)) { this.boom = { ...went, t: 0 }; this.last = null; for (let n = 0; n < 40; n++) this.powder.add({ life: 1.5 + Math.random(), x: went.x + rnd(6), y: went.y + 1, z: went.z + rnd(6), vx: rnd(26), vy: 6 + Math.random() * 16, vz: rnd(26) }); }
    this.bang.visible = !!this.boom && this.boom.t < 0.35; if (this.boom) { this.boom.t += dt; this.bang.position.set(this.boom.x, this.boom.y + 1, this.boom.z); this.bang.scale.setScalar(2 + this.boom.t * 26); this.bang.material.opacity = Math.max(0, 1 - this.boom.t / 0.35); }

    // The search: a team at the edge of the slide, who run to the flag and dig.
    const s = kind === 'beacon' ? f : null; this.old.visible = !!s;
    const dig = s && s.phase !== 'search', near = s ? (dig ? Math.min(1, (this.near ?? 0) + dt * 0.5) : 0) : 0; this.near = near;
    this.team.forEach((p, i) => { p.visible = !!s; if (!s) return; const { x, z } = p.userData, ex = DEBRIS.x + 52 + i * 1.4, ez = DEBRIS.z + 30 + i; stand(p, ex + (s.skier.x + x - ex) * near, ez + (s.skier.z + z - ez) * near, Math.atan2(x, z)); if (s.phase === 'dig' && !s.blown) p.rotation.x = 0.35 + 0.25 * Math.sin(t * 6 + i); else p.rotation.x = 0; });
    this.pin.visible = !!s?.flag; if (s?.flag) this.pin.position.set(s.flag.x, s.flag.y, s.flag.z);
    this.hurt.visible = s?.phase === 'lift'; if (this.hurt.visible) this.hurt.position.set(s.skier.x, groundHeight(s.skier.x, s.skier.z) + 0.3, s.skier.z);

    // Snow thrown up by the rotor: it rolls outwards, up, and back in through the top.
    const cloud = game.snow.cloud, g0 = landHeight(h.x, h.z);
    if (dt && cloud > 0.04) for (let n = 0; n < 7; n++) if (Math.random() < cloud) { const a = Math.random() * 6.283, r = 5 + Math.random() * 13, v = 7 * cloud + Math.random() * 5; this.cloud.add({ life: 0.9 + Math.random() * 0.9, x: h.x + Math.cos(a) * r, y: g0 + 0.6 + Math.random() * 2, z: h.z + Math.sin(a) * r, vx: Math.cos(a) * v, vy: 1 + Math.random() * 5, vz: Math.sin(a) * v }); }
    this.cloud.update(dt, 0.5, game.wind); this.powder.update(dt, 1.6, game.wind); this.flakes.update(dt, 6, game.wind);
  }
}
