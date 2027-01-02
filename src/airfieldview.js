// Draws the training airfield of the pilot license course: runway, pads, markings, the road, the mast, the pinnacle and the trees.
import * as THREE from '../vendor/three.min.js';
import { C, mat, box, put, cast, pile } from './parts.js';
import { AIRFIELD, FIELD_Y, RUNWAY, SCHOOL_PAD, HOVER_SPOT, FAR_PAD, STEEP_SPOT, TALL_SPOT, CLEARING, PINNACLE, MAST, ROAD_Z } from './airfield.js';
import { landMesh, forest, padDecal, windsock, overlay, ribbon } from './landview.js';
import { hash } from './world.js';

export class AirfieldView {
  constructor() {
    this.group = new THREE.Group(); this.socks = [];
    const g = this.group, grass = new THREE.Color(0x84994a), mown = new THREE.Color(0x93a855), hill = new THREE.Color(0x6f8249);
    g.add(landMesh(AIRFIELD, (c, x, y, z) => { c.copy(y > FIELD_Y + 1 ? hill : Math.floor(x / 40) % 2 ? grass : mown).offsetHSL(0, 0, (hash(Math.round(x), Math.round(z)) - 0.5) * 0.04); }));
    const list = [], flat = (x, z, w, d, color, up = 0.06) => list.push([x, FIELD_Y + up - 0.05, z, w, 0.1, d, color]), cone = (x, z) => list.push([x, FIELD_Y, z, 0.5, 0.8, 0.5, 0xe8702a]);
    // The runway, with a center line to track and bars at both ends.
    const length = RUNWAY.from - RUNWAY.to, middle = (RUNWAY.from + RUNWAY.to) / 2;
    flat(RUNWAY.x, middle, RUNWAY.wide, length, 0x4a4d50);
    for (let z = RUNWAY.to + 30; z < RUNWAY.from - 30; z += 24) flat(0, z, 0.9, 12, 0xf7ecd8, 0.13);
    for (const z of [RUNWAY.from - 8, RUNWAY.to + 8]) for (let x = -9; x <= 9; x += 3) flat(x, z, 1.4, 10, 0xf7ecd8, 0.13);
    for (const x of [-12.5, 12.5]) for (let z = RUNWAY.to; z <= RUNWAY.from; z += 40) list.push([x, FIELD_Y, z, 0.3, 0.6, 0.3, 0xffc861]);
    // The square of the hover taxi, and the spot for the turns.
    const s = HOVER_SPOT;
    flat(s.x + 10, s.z - 10, 26, 26, 0x6f7376, 0.04);
    for (const [x, z, w, d] of [[10, 0, 20, 0.3], [10, -20, 20, 0.3], [0, -10, 0.3, 20], [20, -10, 0.3, 20]]) flat(s.x + x, s.z + z, w, d, 0xffc861, 0.12);
    for (const [x, z] of [[0, 0], [0, -20], [20, -20], [20, 0]]) { flat(s.x + x, s.z + z, 1.6, 1.6, 0xf7ecd8, 0.15); cone(s.x + x - (x ? -3 : 3), s.z + z - (z ? -3 : 3)); }
    for (const p of [SCHOOL_PAD, FAR_PAD, STEEP_SPOT, TALL_SPOT, CLEARING]) { put(g, padDecal(), p.x, FIELD_Y + 0.14, p.z); for (let i = 0; i < 8; i++) cone(p.x + Math.sin(i * 0.785) * 11, p.z + Math.cos(i * 0.785) * 11); }
    // The mast, striped so that it shows from far off, and the ring of the turns around it.
    for (let i = 0; i < 8; i++) list.push([MAST.x, FIELD_Y + i * 3, MAST.z, 1.2 - i * 0.08, 3, 1.2 - i * 0.08, i % 2 ? C.cream : C.red]);
    for (let i = 0; i < 40; i++) { const a = i / 40 * 6.2832; flat(MAST.x + Math.sin(a) * 150, MAST.z + Math.cos(a) * 150, 2, 2, 0xf7ecd8, 0.1); }
    g.add(cast(pile(list)));
    // A straight road for the S-turns, and the pinnacle.
    g.add(ribbon(Array.from({ length: 101 }, (_, i) => ({ x: -600 + i * 12, z: ROAD_Z })), 7, overlay(0x55504a)));
    const rock = cast(box(PINNACLE.w, PINNACLE.up + 1, PINNACLE.w, mat(0x8c7a70))); put(g, rock, PINNACLE.x, FIELD_Y + (PINNACLE.up - 1) / 2, PINNACLE.z);
    put(g, padDecal(), PINNACLE.x, FIELD_Y + PINNACLE.up + 0.1, PINNACLE.z);
    g.add(forest(AIRFIELD.trees));
    for (const [x, z] of [[-30, 320], [30, -300]]) { put(g, box(0.25, 7, 0.25, mat(0xd8d2c4)), x, FIELD_Y + 3.5, z); const w = cast(windsock()); put(g, w, x, FIELD_Y + 6.8, z); this.socks.push(w); }
  }
}
