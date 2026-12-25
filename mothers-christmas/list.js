// Santa's to-do list. Items are saved in this browser only.
const KEY = document.documentElement.dataset.who === 'dad' ? 'santas-list-dad' : 'santas-list';
const dialog = document.getElementById('list'), items = document.getElementById('items'), form = document.getElementById('addForm'), field = document.getElementById('newItem');
const count = document.getElementById('count'), clear = document.getElementById('clearDone');
const links = { home: document.getElementById('homeLink'), list: document.getElementById('listLink'), chat: document.getElementById('chatLink'), apps: document.getElementById('appsLink'), suggestions: document.getElementById('suggestLink') };

let list = [];
try { const saved = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(saved)) list = saved.filter(i => i && typeof i.text === 'string').map(i => ({ text: i.text, done: !!i.done })); } catch { /* start empty */ }
function save() { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* storage is off: the list lasts until the page closes */ } summary(); }

function summary() {
  const done = list.filter(i => i.done).length, all = list.length > 0 && done === list.length;
  count.textContent = !list.length ? 'Nothing on the list yet. Write the first thing above.' : all ? 'All done. Ho ho ho!' : `${done} of ${list.length} done`;
  clear.hidden = !done; dialog.classList.toggle('all-done', all);
}
const fit = t => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; };

function row(item) {
  const li = document.createElement('li'), box = document.createElement('input'), text = document.createElement('textarea'), del = document.createElement('button');
  box.type = 'checkbox'; box.checked = item.done; li.classList.toggle('done', item.done);
  text.value = item.text; text.rows = 1; text.maxLength = 200; text.setAttribute('aria-label', 'Edit item');
  del.type = 'button'; del.className = 'remove'; del.textContent = '×';
  const name = () => { box.setAttribute('aria-label', `Done: ${item.text}`); del.setAttribute('aria-label', `Remove ${item.text}`); }; name();
  const remove = () => { const next = li.nextElementSibling ?? li.previousElementSibling; list.splice(list.indexOf(item), 1); li.remove(); save(); (next?.querySelector('input') ?? field).focus(); };
  box.addEventListener('change', () => { item.done = box.checked; li.classList.toggle('done', item.done); save(); });
  text.addEventListener('input', () => { fit(text); if (text.value.trim()) { item.text = text.value.trim(); name(); save(); } });
  text.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); text.blur(); } });
  text.addEventListener('blur', () => { if (!text.value.trim()) { text.value = item.text; fit(text); } });
  del.addEventListener('click', remove);
  li.append(box, text, del); return li;
}
function draw() { items.replaceChildren(...list.map(row)); items.querySelectorAll('textarea').forEach(fit); summary(); }

form.addEventListener('submit', e => {
  e.preventDefault(); const text = field.value.trim(); if (!text) return;
  const item = { text, done: false }; list.push(item); const li = row(item); items.append(li); fit(li.querySelector('textarea')); li.scrollIntoView({ block: 'nearest' }); field.value = ''; field.focus(); save();
});
clear.addEventListener('click', () => { list = list.filter(i => !i.done); save(); draw(); field.focus(); });

// The list has its own address (#list), so it can be linked to and the Back button closes it.
const plainUrl = () => location.pathname + location.search;
function sync() {
  const open = location.hash === '#list';
  if (open && !dialog.open) { dialog.showModal(); draw(); } else if (!open && dialog.open) dialog.close();
  for (const l of Object.values(links)) l.removeAttribute('aria-current'); (links[location.hash.slice(1).split('-')[0]] ?? links.home).setAttribute('aria-current', 'page');
}
const shut = () => dialog.close();
dialog.addEventListener('close', () => { if (location.hash === '#list') { history.replaceState(null, '', plainUrl()); sync(); } });
dialog.addEventListener('click', e => { if (e.target === dialog) shut(); });
document.getElementById('closeList').addEventListener('click', shut);
links.home.addEventListener('click', e => { e.preventDefault(); document.querySelectorAll('dialog[open]').forEach(d => d.close()); });
addEventListener('hashchange', sync); addEventListener('resize', () => { if (dialog.open) items.querySelectorAll('textarea').forEach(fit); });
document.fonts?.ready.then(() => { if (dialog.open) items.querySelectorAll('textarea').forEach(fit); });
sync();
