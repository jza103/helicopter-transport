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
