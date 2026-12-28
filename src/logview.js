// Draws the logging job: the logs, which tip up as they are lifted, stumps on the cut, and the log trucks.
import * as THREE from '../vendor/three.min.js';
import { C, mat, box, cyl, put, cast } from './parts.js';
import { LOGS, LOG_YARD, LOG_TRUCKS } from './terrain.js';
import { groundHeight, groundSlope, hash } from './world.js';
import { LOG } from './logging.js';

const UP = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
/** A few logs held by a choker. They hang from the origin: the hooked end is up, the rest reaches down. */
export function logModel(c) {
  const g = new THREE.Group(), bark = [mat(0x6d4a30), mat(0x7d5738), mat(0x5a4030)], cut = mat(0xe2ae6b), n = c.mass > 600 ? 3 : 2;
  const r = 0.1 + Math.sqrt(c.mass / n / 18000) * 1.6;
  for (let i = 0; i < n; i++) {
    const a = i * Math.PI * 2 / n, long = LOG.long - i * 0.5, x = Math.cos(a) * r * 1.05, z = Math.sin(a) * r * 1.05;
    put(g, cyl(r * 0.85, r * 1.1, long, bark[i % 3], 8), x, -long / 2, z);
    put(g, cyl(r * 0.8, r * 0.8, 0.04, cut, 8), x, 0.02, z); put(g, cyl(r * 1.02, r * 1.02, 0.04, cut, 8), x, -long - 0.02, z);
  }
  put(g, cyl(r * 2.25, r * 2.25, 0.12, mat(C.dark), 10), 0, -0.8, 0);
  const flag = new THREE.Group(); put(flag, cyl(0.04, 0.04, 2.6, mat(C.dark), 5), 0, 1.3, 0); put(flag, box(1, 0.6, 0.05, mat(0xff7a1f, { emissive: 0x5a2600 })), 0.5, 2.3, 0);
  g.userData.logs = true; g.userData.flag = cast(flag);
  return cast(g);
}

/** From flat on the ground to upright under the hook. The hooked end stays where it is and the other swings in below it. */
export function poseLogs(m, c, held) {
  const flat = !c.parked, k = flat ? Math.min(1, Math.max(0, (c.tall - LOG.flat) / (LOG.long - LOG.flat))) : 0, s = flat ? groundSlope(c.x, c.z) : { x: 0, z: 0 }, steep = Math.hypot(s.x, s.z);
  // On a slope they point downhill.
  const dx = steep > 0.15 ? -s.x / steep : 0, dz = steep > 0.15 ? -s.z / steep : 1, top = c.y + 0.45 + (LOG.long - 0.45) * k;
  const out = LOG.long * Math.sqrt(1 - k * k) * (flat ? 1 / Math.hypot(1, steep * (1 - k)) : 1), lie = flat ? groundHeight(c.x + dx * out, c.z + dz * out) + 0.35 : c.y + 0.45;
  dir.set(-dx * out, top - (c.y * k + lie * (1 - k)), -dz * out).normalize();
  m.position.set(c.x, top, c.z); m.quaternion.setFromUnitVectors(UP, dir);
  const f = m.userData.flag; f.visible = !held && !c.delivered && !c.lost && c.onGround !== false; f.position.set(c.x - 0.9 * dx, c.y, c.z - 0.9 * dz - (steep > 0.15 ? 0 : 1.8));
}

function truck() {
  const g = new THREE.Group(), dark = mat(C.dark), paint = mat(0x3c7a86);
  put(g, box(0.9, 0.35, 11, dark), 0, 0.95, 0.5); put(g, box(2.5, 2.3, 2.1, paint), 0, 2, -5.6); put(g, box(2.2, 0.9, 0.1, mat(0x24404d)), 0, 2.5, -6.68); put(g, box(2.3, 0.8, 1, paint), 0, 1.3, -7);
  for (const z of [-2.6, 0.6, 4]) { put(g, box(2.7, 0.25, 0.3, dark), 0, 1.25, z); for (const s of [-1, 1]) put(g, box(0.14, 1.9, 0.2, mat(0xe0a526)), s * 1.3, 2.2, z); }
  for (const x of [-1.05, 1.05]) for (const z of [-5.6, 2.6, 4.2]) { const w = cyl(0.55, 0.55, 0.4, dark, 10); w.rotation.z = Math.PI / 2; put(g, w, x, 0.55, z); }
  return g;
}

export class LogView {
  constructor(scene) {
    for (const t of LOG_TRUCKS) put(scene, cast(truck()), t.x, t.y, t.z);
    const yard = new THREE.Mesh(new THREE.CircleGeometry(LOG_YARD.r + 2, 24), mat(0xa8946f)); yard.rotation.x = -Math.PI / 2; yard.receiveShadow = true;
    put(scene, yard, LOG_YARD.x, groundHeight(LOG_YARD.x, LOG_YARD.z) + 0.07, LOG_YARD.z);
    const wood = mat(0x6d4a30), top = mat(0xe2ae6b);
    LOGS.forEach((l, i) => { for (let n = 0; n < 3; n++) {
      const a = hash(i, n) * 6.28, d = 2.5 + n * 1.4, x = l.x - 2 + Math.cos(a) * d * 0.6, z = l.z + Math.sin(a) * d, y = groundHeight(x, z);
      put(scene, cast(cyl(0.34, 0.42, 1, wood, 8)), x, y + 0.1, z); put(scene, cyl(0.33, 0.33, 0.04, top, 8), x, y + 0.62, z);
    } });
  }
}
