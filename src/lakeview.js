// Draws the lake country north of the valley: the lodge with its pad and jetty, the waterfall and the small power station below it.
import * as THREE from '../vendor/three.min.js';
import { C, mat, box, cyl, put, cast, person } from './parts.js';
import { FALLS, LAKE_LINE, LAWN, LODGE, WATER, groundHeight } from './terrain.js';
import { padDecal } from './landview.js';

const gable = (wide, high, long, m) => { const s = new THREE.Shape(); s.moveTo(-wide / 2, 0); s.lineTo(wide / 2, 0); s.lineTo(0, high); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: long, bevelEnabled: false }); g.translate(0, 0, -long / 2); return new THREE.Mesh(g, m); };

export class LakeView {
  constructor(land, sock) {
    this.lodge(land); this.falls(land); sock(-14, 12, LODGE);
  }

  lodge(land) {
    const g = new THREE.Group(), wood = mat(C.wood), dark = mat(C.dark), log = mat(0x7a4d2c), glass = mat(0xffd27a, { emissive: 0x6b4310 }); g.position.set(LODGE.x, LODGE.y, LODGE.z);
    put(g, padDecal(), 0, 0.1, 0); put(g, box(15, 0.1, 15, mat(0xa8946f)), LAWN.x - LODGE.x, 0.05, LAWN.z - LODGE.z);
    // A big A-frame that looks out over the water.
    const house = new THREE.Group(); put(g, house, 4, 0, -30); house.rotation.y = Math.PI / 2;
    put(house, box(15, 0.6, 19, mat(0x8c7a70)), 0, 0.3, 0); put(house, gable(13, 10, 15, wood), 0, 0.6, 0);
    for (const s of [-1, 1]) { const r = box(0.4, 12.6, 16.5, mat(C.red)); r.rotation.z = s * Math.atan2(6.5, 10); put(house, r, s * 3.4, 5.75, 0); }
    put(house, gable(8.4, 6.4, 15.2, glass), 0, 1.4, 0); put(house, box(0.3, 6.6, 15.4, log), 0, 4.2, 0); put(house, box(8.6, 0.3, 15.4, log), 0, 3.6, 0);
    put(house, box(1.4, 5, 1.4, mat(0x8c7a70)), 2.6, 8.4, 4);
    // The jetty, with two canoes.
    const shore = -64, end = -96;
    put(g, box(end - shore, 0.25, 2.4, wood), (shore + end) / 2, WATER - LODGE.y + 1.6, 2);
    for (let x = shore; x >= end; x -= 8) for (const z of [0.9, 3.1]) put(g, cyl(0.14, 0.14, 5, log, 6), x, WATER - LODGE.y, z);
    [[-82, 5, 0xd9412b], [-89, -1.4, 0x2f7e94]].forEach(([x, z, c]) => { const b = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6, 0, 6.2832, Math.PI / 2, Math.PI / 2), mat(c, { side: THREE.DoubleSide })); b.scale.set(2.6, 0.7, 0.6); put(g, b, x, WATER - LODGE.y + 0.55, z); });
    for (const [x, z, c] of [[36, 1, 0xf2c230], [37, 5, 0x6b8f5a]]) put(g, person(c), x, 0.05, z).rotation.y = 1.6;
    put(g, box(3, 1.6, 2, dark), 13, 0.8, -12); // the fuel store
    land.add(cast(g));
  }

  falls(land) {
    // White water down the face of the cliff, in strips that follow the rock.
    const pos = [], idx = [], rows = 26, wide = 7;
    for (let i = 0; i <= rows; i++) for (let k = 0; k <= 4; k++) { const z = FALLS.z - 22 + i * 1.75, x = FALLS.x + (k / 4 - 0.5) * wide * (0.7 + 0.5 * i / rows); pos.push(x, Math.max(WATER, groundHeight(x, z)) + 0.8 + (k % 2) * 0.35, z); if (i && k) { const n = i * 5 + k; idx.push(n - 6, n - 1, n - 5, n - 5, n - 1, n); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    land.add(new THREE.Mesh(g, mat(0xf2f8fa, { emissive: 0x4a5a60, side: THREE.DoubleSide })));
    const { x, z } = LAKE_LINE.b, hut = new THREE.Group(); put(land, hut, x - 7, groundHeight(x - 7, z) - 0.3, z - 2);
    put(hut, box(6, 3.6, 5, mat(C.cream)), 0, 1.8, 0); put(hut, gable(7, 2.4, 6, mat(0x3c7a86)), 0, 3.6, 0); put(hut, box(1.4, 2.2, 0.1, mat(C.dark)), 0, 1.1, 2.55);
    cast(hut);
  }
}
