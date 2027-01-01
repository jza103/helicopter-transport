// The inside of every helicopter: seats, walls and roof, the people in it, and the second set of controls.
// It hangs in a group whose middle is the pilot's eyes, at real size, for the regular first-person view and for VR alike.
// Everything that can move is a box or a ball of two instanced meshes, so a full cabin costs two draw calls.
import * as THREE from '../vendor/three.min.js';
import { CABINS, insideOf, photographers } from './cabin.js';
import { STICK, STICK_ARM, STICK_LEAN, LEVER } from './cockpit.js';
import { has } from './student.js';
import { AIRCRAFT } from './aircraft.js';
import { COCKPITS } from './cockpits.js';
import { C, mat, box, cyl, put, beam, fuse } from './parts.js';

export const FLOOR = -1.14;
const HIP = -0.72, ROOF = 0.46, UP = new THREE.Vector3(0, 1, 0);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const COATS = {
  tourist: [0x2f7e94, 0xf2c230], camper: [0xd9412b, 0x6b8f5a, 0xe0a526, 0x2f7e94, 0xb98c3f], worker: [0xe8782a, 0xe8782a, 0xf2c230], skier: [0x7fd0e8, 0xd9412b, 0xf2c230, 0x8a5fa8, 0x4f9d6a],
  medic: [0xd9412b], firefighter: [0xe0a526], scientist: [0xd9412b, 0x2f7e94], engineer: [0xf2c230], doctor: [0xf4f1ea], mother: [0x8a5fa8], villager: [0xe8782a, 0x2f7e94, 0xf7ecd8, 0x4f9d6a, 0xd9412b], hiker: [0x4f9d6a, 0xd9412b, 0x2f7e94, 0xf2c230],
  seaman: [0x23405a], survivor: [0xc9cfd2, 0xe8782a], teacher: [0x35503f], modeler: [0x8a5fa8], student: [0xe0a526],
};
const SKIN = [0xd9a27a, 0x8d5a3c, 0xe8bc98, 0xb57a52], HAIR = [0x3a2a20, 0x1f1b1a, 0xb98c4a, 0x7a4d2c, 0xa9a9a6], TROUSERS = [0x3b454d, 0x5b4a3a, 0x2b3f58, 0x6b6a5c];

/** Seats, floor, walls and roof of one helicopter, as one mesh. The front doors are off and the nose is glass, to see the load by leaning out. */
function shellOf(craft) {
  const { left, right, back, seats, nose = 0 } = CABINS[craft], look = COCKPITS[craft], g = new THREE.Group(), dark = mat(C.dark), gray = mat(look.walls), floor = mat(look.floor), roof = mat(look.roof), frame = mat(look.frame), cloth = mat(look.cloth), trim = mat(AIRCRAFT[craft].look.body), edge = mat(look.edge), thick = look.bar;
  const mid = (left + right) / 2, wide = right - left, front = -0.42, deep = back - front, bar = (a, b, w = thick) => beam(g, a, b, w, frame), bubble = look.nose === 'bubble';
  put(g, box(wide, 0.03, deep, floor), mid, FLOOR, back - deep / 2);
  // Glass over the head of the Wren's pilot, with one rib across; a roof from the windshield on in all others.
  const over = bubble ? 0.42 : -0.35; put(g, box(wide, 0.04, back - over, roof), mid, ROOF, (back + over) / 2); if (bubble) for (const x of [left, mid, right]) bar([x, ROOF, 0.42], [x, ROOF, -0.35]); put(g, box(wide, ROOF - FLOOR, 0.04, gray), mid, (ROOF + FLOOR) / 2, back);
  const chair = ({ x, z, face, bench, own }) => {
    const o = put(g, new THREE.Group(), x, 0, z); o.rotation.y = face;
    if (bench) { put(o, box(0.56, 0.05, 0.42, cloth), 0, -0.76, 0); put(o, box(0.56, 0.4, 0.04, cloth), 0, -0.35, 0.2); return; }
    put(o, box(0.48, 0.09, 0.48, cloth), 0, -0.79, 0); const tall = own ? 0.5 : 0.58; put(o, box(0.46, tall, 0.08, cloth), 0, -0.78 + tall / 2, 0.255).rotation.x = 0.12; put(o, box(0.4, 0.3, 0.36, dark), 0, -0.98, 0.02);
  };
  chair({ x: 0, z: 0.06, face: 0, own: true }); // the back of the pilot's own seat is low, to see the people behind it
  seats.forEach(chair);
  // The nose is as wide as the front of a small cabin, also where the hold behind it is wider.
  const r = right - nose * 0.45, l = left + nose * 0.45, m = (l + r) / 2, posts = [[r, r - 0.12, right], [l, l + 0.2, left]];
  /** A window post from the roof to the floor. On the bubble it bulges outward. */
  const post = (x, inner, z, w) => {
    const a = [x, 0.45, -0.35], b = [inner, -0.34, z], c = [inner, FLOOR, z - (z < -1 ? 0 : 0.07)];
    if (!bubble) { bar(a, b, w); if (c) bar(b, c, w); return; }
    const at = t => { const u = 1 - t, v = [x, 0.06, -1.1], e = [inner, FLOOR, -0.98]; return [0, 1, 2].map(i => u * u * a[i] + 2 * u * t * v[i] + t * t * e[i]); }; for (let i = 0; i < 9; i++) bar(at(i / 9), at((i + 1) / 9), w);
  };
  for (const [x, inner, side] of posts) {
    post(x, inner, -0.98); bar([x, FLOOR, -0.45], [inner, FLOOR, -1.05]); bar([side, FLOOR, back], [side, FLOOR, -0.45], 0.05);
    bar([side, ROOF, 0.52], [side, FLOOR, 0.52], 0.05); bar([side, ROOF, back - 0.03], [side, FLOOR, back - 0.03], 0.05);
    // Behind the front door the wall comes up to the elbows, with the paint of the outside along its edge.
    const from = 0.52, long = back - from; put(g, box(0.03, 0.46, long, gray), side, FLOOR + 0.23, from + long / 2); put(g, box(0.05, 0.05, long, trim), side, FLOOR + 0.48, from + long / 2); put(g, box(0.04, 0.12, long, gray), side, ROOF - 0.06, from + long / 2);
    for (let z = from + 1.5; z < back - 0.6; z += 1.5) bar([side, ROOF, z], [side, FLOOR, z], 0.045);
  }
  bar([r, 0.45, -0.35], [l, 0.45, -0.35], thick * 1.2); bar([r - 0.12, FLOOR, -1.05], [l + 0.2, FLOOR, -1.05]); post(m, m, -1.12, thick * 0.75);
  if (!bubble) { bar([r - 0.12, -0.34, -0.98], [m, -0.34, -1.12], thick * 0.75); bar([l + 0.2, -0.34, -0.98], [m, -0.34, -1.12], thick * 0.75); }
  if (look.nose === 'plain') { // canvas straps along the roof, and a rolled-up net behind the front seats
    for (let z = 0.7; z < back; z += 0.45) put(g, box(wide, 0.025, 0.07, cloth), mid, ROOF - 0.03, z); put(g, cyl(0.05, 0.05, 0.7, cloth, 8), mid, ROOF - 0.09, 0.5).rotation.z = Math.PI / 2;
  }
  if (look.nose === 'heavy' || look.nose === 'wide') {
    // Switches over the head, between the two seats, and a second row of windows above the eyes.
    const o = put(g, new THREE.Group(), m, ROOF - 0.075, -0.06); o.rotation.x = 0.3; put(o, box(0.4, 0.05, 0.5, mat(look.hood))); const lamps = [C.red, 0xf2c230, 0x58c777, 0x7fd0e8, 0xf7ecd8].map(c => mat(c));
    for (let i = 0; i < 5; i++) for (let k = 0; k < 5; k++) put(o, box(0.03, 0.018, 0.03, (i * 3 + k) % 4 ? dark : lamps[(i + k * 2) % 5]), (i - 2) * 0.07, -0.032, (k - 2) * 0.085);
    const t = 0.24, y = 0.45 - 0.79 * t, z = -0.35 - 0.63 * t; bar([r - 0.12 * t, y, z], [m, y, -0.35 - 0.77 * t], thick * 0.7); bar([l + 0.2 * t, y, z], [m, y, -0.35 - 0.77 * t], thick * 0.7);
  }
  if (look.nose === 'heavy') for (const [x, , side] of posts) { const s = side < 0 ? 1 : -1; bar([x + s * 0.02, 0.3, -0.3], [x + s * 0.02, 0.02, -0.3], 0.022); for (let z = 0.7; z < back; z += 0.3) put(g, box(0.06, 0.03, 0.03, edge), side, FLOOR + 0.38, z); }
  if (look.nose === 'wide') {
    // The nose is closed below the windshield on the far side, and light runs along the roof of the hold.
    put(g, box(m - l - 0.2, 0.34, 0.03, frame), (m + l + 0.2) / 2, -0.53, -1.02); post((l * 2 + m) / 3, (l * 2 + m) / 3 + 0.08, -1.03, thick * 0.6);
    const glow = mat(0xffffff); for (const x of [left + 0.12, right - 0.12]) put(g, box(0.05, 0.02, back - 1, glow), x, ROOF - 0.03, back / 2 + 0.4);
  }
  bar([0.2, FLOOR + 0.08, -0.9], [-0.2, FLOOR + 0.08, -0.9], 0.03);
  fuse(g); const one = g.children.at(-1); one.material.emissive.set(0x0b0d0f); return one;
}

/** One mesh of many boxes or balls, filled again every frame. */
class Heap {
  constructor(shape, n) { this.m = new THREE.InstancedMesh(shape, new THREE.MeshLambertMaterial({ flatShading: true, emissive: 0x0b0d0f }), n); this.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.n = 0; this.max = n; this.color = new THREE.Color(); this.t = new THREE.Matrix4(); this.m.setColorAt(0, this.color); this.m.boundingSphere = new THREE.Sphere(); }
  /** A piece in the directions of `at`, with its middle at x, y, z. */
  add(at, x, y, z, w, h, d, color) { this.t.makeScale(w, h, d).setPosition(x, y, z).premultiply(at); this.push(color); }
  push(color) { if (this.n >= this.max) return; this.m.setMatrixAt(this.n, this.t); this.m.setColorAt(this.n++, this.color.set(color)); }
  end(reach) { const { m } = this; m.count = this.n; m.visible = this.n > 0; m.boundingSphere.copy(reach); m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; this.n = 0; }
}

export class CabinView {
  constructor() {
    this.g = new THREE.Group(); this.shells = {}; this.boxes = new Heap(new THREE.BoxGeometry(1, 1, 1), 1100); this.balls = new Heap(new THREE.IcosahedronGeometry(1, 1), 60); this.g.add(this.boxes.m, this.balls.m);
    this.who = []; this.reach = new THREE.Sphere(); this.bounds = new THREE.Box3(); this.world = new THREE.Matrix4();
    this.a = new THREE.Vector3(); this.b = new THREE.Vector3(); this.c = new THREE.Vector3(); this.d = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(0, 0, 0, 'YXZ'); this.one = new THREE.Vector3(1, 1, 1);
    this.body = new THREE.Matrix4(); this.chest = new THREE.Matrix4(); this.head = new THREE.Matrix4(); this.gear = new THREE.Matrix4();
  }

  /** `hands` is where the controls are: { fwd, right, yaw, lever }. In VR the cockpit draws the pilot's own set. */
  update(game, dt, hands, vr) {
    const { craft } = game; if (this.craft !== craft) { this.shell?.removeFromParent(); this.g.add((this.shell = this.shells[craft] ??= shellOf(craft))); this.craft = craft; this.who = []; }
    if (!this.g.visible) return;
    const { seats, litter } = CABINS[craft], { people, litter: ill, boxes, cat, kid } = insideOf(game), shots = photographers(game);
    // A moment after the last photo of a stop they look at their pictures.
    if (this.stop !== game.stop || this.tour !== game.tour) { this.since = this.tour === game.tour && game.stop > this.stop ? 0 : 99; this.stop = game.stop; this.tour = game.tour; }
    this.since += dt; this.time = game.time; this.bounds.makeEmpty();
    people.forEach((p, i) => this.sit(game, p, i, seats[p.seat], shots, dt));
    if (ill) this.lie(litter);
    for (let i = 0; i < boxes; i++) { const o = seats[1 + i], loose = game.field?.box, x = o.x + (loose?.slide ?? 0) * 0.4 * (loose?.way ?? 1), { z } = o; this.box(null, x, -0.55, z, 0.4, 0.36, 0.34, 0xf4f1ea); this.box(null, x, -0.35, z, 0.42, 0.05, 0.36, 0xd9412b); this.mark(x, -0.5, z); }
    if (kid) this.goat(seats[0]);
    if (cat > 0) this.snowcat(cat);
    // An empty seat beside the pilot, or a teacher or a student in it, keeps its controls. For passengers they are taken out, as in real helicopters.
    if (!kid && !people.some(p => p.seat === 0 && !['teacher', 'student'].includes(p.kind))) { this.controls(seats[0].x, hands); this.mark(seats[0].x, -0.7, -0.3); }
    if (!vr) { this.controls(0, hands); this.mark(0, -0.7, -0.3); this.box(null, -0.42, -0.86, -0.98, 0.75, 0.2, 0.2, COCKPITS[craft].panel); this.box(null, -0.42, -0.74, -0.95, 0.8, 0.03, 0.28, COCKPITS[craft].hood); this.box(null, -0.42, -0.755, -0.805, 0.8, 0.012, 0.012, COCKPITS[craft].edge); }
    this.bounds.getBoundingSphere(this.reach); this.reach.radius += 0.75; this.boxes.end(this.reach); this.balls.end(this.reach);
  }

  mark(x, y, z) { this.bounds.expandByPoint(this.d.set(x, y, z)); }
  box(at, ...o) { this.boxes.add(at ?? this.world, ...o); }
  /** A box from one place to another. */
  limb(a, b, w, d, color) { const h = this.boxes; this.d.subVectors(b, a); const long = this.d.length() || 0.01; this.q.setFromUnitVectors(UP, this.d.divideScalar(long)); h.t.compose(this.d.addVectors(a, b).multiplyScalar(0.5), this.q, this.c.set(w, long, d)); h.push(color); }
  turned(m, x, y, z, yaw, pitch = 0, roll = 0) { return m.compose(this.d.set(x, y, z), this.q.setFromEuler(this.e.set(pitch, yaw, roll)), this.one); }

  /** The cyclic, the collective and the pedals of one seat. They move together with the other set. */
  controls(x, { fwd, right, yaw, lever }) {
    const m = this.gear, gray = 0x5a656d, dark = C.dark, foot = STICK[1] - STICK_ARM;
    this.turned(m, x, foot, STICK[2], 0, -fwd * STICK_LEAN, -right * STICK_LEAN); this.box(m, 0, 0.2, 0, 0.026, 0.4, 0.026, gray); this.box(m, 0, 0.46, 0, 0.04, 0.13, 0.04, dark); this.box(m, 0, 0.535, -0.004, 0.05, 0.035, 0.05, dark); this.box(m, 0.012, 0.556, 0, 0.012, 0.01, 0.012, C.red);
    this.turned(m, x + 0.3 * Math.sign(LEVER[0]), -0.95, 0.28, 0, 0.12 + lever * 0.42); this.box(m, 0, 0, -0.25, 0.026, 0.026, 0.4, gray); this.box(m, 0, 0, -0.5, 0.04, 0.04, 0.16, dark);
    for (const s of [-1, 1]) { this.turned(m, x + s * 0.12, FLOOR + 0.16, -0.78 - s * yaw * 0.07, 0, -0.5); this.box(m, 0, 0, 0, 0.1, 0.17, 0.02, gray); this.box(m, 0, -0.08, -0.08, 0.02, 0.02, 0.16, gray); }
  }

  /** What one passenger is doing: where they look, whether they hold up a camera, and to which side they lean. */
  mind(game, p, i, seat, shots) {
    const cabin = CABINS[game.craft], t = this.time, out = seat.x < (cabin.left + cabin.right) / 2 ? 1 : -1, glance = Math.sin(t * 0.31 + i * 2.1), window = out * Math.PI / 2;
    const calm = { does: 'rest', yaw: seat.face + (seat.bench ? glance * 0.7 : wrap(window - seat.face) * (0.45 + 0.35 * glance)), pitch: -0.12 + 0.1 * Math.sin(t * 0.23 + i), lean: 0, out };
    const cross = game.gripe && !game.heli.grounded;
    if (p.kind === 'medic') { const l = cabin.litter; return { ...calm, does: 'tend', yaw: Math.atan2(seat.x - l.x, seat.z - l.z), pitch: -0.7 }; }
    if (p.kind === 'teacher') return { ...calm, yaw: Math.sin(t * 0.4) > 0.6 ? -1.2 : glance * 0.3, pitch: -0.1 };
    // A student looks at whoever they talk to, and otherwise out of the front.
    if (p.kind === 'student') return { ...calm, does: 'fly', yaw: t - (game.field.spoke ?? -9) < 2.5 ? Math.atan2(seat.x, seat.z) : glance * 0.25, pitch: -0.1 };
    if (p.kind === 'modeler' && game.field?.phase === 'reach') { const e = game.field.reach, close = e && e.d < 14; return { ...calm, does: close ? 'reach' : 'rest', yaw: e ? Math.atan2(-e.right, e.ahead) : window, pitch: close ? -0.5 : -0.15, lean: close ? 1.6 : 0.3 }; }
    // Whoever has had enough holds on tight and looks at the pilot.
    if (cross) return { ...calm, does: 'brace', yaw: Math.atan2(seat.x, seat.z), pitch: 0 };
    if (p.kind !== 'tourist') return calm;
    if (this.since < 3.2) return this.since < 0.12 ? { ...calm, does: 'aim', yaw: this.last ?? window, pitch: -0.05, lean: 1, snap: true } : { ...calm, does: 'review', pitch: -0.55, yaw: seat.face };
    if (!shots) return { ...calm, does: 'hold' };
    const { stage, side, yaw, pitch, snap } = shots, mine = side ? (side === 'left') === (out > 0) : yaw === null || Math.abs(wrap(yaw - window)) < 1.9, to = yaw ?? window;
    if (stage === 'ride') return (t + i * 9) % 19 < 3.5 ? { ...calm, does: 'aim', yaw: window + glance * 0.4, pitch: -0.2, lean: 0.6 } : { ...calm, does: 'hold' };
    if (stage === 'ready') return { ...calm, does: 'hold', yaw: to, pitch };
    if (!mine) return { ...calm, does: 'hold', yaw: to, pitch }; // the other one waits, and looks where they look
    // The nose has to come round: they look at the pilot and point out of their own window, where they want it.
    if (stage === 'point') return { ...calm, does: 'point', yaw: Math.sin(t * 1.3) > 0.1 ? Math.atan2(seat.x, seat.z) : window, pitch: 0, lean: 0.4 };
    this.last = to; return { ...calm, does: 'aim', yaw: to, pitch, lean: 1, snap };
  }

  sit(game, p, i, seat, shots, dt) {
    const w = this.mind(game, p, i, seat, shots), s = (this.who[i] ??= { seat: null }), coats = COATS[p.kind], coat = coats[i % coats.length], skin = SKIN[(i * 7 + p.seat) % 4], hair = HAIR[(i * 3 + p.seat) % 5], legs = TROUSERS[(i + p.seat) % 4], camera = p.kind === 'tourist';
    if (s.seat !== p.seat || s.kind !== p.kind) Object.assign(s, { seat: p.seat, kind: p.kind, yaw: w.yaw, pitch: w.pitch, twist: 0, lean: 0, held: 0, cam: null });
    const k = 1 - Math.exp(-5 * dt), { x, z, face } = seat, to = (v, goal) => v + (goal - v) * k;
    // The body turns part of the way, and the head the rest, no further than a neck can.
    const busy = ['aim', 'point'].includes(w.does); s.twist = to(s.twist, clamp(wrap(w.yaw - face), -1.9, 1.9) * (busy ? 0.6 : 0.15)); s.lean = to(s.lean, w.lean);
    s.yaw += wrap(w.yaw - s.yaw) * k; s.yaw = face + s.twist + clamp(wrap(s.yaw - face - s.twist), -1.25, 1.25); s.pitch = to(s.pitch, w.pitch);
    const { body, chest, head } = this, B = this.boxes, jolt = Math.sin(this.time * 41 + i) * 0.006 * (game.heli.shake ?? 0), shift = -w.out * 0.13 * s.lean;
    this.mark(x, -0.4, z); this.turned(body, x, HIP + jolt, z, face);
    for (const f of [-1, 1]) { B.add(body, f * 0.1, 0.06, -0.18, 0.15, 0.14, 0.46, legs); B.add(body, f * 0.1, -0.2, -0.37, 0.12, 0.42, 0.12, legs); B.add(body, f * 0.1, -0.385, -0.43, 0.11, 0.08, 0.25, 0x23272c); }
    this.turned(chest, x + shift * 0.6, HIP + jolt, z + 0.06 * Math.cos(face), face + s.twist, 0, clamp(shift, -0.2, 0.2) * Math.cos(face + s.twist));
    B.add(chest, 0, 0.27, 0, 0.36, 0.48, 0.21, coat); B.add(chest, 0, 0.45, 0, 0.42, 0.13, 0.2, coat); B.add(chest, 0, 0.53, 0, 0.1, 0.09, 0.1, skin); B.add(chest, 0, 0.27, -0.108, 0.045, 0.48, 0.008, 0x23272c); B.add(chest, 0, 0.09, -0.108, 0.37, 0.045, 0.008, 0x23272c);
    const at = this.a.set(0, 0.67, -0.02).applyMatrix4(chest).clone(); this.turned(head, at.x, at.y, at.z, s.yaw, s.pitch);
    // A face with eyes, so it is plain where they look, and a headset over the hair.
    this.balls.add(head, 0, 0, 0, 0.095, 0.122, 0.108, skin); this.balls.add(head, 0, 0.032, 0.022, 0.104, 0.112, 0.108, hair);
    B.add(head, 0, -0.012, -0.112, 0.022, 0.034, 0.03, skin); for (const f of [-1, 1]) { B.add(head, f * 0.036, 0.018, -0.099, 0.02, 0.015, 0.014, 0x1f1b1a); B.add(head, f * 0.107, -0.005, 0.01, 0.03, 0.075, 0.06, 0x6f7d86); B.add(head, f * 0.106, 0.075, 0.01, 0.012, 0.12, 0.022, C.dark); }
    B.add(head, 0, 0.138, 0.01, 0.215, 0.014, 0.022, C.dark); B.add(head, -0.05, -0.062, -0.12, 0.07, 0.012, 0.012, C.dark);
    // Hands: on the knees, on the seat, on the patient, pointing, or on the camera.
    const hand = [-1, 1].map(f => new THREE.Vector3(f * 0.11, w.does === 'brace' ? 0.02 : 0.15, w.does === 'brace' ? -0.02 : -0.3)); if (w.does === 'brace') { hand[0].x = -0.23; hand[1].x = 0.23; }
    if (w.does === 'tend') hand.forEach((h, n) => h.set((n ? 1 : -1) * 0.1, 0.2 + 0.03 * Math.sin(this.time * 2 + n), -0.46));
    hand.forEach(h => h.applyMatrix4(camera || w.does === 'tend' ? chest : body));
    if (camera) {
      // Beside the pilot they hold it out and watch its screen, so it is not hidden behind their head. Behind the pilot it is
      // up at the eye. Otherwise it is in both hands in front of the chest, or lifted to look at the picture just taken.
      const eye = w.does === 'aim', see = w.does === 'review', out = p.seat === 0, goal = eye ? (out ? this.b.set(at.x - Math.sin(s.yaw) * 0.36, at.y + 0.05, at.z - Math.max(0, Math.cos(s.yaw)) * 0.36 - 0.2 * Math.abs(Math.sin(s.yaw))) : this.b.set(0, 0.012, -0.175).applyMatrix4(head)) : this.b.set(see ? 0 : 0.03, see ? 0.42 : 0.2, see ? -0.33 : -0.27).applyMatrix4(chest);
      s.held = to(s.held, eye ? 1 : 0); s.cam ? s.cam.lerp(goal, 1 - Math.exp(-9 * dt)) : (s.cam = goal.clone());
      const m = this.gear, kick = w.snap ? 0.03 : 0; this.turned(m, s.cam.x, s.cam.y, s.cam.z, face + s.twist + wrap(s.yaw - face - s.twist) * s.held, s.pitch * s.held + (see ? 0.45 : -0.35) * (1 - s.held) + kick);
      B.add(m, 0, 0, 0, 0.145, 0.09, 0.055, 0x23272c); B.add(m, 0, 0.056, 0, 0.055, 0.028, 0.05, 0x23272c); B.add(m, 0, -0.004, -0.06, 0.066, 0.066, 0.075, 0x3b454d); B.add(m, 0, -0.004, -0.099, 0.05, 0.05, 0.006, w.snap ? 0xffffff : 0x4d7fa0); B.add(m, 0.05, 0.05, 0.005, 0.02, 0.012, 0.02, C.red);
      B.add(m, 0, 0, 0.029, 0.09, 0.062, 0.004, see || (eye && out) ? 0x9fdcf2 : 0x10161a);
      if (w.snap) { this.glare ??= new THREE.Color(9, 9, 8); this.balls.t.makeScale(0.075, 0.06, 0.03).setPosition(0, 0.09, -0.04).premultiply(m); this.balls.push(this.glare); }
      hand[0].set(-0.085, -0.025, 0.005).applyMatrix4(m); hand[1].set(0.085, -0.01, 0.005).applyMatrix4(m);
      if (w.does === 'point') { // with the arm nearest the nose, past their own head
        const n = w.out > 0 ? 1 : 0; hand[n].set((n ? 1 : -1) * 0.21, 0.44, 0).applyMatrix4(chest); hand[n].x -= w.out * 0.38; hand[n].y += 0.2 + 0.04 * Math.sin(this.time * 6); hand[n].z -= 0.3;
      }
    }
    if (p.kind === 'mother') { B.add(chest, 0, 0.24, -0.2, 0.32, 0.15, 0.17, 0xf7ecd8); this.balls.add(chest, -0.13, 0.3, -0.21, 0.06, 0.06, 0.06, skin); hand[0].set(-0.12, 0.2, -0.3).applyMatrix4(chest); hand[1].set(0.12, 0.2, -0.3).applyMatrix4(chest); }
    // Both arms out of the door, towards the model in the tree. What has been fetched lies in the lap.
    if (w.does === 'reach') { const e = game.field.reach, far = Math.max(1, e.d / 0.55), l = clamp(-e.right / far, 0.25, 0.55); hand.forEach((o, n) => o.set(chest.elements[12] - l, HIP + 0.28 + clamp(e.up / far, -0.25, 0.3), chest.elements[14] - 0.18 + n * 0.16 - clamp(e.ahead / far, -0.25, 0.25))); }
    if (p.kind === 'modeler' && game.field?.toys?.some(o => o.got)) { B.add(body, 0, 0.21, -0.25, 0.14, 0.15, 0.26, 0xe0342a); B.add(body, 0.2, 0.22, -0.25, 0.34, 0.03, 0.03, C.cream); B.add(body, 0, 0.32, -0.25, 0.62, 0.012, 0.04, C.cream); }
    // A hand of the student is on every control they have, and off it when the player takes that control.
    if (w.does === 'fly') {
      const { fwd, right, lever } = game.field.hands ?? { fwd: 0, right: 0, lever: 0 }, m = this.gear;
      if (!has(game, 'lever') && game.field.phase !== 'ready') { this.turned(m, x + 0.3 * Math.sign(LEVER[0]), -0.95, 0.28, 0, 0.12 + lever * 0.42); hand[0].set(0, 0.02, -0.5).applyMatrix4(m); }
      if (!has(game, 'cyclic') && game.field.phase !== 'ready') { this.turned(m, x, STICK[1] - STICK_ARM, STICK[2], 0, -fwd * STICK_LEAN, -right * STICK_LEAN); hand[1].set(0, 0.47, 0.02).applyMatrix4(m); }
    }
    s.hands ??= hand.map(h => h.clone());
    hand.forEach((goal, n) => {
      const f = n ? 1 : -1, h = s.hands[n]; h.lerp(goal, 1 - Math.exp(-14 * dt)); const from = this.a.set(f * 0.215, 0.46, 0).applyMatrix4(chest).clone();
      // Two bones of the same length, with the elbow hanging down and out.
      const bone = 0.28, far = Math.min(from.distanceTo(h), bone * 1.98), bend = Math.sqrt(Math.max(0, bone * bone - far * far / 4)), way = this.b.set(f * (w.does === 'aim' ? 1.1 : 0.45), -1, 0.15).transformDirection(chest), line = this.c.subVectors(h, from).normalize(); way.addScaledVector(line, -way.dot(line)).normalize();
      const elbow = new THREE.Vector3().addVectors(from, h).multiplyScalar(0.5).addScaledVector(way, bend); this.limb(from, elbow, 0.1, 0.1, coat); this.limb(elbow, h, 0.08, 0.08, coat);
      this.turned(this.gear, h.x, h.y, h.z, s.yaw); B.add(this.gear, 0, 0, 0, 0.07, 0.075, 0.075, skin);
      if (w.does === 'point' && Math.abs(h.x - from.x) > 0.35) B.add(this.gear, 0, 0, 0, 0.025, 0.025, 0.22, skin);
    });
  }

  /** The patient on a stretcher, under a blanket. */
  lie({ x, y, z, turn }) {
    const m = this.turned(this.body, x, y, z, turn); this.mark(x, y, z);
    this.box(m, 0, -0.06, 0, 0.52, 0.06, 1.72, 0xe8782a); this.box(m, 0, 0.06, 0.18, 0.44, 0.18, 1.25, 0x2f7e94); this.box(m, 0, 0.11, -0.42, 0.4, 0.17, 0.2, 0xf4f1ea); this.box(m, 0, 0.02, -0.68, 0.4, 0.08, 0.28, 0xf4f1ea);
    for (const k of [-0.15, 0.45]) this.box(m, 0, 0.155, k, 0.5, 0.02, 0.06, 0x23272c);
    this.balls.add(m, 0, 0.13, -0.67, 0.1, 0.1, 0.12, SKIN[0]); this.balls.add(m, 0, 0.12, -0.71, 0.108, 0.1, 0.11, HAIR[0]);
  }
  /** A young goat on the seat beside the pilot. It looks out, at the pilot, and down at its hooves, and wobbles along with the helicopter. */
  goat({ x, z }) {
    const t = this.time, m = this.turned(this.body, x, -0.72, z + 0.02, 0.15), fur = 0xe9dfcc, dark = 0x8a5a38, hoof = 0x2c2622; this.mark(x, -0.4, z);
    this.box(m, 0, 0.13, 0.02, 0.24, 0.24, 0.44, fur); this.box(m, 0, 0.27, 0.26, 0.05, 0.09, 0.05, fur); for (const s of [-1, 1]) { this.box(m, s * 0.08, 0.03, -0.28, 0.055, 0.06, 0.22, dark); this.box(m, s * 0.08, 0.03, -0.41, 0.06, 0.065, 0.06, hoof); this.box(m, s * 0.15, 0.06, 0.1, 0.08, 0.12, 0.24, dark); }
    const look = Math.sin(t * 0.43) > 0.3 ? -1.25 : Math.sin(t * 0.43) < -0.5 ? 0.9 : 0.1; this.peer = (this.peer ?? 0) + (look - (this.peer ?? 0)) * 0.05;
    this.turned(this.chest, x, -0.5, z - 0.18, 0.15 + this.peer * 0.4); this.box(this.chest, 0, 0.12, -0.03, 0.13, 0.3, 0.14, dark);
    const h = this.turned(this.head, x - 0.02 * this.peer, -0.2, z - 0.24, this.peer, -0.12 + 0.05 * Math.sin(t * 2.3), 0.1 * Math.sin(t * 0.7)); this.box(h, 0, 0, -0.03, 0.15, 0.15, 0.17, dark); this.box(h, 0, -0.025, -0.15, 0.1, 0.1, 0.13, fur); this.box(h, 0, -0.03, -0.215, 0.07, 0.06, 0.012, 0xd9a08c);
    const ear = 0.02 * Math.sin(t * 5) * (Math.sin(t) > 0.6 ? 1 : 0); for (const s of [-1, 1]) { this.box(h, s * 0.13, 0.02 + ear * s, 0.02, 0.14, 0.03, 0.07, dark); this.box(h, s * 0.045, 0.1, 0.03, 0.03, 0.08, 0.03, 0x6a5d50); this.box(h, s * 0.077, 0.025, -0.06, 0.012, 0.028, 0.034, 0x14100e); }
  }
  /** The refuge's snowcat, which drives in over the ramp. */
  snowcat(k) {
    const z = 10 - 2.6 * k, m = this.turned(this.body, -0.525, FLOOR, z, 0); this.mark(-0.525, -0.7, z - 1.2); this.mark(-0.525, -0.7, z + 1.2);
    for (const s of [-1, 1]) this.box(m, s * 0.42, 0.22, 0, 0.26, 0.4, 2, 0x23272c); this.box(m, 0, 0.5, 0, 0.8, 0.36, 1.9, C.red); this.box(m, 0, 0.92, 0.2, 0.74, 0.5, 1, 0x24404d); this.box(m, 0, 1.2, 0.2, 0.8, 0.07, 1.1, C.red);
    for (const s of [-1, 1]) this.box(m, s * 0.28, 0.55, -0.96, 0.12, 0.1, 0.03, 0xfff2c0);
  }
}
