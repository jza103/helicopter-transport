// The screen for arranging the gauges of the VR panel: the layouts to pick, undo, and a small panel to drag them on. In the
// headset the tablet shows its buttons, and the hands move the real gauges (`arrange` in cockpit.js).
import { AREA, GAUGES, LAYOUTS, placesOf } from './panel.js';

const WIDE = AREA.right - AREA.left, TALL = AREA.top - AREA.bottom;
const el = (tag, more) => Object.assign(document.createElement(tag), more);
export const layoutName = panel => (panel.use === 'own' ? 'My own' : LAYOUTS[panel.use].name);

export class GaugePanel {
  /** box: where it goes. editor: the GaugeEditor. save: called after each change. state: 'vr', 'foot' or 'page'. */
  constructor(box, editor, save, state) {
    Object.assign(this, { box, editor, save, state }); this.note = el('p'); this.board = el('div', { className: 'board' }); this.pieces = {};
    for (const [id, { name, w, h }] of Object.entries(GAUGES)) { const p = (this.pieces[id] = el('div', { className: 'piece', textContent: name })); p.style.width = `${w / WIDE * 100}%`; p.style.height = `${h / TALL * 100}%`; this.board.append(p); }
    this.board.style.aspectRatio = `${WIDE} / ${TALL}`;
    const button = (name, about, click) => { const b = el('button', { onclick: () => { if (click()) this.save(); this.show(); } }); b.append(el('strong', { textContent: name }), el('small', { textContent: about })); return b; };
    this.picks = [...Object.entries(LAYOUTS).map(([id, l]) => [id, button(id === 'faa' ? `${l.name} (default)` : l.name, l.about, () => editor.use(id))]), ['own', button('My own', 'What you moved last. Kept when you try another layout.', () => editor.use('own'))]];
    this.back = el('button', { textContent: 'Undo the last change', onclick: () => { if (editor.undo()) this.save(); this.show(); } });
    box.append(this.note, this.board, ...this.picks.map(p => p[1]), this.back);
    const at = e => { const r = this.board.getBoundingClientRect(); return [AREA.left + (e.clientX - r.left) / r.width * WIDE, AREA.top - (e.clientY - r.top) / r.height * TALL]; };
    this.board.onpointerdown = e => { if (editor.take(...at(e))) { this.board.setPointerCapture(e.pointerId); e.preventDefault(); this.show(); } };
    this.board.onpointermove = e => { if (this.board.hasPointerCapture(e.pointerId)) { editor.move(...at(e)); this.show(); } };
    this.board.onpointerup = () => { if (editor.drop()) this.save(); this.show(); }; this.board.onpointercancel = () => { editor.carry = null; this.show(); };
  }
  show() {
    const { editor } = this, panel = editor.settings().panel, c = editor.carry, state = this.state(); this.seen = panel;
    this.note.textContent = { vr: 'Reach for a gauge or point at it. Squeeze the grip or the trigger, move it, and let go. Put one on top of another and they change places. The flight waits.', foot: 'Get back in the helicopter to move the gauges by hand. You can pick a layout here.', page: 'These are the gauges of the VR cockpit. Drag them here, or open this screen in the headset and move the real ones.' }[state];
    this.board.hidden = state !== 'page';
    for (const id in GAUGES) { const held = c?.id === id, [x, y] = held ? c.at : (c?.next ?? placesOf(panel))[id], p = this.pieces[id]; p.style.left = `${(x - AREA.left) / WIDE * 100}%`; p.style.top = `${(AREA.top - y) / TALL * 100}%`; p.classList.toggle('held', held); }
    for (const [id, b] of this.picks) { b.setAttribute('aria-pressed', panel.use === id); b.disabled = id === 'own' && !panel.own; }
    this.back.disabled = !editor.past.length;
  }
  /** Draws it again when a hand in the headset has moved something. */
  refresh() { if (this.seen !== this.editor.settings().panel || this.was !== this.state()) { this.was = this.state(); this.show(); } }
}
