/* Cover-art matching for messy (mostly YouTube) song names. */
(function () {
  const JUNK = /\b(official|full|hd|hq|4k|1080p|720p|320 ?kbps|lyrics?|lyrical|video|audio|song|music|visuali[sz]er|remastered|downloaded from)\b/gi;
  const WEAK = new Set(['the', 'a', 'and', 'dj', 'music', 'records', 'official', 'vevo', 'topic', 'series', 'feat', 'ft']);
  const toks = (s) => String(s || '').normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g, '')
    .split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);
  const bare = (s) => String(s || '').replace(/\([^)]*\)|\[[^\]]*\]|\{[^}]*\}|【[^】]*】/g, ' ');
  const tidy = (s) => bare(s).replace(JUNK, ' ').replace(/\b(feat|ft)\b\.?.*$/i, ' ').replace(/_/g, ' ')
    .replace(/\s+/g, ' ').replace(/^[\s\-–—|:.]+|[\s\-–—|:.]+$/g, '');

  function parse(title, artist) {
    const who = String(artist || '').replace(/\s*-\s*topic$|vevo$|\bofficial\b|<unknown>/gi, '').trim();
    const name = String(title || '').replace(/\.(mp3|m4a|webm|opus|ogg|flac|wav|aac)$/i, '')
      .replace(/^(y2mate(\.com)?|yt1s(\.com)?|snaptube)\s*[-_]*\s*/i, '').replace(/^\d{1,3}[.)]\s+/, '');
    const parts = name.split(/\s+[-–—:]\s+|\s*[|｜]\s*/).map(tidy).filter(Boolean);
    return { parts, who };
  }

  function queries(title, artist) {
    const { parts, who } = parse(title, artist);
    const [a = '', b = ''] = parts;
    const list = [`${a} ${b || who}`, `${a} ${who}`, a, b];
    return [...new Set(list.map((q) => q.trim()).filter((q) => q.length > 1))];
  }

  /* 0 means "not the same song": better no cover than a wrong one. */
  function score(song, r) {
    const { parts, who } = parse(song.title, song.artist);
    const src = new Set(toks(`${song.title} ${who}`));
    const rt = toks(bare(r.title));
    if (!rt.length || !rt.every((t) => src.has(t))) return 0;
    const key = rt.join(' ');
    const exact = parts.some((p) => toks(p).join(' ') === key);
    const artist = toks(r.artist).some((t) => !WEAK.has(t) && !rt.includes(t) && src.has(t));
    const close = song.duration > 0 && r.duration > 0 && Math.abs(song.duration - r.duration) <= 4;
    if (!(artist && (exact || close || rt.length > 1)) && !(exact && close)) return 0;
    return rt.length + (exact ? 2 : 0) + (artist ? 3 : 0) + (close ? 2 : 0);
  }

  function best(song, results) {
    let hit = null, top = 0;
    for (const r of results || []) { const s = r.art ? score(song, r) : 0; if (s > top) { top = s; hit = r; } }
    return hit;
  }

  /* yt-dlp style names end in [VIDEOID]. */
  const youtubeId = (path) => (/\[([\w-]{11})\]\.\w+$/.exec(path || '') || [])[1] || null;
  const thumbs = (id) => ['maxresdefault', 'hqdefault'].map((n) => `https://i.ytimg.com/vi/${id}/${n}.jpg`);

  /* Returns { r, error }. r is the matched song info, or null. */
  async function find(api, song) {
    let error = null;
    for (const q of queries(song.title, song.artist)) {
      const res = await api.search(q, 'bulk');
      error = res.error;
      const r = best(song, res.results);
      if (r) return { r, error: null };
      if (error && !res.results.length) break;
    }
    return { r: null, error };
  }

  const api = { queries, score, best, youtubeId, thumbs, find };
  if (typeof module !== 'undefined') module.exports = api; else window.ArtMatch = api;
})();
