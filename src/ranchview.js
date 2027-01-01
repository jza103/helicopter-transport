// Draws the ranch in the meadow: the pen with its gate and shed, the goats, their farmer, and grass that bends in the rotor wind,
// which shows how far that wind reaches. One goat is posed after the other, and all of them are drawn together, piece by piece.
import * as THREE from '../vendor/three.min.js';
import { C, mat, box, cyl, put, cast, beam, settle } from './parts.js';
import { RANCH, SHED, groundHeight, ranchAt } from './terrain.js';
import { hash } from './world.js';
import { PLACES, inNeed } from './calls.js';
import { boxAt } from './errands.js';
import { COUNT, LIE, penned, reachOf, scattered } from './goats.js';
import { Someone } from './callsview.js';
import { valleyPaint } from './landview.js';

const { sin, cos, max, min, PI } = Math, TURN = PI * 2;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), ease = v => { const k = clamp(v); return k * k * (3 - 2 * k); };
const YAW = Math.atan2(RANCH.ux, RANCH.uz), ALL = COUNT + 1, SEEN = 400, GRASS = 400; // the kid comes last; m from which goats and grass are drawn

/* ---- The goat ---- */
// Colors that differ from goat to goat are named, all others are fixed.
const COAT = 'coat', NECK = 'neck', SOCK = 'sock', BLAZE = 'blaze', NAMES = [COAT, NECK, SOCK, BLAZE];
/** A faceted tube through sections of [z, y, half width, half height, color], as loose triangles. */
function tube(list, n) {
  const out = [], pt = (q, i) => { const a = (i + 0.5) / n * TURN; return [cos(a) * q[2], q[1] + sin(a) * q[3], q[0]]; }, tri = (k, ...v) => out.push({ k, v });
  for (let j = 0; j < list.length - 1; j++) for (let i = 0; i < n; i++) { const a = list[j], b = list[j + 1]; tri(a[4], pt(a, i), pt(a, i + 1), pt(b, i)); tri(a[4], pt(b, i), pt(a, i + 1), pt(b, i + 1)); }
  const e = list.at(-1), o = list[0]; for (let i = 0; i < n; i++) { tri(e[4], pt(e, i), pt(e, i + 1), [0, e[1], e[0]]); tri(o[4], pt(o, i + 1), pt(o, i), [0, o[1], o[0]]); }
  return out;
}
/** Any other shape as triangles in one color. */
function lump(geo, k, x, y, z, rx = 0) {
  const p = (geo.index ? geo.toNonIndexed() : geo).rotateX(rx).translate(x, y, z).attributes.position, at = i => [p.getX(i), p.getY(i), p.getZ(i)];
  return Array.from({ length: p.count / 3 }, (_, i) => ({ k, v: [at(i * 3), at(i * 3 + 1), at(i * 3 + 2)] }));
}
const down = list => list.map(({ k, v }) => ({ k, v: v.map(([x, y, z]) => [x, -z, y]) })); // from along +z to hanging down
const swing = (list, a) => list.map(({ k, v }) => ({ k, v: v.map(([x, y, z]) => [x * cos(a) + z * sin(a), y, z * cos(a) - x * sin(a)]) }));
const HORN = 0x6a5d50, DARK = 0x2c2622, PINK = 0xd9a08c, PUPIL = 0x14100e, BEARD = 0xe6dcc8;
function headShape() {
  const list = tube([[-0.08, 0.03, 0.06, 0.07, NECK], [0, 0.035, 0.088, 0.092, NECK], [0.1, 0.015, 0.078, 0.08, BLAZE], [0.22, -0.015, 0.054, 0.056, BLAZE], [0.285, -0.025, 0.046, 0.044, PINK], [0.305, -0.028, 0.03, 0.03, PINK]], 8), pts = [[0, 0, 0.026], [-0.05, 0.09, 0.024], [-0.13, 0.15, 0.019], [-0.22, 0.16, 0.012], [-0.28, 0.13, 0.004]];
  for (const q of [-1, 1]) {
    for (let i = 0; i < 4; i++) { const a = pts[i], e = pts[i + 1]; list.push(...lump(new THREE.CylinderGeometry(e[2], a[2], Math.hypot(e[0] - a[0], e[1] - a[1]) + 0.008, 5), HORN, q * (0.042 + 0.016 * i), 0.1 + (a[1] + e[1]) / 2, (a[0] + e[0]) / 2, Math.atan2(e[0] - a[0], e[1] - a[1]))); }
    list.push(...lump(new THREE.IcosahedronGeometry(0.021, 0), 0xd8a63a, q * 0.078, 0.045, 0.075), ...lump(new THREE.BoxGeometry(0.008, 0.01, 0.024), PUPIL, q * 0.0965, 0.045, 0.079), ...lump(new THREE.BoxGeometry(0.012, 0.01, 0.01), PUPIL, q * 0.02, -0.012, 0.302));
  }
  return list;
}
const ear = tube([[0, 0, 0.022, 0.016, NECK], [0.07, 0, 0.042, 0.014, NECK], [0.15, -0.004, 0.028, 0.01, NECK], [0.19, -0.006, 0.005, 0.005, NECK]], 5), thigh = hind => down(tube([[0, 0, hind ? 0.085 : 0.07, hind ? 0.12 : 0.085, COAT], [0.14, hind ? -0.01 : 0, 0.058, hind ? 0.085 : 0.06, COAT], [0.34, hind ? -0.05 : 0, 0.034, 0.038, SOCK]], 6));
const PIECES = {
  body: tube([[-0.5, 0.05, 0.07, 0.09, COAT], [-0.46, 0.03, 0.15, 0.17, COAT], [-0.28, 0, 0.2, 0.215, COAT], [-0.02, -0.03, 0.225, 0.235, COAT], [0.2, 0, 0.195, 0.225, NECK], [0.38, 0.03, 0.15, 0.2, NECK], [0.46, 0.06, 0.08, 0.12, NECK]], 9),
  tail: tube([[0, 0, 0.045, 0.04, COAT], [-0.09, 0.05, 0.05, 0.035, COAT], [-0.17, 0.11, 0.015, 0.012, COAT]], 5),
  neck: tube([[-0.03, -0.01, 0.1, 0.135, NECK], [0.12, 0, 0.1, 0.125, NECK], [0.34, 0.01, 0.078, 0.09, NECK], [0.43, 0.01, 0.06, 0.07, NECK]], 8),
  head: headShape(),
  jaw: [...tube([[0, 0, 0.045, 0.025, NECK], [0.12, -0.005, 0.036, 0.024, BLAZE], [0.2, -0.002, 0.026, 0.018, BLAZE]], 6), ...tube([[0.09, -0.02, 0.024, 0.02, BEARD], [0.11, -0.07, 0.02, 0.018, BEARD], [0.09, -0.15, 0.004, 0.004, BEARD]], 5)],
  earL: swing(ear, -1.35), earR: swing(ear, 1.35), front: thigh(false), back: thigh(true),
  shin: down(tube([[0, 0, 0.034, 0.038, SOCK], [0.18, 0, 0.025, 0.026, SOCK], [0.27, 0, 0.034, 0.036, SOCK], [0.3, -0.006, 0.037, 0.046, DARK], [0.35, -0.012, 0.042, 0.055, DARK]], 6)),
};
const LEGS = [[-0.11, 0.29, 0], [0.11, 0.29, 0], [-0.12, -0.33, 1], [0.12, -0.33, 1]];
const COATS = [[0xe9dfcc, 0xe9dfcc, 0xcfc2ab], [0x8a5a38, 0x6b432a, 0x2f2620], [0xe9dfcc, 0x8a5a38, 0xcfc2ab], [0x4a3a31, 0x3a2d27, 0x2a211d], [0xc79a68, 0xa97c4f, 0x5a4030], [0xb9aea0, 0x6f655c, 0x4b443e], [0xe9dfcc, 0x3a2d27, 0xe9dfcc]];
/** How each goat looks. A little larger than life, to be seen from the air. The first has the bell, the last is the kid. */
const LOOKS = Array.from({ length: ALL }, (_, i) => {
  if (!i) return { size: 1.4, paint: [0xf0e7d6, 0xa5663f, 0xe6dac4, 0xf5ecdc] };
  const [a, b, c] = i === COUNT ? [0xe9dfcc, 0x8a5a38, 0x8a5a38] : COATS[Math.floor(hash(i, 5) * 6.99)];
  return { size: i === COUNT ? 0.66 : 1.25 * (i % 7 === 4 ? 0.68 : 0.95 + hash(i, 4) * 0.22), paint: [a, b, c, i === COUNT ? 0xe9dfcc : b] };
});
/** One kind of piece for every goat. `per` says how many of it a goat has. */
function herdMesh(list, per, material) {
  const pos = [], col = [], kind = [], c = new THREE.Color();
  for (const { k, v } of list) { const n = NAMES.indexOf(k); c.set(n < 0 ? k : 0xffffff); for (const p of v) { pos.push(...p); col.push(c.r, c.g, c.b); kind.push(n); } }
  const g = new THREE.BufferGeometry(), set = (name, a, n) => g.setAttribute(name, new THREE.Float32BufferAttribute(a, n)); set('position', pos, 3); set('color', col, 3); set('kind', kind, 1); g.computeVertexNormals();
  NAMES.forEach((name, n) => { const a = new Float32Array(ALL * per * 3); for (let i = 0; i < ALL * per; i++) c.set(LOOKS[Math.floor(i / per)].paint[n]).toArray(a, i * 3); g.setAttribute(`${name}Of`, new THREE.InstancedBufferAttribute(a, 3)); });
  const m = new THREE.InstancedMesh(g, material, ALL * per); m.frustumCulled = false; m.receiveShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); return m;
}
function goatMat() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = s => { s.vertexShader = `attribute float kind; ${NAMES.map(n => `attribute vec3 ${n}Of;`).join(' ')}\n${s.vertexShader.replace('#include <color_vertex>', `#include <color_vertex>
    if (kind > 2.5) vColor.rgb = blazeOf; else if (kind > 1.5) vColor.rgb = sockOf; else if (kind > 0.5) vColor.rgb = neckOf; else if (kind > -0.5) vColor.rgb = coatOf;`)}`; };
  return m;
}
class Herd {
  constructor(scene) {
    const m = goatMat(), joint = (p, x, y, z) => put(p, new THREE.Object3D(), x, y, z);
    this.mesh = Object.fromEntries(Object.entries(PIECES).map(([name, list]) => [name, herdMesh(list, { front: 2, back: 2, shin: 4 }[name] ?? 1, m)])); for (const [name, o] of Object.entries(this.mesh)) { o.castShadow = !/tail|jaw|ear/.test(name); scene.add(o); }
    const root = (this.root = new THREE.Object3D()); root.rotation.order = 'YXZ'; const body = joint(root, 0, 0.74, 0), tail = joint(body, 0, 0.13, -0.46), neck = joint(body, 0, 0.07, 0.34), head = joint(neck, 0, 0.02, 0.38), jaw = joint(head, 0, -0.05, 0.06); neck.rotation.order = head.rotation.order = 'YXZ';
    const ears = [-1, 1].map(q => joint(head, q * 0.08, 0.055, -0.02)), legs = LEGS.map(([x, z, hind]) => { const up = joint(body, x, -0.06, z); return { up, lo: joint(up, 0, -0.33, hind ? -0.05 : 0), hind }; }); this.rig = { body, tail, neck, head, jaw, ears, legs };
    // The red collar and the bell of the first one.
    this.collar = new THREE.Group(); this.collar.matrixAutoUpdate = false; scene.add(this.collar);
    const ring = put(this.collar, new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.026, 6, 14), mat(C.red)), 0, 0, 0.2); ring.scale.y = 1.16; this.bell = put(this.collar, new THREE.Group(), 0, -0.13, 0.2); put(this.bell, cyl(0.026, 0.055, 0.09, mat(0xe0b040, { emissive: 0x3a2800 }), 8), 0, -0.045, 0); cast(this.collar);
  }
  /** p: graze, chew, look, run, phase, alert, hop, fall, baa, sway. */
  pose(i, x, y, z, yaw, p) {
    const { body, tail, neck, head, jaw, ears, legs } = this.rig, { run: r = 0, graze: gr = 0, alert: al = 0, chew: ch = 0, look = 0, hop = 0, fall = 0 } = p, ph = (p.phase ?? 0) * TURN, size = LOOKS[i].size;
    this.root.position.set(x, y + hop + 0.2 * size * fall, z); this.root.rotation.set(0, yaw, (i % 2 ? 1.5 : -1.5) * fall + (p.sway ?? 0)); this.root.scale.setScalar(size);
    body.position.y = 0.74 - 0.03 * gr + r * 0.07 * max(0, sin(ph + 0.5)); body.rotation.x = 0.05 * gr + r * 0.13 * cos(ph + 0.4);
    neck.rotation.x = -0.95 + 2.02 * gr - 0.12 * al + r * (0.3 - 0.1 * cos(ph)) + 0.02 * sin(ch * 2); neck.rotation.y = look * 0.55;
    head.rotation.x = 1.05 - 1.1 * gr + 0.05 * al - r * 0.28 + 0.03 * sin(ch * TURN) * (1 - al); head.rotation.y = look * 0.5; head.rotation.z = look * 0.12;
    jaw.rotation.x = 0.05 + 0.1 * (0.5 + 0.5 * sin(ch * TURN)) * (1 - al) + 0.5 * (p.baa ?? 0); jaw.position.x = 0.012 * cos(ch * TURN) * (1 - al);
    ears.forEach((e, n) => { const q = n ? 1 : -1; e.rotation.z = q * (-0.35 + 0.75 * al - 0.3 * r); e.rotation.y = q * (-0.15 - 0.45 * al + r * 0.5); });
    tail.rotation.x = 0.5 * al + 0.4 * r; tail.rotation.y = 0.5 * sin(ch * 9) * (1 - al) * (sin(ch * 0.7) > 0.5 ? 1 : 0);
    legs.forEach((l, n) => { const q = ph + (l.hind ? 0 : 2.5) + (n % 2 ? 0.55 : 0); l.up.rotation.x = r * (-0.72 * sin(q) + (l.hind ? 0.05 : -0.05)) - body.rotation.x * (1 - r) - (l.hind ? 0 : 0.12 * gr * (n % 2 ? 1 : -1)) + fall * (l.hind ? 0.35 : -0.35) + (p.dangle ?? 0) * (l.hind ? -0.5 : 0.4); l.lo.rotation.x = r * 0.95 * max(0, cos(q) + 0.1) * (l.hind ? 1 : 1.15) + (p.dangle ?? 0) * 0.6; });
    this.root.updateMatrixWorld(true);
    const m = this.mesh, set = (o, n, j) => o.setMatrixAt(n, j.matrixWorld);
    set(m.body, i, body); set(m.tail, i, tail); set(m.neck, i, neck); set(m.head, i, head); set(m.jaw, i, jaw); set(m.earL, i, ears[0]); set(m.earR, i, ears[1]);
    legs.forEach((l, n) => { set(l.hind ? m.back : m.front, i * 2 + n % 2, l.up); set(m.shin, i * 4 + n, l.lo); });
    if (!i) { this.collar.matrix.copy(neck.matrixWorld); this.collar.matrixWorldNeedsUpdate = true; this.bell.rotation.set(-neck.rotation.x - body.rotation.x + r * 0.7 * sin(ph + 1), 0, r * 0.4 * sin(ph)); }
  }
  hide(i) { this.root.scale.setScalar(0); this.root.updateMatrixWorld(true); const m = this.mesh, zero = this.root.matrixWorld; for (const [name, per] of [['body', 1], ['tail', 1], ['neck', 1], ['head', 1], ['jaw', 1], ['earL', 1], ['earR', 1], ['front', 2], ['back', 2], ['shin', 4]]) for (let n = 0; n < per; n++) m[name].setMatrixAt(i * per + n, zero); }
  done() { for (const o of Object.values(this.mesh)) o.instanceMatrix.needsUpdate = true; }
}

/* ---- Grass ---- */
/** Tufts that lean away from the helicopter in waves, as far as goats feel its wind. */
function grass(wind) {
  const pos = [], nor = [], col = [], n = 6500;
  for (let i = 0; i < 3; i++) { const a = i * 2.1, h = 1 - 0.2 * i, lean = 0.3, v = [[-0.14, 0], [0.14, 0], [0, 1]].map(([x, y]) => [x * cos(a) + lean * y * sin(a * 2), y * h, x * sin(a) + lean * y * cos(a * 2)]); for (const p of v) { pos.push(...p); nor.push(0, 1, 0); const b = 0.62 + 0.55 * p[1]; col.push(b * 1.03, b, b * 0.93); } }
  const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3));
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, wind);
    s.vertexShader = `uniform float uT; uniform vec4 uH;\n${s.vertexShader.replace('#include <project_vertex>', `
      vec3 root = instanceMatrix[3].xyz; float tall = length(instanceMatrix[1].xyz), k = position.y * position.y, ph = fract(sin(dot(root.xz, vec2(12.9, 78.2))) * 43758.5) * 6.283;
      vec2 away = root.xz - uH.xz; float d = length(away); away /= max(d, .01);
      float core = smoothstep(0., 4., d) * (1. - smoothstep(uH.w * .6, max(uH.w, .1), d)) * uH.y, wave = .5 + .5 * sin(d * .85 - uT * 13. + 1.5 * sin(atan(away.y, away.x) * 5. + uT * 2.));
      vec2 lean = vec2(.13, .05) * (.7 + sin(uT * 1.3 + root.x * .25 + root.z * .2)) + away * core * (.55 + .75 * wave) + .18 * sin(uT * 31. + ph * 3.) * vec2(cos(ph), sin(ph)) * core;
      float L = length(lean); lean = lean / max(L, .001) * (1. - exp(-L * 1.25)); float q = dot(lean, lean);
      vec4 mvPosition = instanceMatrix * vec4(transformed, 1.); mvPosition.xz += lean * tall * k; mvPosition.y -= tall * position.y * (1. - sqrt(max(0., 1. - q * .85))) * k;
      mvPosition = modelViewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;`)}`;
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
  };
  const o = new THREE.InstancedMesh(g, m, n), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color(), paint = valleyPaint(); let k = 0;
  for (let i = 0; i < n; i++) {
    const x = -84 + hash(i, 11) * 128, z = -112 + hash(i, 12) * 184, y = groundHeight(x, z), edge = clamp(min((x + 84) / 15, (44 - x) / 15, (z + 112) / 15, (72 - z) / 15)); if (y < 1 || hash(i, 13) > edge || Math.hypot(x - SHED.x, z - SHED.z) < 3) continue;
    const h = (0.32 + 0.34 * hash(i, 14)) * (0.6 + 0.4 * edge); M.compose(new THREE.Vector3(x, y - 0.02, z), Q.setFromAxisAngle(up, hash(i, 15) * TURN), new THREE.Vector3(h * 1.3, h, h * 1.3)); o.setMatrixAt(k, M);
    paint(c, Math.floor(x / 10) * 10 + 5, y, Math.floor(z / 10) * 10 + 5, 0); c.offsetHSL((hash(i, 16) - 0.6) * 0.03, 0.04, (hash(i, 17) - 0.45) * 0.09); o.setColorAt(k++, c);
  }
  o.count = k; o.receiveShadow = true; o.computeBoundingSphere(); return o;
}

/* ---- The pen ---- */
function pen(g) {
  const wood = mat(0xb98a5a), pale = mat(0xe8dcc4), red = mat(0xa8402c), at = (s, w, h = 0) => { const p = ranchAt(s, w); return [p.x, groundHeight(p.x, p.z, 0) + h, p.z]; }, { deep, wide, gate, wing } = RANCH;
  const fence = (a, b) => { const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3), q = k => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]; for (let i = 0; i <= n; i++) { beam(g, at(...q(i), -0.3), at(...q(i), 1.45), 0.17, wood); if (i < n) for (const h of [0.45, 0.85, 1.25]) beam(g, at(...q(i), h), at(...q(i + 1), h), 0.1, pale); } };
  for (const s of [-1, 1]) { fence([0, s * gate], [0, s * wide]); fence([0, s * wide], [deep, s * wide]); fence([0, s * gate], [wing[0], s * wing[1]]); } fence([deep, -wide], [deep, wide]);
  const shed = put(g, new THREE.Group(), ...at(24.5, -9)); shed.rotation.y = YAW + PI; put(shed, box(6.4, 2.2, 0.15, red), 0, 1.1, -1.9); for (const x of [-3.2, 3.2]) put(shed, box(0.15, 2.3, 3.8, red), x, 1.15, 0); put(shed, box(7.4, 0.16, 5, mat(0x5b6068)), 0, 2.55, 0).rotation.x = 0.12;
  const hay = mat(0xd9b45a); for (const [s, w, r] of [[24.5, 9, 0.3], [26.3, 10.5, 1.2], [26.2, 8, 0.9]]) { const b = put(g, cyl(0.62, 0.62, 1.2, hay), ...at(s, w, 0.6)); b.rotation.set(0, r, PI / 2); }
  put(g, box(3.4, 0.5, 0.9, pale), ...at(16, 12.6, 0.25)).rotation.y = YAW + PI / 2;
  const door = put(g, new THREE.Group(), ...at(0, -gate)); for (const h of [0.35, 0.7, 1.05, 1.35]) put(door, box(gate * 2 - 0.1, 0.12, 0.08, pale), gate, h, 0); for (const x of [0.1, gate * 2 - 0.15]) put(door, box(0.12, 1.25, 0.12, wood), x, 0.85, 0); beam(door, [0.1, 0.35, 0], [gate * 2 - 0.15, 1.35, 0], 0.08, wood);
  return door;
}

export class RanchView {
  constructor(land) {
    const g = (this.g = put(land, new THREE.Group())); this.gate = pen(g); cast(g); settle(g, { gate: this.gate }); settle(this.gate, {}); this.swing = 0;
    this.near = put(land, new THREE.Group()); this.herd = new Herd(this.near); this.wind = { uT: { value: 0 }, uH: { value: new THREE.Vector4() } }; this.grass = put(land, grass(this.wind));
    this.man = new Someone(this.near, 0x2f6f8f); const straw = mat(0xd9b45a); put(this.man.g, cyl(0.34, 0.34, 0.05, straw), 0, 1.79, 0); put(this.man.g, cyl(0.17, 0.2, 0.16, straw, 10), 0, 1.88, 0);
    this.mark = put(this.near, new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), new THREE.MeshBasicMaterial({ color: 0xffc933 })));
    this.out = scattered(); this.home = penned(); this.life = Array.from({ length: ALL }, (_, i) => ({ graze: 1, alert: 0, run: 0, ph: hash(i, 9) }));
  }
  update(game, dt) {
    const t = game.time, h = game.heli, who = game.walk ?? h, f = game.current?.kind === 'goats' ? game.field : null, d = Math.hypot(who.x + 20, who.z + 30), kid = f?.box && ['ground', 'hand', 'cabin'].includes(f.box.at) ? f.box : null;
    this.grass.visible = d < GRASS; this.near.visible = d < SEEN || !!kid;
    const need = !f && inNeed(game).some(j => j.id === 'goats'), shut = f ? f.shut : !need; this.swing += clamp((shut ? 1 : 0) - this.swing, -dt / 1.2, dt / 1.2); this.gate.rotation.y = YAW + PI + (1 - ease(this.swing)) * 2.6;
    if (!this.near.visible) return;
    const reach = reachOf(game).shy, ground = groundHeight(h.x, h.z), high = h.y - ground; this.wind.uT.value = t; this.wind.uH.value.set(h.x, h.grounded && h.lever < 0.2 ? 0.15 : clamp(1.25 - high / reach), h.z, Math.sqrt(max(0, reach * reach - high * high)));
    const p = PLACES.goats, gone = Math.hypot(p.x - who.x, p.z - who.z); this.man.pose(p, Math.atan2(p.x - who.x, p.z - who.z), (need || (f?.phase === 'kid' && gone > 20)) && gone > 12 && gone < 400 ? 'wave' : 'idle', t, dt);
    const herd = f?.herd ?? (need ? this.out : this.home), lead = herd[0];
    herd.forEach((o, i) => {
      const l = this.life[i], soft = (k, to, v) => { l[k] += (to - l[k]) * min(1, v * dt); }, close = Math.hypot(o.x - h.x, o.z - h.z, high) < reach * 1.5 && !h.grounded, moving = o.pace > 0.4;
      soft('alert', (f ? o.alert > 0.1 : close) || o.down ? 1 : 0, 6); soft('run', clamp(o.pace / 5), 8); soft('graze', moving || l.alert > 0.3 || sin(t * 0.13 + i * 2.1) > 0.75 ? 0 : 1, 3);
      const fall = o.down ? ease((LIE - o.down - 0.35) / 0.5) * ease(o.down / 0.8) : 0, k = LOOKS[i].size;
      this.herd.pose(i, o.x, groundHeight(o.x, o.z, 0), o.z, o.yaw, { graze: l.graze * (1 - fall), alert: l.alert, run: l.run, phase: o.run / (1.75 * k) + l.ph, chew: t * 1.7 + l.ph * 5, look: l.run < 0.2 && !o.down ? sin(t * 0.7 + i) * 0.7 * (1 - l.graze) : 0, fall, hop: k < 1 && l.run > 0.5 ? 0.12 * max(0, sin(o.run * 2)) : 0, baa: max(0, sin(t * 0.9 + i * 1.7) * 12 - 11) });
    });
    this.mark.visible = !!f && !f.shut; if (this.mark.visible) { this.mark.position.set(lead.x, groundHeight(lead.x, lead.z, 0) + 3.1 + 0.15 * sin(t * 3), lead.z); this.mark.rotation.y = t * 2; }
    // The kid on its ledge, in the arms of the pilot, and at home.
    const baa = max(0, sin(t * 1.1) * 8 - 7), at = COUNT;
    if (kid && (kid.at !== 'cabin' || game.walk)) { const q = boxAt(game, kid), held = kid.at === 'hand'; this.herd.pose(at, q.x, held ? q.y - 0.42 : q.y - 0.22, q.z, held ? q.yaw + PI / 2 : kid.at === 'cabin' ? q.yaw + PI : q.yaw + 2.6, { graze: 0, alert: kid.at === 'ground' ? 0.8 : 0.3, look: sin(t * 0.8) * 0.8, baa, chew: t * 1.5, dangle: held ? 1 : 0, sway: held ? 0.06 * sin(t * 5) : 0, hop: kid.at === 'ground' ? 0.12 * max(0, sin(t * 7)) * (sin(t * 0.6) > 0.5 ? 1 : 0) : 0 }); }
    else if (f ? f.done : !need) { const q = ranchAt(3.2, -5.6); this.herd.pose(at, q.x, groundHeight(q.x, q.z), q.z, YAW + PI + 0.4 * sin(t * 0.3), { graze: 0, alert: 0.5, look: sin(t * 0.9) * 0.8, baa, chew: t * 1.5, hop: 0.2 * max(0, sin(t * 6)) * (sin(t * 0.5) > 0.6 ? 1 : 0) }); }
    else this.herd.hide(at);
    this.herd.done();
  }
}
