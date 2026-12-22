// Paste-a-link bulk downloader: direct file links, Google Drive (file or folder),
// MediaFire (file or folder). Downloads everything found, then either keeps only
// audio files or deletes the non-audio ones, depending on `mode`.
const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');
const { pipeline } = require('stream/promises');

const AUDIO_EXT = new Set(['.mp3', '.m4a', '.flac', '.wav', '.ogg', '.opus', '.aac', '.wma', '.webm']);

const PARALLEL = 6;

function get(url, redirects = 8) {
  return new Promise((resolve, reject) => {
    const lib = url.startsWith('https') ? https : http;
    const req = lib.get(url, { headers: { 'User-Agent': 'Mozilla/5.0 Playbox' } }, (res) => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && redirects > 0) {
        res.resume();
        return resolve(get(new URL(res.headers.location, url).toString(), redirects - 1));
      }
      res.finalUrl = url;
      resolve(res);
    });
    req.on('error', reject);
    req.setTimeout(30000, () => req.destroy(new Error('Connection timed out')));
  });
}
async function getText(url) {
  const res = await get(url);
  if (res.statusCode >= 400) { res.resume(); throw new Error(`HTTP ${res.statusCode}`); }
  const chunks = [];
  for await (const c of res) chunks.push(c);
  return Buffer.concat(chunks).toString('utf8');
}
const sanitize = (n) => String(n).replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').slice(-180);
const isAudio = (n) => AUDIO_EXT.has(path.extname(n || '').toLowerCase());
const decode = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
const unescapeHtml = (s) => s.replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n)).replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

function filenameFrom(res) {
  const cd = res.headers['content-disposition'] || '';
  let m = /filename\*=UTF-8''([^;\n]+)/i.exec(cd);
  if (m) return decode(m[1].trim());
  m = /filename="?([^";\n]+)"?/i.exec(cd);
  if (m) return Buffer.from(m[1], 'latin1').toString('utf8');
  return '';
}

// Returns 'saved', 'exists' or 'notAudio'. Throws on a failed download.
async function downloadToFile(url, destDir, suggested, isCancelled, reserved) {
  const res = await get(url);
  if (res.statusCode >= 400) { res.resume(); throw new Error(`HTTP ${res.statusCode}`); }
  const header = filenameFrom(res);
  if (!header && /text\/html/i.test(res.headers['content-type'] || '')) {
    res.destroy();
    throw new Error('Got a web page instead of a file (is it shared publicly?)');
  }
  const name = sanitize(header || suggested || decode(path.basename(new URL(res.finalUrl).pathname)) || 'file-' + Date.now());
  if (!isAudio(name)) { res.destroy(); return 'notAudio'; }
  const size = +res.headers['content-length'] || 0;
  const ext = path.extname(name), stem = name.slice(0, -ext.length);
  let dest = path.join(destDir, name);
  for (let n = 2; reserved.has(dest.toLowerCase()) || fs.existsSync(dest); n++) {
    if (!reserved.has(dest.toLowerCase()) && size && fs.statSync(dest).size === size) { res.destroy(); return 'exists'; }
    dest = path.join(destDir, `${stem} (${n})${ext}`);
  }
  reserved.add(dest.toLowerCase());
  const part = dest + '.part';
  const timer = setInterval(() => { if (isCancelled()) res.destroy(new Error('Cancelled')); }, 300);
  try {
    await pipeline(res, fs.createWriteStream(part));
    fs.renameSync(part, dest);
    return 'saved';
  } catch (e) {
    fs.rmSync(part, { force: true });
    throw e;
  } finally { clearInterval(timer); }
}

/* ---------- Google Drive ---------- */
const driveFileUrl = (id) => `https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`;
const driveIdFromUrl = (url) => (/\/file\/d\/([\w-]+)/.exec(url) || /[?&]id=([\w-]+)/.exec(url) || [])[1];
const driveFolderId = (url) => (/\/folders\/([\w-]+)/.exec(url) || /folderview\?(?:.*&)?id=([\w-]+)/.exec(url) || [])[1];

// The "embedded folder view" is a plain HTML list of a public folder's contents.
function parseDriveFolder(html) {
  return html.split('class="flip-entry"').slice(1).map((block) => {
    const href = (/href="([^"]+)"/.exec(block) || [])[1] || '';
    const name = unescapeHtml((/class="flip-entry-title">([^<]*)</.exec(block) || [])[1] || '');
    const folder = driveFolderId(href);
    return { id: folder || driveIdFromUrl(unescapeHtml(href)), name, folder: !!folder };
  }).filter((it) => it.id);
}
async function listDriveFolder(id, seen = new Set()) {
  if (seen.has(id)) return [];
  seen.add(id);
  const files = [];
  for (const it of parseDriveFolder(await getText(`https://drive.google.com/embeddedfolderview?id=${id}`))) {
    if (it.folder) files.push(...await listDriveFolder(it.id, seen));
    else files.push({ name: it.name, url: driveFileUrl(it.id) });
  }
  return files;
}

/* ---------- MediaFire ---------- */
const mediafireFolderKey = (url) => (/mediafire\.com\/(?:folder\/|\?sharekey=)(\w+)/.exec(url) || [])[1];
async function mediafireContent(key, type) {
  const all = [];
  for (let chunk = 1; ; chunk++) {
    const json = JSON.parse(await getText(`https://www.mediafire.com/api/1.5/folder/get_content.php?folder_key=${key}&content_type=${type}&chunk=${chunk}&response_format=json`));
    const c = json.response && json.response.folder_content;
    if (!c) throw new Error('Could not list that MediaFire folder.');
    all.push(...(c[type] || []));
    if (c.more_chunks !== 'yes') return all;
  }
}
async function listMediafireFolder(key, seen = new Set()) {
  if (seen.has(key)) return [];
  seen.add(key);
  const files = (await mediafireContent(key, 'files'))
    .filter((f) => f.links && f.links.normal_download)
    .map((f) => ({ name: f.filename, page: f.links.normal_download }));
  for (const d of await mediafireContent(key, 'folders')) files.push(...await listMediafireFolder(d.folderkey, seen));
  return files;
}
// A MediaFire "download link" is a web page; the real file address is inside it.
async function mediafireDirectLink(pageUrl) {
  const html = await getText(pageUrl);
  const scrambled = /data-scrambled-url="([^"]+)"/.exec(html);
  if (scrambled) return Buffer.from(scrambled[1], 'base64').toString('utf8');
  const m = /href="(https?:\/\/download\d*\.mediafire\.com\/[^"]+)"/.exec(html);
  if (!m) throw new Error('No download button found on the MediaFire page.');
  return m[1];
}

/* ---------- main entry ---------- */
async function targetsFor(url) {
  if (/drive\.google\.com|drive\.usercontent\.google\.com/.test(url)) {
    const folder = driveFolderId(url);
    if (folder) {
      const files = await listDriveFolder(folder);
      if (!files.length) throw new Error('No files found. Share the folder as "Anyone with the link".');
      return files;
    }
    const id = driveIdFromUrl(url);
    if (!id) throw new Error('No file or folder id in that Google Drive link.');
    return [{ url: driveFileUrl(id) }];
  }
  if (/mediafire\.com/.test(url) && !/\/\/download\d*\./.test(url)) {
    const key = mediafireFolderKey(url);
    return key ? listMediafireFolder(key) : [{ page: url }];
  }
  return [{ url }];
}

// progress(ev): ev = { phase: 'listing'|'downloading', done, total, label }
async function downloadFromLink(input, destDir, mode, isCancelled, progress) {
  fs.mkdirSync(destDir, { recursive: true });
  const links = [...new Set(String(input).match(/https?:\/\/[^\s<>"',]+/g) || [])];
  if (!links.length) throw new Error('Paste at least one link starting with http:// or https://');

  const targets = [], errors = [];
  for (let i = 0; i < links.length && !isCancelled(); i++) {
    progress({ phase: 'listing', done: 0, total: 0, label: `Reading link ${i + 1} of ${links.length}…` });
    try { targets.push(...await targetsFor(links[i])); } catch (e) { errors.push(e.message); }
  }
  // Skip files already known by name to be non-audio, so they are never downloaded.
  const queue = targets.filter((t) => !t.name || isAudio(t.name));
  const total = queue.length;
  let done = 0, kept = 0, existing = 0, next = 0;
  const reserved = new Set();
  progress({ phase: 'downloading', done, total, label: '' });

  const worker = async () => {
    while (next < total && !isCancelled()) {
      const t = queue[next++];
      try {
        const url = t.url || await mediafireDirectLink(t.page);
        const r = await downloadToFile(url, destDir, t.name, isCancelled, reserved);
        if (r === 'saved') kept++;
        if (r === 'exists') existing++;
      } catch (e) { if (!isCancelled()) errors.push(e.message); }
      progress({ phase: 'downloading', done: ++done, total, label: t.name || '' });
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  return { total, kept, existing, failed: errors.length, firstError: errors[0] || '', cancelled: isCancelled() };
}

module.exports = { downloadFromLink, parseDriveFolder };
