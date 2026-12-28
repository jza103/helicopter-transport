// What every map's drawing shares: the ground, trees, landing pads and windsocks.
import * as THREE from '../vendor/three.min.js';
import { C, mat, box, cyl, put, cast } from './parts.js';
import { inCanyon } from './terrain.js';
import { CELL, landHeight } from './world.js';

/** The valley's colors for one triangle: its middle, and how steep it is. */
export function valleyPaint() {
  const grass = [0x8b8f45, 0xa39a4a, 0xb98c3f].map(v => new THREE.Color(v));
  const rock = new THREE.Color(0x8c7a70), snow = new THREE.Color(0xf6efe6), sand = new THREE.Color(0xcbb083);
  const strata = [0xc4683f, 0xd98c58, 0xb4573a, 0xe0a877].map(v => new THREE.Color(v));
  return (c, x, y, z, steep) => {
    const n = Math.abs(Math.sin(x * 12.9 + z * 78.2) * 43758) % 1;
    c.copy(grass[0]).lerp(grass[y > 70 ? 2 : 1], Math.min(1, n * 0.6 + Math.max(0, y) / 160));
    if (y < 0) c.copy(sand);
    if (steep > 8.5 || y > 205) c.copy(rock).offsetHSL(0, 0, (n - 0.5) * 0.06);
    if (y > 235 + n * 25 && steep < 12) c.copy(snow);
    // Red sandstone in bands where the canyon cuts through.
    if (x > 270 && inCanyon(x, z) > 0) { if (steep > 5) c.copy(strata[Math.floor(y / 11 + n * 0.4) % 4]); else c.copy(strata[3]).lerp(sand, 0.5).offsetHSL(0, 0, (n - 0.5) * 0.05); }
  };
}

const PATCH = 60; // cells along one side of a patch of ground, 600 m
/** The ground of a map in patches, a color for each triangle. Only the patches in view are drawn. */
export function landMesh(w, paint) {
  const group = new THREE.Group(), m = new THREE.MeshLambertMaterial({ vertexColors: true });
  for (let j = 0; j < w.rows; j += PATCH) for (let i = 0; i < w.cols; i += PATCH) group.add(patch(w, paint, m, i, j));
  return group;
}
function patch(w, paint, material, i0, j0) {
  const pos = [], col = [], c = new THREE.Color();
  const tri = (...p) => {
    const mid = k => (p[0][k] + p[1][k] + p[2][k]) / 3;
    paint(c, mid(0), mid(1), mid(2), Math.max(...p.map(a => a[1])) - Math.min(...p.map(a => a[1])));
    for (const v of p) { pos.push(...v); col.push(c.r, c.g, c.b); }
  };
  const v = (i, j) => [w.west + i * CELL, w.grid[j * (w.cols + 1) + i], w.north + j * CELL];
  for (let j = j0; j < Math.min(w.rows, j0 + PATCH); j++) for (let i = i0; i < Math.min(w.cols, i0 + PATCH); i++) {
    tri(v(i, j), v(i, j + 1), v(i + 1, j));
    tri(v(i + 1, j), v(i, j + 1), v(i + 1, j + 1));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, material);
  m.receiveShadow = true;
  return m;
}

/** Boulders over the solid boxes that stand for them, so what you see is what you run into. */
export function boulders(solids, colors = [0x8c7a70, 0x7d6d64, 0x9a887b]) {
  const group = new THREE.Group();
  solids.forEach((s, i) => {
    const g = new THREE.CylinderGeometry(0.62, 1.04, 1, 7, 2), p = g.attributes.position, seen = new Map();
    for (let k = 0; k < p.count; k++) {
      const key = [p.getX(k), p.getY(k), p.getZ(k)].map(v => v.toFixed(2)).join(), n = seen.get(key) ?? seen.set(key, Math.abs(Math.sin(k * 12.9 + i * 78.2) * 43758) % 1).get(key), wide = 0.9 + n * 0.22;
      p.setXYZ(k, p.getX(k) * wide, p.getY(k) + (p.getY(k) > 0.4 ? -n * 0.16 : p.getY(k) > -0.4 ? n * 0.1 : 0), p.getZ(k) * wide);
    }
    g.computeVertexNormals();
    // It goes a meter into the ground, which is not level.
    const m = new THREE.Mesh(g, mat(colors[i % colors.length])), tall = s.up + 1.4; m.scale.set(s.w / 2 * 1.08, tall, s.d / 2 * 1.08);
    put(group, m, s.x, s.top + 0.25 - tall / 2, s.z);
  });
  return cast(group);
}

export function forest(trees, shades = [0x3f5b45, 0x4c6a48, 0x35503f, 0xc27a30, 0xd39a3a]) {
  const group = new THREE.Group(), stands = new Map();
  // One stand of trees for each piece of the map, so that those out of view are not drawn.
  trees.forEach((t, i) => { const k = `${Math.floor(t[0] / 700)},${Math.floor(t[1] / 700)}`; stands.has(k) ? stands.get(k).push([t, i]) : stands.set(k, [[t, i]]); });
  const cone = new THREE.ConeGeometry(1, 1, 6); cone.translate(0, 0.5, 0);
  for (const stand of stands.values()) group.add(...treeStand(stand, cone, shades));
  return group;
}
function treeStand(stand, cone, shades) {
  const n = stand.length, a = new THREE.InstancedMesh(cone, mat(0xffffff), n), b = new THREE.InstancedMesh(cone, mat(0xffffff), n);
  const m = new THREE.Matrix4(), c = new THREE.Color();
  stand.forEach(([[x, z, h, y], i], k) => {
    c.set(shades[(i * 7) % (i % 3 ? 3 : 5)]);
    m.makeScale(h * 0.27, h * 0.7, h * 0.27).setPosition(x, y, z); a.setMatrixAt(k, m); a.setColorAt(k, c);
    m.makeScale(h * 0.19, h * 0.62, h * 0.19).setPosition(x, y + h * 0.38, z); b.setMatrixAt(k, m); b.setColorAt(k, c.offsetHSL(0, 0, 0.03));
  });
  a.castShadow = b.castShadow = true;
  return [a, b];
}

function decal(draw, size) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const c = cv.getContext('2d'); c.translate(128, 128); draw(c);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.CircleGeometry(size, 40), new THREE.MeshLambertMaterial({ map: tex, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.rotation.x = -Math.PI / 2; m.receiveShadow = true;
  return m;
}
export const padDecal = () => decal(c => {
  c.fillStyle = '#4a4d50'; c.beginPath(); c.arc(0, 0, 127, 0, 7); c.fill();
  c.strokeStyle = '#f7ecd8'; c.lineWidth = 8; c.beginPath(); c.arc(0, 0, 108, 0, 7); c.stroke();
  c.lineWidth = 17; c.beginPath(); c.moveTo(-34, -52); c.lineTo(-34, 52); c.moveTo(34, -52); c.lineTo(34, 52); c.moveTo(-34, 0); c.lineTo(34, 0); c.stroke();
}, 9);
export const shopDecal = () => decal(c => {
  c.fillStyle = '#4a4d50'; c.beginPath(); c.arc(0, 0, 127, 0, 7); c.fill();
  c.strokeStyle = '#ffc861'; c.lineWidth = 8; c.beginPath(); c.arc(0, 0, 108, 0, 7); c.stroke();
  // A wrench.
  c.rotate(0.7); c.lineWidth = 22; c.beginPath(); c.moveTo(0, -18); c.lineTo(0, 66); c.stroke();
  c.lineWidth = 20; c.beginPath(); c.arc(0, -42, 26, -0.95, Math.PI + 0.95); c.stroke();
}, 8);
export function windsock() {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) { const s = cyl(0.55 - i * 0.08, 0.63 - i * 0.08, 1, mat(i % 2 ? C.cream : C.red), 8); s.rotation.x = Math.PI / 2; put(g, s, 0, 0, -0.6 - i); }
  return g;
}

/** A strip laid over the ground through these points, for the road and for slide paths. */
export function ribbon(points, width, material, lift = 0.3) {
  const pos = [], idx = [], across = [-0.5, -0.25, 0, 0.25, 0.5];
  points.forEach((p, n) => {
    const q = points[Math.min(points.length - 1, n + 1)], o = points[Math.max(0, n - 1)], l = Math.hypot(q.x - o.x, q.z - o.z) || 1, nx = -(q.z - o.z) / l, nz = (q.x - o.x) / l, w = typeof width === 'function' ? width(n / (points.length - 1)) : width;
    for (const a of across) { const x = p.x + nx * a * w, z = p.z + nz * a * w; pos.push(x, landHeight(x, z) + (typeof lift === 'function' ? lift(n / (points.length - 1), a) : lift), z); }
    if (n) for (let i = 0; i < 4; i++) { const a = (n - 1) * 5 + i, b = n * 5 + i; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, material); m.receiveShadow = true; return m;
}
export const overlay = (color, n = 2) => new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -n });
