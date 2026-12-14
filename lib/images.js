// Keeps only sharp photos: asks publisher CDNs for a large version, then reads the real width and height
// from the first bytes of the file and drops anything smaller than the minimum.

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const MIN_WIDTH = 800; // narrower than this looks soft as a thumbnail on a phone screen
const MIN_HEIGHT = 400;

// Ask known CDNs for a large rendition instead of the feed's small thumbnail.
function upgrade(url) {
  let u = url;
  // Hindustan Times: /ht-img/img/2026/09/22/148x111/name.jpg
  u = u.replace(/(\/ht-img\/img\/\d{4}\/\d{2}\/\d{2}\/)\d+x\d+\//, '$11600x900/');
  // Times of India: /thumb/msid-123,width-400,height-225,resizemode-4/
  u = u.replace(/(\/thumb\/[^/]*?)width-\d+,height-\d+/, '$1width-1280,height-720');
  // Common query resizers: ?w=414&q=55, ?width=300, ?im=Resize,width=300
  u = u.replace(/([?&](?:w|width)=)\d+/gi, (m, p) => p + '1280');
  u = u.replace(/([?&]q(?:uality)?=)\d+/gi, (m, p) => p + '85');
  u = u.replace(/([?&]h(?:eight)?=)\d+/gi, (m, p) => p + '720');
  // WordPress-style size suffix: name-300x169.jpg
  u = u.replace(/-\d{2,3}x\d{2,3}(\.(?:jpe?g|png|webp))(\?|$)/i, '$1$2');
  return u;
}

// Width and height from the start of a JPEG, PNG, WebP or GIF file, or null.
function readSize(buf) {
  const b = buf;
  if (b.length < 24) return null;
  // PNG
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) {
    return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  }
  // GIF
  if (b.toString('ascii', 0, 3) === 'GIF') return { w: b.readUInt16LE(6), h: b.readUInt16LE(8) };
  // WebP
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') {
    const kind = b.toString('ascii', 12, 16);
    if (kind === 'VP8 ' && b.length >= 30) return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
    if (kind === 'VP8L' && b.length >= 25) {
      const bits = b.readUInt32LE(21);
      return { w: (bits & 0x3fff) + 1, h: ((bits >> 14) & 0x3fff) + 1 };
    }
    if (kind === 'VP8X' && b.length >= 30) return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) };
    return null;
  }
  // JPEG: walk the markers to the frame header
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
      const len = b.readUInt16BE(i + 2);
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
        return { w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5) };
      }
      i += 2 + len;
    }
  }
  return null;
}

// Reads at most 128 KB of the image and returns its size, or null.
async function probe(url, fetchImpl, ms = 4000) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetchImpl(url, {
      signal: ctl.signal,
      headers: { range: 'bytes=0-131071', 'user-agent': UA, accept: 'image/avif,image/webp,image/jpeg,image/png,image/*;q=0.8' },
    });
    if (!r.ok && r.status !== 206) return null;
    const type = r.headers?.get?.('content-type') || '';
    // Some CDNs label images as binary; the size check below still rejects anything that isn't an image.
    if (type && /^(text|application\/json)/i.test(type)) return null;
    let buf;
    if (r.body && typeof r.body.getReader === 'function') {
      const reader = r.body.getReader();
      const parts = [];
      let n = 0;
      while (n < 131072) {
        const { done, value } = await reader.read();
        if (done) break;
        parts.push(Buffer.from(value));
        n += value.length;
        const size = readSize(Buffer.concat(parts));
        if (size) { reader.cancel().catch(() => {}); return size; }
      }
      reader.cancel().catch(() => {});
      buf = Buffer.concat(parts);
    } else {
      buf = Buffer.from(await r.arrayBuffer());
    }
    return readSize(buf);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const sharp = (s) => s && s.w >= MIN_WIDTH && s.h >= MIN_HEIGHT;

// Picks the best sharp photo from the candidates, trying the large CDN version of each first.
// Returns { url, w, h } or null.
async function bestImage(candidates, fetchImpl, declared = {}) {
  const tried = new Set();
  let best = null;
  for (const c of candidates) {
    if (!c) continue;
    for (const url of [upgrade(c), c]) {
      if (tried.has(url)) continue;
      tried.add(url);
      const s = await probe(url, fetchImpl);
      if (sharp(s) && (!best || s.w > best.w)) best = { url, ...s };
      if (best && best.w >= 1200) return best;
      if (sharp(s)) break; // the upgraded version worked; no need to try the small original
    }
  }
  // A CDN that won't serve the file to a server: trust the article page's own og:image:width if it says it's large.
  if (!best && declared.url && declared.w >= 1000) return { url: declared.url, w: declared.w, h: declared.h || 0 };
  return best;
}

// Runs fn over items with at most `n` running at once.
async function pool(items, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) await fn(items[i++]);
  }));
}

module.exports = { UA, upgrade, readSize, probe, bestImage, pool, MIN_WIDTH, MIN_HEIGHT };
