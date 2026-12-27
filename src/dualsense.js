// Trigger resistance on a DualSense, over WebHID (Chrome, Edge and Opera on a computer).
// Buttons and sticks still arrive through the normal gamepad interface; this only sends.
//
// Report layout: byte 1 of a USB report says which parts are set, 3 and 4 are the rumble
// motors, 11 to 21 the right trigger and 22 to 32 the left. Bluetooth wraps the same
// bytes one place later and ends with a checksum.
const SONY = 0x054c, MODELS = [0x0ce6, 0x0df2]; // DualSense and DualSense Edge
const USB = 0x02, BLUETOOTH = 0x31;
const RIGHT = 11, LEFT = 22, BLOCK = 11;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/**
 * Resistance along a trigger, in ten zones from released to fully pulled, each 0 to 8.
 * It stiffens as you pull, like a pedal on a spring. Real pedals are joined, so pushing
 * one makes the other hard to move from the very start.
 */
export function pedalZones(other, force, link) {
  const push = Math.round(clamp(other, 0, 1) * 8) / 8; // in steps, so a trembling finger sends nothing
  return Array.from({ length: 10 }, (_, z) => clamp(Math.round(force * (2 + 5 * z / 9) + (force > 0 ? 6 * link * push : 0)), 0, 8));
}
/** The eleven bytes the controller wants for one trigger. */
export function triggerBlock(zones) {
  const out = new Uint8Array(BLOCK);
  let on = 0, strength = 0;
  zones.forEach((s, i) => { if (s > 0) { on |= 1 << i; strength |= (s - 1) << (3 * i); } });
  if (!on) { out[0] = 0x05; return out; } // off
  out.set([0x21, on & 255, on >> 8, strength & 255, (strength >>> 8) & 255, (strength >>> 16) & 255, strength >>> 24]);
  return out;
}
export function crc32(bytes) {
  let c = ~0;
  for (const b of bytes) { c ^= b; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; }
  return ~c >>> 0;
}
/** Builds a report without its number, the way WebHID sends it. */
export function buildReport(wireless, { left, right, motors, select } = {}) {
  const usb = new Uint8Array(48); // numbered from the report id, like the layout above
  if (right) { usb[1] |= 4; usb.set(right, RIGHT); }
  if (left) { usb[1] |= 8; usb.set(left, LEFT); }
  if (select) usb[1] |= 2;
  if (motors) { usb[1] |= 3; usb[2] |= 0x40; usb[3] = motors[1]; usb[4] = motors[0]; }
  if (!wireless) return usb.slice(1);
  const bt = new Uint8Array(78);
  bt[0] = BLUETOOTH; bt[1] = 0x02; bt.set(usb.slice(1), 2);
  new DataView(bt.buffer).setUint32(74, crc32([0xa2, ...bt.slice(0, 74)]), true);
  return bt.slice(1);
}

export class DualSense {
  constructor() {
    this.device = null; this.note = ''; this.changed = () => {};
    this.sent = {}; this.busy = false; this.next = 0; this.motors = null; this.rumbleEnd = 0;
    globalThis.navigator?.hid?.addEventListener('disconnect', e => { if (e.device === this.device) this.lost(); });
    globalThis.navigator?.hid?.addEventListener('connect', () => { if (this.wanted) this.resume(); });
  }
  get supported() { return !!globalThis.navigator?.hid; }
  get on() { return !!this.device; }
  lost(note = '') { this.device = null; this.note = note; this.sent = {}; this.motors = null; this.changed(); }

  /** Asks the player to pick the controller. Browsers only allow this from a click or key. */
  async connect() {
    if (!this.supported) return this.lost('Needs Chrome or Edge on a computer');
    try {
      const [device] = await navigator.hid.requestDevice({ filters: MODELS.map(productId => ({ vendorId: SONY, productId, usagePage: 1, usage: 5 })) });
      if (device) await this.open(device); else this.lost('No controller picked');
    } catch (e) { this.lost(e.name === 'SecurityError' ? 'Click it with the mouse, on the web page version' : 'Could not connect'); }
  }
  /** Picks up a controller the player has allowed before. */
  async resume() {
    if (!this.supported || this.device) return;
    try {
      const device = (await navigator.hid.getDevices()).find(d => d.vendorId === SONY && MODELS.includes(d.productId));
      if (device) await this.open(device);
    } catch {}
  }
  async open(device) {
    if (!device.opened) await device.open();
    this.wireless = device.collections.some(c => c.outputReports?.some(r => r.reportId === BLUETOOTH));
    // Over Bluetooth this wakes the full mode, which the triggers need.
    if (this.wireless) await device.receiveFeatureReport(0x05).catch(() => {});
    this.device = device; this.note = ''; this.sent = {}; this.changed();
  }
  /** Slackens the triggers, and lets go of the controller when asked. */
  async release(close = false) {
    const d = this.device;
    if (!d) return;
    this.sent = {}; this.motors = null;
    const off = triggerBlock([]);
    try { await d.sendReport(this.wireless ? BLUETOOTH : USB, buildReport(this.wireless, { left: off, right: off })); if (close) await d.close(); } catch {}
    if (close) this.lost();
  }

  /** True when this controller does the rumble, since a trigger report would cut the browser's own rumble short. */
  rumble(strong, ms) {
    if (!this.device) return false;
    this.motors = [Math.round(strong * 255), Math.round(strong * 0.6 * 255)]; this.rumbleEnd = performance.now() + ms; this.shake = true;
    return true;
  }

  /** Called every frame with how far each trigger is pulled. Sends only what changed. */
  update(left, right, { triggerForce, triggerLink }, pedals) {
    const now = performance.now();
    if (!this.device || this.busy || now < this.next) return;
    const force = pedals ? triggerForce : 0, parts = {};
    for (const [side, other] of [['left', right], ['right', left]]) {
      const zones = pedalZones(other, force, triggerLink), key = zones.join();
      if (this.sent[side] !== key) { parts[side] = triggerBlock(zones); this.sent[side] = key; }
    }
    const stopped = this.motors && now > this.rumbleEnd, starting = this.shake && !this.rumbling;
    if (stopped) { this.motors = null; this.rumbling = false; }
    if (this.motors) parts.motors = this.motors;
    if (!parts.left && !parts.right && !stopped && !this.shake) return;
    this.shake = false; this.rumbling = !!this.motors;
    this.send(starting ? [{ select: true }, parts] : [parts]);
    this.next = now + 25;
  }
  async send(reports) {
    this.busy = true;
    try { for (const r of reports) await this.device.sendReport(this.wireless ? BLUETOOTH : USB, buildReport(this.wireless, r)); } catch { this.lost('Connection lost'); }
    this.busy = false;
  }
}
