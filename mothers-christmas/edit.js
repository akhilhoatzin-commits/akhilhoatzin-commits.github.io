// The Edit page: words, season, colors and names, for this parent's site.
import { load, store, clean, applyWords, usualWords } from './edits.js?v=14';

const dad = document.documentElement.dataset.who === 'dad', trail = !!document.getElementById('trailUi'), $ = id => document.getElementById(id);
const LOOKS = [['boyCoat', 'Boy’s coat', '#d98a2b'], ['girlCoat', 'Girl’s coat', '#e0417a'], ['hair', 'Family’s hair', '#241711'], ['skin', 'Family’s skin', '#b9825a']];
const FIELDS = dad && trail ? [['mamaCoat', 'Mama’s kurta', '#b5305f'], ...LOOKS] : dad ? [['curtains', 'Curtains', '#b8352f'], ['chair', 'Armchair', '#7c3f27']] : [['house', 'House walls', '#a63c34'], ['door', 'Front door', '#235240'], ...(trail ? [['dadaCoat', 'Dada’s coat', '#2e5b48'], ['boyCoat', 'Boy’s coat', '#d98a2b'], ['girlCoat', 'Girl’s coat', '#c23b4a'], ['hair', 'Family’s hair', '#241711'], ['skin', 'Family’s skin', '#b9825a']] : [])];
const swatch = ([k, name, c]) => `<div class="swatch"><label for="e-${k}">${name}</label><button type="button" class="plain" data-reset="${k}" hidden>Undo color</button><input id="e-${k}" type="color" data-color="${k}" data-usual="${c}" value="${c}"></div>`;
document.body.insertAdjacentHTML('beforeend', `
<dialog id="edit" aria-labelledby="editTitle"><div class="chat-card">
  <div class="tablet-top"><h2 id="editTitle">Edit this page</h2><button id="closeEdit" type="button" aria-label="Close without saving">×</button></div>
  <form id="editForm">
    <fieldset><legend>Words</legend>
      <label for="e-greeting">Big greeting</label><input id="e-greeting" name="greeting" type="text" maxlength="60" autocomplete="off">
      <label for="e-line">Line under it</label><input id="e-line" name="line" type="text" maxlength="80" autocomplete="off"></fieldset>
    <fieldset><legend>Season</legend>
      <label for="e-season">Show</label><select id="e-season" name="season"><option value="">The real season, by date</option><option value="winter">Always winter</option><option value="spring">Always spring</option><option value="summer">Always summer</option><option value="autumn">Always fall</option></select>
      <label for="e-christmas">Christmas decorations in winter</label><select id="e-christmas" name="christmas"><option value="">December 1 to January 6</option><option value="on">All winter</option><option value="off">None</option></select></fieldset>
    <fieldset><legend>Colors</legend>${[['menu', 'Menu', dad ? '#24523f' : '#8f2f2c'], ...FIELDS].map(swatch).join('')}</fieldset>
    <fieldset id="nameFields" hidden><legend>Names in the chat</legend><label for="e-mom">Mama’s name</label><input id="e-mom" type="text" maxlength="24" autocomplete="off"><label for="e-dad">Dada’s name</label><input id="e-dad" type="text" maxlength="24" autocomplete="off"></fieldset>
    <p class="fine" id="editNote"></p>
  </form>
  <div class="edit-foot"><button class="plain" id="resetEdit" type="button">Put everything back</button><button class="gold" type="submit" form="editForm">Save</button></div>
</div></dialog>`);
const dialog = $('edit'), form = $('editForm');
applyWords();

const paint = i => dialog.querySelector(`[data-reset="${i.dataset.color}"]`).hidden = i.value === i.dataset.usual;
function fill(e = load()) {
  const u = usualWords(); form.greeting.value = e.greeting ?? ''; form.greeting.placeholder = u.h; form.line.value = e.line ?? ''; form.line.placeholder = u.p; form.season.value = e.season ?? ''; form.christmas.value = e.christmas ?? '';
  form.querySelectorAll('[data-color]').forEach(i => { i.value = e[i.dataset.color] ?? i.dataset.usual; paint(i); });
  const f = window.familyEdits, on = !!f?.ready(); $('nameFields').hidden = !on; if (on) { const n = f.names(); $('e-mom').value = n.mom; $('e-dad').value = n.dad; }
  $('editNote').textContent = on ? 'Your changes also show on every device that uses the family link. Leave the greeting empty to let it follow the seasons.' : 'Your changes show only on this device. Open the page with the family link to share them with everyone.';
}
form.querySelectorAll('[data-color]').forEach(i => i.addEventListener('input', () => paint(i)));
dialog.querySelectorAll('[data-reset]').forEach(b => b.addEventListener('click', () => { const i = $('e-' + b.dataset.reset); i.value = i.dataset.usual; paint(i); i.focus(); }));

async function save(e) {
  const before = load(), f = window.familyEdits, next = clean({ ...e, at: Date.now() }); store(next); applyWords(next);
  if (f?.ready()) { await f.share(dad ? 'dad' : 'mom', next); const n = f.names(), mom = $('e-mom').value.trim(), da = $('e-dad').value.trim(); if (mom && da && (mom !== n.mom || da !== n.dad)) await f.rename(mom, da); }
  dialog.close(); const scene = o => JSON.stringify(Object.entries(o).filter(([k]) => !['at', 'greeting', 'line', 'menu'].includes(k)).sort());
  if (scene(before) !== scene(next)) setTimeout(() => location.reload(), 500);   // the 3D scene is built when the page opens
}
form.addEventListener('submit', ev => {
  ev.preventDefault(); const e = { ...load(), greeting: form.greeting.value, line: form.line.value, season: form.season.value, christmas: form.christmas.value };
  form.querySelectorAll('[data-color]').forEach(i => { if (i.value === i.dataset.usual) delete e[i.dataset.color]; else e[i.dataset.color] = i.value; }); save(e);
});
let sure; const reset = $('resetEdit'), calm = () => { clearTimeout(sure); delete reset.dataset.sure; reset.textContent = 'Put everything back'; };
reset.addEventListener('click', () => { if (!reset.dataset.sure) { reset.dataset.sure = 1; reset.textContent = 'Press again to undo all changes'; sure = setTimeout(calm, 5000); return; } calm(); save({}); });

const sync = () => { const on = location.hash === '#edit'; if (on && !dialog.open) { fill(); dialog.showModal(); } else if (!on && dialog.open) dialog.close(); };
dialog.addEventListener('close', () => { calm(); if (location.hash === '#edit') { history.replaceState(null, '', location.pathname + location.search); dispatchEvent(new Event('hashchange')); } });
dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); }); $('closeEdit').addEventListener('click', () => dialog.close());
addEventListener('hashchange', sync); addEventListener('family-edits', () => { applyWords(); if (dialog.open && !dialog.contains(document.activeElement)) fill(); });
sync();
