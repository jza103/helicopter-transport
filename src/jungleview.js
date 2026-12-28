// Draws the deep jungle: canopy, river, temple, villages, the bridge site, and the rain.
import * as THREE from '../vendor/three.min.js';
import { C, mat, box, cyl, put, cast, person, pile, beam, gables, Puffs } from './parts.js';
import { landMesh, padDecal, shopDecal, windsock, ribbon, overlay } from './landview.js';
import { JUNGLE, POST, JUNGLE_SHOP, TEMPLE, DIG, YARD, CHUTE, BRIDGE, FORMS, FALLS, VILLAGES, CLEARING, LEDGE, PALM, creekX, riverZ } from './jungle.js';
import { CELL_R, POUR_NEED } from './rain.js';
import { TUNE as T } from './tuning.js';
import { JungleJobsView } from './junglejobsview.js';
import { YardView } from './followupsview.js';
import { HomesView } from './heavyview.js';
import { ClearingView } from './riggingview.js';
import { landHeight, groundHeight, hash, noise, WATER } from './world.js';

const paint = c => new THREE.Color(c), rnd = n => (Math.random() - 0.5) * n;
const TONES = [0xb98a55, 0x9c7a52, 0x6f8f86], THATCH = 0xb59a5c, STONE = [0x8f9080, 0x84876f, 0x979684], EARTH = 0xa5794c;

/** A lumpy dome of leaves. Its flat underside shows from below. */
function crownShape(detail) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.86 + 0.26 * hash(Math.round(x * 50) + 3, Math.round(z * 50) + Math.round(y * 50) * 7);
    p.setXYZ(i, x * k, y < -0.2 ? y * 0.55 : y * k, z * k);
  }
  g.computeVertexNormals(); return g;
}
const TILE = 200, FINE = 210, FAR = 1150; // m: a square of forest, and how far away it is drawn in detail or at all
/** The canopy, in squares, so that only what is near and in view costs anything. */
class Canopy {
  constructor(parent, trees) {
    const tiles = new Map(), fine = crownShape(1), rough = crownShape(0), stem = new THREE.CylinderGeometry(0.5, 1, 1, 5, 1, true); stem.translate(0, 0.5, 0);
    const leaves = mat(0xffffff), bark = mat(0x7d6a54), shades = [0x3f7a3a, 0x4f8a3c, 0x2f6a3c, 0x5f9440, 0x3a7348, 0x77a044], rare = [0xe0b83c, 0xd9724a, 0xc9d06a];
    for (const t of trees) { if (t[4] === PALM) continue; const k = `${Math.floor(t[0] / TILE)},${Math.floor(t[1] / TILE)}`; tiles.has(k) ? tiles.get(k).push(t) : tiles.set(k, [t]); }
    this.tiles = [...tiles.values()].map(list => {
      const n = list.length, near = new THREE.InstancedMesh(fine, leaves, n), far = new THREE.InstancedMesh(rough, leaves, n), stems = new THREE.InstancedMesh(stem, bark, n);
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
      let x = 0, z = 0;
      list.forEach(([a, b, h, y, r], i) => {
        const luck = hash(Math.round(a), Math.round(b)); x += a / n; z += b / n;
        m.compose(v.set(a, y + h * 0.72, b), q.setFromAxisAngle(up, luck * 6.283), s.set(r * 1.22, h * 0.3, r * 1.22)); near.setMatrixAt(i, m); far.setMatrixAt(i, m);
        // Now and then a tree in flower.
        c.set(luck > 0.985 ? rare[Math.floor(luck * 9973) % 3] : shades[Math.floor(luck * 7919) % 6]).offsetHSL((noise(a / 90, b / 90) - 0.5) * 0.05, 0, (h - 27) * 0.004); near.setColorAt(i, c); far.setColorAt(i, c);
        m.compose(v.set(a, y - 1, b), q, s.set(0.45 + h * 0.012, h * 0.7 + 1, 0.45 + h * 0.012)); stems.setMatrixAt(i, m);
      });
      near.castShadow = near.receiveShadow = stems.castShadow = true; parent.add(near, far, stems);
      return { x, z, near, far, stems };
    });
  }
  update(at) {
    for (const t of this.tiles) { const d = Math.hypot(t.x - at.x, t.z - at.z); t.near.visible = t.stems.visible = d < FINE; t.far.visible = d >= FINE && d < FAR; }
  }
}
function palms(trees) {
  const g = new THREE.Group(), n = trees.length, trunk = new THREE.CylinderGeometry(0.16, 0.26, 1, 6); trunk.translate(0, 0.5, 0);
  const pos = []; for (let i = 0; i < 8; i++) { const a = i * 0.785, s = Math.sin(a), c = Math.cos(a), w = 0.17, p = (r, y, o) => [c * r - s * o, y, s * r + c * o]; pos.push(...p(0, 0, 0), ...p(0.55, 0.16, w), ...p(0.55, 0.16, -w), ...p(0.55, 0.16, w), ...p(1.05, -0.24, 0), ...p(0.55, 0.16, -w)); }
  const leaf = new THREE.BufferGeometry(); leaf.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); leaf.computeVertexNormals();
  const a = new THREE.InstancedMesh(trunk, mat(0x9a8160), n), b = new THREE.InstancedMesh(leaf, mat(0x6fa445, { side: THREE.DoubleSide }), n), m = new THREE.Matrix4();
  trees.forEach(([x, z, h, y], i) => { a.setMatrixAt(i, m.makeScale(1, h, 1).setPosition(x, y, z)); b.setMatrixAt(i, m.makeRotationY(i * 1.7).scale(new THREE.Vector3(4, 4, 4)).setPosition(x, y + h, z)); });
  g.add(a, b); return cast(g);
}
/** Ferns and low leaves around the edges of the clearings. */
function ferns(spots) {
  const cone = new THREE.ConeGeometry(1, 1, 5); cone.translate(0, 0.4, 0);
  const m = new THREE.InstancedMesh(cone, mat(0xffffff), spots.length), t = new THREE.Matrix4(), c = new THREE.Color();
  spots.forEach(([x, z, s], i) => { m.setMatrixAt(i, t.makeScale(s * 1.3, s, s * 1.3).setPosition(x, landHeight(x, z), z)); m.setColorAt(i, c.set([0x5d9440, 0x467f3a, 0x7ea64a][i % 3])); });
  m.receiveShadow = true; return m;
}

export class JungleView {
  constructor() {
    this.group = new THREE.Group(); this.socks = [];
    this.tones = { haze: 0xd3e2d6, zenith: 0x5d9fb4, sun: 0xfff0cf, above: 0xd6ead8, below: 0x5c6b45, near: 200, far: 1250, dust: 0xc7b184 };
    const g = this.group, floor = paint(0x55703a), moss = paint(0x456534), earth = paint(EARTH), grass = paint(0x8fa650), sand = paint(0xae9560), mud = paint(0x8a6a42), rock = paint(0x86877c), pale = paint(0xa9a797);
    const cleared = [[POST, 50], [YARD, 42], [CLEARING, 24], [DIG, 13], ...Object.values(VILLAGES).map(v => [v, v.clear - 4])];
    g.add(landMesh(JUNGLE, (c, x, y, z, steep) => {
      const n = hash(Math.round(x), Math.round(z));
      if (y < 0.5) return c.copy(y < WATER ? mud : sand).offsetHSL(0, 0, (n - 0.5) * 0.03);
      c.copy(floor).lerp(moss, n);
      for (const [p, r] of cleared) { const d = Math.hypot(x - p.x, z - p.z); if (d < r) c.copy(d < r * 0.55 + 6 * n ? earth : grass); }
      if (steep > 10) c.copy(rock).lerp(pale, n); // too steep for soil
      c.offsetHSL(0, 0, (n - 0.5) * 0.04);
    }));
    this.canopy = new Canopy(g, JUNGLE.trees); g.add(palms(JUNGLE.trees.filter(t => t[4] === PALM)));
    const low = []; for (const [p, r] of cleared) for (let i = 0; i < r * 3; i++) { const a = hash(i, r) * 6.283, d = r + (hash(r, i) - 0.2) * 14, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (landHeight(x, z) > 0.5 && groundHeight(x, z) < landHeight(x, z) + 0.1 && !FORMS.some(f => Math.abs(f.x - x) < 6 && Math.abs(f.z - z) < 6)) low.push([x, z, 0.8 + 1.3 * hash(i, i + r)]); }
    g.add(ferns(low));
    const river = new THREE.Mesh(new THREE.PlaneGeometry(2150, 1700), mat(0x9a7b4c, { transparent: true, opacity: 0.93 })); river.rotation.x = -Math.PI / 2; river.position.set(225, WATER, 0); g.add(river);
    this.falls(); this.temple(); this.buildings(); this.site(); this.weather(); this.jobs = new JungleJobsView(g); this.homes = new HomesView(g); this.yard = new YardView(g); this.clearing = new ClearingView(g);
  }

  /** The creek crosses the high ground and drops into the gorge. */
  falls() {
    const g = this.group, x = creekX(FALLS.z), top = 71, path = [];
    for (let z = -845; z <= FALLS.z - 6; z += 6) path.push({ x: creekX(z), z });
    put(g, box(LEDGE.w, 0.3, LEDGE.water - FALLS.z + 8, mat(0x9a7b4c)), x, top + 0.35, (LEDGE.water + FALLS.z - 8) / 2);
    g.add(ribbon(path, 15, overlay(0x9a7b4c), 0.5));
    this.sheet = new THREE.Mesh(new THREE.PlaneGeometry(LEDGE.w + 1.5, top - WATER + 1), new THREE.MeshBasicMaterial({ color: 0xdde9e2, transparent: true, opacity: 0.9, side: THREE.DoubleSide })); put(g, this.sheet, x, (top + WATER) / 2 + 0.6, LEDGE.water);
    this.mist = new Puffs(g, 60, 0xf3f7f2, 14, 0.4, true); this.foot = { x, z: LEDGE.water + 4 };
  }

  temple() {
    const g = this.group, list = [], s = JUNGLE.solids.filter(s => s.name === 'the temple'), y = TEMPLE.y, front = z => TEMPLE.z + z;
    s.forEach((s, i) => {
      if (s.kind !== 'step') return;
      list.push([s.x, y + TEMPLE.rise * i - 1, s.z, s.w, TEMPLE.rise + 1, s.d, STONE[i % 3]], [s.x, s.top - 0.7, s.z, s.w + 0.7, 0.7, s.d + 0.7, 0xa3a28d]);
      // Moss creeps over the ledges.
      for (let k = 0; k < 7; k++) { const a = hash(i, k) - 0.5, side = k % 4, e = s.w / 2 - 1.2; list.push([s.x + (side < 2 ? a * s.w * 0.8 : (side === 2 ? e : -e)), s.top - 0.05, s.z + (side < 2 ? (side ? e : -e) : a * s.w * 0.8), 2.5 + 3 * hash(k, i), 0.18, 2.4, 0x55803e]); }
    });
    const t = s.at(-1), h = y + TEMPLE.rise * TEMPLE.steps; list.push([t.x, h, t.z, 8, 4, 8, STONE[0]], [t.x, h + 4, t.z, 9, 1, 9, 0xa3a28d], [t.x, h, t.z + 4.02, 2.4, 3, 0.2, C.dark]);
    // The stairs run up the south side.
    const run = 3.5 / TEMPLE.rise; for (let k = 0; k < TEMPLE.steps * 5; k++) { const up = (k + 1) * TEMPLE.rise / 5; list.push([TEMPLE.x, y, front(TEMPLE.wide / 2 + 1.5 - up * run), 7, up, 0.9, k % 2 ? 0xa3a28d : 0x989783]); }
    // The dig: trenches, tarps and a table.
    const d = DIG, dy = DIG.y; list.push([d.x - 14, dy, d.z + 1, 5, 0.25, 7, 0x7c5a38], [d.x - 14, dy + 2.6, d.z + 1, 6, 0.14, 8, 0x2f7e94], [d.x + 13, dy, d.z + 7, 2.4, 0.9, 1.2, C.wood], [d.x + 13.5, dy + 2.6, d.z + 7, 5, 0.14, 5, 0xe8782a]);
    for (const [cx, cz, w, k] of [[-14, 1, 2.7, 3.7], [13.5, 7, 2.2, 2.2]]) for (const a of [-1, 1]) for (const b of [-1, 1]) list.push([d.x + cx + a * w, dy, d.z + cz + b * k, 0.14, 2.6, 0.14, C.wood]);
    g.add(pile(list));
  }

  buildings() {
    const g = this.group, list = [], thatch = [], tin = [];
    for (const s of JUNGLE.solids) {
      if (!['hut', 'school', 'store'].includes(s.kind)) continue;
      const y = landHeight(s.x, s.z), lift = s.kind === 'hut' ? 1.6 : 0.3, wall = s.kind === 'hut' ? TONES[s.tone] : s.kind === 'school' ? 0xe9dcb4 : 0xd8c49a, high = s.top - y - lift - 2.6;
      if (s.kind === 'hut') for (const a of [-1, 1]) for (const b of [-1, 0, 1]) list.push([s.x + a * (s.w / 2 - 0.5), y - 1, s.z + b * (s.d / 2 - 0.5), 0.35, 2.7, 0.35, 0x6b5438]);
      list.push([s.x, y + lift, s.z, s.w, 0.3, s.d + 1.4, 0x8a6b45], [s.x, y + lift, s.z, s.w - 0.8, high, s.d - 0.6, wall], [s.x + s.w * 0.1, y + lift + 0.3, s.z + s.d / 2 - 0.28, 1.2, 2, 0.1, C.dark]);
      for (let k = -1; k <= 1; k += 2) for (const e of [-1, 1]) list.push([s.x + e * (s.w / 2 - 0.38), y + lift + 1.1, s.z + k * s.d * 0.25, 0.1, 1, 1.2, 0x3b4a3c]);
      (s.kind === 'hut' ? thatch : tin).push([s.x, y + lift + high - 0.2, s.z, s.w + 1.6, 2.9, s.d + 1.8]);
    }
    // The yard with waiting loads, a jetty and boats at the post and the fishing village.
    list.push([POST.x + 26, POST.y + 0.02, POST.z + 6, 22, 0.08, 20, 0xb58d5c]);
    for (const [p, from] of [[POST, 1], [VILLAGES.fishers, -1]]) {
      const x = p.x + 4, shore = riverZ(x) - from * 44; for (let k = 0; k < 9; k++) list.push([x, WATER + 1.6, shore + from * k * 2.4, 2.4, 0.2, 2.1, 0x8a6b45], [x - 1, WATER - 3, shore + from * k * 2.4, 0.25, 5, 0.25, 0x6b5438]);
      for (const [dx, k, c] of [[3.6, 12, 0x2f7e94], [-3.4, 15, 0xd9724a], [4, 20, 0xe0a526]]) list.push([x + dx, WATER - 0.2, shore + from * k, 1.5, 0.7, 6, c], [x + dx, WATER + 0.3, shore + from * k, 1.1, 0.3, 5, 0x5a4530]);
    }
    list.push([JUNGLE_SHOP.x, POST.y + 4.2, JUNGLE_SHOP.z + 13, 8, 0.3, 7, 0x6f8f86], [JUNGLE_SHOP.x - 2, POST.y, JUNGLE_SHOP.z + 14, 3, 1.3, 1, 0xe0a526]); for (const a of [-3.5, 3.5]) for (const b of [10, 16]) list.push([JUNGLE_SHOP.x + a, POST.y, JUNGLE_SHOP.z + b, 0.25, 4.3, 0.25, C.wood]);
    // Rows of crops at the hill farm, a flag at the school.
    const v = VILLAGES; for (let i = 0; i < 6; i++) list.push([v.hills.x + 24, landHeight(v.hills.x + 24, v.hills.z - 8), v.hills.z - 14 + i * 2.6, 13, 0.9, 1, 0x86a83f]);
    list.push([v.school.x - 13, v.school.y, v.school.z + 12, 0.16, 8, 0.16, C.cream], [v.school.x - 12, v.school.y + 6.6, v.school.z + 12, 2, 1.2, 0.08, 0xe0a526]);
    g.add(pile(list), gables(thatch, THATCH), gables(tin, 0x9c5a3c));
    for (const p of [POST, YARD]) { put(g, padDecal(), p.x, p.y + 0.1, p.z); this.sock(p.x - 13, p.z - 14, p.y); }
    put(g, shopDecal(), JUNGLE_SHOP.x, JUNGLE_SHOP.y + 0.11, JUNGLE_SHOP.z); for (const p of Object.values(v)) this.sock(p.x + 13, p.z - 13, p.y);
    this.folk = Object.values(v).map(p => { const o = put(g, new THREE.Group(), p.x, p.y, p.z); [0xd9724a, 0x2f7e94, 0xf2c230, 0xe6d3a8].forEach((c, i) => { put(o, person(c), 13 + (i % 2) * 1.3, 0, -3 + i * 1.4).rotation.y = -1.6; }); return cast(o); });
  }

  site() {
    const g = this.group, list = [], c = CHUTE, m = JUNGLE.solids.find(s => s.kind === 'mixer'), y = c.y;
    list.push([c.x, y + 0.02, c.z, 9, 0.08, 9, 0x9b9a94]);
    for (const a of [-2, 2]) for (const b of [-2, 2]) list.push([m.x + a, y, m.z + b, 0.35, 5, 0.35, C.dark]);
    list.push([m.x, y + 5, m.z, 5, 0.3, 5, C.dark], [m.x - 5, y, m.z, 3, 1.6, 4, 0xc9b48a], [m.x - 5, y, m.z - 5, 3, 1, 3, 0x8a8678]);
    g.add(pile(list)); this.drum = new THREE.Group(); const d = this.drum; put(d, cyl(1.9, 1.3, 2.4, mat(0xe0a526), 9)); put(d, cyl(1.94, 1.94, 0.4, mat(C.red), 9), 0, 0.3, 0); put(g, cast(d), m.x, y + 7.2, m.z); d.rotation.x = 0.5;
    const chute = new THREE.Group(); beam(chute, [m.x, y + 5.6, m.z + 2], [m.x, y + 3.4, m.z + 5.6], 0.7, mat(0x9aa5a8)); g.add(cast(chute));
    // Three piers, each wrapped in timber until the concrete is in.
    const legs = []; this.fills = FORMS.map(f => {
      const base = Math.max(-6, landHeight(f.x, f.z) - 1), w = f.w; legs.push([f.x, base, f.z, w - 1.2, f.top - 3.2 - base, w - 1.2, 0xa9a79d], [f.x, f.top - 3.6, f.z, w + 2.2, 0.25, w + 2.2, C.wood]);
      for (const s of [-1, 1]) legs.push([f.x + s * (w / 2 - 0.15), f.top - 3.4, f.z, 0.3, 3.6, w, 0xc48a4a], [f.x, f.top - 3.4, f.z + s * (w / 2 - 0.15), w, 3.6, 0.3, 0xd59a55]);
      for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) legs.push([f.x + a * 1.3, f.top - 3.4, f.z + b * 1.3, 0.09, 4.1, 0.09, 0x9c5a3c]);
      return put(g, box(w - 0.6, 1, w - 0.6, mat(0xb9b7ad)), f.x, f.top - 3.4, f.z);
    }); g.add(pile(legs));
    this.workers = FORMS.map(f => { const o = put(g, new THREE.Group(), f.x, f.top - 3.35, f.z); for (const s of [-1, 1]) put(o, person(s > 0 ? 0xe8782a : 0xf2c230), s * 3.2, 0, 2.4 * s).rotation.y = s * 1.57; return cast(o); });
    this.deck = new THREE.Group(); const span = FORMS[2].x - FORMS[0].x + 34, road = pile([[BRIDGE.x, FORMS[1].top + 0.2, BRIDGE.z, span, 0.9, 6, 0xb9b7ad], ...[-1, 1].map(s => [BRIDGE.x, FORMS[1].top + 1.1, BRIDGE.z + s * 2.8, span, 0.9, 0.25, C.red])]); this.deck.add(road);
    const ramp = s => pile(Array.from({ length: 8 }, (_, i) => { const x = BRIDGE.x + s * (span / 2 + 1.5 + i * 3), top = FORMS[1].top + 1.1 - i * 0.75; return [x, landHeight(x, BRIDGE.z) - 1, BRIDGE.z, 3.2, Math.max(0.2, top - landHeight(x, BRIDGE.z) + 1), 6, EARTH]; })); this.deck.add(ramp(-1), ramp(1)); g.add(this.deck);
    this.gray = new Puffs(g, 90, 0xa9a79d, 0.7, 0.95);
  }

  weather() {
    const g = this.group, n = 420, p = new Float32Array(n * 6), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.drops = Array.from({ length: n }, () => ({ x: rnd(60), y: Math.random() * 34, z: rnd(60) }));
    this.streaks = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xdfe9ec, transparent: true, opacity: 0.4, depthWrite: false, fog: false })); this.streaks.frustumCulled = false; g.add(this.streaks);
    // From outside, a downpour is a gray curtain under a dark cloud.
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64; const c = cv.getContext('2d'), fade = c.createLinearGradient(0, 0, 0, 64); fade.addColorStop(0, 'rgba(255,255,255,1)'); fade.addColorStop(0.75, 'rgba(255,255,255,.75)'); fade.addColorStop(1, 'rgba(255,255,255,0.1)'); c.fillStyle = fade; c.fillRect(0, 0, 64, 64);
    c.globalCompositeOperation = 'destination-out'; for (let x = 0; x < 64; x += 3) { c.fillStyle = `rgba(0,0,0,${0.35 * hash(x, 2)})`; c.fillRect(x, 0, 3, 64); }
    const map = new THREE.CanvasTexture(cv); map.wrapS = THREE.RepeatWrapping; map.repeat.x = 4;
    const puff = crownShape(1);
    this.cells = [0, 1].map(k => {
      const o = put(g, new THREE.Group()), r = CELL_R * 0.8, m = new THREE.MeshBasicMaterial({ color: 0x74868c, map, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false, fog: false });
      for (const k of [1.05, 0.88, 0.7, 0.5]) put(o, new THREE.Mesh(new THREE.CylinderGeometry(r * k, r * k * 0.92, 330, 24, 1, true), m), 0, 155, 0); // several, so the edge is soft
      const dark = new THREE.MeshLambertMaterial({ color: 0x7c8a92, flatShading: true, fog: false, transparent: true });
      for (let i = 0; i < 7; i++) { const a = i * 0.9 + k, d = i ? r * 0.62 : 0, b = new THREE.Mesh(puff, dark); b.scale.set(r * (0.62 + 0.2 * hash(i, k)), 46 + 26 * hash(k, i), r * (0.62 + 0.2 * hash(i, k + 2))); put(o, b, Math.cos(a) * d, 338 + 14 * hash(i, 5), Math.sin(a) * d); }
      o.userData = { m, dark }; return o;
    });
  }
  sock(x, z, y) {
    put(this.group, cast(cyl(0.12, 0.16, 7, mat(C.dark), 6)), x, y + 3.5, z);
    const s = cast(windsock()); put(this.group, s, x, y + 6.8, z); this.socks.push(s);
  }

  update(game, dt) {
    const t = game.time, h = game.heli, f = game.field, rain = game.rain; this.canopy.update(h); this.jobs.update(game, dt); this.homes.update(game); this.yard.update(game); this.clearing.update(game);
    if (dt && Math.hypot(h.x - this.foot.x, h.z - this.foot.z) < 700 && Math.random() < dt * 14) this.mist.add({ life: 3 + Math.random() * 2, x: this.foot.x + rnd(18), y: WATER + 2, z: this.foot.z + rnd(6), vx: rnd(3), vy: 2.5 + Math.random() * 3, vz: 1 + Math.random() * 3 });
    this.mist.update(dt, 0, game.wind); const behind = h.z < LEDGE.water + 3 && Math.abs(h.x - LEDGE.x) < 12 && h.y < 71 && h.y > LEDGE.y - 4; // from behind the water one looks out through it
    this.clear = (this.clear ?? 1) + ((behind ? 0.3 : 1) - (this.clear ?? 1)) * Math.min(1, (dt || 0.016) * 3); this.sheet.material.opacity = (0.82 + 0.1 * Math.sin(t * 9)) * this.clear;

    // The bridge site.
    const pouring = game.current?.kind === 'pour', built = game.did('bridge') && !pouring; this.deck.visible = built; this.drum.rotation.y += dt * (pouring ? 1.6 : 0.3);
    this.fills.forEach((m, i) => { const k = built ? 1 : pouring ? f.forms[i].fill / POUR_NEED : 0; m.visible = k > 0; m.scale.y = Math.max(0.01, 3.3 * k); m.position.y = FORMS[i].top - 3.4 + 1.65 * k; }); this.workers.forEach(w => { w.visible = !built; });
    if (pouring && dt && f.open) { const c = game.cargo[0]; for (let i = 0; i < 3; i++) this.gray.add({ life: 1.4, x: c.x + rnd(0.5), y: c.y, z: c.z + rnd(0.5), vx: c.vx + rnd(0.8), vy: c.vy - 1, vz: c.vz + rnd(0.8), stop: f.into ? FORMS.find(o => o.x === f.into.x).top - 2 : -99 }); }
    for (const o of this.gray.p) if (o.life > 0 && (o.y < o.stop || o.y < landHeight(o.x, o.z))) o.life = 0; this.gray.update(dt, 9.8);

    // Rain: streaks around the camera's side of the helicopter, and the curtains further off.
    const wet = Math.min(1, rain.here * 1.2), p = this.streaks.geometry.attributes.position; this.streaks.visible = wet > 0.03 && T.rainThick > 0; this.streaks.material.opacity = 0.5 * wet;
    if (this.streaks.visible) { this.drops.forEach((d, i) => { d.y -= dt * 34; if (d.y < 0) Object.assign(d, { x: rnd(60), y: d.y % 34 + 34, z: rnd(60) }); const x = h.x + d.x + game.wind.x * d.y * 0.03, y = h.y - 9 + d.y, z = h.z + d.z + game.wind.z * d.y * 0.03; p.setXYZ(i * 2, x, y, z); p.setXYZ(i * 2 + 1, x + game.wind.x * 0.04, y + 1.5, z + game.wind.z * 0.04); }); this.streaks.geometry.setDrawRange(0, Math.floor(this.drops.length * wet) * 2); p.needsUpdate = true; }
    this.cells.forEach((o, i) => { const c = rain.cells[i]; o.visible = !!c && T.rainThick > 0; if (!c) return; o.position.set(c.x, 0, c.z); const d = Math.hypot(c.x - h.x, c.z - h.z), show = Math.min(1, Math.max(0, (d - CELL_R * 0.75) / 70)) * Math.min(1, Math.max(0, (1500 - d) / 500)); o.userData.m.opacity = 0.24 * show; o.userData.dark.opacity = Math.min(1, show * 1.2); o.visible = show > 0.01; });
  }
}
