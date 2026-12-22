const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const mm = require('music-metadata');
const { downloadFromLink } = require('./lib/linkdl');

const AUDIO_EXT = new Set(['.mp3', '.m4a', '.flac', '.wav', '.ogg', '.opus', '.aac', '.wma', '.webm']);
const AUDIO_FILTER = [{ name: 'Audio files', extensions: ['mp3', 'm4a', 'flac', 'wav', 'ogg', 'opus', 'aac', 'wma', 'webm'] }];
const IMAGE_FILTER = [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp'] }];

let win = null;
const cancelled = new Set();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- local (per-PC) settings and data folder ---------- */
const localFile = () => path.join(app.getPath('userData'), 'local.json');
function getLocal() {
  try { return JSON.parse(fs.readFileSync(localFile(), 'utf8')); } catch { return {}; }
}
function setLocal(patch) {
  const v = Object.assign(getLocal(), patch);
  fs.mkdirSync(path.dirname(localFile()), { recursive: true });
  fs.writeFileSync(localFile(), JSON.stringify(v));
  return v;
}
function dataDir() {
  const d = getLocal().dataDir;
  if (d && fs.existsSync(d)) return d;
  return app.getPath('userData');
}
const libFile = () => path.join(dataDir(), 'library.json');
function coversDir() {
  const d = path.join(dataDir(), 'covers');
  fs.mkdirSync(d, { recursive: true });
  return d;
}
function writeLib(data) {
  const f = libFile();
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = f + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data));
  fs.renameSync(tmp, f);
}

/* ---------- covers ---------- */
function saveCoverBuf(buf, fmt) {
  const h = crypto.createHash('md5').update(buf).digest('hex');
  const ext = /png/i.test(fmt || '') ? '.png' : /webp/i.test(fmt || '') ? '.webp' : '.jpg';
  const name = h + ext;
  const f = path.join(coversDir(), name);
  if (!fs.existsSync(f)) fs.writeFileSync(f, buf);
  return name;
}

/* ---------- window ---------- */
function createWindow() {
  win = new BrowserWindow({
    width: 1400, height: 850, minWidth: 900, minHeight: 600,
    frame: false, backgroundColor: '#000000', title: 'Playbox', icon: path.join(__dirname, 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, nodeIntegration: false, sandbox: false
    }
  });
  win.setMenuBarVisibility(false);
  win.webContents.on('preload-error', (e, p, err) => dialog.showErrorBox('Preload error', String(err && err.stack || err)));
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && (input.key === 'F12' || (input.control && input.shift && input.key.toLowerCase() === 'i'))) win.webContents.toggleDevTools();
  });
  win.webContents.on('context-menu', (e, p) => {
    if (p.isEditable) Menu.buildFromTemplate([{ role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }]).popup({ window: win });
  });
  win.loadFile('index.html');
  win.on('closed', () => { win = null; });
}
app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());

ipcMain.on('win:min', () => win && win.minimize());
ipcMain.on('win:max', () => { if (!win) return; win.isMaximized() ? win.unmaximize() : win.maximize(); });
ipcMain.on('win:close', () => win && win.close());

/* ---------- library storage ---------- */
ipcMain.handle('lib:load', () => {
  try { return JSON.parse(fs.readFileSync(libFile(), 'utf8')); } catch { return null; }
});
ipcMain.handle('lib:save', (e, data) => { try { writeLib(data); return true; } catch { return false; } });
ipcMain.on('lib:saveSync', (e, data) => { try { writeLib(data); } catch {} e.returnValue = true; });
ipcMain.handle('app:paths', () => ({ dataDir: dataDir(), covers: coversDir() }));
ipcMain.handle('local:get', () => getLocal());
ipcMain.handle('local:set', (e, patch) => setLocal(patch || {}));

ipcMain.handle('app:setDataDir', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Choose a folder for your playlists (a cloud-synced folder works)', properties: ['openDirectory', 'createDirectory'] });
  if (r.canceled || !r.filePaths[0]) return false;
  const target = r.filePaths[0];
  const oldDir = dataDir();
  if (path.resolve(target) !== path.resolve(oldDir)) {
    try {
      if (!fs.existsSync(path.join(target, 'library.json')) && fs.existsSync(path.join(oldDir, 'library.json'))) {
        fs.copyFileSync(path.join(oldDir, 'library.json'), path.join(target, 'library.json'));
        const oc = path.join(oldDir, 'covers');
        if (fs.existsSync(oc)) fs.cpSync(oc, path.join(target, 'covers'), { recursive: true });
      }
    } catch {}
  }
  setLocal({ dataDir: target });
  return true;
});

/* ---------- dialogs ---------- */
ipcMain.handle('dialog:folder', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Choose your music folder', properties: ['openDirectory'] });
  return r.canceled ? null : r.filePaths[0];
});
ipcMain.handle('dialog:audio', async (e, { multi, title }) => {
  const r = await dialog.showOpenDialog(win, {
    title: title || 'Choose audio files', filters: AUDIO_FILTER,
    properties: multi ? ['openFile', 'multiSelections'] : ['openFile']
  });
  return r.canceled ? [] : r.filePaths;
});
ipcMain.handle('dialog:image', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Choose a playlist icon', filters: IMAGE_FILTER, properties: ['openFile'] });
  if (r.canceled || !r.filePaths[0]) return null;
  try {
    const buf = fs.readFileSync(r.filePaths[0]);
    return saveCoverBuf(buf, path.extname(r.filePaths[0]));
  } catch { return null; }
});
ipcMain.on('file:show', (e, p) => { try { shell.showItemInFolder(p); } catch {} });

/* ---------- scanning and tags ---------- */
async function walk(dir, out) {
  let ents = [];
  try { ents = await fs.promises.readdir(dir, { withFileTypes: true }); } catch { return; }
  for (const ent of ents) {
    if (ent.name.startsWith('.')) continue;
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) await walk(p, out);
    else if (AUDIO_EXT.has(path.extname(ent.name).toLowerCase())) out.push(p);
  }
}
// An image with the same name as the song, in the same folder.
function sideCover(file) {
  const stem = file.slice(0, file.length - path.extname(file).length);
  for (const ext of ['.jpg', '.jpeg', '.png', '.webp']) {
    try { return saveCoverBuf(fs.readFileSync(stem + ext), ext); } catch {}
  }
  return null;
}
async function readTags(file) {
  let title = path.basename(file, path.extname(file));
  let artist = '', album = '', duration = 0, cover = null, mtime = 0;
  try { mtime = (await fs.promises.stat(file)).mtimeMs; } catch {}
  try {
    const m = await mm.parseFile(file, { skipPostHeaders: true });
    if (m.common.title) title = m.common.title;
    artist = m.common.artist || '';
    album = m.common.album || '';
    duration = m.format.duration || 0;
    const pic = mm.selectCover(m.common.picture);
    if (pic && pic.data) cover = saveCoverBuf(Buffer.from(pic.data), pic.format);
  } catch {}
  if (!cover) cover = sideCover(file);
  return { title, artist, album, duration, cover, mtime };
}
function send(channel, payload) { if (win && !win.isDestroyed()) win.webContents.send(channel, payload); }

ipcMain.on('task:cancel', (e, id) => cancelled.add(id));

ipcMain.handle('scan:folder', async (e, { taskId, folder, known }) => {
  const files = [];
  send('progress', { taskId, done: 0, total: 0, label: 'Looking for music files…' });
  await walk(folder, files);
  const total = files.length;
  const updated = {}, present = [];
  let done = 0;
  const queue = files.slice();
  send('progress', { taskId, done: 0, total, label: 'Reading tags' });
  async function worker() {
    while (queue.length && !cancelled.has(taskId)) {
      const f = queue.shift();
      const rel = path.relative(folder, f).split(path.sep).join('/');
      try {
        const st = await fs.promises.stat(f);
        present.push(rel);
        if (!(known && known[rel] && known[rel] === st.mtimeMs)) updated[rel] = await readTags(f);
      } catch {}
      done++;
      if (done % 5 === 0 || done === total) send('progress', { taskId, done, total, label: rel });
    }
  }
  await Promise.all([worker(), worker(), worker(), worker()]);
  const wasCancelled = cancelled.delete(taskId);
  return { updated, present, cancelled: wasCancelled };
});

ipcMain.handle('tags:read', async (e, { taskId, paths }) => {
  const out = [];
  let done = 0;
  for (const p of paths) {
    if (cancelled.has(taskId)) break;
    const t = await readTags(p);
    out.push(Object.assign({ path: p }, t));
    done++;
    send('progress', { taskId, done, total: paths.length, label: path.basename(p) });
  }
  cancelled.delete(taskId);
  return out;
});

/* ---------- online metadata (iTunes + Deezer, no keys needed) ---------- */
async function fetchTimeout(url, ms = 8000) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, { signal: c.signal, headers: { 'User-Agent': 'Playbox/1.0' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r;
  } finally { clearTimeout(t); }
}
async function searchItunes(q, n = 8) {
  const r = await fetchTimeout(`https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=music&entity=song&limit=${n}`);
  const j = await r.json();
  return (j.results || []).map((x) => ({
    source: 'iTunes', title: x.trackName, artist: x.artistName, album: x.collectionName,
    duration: (x.trackTimeMillis || 0) / 1000, art: (x.artworkUrl100 || '').replace('100x100bb', '600x600bb')
  }));
}
async function searchDeezer(q, n = 8) {
  const r = await fetchTimeout(`https://api.deezer.com/search?q=${encodeURIComponent(q)}&limit=${n}`);
  const j = await r.json();
  return (j.data || []).map((x) => ({
    source: 'Deezer', title: x.title, artist: x.artist && x.artist.name, album: x.album && x.album.title,
    duration: x.duration || 0, art: x.album && (x.album.cover_big || x.album.cover_medium)
  }));
}
ipcMain.handle('meta:search', async (e, { q, mode }) => {
  q = (q || '').trim();
  if (!q) return { results: [], error: null };
  let error = null;
  const safe = async (fn) => { try { return await fn(q); } catch (err) { error = (err && err.message) || 'network'; return []; } };
  let results = [];
  if (mode === 'bulk') {
    // Deezer first for bulk runs: iTunes limits about 20 requests per minute.
    results = await safe(searchDeezer);
    if (!results.length) { results = await safe(searchItunes); await sleep(150); }
  } else {
    const [a, b] = await Promise.all([safe(searchItunes), safe(searchDeezer)]);
    const seen = new Set();
    for (const r of [...a, ...b]) {
      const k = ((r.title || '') + '|' + (r.artist || '')).toLowerCase();
      if (!seen.has(k)) { seen.add(k); results.push(r); }
    }
  }
  results = results.filter((r) => r.title);
  return { results, error: results.length ? null : error };
});
ipcMain.handle('meta:art', async (e, url) => {
  if (!url) return null;
  try {
    const r = await fetchTimeout(url, 10000);
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length < 500) return null;
    return saveCoverBuf(buf, r.headers.get('content-type') || 'jpg');
  } catch { return null; }
});

/* ---------- "About the artist" (Deezer) ---------- */
ipcMain.handle('meta:artist', async (e, full) => {
  const key = (s) => String(s).normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
  const first = String(full).split(/,|&|;|\/| feat\.? | ft\.? | x /i)[0];
  try {
    for (const name of new Set([full, first].map((n) => n.trim()).filter(Boolean))) {
      const r = await fetchTimeout(`https://api.deezer.com/search/artist?q=${encodeURIComponent(name)}&limit=5`);
      const hit = ((await r.json()).data || []).find((a) => key(a.name) === key(name));
      if (hit) return { name: hit.name, picture: hit.picture_big, fans: hit.nb_fan || 0, albums: hit.nb_album || 0 };
    }
    return null;
  } catch { return { error: true }; }
});

/* ---------- playlist export / import ---------- */
const safeName = (s) => String(s || 'playlist').replace(/[^\w\- ]+/g, '').trim() || 'playlist';
/* ---------- paste-a-link bulk downloader ---------- */
ipcMain.handle('linkdl:run', async (e, { taskId, url, mode, folder }) => {
  try {
    fs.mkdirSync(folder, { recursive: true });
    const result = await downloadFromLink(
      url, folder, mode,
      () => cancelled.has(taskId),
      (ev) => send('progress', { taskId, done: ev.done, total: ev.total, label: ev.label })
    );
    cancelled.delete(taskId);
    return { ok: true, ...result };
  } catch (err) {
    cancelled.delete(taskId);
    return { ok: false, error: String((err && err.message) || err) };
  }
});

ipcMain.handle('playlist:export', async (e, pl) => {
  const r = await dialog.showSaveDialog(win, {
    defaultPath: `${safeName(pl.name)}.playbox.json`,
    filters: [{ name: 'Playbox playlist', extensions: ['json'] }]
  });
  if (r.canceled || !r.filePath) return false;
  const covers = {};
  const names = new Set([pl.icon, ...pl.songs.map((s) => s.cover)].filter((n) => n && !/^https?:/.test(n)));
  for (const n of names) {
    try { covers[n] = fs.readFileSync(path.join(coversDir(), n)).toString('base64'); } catch {}
  }
  fs.writeFileSync(r.filePath, JSON.stringify({ playbox: 1, playlist: pl, covers }));
  return true;
});
ipcMain.handle('playlist:import', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Import a playlist', filters: [{ name: 'Playbox playlist', extensions: ['json'] }], properties: ['openFile'] });
  if (r.canceled || !r.filePaths[0]) return null;
  try {
    const j = JSON.parse(fs.readFileSync(r.filePaths[0], 'utf8'));
    if (!j || !j.playlist) return null;
    for (const [name, b64] of Object.entries(j.covers || {})) {
      const f = path.join(coversDir(), path.basename(name));
      if (!fs.existsSync(f)) fs.writeFileSync(f, Buffer.from(b64, 'base64'));
    }
    return j.playlist;
  } catch { return null; }
});
