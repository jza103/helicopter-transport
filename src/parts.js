// Small building blocks for the models: colors, boxes, cylinders and people.
import * as THREE from '../vendor/three.min.js';

export const C = { haze: 0xf3c9a5, zenith: 0x6fa3bd, sun: 0xffdcae, red: 0xd9412b, cream: 0xf7ecd8, dark: 0x2a2f36, wood: 0xd59a55 };
export const mat = (color, more) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...more });
export const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
export const cyl = (a, b, h, m, n = 12) => new THREE.Mesh(new THREE.CylinderGeometry(a, b, h, n), m);
export const put = (parent, o, x = 0, y = 0, z = 0) => { o.position.set(x, y, z); parent.add(o); return o; };
export const cast = o => { o.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); return o; };
export function person(coat) {
  const g = new THREE.Group();
  put(g, box(0.5, 0.75, 0.32, mat(coat)), 0, 1.05, 0); put(g, box(0.42, 0.7, 0.28, mat(C.dark)), 0, 0.35, 0);
  put(g, new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), mat(0xd9a27a)), 0, 1.65, 0);
  return g;
}

let blob;
/** A round puff that fades out towards its edge. */
export function softBlob() {
  if (blob) return blob;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const c = cv.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,0.7)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  return (blob = new THREE.CanvasTexture(cv));
}
// A pool of square puffs, or soft round ones, for smoke, flames, water, dust and snow alike.
export class Puffs {
  constructor(scene, n, color, size, opacity, soft = false) {
    this.p = Array.from({ length: n }, () => ({ life: 0 })); this.next = 0;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3).fill(-999), 3));
    this.pts = new THREE.Points(g, new THREE.PointsMaterial({ color, size, transparent: true, opacity, depthWrite: false, ...(soft && { map: softBlob() }) })); this.pts.frustumCulled = false;
    scene.add(this.pts);
  }
  add(o) { Object.assign(this.p[this.next], o); this.next = (this.next + 1) % this.p.length; }
  update(dt, pull = 0, wind) {
    const a = this.pts.geometry.attributes.position;
    this.p.forEach((o, i) => {
      if ((o.life -= dt) <= 0) return a.setXYZ(i, 0, -999, 0);
      o.vy -= pull * dt; o.x += (o.vx + (wind?.x ?? 0)) * dt; o.y += o.vy * dt; o.z += (o.vz + (wind?.z ?? 0)) * dt;
      a.setXYZ(i, o.x, o.y, o.z);
    });
    a.needsUpdate = true;
  }
}

/** Many plain boxes as one mesh. Each is [x, y, z, width, height, depth, color], y at its foot. */
export function pile(list) {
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
export function beam(g, a, b, w, m) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), o = box(w, A.distanceTo(B), w, m);
  o.position.copy(A).lerp(B, 0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); g.add(o);
}

/** Gable roofs as one mesh. Each is [x, y, z, width, height, depth], the ridge along its depth. */
export function gables(list, color) {
  const pos = [];
  for (const [x, y, z, w, h, d] of list) {
    const a = x - w / 2, b = x + w / 2, f = z + d / 2, k = z - d / 2, t = y + h;
    const tri = (...p) => pos.push(...p);
    tri(a, y, f, b, y, f, x, t, f); tri(b, y, k, a, y, k, x, t, k);
    tri(b, y, f, b, y, k, x, t, k, b, y, f, x, t, k, x, t, f); tri(a, y, k, a, y, f, x, t, f, a, y, k, x, t, f, x, t, k);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  return cast(new THREE.Mesh(g, mat(color)));
}

/** Joins the plain painted meshes under a group into one, which is much quicker to draw. Whatever is in `keep` moves by itself and stays. */
export function fuse(root, keep = []) {
  const found = [], look = o => { if (keep.includes(o)) return; const m = o.material; if (o.isMesh && m.isMeshLambertMaterial && !m.map && !m.transparent) found.push(o); o.children.forEach(look); };
  look(root); if (found.length < 2) return;
  root.updateMatrixWorld(true);
  const home = root.matrixWorld.clone().invert(), to = new THREE.Matrix4(), turn = new THREE.Matrix3(), v = new THREE.Vector3(), pos = [], nor = [], col = [];
  for (const o of found) {
    const g = o.geometry.toNonIndexed(), p = g.attributes.position, n = g.attributes.normal, c = o.material.color; to.multiplyMatrices(home, o.matrixWorld); turn.getNormalMatrix(to);
    for (let i = 0; i < p.count; i++) { pos.push(...v.fromBufferAttribute(p, i).applyMatrix4(to)); nor.push(...v.fromBufferAttribute(n, i).applyMatrix3(turn).normalize()); col.push(c.r, c.g, c.b); }
    o.removeFromParent();
  }
  const g = new THREE.BufferGeometry();
  for (const [k, a] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3));
  root.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })));
}
