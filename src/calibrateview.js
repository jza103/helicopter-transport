// Drawing the VR calibration guide in front of the pilot: a sign with what to do, a bar for how far along it is, and the
// board with the dot and the ring.
import * as THREE from '../vendor/three.min.js';
import { Sign, fill } from './cockpitview.js';

const HALF = 0.15, SCALE = 0.19; // m: half of the board, and how far full travel would be from its middle
export class CalibrateView {
  constructor(parent) {
    this.g = new THREE.Group(); this.g.position.set(0, 0, -0.8); this.g.visible = false; parent.add(this.g);
    // Always on top, so neither the window frames nor the panel cover it.
    const mat = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, opacity, transparent: true, fog: false, toneMapped: false, depthTest: false, depthWrite: false });
    const put = (to, geo, m, order, x = 0, y = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, 0); o.renderOrder = order; to.add(o); return o; };
    this.sign = new Sign(0.6, 0.11, 1200, 220); Object.assign(this.sign.m.material, { transparent: true, depthTest: false, depthWrite: false }); this.sign.m.renderOrder = 10; this.sign.m.position.y = 0.2; this.g.add(this.sign.m);
    this.bar = put(this.g, new THREE.PlaneGeometry(0.6, 0.008), mat(0xffc861), 11, 0, 0.138);
    this.board = new THREE.Group(); this.board.position.y = -0.03; this.g.add(this.board);
    put(this.board, new THREE.PlaneGeometry(HALF * 2, HALF * 2), mat(0x10161a, 0.8), 10);
    this.across = put(this.board, new THREE.PlaneGeometry(HALF * 1.9, 0.002), mat(0x6b7a84), 11); this.up = put(this.board, new THREE.PlaneGeometry(0.002, HALF * 1.9), mat(0x6b7a84), 11);
    this.ring = put(this.board, new THREE.RingGeometry(0.013, 0.0165, 32), mat(0xffc861), 12); this.dot = put(this.board, new THREE.CircleGeometry(0.0045, 20), mat(0xfff6e6), 13);
  }
  update(guide, on) {
    const s = guide.step; this.g.visible = on && !!s; if (!this.g.visible) return;
    const text = guide.sign, k = guide.done, run = guide.phase === 'run';
    this.sign.show(text, (c, W, H) => { c.fillStyle = 'rgba(16, 22, 26, 0.88)'; c.beginPath(); c.roundRect(0, 0, W, H, 24); c.fill(); fill(c, text, 30, 10, W - 60, H - 20, [84, 74, 64, 56, 48], '#fff6e6', { middle: true, align: 'center' }); });
    this.bar.visible = k > 0; this.bar.scale.x = Math.max(0.001, k); this.bar.position.x = -0.3 * (1 - k);
    // While the hands are to be kept still there is nothing to watch, so nobody steers by it.
    this.board.visible = run && s.id !== 'still' && s.id !== 'rest'; if (!this.board.visible) return;
    const size = s.aim ? SCALE : HALF * 0.93, at = (o, [x, y]) => o.position.set(...[x, y].map(v => Math.min(HALF, Math.max(-HALF, v * size))), 0), one = s.id === 'lever' || s.id === 'span', flat = s.id === 'pedals' || s.id === 'twist';
    this.across.visible = !one; this.up.visible = !flat; this.ring.visible = !!s.aim; at(this.dot, guide.dot());
    if (s.aim) { at(this.ring, guide.target); this.ring.material.color.set(guide.near ? 0x6fd08c : 0xffc861); }
  }
}
