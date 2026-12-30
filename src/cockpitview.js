// The VR cockpit: the controls that hands hold, the gauges and buttons, and the hands. The seats and walls are in cabinview.js.
// Everything hangs in a group whose middle is the pilot's eyes, at real size. The rules are in cockpit.js.
import * as THREE from '../vendor/three.min.js';
import { C, mat, box, cyl, put, beam, fuse } from './parts.js';
import { show as valueOf } from './feel.js';
import { BUTTONS, KNOB, LAMP, LEVER, STICK, STICK_ARM, STICK_LEAN } from './cockpit.js';
import { FLOOR } from './cabinview.js';
import { massOf, weightOn } from './flight.js';
import { paintLoadBar } from './loadbar.js';
import { swellOf } from './floats.js';

const FONT = '"Barlow Condensed", "Arial Narrow", Arial, sans-serif';
const glow = (color, more) => new THREE.MeshBasicMaterial({ color, fog: false, ...more });
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** The mirror stands on an arm ahead of the nose glass. `hinge` is where the arm folds down, out of sight. */
export const MIRROR = { at: [0.34, -0.45, -1.9], hinge: [0.34, -1.12, -1.8], size: 0.23 };

/** What each control can do, in the words of the hand that holds it. */
function guide(what, side, held, say, wrist) {
  const [low, high] = side === 'left' ? ['X', 'Y'] : ['A', 'B'], hold = held ? [] : [['Grip', 'Take hold']];
  if (what === 'cyclic') return [...hold, [wrist ? 'Lean' : 'Move', 'Cyclic'], ['Twist', 'Pedals'], [low, 'Trim here'], [`Hold ${low}`, 'Trim off'], [high, say.main || 'Hook'], [`Hold ${high}`, 'Settings'], ['Stick', 'Nudge trim']];
  if (what === 'lever') return [...hold, [low, say.frozen ? 'Fly on' : 'Freeze'], [`Hold ${low}`, 'Pedal trim off'], [high, say.screenOn ? 'Screen off' : 'Screen'], [`Hold ${high}`, 'Settings'], ['Stick', 'Pedal trim']];
  return [[held ? 'Turn' : 'Grip', what === 'lamp' ? 'Aim' : 'Aim the mirror'], ['Trigger', what === 'lamp' ? say.lamp : say.mirror ? 'Fold away' : 'Turn to me']];
}

/** A little screen that is only drawn again when its text changes. */
export class Sign {
  constructor(wide, tall, w, h) {
    this.cv = document.createElement('canvas'); this.cv.width = w; this.cv.height = h; this.c = this.cv.getContext('2d');
    this.map = new THREE.CanvasTexture(this.cv); this.map.colorSpace = THREE.SRGBColorSpace; this.map.anisotropy = 4;
    this.m = new THREE.Mesh(new THREE.PlaneGeometry(wide, tall), glow(0xffffff, { map: this.map }));
  }
  show(key, draw) { if (key === this.key) return; this.key = key; this.c.clearRect(0, 0, this.cv.width, this.cv.height); draw(this.c, this.cv.width, this.cv.height); this.map.needsUpdate = true; }
}
/** One picture for everything on the panel that hardly ever changes, so that it is drawn in one go. `cell` works like a Sign. */
class Sheet {
  constructor(size = 1024) { this.sign = new Sign(1, 1, size, size); this.cells = []; }
  cell(x, y, w, h, wide, tall) {
    const { c, map } = this.sign, o = { m: new THREE.Object3D(), x, y, w, h, wide, tall, show(key, draw) { if (key === this.key) return; this.key = key; c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, w, h); c.clip(); c.clearRect(0, 0, w, h); draw(c, w, h); c.restore(); map.needsUpdate = true; } };
    this.cells.push(o); return o;
  }
  /** Lays the cells where their places are now. They do not move after this. */
  lay(g) {
    g.updateMatrixWorld(true); const home = g.matrixWorld.clone().invert(), size = this.sign.cv.width, v = new THREE.Vector3(), pos = [], uv = [], idx = [];
    this.cells.forEach(({ m, x, y, w, h, wide, tall }, i) => {
      for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { v.set((a - 0.5) * wide, (b - 0.5) * tall, 0).applyMatrix4(m.matrixWorld).applyMatrix4(home); pos.push(v.x, v.y, v.z); uv.push((x + a * w) / size, 1 - (y + (1 - b) * h) / size); }
      idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    });
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setIndex(idx);
    this.sign.m.geometry = q; this.sign.m.material.transparent = true; g.add(this.sign.m);
  }
}
/** The needles, marks and caps: small, plain and always moving. Their places are worked out here, and one mesh draws them all. */
class Bits {
  constructor(g) {
    this.g = g; this.list = []; g.traverse(o => { if (o.isMesh && o.material.isMeshBasicMaterial && !o.material.map && !o.material.transparent) this.list.push(o); });
    let n = 0; this.list.forEach(o => { o.geometry = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry; o.layers.disableAll(); n += o.geometry.attributes.position.count; });
    const a = () => new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage), q = new THREE.BufferGeometry(); this.pos = a(); this.col = a(); q.setAttribute('position', this.pos); q.setAttribute('color', this.col);
    this.m = new THREE.Mesh(q, glow(0xffffff, { vertexColors: true })); this.m.frustumCulled = false; g.add(this.m); this.home = new THREE.Matrix4(); this.to = new THREE.Matrix4(); this.v = new THREE.Vector3();
  }
  update() {
    const { v, to, pos, col } = this; let n = 0; this.home.copy(this.g.matrixWorld).invert();
    for (const o of this.list) {
      let on = o.visible; for (let q = o.parent; on && q !== this.g; q = q.parent) on = q.visible;
      const p = o.geometry.attributes.position, c = o.material.color; to.multiplyMatrices(this.home, o.matrixWorld);
      for (let i = 0; i < p.count; i++, n++) { if (on) v.fromBufferAttribute(p, i).applyMatrix4(to); else v.set(0, 0, 0); pos.setXYZ(n, v.x, v.y, v.z); col.setXYZ(n, c.r, c.g, c.b); }
    }
    pos.needsUpdate = col.needsUpdate = true;
  }
}
/** Text in as many lines as it needs, in the largest of these sizes that fits the box. Returns where the last line ends. */
export function fill(c, text, x, y, w, h, sizes, color, { middle = false, align = 'left' } = {}) {
  let lines, size;
  for (size of sizes) {
    c.font = `600 ${size}px ${FONT}`; lines = []; let line = '';
    for (const word of text.split(' ')) { const next = line ? line + ' ' + word : word; if (line && c.measureText(next).width > w) { lines.push(line); line = word; } else line = next; }
    lines.push(line); if (lines.length * size * 1.08 <= h) break;
  }
  const room = Math.max(1, Math.floor(h / (size * 1.08) + 0.01)); if (lines.length > room) { lines.length = room; lines[room - 1] += '…'; }
  const top = middle ? y + (h - lines.length * size * 1.08) / 2 : y; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'middle';
  lines.forEach((l, i) => c.fillText(l, align === 'center' ? x + w / 2 : x, top + (i + 0.54) * size * 1.08, w)); return top + lines.length * size * 1.08;
}
const write = (c, text, x, y, size, color, align = 'center', most) => { c.font = `700 ${size}px ${FONT}`; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'middle'; c.fillText(text, x, y, most); };

/** A round gauge. marks are [value, label] evenly spaced round the face, so a scale can be finer near its start. */
function dial(face, name, unit, marks, red = [], size = 0.056) {
  const s = face(256, 256, size * 2, size * 2), from = -2.36, span = 4.72, last = marks.length - 1;
  const share = v => { if (v <= marks[0][0]) return 0; for (let i = 1; i <= last; i++) if (v <= marks[i][0]) return (i - 1 + (v - marks[i - 1][0]) / (marks[i][0] - marks[i - 1][0])) / last; return 1; };
  const turn = v => from + span * share(v), g = new THREE.Group();
  s.show('face', c => {
    c.fillStyle = '#10161a'; c.beginPath(); c.arc(128, 128, 126, 0, 7); c.fill(); c.strokeStyle = '#5b6a72'; c.lineWidth = 5; c.beginPath(); c.arc(128, 128, 123, 0, 7); c.stroke();
    for (const [a, b, color] of red) { c.strokeStyle = color; c.lineWidth = 11; c.beginPath(); c.arc(128, 128, 110, turn(a) - Math.PI / 2, turn(b) - Math.PI / 2); c.stroke(); }
    c.strokeStyle = '#fff6e6'; c.lineWidth = 5;
    for (const [v, label] of marks) { const a = turn(v), x = Math.sin(a), y = -Math.cos(a); c.beginPath(); c.moveTo(128 + x * 116, 128 + y * 116); c.lineTo(128 + x * 100, 128 + y * 100); c.stroke(); if (label !== '') write(c, label, 128 + x * 78, 128 + y * 78, 34, '#fff6e6'); }
    write(c, name, 128, 212, 27, '#ffc861'); write(c, unit, 128, 236, 20, '#b9c4c9');
  });
  g.add(s.m);
  const needle = new THREE.Group(); put(needle, box(size * 0.07, size * 0.78, 0.002, glow(0xffffff)), 0, size * 0.3, 0); put(needle, new THREE.Mesh(new THREE.CircleGeometry(size * 0.12, 16), glow(0xffffff)), 0, 0, 0.002); put(g, needle, 0, 0, 0.004);
  return { g, set: v => { needle.rotation.z = -turn(v); } };
}

function hand(side) {
  const g = new THREE.Group(), glove = mat(0x3a4650), cuff = mat(C.red), out = side === 'left' ? -1 : 1;
  put(g, box(0.03, 0.075, 0.085, glove), out * 0.012, -0.005, 0.01); put(g, box(0.036, 0.08, 0.02, cuff), out * 0.012, -0.005, 0.06);
  for (const y of [-0.028, -0.008]) put(g, box(0.026, 0.017, 0.045, glove), 0, y, -0.045);
  const finger = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.0085, 1, 7), glove), tip = new THREE.Mesh(new THREE.SphereGeometry(0.0075, 8, 6), glow(0xffc861));
  return { g, finger, tip };
}

export class CockpitView {
  constructor() {
    const sheet = new Sheet(), row = [[0, 0], [256, 0], [512, 0], [768, 0], [0, 256]], face = (w, h, ...size) => sheet.cell(...row.shift(), w, h, ...size);
    const g = (this.g = new THREE.Group()), dark = mat(C.dark), gray = mat(0x3b454d), cream = mat(C.cream);

    // The panel, a little below the view ahead.
    const panel = put(g, new THREE.Group(), 0, 0, -0.668); put(panel, box(0.8, 0.31, 0.02, dark), -0.075, -0.47, -0.012); put(panel, box(0.84, 0.02, 0.13, gray), -0.075, -0.3, -0.03); put(g, box(0.16, 0.55, 0.14, dark), -0.38, -0.88, -0.74); put(panel, box(0.17, 0.12, 0.02, dark), -0.39, -0.65, -0.012);
    const km = [[0, '0'], [40, '40'], [80, '80'], [120, '120'], [160, '160'], [200, '200'], [240, '']];
    const at = (d, x, y) => { put(panel, d.g, x, y, 0); return d; };
    this.speed = at(dial(face, 'SPEED', 'km/h', km, [[0, 25, '#5b6a72'], [200, 240, '#d9412b']]), -0.235, -0.415);
    this.torque = at(dial(face, 'TORQUE', '%', [[0, '0'], [25, ''], [50, '50'], [75, ''], [100, '100'], [125, '']], [[88, 100, '#ffc861'], [100, 125, '#d9412b']]), -0.115, -0.415);
    this.height = at(dial(face, 'HEIGHT', 'm', [[0, '0'], [5, '5'], [10, '10'], [20, '20'], [50, '50'], [100, '100'], [200, '200'], [400, '']], [[0, 3, '#ffc861']]), 0.125, -0.415);
    this.climb = at(dial(face, 'CLIMB', 'm/s', [[-10, '-10'], [-5, '-5'], [-2, '-2'], [0, '0'], [2, '2'], [5, '5'], [10, '10']], [[-10, -5, '#d9412b']]), 0.258, -0.54);

    // The compass: which way the nose points, which way it drifts, where the wind and the swell come from, and where the target is. The nose is at the top.
    const nav = put(panel, new THREE.Group(), 0.255, -0.415), compass = face(256, 256, 0.134, 0.134);
    compass.show('face', c => { c.fillStyle = '#10161a'; c.beginPath(); c.arc(128, 128, 126, 0, 7); c.fill(); c.strokeStyle = '#5b6a72'; c.lineWidth = 4; for (const r of [123, 95, 28]) { c.beginPath(); c.arc(128, 128, r, 0, 7); c.stroke(); } c.fillStyle = '#fff6e6'; c.beginPath(); c.moveTo(128, 100); c.lineTo(140, 146); c.lineTo(116, 146); c.fill(); });
    nav.add(compass.m);
    const pointer = (color, w, h, r) => { const p = new THREE.Group(), s = new THREE.Shape(); s.moveTo(-w, r + h); s.lineTo(w, r + h); s.lineTo(0, r); p.add(new THREE.Mesh(new THREE.ShapeGeometry(s), glow(color, { side: THREE.DoubleSide }))); return put(nav, p, 0, 0, 0.003); };
    this.windArrow = pointer(0x7fd0e8, 0.007, 0.014, 0.034); this.goal = pointer(0xffc861, 0.008, -0.013, 0.049);
    this.waves = put(nav, new THREE.Group(), 0, 0, 0.003); for (const r of [0.034, 0.039, 0.044]) put(this.waves, box(r * 0.55, 0.0025, 0.001, glow(0x4f8dff)), 0, r, 0);
    this.rose = new Sign(0.134, 0.134, 384, 384); Object.assign(this.rose.m.material, { transparent: true, depthWrite: false }); this.rose.m.renderOrder = 1; put(nav, this.rose.m, 0, 0, 0.002);
    this.rose.show('rose', c => {
      c.translate(192, 192);
      for (let d = 0; d < 360; d += 15) { c.save(); c.rotate(d * Math.PI / 180); const name = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[d]; if (name) write(c, name, 0, -163, 54, d ? '#fff6e6' : '#ff6a4d'); else { c.strokeStyle = d % 45 ? '#8d999f' : '#fff6e6'; c.lineWidth = d % 45 ? 3 : 6; c.beginPath(); c.moveTo(0, -181); c.lineTo(0, d % 45 ? -168 : -156); c.stroke(); } c.restore(); }
      c.setTransform(1, 0, 0, 1, 0, 0);
    });
    this.dot = put(nav, new THREE.Mesh(new THREE.CircleGeometry(0.0055, 16), glow(0xd9412b)), 0, 0, 0.005);

    // The mission screen: fuel, load and rotor, then the numbers of the job, then what was said last.
    this.data = new Sign(0.49, 0.112, 1470, 336); put(panel, this.data.m, -0.05, -0.541, 0);
    // The strip right under the view: a warning, or else what to do now.
    this.warn = new Sign(0.49, 0.056, 1470, 168); put(panel, this.warn.m, -0.075, -0.262, 0.035).rotation.x = -0.15; put(panel, box(0.505, 0.068, 0.012, dark), -0.075, -0.262, 0.026).rotation.x = -0.15;
    // The outside air temperature stands on its own on top, only when the job turns on it.
    this.air = new Sign(0.17, 0.085, 340, 170); this.airBox = put(panel, new THREE.Group(), 0.37, -0.215, 0.02); put(this.airBox, box(0.185, 0.1, 0.012, dark), 0, 0, -0.008); this.airBox.add(this.air.m);

    // The pedal gauge: gold is where the pedals must be to hold the nose, white is where they are.
    const slip = put(panel, new THREE.Group(), 0.005, -0.335, 0.002); put(slip, box(0.34, 0.022, 0.002, glow(0x10161a))); put(slip, box(0.002, 0.022, 0.001, glow(0x5b6a72)), 0, 0, 0.002);
    this.need = put(slip, box(0.03, 0.018, 0.002, glow(0xffc861)), 0, 0, 0.003); this.set = put(slip, box(0.008, 0.022, 0.002, glow(0xffffff)), 0, 0, 0.005); this.trimmed = put(slip, box(0.004, 0.007, 0.002, glow(0x7fd0e8)), 0, -0.0145, 0.005);

    // Beside it: whether the skids carry any weight. Yellow is a light touch, green is standing firmly.
    this.skids = put(panel, box(0.03, 0.013, 0.002, glow(0x23313a)), -0.207, -0.335, 0.003); const word = sheet.cell(260, 260, 200, 80, 0.055, 0.022); put(panel, word.m, -0.254, -0.335, 0.002); word.show('skids', (c, W, H) => write(c, 'SKIDS', W / 2, H / 2, 58, '#ffc861'));

    // Under it, where the other two controls are: the collective from bottom to top, and the cyclic from above, forward up.
    const hands = put(panel, new THREE.Group(), 0.005, -0.412, 0.002), sticks = sheet.cell(0, 512, 336, 336, 0.112, 0.112); hands.add(sticks.m);
    sticks.show('face', c => {
      c.fillStyle = '#10161a'; c.fillRect(0, 0, 336, 336); c.strokeStyle = '#5b6a72'; c.lineWidth = 4; c.strokeRect(18, 18, 48, 264); c.strokeRect(84, 18, 234, 264);
      c.lineWidth = 3; for (const k of [0.25, 0.5, 0.75]) { c.beginPath(); c.moveTo(18, 18 + 264 * k); c.lineTo(66, 18 + 264 * k); c.stroke(); }
      c.beginPath(); c.moveTo(201, 18); c.lineTo(201, 282); c.moveTo(84, 150); c.lineTo(318, 150); c.stroke(); c.beginPath(); c.ellipse(201, 150, 58, 66, 0, 0, 7); c.stroke();
      write(c, 'COLL', 42, 310, 32, '#ffc861'); write(c, 'CYCLIC', 201, 310, 32, '#ffc861');
    });
    this.pulled = put(hands, box(0.014, 1, 0.001, glow(0x5b6a72)), -0.042, 0, 0.002); this.lifted = put(hands, box(0.02, 0.006, 0.002, glow(0xffffff)), -0.042, 0, 0.004);
    this.leaned = put(hands, new THREE.Mesh(new THREE.CircleGeometry(0.0052, 16), glow(0xffffff)), 0, 0, 0.005); this.leanTrim = put(hands, new THREE.Mesh(new THREE.RingGeometry(0.0062, 0.0088, 20), glow(0x7fd0e8)), 0, 0, 0.004);

    // The second screen, low beside the panel. It is only there while it is switched on and has something to show.
    const frame = this.frame = put(g, new THREE.Group(), 0.44, -0.47, -0.55); frame.rotation.set(-0.25, -0.62, 0, 'YXZ'); put(frame, box(0.25, 0.28, 0.014, dark), 0, -0.012, -0.009);
    this.target = new THREE.WebGLRenderTarget(384, 384, { samples: 2 });
    this.screen = put(frame, new THREE.Mesh(new THREE.PlaneGeometry(0.23, 0.23), new THREE.ShaderMaterial({ uniforms: { map: { value: this.target.texture }, gray: { value: 0 }, on: { value: 0 } },
      vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform sampler2D map; uniform float gray, on; varying vec2 at; void main() { vec3 c = texture2D(map, at).rgb; c = mix(c, vec3(dot(c, vec3(0.3, 0.6, 0.1)) * 1.3), gray); gl_FragColor = vec4(mix(vec3(0.012, 0.02, 0.026), c, on), 1.0);\n#include <colorspace_fragment>\n}' })), 0, 0.01, 0);
    this.title = new Sign(0.23, 0.026, 460, 52); put(frame, this.title.m, 0, -0.122, 0);

    // What the hands hold.
    this.stick = put(g, new THREE.Group(), STICK[0], STICK[1] - 0.48, STICK[2]); put(this.stick, cyl(0.012, 0.016, 0.44, gray, 8), 0, 0.2, 0);
    this.grip = put(this.stick, new THREE.Group(), 0, 0.48, 0); put(this.grip, cyl(0.02, 0.024, 0.13, dark, 10), 0, -0.01, 0); put(this.grip, box(0.05, 0.035, 0.05, dark), 0, 0.065, -0.004); put(this.grip, box(0.012, 0.01, 0.012, glow(C.red)), 0.012, 0.086, 0); put(this.grip, box(0.012, 0.01, 0.012, glow(0xffc861)), -0.012, 0.086, 0);
    this.arm = box(0.026, 0.026, 1, gray); g.add(this.arm);
    this.lever = put(g, new THREE.Group()); const tube = put(this.lever, cyl(0.02, 0.02, 0.16, dark, 10)); tube.rotation.x = Math.PI / 2; put(this.lever, box(0.05, 0.035, 0.05, dark), 0, 0.012, -0.095); put(this.lever, box(0.014, 0.01, 0.014, glow(0x7fd0e8)), 0, 0.034, -0.095);
    this.lamp = put(g, new THREE.Group(), ...LAMP); put(this.lamp, cyl(0.01, 0.014, 0.06, gray, 8), 0, -0.035, 0); this.head = put(this.lamp, new THREE.Group()); const can = put(this.head, cyl(0.03, 0.024, 0.055, mat(0xe0a526), 12)); can.rotation.x = -Math.PI / 2; this.bulb = put(this.head, new THREE.Mesh(new THREE.CircleGeometry(0.025, 16), glow(0x5b6a72)), 0, 0, -0.029); this.bulb.rotation.y = Math.PI;
    // The mirror's knob, on the other end of the panel, and the mirror itself outside.
    this.knob = put(g, new THREE.Group(), ...KNOB); put(this.knob, cyl(0.009, 0.012, 0.06, gray, 8), 0, -0.035, 0); this.turner = put(this.knob, new THREE.Group()); put(this.turner, cyl(0.026, 0.026, 0.02, mat(0x2f7e94), 14)).rotation.x = Math.PI / 2; put(this.turner, box(0.006, 0.02, 0.004, glow(0xfff6e6)), 0, 0.012, 0.012);
    this.reflected = new THREE.WebGLRenderTarget(384, 384, { samples: 2 }); const { at: m, hinge, size } = MIRROR;
    this.arch = put(g, new THREE.Group(), ...hinge); const rod = beam(this.arch, [0, 0, 0], [0, m[1] - hinge[1] - size * 0.6, m[2] - hinge[2] - 0.03], 0.022, gray); this.pane = put(this.arch, new THREE.Group(), 0, m[1] - hinge[1], m[2] - hinge[2]);
    const rim = put(this.pane, cyl(size * 1.07, size * 0.9, 0.05, dark, 24), 0, 0, -0.03); rim.rotation.x = Math.PI / 2;
    this.glass = put(this.pane, new THREE.Mesh(new THREE.CircleGeometry(size, 32), new THREE.ShaderMaterial({ uniforms: { map: { value: this.reflected.texture }, bend: { value: 1 }, gray: this.screen.material.uniforms.gray },
      vertexShader: `varying vec2 at; void main() { at = position.xy / ${size.toFixed(3)}; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      // Round like a real one: more of the world towards the rim, left and right swapped.
      fragmentShader: `uniform sampler2D map; uniform float bend, gray; varying vec2 at; void main() { float d = min(length(at), 1.0); vec2 p = d > 0.001 ? at / d * tan(d * bend) / tan(bend) : at; p.x = -p.x;
        gl_FragColor = vec4(texture2D(map, p * 0.5 + 0.5).rgb * vec3(0.93, 0.97, 0.98) * (1.0 - 0.3 * smoothstep(0.85, 1.0, d)), 1.0);\ngl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(dot(gl_FragColor.rgb, vec3(0.3, 0.6, 0.1)) * 1.3), gray);\n#include <colorspace_fragment>\n}` })), 0, 0, 0.002);
    this.fold = 1;

    // Cards: what the buttons on a control do, and the setting that the thumbstick is changing.
    this.guides = {}; for (const [k, x, y, z, turn] of [['cyclic', 0.19, -0.6, -0.36, -0.35], ['lever', -0.165, -0.7, -0.3, 0.1], ['lamp', -0.375, -0.13, -0.6, 0.35], ['knob', 0.225, -0.13, -0.6, -0.25]]) {
      const rows = { cyclic: 8, lever: 7 }[k] ?? 2, s = new Sign(0.19, 0.0225 * rows, 380, 45 * rows); put(g, s.m, x, y, z).rotation.set(rows > 2 ? -0.75 : -0.15, turn, 0, 'YXZ'); s.m.material.transparent = true; s.m.visible = false; this.guides[k] = s;
    }
    this.card = new Sign(0.36, 0.15, 1080, 450); put(g, this.card.m, 0, -0.125, -0.6).rotation.x = -0.15; this.card.m.visible = false;

    this.feet = [-1, 1].map(s => { const p = put(g, new THREE.Group(), s * 0.12, FLOOR + 0.16, -0.78); put(p, box(0.1, 0.17, 0.02, gray)).rotation.x = -0.5; put(p, box(0.02, 0.02, 0.2, gray), 0, -0.05, -0.1); return p; });

    this.buttons = {};
    BUTTONS.forEach((b, i) => {
      const o = put(g, new THREE.Group(), ...b.at), cap = b.flat ? 0.024 : 0.03; o.rotation.x = b.flat ? -Math.PI / 2 : 0;
      put(o, box(cap + 0.014, cap + 0.014, 0.006, gray), 0, 0, -0.012); const m = put(o, box(cap, cap, 0.014, glow(b.color))), s = i < 12 ? sheet.cell(340 + 292 * (i % 2), 514 + 84 * (i >> 1), 288, 80, 0.072, 0.02) : sheet.cell(i < 14 ? 0 : 480, (i < 14 ? 852 : 260) + 84 * (i % 2), 288, 80, 0.072, 0.02);
      put(o, s.m, 0, b.flat ? 0.031 : -0.036, -0.008);
      this.buttons[b.id] = { m, s, color: new THREE.Color(b.color) };
    });
    put(g, box(0.19, 0.03, 0.34, dark), -0.6, -0.632, -0.18);

    this.hands = { left: hand('left'), right: hand('right') };
    const moving = [this.frame, this.grip, this.stick, this.lever, this.head, this.turner, this.arch, this.pane, ...this.feet, ...Object.values(this.hands).map(h => h.g)];
    for (const o of moving) fuse(o, moving.filter(k => k !== o)); fuse(g, [...moving, this.arm, this.airBox, this.card.m, ...Object.values(this.guides).map(s => s.m)]);
    sheet.lay(g); this.bits = new Bits(g);
    // A little light of its own, so controls and hands can be found at night.
    for (const o of [g, ...Object.values(this.hands).flatMap(h => [h.g, h.finger])]) o.traverse(m => { if (m.material?.isMeshLambertMaterial) m.material.emissive.set(0x0b0d0f); });
    // Infrared goggles leave the lit gauges and texts in color, so a red warning stays red.
    g.traverse(m => { if (m.material?.isMeshBasicMaterial) m.material.toneMapped = false; });
    this.v = new THREE.Vector3(); this.up = new THREE.Vector3(0, 1, 0);
  }

  /** Sets every control and gauge from the game, the cockpit's rules and the texts that the page shows. */
  update(game, pit, input, say) {
    const h = game.heli, f = input.feel, at = pit.places(input), lean = STICK_LEAN, now = game.given ?? input; // both sets of controls move together
    this.stick.position.y = STICK[1] + f.vrStickHigh - STICK_ARM; this.stick.rotation.set(-now.fwd * lean, 0, -now.right * lean); this.grip.rotation.y = -(now.yaw - input.trim.yaw) * f.vrTwist * Math.PI / 180;
    // The collective turns about a point beside the seat.
    const pivot = [LEVER[0], -0.95, 0.28], p = at.lever; this.lever.position.set(...p); const dy = p[1] - pivot[1], dz = p[2] + 0.07 - pivot[2], long = Math.hypot(dy, dz), rise = Math.atan2(dy, -dz);
    this.lever.rotation.x = rise; this.arm.position.set(p[0], pivot[1] + dy / 2, pivot[2] + dz / 2); this.arm.scale.z = long; this.arm.rotation.x = rise;
    this.head.rotation.set(pit.lamp.pitch, pit.lamp.yaw, 0, 'YXZ'); this.bulb.material.color.set(say.lit ? 0xfff2c0 : 0x5b6a72);
    this.feet.forEach((o, i) => { o.position.z = -0.78 - (i ? 1 : -1) * now.yaw * 0.07; });

    this.turner.rotation.set(-f.vrMirrorUp / 40, -f.vrMirrorSide / 40, 0, 'YXZ');
    this.labels(pit, input, say); this.setting(pit, input);
    this.speed.set(Math.hypot(h.vx, h.vz) * 3.6); this.torque.set(h.power / Math.max(1, h.powerLimit) * 100); this.height.set(h.agl); this.climb.set(h.vy); 
    const firm = h.grounded ? weightOn(h) / massOf(h) : -1; this.skids.material.color.set(firm < 0 ? 0x23313a : firm < 0.6 ? 0xffc861 : 0x58c777);
    const s = Math.sin(h.yaw), c = Math.cos(h.yaw), ahead = (x, z) => ({ right: x * c - z * s, fwd: -(x * s + z * c) }), d = ahead(h.vx, h.vz), k = 0.032 / 12, m = Math.hypot(d.right, d.fwd) * k, cap = m > 0.032 ? 0.032 / m : 1;
    this.dot.position.set(d.right * k * cap, d.fwd * k * cap, 0.005);
    const w = ahead(game.wind.x, game.wind.z), round = (o, v) => { o.rotation.z = -Math.atan2(v.right, v.fwd); };
    this.windArrow.visible = Math.hypot(w.right, w.fwd) > 0.5; round(this.windArrow, { right: -w.right, fwd: -w.fwd });
    this.rose.m.rotation.z = -h.yaw; const sea = swellOf(game); this.waves.visible = !!sea; if (sea) round(this.waves, ahead(-Math.sin(sea.from), -Math.cos(sea.from)));
    this.goal.visible = !!say.target; if (say.target) round(this.goal, ahead(say.target.x - h.x, say.target.z - h.z));
    const slip = v => clamp(v, -1, 1) * 0.16; this.set.position.x = slip(now.yaw); this.need.position.x = slip(h.pedalNeed ?? 0); this.need.visible = (h.loose ?? 0) > 0.05; this.trimmed.position.x = slip(input.trim.yaw); this.trimmed.visible = input.pedalTrimmed;
    const low = -0.037, tall = 0.086, up = clamp(now.lever, 0, 1) * tall; this.lifted.position.y = low + up; this.pulled.scale.y = Math.max(0.0005, up); this.pulled.position.y = low + up / 2;
    // The square is 0.078 wide and 0.088 high, and the marks stay inside its edges.
    const spot = (o, right, fwd) => { o.position.x = 0.011 + clamp(right, -1, 1) * 0.032; o.position.y = 0.006 + clamp(fwd, -1, 1) * 0.037; };
    spot(this.leaned, now.right, now.fwd); spot(this.leanTrim, input.trim.right, input.trim.fwd); this.leanTrim.visible = input.cyclicTrimmed;

    this.warn.show(say.warn + '|' + say.brief + (say.calm ? '~' : ''), (x, W, H) => {
      x.fillStyle = !say.warn ? '#141b20' : say.calm ? '#2f7e94' : '#d9412b'; x.fillRect(0, 0, W, H);
      fill(x, say.warn || say.brief, 20, 8, W - 40, H - 12, [84, 74, 64, 54, 46], '#fff6e6', { middle: true, align: 'center' });
    });
    this.airBox.visible = !!say.air; if (say.air) this.air.show(say.air.text + say.air.good, (x, W, H) => { x.fillStyle = say.air.good ? '#2f7e6d' : '#23313a'; x.fillRect(0, 0, W, H); write(x, 'AIR TEMP', W / 2, 30, 34, '#ffc861'); write(x, say.air.text, W / 2, 106, 108, '#fff6e6', 'center', W - 16); });
    this.fresh = say.text !== this.said ? (this.said = say.text, say.text ? game.time + 4 : 0) : this.fresh; this.mission(say, this.fresh > game.time);
    const big = 0.78 * f.vrScreen; this.frame.visible = say.screenOn; this.frame.scale.setScalar(big); this.frame.position.set(0.345 + 0.125 * big, -0.36 - 0.128 * big, -0.55);
    this.title.show(say.screen, (x, W, H) => { x.fillStyle = '#10161a'; x.fillRect(0, 0, W, H); write(x, say.screen, W / 2, H / 2 + 2, 36, '#fff6e6', 'center', W - 10); });

    for (const b of BUTTONS) {
      const o = this.buttons[b.id], down = pit.isDown(b.id), name = say.names[b.id] ?? b.name, on = !(b.id in say.names) || !!say.names[b.id];
      o.m.position.z = down ? -0.009 : 0; o.m.material.color.copy(o.color).multiplyScalar(!on ? 0.2 : down || pit.isNear(b.id) ? 1.3 : say.ready[b.id] ? 0.85 + 0.45 * Math.sin(game.time * 7) : say.on[b.id] ? 1.15 : 0.62);
      o.s.show((name || b.name) + on, (x, W, H) => { write(x, (name || b.name).toUpperCase(), W / 2, H / 2, 54, on ? '#fff6e6' : '#7b878d', 'center', W - 4); });
    }
  }

  /** The mission screen. `fresh` puts a gold edge round a message that has just come in. */
  mission(say, fresh) {
    this.data.show(JSON.stringify([say.craft, say.data, say.title, say.text, fresh]), (x, W, H) => {
      const pane = (from, wide) => { x.fillStyle = '#10161a'; x.fillRect(from, 0, wide, H); }, bar = (from, y, wide, share, color) => { x.fillStyle = '#2b363d'; x.fillRect(from, y, wide, 14); x.fillStyle = color; x.fillRect(from, y, wide * clamp(share, 0, 1), 14); };
      pane(0, 350); pane(362, 440); pane(814, W - 814);
      say.craft.forEach(([name, value, share, color], i) => { const y = i * 112; write(x, name, 14, y + 42, 42, '#ffc861', 'left', 130); write(x, value, 336, y + 42, 50, color ?? '#fff6e6', 'right', 200); if (share.parts) paintLoadBar(x, share, 14, y + 68, 322, 34, FONT); else bar(14, y + 76, 322, share, color ?? '#fff6e6'); });
      const rows = say.data.slice(0, 4), tall = H / Math.max(3, rows.length);
      rows.forEach(([name, value, bad], i) => {
        const y = i * tall, part = /^\d+(\.\d+)?%$/.test(value) && tall > 90; if (bad) { x.fillStyle = '#a3301f'; x.fillRect(362, y + 2, 440, tall - 4); }
        write(x, name, 376, y + tall * (part ? 0.38 : 0.5), 42, bad ? '#fff6e6' : '#ffc861', 'left', 220); write(x, value, 788, y + tall * (part ? 0.38 : 0.5), 50, '#fff6e6', 'right', 185); if (part) bar(376, y + tall * 0.68, 412, parseFloat(value) / 100, '#fff6e6');
      });
      if (fresh) { x.strokeStyle = '#ffc861'; x.lineWidth = 10; x.strokeRect(819, 5, W - 824, H - 10); }
      const at = fill(x, say.title, 832, 10, W - 850, 116, [52, 46], '#ffc861');
      if (say.text) fill(x, say.text, 832, at + 4, W - 850, H - at - 16, [52, 46, 40, 35], '#fff6e6');
    });
  }

  /** Names the buttons of a control beside it, while a hand holds it or is about to. */
  labels(pit, input, say) {
    const near = input.settings.vrLabels ? pit.around(input) : new Set();
    for (const k in this.guides) {
      const s = this.guides[k], side = pit.holder(k); s.m.visible = near.has(k); if (!near.has(k)) continue;
      const list = guide(k, side ?? (k === 'cyclic' || k === 'knob' ? 'right' : 'left'), !!side, say, input.settings.vrWrist);
      s.show(JSON.stringify(list), (c, W, H) => { c.fillStyle = 'rgba(16, 22, 26, 0.88)'; c.fillRect(0, 0, W, list.length * 45); list.forEach(([b, does], i) => { write(c, b, 10, i * 45 + 24, 34, '#ffc861', 'left', 116); write(c, does, 132, i * 45 + 24, 36, '#fff6e6', 'left', W - 140); }); });
    }
  }
  /** The setting that the thumbstick changes, with what the controls give right now. */
  setting(pit, input) {
    const i = pit.adjusting; this.card.m.visible = !!i; if (!i) return;
    const v = input.feel[i.key], what = pit.adjust.what, list = pit.adjust.list, share = (v * i.scale - i.min) / (i.max - i.min), pc = n => Math.round(n * 20) * 5, low = pit.adjust.side === 'left' ? 'X' : 'A';
    const now = what === 'lever' ? `Collective ${pc(input.lever)}%   Pedal trim ${pc(input.trim.yaw)}%` : `Lean ${pc(Math.hypot(input.fwd, input.right))}%   Pedals ${pc(input.yaw)}%`;
    this.card.show(i.key + v + now, (c, W, H) => {
      c.fillStyle = '#10161a'; c.fillRect(0, 0, W, H); write(c, i.name, 34, 62, 62, '#ffc861', 'left', W - 380); write(c, valueOf(i, v), W - 34, 66, 92, '#fff6e6', 'right', 320);
      c.fillStyle = '#3b454d'; c.fillRect(34, 138, W - 68, 26); c.fillStyle = '#ffc861'; c.fillRect(34, 138, (W - 68) * share, 26);
      write(c, now, 34, 226, 52, '#fff6e6', 'left', W - 180); write(c, `${list.indexOf(i) + 1} of ${list.length}`, W - 34, 226, 46, '#b9c4c9', 'right');
      write(c, 'Thumbstick left and right: change', 34, 312, 44, '#b9c4c9', 'left', W - 68); write(c, `Up and down: next setting    ${low}: back to default`, 34, 382, 44, '#b9c4c9', 'left', W - 68);
    });
  }
  /**
   * Swings the mirror up or away and turns it. `look` is where the eyes are. Returns what the mirror sees from there:
   * a place, a direction and which way is up, in cockpit directions, or nothing while it is folded away.
   */
  aimMirror(open, f, look, dt) {
    this.fold = clamp(this.fold + (open ? -dt : dt) * 2, 0, 1); const e = this.fold * this.fold * (3 - 2 * this.fold); this.arch.rotation.x = -e * 1.9; this.arch.visible = this.fold < 1; if (e > 0) return null;
    const at = this.v.set(...MIRROR.at), tilt = 22 * Math.PI / 180, eye = at.clone().negate().normalize(), down = new THREE.Vector3(0, -Math.cos(tilt), Math.sin(tilt)), n = eye.add(down).normalize();
    // Half way between the pilot's eyes and what hangs below, then turned by the knob.
    const yaw = Math.atan2(n.x, n.z) + f.vrMirrorSide * Math.PI / 180, pitch = Math.asin(n.y) + f.vrMirrorUp * Math.PI / 180;
    this.pane.rotation.set(-pitch, yaw, 0, 'YXZ'); n.set(0, 0, 1).applyEuler(this.pane.rotation); this.glass.material.uniforms.bend.value = f.vrMirrorWide * Math.PI / 360;
    const d = at.clone().sub(look).normalize(), up = new THREE.Vector3(0, 1, 0); up.addScaledVector(d, -up.dot(d)).normalize();
    return { at: at.clone(), d: d.reflect(n), up: up.reflect(n) };
  }

  /** Puts each hand where the controller is, or on the control that it holds. */
  poseHands(pit, input, inside) {
    const at = pit.places(input);
    for (const side of ['left', 'right']) {
      const o = this.hands[side], h = pit.hands[side], held = pit.holds[side]; for (const m of [o.g, o.finger, o.tip]) m.visible = !!h; if (!h) continue;
      const p = held && inside ? at[held.what] : h.p; o.g.position.set(...p); o.g.quaternion.set(...h.q);
      const free = !held || !inside; o.finger.visible = o.tip.visible = free; if (!free) continue;
      this.v.set(h.tip[0] - p[0], h.tip[1] - p[1], h.tip[2] - p[2]); const long = this.v.length();
      o.tip.position.set(...h.tip); o.finger.position.set((h.tip[0] + p[0]) / 2, (h.tip[1] + p[1]) / 2, (h.tip[2] + p[2]) / 2); o.finger.scale.y = long; o.finger.quaternion.setFromUnitVectors(this.up, this.v.divideScalar(long || 1));
    }
  }
}
