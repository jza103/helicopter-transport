// Draws what uses up the lift: one bar with a color for each part, on the page and on the panel in VR.
export const PART_COLORS = { fuel: '#ffc861', people: '#8fd694', floats: '#d9b48a', gear: '#c3cdd3', water: '#5aa9ff', cargo: '#ff9a56' };
/** How wide each part is, as a share of the bar. With too much on board the bar holds all of it, and `limit` is where it should have ended. */
export function widths(sheet) {
  const all = Math.max(1, sheet.room, sheet.used);
  return { parts: sheet.parts.map(p => ({ ...p, share: p.kg / all, color: PART_COLORS[p.id] })), limit: sheet.used > sheet.room ? sheet.room / all : null };
}

const el = (tag, name, text = '') => Object.assign(document.createElement(tag), { className: name, textContent: text });
const round = kg => `${Math.round(kg)}`;
/** The bar and, under it, the parts by name. Nothing is touched while the numbers stay the same. */
export function drawLoadBar(bar, names, sheet) {
  const { parts, limit } = widths(sheet), key = JSON.stringify([parts.map(p => [p.name, Math.round(p.kg)]), Math.round(sheet.room)]);
  if (bar.dataset.key === key) return;
  bar.dataset.key = key;
  bar.replaceChildren(...parts.map(p => { const u = el('u', ''); u.style.width = `${p.share * 100}%`; u.style.background = p.color; return u; }));
  if (limit !== null) { const m = el('b', ''); m.style.left = `${limit * 100}%`; bar.append(m); }
  names.replaceChildren(...parts.map(p => { const s = el('span', '', `${p.name} ${round(p.kg)}`), i = el('i', ''); i.style.background = p.color; s.prepend(i); return s; }));
}

/** The same on a canvas. A part shows its name where that fits, or else its first letter. */
export function paintLoadBar(x, sheet, left, top, wide, high, font) {
  const { parts, limit } = widths(sheet);
  x.fillStyle = '#2b363d'; x.fillRect(left, top, wide, high);
  let at = left; x.font = `700 ${high * 0.86}px ${font}`; x.textAlign = 'center'; x.textBaseline = 'middle';
  for (const p of parts) {
    const w = p.share * wide, fits = [p.name.toUpperCase(), p.name[0].toUpperCase()].find(t => x.measureText(t).width < w - 8);
    x.fillStyle = p.color; x.fillRect(at, top, Math.max(1, w - 2), high);
    if (fits) { x.fillStyle = '#10161a'; x.fillText(fits, at + w / 2 - 1, top + high / 2 + 2); }
    at += w;
  }
  if (limit !== null) { x.fillStyle = '#ff6a4d'; x.fillRect(left + limit * wide - 3, top - 5, 6, high + 10); }
}
