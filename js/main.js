// =====================================================================
//  Apex Udvar — nyitómenü: vendégnév + szín, majd 2D vagy 3D udvar.
// =====================================================================
import { createApi } from './net.js';
import { toast, chime } from './ui.js';

const $ = s => document.querySelector(s);
const COLORS = ['#3a9d5d', '#2b6cb0', '#c05621', '#6b46c1', '#c53030', '#b7791f', '#0f9d9a', '#d53f8c', '#4a5568', '#e9ece2'];
const KEY = 'udvar-guest';

function loadGuest() {
  let g = {};
  try { g = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { }
  if (!g.id) g.id = 'g-' + (crypto.randomUUID?.() || Math.random().toString(36).slice(2) + Date.now().toString(36));
  if (!COLORS.includes(g.color)) g.color = COLORS[Math.floor(Math.random() * COLORS.length)];
  return g;
}
const guest = loadGuest();
const saveGuest = () => localStorage.setItem(KEY, JSON.stringify(guest));

// színválasztó
const colorsEl = $('#colors');
colorsEl.innerHTML = COLORS.map(c => `<button type="button" role="radio" aria-label="${c}" data-c="${c}" style="--c:${c}"></button>`).join('');
const paintColors = () => colorsEl.querySelectorAll('button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.c === guest.color)));
colorsEl.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; guest.color = b.dataset.c; paintColors(); chime([880], .05); });
paintColors();
$('#name').value = guest.name || '';

const apiP = createApi().catch(e => { console.error(e); return null; });
apiP.then(api => { $('#netInfo').textContent = !api ? '⚠️ Nem érem el a szervert — most csak egyedül játszhatsz.' : api.mode === 'demo' ? '(Helyi mód: csak az ebben a böngészőben nyitott fülek látják egymást.)' : ''; });

let mode = '3d', busy = false;
$('#form').addEventListener('click', e => { const b = e.target.closest('[data-mode]'); if (b) mode = b.dataset.mode; });
$('#form').addEventListener('submit', async e => {
  e.preventDefault();
  const name = $('#name').value.replace(/\s+/g, ' ').trim().slice(0, 16);
  if (!name) { $('#name').focus(); return; }
  guest.name = name; saveGuest();
  start(mode);
});

function showMenu() { busy = false; $('#menu').hidden = false; }

async function start(m) {
  if (busy) return; busy = true;
  const api = (await apiP) || offlineApi();
  const me = { id: guest.id, username: guest.name, color: guest.color, rank: 1 };
  const opts = { api, me, toast, chime, unlock: () => { }, onClose: showMenu };
  $('#menu').hidden = true;
  (m === '2d' ? start2d : start3d)(opts);
}
async function start3d(opts) {
  try {
    const { openLobby3D } = await import('./lobby3d.js');
    openLobby3D({ ...opts, onSwitch: () => start2d(opts) });
  } catch (err) {
    console.error(err);
    toast('A 3D udvar most nem tölthető be (internet kell hozzá).', 4000, 'err');
    showMenu();
  }
}
async function start2d(opts) {
  try {
    const { openLobby } = await import('./lobby.js');
    openLobby({ ...opts, onSwitch: () => start3d(opts) });
  } catch (err) {
    console.error(err);
    toast('A játék most nem tölthető be. Frissítsd az oldalt.', 4000, 'err');
    showMenu();
  }
}

// szerver nélkül is el lehessen indulni (egyedül)
function offlineApi() { return { mode: 'live', lobby: () => ({ state() { }, event() { }, leave() { } }) }; }

// közvetlen indítás: game.richardatkari.hu/#3d vagy #2d (ha már van elmentett név)
const h = location.hash.slice(1).toLowerCase();
if ((h === '3d' || h === '2d') && guest.name) start(h);
else $('#name').focus();
