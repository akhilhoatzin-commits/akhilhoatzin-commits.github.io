// The Apps tablet: Spotify, weather, Gmail, and an assistant (Claude for Dada, Gemini for Mama).
// Spotify's own player and live weather run here. Gmail and Claude don't allow
// other sites to show them, so those open the real thing with your words filled in.
import { converse } from './helper.js?v=9';

const dad = document.documentElement.dataset.who === 'dad', AI = dad ? 'Claude' : 'Gemini';
const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage is off */ } };
const icon = p => `<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="#fff8e6" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const APPS = [
  ['music', 'Spotify', '#1f7a4d', '<path d="M18 34V13l17-4v21"/><ellipse cx="13.500" cy="34" rx="4.500" ry="3.800" fill="#fff8e6"/><ellipse cx="30.500" cy="30" rx="4.500" ry="3.800" fill="#fff8e6"/>'],
  ['ai', AI, dad ? '#b3552f' : '#3a62b8', '<path d="M8 12h32v20H23l-8 7v-7H8z"/><path d="M17 22h.1M24 22h.1M31 22h.1" stroke-width="4.5"/>'],
  ['weather', 'Weather', '#c98a1c', '<circle cx="19" cy="18" r="6"/><path d="M19 6v2M7 18h2M10.500 9.500l1.500 1.500M27.500 9.500L26 11"/><path d="M17 38h17a6 6 0 0 0 .5-12 8.500 8.500 0 0 0-16-1A6.600 6.600 0 0 0 17 38z" fill="#c98a1c"/>'],
  ['mail', 'Gmail', '#a62a2e', '<rect x="7" y="12" width="34" height="25" rx="3"/><path d="M8 14l16 13 16-13"/>'],
];
document.body.insertAdjacentHTML('beforeend', `
<dialog id="apps" aria-labelledby="appsTitle"><div class="chat-card tablet">
  <div class="tablet-top"><button id="appBack" class="plain" type="button" hidden>All apps</button><h2 id="appsTitle">Apps</h2><button id="closeApps" type="button" aria-label="Close apps">×</button></div>
  <div class="app home" data-app="home">${APPS.map(([id, name, c, p], i) => `<button type="button" class="bauble" data-open="${id}" style="--c:${c};--drop:${[2.2, 4.4, 4.4, 2.2][i]}rem"><i>${icon(p)}</i><span>${name}</span></button>`).join('')}</div>

  <section class="app" data-app="music" aria-label="Spotify" hidden>
    <div class="chips" id="playlists"></div>
    <div id="player"></div>
    <form id="musicForm" class="pair"><input id="musicText" type="text" autocomplete="off" placeholder="Search, or paste a Spotify link" aria-label="Search, or paste a Spotify link"><button type="submit">Go</button></form>
    <p class="fine">Log in to Spotify in this browser to hear whole songs. Otherwise it plays short previews. A search opens in Spotify; to play something here, copy its link and paste it above.</p>
  </section>

  <section class="app" data-app="ai" aria-label="${AI}" hidden>
    <ol id="aiLog" role="log" aria-label="Conversation" tabindex="0"></ol>
    <div class="chips" id="aiIdeas"></div>
    <form id="aiForm" class="pair"><textarea id="aiText" rows="1" maxlength="2000" placeholder="Ask ${AI} anything" aria-label="Ask ${AI} anything"></textarea><button type="submit">Ask</button></form>
    <p class="fine" id="aiNote"></p>
  </section>

  <section class="app" data-app="weather" aria-label="Weather" hidden>
    <form id="placeForm" class="pair"><input id="placeText" type="text" autocomplete="off" placeholder="Town or city" aria-label="Town or city"><button type="submit">Find</button></form>
    <div id="places" class="chips"></div>
    <div id="sky" aria-live="polite"></div>
    <div class="row"><button id="here" class="plain" type="button">Use my location</button><button id="units" class="plain" type="button"></button></div>
    <p class="fine">Weather data by <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo.com</a></p>
  </section>

  <section class="app" data-app="mail" aria-label="Gmail" hidden>
    <a class="gold wide" href="https://mail.google.com/mail/" target="_blank" rel="noopener">Open my inbox</a>
    <form id="mailSearch" class="pair"><input type="search" autocomplete="off" placeholder="Search my mail" aria-label="Search my mail"><button type="submit">Search</button></form>
    <form id="mailForm"><h3>Write an email</h3><input name="to" type="email" multiple autocomplete="email" placeholder="To" aria-label="To"><input name="su" type="text" placeholder="Subject" aria-label="Subject"><textarea name="body" rows="5" placeholder="Message" aria-label="Message"></textarea>
      <button class="gold" type="submit">Continue in Gmail</button><a id="mailto" class="plain" href="mailto:">Use my phone’s mail app instead</a></form>
    <p class="fine">Gmail opens in a new tab with your email filled in, and you press Send there. This site never sees your inbox or password.</p>
  </section>
</div></dialog>`);
const $ = id => document.getElementById(id), dialog = $('apps'), go = url => window.open(url, '_blank', 'noopener');
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };

/* -------------------------------------------------------------- navigation */
const started = new Set(), START = { music: startMusic, ai: startAi, weather: startWeather };
function open(id) {
  dialog.querySelectorAll('.app').forEach(a => a.hidden = a.dataset.app !== id); $('appBack').hidden = id === 'home';
  $('appsTitle').textContent = id === 'home' ? 'Apps' : APPS.find(a => a[0] === id)[1];
  if (START[id] && !started.has(id)) { started.add(id); START[id](); } if (id === 'ai') aiNote();
}
dialog.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => { open(b.dataset.open); $('appBack').focus(); }));
$('appBack').addEventListener('click', () => { open('home'); dialog.querySelector('.bauble').focus(); });
const sync = () => { const [, id] = /^#apps(?:-(\w+))?$/.exec(location.hash) ?? [], on = /^#apps(-|$)/.test(location.hash); if (on && !dialog.open) { open(APPS.some(a => a[0] === id) ? id : 'home'); dialog.showModal(); } else if (!on && dialog.open) dialog.close(); };
dialog.addEventListener('close', () => { if (location.hash.startsWith('#apps')) { history.replaceState(null, '', location.pathname + location.search); dispatchEvent(new Event('hashchange')); } });
dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); }); $('closeApps').addEventListener('click', () => dialog.close()); addEventListener('hashchange', sync);

/* ----------------------------------------------------------------- Spotify */
const LISTS = [['Christmas Hits', 'playlist/37i9dQZF1DX0Yxoavh5qJV'], ['Christmas Classics', 'playlist/37i9dQZF1DX6R7QUWePReA'], ['Peaceful Piano', 'playlist/37i9dQZF1DX4sWSpwq3LiO'], ['Top Hits', 'playlist/37i9dQZF1DXcBWIGoYBM5M']];
function play(path) {
  const f = el('iframe'); f.src = `https://open.spotify.com/embed/${path}`; f.title = 'Spotify player'; f.allow = 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture'; $('player').replaceChildren(f); put('apps-music', path);
  $('playlists').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.path === path));
}
function startMusic() {
  for (const [name, path] of LISTS) { const b = el('button', '', name); b.type = 'button'; b.dataset.path = path; b.addEventListener('click', () => play(path)); $('playlists').append(b); }
  const saved = get('apps-music', ''), m = new Date().getMonth(); play(/^(track|album|playlist|artist|episode|show)\/\w+$/.test(saved) ? saved : LISTS[m === 11 ? 0 : 2][1]);
}
$('musicForm').addEventListener('submit', e => { e.preventDefault(); const t = $('musicText').value.trim(), m = /(?:open\.spotify\.com\/(?:intl-[a-z-]+\/)?|spotify:)(track|album|playlist|artist|episode|show)[/:](\w+)/.exec(t); if (!t) return; if (m) { play(`${m[1]}/${m[2]}`); $('musicText').value = ''; } else go('https://open.spotify.com/search/' + encodeURIComponent(t)); });

/* -------------------------------------------------------- Claude or Gemini */
const IDEAS = dad ? ['Plan an easy Christmas dinner', 'Explain something I’m curious about', 'Help me fix something at home'] : ['Give me a cookie recipe', 'Plan a relaxing evening', 'Suggest a family movie'];
const talk = []; let busy = false;
const key = () => (!dad && window.familyGemini?.key()) || '';
function aiNote() { $('aiNote').textContent = dad ? 'Your question opens in Claude in a new tab, where you press Send. If the box there is empty, just paste: your question is already copied. You need a Claude account, and a free one works.' : key() ? 'On Gemini’s free plan, Google may read what you write here, so leave out private details. This conversation isn’t saved.' : 'Your question is copied and Gemini opens in a new tab, so you can paste it there. To chat with Gemini right here, connect a key under Chat, then Mrs. Claus.'; }
function drawAi() {
  const rows = talk.map(m => el('li', m.role === 'user' ? 'me' : 'them', m.text)); if (busy) rows.push(el('li', 'them', 'Thinking…'));
  if (!rows.length) rows.push(el('li', 'empty', dad ? 'What would you like to ask Claude?' : 'What would you like to ask Gemini?')); $('aiLog').replaceChildren(...rows); $('aiLog').scrollTop = 1e6; $('aiIdeas').hidden = talk.length > 0;
}
function startAi() { for (const t of IDEAS) { const b = el('button', '', t); b.type = 'button'; b.addEventListener('click', () => { $('aiText').value = t; $('aiText').focus(); }); $('aiIdeas').append(b); } drawAi(); }
$('aiText').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('aiForm').requestSubmit(); } });
$('aiForm').addEventListener('submit', async e => {
  e.preventDefault(); const t = $('aiText').value.trim(); if (!t || busy) return;
  if (dad) { navigator.clipboard?.writeText(t).catch(() => {}); go('https://claude.ai/new?q=' + encodeURIComponent(t)); return; }
  if (!key()) { navigator.clipboard?.writeText(t).catch(() => {}); go('https://gemini.google.com/app'); return; }
  talk.push({ role: 'user', text: t }); $('aiText').value = ''; busy = true; drawAi();
  const { text, error } = await converse(key(), talk.filter(m => !m.failed).slice(-20)); busy = false;
  talk.push(text ? { role: 'model', text } : { role: 'model', failed: true, text: error === 429 ? 'Gemini’s free limit is used up for now. Try again later.' : 'Gemini didn’t answer. Try again in a minute.' }); drawAi();
});

/* ----------------------------------------------------------------- weather */
const W = { sun: ['<circle cx="24" cy="24" r="9" fill="#ffd05a" stroke="#ffd05a"/><path stroke="#ffd05a" d="M24 5v5M24 38v5M5 24h5M38 24h5M10.600 10.600l3.500 3.500M33.900 33.900l3.500 3.500M10.600 37.400l3.500-3.500M33.900 14.100l3.500-3.500"/>'], moon: ['<path d="M33 29A14 14 0 0 1 19 10a15 15 0 1 0 14 19z" fill="#f4e7b8" stroke="#f4e7b8"/>'] };
const CLOUD = '<path d="M14 32h21a7 7 0 0 0 .6-14 10 10 0 0 0-19-1.500A8 8 0 0 0 14 32z" fill="#dfe8fa" stroke="#dfe8fa"/>';
function look(code, day = 1) {
  const s = day ? W.sun[0] : W.moon[0], small = `<g transform="translate(16 -2) scale(.62)">${s}</g>`;
  if (code === 0) return [day ? 'Sunny' : 'Clear', s]; if (code <= 2) return ['Partly cloudy', small + CLOUD]; if (code === 3) return ['Cloudy', CLOUD]; if (code <= 48) return ['Foggy', CLOUD + '<path stroke="#dfe8fa" d="M10 38h28M15 43h18"/>'];
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return ['Snow', CLOUD + '<path stroke="#fff" stroke-width="4.5" d="M16 38h.1M24 38h.1M32 38h.1M20 44h.1M28 44h.1"/>'];
  if (code >= 95) return ['Thunderstorms', CLOUD + '<path d="M25 30l-5 8h6l-3 7" stroke="#ffd05a"/>'];
  return [code <= 57 ? 'Drizzle' : code === 66 || code === 67 ? 'Freezing rain' : 'Rain', CLOUD + '<path stroke="#7fc0ff" d="M17 37l-2 6M25 37l-2 6M33 37l-2 6"/>'];
}
const pic = (code, day) => { const s = document.createElement('template'); s.innerHTML = icon(look(code, day)[1]); return s.content.firstChild; };
let place = get('apps-place', { name: 'New York', latitude: 40.7128, longitude: -74.006 }), metric = get('apps-metric', false);
const unitLabel = () => $('units').textContent = metric ? 'Show °F' : 'Show °C';
async function forecast() {
  unitLabel(); const box = $('sky'), at = place; if (!box.children.length) box.replaceChildren(el('p', '', 'Checking the sky…'));
  try {
    const q = new URLSearchParams({ latitude: place.latitude, longitude: place.longitude, current: 'temperature_2m,apparent_temperature,weather_code,is_day,wind_speed_10m', hourly: 'temperature_2m,weather_code,is_day', daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max', timezone: 'auto', forecast_days: 7, forecast_hours: 12, temperature_unit: metric ? 'celsius' : 'fahrenheit', wind_speed_unit: metric ? 'kmh' : 'mph' });
    const r = await fetch('https://api.open-meteo.com/v1/forecast?' + q); if (!r.ok) throw 0; const w = await r.json(), c = w.current, d = w.daily, deg = n => Math.round(n) + '°'; if (at !== place) return;
    const top = el('div', 'now'), words = el('div'); words.append(el('h3', '', place.name), el('b', '', deg(c.temperature_2m)), el('p', '', `${look(c.weather_code, c.is_day)[0]}. Feels like ${deg(c.apparent_temperature)}, wind ${Math.round(c.wind_speed_10m)} ${metric ? 'km/h' : 'mph'}.`)); top.append(words, pic(c.weather_code, c.is_day));
    const hours = el('ol', 'hours'); hours.tabIndex = 0; hours.setAttribute('aria-label', 'Next 12 hours'); w.hourly.time.forEach((t, i) => { const li = el('li'), h = +t.slice(11, 13); li.append(el('span', '', i ? `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}` : 'Now'), pic(w.hourly.weather_code[i], w.hourly.is_day[i]), el('b', '', deg(w.hourly.temperature_2m[i]))); hours.append(li); });
    const days = el('ol', 'days'); d.time.forEach((t, i) => { const li = el('li'); li.append(el('span', '', i ? new Date(t + 'T12:00').toLocaleDateString([], { weekday: 'long' }) : 'Today'), pic(d.weather_code[i], 1), el('span', 'wet', d.precipitation_probability_max[i] >= 20 ? d.precipitation_probability_max[i] + '%' : ''), el('b', '', deg(d.temperature_2m_max[i])), el('span', 'low', deg(d.temperature_2m_min[i]))); li.setAttribute('aria-label', `${li.firstChild.textContent}: ${look(d.weather_code[i])[0]}, high ${deg(d.temperature_2m_max[i])}, low ${deg(d.temperature_2m_min[i])}, ${d.precipitation_probability_max[i]}% chance of rain or snow`); days.append(li); });
    box.replaceChildren(top, hours, days);
  } catch { box.replaceChildren(el('p', '', 'Couldn’t get the weather. Check your connection and press Find to try again.')); }
}
function startWeather() { forecast(); setInterval(() => dialog.open && forecast(), 15 * 60e3); }
const choose = p => { place = p; put('apps-place', p); $('places').replaceChildren(); $('placeText').value = ''; forecast(); };
$('placeForm').addEventListener('submit', async e => {
  e.preventDefault(); const t = $('placeText').value.trim(); if (!t) return forecast(); const say = s => $('places').replaceChildren(el('p', '', s));
  try { const r = await (await fetch('https://geocoding-api.open-meteo.com/v1/search?' + new URLSearchParams({ name: t.split(',')[0], count: 6, language: 'en' }))).json(); if (!r.results?.length) return say(`No place called “${t}” was found. Check the spelling.`);
    $('places').replaceChildren(...r.results.map(p => { const b = el('button', '', [p.name, p.admin1, p.country_code].filter(Boolean).join(', ')); b.type = 'button'; b.addEventListener('click', () => choose({ name: p.name, latitude: p.latitude, longitude: p.longitude })); return b; }));
  } catch { say('Couldn’t search right now. Try again in a minute.'); }
});
$('here').addEventListener('click', () => { const say = s => $('places').replaceChildren(el('p', '', s)); say('Finding you…'); navigator.geolocation?.getCurrentPosition(p => choose({ name: 'Your location', latitude: +p.coords.latitude.toFixed(2), longitude: +p.coords.longitude.toFixed(2) }), () => say('Location is turned off for this site. Type your town instead.'), { timeout: 10000 }); });
$('units').addEventListener('click', () => { metric = !metric; put('apps-metric', metric); forecast(); });

/* ------------------------------------------------------------------- Gmail */
$('mailSearch').addEventListener('submit', e => { e.preventDefault(); const t = e.target.elements[0].value.trim(); if (t) go('https://mail.google.com/mail/#search/' + encodeURIComponent(t)); });
const letter = () => Object.fromEntries(['to', 'su', 'body'].map(k => [k, $('mailForm').elements[k].value.trim()]));
$('mailForm').addEventListener('submit', e => { e.preventDefault(); const m = letter(), q = ['to', 'su', 'body'].filter(k => m[k]).map(k => `${k}=${encodeURIComponent(m[k])}`).join('&'); go('https://mail.google.com/mail/?view=cm&fs=1&' + q); });
$('mailForm').addEventListener('input', () => { const m = letter(); $('mailto').href = `mailto:${encodeURIComponent(m.to).replace(/%40/g, '@').replace(/%2C/g, ',')}?subject=${encodeURIComponent(m.su)}&body=${encodeURIComponent(m.body)}`; });

sync();
