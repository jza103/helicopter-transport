// Draws the things to find on the maps (findlist.js). What needs a light stays dull by day and answers a light in the dark.
import * as THREE from '../vendor/three.min.js';
import { C, mat, box, cyl, put, cast, pile, settle } from './parts.js';
import { findsOn } from './findlist.js';
import { isFound, onWall, siteOf } from './finds.js';
import { darkness, lamp, lampLit } from './field.js';
import { HEADSTONE, HOLLOWS, NEEDLE, RING, SPLIT_ROCK } from './terrain.js';
import { CRANE_TIP, STACK } from './city.js';
import { BERG, CAIRN, CAVE, CAVE_ICE } from './arctic.js';
import { FALLS_ROCK, LEDGE, TABLETOP } from './jungle.js';
import { STONES, stonesAt } from './trail.js';
import { landHeight, noise, WATER } from './world.js';

const shine = (color, more) => new THREE.MeshBasicMaterial({ color, fog: false, ...more });
const ball = (r, m, n = 8) => new THREE.Mesh(new THREE.SphereGeometry(r, n, Math.max(5, n - 2)), m);
const oval = (g, m, x, y, z, w, h, d) => { const o = ball(1, m, 9); o.scale.set(w, h, d); return put(g, o, x, y, z); };
/** Eyes that shine back at a light. */
const eyes = (g, list, r, color) => { g.userData.eyes = list.map(p => put(g, ball(r, shine(color)), ...p)); return g; };

/** A pillar of rock with rough sides and a flat top, a little wider than the box it stands for, so nothing solid is unseen. */
function pillar(s, foot, colors, spread = 1.35, grass) {
  const g = new THREE.Group(), rings = 9, sides = 14, high = s.top - foot, pos = [], col = [], c = new THREE.Color();
  const at = (i, k) => {
    const v = k / rings, a = i / sides * Math.PI * 2, flat = Math.min(1 / Math.abs(Math.cos(a) || 1e-6), 1 / Math.abs(Math.sin(a) || 1e-6));
    const r = s.w / 2 * Math.min(flat, 1.3) * (k === rings ? 1.02 : 1 + (spread - 1) * (1 - v) ** 1.5 + 0.16 * (noise(i * 1.7 % sides + 3, k * 1.3 + s.x) - 0.3) * Math.min(1, (rings - k) / 2));
    return [s.x + Math.cos(a) * r, foot + high * v, s.z + Math.sin(a) * r];
  };
  const tri = (a, b, d, tone) => { pos.push(...a, ...b, ...d); c.set(tone); for (let n = 0; n < 3; n++) col.push(c.r, c.g, c.b); };
  for (let k = 0; k < rings; k++) for (let i = 0; i < sides; i++) { const j = (i + 1) % sides, tone = colors[(k + (i * 7 % 3 ? 0 : 1)) % colors.length]; tri(at(i, k), at(i, k + 1), at(j, k), tone); tri(at(j, k), at(i, k + 1), at(j, k + 1), tone); }
  for (let i = 0; i < sides; i++) tri([s.x, s.top, s.z], at((i + 1) % sides, rings), at(i, rings), grass ?? colors[0]);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
  g.add(cast(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }))));
  return g;
}

/** A picture on a rock face or a wall. It follows the face, faint by day, and `lit` is the same picture as the light brings it out. */
function picture(f, w, h, draw, faint) {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = Math.round(1024 * h / w);
  const c = cv.getContext('2d'); draw(c, cv.width, cv.height);
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const nx = 24, ny = 16, geo = new THREE.PlaneGeometry(w, h, nx, ny), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const q = onWall(f, p.getX(i), f.y + p.getY(i)); p.setXYZ(i, q.x + f.wall[0] * 0.2, q.y, q.z + f.wall[1] * 0.2); }
  geo.computeVertexNormals();
  const layer = (m, n) => { const o = new THREE.Mesh(geo, m); o.renderOrder = n; return o; }, common = { map, transparent: true, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true };
  const g = new THREE.Group(), lit = layer(new THREE.MeshBasicMaterial({ ...common, opacity: 0, fog: false, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 2);
  g.add(layer(new THREE.MeshLambertMaterial({ ...common, opacity: faint, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 1), lit); g.userData.lit = lit.material;
  return g;
}

/** A painted deer. */
function deer(c, x, y, s, color) { c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = c.strokeStyle = color; c.lineWidth = 12; c.beginPath(); c.ellipse(0, 0, 78, 32, -0.06, 0, 7); c.fill(); for (const [a, b] of [[-55, -70], [-38, -30], [42, 34], [58, 72]]) { c.beginPath(); c.moveTo(a, 12); c.lineTo(b, 98); c.stroke(); } c.lineWidth = 24; c.beginPath(); c.moveTo(64, -10); c.lineTo(104, -66); c.stroke(); c.beginPath(); c.ellipse(120, -72, 27, 14, 0.25, 0, 7); c.fill(); c.lineWidth = 7; for (const k of [0, 22]) { c.beginPath(); c.moveTo(106 - k * 0.4, -82); c.quadraticCurveTo(84 - k, -120, 100 - k * 1.8, -156); c.moveTo(92 - k * 0.7, -116); c.lineTo(62 - k, -136); c.stroke(); } c.restore(); }
/** The deer of the trail, with a ring of eight under its feet: a tall mark at the head and one hollow filled in. */
function nightDeer(f) {
  return (c, w, h) => {
    const white = '#f6e7cd', ochre = '#e39a2d', x = w * 0.72, y = h * 0.55, r = h * 0.3;
    deer(c, w * 0.26, h * 0.5, 1.9, white); c.lineWidth = 10; c.strokeStyle = c.fillStyle = ochre; c.fillRect(x - 11, y - r - 118, 22, 66);
    for (let i = 0; i < 8; i++) { c.beginPath(); c.arc(x + Math.sin(i * Math.PI / 4) * r, y - Math.cos(i * Math.PI / 4) * r, 32, 0, 7); c.stroke(); if (i === f.ring) { c.fillStyle = white; c.fill(); } }
  };
}
/** A carved stone of the ring: a round-shouldered block with its picture on all four sides and an iron eye on top. */
export function skyStone(mark) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d'), ink = { sun: '#e9a51f', deer: '#f6e7cd', hand: '#b5361f' }[mark];
  c.fillStyle = '#6f7277'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#63666b'; for (let i = 0; i < 60; i++) c.fillRect((i * 97) % 256, (i * 53) % 256, 14, 5); c.fillStyle = c.strokeStyle = ink; c.lineCap = 'round';
  if (mark === 'sun') { c.beginPath(); c.arc(128, 128, 44, 0, 7); c.fill(); c.lineWidth = 15; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; c.beginPath(); c.moveTo(128 + Math.cos(a) * 66, 128 + Math.sin(a) * 66); c.lineTo(128 + Math.cos(a) * 100, 128 + Math.sin(a) * 100); c.stroke(); } }
  if (mark === 'deer') deer(c, 112, 150, 0.98, ink);
  if (mark === 'hand') { c.beginPath(); c.ellipse(128, 160, 46, 50, 0, 0, 7); c.fill(); c.lineWidth = 23; for (const [a, l] of [[-0.95, 82], [-0.36, 122], [-0.08, 134], [0.2, 126], [0.5, 104]]) { c.beginPath(); c.moveTo(128, 158); c.lineTo(128 + Math.sin(a) * l, 160 - Math.cos(a) * l); c.stroke(); } }
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace;
  const side = new THREE.MeshLambertMaterial({ map }), top = mat(0x7d8086), g = new THREE.Group();
  put(g, new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.35, 1.7), [side, side, top, top, side, side]), 0, 0.67, 0); put(g, box(1.35, 0.16, 1.35, top), 0, 1.4, 0);
  put(g, new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.045, 6, 12), mat(C.dark)), 0, 1.62, 0);
  return cast(g);
}
/** A block of rough rock around one solid box, in the colors given. */
function rough(s, foot, colors, spread, cap) {
  const g = pillar({ x: 0, z: 0, w: s.w, top: s.top }, foot, colors, spread, cap); g.position.set(s.x, 0, s.z); g.scale.z = s.d / s.w; return g;
}
/** Boxes of ice or stone with uneven faces, for places one can fly into: what is drawn never sticks out into the open side. */
function slabs(list, material, bulge = 0.5) {
  const g = new THREE.Group();
  for (const s of list) {
    const low = s.bottom ?? s.foot, geo = new THREE.BoxGeometry(s.w, s.top - low, s.d, 5, 4, 5), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = noise((x + s.x) * 0.31 + y * 0.2 + 7, (z + s.z) * 0.31 + y * 0.27) * bulge; if (y < (s.top - low) / 2 - 0.01) p.setXYZ(i, x * (1 - k * 0.6 / s.w), y, z * (1 - k * 0.6 / s.d)); else if (s.crown) p.setY(i, y + k * s.crown); }
    geo.computeVertexNormals(); put(g, new THREE.Mesh(geo, material), s.x, (s.top + low) / 2, s.z);
  }
  return cast(g);
}
const tin = () => { const g = new THREE.Group(); put(g, box(0.6, 0.32, 0.42, mat(0x2f7e94)), 0, 0.16, 0); put(g, box(0.64, 0.1, 0.46, mat(0xd9412b)), 0, 0.36, 0); for (const [x, z, r] of [[-0.55, 0.1, 0.24], [0.5, -0.25, 0.2], [0.15, 0.48, 0.17]]) oval(g, mat(0x8d8880), x, r * 0.4, z, r, r * 0.8, r); return cast(g); };

function handprints(c, w, h) {
  const red = '#a8321c', ochre = '#e39a2d', white = '#f6e7cd';
  const hand = (x, y, s, turn, color) => { c.save(); c.translate(x, y); c.rotate(turn); c.fillStyle = c.strokeStyle = color; c.lineCap = 'round'; c.lineWidth = 15 * s; c.beginPath(); c.ellipse(0, 0, 30 * s, 34 * s, 0, 0, 7); c.fill(); for (const [a, l] of [[-0.95, 52], [-0.36, 78], [-0.1, 86], [0.16, 80], [0.42, 66]]) { c.beginPath(); c.moveTo(Math.sin(a) * 20 * s, -Math.cos(a) * 20 * s); c.lineTo(Math.sin(a) * l * s, -Math.cos(a) * l * s); c.stroke(); } c.restore(); };
  hand(130, h * 0.72, 1.3, -0.2, red); hand(270, h * 0.8, 1.05, 0.1, white); hand(395, h * 0.7, 1.15, 0.25, ochre); hand(900, h * 0.76, 1.3, 0.2, red); hand(770, h * 0.84, 0.9, -0.1, white);
  c.lineCap = 'round'; c.strokeStyle = ochre; c.fillStyle = ochre; c.lineWidth = 13; c.beginPath(); c.arc(860, h * 0.26, 52, 0, 7); c.stroke(); c.beginPath(); c.arc(860, h * 0.26, 20, 0, 7); c.fill();
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; c.beginPath(); c.moveTo(860 + Math.cos(a) * 72, h * 0.26 + Math.sin(a) * 72); c.lineTo(860 + Math.cos(a) * 104, h * 0.26 + Math.sin(a) * 104); c.stroke(); }
  deer(c, 190, h * 0.36, 1.05, red); deer(c, 500, h * 0.42, 1.2, white); deer(c, 610, h * 0.72, 0.72, red);
}
function whale(c, w, h) {
  c.fillStyle = '#12506f'; c.fillRect(0, 0, w, h);
  c.strokeStyle = '#2f8aa8'; c.lineWidth = 9; for (let y = 60; y < h; y += 92) { c.beginPath(); for (let x = 0; x <= w; x += 16) c.lineTo(x, y + Math.sin(x / 62 + y) * 13); c.stroke(); }
  c.save(); c.translate(w * 0.47, h * 0.5); c.rotate(-0.22);
  c.fillStyle = '#eef8f4'; c.beginPath(); c.moveTo(-370, 20); c.bezierCurveTo(-360, -170, -60, -220, 150, -110); c.bezierCurveTo(260, -55, 320, -40, 390, -60); c.bezierCurveTo(420, -130, 470, -170, 520, -160); c.bezierCurveTo(500, -90, 480, -50, 440, -20); c.bezierCurveTo(480, 10, 500, 60, 490, 110); c.bezierCurveTo(430, 90, 400, 50, 380, 10); c.bezierCurveTo(200, 120, -20, 190, -200, 160); c.bezierCurveTo(-320, 140, -380, 90, -370, 20); c.fill();
  c.strokeStyle = '#7fb6c4'; c.lineWidth = 8; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(-352 + i * 6, 52 + i * 18); c.bezierCurveTo(-220, 90 + i * 17, -80, 90 + i * 14, 60 - i * 22, 62 + i * 12); c.stroke(); }
  c.fillStyle = '#d4ebe8'; c.beginPath(); c.moveTo(-90, 110); c.bezierCurveTo(-40, 220, 40, 280, 120, 290); c.bezierCurveTo(120, 220, 70, 140, 10, 100); c.fill();
  c.fillStyle = '#12303f'; c.beginPath(); c.arc(-235, 10, 15, 0, 7); c.fill(); c.restore();
  c.fillStyle = '#ffd36b'; for (let i = 0; i < 26; i++) { c.beginPath(); c.arc((i * 397) % w, (i * 251) % (h * 0.24) + 20, 5 + i % 4 * 2, 0, 7); c.fill(); }
}
function carvedFace(c, w, h) {
  const stone = '#d8cfae', deep = '#26312a', moss = '#7f9a5a'; c.lineJoin = c.lineCap = 'round';
  const slab = (x, y, a, b, r, color) => { c.fillStyle = color; c.beginPath(); c.roundRect(x - a / 2, y - b / 2, a, b, r); c.fill(); }, m = w / 2;
  slab(m, h * 0.53, w * 0.62, h * 0.9, 120, stone);
  for (let i = -4; i <= 4; i++) slab(m + i * 78, h * 0.1 + Math.abs(i) * 14, 62, 150, 22, i % 2 ? moss : stone); slab(m, h * 0.2, w * 0.7, 46, 16, deep); slab(m, h * 0.2, w * 0.68, 20, 8, '#c49a3c');
  for (const s of [-1, 1]) { slab(m + s * 150, h * 0.4, 190, 96, 46, deep); slab(m + s * 150, h * 0.4, 150, 62, 30, '#f4ecd2'); slab(m + s * 142, h * 0.4, 58, 62, 28, '#2f7a5c'); slab(m + s * 150, h * 0.315, 220, 26, 13, deep); slab(m + s * w * 0.37, h * 0.5, 92, 250, 40, stone); slab(m + s * w * 0.37, h * 0.62, 62, 62, 31, '#c49a3c'); }
  c.fillStyle = deep; c.beginPath(); c.moveTo(m - 28, h * 0.38); c.lineTo(m - 78, h * 0.62); c.lineTo(m + 78, h * 0.62); c.lineTo(m + 28, h * 0.38); c.lineTo(m + 14, h * 0.58); c.lineTo(m - 14, h * 0.58); c.fill();
  slab(m, h * 0.76, 300, 100, 48, deep); slab(m, h * 0.76, 250, 26, 10, '#f4ecd2'); for (let i = -2; i <= 2; i++) slab(m + i * 50, h * 0.76, 7, 30, 2, deep); slab(m, h * 0.9, 210, 16, 8, deep);
}

const MODELS = {
  bear() {
    const g = new THREE.Group(), rock = mat(0x83858a), dark = mat(0x64666b);
    put(g, box(3, 0.9, 3, dark), 0, -0.1, 0); oval(g, rock, 0, 2.2, 0, 1.15, 1.7, 1); oval(g, rock, 0, 3.6, -0.05, 0.95, 1, 0.85); oval(g, rock, 0, 4.85, -0.15, 0.68, 0.62, 0.68); oval(g, dark, 0, 4.7, -0.78, 0.3, 0.26, 0.4);
    for (const s of [-1, 1]) { oval(g, rock, s * 0.5, 5.4, 0, 0.23, 0.25, 0.14); oval(g, rock, s * 1, 3.2, -0.45, 0.34, 0.95, 0.4).rotation.x = 0.5; oval(g, dark, s * 0.6, 0.8, -0.35, 0.5, 0.75, 0.7); }
    return eyes(cast(g), [[-0.27, 5, -0.75], [0.27, 5, -0.75]], 0.1, 0xffe7a0);
  },
  handprints: f => picture(f, 13, 8.5, handprints, 0.2),
  needle: () => pillar({ ...NEEDLE }, NEEDLE.top - NEEDLE.up - 6, [0xc4683f, 0xd98c58, 0xb4573a, 0xe0a877], 1.5, 0xd9a878),
  prospector() {
    const g = new THREE.Group(), cloth = mat(0xd8c9a0, { side: THREE.DoubleSide }), iron = mat(C.dark);
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.4), cloth); p.rotation.set(0, Math.PI / 2, 0); const o = new THREE.Group(); o.add(p); o.rotation.z = s * 0.6; put(g, o, s * 0.67, 0.95, -0.8); }
    put(g, cyl(0.05, 0.05, 3.7, mat(C.wood), 5), 0, 1.93, -0.8).rotation.x = Math.PI / 2;
    put(g, cyl(0.3, 0.34, 0.6, iron, 9), 2, 0.3, 1.2); put(g, cyl(0.07, 0.07, 1, iron, 6), 2, 1, 1.35); put(g, box(1.1, 0.6, 0.7, mat(C.wood)), -1.7, 0.3, 1.5); put(g, cyl(0.42, 0.24, 0.13, mat(0x9aa3a6), 12), -1.7, 0.68, 1.5); put(g, cyl(0.2, 0.2, 0.03, mat(0xf2c230), 8), -1.7, 0.74, 1.5);
    put(g, box(0.12, 1.5, 0.12, mat(C.wood)), 2.8, 0.7, -0.6).rotation.z = 0.5; put(g, box(0.1, 0.12, 1, iron), 2.45, 1.32, -0.6);
    return cast(g);
  },
  whale: f => picture(f, 21, 24, whale, 0.13),
  rowboat() {
    const g = new THREE.Group(), wood = mat(0xb5723c), pale = mat(0xf4f1ea);
    put(g, box(1.5, 0.16, 4.2, wood), 0, 0, 0); for (const s of [-1, 1]) { put(g, box(0.12, 0.65, 4.2, pale), s * 0.8, 0.3, 0); put(g, box(0.09, 0.09, 3.4, mat(C.wood)), s * 0.3, 0.62, 0.2); }
    put(g, box(1.6, 0.65, 0.12, pale), 0, 0.3, 2.1); const bow = put(g, box(1.13, 0.65, 1.13, pale), 0, 0.3, -2.1); bow.rotation.y = Math.PI / 4; for (const z of [-0.9, 0.7]) put(g, box(1.5, 0.08, 0.35, wood), 0, 0.4, z);
    return eyes(cast(g), [[0, 0.7, -2.85], [0.85, 0.55, 1.9], [-0.85, 0.55, 1.9]], 0.11, 0xff7a3c);
  },
  bees() {
    const g = new THREE.Group(), list = []; [0xf2c230, 0xf7ecd8, 0x6fa3bd, 0xd98c58].forEach((c, i) => { const x = i * 1.25 - 1.9; list.push([x, 0, 0, 0.75, 0.3, 0.75, C.wood], [x, 0.3, 0, 0.85, 0.55, 0.85, c], [x, 0.88, 0, 0.85, 0.4, 0.85, c], [x, 1.28, 0, 1, 0.1, 1, 0x8d9aa0], [x, 0.36, 0.44, 0.45, 0.07, 0.04, C.dark]); });
    for (const z of [-1.8, 1.9]) { list.push([0, 0, z, 6, 0.45, 0.8, 0x9c6a42]); for (let i = 0; i < 20; i++) list.push([i * 0.3 - 2.85, 0.45, z + (i % 3 - 1) * 0.2, 0.16, 0.45 + (i % 4) * 0.08, 0.16, i % 2 ? 0x8a6fc0 : 0xa98bd6]); }
    list.push([4, 0, 0.4, 0.5, 0.9, 0.5, 0xf4f1ea]); g.add(pile(list));
    const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(36), 3)); g.userData.swarm = new THREE.Points(m, new THREE.PointsMaterial({ color: 0x3a2a10, size: 0.12 })); g.userData.swarm.frustumCulled = false; g.add(g.userData.swarm);
    return g;
  },
  stack() {
    const g = pillar({ ...STACK }, WATER - 4, [0x7d7872, 0x6a6660, 0x8d8880], 1.5, 0x86975a), list = [], y = STACK.top;
    for (const [dx, dz, t] of [[-5, -4.6, 1], [-4.2, -5.2, 2], [5, 4.4, 4], [4.6, -5, 3], [-5.2, 4.8, 5], [-4.4, 5.3, 1]]) { const x = STACK.x + dx, z = STACK.z + dz; list.push([x, y, z, 0.32, 0.5, 0.32, 0x20262b], [x, y + 0.1, z - 0.13, 0.22, 0.34, 0.12, 0xf4f1ea], [x, y + 0.5, z, 0.26, 0.24, 0.28, 0xf4f1ea], [x, y + 0.54, z - 0.2, 0.09, 0.15, 0.2, 0xf08a24]); }
    g.add(pile(list)); return g;
  },
  owl() {
    const g = new THREE.Group(), rock = mat(0x767b82), white = mat(0xf7fbfd), bird = new THREE.Group();
    put(g, cyl(0.42, 1.05, 5, rock, 6), 0, 2.4, 0); put(g, cyl(0.6, 0.5, 0.3, mat(0xf2f7fa), 7), 0, 4.95, 0);
    oval(bird, white, 0, 0.5, 0, 0.36, 0.55, 0.34); oval(bird, white, 0, 1.14, -0.03, 0.31, 0.29, 0.29); put(bird, box(0.06, 0.1, 0.1, mat(C.dark)), 0, 1.07, -0.32); for (const s of [-1, 1]) for (const y of [0.3, 0.55, 0.8]) put(bird, box(0.05, 0.05, 0.3, mat(0x6b7078)), s * 0.34, y, 0.05);
    eyes(bird, [[-0.12, 1.2, -0.27], [0.12, 1.2, -0.27]], 0.065, 0xffd23c); put(g, bird, 0, 5.1, 0); g.userData.eyes = bird.userData.eyes; g.userData.bird = bird;
    return cast(g);
  },
  mammoth() {
    const g = new THREE.Group(), fur = new THREE.MeshLambertMaterial({ color: 0x3a2618, flatShading: true }), tusk = mat(0xf0e4c8), beast = new THREE.Group();
    oval(beast, fur, 0, 2.6, 0.3, 1.25, 1.35, 1.9); oval(beast, fur, 0, 3.7, -0.7, 1, 0.9, 1); oval(beast, fur, 0, 3.6, -2, 0.85, 1.05, 0.8); oval(beast, fur, 0, 4.5, -1.9, 0.5, 0.5, 0.5);
    for (const s of [-1, 1]) { for (const z of [-0.9, 1.4]) put(beast, cyl(0.36, 0.42, 2.2, fur, 7), s * 0.65, 1.1, z); oval(beast, fur, s * 0.9, 3.7, -1.8, 0.12, 0.45, 0.35); const t = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.11, 6, 12, 3.6), tusk); t.rotation.set(0, Math.PI / 2, 0); put(beast, t, s * 0.48, 2.8, -3.1).rotation.z = 2.8; }
    for (const [y, z, r] of [[2.7, -2.75, 0.34], [2.05, -2.95, 0.28], [1.4, -2.95, 0.22], [0.85, -2.75, 0.18]]) oval(beast, fur, 0, y, z, r, 0.5, r);
    beast.scale.setScalar(1.45); beast.rotation.y = Math.PI / 2; put(g, beast, 0, 0.9, 0);
    const w = BERG.w, d = BERG.d, h = 10, shape = new THREE.BoxGeometry(w, h, d, 4, 3, 3), p = shape.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = noise(x * 0.7 + y + 9, z * 0.7 + y * 0.6 + 4); if (y < h / 2 - 0.1) p.setXYZ(i, x * (1.02 + 0.13 * k), y, z * (1.02 + 0.2 * k)); }
    shape.computeVertexNormals(); const ice = new THREE.MeshPhongMaterial({ color: 0x9fd4e8, transparent: true, opacity: 0.72, flatShading: true, shininess: 80, specular: 0xffffff, emissive: 0x3fb4e0, emissiveIntensity: 0, depthWrite: false });
    put(g, new THREE.Mesh(shape, ice), 0, h / 2 - 0.1, 0).renderOrder = 2; g.userData.ice = ice; g.userData.fur = fur;
    return g;
  },
  cairn() {
    const g = pillar({ ...CAIRN }, landHeight(CAIRN.x, CAIRN.z) - 4, [0x8b9096, 0x7a8087, 0xa3a8ad], 1.7, 0xeef4f7), x = CAIRN.x - 4.4, z = CAIRN.z - 4.4, y = CAIRN.top;
    g.add(pile([[x, y, z, 1.4, 0.4, 1.3, 0x7a8087], [x + 0.1, y + 0.4, z, 1.1, 0.35, 1, 0x8b9096], [x, y + 0.75, z + 0.05, 0.8, 0.35, 0.8, 0x6e747b], [x, y + 1.1, z, 0.5, 0.3, 0.5, 0x8b9096], [x, y + 1.4, z, 0.06, 1.5, 0.06, C.dark], [x + 0.4, y + 2.45, z, 0.8, 0.45, 0.04, C.red], [x + 1.4, y, z, 0.5, 0.3, 0.35, 0xe0a526]]));
    return g;
  },
  sledge() {
    const g = new THREE.Group(), wood = mat(0x8a5a34), snow = mat(0xf2f7fa);
    for (const s of [-1, 1]) { put(g, box(0.09, 0.14, 3.6, wood), s * 0.5, 0.35, 0); put(g, box(0.09, 0.9, 0.12, wood), s * 0.5, 0.7, -1.7).rotation.x = -0.6; for (const z of [-1, 0, 1]) put(g, box(0.07, 0.4, 0.07, wood), s * 0.5, 0.55, z); }
    for (let i = 0; i < 6; i++) put(g, box(1.1, 0.06, 0.24, wood), 0, 0.77, i * 0.5 - 1.2);
    put(g, box(0.9, 0.55, 1.1, mat(0xb58a50)), 0, 1.06, 0.2); put(g, box(0.92, 0.12, 1.12, mat(0x7a2f22)), 0, 1.1, 0.2); put(g, cyl(0.2, 0.2, 0.95, mat(0x3f5b6b), 9), 0, 0.98, -0.75).rotation.z = Math.PI / 2; g.rotation.x = 0.16; g.rotation.z = 0.1;
    const all = new THREE.Group(); all.add(g); oval(all, snow, 0.5, -0.05, 1.7, 1.7, 0.75, 1.3); oval(all, snow, -1, -0.1, 0.2, 0.9, 0.5, 1.5); put(all, box(0.07, 2.1, 0.07, wood), 1.5, 0.9, -1).rotation.z = -0.2; put(all, box(0.75, 0.42, 0.04, mat(C.red)), 2, 1.7, -1).rotation.z = -0.25;
    return cast(all);
  },
  idol() {
    const g = new THREE.Group(), jade = new THREE.MeshPhongMaterial({ color: 0x2f9a68, flatShading: true, shininess: 90, specular: 0xaaffd0, emissive: 0x2fd58a, emissiveIntensity: 0 }), rock = mat(0x8d8a78);
    put(g, cyl(1.5, 1.8, 0.8, rock, 10), 0, 0.2, 0); put(g, cyl(0.9, 1, 0.5, rock, 10), 0, 0.8, 0); for (const s of [-1, 1]) put(g, cyl(0.07, 0.07, 1.1, jade, 5), s * 0.2, 1.5, 0);
    oval(g, jade, 0, 2.35, 0.15, 0.5, 0.5, 0.95).rotation.x = 0.35; let last; for (const [y, z, r] of [[2.75, -0.7, 0.24], [3.2, -0.85, 0.19], [3.65, -0.7, 0.17], [4, -0.8, 0.24]]) last = oval(g, jade, 0, y, z, r, 0.36, r);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.95, 5), jade); beak.rotation.x = -Math.PI / 2; put(g, beak, 0, 4, -1.45); last.scale.y = 0.24;
    g.userData.glow = jade; return eyes(cast(g), [[-0.18, 4.1, -0.9], [0.18, 4.1, -0.9]], 0.07, 0xfff3b0);
  },
  face: f => picture(f, 15, 17, carvedFace, 0.16),
  mailplane() {
    const g = new THREE.Group(), skin = mat(0xc9b26a), dark = mat(C.dark), rust = mat(0x9a4a2c), green = mat(0x4f7a3a);
    const body = cyl(0.95, 0.5, 8.5, skin, 9); body.rotation.x = Math.PI / 2; put(g, body, 0, 1.3, 0.6).rotation.x = -Math.PI / 2; const nose = cyl(0.55, 0.95, 1, rust, 9); nose.rotation.x = -Math.PI / 2; put(g, nose, 0, 1.3, -4.1); put(g, box(3, 0.14, 0.25, dark), 0.3, 1.3, -4.7).rotation.z = 0.5;
    put(g, box(6, 0.2, 1.7, skin), -3.3, 1.7, -1.6).rotation.z = 0.12; put(g, box(2.4, 0.2, 1.7, skin), 1.9, 1.5, -1.6); put(g, box(4, 0.2, 1.6, skin), 4.6, 0.2, 1.4).rotation.set(0.1, 0.9, -0.1); put(g, box(3.2, 0.14, 0.9, skin), 0, 1.5, 4.5); put(g, box(0.14, 1.6, 1.1, rust), 0, 2.2, 4.6);
    put(g, box(0.9, 0.5, 1.2, mat(0x24404d)), 0, 2.2, -1.9); for (const [x, z] of [[1.8, 2.6], [2.5, 2.1], [2.2, 3.3]]) { oval(g, mat(0xb79a63), x, 0.25, z, 0.42, 0.34, 0.55); } for (let i = 0; i < 9; i++) put(g, box(0.3, 0.02, 0.2, mat(0xf7ecd8)), 1.4 + i * 37 % 10 * 0.2, 0.06, 1.4 + i * 53 % 10 * 0.3).rotation.y = i;
    for (const [x, y, z, r] of [[-1.2, 1.9, 0.6, 0.6], [0.3, 2.2, 1.7, 0.55], [-4.8, 1.8, -1.6, 0.6]]) oval(g, green, x, y, z, r, r * 0.45, r);
    g.rotation.y = 0.5; g.rotation.z = -0.07; const all = new THREE.Group(); all.add(cast(g)); return all;
  },
  tabletop() {
    const g = pillar({ ...TABLETOP }, landHeight(TABLETOP.x, TABLETOP.z) - 7, [0x7f7b6c, 0x6b695c, 0x8f8a78], 1.35, 0x9a9684), x = TABLETOP.x + 5.6, z = TABLETOP.z + 5.2, y = TABLETOP.top;
    g.add(pile([[x, y, z, 1.7, 0.6, 0.9, 0xb3ac94], [x, y + 0.6, z + 0.36, 1.7, 1, 0.2, 0xa59e88], [x - 0.75, y + 0.6, z, 0.2, 0.4, 0.8, 0xa59e88], [x + 0.75, y + 0.6, z, 0.2, 0.4, 0.8, 0xa59e88]])); return g;
  },
};
Object.assign(MODELS, {
  tinbox: tin,
  sunhill(f) {
    // White stones laid out on the hill, each on its own bit of ground.
    const list = [], white = [0xf4efe4, 0xe6dfd0, 0xfffaf0], red = [0xc8391f, 0xa82d18, 0xd9512f];
    const lay = (dx, dz, tones, k, big = 1.25) => { const x = f.x + dx, z = f.z + dz, s = big * (0.8 + 0.45 * noise(k * 3.1, dx + dz)); list.push([x, landHeight(x, z) - 0.25, z, s, 0.75, s, tones[k % 3]]); };
    const line = (ax, az, bx, bz, tones, gap = 1.35) => { const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / gap)); for (let i = 0; i <= n; i++) lay(ax + (bx - ax) * i / n, az + (bz - az) * i / n, tones, i); };
    const circle = (x, z, r, tones) => { const n = Math.round(r * 5); for (let i = 0; i < n; i++) lay(x + Math.sin(i / n * 6.283) * r, z - Math.cos(i / n * 6.283) * r, tones, i); };
    circle(0, 0, 5, white); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; line(Math.sin(a) * 7.2, -Math.cos(a) * 7.2, Math.sin(a) * 10.5, -Math.cos(a) * 10.5, white); }
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, x = Math.sin(a) * 17, z = -Math.cos(a) * 17, tones = i === f.ring ? red : white; circle(x, z, 2.3, tones); if (i === f.ring) { circle(x, z, 1.1, red); lay(x, z, red, 1); } }
    for (const x of [-0.7, 0.7]) line(x, -22, x, -28, white);
    const g = new THREE.Group(); g.add(pile(list)); return g;
  },
  deerwall: f => picture(f, 14, 9, nightDeer(f), 0.17),
  splitrock(f) {
    const g = new THREE.Group(), tones = [0x94755f, 0x8d6e5b, 0x9b7c65], [floor, ...halves] = SPLIT_ROCK, foot = landHeight(floor.x, floor.z) - 7;
    g.add(rough(floor, foot, tones, 1.25, 0xa88d74)); for (const s of halves) g.add(rough(s, foot, tones, 1.3, 0xb89a7c));
    const p = siteOf(null, f); put(g, tin(), p.x, p.y, p.z); return g;
  },
  skyring() {
    const g = new THREE.Group(), rock = mat(0x7d8086), dark = mat(0x3f3a35), list = [], ground = (x, z) => landHeight(x, z);
    for (const p of HOLLOWS) { const d = put(g, new THREE.Mesh(new THREE.CircleGeometry(1.55, 18), dark), p.x, ground(p.x, p.z) + 0.07, p.z); d.rotation.x = -Math.PI / 2; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, x = p.x + Math.cos(a) * 1.85, z = p.z + Math.sin(a) * 1.85; list.push([x, ground(x, z) - 0.15, z, 0.6, 0.42, 0.6, i % 2 ? 0x8d8f94 : 0x75787d]); } }
    g.add(pile(list)); const top = ground(HEADSTONE.x, HEADSTONE.z), head = put(g, cyl(0.55, 1, HEADSTONE.h + 0.6, rock, 6), HEADSTONE.x, top + HEADSTONE.h / 2 - 0.3, HEADSTONE.z); head.rotation.y = 0.4;
    // The middle: petals of rock that lie closed over a golden sun.
    const mid = put(g, new THREE.Group(), RING.x, ground(RING.x, RING.z), RING.z), petals = [];
    put(mid, cyl(1.9, 2.2, 0.5, rock, 12), 0, 0.15, 0);
    for (let i = 0; i < 6; i++) { const arm = new THREE.Group(), leaf = new THREE.Mesh(new THREE.ConeGeometry(1.05, 2.9, 4), rock); leaf.scale.z = 0.42; put(arm, leaf, 0, 1.4, 0); const turn = new THREE.Group(); turn.rotation.y = i * Math.PI / 3; put(turn, arm, 0, 0.3, 1.15); mid.add(turn); petals.push(arm); }
    const sun = put(mid, new THREE.Group(), 0, 0, 0), gold = new THREE.MeshPhongMaterial({ color: 0xffc23c, emissive: 0xe08a10, emissiveIntensity: 0.55, shininess: 90, specular: 0xfff0c0 });
    const disc = cyl(0.85, 0.85, 0.16, gold, 24); disc.rotation.x = Math.PI / 2; put(sun, disc, 0, 0, 0); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, ray = put(sun, new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.6, 4), gold), Math.sin(a) * 1.2, Math.cos(a) * 1.2, 0); ray.rotation.z = -a; }
    const pole = put(mid, cyl(0.07, 0.1, 3.4, mat(0x9a6a20), 8), 0, 1.6, 0);
    const stones = STONES.map(s => put(g, skyStone(s.mark), 0, 0, 0));
    g.userData = { petals, sun, pole, stones, open: 0 }; return cast(g);
  },
  cranetip() {
    const { x, z, y } = CRANE_TIP, list = [];
    for (const s of [-1, 1]) for (const p of [31, 25, 9]) list.push([x - 27 + p, y - 0.05, z + s * 2.4, 0.12, 0.12, 5, 0xf2c230]);
    list.push([x + 7.5, y, z, 0.65, 0.08, 0.6, 0x2f7e94], [x + 7.82, y + 0.45, z, 0.08, 0.7, 0.6, 0x2f7e94], [x + 7.5, y + 0.42, z, 0.65, 0.06, 0.6, 0x2f7e94]); for (const a of [-0.28, 0.28]) for (const b of [-0.26, 0.26]) list.push([x + 7.5 + a, y, z + b, 0.05, 0.42, 0.05, C.dark]);
    list.push([x + 7.4, y, z + 0.75, 0.16, 0.42, 0.16, 0xd9412b], [x + 8.7, y, z - 1.8, 0.14, 1.6, 0.14, C.dark], [x + 8.7, y + 1.6, z - 1.8, 0.34, 0.34, 0.34, 0xd9412b]);
    const g = new THREE.Group(); g.add(pile(list)); return g;
  },
  icecave() {
    const ice = new THREE.MeshPhongMaterial({ color: 0xbfe6f5, flatShading: true, shininess: 70, specular: 0xffffff, emissive: 0x2a8fd0, emissiveIntensity: 0.28 });
    const g = slabs(CAVE_ICE.map((s, i) => ({ ...s, foot: CAVE.y - 3, crown: i === 4 ? 9 : 0 })), ice, 1), fur = mat(0x6d747c), seal = new THREE.Group();
    oval(seal, fur, 0, 0.36, 0, 0.42, 0.36, 1.05); oval(seal, fur, 0, 0.62, -0.95, 0.27, 0.27, 0.3); for (const s of [-1, 1]) { oval(seal, fur, s * 0.42, 0.14, -0.35, 0.3, 0.07, 0.16); oval(seal, fur, s * 0.16, 0.16, 1.15, 0.12, 0.06, 0.3); oval(seal, mat(0x15181b), s * 0.12, 0.7, -1.17, 0.045, 0.05, 0.045); }
    put(g, seal, CAVE.x - 6, CAVE.y, CAVE.z - 9).rotation.y = 2.6; return g;
  },
  dryroom() {
    const rock = new THREE.MeshLambertMaterial({ color: 0x7d7b69, flatShading: true }), g = slabs(FALLS_ROCK.map(s => ({ ...s, foot: WATER - 3 })), rock, 0.9), list = [];
    for (let i = 0; i < 7; i++) { const x = LEDGE.x - 6 + i * 2, z = LEDGE.z - LEDGE.d / 2 + 2.6; list.push([x, LEDGE.y, z, 0.4, 0.22, 0.4, 0xb5633a]); put(g, ball(0.13, shine(0xffc861), 6), x, LEDGE.y + 0.34, z); }
    list.push([LEDGE.x + 7, LEDGE.y, LEDGE.z - 6, 1.6, 0.4, 0.8, 0xa59e88]); g.add(pile(list)); return g;
  },
});
const PLACED = ['sunhill', 'deerwall', 'splitrock', 'skyring', 'cranetip', 'icecave', 'dryroom', 'needle', 'stack', 'cairn', 'tabletop', 'handprints', 'whale', 'face']; // drawn where they stand, not around their own middle

export class FindsView {
  constructor(scene) { this.s = scene; this.maps = {}; }

  build(map) {
    const g = new THREE.Group(); this.s.add(g);
    return { g, all: findsOn(map).map(f => { const m = MODELS[f.id](f); settle(m, m.userData); g.add(m); return { f, m, k: 0 }; }) };
  }

  update(game, dt) {
    this.maps[game.map] ??= this.build(game.map);
    for (const id in this.maps) this.maps[id].g.visible = id === game.map;
    const dark = darkness(game) > 0.3, lit = lampLit(game) && dark && !game.ir && !game.heli.grounded && !game.crashed, l = lit ? lamp(game) : null, h = game.heli, t = game.time;
    for (const o of this.maps[game.map].all) {
      const { f, m } = o, u = m.userData, p = siteOf(game, f);
      if (!PLACED.includes(f.id)) { m.position.set(p.x, p.y - f.up || 0, p.z); if (f.sea) m.position.y = p.y - 0.2 + Math.sin(t * 1.1) * 0.12; }
      if (f.sea) { m.visible = dark; m.rotation.set(Math.sin(t * 0.9) * 0.05, -t * 0.05, Math.sin(t * 1.3) * 0.07); }
      if (u.swarm && dt) { const a = u.swarm.geometry.attributes.position; for (let i = 0; i < a.count; i++) a.setXYZ(i, Math.sin(t * (1.1 + i * 0.13) + i * 2) * 2.4, 1.5 + Math.sin(t * 2.3 + i) * 0.5, Math.cos(t * (0.9 + i * 0.17) + i) * 1.2); a.needsUpdate = true; }
      if (u.petals) {
        // The stones are drawn here while nobody can carry them, and the middle opens when the trail is done.
        u.open += ((isFound(game, f.id) ? 1 : 0) - u.open) * Math.min(1, (dt || 0.016) * 0.9);
        for (const a of u.petals) a.rotation.x = -0.36 + 1.45 * u.open;
        u.sun.position.y = 0.9 + 3.6 * u.open; u.sun.visible = u.pole.visible = u.open > 0.04; u.pole.scale.y = 0.2 + 0.8 * u.open; u.pole.position.y = 0.3 + 1.4 * u.open; u.sun.rotation.y = t * 0.5;
        const loose = game.cargo[0]?.kind === 'skystone'; stonesAt(game).forEach((s, i) => { u.stones[i].visible = !loose; u.stones[i].position.set(s.x, landHeight(s.x, s.z), s.z); });
      }
      if (f.how !== 'light') continue;
      // How much of the beam reaches it. Its edge already draws an answer, so a sweep gives it away.
      const off = l ? Math.hypot(l.x - p.x, l.y - p.y, l.z - p.z) : 999, want = l ? Math.min(1, l.power * 1.6) * Math.min(1, Math.max(0, 1.9 - off / (l.r + f.size))) : 0;
      o.k += (want - o.k) * Math.min(1, (dt || 0.016) * 5);
      const k = o.k, far = Math.hypot(p.x - h.x, p.y - h.y, p.z - h.z);
      if (u.lit) u.lit.opacity = 0.95 * k;
      // Eyes face whoever shines at them, and stay visible as sparks from far away.
      for (const e of u.eyes ?? []) { e.visible = k > 0.05; e.scale.setScalar((1 + far / 45) * (0.6 + 0.6 * k) * (Math.sin(t * 0.7 + 1) > 0.985 ? 0.1 : 1)); }
      if (u.eyes && !f.sea && !u.bird) m.rotation.y = f.id === 'bear' ? 2.6 : 0.6;
      if (u.bird) { u.bird.visible = !(game.fled > t); u.bird.rotation.y = Math.atan2(p.x - h.x, p.z - h.z); }
      if (u.ice) { u.ice.emissiveIntensity = 0.9 * k; u.ice.opacity = 0.72 - 0.34 * k; }
      if (u.glow) u.glow.emissiveIntensity = 0.7 * k;
    }
  }
}
