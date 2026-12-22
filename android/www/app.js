'use strict';
function showFatal(m) {
  let d = document.getElementById('fatal');
  if (!d) { d = document.createElement('div'); d.id = 'fatal'; d.style.cssText = 'position:fixed;left:8px;right:8px;top:60px;z-index:999;background:#b00020;color:#fff;padding:10px 14px;border-radius:8px;font:12px monospace;user-select:text;white-space:pre-wrap'; document.body.appendChild(d); }
  d.textContent += m + '\n';
}
window.addEventListener('error', (e) => showFatal(e.message + ' (line ' + e.lineno + ')'));
window.addEventListener('unhandledrejection', (e) => showFatal(String((e.reason && e.reason.stack) || e.reason)));
if (!window.playbox) showFatal('window.playbox is missing: bridge.js did not load');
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
const artistList = (a) => String(a || '').split(/\s*[,;]\s*/).filter(Boolean);
/* extra icons for the mobile layout */
Object.assign(ICONS, {
  homeOutline: 'M12 5.69l5 4.5V18h-2v-6H9v6H7v-7.81l5-4.5M12 3L2 12h3v8h6v-6h2v6h6v-8h3L12 3z',
  library: 'M4 4h2.2v16H4zM9 4h2.2v16H9zM14.1 5.3l2.1-.55 4 15-2.1.55z',
  gear: 'M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.488.488 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.484.484 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z',
  chevDown: 'M7.41 8.59L12 13.17l4.59-4.58L19 10l-7 7-7-7z',
  sort: 'M9 3L5 7h3v7h2V7h3L9 3zm7 14v-7h-2v7h-3l4 4 4-4h-3z',
  grid: 'M3 3h8v8H3V3zm2 2v4h4V5H5zm8-2h8v8h-8V3zm2 2v4h4V5h-4zM3 13h8v8H3v-8zm2 2v4h4v-4H5zm8-2h8v8h-8v-8zm2 2v4h4v-4h-4z',
  pin: 'M16 9V4h1c.55 0 1-.45 1-1s-.45-1-1-1H7c-.55 0-1 .45-1 1s.45 1 1 1h1v5c0 1.66-1.34 3-3 3v2h5.97v7l1 1 1-1v-7H19v-2c-1.66 0-3-1.34-3-3z',
  devices: 'M4 6h18V4H4c-1.1 0-2 .9-2 2v11H0v3h14v-3H4V6zm19 2h-6c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h6c.55 0 1-.45 1-1V9c0-.55-.45-1-1-1zm-1 9h-4v-7h4v7z',
  moreV: 'M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z',
  plusCircle: '<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9.5"/><path d="M12 8v8M8 12h8"/></g>',
  checkCircle: '<circle cx="12" cy="12" r="11" fill="#1ed760"/><path fill="#000" d="M10.3 16.6l-3.9-3.9 1.4-1.4 2.5 2.5 5.4-5.5 1.4 1.4z"/>',
  searchBold: '<g fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></g>',
  library2: 'M4 3.5h2.6v17H4zM9.3 3.5h2.6v17H9.3zM14.2 5l2.6-.7 4.3 15.8-2.6.7z',
  homeFill: 'M12.5 3.2a1 1 0 0 0-1 0L3 8.5V21h6.5v-6.5h5V21H21V8.5l-8.5-5.3z',
  share: 'M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92s2.92-1.31 2.92-2.92-1.31-2.92-2.92-2.92z',
  info: 'M11 7h2v2h-2zm0 4h2v6h-2zm1-9C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z',
  moon: 'M12 3a9 9 0 1 0 9 9c0-.46-.04-.92-.1-1.36a5.389 5.389 0 0 1-4.4 2.26 5.403 5.403 0 0 1-3.14-9.8c-.44-.06-.9-.1-1.36-.1z',
  image: 'M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z',
  refresh: 'M17.65 6.35A7.958 7.958 0 0 0 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0 1 12 18c-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z',
  user: 'M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z'
});

/* ================= platform helpers ================= */
function coverUrl(c) {
  if (!c) return null;
  if (/^(https?:|data:)/.test(c)) return c;
  return api.coverUrl(c);
}
function coverHTML(c, cls = '') {
  if (/(^| )green( |$)/.test(cls)) return `<div class="cover ${cls}">${ic('heartFill', '45%')}</div>`; // Liked Songs always gets the heart tile
  const u = coverUrl(c);
  return u ? `<div class="cover ${cls}"><img src="${esc(u)}" loading="lazy" alt=""></div>` : `<div class="cover ${cls} ph">${ic('music', '45%')}</div>`;
}
/* dominant colour of a cover, darkened, used for the mini player and gradients */
const colorCache = {};
function shade(r, g, b, f) { return `rgb(${Math.round(r * f)},${Math.round(g * f)},${Math.round(b * f)})`; }
function dominant(name, f = 0.5) {
  const key = name + '|' + f;
  return new Promise((res) => {
    if (!name) return res(null);
    if (colorCache[key] !== undefined) return res(colorCache[key]);
    const im = new Image();
    im.onload = () => {
      try {
        const c = document.createElement('canvas'); c.width = c.height = 16;
        const x = c.getContext('2d'); x.drawImage(im, 0, 0, 16, 16);
        const d = x.getImageData(0, 0, 16, 16).data;
        let r = 0, g = 0, b = 0, n = 0;
        for (let i = 0; i < d.length; i += 4) {
          const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]);
          const w = 1 + (mx - mn) / 40;
          r += d[i] * w; g += d[i + 1] * w; b += d[i + 2] * w; n += w;
        }
        r /= n; g /= n; b /= n;
        const mx = Math.max(r, g, b) || 1;
        const k = Math.min(1, 170 / mx) * f * 1.6;
        colorCache[key] = shade(r, g, b, Math.min(k, f * 1.6));
      } catch { colorCache[key] = null; }
      res(colorCache[key]);
    };
    im.onerror = () => { colorCache[key] = null; res(null); };
    im.src = coverUrl(name);
  });
}
const hueColor = (s, l = 24) => `hsl(${hueOf(s)} 28% ${l}%)`;

/* ================= state ================= */
const S = {
  lib: null, local: {}, coversDir: '',
  tab: 'home', stack: [], homeFilter: 'all', libFilter: 'playlists', libSearch: '', libSearchOpen: false, libSort: 'recents', libGrid: false,
  q: '', lists: { page: { shown: [], ctx: null }, detail: { shown: [], ctx: null } }, vsort: {}, plSearch: '',
  queue: [], order: [], pos: -1, seeking: false, playCtx: null, playName: '', task: null, fileIndex: [], likedKeys: new Set()
};
const audio = new Audio();
audio.preload = 'auto';

const defaultLib = () => ({
  v: 1,
  settings: { theme: 'dark', volume: 1, shuffle: false, repeat: 'off', autoArt: true, musicFolders: [] },
  files: {},
  playlists: [{ id: 'liked', name: 'Liked Songs', icon: null, created: Date.now(), opened: Date.now(), sort: 'custom', songs: [], special: true }]
});

let saveT = null;
function save() { clearTimeout(saveT); saveT = setTimeout(() => api.saveLib(S.lib), 350); }
function saveNow() { clearTimeout(saveT); if (S.lib) api.saveLib(S.lib); }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveNow(); });
addEventListener('pagehide', saveNow);

/* ================= data helpers ================= */
const getPl = (id) => S.lib.playlists.find((p) => p.id === id);
const plArt = (pl) => { if (pl.icon) return pl.icon; const s = pl.songs.find((x) => x.cover); return s ? s.cover : null; };
const musicFolder = () => (S.local.musicFolder || '/storage').replace(/[\\/]+$/, '');
function songFile(s) {
  if (!s || !s.path) return null;
  if (s.rel) return musicFolder() + '/' + s.path;
  return s.path;
}
function toStored(abs) {
  const a = abs.replace(/\\/g, '/'), mf = musicFolder();
  if (a.toLowerCase().startsWith(mf.toLowerCase() + '/')) return { path: a.slice(mf.length + 1), rel: true };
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
    const broken = !s.path || (s.rel && !S.lib.files[s.path]);
    if (broken) {
      const hit = findFile(s.title, s.artist);
      if (hit) { s.path = hit.rel; s.rel = true; if (!s.duration) s.duration = hit.f.duration; if (!s.cover) s.cover = hit.f.cover; n++; }
    }
  }
  return n;
}

/* ================= toast ================= */
let toastT;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 3000);
}

/* ================= layers (Android back button support) =================
   Every overlay (detail page, sheet, modal, now playing) pushes a history entry so the
   system Back gesture closes the top overlay instead of leaving the app. */
const layers = [];
const afterPop = [];
function pushLayer(close) { layers.push({ close }); history.pushState({ n: layers.length }, ''); }
function popTo(n, then) { if (then) afterPop.push(then); if (layers.length > n) history.go(-(layers.length - n)); else flushAfter(); }
function backOne(then) { popTo(layers.length - 1, then); }
function flushAfter() { const q = afterPop.splice(0); q.forEach((f) => f()); }
addEventListener('popstate', (e) => {
  const n = (e.state && e.state.n) || 0;
  while (layers.length > n) layers.pop().close();
  flushAfter();
});

/* ================= bottom sheet ================= */
function openSheet({ title, sub, cover, items }) {
  const sh = $('#sheet');
  sh._items = items;
  const head = title ? `<div class="sh-head">${cover !== undefined ? cover : ''}<div style="min-width:0"><div class="t">${esc(title)}</div><div class="s">${esc(sub || '')}</div></div></div>` : '';
  sh.innerHTML = `<div class="back"></div><div class="panel">${head}${items.map((it, i) => it.sep ? '<div class="sh-sep"></div>' : `<button class="sh-item${it.danger ? ' danger' : ''}" data-i="${i}">${it.icon ? ic(it.icon, 24) : ''}<span>${esc(it.label)}</span></button>`).join('')}</div>`;
  requestAnimationFrame(() => sh.classList.add('open'));
  pushLayer(() => { sh.classList.remove('open'); setTimeout(() => { if (!sh.classList.contains('open')) sh.innerHTML = ''; }, 220); });
}
$('#sheet').addEventListener('click', (e) => {
  if (e.target.classList.contains('back')) return backOne();
  const b = e.target.closest('.sh-item'); if (!b) return;
  const it = $('#sheet')._items[+b.dataset.i];
  backOne(() => it && it.act && it.act());
});

/* ================= full-screen modal ================= */
function openModal(html, mount, onClose) {
  const m = $('#modal');
  m.innerHTML = `<div class="full">${html}</div>`;
  m.classList.add('open');
  $$('[data-close]', m).forEach((b) => (b.onclick = () => backOne()));
  pushLayer(() => { m.classList.remove('open'); m.innerHTML = ''; if (onClose) onClose(); });
  if (mount) mount(m);
}
const closeModal = (then) => backOne(then);

/* ================= progress task ================= */
const busy = () => S.task && !S.task.finished;
// The task card lives in Settings only (#settingsTaskSlot). If Settings isn't open right
// now it just stays detached (hidden by the body>#task CSS rule) until the user opens it.
const taskCard = document.querySelector('#task'); // kept here so re-drawing Settings can't destroy it
function mountTaskUI() {
  let slot = $('#settingsTaskSlot');
  if (!slot && S.tab === 'settings' && busy()) { renderPage(); slot = $('#settingsTaskSlot'); } // reveal the slot now that a task exists
  if (slot && taskCard.parentElement !== slot) slot.appendChild(taskCard);
}
function startTask(title, total = 0) {
  const t = { id: 't' + uid(), title, total, done: 0, start: performance.now(), cancel: false, finished: false };
  S.task = t; window.__task = t.id;
  mountTaskUI();
  $('#task').classList.remove('hidden');
  $('#taskCancel').classList.remove('hidden');
  $('#taskTitle').textContent = title;
  updateTask(t, 0, '');
  return t;
}
function updateTask(t, done, label, total) {
  if (S.task !== t) return;
  t.done = done;
  if (total !== undefined) t.total = total;
  const pct = t.total ? Math.round(Math.min(100, (done / t.total) * 100)) : 0;
  $('#taskBar').style.width = pct + '%';
  $('#taskBar').parentElement.classList.toggle('indet', !t.total);
  let eta = '';
  if (t.total && done > 0) eta = `about ${fmtEta(((performance.now() - t.start) / 1000 / done) * (t.total - done))} left`;
  $('#taskCount').textContent = t.total ? `${done} of ${t.total}` : 'Working…';
  $('#taskPct').textContent = t.total ? ` · ${pct}%` : '';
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
  setTimeout(() => { if (S.task === t) { $('#task').classList.add('hidden'); S.task = null; } }, 3500);
}
$('#taskCancel').onclick = () => {
  if (!S.task || S.task.finished) return;
  S.task.cancel = true;
  api.cancelTask(S.task.id);
  endTask(S.task, 'Cancelled'); // reflect the cancel instantly instead of waiting on the loop/service to notice
};
api.onProgress((p) => { const t = S.task; if (t && !t.finished) updateTask(t, p.done, p.label, p.total); });
api.onLinkProgress((p) => { const t = S.task; if (t && !t.finished) updateTask(t, p.done, p.label, p.total); });
async function downloadFromLink(url, mode) {
  if (!url) return;
  const t = startTask('Downloading from link', 0);
  const res = await api.downloadLink(url, mode);
  if (res && res.error) { endTask(t, 'Failed: ' + res.error); return; }
  endTask(t, res.cancelled ? 'Cancelled' : `Added ${res.kept} song${res.kept === 1 ? '' : 's'}`);
  if (res.kept) { S.lib.settings.autoArt && fillMissingArt(true); scanFolder(true); }
}

/* ================= long press ================= */
function longPress(root, sel, fn) {
  let timer = null, sx = 0, sy = 0, fired = false;
  root.addEventListener('touchstart', (e) => {
    const el = e.target.closest(sel); if (!el || e.target.closest('button')) return;
    fired = false; sx = e.touches[0].clientX; sy = e.touches[0].clientY;
    timer = setTimeout(() => { fired = true; if (navigator.vibrate) navigator.vibrate(12); fn(el, e); }, 480);
  }, { passive: true });
  const cancel = () => clearTimeout(timer);
  root.addEventListener('touchmove', (e) => { if (Math.abs(e.touches[0].clientX - sx) > 8 || Math.abs(e.touches[0].clientY - sy) > 8) cancel(); }, { passive: true });
  root.addEventListener('touchend', cancel); root.addEventListener('touchcancel', cancel);
  root.addEventListener('click', (e) => { if (fired) { e.stopPropagation(); e.preventDefault(); fired = false; } }, true);
  root.addEventListener('contextmenu', (e) => { if (e.target.closest(sel)) e.preventDefault(); });
}

/* ================= tabs ================= */
const TAB_ICONS = {
  home: (on) => ic(on ? 'homeFill' : 'homeOutline', 26), search: (on) => ic(on ? 'searchBold' : 'search', 26),
  library: () => ic('library2', 26), settings: () => ic('gear', 25), create: () => ic('plus', 28)
};
function drawTabs() {
  $$('#tabs .tab').forEach((b) => {
    const t = b.dataset.tab, on = S.tab === t;
    b.classList.toggle('on', on);
    $('.ti', b).innerHTML = TAB_ICONS[t](on);
  });
}
function setTab(t) {
  S.tab = t; S.q = ''; drawTabs(); renderPage(); $('#page').scrollTop = 0;
}
$('#tabs').addEventListener('click', (e) => {
  const b = e.target.closest('.tab'); if (!b) return;
  const t = b.dataset.tab;
  if (t === 'create') return createSheet();
  popTo(0, () => setTab(t));
});
function createSheet() {
  openSheet({ items: [
    { label: 'New playlist', icon: 'plus', act: newPlaylist },
    { label: 'Playlist from a folder', icon: 'folder', act: playlistFromFolder },
    { label: 'Import a playlist file', icon: 'upload', act: importPl }
  ] });
}
/* ================= view data ================= */
const SORTS = [['custom', 'Custom order'], ['title', 'Title'], ['artist', 'Artist'], ['album', 'Album'], ['added', 'Date added'], ['duration', 'Duration']];
const vKey = (v) => v.type + ':' + (v.id || v.name || '');
const topView = () => S.stack[S.stack.length - 1] || null;
function viewData(v) {
  const files = S.lib.files;
  if (v.type === 'playlist') {
    const pl = getPl(v.id);
    if (!pl) return null;
    return { kind: 'playlist', pl, name: pl.name, kicker: 'Playlist', art: plArt(pl), songs: pl.songs, sortKey: pl.sort || 'custom' };
  }
  const sk = S.vsort[vKey(v)] || 'title';
  const rels = Object.keys(files);
  if (v.type === 'library') return { kind: 'virtual', name: 'All songs', kicker: 'Library', art: null, songs: rels.map(songFromFile), sortKey: sk };
  if (v.type === 'album') {
    const songs = rels.filter((r) => files[r].album === v.name).map(songFromFile);
    return { kind: 'virtual', name: v.name, kicker: 'Album', sub: (songs[0] || {}).artist, art: (songs.find((s) => s.cover) || {}).cover || null, songs, sortKey: sk };
  }
  if (v.type === 'artist') {
    const songs = rels.filter((r) => artistList(files[r].artist).includes(v.name)).map(songFromFile);
    return { kind: 'virtual', name: v.name, kicker: 'Artist', art: (songs.find((s) => s.cover) || {}).cover || null, songs, sortKey: sk };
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
const matches = (s, toks) => { const h = norm(s.title + ' ' + s.artist + ' ' + s.album); return toks.every((t) => h.includes(t)); };
function displayed(d) {
  let arr = d.songs.slice();
  if (S.plSearch) { const toks = norm(S.plSearch).split(' ').filter(Boolean); arr = arr.filter((s) => matches(s, toks)); }
  if (d.sortKey !== 'custom') arr = sortSongs(arr, d.sortKey);
  return arr;
}
const curSong = () => (S.pos >= 0 && S.order.length ? S.queue[S.order[S.pos]] : null);
const playingNow = () => !audio.paused && !!curSong();

/* ================= song rows ================= */
function rowHTML(s, i, root) {
  const cur = curSong();
  const playing = cur && cur.id === s.id;
  const miss = !songFile(s);
  const liked = isLiked(s);
  return `<div class="song${playing ? ' playing' : ''}${miss ? ' missing' : ''}" data-i="${i}" data-root="${root}" data-id="${esc(s.id)}">
    ${coverHTML(s.cover, 'sm')}
    <div class="tt"><div class="t">${esc(s.title)}</div><div class="a">${liked ? `<span class="liked">${ic('checkCircle', 15)}</span>` : ''}${miss ? '<span class="warn">No file</span> · ' : ''}<span>${esc(s.artist)}</span></div></div>
    <button class="ib dim" data-act="more">${ic('moreV', 22)}</button>
  </div>`;
}
function fillRows(box, root, songs, ctx, emptyHTML) {
  S.lists[root] = { shown: songs, ctx };
  box.innerHTML = songs.length ? songs.map((s, i) => rowHTML(s, i, root)).join('') : emptyHTML;
}

/* ================= tab pages ================= */
function avatarBtn() { return `<button class="avatar" data-act="settings">${ic('user', 22)}</button>`; }
function renderPage() {
  const page = $('#page'), y = page.scrollTop;
  if (page.contains(taskCard)) document.body.appendChild(taskCard);
  ({ home: renderHome, search: renderSearch, library: renderLibrary, settings: renderSettings }[S.tab] || renderHome)(page);
  page.scrollTop = y;
}

function shortcutHTML(id, name, art, cls, key) {
  const eq = S.playCtx === key && curSong() ? `<span class="eq${playingNow() ? '' : ' paused'}"><i></i><i></i><i></i></span>` : '';
  return `<div class="sc" ${id}>${coverHTML(art, 'tile' + (cls ? ' ' + cls : ''))}<div class="t">${esc(name)}</div>${eq}</div>`;
}
function albumsFromFiles(filter) {
  const files = S.lib.files, map = new Map();
  for (const r of Object.keys(files)) {
    const x = files[r]; if (!x.album) continue;
    if (filter && !filter(r, x)) continue;
    if (!map.has(x.album)) map.set(x.album, { name: x.album, artist: x.artist, cover: x.cover, n: 0, added: 0 });
    const e = map.get(x.album); e.n++; if (!e.cover) e.cover = x.cover; e.added = Math.max(e.added, x.added || 0);
  }
  return [...map.values()];
}
function artistsFromFiles() {
  const files = S.lib.files, map = new Map();
  for (const r of Object.keys(files)) for (const a of artistList(files[r].artist)) {
    if (!map.has(a)) map.set(a, { name: a, cover: files[r].cover, n: 0, added: 0 });
    const e = map.get(a); e.n++; if (!e.cover) e.cover = files[r].cover; e.added = Math.max(e.added, files[r].added || 0);
  }
  return [...map.values()];
}
const albumCard = (a) => `<div class="card" data-album="${esc(a.name)}">${coverHTML(a.cover, 'card')}<div class="cn">${esc(a.name)}</div><div class="cs">Album • ${esc(a.artist)}</div></div>`;
const plCard = (p) => `<div class="card" data-pl="${esc(p.id)}">${coverHTML(plArt(p), 'card' + (p.special ? ' green' : ''))}<div class="cn">${esc(p.name)}</div><div class="cs">${p.songs.length} songs</div></div>`;
const artistCard = (a) => `<div class="card artist" data-artist="${esc(a.name)}">${coverHTML(a.cover, 'card round')}<div class="cn" style="margin-top:10px">${esc(a.name)}</div><div class="cs">Artist</div></div>`;

function renderHome(page) {
  const f = S.homeFilter, nFiles = Object.keys(S.lib.files).length;
  const chip = (k, label, extra = '') => `<button class="chip${f === k ? ' on' : ''} ${extra}" data-hf="${k}">${label}</button>`;
  let html = `<div class="topbar">${avatarBtn()}<div class="chips">${chip('all', 'All')}<button class="chip grad" data-act="liked">Liked</button>${chip('music', 'Music')}${chip('playlists', 'Playlists')}${chip('albums', 'Albums')}</div></div>`;
  const pls = S.lib.playlists.slice().sort((a, b) => b.opened - a.opened);
  if (!nFiles) html += `<div class="note"><h3>Add your music</h3><p>Playbox plays the songs on this phone. Allow access and it will find them, read the tags and look up missing cover art.</p><button class="pill primary" data-act="scan">${ic('folder', 18)}Find music on this phone</button></div>`;
  if (f === 'all') {
    const tiles = [];
    for (const p of pls.slice(0, 5)) tiles.push(shortcutHTML(`data-pl="${esc(p.id)}"`, p.name, plArt(p), p.special ? 'green' : '', 'playlist:' + p.id));
    tiles.splice(Math.min(tiles.length, 5), 0, shortcutHTML('data-nav="library"', 'All songs', null, 'green2', 'library:'));
    html += `<div class="shortcuts">${tiles.slice(0, 6).join('')}</div>`;
    const likedFiles = new Set(getPl('liked').songs.map((s) => s.path));
    let likedAlbums = albumsFromFiles((r) => likedFiles.has(r));
    if (!likedAlbums.length) likedAlbums = albumsFromFiles().sort((a, b) => b.n - a.n).slice(0, 12);
    if (likedAlbums.length) html += `<div class="shelf"><h2>${getPl('liked').songs.length ? 'Albums featuring songs you like' : 'Albums in your library'}</h2><div class="row">${likedAlbums.slice(0, 14).map(albumCard).join('')}</div></div>`;
    html += `<div class="shelf"><h2>Jump back in</h2><div class="row">${pls.map(plCard).join('')}</div></div>`;
    const arts = artistsFromFiles().sort((a, b) => b.n - a.n).slice(0, 14);
    if (arts.length) html += `<div class="shelf"><h2>Your top artists</h2><div class="row">${arts.map(artistCard).join('')}</div></div>`;
    html += '<div class="pad-end"></div>';
    page.innerHTML = html;
  } else if (f === 'music') {
    html += `<div id="prow"></div><div class="pad-end"></div>`;
    page.innerHTML = html;
    const songs = sortSongs(Object.keys(S.lib.files).map(songFromFile), 'title').slice(0, 400);
    fillRows($('#prow'), 'page', songs, 'library:', `<div class="empty"><h3>No songs yet</h3>Find the music on this phone first.</div>`);
  } else if (f === 'playlists') {
    html += `<div class="libgrid" style="grid-template-columns:1fr 1fr">${pls.map((p) => `<div class="li" data-pl="${esc(p.id)}">${coverHTML(plArt(p), 'card' + (p.special ? ' green' : ''))}<div class="li-name">${esc(p.name)}</div><div class="li-sub">${p.songs.length} songs</div></div>`).join('')}</div><div class="pad-end"></div>`;
    page.innerHTML = html;
  } else {
    html += `<div class="libgrid" style="grid-template-columns:1fr 1fr">${albumsFromFiles().sort((a, b) => a.name.localeCompare(b.name)).map((a) => `<div class="li" data-album="${esc(a.name)}">${coverHTML(a.cover, 'card')}<div class="li-name">${esc(a.name)}</div><div class="li-sub">${esc(a.artist)}</div></div>`).join('') || '<div class="empty">No albums yet.</div>'}</div><div class="pad-end"></div>`;
    page.innerHTML = html;
  }
}

function libItems() {
  const f = S.libFilter, q = norm(S.libSearch), sort = S.libSort, v = [];
  if (f === 'playlists') {
    const pls = S.lib.playlists.filter((p) => !q || norm(p.name).includes(q));
    const rank = (p) => (p.special ? 0 : p.pinned ? 1 : 2);
    pls.sort((a, b) => rank(a) - rank(b) || (sort === 'alpha' ? a.name.localeCompare(b.name) : sort === 'added' ? b.created - a.created : b.opened - a.opened));
    for (const p of pls) v.push({ attr: `data-pl="${esc(p.id)}"`, name: p.name, sub: `Playlist • ${S.lib.settings.me || 'You'}`, art: plArt(p), cls: p.special ? 'green' : '', pin: p.special || p.pinned, key: 'playlist:' + p.id });
    if (!q || 'all songs'.includes(q)) v.splice(1, 0, { attr: 'data-nav="library"', name: 'All songs', sub: `Library • ${Object.keys(S.lib.files).length} songs`, art: null, cls: 'green2', key: 'library:' });
  } else if (f === 'albums') {
    for (const a of albumsFromFiles().filter((a) => !q || norm(a.name + ' ' + a.artist).includes(q)).sort((a, b) => sort === 'alpha' ? a.name.localeCompare(b.name) : b.added - a.added || a.name.localeCompare(b.name)))
      v.push({ attr: `data-album="${esc(a.name)}"`, name: a.name, sub: `Album • ${a.artist}`, art: a.cover, key: 'album:' + a.name });
  } else {
    for (const a of artistsFromFiles().filter((a) => !q || norm(a.name).includes(q)).sort((a, b) => sort === 'alpha' ? a.name.localeCompare(b.name) : b.added - a.added || a.name.localeCompare(b.name)))
      v.push({ attr: `data-artist="${esc(a.name)}"`, name: a.name, sub: 'Artist', art: a.cover, round: true, key: 'artist:' + a.name });
  }
  return v;
}
function libItemHTML(it) {
  const cur = S.playCtx === it.key && curSong();
  const cls = (it.cls || '') + (it.round ? ' round' : '');
  return `<div class="li" ${it.attr}>${coverHTML(it.art, (S.libGrid ? 'card' : 'lg') + (cls ? ' ' + cls : ''))}<div class="li-text"><div class="li-name${cur ? ' cur' : ''}">${esc(it.name)}</div><div class="li-sub">${it.pin ? `<span class="pin">${ic('pin', 14)}</span>` : ''}<span style="overflow:hidden;text-overflow:ellipsis">${esc(it.sub)}</span></div></div></div>`;
}
function renderLibrary(page) {
  const f = S.libFilter, sortLabel = { recents: 'Recents', added: 'Recently added', alpha: 'Alphabetical' }[S.libSort];
  const chip = (k, l) => `<button class="chip${f === k ? ' on' : ''}" data-lf="${k}">${l}</button>`;
  const items = libItems();
  page.innerHTML = `<div class="topbar">${avatarBtn()}<h1>Your Library</h1><button class="ib" data-act="libsearch">${ic('search', 26)}</button><button class="ib" data-act="create">${ic('plus', 30)}</button></div>
    <div class="chiprow">${chip('playlists', 'Playlists')}${chip('albums', 'Albums')}${chip('artists', 'Artists')}</div>
    ${S.libSearchOpen ? `<div class="libsearch">${ic('search', 20)}<input id="libq" placeholder="Search in Your Library" value="${esc(S.libSearch)}" spellcheck="false"></div>` : ''}
    <div class="lib-tools"><button class="sortlink" data-act="libsort">${ic('sort', 20)}<span>${sortLabel}</span></button><span class="grow"></span><button class="ib" data-act="libgrid" style="width:36px;height:36px">${ic(S.libGrid ? 'list' : 'grid', 22)}</button></div>
    <div id="libitems" class="${S.libGrid ? 'libgrid' : ''}">${items.map(libItemHTML).join('') || '<div class="empty">Nothing here yet.<br>Find the music on this phone from Settings.</div>'}</div><div class="pad-end"></div>`;
}

function renderSearch(page) {
  page.innerHTML = `<div class="topbar">${avatarBtn()}<h1>Search</h1></div>
    <div class="sbar">${ic('search', 24)}<input id="gq" placeholder="What do you want to listen to?" value="${esc(S.q)}" spellcheck="false" autocomplete="off"><button class="x ib${S.q ? '' : ' hidden'}" data-act="clearq" style="width:30px;height:30px">${ic('close', 20)}</button></div><div id="sres"></div><div class="pad-end"></div>`;
  renderSearchResults();
}
function renderSearchResults() {
  const box = $('#sres'); if (!box) return;
  const q = S.q.trim();
  if (!q) {
    const tiles = [{ attr: 'data-pl="liked"', name: 'Liked Songs', art: null, cls: 'green' }, { attr: 'data-nav="library"', name: 'All songs', art: null, cls: 'green2' }];
    for (const a of artistsFromFiles().sort((x, y) => y.n - x.n).slice(0, 8)) tiles.push({ attr: `data-artist="${esc(a.name)}"`, name: a.name, art: a.cover });
    for (const a of albumsFromFiles().sort((x, y) => y.n - x.n).slice(0, 8)) tiles.push({ attr: `data-album="${esc(a.name)}"`, name: a.name, art: a.cover });
    box.innerHTML = `<div class="h2" style="padding-top:0">Browse all</div><div class="browse">${tiles.map((t) => `<div class="bt" ${t.attr} style="--h:${hueOf(t.name)}">${esc(t.name)}${coverHTML(t.art, t.cls || '')}</div>`).join('')}</div>`;
    return;
  }
  const toks = norm(q).split(' ').filter(Boolean), files = S.lib.files;
  const songs = Object.keys(files).map(songFromFile).filter((s) => matches(s, toks)).slice(0, 60);
  const pls = S.lib.playlists.filter((p) => toks.every((t) => norm(p.name).includes(t))).slice(0, 4);
  const arts = artistsFromFiles().filter((a) => toks.every((t) => norm(a.name).includes(t))).slice(0, 4);
  const albs = albumsFromFiles().filter((a) => toks.every((t) => norm(a.name).includes(t))).slice(0, 4);
  let html = '';
  const li = (attr, cover, name, sub) => `<div class="li" ${attr}>${cover}<div class="li-text"><div class="li-name">${esc(name)}</div><div class="li-sub">${esc(sub)}</div></div></div>`;
  for (const p of pls) html += li(`data-pl="${esc(p.id)}"`, coverHTML(plArt(p), 'md' + (p.special ? ' green' : '')), p.name, 'Playlist');
  for (const a of arts) html += li(`data-artist="${esc(a.name)}"`, coverHTML(a.cover, 'md round'), a.name, 'Artist');
  for (const a of albs) html += li(`data-album="${esc(a.name)}"`, coverHTML(a.cover, 'md'), a.name, 'Album • ' + a.artist);
  box.innerHTML = html + '<div id="srows"></div>';
  fillRows($('#srows'), 'page', songs, 'library:', html ? '' : `<div class="empty"><h3>Couldn’t find “${esc(q)}”</h3>Check the spelling or try another word.</div>`);
}

function settingsItem(act, icon, title, sub, sw) {
  return `<button class="si" data-act="${act}"><span class="ico">${ic(icon, 22)}</span><span class="tx"><b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</span>${sw === undefined ? '' : `<span class="sw${sw ? ' on' : ''}"></span>`}</button>`;
}
function renderSettings(page) {
  const st = S.lib.settings, n = Object.keys(S.lib.files).length;
  if (page.contains(taskCard)) document.body.appendChild(taskCard); // move it out before the page is replaced
  page.innerHTML = `<div class="topbar">${avatarBtn()}<h1>Settings</h1></div><div class="set">
    ${busy() ? '<div class="grp">Background task</div><div id="settingsTaskSlot"></div>' : ''}
    <div class="grp">Your music</div>
    ${settingsItem('scan', 'folder', 'Music folder', `${musicFolders().length ? musicFolders().map(folderTitle).join(', ') + ' · ' : 'Not chosen yet · '}${n} songs`)}
    ${settingsItem('art', 'image', 'Find missing cover art online', 'Uses iTunes and Deezer, no account needed')}
    ${settingsItem('linkdl', 'download', 'Add songs from a link', 'Paste a Google Drive, MediaFire, or direct download link')}
    ${settingsItem('autoart', 'refresh', 'Automatic cover art', 'Look up covers after scanning or adding songs', st.autoArt)}
    <div class="grp">Playlists</div>
    ${settingsItem('create', 'plus', 'New playlist', '')}
    ${settingsItem('import', 'upload', 'Import a playlist file', 'Open a .playbox.json exported from Playbox on Windows or Android')}
    <div class="grp">Appearance</div>
    ${settingsItem('theme', 'moon', 'Dark theme', '', st.theme === 'dark')}
    <div class="grp">About</div>
    ${settingsItem('about', 'info', 'Playbox for Android', 'Plays audio from your own files. Online lookups only fetch names, artists, albums and cover art.')}
  </div><div class="pad-end"></div>`;
  mountTaskUI();
}

function openLinkDownloadModal() {
  openModal(`<div class="full">
    <div class="mh"><button class="ib" data-close>${ic('back', 24)}</button><h2>Add songs from a link</h2></div>
    <div style="padding:0 20px">
      <p>Paste a Google Drive, MediaFire, or direct download link. For a shared folder, every file in it is checked.</p>
      <input id="linkdlUrl" type="text" placeholder="https://..." style="width:100%;margin:10px 0" spellcheck="false">
      <label style="display:flex;gap:8px;align-items:center;margin-top:6px"><input type="radio" name="linkdlMode" value="audioOnly" checked> Only fetch audio files (mp3, wav, etc.)</label>
      <label style="display:flex;gap:8px;align-items:center;margin-top:6px"><input type="radio" name="linkdlMode" value="keepAll"> Download everything, then drop anything that isn't a song</label>
      <button class="pill primary" id="linkdlGo" style="margin-top:16px">${ic('download', 18)}Download</button>
    </div>
  </div>`, (m) => {
    $('#linkdlGo', m).onclick = () => {
      const url = $('#linkdlUrl', m).value.trim();
      const mode = $('input[name="linkdlMode"]:checked', m).value;
      closeModal();
      if (url) downloadFromLink(url, mode);
    };
  });
}

/* ================= detail page ================= */
function openDetail(v) {
  S.stack.push(v);
  S.plSearch = '';
  const pl = v.type === 'playlist' ? getPl(v.id) : null;
  if (pl) { pl.opened = Date.now(); save(); }
  pushLayer(() => { S.stack.pop(); S.plSearch = ''; renderDetail(); if (!S.stack.length) renderPage(); });
  renderDetail(true);
}
async function renderDetail(reset) {
  const box = $('#detail'), v = topView();
  if (!v) { box.classList.add('hidden'); box.innerHTML = ''; return; }
  const d = viewData(v);
  if (!d) { backOne(); return; }
  const y = reset ? 0 : box.scrollTop;
  box.classList.remove('hidden');
  const pl = d.pl, key = vKey(v), round = v.type === 'artist';
  const sortLabel = (SORTS.find((x) => x[0] === d.sortKey) || SORTS[1])[1];
  const dc = d.songs;
  let html = `<div class="dhead" id="dhead"><div class="dnav"><button class="ib" data-act="back">${ic('back', 28)}</button></div>
    <div class="dcover">${coverHTML(d.art, round ? 'round' : 'xl' + (pl && pl.special ? ' green' : ''))}</div>
    <div class="dinfo"><h1>${esc(d.name)}</h1><div class="meta">${pl ? '<b>You</b><span>•</span>' : `<span>${esc(d.kicker)}${d.sub ? ' • ' + esc(d.sub) : ''}</span><span>•</span>`}<span id="stats">${dc.length} songs, ${totalLabel(dc)}</span></div></div>
    <div class="dact">${pl ? `<button class="ib sq" data-act="${pl.special ? 'none' : 'details'}">${coverHTML(d.art, 'xs')}</button><button class="ib" data-act="export">${ic('download', 26)}</button>` : ''}<button class="ib" data-act="pmore">${ic('moreV', 26)}</button><span class="grow"></span><button class="ib" data-act="shufflePlay">${ic('shuffle', 28)}</button><button class="bigplay" data-act="playall">${ic('play', 30)}</button></div></div>
    <div class="dtools"><label class="find">${ic('search', 18)}<input id="plSearch" placeholder="Find in ${pl ? 'playlist' : 'list'}" value="${esc(S.plSearch)}" spellcheck="false"></label><button class="sortb" data-act="sort">${esc(sortLabel)}</button></div>`;
  if (pl) html += `<div class="addrow"><button class="pill" data-act="add">${ic('plus', 18)}Add songs</button>${pl.special ? '' : `<button class="pill" data-act="details">${ic('edit', 16)}Edit</button>`}</div>`;
  html += `<div id="drows"></div><div class="pad-end"></div>`;
  box.innerHTML = html;
  renderDetailRows(d);
  box.scrollTop = y;
  updateBigPlay();
  const art = d.art;
  const c = (await dominant(art, 0.6)) || hueColor(d.name, 30);
  if (topView() === v) box.style.setProperty('--accent', c);
}
function renderDetailRows(d) {
  d = d || viewData(topView()); if (!d) return;
  const box = $('#drows'); if (!box) return;
  const songs = displayed(d);
  let empty = `<div class="empty"><h3>No matches</h3>Nothing here matches “${esc(S.plSearch)}”.</div>`;
  if (!S.plSearch) empty = d.kind === 'playlist'
    ? `<div class="empty"><h3>Let’s find something for your playlist</h3>Pick songs from your music, search online by name, or paste a list.<br><button class="pill primary" data-act="add">${ic('plus', 18)}Add songs</button></div>`
    : `<div class="empty"><h3>Nothing here yet</h3>Find the music on this phone first.</div>`;
  fillRows(box, 'detail', songs, vKey(topView()), empty);
}
function updateBigPlay() {
  const bp = $('#detail .bigplay'), v = topView();
  if (bp && v) bp.innerHTML = ic(playingNow() && S.playCtx === vKey(v) ? 'pause' : 'play', 30);
}
/* ================= click handling ================= */
function onTap(e) {
  const t = e.target;
  const song = t.closest('.song');
  if (song) {
    const L = S.lists[song.dataset.root], i = +song.dataset.i, s = L.shown[i];
    if (!s) return;
    if (t.closest('[data-act="more"]')) return songSheet(s, song.dataset.root);
    if (L.ctx && S.playCtx === L.ctx && curSong() && curSong().id === s.id) return togglePlay();
    return playList(L.shown, i, L.ctx, L.name || ctxName(L.ctx));
  }
  const nv = t.closest('[data-pl],[data-nav],[data-album],[data-artist]');
  if (nv && !t.closest('[data-act]')) {
    if (nv.dataset.pl) return openDetail({ type: 'playlist', id: nv.dataset.pl });
    if (nv.dataset.nav) return openDetail({ type: nv.dataset.nav });
    if (nv.dataset.album) return openDetail({ type: 'album', name: nv.dataset.album });
    if (nv.dataset.artist) return openDetail({ type: 'artist', name: nv.dataset.artist });
  }
  const hf = t.closest('[data-hf]'); if (hf) { S.homeFilter = hf.dataset.hf; return renderPage(); }
  const lf = t.closest('[data-lf]'); if (lf) { S.libFilter = lf.dataset.lf; return renderPage(); }
  const a = t.closest('[data-act]'); if (a) return pageAction(a.dataset.act, a);
}
function ctxName(ctx) {
  if (!ctx) return '';
  const [type, key] = ctx.split(/:(.*)/);
  if (type === 'playlist') { const p = getPl(key); return p ? p.name : ''; }
  if (type === 'library') return 'All songs';
  return key || '';
}
$('#page').addEventListener('click', onTap);
$('#detail').addEventListener('click', onTap);
$('#page').addEventListener('input', (e) => {
  if (e.target.id === 'gq') { S.q = e.target.value; const x = $('.sbar .x'); if (x) x.classList.toggle('hidden', !S.q); renderSearchResults(); }
  else if (e.target.id === 'libq') { S.libSearch = e.target.value; $('#libitems').innerHTML = libItems().map(libItemHTML).join('') || '<div class="empty">No matches.</div>'; }
});
$('#detail').addEventListener('input', (e) => { if (e.target.id === 'plSearch') { S.plSearch = e.target.value; renderDetailRows(); } });
longPress($('#page'), '.li[data-pl],.song', (el) => longPressAct(el));
longPress($('#detail'), '.song', (el) => longPressAct(el));
function longPressAct(el) {
  if (el.classList.contains('song')) { const s = S.lists[el.dataset.root].shown[+el.dataset.i]; if (s) songSheet(s, el.dataset.root); return; }
  const pl = getPl(el.dataset.pl); if (pl) playlistSheet(pl);
}

function pageAction(act, el) {
  const v = topView(), d = v && viewData(v), pl = v && v.type === 'playlist' ? getPl(v.id) : null;
  switch (act) {
    case 'none': break;
    case 'back': backOne(); break;
    case 'settings': popTo(0, () => setTab('settings')); break;
    case 'liked': openDetail({ type: 'playlist', id: 'liked' }); break;
    case 'scan': musicFolders().length ? musicFolderSheet() : scanFolder(); break;
    case 'art': fillMissingArt(false); break;
    case 'linkdl': openLinkDownloadModal(); break;
    case 'autoart': S.lib.settings.autoArt = !S.lib.settings.autoArt; save(); renderPage(); break;
    case 'theme': S.lib.settings.theme = S.lib.settings.theme === 'dark' ? 'light' : 'dark'; applyTheme(); save(); renderPage(); break;
    case 'create': createSheet(); break;
    case 'import': importPl(); break;
    case 'about': toast('Playbox 1.0 • plays the audio files on your phone'); break;
    case 'libsearch': S.libSearchOpen = !S.libSearchOpen; if (!S.libSearchOpen) S.libSearch = ''; renderPage(); if (S.libSearchOpen) { const i = $('#libq'); if (i) i.focus(); } break;
    case 'libsort': openSheet({ title: 'Sort by', items: [['recents', 'Recents'], ['added', 'Recently added'], ['alpha', 'Alphabetical']].map((x) => ({ label: x[1] + (S.libSort === x[0] ? '  ✓' : ''), act: () => { S.libSort = x[0]; renderPage(); } })) }); break;
    case 'libgrid': S.libGrid = !S.libGrid; renderPage(); break;
    case 'clearq': S.q = ''; renderSearch($('#page')); $('#gq').focus(); break;
    case 'playall': {
      if (!d) break;
      if (S.playCtx === vKey(v) && curSong()) { togglePlay(); break; }
      const songs = S.lists.detail.shown;
      if (songs.length) { S.lib.settings.shuffle = false; updateShuffleBtn(); playList(songs, 0, vKey(v), d.name); }
      break;
    }
    case 'shufflePlay': {
      const songs = S.lists.detail.shown;
      if (d && songs.length) { S.lib.settings.shuffle = true; updateShuffleBtn(); playList(songs, Math.floor(Math.random() * songs.length), vKey(v), d.name); }
      break;
    }
    case 'add': if (pl) openAdd(pl.id); break;
    case 'details': if (pl && !pl.special) openDetails(pl.id); break;
    case 'export': if (pl) exportPl(pl); break;
    case 'sort':
      if (!d) break;
      openSheet({ title: 'Sort by', items: SORTS.filter((x) => d.kind === 'playlist' || x[0] !== 'custom').map((x) => ({
        label: x[1] + (d.sortKey === x[0] ? '  ✓' : ''),
        act: () => { if (d.kind === 'playlist') { d.pl.sort = x[0]; save(); } else S.vsort[vKey(v)] = x[0]; renderDetail(); }
      })) });
      break;
    case 'pmore': {
      const items = [];
      if (pl) { items.push({ label: 'Add songs', icon: 'plus', act: () => openAdd(pl.id) }); if (!pl.special) items.push({ label: 'Edit name & image', icon: 'edit', act: () => openDetails(pl.id) }); items.push({ label: 'Export to file', icon: 'download', act: () => exportPl(pl) }); }
      items.push({ label: 'Import a playlist file', icon: 'upload', act: importPl });
      if (pl && !pl.special) items.push({ sep: true }, { label: 'Delete playlist', icon: 'trash', danger: true, act: () => deletePl(pl.id) });
      openSheet({ title: d ? d.name : '', sub: d ? d.kicker : '', items });
      break;
    }
  }
}

/* ================= playlist actions ================= */
function newPlaylist() {
  const n = S.lib.playlists.filter((p) => !p.special).length + 1;
  const pl = { id: uid(), name: `My playlist #${n}`, icon: null, created: Date.now(), opened: Date.now(), sort: 'custom', songs: [] };
  S.lib.playlists.push(pl); save();
  openDetail({ type: 'playlist', id: pl.id });
  openDetails(pl.id);
}
function deletePl(id) {
  const pl = getPl(id); if (!pl || pl.special) return;
  if (!confirm(`Delete “${pl.name}”? Your music files are not touched.`)) return;
  S.lib.playlists = S.lib.playlists.filter((p) => p.id !== id); save();
  const v = topView();
  if (v && v.type === 'playlist' && v.id === id) backOne(() => { renderPage(); toast('Playlist deleted'); });
  else { renderPage(); renderDetail(); toast('Playlist deleted'); }
}
async function exportPl(pl) { if (await api.exportPlaylist(pl)) toast(api.native ? 'Saved to your Downloads folder' : 'Playlist exported'); else toast('Could not export'); }
async function importPl() {
  const p = await api.importPlaylist();
  if (!p) return;
  p.id = uid(); p.special = false; p.opened = Date.now(); p.created = p.created || Date.now();
  p.songs = (p.songs || []).map((s) => Object.assign(s, { id: uid() }));
  if (S.fileIndex.length) for (const s of p.songs) if (!s.path || (s.rel && !S.lib.files[s.path])) { const hit = findFile(s.title, s.artist); if (hit) { s.path = hit.rel; s.rel = true; } else if (s.rel) { s.path = null; s.rel = false; } }
  S.lib.playlists.push(p); save(); refreshLiked(); renderPage(); openDetail({ type: 'playlist', id: p.id }); toast(`Imported “${p.name}”`);
}
function refreshUI() { renderPage(); if (topView()) renderDetail(); updatePlayerUI(); }
function addSongsTo(plId, songs) {
  const pl = getPl(plId); if (!pl) return;
  for (const s of songs) pl.songs.push(Object.assign({}, s, { id: uid(), added: Date.now() }));
  refreshLiked(); save(); toast(`Added to “${pl.name}”`); refreshUI();
}
function toggleLike(s) {
  const pl = getPl('liked'), k = likeKey(s);
  if (S.likedKeys.has(k)) { pl.songs = pl.songs.filter((x) => likeKey(x) !== k); toast('Removed from Liked Songs'); }
  else { pl.songs.push(Object.assign({}, s, { id: uid(), added: Date.now() })); toast('Added to Liked Songs'); }
  refreshLiked(); save(); refreshUI();
}
function playlistSheet(pl) {
  const items = [{ label: 'Play', icon: 'play', act: () => { const sg = pl.songs.slice(); if (sg.length) playList(sg, 0, 'playlist:' + pl.id, pl.name); else toast('This playlist is empty'); } }];
  if (!pl.special) items.push({ label: pl.pinned ? 'Unpin playlist' : 'Pin playlist', icon: 'pin', act: () => { pl.pinned = !pl.pinned; save(); renderPage(); } });
  if (!pl.special) items.push({ label: 'Edit name & image', icon: 'edit', act: () => openDetails(pl.id) });
  items.push({ label: 'Export to file', icon: 'download', act: () => exportPl(pl) });
  if (!pl.special) items.push({ sep: true }, { label: 'Delete playlist', icon: 'trash', danger: true, act: () => deletePl(pl.id) });
  openSheet({ title: pl.name, sub: `Playlist • ${pl.songs.length} songs`, cover: coverHTML(plArt(pl), 'md' + (pl.special ? ' green' : '')), items });
}
function songSheet(s, root) {
  const v = topView(), pl = root === 'detail' && v && v.type === 'playlist' ? getPl(v.id) : null;
  const items = [
    { label: isLiked(s) ? 'Remove from Liked Songs' : 'Add to Liked Songs', icon: isLiked(s) ? 'checkCircle' : 'plusCircle', act: () => toggleLike(s) },
    { label: 'Add to playlist', icon: 'plus', act: () => pickPlaylistSheet(s) },
    { label: 'Play next', icon: 'queue', act: () => queueNext(s) }
  ];
  if (s.artist) items.push({ label: 'Go to artist', icon: 'user', act: () => openDetail({ type: 'artist', name: artistList(s.artist)[0] }) });
  if (s.album) items.push({ label: 'Go to album', icon: 'music', act: () => openDetail({ type: 'album', name: s.album }) });
  if (pl) {
    items.push({ sep: true });
    const i = pl.songs.indexOf(s);
    if (pl.sort === 'custom' && !S.plSearch) {
      if (i > 0) items.push({ label: 'Move up', icon: 'sort', act: () => { [pl.songs[i - 1], pl.songs[i]] = [pl.songs[i], pl.songs[i - 1]]; save(); renderDetailRows(); } });
      if (i > 0) items.push({ label: 'Move to top', act: () => { pl.songs = [s, ...pl.songs.filter((x) => x !== s)]; save(); renderDetailRows(); } });
    }
    items.push({ label: 'Choose file for this song', icon: 'folder', act: () => locateFile(s) });
    items.push({ label: 'Remove from this playlist', icon: 'trash', danger: true, act: () => { pl.songs = pl.songs.filter((x) => x !== s); refreshLiked(); save(); refreshUI(); } });
  }
  items.push({ label: 'Find cover art online', icon: 'image', act: () => fetchCoverFor(s) });
  items.push({ label: 'Set cover image…', icon: 'image', act: () => chooseCover(s) });
  openSheet({ title: s.title, sub: s.artist, cover: coverHTML(s.cover, 'md'), items });
}
function pickPlaylistSheet(s) {
  const items = S.lib.playlists.map((p) => ({ label: p.name, icon: p.special ? 'heart' : 'list', act: () => (p.special ? (isLiked(s) ? toast('Already in Liked Songs') : toggleLike(s)) : addSongsTo(p.id, [s])) }));
  items.push({ sep: true }, { label: 'New playlist', icon: 'plus', act: () => { const n = S.lib.playlists.filter((p) => !p.special).length + 1; const pl = { id: uid(), name: `My playlist #${n}`, icon: null, created: Date.now(), opened: Date.now(), sort: 'custom', songs: [] }; S.lib.playlists.push(pl); addSongsTo(pl.id, [s]); } });
  openSheet({ title: 'Add to playlist', items });
}
function queueNext(s) {
  if (!S.order.length) return toast('Play a song first');
  S.queue.push(Object.assign({}, s, { id: uid() }));
  S.order.splice(S.pos + 1, 0, S.queue.length - 1);
  toast('Will play next'); renderNP();
}
async function locateFile(s) {
  const rel = await pickLibraryFile(`Choose the file for “${s.title}”`);
  if (!rel) return;
  const f = S.lib.files[rel];
  s.path = rel; s.rel = true;
  if (!s.duration) s.duration = f.duration;
  if (!s.cover) s.cover = f.cover;
  save(); refreshUI(); toast('File linked');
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
  save(); refreshUI(); toast('Cover art updated');
}
async function chooseCover(s) {
  const name = await api.pickImage();
  if (!name) return;
  const key = likeKey(s);
  s.cover = name;
  for (const rel of Object.keys(S.lib.files)) if (likeKey({ path: rel }) === key) S.lib.files[rel].cover = name;
  for (const pl of S.lib.playlists) for (const x of pl.songs) if (likeKey(x) === key) x.cover = name;
  save(); refreshUI(); toast('Cover art updated');
}
function applyCover(key, name, r) {
  for (const rel of Object.keys(S.lib.files)) { const f = S.lib.files[rel]; if (likeKey({ path: rel }) === key) f.cover = name; }
  for (const pl of S.lib.playlists) for (const s of pl.songs) {
    if (likeKey(s) === key) { s.cover = name; if (!s.album && r) s.album = r.album || ''; }
  }
}

/* ================= details (edit) modal ================= */
function openDetails(id) {
  const pl = getPl(id); if (!pl || pl.special) return;
  let icon = pl.icon;
  openModal(`<div class="mh"><h2>Edit playlist</h2><button class="ib" data-close>${ic('close', 24)}</button></div>
    <div class="mbody"><div class="det"><div id="detIcon"></div><button class="pill sm" id="detPick">Change image</button><button class="pill sm ghost" id="detClear">Remove image</button></div>
    <div class="field"><label>Name</label><input class="inp" id="detName" value="${esc(pl.name)}" maxlength="80" spellcheck="false"></div></div>
    <div class="mf"><button class="pill danger" id="detDel">Delete</button><span class="grow"></span><button class="pill primary" id="detSave">Save</button></div>`, (m) => {
    const draw = () => { $('#detIcon', m).innerHTML = coverHTML(icon || plArt(pl), ''); };
    draw();
    $('#detPick', m).onclick = async () => { const n = await api.pickImage(); if (n) { icon = n; draw(); } };
    $('#detClear', m).onclick = () => { icon = null; draw(); };
    $('#detDel', m).onclick = () => closeModal(() => deletePl(id));
    $('#detSave', m).onclick = () => { pl.name = $('#detName', m).value.trim() || pl.name; pl.icon = icon; save(); closeModal(() => refreshUI()); };
    $('#detName', m).addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#detSave', m).click(); });
  });
}

/* ================= pick a file from the scanned library ================= */
function pickLibraryFile(title) {
  return new Promise((resolve) => {
    let picked = null;
    const files = Object.keys(S.lib.files);
    openModal(`<div class="mh"><h2>${esc(title)}</h2><button class="ib" data-close>${ic('close', 24)}</button></div>
      <div style="padding:0 16px 8px"><input class="inp" id="pf" placeholder="Filter your music…" spellcheck="false"></div><div class="mbody" id="pl"></div>`, (m) => {
      const draw = () => {
        const toks = norm($('#pf', m).value).split(' ').filter(Boolean);
        const list = files.filter((r) => { const f = S.lib.files[r]; return toks.every((t) => norm(f.title + ' ' + f.artist + ' ' + f.album).includes(t)); }).slice(0, 200);
        $('#pl', m).innerHTML = list.length ? list.map((r) => { const f = S.lib.files[r]; return `<div class="res" data-r="${esc(r)}">${coverHTML(f.cover, 'sm')}<div class="tt"><div class="t">${esc(f.title)}</div><div class="a">${esc(f.artist)}</div></div></div>`; }).join('') : '<div class="empty">No matches.</div>';
      };
      draw();
      $('#pf', m).oninput = draw;
      $('#pl', m).onclick = (e) => { const r = e.target.closest('.res'); if (r) { picked = r.dataset.r; closeModal(); } };
    }, () => resolve(picked));
  });
}

/* ================= add songs modal ================= */
function openAdd(plId, tab) {
  const pl = getPl(plId); if (!pl) return;
  tab = tab || (Object.keys(S.lib.files).length ? 'files' : 'search');
  openModal(`<div class="mh"><h2>Add to “${esc(pl.name)}”</h2><button class="ib" data-close>${ic('close', 24)}</button></div>
    <div class="tabs"><button class="mtab" data-tab="files">From my music</button><button class="mtab" data-tab="folder">From a folder</button><button class="mtab" data-tab="search">Search by name</button><button class="mtab" data-tab="paste">Paste a list</button></div>
    <div class="mbody" id="tabbody"></div><div class="mf hidden" id="mfoot"></div>`, (m) => {
    const body = $('#tabbody', m), foot = $('#mfoot', m);
    const show = (t) => {
      $$('.mtab', m).forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
      body.innerHTML = ''; foot.innerHTML = ''; foot.classList.add('hidden');
      ({ search: tabSearch, files: tabFiles, folder: tabFolders, paste: tabPaste })[t](body, foot, pl);
    };
    $$('.mtab', m).forEach((b) => (b.onclick = () => show(b.dataset.tab)));
    show(tab);
  });
}
function tabSearch(body, foot, pl) {
  body.innerHTML = `<input class="inp" id="qs" placeholder="Type a song name (and artist if you like)…" spellcheck="false"><div id="rl"><div class="empty">Results from iTunes and Deezer appear here.</div></div>`;
  const qs = $('#qs', body), rl = $('#rl', body);
  let timer, seq = 0;
  qs.oninput = () => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const q = qs.value.trim(); if (!q) return;
      const my = ++seq;
      rl.innerHTML = '<div class="empty">Searching…</div>';
      const res = await api.search(q, 'single');
      if (my !== seq) return;
      if (!res.results.length) { rl.innerHTML = `<div class="empty">${res.error ? 'Can’t reach the internet right now.' : 'No results. Try fewer words.'}</div>`; return; }
      rl.innerHTML = res.results.map((r, i) => `<div class="res">${coverHTML(r.art, 'sm')}<div class="tt"><div class="t">${esc(r.title)}</div><div class="a">${esc(r.artist)} · ${esc(r.album || '')}</div></div><button class="pill sm primary" data-i="${i}">Add</button></div>`).join('');
      $$('button[data-i]', rl).forEach((b) => (b.onclick = async () => { b.disabled = true; b.textContent = '…'; await addOnlineResult(pl, res.results[+b.dataset.i]); b.textContent = 'Added'; }));
    }, 380);
  };
}
async function addOnlineResult(pl, r) {
  const hit = findFile(r.title, r.artist);
  const cover = r.art ? await api.fetchArt(r.art) : null;
  pl.songs.push(newSong({ title: r.title, artist: r.artist, album: r.album, duration: (hit && hit.f.duration) || r.duration, cover: cover || (hit && hit.f.cover) }, hit ? hit.rel : null, !!hit));
  refreshLiked(); save(); refreshUI();
  if (!hit) toast('Added without a file. Long-press it and choose “Choose file for this song”');
}
function tabFiles(body, foot, pl) {
  const files = Object.keys(S.lib.files);
  body.innerHTML = `<input class="inp" id="ff" placeholder="Filter your music…" spellcheck="false"><div id="fl"></div>`;
  foot.classList.remove('hidden');
  foot.innerHTML = `<span class="mp" id="selCount" style="margin:0">0 selected</span><span class="grow"></span><button class="pill primary" id="addSel">Add selected</button>`;
  const sel = new Set(), fl = $('#fl', body);
  const draw = () => {
    const toks = norm($('#ff', body).value).split(' ').filter(Boolean);
    const list = files.filter((r) => { const f = S.lib.files[r]; return toks.every((t) => norm(f.title + ' ' + f.artist + ' ' + f.album).includes(t)); }).slice(0, 300);
    fl.innerHTML = list.length ? list.map((r) => { const f = S.lib.files[r]; return `<label class="res"><input type="checkbox" data-r="${esc(r)}" ${sel.has(r) ? 'checked' : ''}>${coverHTML(f.cover, 'sm')}<div class="tt"><div class="t">${esc(f.title)}</div><div class="a">${esc(f.artist)}</div></div></label>`; }).join('')
      : `<div class="empty">${files.length ? 'No matches.' : 'No music found yet. Use “Find music on this phone” in Settings.'}</div>`;
    $$('input[data-r]', fl).forEach((c) => (c.onchange = () => { c.checked ? sel.add(c.dataset.r) : sel.delete(c.dataset.r); $('#selCount', foot).textContent = sel.size + ' selected'; }));
  };
  draw();
  $('#ff', body).oninput = draw;
  $('#addSel', foot).onclick = () => {
    if (!sel.size) return;
    for (const r of sel) pl.songs.push(newSong(S.lib.files[r], r, true));
    const n = sel.size; refreshLiked(); save();
    closeModal(() => { refreshUI(); toast(`Added ${n} song${n > 1 ? 's' : ''}`); if (S.lib.settings.autoArt) fillMissingArt(true); });
  };
}
/* ================= folders ================= */
const folderRoot = (d) => !d.includes('/') || /^emulated\/\d+$/.test(d);
const folderLabel = (d) => (folderRoot(d) ? 'Phone storage' : d.replace(/^emulated\/\d+\//, ''));
const byFileName = (a, b) => a.split('/').pop().localeCompare(b.split('/').pop(), undefined, { numeric: true, sensitivity: 'base' });
const volName = (v) => (/^emulated\//.test(v) ? 'Phone storage' : 'SD card');
function relsInFolder(dir, sub) {
  const pre = dir.replace(/\/+$/, '') + '/';
  return Object.keys(S.lib.files).filter((r) => r.startsWith(pre) && (sub || !r.slice(pre.length).includes('/'))).sort(byFileName);
}
function addRelsToPlaylist(pl, rels) {
  const have = new Set(pl.songs.map((x) => x.path));
  const fresh = rels.filter((r) => !have.has(r));
  for (const r of fresh) pl.songs.push(newSong(S.lib.files[r], r, true));
  refreshLiked(); save();
  const skipped = rels.length - fresh.length;
  closeModal(() => { refreshUI(); toast(fresh.length ? `Added ${fresh.length} song${fresh.length === 1 ? '' : 's'}${skipped ? ` (${skipped} already there)` : ''}` : 'All of those songs are already in this playlist'); if (fresh.length && S.lib.settings.autoArt) fillMissingArt(true); });
}
/* A folder browser: tap folders to open them, then choose the one you are in. */
function folderBrowser(body, foot, label, onConfirm) {
  const files = Object.keys(S.lib.files);
  const vols = [...new Set(files.map((r) => (/^emulated\/\d+\//.test(r) ? r.split('/').slice(0, 2).join('/') : r.split('/')[0])))];
  const volOf = (d) => vols.find((v) => d === v || d.startsWith(v + '/')) || '';
  let cur = vols.length === 1 ? vols[0] : '';
  body.innerHTML = `<div class="crumbs" id="fbc"></div>${api.native ? `<button class="pill" id="fbsys" style="margin-bottom:8px">${ic('folder', 18)}Use Android’s file picker</button>` : ''}<label class="res" style="padding:6px 0"><input type="checkbox" id="fbsub" checked><div class="tt"><div class="t">Include subfolders</div></div></label><div id="fbl"></div>`;
  foot.classList.remove('hidden');
  foot.innerHTML = `<span class="mp" id="fbn" style="margin:0"></span><span class="grow"></span><button class="pill primary" id="fbgo">${esc(label)}</button>`;
  const sub = () => $('#fbsub', body).checked;
  const draw = () => {
    // breadcrumbs
    const crumbs = [{ n: 'Storage', d: '' }];
    if (cur) { const v = volOf(cur); crumbs.push({ n: volName(v), d: v }); let acc = v; for (const seg of cur.slice(v.length).split('/').filter(Boolean)) { acc += '/' + seg; crumbs.push({ n: seg, d: acc }); } }
    $('#fbc', body).innerHTML = crumbs.map((c, k) => `${k ? '<span>›</span>' : ''}<button class="crumb${k === crumbs.length - 1 ? ' cur' : ''}" data-d="${esc(c.d)}">${esc(c.n)}</button>`).join('');
    // children
    let kids = [], direct = 0;
    if (!cur) kids = vols.map((v) => ({ d: v, n: volName(v), c: files.filter((r) => r.startsWith(v + '/')).length }));
    else {
      const pre = cur + '/', m = new Map();
      for (const r of files) { if (!r.startsWith(pre)) continue; const rest = r.slice(pre.length), k = rest.indexOf('/'); if (k < 0) direct++; else { const n = rest.slice(0, k); m.set(n, (m.get(n) || 0) + 1); } }
      kids = [...m].map(([n, c]) => ({ d: pre + n, n, c })).sort((a, b) => a.n.localeCompare(b.n, undefined, { sensitivity: 'base', numeric: true }));
    }
    $('#fbl', body).innerHTML = (kids.length ? kids.map((k) => `<button class="res fold" data-open="${esc(k.d)}"><div class="cover sm" style="background:var(--card);display:grid;place-items:center">${ic('folder', '50%')}</div><div class="tt"><div class="t">${esc(k.n)}</div><div class="a">${k.c} song${k.c === 1 ? '' : 's'}</div></div><span class="go">${ic('forward', 22)}</span></button>`).join('')
      : `<div class="empty" style="padding:24px 0">${files.length ? 'No more folders in here.' : 'No music found yet. Use “Find music on this phone” in Settings.'}</div>`)
      + (cur && kids.length && direct ? `<div class="mp" style="margin:10px 0 0">${direct} song${direct === 1 ? '' : 's'} directly in this folder</div>` : '');
    $$('[data-open]', body).forEach((b) => (b.onclick = () => { cur = b.dataset.open; draw(); body.scrollTop = 0; }));
    $$('.crumb', body).forEach((b) => (b.onclick = () => { cur = b.dataset.d; draw(); }));
    const n = cur ? relsInFolder(cur, sub()).length : 0, go = $('#fbgo', foot);
    $('#fbn', foot).textContent = cur ? `${n} song${n === 1 ? '' : 's'} in “${cur.split('/').pop() === '0' ? 'Phone storage' : cur.split('/').pop()}”` : 'Open a folder to choose it';
    go.disabled = !n; go.style.opacity = n ? '' : '.4';
  };
  $('#fbsub', body).onchange = draw;
  const sys = $('#fbsys', body);
  if (sys) sys.onclick = async () => {
    const r = await api.pickFolder();
    if (!r || r.cancelled) return;
    if (r.error) { toast('Android’s picker isn’t available: ' + r.error.slice(0, 90)); return; }
    if (r.unsupported || !r.rel) { toast('Choose a folder in your phone storage or SD card'); return; }
    const hit = files.some((f) => f.startsWith(r.rel + '/'));
    if (!hit) { toast('No songs from that folder are in your library yet'); return; }
    cur = r.rel; draw();
  };
  $('#fbgo', foot).onclick = () => {
    if (!cur) return;
    const rels = relsInFolder(cur, sub()); if (!rels.length) return;
    const nm = cur.split('/').pop(); onConfirm(rels, /^\d+$/.test(nm) ? 'Phone storage' : nm);
  };
  draw();
}
function playlistFromFolder() {
  if (!Object.keys(S.lib.files).length) { toast('Find your music first (Settings → Find music on this phone)'); return; }
  openModal(`<div class="mh"><h2>Choose a folder</h2><button class="ib" data-close>${ic('close', 24)}</button></div>
    <div class="mbody" id="tabbody"></div><div class="mf hidden" id="mfoot"></div>`, (m) => {
    folderBrowser($('#tabbody', m), $('#mfoot', m), 'Create playlist', (rels, name) => {
      const pl = { id: uid(), name, icon: null, created: Date.now(), opened: Date.now(), sort: 'custom', songs: rels.map((r) => newSong(S.lib.files[r], r, true)) };
      S.lib.playlists.push(pl); save();
      closeModal(() => { openDetail({ type: 'playlist', id: pl.id }); toast(`Created “${name}” with ${rels.length} song${rels.length === 1 ? '' : 's'}`); if (S.lib.settings.autoArt) fillMissingArt(true); });
    });
  });
}
function tabFolders(body, foot, pl) {
  folderBrowser(body, foot, 'Add to playlist', (rels) => addRelsToPlaylist(pl, rels));
}
function tabPaste(body, foot, pl) {
  body.innerHTML = `<div class="mp">One song per line, like <i>Song name - Artist</i>. Playbox searches each one online for the cover, artist and album, then matches it to a song on your phone.</div><textarea class="inp" id="pl" placeholder="LUA NA PRAÇA&#10;From The Start - Prey&#10;HOMAGE FUNK"></textarea>`;
  foot.classList.remove('hidden');
  foot.innerHTML = `<span class="grow"></span><button class="pill primary" id="go">Search &amp; add</button>`;
  $('#go', foot).onclick = () => {
    const lines = $('#pl', body).value.split('\n').map((l) => l.replace(/^\s*\d+[.)]\s*/, '').trim()).filter(Boolean);
    if (!lines.length) return;
    if (busy()) return toast('Another job is running');
    closeModal(() => importLines(pl, lines));
  };
}
/* A result counts only if it covers the words of the wanted title (and one artist word, when given). */
function pickBest(q, results, artist) {
  if (!results || !results.length) return null;
  const strip = (s) => String(s || '').replace(/\(.*?\)|\[.*?\]/g, ' ');
  const qt = tokens(strip(q)), qa = tokens(artist || '');
  if (!qt.size) return null;
  for (const r of results.slice(0, 8)) {
    const rt = tokens(strip(r.title));
    let hit = 0; for (const t of qt) if (rt.has(t)) hit++;
    if (hit < qt.size || (!qa.size && rt.size !== qt.size) || [...rt].some((t) => /^\d+$/.test(t) && !qt.has(t))) continue;
    if (qa.size) { const ra = tokens(r.artist); let ah = 0; for (const t of qa) if (ra.has(t)) ah++; if (!ah) continue; }
    return r;
  }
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
    if ((i + 1) % 10 === 0) { refreshLiked(); save(); refreshUI(); }
  }
  refreshLiked(); save(); refreshUI();
  endTask(t, t.cancel ? 'Cancelled' : `Done · ${nofile} without a file, ${notfound} not found online`);
}

/* ================= scanning and art ================= */
const musicFolders = () => (S.lib.settings.musicFolders || []);
const folderTitle = (rel) => { const n = rel.split('/').pop(); return /^\d+$/.test(n) ? 'Phone storage' : n; };
/* Opens Android's folder chooser and saves the result as the music folder (or adds it to the list). */
async function pickMusicFolder(add) {
  const r = await api.pickFolder();
  if (!r || r.cancelled) return false;
  if (r.error) { toast('Android’s folder picker isn’t available: ' + r.error.slice(0, 90)); return false; }
  if (r.unsupported || !r.rel) { toast('Choose a folder in your phone storage or SD card'); return false; }
  const cur = add ? musicFolders() : [];
  let list = cur.some((f) => r.rel === f || r.rel.startsWith(f + '/')) ? cur : [...cur.filter((f) => !f.startsWith(r.rel + '/')), r.rel];
  S.lib.settings.musicFolders = list; save();
  return true;
}
function musicFolderSheet() {
  const fl = musicFolders();
  const items = [
    { label: 'Scan again', icon: 'refresh', act: () => scanFolder() },
    { label: 'Change music folder', icon: 'folder', act: async () => { if (await pickMusicFolder(false)) scanFolder(); } },
    { label: 'Add another folder', icon: 'plus', act: async () => { if (await pickMusicFolder(true)) scanFolder(); } }
  ];
  if (fl.length > 1) { items.push({ sep: true }); for (const f of fl) items.push({ label: `Remove “${folderTitle(f)}”`, icon: 'close', danger: true, act: () => { S.lib.settings.musicFolders = musicFolders().filter((x) => x !== f); save(); scanFolder(); } }); }
  openSheet({ title: 'Music folder', sub: fl.length ? fl.map(folderTitle).join(', ') : 'Not chosen yet', items });
}
async function scanFolder(silent) {
  if (busy()) { if (!silent) toast('Another job is running'); return; }
  if (!musicFolders().length) {
    if (silent) return;
    if (!(await pickMusicFolder(false))) return;
  }
  const known = {};
  for (const k of Object.keys(S.lib.files)) known[k] = S.lib.files[k].mtime;
  const t = startTask('Finding music on this phone');
  let res;
  try { res = await api.scan(t.id, known, musicFolders()); }
  catch (e) {
    endTask(t, 'Couldn’t read your music');
    if (!silent) toast(/perm/i.test(String(e && (e.message || e))) ? 'Allow access to music and audio, then try again' : 'Scan failed');
    return;
  }
  Object.assign(S.lib.files, res.updated);
  for (const pl of S.lib.playlists) for (const s of pl.songs) if (!s.cover && s.path && S.lib.files[s.path]) s.cover = S.lib.files[s.path].cover;
  if (!res.cancelled) { const present = new Set(res.present); for (const k of Object.keys(S.lib.files)) if (!present.has(k)) delete S.lib.files[k]; }
  buildIndex();
  const linked = relinkMissing();
  refreshLiked(); save(); refreshUI();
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
  if (api.startArt) { // background service: keeps going when the app is closed
    const r = await api.startArt(list.map(([k, m]) => ({ k, t: m.title, a: m.artist, d: m.duration || 0, y: ArtMatch.youtubeId(m.path) || '', q: ArtMatch.queries(m.title, m.artist) })));
    if (r && r.started) { const bt = startTask('Finding cover art online', list.length); bt.art = true; return; }
  }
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
    if ((i + 1) % 15 === 0) { save(); refreshUI(); }
  }
  save(); refreshUI();
  endTask(t, t.cancel ? 'Cancelled' : fails >= 3 ? 'Stopped — no internet' : `Added art for ${found} of ${list.length} songs`);
}
/* Applies the covers the background service found. Returns how many songs got art. */
function applyArt(data) {
  const res = (data && data.results) || {};
  const done = new Set(); // songs that really received a cover
  const put = (o, k) => { const v = res[k]; if (v && v.cover && !o.cover) { done.add(k); o.cover = v.cover; if (!o.album && v.album) o.album = v.album; } };
  for (const f of Object.values(S.lib.files)) if (!f.cover) put(f, norm(f.title + ' ' + f.artist));
  for (const pl of S.lib.playlists) for (const s of pl.songs) if (!s.cover) put(s, norm(s.title + ' ' + s.artist));
  return done.size;
}
async function finishArt() {
  const st = await api.artStatus();
  let data = null; try { data = st.json ? JSON.parse(st.json) : null; } catch {}
  const found = applyArt(data);
  save(); refreshUI(); buildIndex();
  const t = S.task && S.task.art ? S.task : null;
  const total = (data && data.total) || 0;
  const msg = !data ? 'Cover art finished' : data.cancelled ? 'Cancelled' : data.offline ? 'Stopped — no internet' : `Added art for ${found} of ${total} songs`;
  if (t) endTask(t, msg); else if (!silentArt) toast(msg);
  if (data && data.finished) api.artClear();
}
const silentArt = true;
if (api.onArt) api.onArt((p) => {
  if (!p.finished) { const t = S.task; if (t && !t.finished && t.art) updateTask(t, p.done, p.label, p.total); return; }
  finishArt();
});
/* On start: pick up covers found while the app was closed, or re-attach to a job that is still running. */
async function resumeArt() {
  if (!api.artStatus) return;
  const st = await api.artStatus();
  let data = null; try { data = st.json ? JSON.parse(st.json) : null; } catch {}
  if (st.running) {
    if (!busy()) { const t = startTask('Finding cover art online', (data && data.total) || 0); t.art = true; updateTask(t, (data && data.done) || 0, ''); }
    return;
  }
  if (!data) return;
  const found = applyArt(data);
  if (found) { save(); refreshUI(); toast(`Added art for ${found} songs`); }
  if (data.finished) api.artClear();
}
/* ================= playback ================= */
function buildOrder(first) {
  const n = S.queue.length, idx = [...Array(n).keys()];
  if (!S.lib.settings.shuffle) { S.order = idx; return first; }
  const rest = idx.filter((i) => i !== first);
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  S.order = [first, ...rest];
  return 0;
}
function playList(songs, idx, ctx, name) {
  if (!songs.length) return;
  S.playCtx = ctx || null; S.playName = name || '';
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
      audio.src = api.fileUrl(songFile(s));
      audio.play().catch(() => {});
      onSongChange();
      if (skipped) toast(`Skipped ${skipped} song${skipped > 1 ? 's' : ''} without a file`);
      return;
    }
    skipped++; pos += dir;
  }
  audio.pause();
  toast('No playable file here. Long-press a song to link a file');
}
function next(manual) {
  if (!S.order.length) return;
  let p = S.pos + 1;
  if (p >= S.order.length) {
    if (manual || S.lib.settings.repeat === 'all') { if (S.lib.settings.shuffle) p = buildOrder(Math.floor(Math.random() * S.queue.length)); else p = 0; }
    else { audio.pause(); audio.currentTime = 0; return; }
  }
  playPos(p, 1);
}
function prev() {
  if (!S.order.length) return;
  if (audio.currentTime > 3 || S.pos <= 0) { audio.currentTime = 0; return; }
  playPos(S.pos - 1, -1);
}
function togglePlay() {
  if (!curSong()) return;
  audio.paused ? audio.play().catch(() => {}) : audio.pause();
}
function toggleShuffle() {
  S.lib.settings.shuffle = !S.lib.settings.shuffle;
  toast('Shuffle ' + (S.lib.settings.shuffle ? 'on' : 'off'));
  if (S.order.length) S.pos = buildOrder(S.order[S.pos]);
  updateShuffleBtn(); save(); renderNP();
}
function cycleRepeat() { const m = S.lib.settings; m.repeat = m.repeat === 'off' ? 'all' : m.repeat === 'all' ? 'one' : 'off'; updateRepeatBtn(); save(); toast(m.repeat === 'off' ? 'Repeat off' : m.repeat === 'all' ? 'Repeat all' : 'Repeat this song'); }
audio.addEventListener('ended', () => { if (S.lib.settings.repeat === 'one') { audio.currentTime = 0; audio.play(); } else next(false); });
audio.addEventListener('play', onPlayState);
audio.addEventListener('pause', onPlayState);
let errRun = 0;
audio.addEventListener('playing', () => { errRun = 0; });
audio.addEventListener('error', () => {
  if (!audio.getAttribute('src')) return;
  if (++errRun > 3 || errRun >= S.queue.length) { errRun = 0; audio.removeAttribute('src'); audio.load(); toast('Can’t play these files'); return; } // stop instead of skipping forever
  toast('Can’t play this file, skipping'); setTimeout(() => next(true), 700);
});
audio.addEventListener('timeupdate', () => { if (!S.seeking) updateSeek(); });
audio.addEventListener('durationchange', updateSeek);

function notifyNative() {
  const s = curSong();
  if (!s) return api.stopNowPlaying();
  const cover = s.cover && !/^(https?:|data:)/.test(s.cover) && S.coversDir ? S.coversDir + '/' + s.cover : '';
  api.nowPlaying({ title: s.title, artist: s.artist, playing: !audio.paused, cover });
}
function onPlayState() { updatePlayBtns(); updateBigPlay(); notifyNative(); $$('.sc .eq').forEach((e) => e.classList.toggle('paused', audio.paused)); }
function onSongChange() {
  updatePlayerUI(); renderNP(); notifyNative();
  $$('.song').forEach((r) => { const L = S.lists[r.dataset.root], s = L && L.shown[+r.dataset.i]; r.classList.toggle('playing', !!(s && curSong() && s.id === curSong().id)); });
  const s = curSong();
  if ('mediaSession' in navigator && s) {
    const u = coverUrl(s.cover);
    try { navigator.mediaSession.metadata = new MediaMetadata({ title: s.title, artist: s.artist, album: s.album, artwork: u ? [{ src: u }] : [] }); } catch {}
  }
  if (S.tab === 'home' || S.tab === 'library') renderPageSoft();
}
let softT = null;
function renderPageSoft() { clearTimeout(softT); softT = setTimeout(renderPage, 120); }
if ('mediaSession' in navigator) {
  const h = (n, f) => { try { navigator.mediaSession.setActionHandler(n, f); } catch {} };
  h('play', () => audio.play()); h('pause', () => audio.pause()); h('previoustrack', prev); h('nexttrack', () => next(true));
}
api.onMedia((a) => { if (a === 'toggle') togglePlay(); else if (a === 'next') next(true); else if (a === 'prev') prev(); });

/* ================= player UI ================= */
function setRange(el, pct) { el.style.setProperty('--p', pct + '%'); }
function updateSeek() {
  const d = audio.duration || (curSong() && curSong().duration) || 0;
  const c = audio.currentTime || 0;
  $('#tCur').textContent = fmtTime(c); $('#tDur').textContent = fmtTime(d);
  const v = d ? (c / d) * 1000 : 0;
  if (!S.seeking) { $('#seek').value = v; setRange($('#seek'), v / 10); }
  $('#mBar').style.width = v / 10 + '%';
}
function updatePlayBtns() {
  $('#bPlay').innerHTML = ic(audio.paused ? 'play' : 'pause', 34);
  $('#mPlay').innerHTML = ic(audio.paused ? 'play' : 'pause', 32);
}
function updateShuffleBtn() { $('#bShuffle').classList.toggle('on', !!S.lib.settings.shuffle); }
function updateRepeatBtn() { const r = S.lib.settings.repeat; $('#bRepeat').innerHTML = ic(r === 'one' ? 'repeat1' : 'repeat', 26); $('#bRepeat').classList.toggle('on', r !== 'off'); }
function likeIcon(on, size) { return ic(on ? 'checkCircle' : 'plusCircle', size); }
async function updatePlayerUI() {
  const s = curSong();
  document.body.classList.toggle('has-mini', !!s);
  $('#mini').classList.toggle('hidden', !s);
  $('#mCover').innerHTML = s ? coverHTML(s.cover, 'mini') : '';
  $('#mTitle').textContent = s ? s.title : '';
  $('#mArtist').textContent = s ? s.artist : '';
  const liked = !!(s && isLiked(s));
  $('#mLike').innerHTML = likeIcon(liked, 28);
  $('#npLike').innerHTML = likeIcon(liked, 30);
  $('#npLike').classList.toggle('on', liked);
  updatePlayBtns(); updateSeek(); updateBigPlay();
  if (s) {
    const c = (await dominant(s.cover, 0.45)) || hueColor(s.title, 26);
    if (curSong() === s) { $('#mini').style.setProperty('--mc', c); $('#np').style.setProperty('--npc', (await dominant(s.cover, 0.75)) || hueColor(s.title, 36)); }
  }
}
function renderNP() {
  const s = curSong();
  if (!s) return;
  $('#npCover').innerHTML = coverHTML(s.cover, 'big');
  $('#npTitle').textContent = s.title;
  $('#npArtist').textContent = s.artist;
  $('#npFrom').textContent = S.playName || 'Your library';
  const upcoming = S.order.slice(S.pos + 1, S.pos + 12).map((qi, k) => ({ s: S.queue[qi], pos: S.pos + 1 + k }));
  $('#npQueue').innerHTML = upcoming.length ? `<h4>Next in queue</h4>${upcoming.map((u) => `<div class="q-item" data-pos="${u.pos}">${coverHTML(u.s.cover, 'sm')}<div class="tt"><div class="t">${esc(u.s.title)}</div><div class="a">${esc(u.s.artist)}</div></div></div>`).join('')}` : '';
}
let npOpen = false;
function openNowPlaying() {
  if (!curSong() || npOpen) return;
  npOpen = true; renderNP(); updateSeek();
  $('#np').classList.remove('hidden');
  pushLayer(() => { npOpen = false; $('#np').classList.add('hidden'); });
}
$('#npClose').onclick = () => backOne();
$('#npQueue').addEventListener('click', (e) => { const q = e.target.closest('.q-item'); if (q) playPos(+q.dataset.pos, 1); });
$('#npMore').onclick = () => { const s = curSong(); if (s) songSheet(s, 'np'); };
$('#mini .mini-main').addEventListener('click', (e) => { if (!e.target.closest('button')) openNowPlaying(); });
$('#mPlay').onclick = togglePlay;
$('#mLike').onclick = () => { const s = curSong(); if (s) toggleLike(s); };
$('#mDevice').onclick = () => toast('Playing on this phone');
$('#npLike').onclick = () => { const s = curSong(); if (s) toggleLike(s); };
(function swipe() {
  const el = $('#mini'); let x0 = 0, y0 = 0;
  el.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  el.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) dx < 0 ? next(true) : prev();
  });
})();

/* ================= controls wiring ================= */
$$('[data-ic]').forEach((el) => { el.innerHTML = ic(el.dataset.ic, el.dataset.size ? +el.dataset.size : 24); });
$('#bPlay').onclick = togglePlay;
$('#bNext').onclick = () => next(true);
$('#bPrev').onclick = prev;
/* Swipe left/right on the now-playing art = next / previous track */
(function swipeCover() {
  const el = $('#npCover');
  let x0 = 0, y0 = 0, t0 = 0, active = false;
  el.addEventListener('touchstart', (e) => {
    const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; t0 = Date.now(); active = true;
  }, { passive: true });
  el.addEventListener('touchend', (e) => {
    if (!active) return; active = false;
    const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0, dt = Date.now() - t0;
    if (dt < 600 && Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      if (dx < 0) next(true); else prev();
    }
  }, { passive: true });
})();
$('#bShuffle').onclick = toggleShuffle;
$('#bRepeat').onclick = cycleRepeat;
const seek = $('#seek');
seek.addEventListener('input', () => { S.seeking = true; setRange(seek, seek.value / 10); const d = audio.duration || 0; $('#tCur').textContent = fmtTime((seek.value / 1000) * d); });
seek.addEventListener('change', () => { const d = audio.duration || 0; if (d) audio.currentTime = (seek.value / 1000) * d; S.seeking = false; });
function applyTheme() { document.documentElement.dataset.theme = S.lib.settings.theme; const m = $('meta[name=theme-color]'); if (m) m.content = S.lib.settings.theme === 'light' ? '#ffffff' : '#000000'; }

/* ================= startup ================= */
async function init() {
  const paths = await api.paths();
  S.coversDir = paths.covers;
  S.local = await api.getLocal();
  if (!S.local.musicFolder) S.local = await api.setLocal({ musicFolder: '/storage' });
  const saved = await api.loadLib();
  const base = defaultLib();
  S.lib = Object.assign(base, saved || {});
  S.lib.settings = Object.assign(defaultLib().settings, (saved && saved.settings) || {});
  // One time: forget song covers saved by the old, loose matching; the next scan and lookup rebuild them.
  if (saved && !saved.coverFix) {
    for (const f of Object.values(S.lib.files)) { f.cover = null; f.mtime = 0; }
    for (const pl of S.lib.playlists) for (const s of pl.songs) s.cover = null;
    if (api.artClear) await api.artClear();
  }
  S.lib.coverFix = 1; save();
  if (!S.lib.playlists.find((p) => p.id === 'liked')) S.lib.playlists.unshift(defaultLib().playlists[0]);
  if (S.lib.settings.coverFix !== 2) { // older scans could give unrelated songs the same cover: re-read every file once
    for (const f of Object.values(S.lib.files || {})) f.mtime = 0;
    S.lib.settings.coverFix = 2; saveNow();
  }
  applyTheme(); buildIndex(); refreshLiked();
  updateShuffleBtn(); updateRepeatBtn(); updatePlayBtns();
  drawTabs(); renderPage();
  if (!Object.keys(S.lib.files).length) {
    openModal(`<div class="mh"><h2>Welcome to Playbox</h2></div><div class="mbody"><p class="mp" style="font-size:16px;margin-top:10px">Playbox plays the songs stored on your phone. Choose the folder that holds your music and it will read the songs, tags and covers from there only. You can change the folder any time in Settings.</p></div>
      <div class="mf"><button class="pill" data-close>Later</button><span class="grow"></span><button class="pill primary" id="firstScan">${ic('folder', 16)}Choose music folder</button></div>`, (m) => {
      $('#firstScan', m).onclick = () => closeModal(() => scanFolder());
    });
  } else setTimeout(() => scanFolder(true), 900);
  resumeArt();
}
init();
