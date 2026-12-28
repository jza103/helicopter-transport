// Draws the ground crew that hooks loads up, and the signals they give with two bright wands.
import * as THREE from '../vendor/three.min.js';
import { C, mat, box, put, cast, person, settle } from './parts.js';

const { sin, max } = Math;
/** How far each arm is raised to the side and to the front, in radians, at time t. */
const POSES = {
  idle: () => [0.12, 0, 0.12, 0],
  wave: t => { const a = 2.45 + 0.45 * sin(t * 6); return [a, 0, a, 0]; }, // crossing overhead: over here
  come: t => { const a = 1.9 + 0.75 * sin(t * 5); return [0.15, a, 0.15, a]; }, // beckoning
  turn: t => [1.57, 0, 0.9 + 0.7 * sin(t * 4), 0],
  hold: () => [1.57, 0, 1.57, 0], // both arms straight out: hold it
  down: t => { const a = 1.05 + 0.5 * sin(t * 4); return [a, 0, a, 0]; },
  up: t => { const a = 2.1 + 0.5 * sin(t * 4); return [a, 0, a, 0]; },
  fetch: () => [0.2, 0.9, 0.2, 0.9], // both hands on the hook
  ready: () => [0.12, 0, 3.0, 0], // one arm straight up: hooked in hand
  lift: t => { const a = 2.1 + 0.7 * sin(t * 5); return [a, 0, a, 0]; },
};

export class CrewView {
  constructor(scene) { this.scene = scene; this.people = []; this.of = null; this.glow = new THREE.MeshBasicMaterial({ color: 0xff7a1f }); this.go = new THREE.MeshBasicMaterial({ color: 0x7dff6a }); }
  make() {
    const g = person(0xffd02e), vest = mat(0xffd02e), pale = mat(0xf7ffd9);
    put(g, new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 5, 0, 7, 0, 1.6), mat(C.red)), 0, 1.7, 0); put(g, box(0.54, 0.1, 0.36, pale), 0, 1.02, 0);
    const arms = [-1, 1].map(s => { const a = put(g, new THREE.Group(), s * 0.31, 1.36, 0); put(a, box(0.14, 0.62, 0.15, vest), 0, -0.3, 0); const wand = put(a, box(0.1, 0.75, 0.1, this.glow), 0, -0.95, 0); return { a, wand, s }; });
    cast(g); settle(g, { arms, glow: this.glow, go: this.go }); this.scene.add(g);
    return { g, arms, now: [0, 0, 0, 0] };
  }
  update(game, dt) {
    const all = game.marshals, t = game.time;
    if (this.of !== all) { this.people.forEach(p => this.scene.remove(p.g)); this.of = all; this.people = all.map(() => this.make()); }
    all.forEach((m, i) => {
      const p = this.people[i], want = POSES[m.sign](t), k = Math.min(1, 10 * dt);
      p.g.position.set(m.x, m.y + (m.pace ? max(0, sin(t * 11)) * 0.08 : 0), m.z); p.g.rotation.y = m.face;
      want.forEach((v, n) => { p.now[n] += (v - p.now[n]) * k; });
      p.arms.forEach(({ a, wand, s }, n) => { a.rotation.set(p.now[n * 2 + 1], 0, s * p.now[n * 2]); wand.visible = m.sign !== 'idle' && m.sign !== 'fetch'; wand.material = m.sign === 'ready' || m.sign === 'lift' ? this.go : this.glow; });
    });
  }
}
