// Touch, controller and keyboard all end up as the same four numbers:
// lever (0..1, stays where you leave it), yaw, fwd and right (-1..1).
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const curve = v => Math.sign(v) * Math.abs(v) ** 1.5;
const dead = (v, d = 0.12) => (Math.abs(v) < d ? 0 : (v - Math.sign(v) * d) / (1 - d));

// The collective follows your thumb finely when you move slowly and coarsely when
// you move fast, so small corrections are easy and a big pull is still one swipe.
const LEVER_FINE = 560, LEVER_COARSE = 230; // px of thumb travel for the full range
const FAST_THUMB = 700; // px per second
const STICK_REACH = 74; // px from centre to full tilt

export class Input {
  constructor(surface, leftKnob, rightKnob) {
    this.lever = 0; this.yaw = 0; this.fwd = 0; this.right = 0;
    this.device = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keyboard';
    this.padState = 'none';
    this.keys = new Set(); this.actions = []; this.held = [];
    this.soft = { fwd: 0, right: 0, yaw: 0 };
    this.left = null; this.rightTouch = null;
    this.knobs = [leftKnob, rightKnob];

    surface.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse') return;
      e.preventDefault();
      this.device = 'touch';
      const t = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, at: e.timeStamp };
      if (e.clientX < innerWidth / 2) { if (!this.left) this.left = t; } else if (!this.rightTouch) this.rightTouch = t;
      try { surface.setPointerCapture(e.pointerId); } catch {}
      this.drawKnobs();
    });
    surface.addEventListener('pointermove', e => {
      const t = [this.left, this.rightTouch].find(t => t?.id === e.pointerId);
      if (!t) return;
      if (t === this.left) {
        const up = t.y - e.clientY, speed = Math.abs(up) / Math.max(4, e.timeStamp - t.at) * 1000;
        const k = Math.min(1, speed / FAST_THUMB);
        this.lever = clamp(this.lever + up / (LEVER_FINE + (LEVER_COARSE - LEVER_FINE) * k), 0, 1);
        t.at = e.timeStamp;
      }
      t.x = e.clientX; t.y = e.clientY;
      this.drawKnobs();
    });
    const up = e => {
      if (this.left?.id === e.pointerId) this.left = null;
      if (this.rightTouch?.id === e.pointerId) this.rightTouch = null;
      this.drawKnobs();
    };
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) surface.addEventListener(n, up);

    const game = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyC', 'KeyP', 'Escape'];
    addEventListener('keydown', e => {
      if (!game.includes(e.code) || e.metaKey || e.ctrlKey) return;
      if (e.target.closest?.('button') && e.code === 'Space') return;
      e.preventDefault();
      if (!e.repeat) {
        if (e.code === 'Space') this.actions.push('hook');
        if (e.code === 'KeyC') this.actions.push('camera');
        if (e.code === 'KeyP' || e.code === 'Escape') this.actions.push('pause');
      }
      this.device = 'keyboard';
      this.keys.add(e.code);
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => this.release());
  }

  release() { this.keys.clear(); this.left = this.rightTouch = null; this.drawKnobs(); }
  setLever(v) { this.lever = v; }

  drawKnobs() {
    [this.left, this.rightTouch].forEach((t, i) => {
      const k = this.knobs[i];
      k.classList.toggle('on', !!t);
      if (!t) { k.style.translate = ''; k.firstElementChild.style.translate = ''; return; }
      k.style.translate = `${t.x0}px ${i ? t.y0 : t.y}px`;
      let dx = t.x - t.x0, dy = i ? t.y - t.y0 : 0;
      const m = Math.hypot(dx, dy), s = m > STICK_REACH ? STICK_REACH / m : 1;
      k.firstElementChild.style.translate = `${dx * s}px ${dy * s}px`;
    });
  }

  gamepad() {
    try {
      const p = [...navigator.getGamepads()].find(p => p?.connected && p.axes.length >= 4);
      this.padState = p ? 'connected' : 'none';
      return p;
    } catch { this.padState = 'blocked'; }
  }

  rumble(strong, ms) {
    try { this.pad?.vibrationActuator?.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: strong * 0.6 })?.catch(() => {}); } catch {}
    if (this.device === 'touch' && navigator.vibrate) try { navigator.vibrate(ms * 0.3); } catch {}
  }

  update(dt) {
    const p = (this.pad = this.gamepad());
    let fwd = 0, right = 0, yaw = 0;
    if (p) {
      const a = p.axes.map(v => dead(v)), b = i => p.buttons[i]?.pressed;
      const lift = -a[1] + (p.buttons[7]?.value ?? 0) - (p.buttons[6]?.value ?? 0);
      if (a.some(Boolean) || p.buttons.some(b => b.pressed)) this.device = 'gamepad';
      this.lever = clamp(this.lever + curve(clamp(lift, -1, 1)) * 0.4 * dt, 0, 1);
      yaw += curve(a[0]); right += curve(a[2]); fwd -= curve(a[3]);
      [['hook', 0], ['camera', 3], ['pause', 9]].forEach(([name, i]) => {
        if (b(i) && !this.held[i]) this.actions.push(name);
        this.held[i] = b(i);
      });
    }
    const k = c => (this.keys.has(c) ? 1 : 0);
    this.lever = clamp(this.lever + (k('KeyW') - k('KeyS')) * 0.2 * dt, 0, 1);
    const want = { fwd: k('ArrowUp') - k('ArrowDown'), right: k('ArrowRight') - k('ArrowLeft'), yaw: k('KeyD') - k('KeyA') };
    for (const n in want) this.soft[n] += clamp(want[n] - this.soft[n], -(want[n] ? 1.8 : 5) * dt, (want[n] ? 1.8 : 5) * dt);
    fwd += this.soft.fwd; right += this.soft.right; yaw += this.soft.yaw;
    if (this.left) yaw += curve(dead(clamp((this.left.x - this.left.x0) / STICK_REACH, -1, 1), 0.3));
    if (this.rightTouch) {
      const t = this.rightTouch;
      let x = (t.x - t.x0) / STICK_REACH, y = (t.y0 - t.y) / STICK_REACH;
      const m = Math.max(1, Math.hypot(x, y));
      right += curve(x / m); fwd += curve(y / m);
    }
    this.fwd = clamp(fwd, -1, 1); this.right = clamp(right, -1, 1); this.yaw = clamp(yaw, -1, 1);
  }

  take() { const a = this.actions; this.actions = []; return a; }
}
