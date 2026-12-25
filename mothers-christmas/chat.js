// The chat between Mama's page and Dada's page.
//
// GitHub Pages can't store messages, so they travel through free public relays
// (the Nostr network). Every message is encrypted and signed on this device with
// a key that comes from the family's private link. The key is never uploaded and
// is not in this repository: without the link, messages can't be read or sent.
import { schnorr } from './lib/schnorr.min.js';
import { readMood, peaceMessage, checkKey } from './helper.js?v=9';
import { clean as cleanEdits, load as loadEdits, store as storeEdits } from './edits.js?v=14';

const RELAYS = ['wss://relay.damus.io', 'wss://relay.primal.net', 'wss://nos.lol', 'wss://relay.snort.social', 'wss://relay.ditto.pub', 'wss://offchain.pub'];
const KIND = 30078, HISTORY = 400;
const me = document.documentElement.dataset.who === 'dad' ? 'dad' : 'mom', NAMES = { mom: 'Mama', dad: 'Dada', helper: 'Mrs. Claus' }, other = me === 'mom' ? 'dad' : 'mom';

const store = {
  get(k, fallback) { try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage is off */ } },
};
const enc = new TextEncoder(), dec = new TextDecoder();
const hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
const bytes = h => Uint8Array.from(h.match(/../g) ?? [], x => parseInt(x, 16));
const sha = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const b64 = b => btoa(String.fromCharCode(...b)), unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const codeIn = s => /(?:family=|^\s*)([A-Za-z0-9_-]{24,})\s*$/.exec(s)?.[1];

/* ------------------------------------------------------------------- panel */
document.body.insertAdjacentHTML('beforeend', `
<dialog id="chat" aria-labelledby="chatTitle">
  <div class="chat-card">
    <div class="chat-top">
      <svg class="strand" viewBox="0 0 400 54" preserveAspectRatio="none" aria-hidden="true"><path d="M0 8q50 34 100 6t100 6 100-6 100-6" fill="none" stroke="#0d1733" stroke-width="2.500" vector-effect="non-scaling-stroke"/></svg>
      <div class="bulbs" aria-hidden="true">${[22, 28, 24, 17, 24, 29, 24, 17, 22].map((y, i) => `<i style="left:${6 + i * 11}%;top:${y - 3}px;--c:${['#ff5a4a', '#ffc94a', '#4fdc8a', '#5fb2ff'][i % 4]};--d:${i * .37}s"></i>`).join('')}</div>
      <h2 id="chatTitle">Mama &amp; Dada’s chat</h2>
      <button id="closeChat" type="button" aria-label="Close chat">×</button>
    </div>
    <div class="chat-room" hidden>
      <div class="chat-bar"><p id="chatStatus" role="status"></p><button id="clearChat" type="button" aria-expanded="false" aria-controls="clearAsk">Clear</button><button id="helperButton" type="button" aria-expanded="false" aria-controls="helperPanel">Mrs. Claus</button></div>
      <div id="clearAsk" role="group" aria-labelledby="clearWords" hidden><p id="clearWords">Clear the whole conversation for both of you? This can’t be undone.</p><button id="clearYes" type="button">Clear it</button><button id="clearNo" type="button">Keep it</button></div>
      <section id="helperPanel" aria-label="Mrs. Claus" hidden>
        <p><b>Mrs. Claus is an AI peacemaker.</b> She notices when a conversation gets tense and offers a calm next step. She doesn’t take sides.</p>
        <button id="helpNow" class="gold" type="button">Ask her to step in now</button>
        <label class="switch"><input id="helperOn" type="checkbox"> Step in by herself when things get tense</label>
        <p class="fine">Your messages are never sent to Google. If Gemini is connected, it gets only a general note, such as “tense, about chores.”</p>
        <form id="geminiForm">
          <p id="geminiState"></p>
          <div class="pair"><input id="geminiKey" type="password" autocomplete="off" spellcheck="false" placeholder="Paste a Gemini API key" aria-label="Gemini API key"><button type="submit">Connect</button></div>
          <button id="geminiOff" class="plain" type="button">Disconnect Gemini</button>
        </form>
        <button id="helperBack" class="plain" type="button">Back to the chat</button>
      </section>
      <ol id="messages" role="log" aria-label="Messages" tabindex="0"></ol>
      <div id="breathe" hidden><div class="ornament" aria-hidden="true"></div><p id="breatheText" role="status"></p><button id="breatheStop" class="plain" type="button">Back to the chat</button></div>
      <form id="chatForm">
        <textarea id="chatText" rows="1" maxlength="1000" placeholder="Message ${NAMES[other]}" aria-label="Message ${NAMES[other]}" enterkeyhint="send"></textarea>
        <button type="submit">Send</button>
      </form>
    </div>
    <form class="chat-lock" id="keyForm">
      <p><b>This chat is private.</b> Open the private family link you were sent, or paste it here. You only need to do this once on each device.</p>
      <input id="keyText" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Paste the family link" aria-label="Family link">
      <button type="submit">Open the chat</button>
      <p id="keyError" role="alert"></p>
    </form>
  </div>
</dialog>`);
const $ = id => document.getElementById(id), dialog = $('chat'), log = $('messages'), field = $('chatText'), link = $('chatLink'), menuButton = $('menuButton');

/* ----------------------------------------------------------- family's key */
// The private link looks like …/mothers-christmas/#family=KEY
let secret = codeIn(location.hash.startsWith('#family=') ? location.hash : '');
if (secret) { store.set('family-key', secret); history.replaceState(null, '', location.pathname + location.search); } else secret = store.get('family-key', null);

// Their first names, encrypted, because this file is public. The family key opens them.
const NAME_BOX = 'UuV290TH5CWERSoCDcigJpedVF+3NsnXAsfN6sPPSSSkq5NRGpJzm6DNE6aRC2u87WhpeJHcyNA=';
async function useNames() {
  try { const raw = unb64(NAME_BOX); Object.assign(NAMES, JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12) }, keys.aes, raw.slice(12))))); } catch { return; }
  nameTags();
}
function nameTags() {
  $('chatTitle').textContent = `${NAMES.mom} & ${NAMES.dad}’s chat`; field.placeholder = `Message ${NAMES[other]}`; field.setAttribute('aria-label', field.placeholder);
}

let keys = null, messages = new Map(), outbox = [], cache = '';
async function unlock() {
  const sk = await sha('christmas-chat sign ' + secret), aes = await crypto.subtle.importKey('raw', await sha('christmas-chat read ' + secret), 'AES-GCM', false, ['encrypt', 'decrypt']);
  keys = { sk, pk: hex(schnorr.getPublicKey(sk)), aes }; cache = 'family-chat-' + keys.pk.slice(0, 12);
  await useNames();
  messages = new Map(store.get(cache, []).map(m => [m.id, m])); outbox = store.get(cache + '-outbox', []);
  settings(); purge(); dialog.querySelector('.chat-room').hidden = false; $('keyForm').hidden = true; draw(true); RELAYS.forEach(connect); status();
}
async function sign(kind, tags, content) {
  const e = { pubkey: keys.pk, created_at: Math.floor(Date.now() / 1000), kind, tags, content };
  e.id = hex(await sha(JSON.stringify([0, e.pubkey, e.created_at, e.kind, e.tags, e.content]))); e.sig = hex(schnorr.sign(bytes(e.id), keys.sk)); return e;
}
async function open(e) { // check the signature, then decrypt
  if (e.pubkey !== keys.pk || e.kind !== KIND) return null;
  const id = hex(await sha(JSON.stringify([0, e.pubkey, e.created_at, e.kind, e.tags, e.content])));
  if (id !== e.id || !schnorr.verify(bytes(e.sig), bytes(id), bytes(e.pubkey))) return null;
  const raw = unb64(e.content), m = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12) }, keys.aes, raw.slice(12))));
  if (!NAMES[m.from] || typeof m.text !== 'string' || !Number.isFinite(m.at)) return null;
  const got = { id: e.id, from: m.from, text: m.text.slice(0, 1000), at: m.at }; if (['set', 'break'].includes(m.type)) got.type = m.type; if (typeof m.on === 'boolean') got.on = m.on; if (Number.isFinite(m.clear)) got.clear = Math.min(m.clear, Date.now()); if (m.edit && ['mom', 'dad'].includes(m.edit.who)) got['edit-' + m.edit.who] = cleanEdits(m.edit.page); if (m.notes && ['mom', 'dad'].includes(m.notes.who) && Array.isArray(m.notes.list?.items)) got['notes-' + m.notes.who] = { at: Math.min(+m.notes.list.at || 0, Date.now()), items: m.notes.list.items.slice(0, 60).map(i => ({ text: String(i?.text ?? '').slice(0, 200), done: !!i?.done })) }; if (typeof m.names?.mom === 'string' && typeof m.names?.dad === 'string') got.names = { mom: m.names.mom.slice(0, 24), dad: m.names.dad.slice(0, 24) }; if (typeof m.key === 'string') got.key = m.key.slice(0, 300); if (m.serious) got.serious = true; return got;
}

/* ------------------------------------------------------------------ relays */
const sockets = new Map();   // url -> { ws, ready, wait }
function connect(url) {
  const s = sockets.get(url) ?? { wait: 1500 }; sockets.set(url, s); clearTimeout(s.timer);
  if (s.ws && s.ws.readyState < 2) return;
  let ws; try { ws = new WebSocket(url); } catch { return; } s.ws = ws; s.ready = false;
  const say = (...m) => ws.readyState === 1 && ws.send(JSON.stringify(m));
  const listen = () => { say('REQ', 'family', { kinds: [KIND], authors: [keys.pk], limit: HISTORY }); outbox.forEach(e => say('EVENT', e)); };
  s.say = say;
  ws.onopen = () => { s.ready = true; s.wait = 1500; listen(); status(); };
  ws.onmessage = async ({ data }) => {
    let m; try { m = JSON.parse(data); } catch { return; }
    if (m[0] === 'EVENT') { if (messages.has(m[2]?.id) && !messages.get(m[2].id).waiting) return; try { const got = await open(m[2]); if (got) receive(got); } catch { /* not ours */ } }
    else if (m[0] === 'OK' && m[2]) delivered(m[1]);
    else if (m[0] === 'AUTH') { const e = await sign(22242, [['relay', url], ['challenge', String(m[1])]], ''); say('AUTH', e); setTimeout(listen, 600); }
  };
  ws.onclose = () => { if (s.ws !== ws) return; s.ready = false; status(); s.timer = setTimeout(() => connect(url), s.wait); s.wait = Math.min(s.wait * 2, 60000); };
}
const wake = () => { if (keys && !document.hidden) RELAYS.forEach(u => { sockets.get(u).wait = 1500; connect(u); }); };
document.addEventListener('visibilitychange', wake); addEventListener('online', wake);

const save = () => { const all = sorted(), last = ['on', 'key', 'clear', 'names', 'edit-mom', 'edit-dad', 'notes-mom', 'notes-dad'].map(k => all.filter(m => m.type === 'set' && m[k] !== undefined).at(-1)), kept = [...all.filter(m => m.type === 'set' && last.includes(m)), ...all.filter(m => m.type !== 'set').slice(-HISTORY)]; store.set(cache, kept); store.set(cache + '-outbox', outbox); };
const sorted = () => [...messages.values()].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));

// The conversation clears itself every Sunday night at midnight, New York time (1 am in summer),
// or when someone presses Clear. Mrs. Claus's settings are kept.
const WEEK = 7 * 864e5, FIRST_CLEAR = Date.UTC(2026, 11, 21, 5);
const weekStart = () => FIRST_CLEAR + Math.floor((Date.now() - FIRST_CLEAR) / WEEK) * WEEK;
const cutoff = () => Math.max(weekStart(), setting('clear') ?? 0), old = m => m.type !== 'set' && m.at <= cutoff();
const stale = new Set(); let sweep;
function forget(ids) { // ask the relays to delete their copies too
  ids.forEach(i => stale.add(i)); clearTimeout(sweep);
  sweep = setTimeout(async () => { const all = [...stale]; if (!all.length) return; const e = await sign(5, [...all.map(i => ['e', i]), ['k', String(KIND)]], ''); sockets.forEach(s => s.say?.('EVENT', e)); stale.clear(); }, 1500);
}
function purge() { const gone = [...messages.values()].filter(old).map(m => m.id); if (!gone.length) return; gone.forEach(i => messages.delete(i)); outbox = outbox.filter(e => !gone.includes(e.id)); save(); forget(gone); draw(); }
setInterval(() => keys && purge(), 30e3);
function receive(m) { if (old(m)) { forget([m.id]); return; } const mine = messages.get(m.id); if (mine && !mine.waiting) return; messages.set(m.id, m); outbox = outbox.filter(e => e.id !== m.id); save(); if (m.type === 'set') settings(); draw(); if (m.clear) purge(); }
function delivered(id) { const m = messages.get(id); if (!m?.waiting) return; delete m.waiting; outbox = outbox.filter(e => e.id !== id); save(); draw(); }
async function send(text, extra = {}, from = me) {
  const at = Date.now(), iv = crypto.getRandomValues(new Uint8Array(12));
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, keys.aes, enc.encode(JSON.stringify({ from, text, at, ...extra }))));
  const all = new Uint8Array(12 + body.length); all.set(iv); all.set(body, 12);
  const e = await sign(KIND, [['d', hex(crypto.getRandomValues(new Uint8Array(16)))], ...(extra.type === 'set' ? [] : [['expiration', String((weekStart() + WEEK) / 1000)]])], b64(all));
  const mine = { id: e.id, from, text, at, ...extra, waiting: true }; if (extra.edit) { mine['edit-' + extra.edit.who] = extra.edit.page; delete mine.edit; } if (extra.notes) { mine['notes-' + extra.notes.who] = JSON.parse(JSON.stringify(extra.notes.list)); delete mine.notes; } messages.set(e.id, mine); if (extra.type === 'set') settings(); outbox.push(e); save(); draw(true); sockets.forEach(s => s.say?.('EVENT', e)); status();
}

/* -------------------------------------------------------------- Mrs. Claus */
// Her settings are shared by both pages, encrypted like any other message.
const talk = () => sorted().filter(m => !m.type && m.from !== 'helper'), lastHelp = () => sorted().filter(m => m.from === 'helper').at(-1);
const setting = k => sorted().filter(m => m.type === 'set' && m[k] !== undefined).at(-1)?.[k];
const helperOn = () => setting('on') ?? true, geminiKey = () => setting('key') || '';
window.familyGemini = { key: () => keys ? geminiKey() : '' };   // the Apps tablet uses the same key
// Edits to either page, and the chat names, travel the same private way
function settings() {
  const n = setting('names'); if (n?.mom && n?.dad) { Object.assign(NAMES, n); nameTags(); }
  let news = false; for (const w of ['mom', 'dad']) { const e = setting('edit-' + w); if (e && e.at > loadEdits(w).at) { storeEdits(e, w); news = true; } } if (news) dispatchEvent(new Event('family-edits')); dispatchEvent(new Event('family-notes'));
}
window.familyNotes = { ready: () => !!keys, get: w => setting('notes-' + w), share: (w, list) => send('', { type: 'set', notes: { who: w, list } }) };
window.familyEdits = { ready: () => !!keys, names: () => ({ mom: NAMES.mom, dad: NAMES.dad }), share: (w, page) => send('', { type: 'set', edit: { who: w, page } }), rename: (mom, dad) => send('', { type: 'set', names: { mom, dad } }) };
let thinking = false, timer;
async function stepIn(asked) {
  if (thinking || (!asked && !helperOn())) return;
  const now = Date.now(), last = lastHelp(), recent = talk().filter(m => now - m.at < 45 * 60e3), since = recent.filter(m => !last || m.at > last.at);
  const mood = readMood((asked ? recent : since).slice(-10)), again = !!last && now - last.at < 45 * 60e3;
  if (!asked && !((mood.tense || mood.danger) && (!again || since.length >= 5 || mood.danger))) return;
  thinking = true; draw(true);
  try { const m = await peaceMessage(geminiKey(), mood, again), newer = lastHelp(); if (asked || !newer || newer === last) { thinking = false; await send(m.text, m.serious ? { serious: true } : {}, 'helper'); } } finally { thinking = false; draw(); }
}

/* ----------------------------------------------------------------- drawing */
const day = t => { const d = new Date(t), n = new Date(), y = new Date(n); y.setDate(n.getDate() - 1); return d.toDateString() === n.toDateString() ? 'Today' : d.toDateString() === y.toDateString() ? 'Yesterday' : d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' }); };
const clock = t => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
function draw(jump) {
  const atEnd = jump || log.scrollHeight - log.scrollTop - log.clientHeight < 80, list = sorted().filter(m => m.type !== 'set'), out = [], help = list.filter(m => m.from === 'helper').at(-1); let last = '', who = '';
  out.push(el('li', 'about', helperOn() ? 'Mrs. Claus, an AI helper, may step in here if things get tense.' : 'Mrs. Claus is turned off.'));
  out.push(el('li', 'about', 'This conversation clears every Sunday night at midnight.'));
  for (const m of list) {
    const d = day(m.at); if (d !== last) { out.push(el('li', 'day', d)); last = d; who = ''; }
    if (m.type === 'break') { out.push(el('li', 'day', `${NAMES[m.from]} is taking a break and will be back around ${clock(m.at + 20 * 60e3)}.`)); who = ''; continue; }
    const li = el('li', `msg ${m.from} ${m.from === 'helper' ? '' : m.from === me ? 'mine' : 'theirs'}`); if (m.from !== who) li.append(el('b', '', NAMES[m.from])); who = m.from;
    li.append(el('p', '', m.text), el('small', '', m.waiting ? 'Sending…' : clock(m.at)));
    if (m === help && !m.serious && Date.now() - m.at < 60 * 60e3) { const row = el('div', 'calm'), a = el('button', '', 'Breathe for a minute'), b = el('button', '', 'Take a 20-minute break'); a.type = b.type = 'button'; a.addEventListener('click', breathe); b.addEventListener('click', () => send('', { type: 'break' })); row.append(a, b); li.append(row); }
    out.push(li);
  }
  if (thinking) out.push(el('li', 'day', 'Mrs. Claus is thinking…'));
  if (!list.length) out.push(el('li', 'empty', `No messages yet. Say Merry Christmas to ${NAMES[other]}.`));
  log.replaceChildren(...out); if (atEnd) log.scrollTop = log.scrollHeight;
  unread(); panel();
}
function panel() { $('helperOn').checked = helperOn(); const on = !!geminiKey(); if (!$('geminiState').dataset.busy) $('geminiState').textContent = on ? 'Gemini is connected, so she writes a fresh message each time.' : 'Gemini isn’t connected, so she uses her built-in messages.'; $('geminiForm').querySelector('.pair').hidden = on; $('geminiOff').hidden = !on; }
function unread() {
  if (!keys) return; const key = `${cache}-read-${me}`, newest = Math.max(0, ...[...messages.values()].map(m => m.at));
  if (dialog.open && !document.hidden) store.set(key, newest);
  const seen = store.get(key, 0), n = [...messages.values()].filter(m => m.from === other && m.type !== 'set' && m.at > seen).length;
  link.dataset.count = n || ''; link.setAttribute('aria-label', n ? `Chat, ${n} new` : 'Chat'); menuButton.classList.toggle('has-news', n > 0);
}
function status() { const up = [...sockets.values()].some(s => s.ready); $('chatStatus').textContent = up ? 'Connected' : navigator.onLine === false ? 'You’re offline. Messages will send when you’re back.' : 'Connecting…'; $('chatStatus').classList.toggle('up', up); }

/* ---------------------------------------------------------------- controls */
const grow = () => { field.style.height = 'auto'; field.style.height = Math.min(field.scrollHeight, 130) + 'px'; };
field.addEventListener('input', grow);
field.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('chatForm').requestSubmit(); } });
$('chatForm').addEventListener('submit', e => { e.preventDefault(); const text = field.value.trim(); if (!text) return; field.value = ''; grow(); send(text).then(() => { clearTimeout(timer); timer = setTimeout(stepIn, 2500); }); field.focus(); });

const show = on => { $('helperPanel').hidden = !on; log.hidden = on; $('chatForm').hidden = on; $('helperButton').setAttribute('aria-expanded', on); if (on) stopBreathing(); else log.scrollTop = log.scrollHeight; };
$('helperButton').addEventListener('click', () => show($('helperPanel').hidden)); $('helperBack').addEventListener('click', () => { show(false); field.focus(); });
$('helpNow').addEventListener('click', () => { show(false); stepIn(true); });
$('helperOn').addEventListener('change', e => send('', { type: 'set', on: e.target.checked }));
$('geminiForm').addEventListener('submit', async e => {
  e.preventDefault(); const box = $('geminiKey'), key = box.value.trim(), state = $('geminiState'); if (!key) return;
  const say = t => { state.dataset.busy = 1; state.textContent = t; }; say('Checking the key with Google…');
  const { text, error } = await checkKey(key);
  if (!text && error !== 429) return say([400, 401, 403].includes(error) ? 'Google didn’t accept that key. Check that you copied all of it.' : 'Couldn’t reach Gemini. Try again in a minute.');
  box.value = ''; delete state.dataset.busy; await send('', { type: 'set', key });
});
$('geminiOff').addEventListener('click', () => send('', { type: 'set', key: '' }));

// Clearing asks first, because it can't be undone
const askClear = on => { $('clearAsk').hidden = !on; $('clearChat').setAttribute('aria-expanded', on); };
$('clearChat').addEventListener('click', () => { askClear($('clearAsk').hidden); if (!$('clearAsk').hidden) $('clearNo').focus(); }); $('clearNo').addEventListener('click', () => { askClear(false); $('clearChat').focus(); });
$('clearYes').addEventListener('click', async () => { askClear(false); show(false); stopBreathing(); await send('', { type: 'set', clear: Date.now() }); purge(); field.focus(); });

// One minute of slow breathing: in for 4 seconds, out for 6
let breath;
function stopBreathing() { clearTimeout(breath); if ($('breathe').hidden) return; $('breathe').hidden = true; log.hidden = false; $('chatForm').hidden = false; log.scrollTop = log.scrollHeight; }
function breathe() {
  $('breathe').hidden = false; log.hidden = true; $('chatForm').hidden = true; const ball = $('breathe').firstElementChild; let n = 0;
  const step = () => { if (n === 12) { $('breatheText').textContent = 'Nicely done.'; breath = setTimeout(stopBreathing, 2500); return; } const inward = n++ % 2 === 0; ball.className = 'ornament ' + (inward ? 'in' : 'out'); $('breatheText').textContent = inward ? 'Breathe in' : 'Breathe out slowly'; breath = setTimeout(step, inward ? 4000 : 6000); };
  ball.className = 'ornament'; requestAnimationFrame(step);
}
$('breatheStop').addEventListener('click', stopBreathing);
$('keyForm').addEventListener('submit', e => { e.preventDefault(); const code = codeIn($('keyText').value.trim()); if (!code) { $('keyError').textContent = 'That doesn’t look like the family link. Copy the whole link and paste it again.'; return; } secret = code; store.set('family-key', code); unlock(); });
const clean = () => location.pathname + location.search;
function sync() { const on = location.hash === '#chat'; if (on && !dialog.open) { dialog.showModal(); draw(true); (keys ? field : $('keyText')).focus(); } else if (!on && dialog.open) dialog.close(); }
dialog.addEventListener('close', () => { if (keys) show(false); askClear(false); stopBreathing(); if (location.hash === '#chat') { history.replaceState(null, '', clean()); dispatchEvent(new Event('hashchange')); } });
dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
$('closeChat').addEventListener('click', () => dialog.close());
addEventListener('hashchange', () => { const code = location.hash.startsWith('#family=') && codeIn(location.hash); if (code) { store.set('family-key', code); location.replace(clean()); return; } sync(); });
document.addEventListener('visibilitychange', unread);

if (secret) await unlock(); else $('chatStatus').textContent = '';
sync();
