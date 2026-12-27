// Touch, controller and keyboard all end up as the same numbers: lever (the
// collective, 0..1, stays where you leave it) and yaw, fwd and right (-1..1).
import { rebind } from './controls.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const curve = v => Math.sign(v) * Math.abs(v) ** 1.5;
const dead = (v, d = 0.12) => (Math.abs(v) < d ? 0 : (v - Math.sign(v) * d) / (1 - d));

// The collective follows your thumb finely when you move slowly and coarsely when
// you move fast, so small corrections are easy and a big pull is still one swipe.
const LEVER_FINE = 430, LEVER_COARSE = 190; // px of thumb travel for the full range
const FAST_THUMB = 700; // px per second
const STICK_REACH = 74;
const HOLD_TO_CLEAR = 0.6; // seconds
const TRIM_NUDGE = 0.3; // per second on the D-pad

export class Input {
  constructor(surface, leverKnob, stickKnob, settings) {
    this.settings = settings;
    this.lever = 0; this.yaw = 0; this.fwd = 0; this.right = 0;
    this.look = { x: 0, y: 0 };
    this.device = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keyboard';
    this.padState = 'none';
    this.keys = new Set(); this.actions = []; this.menu = [];
    this.prev = {}; this.prevRaw = new Set(); this.capture = null;
    this.soft = { fwd: 0, right: 0, yaw: 0 }; this.padYaw = 0; this.push = 0;
    this.trim = { fwd: 0, right: 0, yaw: 0 }; this.wait = { cyclic: false, yaw: false }; this.trimHeld = null;
    this.leverTouch = null; this.stickTouch = null;
    this.knobs = [leverKnob, stickKnob];

    surface.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse') return;
      e.preventDefault();
      this.device = 'touch';
      const t = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, at: e.timeStamp };
      if ((e.clientX < innerWidth / 2) !== this.settings.swapThumbs) this.leverTouch ??= t; else this.stickTouch ??= t;
      try { surface.setPointerCapture(e.pointerId); } catch {}
      this.drawKnobs();
    });
    surface.addEventListener('pointermove', e => {
      const t = [this.leverTouch, this.stickTouch].find(t => t?.id === e.pointerId);
      if (!t) return;
      if (t === this.leverTouch) {
        const up = t.y - e.clientY, speed = Math.abs(up) / Math.max(4, e.timeStamp - t.at) * 1000;
        const k = Math.min(1, speed / FAST_THUMB);
        this.lever = clamp(this.lever + up / (LEVER_FINE + (LEVER_COARSE - LEVER_FINE) * k), 0, 1);
        t.at = e.timeStamp;
      }
      t.x = e.clientX; t.y = e.clientY;
      this.drawKnobs();
    });
    const up = e => {
      if (this.leverTouch?.id === e.pointerId) this.leverTouch = null;
      if (this.stickTouch?.id === e.pointerId) this.stickTouch = null;
      this.drawKnobs();
    };
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) surface.addEventListener(n, up);

    const once = { Space: 'hook', KeyC: 'view', KeyP: 'pause', Escape: 'pause', KeyR: 'recentre' };
    const game = [...Object.keys(once), 'KeyT', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
    addEventListener('keydown', e => {
      if (!game.includes(e.code) || e.metaKey || e.ctrlKey) return;
      if (e.target.closest?.('button') && e.code === 'Space') return;
      e.preventDefault();
      if (!e.repeat && once[e.code]) this.actions.push(once[e.code]);
      this.device = 'keyboard';
      this.keys.add(e.code);
      if (e.code === 'KeyT' && !e.repeat) this.trimDown();
    });
    addEventListener('keyup', e => { this.keys.delete(e.code); if (e.code === 'KeyT') this.trimUp(); });
    addEventListener('blur', () => this.release());
  }

  release() { this.keys.clear(); this.leverTouch = this.stickTouch = null; this.trimUp(); this.drawKnobs(); }
  setLever(v) { this.lever = v; }
  get assist() { return this.device === 'gamepad' ? this.settings.assistPad : this.settings.assistOther; }

  // Force trim: a press makes the position you are holding the new neutral. Your
  // stick is then ignored until you let it spring back, so nothing doubles up.
  trimDown() {
    this.trimHeld = 0;
    this.trim = { fwd: this.fwd, right: this.right, yaw: this.assist ? 0 : this.yaw };
    this.wait = { cyclic: true, yaw: true };
    this.actions.push('trimmed');
  }
  trimUp() { this.trimHeld = null; }
  clearTrim() { this.trim = { fwd: 0, right: 0, yaw: 0 }; this.wait = { cyclic: false, yaw: false }; }
  get trimmed() { return Math.hypot(this.trim.fwd, this.trim.right, this.trim.yaw) > 0.01; }

  drawKnobs() {
    [this.leverTouch, this.stickTouch].forEach((t, i) => {
      const k = this.knobs[i];
      k.classList.toggle('on', !!t);
      if (!t) { k.style.translate = ''; k.firstElementChild.style.translate = ''; return; }
      k.style.translate = `${t.x0}px ${i ? t.y0 : t.y}px`;
      const dx = t.x - t.x0, dy = i ? t.y - t.y0 : 0;
      const m = Math.hypot(dx, dy), s = m > STICK_REACH ? STICK_REACH / m : 1;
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
    try { this.pad?.vibrationActuator?.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: strong * 0.6 })?.catch(() => {}); } catch {}
    if (this.device === 'touch' && navigator.vibrate) try { navigator.vibrate(ms * 0.3); } catch {}
  }

  value(p, token) {
    const n = parseInt(token.slice(1), 10);
    if (token[0] === 'b') { // a half-pulled trigger also counts as pressed, so trust its value first
      const b = p.buttons[n];
      return b ? b.value || (b.pressed ? 1 : 0) : 0;
    }
    const v = dead(p.axes[n] ?? 0);
    return Math.max(0, token.endsWith('-') ? -v : v);
  }
  // Triggers and stick halves can be held part way; other buttons cannot.
  analog = token => token[0] === 'a' || token === 'b6' || token === 'b7';

  // A whole stick, leaving out any half that has been given its own job.
  stick(p, token) {
    const n = token === 's0' ? 0 : 2, used = Object.values(this.settings.bind);
    const axis = i => (used.includes(`a${i}-`) || used.includes(`a${i}+`) ? 0 : dead(p.axes[i] ?? 0));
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
    if (b(12) || p.axes[1] < -0.6) now.add('up');
    if (b(13) || p.axes[1] > 0.6) now.add('down');
    if (b(0)) now.add('ok');
    if (b(1)) now.add('back');
    for (const m of now) if (!this.prevRaw.has(m)) this.menu.push(m);
    this.prevRaw = now;
  }

  update(dt) {
    const p = (this.pad = this.findPad()), k = c => (this.keys.has(c) ? 1 : 0);
    let fwd = 0, right = 0, yaw = 0;
    this.look = { x: 0, y: 0 };
    if (p) {
      const bind = this.settings.bind, v = id => this.value(p, bind[id]);
      if (p.axes.some(a => Math.abs(a) > 0.2) || p.buttons.some(b => b.pressed)) this.device = 'gamepad';
      const capturing = !!this.capture;
      if (capturing) this.runCapture(p);
      else this.readMenu(p);

      const c = this.stick(p, bind.cyclic), l = this.stick(p, bind.look);
      right += curve(c.x); fwd -= curve(c.y);
      this.look = { x: curve(l.x) * (this.settings.invertX ? -1 : 1), y: -curve(l.y) * (this.settings.invertY ? -1 : 1) };

      // Collective: analog sources set the speed directly; buttons start gently and build up.
      const up = v('colUp') - v('colDown'), isAnalog = this.analog(bind[up > 0 ? 'colUp' : 'colDown']);
      this.push = up && !isAnalog ? Math.min(1, this.push + dt / 0.9) : 0;
      this.lever = clamp(this.lever + (isAnalog ? curve(up) * 0.45 : up * (0.1 + 0.32 * this.push)) * dt, 0, 1);

      const pedal = v('pedalR') - v('pedalL');
      if (this.analog(bind.pedalR) && this.analog(bind.pedalL)) this.padYaw = Math.sign(pedal) * Math.abs(pedal) ** 1.3;
      else this.padYaw += clamp(pedal - this.padYaw, -2.4 * dt, 2.4 * dt);
      yaw += this.padYaw;

      for (const id of ['hook', 'view', 'recentre', 'pause', 'trim']) {
        const on = v(id) > 0.5;
        if (on && !this.prev[id] && !capturing) id === 'trim' ? this.trimDown() : this.actions.push(id);
        if (!on && this.prev[id] && id === 'trim') this.trimUp();
        this.prev[id] = on;
      }
      const used = Object.values(bind), nudge = i => (used.includes('b' + i) ? 0 : p.buttons[i]?.pressed ? 1 : 0);
      this.trim.fwd = clamp(this.trim.fwd + (nudge(12) - nudge(13)) * TRIM_NUDGE * dt, -0.8, 0.8);
      this.trim.right = clamp(this.trim.right + (nudge(15) - nudge(14)) * TRIM_NUDGE * dt, -0.8, 0.8);
    } else this.padYaw = 0;

    this.lever = clamp(this.lever + (k('KeyW') - k('KeyS')) * 0.26 * dt, 0, 1);
    const want = { fwd: k('ArrowUp') - k('ArrowDown'), right: k('ArrowRight') - k('ArrowLeft'), yaw: k('KeyD') - k('KeyA') };
    for (const n in want) this.soft[n] += clamp(want[n] - this.soft[n], -(want[n] ? 1.8 : 5) * dt, (want[n] ? 1.8 : 5) * dt);
    fwd += this.soft.fwd; right += this.soft.right; yaw += this.soft.yaw;
    if (this.leverTouch) yaw += curve(dead(clamp((this.leverTouch.x - this.leverTouch.x0) / STICK_REACH, -1, 1), 0.3));
    if (this.stickTouch) {
      const t = this.stickTouch;
      const x = (t.x - t.x0) / STICK_REACH, y = (t.y0 - t.y) / STICK_REACH, m = Math.max(1, Math.hypot(x, y));
      right += curve(x / m); fwd += curve(y / m);
    }

    if (this.trimHeld !== null && (this.trimHeld += dt) > HOLD_TO_CLEAR) { this.clearTrim(); this.trimHeld = null; this.actions.push('cleared'); }
    if (this.wait.cyclic) { if (Math.hypot(fwd, right) < 0.08) this.wait.cyclic = false; fwd = right = 0; }
    if (this.wait.yaw) { if (Math.abs(yaw) < 0.08) this.wait.yaw = false; yaw = 0; }
    this.fwd = clamp(fwd + this.trim.fwd, -1, 1);
    this.right = clamp(right + this.trim.right, -1, 1);
    this.yaw = clamp(yaw + this.trim.yaw, -1, 1);
  }

  take() { const a = this.actions; this.actions = []; return a; }
  takeMenu() { const a = this.menu; this.menu = []; return a; }
}
