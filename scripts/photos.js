// Finds a real photo for an article: the main photo (og:image / twitter:image / JSON-LD image) of the
// source pages the desk read while writing it. Runs on the GitHub Actions runner inside the publish
// workflow, which can reach the news sites. The image is checked before use: it must load without a
// Referer (the site shows it with referrerpolicy="no-referrer"), be a real JPEG/PNG/WebP at least
// MIN_W pixels wide and landscape, and not be a site's logo or a default picture shared by other articles.
const MIN_W = 600;
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const SKIP_HOSTS = /(^|\.)(uttarpradeshstory\.com|news\.google\.com|google\.com|youtube\.com|youtu\.be|x\.com|twitter\.com|facebook\.com|instagram\.com)$/i;
const GENERIC = /logo|default|placeholder|favicon|sprite|no[-_]?image|fallback|share[-_]?image|og[-_]?default|\.svg(\?|$)|\.gif(\?|$)/i;

async function get(fetchImpl, url, accept, maxBytes, timeoutMs = 12000) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetchImpl(url, { headers: { 'user-agent': UA, accept, 'accept-language': 'hi-IN,hi;q=0.9,en;q=0.8' }, redirect: 'follow', signal: ctl.signal });
    if (!r.ok) return null;
    const type = String(r.headers.get('content-type') || '');
    const buf = Buffer.from(await r.arrayBuffer());
    return buf.length > maxBytes ? null : { type, buf, url: r.url || url };
  } catch { return null; } finally { clearTimeout(timer); }
}

const attr = (tag, name) => (new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i').exec(tag) || [])
  .slice(2).find((v) => v !== undefined);
const unesc = (s) => String(s).replace(/&amp;/g, '&').replace(/&#x2F;/gi, '/').replace(/&#47;/g, '/').replace(/&quot;/g, '"').trim();

// Candidate image URLs on a page, best first.
function candidates(html, pageUrl) {
  const head = html.slice(0, 400000);
  const metas = head.match(/<meta\b[^>]*>/gi) || [];
  const want = ['og:image:secure_url', 'og:image', 'og:image:url', 'twitter:image', 'twitter:image:src'];
  const found = [];
  for (const key of want) for (const m of metas) {
    const k = (attr(m, 'property') || attr(m, 'name') || attr(m, 'itemprop') || '').toLowerCase();
    if (k === key && attr(m, 'content')) found.push(attr(m, 'content'));
  }
  for (const m of metas) if ((attr(m, 'itemprop') || '').toLowerCase() === 'image' && attr(m, 'content')) found.push(attr(m, 'content'));
  for (const block of head.match(/<script[^>]+application\/ld\+json[^>]*>[\s\S]*?<\/script>/gi) || []) {
    const re = /"image"\s*:\s*(?:\[\s*)?(?:\{[^}]*?"url"\s*:\s*)?"([^"]+)"/g;
    let x; while ((x = re.exec(block))) found.push(x[1].replace(/\\\//g, '/'));
  }
  const out = [];
  for (const raw of found) {
    try {
      const u = new URL(unesc(raw), pageUrl);
      if (u.protocol === 'http:') u.protocol = 'https:';
      if (u.protocol !== 'https:' || GENERIC.test(u.pathname + u.search)) continue;
      if (!out.includes(u.href)) out.push(u.href);
    } catch { /* bad URL */ }
  }
  return out;
}

// Width and height of a JPEG, PNG or WebP, or null.
function size(b) {
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  if (b.length > 30 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') {
    const f = b.toString('ascii', 12, 16);
    if (f === 'VP8 ') return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
    if (f === 'VP8L') { const v = b.readUInt32LE(21); return { w: (v & 0x3fff) + 1, h: ((v >> 14) & 0x3fff) + 1 }; }
    if (f === 'VP8X') return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) };
  }
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7) || m === 0xff) { i += m === 0xff ? 1 : 2; continue; }
      const len = b.readUInt16BE(i + 2);
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5) };
      i += 2 + len;
    }
  }
  return null;
}

async function goodImage(fetchImpl, url) {
  const r = await get(fetchImpl, url, 'image/avif,image/webp,image/*,*/*;q=0.8', 8 * 1024 * 1024);
  if (!r || !/^image\//i.test(r.type) || /svg|gif/i.test(r.type)) return false;
  const s = size(r.buf);
  if (!s) return r.buf.length > 30000; // AVIF and the like: trust a photo-sized file
  return s.w >= MIN_W && s.w >= s.h * 1.05;
}

// The first good photo among an article's sources, or null. `taken` holds photo URLs other articles use.
async function findPhoto(sources, { fetchImpl = fetch, taken = new Set() } = {}) {
  for (const s of sources || []) {
    let host;
    try { host = new URL(s.url).hostname; } catch { continue; }
    if (SKIP_HOSTS.test(host)) continue;
    const page = await get(fetchImpl, s.url, 'text/html,application/xhtml+xml', 5 * 1024 * 1024);
    if (!page || !/html/i.test(page.type)) continue;
    for (const url of candidates(page.buf.toString('utf8'), page.url).slice(0, 3)) {
      if (taken.has(url)) continue;
      if (await goodImage(fetchImpl, url)) return { url, credit: '', caption: '', auto: true };
    }
  }
  return null;
}

// Gives photos to the articles that have none and haven't been tried; returns the ones that changed.
async function addPhotos(articles, { fetchImpl = fetch, limit = 400, workers = 6 } = {}) {
  const taken = new Set(articles.filter((a) => a.photo).map((a) => a.photo.url));
  const todo = articles.filter((a) => !a.photo && !a.photoTried).slice(0, limit);
  const changed = [];
  let next = 0;
  async function worker() {
    while (next < todo.length) {
      const a = todo[next++];
      const p = await findPhoto(a.sources, { fetchImpl, taken });
      if (p && !taken.has(p.url)) { taken.add(p.url); a.photo = p; changed.push(a); }
      a.photoTried = true;
    }
  }
  await Promise.all(Array.from({ length: workers }, worker));
  return changed;
}

module.exports = { findPhoto, addPhotos, candidates, size };
