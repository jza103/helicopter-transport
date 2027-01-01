// The tablet in the VR cockpit. In flight it shows the job, the medals and the messages. With the game paused it shows
// whichever menu is open on the page and presses that menu's own buttons, so every menu works in the headset by itself.
import * as THREE from '../vendor/three.min.js';

const $ = id => document.getElementById(id);
const W = 640, H = 832, BAR = 92, PAD = 18, FONT = '"Barlow Condensed", "Arial Narrow", Arial, sans-serif';
const INK = '#fff6e6', GOLD = '#ffc861', RED = '#d9412b', PANEL = '#33444f';
const BAR_AT = PAD + 60, BAR_WIDE = W - 2 * PAD - 120; // a slider's bar
export const TABLET = { wide: 0.3, tall: 0.3 * H / W };

const tidy = t => t.replace(/\s+/g, ' ').trim();
/** Text of an element with a space between its parts, which on the page are apart only by their layout. */
export const words = e => e.dataset?.say ?? (e.childNodes.length ? tidy([...e.childNodes].map(n => (n.nodeType === 3 ? n.data : n.nodeType === 1 && !n.hidden ? words(n) : '')).join(' ')) : '');
const shown = e => !e.hidden && (e.checkVisibility?.() ?? true);

/** What a menu holds, in reading order: titles, texts, buttons and sliders. */
export function itemsOf(panel) {
  const out = [];
  const walk = e => {
    if (!shown(e)) return;
    const tag = e.tagName;
    if (e.matches('.liveMove, .curves, .board')) return; // only for the page
    if (e.matches('.tabs, .liveHead')) out.push({ kind: 'row', cells: [...e.children].map(b => ({ el: b.tagName === 'BUTTON' ? b : null, text: words(b), on: b.getAttribute('aria-pressed') === 'true' })), text: '' });
    else if (e.matches('.menu')) {
      const all = [...e.children].filter(shown);
      for (let n = 0; n < all.length; n += 2) out.push({ kind: 'row', cells: all.slice(n, n + 2).map(b => ({ el: b, text: words(b), on: b.getAttribute('aria-pressed') === 'true' })), text: '' });
    } else if (e.matches('.tune')) {
      const s = e.querySelector('input'), undo = e.querySelector('.undo');
      out.push({ kind: 'slider', el: s, text: s.getAttribute('aria-label') ?? '', value: e.querySelector('output').textContent, at: (s.valueAsNumber - +s.min) / (+s.max - +s.min), more: [words(e.querySelector('p'))], undo: undo.style.visibility === 'hidden' ? null : undo });
    } else if (/^H[12]$/.test(tag)) out.push({ kind: 'title', text: words(e) });
    else if (e.dataset.ring !== undefined) out.push({ kind: 'ring', text: '', at: Number(e.dataset.ring) });
    else if (tag === 'H3' || tag === 'H4') out.push({ kind: 'head', text: words(e) });
    else if (tag === 'SUMMARY') out.push({ kind: 'button', el: e, text: words(e), value: e.parentNode.open ? '−' : '+' });
    else if (tag === 'BUTTON') {
      const main = e.querySelector('strong') ?? (e.querySelector('b') && e.querySelector(':scope > span')), value = e.querySelector(':scope > b');
      const rest = [...e.children].filter(c => c !== main && c !== value && tidy(c.textContent)).map(words);
      out.push({ kind: 'button', el: e, text: main ? words(main) : value && rest.length ? words(value) : words(e), value: main && value ? words(value) : '', more: main ? rest : value && rest.length ? rest : [], off: e.disabled, on: e.getAttribute('aria-pressed') === 'true' });
    } else if (tag === 'INPUT' && e.type === 'range') out.push({ kind: 'slider', el: e, text: e.getAttribute('aria-label') ?? '', value: e.parentNode.querySelector('output')?.textContent ?? '', at: (e.valueAsNumber - +e.min) / (+e.max - +e.min) });
    else if (tag === 'LABEL' || tag === 'OUTPUT' || tag === 'TEXTAREA' || tag === 'svg' || tag === 'FIGURE') return;
    else if (tag === 'OL' || tag === 'UL') [...e.children].forEach((li, i) => out.push({ kind: 'text', text: `${tag === 'OL' ? `${i + 1}.` : '•'} ${words(li)}` }));
    else if (tag === 'DETAILS' && !e.open) walk(e.querySelector('summary'));
    else if (e.children.length && e.querySelector('button, input, h3, p, summary, [data-ring]')) [...e.children].forEach(walk);
    else { const t = words(e); if (t) out.push({ kind: 'text', text: t }); }
  };
  [...panel.children].forEach(walk);
  return out;
}
/** Moves a slider by about a twentieth of its range. */
export function slide(el, dir) {
  const n = Math.max(1, Math.round((el.max - el.min) / el.step / 20));
  dir > 0 ? el.stepUp(n) : el.stepDown(n);
  el.dispatchEvent(new Event('input'));
}

/** Puts a slider where the finger is, 0 to 1 along it. */
function slideTo(el, at) {
  const v = Math.min(1, Math.max(0, at)) * (el.max - el.min) + +el.min, was = el.valueAsNumber;
  el.valueAsNumber = v; if (el.valueAsNumber !== was) el.dispatchEvent(new Event('input'));
}

export class Tablet {
  /** act: { menu(), use(), resume(), settings(), label() } for the buttons along the bottom while flying. */
  constructor(act) {
    this.act = act; this.scroll = 0; this.rows = []; this.at = null; this.wait = 0;
    this.cv = document.createElement('canvas'); this.cv.width = W; this.cv.height = H; this.c = this.cv.getContext('2d');
    this.map = new THREE.CanvasTexture(this.cv); this.map.colorSpace = THREE.SRGBColorSpace; this.map.anisotropy = 4;
    this.g = new THREE.Group();
    const back = new THREE.Mesh(new THREE.BoxGeometry(TABLET.wide + 0.02, TABLET.tall + 0.02, 0.012), new THREE.MeshLambertMaterial({ color: 0x1a1f24 })); back.position.z = -0.0075;
    this.face = new THREE.Mesh(new THREE.PlaneGeometry(TABLET.wide, TABLET.tall), new THREE.MeshBasicMaterial({ map: this.map, fog: false }));
    this.dot = new THREE.Mesh(new THREE.CircleGeometry(0.005, 16), new THREE.MeshBasicMaterial({ color: 0xffc861, fog: false })); this.dot.position.z = 0.003; this.dot.visible = false;
    this.g.add(back, this.face, this.dot);
  }

  lines(text, font, wide) {
    const c = this.c, out = []; c.font = font; let line = '';
    for (const w of text.split(' ')) { const next = line ? line + ' ' + w : w; if (c.measureText(next).width > wide && line) { out.push(line); line = w; } else line = next; }
    if (line) out.push(line);
    return out;
  }

  /** What to show now: the open menu, or the flight page. */
  content(panel, extra) {
    if (panel) return itemsOf(panel);
    const say = (id, kind) => { const e = $(id), t = shown(e) ? words(e) : ''; return t ? [{ kind, text: t }] : []; };
    const result = $('result').hidden ? [] : [...$('result').children].map((e, i) => (e.dataset.ring !== undefined ? { kind: 'ring', text: '', at: Number(e.dataset.ring) } : { kind: i ? 'note' : 'good', text: words(e) }));
    return [...say('job', 'title'), ...say('brief', 'big'), ...result, ...[...$('notes').children].map(e => ({ kind: 'note', text: words(e) })), ...($('medals').hidden ? [] : [{ kind: 'text', text: words($('medalNow')) }, ...[...$('medalRows').children].map(e => ({ kind: 'text', text: words(e) }))]), ...extra.map(text => ({ kind: 'text', text }))];
  }

  /** Scrolls by a thumbstick held for a moment, up to about one and a half pages a second. */
  roll(by) {
    const to = Math.min(this.most ?? 0, Math.max(0, this.scroll + by * 1200)); if (to === this.scroll) return;
    this.scroll = to; this.wait = Math.min(this.wait, 0.03);
  }
  /** The trigger is still pulled: a slider follows the finger. */
  drag(u) { if (this.sliding) { slideTo(this.sliding, (u * W - BAR_AT) / BAR_WIDE); this.wait = Math.min(this.wait, 0.05); } }

  update(panel, dt, extra = [], first = null) {
    if ((this.wait -= dt) > 0) return;
    this.wait = 0.2;
    const items = this.content(panel, extra), page = panel ? panel.id + (items.find(i => i.kind === 'title')?.text ?? '') + items.filter(i => i.kind === 'row').map(i => i.cells.find(c => c.on || !c.el)?.text) : '';
    if (first) items.unshift(first);
    if (page !== this.page) { this.page = page; this.scroll = 0; }
    this.panel = panel;
    const key = JSON.stringify([page, this.scroll, items.map(i => [i.text, i.value, i.more, i.off, i.on, i.at, !!i.undo, i.cells?.map(c => c.text + c.on)]), panel ? '' : this.act.label()]);
    if (key === this.key) return;
    this.key = key; this.draw(items, panel); this.map.needsUpdate = true;
  }

  draw(items, panel) {
    const c = this.c, rows = this.rows = []; let y = PAD - this.scroll;
    c.fillStyle = '#182127'; c.fillRect(0, 0, W, H); c.textBaseline = 'middle';
    const text = (t, x, at, font, color, align = 'left') => { c.font = font; c.fillStyle = color; c.textAlign = align; c.fillText(t, x, at); };
    const pane = (x, top, w, h, color) => { c.fillStyle = color; c.beginPath(); c.roundRect(x, top, w, h, 12); c.fill(); };
    const inner = W - 2 * PAD;
    // A menu's own Back button lives in the bar below, always in reach.
    const done = panel?.querySelector('button[id$=Done], #tuneBack, #liveClose');
    for (const i of items) {
      if (i.el && i.el === done) continue;
      const say = (font, size, color, gap = 8) => { for (const l of this.lines(i.text, font, inner)) { text(l, PAD, y + size * 0.55, font, color); y += size * 1.12; } y += gap; };
      if (i.kind === 'title') say(`700 46px ${FONT}`, 46, INK, 6);
      else if (i.kind === 'head') { y += 8; say(`700 32px ${FONT}`, 32, GOLD, 4); }
      else if (i.kind === 'big') say(`600 40px ${FONT}`, 40, INK, 12);
      else if (i.kind === 'ring') {
        const x = W / 2, at = y + 116; c.fillStyle = INK; c.fillRect(x - 8, y + 4, 16, 30);
        for (let k = 0; k < 8; k++) { c.beginPath(); c.arc(x + 66 * Math.sin(k * Math.PI / 4), at - 66 * Math.cos(k * Math.PI / 4), 15, 0, 7); c.lineWidth = 4; c.strokeStyle = INK; c.stroke(); if (k === i.at) { c.fillStyle = GOLD; c.fill(); } }
        y += 212;
      } else if (i.kind === 'text') say(`500 31px ${FONT}`, 31, '#d8d2c4');
      else if (i.kind === 'note' || i.kind === 'good') {
        const font = `${i.kind === 'good' ? 700 : 600} 30px ${FONT}`, ls = this.lines(i.text, font, inner - 24), h = ls.length * 33 + 18;
        pane(PAD, y, inner, h, INK); ls.forEach((l, n) => text(l, PAD + 12, y + 26 + n * 33, font, '#23313a')); y += h + 8;
      } else if (i.kind === 'row') {
        // Tabs and arrows, side by side, four to a line.
        for (let n = 0; n < i.cells.length; n += 4) {
          const line = i.cells.slice(n, n + 4), share = c => (/^[◀▶]$/.test(c.text) ? 0.45 : 1), all = line.reduce((s, c) => s + share(c), 0); let x = PAD;
          for (const cell of line) {
            const w = (inner + 8) * share(cell) / all - 8; if (cell.el) pane(x, y, w, 62, cell.on ? GOLD : PANEL);
            c.font = `700 30px ${FONT}`; c.fillStyle = cell.on ? '#23313a' : cell.el ? INK : GOLD; c.textAlign = 'center'; c.fillText(cell.text, x + w / 2, y + 32, w - 12);
            if (cell.el) rows.push({ top: y, end: y + 62, from: x, to: x + w, go: () => cell.el.click() }); x += w + 8;
          }
          y += 70;
        }
      } else {
        const slider = i.kind === 'slider', big = `600 32px ${FONT}`, small = `500 25px ${FONT}`;
        c.font = big; const right = (i.value ? Math.min(230, c.measureText(i.value).width + 20) : 0) + (i.undo ? 96 : 0);
        const head = this.lines(i.text, big, inner - 28 - right), more = (i.more ?? []).flatMap(m => this.lines(m, small, inner - 28)).slice(0, 5), h = Math.max(62, head.length * 34 + more.length * 28 + 26) + (slider ? 34 : 0);
        pane(PAD, y, inner, h, i.on ? '#2f7e6d' : PANEL); c.globalAlpha = i.off ? 0.55 : 1;
        head.forEach((l, n) => text(l, PAD + 14, y + 31 + n * 34, big, INK)); if (i.value) text(i.value, W - PAD - 14, y + 31, big, GOLD, 'right');
        more.forEach((l, n) => text(l, PAD + 14, y + 26 + head.length * 34 + n * 28, small, '#d8d2c4'));
        if (slider) { const x = PAD + 60, w = inner - 120, at = y + h - 28; pane(x, at - 5, w, 10, '#182127'); pane(x, at - 5, Math.max(10, w * i.at), 10, GOLD); text('−', PAD + 30, at, `700 46px ${FONT}`, INK, 'center'); text('+', W - PAD - 30, at, `700 46px ${FONT}`, INK, 'center'); }
        c.globalAlpha = 1;
        if (i.undo) { const x = W - PAD - 14 - right; pane(x, y + 10, 88, 42, '#182127'); text('Reset', x + 44, y + 32, `600 27px ${FONT}`, INK, 'center'); rows.push({ top: y + 4, end: y + 58, from: x - 6, to: x + 94, go: () => i.undo.click() }); }
        if (!i.off && i.el) rows.push({ top: y, end: y + h, go: slider ? u => { const x = (u * W - BAR_AT) / BAR_WIDE; if (x < 0 || x > 1) slide(i.el, x < 0 ? -1 : 1); else { this.sliding = i.el; slideTo(i.el, x); } } : () => i.el.click() });
        y += h + 8;
      }
    }
    this.most = Math.max(0, y + this.scroll - (H - BAR));
    if (this.scroll > this.most) { this.scroll = this.most; return this.draw(items, panel); }
    c.fillStyle = '#0e1418'; c.fillRect(0, H - BAR, W, BAR);
    const page = way => () => { this.scroll = Math.min(this.most, Math.max(0, this.scroll + way * (H - BAR) * 0.7)); };
    const live = panel?.id === 'live'; // the settings while flying
    const bar = panel ? [...(this.most ? [['▲', 1, page(-1), this.scroll > 0], ['▼', 1, page(1), this.scroll < this.most]] : []), ...(done && done.textContent !== 'Fly on' ? [[live ? 'Close' : 'Back', 1.6, () => done.click(), true, live]] : []), live ? ['Menu', 1.6, this.act.menu, true] : ['Fly', 1.6, this.act.resume, true, true]]
      : [...(this.most ? [['▼', 0.7, () => { this.scroll = this.scroll < this.most ? Math.min(this.most, this.scroll + 400) : 0; }, true]] : []), ['Menu', 1, this.act.menu, true], ['Settings', 1.35, this.act.settings, true], ...(this.act.label() ? [[this.act.label(), 2, this.act.use, true, true]] : [])];
    const all = bar.reduce((n, b) => n + b[1], 0), wide = W - PAD * 2 + 10; let x = PAD;
    this.bar = bar.map(([label, share, go, on, main]) => {
      const w = wide * share / all - 10; pane(x, H - BAR + 12, w, BAR - 24, main ? RED : PANEL); c.globalAlpha = on ? 1 : 0.35; text(label, x + w / 2, H - BAR / 2, `700 34px ${FONT}`, INK, 'center'); c.globalAlpha = 1;
      const b = { from: x, to: x + w, go: on ? go : () => {} }; x += w + 10; return b;
    });
  }

  /** A press at u, v on the glass, 0 to 1 from the top left. Says whether it hit something. */
  press(u, v) {
    this.sliding = null; const x = u * W, y = v * H, hit = y > H - BAR ? this.bar?.find(b => x >= b.from && x <= b.to) : this.rows.find(r => y >= r.top && y <= r.end && !(x < r.from || x > r.to));
    if (!hit) return false;
    hit.go(u); this.wait = 0; this.key = null;
    return true;
  }
}
