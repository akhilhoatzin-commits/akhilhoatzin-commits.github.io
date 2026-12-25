// Suggestions: ideas for changing this page. They save on this device, like the to-do
// list, and with the family link they also reach the family's other devices, encrypted.
import { applyWords } from './edits.js?v=14';
applyWords();   // words and colors picked earlier still apply

const who = document.documentElement.dataset.who === 'dad' ? 'dad' : 'mom', KEY = 'suggestions-' + who;
document.body.insertAdjacentHTML('beforeend', `
<dialog id="suggest" aria-labelledby="suggestTitle"><div class="scroll">
  <div class="roll" aria-hidden="true"></div>
  <div class="paper">
    <button id="closeSuggest" type="button" aria-label="Close suggestions">×</button>
    <h2 id="suggestTitle">Suggestions</h2>
    <p class="about-ideas">What would you change on this page?</p>
    <ul id="ideas"></ul>
    <form id="ideaForm" autocomplete="off"><input id="newIdea" type="text" maxlength="200" placeholder="Suggest a change" aria-label="Suggest a change" enterkeyhint="done"><button type="submit">Add</button></form>
    <div class="foot"><p id="ideaCount" role="status"></p><button id="clearIdeas" type="button" hidden>Clear done suggestions</button></div>
  </div>
  <div class="roll" aria-hidden="true"></div>
</div></dialog>`);
const $ = id => document.getElementById(id), dialog = $('suggest'), ideas = $('ideas'), field = $('newIdea'), clear = $('clearIdeas');

const tidy = v => ({ at: Number.isFinite(v?.at) ? Math.min(v.at, Date.now()) : 0, items: Array.isArray(v?.items) ? v.items.filter(i => typeof i?.text === 'string' && i.text.trim()).slice(0, 60).map(i => ({ text: i.text.slice(0, 200), done: !!i.done })) : [] });
let data = tidy(); try { data = tidy(JSON.parse(localStorage.getItem(KEY))); } catch { /* start empty */ }
let timer, unsent = false;
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* storage is off: they last until the page closes */ } };
function send() { clearTimeout(timer); if (!unsent || !window.familyNotes?.ready()) return; unsent = false; window.familyNotes.share(who, data); }
function save() { data.at = Date.now(); keep(); summary(); unsent = true; clearTimeout(timer); timer = setTimeout(send, 900); }
function summary() {
  const n = data.items.length, done = data.items.filter(i => i.done).length; clear.hidden = !done;
  $('ideaCount').textContent = !n ? 'No suggestions yet. Write the first one above.' : done ? `${done} of ${n} done` : n === 1 ? '1 suggestion saved' : `${n} suggestions saved`;
}
const fit = t => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; };
function row(item) {
  const li = document.createElement('li'), box = document.createElement('input'), text = document.createElement('textarea'), del = document.createElement('button');
  box.type = 'checkbox'; box.checked = item.done; li.classList.toggle('done', item.done); text.value = item.text; text.rows = 1; text.maxLength = 200; text.setAttribute('aria-label', 'Edit suggestion'); del.type = 'button'; del.className = 'remove'; del.textContent = '×';
  const name = () => { box.setAttribute('aria-label', `Done: ${item.text}`); del.setAttribute('aria-label', `Remove ${item.text}`); }; name();
  box.addEventListener('change', () => { item.done = box.checked; li.classList.toggle('done', item.done); save(); });
  text.addEventListener('input', () => { fit(text); if (text.value.trim()) { item.text = text.value.trim(); name(); save(); } });
  text.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); text.blur(); } });
  text.addEventListener('blur', () => { if (!text.value.trim()) { text.value = item.text; fit(text); } });
  del.addEventListener('click', () => { const next = li.nextElementSibling ?? li.previousElementSibling; data.items.splice(data.items.indexOf(item), 1); li.remove(); save(); (next?.querySelector('input') ?? field).focus(); });
  li.append(box, text, del); return li;
}
const draw = () => { ideas.replaceChildren(...data.items.map(row)); ideas.querySelectorAll('textarea').forEach(fit); summary(); };
$('ideaForm').addEventListener('submit', e => {
  e.preventDefault(); const text = field.value.trim(); if (!text) return; if (data.items.length >= 60) { $('ideaCount').textContent = 'The list is full. Remove one to add another.'; return; }
  const item = { text, done: false }; data.items.push(item); const li = row(item); ideas.append(li); fit(li.querySelector('textarea')); li.scrollIntoView({ block: 'nearest' }); field.value = ''; field.focus(); save(); send();
});
clear.addEventListener('click', () => { data.items = data.items.filter(i => !i.done); save(); draw(); field.focus(); });

// A newer list from another device replaces this one
function receive() { const got = window.familyNotes?.get(who); if (!got) return; const n = tidy(got); if (n.at <= data.at) return; data = n; keep(); if (dialog.open) draw(); }
addEventListener('family-notes', receive); addEventListener('pagehide', send);
const sync = () => { const on = location.hash === '#suggestions'; if (on && !dialog.open) { receive(); dialog.showModal(); draw(); } else if (!on && dialog.open) dialog.close(); };
dialog.addEventListener('close', () => { send(); if (location.hash === '#suggestions') { history.replaceState(null, '', location.pathname + location.search); dispatchEvent(new Event('hashchange')); } });
dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); }); $('closeSuggest').addEventListener('click', () => dialog.close());
addEventListener('hashchange', sync); addEventListener('resize', () => { if (dialog.open) ideas.querySelectorAll('textarea').forEach(fit); }); addEventListener('family-edits', () => applyWords());
receive(); sync();
