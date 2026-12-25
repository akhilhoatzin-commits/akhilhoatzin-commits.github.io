// Changes made on the Edit page. They're kept on this device, and shared through
// the family's encrypted chat channel so both parents see them.
const who = document.documentElement.dataset.who === 'dad' ? 'dad' : 'mom', key = w => 'page-edits-' + w;
const TEXT = { greeting: 60, line: 80 }, PICK = { season: ['winter', 'spring', 'summer', 'autumn'], christmas: ['on', 'off'] };
const COLORS = ['menu', 'house', 'door', 'curtains', 'chair', 'dadaCoat', 'mamaCoat', 'boyCoat', 'girlCoat', 'hair', 'skin'];
export function clean(e) { // keep only known fields with sensible values
  const out = { at: Number.isFinite(e?.at) ? Math.min(e.at, Date.now()) : 0 };
  for (const k in TEXT) if (typeof e?.[k] === 'string' && e[k].trim()) out[k] = e[k].trim().slice(0, TEXT[k]);
  for (const k in PICK) if (PICK[k].includes(e?.[k])) out[k] = e[k];
  for (const k of COLORS) if (/^#[0-9a-f]{6}$/i.test(e?.[k] ?? '')) out[k] = e[k].toLowerCase();
  return out;
}
export const load = (w = who) => { try { return clean(JSON.parse(localStorage.getItem(key(w)))); } catch { return clean(); } };
export const store = (e, w = who) => { try { localStorage.setItem(key(w), JSON.stringify(clean(e))); } catch { /* storage is off */ } };
export const edits = load();
export const color = (k, usual) => edits[k] ?? usual;

// Words and the menu color can change without reloading the page
const usual = {};
export function applyWords(e = load()) {
  const h = document.getElementById('greeting'), p = document.querySelector('main p'); usual.h ??= h.textContent; usual.p ??= p.textContent;
  h.textContent = e.greeting ?? usual.h; document.title = h.textContent; p.textContent = e.line ?? usual.p;
  const r = document.documentElement.style; if (e.menu) r.setProperty('--panel', e.menu); else r.removeProperty('--panel');
}
export const usualWords = () => usual;
