// Draws the harbor city: streets, towers, the loading dock, the rig and the ship.
import * as THREE from '../vendor/three.min.js';
import { C, mat, box, cyl, put, cast, person } from './parts.js';
import { landMesh, forest, padDecal, shopDecal, windsock } from './landview.js';
import { CITY, GRID, streetX, streetZ, parks, towers, HELIPORT, CITY_SHOP, DOCK, RIG, HIGHRISE, FREIGHTER, LIGHTHOUSE } from './city.js';
import { WATER, hash } from './world.js';
import { TOURS } from './tours.js';

const GROUND = HELIPORT.y;
const paint = c => new THREE.Color(c);

/** Many plain boxes as one mesh. Each is [x, y, z, width, height, depth, color], y at its foot. */
function pile(list) {
  const pos = [], nor = [], col = [], c = new THREE.Color(), unit = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), p = unit.attributes.position, n = unit.attributes.normal;
  for (const [x, y, z, w, h, d, color] of list) {
    c.set(color);
    for (let i = 0; i < p.count; i++) { pos.push(x + p.getX(i) * w, y + (p.getY(i) + 0.5) * h, z + p.getZ(i) * d); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(c.r, c.g, c.b); }
  }
  const g = new THREE.BufferGeometry();
  for (const [k, a] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3));
  return cast(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })));
}
/** A thin beam between two points, for masts, booms and braces. */
function beam(g, a, b, w, m) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), o = box(w, A.distanceTo(B), w, m);
  o.position.copy(A).lerp(B, 0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); g.add(o);
}

const PANES = 4, PANE = 3.2; // windows in the picture each way, and meters each one stands for
function windows(lit) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const c = cv.getContext('2d'), s = 128 / PANES; c.fillStyle = lit ? '#000' : '#fff'; c.fillRect(0, 0, 128, 128);
  for (let i = 0; i < PANES; i++) for (let j = 0; j < PANES; j++) {
    c.fillStyle = !lit ? (hash(i, j) < 0.5 ? '#5d7f8c' : '#496874') : hash(i + 4, j + 9) < 0.42 ? '#ffd9a0' : '#120f0a';
    c.fillRect(i * s + s * 0.2, j * s + s * 0.22, s * 0.6, s * 0.56);
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}
const TONES = [0xe9d8bf, 0xd8a184, 0xc9c4bb, 0xb7c3c6, 0xe3c48f, 0x9fb9c4];

function buildings() {
  const pos = [], uv = [], col = [], nor = [], idx = [], c = new THREE.Color(), roofs = [];
  for (const s of towers) {
    const x0 = s.x - s.w / 2, x1 = s.x + s.w / 2, z0 = s.z - s.d / 2, z1 = s.z + s.d / 2, high = s.top - GROUND, t = PANES * PANE, off = Math.floor(hash(s.x, s.z) * 4) / 4;
    c.set(TONES[s.tone]).offsetHSL(0, 0, (hash(s.z, s.x) - 0.5) * 0.08);
    for (const [ax, az, bx, bz, nx, nz] of [[x0, z1, x1, z1, 0, 1], [x1, z0, x0, z0, 0, -1], [x1, z1, x1, z0, 1, 0], [x0, z0, x0, z1, -1, 0]]) {
      const n = pos.length / 3, wide = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / PANE)) / PANES, tall = Math.max(1, Math.round(high / PANE)) / PANES;
      pos.push(ax, GROUND, az, bx, GROUND, bz, bx, s.top, bz, ax, s.top, az); uv.push(off, 0, off + wide, 0, off + wide, tall, off, tall);
      for (let k = 0; k < 4; k++) { col.push(c.r, c.g, c.b); nor.push(nx, 0, nz); }
      idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
    const roof = paint(0x8b8a86).offsetHSL(0, 0, (hash(s.x, s.top) - 0.5) * 0.1), edge = c.clone().offsetHSL(0, 0, -0.08);
    roofs.push([s.x, s.top - 0.3, s.z, s.w, 0.32, s.d, roof], [s.x, s.top - 1, z0, s.w + 0.6, 1.25, 0.5, edge], [s.x, s.top - 1, z1, s.w + 0.6, 1.25, 0.5, edge], [x0, s.top - 1, s.z, 0.5, 1.25, s.d, edge], [x1, s.top - 1, s.z, 0.5, 1.25, s.d, edge]);
    if (s.top !== HIGHRISE.y && hash(s.x + 1, s.z) < 0.6) roofs.push([s.x + s.w * 0.28, s.top, s.z - s.d * 0.28, 3.4, 1.4, 3, 0xb9bdbd]);
  }
  const g = new THREE.BufferGeometry(); g.setIndex(idx);
  for (const [k, a, n] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['uv', uv, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
  const walls = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: windows(false), emissiveMap: windows(true), emissive: 0xffc27a, emissiveIntensity: 0, vertexColors: true }));
  return { walls: cast(walls), roofs: pile(roofs) };
}

/** The freighter: the hull stands in the water with its deck at height 0 of the model. */
function freighter(hull) {
  const g = new THREE.Group(), side = mat(hull), rust = mat(0x8e3b2c), pale = mat(C.cream), dark = mat(C.dark);
  const form = new THREE.Shape(); form.moveTo(-11, -65); form.lineTo(-11, 45); form.quadraticCurveTo(-9, 60, 0, 66); form.quadraticCurveTo(9, 60, 11, 45); form.lineTo(11, -65); form.closePath();
  const slab = (depth, m, y) => { const b = new THREE.Mesh(new THREE.ExtrudeGeometry(form, { depth, bevelEnabled: false, curveSegments: 6 }), m); b.rotation.x = -Math.PI / 2; put(g, b, 0, y, 0); };
  slab(6, side, -6.1); slab(2.4, rust, -8.4); slab(0.1, mat(0x9a7a5c), -0.1);
  put(g, box(18, 12, 12, pale), 0, 6, 48); put(g, box(21, 2.6, 6, pale), 0, 13.3, 45); put(g, box(19, 1.1, 0.2, mat(0x24404d)), 0, 13.7, 41.9); put(g, box(4, 5, 5, mat(C.red)), 0, 14.5, 52);
  for (const z of [22, 2]) { put(g, box(15, 0.9, 13, mat(0x5f7a6a)), 0, 0.45, z); }
  for (const x of [-10.6, 10.6]) for (let z = -44; z < 60; z += 6) put(g, box(0.12, 1.1, 0.12, pale), x, 0.55, z);
  for (const x of [-10.6, 10.6]) put(g, box(0.1, 0.1, 104, pale), x, 1.1, 8);
  put(g, cyl(0.25, 0.35, 11, pale, 6), 0, 5.5, -58); put(g, box(3, 1.4, 2.4, dark), 0, 0.7, -52);
  return cast(g);
}

export class CityView {
  constructor() {
    this.group = new THREE.Group(); this.socks = [];
    this.tones = { haze: 0xd9dfe0, zenith: 0x4f93bd, sun: 0xfff0d2, above: 0xe6f2f8, below: 0xa09a90, near: 320, far: 1700 };
    const g = this.group, grass = paint(0x7f9a57), dry = paint(0xa3a35e), stone = paint(0xb5b0a4), rock = paint(0x7d7872), bed = paint(0x35626c), quay = paint(0xa6a29a);
    g.add(landMesh(CITY, (c, x, y, z, steep) => {
      const n = hash(Math.round(x), Math.round(z));
      if (steep > 6) c.copy(rock); else if (y < -3) c.copy(bed); else if (x > 90) c.copy(quay); else if (x > -600 && Math.abs(z) < 430) c.copy(stone); else c.copy(grass).lerp(dry, n * 0.8);
      c.offsetHSL(0, 0, (n - 0.5) * 0.03);
    }));
    g.add(forest(CITY.trees, [0x55794a, 0x638a50, 0x47693f, 0x7d9a4d, 0x8fa655]));
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(7000, 7000), mat(0x2f7f95, { transparent: true, opacity: 0.93 })); sea.rotation.x = -Math.PI / 2; sea.position.set(3690, WATER, 0); g.add(sea);
    // Behind the last hill and past the ends of the shore there is only haze, so the sea covers the east alone.
    this.streets(); const { walls, roofs } = buildings(); this.walls = walls; g.add(walls, roofs);
    this.dock(); this.rig(); this.heliport(); this.lights();
    const mark = new THREE.Mesh(new THREE.RingGeometry(7.4, 8.2, 40), mat(C.cream, { polygonOffset: true, polygonOffsetFactor: -2 })); mark.rotation.x = -Math.PI / 2; put(g, mark, HIGHRISE.x + 5, HIGHRISE.y + 0.06, HIGHRISE.z + 6);
    this.ship = freighter(0x2f4f6b); g.add(this.ship); this.ship.visible = false;
    const wake = new THREE.Shape(); wake.moveTo(-10, 0); wake.lineTo(10, 0); wake.lineTo(26, -110); wake.lineTo(-26, -110);
    this.wake = new THREE.Mesh(new THREE.ShapeGeometry(wake), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); this.wake.rotation.x = -Math.PI / 2; g.add(this.wake);
    const ring = new THREE.Mesh(new THREE.CircleGeometry(6, 32), mat(0xf2c230, { polygonOffset: true, polygonOffsetFactor: -2 })); ring.rotation.x = -Math.PI / 2; put(this.ship, ring, 0, 0.12, -22);
    this.mates = [[-8.5, -26], [8.5, -18]].map(([x, z]) => put(this.ship, cast(person(0xe8782a)), x, 0, z));
    this.pilot = put(this.ship, cast(person(0x2f4a8a)), 2.2, 0, -24);
  }

  streets() {
    const g = this.group, road = mat(0x55595e, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), lawn = mat(0x7f9a57, { polygonOffset: true, polygonOffsetFactor: -1 }), marks = [], cars = [];
    const long = GRID.rows * GRID.gap + GRID.width, wide = GRID.cols * GRID.gap + GRID.width, midX = GRID.x + GRID.cols * GRID.gap / 2, midZ = GRID.z + GRID.rows * GRID.gap / 2;
    const flat = (w, d, m, x, y, z) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); p.rotation.x = -Math.PI / 2; p.receiveShadow = true; put(g, p, x, y, z); };
    for (let i = 0; i <= GRID.cols; i++) flat(12, long, road, streetX(i), GROUND + 0.1, midZ);
    for (let j = 0; j <= GRID.rows; j++) flat(wide, 12, road, midX, GROUND + 0.12, streetZ(j));
    for (const p of parks) flat(62, 62, lawn, p.x, GROUND + 0.05, p.z);
    const paints = [0xd9412b, 0xf4f1ea, 0x2f7e94, 0x39454d, 0xe0a526, 0x8d9aa0];
    for (let i = 0; i <= GRID.cols; i++) for (let j = 0; j < GRID.rows; j++) {
      for (let k = 14; k < GRID.gap - 10; k += 9) marks.push([streetX(i), GROUND + 0.14, streetZ(j) + k, 0.25, 0.02, 3.5, 0xf7ecd8]);
      if (hash(i, j + 30) < 0.7) { const x = streetX(i) + (hash(j, i) < 0.5 ? -7.6 : 7.6), z = streetZ(j) + 18 + hash(i + 9, j) * 40, c = paints[Math.floor(hash(i + 2, j + 5) * 6)]; cars.push([x, GROUND + 0.35, z, 1.9, 0.75, 4.4, c], [x, GROUND + 1.1, z + 0.2, 1.6, 0.6, 2.2, 0x24404d]); }
    }
    for (let j = 0; j <= GRID.rows; j++) for (let i = 0; i < GRID.cols; i++) for (let k = 14; k < GRID.gap - 10; k += 9) marks.push([streetX(i) + k, GROUND + 0.16, streetZ(j), 3.5, 0.02, 0.25, 0xf7ecd8]);
    g.add(pile(marks), pile(cars));
  }

  dock() {
    const list = [], g = this.group, steel = 0x3c7a86, at = s => CITY.solids.filter(o => o.kind === s);
    list.push([186, GROUND - 0.6, -10, 5, 0.75, 330, 0x8e8a82]); // the quay's edge
    for (let z = -160; z < 150; z += 22) list.push([186.5, GROUND + 0.1, z, 0.9, 0.9, 0.9, C.dark]);
    const paints = [C.red, 0x2f7e94, 0xe0a526, 0x5f7a6a, 0xd98c58];
    for (const s of at('containers')) for (let y = GROUND, n = 0; y < s.top - 1; y += 2.6, n++) for (const d of [-1, 1]) list.push([s.x, y, s.z + d * 1.9, 12, 2.5, 3.5, paints[(s.tone + n * 2 + d + 1) % 5]]);
    for (const s of [...at('shed'), ...at('hangar')]) { list.push([s.x, GROUND, s.z, s.w, s.top - GROUND - 1, s.d, C.cream], [s.x, s.top - 1, s.z, s.w + 1, 1, s.d + 1, s.kind === 'hangar' ? C.red : steel]); for (let z = s.z - s.d / 2 + 6; z < s.z + s.d / 2 - 2; z += 10) list.push([s.x + s.w / 2 + 0.05, GROUND, z, 0.2, 5.5, 6, 0x39454d]); }
    for (const s of at('gantry')) for (const a of [-1, 1]) for (const b of [-1, 1]) list.push([s.x + a * 2.8, GROUND, s.z + b * 5, 1, 38, 1, C.red]);
    for (const s of at('gantry')) for (const y of [10, 22, 34]) list.push([s.x, y, s.z - 5, 6, 0.7, 0.7, C.red], [s.x, y, s.z + 5, 6, 0.7, 0.7, C.red], [s.x - 2.8, y, s.z, 0.7, 0.7, 10, C.red], [s.x + 2.8, y, s.z, 0.7, 0.7, 10, C.red]);
    for (const s of at('boom')) list.push([s.x, 40, s.z - 1.8, s.w, 2, 0.8, C.red], [s.x, 40, s.z + 1.8, s.w, 2, 0.8, C.red], [s.x + 18, 38.6, s.z, 4, 1.6, 4, C.cream], [178, 42, s.z, 5, 2, 5, C.cream]);
    // The loading bay, and trucks waiting beside it.
    list.push([DOCK.x, GROUND + 0.03, DOCK.z - 4, 34, 0.08, 34, 0xc9b98f]);
    for (const [x, z, c] of [[112, 20, C.red], [112, 36, 0x2f7e94]]) list.push([x, GROUND + 1, z, 9, 0.4, 2.6, C.wood], [x - 6, GROUND + 0.5, z, 2.4, 2.6, 2.5, c], [x - 3, GROUND, z, 1, 1, 2.6, C.dark], [x + 3, GROUND, z, 1, 1, 2.6, C.dark], [x - 6, GROUND, z, 1, 1, 2.6, C.dark]);
    g.add(pile(list));
    put(g, freighter(0x8a4030), FREIGHTER.x, 6, FREIGHTER.z);
    const boxes = []; for (const z of [2, 22]) for (const x of [-4, 4]) boxes.push([FREIGHTER.x + x, 6.9, FREIGHTER.z + z, 7, 0.1, 11, 0x4f6a5a]); g.add(pile(boxes));
    // The lighthouse
    const l = new THREE.Group(), white = mat(0xf4f1ea), red = mat(C.red);
    for (let i = 0; i < 5; i++) put(l, cyl(3.2 - i * 0.32, 3.5 - i * 0.32, 5.6, i % 2 ? red : white, 12), 0, 2.8 + i * 5.6, 0);
    put(l, cyl(2.7, 2.7, 0.4, mat(C.dark), 12), 0, 28.2, 0); put(l, cyl(1.4, 1.4, 2.8, mat(0xffe7a8, { emissive: 0xffc861 }), 10), 0, 29.8, 0); put(l, cyl(0.1, 2, 1.8, red, 10), 0, 32, 0);
    put(g, cast(l), LIGHTHOUSE.x, LIGHTHOUSE.y, LIGHTHOUSE.z);
  }

  rig() {
    const g = this.group, list = [], yellow = 0xe0a526, steel = 0xb9c1c2, dark = C.dark;
    for (const s of CITY.solids.filter(s => s.name === 'the rig')) {
      if (s.kind === 'leg') list.push([s.x, -14, s.z, 4, 32, 4, yellow]);
      if (s.kind === 'deck') { list.push([s.x, 18, s.z, s.w, 5.8, s.d, 0x6d7f86], [s.x, 23.8, s.z, s.w, 0.2, s.d, 0x8d9a94], [s.x, 20, s.z, s.w + 0.5, 1.2, s.d + 0.5, yellow]); for (const e of [-1, 1]) list.push([s.x, 24.9, s.z + e * s.d / 2, s.w, 0.12, 0.12, yellow]); for (let x = -31; x < 32; x += 6) for (const e of [-1, 1]) list.push([s.x + x, 24, s.z + e * s.d / 2, 0.12, 1, 0.12, yellow]); }
      if (s.kind === 'cabins') { list.push([s.x, 24, s.z, s.w, 6.4, s.d, C.cream]); for (const y of [25.4, 28.2]) list.push([s.x, y, s.z, s.w + 0.1, 1, s.d - 4, 0x24404d]); }
      if (s.kind === 'landing') list.push([s.x, 32.6, s.z, s.w, 1.3, s.d, 0x3f6a58], [s.x, 32, s.z, s.w + 3, 0.15, s.d + 3, 0x9aa5a5], [s.x - 8, 30.4, s.z - 9, 1, 2.4, 1, steel], [s.x - 8, 30.4, s.z + 9, 1, 2.4, 1, steel]);
      if (s.kind === 'crane') list.push([s.x, 24, s.z, 3, 16, 3, yellow], [s.x, 40, s.z, 4, 3.6, 4, C.red]);
    }
    for (const [x, z, w, h, d, c] of [[922, -58, 8, 4, 5, 0x2f7e94], [890, -78, 8, 3.4, 5, 0xd98c58], [890, -44, 5, 3, 8, steel]]) list.push([x, 24, z, w, h, d, c]);
    g.add(pile(list));
    const l = new THREE.Group(), pale = mat(0xf4f1ea), red = mat(C.red), t = CITY.solids.find(s => s.kind === 'tower');
    const w = y => 4 - (y - 24) / 42 * 2.8;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) beam(l, [t.x + a * w(24), 24, t.z + b * w(24)], [t.x + a * w(66), 66, t.z + b * w(66)], 0.5, red);
    for (let y = 24, k = 0; y < 62; y += 7, k++) for (const [a, b, c, d] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) { const p = w(y), q = w(y + 7); beam(l, [t.x + a * p, y, t.z + b * p], [t.x + c * q, y + 7, t.z + d * q], 0.24, k % 2 ? pale : red); beam(l, [t.x + a * q, y + 7, t.z + b * q], [t.x + c * q, y + 7, t.z + d * q], 0.24, pale); }
    beam(l, [926, 42, -76], [952, 56, -90], 0.9, mat(yellow)); beam(l, [931, 22, -40], [958, 36, -30], 0.7, mat(steel));
    for (const [a, b] of [[[876, 0, -76], [876, 16, -44]], [[876, 0, -44], [876, 16, -76]], [[924, 0, -76], [924, 16, -44]], [[924, 0, -44], [924, 16, -76]], [[876, 0, -76], [924, 16, -76]], [[924, 0, -76], [876, 16, -76]], [[876, 0, -44], [924, 16, -44]], [[924, 0, -44], [876, 16, -44]]]) beam(l, a, b, 1, mat(yellow));
    g.add(cast(l));
    this.flame = new THREE.Mesh(new THREE.ConeGeometry(1.6, 6, 7), new THREE.MeshBasicMaterial({ color: 0xffa040 })); put(g, this.flame, 958, 39, -30);
    const pad = padDecal(); put(g, pad, RIG.x, RIG.y + 0.07, RIG.z);
    this.shift = new THREE.Group(); [0xf2c230, 0xe8782a, 0xf2c230, 0xe8782a, 0xf2c230].forEach((c, i) => { put(this.shift, person(c), 0, 0, i * 0.9 - 2).rotation.y = -1.6; }); put(g, cast(this.shift), RIG.x + 11.5, RIG.y, RIG.z);
    this.sock(RIG.x - 11.5, RIG.z - 11.5, RIG.y);
  }

  heliport() {
    const g = this.group, p = HELIPORT;
    put(g, padDecal(), p.x, p.y + 0.12, p.z); put(g, shopDecal(), CITY_SHOP.x, CITY_SHOP.y + 0.13, CITY_SHOP.z);
    g.add(pile([[p.x - 2, p.y, p.z + 14, 44, 0.07, 66, 0x8f918e], [p.x - 15, p.y + 4.3, p.z + 31, 7, 0.3, 8, C.red], [p.x - 18, p.y, p.z + 27.5, 0.25, 4.4, 0.25, C.dark], [p.x - 12, p.y, p.z + 27.5, 0.25, 4.4, 0.25, C.dark], [p.x - 18, p.y, p.z + 34.5, 0.25, 4.4, 0.25, C.dark], [p.x - 12, p.y, p.z + 34.5, 0.25, 4.4, 0.25, C.dark], [p.x - 16.5, p.y, p.z + 31, 1, 1.3, 3, 0xe0a526]]));
    this.waiting = new THREE.Group(); [0xf2c230, 0xe8782a, 0xf2c230, 0xe8782a, 0xf2c230].forEach((c, i) => { put(this.waiting, person(c), i * 0.9, 0, (i % 2) * 0.8).rotation.y = i; }); put(g, cast(this.waiting), p.x + 11, p.y + 0.1, p.z + 5);
    this.guest = put(g, cast(person(0x2f4a8a)), p.x + 10.5, p.y + 0.1, p.z + 2);
    this.sock(p.x + 14, p.z - 14, p.y);
  }
  sock(x, z, y) {
    put(this.group, cast(cyl(0.12, 0.16, 7, mat(C.dark), 6)), x, y + 3.5, z);
    const s = cast(windsock()); put(this.group, s, x, y + 6.8, z); this.socks.push(s);
  }

  /** Street lamps, landing lights and warning lights, for the night. */
  lights() {
    const points = (list, color, size) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list.flat(), 3)); const p = new THREE.Points(g, new THREE.PointsMaterial({ color, size, sizeAttenuation: false, transparent: true, fog: true, depthWrite: false })); p.frustumCulled = false; this.group.add(p); return p; };
    const lamps = [], pads = [];
    for (let i = 0; i <= GRID.cols; i++) for (let j = 0; j <= GRID.rows; j++) for (const k of [0, 40]) { lamps.push([streetX(i) + 7, GROUND + 6, streetZ(j) + k + 7]); if (i < GRID.cols) lamps.push([streetX(i) + k + 7, GROUND + 6, streetZ(j) - 7]); }
    for (const [p, r] of [[HELIPORT, 10], [RIG, 11]]) for (let i = 0; i < 12; i++) pads.push([p.x + Math.cos(i * 0.5236) * r, p.y + 0.4, p.z + Math.sin(i * 0.5236) * r]);
    this.night = [points(lamps, 0xffcf8a, 3), points(pads, 0xffc861, 5), points([...towers.filter(s => s.top > 45).map(s => [s.x, s.top + 2, s.z]), [902, 67, -72], [178, 45, -75], [178, 45, 15]], 0xff3a2a, 5)];
  }

  update(game, dt, dark) {
    const t = game.time, job = game.current, f = job?.kind === 'ship' ? game.field : null;
    this.walls.material.emissiveIntensity = dark * 0.9; for (const p of this.night) { p.visible = dark > 0.05; p.material.opacity = dark; }
    this.ship.visible = this.wake.visible = !!f;
    if (f) { this.ship.position.set(f.x, f.y, f.z); this.ship.rotation.z = Math.sin(t * 0.6) * 0.008; this.wake.position.set(f.x, WATER + 0.15, f.z + 62); this.wake.visible = f.speed > 0.5; this.pilot.visible = f.phase === 'clear'; }
    this.guest.visible = f?.phase === 'board';
    const tour = job?.tour === 'rig'; this.shift.visible = tour && game.tour ? game.out : false; const party = tour && !game.tour ? TOURS.rig.people : 0; this.waiting.children.forEach((p, i) => { p.visible = i < party; });
    this.flame.scale.set(1 + 0.12 * Math.sin(t * 13), 1 + 0.2 * Math.sin(t * 9), 1 + 0.12 * Math.sin(t * 11));
  }
}
