// Messages to the player: how long each stays on screen, and the log of what was said. No page code.
const KEEP = 80, SHOWN = 3;
// Numbers that count while a warning is up do not make it a new message.
const gist = t => t.replace(/[\d.]+/g, '#');

export class Messages {
  constructor(clock = () => Date.now()) { Object.assign(this, { clock, now: [], log: [] }); }

  /**
   * Shows a message, newest first. `long` keeps it up longer. `quiet` is feedback on a button the
   * player just pressed: it replaces the last one, goes sooner and stays out of the log.
   */
  add(text, { long = false, quiet = false, about = '', time = 1 } = {}) {
    const left = (quiet ? 3.5 : Math.max(long ? 11 : 8, 4 + text.length / 10)) * time;
    this.now = [{ text, quiet, left }, ...this.now.filter(m => m.text !== text && !(quiet && m.quiet))].slice(0, SHOWN);
    if (!quiet) this.note(text, { about });
  }
  /** Only writes it down. The same thing again within `gap` seconds counts up instead, and warnings may differ in their numbers. */
  note(text, { about = '', warning = false, gap = 20 } = {}) {
    const at = this.clock(), same = warning ? m => gist(m.text) === gist(text) : m => m.text === text;
    const i = this.log.findIndex(m => at - m.at < gap * 1000 && same(m)), old = i < 0 ? null : this.log.splice(i, 1)[0];
    this.log.unshift({ text, about, warning, at, times: (old?.times ?? 0) + 1 });
    this.log.length = Math.min(this.log.length, KEEP);
  }
  step(dt) { for (const m of this.now) m.left -= dt; if (this.now.some(m => m.left <= 0)) this.now = this.now.filter(m => m.left > 0); }
  /** Another job or place: what was on screen no longer matters. The log stays. */
  clear() { this.now = []; }
}

export const ago = ms => { const s = ms / 1000; return s < 45 ? 'Just now' : s < 3600 ? `${Math.max(1, Math.round(s / 60))} min ago` : `${Math.round(s / 3600)} h ago`; };
