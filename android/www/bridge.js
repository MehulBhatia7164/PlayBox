'use strict';
/* Playbox bridge: replaces the Electron preload. On Android it talks to the native
   "Playbox" plugin (MediaStore scan, storage, HTTP). In a normal browser it falls back
   to a small demo library so the UI can be previewed. */
(function () {
  const cap = window.Capacitor;
  const native = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const progressCbs = [];
  const mediaCbs = [];
  const artCbs = [];

  /* ---------- online metadata (iTunes + Deezer) ---------- */
  async function searchItunes(http, q, n = 8) {
    const j = JSON.parse(await http(`https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=music&entity=song&limit=${n}`));
    return (j.results || []).map((x) => ({
      source: 'iTunes', title: x.trackName, artist: x.artistName, album: x.collectionName,
      duration: (x.trackTimeMillis || 0) / 1000, art: (x.artworkUrl100 || '').replace('100x100bb', '600x600bb')
    }));
  }
  async function searchDeezer(http, q, n = 8) {
    const j = JSON.parse(await http(`https://api.deezer.com/search?q=${encodeURIComponent(q)}&limit=${n}`));
    return (j.data || []).map((x) => ({
      source: 'Deezer', title: x.title, artist: x.artist && x.artist.name, album: x.album && x.album.title,
      duration: x.duration || 0, art: x.album && (x.album.cover_big || x.album.cover_medium)
    }));
  }
  async function metaSearch(http, q, mode) {
    q = (q || '').trim();
    if (!q) return { results: [], error: null };
    let error = null;
    const safe = async (fn) => { try { return await fn(http, q); } catch (e) { error = (e && e.message) || 'network'; return []; } };
    let results = [];
    if (mode === 'bulk') {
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
  }

  /* ---------- file input helpers (work in the Android WebView) ---------- */
  function pickFile(accept) {
    return new Promise((resolve) => {
      const i = document.createElement('input');
      i.type = 'file'; i.accept = accept; i.style.display = 'none';
      i.onchange = () => { resolve(i.files && i.files[0] || null); i.remove(); };
      i.oncancel = () => { resolve(null); i.remove(); };
      document.body.appendChild(i); i.click();
    });
  }
  const readB64 = (file) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = rej; r.readAsDataURL(file); });
  const readText = (file) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsText(file); });
  const safeName = (s) => String(s || 'playlist').replace(/[^\w\- ]+/g, '').trim() || 'playlist';

  if (native) {
    const P = cap.Plugins.Playbox;
    let paths = null;
    P.addListener('progress', (p) => progressCbs.forEach((cb) => cb(p)));
    P.addListener('media', (m) => mediaCbs.forEach((cb) => cb(m.action)));
    P.addListener('art', (p) => artCbs.forEach((cb) => cb(p)));
    const linkProgressCbs = [];
    P.addListener('linkProgress', (p) => linkProgressCbs.forEach((cb) => cb(p)));
    const http = async (url) => (await P.http({ url })).text;
    window.playbox = {
      native: true,
      fileUrl: (p) => cap.convertFileSrc('file://' + encodeURI(p).replace(/#/g, '%23').replace(/\?/g, '%3F')),
      coverUrl: (name) => cap.convertFileSrc('file://' + encodeURI(paths.covers + '/' + name)),
      loadLib: async () => { const r = await P.loadLib(); return r.json ? JSON.parse(r.json) : null; },
      saveLib: async (d) => { try { await P.saveLib({ json: JSON.stringify(d) }); return true; } catch { return false; } },
      paths: async () => (paths = await P.paths()),
      getLocal: async () => lsGet('playbox.local', {}),
      setLocal: async (patch) => { const v = Object.assign(lsGet('playbox.local', {}), patch); localStorage.setItem('playbox.local', JSON.stringify(v)); return v; },
      scan: async (taskId, known, folders) => P.scan({ known, folders: folders || [] }),
      cancelTask: () => { try { P.cancelScan(); } catch {} try { P.cancelArt(); } catch {} },
      startArt: async (targets) => { try { return await P.startArt({ targets }); } catch { return { started: false }; } },
      artStatus: async () => { try { return await P.artStatus(); } catch { return {}; } },
      artClear: async () => { try { await P.artClear(); } catch {} },
      onArt: (cb) => artCbs.push(cb),
      onProgress: (cb) => progressCbs.push(cb),
      onMedia: (cb) => mediaCbs.push(cb),
      nowPlaying: (o) => { try { P.nowPlaying(o); } catch {} },
      stopNowPlaying: () => { try { P.stopNowPlaying(); } catch {} },
      search: (q, mode) => metaSearch(http, q, mode),
      fetchArt: async (url) => { try { return (await P.downloadArt({ url })).name || null; } catch { return null; } },
      pickFolder: async () => { try { return await P.pickFolder(); } catch (e) { return { error: String((e && (e.message || e.errorMessage)) || e || 'unknown error') }; } },
      pickImage: async () => {
        const f = await pickFile('image/*'); if (!f) return null;
        try { return (await P.saveCover({ data: await readB64(f), ext: (f.name.split('.').pop() || 'jpg').toLowerCase() })).name; } catch { return null; }
      },
      onLinkProgress: (cb) => linkProgressCbs.push(cb),
      downloadLink: async (url, mode) => { try { return await P.downloadLink({ url, mode }); } catch (e) { return { error: String((e && e.message) || e) }; } },
      cancelLinkDownload: () => { try { P.cancelLinkDownload(); } catch {} },
      exportPlaylist: async (pl, readCover) => {
        const covers = {};
        const names = new Set([pl.icon, ...pl.songs.map((s) => s.cover)].filter((n) => n && !/^https?:/.test(n)));
        for (const n of names) { try { covers[n] = (await P.readCover({ name: n })).data; } catch {} }
        const text = JSON.stringify({ playbox: 1, playlist: pl, covers });
        try { await P.exportFile({ name: safeName(pl.name) + '.playbox.json', text }); return true; } catch { return false; }
      },
      importPlaylist: async () => {
        const f = await pickFile('application/json,.json'); if (!f) return null;
        try {
          const j = JSON.parse(await readText(f));
          if (!j || !j.playlist) return null;
          for (const [name, b64] of Object.entries(j.covers || {})) { try { await P.writeCover({ name: name.split(/[\\/]/).pop(), data: b64 }); } catch {} }
          return j.playlist;
        } catch { return null; }
      }
    };
    return;
  }

  /* ---------- browser preview (demo data) ---------- */
  const svgCover = (h1, h2, glyph) => 'data:image/svg+xml;utf8,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${h1} 60% 45%)"/><stop offset="1" stop-color="hsl(${h2} 70% 18%)"/></linearGradient></defs><rect width="200" height="200" fill="url(#g)"/><text x="100" y="128" font-size="84" font-family="sans-serif" font-weight="800" fill="#ffffff55" text-anchor="middle">${glyph}</text></svg>`);
  const demo = [
    ['Bande 4', 'Sahi, Jasmeen Akhtar', 'BANDE', 12, 40], ['Shape of You', 'Ed Sheeran', '÷', 190, 60], ['Perfect', 'Ed Sheeran', '÷', 190, 60],
    ['Thinking Out Loud', 'Ed Sheeran', 'x', 205, 30], ['Montagem Sethron', 'Sethron', 'S', 0, 0], ['Yuji Jumping', 'JJK Funk', 'J', 340, 10],
    ['Mehul Funk 1', 'Mehul', 'M', 270, 240], ['Love Me Like You Do', 'Ellie Goulding', 'L', 320, 280], ['Baby', 'Justin Bieber', 'B', 30, 20],
    ['Peaches', 'Justin Bieber', 'J', 100, 120], ['Moonlight', 'Kali Uchis', 'K', 250, 300], ['Sunflower', 'Post Malone', 'P', 45, 20]
  ];
  const demoFiles = {};
  demo.forEach((d, i) => { demoFiles[`emulated/0/Music/${d[0]}.mp3`] = { title: d[0], artist: d[1], album: d[2] === '÷' ? 'Divide' : d[2] === 'x' ? 'Multiply' : d[0] + ' (Single)', duration: 150 + i * 13, cover: svgCover(d[3], d[4], d[2]), mtime: 1700000000000 + i }; });
  let store = lsGet('playbox.demo.lib', null);
  window.playbox = {
    native: false, demo: true,
    fileUrl: () => '', coverUrl: (n) => n,
    loadLib: async () => store, saveLib: async (d) => { store = d; try { localStorage.setItem('playbox.demo.lib', JSON.stringify(d)); } catch {} return true; },
    paths: async () => ({ dataDir: '', covers: '' }),
    getLocal: async () => lsGet('playbox.local', { musicFolder: '/storage' }),
    setLocal: async (p) => { const v = Object.assign(lsGet('playbox.local', {}), p); localStorage.setItem('playbox.local', JSON.stringify(v)); return v; },
    scan: async () => { for (let i = 0; i <= 4; i++) { progressCbs.forEach((cb) => cb({ taskId: window.__task, done: i * 3, total: 12, label: 'demo' })); await sleep(60); } return { updated: demoFiles, present: Object.keys(demoFiles), cancelled: false }; },
    cancelTask: () => {}, onProgress: (cb) => progressCbs.push(cb), onMedia: (cb) => mediaCbs.push(cb),
    nowPlaying: () => {}, stopNowPlaying: () => {},
    search: async (q) => ({ results: [], error: 'offline demo' }),
    fetchArt: async () => null, pickImage: async () => svgCover(150, 200, '♪'),
    pickFolder: async () => ({ rel: 'emulated/0/Music', name: 'Music' }),
    exportPlaylist: async () => true, importPlaylist: async () => null,
    onLinkProgress: () => {}, downloadLink: async () => ({ error: 'Not available in the browser preview' }), cancelLinkDownload: () => {}
  };
})();
