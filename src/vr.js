// The headset: starting and ending VR, reading both hands, sitting the player down in the cockpit, and the picture.
// The page's own menus and readouts stay in charge. The tablet and the gauges show what they say.
import * as THREE from '../vendor/three.min.js';
import { AIRCRAFT } from './aircraft.js';
import { CABINS } from './cabin.js';
import { Cockpit, buzz } from './cockpit.js';
import { CockpitView, MIRROR } from './cockpitview.js';
import { show as valueOf } from './feel.js';
import { TABLET, Tablet } from './tablet.js';
import { load, onLoad, shapeOf } from './rigging.js';
import { canLight, lampLit, seesHeat } from './field.js';

const $ = id => document.getElementById(id);
const TINY = 0.004; // a part's radius over its distance, about half a degree across
const TOUCH = 0.4; // m from a strap place to a fingertip that can work it
const TURNS = 3; // frames between pictures on the sling screen, and between those in the mirror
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
    this.cockpit = new CockpitView(); this.rig.add(this.cockpit.g);
    for (const h of Object.values(this.cockpit.hands)) this.rig.add(h.g, h.finger, h.tip);
    this.tablet = new Tablet({ menu: this.app.menu, use: this.app.use, resume: this.app.resume, settings: this.app.settings, label: () => this.app.game.buttonLabel }); this.rig.add(this.tablet.g);
    // Fades to black while the helicopter is moved to somewhere else.
    this.veil = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), new THREE.MeshBasicMaterial({ color: 0x0b0f12, side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false })); this.veil.renderOrder = 99; this.cam.add(this.veil);
    // The next target, always the same size, seen through everything.
    const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0.5, 0.8); s.lineTo(-0.5, 0.8);
    this.mark = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color: 0xd9412b, side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthTest: false, depthWrite: false, fog: false })); this.mark.renderOrder = 7;
    this.headAt = new THREE.Matrix4(); this.m = new THREE.Matrix4(); this.v = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(0, 0, 0, 'YXZ'); this.one = new THREE.Vector3(1, 1, 1);
  }

  async start() {
    if (this.on || this.starting) return;
    this.starting = true;
    try {
      const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor'] }), xr = this.app.view.r.xr;
      this.build(); this.session = session; this.fresh = true; this.seen = null; this.was = null;
      session.addEventListener('end', () => setTimeout(() => this.stop()));
      // The headset's own menu takes the controllers away, so nobody can fly.
      session.addEventListener('visibilitychange', () => { if (session.visibilityState !== 'visible' && this.on) this.app.menu(); });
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
    this.on = false; const { view, input } = this.app; this.trim(true);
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
    pit.dt = dt; pit.mode = !flying ? 'menu' : this.app.game.walk ? 'foot' : 'fly'; pit.hands.left = pit.hands.right = null; this.pads = {};
    for (const src of this.session.inputSources) {
      const side = src.handedness, pad = src.gamepad; if (!(side in pit.hands) || !pad || !src.gripSpace) continue;
      const grip = f.getPose(src.gripSpace, space), ray = f.getPose(src.targetRaySpace, space); if (!grip || !ray) continue;
      const p = new THREE.Vector3(), q = new THREE.Quaternion(), tip = new THREE.Vector3(0, 0, -0.03), aim = new THREE.Vector3(0, 0, -1), b = i => pad.buttons[i] ?? {};
      this.m.fromArray(grip.transform.matrix).premultiply(this.seat.matrix).decompose(p, q, this.v);
      this.m.fromArray(ray.transform.matrix).premultiply(this.seat.matrix); tip.applyMatrix4(this.m); aim.transformDirection(this.m);
      pit.hands[side] = { p: p.toArray(), q: q.toArray(), tip: tip.toArray(), squeeze: b(1).value ?? 0, trigger: b(0).value ?? 0, press: !!b(3).pressed, low: !!b(4).pressed, high: !!b(5).pressed, x: pad.axes[2] ?? 0, y: pad.axes[3] ?? 0 };
      this.pads[side] = { pad, tip, aim };
    }
    this.straps(); this.touch();
  }
  /** On foot: which strap place each hand is on. The game then works on that one, instead of the one nearest to the feet. */
  /** Both hands in the world, closed when the grip is squeezed, for what the pilot does on foot. */
  hands() { return ['left', 'right'].map(side => { const h = this.pit.hands[side]; return h && { ...this.v.set(...h.p).applyMatrix4(this.rig.matrixWorld), grip: h.squeeze > 0.5 }; }); }
  straps() {
    const g = this.app.game, w = g.walk, c = w && load(g), pit = this.pit;
    for (const side of ['left', 'right']) {
      const o = this.pads[side]; pit.touching[side] = -1; if (!o || !c?.straps || c.held || c.lost) continue;
      const p = this.v.copy(o.tip).applyMatrix4(this.rig.matrixWorld); let best = TOUCH;
      shapeOf(c).points.forEach((q, i) => { const s = onLoad(c, q), d = Math.hypot(s.x - p.x, s.y - p.y, s.z - p.z); if (d < best) { best = d; pit.touching[side] = i; } });
    }
  }
  /** Puts the player's eyes at the pilot's, facing the nose, wherever they sit or stand in the room. */
  sitDown() {
    const e = this.e.setFromRotationMatrix(this.headAt), p = this.v.setFromMatrixPosition(this.headAt);
    this.base = new THREE.Matrix4().makeRotationY(-e.y).multiply(new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z)); this.fresh = false;
  }

  /** The tablet: touch it or point at it, and pull the trigger. */
  touch() {
    const g = this.tablet.g, pit = this.pit; this.placeTablet(); g.updateMatrix(); const to = this.m.copy(g.matrix).invert(); this.tablet.dot.visible = false; this.pulled ??= {};
    for (const side of ['left', 'right']) {
      const o = this.pads[side], h = pit.hands[side]; pit.busy[side] = false; if (!o || pit.holds[side] || (pit.mode === 'foot' && side === 'left')) continue;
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
  /** Beside the panel in the cockpit, on the left wrist outside it. */
  placeTablet() {
    const g = this.tablet.g, foot = this.app.game.walk, h = this.pit.hands.left; g.visible = !foot || !!h;
    if (!foot) { g.scale.setScalar(1); g.position.set(-0.63, -0.33, -0.44); g.rotation.set(-0.35, 0.72, 0, 'YXZ'); return; }
    if (h) { g.scale.setScalar(0.72); g.quaternion.set(...h.q); g.position.set(0.02, 0.09, -0.06).applyQuaternion(g.quaternion).add(this.v.set(...h.p)); g.quaternion.multiply(this.q.setFromAxisAngle(this.v.set(1, 0, 0), -0.7)); }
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
    this.cockpit.poseHands(this.pit, this.app.input, !game.walk);
    this.reflects = null;
    if (!game.walk) {
      const { input } = this.app; this.cockpit.update(game, this.pit, input, say);
      this.reflects = this.cockpit.aimMirror(input.settings.vrMirror, input.feel, this.v.setFromMatrixPosition(this.m.multiplyMatrices(this.seat.matrix, this.headAt)).clone(), dt);
    }
    const i = game.walk && this.pit.adjusting; // the card with the setting in hand is in the cockpit
    this.tablet.update(this.app.panel(), dt, [say.foot], i && { kind: 'slider', text: i.name, value: valueOf(i, this.app.input.feel[i.key]), at: (this.app.input.feel[i.key] * i.scale - i.min) / (i.max - i.min) });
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

  /** From the lamp under the nose, the way its handle points. It stays level while the helicopter leans. */
  ray(h) {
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
    const { view, input } = this.app, r = view.r, c = this.cockpit, s = c.screen.material.uniforms, look = view.insetFor(game), on = !game.walk && input.settings.slingView && !!look.name, turn = this.count++ % TURNS;
    if (this.cold) this.warm();
    s.on.value = on ? 1 : 0; s.gray.value = game.ir ? 1 : 0; if (this.count % 40 === 0) this.trim();
    const mirror = this.reflects, both = on && this.inSight([0.44, -0.44, -0.53]), glass = mirror && this.inSight(MIRROR.at);
    // Shadows wait for a frame that draws no other picture.
    r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false;
    if (both && turn === 0) {
      const lit = view.hemi.intensity; if (game.ir) view.hemi.intensity = 1.7;
      this.picture(c.target, [...view.aimSmall(game, game.heli), view.field.beam].map(o => [o, false])); view.hemi.intensity = lit;
    } else if (glass && turn === 1) {
      const m = this.rig.matrixWorld, p = mirror.at.applyMatrix4(m), d = mirror.d.transformDirection(m), up = mirror.up.transformDirection(m);
      view.place({ p, look: p.clone().add(d), up, fov: input.feel.vrMirrorWide });
      this.picture(c.reflected, [...view.heli.shell.map(o => [o, true]), ...[view.heli.cabin, view.nose, view.zone, view.under, view.aimRing, view.field.beam].map(o => [o, false])]);
    } else r.shadowMap.needsUpdate = turn === 2 || this.count % 2 === 0;
    r.render(view.s, this.cam);
  }

  /** The words and numbers for the panel, taken from the page's own readouts. */
  say(game) {
    const cells = [...document.querySelectorAll('#top dl > div')].filter(d => !d.hidden && !['height', 'speed', 'climb', 'fuel', 'airNow'].includes(d.querySelector('dd').id)).map(d => [d.querySelector('dt').textContent, d.querySelector('dd').textContent, d.classList.contains('bad')]);
    const t = game.target(), h = game.heli, air = game.gauge?.air, far = t && Math.round(Math.hypot(t.x - (game.walk ?? h).x, t.z - (game.walk ?? h).z)), look = this.app.view.insetFor(game), screen = this.app.input.settings.slingView;
    // The job's own numbers come before the weight that is always there.
    const { input } = this.app, toast = $('toast').classList.contains('on'), heat = seesHeat(game), lamp = heat ? game.buttonLabel : canLight(game) ? (game.light ? 'Light off' : 'Light on') : 'No light by day';
    const lift = cells.filter(c => c[1].includes('kg') && c[0] === AIRCRAFT[game.craft].name), rest = cells.filter(c => !lift.includes(c));
    return {
      warn: toast ? $('toast').textContent : game.frozen ? 'Frozen. Press X on the collective, or Fly on, to go on' : $('warn').textContent, calm: !toast && !!game.frozen, frozen: !!game.frozen, mirror: input.settings.vrMirror, air, target: t, lit: lampLit(game) || game.aiming,
      data: [...(t ? [[t.label, far + ' m', !!t.heavy]] : []), ...rest, ...lift], screen: !screen ? 'Screen off' : look.name ? look.title : 'Nothing to show',
      names: { hook: game.buttonLabel, light: heat ? lamp : $('light').hidden ? '' : 'Light', freeze: game.frozen ? 'Fly on' : game.heli.grounded ? '' : 'Freeze', sling: 'Screen', out: game.canStepOut ? 'Get out' : '' }, ready: { hook: game.buttonReady, freeze: game.frozen }, lamp,
      foot: `${$('version').textContent} · ${Math.round(this.fps)} frames per second`,
    };
  }
}
