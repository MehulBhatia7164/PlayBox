'use strict';
function showFatal(m) {
  let d = document.getElementById('fatal');
  if (!d) { d = document.createElement('div'); d.id = 'fatal'; d.style.cssText = 'position:fixed;left:10px;right:10px;bottom:100px;z-index:999;background:#b00020;color:#fff;padding:10px 14px;border-radius:8px;font:13px monospace;user-select:text;white-space:pre-wrap'; document.body.appendChild(d); }
  d.textContent += m + '\n';
}
window.addEventListener('error', (e) => showFatal(e.message + ' (line ' + e.lineno + ')'));
window.addEventListener('unhandledrejection', (e) => showFatal(String((e.reason && e.reason.stack) || e.reason)));
if (!window.playbox) showFatal('window.playbox is missing: preload.js did not load');
const api = window.playbox;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ================= icons ================= */
const ICONS = {
  play: 'M8 5v14l11-7z',
  pause: 'M6 19h4V5H6v14zm8-14v14h4V5h-4z',
  prev: 'M6 6h2v12H6zm3.5 6l8.5 6V6z',
  next: 'M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z',
  shuffle: 'M10.59 9.17L5.41 4 4 5.41l5.17 5.17 1.42-1.41zM14.5 4l2.04 2.04L4 18.59 5.41 20 17.96 7.46 20 9.5V4h-5.5zm.33 9.41l-1.41 1.41 3.13 3.13L14.5 20H20v-5.5l-2.04 2.04-3.13-3.13z',
  repeat: 'M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z',
  repeat1: 'M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4zm-4-2V9h-1l-2 1v1h1.5v4H13z',
  heart: 'M16.5 3c-1.74 0-3.41.81-4.5 2.09C10.91 3.81 9.24 3 7.5 3 4.42 3 2 5.42 2 8.5c0 3.78 3.4 6.86 8.55 11.54L12 21.35l1.45-1.32C18.6 15.36 22 12.28 22 8.5 22 5.42 19.58 3 16.5 3zm-4.4 15.55l-.1.1-.1-.1C7.14 14.24 4 11.39 4 8.5 4 6.5 5.5 5 7.5 5c1.54 0 3.04.99 3.57 2.36h1.87C13.46 5.99 14.96 5 16.5 5c2 0 3.5 1.5 3.5 3.5 0 2.89-3.14 5.74-7.9 10.05z',
  heartFill: 'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z',
  search: 'M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
  plus: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z',
  more: 'M6 10c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm12 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm-6 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z',
  download: 'M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z',
  upload: 'M9 16h6v-6h4l-7-7-7 7h4zm-4 2h14v2H5z',
  volume: 'M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z',
  mute: 'M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51A8.796 8.796 0 0 0 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06a8.99 8.99 0 0 0 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z',
  queue: 'M15 6H3v2h12V6zm0 4H3v2h12v-2zM3 16h8v-2H3v2zM17 6v8.18c-.31-.11-.65-.18-1-.18-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3V8h3V6h-5z',
  home: 'M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z',
  back: 'M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z',
  forward: 'M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z',
  music: 'M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z',
  folder: 'M10 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z',
  close: 'M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
  trash: 'M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z',
  edit: 'M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a.996.996 0 0 0 0-1.41l-2.34-2.34a.996.996 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z',
  list: 'M3 13h2v-2H3v2zm0 4h2v-2H3v2zm0-8h2V7H3v2zm4 4h14v-2H7v2zm0 4h14v-2H7v2zM7 7v2h14V7H7z',
  expand: 'M21 11V3h-8l3.29 3.29-10 10L3 13v8h8l-3.29-3.29 10-10z',
  check: 'M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z',
  min: 'M4 11h16v2H4z',
  max: 'M5 5h14v14H5V5zm2 2v10h10V7H7z'
};
ICONS.repeat = '<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11V9a3 3 0 0 1 3-3h12"/><path d="M16 3l3 3-3 3"/><path d="M20 13v2a3 3 0 0 1-3 3H5"/><path d="M8 21l-3-3 3-3"/></g>';
ICONS.repeat1 = ICONS.repeat.replace('</g>', '<path stroke-width="1.8" d="M10.6 10.6l1.6-1v5.2"/></g>');
function ic(name, size = 24) {
  const px = typeof size === 'number' ? size + 'px' : size;
  const d = ICONS[name] || '';
  return `<svg viewBox="0 0 24 24" width="${px}" height="${px}">${d.startsWith('<') ? d : `<path d="${d}"/>`}</svg>`;
}

/* ================= helpers ================= */
function fmtTime(s) {
  s = Math.max(0, Math.floor(s || 0));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}` : `${m}:${String(ss).padStart(2, '0')}`;
}
function fmtEta(sec) {
  sec = Math.max(1, Math.ceil(sec));
  return sec < 60 ? sec + 's' : Math.floor(sec / 60) + 'm ' + (sec % 60) + 's';
}
function totalLabel(songs) {
  const s = songs.reduce((a, b) => a + (b.duration || 0), 0);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h ? `${h} hr ${m} min` : `${m} min ${Math.floor(s % 60)} sec`;
}
const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\u00c0-\uffff]+/g, ' ').trim();
const tokens = (s) => new Set(norm(s).split(' ').filter(Boolean));
function hueOf(s) { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; }
function fileUrl(p) {
  p = String(p).replace(/\\/g, '/');
  if (!p.startsWith('/')) p = '/' + p;
  return 'file://' + encodeURI(p).replace(/#/g, '%23').replace(/\?/g, '%3F');
}
const artistList = (a) => String(a || '').split(/\s*[,;]\s*/).filter(Boolean);

/* ================= state ================= */
const S = {
  lib: null, local: {}, coversDir: '', dataDir: '',
  view: { type: 'home' }, hist: [], hi: -1,
  libFilter: 'playlists', libSearch: '', libSortMode: 'recents', vsort: {},
  plSearch: '', plSearchOpen: false, shown: [],
  queue: [], order: [], pos: -1, seeking: false,
  playCtx: null, task: null, fileIndex: [], likedKeys: new Set(), dragIdx: null, dragSong: null, sel: null
};
const audio = new Audio();
audio.preload = 'auto';

const defaultLib = () => ({
  v: 1,
  settings: { theme: 'dark', sidebarW: 300, volume: 0.8, shuffle: false, repeat: 'off', rightPanel: true, wide: false, autoArt: true },
  files: {},
  playlists: [{ id: 'liked', name: 'Liked Songs', icon: null, created: Date.now(), opened: Date.now(), sort: 'custom', songs: [], special: true }]
});

let saveT = null;
function save() { clearTimeout(saveT); saveT = setTimeout(() => api.saveLib(S.lib), 350); }
window.addEventListener('beforeunload', () => { try { api.saveLibSync(S.lib); } catch {} });

/* ================= data helpers ================= */
const getPl = (id) => S.lib.playlists.find((p) => p.id === id);
const curPl = () => (S.view.type === 'playlist' ? getPl(S.view.id) : null);
const plArt = (pl) => { if (pl.icon) return pl.icon; const s = pl.songs.find((x) => x.cover); return s ? s.cover : null; };
const musicFolder = () => (S.local.musicFolder || '').replace(/[\\/]+$/, '');
function coverUrl(c) {
  if (!c) return null;
  if (/^https?:/.test(c)) return c;
  return fileUrl(S.coversDir + '/' + c);
}
function coverHTML(c, cls = '') {
  const u = coverUrl(c);
  return u ? `<div class="cover ${cls}"><img src="${esc(u)}" loading="lazy" alt=""></div>` : `<div class="cover ${cls} ph">${ic('music', '45%')}</div>`;
}
function songFile(s) {
  if (!s || !s.path) return null;
  if (s.rel) { const mf = musicFolder(); return mf ? mf + '/' + s.path : null; }
  return s.path;
}
function toStored(abs) {
  const a = abs.replace(/\\/g, '/'), mf = musicFolder().replace(/\\/g, '/');
  if (mf && a.toLowerCase().startsWith(mf.toLowerCase() + '/')) return { path: a.slice(mf.length + 1), rel: true };
  return { path: abs, rel: false };
}
function songFromFile(rel) {
  const f = S.lib.files[rel];
  return { id: 'f:' + rel, title: f.title, artist: f.artist, album: f.album, duration: f.duration, cover: f.cover, path: rel, rel: true, added: f.mtime || 0 };
}
function newSong(meta, path, rel) {
  return { id: uid(), title: meta.title || 'Unknown', artist: meta.artist || '', album: meta.album || '', duration: meta.duration || 0, cover: meta.cover || null, path: path || null, rel: !!rel, added: Date.now() };
}
const likeKey = (s) => (s.path ? 'p:' + s.path : 't:' + norm(s.title + ' ' + s.artist));
function refreshLiked() { S.likedKeys = new Set(getPl('liked').songs.map(likeKey)); }
const isLiked = (s) => S.likedKeys.has(likeKey(s));

function buildIndex() {
  S.fileIndex = Object.entries(S.lib.files).map(([rel, f]) => ({ rel, f, tk: tokens(f.title + ' ' + f.artist + ' ' + rel.split('/').pop().replace(/\.[^.]+$/, '')) }));
}
function findFile(title, artist) {
  const tt = [...tokens(title)];
  if (!tt.length) return null;
  const at = [...tokens(artist || '')];
  let best = null, bs = 0;
  for (const e of S.fileIndex) {
    let th = 0;
    for (const t of tt) if (e.tk.has(t)) th++;
    const tf = th / tt.length;
    if (tf < 0.8) continue;
    let af = 1;
    if (at.length) { let ah = 0; for (const t of at) if (e.tk.has(t)) ah++; af = ah / at.length; }
    const sc = tf * 0.75 + af * 0.25 - Math.max(0, e.tk.size - tt.length - at.length) * 0.005;
    if (sc > bs) { bs = sc; best = e; }
  }
  return bs >= 0.7 ? best : null;
}
function relinkMissing() {
  let n = 0;
  for (const pl of S.lib.playlists) for (const s of pl.songs) {
    if (!s.path) {
      const hit = findFile(s.title, s.artist);
      if (hit) { s.path = hit.rel; s.rel = true; if (!s.duration) s.duration = hit.f.duration; if (!s.cover) s.cover = hit.f.cover; n++; }
    }
  }
  return n;
}

/* ================= toast / menu / modal ================= */
let toastT;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 3200);
}
function showMenu(x, y, items) {
  const m = $('#menu');
  m._items = items;
  m.innerHTML = items.map((it, i) => it.sep ? '<div class="msep"></div>' : `<button class="mi${it.danger ? ' danger' : ''}" data-i="${i}">${it.icon ? ic(it.icon, 16) : ''}<span>${esc(it.label)}</span></button>`).join('');
  m.classList.add('open');
  const w = m.offsetWidth, h = m.offsetHeight;
  m.style.left = Math.max(4, Math.min(x, innerWidth - w - 8)) + 'px';
  m.style.top = Math.max(4, Math.min(y, innerHeight - h - 8)) + 'px';
}
const hideMenu = () => $('#menu').classList.remove('open');
document.addEventListener('click', (e) => {
  const mi = e.target.closest('#menu .mi');
  if (mi) { const it = $('#menu')._items[+mi.dataset.i]; hideMenu(); if (it && it.act) it.act(); return; }
  if (!e.target.closest('#menu')) hideMenu();
}, true);
function menuAt(el, items) { const r = el.getBoundingClientRect(); showMenu(r.left, r.bottom + 4, items); }

function openModal(html, mount) {
  const m = $('#modal');
  m.innerHTML = `<div class="backdrop"></div>${html}`;
  m.classList.add('open');
  $('.backdrop', m).onclick = closeModal;
  $$('[data-close]', m).forEach((b) => (b.onclick = closeModal));
  if (mount) mount(m);
}
function closeModal() { const m = $('#modal'); m.classList.remove('open'); m.innerHTML = ''; }

/* ================= progress task ================= */
const busy = () => S.task && !S.task.finished;
function startTask(title, total = 0) {
  const t = { id: 't' + uid(), title, total, done: 0, start: performance.now(), cancel: false, finished: false };
  S.task = t;
  $('#task').classList.remove('hidden');
  $('#taskCancel').classList.remove('hidden');
  $('#taskClose').classList.add('hidden');
  $('#taskTitle').textContent = title;
  updateTask(t, 0, '');
  return t;
}
function updateTask(t, done, label, total) {
  if (S.task !== t) return;
  t.done = done;
  if (total !== undefined) t.total = total;
  const pct = t.total ? Math.min(100, (done / t.total) * 100) : 0;
  $('#taskBar').style.width = pct + '%';
  $('#taskBar').parentElement.classList.toggle('indet', !t.total);
  let eta = '';
  if (t.total && done > 0) eta = `about ${fmtEta(((performance.now() - t.start) / 1000 / done) * (t.total - done))} left`;
  $('#taskCount').textContent = t.total ? `${done} of ${t.total}` : 'Working…';
  $('#taskEta').textContent = eta;
  if (label !== undefined) $('#taskLabel').textContent = label;
}
function endTask(t, msg) {
  t.finished = true;
  if (S.task !== t) return;
  $('#taskBar').style.width = '100%';
  $('#taskBar').parentElement.classList.remove('indet');
  $('#taskTitle').textContent = msg;
  $('#taskCount').textContent = 'Done';
  $('#taskEta').textContent = '';
  $('#taskLabel').textContent = '';
  $('#taskCancel').classList.add('hidden');
  $('#taskClose').classList.remove('hidden');
  setTimeout(() => { if (S.task === t) { $('#task').classList.add('hidden'); S.task = null; } }, 3500);
}
$('#taskCancel').onclick = () => { if (S.task && !S.task.finished) { S.task.cancel = true; api.cancelTask(S.task.id); } };
$('#taskClose').onclick = () => { $('#task').classList.add('hidden'); S.task = null; };
api.onProgress((p) => { const t = S.task; if (t && t.id === p.taskId) updateTask(t, p.done, p.label, p.total); });

/* ================= navigation ================= */
function nav(v, replace) {
  if (!replace) { S.hist = S.hist.slice(0, S.hi + 1); S.hist.push(v); S.hi = S.hist.length - 1; }
  else if (S.hi >= 0) S.hist[S.hi] = v;
  setView(v);
}
function setView(v) {
  S.view = v; S.plSearch = ''; S.plSearchOpen = false;
  if (v.type === 'playlist') { const pl = getPl(v.id); if (pl) { pl.opened = Date.now(); save(); } }
  if (v.type !== 'search') $('#gsearch').value = '';
  renderMain(); renderSidebar(); updateNavBtns();
  $('#main').scrollTop = 0;
}
function updateNavBtns() {
  $('#btnBack').style.opacity = S.hi > 0 ? 1 : 0.35;
  $('#btnFwd').style.opacity = S.hi < S.hist.length - 1 ? 1 : 0.35;
}
function goBack() { if (S.hi > 0) { S.hi--; setView(S.hist[S.hi]); } }
function goFwd() { if (S.hi < S.hist.length - 1) { S.hi++; setView(S.hist[S.hi]); } }

/* ================= views ================= */
const viewKey = () => S.view.type + ':' + (S.view.id || S.view.name || S.view.q || '');
const SORTS = [['custom', 'Custom order'], ['title', 'Title'], ['artist', 'Artist'], ['album', 'Album'], ['added', 'Date added'], ['duration', 'Duration']];
function viewData() {
  const v = S.view, files = S.lib.files;
  if (v.type === 'playlist') {
    const pl = getPl(v.id);
    if (!pl) return null;
    return { kind: 'playlist', pl, name: pl.name, kicker: 'Playlist', art: plArt(pl), songs: pl.songs, sortKey: pl.sort || 'custom' };
  }
  const sk = S.vsort[viewKey()] || 'title';
  const rels = Object.keys(files);
  if (v.type === 'library') return { kind: 'virtual', name: 'All songs', kicker: 'Library', art: null, songs: rels.map(songFromFile), sortKey: sk };
  if (v.type === 'album') {
    const songs = rels.filter((r) => files[r].album === v.name).map(songFromFile);
    return { kind: 'virtual', name: v.name, kicker: 'Album', art: (songs.find((s) => s.cover) || {}).cover || null, songs, sortKey: sk };
  }
  if (v.type === 'artist') {
    const songs = rels.filter((r) => artistList(files[r].artist).includes(v.name)).map(songFromFile);
    return { kind: 'virtual', name: v.name, kicker: 'Artist', art: (songs.find((s) => s.cover) || {}).cover || null, songs, sortKey: sk };
  }
  if (v.type === 'search') {
    const toks = norm(v.q).split(' ').filter(Boolean);
    const songs = rels.map(songFromFile).filter((s) => { const h = norm(s.title + ' ' + s.artist + ' ' + s.album); return toks.every((t) => h.includes(t)); }).slice(0, 400);
    return { kind: 'search', name: `Results for “${v.q}”`, kicker: 'Search', art: null, songs, sortKey: sk };
  }
  return null;
}
function sortSongs(arr, key) {
  const c = (a, b) => String(a || '').localeCompare(String(b || ''), undefined, { sensitivity: 'base', numeric: true });
  const fn = {
    title: (a, b) => c(a.title, b.title), artist: (a, b) => c(a.artist, b.artist) || c(a.title, b.title),
    album: (a, b) => c(a.album, b.album) || c(a.title, b.title), added: (a, b) => (b.added || 0) - (a.added || 0),
    duration: (a, b) => (a.duration || 0) - (b.duration || 0)
  }[key];
  return fn ? arr.sort(fn) : arr;
}
function displayed() {
  const d = viewData();
  if (!d) return [];
  let arr = d.songs.slice();
  if (S.plSearch) {
    const toks = norm(S.plSearch).split(' ').filter(Boolean);
    arr = arr.filter((s) => { const h = norm(s.title + ' ' + s.artist + ' ' + s.album); return toks.every((t) => h.includes(t)); });
  }
  if (d.sortKey !== 'custom') arr = sortSongs(arr, d.sortKey);
  return arr;
}
function canReorder() { const d = viewData(); return !!d && d.kind === 'playlist' && d.sortKey === 'custom' && !S.plSearch; }

function rowHTML(s, i) {
  const cur = curSong();
  const playing = cur && cur.id === s.id;
  const miss = !songFile(s);
  const liked = isLiked(s);
  return `<div class="row${playing ? ' playing' : ''}${miss ? ' missing' : ''}${S.sel === s.id ? ' sel' : ''}" data-i="${i}" data-id="${esc(s.id)}" draggable="true">
    <div class="c-num"><span class="n">${i + 1}</span><button class="rowplay" data-act="play">${ic(playing && !audio.paused ? 'pause' : 'play', 18)}</button></div>
    <div class="c-title">${coverHTML(s.cover, 'sm')}<div class="tt"><div class="t">${esc(s.title)}</div><div class="a">${miss ? '<span class="warn">No file linked</span> · ' : ''}${esc(s.artist)}</div></div></div>
    <div class="c-album">${esc(s.album)}</div>
    <button class="c-like${liked ? ' on' : ''}" data-act="like">${ic(liked ? 'heartFill' : 'heart', 18)}</button>
    <div class="c-dur">${fmtTime(s.duration)}</div>
    <button class="c-more" data-act="more">${ic('more', 18)}</button>
  </div>`;
}
function renderRows() {
  const box = $('#rows');
  if (!box) return;
  S.shown = displayed();
  const d = viewData();
  if (!S.shown.length) {
    if (S.plSearch) box.innerHTML = `<div class="empty"><h3>No matches</h3>Nothing in this list matches “${esc(S.plSearch)}”.</div>`;
    else if (d && d.kind === 'playlist') box.innerHTML = `<div class="empty"><h3>Let’s find something for your playlist</h3>Search a song by name, pick files from your music folder, or paste a list.<br><button class="pill primary" data-act="add">${ic('plus', 18)}Add songs</button></div>`;
    else if (d && d.kind === 'search') box.innerHTML = `<div class="empty"><h3>No songs found</h3>Try another word, or add more music to your folder.</div>`;
    else box.innerHTML = `<div class="empty"><h3>Nothing here yet</h3>${musicFolder() ? 'Rescan your music folder from the menu (…).' : 'Choose your music folder first.'}<br><button class="pill primary" data-act="folder">${ic('folder', 18)}Choose music folder</button></div>`;
  } else box.innerHTML = S.shown.map(rowHTML).join('');
  const st = $('#stats');
  if (st && d) st.textContent = `${d.songs.length} songs, ${totalLabel(d.songs)}`;
}
function renderMain() {
  const main = $('#main'), v = S.view;
  if (v.type === 'home') { main.innerHTML = homeHTML(); return; }
  const d = viewData();
  if (!d) { nav({ type: 'home' }, true); return; }
  const pl = d.pl, hue = hueOf(d.name);
  const sortLabel = (SORTS.find((x) => x[0] === d.sortKey) || SORTS[1])[1];
  let html = `<div class="hero" style="--hue:${hue}">
    ${d.kind === 'search' ? '' : `<div ${pl && !pl.special ? 'data-act="details"' : ''}>${coverHTML(d.art, 'xl' + (pl && pl.special ? ' green' : ''))}</div>`}
    <div><div class="kicker">${esc(d.kicker)}</div><h1 class="h1">${esc(d.name)}</h1>
    <div class="hero-meta">${pl ? '<b>You</b> • ' : ''}<span id="stats"></span></div></div></div>
    <div class="body" style="--hue:${hue}"><div class="ctl">`;
  if (d.kind !== 'search') {
    html += `<button class="bigplay" data-act="playall" title="Play">${ic('play', 30)}</button>`;
    if (pl) html += `<button class="thumb" data-act="${pl.special ? 'none' : 'details'}">${coverHTML(d.art, 'xs')}</button>`;
    html += `<button class="ib" data-act="shufflePlay" title="Shuffle play">${ic('shuffle', 28)}</button>`;
    if (pl) html += `<button class="ib circ" data-act="export" title="Export this playlist to a file">${ic('download', 20)}</button><button class="ib" data-act="import" title="Import a playlist file">${ic('upload', 26)}</button>`;
    html += `<button class="ib" data-act="pmore" title="More">${ic('more', 28)}</button>`;
  }
  html += `<span class="grow"></span>
    ${S.plSearchOpen ? `<div class="plsearch">${ic('search', 18)}<input id="plSearch" placeholder="Search in list" value="${esc(S.plSearch)}" spellcheck="false"></div>` : `<button class="ib" data-act="plsearch" title="Search in list">${ic('search', 22)}</button>`}
    <button class="sortbtn" data-act="sort">${esc(sortLabel)} ${ic('list', 16)}</button></div>`;
  if (pl) html += `<div class="addrow"><button class="pill" data-act="add">${ic('plus', 18)}Add</button>${pl.special ? '' : `<button class="pill" data-act="details">${ic('edit', 16)}Name &amp; details</button>`}</div>`;
  html += `<div class="thead"><span style="text-align:center">#</span><span>Title</span><span>Album</span><span></span><span style="text-align:right">Time</span><span></span></div><div id="rows"></div></div>`;
  main.innerHTML = html;
  renderRows();
  updateBigPlay();
  const inp = $('#plSearch');
  if (inp) inp.focus();
}
function homeHTML() {
  const h = new Date().getHours();
  const greet = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  const nFiles = Object.keys(S.lib.files).length;
  const pls = S.lib.playlists.slice().sort((a, b) => b.opened - a.opened);
  let html = `<div class="home"><h1>${greet}</h1>`;
  if (!musicFolder()) html += `<div class="empty" style="padding:24px 0"><h3>Choose your music folder</h3>Playbox plays files from your own PC or a cloud-synced folder.<br><button class="pill primary" data-act="folder">${ic('folder', 18)}Choose music folder</button></div>`;
  html += `<div class="grid"><div class="card" data-nav="library"><div class="cover card green2">${ic('music', '40%')}</div><div class="cn">All songs</div><div class="cs">${nFiles} songs in your folder</div></div>`;
  html += pls.map((p) => `<div class="card" data-pl="${esc(p.id)}">${coverHTML(plArt(p), 'card' + (p.special ? ' green' : ''))}<div class="cn">${esc(p.name)}</div><div class="cs">${p.songs.length} songs</div></div>`).join('');
  html += `</div></div>`;
  return html;
}

/* ================= sidebar ================= */
function renderSidebar() {
  const list = $('#libList'), f = S.libFilter, q = norm(S.libSearch), files = S.lib.files, v = S.view;
  let html = '';
  if (f === 'playlists') {
    let pls = S.lib.playlists.slice();
    const liked = pls.filter((p) => p.special), rest = pls.filter((p) => !p.special);
    if (S.libSortMode === 'alpha') rest.sort((a, b) => a.name.localeCompare(b.name)); else rest.sort((a, b) => b.opened - a.opened);
    const items = [...liked, { id: '__lib', name: 'All songs', virtual: true }, ...rest].filter((p) => !q || norm(p.name).includes(q));
    html = items.map((p) => {
      if (p.virtual) return `<div class="li${v.type === 'library' ? ' active' : ''}" data-nav="library"><div class="cover md green2">${ic('music', '45%')}</div><div class="li-text"><div class="li-name">All songs</div><div class="li-sub">Library • ${Object.keys(files).length} songs</div></div></div>`;
      const active = v.type === 'playlist' && v.id === p.id;
      return `<div class="li${active ? ' active' : ''}" data-pl="${esc(p.id)}">${coverHTML(plArt(p), 'md' + (p.special ? ' green' : ''))}<div class="li-text"><div class="li-name">${esc(p.name)}</div><div class="li-sub">Playlist • ${p.songs.length} songs</div></div></div>`;
    }).join('');
  } else if (f === 'albums') {
    const map = new Map();
    for (const r of Object.keys(files)) { const x = files[r]; if (!x.album) continue; if (!map.has(x.album)) map.set(x.album, { name: x.album, artist: x.artist, cover: x.cover }); else if (!map.get(x.album).cover) map.get(x.album).cover = x.cover; }
    html = [...map.values()].filter((a) => !q || norm(a.name + ' ' + a.artist).includes(q)).sort((a, b) => a.name.localeCompare(b.name))
      .map((a) => `<div class="li${v.type === 'album' && v.name === a.name ? ' active' : ''}" data-album="${esc(a.name)}">${coverHTML(a.cover, 'md')}<div class="li-text"><div class="li-name">${esc(a.name)}</div><div class="li-sub">Album • ${esc(a.artist)}</div></div></div>`).join('');
  } else {
    const map = new Map();
    for (const r of Object.keys(files)) for (const a of artistList(files[r].artist)) { if (!map.has(a)) map.set(a, { name: a, cover: files[r].cover, n: 0 }); const e = map.get(a); e.n++; if (!e.cover) e.cover = files[r].cover; }
    html = [...map.values()].filter((a) => !q || norm(a.name).includes(q)).sort((a, b) => a.name.localeCompare(b.name))
      .map((a) => `<div class="li${v.type === 'artist' && v.name === a.name ? ' active' : ''}" data-artist="${esc(a.name)}">${coverHTML(a.cover, 'md')}<div class="li-text"><div class="li-name">${esc(a.name)}</div><div class="li-sub">Artist • ${a.n} songs</div></div></div>`).join('');
  }
  list.innerHTML = html || `<div class="empty" style="padding:30px 10px">${f === 'playlists' ? 'No playlists match.' : 'Nothing yet — scan your music folder.'}</div>`;
  $('#libSortLabel').textContent = S.libSortMode === 'alpha' ? 'Alphabetical' : 'Recents';
  $$('#chips .chip').forEach((c) => c.classList.toggle('on', c.dataset.f === f));
}
$('#chips').onclick = (e) => { const c = e.target.closest('.chip'); if (c) { S.libFilter = c.dataset.f; renderSidebar(); } };
$('#btnLibSearch').onclick = () => { const i = $('#libSearch'); i.classList.toggle('hidden'); if (!i.classList.contains('hidden')) i.focus(); else { i.value = ''; S.libSearch = ''; renderSidebar(); } };
$('#libSearch').oninput = (e) => { S.libSearch = e.target.value; renderSidebar(); };
$('#btnLibSort').onclick = (e) => menuAt(e.currentTarget, [
  { label: 'Recents', act: () => { S.libSortMode = 'recents'; renderSidebar(); } },
  { label: 'Alphabetical', act: () => { S.libSortMode = 'alpha'; renderSidebar(); } }
]);
$('#libList').addEventListener('click', (e) => {
  const li = e.target.closest('.li'); if (!li) return;
  if (li.dataset.pl) nav({ type: 'playlist', id: li.dataset.pl });
  else if (li.dataset.nav) nav({ type: li.dataset.nav });
  else if (li.dataset.album) nav({ type: 'album', name: li.dataset.album });
  else if (li.dataset.artist) nav({ type: 'artist', name: li.dataset.artist });
});
$('#libList').addEventListener('contextmenu', (e) => {
  const li = e.target.closest('.li[data-pl]'); if (!li) return;
  e.preventDefault();
  const pl = getPl(li.dataset.pl); if (!pl) return;
  const items = [{ label: 'Play', icon: 'play', act: () => { nav({ type: 'playlist', id: pl.id }); playList(pl.songs.slice(), 0); } }];
  if (!pl.special) items.push({ label: 'Name & details', icon: 'edit', act: () => openDetails(pl.id) });
  items.push({ label: 'Export to file', icon: 'download', act: () => exportPl(pl) });
  if (!pl.special) items.push({ sep: true }, { label: 'Delete playlist', icon: 'trash', danger: true, act: () => deletePl(pl.id) });
  showMenu(e.clientX, e.clientY, items);
});
$('#libList').addEventListener('dragover', (e) => { const li = e.target.closest('.li[data-pl]'); $$('#libList .li.dropok').forEach((x) => x.classList.remove('dropok')); if (li && S.dragSong) { e.preventDefault(); li.classList.add('dropok'); } });
$('#libList').addEventListener('dragleave', (e) => { const li = e.target.closest('.li'); if (li) li.classList.remove('dropok'); });
$('#libList').addEventListener('drop', (e) => {
  const li = e.target.closest('.li[data-pl]'); $$('#libList .li.dropok').forEach((x) => x.classList.remove('dropok'));
  if (li && S.dragSong) { e.preventDefault(); addSongsTo(li.dataset.pl, [S.dragSong]); S.dragSong = null; }
});
$('#btnExpand').onclick = () => { S.lib.settings.wide = !S.lib.settings.wide; applySidebarWidth(); save(); };
function applySidebarWidth() {
  const w = S.lib.settings.wide ? Math.min(560, Math.floor(innerWidth * 0.45)) : S.lib.settings.sidebarW;
  document.documentElement.style.setProperty('--sbw', w + 'px');
}
$('#resizer').addEventListener('mousedown', (e) => {
  e.preventDefault();
  const move = (ev) => { const w = Math.max(240, Math.min(520, ev.clientX - 8)); S.lib.settings.sidebarW = w; S.lib.settings.wide = false; applySidebarWidth(); };
  const up = () => { removeEventListener('mousemove', move); removeEventListener('mouseup', up); save(); };
  addEventListener('mousemove', move); addEventListener('mouseup', up);
});

/* ================= main-view events ================= */
const main = $('#main');
main.addEventListener('click', (e) => {
  const card = e.target.closest('.card');
  if (card) { if (card.dataset.pl) nav({ type: 'playlist', id: card.dataset.pl }); else if (card.dataset.nav) nav({ type: card.dataset.nav }); return; }
  const actEl = e.target.closest('[data-act]');
  const rowEl = e.target.closest('.row');
  if (actEl && (!rowEl || actEl.closest('.row') === rowEl)) {
    const act = actEl.dataset.act;
    if (rowEl) {
      const s = S.shown[+rowEl.dataset.i];
      if (act === 'play') { if (S.playCtx === viewKey() && curSong() && curSong().id === s.id) return togglePlay(); return playList(S.shown, +rowEl.dataset.i, viewKey()); }
      if (act === 'like') return toggleLike(s);
      if (act === 'more') return menuAt(actEl, songMenu(s));
    }
    return headerAction(act, actEl);
  }
  if (rowEl) { S.sel = rowEl.dataset.id; $$('.row.sel').forEach((r) => r.classList.remove('sel')); rowEl.classList.add('sel'); }
});
main.addEventListener('dblclick', (e) => { const r = e.target.closest('.row'); if (r && !e.target.closest('button')) playList(S.shown, +r.dataset.i, viewKey()); });
main.addEventListener('contextmenu', (e) => { const r = e.target.closest('.row'); if (!r) return; e.preventDefault(); showMenu(e.clientX, e.clientY, songMenu(S.shown[+r.dataset.i])); });
main.addEventListener('input', (e) => { if (e.target.id === 'plSearch') { S.plSearch = e.target.value; renderRows(); } });
main.addEventListener('dragstart', (e) => {
  const r = e.target.closest('.row'); if (!r) return;
  S.dragIdx = +r.dataset.i; S.dragSong = S.shown[S.dragIdx];
  e.dataTransfer.effectAllowed = 'copyMove'; e.dataTransfer.setData('text/plain', r.dataset.id);
});
main.addEventListener('dragover', (e) => {
  const row = e.target.closest('#rows .row'); if (!row || S.dragIdx == null || !canReorder()) return;
  e.preventDefault();
  $$('#rows .row.dropb,#rows .row.dropa').forEach((r) => r.classList.remove('dropb', 'dropa'));
  const rc = row.getBoundingClientRect();
  row.classList.add(e.clientY < rc.top + rc.height / 2 ? 'dropb' : 'dropa');
});
main.addEventListener('drop', (e) => {
  const row = e.target.closest('#rows .row'); if (!row || S.dragIdx == null || !canReorder()) return;
  e.preventDefault();
  const rc = row.getBoundingClientRect(), pl = curPl();
  let to = +row.dataset.i + (e.clientY < rc.top + rc.height / 2 ? 0 : 1);
  const from = S.dragIdx;
  if (pl) { const [m] = pl.songs.splice(from, 1); if (to > from) to--; pl.songs.splice(to, 0, m); save(); renderRows(); }
  S.dragIdx = null;
});
main.addEventListener('dragend', () => { S.dragIdx = null; S.dragSong = null; $$('#rows .row.dropb,#rows .row.dropa').forEach((r) => r.classList.remove('dropb', 'dropa')); });

function headerAction(act, el) {
  const d = viewData(), pl = curPl();
  switch (act) {
    case 'playall':
      if (S.playCtx === viewKey() && curSong()) { togglePlay(); break; }
      if (S.shown.length) { S.lib.settings.shuffle = false; updateShuffleBtn(); playList(S.shown, 0, viewKey()); }
      break;
    case 'shufflePlay': if (S.shown.length) { S.lib.settings.shuffle = true; updateShuffleBtn(); playList(S.shown, Math.floor(Math.random() * S.shown.length), viewKey()); } break;
    case 'add': if (pl) openAdd(pl.id); break;
    case 'details': if (pl && !pl.special) openDetails(pl.id); break;
    case 'export': if (pl) exportPl(pl); break;
    case 'import': importPl(); break;
    case 'folder': chooseFolder(); break;
    case 'plsearch': S.plSearchOpen = true; renderMain(); break;
    case 'sort': menuAt(el, SORTS.filter((x) => d.kind === 'playlist' || x[0] !== 'custom').map((x) => ({
      label: x[1], act: () => { if (d.kind === 'playlist') { d.pl.sort = x[0]; save(); } else S.vsort[viewKey()] = x[0]; renderMain(); }
    }))); break;
    case 'pmore': {
      const items = [];
      if (pl) { items.push({ label: 'Add songs', icon: 'plus', act: () => openAdd(pl.id) }); if (!pl.special) items.push({ label: 'Name & details', icon: 'edit', act: () => openDetails(pl.id) }); items.push({ label: 'Export to file', icon: 'download', act: () => exportPl(pl) }); }
      items.push({ label: 'Import a playlist file', icon: 'upload', act: importPl });
      if (pl && !pl.special) items.push({ sep: true }, { label: 'Delete playlist', icon: 'trash', danger: true, act: () => deletePl(pl.id) });
      menuAt(el, items); break;
    }
  }
}

/* ================= playlist actions ================= */
function newPlaylist() {
  const n = S.lib.playlists.filter((p) => !p.special).length + 1;
  const pl = { id: uid(), name: `My playlist #${n}`, icon: null, created: Date.now(), opened: Date.now(), sort: 'custom', songs: [] };
  S.lib.playlists.push(pl); save();
  nav({ type: 'playlist', id: pl.id });
  openDetails(pl.id);
}
function deletePl(id) {
  const pl = getPl(id); if (!pl || pl.special) return;
  if (!confirm(`Delete “${pl.name}”? Your music files are not touched.`)) return;
  S.lib.playlists = S.lib.playlists.filter((p) => p.id !== id); save();
  if (S.view.type === 'playlist' && S.view.id === id) nav({ type: 'home' }); else { renderSidebar(); renderMain(); }
  toast('Playlist deleted');
}
async function exportPl(pl) { if (await api.exportPlaylist(pl)) toast('Playlist exported'); }
async function importPl() {
  const p = await api.importPlaylist();
  if (!p) return;
  p.id = uid(); p.special = false; p.opened = Date.now();
  p.songs = (p.songs || []).map((s) => Object.assign(s, { id: uid() }));
  if (S.fileIndex.length) for (const s of p.songs) if (!s.path || (s.rel && !S.lib.files[s.path])) { const hit = findFile(s.title, s.artist); if (hit) { s.path = hit.rel; s.rel = true; } }
  S.lib.playlists.push(p); save(); nav({ type: 'playlist', id: p.id }); toast(`Imported “${p.name}”`);
}
function addSongsTo(plId, songs) {
  const pl = getPl(plId); if (!pl) return;
  for (const s of songs) pl.songs.push(Object.assign({}, s, { id: uid(), added: Date.now() }));
  refreshLiked(); save(); toast(`Added ${songs.length} song${songs.length > 1 ? 's' : ''} to “${pl.name}”`);
  renderSidebar(); if (S.view.type === 'playlist' && S.view.id === plId) renderMain(); else if (S.view.type === 'home') renderMain();
}
function toggleLike(s) {
  const pl = getPl('liked'), k = likeKey(s);
  if (S.likedKeys.has(k)) pl.songs = pl.songs.filter((x) => likeKey(x) !== k);
  else pl.songs.push(Object.assign({}, s, { id: uid(), added: Date.now() }));
  refreshLiked(); save(); updateLikeBtn(); renderSidebar();
  if (S.view.type === 'playlist' && S.view.id === 'liked') renderMain(); else renderRows();
}
function songMenu(s) {
  const pl = curPl(), items = [
    { label: 'Play', icon: 'play', act: () => playList(S.shown, S.shown.indexOf(s), viewKey()) },
    { label: 'Add to playlist…', icon: 'plus', act: () => pickPlaylistMenu(s) },
    { label: isLiked(s) ? 'Remove from Liked Songs' : 'Add to Liked Songs', icon: 'heart', act: () => toggleLike(s) }
  ];
  if (pl) {
    items.push({ sep: true });
    if (canReorder() && pl.songs.indexOf(s) > 0) items.push({ label: 'Move to top', act: () => { pl.songs = [s, ...pl.songs.filter((x) => x !== s)]; save(); renderRows(); } });
    items.push({ label: 'Choose file for this song…', icon: 'folder', act: () => locateFile(s) });
    items.push({ label: 'Remove from this playlist', icon: 'trash', danger: true, act: () => { pl.songs = pl.songs.filter((x) => x !== s); refreshLiked(); save(); renderSidebar(); renderMain(); } });
  }
  items.push({ label: 'Find cover art online', act: () => fetchCoverFor(s) });
  items.push({ label: 'Set cover image…', act: () => chooseCover(s) });
  if (songFile(s)) items.push({ label: 'Show in folder', icon: 'folder', act: () => api.showInFolder(songFile(s).replace(/\//g, '\\')) });
  return items;
}
function pickPlaylistMenu(s) {
  const r = $('#main').getBoundingClientRect();
  const items = S.lib.playlists.map((p) => ({ label: p.name, act: () => addSongsTo(p.id, [s]) }));
  items.push({ sep: true }, { label: 'New playlist', icon: 'plus', act: () => { const n = S.lib.playlists.filter((p) => !p.special).length + 1; const pl = { id: uid(), name: `My playlist #${n}`, icon: null, created: Date.now(), opened: Date.now(), sort: 'custom', songs: [] }; S.lib.playlists.push(pl); addSongsTo(pl.id, [s]); } });
  showMenu(r.left + 80, r.top + 120, items);
}
async function locateFile(s) {
  const f = (await api.pickAudio({ multi: false, title: `Choose the file for “${s.title}”` }))[0];
  if (!f) return;
  const st = toStored(f); s.path = st.path; s.rel = st.rel;
  if (!s.duration) { const t = await api.readTags('x' + uid(), [f]); if (t[0]) { s.duration = t[0].duration; if (!s.cover) s.cover = t[0].cover; } }
  save(); renderMain(); toast('File linked');
}
// Matched catalogue art first, then the YouTube thumbnail when the file name carries the video id.
async function artFor(song, r) {
  if (r && r.art) { const name = await api.fetchArt(r.art); if (name) return name; }
  const id = ArtMatch.youtubeId(song.path);
  if (id) for (const url of ArtMatch.thumbs(id)) { const name = await api.fetchArt(url); if (name) return name; }
  return null;
}
async function fetchCoverFor(s) {
  toast('Searching online…');
  const res = await ArtMatch.find(api, s);
  const name = await artFor(s, res.r);
  if (!name) return toast(res.error ? 'Can’t reach the internet' : 'No cover art found. Use “Set cover image…”');
  applyCover(likeKey(s), name, res.r);
  save(); renderSidebar(); renderMain(); renderRight(); updatePlayerMeta(); toast('Cover art updated');
}
async function chooseCover(s) {
  const name = await api.pickImage();
  if (!name) return;
  const key = likeKey(s);
  s.cover = name;
  for (const rel of Object.keys(S.lib.files)) if (likeKey({ path: rel }) === key) S.lib.files[rel].cover = name;
  for (const pl of S.lib.playlists) for (const x of pl.songs) if (likeKey(x) === key) x.cover = name;
  save(); renderSidebar(); renderMain(); renderRight(); updatePlayerMeta(); toast('Cover art updated');
}
function applyCover(key, name, r) {
  for (const rel of Object.keys(S.lib.files)) { const f = S.lib.files[rel]; if (!f.cover && likeKey({ path: rel }) === key) f.cover = name; }
  for (const pl of S.lib.playlists) for (const s of pl.songs) {
    if (likeKey(s) === key || norm(s.title + ' ' + s.artist) === norm((r && r.title || '') + ' ' + (r && r.artist || ''))) { if (!s.cover) s.cover = name; if (!s.album && r) s.album = r.album || ''; }
  }
}

/* ================= details modal ================= */
function openDetails(id) {
  const pl = getPl(id); if (!pl || pl.special) return;
  let icon = pl.icon;
  openModal(`<div class="modal"><div class="mh"><h2>Name &amp; details</h2><button class="ib" data-close>${ic('close', 20)}</button></div>
    <div class="det"><div class="det-art"><div id="detIcon"></div><button class="pill sm" id="detPick">Choose image</button><button class="pill sm" id="detClear">Remove</button></div>
    <div style="flex:1"><div class="field"><label>Name</label><input class="inp" id="detName" value="${esc(pl.name)}" maxlength="80" spellcheck="false"></div></div></div>
    <div class="mf">${''}<button class="pill danger" id="detDel">Delete</button><span class="grow"></span><button class="pill" data-close>Cancel</button><button class="pill primary" id="detSave">Save</button></div></div>`, (m) => {
    const draw = () => { $('#detIcon', m).innerHTML = coverHTML(icon || plArt(pl), 'xl'); };
    draw();
    $('#detPick', m).onclick = async () => { const n = await api.pickImage(); if (n) { icon = n; draw(); } };
    $('#detClear', m).onclick = () => { icon = null; draw(); };
    $('#detDel', m).onclick = () => { closeModal(); deletePl(id); };
    const doSave = () => { pl.name = $('#detName', m).value.trim() || pl.name; pl.icon = icon; save(); closeModal(); renderSidebar(); renderMain(); };
    $('#detSave', m).onclick = doSave;
    $('#detName', m).addEventListener('keydown', (e) => { if (e.key === 'Enter') doSave(); });
    $('#detName', m).focus(); $('#detName', m).select();
  });
}

/* ================= add songs modal ================= */
function openAdd(plId, tab = 'search') {
  const pl = getPl(plId); if (!pl) return;
  openModal(`<div class="modal wide"><div class="mh"><h2>Add to “${esc(pl.name)}”</h2><button class="ib" data-close>${ic('close', 20)}</button></div>
    <div class="tabs"><button class="tab" data-tab="search">Search by name</button><button class="tab" data-tab="files">From my music</button><button class="tab" data-tab="paste">Paste a list</button></div>
    <div class="tabbody" id="tabbody"></div></div>`, (m) => {
    const body = $('#tabbody', m);
    const show = (t) => {
      $$('.tab', m).forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
      body.innerHTML = '';
      ({ search: tabSearch, files: tabFiles, paste: tabPaste })[t](body, pl);
    };
    $$('.tab', m).forEach((b) => (b.onclick = () => show(b.dataset.tab)));
    show(tab);
  });
}
function refreshAfterAdd(pl) { refreshLiked(); save(); renderSidebar(); if (S.view.type === 'playlist' && S.view.id === pl.id) renderMain(); }

function tabSearch(body, pl) {
  body.innerHTML = `<input class="inp" id="qs" placeholder="Type a song name (and artist if you like)…" spellcheck="false"><div class="rlist" id="rl"><div class="empty" style="padding:30px">Results from iTunes and Deezer appear here.</div></div>`;
  const qs = $('#qs', body), rl = $('#rl', body);
  qs.focus();
  let timer, seq = 0;
  qs.oninput = () => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const q = qs.value.trim(); if (!q) return;
      const my = ++seq;
      rl.innerHTML = '<div class="empty" style="padding:30px">Searching…</div>';
      const res = await api.search(q, 'single');
      if (my !== seq) return;
      if (!res.results.length) { rl.innerHTML = `<div class="empty" style="padding:30px">${res.error ? 'Can’t reach the internet right now.' : 'No results. Try fewer words.'}</div>`; return; }
      rl.innerHTML = res.results.map((r, i) => `<div class="res">${coverHTML(r.art, 'md')}<div class="tt"><div class="t">${esc(r.title)}</div><div class="a">${esc(r.artist)} · ${esc(r.album || '')}</div></div><span class="src">${esc(r.source)}</span><span class="a">${fmtTime(r.duration)}</span><button class="pill sm primary" data-i="${i}">Add</button></div>`).join('');
      $$('button[data-i]', rl).forEach((b) => (b.onclick = async () => { b.disabled = true; b.textContent = '…'; await addOnlineResult(pl, res.results[+b.dataset.i]); b.textContent = 'Added'; }));
    }, 380);
  };
}
async function addOnlineResult(pl, r) {
  const hit = findFile(r.title, r.artist);
  let path = null, rel = false;
  if (hit) { path = hit.rel; rel = true; }
  else {
    const f = (await api.pickAudio({ multi: false, title: `Choose the file for “${r.title}” (Cancel to add without a file)` }))[0];
    if (f) { const st = toStored(f); path = st.path; rel = st.rel; }
  }
  const cover = r.art ? await api.fetchArt(r.art) : null;
  pl.songs.push(newSong({ title: r.title, artist: r.artist, album: r.album, duration: (hit && hit.f.duration) || r.duration, cover: cover || (hit && hit.f.cover) }, path, rel));
  refreshAfterAdd(pl);
  if (!path) toast('Added without a file — right-click it and choose “Choose file for this song”');
}
function tabFiles(body, pl) {
  const files = Object.keys(S.lib.files);
  body.innerHTML = `<div style="display:flex;gap:8px"><input class="inp" id="ff" placeholder="Filter your music…" spellcheck="false"><button class="pill" id="browse">${ic('folder', 16)}Browse files…</button></div>
    <div class="rlist" id="fl"></div><div class="mf" style="margin-top:0"><span class="a" id="selCount">0 selected</span><span class="grow"></span><button class="pill primary" id="addSel">Add selected</button></div>`;
  const sel = new Set(), fl = $('#fl', body);
  const draw = () => {
    const toks = norm($('#ff', body).value).split(' ').filter(Boolean);
    const list = files.filter((r) => { const f = S.lib.files[r]; const h = norm(f.title + ' ' + f.artist + ' ' + f.album); return toks.every((t) => h.includes(t)); }).slice(0, 300);
    fl.innerHTML = list.length ? list.map((r) => { const f = S.lib.files[r]; return `<label class="res"><input type="checkbox" data-r="${esc(r)}" ${sel.has(r) ? 'checked' : ''}>${coverHTML(f.cover, 'sm')}<div class="tt"><div class="t">${esc(f.title)}</div><div class="a">${esc(f.artist)}</div></div><span class="a">${fmtTime(f.duration)}</span></label>`; }).join('')
      : `<div class="empty" style="padding:30px">${files.length ? 'No matches.' : 'No music scanned yet — choose your music folder from the menu (…).'}</div>`;
    $$('input[data-r]', fl).forEach((c) => (c.onchange = () => { c.checked ? sel.add(c.dataset.r) : sel.delete(c.dataset.r); $('#selCount', body).textContent = sel.size + ' selected'; }));
  };
  draw();
  $('#ff', body).oninput = draw;
  $('#addSel', body).onclick = () => {
    if (!sel.size) return;
    for (const r of sel) { const f = S.lib.files[r]; pl.songs.push(newSong(f, r, true)); }
    const n = sel.size; refreshAfterAdd(pl); closeModal(); toast(`Added ${n} songs`);
    if (S.lib.settings.autoArt) fillMissingArt(true);
  };
  $('#browse', body).onclick = async () => {
    const picked = await api.pickAudio({ multi: true, title: 'Choose audio files' });
    if (!picked.length) return;
    closeModal();
    if (busy()) return toast('Another job is running');
    const t = startTask(`Reading ${picked.length} files`, picked.length);
    const tags = await api.readTags(t.id, picked);
    for (const x of tags) { const st = toStored(x.path); pl.songs.push(newSong(x, st.path, st.rel)); }
    endTask(t, `Added ${tags.length} songs`); refreshAfterAdd(pl);
    if (S.lib.settings.autoArt) fillMissingArt(true);
  };
}
function tabPaste(body, pl) {
  body.innerHTML = `<div class="mp" style="margin:0">One song per line, like <i>Song name - Artist</i>. Playbox searches each one online for the cover, artist and album, then matches it to a file in your music folder.</div>
    <textarea class="inp" id="pl" placeholder="LUA NA PRAÇA&#10;From The Start - Prey&#10;HOMAGE FUNK"></textarea><div class="mf" style="margin-top:0"><button class="pill primary" id="go">Search &amp; add</button></div>`;
  $('#pl', body).focus();
  $('#go', body).onclick = () => {
    const lines = $('#pl', body).value.split('\n').map((l) => l.replace(/^\s*\d+[.)]\s*/, '').trim()).filter(Boolean);
    if (!lines.length) return;
    if (busy()) return toast('Another job is running');
    closeModal(); importLines(pl, lines);
  };
}
function pickBest(q, results) {
  if (!results || !results.length) return null;
  const qt = tokens(q);
  for (const r of results.slice(0, 5)) { const rt = tokens(r.title + ' ' + r.artist); for (const t of qt) if (rt.has(t)) return r; }
  return null;
}
async function importLines(pl, lines) {
  const t = startTask(`Adding ${lines.length} songs to “${pl.name}”`, lines.length);
  let nofile = 0, notfound = 0, fails = 0;
  for (let i = 0; i < lines.length; i++) {
    if (t.cancel) break;
    const q = lines[i];
    const res = await api.search(q, 'bulk');
    if (!res.results.length && res.error) { if (++fails >= 3) { toast('Can’t reach the internet — stopped'); break; } } else fails = 0;
    const r = pickBest(q, res.results);
    let meta;
    if (r) meta = { title: r.title, artist: r.artist, album: r.album, duration: r.duration, cover: null };
    else { meta = { title: q, artist: '', album: '', duration: 0, cover: null }; notfound++; }
    const hit = findFile(meta.title, meta.artist) || (r ? findFile(q, '') : null);
    if (hit) { meta.duration = hit.f.duration || meta.duration; meta.cover = hit.f.cover; } else nofile++;
    if (r && r.art && !meta.cover) meta.cover = await api.fetchArt(r.art);
    pl.songs.push(newSong(meta, hit ? hit.rel : null, !!hit));
    updateTask(t, i + 1, q);
    if ((i + 1) % 10 === 0) { refreshAfterAdd(pl); }
  }
  refreshAfterAdd(pl);
  endTask(t, t.cancel ? 'Cancelled' : `Done · ${nofile} without a file, ${notfound} not found online`);
}

/* ================= scanning and art ================= */
async function chooseFolder() {
  const f = await api.pickFolder();
  if (!f) return;
  S.local = await api.setLocal({ musicFolder: f });
  await scanFolder();
}
async function scanFolder() {
  const folder = musicFolder();
  if (!folder) return chooseFolder();
  if (busy()) return toast('Another job is running');
  const known = {};
  for (const k of Object.keys(S.lib.files)) known[k] = S.lib.files[k].mtime;
  const t = startTask('Scanning your music folder');
  const res = await api.scan(t.id, folder, known);
  Object.assign(S.lib.files, res.updated);
  if (!res.cancelled) { const present = new Set(res.present); for (const k of Object.keys(S.lib.files)) if (!present.has(k)) delete S.lib.files[k]; }
  buildIndex();
  const linked = relinkMissing();
  save(); renderSidebar(); renderMain();
  endTask(t, res.cancelled ? 'Scan cancelled' : `Found ${Object.keys(S.lib.files).length} songs${linked ? ` · linked ${linked} missing` : ''}`);
  if (!res.cancelled && S.lib.settings.autoArt) setTimeout(() => fillMissingArt(true), 600);
}
async function fillMissingArt(silent) {
  if (busy()) { if (!silent) toast('Another job is running'); return; }
  const targets = new Map();
  for (const rel of Object.keys(S.lib.files)) { const f = S.lib.files[rel]; if (!f.cover) targets.set(norm(f.title + ' ' + f.artist), { title: f.title, artist: f.artist, duration: f.duration, path: rel }); }
  for (const pl of S.lib.playlists) for (const s of pl.songs) if (!s.cover) targets.set(norm(s.title + ' ' + s.artist), { title: s.title, artist: s.artist, duration: s.duration, path: s.path });
  const list = [...targets.entries()];
  if (!list.length) { if (!silent) toast('Every song already has cover art'); return; }
  const t = startTask('Finding cover art online', list.length);
  let found = 0, fails = 0;
  for (let i = 0; i < list.length; i++) {
    if (t.cancel) break;
    const [k, m] = list[i];
    const res = await ArtMatch.find(api, m);
    if (!res.r && res.error) { if (++fails >= 3) break; } else fails = 0;
    const r = res.r;
    {
      const name = await artFor(m, r);
      if (name) {
        found++;
        for (const rel of Object.keys(S.lib.files)) { const f = S.lib.files[rel]; if (!f.cover && norm(f.title + ' ' + f.artist) === k) { f.cover = name; if (!f.album && r) f.album = r.album || ''; } }
        for (const pl of S.lib.playlists) for (const s of pl.songs) if (!s.cover && norm(s.title + ' ' + s.artist) === k) { s.cover = name; if (!s.album && r) s.album = r.album || ''; }
      }
    }
    updateTask(t, i + 1, m.title);
    if ((i + 1) % 15 === 0) { save(); renderSidebar(); renderRows(); }
  }
  save(); renderSidebar(); renderMain(); updatePlayerMeta(); renderRight();
  endTask(t, t.cancel ? 'Cancelled' : fails >= 3 ? 'Stopped — no internet' : `Added art for ${found} of ${list.length} songs`);
}

/* ================= playback ================= */
const curSong = () => (S.pos >= 0 && S.order.length ? S.queue[S.order[S.pos]] : null);
function buildOrder(first) {
  const n = S.queue.length, idx = [...Array(n).keys()];
  if (!S.lib.settings.shuffle) { S.order = idx; return first; }
  const rest = idx.filter((i) => i !== first);
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  S.order = [first, ...rest];
  return 0;
}
function playList(songs, idx, ctx) {
  if (!songs.length) return;
  S.playCtx = ctx || null;
  S.queue = songs.slice();
  const pos = buildOrder(Math.max(0, idx));
  playPos(pos, 1);
}
function playPos(pos, dir) {
  let skipped = 0;
  while (pos >= 0 && pos < S.order.length) {
    const s = S.queue[S.order[pos]];
    if (s && songFile(s)) {
      S.pos = pos;
      audio.src = fileUrl(songFile(s));
      audio.play().catch(() => {});
      onSongChange();
      if (skipped) toast(`Skipped ${skipped} song${skipped > 1 ? 's' : ''} without a file`);
      return;
    }
    skipped++; pos += dir;
  }
  audio.pause();
  toast('No playable file here — link files to your songs first');
}
function next(manual) {
  if (!S.order.length) return;
  let p = S.pos + 1;
  if (p >= S.order.length) {
    // the list always starts again at the end
    p = S.lib.settings.shuffle ? buildOrder(Math.floor(Math.random() * S.queue.length)) : 0;
  }
  playPos(p, 1);
}
function prev() {
  if (!S.order.length) return;
  if (audio.currentTime > 3 || S.pos <= 0) { audio.currentTime = 0; return; }
  playPos(S.pos - 1, -1);
}
function togglePlay() {
  if (!curSong()) { if (S.shown.length) playList(S.shown, 0); return; }
  audio.paused ? audio.play().catch(() => {}) : audio.pause();
}
function toggleShuffle() {
  S.lib.settings.shuffle = !S.lib.settings.shuffle;
  toast('Shuffle ' + (S.lib.settings.shuffle ? 'on' : 'off'));
  if (S.order.length) S.pos = buildOrder(S.order[S.pos]);
  updateShuffleBtn(); save(); renderRight();
}
function cycleRepeat() { const m = S.lib.settings; m.repeat = m.repeat === 'one' ? 'off' : 'one'; updateRepeatBtn(); save(); toast(m.repeat === 'one' ? 'Repeat this song' : 'Repeat off'); }
audio.addEventListener('ended', () => { if (S.lib.settings.repeat === 'one') { audio.currentTime = 0; audio.play(); } else next(false); });
audio.addEventListener('play', updatePlayBtn);
audio.addEventListener('pause', updatePlayBtn);
audio.addEventListener('error', () => { toast('Can’t play this file — skipping'); setTimeout(() => next(true), 600); });
audio.addEventListener('timeupdate', () => { if (!S.seeking) updateSeek(); });
audio.addEventListener('durationchange', updateSeek);

function onSongChange() {
  updatePlayerMeta(); renderRight(); updatePlayBtn();
  $$('#rows .row').forEach((r) => r.classList.toggle('playing', !!curSong() && r.dataset.id === curSong().id));
  const s = curSong();
  document.title = s ? `${s.title} • ${s.artist}` : 'Playbox';
  if ('mediaSession' in navigator && s) {
    const u = coverUrl(s.cover);
    navigator.mediaSession.metadata = new MediaMetadata({ title: s.title, artist: s.artist, album: s.album, artwork: u ? [{ src: u }] : [] });
  }
}
if ('mediaSession' in navigator) {
  navigator.mediaSession.setActionHandler('play', () => audio.play());
  navigator.mediaSession.setActionHandler('pause', () => audio.pause());
  navigator.mediaSession.setActionHandler('previoustrack', prev);
  navigator.mediaSession.setActionHandler('nexttrack', () => next(true));
}
function setRange(el, pct) { el.style.setProperty('--p', pct + '%'); }
function updateSeek() {
  const d = audio.duration || (curSong() && curSong().duration) || 0;
  const c = audio.currentTime || 0;
  $('#tCur').textContent = fmtTime(c); $('#tDur').textContent = fmtTime(d);
  const v = d ? (c / d) * 1000 : 0;
  $('#seek').value = v; setRange($('#seek'), v / 10);
}
function updatePlayBtn() { $('#bPlay').innerHTML = ic(audio.paused ? 'play' : 'pause', 20); updateBigPlay(); }
function updateBigPlay() {
  const playing = !audio.paused && !!curSong();
  const bp = $('.bigplay');
  if (bp) bp.innerHTML = ic(playing && S.playCtx === viewKey() ? 'pause' : 'play', 30);
  const cur = curSong();
  $$('#rows .row').forEach((r) => {
    const b = $('.rowplay', r);
    if (b) b.innerHTML = ic(cur && r.dataset.id === cur.id && playing ? 'pause' : 'play', 18);
  });
}
function updateShuffleBtn() { $('#bShuffle').classList.toggle('on', !!S.lib.settings.shuffle); }
function updateRepeatBtn() { const r = S.lib.settings.repeat; $('#bRepeat').innerHTML = ic(r === 'one' ? 'repeat1' : 'repeat', 20); $('#bRepeat').classList.toggle('on', r !== 'off'); }
function updateLikeBtn() { const s = curSong(); const l = s && isLiked(s); $('#pLike').innerHTML = ic(l ? 'heartFill' : 'heart', 18); $('#pLike').classList.toggle('on', !!l); }
function updatePlayerMeta() {
  const s = curSong();
  $('#pCover').innerHTML = s ? coverHTML(s.cover, 'lg') : '';
  $('#pTitle').textContent = s ? s.title : '';
  $('#pArtist').textContent = s ? s.artist : '';
  $('#pLike').style.visibility = s ? 'visible' : 'hidden';
  updateLikeBtn(); updateSeek();
}
const artistCache = new Map();
function renderRight() {
  const r = $('#right'), s = curSong();
  if (!s) { r.innerHTML = `<div class="rp-head"><b>Now playing</b></div><div class="empty"><h3>Nothing playing</h3>Pick a song and it shows up here.</div>`; return; }
  const rows = [['Artist', s.artist], ['Album', s.album], ['Length', s.duration ? fmtTime(s.duration) : '']].filter((x) => x[1]);
  r.innerHTML = `<div class="rp-head"><b>${esc(s.album || 'Now playing')}</b></div>${coverHTML(s.cover, 'hero')}
    <div class="np-title">${esc(s.title)}</div><div class="np-artist">${esc(s.artist)}</div>
    <div id="npArtist"></div>
    <div class="np-card"><h4>About this song</h4>${rows.map(([k, v]) => `<div class="np-row"><span>${k}</span><b>${esc(v)}</b></div>`).join('')}</div>`;
  showArtist(s.artist);
}
async function showArtist(artist) {
  if (!artist) return;
  if (!artistCache.has(artist)) artistCache.set(artist, api.artistInfo(artist).catch(() => ({ error: true })));
  const a = await artistCache.get(artist);
  if (a && a.error) artistCache.delete(artist); // offline: try again next time
  const box = $('#npArtist'), cur = curSong();
  if (!box || !cur || cur.artist !== artist || !a || a.error) return;
  box.innerHTML = `<div class="np-card np-about">${a.picture ? `<img src="${esc(a.picture)}" alt="">` : ''}<h4>About the artist</h4><b>${esc(a.name)}</b><div class="np-artist">${a.fans.toLocaleString()} fans on Deezer · ${a.albums} releases</div></div>`;
}
function toggleRight() {
  const m = S.lib.settings;
  m.rightPanel = !m.rightPanel;
  document.body.classList.toggle('no-right', !m.rightPanel);
  $('#bQueue').classList.toggle('on', m.rightPanel);
  save();
}

/* ================= controls wiring ================= */
$$('[data-ic]').forEach((el) => { el.innerHTML = ic(el.dataset.ic, el.dataset.size ? +el.dataset.size : 24); });
$('#bPlay').onclick = togglePlay;
$('#bNext').onclick = () => next(true);
$('#bPrev').onclick = prev;
$('#bShuffle').onclick = toggleShuffle;
$('#bRepeat').onclick = cycleRepeat;
$('#pLike').onclick = () => { const s = curSong(); if (s) toggleLike(s); };
$('#bQueue').onclick = toggleRight;
const seek = $('#seek');
seek.addEventListener('input', () => { S.seeking = true; setRange(seek, seek.value / 10); const d = audio.duration || 0; $('#tCur').textContent = fmtTime((seek.value / 1000) * d); });
seek.addEventListener('change', () => { const d = audio.duration || 0; if (d) audio.currentTime = (seek.value / 1000) * d; S.seeking = false; });
const vol = $('#vol');
let lastVol = 0.8, volPos = 0.8;
function setVolume(v) {
  v = Math.max(0, Math.min(1, v)); volPos = v; audio.volume = v * v; // squared so each step is audible
  vol.value = v * 100; setRange(vol, v * 100);
  $('#bMute').innerHTML = ic(v === 0 ? 'mute' : 'volume', 20);
  S.lib.settings.volume = v; save();
}
vol.oninput = () => setVolume(vol.value / 100);
$('#bMute').onclick = () => { if (volPos > 0) { lastVol = volPos; setVolume(0); } else setVolume(lastVol || 0.8); };
$('#btnBack').onclick = goBack;
$('#btnFwd').onclick = goFwd;
$('#btnHome').onclick = () => nav({ type: 'home' });
$('#btnCreate').onclick = (e) => menuAt(e.currentTarget, [
  { label: 'New playlist', icon: 'plus', act: newPlaylist },
  { label: 'Import a playlist file', icon: 'upload', act: importPl }
]);
$('#wMin').onclick = () => api.min();
$('#wMax').onclick = () => api.max();
$('#wClose').onclick = () => api.close();
function appMenu(e) {
  const light = S.lib.settings.theme === 'light';
  menuAt(e.currentTarget, [
    { label: 'Choose music folder…', icon: 'folder', act: chooseFolder },
    { label: 'Rescan music folder', act: scanFolder },
    { label: 'Find missing cover art online', act: () => fillMissingArt(false) },
    { sep: true },
    { label: 'Add songs from a link…', icon: 'download', act: openLinkDownloadModal },
    { label: 'Playlist storage folder (cloud sync)…', act: async () => { await api.saveLib(S.lib); if (await api.setDataDir()) location.reload(); } },
    { label: light ? 'Switch to dark theme' : 'Switch to light theme', act: () => { S.lib.settings.theme = light ? 'dark' : 'light'; applyTheme(); save(); } },
    { label: S.lib.settings.autoArt ? 'Turn off automatic cover art' : 'Turn on automatic cover art', act: () => { S.lib.settings.autoArt = !S.lib.settings.autoArt; save(); toast('Automatic cover art ' + (S.lib.settings.autoArt ? 'on' : 'off')); } },
    { label: 'Keyboard shortcuts', act: showKeys }
  ]);
}
$('#btnMenu').onclick = appMenu;
$('#btnAvatar').onclick = appMenu;
/* ---------- paste-a-link bulk downloader (Google Drive / MediaFire / direct links) ---------- */
function openLinkDownloadModal() {
  if (!musicFolder()) { toast('Choose your music folder first'); return; }
  openModal(`<div class="modal">
    <div class="mh"><h2>Add songs from a link</h2><button class="ib" data-close>${ic('close', 20)}</button></div>
    <div class="linkdl-body">
      <p>Paste Google Drive, MediaFire, or direct download links, one per line. Folders and their subfolders are checked. Up to 6 files download at once.</p>
      <textarea id="linkdlUrl" rows="5" spellcheck="false" placeholder="https://...&#10;https://..."></textarea>
      <button class="pill primary" id="linkdlGo" style="margin-top:14px">${ic('download', 18)}Download</button>
    </div>
  </div>`);
  $('#linkdlGo').onclick = async () => {
    const url = $('#linkdlUrl').value.trim();
    if (!url) return;
    const mode = 'audioOnly';
    closeModal();
    const t = startTask('Downloading from link', 0);
    const res = await api.linkDownload(t.id, url, mode, musicFolder());
    if (!res.ok) { endTask(t, 'Failed: ' + res.error); return; }
    const extra = (res.existing ? ` · ${res.existing} already there` : '') + (res.failed ? ` · ${res.failed} failed` : '');
    endTask(t, res.cancelled ? 'Cancelled' : `Added ${res.kept} song${res.kept === 1 ? '' : 's'}${extra}`);
    if (res.failed) toast(res.firstError);
    if (res.kept) scanFolder();
  };
}
function applyTheme() { document.documentElement.dataset.theme = S.lib.settings.theme; }
function showKeys() {
  const k = [['Space', 'Play / pause'], ['← / →', 'Previous / next song'], ['Shift + ← / →', 'Seek 10 seconds'], ['↑ / ↓', 'Volume'], ['M', 'Mute'], ['S', 'Shuffle'], ['R', 'Repeat'], ['L', 'Like current song'], ['Ctrl + F', 'Search'], ['Ctrl + N', 'New playlist'], ['Esc', 'Close popups / clear search']];
  openModal(`<div class="modal"><div class="mh"><h2>Keyboard shortcuts</h2><button class="ib" data-close>${ic('close', 20)}</button></div><div class="keys">${k.map((x) => `<kbd>${x[0]}</kbd><span>${x[1]}</span>`).join('')}</div></div>`);
}
const gs = $('#gsearch');
gs.addEventListener('input', () => {
  const q = gs.value.trim();
  if (!q) { if (S.view.type === 'search') goBack(); return; }
  nav({ type: 'search', q }, S.view.type === 'search');
});
gs.addEventListener('keydown', (e) => { if (e.key === 'Escape') { gs.value = ''; gs.blur(); if (S.view.type === 'search') goBack(); } });
document.addEventListener('keydown', (e) => {
  const tag = (e.target.tagName || '').toLowerCase();
  if (e.key === 'Escape') { closeModal(); hideMenu(); return; }
  if (e.ctrlKey && e.key.toLowerCase() === 'f') { e.preventDefault(); gs.focus(); gs.select(); return; }
  if (e.ctrlKey && e.key.toLowerCase() === 'n') { e.preventDefault(); newPlaylist(); return; }
  if (tag === 'input' && e.target.type !== 'range' || tag === 'textarea') return;
  if (e.target.tagName === 'BUTTON' && e.key === ' ') e.target.blur();
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key, c = e.code;
  if (k === ' ') { e.preventDefault(); togglePlay(); }
  else if (k === 'ArrowRight') { e.preventDefault(); e.shiftKey ? (audio.currentTime += 10) : next(true); }
  else if (k === 'ArrowLeft') { e.preventDefault(); e.shiftKey ? (audio.currentTime -= 10) : prev(); }
  else if (k === 'ArrowUp') { e.preventDefault(); setVolume(volPos + 0.05); }
  else if (k === 'ArrowDown') { e.preventDefault(); setVolume(volPos - 0.05); }
  else if (c === 'KeyM') $('#bMute').click();
  else if (c === 'KeyS') toggleShuffle();
  else if (c === 'KeyR') cycleRepeat();
  else if (c === 'KeyL') { const s = curSong(); if (s) toggleLike(s); }
});
addEventListener('resize', applySidebarWidth);

/* ================= startup ================= */
async function init() {
  const paths = await api.paths();
  S.coversDir = paths.covers; S.dataDir = paths.dataDir;
  S.local = await api.getLocal();
  const saved = await api.loadLib();
  const base = defaultLib();
  S.lib = Object.assign(base, saved || {});
  S.lib.settings = Object.assign(defaultLib().settings, (saved && saved.settings) || {});
  if (!S.lib.playlists.find((p) => p.id === 'liked')) S.lib.playlists.unshift(defaultLib().playlists[0]);
  if (S.lib.settings.repeat === 'all') S.lib.settings.repeat = 'off'; // old setting
  applyTheme(); applySidebarWidth();
  document.body.classList.toggle('no-right', !S.lib.settings.rightPanel);
  $('#bQueue').classList.toggle('on', S.lib.settings.rightPanel);
  buildIndex(); refreshLiked();
  updateShuffleBtn(); updateRepeatBtn(); updatePlayBtn(); updatePlayerMeta(); renderRight();
  setVolume(S.lib.settings.volume);
  S.hist = [{ type: 'home' }]; S.hi = 0;
  setView({ type: 'home' });
  if (!musicFolder()) {
    openModal(`<div class="modal"><div class="mh"><h2>Welcome to Playbox</h2></div><p class="mp">Choose the folder where your music is. A folder synced by OneDrive, Google Drive or Dropbox works too.</p><div class="mf"><button class="pill" data-close>Later</button><button class="pill primary" id="firstPick">${ic('folder', 16)}Choose music folder</button></div></div>`, (m) => {
      $('#firstPick', m).onclick = () => { closeModal(); chooseFolder(); };
    });
  } else if (Object.keys(S.lib.files).length === 0) scanFolder();
  else setTimeout(scanFolder, 800);
}
init();
