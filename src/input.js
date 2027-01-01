// Touch, controller and keyboard all end up as the same numbers: lever (the
// collective, 0..1, stays where you leave it) and yaw, fwd and right (-1..1).
import { rebind, trimmed } from './controls.js';
import { respondAs } from './feel.js';
import { DualSense } from './dualsense.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// The collective follows your thumb finely when you move slowly and coarsely when
// you move fast, so small corrections are easy and a big pull is still one swipe.
const FAST_THUMB = 700; // px per second
const HOLD_TO_CLEAR = 0.6; // seconds
const HOLD_FOR_SLING = 0.4;

export class Input {
  constructor(surface, leverKnob, stickKnob, settings) {
    this.settings = settings;
    this.lever = 0; this.yaw = 0; this.fwd = 0; this.right = 0;
    this.look = { x: 0, y: 0 };
    this.device = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keyboard';
    this.padState = 'none';
    this.keys = new Set(); this.actions = []; this.menu = [];
    this.prev = {}; this.prevRaw = new Set(); this.capture = null;
    this.soft = { fwd: 0, right: 0, yaw: 0 }; this.padYaw = 0; this.push = 0; this.padTilt = { x: 0, y: 0 }; this.raw = {};
    this.trim = { fwd: 0, right: 0, yaw: 0 }; this.wait = { cyclic: false, yaw: false }; this.trimHeld = null;
    this.leverTouch = null; this.stickTouch = null; this.drag = { x: 0, y: 0 };
    this.dual = new DualSense(); this.dual.wanted = settings.dualSense; if (settings.dualSense) this.dual.resume();
    this.knobs = [leverKnob, stickKnob];

    surface.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse') return;
      e.preventDefault();
      this.device = 'touch';
      const t = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, at: e.timeStamp };
      // On foot, the left thumb walks and the right one looks around.
      if (this.onFoot ? e.clientX >= innerWidth / 2 : (e.clientX < innerWidth / 2) !== this.settings.swapThumbs) this.leverTouch ??= t; else this.stickTouch ??= t;
      try { surface.setPointerCapture(e.pointerId); } catch {}
      this.drawKnobs();
    });
    surface.addEventListener('pointermove', e => {
      const t = [this.leverTouch, this.stickTouch].find(t => t?.id === e.pointerId);
      if (!t) return;
      if (t === this.leverTouch && this.onFoot) { this.drag.x -= (e.clientX - t.x) * 1.8; this.drag.y -= (e.clientY - t.y) * 1.8; } else if (t === this.leverTouch) {
        const up = t.y - e.clientY, speed = Math.abs(up) / Math.max(4, e.timeStamp - t.at) * 1000;
        const k = Math.min(1, speed / FAST_THUMB);
        this.lever = clamp(this.lever + up / (this.feel.touchLeverFine + (this.feel.touchLeverFast - this.feel.touchLeverFine) * k), 0, 1);
        t.at = e.timeStamp;
      }
      t.x = e.clientX; t.y = e.clientY;
      this.drawKnobs();
    });
    // Dragging with a mouse looks around, for flying on the keyboard.
    surface.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && e.buttons) { this.drag.x += e.movementX; this.drag.y += e.movementY; } });
    const up = e => {
      if (this.leverTouch?.id === e.pointerId) this.leverTouch = null;
      if (this.stickTouch?.id === e.pointerId) this.stickTouch = null;
      this.drawKnobs();
    };
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) surface.addEventListener(n, up);

    const trims = { KeyT: 'trim', KeyG: 'trimPedal', KeyF: 'trimCyclic' };
    const once = { Space: 'hook', KeyC: 'view', KeyV: 'sling', KeyP: 'pause', Escape: 'pause', KeyR: 'recentre', KeyO: 'live', KeyM: 'messages', KeyQ: 'shorter', KeyE: 'longer', KeyX: 'out', Backquote: 'dev', KeyJ: 'jump', KeyL: 'again', KeyN: 'nextTest', KeyH: 'light', KeyI: 'heat', KeyK: 'freeze' };
    const game = [...Object.keys(once), ...Object.keys(trims), 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
    addEventListener('keydown', e => {
      if (e.target.matches?.('input, textarea') || !game.includes(e.code) || e.metaKey || e.ctrlKey) return;
      if (e.target.closest?.('button') && e.code === 'Space') return;
      if (e.target.matches?.('.rows') && e.code.startsWith('Arrow')) return; // a text to scroll
      e.preventDefault();
      if (!e.repeat && once[e.code]) this.actions.push(once[e.code]);
      this.device = 'keyboard';
      this.keys.add(e.code);
      if (trims[e.code] && !e.repeat && !this.onFoot) this.trimDown(trims[e.code]);
    });
    addEventListener('keyup', e => { this.keys.delete(e.code); if (trims[e.code]) this.trimUp(); });
    addEventListener('blur', () => this.release());
  }

  get feel() { return this.settings.tune.feel; }
  /** A raw input run through one of the curves on the Tune screen. */
  shape(name, v) { return respondAs(this.feel, name, v); }
  shapeStick(name, x, y) {
    const m = Math.hypot(x, y), k = m > 1e-4 ? this.shape(name, Math.min(1, m)) / m : 0;
    return { x: x * k, y: y * k };
  }

  release() { this.keys.clear(); this.leverTouch = this.stickTouch = null; this.trimUp(); this.drawKnobs(); }
  setLever(v) { this.lever = v; }
  /** Out of the helicopter the same controls walk and look around, and the collective stays down. */
  walk(on) {
    if (on === !!this.onFoot) return;
    this.onFoot = on; this.release(); this.lever = 0;
  }
  get assist() { if (this.cockpit) return this.settings.assistVR; return this.device === 'gamepad' ? this.settings.assistPad : this.settings.assistOther; }

  // Force trim: a press makes the position you are holding the new neutral. Your
  // stick is then ignored until you let it spring back, so nothing doubles up.
  // which: 'trim' sets both, 'trimPedal' and 'trimCyclic' leave the other one alone.
  trimDown(which = 'trim') {
    if (which === 'trimPedal' && this.assist) return this.actions.push('assisted');
    this.trimHeld = 0; this.trimWhich = which;
    if (which !== 'trimPedal') { this.trim.fwd = this.fwd; this.trim.right = this.right; this.wait.cyclic = true; }
    if (which !== 'trimCyclic') { this.trim.yaw = this.assist ? 0 : this.yaw; this.wait.yaw = true; }
    this.actions.push('trimmed');
  }
  trimUp() { this.trimHeld = null; }
  clearTrim(which = 'trim') {
    if (which !== 'trimPedal') { this.trim.fwd = this.trim.right = 0; this.wait.cyclic = false; if (this.cockpit && !this.cockpit.holder('cyclic')) this.cockpit.center(); } // a stick that stays where it was left would keep its lean
    if (which !== 'trimCyclic') { this.trim.yaw = 0; this.wait.yaw = false; }
  }
  /** Makes these positions the ones that every control rests at, whatever the player holds now. */
  neutral({ lever, fwd, right, yaw }) {
    this.setLever(lever); this.trim = { fwd: clamp(fwd, -0.8, 0.8), right: clamp(right, -0.8, 0.8), yaw: this.assist ? 0 : yaw };
    if (this.cockpit) this.cockpit.rest(this); else this.wait = { cyclic: true, yaw: true };
    this.fwd = this.trim.fwd; this.right = this.trim.right; this.yaw = this.trim.yaw;
  }
  get cyclicTrimmed() { return Math.hypot(this.trim.fwd, this.trim.right) > 0.01; }
  get pedalTrimmed() { return Math.abs(this.trim.yaw) > 0.01; }

  drawKnobs() {
    [this.leverTouch, this.stickTouch].forEach((t, i) => {
      const k = this.knobs[i];
      k.classList.toggle('on', !!t);
      if (!t) { k.style.translate = ''; k.firstElementChild.style.translate = ''; return; }
      k.style.translate = `${t.x0}px ${i ? t.y0 : t.y}px`;
      const dx = t.x - t.x0, dy = i ? t.y - t.y0 : 0;
      const m = Math.hypot(dx, dy), reach = this.feel.touchReach, s = m > reach ? reach / m : 1;
      k.style.setProperty('--reach', reach + 'px');
      k.firstElementChild.style.translate = `${dx * s}px ${dy * s}px`;
    });
  }

  findPad() {
    try {
      const p = [...navigator.getGamepads()].find(p => p?.connected && p.axes.length >= 2);
      this.padState = p ? 'connected' : 'none';
      return p;
    } catch { this.padState = 'blocked'; }
  }

  rumble(strong, ms) {
    if (this.cockpit) return this.cockpit.pulse(null, strong, ms);
    if (!this.dual.rumble(strong, ms)) try { this.pad?.vibrationActuator?.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: strong * 0.6 })?.catch(() => {}); } catch {}
    if (this.device === 'touch' && navigator.vibrate) try { navigator.vibrate(ms * 0.3); } catch {}
  }

  value(p, token) {
    if (!token) return 0;
    const n = parseInt(token.slice(1), 10);
    if (token[0] === 'b') { // a half-pulled trigger also counts as pressed, so trust its value first
      const b = p.buttons[n];
      return b ? b.value || (b.pressed ? 1 : 0) : 0;
    }
    const v = p.axes[n] ?? 0;
    return Math.max(0, token.endsWith('-') ? -v : v);
  }
  // Triggers and stick halves can be held part way; other buttons cannot.
  analog = token => token[0] === 'a' || token === 'b6' || token === 'b7';

  // A whole stick, leaving out any half that has been given its own job.
  stick(p, token) {
    const n = token === 's0' ? 0 : 2, used = Object.values(this.settings.bind);
    const axis = i => (used.includes(`a${i}-`) || used.includes(`a${i}+`) ? 0 : p.axes[i] ?? 0);
    return { x: axis(n), y: axis(n + 1) };
  }

  /** Waits for the next press or push and gives it to an action. */
  listen(action, done) {
    const rest = this.pad ? { axes: [...this.pad.axes], down: this.pad.buttons.map(b => b.pressed || b.value > 0.3) } : null;
    this.capture = { action, done, rest };
  }
  runCapture(p) {
    const c = this.capture;
    c.rest ??= { axes: [...p.axes], down: p.buttons.map(b => b.pressed || b.value > 0.3) };
    let token = null;
    p.buttons.forEach((b, i) => {
      const on = b.pressed || b.value > 0.5;
      if (on && !c.rest.down[i] && !c.action.stick) token ??= 'b' + i;
      if (!on) c.rest.down[i] = false;
    });
    p.axes.forEach((v, i) => {
      if (Math.abs(v - c.rest.axes[i]) < 0.6 || Math.abs(v) < 0.5) return;
      if (c.action.stick) { if (i < 4) token ??= i < 2 ? 's0' : 's1'; } else token ??= `a${i}${v < 0 ? '-' : '+'}`;
    });
    if (!token) return;
    rebind(this.settings, c.action.id, token);
    this.capture = null;
    c.done(token);
  }

  // Fixed controls for moving around menus, whatever the bindings are.
  readMenu(p) {
    const now = new Set(), b = i => p.buttons[i]?.pressed;
    // With the settings open in flight, only the D-pad belongs to them. The rest still flies.
    const x = this.live ? 0 : p.axes[0], y = this.live ? 0 : p.axes[1];
    if (b(12) || y < -0.6) now.add('up');
    if (b(13) || y > 0.6) now.add('down');
    if (b(14) || x < -0.6) now.add('left');
    if (b(15) || x > 0.6) now.add('right');
    if (b(0) && !this.live) now.add('ok');
    if (b(1) && !this.live) now.add('back');
    for (const m of now) if (!this.prevRaw.has(m)) this.menu.push(m);
    // Held left or right keeps going, for sliders.
    const side = now.has('left') ? 'left' : now.has('right') ? 'right' : null, t = performance.now();
    if (!side || !this.prevRaw.has(side)) this.repeatAt = t + 350;
    else if (t > this.repeatAt) { this.menu.push(side); this.repeatAt = t + 60; }
    this.prevRaw = now;
  }

  update(dt) {
    // In the headset, hands on the controls replace everything else.
    if (this.cockpit) { this.device = 'vr'; this.look = { x: 0, y: 0 }; return this.cockpit.fly(this, dt); }
    const p = (this.pad = this.findPad()), k = c => (this.keys.has(c) ? 1 : 0);
    let fwd = 0, right = 0, yaw = 0;
    this.look = { x: 0, y: 0 };
    if (p) {
      const bind = this.settings.bind, v = id => this.value(p, bind[id]);
      if (p.axes.some(a => Math.abs(a) > 0.2) || p.buttons.some(b => b.pressed)) this.device = 'gamepad';
      const capturing = !!this.capture;
      if (capturing) this.runCapture(p);
      else this.readMenu(p);

      const f = this.feel, c = this.stick(p, bind.cyclic), l = this.stick(p, bind.look);
      const tilt = this.shapeStick('padCyclic', c.x, c.y), ease = f.padSmooth > 0 ? Math.min(1, dt / f.padSmooth) : 1;
      this.padTilt.x += (tilt.x - this.padTilt.x) * ease; this.padTilt.y += (tilt.y - this.padTilt.y) * ease;
      right += this.padTilt.x; fwd -= this.padTilt.y;
      const lm = Math.hypot(l.x, l.y), lk = lm > 0.12 ? ((Math.min(1, lm) - 0.12) / 0.88) ** f.lookCurve / lm : 0;
      this.look = { x: l.x * lk * (this.settings.invertX ? -1 : 1), y: -l.y * lk * (this.settings.invertY ? -1 : 1) };

      // Collective: analog sources set the speed directly; buttons start gently and build up.
      const up = v('colUp') - v('colDown'), isAnalog = this.analog(bind[up > 0 ? 'colUp' : 'colDown']);
      this.push = up && !isAnalog ? Math.min(1, this.push + dt / Math.max(0.01, f.padLeverRamp)) : 0;
      const start = Math.min(f.padLeverStart, f.padLeverSens);
      this.lever = clamp(this.lever + (isAnalog ? this.shape('padLever', up) * f.padLeverSens : up * (start + (f.padLeverSens - start) * this.push)) * dt, 0, 1);

      const pedal = v('pedalR') - v('pedalL');
      if (this.analog(bind.pedalR) && this.analog(bind.pedalL)) this.padYaw = this.shape('padPedal', pedal);
      else this.padYaw += clamp(pedal * f.padPedalSens - this.padYaw, -f.padPedalRamp * dt, f.padPedalRamp * dt);
      yaw += this.padYaw;
      const onTriggers = [bind.pedalL, bind.pedalR].sort().join() === 'b6,b7';
      this.dual.update(this.value(p, 'b6'), this.value(p, 'b7'), f, onTriggers);
      this.raw = { padCyclic: Math.min(1, Math.hypot(c.x, c.y)), padPedal: Math.min(1, Math.abs(pedal)), padLever: isAnalog ? Math.abs(up) : 0 };

      for (const id of ['hook', 'out', 'view', 'sling', 'recentre', 'light', 'heat', 'live', 'pause', 'freeze', 'trim', 'trimPedal', 'trimCyclic', 'dev', 'jump', 'again', 'nextTest']) {
        const on = v(id) > 0.5;
        // Until the sling view has its own button, holding Change view works it, so a tap counts on letting go.
        if (id === 'view' && !bind.sling) {
          if (on && !this.prev.view && !capturing) this.viewHeld = 0;
          else if (on && this.viewHeld != null && (this.viewHeld += dt) > HOLD_FOR_SLING) { this.viewHeld = null; this.actions.push('sling'); }
          else if (!on && this.viewHeld != null) { this.viewHeld = null; this.actions.push('view'); }
        } else if (id === 'hook' && !bind.out && (this.canStepOut || this.hookHeld != null)) {
          // Parked, a hold gets out, so a tap counts on letting go here too.
          if (on && !this.prev.hook && !capturing) this.hookHeld = 0;
          else if (on && this.hookHeld != null && (this.hookHeld += dt) > HOLD_FOR_SLING) { this.hookHeld = null; this.actions.push('out'); }
          else if (!on && this.hookHeld != null) { this.hookHeld = null; this.actions.push('hook'); }
        } else if (id === 'recentre' && !bind.light && (this.canLight || this.lookHeld != null)) {
          // In the dark, a hold switches the light.
          if (on && !this.prev.recentre && !capturing) this.lookHeld = 0;
          else if (on && this.lookHeld != null && (this.lookHeld += dt) > HOLD_FOR_SLING) { this.lookHeld = null; this.actions.push('light'); }
          else if (!on && this.lookHeld != null) { this.lookHeld = null; this.actions.push('recentre'); }
        } else if (on && !this.prev[id] && !capturing) id.startsWith('trim') ? this.onFoot || this.trimDown(id) : this.actions.push(id);
        if (!on && this.prev[id] && id.startsWith('trim')) this.trimUp();
        this.prev[id] = on;
      }
      const used = Object.values(bind), nudge = i => (this.live || this.onFoot || used.includes('b' + i) ? 0 : p.buttons[i]?.pressed ? 1 : 0);
      this.trim.fwd = clamp(this.trim.fwd + (nudge(12) - nudge(13)) * this.feel.padTrimStep * dt, -0.8, 0.8);
      // Sideways nudges the pedals, unless assist is flying them.
      const side = nudge(15) - nudge(14);
      if (!this.settings.dpadPedals || this.settings.assistPad) this.trim.right = clamp(this.trim.right + side * f.padTrimStep * dt, -0.8, 0.8);
      else this.trim.yaw = clamp(this.trim.yaw + side * f.padPedalStep * dt, -1, 1);
    } else { this.padYaw = 0; this.padTilt = { x: 0, y: 0 }; this.raw = {}; }

    const f = this.feel;
    this.lever = clamp(this.lever + (k('KeyW') - k('KeyS')) * f.keyLeverSens * dt, 0, 1);
    const hold = f.keyCyclicSens, want = { fwd: (k('ArrowUp') - k('ArrowDown')) * hold, right: (k('ArrowRight') - k('ArrowLeft')) * hold, yaw: k('KeyD') - k('KeyA') };
    for (const n in want) { const most = (want[n] ? f.keyCyclicRamp : f.keyCyclicBack) * dt; this.soft[n] += clamp(want[n] - this.soft[n], -most, most); }
    fwd += this.soft.fwd; right += this.soft.right; yaw += this.soft.yaw;
    if (this.leverTouch) yaw += this.shape('touchPedal', clamp((this.leverTouch.x - this.leverTouch.x0) / f.touchReach, -1, 1));
    if (this.stickTouch) {
      const t = this.stickTouch, tilt = this.shapeStick('touchCyclic', (t.x - t.x0) / f.touchReach, (t.y0 - t.y) / f.touchReach);
      right += tilt.x; fwd += tilt.y;
    }

    if (this.onFoot) {
      // Any trim waits in the helicopter.
      fwd += k('KeyW') - k('KeyS'); right += k('KeyD') - k('KeyA');
      this.fwd = clamp(fwd, -1, 1); this.right = clamp(right, -1, 1); this.yaw = 0; this.lever = 0;
      const used = Object.values(this.settings.bind);
      for (const [i, act] of [[14, 'shorter'], [15, 'longer']]) { const down = !!p?.buttons[i]?.pressed; if (down && !this.prev[act] && !used.includes('b' + i)) this.actions.push(act); this.prev[act] = down; }
      return;
    }
    if (this.trimHeld !== null && (this.trimHeld += dt) > HOLD_TO_CLEAR) { this.clearTrim(this.trimWhich); this.trimHeld = null; this.actions.push('cleared'); }
    if (this.wait.cyclic) { if (Math.hypot(fwd, right) < 0.08) this.wait.cyclic = false; fwd = right = 0; }
    if (this.wait.yaw) { if (Math.abs(yaw) < 0.08) this.wait.yaw = false; yaw = 0; }
    this.fwd = trimmed(this.trim.fwd, fwd);
    this.right = trimmed(this.trim.right, right);
    this.yaw = trimmed(this.trim.yaw, yaw);
  }

  take() { const a = this.actions; this.actions = []; return a; }
  takeMenu() { const a = this.menu; this.menu = []; return a; }
}
