// The saves screen: the story saves, the developer path, and backups in a file.
import { PATHS, restored } from './paths.js';

const el = (tag, more = {}, ...inside) => { const e = Object.assign(document.createElement(tag), more); e.append(...inside.filter(Boolean)); return e; };
const button = (textContent, onclick, more) => el('button', { textContent, onclick, ...more });

export class SavesPanel {
  /** `app` lends the page's things: paths, play(at, id), save() for the game in hand, startOver() for the same, download(name, text), backed for when the last backup was, and restored() to read everything afresh. */
  constructor(list, app) { this.list = list; this.app = app; }
  show(say = '') {
    const { paths } = this.app, now = id => paths.story && paths.id === id, top = this.list.scrollTop;
    this.told = el('p', { className: 'note', textContent: say }); this.told.setAttribute('role', 'status');
    const last = this.app.backed.get();
    this.list.replaceChildren(this.told, el('h3', { textContent: 'Story saves' }), ...paths.list.all.map(s => this.story(s, now(s.id))),
      button('New story', () => { const id = paths.add(''); if (id) this.app.play('story', id); else this.show('This browser has no room for another save.'); }),
      paths.removed && button(`Bring back “${paths.removed}”`, () => this.show(paths.bringBack() ? 'It is back in the list.' : 'It could not be brought back.')),
      el('h3', { textContent: 'Developer path' }), this.block('Everything open', [PATHS.dev.about, paths.progress('dev')], [paths.story ? button(paths.begun('dev') ? 'Play' : 'Start', () => this.app.play('dev')) : this.playing('dev'), !paths.story && paths.begun('dev') && this.over()]),
      el('h3', { textContent: 'Backup' }), el('p', { textContent: `One file with every save, all notes and test results, and your controls. ${last ? `Last backup: ${new Date(last).toLocaleString()}.` : 'No backup made in this browser yet.'}` }),
      button('Save a backup file', () => this.save()), button('Restore from a backup file', () => this.pick()));
    [...this.list.childNodes].forEach(n => { if (n.nodeType === 3) n.remove(); });
    this.list.scrollTop = say ? 0 : top;
  }
  /** The save in hand goes on where it is, without loading it again. */
  playing(at, id) { return button(this.app.paths.begun(at, id) ? 'Continue' : 'Start', () => this.app.play(at, id), { ariaPressed: 'true' }); }
  block(name, lines, buttons) { return el('div', { className: 'state' }, el('strong', { textContent: name }), ...lines.map(textContent => el('p', { textContent })), ...buttons.filter(Boolean)); }
  story({ id, name }, here) {
    const { paths, play, save } = this.app;
    return this.block(name, [paths.progress('story', id)], [
      here ? this.playing('story', id) : button(paths.begun('story', id) ? 'Play' : 'Start', () => play('story', id)),
      paths.begun('story', id) && button('Copy', () => { save(); const to = paths.copy(id); this.show(to ? `Copied to “${paths.nameOf(to)}”. You are still playing the same save as before.` : 'This browser has no room for another save.'); }),
      here && paths.begun('story', id) && this.over(),
      button('Rename', e => this.rename(id, name, e.currentTarget.parentNode)),
      !here && paths.id !== id && this.sure('Delete', 'Delete it?', () => this.show(paths.remove(id) ? `Deleted “${name}”. Its notes stay, and you can bring it back below.` : 'It could not be deleted.')),
    ]);
  }
  over() { return this.sure('Start over', 'Erase its progress? Notes stay', () => this.app.startOver()); }
  /** A button that wants a second press. */
  sure(text, ask, act) { const b = button(text, () => { if (b.textContent === ask) act(); else b.textContent = ask; }); return b; }
  rename(id, name, block) {
    const field = el('input', { type: 'text', value: name, maxLength: 40, ariaLabel: `Name of ${name}` }), done = () => { this.app.paths.rename(id, field.value); this.show(); };
    field.onkeydown = e => { if (e.code === 'Enter' || e.code === 'Escape') { e.stopPropagation(); if (e.code === 'Escape') this.show(); else done(); } };
    block.replaceChildren(field, button('Keep this name', done), button('Cancel', () => this.show()));
    field.focus({ preventScroll: true }); field.select();
  }
  save() {
    this.app.save(); const b = this.app.paths.backup(this.app.version);
    this.app.download(`helicopter-transport-backup-${b.when.slice(0, 16).replace(/[T:]/g, '-')}.json`, JSON.stringify(b));
    this.app.backed.set(Date.now()); this.show('The backup is in your downloads.');
  }
  pick() {
    const f = el('input', { type: 'file', accept: '.json,application/json' });
    f.onchange = async () => { if (f.files[0]) this.restore(await f.files[0].text()); };
    this.file = f; f.click();
  }
  restore(text) {
    this.app.save(); let b = null; try { b = JSON.parse(text); } catch {}
    const o = this.app.paths.restore(b); if (o) this.app.restored(o); this.show(restored(o));
  }
}
