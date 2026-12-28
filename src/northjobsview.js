// Draws the light jobs in the frozen north: the reindeer and their pen, and the thin ice with its cracks.
import * as THREE from '../vendor/three.min.js';
import { C, mat, box, put, cast, person, pile, Puffs } from './parts.js';
import { PEN, THIN } from './arctic.js';
import { groundHeight, landHeight, hash, WATER } from './world.js';

const rnd = n => (Math.random() - 0.5) * n;
function reindeer(i) {
  const g = new THREE.Group(), fur = mat([0x8a6b52, 0x75594a, 0x9c8470][i % 3]), pale = mat(0xd9cdbd), horn = mat(0xcbb594), k = 0.9 + 0.25 * hash(i, 4);
  put(g, box(0.75, 0.8, 1.7, fur), 0, 1.2, 0); put(g, box(0.5, 0.75, 0.45, pale), 0, 1.5, 0.9); put(g, box(0.36, 0.38, 0.75, fur), 0, 1.98, 1.2); put(g, box(0.3, 0.3, 0.2, pale), 0, 1.4, -0.9);
  for (const s of [-1, 1]) { const a = put(g, box(0.07, 0.95, 0.07, horn), s * 0.32, 2.55, 0.95); a.rotation.z = -s * 0.45; put(g, box(0.06, 0.4, 0.06, horn), s * 0.5, 2.75, 1.15).rotation.x = 0.8; }
  g.userData.legs = [[-0.24, 0.6], [0.24, 0.6], [-0.24, -0.6], [0.24, -0.6]].map(([x, z]) => put(g, box(0.17, 0.95, 0.17, fur), x, 0.48, z));
  g.scale.setScalar(k * 1.25); return cast(g);
}

export class NorthJobsView {
  constructor(g) {
    this.deer = Array.from({ length: 14 }, (_, i) => put(g, reindeer(i)));
    // A round pen, open towards the herd, with two wings that guide it in.
    const list = [], open = Math.atan2(235 - PEN.x, 60 - PEN.z), post = (x, z) => list.push([x, landHeight(x, z) - 0.3, z, 0.22, 2.3, 0.22, C.wood]), rail = (a, b) => { for (let k = 0; k < 5; k++) { const u = (k + 0.5) / 5, x = a[0] + (b[0] - a[0]) * u, z = a[1] + (b[1] - a[1]) * u; for (const y of [0.7, 1.5]) list.push([x, landHeight(x, z) + y, z, Math.abs(b[0] - a[0]) / 5 + 0.14, 0.14, Math.abs(b[1] - a[1]) / 5 + 0.14, 0xb98a55]); } };
    const ring = Array.from({ length: 23 }, (_, i) => { const a = open + 0.5 + i * (6.283 - 1) / 22; return [PEN.x + Math.sin(a) * (PEN.r + 2), PEN.z + Math.cos(a) * (PEN.r + 2)]; });
    const wing = (from, s) => Array.from({ length: 6 }, (_, i) => { const a = open + s * 0.42; return [from[0] + Math.sin(a) * i * 4.5, from[1] + Math.cos(a) * i * 4.5]; });
    for (const line of [ring, wing(ring[0], 1), wing(ring.at(-1), -1)]) line.forEach((p, i) => { post(...p); if (i) rail(line[i - 1], p); });
    for (const [x, z] of [[-6, -5], [5, -8]]) list.push([PEN.x + x, landHeight(PEN.x + x, PEN.z + z), PEN.z + z, 3, 0.9, 1.4, 0xd8b45c]);
    g.add(pile(list));
    this.keeper = put(g, cast(person(0x3f6f86)), PEN.x - 13, landHeight(PEN.x - 13, PEN.z + 18), PEN.z + 18);
    // Thin ice is dark, because the water shows through. Cracks spread from the middle.
    this.spots = THIN.map((p, n) => {
      const o = put(g, new THREE.Group(), p.x, landHeight(p.x, p.z) + 0.12, p.z), over = (geo, color, k, y) => { const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color, transparent: true, opacity: 0.85, polygonOffset: true, polygonOffsetFactor: -k, polygonOffsetUnits: -k })); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; return put(o, m, 0, y, 0); };
      over(new THREE.CircleGeometry(15, 20), [0x6f9fb3, 0x55899f, 0x3f7189][n], 2, 0); over(new THREE.CircleGeometry(9, 16), [0x5b8ca2, 0x41748b, 0x2c5b72][n], 3, 0.03);
      const cracks = Array.from({ length: 16 }, (_, i) => { const a = i * 2.4 + n, r = 1 + (i % 4) * 2, m = put(o, box(0.16, 0.05, 3.2 + 2 * hash(i, n), new THREE.MeshBasicMaterial({ color: 0xf2f8fb })), Math.sin(a) * (r + 1.6), 0.08, Math.cos(a) * (r + 1.6)); m.rotation.y = a + (hash(n, i) - 0.5); return m; });
      put(o, box(0.12, 3, 0.12, mat(C.dark)), 8, 1.5, -5); put(o, box(1.4, 0.8, 0.06, mat(0xe8782a)), 8.7, 2.6, -5);
      return { o, cracks };
    });
    this.team = [[2.3, 0.6], [2.9, -0.7]].map(([x, z], i) => { const p = put(g, cast(person(i ? 0xe8782a : 0xd9412b))); p.userData = { x, z }; return p; });
    this.drill = put(g, new THREE.Group()); put(this.drill, box(0.1, 1.8, 0.1, mat(C.dark)), 0, 0.9, 0); put(this.drill, box(0.7, 0.18, 0.18, mat(C.red)), 0, 1.7, 0);
    this.kicked = new Puffs(g, 90, 0xf6f9fc, 0.9, 0.6);
  }

  update(game, dt) {
    const t = game.time, kind = game.current?.kind, f = game.field, h = game.heli, herd = kind === 'herd' ? f : null, ice = kind === 'ice' ? f : null, kept = game.did('herd') && !herd;
    this.deer.forEach((m, i) => {
      // Once they are home they stay, dozing in the pen.
      const a = i * 2.4, r = PEN.r * 0.7 * Math.sqrt((i + 0.5) / 14), o = herd ? herd.deer[i] : kept ? { x: PEN.x + Math.cos(a) * r, z: PEN.z + Math.sin(a) * r, yaw: a, pace: 0 } : null;
      m.visible = !!o; if (!o) return;
      const run = Math.min(1, (o.pace ?? 0) / 5); m.position.set(o.x, groundHeight(o.x, o.z) + Math.abs(Math.sin(t * 9 + i)) * 0.16 * run, o.z); m.rotation.y = o.yaw;
      m.userData.legs.forEach((l, k) => { l.rotation.x = Math.sin(t * 11 + i + (k % 3 ? Math.PI : 0)) * 0.6 * run; });
      if (dt && run > 0.3 && Math.random() < dt * 7 * run) this.kicked.add({ life: 0.8, x: o.x + rnd(1), y: m.position.y + 0.3, z: o.z + rnd(1), vx: rnd(2), vy: 2, vz: rnd(2) });
    });
    this.keeper.visible = !!herd;
    const now = ice?.phase === 'fly' ? ice.spots.findIndex(s => !s.done) : -1;
    this.spots.forEach(({ o, cracks }, i) => { o.visible = !!ice; if (ice) cracks.forEach((c, k) => { c.visible = ice.spots[i].cracked * 16 > k; }); });
    // The two work beside the skids while it is steady enough.
    const out = !!ice?.here && ice.spots[now]?.work > 0.3, s = Math.sin(h.yaw), c = Math.cos(h.yaw), place = (m, x, z, y = 0) => { m.visible = out || ice?.phase === 'board'; if (out) m.position.set(h.x + x * c + z * s, Math.max(WATER, landHeight(h.x, h.z)) + 0.1 + y, h.z - x * s + z * c); };
    this.team.forEach((p, i) => { const { x, z } = p.userData; place(p, x, z); if (!out && ice?.phase === 'board') p.position.set(game.home.x + 11, game.home.y, game.home.z + 3 + i * 1.2); p.rotation.y = h.yaw + (i ? 0 : Math.PI); });
    place(this.drill, 2.6, 0, 0.1 * Math.sin(t * 20)); this.drill.visible = out; this.drill.rotation.y = t * 9;
    this.kicked.update(dt, 7, game.wind);
  }
}
