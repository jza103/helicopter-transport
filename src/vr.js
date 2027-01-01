// The headset: starting and ending VR, reading both hands, sitting the player down in the cockpit, and the picture.
// The page's own menus and readouts stay in charge. The tablet and the gauges show what they say.
import * as THREE from '../vendor/three.min.js';
import { AIRCRAFT } from './aircraft.js';
import { below } from './callout.js';
import { CABINS } from './cabin.js';
import { CalibrateView } from './calibrateview.js';
import { Cockpit, buzz, caughtUp } from './cockpit.js';
import { CockpitView, MIRROR, Sign, fill, sharedParts } from './cockpitview.js';
import { strainLevel, strainOf } from './comfort.js';
import { show as valueOf } from './feel.js';
import { TABLET, Tablet, words } from './tablet.js';
import { loadSheet } from './weights.js';
import { inUnits, lengthText } from './units.js';
import { load, onLoad, shapeOf } from './rigging.js';
import { filmed, follow, shot } from './cityjobs.js';
import { aimsLamp, canLight, canLock, fieldOf, lampLit, seesHeat } from './field.js';

const $ = id => document.getElementById(id);
const TINY = 0.004; // a part's radius over its distance, about half a degree across
const TOUCH = 0.4; // m from a strap place to a fingertip that can work it
const TURNS = 3; // frames between pictures on the sling screen, and between those in the mirror
const WRIST = { open: [0.6, 0.86], close: [0.25, 0.72] }; // how squarely the back of the hand faces the eyes, and how directly the eyes look at it, as cosines
// Infrared goggles in the headset: every material turns its color to gray by itself, because a pass over the whole picture
// would cost far more. The switch is the exposure, which nothing else here uses, so no shader has to be made again.
const PLAIN = 'vec3 CustomToneMapping( vec3 color ) { return color; }';
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(PLAIN, 'vec3 CustomToneMapping( vec3 color ) { return toneMappingExposure > 0.0 ? color : vec3( dot( color, vec3( 0.3, 0.59, 0.11 ) ) * 1.15 ); }');
export const canVR = async () => { try { return !!(await navigator.xr?.isSessionSupported('immersive-vr')); } catch { return false; } };

export class VR {
  /** app: { game, input, view, use(), menu(), resume(), panel(), began(), ended(), frame(time) } */
  constructor(app) {
    this.app = app; this.on = false; this.pit = new Cockpit(); this.heading = 0; this.fps = 72; this.count = 0;
  }

  /** Built the first time it is needed, so nobody else pays for it. */
  build() {
    if (this.rig) return;
    this.rig = new THREE.Group(); this.seat = new THREE.Group(); this.seat.matrixAutoUpdate = false; this.rig.add(this.seat);
    this.cam = new THREE.PerspectiveCamera(60, 1, 0.08, 3000); this.seat.add(this.cam);
    this.cockpits = {}; this.shared = sharedParts(); this.board(this.app.game.heli.craft);
    for (const h of Object.values(this.shared.hands)) this.rig.add(h.g, h.finger, h.tip);
    this.tablet = new Tablet({ menu: this.app.menu, use: this.app.use, resume: this.app.resume, settings: this.app.settings, label: () => this.app.game.buttonLabel }); this.rig.add(this.tablet.g);
    // Fades to black while the helicopter is moved to somewhere else.
    this.veil = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), new THREE.MeshBasicMaterial({ color: 0x0b0f12, side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false })); this.veil.renderOrder = 99; this.cam.add(this.veil);
    // The next target, always the same size, seen through everything.
    const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0.5, 0.8); s.lineTo(-0.5, 0.8);
    this.mark = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color: 0xd9412b, side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthTest: false, depthWrite: false, fog: false })); this.mark.renderOrder = 7;
    // On foot: what a hand can do with the strap it is at, and for a moment what is new, low in the view.
    const see = { transparent: true, depthTest: false, depthWrite: false };
    this.tag = new Sign(0.2, 0.1, 600, 300); Object.assign(this.tag.m.material, see); this.tag.m.renderOrder = 8; this.tag.m.visible = false;
    this.note = new Sign(0.62, 0.15, 1240, 300); Object.assign(this.note.m.material, see); this.note.m.renderOrder = 8; this.note.m.visible = false; this.rig.add(this.tag.m, this.note.m);
    // On jobs with a camera that goes by where you look: the middle of the view.
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.225, 32), new THREE.MeshBasicMaterial({ color: 0xfff6e6, opacity: 0.8, fog: false, toneMapped: false, ...see })); this.ring.position.z = -8; this.ring.renderOrder = 8; this.ring.visible = false; this.cam.add(this.ring);
    this.head = new THREE.Vector3(); this.gaze = new THREE.Vector3(0, 0, -1); this.headAt = new THREE.Matrix4(); this.m = new THREE.Matrix4(); this.v = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(0, 0, 0, 'YXZ'); this.one = new THREE.Vector3(1, 1, 1);
  }

  /** Every helicopter has a cockpit of its own, built when it is first flown. */
  board(craft) {
    const was = this.cockpit; if (was?.craft === craft) return;
    const c = (this.cockpit = this.cockpits[craft] ??= new CockpitView(craft, this.shared)); was?.g.removeFromParent(); this.rig.add(c.g); if (was) { c.fold = was.fold; c.g.visible = was.g.visible; }
  }

  async start() {
    if (this.on || this.starting) return;
    this.starting = true;
    try {
      const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor'] }), xr = this.app.view.r.xr;
      this.build(); this.board(this.app.game.heli.craft); this.session = session; this.fresh = true; this.seen = null; this.was = null;
      session.addEventListener('end', () => setTimeout(() => this.stop()));
      // The headset's own menu takes the controllers away, so nobody can fly.
      session.addEventListener('visibilitychange', () => { if (session.visibilityState !== 'visible' && this.on) this.app.menu(); });
      const r = this.app.view.r; this.tones = r.toneMapping; r.toneMapping = THREE.CustomToneMapping;
      this.warm(); xr.enabled = true; xr.setReferenceSpaceType('local');
      await xr.setSession(session);
      if (this.session !== session) return;
      xr.setFoveation(0.8);
      if (session.supportedFrameRates?.includes?.(72)) session.updateTargetFrameRate(72).catch(() => {});
      xr.getReferenceSpace().addEventListener?.('reset', () => { this.fresh = true; });
      this.app.view.s.add(this.rig, this.mark); this.app.view.vr = this; this.on = true; this.app.input.cockpit = this.pit;
      Object.assign(this.pit.holds, { left: null, right: null }); this.pit.wrote = undefined;
      xr.setAnimationLoop((time, frame) => { this.frame = frame; this.app.frame(time); });
      // Up close, the game's square specks of dust are the size of a door.
      this.app.view.dustPts.material.size = 0.22; this.app.view.motes.pts.material.size = 0.16;
      this.app.began();
    } finally { this.starting = false; }
  }
  stop() {
    this.session = null; if (!this.on) return;
    this.film(false); this.on = false; const { view, input, game } = this.app; this.trim(true); view.r.toneMapping = this.tones; view.r.toneMappingExposure = 1; game.ir = game.goggles = false;
    view.r.xr.setAnimationLoop(null); view.r.xr.enabled = false; view.s.remove(this.rig, this.mark); view.vr = null; view.r.shadowMap.autoUpdate = true; input.cockpit = null; input.device = 'keyboard'; view.dustPts.material.size = 0.7; view.motes.pts.material.size = 0.42;
    this.app.ended();
  }

  /** Reads the head and both hands, in cockpit directions, before the controls are worked out. */
  read(dt) {
    const f = this.frame, space = this.app.view.r.xr.getReferenceSpace(), pit = this.pit, feel = this.app.input.feel, flying = this.app.flying();
    if (dt > 0) this.fps += (1 / dt - this.fps) * 0.03;
    const head = f.getViewerPose(space); if (head) this.headAt.fromArray(head.transform.matrix);
    if (this.fresh && head) this.sitDown();
    this.seat.matrix.copy(this.base ?? this.m.identity()); this.seat.matrix.elements[13] += this.app.game.walk ? 0 : feel.vrSeatUp; this.seat.matrix.elements[14] += this.app.game.walk ? 0 : feel.vrSeatBack;
    this.seat.matrixWorldNeedsUpdate = true;
    pit.craft = this.app.game.heli.craft; pit.dt = dt; pit.mode = !flying ? (this.app.panel()?.id === 'calPanel' && !this.app.game.walk ? 'tune' : 'menu') : this.app.game.walk ? 'foot' : 'fly'; pit.hands.left = pit.hands.right = null; this.pads = {}; this.seen ??= { left: {}, right: {} };
    this.m.multiplyMatrices(this.seat.matrix, this.headAt); this.head.setFromMatrixPosition(this.m); this.gaze.set(0, 0, -1).transformDirection(this.m);
    for (const src of this.session.inputSources) {
      const side = src.handedness, pad = src.gamepad; if (!(side in pit.hands) || !pad || !src.gripSpace) continue;
      const grip = f.getPose(src.gripSpace, space), ray = f.getPose(src.targetRaySpace, space); if (!grip || !ray) continue;
      const p = new THREE.Vector3(), q = new THREE.Quaternion(), tip = new THREE.Vector3(0, 0, -0.03), aim = new THREE.Vector3(0, 0, -1), b = i => pad.buttons[i] ?? {};
      this.m.fromArray(grip.transform.matrix).premultiply(this.seat.matrix).decompose(p, q, this.v);
      this.m.fromArray(ray.transform.matrix).premultiply(this.seat.matrix); tip.applyMatrix4(this.m); aim.transformDirection(this.m);
      pit.hands[side] = { slip: caughtUp(this.seen[side], p.toArray(), !!grip.emulatedPosition, dt), p: p.toArray(), q: q.toArray(), tip: tip.toArray(), aim: aim.toArray(), squeeze: b(1).value ?? 0, trigger: b(0).value ?? 0, press: !!b(3).pressed, low: !!b(4).pressed, high: !!b(5).pressed, x: pad.axes[2] ?? 0, y: pad.axes[3] ?? 0 };
      this.pads[side] = { pad, tip, aim };
    }
    pit.arranging = pit.mode === 'menu' && this.app.panel()?.id === 'gaugePanel' && !this.app.game.walk; this.straps(); this.touch();
  }
  /** Both hands in the world, closed when the grip is squeezed, for what the pilot does on foot. */
  hands() { return ['left', 'right'].map(side => { const h = this.pit.hands[side]; return h && { ...this.v.set(...h.p).applyMatrix4(this.rig.matrixWorld), grip: h.squeeze > 0.5 }; }); }
  /** On foot: which strap place each hand is on. The game then works on that one, instead of the one nearest to the feet. */
  straps() {
    const g = this.app.game, w = g.walk, c = w && load(g), pit = this.pit;
    for (const side of ['left', 'right']) {
      const o = this.pads[side]; pit.touching[side] = -1; pit.fitted[side] = false; if (!o || !c?.straps || c.held || c.lost) continue;
      const p = this.v.copy(o.tip).applyMatrix4(this.rig.matrixWorld); let best = TOUCH;
      shapeOf(c).points.forEach((q, i) => { const s = onLoad(c, q), d = Math.hypot(s.x - p.x, s.y - p.y, s.z - p.z); if (d < best) { best = d; pit.touching[side] = i; } });
      pit.fitted[side] = c.straps[pit.touching[side]] > 0;
    }
  }
  /** Puts the player's eyes at the pilot's, facing the nose, wherever they sit or stand in the room. */
  sitDown() {
    const e = this.e.setFromRotationMatrix(this.headAt), p = this.v.setFromMatrixPosition(this.headAt);
    this.base = new THREE.Matrix4().makeRotationY(-e.y).multiply(new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z)); this.fresh = false;
  }

  /** The tablet: touch it or point at it, and pull the trigger. */
  touch() {
    const g = this.tablet.g, pit = this.pit; this.placeTablet(pit.dt); if (!g.visible) { pit.busy = {}; return; } g.updateMatrix(); const to = this.m.copy(g.matrix).invert(); this.tablet.dot.visible = false; this.pulled ??= {};
    for (const side of ['left', 'right']) {
      const o = this.pads[side], h = pit.hands[side]; pit.busy[side] = false; if (!o || pit.holds[side] || pit.carrying?.side === side || (this.wrist && side === 'left')) continue;
      const p = o.tip.clone().applyMatrix4(to), scale = g.scale.x, on = q => Math.abs(q.x) < TABLET.wide / 2 && Math.abs(q.y) < TABLET.tall / 2, deep = p.z * scale, close = on(p) && deep > -0.06 && deep < 0.06;
      const d = o.aim.clone().transformDirection(to), far = d.z < -0.05 && p.z > 0 ? -p.z / d.z : -1, hit = close ? p : far > 0 && far * scale < 1.6 && !pit.near[side] ? p.clone().addScaledVector(d, far) : null;
      const pull = h.trigger > (this.pulled[side] ? 0.35 : 0.6);
      if (hit && on(hit)) {
        pit.busy[side] = close || pit.mode === 'foot'; this.tablet.dot.visible = true; this.tablet.dot.position.set(hit.x, hit.y, 0.003);
        const u = hit.x / TABLET.wide + 0.5;
        if (pull && !this.pulled[side] && this.tablet.press(u, 0.5 - hit.y / TABLET.tall)) pit.pulse(side, 0.6, 28); else if (pull) this.tablet.drag(u);
        // The thumbstick of a hand that points at the glass scrolls it, and does nothing else.
        if (Math.abs(h.y) > 0.15) this.tablet.roll(h.y * pit.dt); h.x = h.y = 0;
      }
      this.pulled[side] = pull;
    }
  }
  /**
   * The tablet is out of the way until it is wanted. In the cockpit it stands beside the panel while a menu is open, or small
   * and low for as long as the player has it switched on. On foot a menu opens in front of the player, and a look at the back
   * of the left wrist brings up the job.
   */
  placeTablet(dt) {
    const g = this.tablet.g, foot = this.app.game.walk, h = this.pit.hands.left, open = !!this.app.panel(), was = g.visible;
    if (!foot) {
      this.wrist = this.still = false; g.visible = open || this.app.input.settings.vrTablet; g.scale.setScalar(open ? 1 : 0.7);
      if (open) g.position.set(-0.63, -0.33, -0.44); else g.position.set(-0.56, -0.44, -0.42); g.rotation.set(-0.35, 0.72, 0, 'YXZ');
    } else if (open) {
      if (!this.still) { const turn = Math.atan2(-this.gaze.x, -this.gaze.z); g.scale.setScalar(1.1); g.position.set(this.head.x - Math.sin(turn) * 0.55, this.head.y - 0.12, this.head.z - Math.cos(turn) * 0.55); g.rotation.set(-0.2, turn, 0, 'YXZ'); }
      this.still = g.visible = true; this.wrist = false;
    } else {
      this.still = false; let want = false;
      if (h) {
        const at = this.v.set(...h.p), eye = this.head.clone().sub(at).normalize(), back = new THREE.Vector3(-1, 0, 0).applyQuaternion(this.q.set(...h.q)), [square, look] = this.wrist ? WRIST.close : WRIST.open;
        want = back.dot(eye) > square && -this.gaze.dot(eye) > look;
        g.scale.setScalar(0.62); g.position.copy(at).addScaledVector(back, 0.09); g.position.y += 0.07; g.quaternion.setFromRotationMatrix(this.m.lookAt(this.head, g.position, g.up));
      }
      // A glance opens it, and it does not flicker when the hand trembles.
      this.turned = want === !!this.wrist ? 0 : (this.turned ?? 0) + dt; if (this.turned > (want ? 0.12 : 0.35)) { this.wrist = want; this.turned = 0; if (want) this.pit.pulse('left', 0.3, 20); }
      g.visible = !!this.wrist;
    }
    if (g.visible && !was) { this.tablet.wait = 0; this.tablet.key = null; }
  }

  /** On foot, words that come up where they are needed: beside a strap in reach, and low in the view when something is new. */
  onFoot(game, dt, say) {
    const pit = this.pit, side = !game.walk ? null : [pit.worked, 'right', 'left'].find(s => pit.touching[s] >= 0), h = side && pit.hands[side], tag = this.tag.m, note = this.note.m; tag.visible = !!h;
    if (h) {
      const long = load(game).straps[pit.touching[side]], [low, high] = side === 'left' ? ['X', 'Y'] : ['A', 'B'];
      const rows = long ? [['Strap', lengthText(long, true)], [high, 'Longer'], [low, 'Shorter'], ['Trigger', 'Take it off'], ['Grip', 'Pull or let up']] : [['Trigger', 'Clip a strap on']];
      this.tag.show(JSON.stringify(rows), (c, W) => { c.fillStyle = 'rgba(16, 22, 26, 0.88)'; c.fillRect(0, 0, W, rows.length * 60); rows.forEach(([a, b], i) => { fill(c, a, 16, i * 60 + 4, 200, 54, [46], '#ffc861'); fill(c, b, 230, i * 60 + 4, 360, 54, [48], '#fff6e6'); }); });
      tag.position.set(...h.tip); tag.position.y += 0.12; tag.scale.setScalar(Math.max(1, tag.position.distanceTo(this.head) / 0.7)); tag.quaternion.setFromRotationMatrix(this.m.lookAt(this.head, tag.position, tag.up));
    }
    const arms = say.data.find(d => d[0] === 'Arms'), text = say.warn || (this.noteFrom === 'text' ? say.text : say.brief);
    if (say.text !== this.noted?.text && say.text) { this.noteFrom = 'text'; this.noteFor = 7; } else if (say.brief !== this.noted?.brief && !(this.noteFor > 0 && this.noteFrom === 'text')) { this.noteFrom = 'brief'; this.noteFor = 7; }
    this.noted = { text: say.text, brief: say.brief }; this.noteFor = Math.max(0, (this.noteFor ?? 0) - dt);
    note.visible = !!game.walk && !this.tablet.g.visible && !!text && (this.noteFor > 0 || !!say.warn || !!arms); if (!note.visible) return;
    const line = arms ? `${arms[0]} ${arms[1]}` : ''; this.note.show(text + line, (c, W, H) => { c.fillStyle = say.warn ? 'rgba(217, 65, 43, 0.92)' : 'rgba(16, 22, 26, 0.8)'; c.beginPath(); c.roundRect(0, 0, W, H, 24); c.fill(); const tall = line ? H - 84 : H - 24; fill(c, text, 30, 12, W - 60, tall, [72, 62, 54, 46, 40], '#fff6e6', { middle: true, align: 'center' }); if (line) fill(c, line, 30, H - 70, W - 60, 62, [54], '#ffc861', { align: 'center' }); });
    // It comes along slowly, so it is not stuck to the face.
    const turn = Math.atan2(-this.gaze.x, -this.gaze.z), off = Math.atan2(Math.sin(turn - (this.noteTurn ?? turn)), Math.cos(turn - (this.noteTurn ?? turn))); this.noteTurn = (this.noteTurn ?? turn) + off * Math.min(1, dt * (Math.abs(off) > 0.35 ? 5 : 1.2));
    note.position.set(this.head.x - Math.sin(this.noteTurn) * 1.05, this.head.y - 0.42, this.head.z - Math.cos(this.noteTurn) * 1.05); note.rotation.set(-0.38, this.noteTurn, 0, 'YXZ');
  }

  /** Moves the player along with the helicopter, or with the pilot on foot. Runs instead of the page's camera. */
  place(game, h, dt, heli) {
    const w = game.walk, inside = !w, pit = this.pit, view = this.app.view, eye = CABINS[h.craft].eye;
    if (w && this.walking !== w) pit.turn = w.look; this.walking = w;
    heli.cabin.visible = inside; for (const m of heli.shell) m.visible = !inside;
    // A crash tips the helicopter over but not the player.
    const level = game.crashed ? 0 : 1;
    if (inside) { this.rig.quaternion.setFromEuler(this.e.set(h.pitch * level, h.yaw, h.roll * level, 'YXZ')); this.rig.position.set(...eye).applyQuaternion(this.rig.quaternion).add(this.v.set(h.x, h.y, h.z)); } else { this.rig.rotation.set(0, pit.turn, 0); this.rig.position.set(w.x, w.y + 1.65, w.z); }
    if (h.shake > 0.05 && inside) this.rig.position.y += Math.sin(game.time * 43) * 0.012 * h.shake;
    heli.cabin.position.copy(this.rig.position); heli.cabin.quaternion.copy(this.rig.quaternion);
    this.cockpit.g.visible = inside; this.rig.updateMatrixWorld(true); if (inside) this.cockpit.bits.update();
    // The page's camera goes where the head is, for everything that asks it.
    this.m.multiplyMatrices(this.seat.matrixWorld, this.headAt).decompose(view.cam.position, view.cam.quaternion, this.v); view.cam.updateMatrixWorld();
    this.e.setFromQuaternion(view.cam.quaternion, 'YXZ'); this.heading = this.e.y;
    // Being put somewhere else is a blink, not a flash of movement.
    const from = this.was ?? h, jumped = game !== this.of || Math.hypot(h.x - from.x, h.y - from.y, h.z - from.z) > 15 || this.map !== game.map; this.was = { x: h.x, y: h.y, z: h.z }; this.of = game; if (this.map !== game.map) this.cold = true; this.map = game.map;
    if (jumped) this.dim = 1; else this.dim = Math.max(0, Math.min(1, (this.dim ?? 0) + (game.crashed ? dt * 0.35 : -dt * 2)));
    this.veil.material.opacity = Math.min(game.crashed ? 0.75 : 1, this.dim); this.veil.visible = this.dim > 0.01;
  }

  show(game, dt, say) {
    this.board(game.heli.craft); this.film(this.filming(game));
    this.cockpit.poseHands(this.pit, this.app.input, !game.walk);
    this.reflects = null;
    if (!game.walk) {
      const { input } = this.app; this.cockpit.update(game, this.pit, input, say);
      this.reflects = this.cockpit.aimMirror(input.settings.vrMirror, input.feel, this.v.setFromMatrixPosition(this.m.multiplyMatrices(this.seat.matrix, this.headAt)).clone(), dt);
    }
    if (this.pit.mode === 'tune') this.guide ??= new CalibrateView(this.rig); this.guide?.update(this.app.guide, this.pit.mode === 'tune');
    this.onFoot(game, dt, say); this.ring.visible = say.gaze && !game.walk; if (this.ring.visible) this.ring.material.color.set(game.field?.on ? 0xffc861 : 0xfff6e6);
    this.app.view.r.toneMappingExposure = game.ir && !game.walk ? -1 : 1;
    const i = game.walk && this.pit.adjusting; // the card with the setting in hand is in the cockpit
    if (this.tablet.g.visible) this.tablet.update(this.app.panel(), dt, [say.foot], i && { kind: 'slider', text: i.name, value: valueOf(i, this.app.input.feel[i.key]), at: (this.app.input.feel[i.key] * i.scale - i.min) / (i.max - i.min) });
    const t = say.target, eye = this.app.view.cam.position; this.mark.visible = !!t && !game.crashed;
    if (t) { this.mark.position.set(t.x, t.y + 3, t.z); const d = this.mark.position.distanceTo(eye); this.mark.scale.setScalar(d * 0.028); this.mark.rotation.y = Math.atan2(eye.x - t.x, eye.z - t.z); }
    this.shake();
  }
  /** Sends what the controls and the game want the hands to feel. */
  shake() {
    const k = this.app.input.feel.vrHaptic, best = {};
    for (const p of this.pit.pulses.splice(0)) if (!best[p.side] || p.strength > best[p.side].strength) best[p.side] = p;
    for (const side in best) { const pad = this.pads?.[side]?.pad, a = pad?.hapticActuators?.[0], b = buzz(best[side], k); if (!b) continue; try { if (a?.pulse) a.pulse(b.strength, b.ms); else pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: b.ms, strongMagnitude: b.strength, weakMagnitude: b.strength }); } catch {} }
  }

  /** Jobs with an infrared camera and no light go by where the player looks, as goggles do. */
  byGaze(game) { return !!fieldOf(game)?.noLight && aimsLamp(game) && !game.heli.grounded && !this.steered; }
  /** Whether a hand aims the light or camera: always, except for the jobs that go by the gaze. */
  byHand() { return !this.byGaze(this.app.game); }
  filming(game) { return !!fieldOf(game)?.camera && game.aiming && !game.walk; }
  /** Before the game looks where the light or camera points: what the thumbstick on the collective and the camera itself make of it. */
  aim(game, dt) {
    const { pit } = this, { cam } = this.app.view, h = game.heli; if (this.aimFor !== game.field) { this.aimFor = game.field; this.steered = false; }
    // A hand that turns the camera takes it over from the gaze, and straight ahead gives it back.
    if (pit.ahead) this.steered = false;
    else if (pit.aimed && this.byGaze(game)) { const d = cam.getWorldDirection(new THREE.Vector3()), yaw = Math.atan2(-d.x, -d.z) - h.yaw; pit.lamp = { yaw: Math.atan2(Math.sin(yaw), Math.cos(yaw)), pitch: Math.asin(d.y) }; this.steered = true; }
    if (this.filming(game) && this.app.input.settings.vrFollow) follow(game, pit.lamp, pit.aimed, dt);
  }
  /** The screen is what a film job goes by, so it comes on by itself, and goes back to how it was afterwards. */
  film(on) {
    const s = this.app.input.settings; if (on === !!this.films) return; this.films = on;
    if (on) { this.hadScreen = s.slingView; s.slingView = true; } else if (!this.hadScreen) s.slingView = false;
  }
  /** From the lamp under the nose, the way its handle points. It stays level while the helicopter leans. */
  ray(h) {
    if (this.byGaze(this.app.game)) { const { cam } = this.app.view; return { p: cam.position, d: cam.getWorldDirection(new THREE.Vector3()) }; }
    const { yaw, pitch } = this.pit.lamp, a = h.yaw + yaw, flat = Math.cos(pitch);
    return { p: new THREE.Vector3(h.x, h.y - 0.3, h.z), d: new THREE.Vector3(-Math.sin(a) * flat, Math.sin(pitch), -Math.cos(a) * flat) };
  }

  /** Leaves out what is too small to see from here. A headset draws everything twice, so every part counts. */
  trim(all = false) {
    const { view } = this.app, eye = view.cam.position, size = m => { const g = m.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); return g.boundingSphere.radius; };
    for (const k in view.maps) if (all || k === view.map) view.maps[k].group.traverse(m => { if (m.isMesh && !m.isInstancedMesh) { const e = m.matrixWorld.elements, far = Math.hypot(e[12] - eye.x, e[13] - eye.y, e[14] - eye.z); m.layers.mask = all || size(m) * m.matrixWorld.getMaxScaleOnAxis() > far * TINY ? 1 : 0; } });
  }

  /** Draws the world with the second camera into one of the cockpit's own pictures. `show` lists [object, visible] for as long as that takes. */
  picture(target, show) {
    const { view } = this.app, r = view.r, xr = r.xr.enabled, to = r.getRenderTarget(), all = [[this.rig, false], [this.mark, false], ...show], were = all.map(([o]) => o.visible); all.forEach(([o, on]) => { o.visible = on; });
    r.xr.enabled = false; view.small.aspect = 1; view.small.updateProjectionMatrix(); view.dome.position.copy(view.small.position);
    r.setRenderTarget(target); r.clear(); r.render(view.s, view.small); r.setRenderTarget(to); r.xr.enabled = xr;
    all.forEach(([o], i) => { o.visible = were[i]; }); view.dome.position.copy(view.cam.position);
  }
  /**
   * Materials need another shader for the cockpit's pictures than for the headset. Making them all when the first picture is
   * drawn stopped the game for a moment, so they are made here, while the player is not flying yet.
   */
  warm() {
    const { view } = this.app, r = view.r, to = r.getRenderTarget(), xr = r.xr.enabled, was = r.shadowMap.autoUpdate; this.cold = false;
    r.xr.enabled = false; r.shadowMap.autoUpdate = false; r.setRenderTarget(this.cockpit.target); r.compile(view.s, view.small); r.setRenderTarget(to); r.xr.enabled = xr;
    for (const t of [this.cockpit.target, this.cockpit.reflected]) this.picture(t, []);
    r.shadowMap.autoUpdate = was;
  }
  /** Whether a place in the cockpit is anywhere near the middle of what the player looks at. */
  inSight(at) { const e = this.v.set(...at).applyMatrix4(this.rig.matrixWorld).sub(this.app.view.cam.position).normalize(); return e.dot(this.app.view.cam.getWorldDirection(new THREE.Vector3())) > 0.4; }

  render(game) {
    const { view, input } = this.app, r = view.r, c = this.cockpit, s = c.screen.material.uniforms, look = view.insetFor(game), on = !game.walk && c.frame.visible && !!look.name, turn = this.count++ % TURNS;
    if (this.cold) this.warm();
    s.on.value = on ? 1 : 0; s.gray.value = game.ir ? 1 : 0; if (this.count % 40 === 0) this.trim();
    const mirror = this.reflects, both = on && this.inSight(c.frame.position.toArray()), glass = mirror && this.inSight(MIRROR.at);
    // Shadows wait for a frame that draws no other picture.
    r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false;
    if (both && turn === 0) {
      const hide = [...view.aimSmall(game, game.heli), view.field.beam]; this.monitor(game, s); this.picture(c.target, hide.map(o => [o, false]));
    } else if (glass && turn === 1) {
      const m = this.rig.matrixWorld, p = mirror.at.applyMatrix4(m), d = mirror.d.transformDirection(m), up = mirror.up.transformDirection(m);
      view.place({ p, look: p.clone().add(d), up, fov: input.feel.vrMirrorWide });
      this.picture(c.reflected, [...view.heli.shell.map(o => [o, true]), ...[view.heli.cabin, view.nose, view.beam, view.under, view.aimRing, view.field.beam].map(o => [o, false])]);
    } else r.shadowMap.needsUpdate = turn === 2 || this.count % 2 === 0;
    r.render(view.s, this.cam);
  }

  /** What the screen draws over the camera's picture: whether it is good, the way to the story, and a small map of its sides. */
  monitor(game, s) {
    const on = this.filming(game), w = on && filmed(game); s.film.value = on ? 1 : 0; s.chart.value = w ? 1 : 0; if (!on) return;
    const o = shot(game), c = this.app.view.small; c.updateMatrixWorld(); const v = c.worldToLocal(this.v.set(o.x, o.y, o.z)), long = Math.hypot(v.x, v.y) || 1;
    s.good.value = o.wrong ? 0 : 1; s.arrow.value.set(...(o.wrong === 'frame' ? [v.x / long, v.y / long] : [0, 0]));
    if (w) { s.sides.value = w.sides; s.face.value = w.angle; s.away.value = Math.min(1.6, Math.max(-1.6, (2 * w.away - w.near - w.far) / (w.far - w.near))); }
  }

  /** What was said last. It stays on the panel until something newer comes, but the answer to a button goes again. */
  heard(game) {
    const first = $('notes').firstElementChild, quick = first?.message?.quiet, note = first && !quick ? first.textContent : '';
    const result = $('result').hidden ? '' : $('result').classList.contains('tips') ? 'There are tips for this job. Press Tablet to read them.' : [...$('result').children].filter(e => e.dataset.ring === undefined).map(e => e.textContent).filter(Boolean).map(t => t.replace(/[.!?]?$/, m => m || '.')).join(' ');
    const last = this.last ??= {}; if (last.game !== game) Object.assign(last, { game, text: '' });
    let news = false; if (note && note !== last.note) { last.text = note; news = true; } if (result && result !== last.result) { last.text = result; news = true; }
    last.note = note; last.result = result; if (news) this.pit.pulse(null, 0.35, 60);
    return quick ? first.textContent : last.text;
  }
  /** The parts of the load bar, in steps of 10 kg: the panel is drawn anew whenever a number on it changes, and that costs time. */
  sheet(game) {
    if (this.weighed?.game === game && Math.abs(game.time - this.weighed.at) < 0.4) return this.weighed.sheet;
    const s = loadSheet(game), ten = v => Math.round(v / 10) * 10, parts = s.parts.map(p => ({ ...p, kg: ten(p.kg) }));
    this.weighed = { game, at: game.time, sheet: { room: ten(s.room), used: parts.reduce((n, p) => n + p.kg, 0), parts } };
    return this.weighed.sheet;
  }
  /** The words and numbers for the panel, taken from the page's own readouts. */
  say(game) {
    const cells = [...document.querySelectorAll('#top dl > div')].filter(d => !d.hidden && !d.classList.contains('lift') && !['height', 'speed', 'climb', 'fuel', 'airNow'].includes(d.querySelector('dd').id)).map(d => [d.querySelector('dt').textContent, d.querySelector('dd').textContent, d.classList.contains('bad')]);
    const { input } = this.app, s = input.settings, h = game.heli, t = game.target(), from = game.walk ?? h, far = t && Math.hypot(t.x - from.x, t.z - from.z), look = this.app.view.insetFor(game), rules = fieldOf(game);
    const toast = $('toast').classList.contains('on'), heat = seesHeat(game), dwell = rules?.dwell?.(game, game.field) ?? 0, feel = strainOf(game), minds = feel && !feel.calm && strainLevel(feel) !== 'fine' ? inUnits(`${feel.name}. ${feel.tip}`) : '';
    // What the player can put right in the cockpit comes before what the people on board mind.
    const blind = ['left', 'right'].find(k => this.pit.holds[k]?.what === 'lever' && this.seen?.[k].blind > 0.8), warn = toast ? $('toast').textContent : $('warn').textContent, calm = warn ? '' : game.frozen ? 'Frozen. Press X on the collective, or Fly on, to go on' : blind ? `The headset cannot see your ${blind} hand. Glance at it, or raise the collective with Lever up` : minds;
    const lift = $('lifting').parentNode, fuel = h.fuel / game.spec.fuelMax, red = '#ff6a4d', gold = '#ffc861';
    const under = h.grounded || game.walk ? null : below(game);
    const lamp = canLock(game) ? (game.lampOff ? 'Light on' : 'Light off') : canLight(game) ? (game.light ? 'Light off' : 'Light on') : 'No light by day', screenOn = s.slingView && !!look.name;
    this.pit.off = new Set(heat ? ['hook'] : []);
    return {
      warn: warn || calm, calm: !warn && !!calm, brief: $('brief').textContent, frozen: !!game.frozen, mirror: s.vrMirror, air: game.gauge?.air && { ...game.gauge.air, text: inUnits(game.gauge.air.text) }, target: t, shift: this.pit.shift, films: this.filming(game), camera: !!fieldOf(game)?.noLight || !!fieldOf(game)?.camera, lit: lampLit(game) && !h.grounded, gaze: this.byGaze(game), on: { light: lampLit(game) && !h.grounded, heat: !!game.ir, sling: s.slingView, tablet: s.vrTablet, mirror: s.vrMirror },
      craft: [['FUEL', `${Math.round(fuel * 100)}%`, fuel, fuel < 0.2 ? red : null], ['LOAD', $('lifting').textContent, this.sheet(game), lift.classList.contains('bad') ? red : lift.classList.contains('tight') ? gold : null]],
      data: [...(dwell > 0.02 ? [['Hold it', `${Math.round(dwell * 100)}%`, false]] : []), ...(t ? [[inUnits(t.label), lengthText(far), !!t.heavy]] : []), ...(under && under.gap < 30 ? [[under.label, under.text, false]] : []), ...cells], title: [$('job').textContent, $('medals').hidden ? '' : words($('medalNow'))].filter(Boolean).join(' · '), text: this.heard(game),
      screen: look.name ? look.title : '', screenOn, main: heat ? game.buttonLabel : game.buttonLabel || 'Hook',
      names: { hook: heat ? '' : game.buttonLabel, light: $('light').hidden ? '' : 'Light', heat: game.inLesson ? '' : 'Infrared', freeze: game.coaching ? $('slow').textContent : game.frozen ? 'Fly on' : h.grounded ? '' : 'Freeze', out: game.canStepOut ? 'Get out' : '' }, ready: { hook: game.buttonReady && !heat, freeze: game.frozen, tablet: !$('result').hidden && $('result').classList.contains('tips') && !s.vrTablet }, lamp,
      foot: `${$('version').textContent} · ${Math.round(this.fps)} frames per second`,
    };
  }
}
